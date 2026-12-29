/* Unit tests for the Storage Insights widget's pure helpers.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/storage/storage.test.js */
'use strict';
var assert = require('assert');
var L = require('./storage.js');

var passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

test('fmt', function () {
  assert.strictEqual(L.fmt(0), '0 KB');
  assert.strictEqual(L.fmt(10), '1 KB');
  assert.strictEqual(L.fmt(5000), '5 KB');
  assert.strictEqual(L.fmt(1048576 * 2.25), '2.3 MB');
  assert.strictEqual(L.fmt(63201294), '60 MB');
  assert.strictEqual(L.fmt(1073741824 * 1.5), '1.50 GB');
});

test('classifyKey', function () {
  assert.deepStrictEqual(L.classifyKey('cade-room-cache:notes'), { cat: 'docs', room: 'notes', part: 'text' });
  assert.deepStrictEqual(L.classifyKey('cade-room-synced:a:b'), { cat: 'docs', room: 'a:b', part: 'base' });
  assert.deepStrictEqual(L.classifyKey('cade-snap:__local__'), { cat: 'snaps', room: '__local__', part: 'snap' });
  assert.deepStrictEqual(L.classifyKey('cade-room-refs:x'), { cat: 'settings', room: 'x', part: 'other' });
  assert.deepStrictEqual(L.classifyKey('\u0000idbfb\u0000img:abc'), { cat: 'files', fb: 'img:abc' });
  assert.deepStrictEqual(L.classifyKey('cade-pref:editor.x'), { cat: 'settings' });
  assert.deepStrictEqual(L.classifyKey('cade-room-cache:'), { cat: 'settings' });
});

test('buckets', function () {
  assert.strictEqual(L.bucketKind('cade-v121'), 'app');
  assert.strictEqual(L.bucketKind('cade-tts-hd-v1'), 'hd');
  assert.strictEqual(L.bucketKind('cade-project-v3'), 'other');
  assert.strictEqual(L.bucketKind('cade-v'), 'other');
  assert.strictEqual(L.bucketKind('cade-start'), 'app');
  var names = ['cade-v9', 'cade-tts-hd-v1', 'cade-v121', 'cade-v120', 'cade-cdn-x'];
  assert.deepStrictEqual(L.appBuckets(names, false), { keep: ['cade-v121'], old: ['cade-v120', 'cade-v9'] });
  assert.deepStrictEqual(L.appBuckets(names, true), { keep: ['cade-v121', 'cade-v120', 'cade-v9'], old: [] });
  assert.deepStrictEqual(L.appBuckets(['x'], false), { keep: [], old: [] });
  assert.deepStrictEqual(L.appBuckets(['cade-v9', 'cade-start', 'cade-v10'], false), { keep: ['cade-v10', 'cade-start'], old: ['cade-v9'] });
});

test('known sizes + voices', function () {
  var HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/c10e/en/en_US/lessac/medium/';
  assert.strictEqual(L.knownSize(HF + 'en_US-lessac-medium.onnx'), 63201294);
  assert.strictEqual(L.knownSize(HF + 'en_US-lessac-medium.onnx.json'), 0);
  assert.strictEqual(L.knownSize('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.wasm'), 11210254);
  assert.deepStrictEqual(L.voiceId(HF + 'en_US-lessac-medium.onnx'), { id: 'en_US-lessac-medium', model: true });
  assert.deepStrictEqual(L.voiceId(HF + 'en_US-lessac-medium.onnx.json'), { id: 'en_US-lessac-medium', model: false });
  assert.strictEqual(L.voiceId('https://cdn.jsdelivr.net/npm/phonemizer@1.2.1/dist/phonemizer.js'), null);
  assert.strictEqual(L.voiceLabel('en_GB-northern_english_male-medium'), 'Northern english male (en-GB, medium)');
  assert.strictEqual(L.voiceLabel('weird'), 'weird');
  assert.deepStrictEqual(L.shortUrl('https://cdn.jsdelivr.net/npm/word-list@4.1.0/words.txt'), { host: 'cdn.jsdelivr.net', name: 'words.txt', path: '/npm/word-list@4.1.0/words.txt' });
});

test('hashesIn / refsIndex', function () {
  var t = 'a ![img:j#abc123] b ![img:j:AAAA] ![img:w#def|w300] ![file:report.pdf#0123456789abcdef|s99] ![file:x#zz]';
  var s = L.hashesIn(t);
  assert.deepStrictEqual(Object.keys(s.i).sort(), ['abc123', 'def']);
  assert.deepStrictEqual(Object.keys(s.f), ['0123456789abcdef']);
  var r = L.refsIndex('{"i":["h1"],"f":["f1","f2"]}', { i: { h0: true }, f: {} });
  assert.deepStrictEqual(Object.keys(r.i), ['h0', 'h1']);
  assert.deepStrictEqual(Object.keys(r.f), ['f1', 'f2']);
  assert.deepStrictEqual(L.refsIndex('garbage'), { i: {}, f: {} });
});

test('snapshot plans are exact and keep the newest', function () {
  var DAY = 86400000, now = 1e12;
  var arr = [{ t: now - 1 * DAY, c: 'newest' }, { t: now - 10 * DAY, c: 'ten "q"' }, { t: now - 40 * DAY, c: 'forty\n' }, { t: now - 100 * DAY, c: 'old' }];
  var v = JSON.stringify(arr), items = L.snapItems(arr);
  var p = L.snapPlan(items, v.length, now - 30 * DAY);
  var kept = L.pruneSnaps(arr, now - 30 * DAY);
  assert.strictEqual(kept.length, 2);
  assert.strictEqual(p.removed, 2);
  assert.strictEqual(p.freed, (v.length - JSON.stringify(kept).length) * 2);
  // everything older than the cutoff still keeps index 0
  var all = L.pruneSnaps(arr, now);
  assert.deepStrictEqual(all, [arr[0]]);
  var p2 = L.snapPlan(items, v.length, now);
  assert.strictEqual(p2.removed, 3);
  assert.strictEqual(p2.freed, (v.length - JSON.stringify(all).length) * 2);
  assert.deepStrictEqual(L.snapPlan(items, v.length, now - 1000 * DAY), { removed: 0, freed: 0 });
  assert.deepStrictEqual(L.snapPlan([], 2, now), { removed: 0, freed: 0 });
});

test('imageCandidates: only server-only rooms, never protected / pending / unconfirmed', function () {
  var items = [
    { key: 'img:a', kind: 'img', hash: 'a', bytes: 10 },   // only in offloaded room → candidate
    { key: 'img:b', kind: 'img', hash: 'b', bytes: 20 },   // also in a local doc → protected
    { key: 'img:c', kind: 'img', hash: 'c', bytes: 30 },   // pending upload
    { key: 'img:d', kind: 'img', hash: 'd', bytes: 40 },   // referenced by nobody → GC's business
    { key: 'file:e', kind: 'file', hash: 'e', bytes: 50, name: 'e.pdf' },
    { key: 'dict:x', kind: 'mod', hash: '', bytes: 5 },
  ];
  var protect = { i: { b: true }, f: {} };
  var serverOnly = { old: { i: { a: true, b: true, c: true }, f: { e: true } }, other: { i: { a: true }, f: {} } };
  var pending = { i: { c: true }, f: {} };
  var c = L.imageCandidates(items, protect, serverOnly, pending, null);
  assert.deepStrictEqual(c.map(function (x) { return x.key; }), ['img:a', 'file:e']);
  assert.deepStrictEqual(c[0].rooms, ['old', 'other']);
  var server = { i: { a: true }, f: {} };
  c = L.imageCandidates(items, protect, serverOnly, pending, server);
  assert.deepStrictEqual(c.map(function (x) { return x.key; }), ['img:a']);
  assert.deepStrictEqual(L.imageCandidates(items, protect, {}, pending, null), []);
});

test('fileMeta / valueSize / relDays', function () {
  assert.deepStrictEqual(L.fileMeta('{"v":1,"name":"a \\"b\\".pdf","size":1234,"mime":"x","data":"AAAA'), { name: 'a "b".pdf', size: 1234 });
  assert.deepStrictEqual(L.fileMeta('nope'), { name: '', size: 0 });
  assert.strictEqual(L.valueSize('abcd'), 4);
  assert.strictEqual(L.valueSize(new Uint8Array(7)), 7);
  assert.strictEqual(L.valueSize(new ArrayBuffer(9)), 9);
  assert.strictEqual(L.valueSize(['a', 'b']), 9);
  assert.strictEqual(L.valueSize(null), 0);
  var n = 1e12;
  assert.strictEqual(L.relDays(n - 1000, n), 'today');
  assert.strictEqual(L.relDays(n - 86400000 * 1.5, n), 'yesterday');
  assert.strictEqual(L.relDays(n - 86400000 * 12, n), '12d ago');
  assert.strictEqual(L.relDays(0, n), '');
});

test('moduleData: big CDN data files only', function () {
  var MB = 1048576;
  assert.deepStrictEqual(L.moduleData('https://cdn.jsdelivr.net/npm/word-list@4.1.0/words.txt', 4 * MB), { label: 'Anagram word list' });
  assert.deepStrictEqual(L.moduleData('https://cdn.jsdelivr.net/gh/x/y@1/data/cities.json', MB), { label: 'cities.json' });
  assert.deepStrictEqual(L.moduleData('https://raw.githubusercontent.com/a/b/main/q%20a.csv', MB), { label: 'q a.csv' });
  assert.strictEqual(L.moduleData('https://cdn.jsdelivr.net/npm/word-list@4.1.0/words.txt', 1000), null);         // small
  assert.strictEqual(L.moduleData('https://cdn.jsdelivr.net/npm/typo-js@1.2.5/dictionaries/en_US/en_US.dic', MB), null); // core spell-check
  assert.strictEqual(L.moduleData('https://cdn.jsdelivr.net/npm/terser@5.31.6/dist/bundle.min.js', MB), null);    // code
  assert.strictEqual(L.moduleData('https://example.github.io/txt/widgets/crossword/crossword-data.js', MB), null); // same-origin module file
  assert.strictEqual(L.moduleData('https://fonts.gstatic.com/s/x.json', MB), null);
});

test('fullness: thresholds, colors and words', function () {
  assert.strictEqual(L.level(0), 'ok');
  assert.strictEqual(L.level(59.9), 'ok');
  assert.strictEqual(L.level(60), 'warn');
  assert.strictEqual(L.level(85), 'warn');
  assert.strictEqual(L.level(85.1), 'full');
  assert.strictEqual(L.level(140), 'full');
  var MB = 1048576, CAP = 5 * MB;
  var f = L.fullness(4.1 * MB, CAP);                                 // 82%: amber, said in words too
  assert.strictEqual(f.level, 'warn');
  assert.strictEqual(f.word, 'filling up');
  assert.strictEqual(f.label, '82%');
  f = L.fullness(4.5 * MB, CAP);                                       // 90%: red
  assert.strictEqual(f.level, 'full');
  assert.strictEqual(f.word, 'nearly full');
  assert.strictEqual(L.fullness(3.1 * MB, CAP).word, 'filling up');
  assert.strictEqual(L.fullness(1 * MB, CAP).word, 'plenty of room');
  assert.strictEqual(L.fullness(5 * MB, CAP).word, 'full');
  assert.strictEqual(L.fullness(6 * MB, CAP).width, 100);           // drawn width is capped
  assert.strictEqual(L.fullness(6 * MB, CAP).label, '100%');          // caps are estimates: never "120%"
  assert.strictEqual(L.fullness(1, CAP).label, '<1%');
  assert.strictEqual(L.fullness(0, CAP).label, '0%');
  assert.strictEqual(L.fullness(CAP * 0.995, CAP).label, '99%');     // never rounds up to a false 100%
  assert.strictEqual(L.fullness(5, 0), null);
  assert.strictEqual(L.fullness(5, undefined), null);
});

test('capacity labels say the shared unit once', function () {
  var MB = 1048576, GB = 1073741824;
  assert.strictEqual(L.fmtOf(4.1 * MB, 5 * MB, '~5 MB'), '4.1 of ~5 MB');
  assert.strictEqual(L.fmtOf(300 * 1024, 5 * MB, '~5 MB'), '300 KB of ~5 MB');
  assert.strictEqual(L.fmtOf(72 * 1024, 10 * GB), '72 KB of 10 GB');
  assert.strictEqual(L.fmtOf(2 * GB, 10 * GB), '2.00 of 10 GB');
  assert.strictEqual(L.fmtTrim(10 * GB), '10 GB');
  assert.strictEqual(L.capLine('Documents bucket', 4.5 * MB, 5 * MB, '~5 MB'), 'Documents bucket 4.5 of ~5 MB — nearly full');
  assert.strictEqual(L.capLine('Documents bucket', 4.1 * MB, 5 * MB, '~5 MB'), 'Documents bucket 4.1 of ~5 MB — filling up');
  assert.strictEqual(L.capLine('Browser storage', 0, 0), 'Browser storage');
});

test('segments: proportional, a visible minimum, sums to 100', function () {
  var s = L.segments([{ id: 'a', bytes: 900 }, { id: 'b', bytes: 100 }, { id: 'z', bytes: 0 }, { id: 'n', bytes: null }]);
  assert.deepStrictEqual(s.map(function (x) { return x.id; }), ['a', 'b']);
  assert.ok(Math.abs(s[0].pct - 90) < 1e-9 && Math.abs(s[1].pct - 10) < 1e-9);
  assert.strictEqual(s[0].share, 90);
  var t = L.segments([{ id: 'big', bytes: 1e6 }, { id: 'tiny', bytes: 1 }], 2);
  assert.strictEqual(t[1].pct, 2);                                    // tiny part still visible
  assert.ok(t[1].share < 0.01);                                       // …but its true share is kept
  var sum = t.reduce(function (a, x) { return a + x.pct; }, 0);
  assert.ok(Math.abs(sum - 100) < 1e-9);
  assert.deepStrictEqual(L.segments([{ id: 'a', bytes: 0 }]), []);
  assert.deepStrictEqual(L.segments(null), []);
  var eq = L.segments([{ id: 'a', bytes: 1 }, { id: 'b', bytes: 1 }], 60);   // minimums can't fit → equal widths
  assert.deepStrictEqual(eq.map(function (x) { return x.pct; }), [50, 50]);
});

test('groupRooms: by workspace, multi-membership counts in each, sorted by size', function () {
  var rooms = [
    { name: 'journal', textBytes: 500, snapBytes: 200, imgBytes: 300 },
    { name: 'q4', textBytes: 100, snapBytes: 50, imgBytes: 0 },
    { name: 'scratch', textBytes: 10, snapBytes: 0, imgBytes: 0 },
    { name: 'stray', textBytes: 0, snapBytes: 0, imgBytes: 0 },
    { name: 'recipes', textBytes: 40, snapBytes: 0, imgBytes: 60 },
  ];
  var ws = [{ id: 'w1', name: 'Personal', color: 'teal' }, { id: 'w2', name: 'Work', color: 'blue' }, { id: 'w3', name: 'Empty', color: 'pink' }, { id: 'w1', name: 'dup' }];
  var map = { journal: ['w1'], q4: ['w2', 'w1', 'w2'], recipes: ['w1', 'gone'], scratch: [] };
  var G = L.groupRooms(rooms, ws, function (n) { if (n === 'stray') throw new Error('x'); return map[n]; });
  assert.deepStrictEqual(G.groups.map(function (g) { return g.name; }), ['Personal', 'Work', 'No workspace', 'Empty']);
  var p = G.groups[0];
  assert.deepStrictEqual(p.rooms.map(function (r) { return r.name; }), ['journal', 'q4', 'recipes']);
  assert.deepStrictEqual([p.text, p.snap, p.img, p.bytes, p.count], [640, 250, 360, 1250, 3]);
  assert.strictEqual(G.groups[1].bytes, 150);                         // q4 counts in Work too
  assert.strictEqual(G.groups[1].count, 1);
  var none = G.groups[2];
  assert.ok(none.none && none.id === '');
  assert.deepStrictEqual(none.rooms.map(function (r) { return r.name; }), ['scratch', 'stray']);
  assert.strictEqual(G.groups[3].count, 0);
  assert.strictEqual(G.multi, 1);                                     // q4 (the duplicate id doesn't count twice)
  assert.strictEqual(L.roomBytes(rooms[0]), 1000);
  var only = L.groupRooms([{ name: 'a', textBytes: 1 }], [], null);
  assert.deepStrictEqual(only.groups.map(function (g) { return g.name; }), ['No workspace']);
  assert.deepStrictEqual(L.groupRooms([], [], null).groups, []);
});

test('offline widgets: badges, keep switch argument, list, summary', function () {
  function M(o) { return Object.assign({ id: 'x', name: 'X', type: 'widget', keep: null, flagged: false, pinned: null, state: 'none', bytes: 0, files: 0, shared: false, usedAt: null }, o); }
  assert.strictEqual(L.offBadge(M({ keep: 'app', state: 'full' })).label, 'Part of the app');
  // the badge says whether it is here, whatever keeps it; the switch says whether it stays
  [null, 'always', 'pinned', 'all'].forEach(function (keep) {
    assert.strictEqual(L.offBadge(M({ keep: keep, state: 'full' })).label, 'Saved', String(keep));
    assert.strictEqual(L.offBadge(M({ keep: keep, state: 'partial' })).label, 'Partly saved', String(keep));
    assert.strictEqual(L.offBadge(M({ keep: keep })).label, 'Not saved', String(keep));
    assert.strictEqual(L.offKept(M({ keep: keep })), keep !== null, String(keep));
  });
  assert.strictEqual(L.keepArg(M({ keep: 'all', flagged: true }), false), false);   // all are kept, this one not
  assert.strictEqual(L.keepArg(M({ flagged: true }), false), false);  // opt a flagged widget out
  assert.strictEqual(L.keepArg(M({ flagged: true }), true), null);    // back to its default
  assert.strictEqual(L.keepArg(M({}), true), true);                   // pin
  assert.strictEqual(L.keepArg(M({}), false), null);                  // unpin = default
  assert.strictEqual(L.offOwnBytes(M({ bytes: 100, shared: true })), 100);
  assert.strictEqual(L.offOwnBytes(M({ bytes: 100, shared: 30 })), 70);
  assert.strictEqual(L.offOwnBytes(M({ bytes: 100, shared: true, freeable: 40 })), 40, 'the core\'s freeable wins');
  assert.strictEqual(L.offOwnBytes(M({ bytes: 100, freeable: 0 })), 0);

  var mods = [
    M({ id: 'garden', name: 'Plants & Garden', keep: 'app', state: 'full', bytes: 300, files: 4 }),
    M({ id: 'storage', name: 'Storage Insights', keep: 'always', flagged: true, state: 'full', bytes: 120, files: 3 }),
    M({ id: 'snake', name: 'Snake', keep: 'pinned', pinned: true, state: 'none' }),
    M({ id: 'calc', name: 'Calculator', state: 'partial', bytes: 60, files: 1, shared: true, usedAt: 5 }),
    M({ id: 'chess', name: 'Chess', state: 'full', bytes: 200, files: 2 }),
    M({ id: 'tetris', name: 'Tetris' }),
    M({ id: 'pack-fun', name: 'Fun pack', type: 'script-pack', keep: 'app', state: 'full', bytes: 50, files: 1 }),
    M({ id: 'code-hl', name: 'Code highlight', type: 'plugin', keep: 'app', state: 'full', bytes: 20, files: 1 }),
  ];
  var ids = function (l) { return l.map(function (m) { return m.id; }); };
  assert.deepStrictEqual(ids(L.offRows(mods)), ['garden', 'chess', 'storage', 'calc', 'snake']);   // largest first; kept-but-missing stays listed
  assert.deepStrictEqual(ids(L.offRows(mods, { all: true })), ['garden', 'chess', 'storage', 'calc', 'snake', 'tetris']);
  assert.deepStrictEqual(ids(L.offRows(mods, { all: true, q: 'tet' })), ['tetris']);
  assert.deepStrictEqual(ids(L.offRows(mods, { q: 'plants garden' })), ['garden']);
  assert.deepStrictEqual(ids(L.offRows(mods, { q: 'tetris' })), []);                               // not saved → only with "Show all"
  assert.ok(L.offMatch(mods[0], '') && !L.offMatch(mods[0], 'zzz'));

  var s = L.offSummary({ total: 1000, core: { bytes: 400 }, other: { bytes: 30, opaque: 11 }, modules: mods });
  assert.strictEqual(s.widgets, 4);                                   // garden, storage, calc, chess
  assert.strictEqual(s.total, 6);
  assert.strictEqual(s.bytes, 680);
  assert.strictEqual(s.appBytes, 320);                                // everything else in the app caches
  assert.strictEqual(s.addons, 2);
  assert.strictEqual(s.addonBytes, 70);
  assert.strictEqual(s.kept, 2);
  assert.strictEqual(s.partial, 1);
  assert.deepStrictEqual(s.clearIds, ['calc', 'chess']);
  assert.strictEqual(s.free, 260);
  assert.deepStrictEqual(s.saveIds, ['snake', 'calc', 'tetris']);
  assert.strictEqual(s.opaque, 11);
  assert.strictEqual(L.offSummary(null).widgets, 0);

  // "all are here" only when they are, and then every row says so
  assert.strictEqual(L.allLine(s), '3 of 6 are on this device');
  assert.deepStrictEqual(s.left, ['snake']);                          // kept, but not here: can be downloaded
  assert.strictEqual(s.all, false);
  var here = mods.filter(L.isWidget).map(function (m) { return Object.assign({}, m, { state: 'full', keep: m.keep || 'all' }); });
  var h = L.offSummary({ total: 1, all: true, modules: here });
  assert.ok(h.all && !h.left.length && !h.clearIds.length && !h.saveIds.length);
  assert.strictEqual(L.allLine(h), 'All 6 are on this device');
  here.forEach(function (m) { assert.ok(/^(Saved|Part of the app)$/.test(L.offBadge(m).label), m.id); });
  here[2].state = 'partial';
  h = L.offSummary({ total: 1, all: true, modules: here });
  assert.strictEqual(L.allLine(h), '5 of 6 are on this device');
  assert.deepStrictEqual(h.left, [here[2].id]);
  var loose = L.offSummary({ total: 1, modules: here.map(function (m) { return Object.assign({}, m, { state: 'full', keep: null }); }) });
  assert.strictEqual(L.allLine(loose), 'All 6 are on this device for now');   // saved, but nothing keeps them
});

test('icons: drawings are drawn, characters are text', function () {
  var svg = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18"/></svg>';
  assert.strictEqual(L.iconHtml(svg), svg);
  assert.strictEqual(L.iconHtml(' ' + svg), svg);
  assert.strictEqual(L.iconHtml('\ud83e\uddee'), '\ud83e\uddee');
  assert.strictEqual(L.iconHtml('<b>'), '&lt;b&gt;');
  assert.strictEqual(L.iconHtml(''), '\u25a2');
  assert.strictEqual(L.iconHtml(null), '\u25a2');
  // no widget's icon may come out as code
  var mods = require('../../manifest.json').modules.filter(function (m) { return m.icon; });
  assert.ok(mods.length > 150);
  mods.forEach(function (m) {
    var h = L.iconHtml(m.icon);
    assert.ok(h.indexOf('&lt;') === -1, m.id + ' shows its icon as code');
    assert.ok(h[0] !== '<' || /^<svg[\s>][\s\S]*<\/svg>$/.test(h), m.id + ': not a whole drawing');
  });
});

console.log(passed + ' tests passed' + (process.exitCode ? ' (with failures)' : ''));
