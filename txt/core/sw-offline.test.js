/* Unit tests for which feature modules the service worker (sw.js) downloads
 * ahead of time: install (an app update), refresh (back online) and the
 * user's force refresh. sw.js runs here against stubbed caches + fetch.
 * Not loaded by the app. Run: node txt/core/sw-offline.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var SRC = fs.readFileSync(path.join(__dirname, '../../sw.js'), 'utf8');
var ORIGIN = 'https://cade.test';
var DAY = 864e5;

// A tiny Cache Storage: name → Map(url → body).
function makeEnv(manifest, meta, prevCached) {
  var store = new Map();
  var abs = function (u) { return new URL(String(u && u.url || u), ORIGIN + '/sw.js').href; };
  function open(name) {
    if (!store.has(name)) store.set(name, new Map());
    var m = store.get(name);
    return {
      put: function (u, r) { m.set(abs(u), r); return Promise.resolve(); },
      match: function (u) { return Promise.resolve(m.get(abs(u)) || undefined); },
      keys: function () { return Promise.resolve([...m.keys()].map(function (url) { return { url: url }; })); },
      delete: function (u) { return Promise.resolve(m.delete(abs(u))); },
    };
  }
  var caches = {
    open: function (n) { return Promise.resolve(open(n)); },
    keys: function () { return Promise.resolve([...store.keys()]); },
    delete: function (n) { return Promise.resolve(store.delete(n)); },
  };
  if (meta) open('cade-meta').put(ORIGIN + '/__cade/offline.json', { json: function () { return Promise.resolve(meta); } });
  if (prevCached) { var old = open('cade-v1'); prevCached.forEach(function (f) { old.put('./txt/' + f, {}); }); }
  var fetched = [];
  function fetch(u) {
    var url = abs(u);
    fetched.push(url);
    if (/\/txt\/manifest\.json$/.test(url)) {
      return Promise.resolve({ ok: true, clone: function () { return {}; }, json: function () { return Promise.resolve(manifest); } });
    }
    return Promise.resolve({ ok: true });
  }
  var listeners = {};
  var self = {
    location: new URL(ORIGIN + '/sw.js'),
    addEventListener: function (t, fn) { listeners[t] = fn; },
    clients: { matchAll: function () { return Promise.resolve([]); }, claim: function () { return Promise.resolve(); } },
    skipWaiting: function () { return Promise.resolve(); },
    registration: {},
  };
  var ctx = { self: self, caches: caches, fetch: fetch, URL: URL, Request: function () {}, Response: function () {}, console: console, setTimeout: setTimeout, Promise: Promise };
  vm.createContext(ctx);
  vm.runInContext(SRC + '\n;globalThis.__t = { precacheModules, keepClass, recentlyUsed, CACHE_NAME };', ctx);
  return { t: ctx.__t, caches: caches, open: open, store: store, fetched: fetched, abs: abs };
}
function modulesFetched(env) {
  var ids = new Set();
  env.fetched.forEach(function (u) { var m = u.match(/\/txt\/(?:widgets|scripts|plugins)\/([^/]+)\//); if (m) ids.add(m[1]); });
  return [...ids].sort();
}

var MANIFEST = { modules: [
  { id: 'pack', type: 'script-pack', entry: 'scripts/pack/pack.js' },
  { id: 'plug', type: 'plugin', entry: 'plugins/plug/plug.js' },
  { id: 'eagerw', type: 'widget', eager: true, entry: 'widgets/eagerw/eagerw.js' },
  { id: 'storage', type: 'widget', offline: 'always', entry: 'widgets/storage/storage.js', css: 'widgets/storage/storage.css' },
  { id: 'flagoff', type: 'widget', offline: 'always', entry: 'widgets/flagoff/flagoff.js' },
  { id: 'pinned', type: 'widget', entry: 'widgets/pinned/pinned.js' },
  { id: 'recent', type: 'widget', entry: 'widgets/recent/recent.js', precache: ['widgets/recent/recent-ui.js'] },
  { id: 'stale', type: 'widget', entry: 'widgets/stale/stale.js' },
  { id: 'never', type: 'widget', entry: 'widgets/never/never.js' },
] };
var NOW = Date.now();
var META = { v: 1, since: NOW - 400 * DAY, pins: { pinned: true, flagoff: false }, used: { recent: NOW - 5 * DAY, stale: NOW - 120 * DAY } };
var PREV = ['widgets/recent/recent.js', 'widgets/stale/stale.js', 'widgets/storage/storage.js'];

var tests = [];
function test(name, fn) { tests.push([name, fn]); }

test('keepClass', function () {
  var e = makeEnv(MANIFEST, null, null);
  var k = function (id, meta) { return e.t.keepClass(MANIFEST.modules.find(function (m) { return m.id === id; }), meta); };
  assert.strictEqual(k('pack', META), 'app');
  assert.strictEqual(k('plug', META), 'app');
  assert.strictEqual(k('eagerw', META), 'app');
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
  assert.deepStrictEqual(modulesFetched(e), ['eagerw', 'pack', 'pinned', 'plug', 'recent', 'storage']);
  assert.ok(e.fetched.includes(ORIGIN + '/txt/widgets/recent/recent-ui.js'), 'every listed file of a kept module');
  assert.ok(e.fetched.includes(ORIGIN + '/txt/widgets/storage/storage.css'));
});

test('install with no records yet (first update to this scheme) keeps everything cached', async function () {
  var e = makeEnv(MANIFEST, null, PREV);
  await e.t.precacheModules(await e.caches.open(e.t.CACHE_NAME), 'install');
  assert.deepStrictEqual(modulesFetched(e), ['eagerw', 'flagoff', 'pack', 'plug', 'recent', 'stale', 'storage']);
});

test('fresh install downloads only the app and flagged widgets', async function () {
  var e = makeEnv(MANIFEST, null, null);
  await e.t.precacheModules(await e.caches.open(e.t.CACHE_NAME), 'install');
  assert.deepStrictEqual(modulesFetched(e), ['eagerw', 'flagoff', 'pack', 'plug', 'storage']);
});

test('refresh: kept + whatever is cached now', async function () {
  var e = makeEnv(MANIFEST, META, null);
  var own = await e.caches.open(e.t.CACHE_NAME);
  await own.put('./txt/widgets/never/never.js', {});
  await e.t.precacheModules(own, 'refresh');
  assert.deepStrictEqual(modulesFetched(e), ['eagerw', 'never', 'pack', 'pinned', 'plug', 'storage']);
});

test('force: only what is kept', async function () {
  var e = makeEnv(MANIFEST, META, PREV);
  var own = await e.caches.open(e.t.CACHE_NAME);
  await own.put('./txt/widgets/never/never.js', {});
  await e.t.precacheModules(own, 'force');
  assert.deepStrictEqual(modulesFetched(e), ['eagerw', 'pack', 'pinned', 'plug', 'storage']);
});

(async function () {
  var passed = 0;
  for (var i = 0; i < tests.length; i++) {
    try { await tests[i][1](); passed++; } catch (e) { console.error('FAIL ' + tests[i][0] + '\n' + (e.stack || e)); process.exitCode = 1; }
  }
  console.log(passed + '/' + tests.length + ' sw offline tests passed');
})();
