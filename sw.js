// ============================================
// Cade.txt Service Worker
// Strategy: whatever is cached is answered from the cache, at once. The network
// never gets in the way of a page that is starting:
//   - Pages (HTML): the cached copy, compared with the server's a few seconds
//     later (the next open shows the new one). txt.html, ppc.html and mine.html
//     have one copy each, whatever is behind the "?" (?ws=…&room=… names a room).
//     txt.html opens with a page made for its first frame (see "the start page")
//   - The app's own files (./txt/** and the lists below): a new version brings
//     what changed (see bring), and is only taken when everything fits (see
//     complete); in between a copy is checked once a day
//   - Everything else (other pages' files, fonts, libraries): cached copy first,
//     checked a few seconds after each use. An address with a version number in
//     it (typo-js@1.2.5, firebasejs/9.23.0) never changes and isn't checked
//   - mp4box.js is the MP4/MOV demuxer gif.html uses for video → GIF import;
//     precaching it keeps video import working offline
//   - Spell-check library + dictionary: precached CORS-readable so the page can
//     read them with fetch().text() while offline
//   - mine.html + mine/assets/*: precached so Minesweeper (board art
//     included) plays fully offline
//   - Firebase realtime DB: bypass (live data, needs network)
//   - Modules with their own cache buckets (Read Aloud HD, Archive Utility,
//     Code Runner's Python 'cade-py-<version>'): bypass, so nothing is stored twice
//   - The Keepers' pictures (txt/widgets/keepers/img/*?<hash>): cache-first in
//     their own 'cade-keepers-img-v1' bucket, which updates don't purge
//   - The pictures of widgets that have a folder full of them (Birding, Crystals):
//     the same, in 'cade-pictures-v1'
//   - ./playlists/ (music): answered from the Music Player's own bucket
//     'cade-music-v1' when the track is saved there (byte ranges included,
//     which media elements ask for), else the network; never stored here
//   - Feature modules (txt/manifest.json): only what is kept offline is
//     downloaded ahead of time (see keepClass); any other widget is cached the
//     first time it's opened
// On a server on this computer or the local network (developing) everything is
// checked at every use, right away.
// ============================================

const CACHE_VERSION = 343;
const CACHE_NAME = `cade-v${CACHE_VERSION}`;
// Cade.project's folder, resolved against this worker's own URL so it is right
// whether the site is served at a domain root or under a sub-path (e.g. a
// GitLab Pages project URL, <group>.gitlab.io/<project>/).
const PROJECT_PATH = new URL('./project/', self.location).pathname;
// Bugaboo (a standalone puzzle) is always fetched live; nothing of it is cached here.
const BUGABOO_PATH = new URL('./bugaboo/', self.location).pathname;
// Music (music.html and txt.html's Music Player). The player saves tracks in
// its own bucket, which this worker only reads; app updates never purge it.
const PLAYLISTS_PATH = new URL('./playlists/', self.location).pathname;
const MUSIC_CACHE = 'cade-music-v1';

// Same-origin pages to precache on install.
// Note: we use absolute paths so the cache keys match navigation requests.
const PRECACHE = [
  './txt.html',
  './index.html',
  // Core pieces txt.html loads with itself: the dialog library, the keymap
  // engine (hotkeys + macros) and the Settings dialog (loaded on first open).
  './assets/cade-dialog.js',
  './txt/core/keymap.js',
  './txt/core/settings-ui.js',
  './txt/core/spell.js',
  './txt/core/startpic.js',
  // What widgets with "kit": true are built on.
  './txt/core/widget-kit.js',
  './txt/core/widget-kit.css',
  // Plain-language matching for txt.html's Ctrl+K palette (loaded on first open).
  './txt/widgets/intent/intent-core.js',
  // Sync conflicts: three-way merge + the line-by-line merge screen (loaded when needed).
  './txt/widgets/merge/merge-core.js',
  './txt/widgets/merge/merge-ui.js',
  './gif.html',
  './photo.html',
  './ppc.html',
  './mine.html',
  // mine.html board art packs (swappable in mine/assets/ — see mine/README.md)
  './mine/assets/modern/flag.svg',
  './mine/assets/modern/mine.svg',
  './mine/assets/modern/boom.svg',
  './mine/assets/modern/question.svg',
  './mine/assets/retro/flag.svg',
  './mine/assets/retro/mine.svg',
  './mine/assets/retro/boom.svg',
  './mine/assets/retro/question.svg',
  './mine/icon-180.png',
  './mine/icon-512.png',
  './mines.webmanifest',
  './assets/floorplan.jpeg',
  './assets/ppc-icon.png',
  './assets/ppc-icon-32.png',
  './manifest.webmanifest',
  './ppc.webmanifest',
];

// Cross-origin assets to precache.
// IMPORTANT: the fontshare stylesheet must be cached or the page can
// stall / render unstyled when offline on iOS.
const PRECACHE_CROSS_ORIGIN = [
  'https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&f[]=jetbrains-mono@400,500&display=swap',
  // mine.html adds Clash Display (its display face) to the same stack
  'https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&f[]=general-sans@400,500,600&f[]=jetbrains-mono@400,500&display=swap',
  // IBM Plex (Google Fonts) — used by gif.html / index.html. Caching the CSS
  // lets the font load offline; the referenced gstatic font files get cached
  // on first use via the stale-while-revalidate fetch handler below.
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,100..700;1,100..700&family=IBM+Plex+Mono:wght@400;500&display=swap',
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,100..700;1,100..700&display=swap',
  'https://fonts.googleapis.com/css2?family=Anton&family=Archivo+Black&family=Bebas+Neue&family=Caveat:wght@400;700&family=Cormorant+Garamond:ital,wght@0,400;0,700;1,400&family=Dancing+Script:wght@400;700&family=DM+Sans:ital,wght@0,400;0,700;1,400&family=DM+Serif+Display:ital@0;1&family=Fira+Code:wght@400;700&family=Great+Vibes&family=Inter:wght@100;300;400;500;700;900&family=JetBrains+Mono:ital,wght@0,400;0,700;1,400&family=Lato:ital,wght@0,400;0,700;0,900;1,400&family=Lobster&family=Lora:ital,wght@0,400;0,700;1,400&family=Merriweather:ital,wght@0,400;0,700;1,400&family=Montserrat:ital,wght@0,400;0,700;0,900;1,400&family=Nunito:ital,wght@0,400;0,700;0,900;1,400&family=Open+Sans:ital,wght@0,400;0,700;1,400&family=Oswald:wght@400;700&family=Pacifico&family=Permanent+Marker&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400&family=Poppins:ital,wght@0,400;0,700;0,900;1,400&family=Roboto:ital,wght@0,400;0,700;0,900;1,400&family=Shadows+Into+Light&family=Work+Sans:ital,wght@0,400;0,700;1,400&display=swap',
  'https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  // QR decoder for Safari (no BarcodeDetector): the QR Code widget's scanner and
  // Beam's QR stream, which is meant to work with no network at all.
  'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',
  // MP4/MOV demuxer used by gif.html's video-to-GIF import (WebCodecs path).
  'https://cdn.jsdelivr.net/npm/mp4box@0.5.2/dist/mp4box.all.min.js',
];

// Cross-origin assets the PAGE reads as text via fetch().text(): a copy from an
// older version is only good for them when it is CORS-readable (not opaque), or
// the text comes back empty offline.
const PRECACHE_CORS = [
  'https://cdn.jsdelivr.net/npm/typo-js@1.2.5/typo.js',
  'https://cdn.jsdelivr.net/npm/typo-js@1.2.5/dictionaries/en_US/en_US.aff',
  'https://cdn.jsdelivr.net/npm/typo-js@1.2.5/dictionaries/en_US/en_US.dic',
];

// ---- Install: bring this version's files ----
let _installing = false;
self.addEventListener('install', (e) => {
  _installing = true;
  e.waitUntil((async () => {
    // An update is noticed because a page was just opened: let that page start
    // first. (Unless the browser stopped an earlier try, as phones do: then go on
    // at once with what is here already.)
    const again = await caches.has(CACHE_NAME);
    const cache = await caches.open(CACHE_NAME);
    if (!again) await quiet();
    const rel = await readRelease(cache);
    await complete(rel);
    await fillCore(cache, rel);
    await complete(rel);

    // Feature modules: read ./txt/manifest.json and bring what is kept offline,
    // plus the widgets the previous version had cached and that were opened
    // recently (see precacheModules). The manifest is the single source of
    // truth: no duplicate list here.
    await precacheModules(cache, 'install', rel);
    await carryFonts(cache, rel);
    await complete(rel);

    await notifyCacheUpdated();
    await self.skipWaiting();
  })().finally(() => { _installing = false; }));
});

// The version at hand is complete. It stays when this one can't be, and the next open
// tries again: when files didn't come (the connection went away in the middle, a server
// that is too busy), and when some came that aren't this version's. Hosts take a while
// to switch to a new release and hand out older files too until then (GitLab Pages: four
// or five minutes). Half of each would be worse than the old one: an old page can't open
// the new widgets. (Other sites' files don't count, nor do files the list doesn't name.)
async function complete(rel) {
  if (!rel.old.length || !(rel.lost || ((rel.behind || !rel.files) && await switching()))) return;
  await caches.delete(CACHE_NAME);
  throw new Error(rel.lost ? 'update cut short: ' + rel.lost + ' files missing' : 'update put off: the server still has older files');
}
// For a quarter of an hour, counted from this version's first try. After that it isn't the
// host but the list that is wrong (numbers raised by hand, a merge), and what came will do.
const SWITCH_MS = 15 * 60000;
async function switching() {
  if (LOCAL) return false;
  try {
    const meta = await caches.open(META_CACHE), r = await meta.match(TRY_URL), first = r ? await r.json() : null;
    if (first && first.v === CACHE_VERSION) return Math.abs(Date.now() - first.at) < SWITCH_MS;
    await meta.put(TRY_URL, new Response(JSON.stringify({ v: CACHE_VERSION, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } }));
    return true;
  } catch { return false; }
}

// Nothing in the background while a page is starting: that is for the first
// seconds after it was asked for (this worker itself starts when one is opened).
const LOCAL = isLocalHost(self.location.hostname);   // a developer's own server: see the top
const START_MS = 5000;
let _lastStart = Date.now();
const _pages = new Set();   // (a page the browser took out of a cache by itself shows up with its first request)
function quiet() { return pause(LOCAL ? 0 : Math.max(0, _lastStart + START_MS - Date.now())); }
function pause(ms) { return new Promise((done) => setTimeout(done, ms)); }
// fn for every one of the list, a few at a time; one failure doesn't sink the rest.
async function each(list, atOnce, fn) {
  const left = [...list];
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (left.length) { const x = left.shift(); try { await fn(x); } catch {} }
  }));
}

// Tell open pages the cache was (re)filled, so txt.html can refresh which
// widgets are saved for offline use (the dots in the picker and the Arcade).
async function notifyCacheUpdated() {
  try {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) { try { c.postMessage({ type: 'cade-cache-updated' }); } catch {} }
  } catch {}
}

// ---- Bringing a file into the cache ----
// Most files are the same from one version to the next, and the last version's
// cache has them. ./txt/files.json (written by tools/release.js, together with
// the two version numbers) says what each of this version's files must be: the
// start of its SHA-256. A copy at hand that fits is taken over; the others are
// downloaded. Without a list for exactly this version, everything is downloaded
// (rel.behind counts what isn't as the list says: see complete).
//
// A copy known to be the server's current one says when that was, in this header.
const CHECKED = 'x-cade-checked';
async function readRelease(cache) {
  const rel = { manifest: null, files: null, old: await olderCaches(), lost: 0, behind: 0 };
  try {
    const r = await fromSite('./txt/manifest.json', 'reload', rel);
    if (!r.ok) return rel;
    const buf = await r.arrayBuffer();
    rel.manifest = JSON.parse(new TextDecoder().decode(buf));
    const list = await fetch('./txt/files.json', { cache: 'reload' }).then(l => l.ok ? l.json() : null).catch(() => null);
    if (list && list.sw === CACHE_VERSION && list.version === rel.manifest.version) rel.files = list.files || null;
    await cache.put('./txt/manifest.json', answerOf(r, buf, rel.files ? Date.now() : 0));
  } catch {}
  return rel;
}
// The caches of this worker's other versions, newest first.
async function olderCaches() {
  try {
    const names = (await caches.keys()).filter(k => /^cade-v\d+$/.test(k) && k !== CACHE_NAME);
    names.sort((a, b) => b.slice(6) - a.slice(6));
    return await Promise.all(names.map(n => caches.open(n)));
  } catch { return []; }
}
// (rel.lost counts the files that didn't come: no connection, or a server that was
// too busy twice. A file the server doesn't have isn't one of them.)
async function fromSite(url, mode, rel) {
  const ask = () => fetch(url, { cache: mode, priority: 'low' });
  const busy = (r) => r.status === 429 || r.status >= 500;
  try {
    let r = await ask();
    if (busy(r)) { await pause(3000); r = await ask(); }
    if (busy(r) && rel) rel.lost++;
    return r;
  } catch (e) { if (rel) rel.lost++; throw e; }
}
async function hashOf(buf) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return [...h.slice(0, 6)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// The same answer again, from its bytes; `at`: checked with the server then.
function answerOf(r, buf, at) {
  const headers = new Headers(r.headers);
  headers.delete('content-encoding');   // the bytes are unpacked already
  headers.delete('content-length');
  if (at) headers.set(CHECKED, String(at)); else headers.delete(CHECKED);
  return new Response(buf, { status: r.status, statusText: r.statusText, headers });
}
// One of the site's own files. rel: see readRelease (rel.fresh: from the server, whatever is at hand).
async function bring(cache, url, rel) {
  const want = rel && rel.files ? rel.files[url] : null, take = !!want && !rel.fresh;
  for (const from of take ? [cache, ...rel.old] : []) {
    const r = await from.match(url);
    if (!r) continue;
    const buf = await r.arrayBuffer();
    if (await hashOf(buf) !== want) continue;
    await put(cache, url, answerOf(r, buf, Date.now()));
    return;
  }
  // The page may have just loaded it: the browser's copy will do when it is the right one.
  for (const mode of take ? ['default', 'reload'] : ['reload']) {
    const r = await fromSite(url, mode, rel);
    if (r.status === 404 && mode === 'default') continue;   // (maybe only the browser's copy says so)
    if (r.status === 404 && want) rel.behind++;
    if (!r.ok) return;
    const buf = await r.arrayBuffer(), right = !rel || await hashOf(buf) === want;
    if (want && !right && mode === 'reload') rel.behind++;
    // (Not what the list says, or no list to tell. Better than none, and not marked
    // as checked, so its next use checks it.)
    if (right || mode === 'reload') { await put(cache, url, answerOf(r, buf, right ? Date.now() : 0)); return; }
  }
}
// An address with a version number in it always has the same file behind it.
const PINNED = /@\d+(\.\d+)+\/|\/\d+\.\d+\.\d+\//;

// The app's own files: the precache lists above. rel.fresh: everything from the
// server, past the HTTP cache too.
async function fillCore(cache, rel) {
  await each(PRECACHE, 6, (url) => bring(cache, url, rel));
  const older = async (url, ok) => {
    for (const c of rel.old) { const r = await c.match(url); if (r && ok(r)) { await cache.put(url, r); return true; } }
    return false;
  };
  // Cross-origin: for <script> and <link>.
  await each(PRECACHE_CROSS_ORIGIN, 4, async (url) => {
    if (!rel.fresh && PINNED.test(url) && await older(url, () => true)) return;
    const r = await fromOther(url, rel.fresh ? 'reload' : 'default').catch(() => null);
    if (r && storable(r)) await cache.put(url, r); else await older(url, () => true);
  });
  // Cross-origin but CORS-readable (spelling): must stay non-opaque so the page
  // can read them with fetch().text() while offline.
  await each(PRECACHE_CORS, 3, async (url) => {
    if (!rel.fresh && await older(url, r => r.type !== 'opaque')) return;
    const r = await fetch(url, rel.fresh ? { mode: 'cors', cache: 'reload' } : { mode: 'cors' });
    if (r.ok) await cache.put(url, r);
  });
}
// The font files the pages used (their stylesheets are in the lists above, the
// files they name are cached on use): an update takes them along.
async function carryFonts(cache, rel) {
  for (const c of rel.old) {
    await each(await c.keys(), 4, async (req) => {
      const host = new URL(req.url).hostname;
      if (host !== 'cdn.fontshare.com' && host !== 'fonts.gstatic.com') return;
      if (await cache.match(req)) return;
      const r = await c.match(req);
      if (r) await cache.put(req, r);
    });
  }
}

// ---- Which feature modules are kept offline ----
// A module is downloaded ahead of time (keepClass not null) when it is:
//   'app'     part of the app itself: scripts, script packs, plugins and
//             config modules;
//   'always'  a widget the manifest marks "offline": "always" (an important
//             widget that must work offline even if never opened), unless the
//             user switched that off;
//   'pinned'  a widget the user chose to keep offline (Storage Insights);
//   'all'     the user keeps every widget offline: those a later version adds
//             come with that update, and one they switched off stays out.
// Any other widget is cached the first time it's opened (cachedFirst below). A
// widget marked "eager" (Reminders, Meds, Plants, Time Tracker…) runs a small
// boot file at every start, so that one file is always downloaded; the rest of
// it (core, panel, styles) is like any other widget's. The page keeps the user's
// choices and when each widget was last opened at META_URL, in a cache that isn't
// versioned, so it is still there when a new version of this worker installs.
const META_CACHE = 'cade-meta';
const META_URL = new URL('./__cade/offline.json', self.location).href;
const TRY_URL = new URL('./__cade/update.json', self.location).href;   // when an update was first tried (see switching)
// An update keeps the widgets the previous version had cached that were opened in
// this many days.
const CARRY_DAYS = 90;

async function readMeta() {
  try {
    const c = await caches.open(META_CACHE);
    const r = await c.match(META_URL);
    if (r) { const j = await r.json(); if (j && typeof j === 'object') return j; }
  } catch {}
  return null;
}
function moduleFiles(m) {
  return [m.entry, m.css].concat(Array.isArray(m.precache) ? m.precache : [])
    .filter(f => typeof f === 'string' && f).map(f => './txt/' + f);
}
function keepClass(m, meta) {
  if (m.type !== 'widget') return 'app';
  const pin = meta && meta.pins ? meta.pins[m.id] : undefined;
  if (m.offline === 'always' && pin !== false) return 'always';
  if (pin === true) return 'pinned';
  return meta && meta.all === true && pin !== false ? 'all' : null;
}
// Opened within CARRY_DAYS? With no record yet (the first update to this
// scheme, or a widget not opened since) it counts from when the page started
// keeping records, so an update never drops what was cached the day before.
function recentlyUsed(id, meta, now) {
  if (!meta) return true;
  const t = (meta.used && +meta.used[id]) || +meta.since || 0;
  return !t || now - t < CARRY_DAYS * 864e5;
}
// The addresses in these caches.
async function urlsIn(list) {
  const out = new Set();
  for (const c of list) { try { for (const req of await c.keys()) out.add(req.url); } catch {} }
  return out;
}

// Bring the feature-module files listed in ./txt/manifest.json (best-effort).
//   'install'  on an update: what is kept offline, plus widgets the previous
//              version had cached and that were opened recently;
//   'refresh'  back online: what of the files kept offline isn't here yet;
//   'force'    the user's force refresh: only what is kept offline.
async function precacheModules(cache, mode, rel) {
  try {
    rel = rel || await readRelease(cache);
    if (!rel.manifest) return;
    const meta = await readMeta();
    const now = Date.now();
    const here = mode === 'force' ? null : await urlsIn(mode === 'install' ? rel.old : [cache]);
    const has = (f) => here.has(new URL(f, self.location.href).href);
    const files = new Set(), extra = new Set();
    for (const m of rel.manifest.modules || []) {
      if (!m || !m.id) continue;
      const list = moduleFiles(m);
      if (!list.length) continue;
      // Was it cached? An eager widget's boot file always is: look past it.
      const boot = m.eager && typeof m.entry === 'string' ? './txt/' + m.entry : '';
      const probe = list.find(f => f !== boot) || list[0];
      const why = keepClass(m, meta);
      let take = !!why;
      if (!take && mode === 'install') take = recentlyUsed(m.id, meta, now) && has(probe);
      if (take) list.forEach(f => (why === 'all' && mode === 'install' && !has(probe) ? extra : files).add(f));
      else if (boot) files.add(boot);   // its boot file runs at every start
    }
    await each(mode === 'refresh' ? [...files].filter(f => !has(f)) : files, 6, (f) => bring(cache, f, rel));
    // (Kept because all are, but not here before: an update isn't put off for them.
    // What doesn't come now is brought at the next start.)
    const side = Object.assign({}, rel);
    await each([...extra].filter(f => !files.has(f)), 6, (f) => bring(cache, f, side));
  } catch {}
}

// ---- Activate: purge old caches, claim clients ----
// Cache Storage is shared origin-wide: /project/ runs its own service worker
// with its own caches (cade-project-*, cade-cdn-*), and color.html keeps a
// small inline-SW cache. Only ever delete THIS worker's versioned caches.
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => /^cade-v\d+$/.test(k) && k !== CACHE_NAME);
    await makeStart({ also: await carryParts(old) });
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    await notifyCacheUpdated();
  })());
});

// ---- Fetch handler ----
function isLocalHost(h) {
  h = String(h || '').toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || /^127\./.test(h) || h === '::1' || h === '0.0.0.0' ||
    /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^169\.254\./.test(h) || /^f[cd][0-9a-f]{2}:/.test(h) || /^fe80:/.test(h);
}
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (e.clientId && !_pages.has(e.clientId)) { _pages.add(e.clientId); _lastStart = Date.now(); }
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Only handle http(s)
  if (!url.protocol.startsWith('http')) return;

  // /project/ (Cade.project) registers its own service worker with that
  // scope; leave its requests alone so the two apps never share cache entries.
  if (url.origin === self.location.origin && url.pathname.startsWith(PROJECT_PATH)) return;
  if (url.origin === self.location.origin && (url.pathname.startsWith(BUGABOO_PATH) || url.pathname === BUGABOO_PATH.slice(0, -1))) return;

  // Servers on this computer or the local network (Ollama, LM Studio, Unsloth
  // Studio… for the AI widget) and API calls carrying a key are live, private
  // data: never cached, never answered from here. Passing them through also
  // keeps a failed fetch inside the worker from turning into a fake 504.
  if (url.origin !== self.location.origin && isLocalHost(url.hostname)) return;
  if (request.headers.has('authorization') || request.headers.has('x-api-key') || request.headers.has('x-goog-api-key')) return;

  // Firebase realtime DB needs live network; never intercept.
  if (url.hostname.includes('firebaseio.com')) return;
  // Bypass Google APIs (Firebase, etc.) for live data — but DO cache Google Fonts.
  if (url.hostname.includes('googleapis.com') && !url.hostname.startsWith('fonts.')) return;
  // Read Aloud's HD voice (txt/widgets/tts) keeps its ~60 MB model + runtime in
  // its own 'cade-tts-hd-v1' cache; caching them here too would store them twice.
  if (url.hostname.includes('huggingface.co') && url.pathname.includes('/piper-voices/')) return;
  if (url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/(onnxruntime-web|phonemizer)@/.test(url.pathname)) return;
  // Archive Utility (txt/widgets/archive) keeps zip.js + 7-Zip (wasm) in its own 'cade-archive-v1' cache.
  if (url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/(@zip\.js\/zip\.js|7z-wasm)@/.test(url.pathname)) return;
  // Code Runner (txt/widgets/coderun) keeps Python (Pyodide) and the PyPI
  // packages it installs in its own 'cade-py-<version>' cache, which app
  // updates don't purge; caching them here too would store them twice.
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/pyodide/')) return;
  if (url.hostname === 'pypi.org' || url.hostname === 'files.pythonhosted.org') return;
  // A page that asks for no caching gets the network, untouched: live data
  // (weather, IP / DNS lookups, speed tests) and assets a module keeps in its
  // own cache bucket (File Converter's 'cade-convert-v1'). Never stored here.
  if (request.cache === 'no-store') return;

  // Music tracks: the saved copy when there is one, else straight to the network.
  if (url.origin === self.location.origin && url.pathname.startsWith(PLAYLISTS_PATH)) {
    e.respondWith(playlistHandler(request));
    return;
  }

  // The Keepers' pictures (txt/widgets/keepers/img/<key>.webp?<hash>) are kept in their own
  // cache, which updates don't purge: each address names one version of a picture.
  if (url.origin === self.location.origin && url.search && KEEPERS_IMG_PATH.test(url.pathname)) {
    e.respondWith(keepersImage(request));
    return;
  }

  // The same for a widget with a folder full of pictures ("pictures" in the manifest): a
  // name stands for one picture; txt.html brings all of them when the widget is kept.
  if (url.origin === self.location.origin && PICTURES_PATH.test(url.pathname)) {
    e.respondWith(picture(request));
    return;
  }

  // Navigation (the HTML page itself): the cached copy, with offline fallback.
  if (request.mode === 'navigate') {
    e.respondWith(navigationHandler(e));
    return;
  }

  // A part of txt.html (see splitPage): only this worker has it.
  if (url.origin === self.location.origin && PART_PATH.test(url.pathname)) {
    e.respondWith(caches.open(START).then(c => c.match(request)).then(r => r || new Response('', { status: 404 })));
    return;
  }
  if (url.origin === self.location.origin && url.pathname === WHOLE_PATH) { e.respondWith(dropSplit()); return; }

  // txt.html is starting, maybe without this worker's knowledge (see opened).
  if (url.href === LIST) e.waitUntil(listRead());

  // Everything else (CSS/JS/fonts).
  e.respondWith(cachedFirst(e));
});

// ---- Message channel ----
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  // txt.html was opened a while ago, maybe without this worker (by an older version's rule).
  if (e.data && e.data.type === 'CADE_OPENED') e.waitUntil(opened());
  // ppc: delayed test notification — the SW timer keeps running after the
  // page is backgrounded, which is the whole point of the test.
  if (e.data && e.data.type === 'TEST_NOTIFY') {
    const delay = Math.max(0, Math.min(30000, +e.data.delay || 3000));
    e.waitUntil(new Promise((resolve) => setTimeout(resolve, delay)).then(() =>
      self.registration.showNotification('🔔 ppc test', {
        body: 'Notifications work on this phone. The Wire can reach you here.',
        tag: 'ppc-test', data: { url: './ppc.html' },
        icon: './assets/ppc-icon.png', badge: './assets/ppc-icon.png',
      })));
  }
  if (e.data && e.data.type === 'CLEAR_PHOTO_CACHE') {
    caches.open(CACHE_NAME).then(async (cache) => {
      const keys = await cache.keys();
      await Promise.all(keys.map((req) => {
        const u = new URL(req.url);
        const isPhoto = /(^|\/)photo\.html$/.test(u.pathname) || u.hostname.includes('fonts.googleapis.com') || u.hostname.includes('fonts.gstatic.com') || u.hostname.includes('huggingface.co') || u.hostname.includes('cdn.jsdelivr.net') || u.hostname.includes('unpkg.com');
        return isPhoto ? cache.delete(req) : Promise.resolve(false);
      }));
    });
  }
  // Back online (on a phone: many times a day, for a second at a time).
  if (e.data === 'REFRESH_CACHE') e.waitUntil(backOnline());
  // The user's "Force reload": empty this worker's app cache and download again,
  // from the server, the app and what is kept offline. Every other widget
  // drops out and is cached again the next time it's opened. Replies on the
  // given port: 'cade-refresh-started' at once (so the page knows this worker
  // understood), then 'cade-refresh-done'.
  if (e.data && e.data.type === 'CADE_REFRESH') {
    const port = e.ports && e.ports[0];
    const say = (type) => { try { if (port) port.postMessage({ type, version: CACHE_VERSION }); } catch {} };
    say('cade-refresh-started');
    e.waitUntil((async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => /^cade-v\d+$/.test(k)).map(k => caches.delete(k)));
        const cache = await caches.open(CACHE_NAME);
        const rel = await readRelease(cache);
        rel.fresh = true;
        await fillCore(cache, rel);
        await precacheModules(cache, 'force', rel);
      } catch {}
      say('cade-refresh-done');
      await notifyCacheUpdated();
    })());
  }
});

// Is there a new version? (A small request: only sw.js itself; a new one then
// installs on its own.) And is everything here that is kept offline? Usually
// yes, and then nothing is downloaded.
let _lastOnline = 0;
async function backOnline() {
  if (Date.now() - _lastOnline < 60000) return;
  _lastOnline = Date.now();
  try { await self.registration.update(); } catch {}
  if (self.registration.installing || self.registration.waiting) return;
  const cache = await caches.open(CACHE_NAME), here = await urlsIn([cache]);
  const missing = (list) => list.filter(u => !here.has(new URL(u, self.location.href).href));
  let got = 0;
  const get = (list, fn) => each(missing(list), 4, async (u) => { got++; await fn(u); });
  await get(PRECACHE, (u) => bring(cache, u, null));
  await get(PRECACHE_CROSS_ORIGIN, async (u) => { const r = await fromOther(u); if (storable(r)) await cache.put(u, r); });
  await get(PRECACHE_CORS, async (u) => { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await cache.put(u, r); });
  const m = await cache.match('./txt/manifest.json');
  const manifest = m ? await m.json().catch(() => null) : null;
  await precacheModules(cache, 'refresh', manifest ? { manifest, files: null, old: [] } : undefined);
  if (got || (await urlsIn([cache])).size !== here.size) await notifyCacheUpdated();
}

// ---- Web Push (ppc fitness arcade — sent by The Wire, tools/fit-push.mjs) ----
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: 'ppc', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    if (typeof d.badge === 'number' && self.navigator && navigator.setAppBadge) {
      try { await navigator.setAppBadge(d.badge); } catch {}
    }
    await self.registration.showNotification(d.title || 'ppc', {
      body: d.body || '',
      tag: d.tag || 'ppc',
      data: { url: d.url || './ppc.html#fit' },
      icon: './assets/ppc-icon.png',
      badge: './assets/ppc-icon.png',
    });
  })());
});
self.addEventListener('notificationclick', (e) => {
  // Cade.txt notifications (Reminders, CadeAlerts, Meds…): data.kind 'cade-*', or a
  // data.url at txt.html. Focus an open txt.html window (or open one) and tell the
  // page what was clicked. A reminder opened fresh carries its action in the hash
  // (#remind=<action>:<key>), since the page may not be listening yet.
  const nd = e.notification.data || {};
  const kind = typeof nd.kind === 'string' ? nd.kind : '';
  let txtUrl = false;
  try { txtUrl = !!nd.url && /(^|\/)txt\.html$/.test(new URL(nd.url, self.location.href).pathname); } catch {}
  if (kind.startsWith('cade-') || txtUrl) {
    e.notification.close();
    const action = e.action || 'open';
    const tag = e.notification.tag || '';
    const msg = kind === 'cade-reminder'
      ? { type: 'cade-reminder-action', action, key: nd.key == null ? null : String(nd.key) }
      : { type: 'cade-notification-click', kind, action, data: nd, tag };
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const isTxt = (c) => { try { return /(^|\/)txt\.html$/.test(new URL(c.url).pathname); } catch { return false; } };
      const c = list.find((w) => isTxt(w) && w.focused) || list.find(isTxt);
      if (c) {
        c.postMessage(msg);
        return c.focus ? c.focus().catch(() => {}) : undefined;
      }
      const url = kind === 'cade-reminder'
        ? './txt.html#remind=' + encodeURIComponent(action) + ':' + encodeURIComponent(nd.key == null ? '' : String(nd.key))
        : (nd.url || './txt.html');
      return self.clients.openWindow(url).then((w) => { if (w) w.postMessage(msg); });
    }));
    return;
  }
  e.notification.close();
  const url = (e.notification.data || {}).url || './ppc.html';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.includes('ppc.html') && c.focus) return c.focus();
    return self.clients.openWindow(url);
  }));
});

// ---- Strategy: navigation (HTML) ----
// The app pages are one file each, whatever their address says after the "?":
// one copy, under its own key, answers them all. Any other page is cached under
// the address it was asked for, never under a hard-coded key, so sibling pages
// at the SW's root scope can't overwrite an app's offline copy.
// (Hosts hand them out without the ".html", too, and index.html for the folder.)
const SHELLS = {};
for (const p of ['./txt.html', './ppc.html', './mine.html', './index.html']) for (const a of [p, p.replace(/(index)?\.html$/, '')]) SHELLS[new URL(a, self.location.href).pathname] = p;

async function navigationHandler(e) {
  const { request } = e;
  _lastStart = Date.now();
  const url = new URL(request.url);
  const shellKey = (url.origin === self.location.origin && SHELLS[url.pathname]) || null;
  const key = shellKey || request;

  let cache = null;
  try {
    const start = key === './txt.html' && await startCopy(url);
    if (start) {
      e.waitUntil(caches.open(CACHE_NAME).then(cache => checkPage(cache, key, start, asksAnew(request))));
      return start;
    }
    cache = await caches.open(CACHE_NAME);
    const cached = (key === './txt.html' && await splitCopy(cache)) || await cache.match(key);
    if (cached) {
      e.waitUntil(checkPage(cache, key, cached, asksAnew(request)));
      return cached;
    }
  } catch {}   // (the device's storage fails: the network may do)
  try {
    const response = await fetch(request);
    if (response && response.ok && cache) e.waitUntil(put(cache, key, response.clone()).catch(() => {}));
    if (response) return response;
  } catch {}
  // Another version's copy is better than none.
  try { const any = await caches.match(shellKey ? new URL(shellKey, self.location.href).href : request); if (any) return any; } catch {}

  // Offline, and never opened before.
  return new Response(
    '<!doctype html><meta charset=utf-8><title>Offline</title>' +
    '<body style="font-family:system-ui;padding:2rem;background:#111;color:#eee">' +
    '<h1>Offline</h1><p>Open the app once while online so it can cache itself.</p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

// ---- txt.html, opened ----
// On the server txt.html is one file: that is what a first visit gets, and anyone who asks for
// the file. For a page that is opened the worker keeps it in another order, made for the first
// frame, which should need nothing but itself:
//   the head without its script (reading the page's storage takes a moment), and of the app's
//   145 KB of style rules only those up to the mark: the colors, <html> and <body>;
//   between two marks the START PICTURE: the app as it looked last time, note and all, written
//   there by txt/core/startpic.js;
//   everything else in a <template>, where it costs next to nothing. A small script puts it in
//   place when that frame is on the screen (putIn). Left to themselves, browsers may run all the
//   scripts first: Safari only draws before them after 16 ms, which a fast phone doesn't need.
// And seven eighths of the page are two scripts. They are files of their own here: less to
// read before the first frame, and Chrome keeps the compiled code of a script file that comes
// out of a cache, while it compiles a page's inline scripts anew at every start.
//
// The page in this form is there twice. SPLIT, without a picture, is for any address. The start
// page is for the plain address, and for that of the room in its picture. It lies, with the two
// files, in a cache of its own (START), which is opened much faster than the one with everything
// in it. An update makes it anew, around the picture that was in it.
const TXT = new URL('./txt.html', self.location.href).href;
const SPLIT = './__cade/txt.html', START = 'cade-start';
const PART_PATH = /\/__cade\/txt-[0-9a-f]{12}\.js$/;
const PARTS = 'x-cade-parts', VERSION = 'x-cade-version', ROOM = 'x-cade-room', BARE = 'x-cade-bare';   // headers: which files it needs; whose page it is; whose note is in the picture; it has no words in it
const BIG_SCRIPT = 50000;
const MARK = '/* ---- up to here before the first frame';
const FROM = '<!--start picture 2-->', TO = '<!--/start picture 2-->';   // (another number: what an older version put there no longer fits)

// Store a copy of a file (all of them come through here, for the page's sake).
async function put(cache, key, response) {
  const page = new URL(key.url || key, self.location.href).href === TXT;
  if (page) await cache.delete(SPLIT);   // never older than the page it was made from
  await cache.put(key, response);
  if (page) { await splitPage(cache); if (!_installing) await makeStart(); }
}
async function splitPage(cache) {
  try {
    const start = await caches.open(START), r = await cache.match(TXT), html = await r.text(), names = [];
    let out = '', at = 0;
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      if (m[1].length < BIG_SCRIPT) continue;
      const code = new TextEncoder().encode(m[1]), name = './__cade/txt-' + await hashOf(code) + '.js';
      if (!await start.match(name)) await start.put(name, new Response(code, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } }));
      names.push(name);
      out += html.slice(at, m.index) + '<script src="' + name + '" onerror="' + WHOLE + '"></script>';
      at = m.index + m[0].length;
    }
    if (!names.length) return;
    out += html.slice(at);
    try { out = inOrder(out, names); } catch {}
    const copy = answerOf(r, out, 0);
    copy.headers.set(PARTS, names.join(' '));
    await cache.put(SPLIT, copy);
  } catch {}
}
function inOrder(page, files) {
  let at = 0;
  const to = (what, behind) => { const i = page.indexOf(what, at); if (i < 0) throw new Error('txt.html has no ' + what); return at = i + (behind ? what.length : 0); };
  const script = to('<script>'), code = to('<script>', true), codeEnd = to('</script>'), scriptEnd = to('</script>', true);
  const mark = (to('<style data-app>'), to(MARK)), styleEnd = to('</style>', true), body = to('<body>', true), end = page.lastIndexOf('</body>');
  return page.slice(0, script) + '<link rel="expect" href="#cade-seen" blocking="render">' + page.slice(scriptEnd, mark) + '</style>' + page.slice(styleEnd, body) + FROM + TO
    + "<script>if(!document.getElementById('start-pic')){" + page.slice(code, codeEnd) + '}</script><script id="cade-seen">(' + seen + ')()</script>'
    + files.map(f => '<link rel="preload" as="script" href="' + f + '">').join('')
    + '<template id="cade-rest"><style data-app>' + page.slice(mark, styleEnd) + page.slice(body, end) + '</template>'
    + '<script>(' + putIn + ")(document,document.getElementById('cade-rest').content)</script>" + page.slice(end);
}
// (both run in the page) When has the first frame been drawn? After the one that comes next.
// (Chrome draws while it reads the page, Safari when it has read all of it. The <link> in the
// head tells Chrome: not before the picture is complete.)
function seen() {
  requestAnimationFrame(function () { setTimeout(function () { window.__cadeSeen = true; if (window.__cadePutIn) window.__cadePutIn(); }, 0); });
}
// The rest of the page then: piece by piece in its order, and each script file waited for, as
// when the browser reads it.
function putIn(d, rest) {
  // No picture came along: the first script of the rest makes one now (START PICTURE).
  if (!d.getElementById('start-pic')) d.body.appendChild(rest.querySelector('script'));
  var on = false;
  function start() {
    if (on) return;
    on = true;
    d.getElementById('cade-rest').remove();
    rest = d.importNode(rest, true);   // (a <template> belongs to another document)
    d.head.appendChild(rest.firstChild);
    more();
  }
  function more() {
    var f = d.createDocumentFragment(), n;
    while ((n = rest.firstChild)) {
      if (n.nodeName !== 'SCRIPT') { f.appendChild(n); continue; }
      d.body.appendChild(f);
      if (n.src) { n.addEventListener('load', more); n.addEventListener('error', more); }
      d.body.appendChild(n);
      if (n.src) return;
    }
    d.body.appendChild(f);
  }
  if (window.__cadeSeen) start();
  else { window.__cadePutIn = start; setTimeout(start, 250); }   // (nobody is looking: there are no frames)
}
// Should one of the files not arrive after all, the page asks for this address: it is
// handed out whole from then on, until the next update, and loads again.
const WHOLE_PATH = new URL('./__cade/whole', self.location.href).pathname;
const WHOLE = "fetch('./__cade/whole').then(r=>{if(r.ok)location.reload()})";
async function dropSplit() {
  const cache = await caches.open(CACHE_NAME), start = await caches.open(START), copy = await cache.match(SPLIT);
  const files = new Set([...partsOf(copy), ...partsOf(await start.match(TXT))]);
  if (!files.size) return new Response('it is whole', { status: 404 });   // (loading again wouldn't help)
  await cache.delete(SPLIT);
  for (const n of files) await start.delete(n);
  if (await cache.match(TXT)) await makeStart({ whole: true }); else await start.delete(TXT);
  return new Response('whole again');
}
function partsOf(r) { return ((r && r.headers.get(PARTS)) || '').split(' ').filter(Boolean); }
// The split copy, when all its files are here.
async function splitCopy(cache) {
  try {
    const r = await cache.match(SPLIT), names = partsOf(r);
    if (!names.length) return null;
    const here = new Set((await (await caches.open(START)).keys()).map(q => q.url));
    if (names.every(n => here.has(new URL(n, self.location.href).href))) return r;
  } catch {}
  return null;
}
// A page that the version before has just handed out asks this one for its files. Up to 329
// they were in that version's cache: take them along.
async function carryParts(old) {
  const start = await caches.open(START), names = [];
  for (const name of old) {
    try {
      const c = await caches.open(name);
      for (const n of partsOf(await c.match(SPLIT))) { names.push(n); const r = !await start.match(n) && await c.match(n); if (r) await start.put(n, r); }
    } catch {}
  }
  return names;
}

async function makeStart({ whole, also = [] } = {}) {
  try {
    await inTurn(async () => {
      if (self.serviceWorker && self.serviceWorker.state === 'redundant') return;   // (the next version has taken over: the page is its own now)
      const cache = await caches.open(CACHE_NAME), start = await caches.open(START);
      let page = whole ? null : await splitCopy(cache);
      if (!page && !whole) { await splitPage(cache); page = await splitCopy(cache); }   // (its files went: another version of this worker was at it, too)
      page = page || await cache.match(TXT);
      if (!page) return;
      const last = await start.match(TXT), t = last && last.headers.has(ROOM) ? await last.text() : '', i = t.indexOf(FROM), j = t.indexOf(TO, i);
      const html = await page.text(), at = html.indexOf(FROM + TO) + FROM.length, picture = i >= 0 && j > i && at >= FROM.length;
      const make = (text) => {
        const c = answerOf(page, text, 0);
        c.headers.delete('vary');
        c.headers.set(VERSION, String(CACHE_VERSION));
        return c;
      };
      const copy = make(picture ? html.slice(0, at) + t.slice(i + FROM.length, j) + html.slice(at) : html);
      if (picture) for (const h of [ROOM, BARE]) if (last.headers.has(h)) copy.headers.set(h, last.headers.get(h));
      try { await start.put(TXT, copy); }
      catch {
        // No room left. What was there may be of another version, and the browser would go on handing it
        // out: it goes, and what fits then is the page without the picture.
        await start.delete(TXT);
        await start.put(TXT, make(html));
      }
      // The files of the page before this one stay a while: it may just have been handed out.
      const keep = new Set([...partsOf(copy), ...partsOf(last), ...also].map(n => new URL(n, self.location.href).href));
      for (const q of await start.keys()) if (PART_PATH.test(new URL(q.url).pathname) && !keep.has(q.url)) await start.delete(q);
    });
  } catch {}
}
// The page writes its picture into it, this worker makes it anew: one after the other.
function inTurn(fn) {
  const locks = self.navigator && self.navigator.locks;
  if (!locks) return fn();
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 4000);
  let mine = false;
  return locks.request(START, { signal: stop.signal }, () => { mine = true; clearTimeout(timer); return fn(); }).catch((err) => { if (mine) throw err; return fn(); });
}
// For which addresses: the plain one, and that of the room in the picture. With any other the
// split copy is handed out, whose first script puts up the picture that fits.
async function startCopy(url) {
  try {
    const r = await (await caches.open(START)).match(TXT);
    if (!r || r.headers.get(VERSION) !== String(CACHE_VERSION)) return null;
    const asks = [...url.searchParams].filter(x => x[0] !== 'ws');
    return !asks.length || (asks.length === 1 && asks[0][0] === 'room' && encodeURIComponent(asks[0][1]) === r.headers.get(ROOM)) ? r : null;
  } catch { return null; }
}
// Every page is answered by this worker, never by the browser itself out of a cache (addRoutes, "static
// routing"; versions 330 to 340 did that for the plain address). What the browser doesn't find there it
// asks of the network, without waking this worker. And Safari 27 doesn't find it when the app is opened
// from the Home Screen: it looks in the cache of the empty page before it. Without a connection the
// iPhone then only said that it had none.
// The page says so once it has started. Then this worker does what it does for
// every page it hands out: ask the server for a newer worker, and for a newer page (which a newer
// worker brings itself). The page of another version may not say it, and would never be replaced
// then. But every one reads the list of its modules at its start: that counts, too.
const LIST = new URL('./txt/manifest.json', self.location.href).href;
let _asked = 0, _asking = null;
async function listRead() {
  _lastStart = Date.now();
  await quiet();
  await opened();
}
function opened() { return _asking = _asking || ask().finally(() => { _asking = null; }); }
async function ask() {
  const start = await caches.open(START).then(c => c.match(TXT));
  if (!start || start.headers.get(VERSION) !== String(CACHE_VERSION)) await makeStart();   // (taking over was cut short)
  const cache = await caches.open(CACHE_NAME), r = await cache.match(TXT);
  if (r && Date.now() - _asked < 60000) return;
  _asked = Date.now();
  try { await Promise.race([self.registration.update(), pause(20000)]); } catch {}
  await checkPage(cache, './txt.html', r, true);   // (it is missing after "Reset this device")
}

// While a new version is being installed, nothing of this one is replaced: that one brings its
// own files, and should it be put off (see complete), this one must still fit together.
function updating() { return !LOCAL && !!(self.registration.installing || self.registration.waiting); }
// Has a page that was answered from the cache changed on the server? Asked once
// it has started; right away when the user reloads it.
async function checkPage(cache, key, cached, now) {
  if (!now) await quiet();
  if (updating()) return;
  if (key === './txt.html') _asked = Date.now();
  try {
    const r = await ifChanged(key.url || key, cached);
    if (r && r.status === 200 && !older(r, cached)) await put(cache, key, r);
  } catch {}
}
// Ask the server for a file, unless it is still the one at hand (then: a 304).
function ifChanged(url, cached) {
  const tag = cached && cached.headers.get('etag'), day = cached && cached.headers.get('last-modified');
  const headers = tag ? { 'If-None-Match': tag } : day ? { 'If-Modified-Since': day } : {};
  return fetch(url, { cache: 'no-store', priority: 'low', headers });
}
// Is this answer of an older release than that one? Then it comes from a server that hasn't got
// the new one yet. (GitHub and GitLab Pages date every file with the release it came with.)
function older(r, than, by = 0) {
  const day = (x) => Date.parse(x && x.headers.get('last-modified'));
  return !LOCAL && day(r) + by < day(than);   // (without a date: no)
}
// A reload, or a page that asks past the browser's cache.
function asksAnew(request) { return request.cache === 'no-cache' || request.cache === 'reload'; }

// ---- Strategy: saved music tracks ----
// <audio> asks for byte ranges ("bytes=0-", "bytes=123-456"); a saved track is
// a whole file, so a range is cut from it and sent as 206 Partial Content.
function parseRange(h, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(h || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start, end;
  if (m[1] === '') { start = Math.max(0, size - (+m[2])); end = size - 1; }
  else { start = +m[1]; end = m[2] === '' ? size - 1 : Math.min(+m[2], size - 1); }
  if (start >= size || start > end) return false;
  return { start, end };
}
async function playlistHandler(request) {
  let hit = null;
  try { hit = await (await caches.open(MUSIC_CACHE)).match(request.url, { ignoreSearch: true }); } catch {}
  if (!hit) {
    try { return await fetch(request); } catch { return new Response('', { status: 504 }); }
  }
  const range = request.headers.get('range');
  if (!range) return hit;
  const blob = await hit.blob();
  const size = blob.size;
  const r = parseRange(range, size);
  if (r === null) return new Response(blob, { status: 200, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg', 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
  if (r === false) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(r.start, r.end + 1), {
    status: 206,
    headers: {
      'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${r.start}-${r.end}/${size}`,
      'Content-Length': String(r.end - r.start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

// ---- Strategy: kept for good (the Keepers' pictures) ----
// The page (keepers-img.js) also fills this cache a story at a time, to play with no
// connection; its name must match KEEPERS_IMG there.
const KEEPERS_IMG = 'cade-keepers-img-v1';
const KEEPERS_IMG_PATH = /\/txt\/widgets\/keepers\/img\/[a-z0-9_\/-]+\.(webp|png|jpg)$/;
const keepersImage = (request) => keptPicture(KEEPERS_IMG, request);
// (The folders are named here too: this is asked for every request, before anything is read.
// txt.html fills the cache; the name must match OFF_PICS there.)
const PICTURES = 'cade-pictures-v1';
const PICTURES_PATH = /\/txt\/widgets\/(birding|crystals)\/img\/[a-z0-9_-]+\.webp$/;
const picture = (request) => keptPicture(PICTURES, request);
async function keptPicture(name, request) {
  let cache = null;
  try { cache = await caches.open(name); const hit = await cache.match(request); if (hit) return hit; } catch {}
  try {
    const r = await fetch(request);
    if (cache && r && r.ok) cache.put(request, r.clone()).catch(() => {});
    return r;
  } catch {
    return new Response('', { status: 504 });
  }
}

// ---- Strategy: cached copy first (everything else) ----
const APP_PATH = new URL('./txt/', self.location.href).pathname;
const APP_FILES = new Set(PRECACHE.map(u => new URL(u, self.location.href).pathname));
const LISTED = new Set(PRECACHE_CROSS_ORIGIN.concat(PRECACHE_CORS).map(u => new URL(u).href));
const CHECK_EVERY = 864e5;   // the app's own files: a day

function ownSite(request) { return new URL(request.url).origin === self.location.origin; }
function storable(r) { return r.status === 200 || r.type === 'opaque'; }
// A file of another site that never changes behind its address.
function lasting(url) { return PINNED.test(new URL(url).pathname) || LISTED.has(new URL(url).href); }
// What another site answers to a plain <script> or <link> can't be looked into (it
// is "opaque"): an error page would pass for the file, and stay. So a lasting file
// is asked for the way fetch() does, which shows what came. The CDNs used here
// all allow that; with any other, the opaque answer has to do.
async function fromOther(request, cache) {
  const url = request.url || request;
  if (request.mode !== 'cors' && lasting(url)) {
    try { return await fetch(url, { mode: 'cors', credentials: 'omit', cache: cache || request.cache || 'default' }); } catch {}
  }
  return fetch(request, { mode: request.mode || 'no-cors' });
}

async function cachedFirst(e) {
  const { request } = e;
  const cache = await caches.open(CACHE_NAME);
  let cached = await cache.match(request, { ignoreVary: true });   // (one address, one file)
  // A copy stored for a <script> can't be read by a fetch() for its text.
  if (cached && cached.type === 'opaque' && request.mode === 'cors') cached = null;
  if (cached) {
    if (checkDue(request, cached)) e.waitUntil(checkLater(cache, request));
    return cached;
  }
  // Same-origin files are asked from the server, not the browser's HTTP cache: a
  // copy that is stale there would otherwise be stored here after an update or a
  // force refresh. (A conditional request: cheap when unchanged.)
  let req = request, response = null;
  if (request.cache === 'default' && ownSite(request)) {
    try { req = new Request(request, { cache: 'no-cache' }); } catch { req = request; }
  }
  try { response = await (ownSite(request) ? fetch(req) : fromOther(request)); } catch {}
  if (!response) return new Response('', { status: 504 });
  if (storable(response)) e.waitUntil(keep(cache, request, response.clone()));
  return response;
}
function checkDue(request, cached) {
  const url = new URL(request.url);
  // (another site's lasting file: never again, once it is seen to be the right one)
  if (url.origin !== self.location.origin) return !lasting(url.href) || cached.type === 'opaque';
  if (LOCAL || asksAnew(request) || !(url.pathname.startsWith(APP_PATH) || APP_FILES.has(url.pathname))) return true;
  const age = Date.now() - (+cached.headers.get(CHECKED) || 0);
  return !(age >= 0 && age < CHECK_EVERY);
}
// Store an answer; one of the site's own is the server's current one as of now. (Not when it is
// older than this version's list of modules: then its next use asks again.)
async function keep(cache, request, response) {
  try {
    if (!ownSite(request)) return await put(cache, request, response);
    const behind = older(response, await cache.match('./txt/manifest.json'), 60000);
    await put(cache, request, answerOf(response, await response.arrayBuffer(), behind ? 0 : Date.now()));
  } catch {}
}
// The files a page asks for come in bursts, while it starts: they are checked
// together once it has settled, a few at a time.
const _toCheck = new Map();   // address → request
let _checking = null;
function checkLater(cache, request) {
  _toCheck.set(request.url, request);
  if (!_checking) {
    _checking = (async () => {
      while (_toCheck.size) {
        await quiet();
        if (_toCheck.has(LIST)) await opened();   // (first of all: is there a newer version?)
        const list = [..._toCheck.values()];
        _toCheck.clear();
        if (!updating()) await each(list, 3, (req) => check(cache, req));
      }
    })().catch(() => {}).then(() => { _checking = null; });
  }
  return _checking;
}
async function check(cache, request) {
  if (!ownSite(request)) {
    const r = await fromOther(request);
    if (storable(r)) await keep(cache, request, r);
    return;
  }
  const cached = await cache.match(request);
  const r = await ifChanged(request.url, cached);
  if (r.status === 200) { if (!older(r, cached)) await keep(cache, request, r); }
  else if (r.status === 304 && cached) await keep(cache, request, cached);   // the same: note the time
}
