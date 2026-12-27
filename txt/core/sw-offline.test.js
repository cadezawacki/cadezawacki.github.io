/* Unit tests for the service worker (sw.js): which feature modules it downloads
 * ahead of time (an app update, back online, the user's force refresh), what an
 * update takes over from the version before, and how pages and files are answered.
 * sw.js runs here against a stand-in for Cache Storage and a small server.
 * Not loaded by the app. Run: node txt/core/sw-offline.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var crypto = require('crypto');
var release = require('../../tools/release.js');

var SRC = fs.readFileSync(path.join(__dirname, '../../sw.js'), 'utf8');
var ORIGIN = 'https://cade.test';
var DAY = 864e5;

function hash(text) { return crypto.createHash('sha256').update(text).digest('hex').slice(0, 12); }
function opaque() { return { type: 'opaque', status: 0, ok: false, headers: new Headers(), clone: function () { return this; } }; }
function text(body, headers) { return new Response(body, { status: 200, headers: headers || {} }); }

// The worker with a tiny Cache Storage: name → Map(url → answer), and a server that has
// every file (its body is its own path) unless `site` says otherwise: url → text, null (404).
// opts: site, list (what files.json says), down (function url → true: no connection), local,
//       chrome (the worker runs in Chrome), cdn (function url → what another site answers: a
//       status, or false: it can't be asked with CORS), busy (function url, n → the status the
//       site answers the n-th time instead of the file)
function makeEnv(manifest, meta, prevCached, opts) {
  opts = opts || {};
  var origin = opts.local ? 'http://localhost:8080' : ORIGIN;
  var store = new Map();
  var abs = function (u) { return new URL(String(u && u.url || u), origin + '/sw.js').href; };
  function open(name) {
    if (!store.has(name)) store.set(name, new Map());
    var m = store.get(name);
    return {
      put: function (u, r) { m.set(abs(u), r); return Promise.resolve(); },
      match: function (u) { var r = m.get(abs(u)); return Promise.resolve(r ? (r.clone ? r.clone() : r) : undefined); },
      keys: function () { return Promise.resolve([...m.keys()].map(function (url) { return { url: url }; })); },
      delete: function (u) { return Promise.resolve(m.delete(abs(u))); },
    };
  }
  var caches = {
    open: function (n) { return Promise.resolve(open(n)); },
    has: function (n) { return Promise.resolve(store.has(n)); },
    keys: function () { return Promise.resolve([...store.keys()]); },
    delete: function (n) { return Promise.resolve(store.delete(n)); },
  };
  if (meta) open('cade-meta').put(origin + '/__cade/offline.json', { json: function () { return Promise.resolve(meta); } });
  if (prevCached) { var old = open('cade-v1'); prevCached.forEach(function (f) { old.put('./txt/' + f, text('old ' + f)); }); }
  var fetched = [], asked = [], waits = [];
  function fetch(u, o) {
    var url = abs(u);
    fetched.push(url);
    asked.push({ url: url, o: o || {}, cache: (o && o.cache) || (u && u.cache) || 'default', tag: o && o.headers && o.headers['If-None-Match'] });
    if (opts.down && opts.down(url)) return Promise.reject(new TypeError('no connection'));
    if (!url.startsWith(origin + '/')) {
      var status = opts.cdn ? opts.cdn(url) : 200;
      if (((o && o.mode) || (u && u.mode)) !== 'cors') return Promise.resolve(opaque());
      if (!status) return Promise.reject(new TypeError('no CORS'));
      return Promise.resolve(status === 200 ? text('lib ' + url) : new Response('an error page', { status: status }));
    }
    var p = url.slice(origin.length + 1), body = p;
    if (p === 'txt/manifest.json') body = JSON.stringify(manifest);
    else if (p === 'txt/files.json') body = opts.list ? JSON.stringify(opts.list) : null;
    if (opts.site && p in opts.site) body = opts.site[p];
    if (body === null) return Promise.resolve(new Response('', { status: 404 }));
    var busy = opts.busy && opts.busy(url, fetched.filter(function (x) { return x === url; }).length);
    if (busy) return Promise.resolve(new Response('come back later', { status: busy }));
    var tag = '"' + hash(body) + '"';
    if (o && o.headers && o.headers['If-None-Match'] === tag) return Promise.resolve(new Response(null, { status: 304, headers: { etag: tag } }));
    return Promise.resolve(text(body, { etag: tag, 'content-encoding': 'br' }));
  }
  var listeners = {}, did = [];
  var self = {
    location: new URL(origin + '/sw.js'),
    navigator: { userAgent: opts.chrome ? 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1' },
    addEventListener: function (t, fn) { listeners[t] = fn; },
    clients: { matchAll: function () { return Promise.resolve([]); }, claim: function () { return Promise.resolve(); } },
    skipWaiting: function () { did.push('skipWaiting'); return Promise.resolve(); },
    registration: { update: function () { did.push('update'); return Promise.resolve(); } },
  };
  // (waiting takes no time here: what was waited for is noted)
  var soon = function (fn, ms) { waits.push(ms); return setImmediate(fn); };
  var ctx = { self: self, caches: caches, fetch: fetch, URL: URL, Request: Request, Response: Response, Headers: Headers, TextDecoder: TextDecoder, TextEncoder: TextEncoder, crypto: crypto.webcrypto, console: console, setTimeout: soon, Promise: Promise };
  vm.createContext(ctx);
  vm.runInContext(SRC + '\n;globalThis.__t = { precacheModules, keepClass, recentlyUsed, CACHE_NAME, CACHE_VERSION, PRECACHE, PRECACHE_CROSS_ORIGIN, PRECACHE_CORS, PINNED };', ctx);
  // Send the worker an event; resolves when all it does with it is done.
  async function send(type, e) {
    var all = [], answer = null;
    e = Object.assign({ waitUntil: function (p) { all.push(p); }, respondWith: function (p) { answer = p; } }, e);
    listeners[type](e);
    var r = answer && await answer;
    for (var i = 0; i < all.length; i++) await all[i];
    return r;
  }
  function get(url, o) {
    o = Object.assign({ method: 'GET', mode: 'no-cors', cache: 'default', headers: new Headers() }, o);
    return send('fetch', { request: o.mode === 'navigate' ? Object.assign(o, { url: abs(url) }) : new Request(abs(url), o) });   // (Node makes no 'navigate' requests)
  }
  return { t: ctx.__t, caches: caches, open: open, store: store, fetched: fetched, asked: asked, waits: waits, abs: abs, self: self, did: did, send: send, get: get,
    own: function () { return open(ctx.__t.CACHE_NAME); }, opts: opts };
}
function modulesFetched(env) {
  var ids = new Set();
  env.fetched.forEach(function (u) { var m = u.match(/\/txt\/(?:widgets|scripts|plugins)\/([^/]+)\//); if (m) ids.add(m[1]); });
  return [...ids].sort();
}

var MANIFEST = { version: '2026.01.01-1', modules: [
  { id: 'pack', type: 'script-pack', entry: 'scripts/pack/pack.js' },
  { id: 'plug', type: 'plugin', entry: 'plugins/plug/plug.js' },
  { id: 'eagerw', type: 'widget', eager: true, entry: 'widgets/eagerw/eagerw.js', precache: ['widgets/eagerw/eagerw-core.js'] },
  { id: 'eagerused', type: 'widget', eager: true, entry: 'widgets/eagerused/boot.js', precache: ['widgets/eagerused/core.js'] },
  { id: 'storage', type: 'widget', offline: 'always', entry: 'widgets/storage/storage.js', css: 'widgets/storage/storage.css' },
  { id: 'flagoff', type: 'widget', offline: 'always', entry: 'widgets/flagoff/flagoff.js' },
  { id: 'pinned', type: 'widget', entry: 'widgets/pinned/pinned.js' },
  { id: 'recent', type: 'widget', entry: 'widgets/recent/recent.js', precache: ['widgets/recent/recent-ui.js'] },
  { id: 'stale', type: 'widget', entry: 'widgets/stale/stale.js' },
  { id: 'never', type: 'widget', entry: 'widgets/never/never.js' },
] };
var NOW = Date.now();
var META = { v: 1, since: NOW - 400 * DAY, pins: { pinned: true, flagoff: false }, used: { recent: NOW - 5 * DAY, stale: NOW - 120 * DAY, eagerused: NOW - DAY } };
var PREV = ['widgets/recent/recent.js', 'widgets/stale/stale.js', 'widgets/storage/storage.js', 'widgets/eagerused/boot.js', 'widgets/eagerused/core.js', 'widgets/eagerw/eagerw.js'];
var EAGER_CORE = ORIGIN + '/txt/widgets/eagerw/eagerw-core.js', EAGER_BOOT = ORIGIN + '/txt/widgets/eagerw/eagerw.js';

var tests = [];
function test(name, fn) { tests.push([name, fn]); }

test('keepClass', function () {
  var e = makeEnv(MANIFEST, null, null);
  var k = function (id, meta) { return e.t.keepClass(MANIFEST.modules.find(function (m) { return m.id === id; }), meta); };
  assert.strictEqual(k('pack', META), 'app');
  assert.strictEqual(k('plug', META), 'app');
  assert.strictEqual(k('eagerw', META), null, 'an eager widget is a widget like any other');
  assert.strictEqual(k('storage', META), 'always');
  assert.strictEqual(k('storage', null), 'always');
  assert.strictEqual(k('flagoff', META), null, 'a flagged widget the user opted out of');
  assert.strictEqual(k('pinned', META), 'pinned');
  assert.strictEqual(k('never', META), null);
});

test('recentlyUsed', function () {
  var e = makeEnv(MANIFEST, null, null);
  assert.strictEqual(e.t.recentlyUsed('x', null, NOW), true, 'no records yet: an update keeps what was cached');
  assert.strictEqual(e.t.recentlyUsed('recent', META, NOW), true);
  assert.strictEqual(e.t.recentlyUsed('stale', META, NOW), false);
  assert.strictEqual(e.t.recentlyUsed('never', META, NOW), false, 'no record: counts from `since` (400 days ago)');
  assert.strictEqual(e.t.recentlyUsed('never', { since: NOW - 3 * DAY, used: {} }, NOW), true, 'no record, records started 3 days ago');
});

test('install: kept + recently used widgets the old version had cached', async function () {
  var e = makeEnv(MANIFEST, META, PREV);
  await e.t.precacheModules(await e.caches.open(e.t.CACHE_NAME), 'install');
  assert.deepStrictEqual(modulesFetched(e), ['eagerused', 'eagerw', 'pack', 'pinned', 'plug', 'recent', 'storage']);
  assert.ok(e.fetched.includes(ORIGIN + '/txt/widgets/recent/recent-ui.js'), 'every listed file of a kept module');
  assert.ok(e.fetched.includes(EAGER_BOOT) && !e.fetched.includes(EAGER_CORE), 'an unused eager widget: only its boot file');
  assert.ok(e.fetched.includes(ORIGIN + '/txt/widgets/eagerused/core.js'), 'an eager widget in use: all of it');
  assert.ok(e.fetched.includes(ORIGIN + '/txt/widgets/storage/storage.css'));
});

test('an eager widget whose boot file alone was cached is not carried over', async function () {
  var e = makeEnv(MANIFEST, { v: 1, since: NOW - DAY, pins: {}, used: {} }, ['widgets/eagerw/eagerw.js']);
  await e.t.precacheModules(await e.caches.open(e.t.CACHE_NAME), 'install');
  assert.ok(e.fetched.includes(EAGER_BOOT), 'its boot file');
  assert.ok(!e.fetched.includes(EAGER_CORE), 'not the rest: it was never opened');
});

test('refresh: an eager widget with only its boot file cached stays boot-only', async function () {
  var e = makeEnv(MANIFEST, META, null);
  var own = await e.caches.open(e.t.CACHE_NAME);
  await own.put('./txt/widgets/eagerw/eagerw.js', {});
  await e.t.precacheModules(own, 'refresh');
  assert.ok(!e.fetched.includes(EAGER_CORE));
});

test('install with no records yet (first update to this scheme) keeps everything cached', async function () {
  var e = makeEnv(MANIFEST, null, PREV);
  await e.t.precacheModules(await e.caches.open(e.t.CACHE_NAME), 'install');
  assert.deepStrictEqual(modulesFetched(e), ['eagerused', 'eagerw', 'flagoff', 'pack', 'plug', 'recent', 'stale', 'storage']);
});

test('fresh install downloads only the app and flagged widgets', async function () {
  var e = makeEnv(MANIFEST, null, null);
  await e.t.precacheModules(await e.caches.open(e.t.CACHE_NAME), 'install');
  assert.deepStrictEqual(modulesFetched(e), ['eagerused', 'eagerw', 'flagoff', 'pack', 'plug', 'storage']);
  assert.ok(e.fetched.includes(EAGER_BOOT) && !e.fetched.includes(EAGER_CORE), 'eager widgets: boot file only');
});

test('refresh: what of the kept files is missing, nothing that is here', async function () {
  var e = makeEnv(MANIFEST, META, null);
  var own = await e.caches.open(e.t.CACHE_NAME);
  await own.put('./txt/widgets/never/never.js', {});
  await own.put('./txt/scripts/pack/pack.js', {});
  await e.t.precacheModules(own, 'refresh');
  assert.deepStrictEqual(modulesFetched(e), ['eagerused', 'eagerw', 'pinned', 'plug', 'storage']);
  assert.ok(!e.fetched.includes(EAGER_CORE), 'refresh: an eager widget not cached here stays boot-only');
});

test('force: only what is kept', async function () {
  var e = makeEnv(MANIFEST, META, PREV);
  var own = await e.caches.open(e.t.CACHE_NAME);
  await own.put('./txt/widgets/never/never.js', {});
  await e.t.precacheModules(own, 'force');
  assert.deepStrictEqual(modulesFetched(e), ['eagerused', 'eagerw', 'pack', 'pinned', 'plug', 'storage']);
  assert.ok(!e.fetched.includes(ORIGIN + '/txt/widgets/eagerused/core.js') && !e.fetched.includes(EAGER_CORE), 'force: eager widgets drop to their boot file');
});

// ---- An update ----
// The version before had these; the server has `now`; the list is right for it.
function update(o) {
  o = o || {};
  var site = Object.assign({ 'txt.html': 'page 2', 'txt/scripts/pack/pack.js': 'pack 2' }, o.site);
  var e = makeEnv(MANIFEST, META, [], { site: site, down: o.down, chrome: o.chrome, cdn: o.cdn, busy: o.busy });
  var files = {};
  e.t.PRECACHE.forEach(function (u) { files[u] = hash(site[u.slice(2)] || u.slice(2)); });
  MANIFEST.modules.forEach(function (m) { [m.entry, m.css].concat(m.precache || []).filter(Boolean).forEach(function (f) { files['./txt/' + f] = hash(site['txt/' + f] || 'txt/' + f); }); });
  e.opts.list = { sw: e.t.CACHE_VERSION, version: MANIFEST.version, files: files };
  var old = e.open('cade-v1');
  Object.keys(files).forEach(function (u) { if (!/never|flagoff/.test(u)) old.put(u, text(u.slice(2), { etag: '"old"' })); });
  old.put('./txt.html', text('page 1')); old.put('./txt/scripts/pack/pack.js', text('pack 1'));
  e.t.PRECACHE_CROSS_ORIGIN.concat(e.t.PRECACHE_CORS).forEach(function (u) { old.put(u, opaque()); });
  old.put('https://fonts.gstatic.com/s/x/v1/a.woff2', opaque());
  return e;
}
var own = function (u) { return u.startsWith(ORIGIN); };
async function body(r) { return r ? r.text() : r; }

test('an update downloads what changed and takes the rest over', async function () {
  var e = update();
  await e.send('install', {});
  assert.deepStrictEqual(e.fetched.filter(own).map(function (u) { return u.slice(ORIGIN.length + 1); }).sort(), ['txt.html', 'txt/files.json', 'txt/manifest.json', 'txt/scripts/pack/pack.js']);
  var c = e.own();
  assert.strictEqual(await body(await c.match('./txt.html')), 'page 2');
  assert.strictEqual(await body(await c.match('./txt/scripts/pack/pack.js')), 'pack 2');
  assert.strictEqual(await body(await c.match('./txt/plugins/plug/plug.js')), 'txt/plugins/plug/plug.js');
  assert.strictEqual(await body(await c.match('./assets/cade-dialog.js')), 'assets/cade-dialog.js');
  assert.ok(await c.match('./txt/widgets/recent/recent-ui.js') && !await c.match('./txt/widgets/stale/stale.js'), 'widgets: the recently opened ones');
  assert.ok(await c.match('https://fonts.gstatic.com/s/x/v1/a.woff2'), 'the font files in use');
  assert.strictEqual((await c.match('./txt.html')).headers.get('content-encoding'), null, 'the bytes are unpacked: no word of the packing');
  assert.deepStrictEqual(e.did, ['skipWaiting']);
  assert.ok(e.waits.some(function (ms) { return ms > 4000 && ms <= 5000; }), 'it lets the page that is starting go first');
});

test('an update: libraries with a version in their address are taken over, unless they must be readable', async function () {
  var e = update();
  await e.send('install', {});
  var libs = e.fetched.filter(function (u) { return !own(u); });
  assert.ok(libs.length && libs.every(function (u) { return !e.t.PINNED.test(u) || /typo/.test(u); }), 'pinned ones not again: ' + libs);
  assert.strictEqual((await e.own().match(e.t.PRECACHE_CORS[0])).type, 'default', 'the spelling library, readable now');
  assert.ok(await e.own().match(e.t.PRECACHE_CROSS_ORIGIN.find(function (u) { return /firebase-app/.test(u); })));
});

test('an update without a list for exactly this version downloads everything', async function () {
  for (const list of [null, { sw: 1, version: MANIFEST.version, files: {} }, 'versions']) {
    var e = update();
    if (list === 'versions') e.opts.list.version = 'another'; else e.opts.list = list;
    await e.send('install', {});
    assert.ok(e.fetched.includes(ORIGIN + '/assets/cade-dialog.js') && e.fetched.includes(ORIGIN + '/txt/plugins/plug/plug.js'));
    assert.strictEqual(await body(await e.own().match('./txt.html')), 'page 2');
    // nobody can tell whether these are the right ones: their next use asks again
    for (const f of ['./txt/plugins/plug/plug.js', './txt/manifest.json']) assert.strictEqual((await e.own().match(f)).headers.get('x-cade-checked'), null, f);
  }
});

test('the server still has an older copy than the list says: kept, and checked at its next use', async function () {
  var e = update();
  e.opts.list.files['./txt/scripts/pack/pack.js'] = hash('pack 3');
  await e.send('install', {});
  var r = await e.own().match('./txt/scripts/pack/pack.js');
  assert.strictEqual(r.headers.get('x-cade-checked'), null);
  assert.strictEqual(await body(r), 'pack 2');
  assert.deepStrictEqual(e.asked.filter(function (a) { return /pack\.js$/.test(a.url); }).map(function (a) { return a.cache; }), ['default', 'reload']);
});

test('cut off in the middle, an update leaves the version at hand alone', async function () {
  var e = update({ down: function (u) { return /pack\.js$/.test(u); } });
  await assert.rejects(e.send('install', {}), /cut short/);
  assert.deepStrictEqual([...e.store.keys()].sort(), ['cade-meta', 'cade-v1']);
  assert.strictEqual(await body(await e.open('cade-v1').match('./txt.html')), 'page 1');
  assert.deepStrictEqual(e.did, []);
  // other sites' files and files that don't exist don't hold it up
  e = update({ down: function (u) { return !own(u); }, site: { 'txt/widgets/pinned/pinned.js': null } });
  await e.send('install', {});
  assert.deepStrictEqual(e.did, ['skipWaiting']);
  assert.ok(await e.own().match('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,100..700;1,100..700&display=swap'), 'its older copy will do');
});

test('a server that is too busy is asked again, and then the update waits for another day', async function () {
  var pack = function (u) { return /pack\.js$/.test(u); };
  var e = update({ busy: function (u, n) { return pack(u) && n === 1 ? 429 : 0; } });
  await e.send('install', {});
  assert.strictEqual(await body(await e.own().match('./txt/scripts/pack/pack.js')), 'pack 2');
  assert.ok(e.waits.includes(3000), 'after a pause');
  assert.deepStrictEqual(e.did, ['skipWaiting']);
  for (const status of [429, 503]) {
    e = update({ busy: function (u) { return pack(u) ? status : 0; } });
    await assert.rejects(e.send('install', {}), /cut short/);
    assert.deepStrictEqual([...e.store.keys()].sort(), ['cade-meta', 'cade-v1'], 'the version at hand stays');
    assert.strictEqual(e.fetched.filter(pack).length, 2);
  }
});

test('stopped by the browser, an update goes on with what it has', async function () {
  var e = update();
  await e.own().put('./txt.html', text('page 2'));
  await e.send('install', {});
  assert.ok(!e.fetched.includes(ORIGIN + '/txt.html'));
  assert.ok(!e.waits.some(function (ms) { return ms > 1000; }), 'at once');
});

test('the very first install takes what it gets', async function () {
  var e = makeEnv(MANIFEST, null, null, { down: function (u) { return /pack\.js$/.test(u); } });
  await e.send('install', {});
  assert.ok(await e.own().match('./txt.html') && await e.own().match('./txt/plugins/plug/plug.js'));
  assert.deepStrictEqual(e.did, ['skipWaiting']);
});

test('force reload: everything from the server', async function () {
  var e = update(), said = [];
  e.opts.list.files['./txt/scripts/pack/pack.js'] = hash('pack 3');   // (the server still has an older one)
  await e.send('message', { data: { type: 'CADE_REFRESH' }, ports: [{ postMessage: function (m) { said.push(m.type); } }] });
  assert.deepStrictEqual(said, ['cade-refresh-started', 'cade-refresh-done']);
  assert.ok(e.asked.filter(function (a) { return own(a.url); }).every(function (a) { return a.cache === 'reload'; }));
  assert.ok(e.fetched.includes(ORIGIN + '/assets/cade-dialog.js'));
  var checked = async function (f) { return !!(await e.own().match(f)).headers.get('x-cade-checked'); };
  assert.ok(await checked('./txt/plugins/plug/plug.js') && !await checked('./txt/scripts/pack/pack.js'), 'checked: only what the list confirms');
  assert.deepStrictEqual([...e.store.keys()].sort(), ['cade-meta', e.t.CACHE_NAME].sort());
});

// ---- Back online ----
test('back online: nothing is downloaded when nothing is missing', async function () {
  var e = update();
  await e.send('install', {}); await e.send('activate', {});
  e.fetched.length = e.did.length = 0;
  await e.send('message', { data: 'REFRESH_CACHE' });
  assert.deepStrictEqual(e.fetched, []);
  assert.deepStrictEqual(e.did, ['update'], 'it only asks for a new version');
  await e.own().delete('./txt/plugins/plug/plug.js'); await e.own().delete('./mine.html');
  await e.send('message', { data: 'REFRESH_CACHE' });
  assert.deepStrictEqual(e.fetched, [], 'and not again within the minute');
});
test('back online: what is missing is brought', async function () {
  var e = update();
  await e.send('install', {});
  await e.own().delete('./txt/plugins/plug/plug.js'); await e.own().delete('./mine.html');
  e.fetched.length = 0;
  await e.send('message', { data: 'REFRESH_CACHE' });
  assert.deepStrictEqual(e.fetched.sort(), [ORIGIN + '/mine.html', ORIGIN + '/txt/plugins/plug/plug.js']);
});
test('back online with a new version on its way: that brings its own', async function () {
  var e = makeEnv(MANIFEST, null, null);
  e.self.registration.installing = {};
  await e.send('message', { data: 'REFRESH_CACHE' });
  assert.deepStrictEqual(e.fetched, []);
});

// ---- Answering pages ----
var PAGE = { mode: 'navigate' };
test('an app page is one copy, whatever its address says after the "?"', async function () {
  var e = makeEnv(MANIFEST, null, null, { site: { 'txt.html': 'page', 'txt.html?ws=a&room=b': 'page' }, down: function () { return true; } });
  await e.own().put('./txt.html', text('page', { etag: '"' + hash('page') + '"' }));
  assert.strictEqual(await body(await e.get('./txt.html?ws=a&room=b', PAGE)), 'page');
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), 'page');
  e.opts.down = null;
  assert.strictEqual(await body(await e.get('./txt.html?ws=a&room=c', PAGE)), 'page');
  assert.strictEqual(e.store.get(e.t.CACHE_NAME).size, 1);
});
test('an app page nobody has yet comes from the server and is kept under its own name', async function () {
  var e = makeEnv(MANIFEST, null, null, { site: { 'txt.html?ws=a&room=b': 'page' } });
  assert.strictEqual(await body(await e.get('./txt.html?ws=a&room=b', PAGE)), 'page');
  assert.deepStrictEqual([...e.store.get(e.t.CACHE_NAME).keys()], [ORIGIN + '/txt.html']);
});
test('any other page is kept by its whole address', async function () {
  var e = makeEnv(MANIFEST, null, null, { site: { 'files.html?a': 'A', 'files.html?b': 'B' } });
  assert.strictEqual(await body(await e.get('./files.html?a', PAGE)), 'A');
  assert.strictEqual(await body(await e.get('./files.html?b', PAGE)), 'B');
  e.opts.down = function () { return true; };
  assert.strictEqual(await body(await e.get('./files.html?a', PAGE)), 'A');
  assert.strictEqual((await e.get('./files.html?c', PAGE)).status, 503);
});
test('a page is compared with the server once it has started', async function () {
  var site = { 'txt.html': 'page 1' }, e = makeEnv(MANIFEST, null, null, { site: site }), at = '"' + hash('page 1') + '"';
  await e.own().put('./txt.html', text('page 1', { etag: at }));
  await e.get('./txt.html?room=x', PAGE);
  assert.deepStrictEqual(e.asked.map(function (a) { return [a.url, a.tag]; }), [[ORIGIN + '/txt.html', at]]);
  assert.ok(e.waits[0] > 4000);
  site['txt.html'] = 'page 2';
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), 'page 1', 'this time the copy');
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), 'page 2', 'the next time the new one');
  e.waits.length = 0;
  await e.get('./txt.html', { mode: 'navigate', cache: 'no-cache' });
  assert.deepStrictEqual(e.waits, [], 'a reload: at once');
  e.asked.length = 0; e.self.registration.installing = {};
  await e.get('./txt.html', PAGE);
  assert.strictEqual(e.asked.length, 0, 'not while an update is on its way');
});

// ---- Answering files ----
test('the app\'s own files are checked once a day', async function () {
  var site = { 'txt/a.js': 'one' }, e = makeEnv(MANIFEST, null, null, { site: site }), c = e.own();
  assert.strictEqual(await body(await e.get('./txt/a.js')), 'one');
  assert.strictEqual(e.asked[0].cache, 'no-cache', 'the first time: from the server');
  site['txt/a.js'] = 'two'; e.asked.length = 0;
  assert.strictEqual(await body(await e.get('./txt/a.js')), 'one');
  assert.strictEqual(e.asked.length, 0);
  var aged = async function (days) { var r = await c.match('./txt/a.js'), h = new Headers(r.headers); h.set('x-cade-checked', String(Date.now() - days * DAY)); await c.put('./txt/a.js', new Response(await r.text(), { headers: h })); };
  await aged(1.1);
  assert.strictEqual(await body(await e.get('./txt/a.js')), 'one');
  assert.strictEqual(e.asked.length, 1);
  assert.strictEqual(await body(await e.get('./txt/a.js')), 'two', 'and then the new one is here');
  await aged(1.1); e.asked.length = 0;
  await e.get('./txt/a.js');
  assert.ok(e.asked[0].tag, 'asked with its tag');
  assert.ok(Date.now() - +(await c.match('./txt/a.js')).headers.get('x-cade-checked') < 60000, 'unchanged: the time is noted');
  assert.strictEqual(await body(await c.match('./txt/a.js')), 'two');
  await aged(-3); e.asked.length = 0;
  await e.get('./txt/a.js');
  assert.strictEqual(e.asked.length, 1, 'a clock that was wrong');
});
test('the site\'s other files, and everything on a developer\'s own server, are checked at every use', async function () {
  var e = makeEnv(MANIFEST, null, null, {});
  await e.get('./vote/core.js'); await e.get('./vote/core.js');
  assert.strictEqual(e.asked.length, 2);
  e = makeEnv(MANIFEST, null, null, { local: true });
  await e.get('./txt/a.js'); await e.get('./txt/a.js');
  assert.strictEqual(e.asked.length, 2);
  assert.ok(e.waits.every(function (ms) { return ms === 0; }));
});
var LIB = 'https://cdn.jsdelivr.net/npm/some@1.2.3/x.js';
test('libraries: one with a version in its address is looked at when it comes, and never again', async function () {
  var e = makeEnv(MANIFEST, null, null, {}), loose = 'https://cdn.jsdelivr.net/npm/some/x.js';
  await e.get(LIB); await e.get(LIB);
  assert.strictEqual(e.asked.length, 1);
  assert.strictEqual(e.asked[0].o.mode, 'cors', 'an error page must not pass for the file');
  assert.strictEqual(await body(await e.get(LIB, { mode: 'cors' })), 'lib ' + LIB);
  assert.strictEqual(e.asked.length, 1, 'the same copy for a <script> and for a fetch()');
  await e.get(loose); await e.get(loose);
  assert.strictEqual(e.asked.length, 3, 'without a version: at every use');
});
test('libraries: an error page is not kept', async function () {
  var status = 503, e = makeEnv(MANIFEST, null, null, { cdn: function () { return status; } });
  assert.strictEqual((await e.get(LIB)).status, 503, 'the page sees that it failed');
  assert.ok(!await e.own().match(LIB));
  status = 200;
  assert.strictEqual(await body(await e.get(LIB)), 'lib ' + LIB);
  // nor when it is one of those that come with the app, or are fetched when back online
  status = 404;
  e = makeEnv(MANIFEST, null, null, { cdn: function () { return status; } });
  await e.send('install', {});
  var fb = e.t.PRECACHE_CROSS_ORIGIN.find(function (u) { return /firebase-app/.test(u); }), css = e.t.PRECACHE_CROSS_ORIGIN[0];
  assert.ok(!await e.own().match(fb) && !await e.own().match(css));
  await e.send('message', { data: 'REFRESH_CACHE' });
  assert.ok(!await e.own().match(fb));
  // (an update that gets one keeps the copy the version before had)
  e = update({ cdn: function () { return status; } });
  await e.send('install', {});
  assert.ok(await e.own().match(fb) && await e.own().match(css));
});
test('libraries: a copy from before that can\'t be looked into is used, and replaced', async function () {
  var e = makeEnv(MANIFEST, null, null, {});
  await e.own().put(LIB, opaque());
  assert.strictEqual((await e.get(LIB)).type, 'opaque');
  assert.strictEqual((await e.get(LIB)).type, 'default');
  assert.strictEqual(e.asked.length, 1);
  await e.own().put(LIB, opaque());
  assert.strictEqual(await body(await e.get(LIB, { mode: 'cors' })), 'lib ' + LIB, 'a fetch() can\'t use it at all');
});
test('libraries: a site that can only be asked the plain way', async function () {
  var e = makeEnv(MANIFEST, null, null, { cdn: function () { return false; } });
  assert.strictEqual((await e.get(LIB)).type, 'opaque');
  assert.strictEqual(e.asked.length, 2);
  assert.strictEqual((await e.get(LIB)).type, 'opaque');
  assert.strictEqual(e.asked.length, 4, 'nobody knows what that is: asked again at every use');
});
test('offline: the copy at hand, else 504', async function () {
  var e = makeEnv(MANIFEST, null, null, { down: function () { return true; } });
  await e.own().put('./txt/a.js', text('a'));
  assert.strictEqual(await body(await e.get('./txt/a.js')), 'a');
  assert.strictEqual((await e.get('./txt/b.js')).status, 504);
});

// ---- txt.html for Chrome: its scripts apart ----
function big(name) { return 'var ' + name + ' = 1; // “' + name + '” ' + 'x'.repeat(60000); }
function pageOf(name) { return '<!DOCTYPE html><title>' + name + '</title><script>small()</script><p>$& $1</p><script>' + big(name + 1) + '</script><script src="./a.js"></script><script>' + big(name + 2) + '</script></body>'; }
// What the browser would run: the page with its parts put back in.
async function whole(e, html) {
  var out = html, parts = html.match(/<script src="\.\/__cade\/[^"]+" onerror="[^"]*"><\/script>/g) || [];
  for (const p of parts) { const r = await e.get(/src="([^"]+)"/.exec(p)[1]); assert.strictEqual(r.status, 200); assert.ok(/^text\/javascript/.test(r.headers.get('content-type'))); const code = await r.text(); out = out.replace(p, function () { return '<script>' + code + '</script>'; }); }
  return { html: out, parts: parts.length };
}
test('Chrome gets the page with its big scripts as files; any other browser, and a fetch(), the whole page', async function () {
  var page = pageOf('a'), site = { 'txt.html': page };
  var e = update({ chrome: true, site: site });
  await e.send('install', {}); await e.send('activate', {});
  e.opts.down = function () { return true; };
  var got = await body(await e.get('./txt.html?ws=a&room=b', PAGE)), w = await whole(e, got);
  assert.strictEqual(w.parts, 2); assert.strictEqual(w.html, page);
  assert.ok(got.length < 2000 && got.includes('<script>small()</script>'), 'small scripts stay');
  assert.strictEqual(await body(await e.get('./txt.html', { mode: 'cors' })), page);
  e = update({ site: site });
  await e.send('install', {});
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), page, 'an iPhone');
});
test('a file of the split page is missing: the whole page', async function () {
  var page = pageOf('a'), e = update({ chrome: true, site: { 'txt.html': page } });
  await e.send('install', {});
  var names = [...e.store.get(e.t.CACHE_NAME).keys()].filter(function (u) { return /__cade\/txt-/.test(u); });
  assert.strictEqual(names.length, 2);
  await e.own().delete(names[1]);
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), page);
  assert.strictEqual((await e.get(names[1])).status, 404);
  assert.ok(!e.fetched.includes(names[1]), 'the server is not asked for it');
});
test('a file of the split page is broken: the page drops the split copy and loads again, whole', async function () {
  var page = pageOf('a'), e = update({ chrome: true, site: { 'txt.html': page } });
  await e.send('install', {});
  var got = await body(await e.get('./txt.html', PAGE)), last = /onerror="([^"]*)"/.exec(got)[1];
  // what the page runs then
  var asked = [], loads = 0, ctx = { fetch: function (u) { asked.push(u); return e.get(u, { mode: 'cors' }); }, location: { reload: function () { loads++; } } };
  await vm.runInNewContext(last, ctx);
  assert.strictEqual(asked.length, 1); assert.strictEqual(loads, 1);
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), page);
  assert.ok(![...e.store.get(e.t.CACHE_NAME).keys()].some(function (u) { return /__cade\/txt/.test(u); }), 'the broken file is gone too');
  ctx.fetch = function () { return Promise.resolve({ ok: false }); }; loads = 0;
  await vm.runInNewContext(last, ctx);
  assert.strictEqual(loads, 0, 'no endless reloading');
});
test('a changed page: a new split copy, never one older than the page', async function () {
  var site = { 'txt.html': pageOf('a') }, e = makeEnv(MANIFEST, null, null, { chrome: true, site: site });
  await e.get('./txt.html', PAGE);
  assert.strictEqual((await whole(e, await body(await e.get('./txt.html', PAGE)))).html, pageOf('a'));
  site['txt.html'] = pageOf('b');
  await e.get('./txt.html', PAGE);
  assert.strictEqual((await whole(e, await body(await e.get('./txt.html', PAGE)))).html, pageOf('b'));
  site['txt.html'] = 'no scripts at all';
  await e.get('./txt.html', PAGE);
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), 'no scripts at all');
});
test('a page the version before has just handed out finds its files in the new one', async function () {
  var e = update({ chrome: true, site: { 'txt.html': pageOf('b') } }), old = e.open('cade-v1');
  var f = './__cade/txt-0123456789ab.js';
  await old.put('./__cade/txt.html', text('split', { 'x-cade-parts': f })); await old.put(f, text('old code'));
  await e.send('install', {}); await e.send('activate', {});
  assert.ok(!e.store.has('cade-v1'));
  assert.strictEqual(await body(await e.get(f)), 'old code');
  assert.strictEqual((await whole(e, await body(await e.get('./txt.html', PAGE)))).html, pageOf('b'));
});
test('the real txt.html: two files, and together they are the page', async function () {
  var page = fs.readFileSync(path.join(__dirname, '../../txt.html'), 'utf8');
  var e = makeEnv(MANIFEST, null, null, { chrome: true, site: { 'txt.html': page } });
  await e.get('./txt.html', PAGE);
  var got = await body(await e.get('./txt.html', PAGE)), w = await whole(e, got);
  assert.strictEqual(w.parts, 2);
  assert.ok(w.html === page, 'put back in, they are the page');
  assert.ok(got.length < page.length / 4);
  [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(function (m) { new vm.Script(m[1]); });
});

// ---- The list by which an update knows what changed ----
test('txt/files.json is right for the files as they are (else: node tools/release.js)', function () {
  var now = release.build();
  assert.deepStrictEqual(now.missing, [], 'listed in sw.js or txt/manifest.json, but not there');
  assert.ok(fs.readFileSync(path.join(__dirname, '../../', release.LIST), 'utf8') === now.text, 'out of date: node tools/release.js --list');
});

(async function () {
  var passed = 0;
  for (var i = 0; i < tests.length; i++) {
    try { await tests[i][1](); passed++; } catch (e) { console.error('FAIL ' + tests[i][0] + '\n' + (e.stack || e)); process.exitCode = 1; }
  }
  console.log(passed + '/' + tests.length + ' sw offline tests passed');
})();
