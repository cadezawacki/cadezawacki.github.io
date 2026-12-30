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
//       site answers the n-th time instead of the file), day (function → when the release was
//       made whose files the site hands out), later (ms: so much time has gone by),
//       patience (ms: a timer set for longer than that never goes off)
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
    var tag = '"' + hash(body) + '"', head = { etag: tag, 'content-encoding': 'br' };
    if (opts.day) head['last-modified'] = new Date(opts.day()).toUTCString();
    if (o && o.headers && o.headers['If-None-Match'] === tag) return Promise.resolve(new Response(null, { status: 304, headers: { etag: tag } }));
    return Promise.resolve(text(body, head));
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
  var soon = function (fn, ms) { waits.push(ms); return ms > (opts.patience || Infinity) ? 0 : setImmediate(fn); };
  var Clock = class extends Date { static now() { return Date.now() + (opts.later || 0); } };
  var ctx = { Date: Clock, self: self, caches: caches, fetch: fetch, URL: URL, Request: Request, Response: Response, Headers: Headers, TextDecoder: TextDecoder, TextEncoder: TextEncoder, crypto: crypto.webcrypto, console: console, setTimeout: soon, Promise: Promise };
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
var ALL = Object.assign({}, META, { all: true });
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
  assert.deepStrictEqual(['pack', 'storage', 'flagoff', 'pinned', 'stale', 'never', 'eagerw'].map(function (id) { return k(id, ALL); }), ['app', 'always', null, 'pinned', 'all', 'all', 'all'], 'every widget is kept, less the ones switched off');
  assert.strictEqual(k('never', Object.assign({}, ALL, { all: 1 })), null);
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
  var e = makeEnv(MANIFEST, o.meta || META, [], { site: site, down: o.down, chrome: o.chrome, cdn: o.cdn, busy: o.busy, local: o.local });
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
// This version was first tried so many minutes ago (v: or another one).
function tried(e, minutes, v) { e.open('cade-meta').put('./__cade/update.json', text(JSON.stringify({ v: v || e.t.CACHE_VERSION, at: Date.now() - minutes * 60000 }))); }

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

test('every widget is kept: an update takes them all along and brings the ones that weren\'t here', async function () {
  var gone = '';
  var e = update({ meta: ALL, down: function (u) { return !!gone && u.includes(gone); } });
  await e.send('install', {});
  var c = e.own(), has = function (f) { return c.match('./txt/widgets/' + f); };
  assert.ok(await has('stale/stale.js') && await has('eagerw/eagerw-core.js') && await has('recent/recent-ui.js'), 'also those not opened for months');
  assert.ok(await has('never/never.js'), 'one this version adds');
  assert.ok(!await has('flagoff/flagoff.js'), 'not the one that is switched off');
  assert.ok(!e.fetched.some(function (u) { return /stale|eagerw|recent/.test(u); }), 'nothing twice: ' + e.fetched);
  assert.deepStrictEqual(e.did, ['skipWaiting']);
  // one that wasn't here can't be had now: the update isn't put off for it, and it comes later
  e = update({ meta: ALL, down: function (u) { return !!gone && u.includes(gone); } }); gone = 'never.js';
  await e.send('install', {});
  assert.deepStrictEqual(e.did, ['skipWaiting']);
  assert.ok(!await e.own().match('./txt/widgets/never/never.js'));
  gone = ''; e.fetched.length = 0;
  await e.send('message', { data: 'REFRESH_CACHE' });
  assert.ok(await e.own().match('./txt/widgets/never/never.js'));
  assert.deepStrictEqual(modulesFetched(e), ['never']);
  // the user's force reload brings all of them back
  e.fetched.length = 0;
  await e.send('message', { data: { type: 'CADE_REFRESH' }, ports: [] });
  assert.deepStrictEqual(modulesFetched(e).filter(function (id) { return MANIFEST.modules.some(function (m) { return m.id === id; }); }),
    ['eagerused', 'eagerw', 'never', 'pack', 'pinned', 'plug', 'recent', 'stale', 'storage']);
});

test('an update: libraries with a version in their address are taken over, unless they must be readable', async function () {
  var e = update();
  await e.send('install', {});
  var libs = e.fetched.filter(function (u) { return !own(u); });
  assert.ok(libs.length && libs.every(function (u) { return !e.t.PINNED.test(u) || /typo/.test(u); }), 'pinned ones not again: ' + libs);
  assert.strictEqual((await e.own().match(e.t.PRECACHE_CORS[0])).type, 'default', 'the spelling library, readable now');
  assert.ok(await e.own().match(e.t.PRECACHE_CROSS_ORIGIN.find(function (u) { return /firebase-app/.test(u); })));
});

test('an update without a list for exactly this version, for good: downloads everything', async function () {
  for (const list of [null, { sw: 1, version: MANIFEST.version, files: {} }, 'versions']) {
    var e = update(); tried(e, 16);
    if (list === 'versions') e.opts.list.version = 'another'; else e.opts.list = list;
    await e.send('install', {});
    assert.ok(e.fetched.includes(ORIGIN + '/assets/cade-dialog.js') && e.fetched.includes(ORIGIN + '/txt/plugins/plug/plug.js'));
    assert.strictEqual(await body(await e.own().match('./txt.html')), 'page 2');
    // nobody can tell whether these are the right ones: their next use asks again
    for (const f of ['./txt/plugins/plug/plug.js', './txt/manifest.json']) assert.strictEqual((await e.own().match(f)).headers.get('x-cade-checked'), null, f);
  }
});

test('a file is not what the list says, for good: kept, and checked at its next use', async function () {
  var e = update(); tried(e, 16);
  e.opts.list.files['./txt/scripts/pack/pack.js'] = hash('pack 3');
  await e.send('install', {});
  var r = await e.own().match('./txt/scripts/pack/pack.js');
  assert.strictEqual(r.headers.get('x-cade-checked'), null);
  assert.strictEqual(await body(r), 'pack 2');
  assert.deepStrictEqual(e.asked.filter(function (a) { return /pack\.js$/.test(a.url); }).map(function (a) { return a.cache; }), ['default', 'reload']);
});

var apps = function (e) { return [...e.store.keys()].filter(function (n) { return /^cade-v\d/.test(n); }).sort(); };
// The version at hand stays as it was, and nothing of the new one is left.
async function putOff(e, why) {
  await assert.rejects(e.send('install', {}), /put off/, why);
  assert.deepStrictEqual(apps(e), ['cade-v1'], why);
  assert.strictEqual(await body(await e.open('cade-v1').match('./txt.html')), 'page 1', why);
  assert.deepStrictEqual(e.did, [], why);
}
test('the host is still switching to the new release: the version at hand stays, and the next open tries again', async function () {
  var behind = {
    'the page is the old one': { 'txt.html': 'page 1' },
    'a file is not there yet': { 'txt/scripts/pack/pack.js': null },
    'the list is not there yet': { 'txt/files.json': null },
    'the list is the old one': { 'txt/files.json': JSON.stringify({ sw: 1, version: 'old', files: {} }) },
    'the list of modules is the old one': { 'txt/manifest.json': JSON.stringify({ version: 'old', modules: [] }) },
  };
  for (const why in behind) {
    var e = update(), now = e.opts.site;
    e.opts.site = Object.assign({}, now, behind[why]);
    await putOff(e, why);
    if (/^the list/.test(why)) assert.deepStrictEqual(e.fetched, [ORIGIN + '/txt/manifest.json', ORIGIN + '/txt/files.json'], why + ': nothing else is downloaded');
    await putOff(e, why + ', again');
    e.opts.site = now;
    await e.send('install', {});
    assert.deepStrictEqual(e.did, ['skipWaiting'], why);
    for (const f of ['./txt.html', './txt/scripts/pack/pack.js', './txt/manifest.json']) assert.ok((await e.own().match(f)).headers.get('x-cade-checked'), why + ': ' + f);
    assert.strictEqual(await body(await e.own().match('./txt.html')), 'page 2', why);
  }
});
test('... but not for longer than a quarter of an hour, and never on a developer\'s own server', async function () {
  var wrong = function (o) { var e = update(o); e.opts.list.files['./txt/scripts/pack/pack.js'] = hash('pack 3'); return e; };
  for (const [minutes, v, off] of [[14, 0, true], [16, 0, false], [16, 1, true], [-14, 0, true], [-1e6, 0, false]]) {   // (the last two: a clock that was wrong)
    var e = wrong(), why = minutes + ' minutes ago, version ' + (v || 'this'); tried(e, minutes, v);
    if (off) { await putOff(e, why); continue; }
    await e.send('install', {}); assert.deepStrictEqual(e.did, ['skipWaiting'], why);
  }
  // it can't be noted when it began: then not at all
  e = wrong(); var real = e.caches.open;
  e.caches.open = function (n) { return real(n).then(function (c) { if (n === 'cade-meta') c.put = function () { return Promise.reject(new Error('QuotaExceededError')); }; return c; }); };
  await e.send('install', {}); assert.deepStrictEqual(e.did, ['skipWaiting']);
  e = wrong({ local: true }); await e.send('install', {}); assert.deepStrictEqual(e.did, ['skipWaiting']);
});
test('only the browser\'s own copy says that a file is not there: the server has it', async function () {
  var e = update({ busy: function (u, n) { return /pack\.js$/.test(u) && n === 1 ? 404 : 0; } });
  await e.send('install', {});
  assert.strictEqual(await body(await e.own().match('./txt/scripts/pack/pack.js')), 'pack 2');
  assert.deepStrictEqual(e.asked.filter(function (a) { return /pack\.js$/.test(a.url); }).map(function (a) { return a.cache; }), ['default', 'reload']);
});
test('cut off in the middle, an update leaves the version at hand alone', async function () {
  var e = update({ down: function (u) { return /pack\.js$/.test(u); } });
  await assert.rejects(e.send('install', {}), /cut short/);
  assert.deepStrictEqual(apps(e), ['cade-v1']);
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
    assert.deepStrictEqual(apps(e), ['cade-v1'], 'the version at hand stays');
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
  assert.deepStrictEqual(apps(e), [e.t.CACHE_NAME]);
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

test('a server that is behind: its older copy never replaces a newer one', async function () {
  var T = Date.parse('2026-12-29T10:00:00Z'), day = T, site = { 'txt.html': 'page 2', 'txt/a.js': 'two' }, o = { site: site, day: function () { return day; } }, e = makeEnv(MANIFEST, null, null, o), c = e.own();
  var checked = async function (f) { return +(await c.match(f)).headers.get('x-cade-checked') || 0; };
  var aged = async function (f) { var r = await c.match(f), h = new Headers(r.headers); h.set('x-cade-checked', String(Date.now() - 2 * DAY)); await c.put(f, new Response(await r.text(), { headers: h })); };
  await e.get('./txt.html', PAGE); await e.get('./txt/a.js'); await e.get('./txt/manifest.json');
  site['txt.html'] = 'page 1'; site['txt/a.js'] = 'one'; site['txt/manifest.json'] = '{"version":"old"}'; day = T - DAY;
  for (var i = 0; i < 2; i++) {
    await aged('./txt/a.js'); e.asked.length = 0;
    await e.get('./txt.html', PAGE); await e.get('./txt/a.js'); await e.get('./txt/manifest.json', { cache: 'no-cache' });
    assert.ok(['/txt.html', '/txt/a.js', '/txt/manifest.json'].every(function (u) { return e.asked.some(function (a) { return a.url === ORIGIN + u; }); }), 'they are asked for');
    assert.deepStrictEqual([await body(await c.match('./txt.html')), await body(await c.match('./txt/a.js')), JSON.parse(await body(await c.match('./txt/manifest.json'))).version], ['page 2', 'two', MANIFEST.version]);
    assert.ok(Date.now() - await checked('./txt/a.js') > DAY, 'and again at the next use');
  }
  // a file that comes for the first time, from such a server: used, and asked for again each time until it fits
  assert.strictEqual(await body(await e.get('./txt/b.js')), 'txt/b.js'); assert.strictEqual(await checked('./txt/b.js'), 0);
  await e.get('./txt/b.js'); assert.ok(e.asked[e.asked.length - 1].tag, 'unchanged there'); assert.strictEqual(await checked('./txt/b.js'), 0);
  // the server has caught up, and then there is a newer release
  day = T; site['txt/b.js'] = 'b 2'; await e.get('./txt/b.js');
  assert.strictEqual(await body(await c.match('./txt/b.js')), 'b 2'); assert.ok(await checked('./txt/b.js'));
  day = T + DAY; site['txt.html'] = 'page 3'; site['txt/a.js'] = 'three'; await e.get('./txt.html', PAGE); await e.get('./txt/a.js');
  assert.deepStrictEqual([await body(await c.match('./txt.html')), await body(await c.match('./txt/a.js'))], ['page 3', 'three']);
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
test('a page that starts without this worker\'s knowledge shows up with its first request: nothing in the background for a while', async function () {
  var e = makeEnv(MANIFEST, null, null, {}), use = function (page) { e.waits.length = 0; return e.send('fetch', { request: new Request(ORIGIN + '/vote/core.js'), clientId: page }); };
  await use('a'); e.opts.later = DAY / 24;
  await use('a'); assert.deepStrictEqual(e.waits, [0], 'it has been open for a while');
  await use('b'); assert.ok(e.waits[0] > 4000);
  e.opts.later *= 2; await use('b'); assert.deepStrictEqual(e.waits, [0]);
});
test('while a new version is on its way, nothing of this one is replaced: they must still fit together', async function () {
  var site = { 'txt/a.js': 'one', 'txt.html': appPage('a') }, e = makeEnv(MANIFEST, null, null, { site: site, patience: 10000 }), c = e.own(), did = [];
  await e.send('install', {}); await e.send('activate', {}); await e.get('./txt/a.js');
  var r = await c.match('./txt/a.js'); await c.put('./txt/a.js', new Response(await r.text(), { headers: { 'x-cade-checked': String(Date.now() - 2 * DAY) } }));
  site['txt/a.js'] = 'two'; site['txt.html'] = appPage('b'); site['txt/manifest.json'] = JSON.stringify({ version: 'new', modules: [] });
  // the page starts: is there a newer version? (that takes a moment)
  var find = true, go;
  e.self.registration.update = async function () { did.push('update'); await new Promise(function (r) { setTimeout(r, 20); }); if (find) e.self.registration.installing = {}; };
  go = function () { e.asked.length = 0; return Promise.all([e.get('./txt/manifest.json', { cache: 'no-cache' }), e.get('./txt/a.js')]); };
  await go();
  assert.deepStrictEqual([did, e.asked], [['update'], []], 'yes: that brings its own');
  assert.strictEqual(JSON.parse(await body(await c.match('./txt/manifest.json'))).version, MANIFEST.version);
  await go(); assert.deepStrictEqual(e.asked, [], 'nor later, while it is being installed');
  // it was put off; at the next look there is none
  e.self.registration.installing = null; find = false;
  await go();
  assert.deepStrictEqual(e.asked.map(function (a) { return a.url.slice(ORIGIN.length); }).sort(), ['/txt/a.js', '/txt/manifest.json']);
  assert.strictEqual(await body(await c.match('./txt/a.js')), 'two');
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

// ---- txt.html, opened: its scripts apart ----
function big(name) { return 'var ' + name + ' = 1; // “' + name + '” ' + 'x'.repeat(60000); }
function pageOf(name) { return '<!DOCTYPE html><title>' + name + '</title><script>small()</script><p>$& $1</p><script>' + big(name + 1) + '</script><script src="./a.js"></script><script>' + big(name + 2) + '</script></body>'; }
// What the browser would run: the page with its parts put back in.
async function whole(e, html) {
  var out = html, parts = html.match(/<script src="\.\/__cade\/[^"]+" onerror="[^"]*"><\/script>/g) || [];
  for (const p of parts) { const r = await e.get(/src="([^"]+)"/.exec(p)[1]); assert.strictEqual(r.status, 200); assert.ok(/^text\/javascript/.test(r.headers.get('content-type'))); const code = await r.text(); out = out.replace(p, function () { return '<script>' + code + '</script>'; }); }
  return { html: out, parts: parts.length };
}
test('a page that is opened comes with its big scripts as files, on an iPhone and in Chrome; a fetch() gets the whole page', async function () {
  var page = pageOf('a'), site = { 'txt.html': page };
  for (const chrome of [false, true]) {
    var e = update({ chrome: chrome, site: site });
    await e.send('install', {}); await e.send('activate', {});
    e.opts.down = function () { return true; };
    var got = await body(await e.get('./txt.html?ws=a&room=b', PAGE)), w = await whole(e, got);
    assert.strictEqual(w.parts, 2); assert.strictEqual(w.html, page);
    assert.ok(got.length < 2000 && got.includes('<script>small()</script>'), 'small scripts stay');
    assert.strictEqual(await body(await e.get('./txt.html', { mode: 'cors' })), page);
  }
});
var parts = function (e) { return [...e.open('cade-start') && e.store.get('cade-start').keys()].filter(function (u) { return /__cade\/txt-/.test(u); }); };
test('a file of the split page is missing: the whole page', async function () {
  var page = pageOf('a'), e = update({ site: { 'txt.html': page } });
  await e.send('install', {});
  var names = parts(e);
  assert.strictEqual(names.length, 2);
  await e.open('cade-start').delete(names[1]);
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), page);
  assert.strictEqual((await e.get(names[1])).status, 404);
  assert.ok(!e.fetched.includes(names[1]), 'the server is not asked for it');
});
test('a file of the split page is broken: the page drops the split copy and loads again, whole', async function () {
  var page = pageOf('a'), e = update({ site: { 'txt.html': page } });
  await e.send('install', {});
  var got = await body(await e.get('./txt.html', PAGE)), last = /onerror="([^"]*)"/.exec(got)[1];
  // what the page runs then
  var asked = [], loads = 0, ctx = { fetch: function (u) { asked.push(u); return e.get(u, { mode: 'cors' }); }, location: { reload: function () { loads++; } } };
  await vm.runInNewContext(last, ctx);
  assert.strictEqual(asked.length, 1); assert.strictEqual(loads, 1);
  assert.strictEqual(await body(await e.get('./txt.html', PAGE)), page);
  assert.ok(!parts(e).length && !await e.own().match('./__cade/txt.html'), 'the broken file is gone too');
  ctx.fetch = function () { return Promise.resolve({ ok: false }); }; loads = 0;
  await vm.runInNewContext(last, ctx);
  assert.strictEqual(loads, 0, 'no endless reloading');
});
test('a changed page: a new split copy, never one older than the page', async function () {
  var site = { 'txt.html': pageOf('a') }, e = makeEnv(MANIFEST, null, null, { site: site });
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
  var e = update({ site: { 'txt.html': pageOf('b') } }), old = e.open('cade-v1');
  var f = './__cade/txt-0123456789ab.js';
  await old.put('./__cade/txt.html', text('split', { 'x-cade-parts': f })); await old.put(f, text('old code'));
  await e.send('install', {}); await e.send('activate', {});
  assert.ok(!e.store.has('cade-v1'));
  assert.strictEqual(await body(await e.get(f)), 'old code');
  assert.strictEqual((await whole(e, await body(await e.get('./txt.html', PAGE)))).html, pageOf('b'));
});

// ---- The start page: the first frame's things first, and a picture of the app among them ----
var FROM = '<!--start picture 2-->', TO = '<!--/start picture 2-->', MARK = '/* ---- up to here before the first frame, from here after it ---- */', PIC = '<div id="start-pic">the note</div>', TXT = ORIGIN + '/txt.html';
// A page with everything the worker looks for in txt.html.
function appPage(name) {
  return '<!DOCTYPE html><html><head><title>' + name + '</title><script>theme()</script><style>lib{}</style><style data-app>:root{--bg:#fff}' + MARK + '.bar{}</style></head><body>\n<script>picture()</script><p>$& $1</p><script>'
    + big(name + 1) + '</script><script src="./a.js"></script><script>' + big(name + 2) + '</script><i></i></body></html>';
}
// The other way round: the page the worker made it from, what is between its marks, and its files.
async function inOrder(e, html) {
  var w = await whole(e, html), at = 0, cut = function (to) { var i = w.html.indexOf(to, at), t = w.html.slice(at, i); assert.ok(i >= 0, 'there is ' + to.slice(0, 60)); at = i + to.length; return t; };
  var top = cut('<link rel="expect" href="#cade-seen" blocking="render">'), head = cut('<style data-app>') + '<style data-app>' + cut('</style>'), after = cut(FROM), picture = cut(TO);
  assert.strictEqual(cut("<script>if(!document.getElementById('start-pic')){"), ''); var theme = cut('}</script><script id="cade-seen">'); cut('<template id="cade-rest"><style data-app>');
  var rules = cut('</style>'), rest = cut('</template><script>('); cut(".content)</script>");
  return { page: top + '<script>' + theme + '</script>' + head + rules + '</style>' + after + rest + w.html.slice(at), picture: picture, parts: w.parts, first: html.slice(0, html.indexOf('<template id="cade-rest">')) };
}
// As if the app had saved its picture there (startpic.js).
async function savePicture(e, room) {
  var c = e.open('cade-start'), r = await c.match(TXT), t = await r.text(), h = new Headers(r.headers); h.set('x-cade-room', encodeURIComponent(room));
  assert.ok(t.includes(FROM + TO)); await c.put(TXT, new Response(t.replace(FROM + TO, function () { return FROM + PIC + TO; }), { headers: h }));
}
var hasPicture = async function (e, address, o) { return (await body(await e.get(address, o || PAGE))).includes(PIC); };

test('the start page: what the first frame needs, then the rest, and nothing is lost', async function () {
  var page = appPage('a'), e = update({ site: { 'txt.html': page } });
  await e.send('install', {}); await e.send('activate', {});
  for (const address of ['./txt.html', './txt.html?ws=a&room=b']) {
    var w = await inOrder(e, await body(await e.get(address, PAGE)));
    assert.strictEqual(w.page, page); assert.strictEqual(w.parts, 2); assert.strictEqual(w.picture, '');
    assert.ok(w.first.includes('--bg') && !w.first.includes('.bar') && !w.first.includes('picture()'), 'the colors first, everything else after the first frame');
  }
  assert.strictEqual(await body(await e.get('./txt.html', { mode: 'cors' })), page, 'a fetch() gets the whole page');
});
test('the start page with the picture: for the plain address and the picture\'s room', async function () {
  var e = update({ site: { 'txt.html': appPage('a') } });
  await e.send('install', {}); await e.send('activate', {}); await savePicture(e, 'my room/ü');
  e.opts.down = function () { return true; };
  var room = encodeURIComponent('my room/ü');
  for (const q of ['', '?ws=home', '?ws=home&room=' + room, '?room=' + room]) assert.ok(await hasPicture(e, './txt.html' + q), q);
  for (const q of ['?room=other', '?room=' + room + '&clip=x', '?clip=x', '?widget=timer', '?ws=home&room=other']) assert.ok(!await hasPicture(e, './txt.html' + q), q);
  assert.ok(!await hasPicture(e, './txt.html', { mode: 'cors' }));
});
test('an update makes the start page anew, around the picture', async function () {
  var site = { 'txt.html': appPage('a') }, e = makeEnv(MANIFEST, null, null, { site: site });
  await e.send('install', {}); await e.send('activate', {}); await savePicture(e, 'r'); var first = parts(e);
  site['txt.html'] = appPage('b');
  await e.get('./txt.html', PAGE);   // (the page alone changed)
  var w = await inOrder(e, await body(await e.get('./txt.html', PAGE)));
  assert.strictEqual(w.page, appPage('b')); assert.strictEqual(w.picture, PIC); assert.ok(await hasPicture(e, './txt.html?room=r'));
  assert.strictEqual(first.filter(function (u) { return parts(e).includes(u); }).length, 2, 'the files of the page before stay, somebody may just have opened it');
  site['txt.html'] = appPage('c'); await e.get('./txt.html', PAGE);
  assert.ok(parts(e).length === 4 && !first.some(function (u) { return parts(e).includes(u); }), 'and go at the next one');
  // of another version of the worker: not handed out before it has been made anew
  var c = e.open('cade-start'), r = await c.match(TXT), h = new Headers(r.headers); h.set('x-cade-version', '1');
  await c.put(TXT, new Response(await r.text(), { headers: h }));
  assert.ok(!await hasPicture(e, './txt.html')); await e.send('activate', {}); assert.ok(await hasPicture(e, './txt.html'));
  // the marks are gone from the page: no picture, but a page
  site['txt.html'] = pageOf('d'); await e.get('./txt.html', PAGE);
  assert.strictEqual((await whole(e, await body(await e.get('./txt.html', PAGE)))).html, pageOf('d'));
});
test('the files of the version before were cleared away meanwhile: made again', async function () {
  var e = update({ site: { 'txt.html': appPage('a') } });
  await e.send('install', {});
  for (const u of parts(e)) await e.open('cade-start').delete(u);   // (the version before cleans up, too)
  await e.send('activate', {});
  assert.strictEqual((await inOrder(e, await body(await e.get('./txt.html', PAGE)))).page, appPage('a'));
});
test('a file of the start page is broken: whole from then on, still from the cache the browser takes it from', async function () {
  var page = appPage('a'), e = update({ site: { 'txt.html': page } });
  await e.send('install', {}); await e.send('activate', {}); await savePicture(e, 'r');
  assert.strictEqual((await e.get('./__cade/whole', { mode: 'cors' })).status, 200);
  assert.strictEqual(await body(await e.open('cade-start').match(TXT)), page); assert.strictEqual(await body(await e.get('./txt.html', PAGE)), page); assert.ok(!parts(e).length);
  assert.strictEqual((await e.get('./__cade/whole', { mode: 'cors' })).status, 404, 'no endless reloading');
});
test('no page is ever left to the browser alone: without the start page, this worker still has one', async function () {
  var e = update({ site: { 'txt.html': appPage('a') } }), rules = 0;
  await e.send('install', { addRoutes: function () { rules++; return Promise.resolve(); } }); await e.send('activate', {});
  assert.strictEqual(rules, 0, 'a miss would go to the network');
  await e.caches.delete('cade-start');
  for (const u of ['./txt.html', './txt', './txt.html?ws=a&room=b']) assert.ok((await body(await e.get(u, PAGE))).indexOf('Open the app once') < 0, u);
});
test('the device\'s storage fails: another way, never an error', async function () {
  var e = update({ site: { 'txt.html': appPage('a') } }), real = e.caches.open;
  await e.send('install', {}); await e.send('activate', {});
  e.caches.open = function () { return Promise.reject(new Error('UnknownError')); };
  assert.ok((await e.get('./txt.html', PAGE)).status > 0);
  e.caches.open = real;
});
test('no room left for the start page: never one of another version', async function () {
  var site = { 'txt.html': appPage('a') }, e = makeEnv(MANIFEST, null, null, { site: site });
  await e.send('install', {}); await e.send('activate', {}); await savePicture(e, 'r');
  var c = e.open('cade-start'), r = await c.match(TXT), h = new Headers(r.headers), real = e.caches.open, put, tried = 0; h.set('x-cade-version', '1');
  await c.put(TXT, new Response(await r.text(), { headers: h }));
  // only what is small enough still fits: the page without the picture
  e.caches.open = function (n) { return real(n).then(function (k) { if (n !== 'cade-start') return k; put = k.put; k.put = async function (u, a) { if (String(u.url || u).endsWith('/txt.html')) { tried++; if ((await a.clone().text()).includes(PIC)) throw new Error('QuotaExceededError'); } return put(u, a); }; return k; }); };
  await e.send('activate', {}); assert.strictEqual(tried, 2);
  var now = await c.match(TXT); assert.strictEqual(now.headers.get('x-cade-version'), String(e.t.CACHE_VERSION)); assert.ok(!now.headers.has('x-cade-room'));
  assert.strictEqual((await inOrder(e, await body(now))).page, appPage('a'));
  // nothing fits at all: none is there, and the page comes from the big cache
  await c.put(TXT, new Response(await body(await c.match(TXT)), { headers: h }));
  e.caches.open = function (n) { return real(n).then(function (k) { if (n === 'cade-start') k.put = function () { return Promise.reject(new Error('QuotaExceededError')); }; return k; }); };
  await e.send('activate', {}); assert.strictEqual(await c.match(TXT), undefined);
  assert.strictEqual((await inOrder(e, await body(await e.get('./txt.html', PAGE)))).page, appPage('a'));
});
test('a worker that has been replaced writes no start page any more', async function () {
  var site = { 'txt.html': appPage('a') }, e = makeEnv(MANIFEST, null, null, { site: site });
  await e.send('install', {}); await e.send('activate', {});
  var c = e.open('cade-start'); await c.put(TXT, new Response('of the next version', { headers: { 'x-cade-version': '2' } }));
  e.self.serviceWorker = { state: 'redundant' }; await e.send('activate', {});
  assert.strictEqual(await body(await c.match(TXT)), 'of the next version');
  e.self.serviceWorker.state = 'activated'; await e.send('activate', {});
  assert.strictEqual((await c.match(TXT)).headers.get('x-cade-version'), String(e.t.CACHE_VERSION));
});
test('a page that came that way says so: newer page? newer worker?', async function () {
  var site = { 'txt.html': appPage('a') }, e = makeEnv(MANIFEST, null, null, { site: site }), say = { data: { type: 'CADE_OPENED' } };
  await e.send('install', {}); await e.send('activate', {}); await savePicture(e, 'r'); e.asked.length = 0; e.did.length = 0;
  site['txt.html'] = appPage('b');
  await e.send('message', say);
  assert.deepStrictEqual(e.asked.map(function (a) { return a.url; }), [TXT]); assert.deepStrictEqual(e.did, ['update']);
  var w = await inOrder(e, await body(await e.open('cade-start').match(TXT))); assert.strictEqual(w.page, appPage('b')); assert.strictEqual(w.picture, PIC);
  e.asked.length = 0; await e.send('message', say); assert.deepStrictEqual(e.asked, [], 'asked a moment ago');
  // everything on this device was cleared: back again, or the next start without a connection fails
  await e.caches.delete('cade-start'); await e.caches.delete(e.t.CACHE_NAME); await e.send('message', say);
  assert.strictEqual((await inOrder(e, await body(await e.open('cade-start').match(TXT)))).page, appPage('b'));
});
test('a page that doesn\'t say so: it reads the list of its modules', async function () {
  var site = { 'txt.html': appPage('a') }, make = async function () { var e = makeEnv(MANIFEST, null, null, { site: site }); site['txt.html'] = appPage('a'); await e.send('install', {}); await e.send('activate', {}); await savePicture(e, 'r'); await e.own().put('./txt/manifest.json', text(JSON.stringify(MANIFEST), { 'x-cade-checked': String(Date.now()) })); site['txt.html'] = appPage('b'); e.asked.length = e.did.length = e.waits.length = 0; return e; };
  var pages = function (e) { return e.asked.filter(function (a) { return a.url === TXT; }).length; };
  var e = await make();
  e.opts.later = DAY / 24; await e.get('./txt/manifest.json');
  assert.strictEqual(pages(e), 1); assert.deepStrictEqual(e.did, ['update']); assert.ok(e.waits[0] > 4000 && e.waits[0] <= 5000, 'once it has started');
  var w = await inOrder(e, await body(await e.open('cade-start').match(TXT))); assert.strictEqual(w.page, appPage('b')); assert.strictEqual(w.picture, PIC);
  await e.send('message', { data: { type: 'CADE_OPENED' } }); await e.get('./txt/manifest.json'); assert.strictEqual(pages(e), 1, 'once for each start');
  e = await make(); e.self.registration.update = function () { return new Promise(function (r) { setTimeout(r, 20); }); };
  await Promise.all([e.get('./txt/manifest.json'), e.send('message', { data: { type: 'CADE_OPENED' } })]); assert.strictEqual(pages(e), 1, 'both at the same time');
  // one that this worker handed out is asked for already
  e = await make(); await e.get('./txt.html', PAGE); await e.get('./txt/manifest.json', { cache: 'no-cache' }); assert.strictEqual(pages(e), 1);
  // there is a newer worker: that brings its own page
  e = await make(); e.self.registration.update = function () { e.self.registration.installing = {}; return Promise.resolve(); };
  await e.get('./txt/manifest.json'); assert.strictEqual(pages(e), 0);
  // no connection, or no answer to that question: the page is asked for all the same
  for (const no of [function () { return Promise.reject(new TypeError('no connection')); }, function () { return new Promise(function () {}); }]) { e = await make(); e.self.registration.update = no; await e.get('./txt/manifest.json'); assert.strictEqual(pages(e), 1); }
});
test('in the page: the rest goes in piece by piece, in its order, after the first frame', async function () {
  var e = update({ site: { 'txt.html': appPage('a') } }); await e.send('install', {}); await e.send('activate', {});
  var got = await body(await e.get('./txt.html', PAGE)), seen = /<script id="cade-seen">\(([\s\S]*?)\)\(\)<\/script>/.exec(got)[1], putIn = /<script>\((function putIn[\s\S]*?)\)\(document,document\.getElementById\('cade-rest'\)\.content\)<\/script>/.exec(got)[1];
  function run(o) {
    var log = [], frames = [], timers = [], node = function (name, x) { return Object.assign({ nodeName: name, on: {}, addEventListener: function (t, f) { this.on[t] = f; } }, x); };
    var box = function (list) { return { list: list, get firstChild() { return this.list[0]; }, querySelector: function () { return this.list.find(function (n) { return n.nodeName === 'SCRIPT'; }); } }; };
    var kids = [node('STYLE', { id: 'css' }), node('SCRIPT', { id: 'picture' }), node('P', { id: 'p' }), node('SCRIPT', { id: 'big', src: 'x.js' }), node('DIV', { id: 'div' }), node('SCRIPT', { id: 'small' }), node('I', { id: 'i' })];
    var rest = box(kids.slice()), take = function (n) { rest.list = rest.list.filter(function (x) { return x !== n; }); copy.list = copy.list.filter(function (x) { return x !== n; }); }, copy = box([]);
    var into = function (where) { return { appendChild: function (n) { (n.held || [n]).forEach(function (x) { take(x); log.push(where + x.id); }); if (n.held) n.held = []; return n; } }; };
    var d = { head: into('head:'), body: into(''), getElementById: function (id) { return id === 'start-pic' ? (o.picture ? {} : null) : { remove: function () { log.push('-' + id); } }; }, importNode: function (r) { copy.list = r.list.slice(); return copy; },
      createDocumentFragment: function () { return { held: [], appendChild: function (n) { take(n); this.held.push(n); } }; } };
    var w = { setTimeout: function (f, ms) { timers.push([ms, f]); }, requestAnimationFrame: function (f) { frames.push(f); } }; w.window = w; vm.createContext(w);
    vm.runInContext('(' + seen + ')()', w); vm.runInContext('(' + putIn + ')', w)(d, rest);
    return { log: log, kids: kids, frame: function () { frames.splice(0).forEach(function (f) { f(); }); timers.splice(0).filter(function (t) { return t[0] === 0; }).forEach(function (t) { t[1](); }); }, later: function () { timers.splice(0).forEach(function (t) { t[1](); }); } };
  }
  var r = run({ picture: true }); assert.deepStrictEqual(r.log, [], 'nothing before the first frame');
  r.frame(); assert.deepStrictEqual(r.log.splice(0), ['-cade-rest', 'head:css', 'picture', 'p', 'big'], 'up to a script that has to be waited for');
  r.kids[3].on.load(); assert.deepStrictEqual(r.log.splice(0), ['div', 'small', 'i']); r.later(); assert.deepStrictEqual(r.log, [], 'once');
  r = run({ picture: false }); assert.deepStrictEqual(r.log.splice(0), ['picture'], 'no picture came along: one is made at once'); r.frame(); assert.ok(r.log.includes('p'));
  r = run({ picture: true }); r.later(); assert.ok(r.log.includes('p'), 'a window nobody looks at has no frames'); r.kids[3].on.error(); assert.ok(r.log.includes('i'), 'a file that doesn\'t come holds nothing up');
});
test('the real txt.html: a start page, two files, and together they are the page', async function () {
  var page = fs.readFileSync(path.join(__dirname, '../../txt.html'), 'utf8');
  var e = makeEnv(MANIFEST, null, null, { site: { 'txt.html': page } });
  await e.get('./txt.html', PAGE);
  var got = await body(await e.get('./txt.html', PAGE)), w = await inOrder(e, got);
  assert.strictEqual(w.parts, 2);
  assert.ok(w.page === page, 'put back in, they are the page');
  assert.ok(got.length < page.length / 4); assert.ok(w.first.length < 30000, 'little before the picture: ' + w.first.length);
  [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(function (m) { new vm.Script(m[1]); });
  assert.ok(!/<\/template/i.test(page.slice(page.indexOf('<body>')).replace(/<script>[\s\S]*?<\/script>/g, '')), 'no template in its markup: the start page is inside of one');
});

test('in the page: a widget opened once gets the rest of what it lists, for the time without a connection', async function () {
  var page = fs.readFileSync(path.join(__dirname, '../../txt.html'), 'utf8'), src = /\nfunction _offRest\(m\) \{[\s\S]*?\n\}/.exec(page)[0];
  async function run(o) {
    var asked = [], said = 0, timers = [];
    var w = { _offReady: new Map([['w', !!o.ready]]), _offFiles: function () { return o.files || ['a.js', 'b.js', 'c.js']; }, _offChanged: function () { said++; }, setTimeout: function (f, ms) { timers.push([ms, f]); },
      navigator: { onLine: !o.offline, serviceWorker: { controller: o.alone ? null : {} }, connection: o.save ? { saveData: true } : undefined },
      caches: { match: async function (u) { return u === 'a.js' ? {} : undefined; } }, fetch: async function (u) { asked.push(u); if (o.fails) throw new Error('no answer'); return { blob: async function () {} }; } };
    vm.createContext(w); vm.runInContext(src, w); w._offRest({ id: 'w' });
    for (var i = 0; i < timers.length; i++) { assert.ok(timers[i][0] >= 3000, 'not while it opens'); await timers[i][1](); }
    return asked.join(' ') + '|' + said;
  }
  assert.strictEqual(await run({}), 'b.js c.js|1', 'what is missing, then the marks in the lists are read again');
  assert.strictEqual(await run({ ready: true }), '|0', 'all there'); assert.strictEqual(await run({ offline: true }), '|0'); assert.strictEqual(await run({ alone: true }), '|0', 'no worker to keep it');
  assert.strictEqual(await run({ save: true }), '|0', 'a phone that saves data'); assert.strictEqual(await run({ files: Array(40).fill('x.js') }), '|0', 'a big one'); assert.strictEqual(await run({ fails: true }), 'b.js|0');
  assert.ok(/_offTouch\([^\n]*if \(m\) _offRest\(m\);/.test(page), 'on every opening');
});

// ---- The list by which an update knows what changed ----
test('a folder full of pictures: every one the manifest names is kept in the cache updates leave alone', async function () {
  var real = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'), 'utf8')).modules.filter(function (m) { return m.pictures; });
  assert.ok(real.length >= 2);
  for (const m of real) {
    var list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', m.pictures, 'list.json'), 'utf8')), names = Object.keys(list.files);
    assert.ok(names.length > 100 && list.bytes > 1e6, m.id);
    var e = makeEnv(MANIFEST, null, null), url = './txt/' + m.pictures + names[0], down = false;
    e.opts.down = function () { return down; };
    names.forEach(function (n) { assert.ok(/^[a-z0-9_-]+\.webp$/.test(n), m.id + ': ' + n); });
    assert.strictEqual(await body(await e.get(url)), url.slice(2), m.id);
    assert.ok(await e.open('cade-pictures-v1').match(url), m.id + ': its folder is not in PICTURES_PATH (sw.js)');
    assert.ok(!await e.own().match(url));
    down = true;
    assert.strictEqual(await body(await e.get(url)), url.slice(2), m.id + ', no connection');
  }
});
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
