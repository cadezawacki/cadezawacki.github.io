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
test('drive: the index follows the folder — random ids, settled files in, folders at once, changes rewritten, gone out', function () {
  var S = D.C.SETTLE, t = 5000000, n = 0;
  function newKey() { return 'id' + String(++n).padStart(8, '0'); }
  var l = new Map([
    ['a.txt', { path: 'a.txt', name: 'a.txt', size: 1, mtime: 1, mime: 'text/plain' }],
    ['sub', { path: 'sub', name: 'sub', dir: true }],
    ['sub/b.bin', { path: 'sub/b.bin', name: 'b.bin', size: 2, mtime: 2 }],
    ['empty', { path: 'empty', name: 'empty', dir: true }]
  ]);
  var r = D.indexDiff({}, {}, l, t, newKey);
  assert.deepStrictEqual(r.put.map(function (e) { return [e.path, e.dir]; }).sort(), [['empty', true], ['sub', true]], 'folders go up at once, files settle first');
  var pub = {};
  function apply(res) {
    res.put.forEach(function (e) { pub[e.key] = e.dir ? { p: e.path, d: 1, h: e.fp } : { p: e.path, s: e.size, m: e.mtime, h: e.fp }; });
    res.del.forEach(function (k) { delete pub[k]; });
  }
  apply(r);
  r = D.indexDiff(pub, r.pend, l, t + S, newKey);
  assert.deepStrictEqual(r.put.map(function (e) { return e.path; }).sort(), ['a.txt', 'sub/b.bin']);
  r.put.forEach(function (e) {
    assert.ok(D.KEY_RE.test(e.key), 'a random id: ' + e.key);
    assert.notStrictEqual(e.key, D.pathKey(e.path), 'not a hash of the path');
  });
  apply(r);
  var keyA = Object.keys(pub).filter(function (k) { return pub[k].p === 'a.txt'; })[0];
  r = D.indexDiff(pub, r.pend, l, t + 2 * S, newKey);
  assert.ok(!r.put.length && !r.del.length && !r.changed, 'nothing new');
  var l2 = new Map(l); l2.set('a.txt', { path: 'a.txt', name: 'a.txt', size: 5, mtime: 9 }); l2.delete('sub/b.bin'); l2.delete('empty');
  r = D.indexDiff(pub, {}, l2, t + 3 * S, newKey);
  assert.strictEqual(r.del.length, 2, 'a gone file and a gone folder: out at once');
  assert.strictEqual(r.put.length, 0);
  apply(r);
  r = D.indexDiff(pub, r.pend, l2, t + 4 * S, newKey);
  assert.deepStrictEqual(r.put.map(function (e) { return [e.key, e.size]; }), [[keyA, 5]], 'changed: the same id, rewritten');
  // the folder keeps its id while it's there; a folder that comes back gets a new one
  var l3 = new Map(l2); l3.delete('sub');
  apply(r);
  var subKey = Object.keys(pub).filter(function (k) { return pub[k].p === 'sub'; })[0];
  r = D.indexDiff(pub, {}, l3, t + 5 * S, newKey); apply(r);
  r = D.indexDiff(pub, {}, l2, t + 6 * S, newKey);
  assert.ok(r.put.length === 1 && r.put[0].key !== subKey);
});
test('drive: entries and upload folders from the network are made safe', function () {
  assert.strictEqual(D.cleanPath('../../etc/passwd', K.safeName), 'etc/passwd');
  assert.strictEqual(D.cleanPath('a\\b/./c.txt', K.safeName), 'a/b/c.txt');
  assert.strictEqual(D.cleanPath('', K.safeName), '');
  assert.strictEqual(D.safeDir('/../x//y/', K.safeName), 'x/y');
  assert.strictEqual(D.safeDir('con/a', K.safeName), '_con/a', 'names Windows refuses');
  assert.strictEqual(D.safeDir('a/b/c/d/e/f/g/h/i/j', K.safeName).split('/').length, D.C.DRIVE_DEPTH);
  var e = D.validEntry('k3j9x0a2b4c6d8', { p: 'docs/../r.txt', s: 3, m: 7, t: 'text/plain', h: 'abc' }, K.safeName, K.safeMime);
  assert.deepStrictEqual([e.path, e.name, e.size, e.mtime, e.mime, !!e.dir], ['docs/r.txt', 'r.txt', 3, 7, 'text/plain', false]);
  var d = D.validEntry('k3j9x0a2b4c6d8', { p: 'docs/Empty', d: 1 }, K.safeName, K.safeMime);
  assert.deepStrictEqual([d.path, d.name, d.dir, d.size], ['docs/Empty', 'Empty', true, 0]);
  assert.strictEqual(D.validEntry('NOT-AN-ID!', { p: 'a', s: 1 }), null);
  assert.strictEqual(D.validEntry('short', { p: 'a', s: 1 }), null);
  assert.strictEqual(D.validEntry('k3j9x0a2b4c6d8', { p: '..', s: 1 }), null);
  assert.strictEqual(D.validEntry('k3j9x0a2b4c6d8', { p: 'a', s: -1 }), null);
});
test('drive: browsing — folders (empty ones too), kinds, sorting, name clashes, free names', function () {
  var E = function (p, s, m) { return { path: p, name: p.split('/').pop(), size: s, mtime: m || 0 }; };
  var all = [E('b.txt', 1, 5), E('A.txt', 2, 9), E('docs/x.md', 3, 7), E('docs/deep/y.md', 4, 8), E('Photos/1.jpg', 5, 1), E('file10.txt', 1), E('file9.txt', 1),
    { path: 'Empty', name: 'Empty', dir: true }, { path: 'docs/deep', name: 'deep', dir: true }];
  var top = D.tree(all, '');
  assert.deepStrictEqual(top.dirs.map(function (d) { return [d.name, d.files, d.size, d.mtime]; }), [['docs', 2, 7, 8], ['Empty', 0, 0, 0], ['Photos', 1, 5, 1]]);
  assert.deepStrictEqual(top.files.map(function (f) { return f.name; }), ['A.txt', 'b.txt', 'file9.txt', 'file10.txt'], 'natural order');
  var docs = D.tree(all, 'docs');
  assert.deepStrictEqual(docs.dirs.map(function (d) { return d.path; }), ['docs/deep']);
  assert.deepStrictEqual(docs.files.map(function (f) { return f.path; }), ['docs/x.md']);
  assert.deepStrictEqual(D.under(all, 'docs').map(function (f) { return f.path; }), ['docs/x.md', 'docs/deep/y.md']);
  assert.strictEqual(D.under(all, '').length, 7);
  assert.deepStrictEqual(['a.JPG', 'clip.mov', 'song.flac', 'r.pdf', 'main.py', 'b.tar.gz', 'x.bin'].map(function (n) { return D.kindOf(n, ''); }),
    ['image', 'video', 'audio', 'doc', 'text', 'archive', 'other']);
  assert.strictEqual(D.kindOf('noext', 'image/heic'), 'image');
  var rows = top.dirs.concat(top.files);
  assert.deepStrictEqual(D.sortRows(rows, 'size', true).map(function (r) { return r.name; }), ['docs', 'Photos', 'Empty', 'A.txt', 'b.txt', 'file9.txt', 'file10.txt'], 'folders first, then biggest');
  assert.deepStrictEqual(D.sortRows(rows, 'mtime', true).filter(function (r) { return !r.dir; }).map(function (r) { return r.name; }), ['A.txt', 'b.txt', 'file9.txt', 'file10.txt']);
  assert.deepStrictEqual(D.sortRows(rows, 'name', true).filter(function (r) { return !r.dir; }).map(function (r) { return r.name; }), ['file10.txt', 'file9.txt', 'b.txt', 'A.txt']);
  var c = D.clashes(all, '', ['a.txt', 'EMPTY', 'new.txt']);
  assert.deepStrictEqual(Object.keys(c).sort(), ['a.txt', 'empty']);
  assert.strictEqual(c['a.txt'].path, 'A.txt'); assert.ok(c.empty.dir);
  var taken = { 'a.txt': 1, 'a (2).txt': 1 };
  assert.strictEqual(D.freeName('A.txt', function (n) { return !!taken[n]; }), 'A (3).txt');
  assert.strictEqual(D.freeName('new.txt', function (n) { return !!taken[n]; }), 'new.txt');
});
test('search: >, >=, <, <=, = and a date (space optional) filter on modified time; the rest is words', function () {
  var now = new Date(2026, 11, 3, 15, 0, 0).getTime();   // Dec 3 2026, 3 pm local
  function at(y, m, d, h, mi) { return new Date(y, m - 1, d, h || 0, mi || 0).getTime(); }
  var q = D.parseQuery('report >=2026-11-01 < 2026-12-01', now);
  assert.strictEqual(q.text, 'report');
  assert.deepStrictEqual(q.conds.map(function (c) { return c.op; }), ['>=', '<']);
  assert.ok(q.test(at(2026, 11, 1, 0, 0)) && q.test(at(2026, 11, 30, 23, 59)));
  assert.ok(!q.test(at(2026, 10, 31, 23, 59)) && !q.test(at(2026, 12, 1, 0, 0)));
  assert.ok(!q.test(0), 'no modified time: no match');
  // a date alone is the whole day: > after it, <= up to its end, = within it
  assert.ok(!D.parseQuery('>2026-11-30', now).test(at(2026, 11, 30, 18)) && D.parseQuery('>2026-11-30', now).test(at(2026, 12, 1, 0, 1)));
  assert.ok(D.parseQuery('<=2026-11-30', now).test(at(2026, 11, 30, 23, 59)));
  assert.ok(D.parseQuery('=2026-11-30', now).test(at(2026, 11, 30, 12)) && !D.parseQuery('=2026-11-30', now).test(at(2026, 12, 1, 0)));
  // with a time: to the minute
  var t = D.parseQuery('> 2026-12-01 10:30', now);
  assert.strictEqual(t.text, '');
  assert.ok(!t.test(at(2026, 12, 1, 10, 30)) && t.test(at(2026, 12, 1, 10, 31)));
  assert.ok(D.parseQuery('>=2026-12-01T10:30', now).test(at(2026, 12, 1, 10, 30)));
  // US dates, today / yesterday / now, => and =<
  assert.ok(D.parseQuery('=11/30/2026', now).test(at(2026, 11, 30, 9)));
  assert.ok(D.parseQuery('>=12/1/26', now).test(at(2026, 12, 1)));
  assert.ok(D.parseQuery('>=today', now).test(at(2026, 12, 3, 0, 5)) && !D.parseQuery('>=today', now).test(at(2026, 12, 2, 23)));
  assert.ok(D.parseQuery('=yesterday', now).test(at(2026, 12, 2, 12)));
  assert.ok(D.parseQuery('<now', now).test(now - 1) && !D.parseQuery('<now', now).test(now + 60000));
  assert.deepStrictEqual(D.parseQuery('a =>2026-01-01 b =<2026-02-01', now).conds.map(function (c) { return c.op; }), ['>=', '<=']);
  assert.strictEqual(D.parseQuery('a =>2026-01-01 b', now).text, 'a b');
  // not a date: reported, and nothing it stood for matches
  var bad = D.parseQuery('>2026-02-30', now);
  assert.deepStrictEqual(bad.bad, ['>2026-02-30']);
  assert.strictEqual(D.parseQuery('size>5', now).conds.length, 0, 'not followed by a date: just words');
  assert.strictEqual(D.parseQuery('size>5', now).text, 'size>5');
});
test('driveignore: .gitignore rules', function () {
  function ig(rules, path, isDir) { return D.ignoreRules(rules).test(path, isDir); }
  var r = ['# comment', '', '*.log', 'node_modules/', '/build', 'docs/private/', '!keep.log', 'temp?.txt', 'img/*.jpg', '**/cache', 'a/**/z.txt', 'secret/**', '[Tt]humbs.db', '\\#hash.txt', '\\!bang.txt', 'space\\ '].join('\n');
  assert.ok(ig(r, 'x.log') && ig(r, 'deep/down/y.log'), 'no slash: any level');
  assert.ok(!ig(r, 'keep.log') && !ig(r, 'sub/keep.log'), '! brings it back (the last rule that matches wins)');
  assert.ok(ig(r, 'node_modules', true) && ig(r, 'a/node_modules', true) && ig(r, 'node_modules/x/y.js'), 'a folder rule hides what’s inside');
  assert.ok(!ig(r, 'node_modules', false), 'trailing /: folders only');
  assert.ok(ig(r, 'build', true) && ig(r, 'build/out.js') && !ig(r, 'src/build', true) && !ig(r, 'src/build/out.js'), 'leading /: the top only');
  assert.ok(ig(r, 'docs/private/x.md') && !ig(r, 'other/docs/private/x.md'), 'a slash in the middle anchors to the top');
  assert.ok(ig(r, 'temp1.txt') && !ig(r, 'temp12.txt'), '? is one character');
  assert.ok(ig(r, 'img/a.jpg') && !ig(r, 'img/sub/a.jpg') && !ig(r, 'other/img/a.jpg'), '* stays within a folder');
  assert.ok(ig(r, 'cache', true) && ig(r, 'x/y/cache', true) && ig(r, 'x/cache/f.bin'), '**/ : in any folder');
  assert.ok(ig(r, 'a/z.txt') && ig(r, 'a/b/c/z.txt') && !ig(r, 'b/z.txt'), 'a/**/b: zero or more folders between');
  assert.ok(ig(r, 'secret/x') && ig(r, 'secret/a/b') && !ig(r, 'secret', true), 'x/** : everything inside, not x itself');
  assert.ok(ig(r, 'thumbs.db') && ig(r, 'Thumbs.db'), 'classes');
  assert.ok(ig(r, '#hash.txt') && ig(r, '!bang.txt'), 'escaped # and !');
  assert.ok(ig(r, 'space ') && !ig(r, 'space'), 'an escaped trailing space stays');
  assert.ok(ig(r, 'X.LOG'), 'case doesn’t matter (like Windows / macOS folders)');
  // what a folder hides can't come back from inside it — but a folder can be brought back
  var r2 = 'logs/\n!logs/keep.txt\n*.tmp\n!important.tmp\n/out/*\n!/out/keep/';
  assert.ok(ig(r2, 'logs/keep.txt'), 'the folder is ignored: its files stay ignored');
  assert.ok(!ig(r2, 'important.tmp') && ig(r2, 'x.tmp'));
  assert.ok(ig(r2, 'out/a.js') && !ig(r2, 'out/keep', true) && !ig(r2, 'out/keep/k.js'), '/out/* then !/out/keep/');
  var neg = D.ignoreRules('[!a]bc');
  assert.ok(neg.test('xbc') && !neg.test('abc'), '[!…] negates');
  assert.strictEqual(D.ignoreRules('# only comments\n\n').rules.length, 0);
  assert.ok(!D.ignoreRules('').test('anything'));
});
test('links: what can be downloaded, and what the file gets called', function () {
  assert.deepStrictEqual(D.checkLink('https://x.com/a.zip', true), { url: 'https://x.com/a.zip', alt: '' });
  assert.deepStrictEqual(D.checkLink('  http://x.com/a.zip ', true), { url: 'https://x.com/a.zip', alt: 'http://x.com/a.zip' }, 'a secure page tries https');
  assert.deepStrictEqual(D.checkLink('http://x.com/a.zip', false), { url: 'http://x.com/a.zip', alt: '' });
  assert.strictEqual(D.checkLink('example.com/f.pdf').url, 'https://example.com/f.pdf', 'no scheme: https');
  ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/plain,hi', 'ftp://x.com/a'].forEach(function (u) { assert.ok(/Only http and https/.test(D.checkLink(u).why), u); });
  assert.ok(D.checkLink('').why && D.checkLink('https://').why);
  assert.ok(/user name or password/.test(D.checkLink('https://me:pw@x.com/a').why));
  var n = function (typed, cd, url, type) { return D.linkName(typed, cd, url, type, K.safeName); };
  assert.strictEqual(n('My name.bin', 'attachment; filename="x.y"', 'https://x/z.q', ''), 'My name.bin', 'typed wins');
  assert.strictEqual(n('', 'attachment; filename="Report 2026.pdf"', 'https://x/y', ''), 'Report 2026.pdf');
  assert.strictEqual(n('', "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf; filename=\"resume.pdf\"", 'https://x/y', ''), 'résumé.pdf', 'the encoded name first');
  assert.strictEqual(n('', 'attachment; filename=plain.txt', 'https://x/y', ''), 'plain.txt');
  assert.strictEqual(n('', '', 'https://x.com/dl/My%20File.tar.gz?token=1', ''), 'My File.tar.gz', 'from the link, query left off');
  assert.strictEqual(n('', '', 'https://x.com/download', 'application/pdf; charset=binary'), 'download.pdf', 'an extension from the type');
  assert.strictEqual(n('', '', 'https://x.com/', 'image/png'), 'download.png');
  assert.strictEqual(n('', 'attachment; filename="../../etc/passwd"', 'https://x/y', ''), 'passwd', 'no climbing out');
  assert.strictEqual(n('', '', 'https://x.com/.htaccess', ''), '_.htaccess', 'no hidden files');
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
test('manifest: Beam, its receiver and Drive precache what they load', function () {
  var mods = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'manifest.json'), 'utf8')).modules;
  var need = {
    beam: ['beam-core.js', 'beam-link.js', 'beam-drop-core.js', 'beam-drop.js'],
    'beam-recv': ['beam-core.js', 'beam-link.js', 'beam-drop-core.js', 'beam-drop.js', 'beam-drive.js'],
    drive: ['beam-core.js', 'beam-link.js', 'beam-drop-core.js', 'beam-drop.js', 'beam-drive.js']
  };
  Object.keys(need).forEach(function (id) {
    var m = mods.filter(function (x) { return x.id === id; })[0];
    assert.ok(m, id + ' is in the manifest');
    need[id].forEach(function (f) {
      assert.ok(m.precache.indexOf('widgets/beam/' + f) >= 0, id + ' precaches ' + f);
    });
    m.precache.concat([m.entry, m.css].filter(Boolean)).forEach(function (f) { assert.ok(fs.existsSync(path.join(__dirname, '..', '..', f)), f + ' exists'); });
  });
  assert.ok(mods.filter(function (x) { return x.id === 'beam'; })[0].precache.indexOf('widgets/beam/beam-drive.js') < 0, 'Beam itself no longer has a drive tab…');
  var beam = fs.readFileSync(path.join(__dirname, 'beam.js'), 'utf8');
  assert.ok(beam.indexOf('data-tab="drive"') < 0 && beam.indexOf('beam-drive.js') < 0, '…the Drive widget has (widgets/drive/drive.test.js)');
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
// An in-memory Realtime Database: values, listeners, .info/connected, and onDisconnect (run by setConnected(false)).
function Cloud() {
  var root = { '.info': { connected: true } }, ls = [], key = 0, od = {};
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
      get root() { return ref(''); },
      set: function (v) { put(p, v); return Promise.resolve(); },
      update: function (o) { Object.keys(o).forEach(function (k) { put(p + '/' + k, o[k]); }); return Promise.resolve(); },
      remove: function () { put(p, null); return Promise.resolve(); },
      push: function (v) { var k = 'k' + String(++key).padStart(8, '0'); put(p + '/' + k, v); return Promise.resolve(ref(p + '/' + k)); },
      on: function (t, fn) { var l = { p: p, t: t, fn: fn, seen: {}, last: undefined }; ls.push(l); setTimeout(fire, 0); fn.__l = l; return fn; },
      off: function (t, fn) { if (fn && fn.__l) { fn.__l.dead = true; ls = ls.filter(function (x) { return x !== fn.__l; }); } },
      onDisconnect: function () { return { remove: function () { od[p] = 1; return Promise.resolve(); }, cancel: function () { delete od[p]; return Promise.resolve(); } }; }
    };
  }
  // the connection drops (the server runs every onDisconnect) or comes back
  function setConnected(up) {
    if (!up) { var paths = Object.keys(od); od = {}; paths.forEach(function (q) { put(q, null); }); }
    put('.info/connected', !!up);
  }
  return { ref: ref, get: get, put: put, setConnected: setConnected };
}
// A folder as the File System Access API shows it: subfolders, files, writing.
function Tree(name) {
  var root = { kind: 'directory', name: name, entries: {} }, mt = Date.now(), perm = { v: 'granted' };
  function nf(n) { var e = new Error(n + ' was not found'); e.name = 'NotFoundError'; return e; }
  function dirHandle(node) {
    return {
      kind: 'directory', name: node.name,
      values: async function* () {
        if (perm.v !== 'granted') throw denied();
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
      removeEntry: async function (n) { if (!node.entries[n]) throw nf(n); delete node.entries[n]; },
      queryPermission: async function () { return perm.v; }, requestPermission: async function () { perm.v = 'granted'; return perm.v; }
    };
  }
  function denied() { var e = new Error('The request is not allowed'); e.name = 'NotAllowedError'; return e; }
  function fileHandle(parent, n) {
    return {
      kind: 'file', name: n,
      getFile: async function () { if (perm.v !== 'granted') throw denied(); var c = parent.entries[n]; if (!c || c.kind !== 'file') throw nf(n); return c.file; },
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
    isDir: function (p) { var w = walk(p, false), c = w && w.dir.entries[w.name]; return !!(c && c.kind === 'directory'); },
    // Chrome takes the folder back (a tab in the background a while): reads fail until it's allowed again
    revoke: function () { perm.v = 'prompt'; },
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
  // rooms (this account's notes): what the drive reads its driveignore rules from
  var roomText = {}, roomCbs = [], switched = [];
  win.Cade.roomsApi = {
    list: function () { return Object.keys(roomText); },
    read: async function (n) { return Object.prototype.hasOwnProperty.call(roomText, n) ? roomText[n] : null; },
    write: async function (n, t, o) {
      if (!Object.prototype.hasOwnProperty.call(roomText, n) && !(o && o.create)) throw new Error('No room named ' + n);
      roomText[n] = t; roomCbs.slice().forEach(function (cb) { cb(n, t, {}); });
    },
    onChange: function (cb) { roomCbs.push(cb); return function () { roomCbs = roomCbs.filter(function (x) { return x !== cb; }); }; },
    watch: function () { return function () {}; },
    switchRoom: function (n) { switched.push(n); }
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
  var rooms = { text: roomText, switched: switched, set: function (n, t) { return win.Cade.roomsApi.write(n, t, { create: true }); } };
  return { win: win, doc: doc, L: L, Drop: win.__cadeBeamDrop, Drive: win.__cadeBeamDrive, got: got, kv: kv, inst: id + '-t1', rooms: rooms };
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

    // while the page is hidden (a locked screen) the folder is still checked; a dropped connection heals by itself
    A.Drop.kit.POLL_HIDDEN = 80;
    A.doc.visibilityState = 'hidden';
    folder.add('while-locked.txt', Buffer.from('saved while locked'), 'text/plain');
    await until('offered while hidden', function () { return offerOf('while-locked.txt'); }, 8000);
    A.doc.visibilityState = 'visible';
    cloud.setConnected(false);
    await until('host offline', function () { var o = offerOf('while-locked.txt'); return o && !o.online; });
    cloud.setConnected(true);
    await until('host online again', function () { var o = offerOf('while-locked.txt'); return o && o.online; });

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
    A.Drop.kit.POLL_HIDDEN = 60000; A.Drop.stop(); Object.assign(D.C, C0);
  }
});

test('end to end: a shared drive — listed under random ids, files fetched into the asking device, uploads replace or keep both, new folders, survives a dropped connection and says when it needs your OK', async function () {
  var C0 = fast();
  var cloud = Cloud(), tree = Tree('Projects');
  var readme = Buffer.from('# read me\n'.repeat(20)), top = Buffer.from('top level\n'), big = logLines(5000);
  tree.add('docs/readme.md', readme, 'text/markdown');
  tree.add('top.txt', top, 'text/plain');
  tree.add('videos/big.log', big, 'text/plain');
  tree.add('.git/config', Buffer.from('hidden'), '');
  var PC = device(cloud, 'pc', 'Desktop PC', 'desktop', { drive: tree });
  var B = device(cloud, 'phone', 'iPhone', 'phone', null);
  var DV = 'rooms/__cade_bm_fp/vd/pc', X = PC.Drop.kit, P0 = X.POLL_HIDDEN;
  try {
    assert.ok(PC.Drive.supported() && !B.Drive.supported(), 'sharing needs desktop + the File System Access API');
    assert.strictEqual((await B.Drive.load()).state, 'unsupported');
    assert.strictEqual((await PC.Drive.load()).state, 'setup');
    await PC.Drive.start('plugin');
    assert.strictEqual((await PC.Drive.link()).name, 'Projects');
    await until('drive running', function () { return PC.Drive.status().state === 'running'; });
    await until('index written', function () { return PC.Drive.status().files === 3 && PC.Drive.status().dirs === 2; });
    assert.strictEqual(PC.Drive.status().bytes, readme.length + top.length + big.length);

    // nothing in the cloud is a hash of a path: ids are random
    var ids = Object.keys(cloud.get(DV + '/f'));
    assert.strictEqual(ids.length, 5, '3 files + docs/ + videos/ (not .git)');
    ['docs/readme.md', 'top.txt', 'videos/big.log', 'docs', 'videos'].forEach(function (p) { assert.ok(ids.indexOf(D.pathKey(p)) < 0, p); });
    ids.forEach(function (k) { assert.ok(D.KEY_RE.test(k)); assert.ok(cloud.get(DV + '/f/' + k).s.charAt(0) === 'S', 'sealed'); });

    var seen = null, seenPC = null, pulls = {};
    var off = B.Drive.watch(function (v) {
      seen = v;
      (v.drives[0] ? v.drives[0].entries : []).forEach(function (e) { var p = B.Drive.pullOf(e.key); if (p) (pulls[e.path] = pulls[e.path] || {})[p.state] = 1; });
    });
    var offPC = PC.Drive.watch(function (v) { seenPC = v; });
    var dv = await until('the drive on the phone', function () { return seen && seen.drives[0] && seen.drives[0].count === 3 && seen.drives[0]; });
    assert.deepStrictEqual([dv.did, dv.folder, dv.host, dv.online, dv.ready, dv.needsOk, dv.bytes], ['pc', 'Projects', 'Desktop PC', true, true, false, readme.length + top.length + big.length]);
    function entry(p) { return seen.drives[0] && seen.drives[0].entries.filter(function (x) { return x.path === p; })[0]; }
    function keyOf(p) { return entry(p).key; }
    var e = entry('docs/readme.md');
    assert.deepStrictEqual([e.name, e.size, e.mtime, e.mime], ['readme.md', readme.length, tree.read('docs/readme.md').lastModified, 'text/markdown']);
    assert.ok(entry('docs').dir && entry('videos').dir);
    assert.deepStrictEqual(D.tree(dv.entries, '').dirs.map(function (d) { return d.name; }), ['docs', 'videos']);
    await sleep(50);
    // the sharing computer sees its own drive too: first, from what it publishes
    var mine = await until('own drive on the PC', function () { return seenPC && seenPC.drives[0] && seenPC.drives[0].count === 3 && seenPC.drives[0]; });
    assert.deepStrictEqual([seenPC.drives.length, mine.mine, mine.did, mine.folder, mine.ready, mine.entries.length], [1, true, 'pc', 'Projects', true, 5]);
    assert.deepStrictEqual(mine.entries.map(function (x) { return x.path; }).sort(), dv.entries.map(function (x) { return x.path; }).sort(), 'the same list the phone sees');
    var mk = mine.entries.filter(function (x) { return x.path === 'docs/readme.md'; })[0].key;
    assert.ok((await bytesOf(await PC.Drive.localFile(mk))).equals(readme), 'its files read straight from the folder');
    assert.strictEqual(PC.Drive.get('pc', mk), 'It’s on this computer already');
    // uploads and new folders on its own drive go straight in, and reach the other devices
    assert.strictEqual(PC.Drive.put('pc', 'docs', [new File([Buffer.from('from the PC itself')], 'local.txt', { type: 'text/plain' })]), '');
    await until('placed locally', function () { var u = seenPC.uploads.filter(function (x) { return x.name === 'local.txt'; })[0]; return u && u.state === 'placed'; });
    assert.strictEqual((await bytesOf(tree.read('docs/local.txt'))).toString(), 'from the PC itself');
    assert.strictEqual(await PC.Drive.mkdir('pc', '', 'Made here'), 'Made here');
    assert.ok(tree.isDir('Made here'));
    await until('the phone sees both', function () { var es = seen.drives[0].entries; return ['docs/local.txt', 'Made here'].every(function (p) { return es.some(function (x) { return x.path === p; }); }); });
    PC.Drive.clearUploads();

    // 1. fetch a small file: kept by the asking device (not its Inbox)
    function held(p) { return seen.held.filter(function (h) { return h.path === p; })[0]; }
    assert.strictEqual(B.Drive.get('pc', keyOf('top.txt')), '');
    var h = await until('top.txt held here', function () { return held('top.txt'); }, 15000);
    assert.ok((await bytesOf(await B.Drive.heldBlob(h.id))).equals(top));
    assert.deepStrictEqual([h.did, h.key, h.name, h.size, h.host, h.folder], ['pc', keyOf('top.txt'), 'top.txt', top.length, 'Desktop PC', 'Projects']);
    assert.strictEqual(B.got.length, 0, 'nothing went to the Inbox');
    await until('the fetch is over', function () { return seen.fetch && !seen.fetch.active; });
    assert.deepStrictEqual([seen.fetch.files, seen.fetch.done, seen.fetch.failed], [1, 1, 0]);
    assert.deepStrictEqual(seen.fetch.arrived, [h.id], 'the session knows what came (the widget offers Copy for it on the bar)');
    assert.ok(!seen.fstate[keyOf('top.txt')] && B.Drive.pullOf(keyOf('top.txt')) === null, 'nothing left pending');
    assert.strictEqual(B.Drive.get('pc', 'zzzzzzzzzzzzzz'), 'That file is no longer in the drive');
    assert.strictEqual(B.Drive.get('pc', keyOf('docs')), 'That file is no longer in the drive', 'a folder isn’t fetched');

    // 2. a big compressible one is gzipped there first (the phone hears how far), unpacked here
    assert.strictEqual(B.Drive.get('pc', keyOf('videos/big.log')), '');
    var hb = await until('big.log held', function () { return held('videos/big.log'); }, 15000);
    assert.ok((await bytesOf(await B.Drive.heldBlob(hb.id))).equals(big), 'unpacked to the same bytes');
    assert.strictEqual(hb.mime, 'text/plain');
    assert.ok(pulls['videos/big.log'].prep, 'the phone saw “compressing there”');
    var bfp = D.fingerprint('videos/big.log', big.length, tree.read('videos/big.log').lastModified);
    assert.ok(PC.kv.has('beamdrive:z:' + bfp), 'the compressed copy is kept for the next one');
    // × removes it from this device only
    await B.Drive.unhold(hb.id);
    assert.ok(!held('videos/big.log') && !(await B.Drive.heldBlob(hb.id)));
    assert.strictEqual(B.Drive.pullOf(keyOf('videos/big.log')), null);
    assert.ok(tree.read('videos/big.log'), 'still in the drive');

    // an older client (no rx) still gets it the old way, through the Inbox
    await B.L.sendSig(PC.inst + '~d', { t: 'pull', w: 'drive', o: keyOf('top.txt'), n: 'iPhone', k: 'phone' });
    await until('inbox copy', function () { return B.got.length === 1; }, 15000);
    assert.ok((await bytesOf(B.got[0].blob)).equals(top));

    // 3. uploads: a new name goes in as is; a taken name: keep both, or replace; skip sends nothing
    function upl(n) { return seen.uploads.filter(function (u) { return u.name === n; }); }
    var note = Buffer.from('a note from the phone\n');
    assert.deepStrictEqual(D.clashes(seen.drives[0].entries, 'docs', ['new.txt']), {});
    assert.strictEqual(B.Drive.put('pc', 'docs', [new File([note], 'new.txt', { type: 'text/plain' })]), '');
    await until('placed', function () { var u = upl('new.txt')[0]; return u && u.state === 'placed'; }, 15000);
    assert.strictEqual(upl('new.txt')[0].path, 'docs/new.txt');
    assert.ok((await bytesOf(tree.read('docs/new.txt'))).equals(note));
    await until('the index has it', function () { return entry('docs/new.txt'); });
    assert.deepStrictEqual(Object.keys(D.clashes(seen.drives[0].entries, 'docs', ['NEW.txt'])), ['new.txt'], 'the widget sees the clash');
    assert.strictEqual(B.Drive.put('pc', 'docs', [new File([Buffer.from('second')], 'new.txt')], { 'new.txt': 'keep' }), '');
    await until('kept both', function () { return upl('new.txt').filter(function (u) { return u.state === 'placed'; }).length === 2; }, 15000);
    assert.strictEqual(upl('new.txt')[0].path, 'docs/new (2).txt');
    assert.strictEqual((await bytesOf(tree.read('docs/new (2).txt'))).toString(), 'second');
    assert.strictEqual(B.Drive.put('pc', 'docs', [new File([Buffer.from('third, replacing')], 'NEW.txt')], { 'new.txt': 'replace' }), '');
    await until('replaced', function () { return upl('NEW.txt').filter(function (u) { return u.state === 'placed'; }).length === 1; }, 15000);
    assert.deepStrictEqual([upl('NEW.txt')[0].path, upl('NEW.txt')[0].replaced], ['docs/new.txt', true], 'written over the file, its name as spelled there');
    assert.strictEqual((await bytesOf(tree.read('docs/new.txt'))).toString(), 'third, replacing');
    var before = seen.uploads.length;
    assert.strictEqual(B.Drive.put('pc', 'docs', [new File(['x'], 'new.txt')], { 'new.txt': 'skip' }), '');
    assert.strictEqual(seen.uploads.length, before, 'skipped: nothing sent');
    // a folder of that name is never replaced
    assert.strictEqual(B.Drive.put('pc', '', [new File([Buffer.from('not a folder')], 'docs')], { docs: 'replace' }), '');
    await until('placed beside the folder', function () { var u = upl('docs')[0]; return u && u.state === 'placed'; }, 15000);
    assert.strictEqual(upl('docs')[0].path, 'docs (2)');
    assert.ok(tree.isDir('docs'));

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

    // a beam to the drive's box that isn't an upload is turned away
    var J = B.L.send({ inst: PC.inst + '~d', name: 'Desktop PC' }, [{ blob: new Blob(['zz']), name: 'z.txt', mime: 'text/plain' }], {});
    await until('refused', function () { return J.over; }, 15000);
    assert.strictEqual(J.state, 'cancelled'); assert.strictEqual(J.err, 'Not a drive upload');
    B.Drive.clearUploads();
    assert.strictEqual(seen.uploads.length, 0);

    // several files at once: one beam for the small ones, a big one on its own — one progress for all
    var jobsIn = {};
    var offJobs = B.L.onJobs(function (J) { if (J.dir === 'in') jobsIn[J.x] = 1; });
    var manyPaths = ['docs/new.txt', 'docs/new (2).txt', 'etc/x.txt', 'uploads/logs/huge.log'];
    await until('the uploads are listed', function () { return manyPaths.every(function (p) { return entry(p); }); });
    var many = manyPaths.map(keyOf);
    var fetchSeen = [];
    var offF = B.Drive.watch(function (v) { if (v.fetch) fetchSeen.push(v.fetch); });
    assert.strictEqual(B.Drive.getMany('pc', many), '');
    assert.ok(many.every(function (k) { return seen.fstate[k] || held2(k); }), 'each row knows it’s on its way');
    function held2(k) { return seen.held.some(function (h) { return h.key === k; }); }
    await until('all four held', function () { return many.every(held2); }, 20000);
    await until('the session is over', function () { return seen.fetch && !seen.fetch.active; });
    assert.deepStrictEqual([seen.fetch.files, seen.fetch.done, seen.fetch.failed, Math.round(seen.fetch.pct)], [4, 4, 0, 100]);
    assert.deepStrictEqual(seen.fetch.arrived.slice().sort(), many.map(function (k) { return 'pc:' + k; }).sort(), 'all four came, in this session only');
    assert.strictEqual(seen.fetch.bytes, many.reduce(function (n, k) { return n + entry(seen.drives[0].entries.filter(function (x) { return x.key === k; })[0].path).size; }, 0));
    assert.ok(fetchSeen.some(function (f) { return f.active && f.pct > 0 && f.pct < 100; }) || fetchSeen.length > 2, 'progress in between');
    assert.ok(fetchSeen.every(function (f, i) { return i === 0 || f.pct >= fetchSeen[i - 1].pct - 0.001 || !fetchSeen[i - 1].active; }), 'one bar, only going up');
    assert.strictEqual(Object.keys(jobsIn).length, 2, 'two beams: the three small files together, the big one alone');
    var hh = seen.held.filter(function (x) { return x.path === 'uploads/logs/huge.log'; })[0];
    assert.ok((await bytesOf(await B.Drive.heldBlob(hh.id))).equals(huge), 'the big one unpacked');
    assert.strictEqual((await bytesOf(await B.Drive.heldBlob(seen.held.filter(function (x) { return x.path === 'docs/new (2).txt'; })[0].id))).toString(), 'second');
    offJobs(); offF();
    B.Drive.clearFetch();
    assert.strictEqual(seen.fetch, null);
    // asked for again while here: fetched again (a newer copy); a file the drive no longer has fails alone
    var gone = keyOf('docs/readme.md'), still = keyOf('top.txt');
    delete PC.Drive._V.files[gone];   // the drive's computer no longer has it, the list here still shows it
    assert.strictEqual(B.Drive.getMany('pc', [gone, still]), '');
    await until('one failed, one came', function () { return seen.fetch && !seen.fetch.active; }, 15000);
    assert.deepStrictEqual([seen.fetch.done, seen.fetch.failed], [1, 1]);
    assert.deepStrictEqual(seen.fstate[gone], { state: 'error', err: 'No longer in the drive' });
    assert.strictEqual(seen.fetch.errors[0].why, 'No longer in the drive');
    B.Drive.clearFetch();
    assert.ok(!seen.fstate[gone], 'cleared with the session');
    var before2 = seen.drives[0].entries.map(function (x) { return x.key; });
    PC.Drive.syncNow(true);   // (the drive's own list put right again: every entry under a new id, at once)
    await until('rewritten after the test edit', function () {
      var es = seen.drives[0].entries;
      return es.length >= before2.length && es.every(function (x) { return before2.indexOf(x.key) < 0; }) && !!entry('docs/readme.md') && !!entry('top.txt');
    });

    // driveignore: a room of .gitignore rules every shared drive follows, changes picked up as they happen
    assert.strictEqual(PC.Drive.status().ignoreRules, 0);
    await PC.rooms.set('driveignore', '# no logs\n*.log\nuploads/\n!keep.log\n');
    await until('ignored files leave the list', function () { return !entry('videos/big.log') && !entry('uploads/logs/huge.log') && !entry('uploads'); });
    assert.ok(entry('top.txt') && entry('docs/new.txt'), 'the rest stays');
    assert.strictEqual(PC.Drive.status().ignoreRules, 3);
    assert.ok(PC.Drive.status().ignored >= 2, 'counted: ' + PC.Drive.status().ignored);
    tree.add('keep.log', Buffer.from('kept'), 'text/plain');
    tree.add('more.log', Buffer.from('not kept'), 'text/plain');
    await until('! brings one back', function () { return entry('keep.log'); });
    assert.ok(!entry('more.log'));
    await PC.rooms.set('driveignore', '');
    await until('back once the rule goes', function () { return entry('videos/big.log') && entry('uploads/logs/huge.log') && entry('more.log'); });
    // editing it: opened (made with a how-to the first time)
    delete PC.rooms.text.driveignore;
    await PC.Drive.editIgnore();
    assert.ok(/driveignore/.test(PC.rooms.text.driveignore) && /node_modules\//.test(PC.rooms.text.driveignore));
    assert.deepStrictEqual(PC.rooms.switched, ['driveignore']);
    await until('only comments: nothing hidden', function () { return PC.Drive.status().ignoreRules === 0 && entry('videos/big.log'); });

    // 4. new folders: made there, listed (empty), and a name taken by a file says so
    assert.strictEqual(await B.Drive.mkdir('pc', 'docs', 'Empty one'), 'docs/Empty one');
    assert.ok(tree.isDir('docs/Empty one'));
    await until('listed while empty', function () { var d = entry('docs/Empty one'); return d && d.dir; });
    assert.deepStrictEqual(D.tree(seen.drives[0].entries, 'docs').dirs.map(function (d) { return [d.name, d.files]; }), [['Empty one', 0]]);
    assert.strictEqual(await B.Drive.mkdir('pc', 'docs', 'EMPTY ONE'), 'docs/Empty one', 'already there: that one');
    await assert.rejects(B.Drive.mkdir('pc', 'docs', 'new.txt'), /A file called new\.txt is already there/);
    assert.strictEqual(await B.Drive.mkdir('pc', '', '.secret'), '_.secret', 'a dot folder wouldn’t be listed: made visible');

    // 5. the index follows the folder: a changed file keeps its id, a removed one goes
    var topKey = keyOf('top.txt');
    tree.add('top.txt', Buffer.from('top level, now longer\n'), 'text/plain');
    await until('new size listed', function () { var f = entry('top.txt'); return f && f.size === 22; });
    assert.strictEqual(keyOf('top.txt'), topKey, 'same id');
    assert.ok(seen.held.some(function (x) { return x.path === 'top.txt' && x.fp !== entry('top.txt').fp; }), 'the copy here is now older than the drive’s (matched by path: ids change on a full rewrite)');
    tree.remove('docs/readme.md');
    await until('removed from the index', function () { return !entry('docs/readme.md'); });
    await until('counts in the drive’s entry', function () { return seen.drives[0].count === PC.Drive.status().files; });

    // while the page is hidden (a locked screen) the folder is still checked
    X.POLL_HIDDEN = 80;
    PC.doc.visibilityState = 'hidden';
    tree.add('while-locked.txt', Buffer.from('added while locked'), 'text/plain');
    await until('indexed while hidden', function () { return entry('while-locked.txt'); }, 8000);
    PC.doc.visibilityState = 'visible';

    // 6. the connection drops (the server removes its presence), then comes back: online again by itself
    cloud.setConnected(false);
    await until('offline while disconnected', function () { return !seen.drives[0].online; });
    assert.ok(/offline/.test(B.Drive.get('pc', topKey)));
    cloud.setConnected(true);
    await until('online again', function () { return seen.drives[0].ready; });
    assert.strictEqual(typeof cloud.get(DV + '/on').s, 'string', 'presence written in full again');

    // 7. Chrome takes the folder back: the phone is told why, and Reconnect there fixes it
    tree.revoke();
    PC.Drive.syncNow();
    await until('needs your OK', function () { return seen.drives[0].needsOk; });
    assert.strictEqual(PC.Drive.status().state, 'permission');
    assert.ok(/Allow on every visit/.test(B.Drive.get('pc', topKey)));
    assert.ok(/Allow on every visit/.test(B.Drive.put('pc', '', [new File(['x'], 'y.txt')])));
    assert.ok(await PC.Drive.reconnect());
    await until('ready again', function () { return seen.drives[0].ready; });
    assert.strictEqual(PC.Drive.status().state, 'running');

    // a full rewrite (Check now): every entry under a new id, none left behind
    var oldIds = Object.keys(cloud.get(DV + '/f')).sort();
    PC.Drive.syncNow(true);
    await until('rewritten', function () { var n = Object.keys(cloud.get(DV + '/f') || {}); return n.length === oldIds.length && n.every(function (k) { return oldIds.indexOf(k) < 0; }); });

    // 8. the drive's computer goes away: offline, nothing to get or put
    PC.Drive.stop('plugin');
    await until('offline', function () { return seen.drives[0] && !seen.drives[0].online; });
    assert.ok(/offline/.test(B.Drive.get('pc', keyOf('top.txt'))));
    assert.ok(/offline/.test(B.Drive.put('pc', '', [new File(['x'], 'y.txt')])));
    await assert.rejects(B.Drive.mkdir('pc', '', 'x'), /offline/);
    assert.ok(seen.drives[0].count > 0, 'still listed while it’s shared');

    // 9. stop sharing: gone from the list; what this device kept stays until removed
    await PC.Drive.unlink();
    await until('drive gone', function () { return seen.drives.length === 0; });
    assert.ok(!cloud.get(DV));
    assert.strictEqual(PC.Drive.status().state, 'setup');
    assert.ok(!PC.kv.has('beamdrive:cfg') && !PC.kv.has('beamdrive:z:' + bfp));
    assert.strictEqual(seen.held.length, 5, 'top.txt, and the four fetched together, are still here');
    await B.Drive.clearHeld();
    assert.strictEqual(seen.held.length, 0);
    off(); offPC();
  } finally {
    X.POLL_HIDDEN = P0; PC.Drive.stop(); Object.assign(D.C, C0);
  }
});

// A stand-in web for the drive's computer: url → { body, headers, status, cors: false (the site says no to pages), stream }.
function Web(routes) {
  var calls = [];
  function fetch(url, opts) {
    opts = opts || {};
    calls.push([url, opts.mode]);
    if (opts.signal && opts.signal.aborted) return Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    var r = routes[url];
    if (!r) return Promise.reject(new TypeError('Failed to fetch'));                       // nobody there
    if (opts.mode === 'no-cors') return Promise.resolve({ type: 'opaque', ok: false, status: 0 });
    if (r.cors === false) return Promise.reject(new TypeError('Failed to fetch'));         // there, but pages may not read it
    var body = r.stream ? r.stream(opts.signal) : new Blob([r.body || '']).stream();
    return Promise.resolve(new Response(body, { status: r.status || 200, headers: r.headers || {} }));
  }
  fetch.calls = calls;
  return fetch;
}
test('end to end: links — the drive’s computer downloads a file from the web into the folder; the asker watches it happen', async function () {
  var C0 = fast();
  var cloud = Cloud(), tree = Tree('Projects');
  tree.add('docs/a.txt', Buffer.from('a'), 'text/plain');
  var PC = device(cloud, 'pc', 'Desktop PC', 'desktop', { drive: tree });
  var B = device(cloud, 'phone', 'iPhone', 'phone', null);
  var pdf = Buffer.from('%PDF-1.7 a report\n'.repeat(400)), csv = Buffer.from('a,b\n1,2\n');
  var hold = { release: null };
  PC.win.fetch = Web({
    'https://files.test/pub/Report%202026.pdf': { body: pdf, headers: { 'content-type': 'application/pdf', 'content-length': String(pdf.length) } },
    'https://files.test/get?id=7': { body: csv, headers: { 'content-disposition': 'attachment; filename="data.csv"', 'content-type': 'text/csv' } },
    'https://files.test/get?id=8': { body: 'newer,csv\n', headers: { 'content-disposition': 'attachment; filename="data.csv"' } },
    'https://files.test/pub/plain.txt': { body: 'over https' },
    'https://nocors.test/f.zip': { cors: false, body: 'zip' },
    'https://files.test/missing.bin': { status: 404, body: 'nope' },
    ['https://proxy.test/?u=' + encodeURIComponent('https://nocors.test/f.zip')]: { body: 'zip via proxy' },
    'https://files.test/slow.iso': { headers: { 'content-length': '100000' }, stream: function (signal) {
      var sent = false;
      return new ReadableStream({ pull: function (c) {
        if (!sent) { sent = true; c.enqueue(new Uint8Array(1000)); return; }
        return new Promise(function (res) { hold.release = res; if (signal) signal.addEventListener('abort', function () { res(); }); });
      } });
    } }
  });
  var DL = 'rooms/__cade_bm_fp/vd/pc/dl';
  try {
    await PC.Drive.start('plugin');
    await PC.Drive.link();
    await until('drive running', function () { return PC.Drive.status().state === 'running' && PC.Drive.status().files === 1; });
    var seen = null;
    var off = B.Drive.watch(function (v) { seen = v; });
    await until('the drive on the phone', function () { return seen && seen.drives[0] && seen.drives[0].ready; });
    function link(id) { return seen.drives[0] && seen.drives[0].links.filter(function (l) { return l.id === id; })[0]; }
    async function ended(id, what) { return until(what || 'link ' + id + ' over', function () { var l = link(id); return l && (l.state === 'done' || l.state === 'error') && l; }, 15000); }

    // 1. a direct link: downloaded into the folder asked for, named after the link
    var id1 = await B.Drive.addLink('pc', 'downloads', 'https://files.test/pub/Report%202026.pdf');
    assert.ok(/^[a-z0-9]{12}$/.test(id1));
    assert.strictEqual(cloud.get(DL + '/' + id1).s.charAt(0), 'S', 'the request is sealed');
    var l1 = await ended(id1);
    assert.deepStrictEqual([l1.state, l1.path, l1.got, l1.total, l1.site, l1.by], ['done', 'downloads/Report 2026.pdf', pdf.length, pdf.length, 'files.test', 'iPhone'], l1.why);
    assert.ok((await bytesOf(tree.read('downloads/Report 2026.pdf'))).equals(pdf), 'the same bytes, written by the drive’s computer');
    await until('listed in the drive', function () { return seen.drives[0].entries.some(function (e) { return e.path === 'downloads/Report 2026.pdf' && e.size === pdf.length; }); });
    assert.ok(PC.Drive.status().log.some(function (x) { return /Downloaded downloads\/Report 2026\.pdf from files\.test \(asked by iPhone\)/.test(x.m); }));

    // 2. the site's own name for it; that name again: kept both, or replaced
    var l2 = await ended(await B.Drive.addLink('pc', 'downloads', 'https://files.test/get?id=7'));
    assert.strictEqual(l2.path, 'downloads/data.csv');
    var l3 = await ended(await B.Drive.addLink('pc', 'downloads', 'https://files.test/get?id=7'));
    assert.strictEqual(l3.path, 'downloads/data (2).csv', 'the name was taken: kept both');
    var l4 = await ended(await B.Drive.addLink('pc', 'downloads', 'https://files.test/get?id=8', { replace: true }));
    assert.deepStrictEqual([l4.path, l4.replaced], ['downloads/data.csv', true]);
    assert.strictEqual((await bytesOf(tree.read('downloads/data.csv'))).toString(), 'newer,csv\n');
    // a name typed for it; an http link tried over https (a secure page can't fetch http)
    var l5 = await ended(await B.Drive.addLink('pc', '', 'http://files.test/pub/plain.txt', { name: 'renamed.txt' }));
    assert.strictEqual(l5.path, 'renamed.txt');
    assert.strictEqual((await bytesOf(tree.read('renamed.txt'))).toString(), 'over https');

    // 3. what can go wrong says why — and leaves nothing behind
    var bad = await ended(await B.Drive.addLink('pc', 'downloads', 'https://nocors.test/f.zip'));
    assert.ok(bad.state === 'error' && /nocors\.test doesn’t let web pages download its files \(no CORS permission\)/.test(bad.why), bad.why);
    assert.ok(!tree.read('downloads/f.zip'));
    var gone = await ended(await B.Drive.addLink('pc', '', 'https://nowhere.test/x.bin'));
    assert.ok(/Couldn’t reach nowhere\.test/.test(gone.why), gone.why);
    var nf = await ended(await B.Drive.addLink('pc', '', 'https://files.test/missing.bin'));
    assert.ok(/files\.test answered 404 — no file there/.test(nf.why), nf.why);
    assert.ok(!tree.read('missing.bin'));
    await assert.rejects(B.Drive.addLink('pc', '', 'javascript:alert(1)'), /Only http and https/);
    await assert.rejects(B.Drive.addLink('pc', '', '   '), /Paste a link/);

    // 4. a download proxy of your own, set on the drive's computer: sites without CORS come through it
    PC.Drive.setProxy('https://proxy.test/?u={url}');
    assert.strictEqual(PC.Drive.status().proxy, 'https://proxy.test/?u={url}');
    var px = await ended(await B.Drive.addLink('pc', 'downloads', 'https://nocors.test/f.zip'));
    assert.strictEqual(px.state, 'done', px.why);
    assert.strictEqual((await bytesOf(tree.read('downloads/f.zip'))).toString(), 'zip via proxy');
    PC.Drive.setProxy('');

    // 5. asked while the drive's computer is away: it waits, then goes
    PC.Drive.stop('plugin');
    await until('offline', function () { return !seen.drives[0].online; });
    var idq = await B.Drive.addLink('pc', '', 'https://files.test/pub/plain.txt', { name: 'later.txt' });
    await until('listed as waiting', function () { var l = link(idq); return l && l.state === 'queued'; });
    await sleep(100);
    assert.ok(!tree.read('later.txt'));
    await PC.Drive.start('plugin');
    var lq = await ended(idq);
    assert.deepStrictEqual([lq.state, lq.path], ['done', 'later.txt']);

    // 6. removing a request stops it: nothing half-written stays, and it never shows in the drive
    var ids = await B.Drive.addLink('pc', 'big', 'https://files.test/slow.iso');
    await until('under way', function () { var l = link(ids); return l && l.state === 'downloading'; });
    await until('started writing', function () { return tree.isDir('big') && PC.Drive.status().links === 1; });
    var hostJob = PC.Drive.status().jobs.filter(function (j) { return j.link; })[0];
    assert.deepStrictEqual([hostJob.name, hostJob.site], ['slow.iso', 'files.test']);
    await sleep(150);
    assert.ok(!seen.drives[0].entries.some(function (e) { return e.path === 'big/slow.iso'; }), 'not listed while downloading');
    await B.Drive.dropLink('pc', ids);
    await until('stopped', function () { return PC.Drive.status().links === 0; });
    assert.ok(!tree.read('big/slow.iso'), 'the partial file is gone');
    assert.ok(!cloud.get(DL + '/' + ids));

    // 7. finished requests are cleared a day later
    cloud.put(DL + '/' + id1 + '/at', Date.now() - 25 * 3600 * 1000);
    await until('old request cleared', function () { return !cloud.get(DL + '/' + id1); });
    assert.ok(cloud.get(DL + '/' + l2.id), 'recent ones stay');

    // 8. the drive's own computer can ask itself
    var seenPC = null, offPC = PC.Drive.watch(function (v) { seenPC = v; });
    var ido = await PC.Drive.addLink('pc', 'mine', 'https://files.test/get?id=7');
    await until('done on its own drive', function () { var m = seenPC && seenPC.drives[0], l = m && m.mine && m.links.filter(function (x) { return x.id === ido; })[0]; return l && l.state === 'done'; });
    assert.ok(tree.read('mine/data.csv'));
    // the requests can be cleared by whoever sees them
    await B.Drive.dropLink('pc', ido);
    await until('cleared', function () { return !link(ido); });
    off(); offPC();
  } finally {
    if (hold.release) hold.release();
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
