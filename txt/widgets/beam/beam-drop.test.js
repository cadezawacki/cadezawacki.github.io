/* Checks for the Beam folder and drive: which files count, fingerprints (a file
 * saved again is new), compression choices, the settle rule, offer expiry and
 * validation, the drive index and safe paths — and end-to-end runs between
 * simulated devices (an in-memory cloud and folders; no WebRTC, so files go over
 * Beam's cloud relay): files dropped into the host's folder are offered and
 * beamed on Accept, new versions offered again, big ones gzipped; a shared drive
 * is listed, its files beamed on request, uploads written into it. Not loaded by
 * the app. Run: node txt/widgets/beam/beam-drop.test.js */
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
test('a file is its fingerprint: path, size and modified time hashed together', function () {
  assert.ok(/^[0-9a-f]{14}$/.test(D.hash('x')));
  assert.strictEqual(D.hash('same'), D.hash('same'));
  var f = D.fingerprint('Docs/Report.pdf', 100, 5);
  assert.strictEqual(f, D.fingerprint('docs/report.pdf', 100, 5), 'case of the path doesn’t matter');
  assert.notStrictEqual(f, D.fingerprint('docs/report.pdf', 101, 5), 'size');
  assert.notStrictEqual(f, D.fingerprint('docs/report.pdf', 100, 6), 'modified time');
  assert.notStrictEqual(f, D.fingerprint('docs/report2.pdf', 100, 5), 'name');
  assert.strictEqual(D.pathKey('A/b.txt'), D.pathKey('a/B.txt'));
  assert.notStrictEqual(D.pathKey('a/b.txt'), D.fingerprint('a/b.txt', 0, 0));
});
test('new and amended files are offered once they stop changing; the unchanged baseline never is', function () {
  var S = D.C.SETTLE, t = 1000000;
  var l0 = new Map([['old.txt', { path: 'old.txt', size: 5, mtime: 1 }]]);
  var seen = D.baseline(l0);
  var d = D.diffScan(seen, l0, t);
  assert.strictEqual(d.fresh.length, 0, 'the baseline as it was: nothing');
  var l1 = new Map(l0); l1.set('new.bin', { path: 'new.bin', size: 10, mtime: 2 });
  d = D.diffScan(seen, l1, t);
  assert.strictEqual(d.fresh.length, 0, 'first sight: wait');
  assert.strictEqual(D.pending(d.seen), 1);
  var l2 = new Map(l0); l2.set('new.bin', { path: 'new.bin', size: 20, mtime: 3 });   // still being written
  d = D.diffScan(d.seen, l2, t + S + 1);
  assert.strictEqual(d.fresh.length, 0, 'grew: wait again');
  d = D.diffScan(d.seen, l2, t + S + 2);
  assert.strictEqual(d.fresh.length, 0, 'settle counts from the last change');
  d = D.diffScan(d.seen, l2, t + 2 * S + 2);
  assert.deepStrictEqual(d.fresh.map(function (e) { return e.path; }), ['new.bin']);
  assert.strictEqual(d.fresh[0].fp, D.fingerprint('new.bin', 20, 3));
  assert.strictEqual(d.fresh[0].amended, false);
  d = D.diffScan(d.seen, l2, t + 3 * S);
  assert.strictEqual(d.fresh.length, 0, 'offered once');
  // the same name saved again: a new fingerprint, so new — marked amended
  var l3 = new Map(l2); l3.set('old.txt', { path: 'old.txt', size: 99, mtime: 9 });
  d = D.diffScan(d.seen, l3, t + 4 * S);
  assert.strictEqual(d.fresh.length, 0, 'an edit waits to settle too');
  d = D.diffScan(d.seen, l3, t + 5 * S + 1);
  assert.deepStrictEqual(d.fresh.map(function (e) { return [e.path, e.amended]; }), [['old.txt', true]]);
  // only the modified time moved (same size): still a new version
  var l4 = new Map(l3); l4.set('new.bin', { path: 'new.bin', size: 20, mtime: 77 });
  d = D.diffScan(d.seen, l4, t + 6 * S);
  d = D.diffScan(d.seen, l4, t + 7 * S + 1);
  assert.deepStrictEqual(d.fresh.map(function (e) { return [e.path, e.amended]; }), [['new.bin', true]]);
  // removed, then put back unchanged: new again (and not "amended": nothing was there)
  var l5 = new Map(l4); l5.delete('new.bin');
  d = D.diffScan(d.seen, l5, t + 8 * S);
  assert.ok(d.changed && !Object.keys(d.seen.known).some(function (k) { return d.seen.known[k] === 'new.bin'; }), 'a removed file is forgotten');
  d = D.diffScan(d.seen, l4, t + 9 * S);
  d = D.diffScan(d.seen, l4, t + 10 * S + 1);
  assert.deepStrictEqual(d.fresh.map(function (e) { return [e.path, e.amended]; }), [['new.bin', false]]);
});
test('what the first version stored (path → seen) carries over', function () {
  var old = { 'a.txt': { s: 5, m: 1, f: 0, k: 1 }, 'b.txt': { s: 3, m: 2, f: 100 } };
  var n = D.normSeen(old);
  assert.strictEqual(n.known[D.fingerprint('a.txt', 5, 1)], 'a.txt');
  assert.deepStrictEqual(n.pend['b.txt'], { s: 3, m: 2, f: 100 });
  var d = D.diffScan(old, new Map([['a.txt', { path: 'a.txt', size: 5, mtime: 1 }]]), 200);
  assert.strictEqual(d.fresh.length, 0, 'a file known before stays known');
});
test('drive: the index follows the folder — settled files in, changes rewritten, gone files out', function () {
  var S = D.C.SETTLE, t = 5000000;
  var l = new Map([['a.txt', { path: 'a.txt', name: 'a.txt', size: 1, mtime: 1, mime: 'text/plain' }], ['sub/b.bin', { path: 'sub/b.bin', name: 'b.bin', size: 2, mtime: 2 }]]);
  var r = D.indexDiff({}, {}, l, t);
  assert.strictEqual(r.put.length, 0, 'settle first');
  r = D.indexDiff({}, r.pend, l, t + S);
  assert.deepStrictEqual(r.put.map(function (e) { return e.path; }).sort(), ['a.txt', 'sub/b.bin']);
  var pub = {};
  r.put.forEach(function (e) { pub[e.key] = e.fp; assert.strictEqual(e.key, D.pathKey(e.path)); });
  r = D.indexDiff(pub, r.pend, l, t + 2 * S);
  assert.ok(!r.put.length && !r.del.length && !r.changed, 'nothing new');
  var l2 = new Map(l); l2.set('a.txt', { path: 'a.txt', name: 'a.txt', size: 5, mtime: 9 }); l2.delete('sub/b.bin');
  r = D.indexDiff(pub, {}, l2, t + 3 * S);
  assert.deepStrictEqual(r.del, [D.pathKey('sub/b.bin')], 'gone: out at once');
  assert.strictEqual(r.put.length, 0);
  r = D.indexDiff(pub, r.pend, l2, t + 4 * S);
  assert.deepStrictEqual(r.put.map(function (e) { return [e.key, e.size]; }), [[D.pathKey('a.txt'), 5]], 'changed: the same entry, rewritten');
});
test('drive: entries and upload folders from the network are made safe', function () {
  assert.strictEqual(D.cleanPath('../../etc/passwd', K.safeName), 'etc/passwd');
  assert.strictEqual(D.cleanPath('a\\b/./c.txt', K.safeName), 'a/b/c.txt');
  assert.strictEqual(D.cleanPath('', K.safeName), '');
  assert.strictEqual(D.safeDir('/../x//y/', K.safeName), 'x/y');
  assert.strictEqual(D.safeDir('con/a', K.safeName), '_con/a', 'names Windows refuses');
  assert.strictEqual(D.safeDir('a/b/c/d/e/f/g/h/i/j', K.safeName).split('/').length, D.C.DRIVE_DEPTH);
  var e = D.validEntry(D.pathKey('x'), { p: 'docs/../r.txt', s: 3, m: 7, t: 'text/plain', h: 'abc' }, K.safeName, K.safeMime);
  assert.deepStrictEqual([e.path, e.name, e.size, e.mtime, e.mime], ['docs/r.txt', 'r.txt', 3, 7, 'text/plain']);
  assert.strictEqual(D.validEntry('nothex', { p: 'a', s: 1 }), null);
  assert.strictEqual(D.validEntry(D.pathKey('x'), { p: '..', s: 1 }), null);
  assert.strictEqual(D.validEntry(D.pathKey('x'), { p: 'a', s: -1 }), null);
});
test('drive: browsing one folder; free names for uploads', function () {
  var E = function (p, s) { return { path: p, name: p.split('/').pop(), size: s }; };
  var all = [E('b.txt', 1), E('A.txt', 2), E('docs/x.md', 3), E('docs/deep/y.md', 4), E('Photos/1.jpg', 5), E('file10.txt', 1), E('file9.txt', 1)];
  var top = D.tree(all, '');
  assert.deepStrictEqual(top.dirs.map(function (d) { return [d.name, d.files, d.size]; }), [['docs', 2, 7], ['Photos', 1, 5]]);
  assert.deepStrictEqual(top.files.map(function (f) { return f.name; }), ['A.txt', 'b.txt', 'file9.txt', 'file10.txt'], 'natural order');
  var docs = D.tree(all, 'docs');
  assert.deepStrictEqual(docs.dirs.map(function (d) { return d.path; }), ['docs/deep']);
  assert.deepStrictEqual(docs.files.map(function (f) { return f.path; }), ['docs/x.md']);
  var taken = { 'a.txt': 1, 'a (2).txt': 1 };
  assert.strictEqual(D.freeName('A.txt', function (n) { return !!taken[n]; }), 'A (3).txt');
  assert.strictEqual(D.freeName('new.txt', function (n) { return !!taken[n]; }), 'new.txt');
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
test('manifest: Beam and its receiver precache the folder and drive scripts', function () {
  var mods = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8')).modules;
  ['beam', 'beam-recv'].forEach(function (id) {
    var m = mods.filter(function (x) { return x.id === id; })[0];
    ['widgets/beam/beam-drop-core.js', 'widgets/beam/beam-drop.js', 'widgets/beam/beam-drive.js'].forEach(function (f) {
      assert.ok(m.precache.indexOf(f) >= 0, id + ' precaches ' + f);
      assert.ok(fs.existsSync(path.join(__dirname, '..', '..', f)), f + ' exists');
    });
  });
});

// ---- simulated devices -----------------------------------------------------------------------------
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
      update: function (o) { Object.keys(o).forEach(function (k) { put(p + '/' + k, o[k]); }); return Promise.resolve(); },
      remove: function () { put(p, null); return Promise.resolve(); },
      push: function (v) { var k = 'k' + String(++key).padStart(8, '0'); put(p + '/' + k, v); return Promise.resolve(ref(p + '/' + k)); },
      on: function (t, fn) { var l = { p: p, t: t, fn: fn, seen: {}, last: undefined }; ls.push(l); setTimeout(fire, 0); fn.__l = l; return fn; },
      off: function (t, fn) { if (fn && fn.__l) { fn.__l.dead = true; ls = ls.filter(function (x) { return x !== fn.__l; }); } },
      onDisconnect: function () { return { remove: function () {}, cancel: function () {} }; }
    };
  }
  return { ref: ref, get: get, put: put };
}
// A folder as the File System Access API shows it: subfolders, files, writing.
function Tree(name) {
  var root = { kind: 'directory', name: name, entries: {} }, mt = Date.now();
  function nf(n) { var e = new Error(n + ' was not found'); e.name = 'NotFoundError'; return e; }
  function dirHandle(node) {
    return {
      kind: 'directory', name: node.name,
      values: async function* () {
        for (var n of Object.keys(node.entries)) { var c = node.entries[n]; if (c) yield c.kind === 'directory' ? dirHandle(c) : fileHandle(node, n); }
      },
      getDirectoryHandle: async function (n, o) {
        var c = node.entries[n];
        if (!c) { if (!(o && o.create)) throw nf(n); c = node.entries[n] = { kind: 'directory', name: n, entries: {} }; }
        if (c.kind !== 'directory') { var e = new Error(n + ' is a file'); e.name = 'TypeMismatchError'; throw e; }
        return dirHandle(c);
      },
      getFileHandle: async function (n, o) {
        var c = node.entries[n];
        if (!c) { if (!(o && o.create)) throw nf(n); c = node.entries[n] = { kind: 'file', name: n, file: new File([], n, { lastModified: ++mt }) }; }
        if (c.kind !== 'file') { var e = new Error(n + ' is a folder'); e.name = 'TypeMismatchError'; throw e; }
        return fileHandle(node, n);
      },
      queryPermission: async function () { return 'granted'; }, requestPermission: async function () { return 'granted'; }
    };
  }
  function fileHandle(parent, n) {
    return {
      kind: 'file', name: n,
      getFile: async function () { var c = parent.entries[n]; if (!c || c.kind !== 'file') throw nf(n); return c.file; },
      createWritable: async function () {
        var parts = [];
        return {
          write: async function (b) { parts.push(b); },
          close: async function () { var c = parent.entries[n]; if (!c) throw nf(n); c.file = new File(parts, n, { type: '', lastModified: ++mt }); },
          abort: async function () { parts = []; }
        };
      }
    };
  }
  function walk(p, make) {
    var s = p.split('/'), node = root;
    for (var i = 0; i < s.length - 1; i++) {
      if (!node.entries[s[i]]) { if (!make) return null; node.entries[s[i]] = { kind: 'directory', name: s[i], entries: {} }; }
      node = node.entries[s[i]];
    }
    return { dir: node, name: s[s.length - 1] };
  }
  return {
    // a new modified time each time (as a save gives), unless one is given
    add: function (p, bytes, type, mtime) { var w = walk(p, true); w.dir.entries[w.name] = { kind: 'file', name: w.name, file: new File([bytes], w.name, { type: type || '', lastModified: mtime || ++mt }) }; },
    remove: function (p) { var w = walk(p, false); if (w) delete w.dir.entries[w.name]; },
    read: function (p) { var w = walk(p, false), c = w && w.dir.entries[w.name]; return c && c.kind === 'file' ? c.file : null; },
    handle: dirHandle(root)
  };
}
function device(cloud, id, name, kind, folders) {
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
  folders = folders || {};
  if (kind === 'desktop') win.showDirectoryPicker = async function (o) { var f = o && o.id === 'cade-beam-drive' ? folders.drive : folders.drop; if (!f) { var e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return f.handle; };
  ['beam-link.js', 'beam-drop.js', 'beam-drive.js'].forEach(function (f) {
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
  return { win: win, L: L, Drop: win.__cadeBeamDrop, Drive: win.__cadeBeamDrive, got: got, kv: kv, inst: id + '-t1' };
}
async function bytesOf(b) { return Buffer.from(await b.arrayBuffer()); }
function logLines(n) { return Buffer.from(Array.from({ length: n }, function (_, i) { return 'line ' + i + ' of a long log file\n'; }).join('')); }
function fast() { var C0 = Object.assign({}, D.C); D.C.SETTLE = 60; D.C.POLL = 50; D.C.BIG = 64 * 1024; D.C.SAMPLE = 16 * 1024; return C0; }

test('end to end: a new file in the folder is offered, accepted and beamed; a big one travels gzipped; a new version is offered again', async function () {
  var C0 = fast();
  var cloud = Cloud(), folder = Tree('Drop');
  folder.add('already-here.txt', Buffer.from('baseline'), 'text/plain');
  var A = device(cloud, 'mac', 'MacBook', 'desktop', { drop: folder });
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
    function offerOf(n) { return seenB && seenB.offers.filter(function (o) { return o.name === n; })[0]; }

    // 1. a small file
    var text = Buffer.from('hello from the folder\n'.repeat(50));
    folder.add('hello.txt', text, 'text/plain');
    var of = await until('offer on the phone', function () { return offerOf('hello.txt'); });
    assert.ok(of.online, 'host shows online');
    assert.strictEqual(of.size, text.length); assert.strictEqual(of.host, 'MacBook'); assert.strictEqual(of.folder, 'Drop'); assert.strictEqual(of.z, '');
    assert.ok(!of.amended, 'a new file, not a new version');
    assert.strictEqual(of.fp, D.fingerprint('hello.txt', text.length, folder.read('hello.txt').lastModified));
    assert.strictEqual(seenA.offers.length, 0, 'the host doesn’t offer files to itself');
    assert.strictEqual(B.Drop.accept(of.id), '');
    await until('received', function () { return B.got.length === 1; }, 15000);
    assert.ok((await bytesOf(B.got[0].blob)).equals(text), 'same bytes');
    await until('accepted offer leaves the list', function () { return !seenB.offers.some(function (o) { return o.id === of.id; }); });
    await until('host counts the send', function () { var o = A.Drop.status().offers.filter(function (x) { return x.id === of.id; })[0]; return o && o.sent === 1; });

    // 2. the same names saved again: offered again, as updated
    folder.add('already-here.txt', Buffer.from('baseline, edited'), 'text/plain');
    var ed = await until('edited baseline file offered', function () { return offerOf('already-here.txt'); });
    assert.ok(ed.amended, 'marked as a new version');
    var text2 = Buffer.from('hello again, same name, new contents\n'.repeat(40));
    folder.add('hello.txt', text2, 'text/plain');
    var of2 = await until('new version of hello.txt', function () { return offerOf('hello.txt'); });
    assert.notStrictEqual(of2.id, of.id, 'a new offer');
    assert.ok(of2.amended);
    await until('it replaced the old offer', function () { return !cloud.get('rooms/__cade_bm_fp/drop/' + of.id); });
    assert.ok(!A.Drop._H.offers[of.id]);
    // only the modified time changes (same size, a touch): still a new version
    folder.add('hello.txt', text2, 'text/plain');
    var of3 = await until('touched file offered again', function () { var o = offerOf('hello.txt'); return o && o.id !== of2.id && o; });
    await until('…replacing the one before', function () { return !cloud.get('rooms/__cade_bm_fp/drop/' + of2.id); });
    assert.strictEqual(B.Drop.accept(of3.id), '');
    await until('new version received', function () { return B.got.length === 2; }, 15000);
    assert.ok((await bytesOf(B.got[1].blob)).equals(text2), 'the new contents');

    // 3. a big compressible file: gzipped, under the threshold, unpacked on arrival
    var big = logLines(4000);
    assert.ok(big.length > D.C.BIG);
    folder.add('server.log', big, 'text/plain');
    var bo = await until('big offer', function () { return offerOf('server.log'); });
    assert.strictEqual(bo.z, 'gzip'); assert.ok(bo.zs < D.C.BIG && bo.zs < big.length / 4, 'packed small: ' + bo.zs);
    assert.strictEqual(B.Drop.accept(bo.id), '');
    await until('big received', function () { return B.got.length === 3; }, 15000);
    assert.strictEqual(B.got[2].wire, 'server.log.gz'); assert.strictEqual(B.got[2].name, 'server.log');
    assert.ok((await bytesOf(B.got[2].blob)).equals(big), 'unpacked to the same bytes');
    assert.strictEqual(B.got[2].blob.type, 'text/plain');

    // 4. a big file that doesn't compress goes as it is; files in subfolders count
    var rnd = require('crypto').randomFillSync(Buffer.alloc(100 * 1024));
    folder.add('raw/noise.bin', rnd, 'application/octet-stream');
    var no = await until('noise offer', function () { return offerOf('noise.bin'); });
    assert.strictEqual(no.z, '', 'incompressible: sent as is');
    assert.strictEqual(no.path, 'raw/noise.bin');

    // 5. dismiss hides it here only
    B.Drop.dismiss(no.id);
    assert.ok(!seenB.offers.some(function (o) { return o.id === no.id; }));
    assert.ok(cloud.get('rooms/__cade_bm_fp/drop/' + no.id), 'still offered to others');

    // 6. a file gone from the folder: Accept says so, and the offer is withdrawn
    folder.add('temp.txt', Buffer.from('x'), 'text/plain');
    var tmp = await until('temp offer', function () { return offerOf('temp.txt'); });
    A.Drop.stop('plugin');   // (so the scan doesn't notice first)
    folder.remove('temp.txt');
    await A.Drop.start('plugin');
    await until('host running again', function () { return A.Drop.status().state === 'running'; });
    await sleep(100);
    assert.strictEqual(B.Drop.accept(tmp.id), '');
    await until('pull refused', function () { var o = seenB.offers.filter(function (x) { return x.id === tmp.id; })[0]; return !o || (o.pull && o.pull.state === 'error'); });
    await until('withdrawn', function () { return !cloud.get('rooms/__cade_bm_fp/drop/' + tmp.id); });

    // 7. 24 h later: gone everywhere
    assert.ok(cloud.get('rooms/__cade_bm_fp/drop/' + bo.id));
    cloud.put('rooms/__cade_bm_fp/drop/' + bo.id + '/at', Date.now() - D.C.TTL - 1000);
    await until('a device clears an expired offer', function () { return !cloud.get('rooms/__cade_bm_fp/drop/' + bo.id); });
    var H = A.Drop._H, left = Object.keys(H.offers);
    assert.ok(left.length >= 1);
    A.Drop.stop('plugin');
    left.forEach(function (id) { H.offers[id].at = Date.now() - D.C.TTL - 1; });
    await A.Drop.start('plugin');
    await until('host withdraws its expired offers', function () { return !Object.keys(H.offers).length && !cloud.get('rooms/__cade_bm_fp/drop'); });
    await until('nothing left on the phone', function () { return seenB.offers.length === 0; });

    offA(); offB();
  } finally {
    A.Drop.stop(); Object.assign(D.C, C0);
  }
});

test('end to end: a shared drive is listed everywhere, its files beamed on request, uploads written into it', async function () {
  var C0 = fast();
  var cloud = Cloud(), tree = Tree('Projects');
  var readme = Buffer.from('# read me\n'.repeat(20)), top = Buffer.from('top level\n'), big = logLines(5000);
  tree.add('docs/readme.md', readme, 'text/markdown');
  tree.add('top.txt', top, 'text/plain');
  tree.add('videos/big.log', big, 'text/plain');
  tree.add('.git/config', Buffer.from('hidden'), '');
  var PC = device(cloud, 'pc', 'Desktop PC', 'desktop', { drive: tree });
  var B = device(cloud, 'phone', 'iPhone', 'phone', null);
  var DV = 'rooms/__cade_bm_fp/vd/pc';
  try {
    assert.ok(PC.Drive.supported() && !B.Drive.supported(), 'sharing needs desktop + the File System Access API');
    assert.strictEqual((await B.Drive.load()).state, 'unsupported');
    assert.strictEqual((await PC.Drive.load()).state, 'setup');
    await PC.Drive.start('plugin');
    assert.strictEqual((await PC.Drive.link()).name, 'Projects');
    await until('drive running', function () { return PC.Drive.status().state === 'running'; });
    await until('index written', function () { return PC.Drive.status().files === 3; });
    assert.strictEqual(PC.Drive.status().bytes, readme.length + top.length + big.length);
    assert.ok(!PC.Drive.status().publishing);

    var seen = null, seenPC = null, pulls = {};
    var off = B.Drive.watch(function (v) {
      seen = v;
      (v.drives[0] ? v.drives[0].files : []).forEach(function (e) { var p = B.Drive.pullOf(e.key); if (p) (pulls[e.path] = pulls[e.path] || {})[p.state] = 1; });
    });
    var offPC = PC.Drive.watch(function (v) { seenPC = v; });
    var dv = await until('the drive on the phone', function () { return seen && seen.drives[0] && seen.drives[0].count === 3 && seen.drives[0]; });
    assert.deepStrictEqual([dv.did, dv.folder, dv.host, dv.kind, dv.online, dv.bytes], ['pc', 'Projects', 'Desktop PC', 'desktop', true, readme.length + top.length + big.length]);
    var e = dv.files.filter(function (x) { return x.path === 'docs/readme.md'; })[0];
    assert.deepStrictEqual([e.name, e.size, e.mtime, e.mime, e.key], ['readme.md', readme.length, tree.read('docs/readme.md').lastModified, 'text/markdown', D.pathKey('docs/readme.md')]);
    assert.strictEqual(e.fp, D.fingerprint('docs/readme.md', readme.length, e.mtime));
    var t = D.tree(dv.files, '');
    assert.deepStrictEqual(t.dirs.map(function (d) { return d.name; }), ['docs', 'videos']);
    assert.deepStrictEqual(t.files.map(function (f) { return f.name; }), ['top.txt']);
    await sleep(50);
    assert.strictEqual(seenPC.drives.length, 0, 'a drive isn’t listed on its own computer');
    function keyOf(p) { return D.pathKey(p); }

    // 1. beam a small file over
    assert.strictEqual(B.Drive.get('pc', keyOf('top.txt')), '');
    await until('top.txt received', function () { return B.got.length === 1; }, 15000);
    assert.ok((await bytesOf(B.got[0].blob)).equals(top));
    await until('pull done', function () { var p = B.Drive.pullOf(keyOf('top.txt')); return p && p.state === 'done'; });
    assert.strictEqual(B.Drive.get('pc', 'ffffffffffffff'), 'That file is no longer in the drive');

    // 2. a big compressible one is gzipped there first (the phone hears how far), unpacked here
    assert.strictEqual(B.Drive.get('pc', keyOf('videos/big.log')), '');
    await until('big.log received', function () { return B.got.length === 2; }, 15000);
    assert.strictEqual(B.got[1].wire, 'big.log.gz'); assert.ok(B.got[1].packed);
    assert.ok((await bytesOf(B.got[1].blob)).equals(big), 'unpacked to the same bytes');
    assert.ok(pulls['videos/big.log'].prep, 'the phone saw “compressing there”');
    var bfp = D.fingerprint('videos/big.log', big.length, tree.read('videos/big.log').lastModified);
    assert.ok(PC.kv.has('beamdrive:z:' + bfp), 'the compressed copy is kept for the next one');
    B.Drive.forget(keyOf('videos/big.log'));
    assert.strictEqual(B.Drive.get('pc', keyOf('videos/big.log')), '');
    await until('big.log again, from the kept copy', function () { return B.got.length === 3; }, 15000);
    assert.ok((await bytesOf(B.got[2].blob)).equals(big));

    // 3. beam files into the drive: written into that folder under a free name
    function upl(n) { return seen.uploads.filter(function (u) { return u.name === n; }); }
    var note = Buffer.from('a note from the phone\n');
    assert.strictEqual(B.Drive.put('pc', 'docs', [new File([note], 'new.txt', { type: 'text/plain' })]), '');
    await until('placed', function () { var u = upl('new.txt')[0]; return u && u.state === 'placed'; }, 15000);
    assert.strictEqual(upl('new.txt')[0].path, 'docs/new.txt');
    assert.ok((await bytesOf(tree.read('docs/new.txt'))).equals(note));
    assert.strictEqual(B.Drive.put('pc', 'docs', [new File([Buffer.from('second')], 'new.txt', { type: 'text/plain' })]), '');
    await until('placed again', function () { return upl('new.txt').filter(function (u) { return u.state === 'placed'; }).length === 2; }, 15000);
    assert.strictEqual(upl('new.txt')[0].path, 'docs/new (2).txt', 'the name was taken');
    assert.strictEqual((await bytesOf(tree.read('docs/new (2).txt'))).toString(), 'second');
    await until('the index picks them up', function () { var d = seen.drives[0]; return d && ['docs/new.txt', 'docs/new (2).txt'].every(function (p) { return d.files.some(function (f) { return f.path === p; }); }); });

    // a big compressible upload travels gzipped and is unpacked before it's written; a new folder is made
    var huge = logLines(6000);
    assert.strictEqual(B.Drive.put('pc', 'uploads/logs', [new File([huge], 'huge.log', { type: 'text/plain' })]), '');
    await until('huge placed', function () { var u = upl('huge.log')[0]; return u && (u.state === 'placed' || u.state === 'error'); }, 20000);
    var hu = upl('huge.log')[0];
    assert.strictEqual(hu.state, 'placed', hu.err);
    assert.strictEqual(hu.path, 'uploads/logs/huge.log');
    assert.ok(hu.packed > 0 && hu.packed < huge.length / 4, 'sent packed: ' + hu.packed);
    assert.ok((await bytesOf(tree.read('uploads/logs/huge.log'))).equals(huge), 'written unpacked');

    // a folder from the network can't climb out of the drive
    assert.strictEqual(B.Drive.put('pc', '../../etc', [new File([Buffer.from('x')], 'x.txt')]), '');
    await until('placed safely', function () { var u = upl('x.txt')[0]; return u && u.state === 'placed'; }, 15000);
    assert.strictEqual(upl('x.txt')[0].path, 'etc/x.txt');
    assert.ok(tree.read('etc/x.txt'));

    // a beam to the drive's box that isn't an upload is turned away
    var J = B.L.send({ inst: PC.inst + '~d', name: 'Desktop PC' }, [{ blob: new Blob(['zz']), name: 'z.txt', mime: 'text/plain' }], {});
    await until('refused', function () { return J.over; }, 15000);
    assert.strictEqual(J.state, 'cancelled'); assert.strictEqual(J.err, 'Not a drive upload');

    B.Drive.clearUploads();
    assert.strictEqual(seen.uploads.length, 0);

    // 4. the index follows the folder: a changed file keeps its entry, a removed one goes
    tree.add('top.txt', Buffer.from('top level, now longer\n'), 'text/plain');
    await until('new size listed', function () { var f = seen.drives[0].files.filter(function (x) { return x.path === 'top.txt'; })[0]; return f && f.size === 22; });
    assert.ok(cloud.get(DV + '/f/' + keyOf('top.txt')), 'same key');
    tree.remove('docs/readme.md');
    await until('removed from the index', function () { return !seen.drives[0].files.some(function (x) { return x.path === 'docs/readme.md'; }); });
    assert.ok(!cloud.get(DV + '/f/' + keyOf('docs/readme.md')));
    await until('counts in the drive’s entry', function () { return seen.drives[0].count === seen.drives[0].files.length && PC.Drive.status().files === seen.drives[0].count; });

    // a file that vanished before the index caught up
    PC.Drive.stop('plugin');
    tree.remove('docs/new.txt');
    await PC.Drive.start('plugin');
    await until('drive running again', function () { return PC.Drive.status().state === 'running' && seen.drives[0].online; });
    if (seen.drives[0].files.some(function (x) { return x.path === 'docs/new.txt'; })) {
      var k = keyOf('docs/new.txt'), why = B.Drive.get('pc', k);
      if (!why) await until('refused: gone', function () { var p = B.Drive.pullOf(k); return p && p.state === 'error' && /no longer/.test(p.err); });
    }

    // 5. the drive's computer goes away: offline, nothing to get or put
    PC.Drive.stop('plugin');
    await until('offline', function () { return seen.drives[0] && !seen.drives[0].online; });
    assert.ok(/offline/.test(B.Drive.get('pc', keyOf('top.txt'))));
    assert.ok(/offline/.test(B.Drive.put('pc', '', [new File(['x'], 'y.txt')])));
    assert.ok(seen.drives[0].count > 0, 'still listed while it’s shared');

    // 6. stop sharing: gone from the list
    await PC.Drive.unlink();
    await until('drive gone', function () { return seen.drives.length === 0; });
    assert.ok(!cloud.get(DV));
    assert.strictEqual(PC.Drive.status().state, 'setup');
    assert.ok(!PC.kv.has('beamdrive:cfg') && !PC.kv.has('beamdrive:z:' + bfp));
    off(); offPC();
  } finally {
    PC.Drive.stop(); Object.assign(D.C, C0);
  }
});

(async function () {
  for (var i = 0; i < queue.length; i++) {
    try { await queue[i].fn(); passed++; } catch (e) { console.error('FAIL ' + queue[i].name + '\n' + (e.stack || e)); process.exitCode = 1; }
  }
  console.log((process.exitCode ? 'FAILED, ' : '') + 'beam-drop: ' + passed + ' passed');
  process.exit();
})();
