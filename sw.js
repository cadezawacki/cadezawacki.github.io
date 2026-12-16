// ============================================
// Cade.txt Service Worker
// Strategy:
//   - HTML + manifest: stale-while-revalidate (instant offline, updates in bg)
//   - Fontshare CSS + font files: stale-while-revalidate
//   - CDN scripts (firebase, jszip, typo.js, mp4box): stale-while-revalidate (opaque OK)
//   - mp4box.js is the MP4/MOV demuxer gif.html uses for video → GIF import;
//     precaching it keeps video import working offline
//   - Spell-check dictionary (.aff/.dic): precached CORS-readable so the
//     page can read them with fetch().text() while offline
//   - mine.html + mine/assets/*: precached so Minesweeper (board art
//     included) plays fully offline
//   - Firebase realtime DB: bypass (live data, needs network)
//   - Modules with their own cache buckets (Read Aloud HD, Archive Utility,
//     Code Runner's Python 'cade-py-<version>'): bypass, so nothing is stored twice
//   - The Keepers' pictures (txt/widgets/keepers/img/*?<hash>): cache-first in
//     their own 'cade-keepers-img-v1' bucket, which updates don't purge
//   - ./playlists/ (music): answered from the Music Player's own bucket
//     'cade-music-v1' when the track is saved there (byte ranges included,
//     which media elements ask for), else the network; never stored here
//   - Feature modules (txt/manifest.json): only what is kept offline is
//     downloaded ahead of time (see keepClass); any other widget is cached the
//     first time it's opened
// ============================================

const CACHE_VERSION = 311;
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
  // Core pieces txt.html loads with itself: the dialog library, the keymap
  // engine (hotkeys + macros) and the Settings dialog (loaded on first open).
  './assets/cade-dialog.js',
  './txt/core/keymap.js',
  './txt/core/settings-ui.js',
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

// Cross-origin assets to precache (opaque, no-cors).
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
  // Spell-checker library — loaded via <script>, so an opaque cache entry is fine.
  'https://cdn.jsdelivr.net/npm/typo-js@1.2.5/typo.js',
  // MP4/MOV demuxer used by gif.html's video-to-GIF import (WebCodecs path).
  // Loaded via <script>, so an opaque cache entry is fine.
  'https://cdn.jsdelivr.net/npm/mp4box@0.5.2/dist/mp4box.all.min.js',
];

// Cross-origin assets the PAGE reads as text via fetch().text(). These must be
// cached CORS-readable (NOT opaque) or the text comes back empty offline.
// jsDelivr serves Access-Control-Allow-Origin:* so a 'cors' fetch succeeds.
const PRECACHE_CORS = [
  'https://cdn.jsdelivr.net/npm/typo-js@1.2.5/dictionaries/en_US/en_US.aff',
  'https://cdn.jsdelivr.net/npm/typo-js@1.2.5/dictionaries/en_US/en_US.dic',
];

// ---- Install: precache critical resources (best-effort, per-URL) ----
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await fillCore(cache, false);

    // Feature modules: read ./txt/manifest.json and download what is kept
    // offline, plus the widgets the previous version had cached and that were
    // opened recently (see precacheModules). The manifest is the single source
    // of truth: no duplicate list here.
    await precacheModules(cache, 'install');
    await notifyCacheUpdated();

    await self.skipWaiting();
  })());
});

// Tell open pages the cache was (re)filled, so txt.html can refresh which
// widgets are saved for offline use (the dots in the picker and the Arcade).
async function notifyCacheUpdated() {
  try {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) { try { c.postMessage({ type: 'cade-cache-updated' }); } catch {} }
  } catch {}
}

// The app's own files: the precache lists above (best-effort, per URL so one
// failure doesn't sink the rest). `reload` also bypasses the HTTP cache for
// the cross-origin ones.
async function fillCore(cache, reload) {
  // Same-origin: always straight from the server.
  await Promise.allSettled(
    PRECACHE.map(async (url) => {
      try {
        const r = await fetch(url, { cache: 'reload' });
        if (r.ok) await cache.put(url, r);
      } catch {}
    })
  );
  // Cross-origin: opaque responses still serve offline via <script>/<link>.
  await Promise.allSettled(
    PRECACHE_CROSS_ORIGIN.map(async (url) => {
      try {
        const r = await fetch(url, reload ? { mode: 'no-cors', cache: 'reload' } : { mode: 'no-cors' });
        await cache.put(url, r);
      } catch {}
    })
  );
  // Cross-origin but CORS-readable (dictionary): must stay non-opaque so the
  // page can read them with fetch().text() while offline.
  await Promise.allSettled(
    PRECACHE_CORS.map(async (url) => {
      try {
        const r = await fetch(url, reload ? { mode: 'cors', cache: 'reload' } : { mode: 'cors' });
        if (r.ok) await cache.put(url, r);
      } catch {}
    })
  );
}

// ---- Which feature modules are kept offline ----
// A module is downloaded ahead of time (keepClass not null) when it is:
//   'app'     part of the app itself: scripts, script packs, plugins and
//             config modules;
//   'always'  a widget the manifest marks "offline": "always" (an important
//             widget that must work offline even if never opened), unless the
//             user switched that off;
//   'pinned'  a widget the user chose to keep offline (Storage Insights).
// Any other widget is cached the first time it's opened (stale-while-
// revalidate below). A widget marked "eager" (Reminders, Meds, Plants, Time
// Tracker…) runs a small boot file at every start, so that one file is always
// downloaded; the rest of it (core, panel, styles) is like any other widget's. The page keeps the user's choices and when each widget
// was last opened at META_URL, in a cache that isn't versioned, so it is still
// there when a new version of this worker installs.
const META_CACHE = 'cade-meta';
const META_URL = new URL('./__cade/offline.json', self.location).href;
// An update keeps (downloads again, fresh) the widgets the previous version had
// cached that were opened in this many days.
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
  return null;
}
// Opened within CARRY_DAYS? With no record yet (the first update to this
// scheme, or a widget not opened since) it counts from when the page started
// keeping records, so an update never drops what was cached the day before.
function recentlyUsed(id, meta, now) {
  if (!meta) return true;
  const t = (meta.used && +meta.used[id]) || +meta.since || 0;
  return !t || now - t < CARRY_DAYS * 864e5;
}
// Is `url` in one of this worker's caches: the old versions' ('prev') or this one's ('own')?
async function hasCached(url, which, cache) {
  try {
    if (which === 'own') return !!(await cache.match(url));
    for (const k of await caches.keys()) {
      if (!/^cade-v\d+$/.test(k) || k === CACHE_NAME) continue;
      if (await (await caches.open(k)).match(url)) return true;
    }
  } catch {}
  return false;
}

// Download feature-module files listed in ./txt/manifest.json (best-effort).
//   'install'  on an update: what is kept offline, plus widgets the previous
//              version had cached and that were opened recently;
//   'refresh'  back online: what is kept offline, plus widgets already cached
//              here (brought up to date where they are);
//   'force'    the user's force refresh: only what is kept offline.
async function precacheModules(cache, mode) {
  try {
    const mr = await fetch('./txt/manifest.json', { cache: 'reload' });
    if (!mr.ok) return;
    await cache.put('./txt/manifest.json', mr.clone());
    const manifest = await mr.json();
    const meta = await readMeta();
    const now = Date.now();
    const files = new Set();
    await Promise.all((manifest.modules || []).map(async (m) => {
      if (!m || !m.id) return;
      const list = moduleFiles(m);
      if (!list.length) return;
      // Was it cached? An eager widget's boot file always is: look past it.
      const boot = m.eager && typeof m.entry === 'string' ? './txt/' + m.entry : '';
      const probe = list.find(f => f !== boot) || list[0];
      let take = !!keepClass(m, meta);
      if (!take && mode === 'install') take = recentlyUsed(m.id, meta, now) && await hasCached(probe, 'prev', cache);
      if (!take && mode === 'refresh') take = await hasCached(probe, 'own', cache);
      if (take) list.forEach(f => files.add(f));
      else if (m.eager && typeof m.entry === 'string') files.add('./txt/' + m.entry);   // its boot file runs at every start
    }));
    await Promise.allSettled([...files].map(async (u) => {
      try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) await cache.put(u, r); } catch {}
    }));
  } catch {}
}

// ---- Activate: purge old caches, claim clients ----
// Cache Storage is shared origin-wide: /project/ runs its own service worker
// with its own caches (cade-project-*, cade-cdn-*), and color.html keeps a
// small inline-SW cache. Only ever delete THIS worker's versioned caches.
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => /^cade-v\d+$/.test(k) && k !== CACHE_NAME).map(k => caches.delete(k))
    );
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

  // Navigation (the HTML page itself): stale-while-revalidate with offline fallback.
  if (request.mode === 'navigate') {
    e.respondWith(navigationHandler(request));
    return;
  }

  // Everything else (CSS/JS/fonts): stale-while-revalidate.
  e.respondWith(staleWhileRevalidate(request));
});

// ---- Message channel ----
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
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
  if (e.data === 'REFRESH_CACHE') {
    // Back online: bring what is cached up to date (no version bump needed).
    e.waitUntil(caches.open(CACHE_NAME).then(async (cache) => {
      await fillCore(cache, true);
      await precacheModules(cache, 'refresh');
      await notifyCacheUpdated();
    }));
  }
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
        await fillCore(cache, true);
        await precacheModules(cache, 'force');
      } catch {}
      say('cade-refresh-done');
      await notifyCacheUpdated();
    })());
  }
});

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
// Serve cached HTML instantly, revalidate in background. Cache under the
// requested URL (never under a hard-coded key) so sibling pages at the
// SW's root scope can't overwrite an app's offline shell.
// Only the app-shell pages (txt.html, ppc.html, mine.html) get a shell
// fallback, each strictly under its own canonical key.
async function navigationHandler(request) {
  const cache = await caches.open(CACHE_NAME);
  const url = new URL(request.url);
  const shellMatch =
    url.origin === self.location.origin &&
    url.pathname.match(/(^|\/)(txt|ppc|mine)\.html$/);
  const shellKey = shellMatch ? './' + shellMatch[2] + '.html' : null;

  const cached = await cache.match(request);

  const networkPromise = fetch(request).then((response) => {
    if (response && response.ok) {
      // Cache under the exact request, not a shared key.
      cache.put(request, response.clone());
      // Also keep the page's canonical shell copy in sync, but ONLY when
      // the request actually IS that shell page.
      if (shellKey) cache.put(shellKey, response.clone());
    }
    return response;
  }).catch(() => null);

  if (cached) {
    networkPromise; // fire-and-forget refresh
    return cached;
  }

  const network = await networkPromise;
  if (network) return network;

  // Offline and no cache for this exact URL.
  // Only fall back to the page's own shell if that's what was requested.
  if (shellKey) {
    const shell = await cache.match(shellKey);
    if (shell) return shell;
  }

  return new Response(
    '<!doctype html><meta charset=utf-8><title>Offline</title>' +
    '<body style="font-family:system-ui;padding:2rem;background:#111;color:#eee">' +
    '<h1>Offline</h1><p>Open the app once while online so it can cache itself.</p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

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
async function keepersImage(request) {
  let cache = null;
  try { cache = await caches.open(KEEPERS_IMG); const hit = await cache.match(request); if (hit) return hit; } catch {}
  try {
    const r = await fetch(request);
    if (cache && r && r.ok) cache.put(request, r.clone()).catch(() => {});
    return r;
  } catch {
    return new Response('', { status: 504 });
  }
}

// ---- Strategy: stale-while-revalidate ----
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  // Revalidate same-origin files with the server, not the browser's HTTP cache:
  // a copy that is stale there would otherwise be stored back here after an
  // update or a force refresh. (A conditional request: cheap when unchanged.)
  let req = request;
  if (request.cache === 'default' && new URL(request.url).origin === self.location.origin) {
    try { req = new Request(request, { cache: 'no-cache' }); } catch { req = request; }
  }
  const networkPromise = fetch(req).then((response) => {
    if (response && (response.ok || response.type === 'opaque')) {
      cache.put(request, response.clone());
    }
    return response;
  }).catch(() => null);

  return cached || await networkPromise || new Response('', { status: 504 });
}
