/* Storage Insights for Cade.txt — what the app keeps on THIS device, and safe
 * one-click cleanups.
 *
 * Everything is measured lazily when the panel opens, in small time slices
 * (the UI never blocks; the dashboard fills in as each step finishes):
 *   1. navigator.storage.estimate() / persisted()   — the browser's own view
 *   2. localStorage via Cade.store (chunk-aware sizeOf): room text caches,
 *      sync bases, versions, snapshots, settings, image fallback blobs
 *   3. snapshot stores (cade-snap:<room>) parsed for per-age cleanup plans
 *   4. IndexedDB via Cade.idbStore: images, files, drawings, module caches
 *   5. Cache Storage: the service worker's cade-v<N> buckets, Read Aloud's HD
 *      voice bucket and anything else on the origin
 *   6. indexedDB.databases() names (where supported)
 *
 * Cleanups never touch the server and never remove something that can't come
 * back without an explicit confirmation that names what will be lost. Where
 * the core already has a flow (Manage Storage, Attached Files, the snapshot
 * retention setting) the panel hands over to it instead of duplicating it.
 * Local copies of images/files are only offered for removal when they belong
 * to rooms whose text isn't kept here (offloaded / sync-only), are not queued
 * for upload, are not used by any document or snapshot stored here, AND the
 * server's listing confirms a copy — resolveImageRef()/resolveFileRef()
 * download them again on demand.
 *
 * The pure helpers (Logic) are unit-tested in node by storage.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure helpers — no DOM, no Cade.
  // =========================================================================
  var Logic = (function () {
    // Mirrors of core formats (persistent data layouts, so they can't drift
    // without a migration): image/file tokens, room key prefixes, the
    // idbStore→localStorage fallback prefix.
    var IMG_RE = /!\[img:(?:([jwa])([:#]))?([A-Za-z0-9+\/=]+)(?:\|w(\d{2,4}))?\]/g;
    var FILE_RE = /!\[file:([^\]\n#|]{1,120})#([a-f0-9]{16,64})(?:\|s(\d{1,12}))?\]/g;
    var ROOM_PARTS = [
      ['cade-room-cache:', 'docs', 'text'], ['cade-room-synced:', 'docs', 'base'], ['cade-room-ver:', 'docs', 'ver'],
      ['cade-snap:', 'snaps', 'snap'], ['cade-autocolor:', 'settings', 'other'], ['cade-room-refs:', 'settings', 'other'],
    ];
    var IDB_FB = '\u0000idbfb\u0000';
    var HD_BUCKET = 'cade-tts-hd-v1';
    // Sizes of the big pinned Read Aloud HD assets, used when a cached
    // response carries no Content-Length (the worker stores bare Responses) so
    // measuring never has to pull a 63 MB model into memory.
    var KNOWN = [
      [/\/piper-voices\/.+\.onnx$/, 63201294],
      [/\/onnxruntime-web@[^\/]+\/dist\/ort-wasm-simd-threaded\.wasm$/, 11210254],
      [/\/phonemizer@[^\/]+\/dist\/phonemizer\.js$/, 1322380],
      [/\/onnxruntime-web@[^\/]+\/dist\/ort\.wasm\.min\.mjs$/, 48259],
      [/\/onnxruntime-web@[^\/]+\/dist\/ort-wasm-simd-threaded\.mjs$/, 20856],
    ];

    function fmt(n) {
      n = +n || 0;
      if (n <= 0) return '0 KB';
      if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB';
      if (n < 1073741824) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB';
      return (n / 1073741824).toFixed(n < 10737418240 ? 2 : 1) + ' GB';
    }

    function classifyKey(k) {
      for (var i = 0; i < ROOM_PARTS.length; i++) {
        var p = ROOM_PARTS[i];
        if (k.indexOf(p[0]) === 0) {
          var room = k.slice(p[0].length);
          if (room) return { cat: p[1], room: room, part: p[2] };
        }
      }
      if (k.indexOf(IDB_FB) === 0) return { cat: 'files', fb: k.slice(IDB_FB.length) };
      return { cat: 'settings' };
    }

    function bucketKind(name) {
      if (/^cade-(v\d+|start)$/.test(name)) return 'app';   // (cade-start: the page the app opens with)
      if (name === HD_BUCKET) return 'hd';
      return 'other';
    }
    // The page activates a new service worker as soon as it installs and the
    // activate handler deletes every other cade-v<N>, so normally only one
    // bucket exists. Leftovers below the newest are debris — but while an
    // update is installing/waiting the two newest are both live, so nothing
    // is offered then.
    function appBuckets(names, pending) {
      var app = names.filter(function (n) { return /^cade-v\d+$/.test(n); })
        .sort(function (a, b) { return b.slice(6) - a.slice(6); });
      var start = names.filter(function (n) { return n === 'cade-start'; });
      return pending ? { keep: app.concat(start), old: [] } : { keep: app.slice(0, 1).concat(start), old: app.slice(1) };
    }
    function knownSize(url) {
      for (var i = 0; i < KNOWN.length; i++) if (KNOWN[i][0].test(url)) return KNOWN[i][1];
      return 0;
    }
    function voiceId(url) {
      var m = /\/piper-voices\/.*\/([^\/?#]+)\.onnx(\.json)?$/.exec(url);
      return m ? { id: m[1], model: !m[2] } : null;
    }
    function voiceLabel(id) {
      var m = /^([a-z]{2}_[A-Z]{2})-(.+?)-(x_low|low|medium|high)$/.exec(id);
      if (!m) return id;
      var name = m[2].replace(/_/g, ' ');
      return name.charAt(0).toUpperCase() + name.slice(1) + ' (' + m[1].replace('_', '-') + ', ' + m[3] + ')';
    }
    function shortUrl(url) {
      var m = /^https?:\/\/([^\/?#]+)([^?#]*)/.exec(url);
      if (!m) return url;
      var parts = m[2].split('/').filter(Boolean), last = parts.length ? decodeURIComponentSafe(parts[parts.length - 1]) : '/';
      return { host: m[1], name: last, path: m[2] };
    }
    function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

    // Image/file hashes referenced by a text → adds to sets {i:{}, f:{}}.
    function hashesIn(text, into) {
      into = into || { i: {}, f: {} };
      if (!text) return into;
      var m;
      if (text.indexOf('![img:') !== -1) {
        IMG_RE.lastIndex = 0;
        while ((m = IMG_RE.exec(text)) !== null) if (m[2] === '#') into.i[m[3]] = true;
      }
      if (text.indexOf('![file:') !== -1) {
        FILE_RE.lastIndex = 0;
        while ((m = FILE_RE.exec(text)) !== null) into.f[m[2]] = true;
      }
      return into;
    }
    // A cade-room-refs:<room> index → sets.
    function refsIndex(json, into) {
      into = into || { i: {}, f: {} };
      var r = null;
      try { r = JSON.parse(json || 'null'); } catch (e) {}
      if (r && typeof r === 'object') {
        (Array.isArray(r.i) ? r.i : []).forEach(function (h) { into.i[String(h)] = true; });
        (Array.isArray(r.f) ? r.f : []).forEach(function (h) { into.f[String(h)] = true; });
      }
      return into;
    }

    // ---- snapshots (cade-snap:<room> = JSON [{t, c}], newest first) ----------
    // Per-snapshot serialized length, so the size after any prune is exact
    // without re-serializing: JSON of an array = "[" + items.join(",") + "]".
    function snapItems(arr) {
      return (Array.isArray(arr) ? arr : []).map(function (s) {
        return { t: (s && +s.t) || 0, jl: JSON.stringify(s === undefined ? null : s).length };
      });
    }
    // Same rule as the core's pruneSnapsByAge: the newest always stays.
    function keepSnap(t, i, cutoff) { return i === 0 || t >= cutoff; }
    function snapPlan(items, valueLen, cutoff) {
      var kept = 0, keptLen = 0, removed = 0;
      items.forEach(function (it, i) {
        if (keepSnap(it.t, i, cutoff)) { kept++; keptLen += it.jl; } else removed++;
      });
      if (!removed) return { removed: 0, freed: 0 };
      var after = 2 + keptLen + Math.max(0, kept - 1);
      return { removed: removed, freed: Math.max(0, valueLen - after) * 2 };   // localStorage = UTF-16
    }
    function pruneSnaps(arr, cutoff) {
      return (Array.isArray(arr) ? arr : []).filter(function (s, i) { return keepSnap((s && +s.t) || 0, i, cutoff); });
    }

    // Local image/file copies that may go: held in IndexedDB, referenced by a
    // room whose text isn't on this device, not referenced by anything that
    // IS here, not waiting to upload, and (when `server` is given) present on
    // the server. Unreferenced orphans are left to the core's GC.
    function imageCandidates(items, protect, serverOnly, pending, server) {
      var owners = {};
      Object.keys(serverOnly || {}).forEach(function (room) {
        var r = serverOnly[room];
        ['i', 'f'].forEach(function (k) {
          Object.keys(r[k] || {}).forEach(function (h) { (owners[k + h] = owners[k + h] || []).push(room); });
        });
      });
      var out = [];
      (items || []).forEach(function (it) {
        var k = it.kind === 'img' ? 'i' : it.kind === 'file' ? 'f' : null;
        if (!k || !it.hash) return;
        var rooms = owners[k + it.hash];
        if (!rooms) return;
        if (protect && protect[k] && protect[k][it.hash]) return;
        if (pending && pending[k] && pending[k][it.hash]) return;
        if (server && !(server[k] && server[k][it.hash])) return;
        out.push({ key: it.key, kind: it.kind, hash: it.hash, bytes: it.bytes, rooms: rooms, name: it.name || '' });
      });
      return out;
    }

    // A file payload's head: {"v":1,"name":"…","size":N,…} — read the name
    // without parsing a multi-MB JSON string.
    function fileMeta(head) {
      var out = { name: '', size: 0 };
      var m = /"name"\s*:\s*"((?:[^"\\]|\\.){0,240})"/.exec(head || '');
      if (m) { try { out.name = JSON.parse('"' + m[1] + '"'); } catch (e) { out.name = m[1]; } }
      var s = /"size"\s*:\s*(\d{1,15})/.exec(head || '');
      if (s) out.size = +s[1];
      return out;
    }
    function valueSize(v) {
      if (v == null) return 0;
      if (typeof v === 'string') return v.length;
      if (typeof v.size === 'number' && typeof v.slice === 'function') return v.size;   // Blob
      if (typeof v.byteLength === 'number') return v.byteLength;                       // ArrayBuffer / view
      try { return JSON.stringify(v).length; } catch (e) { return 0; }
    }
    // Big DATA files modules fetched from a CDN (word lists, datasets) that
    // the service worker keeps in its bucket: re-downloadable, so clearable.
    // Code (js/wasm/css/fonts) and the core's own precached assets are not.
    var DATA_HOSTS = /(^|\.)(jsdelivr\.net|unpkg\.com|huggingface\.co|githubusercontent\.com|cdnjs\.cloudflare\.com)$/;
    var CORE_ASSETS = /\/typo-js@|\/firebasejs\/|\/mp4box@|\/jszip\//;
    var CODE_EXT = /\.(m?js|cjs|wasm|css|woff2?|ttf|otf|map)$/i;
    var DATA_NAMES = [[/\/word-list@[^\/]+\/words\.txt$/, 'Anagram word list']];
    function moduleData(url, bytes) {
      if (!(bytes >= 262144)) return null;
      var m = /^https?:\/\/([^\/?#]+)(\/[^?#]*)?/.exec(url);
      if (!m || !DATA_HOSTS.test(m[1])) return null;
      var path = m[2] || '/';
      if (CORE_ASSETS.test(path) || CODE_EXT.test(path)) return null;
      for (var i = 0; i < DATA_NAMES.length; i++) if (DATA_NAMES[i][0].test(path)) return { label: DATA_NAMES[i][1] };
      var parts = path.split('/').filter(Boolean);
      return { label: parts.length ? decodeURIComponentSafe(parts[parts.length - 1]) : m[1] };
    }

    function relDays(ms, now) {
      if (!ms) return '';
      var d = Math.floor(((now || Date.now()) - ms) / 86400000);
      if (d <= 0) return 'today';
      if (d === 1) return 'yesterday';
      if (d < 60) return d + 'd ago';
      if (d < 730) return Math.round(d / 30) + 'mo ago';
      return Math.round(d / 365) + 'y ago';
    }

    // ---- capacity bars: how full, in color AND in words ----------------------
    // Under 60% calm, 60–85% amber, over 85% red.
    var WARN_PCT = 60, FULL_PCT = 85;
    function level(pct) {
      pct = +pct || 0;
      return pct > FULL_PCT ? 'full' : pct >= WARN_PCT ? 'warn' : 'ok';
    }
    function pctLabel(pct) {
      pct = +pct || 0;
      if (pct <= 0) return '0%';
      if (pct < 1) return '<1%';
      if (pct > 99 && pct < 100) return '99%';
      return Math.round(pct) + '%';
    }
    function fullness(used, cap) {
      used = Math.max(0, +used || 0); cap = +cap || 0;
      if (!(cap > 0)) return null;
      var pct = (used / cap) * 100, lv = level(pct);
      return {
        pct: pct, width: Math.min(100, pct), level: lv, label: pctLabel(Math.min(100, pct)),  // the cap is an estimate: past it reads "100%", not "120%"
        word: pct >= 99 ? 'full' : lv === 'full' ? 'nearly full' : lv === 'warn' ? 'filling up' : 'plenty of room',
      };
    }
    function fmtTrim(n) { return fmt(n).replace(/\.0+ /, ' '); }
    function unitOf(s) { var m = / ([KMG]B)$/.exec(s); return m ? m[1] : ''; }
    // "4.1 of ~5 MB": a unit both sides share is said once.
    function fmtOf(used, cap, capText) {
      var u = fmt(used), c = capText || fmtTrim(cap), uu = unitOf(u);
      return (uu && uu === unitOf(c) ? u.slice(0, -uu.length - 1) : u) + ' of ' + c;
    }
    // "Documents bucket 4.1 of ~5 MB — nearly full"
    function capLine(name, used, cap, capText) {
      var f = fullness(used, cap);
      return f ? name + ' ' + fmtOf(used, cap, capText) + ' \u2014 ' + f.word : name;
    }

    // ---- bar segments ---------------------------------------------------------
    // [{id, bytes}] → [{id, bytes, share, pct}] for the non-empty parts: share is
    // the true percentage, pct the drawn width (sums to 100). A part too small
    // to see is drawn at minPct, taken proportionally from the bigger ones.
    function segments(parts, minPct) {
      minPct = minPct == null ? 1.5 : +minPct;
      var list = [], total = 0;
      (parts || []).forEach(function (p) {
        var b = p ? +p.bytes || 0 : 0;
        if (b > 0) { list.push({ id: p.id, bytes: b }); total += b; }
      });
      if (!total) return [];
      var small = 0, bigRaw = 0;
      list.forEach(function (p) {
        p.share = (p.bytes / total) * 100;
        if (p.share < minPct) small += minPct; else bigRaw += p.share;
      });
      if (small >= 100 || !bigRaw) {
        list.forEach(function (p) { p.pct = 100 / list.length; });
        return list;
      }
      var k = (100 - small) / bigRaw;
      list.forEach(function (p) { p.pct = p.share < minPct ? minPct : p.share * k; });
      return list;
    }

    // ---- rooms grouped by workspace -------------------------------------------
    // rooms: [{name, textBytes, snapBytes, imgBytes}], workspaces: [{id, name,
    // color}], idsOf(name) → workspace ids. A room in several workspaces counts
    // in each; rooms in none go to a "No workspace" group. Groups and their
    // rooms are sorted by size (largest first).
    function roomBytes(r) { return (+r.textBytes || 0) + (+r.snapBytes || 0) + (+r.imgBytes || 0); }
    function bySize(a, b) {
      return roomBytes(b) - roomBytes(a) || String(a.name).localeCompare(String(b.name));
    }
    function groupRooms(rooms, workspaces, idsOf) {
      var byId = {}, order = [], multi = 0;
      var none = { id: '', name: 'No workspace', color: 'neutral', none: true, rooms: [] };
      (workspaces || []).forEach(function (w) {
        if (!w || !w.id || byId[w.id]) return;
        byId[w.id] = { id: String(w.id), name: w.name || 'Untitled', color: w.color || 'neutral', none: false, rooms: [] };
        order.push(byId[w.id]);
      });
      (rooms || []).forEach(function (r) {
        var ids = [];
        try { ids = (idsOf ? idsOf(r.name) : []) || []; } catch (e) { ids = []; }
        ids = ids.filter(function (id, i) { return byId[id] && ids.indexOf(id) === i; });
        if (ids.length > 1) multi++;
        if (!ids.length) none.rooms.push(r);
        ids.forEach(function (id) { byId[id].rooms.push(r); });
      });
      var groups = order.concat(none.rooms.length ? [none] : []);
      groups.forEach(function (g) {
        g.text = 0; g.snap = 0; g.img = 0;
        g.rooms.sort(bySize);
        g.rooms.forEach(function (r) { g.text += +r.textBytes || 0; g.snap += +r.snapBytes || 0; g.img += +r.imgBytes || 0; });
        g.bytes = g.text + g.snap + g.img;
        g.count = g.rooms.length;
      });
      groups.sort(function (a, b) {
        return b.bytes - a.bytes || b.count - a.count || (a.none ? 1 : 0) - (b.none ? 1 : 0) || String(a.name).localeCompare(String(b.name));
      });
      return { groups: groups, multi: multi };
    }

    // ---- offline widgets (Cade.offline.scan() modules) --------------------------
    // The badge says one thing: is it on this device? Whether it stays there is
    // what the "Keep" switch next to it shows.
    var OFF_BADGE = { app: ['Part of the app', 'neutral'], full: ['Saved', 'teal'], partial: ['Partly saved', 'caut'], none: ['Not saved', 'none'] };
    function isWidget(m) { return !!m && (!m.type || m.type === 'widget'); }
    function offCached(m) { return !!m && (m.state === 'full' || m.state === 'partial'); }
    function offKept(m) { return !!m && (m.keep === 'always' || m.keep === 'pinned' || m.keep === 'all'); }
    // Bytes clearing it would free: the core's `freeable` (its own files that
    // nothing kept or cached still needs), else its own bytes less any
    // shared byte count.
    function offOwnBytes(m) {
      if (typeof m.freeable === 'number' && isFinite(m.freeable)) return Math.max(0, m.freeable);
      var b = +m.bytes || 0;
      return typeof m.shared === 'number' ? Math.max(0, b - m.shared) : b;
    }
    function offBadge(m) {
      if (!m) return null;
      var k = m.state === 'partial' ? 'partial' : m.state !== 'full' ? 'none' : m.keep === 'app' ? 'app' : 'full';
      return { key: k, label: OFF_BADGE[k][0], fam: OFF_BADGE[k][1] };
    }
    // The argument for Cade.offline.keep(id, ·) when the "Keep" switch turns
    // on/off: a widget that is kept by itself (flagged in the manifest, or all
    // are) goes back to that (null) when turned on and stores an override (false)
    // when turned off; any other is pinned (true) or goes back to the default (null).
    function keepArg(m, on) {
      var flagged = !!(m && m.flagged);
      return on ? (flagged ? null : true) : (flagged ? false : null);
    }
    // A widget's icon as markup: a character, or a small drawing (SVG) from the manifest.
    function iconHtml(icon) {
      var t = String(icon || '').trim();
      if (/^<svg[\s>]/i.test(t)) return t;
      return (t || '\u25a2').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    // The line under "Keep all widgets": what is really here.
    function allLine(s) {
      var n = s.saveIds.length;
      if (!n) return s.all || !s.clearIds.length ? 'All ' + s.total + ' are on this device' : 'All ' + s.total + ' are on this device for now';
      return (s.total - n) + ' of ' + s.total + ' are on this device';
    }
    function offMatch(m, q) {
      q = String(q || '').trim().toLowerCase();
      if (!q) return true;
      var hay = (String(m.name || '') + ' ' + String(m.id || '')).toLowerCase();
      return q.split(/\s+/).every(function (t) { return hay.indexOf(t) !== -1; });
    }
    // The widget list: cached (or kept) widgets by default, every widget with
    // `all`; filtered by `q`; largest first. Add-ons (plugins, script packs)
    // are part of the app and summed up separately.
    function offRows(mods, opts) {
      opts = opts || {};
      return (mods || []).filter(function (m) {
        return m && m.id && isWidget(m) && (opts.all || offCached(m) || offKept(m) || m.keep === 'app') && offMatch(m, opts.q);
      }).sort(function (a, b) {
        return (+b.bytes || 0) - (+a.bytes || 0) || (offCached(b) ? 1 : 0) - (offCached(a) ? 1 : 0) ||
          String(a.name || a.id).localeCompare(String(b.name || b.id));
      });
    }
    function offSummary(off) {
      var s = { cached: 0, widgets: 0, total: 0, kept: 0, partial: 0, bytes: 0, addons: 0, addonBytes: 0,
        appBytes: 0, opaque: 0, free: 0, clearIds: [], saveIds: [], all: false, left: [] };
      if (!off) return s;
      s.all = !!off.all;
      (off.modules || []).forEach(function (m) {
        if (!m || !m.id) return;
        if (!isWidget(m)) {                       // plugins, script packs, config: part of the app
          if (offCached(m)) { s.addons++; s.addonBytes += +m.bytes || 0; }
          return;
        }
        s.total++;
        if (offCached(m)) { s.cached++; s.widgets++; s.bytes += +m.bytes || 0; }
        if (offKept(m)) s.kept++;
        if (m.state === 'partial') s.partial++;
        if (m.keep == null && (offCached(m) || +m.files > 0)) { s.clearIds.push(m.id); s.free += offOwnBytes(m); }
        if (m.state !== 'full') { s.saveIds.push(m.id); if (offKept(m)) s.left.push(m.id); }
      });
      // Everything else in the app caches: core files, add-ons, libraries, fonts.
      s.appBytes = Math.max(0, (+off.total || 0) - s.bytes);
      s.opaque = (off.other && +off.other.opaque) || 0;
      return s;
    }

    return {
      IDB_FB: IDB_FB, HD_BUCKET: HD_BUCKET, fmt: fmt, classifyKey: classifyKey, bucketKind: bucketKind, appBuckets: appBuckets,
      knownSize: knownSize, voiceId: voiceId, voiceLabel: voiceLabel, shortUrl: shortUrl, hashesIn: hashesIn, refsIndex: refsIndex,
      snapItems: snapItems, snapPlan: snapPlan, pruneSnaps: pruneSnaps, imageCandidates: imageCandidates,
      fileMeta: fileMeta, valueSize: valueSize, relDays: relDays, moduleData: moduleData,
      level: level, pctLabel: pctLabel, fullness: fullness, fmtTrim: fmtTrim, fmtOf: fmtOf, capLine: capLine,
      segments: segments, groupRooms: groupRooms, roomBytes: roomBytes,
      isWidget: isWidget, offCached: offCached, offKept: offKept, offOwnBytes: offOwnBytes, offBadge: offBadge, allLine: allLine, keepArg: keepArg,
      iconHtml: iconHtml, offMatch: offMatch, offRows: offRows, offSummary: offSummary,
    };
  })();

  if (typeof window === 'undefined') {           // node: expose the helpers to storage.test.js
    if (typeof module === 'object' && module && module.exports) module.exports = Logic;
    return;
  }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('storage.css');

  var PANEL_ID = 'storage-insights-panel';
  var PREFS_KEY = 'cade-storage-insights-prefs';
  var LS_CAP = 5 * 1024 * 1024;                 // the ~5 MB localStorage bucket (same figure the core uses)
  var SNAP_DAYS = [7, 30, 90, 180, 365];
  var SLICE_MS = 12;
  var ROOMS_SHOWN = 25, WIDGETS_SHOWN = 60;
  var ABORT = { abort: true };
  // Category order = stacked-bar order = legend order. Colors are a validated
  // categorical palette (storage.css), Settings is the neutral catch-all.
  var CATS = [
    { id: 'docs', label: 'Documents', note: 'room text kept for offline use', tab: 'rooms' },
    { id: 'snaps', label: 'Snapshots', note: 'version history, this device only', tab: 'rooms' },
    { id: 'files', label: 'Images & files', note: 'attachments and drawings', tab: 'rooms' },
    { id: 'widgets', label: 'Offline widgets', note: 'widgets saved for offline use', tab: 'widgets', off: true },
    { id: 'app', label: 'App core', note: 'app code, fonts, libraries', tab: 'widgets' },
    { id: 'hd', label: 'HD voices', note: 'Read Aloud neural voices', tab: 'clean' },
    { id: 'cache', label: 'Other caches', note: 'module data, other apps on this site', tab: 'clean' },
    { id: 'settings', label: 'Settings & app data', note: 'preferences, workspaces, module state', tab: 'clean' },
  ];
  var TABS = [['overview', 'Overview'], ['rooms', 'Rooms'], ['widgets', 'Widgets'], ['clean', 'Clean up']];
  // Module data that is a pure cache (re-fetched on demand). Keyed by the
  // idbStore key prefix the module uses.
  var MODULE_CACHES = [
    { prefix: 'dict:', label: 'Dictionary lookups', note: 'words looked up in the Dictionary widget \u2014 fetched again when needed' },
  ];

  var prefs = { tab: 'overview', snapDays: 30, details: false, offAll: false };
  var panelEl = null, lastYield = 0, renderTimer = 0, GEN = 0;   // GEN never resets, so a scan from a closed panel can't revive
  var offUnsub = null, offTimer = 0, qTimer = 0;
  var S = fresh();

  function fresh() {
    return {
      gen: 0, busy: false, step: '', est: null, persisted: null, persistApi: false,
      ls: null, rooms: null, snaps: null, idb: null, caches: null, dbs: undefined,
      refs: null, server: null, serverErr: '', confirm: null, working: '',
      // offline widgets (Cade.offline)
      off: null, offErr: '', offSeq: 0, offLoading: false, offBusy: {}, offWorking: '', dl: null, cacheSeq: 0,
      // view state for this open panel
      ui: { openWs: {}, wsTouched: false, openRoom: '', wsMore: {}, q: '', offMore: false },
    };
  }

  // ---- utils -------------------------------------------------------------------
  var fmt = Logic.fmt;
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function toast(msg, type, ms) { try { Cade.showToast(msg, type || 'info', ms || 2200); } catch (e) {} }
  function now() { return Date.now(); }
  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function alive(gen) { return !!panelEl && gen === S.gen; }
  // Yield to the browser every ~12 ms of work; abort when the panel closed or
  // a newer scan started.
  function slice(gen) {
    if (!alive(gen)) return Promise.reject(ABORT);
    if (now() - lastYield < SLICE_MS) return Promise.resolve();
    return tick().then(function () { lastYield = now(); if (!alive(gen)) throw ABORT; });
  }
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || '{}') || {};
      if (SNAP_DAYS.indexOf(+p.snapDays) !== -1) prefs.snapDays = +p.snapDays;
      prefs.details = !!p.details;
      prefs.offAll = !!p.offAll;
      if (TABS.some(function (t) { return t[0] === p.tab; })) prefs.tab = p.tab;
    } catch (e) {}
  }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }
  function rooms() { return Cade.roomsApi || null; }
  function offApi() { var o = Cade.offline; return o && typeof o.scan === 'function' ? o : null; }
  function setting(k) { try { return Cade.Settings ? Cade.Settings.get(k) : undefined; } catch (e) { return undefined; } }
  function syncConfigured() { return !!(Cade.store.get('cade-firebase-url') && Cade.store.get('cade-sync-key')); }
  function pendingSet() {
    var out = { i: {}, f: {} };
    [['cade-img-pending', 'i'], ['cade-file-pending', 'f']].forEach(function (p) {
      try { (JSON.parse(Cade.store.get(p[0]) || '[]') || []).forEach(function (h) { out[p[1]][String(h)] = true; }); } catch (e) {}
    });
    return out;
  }
  function soon() {
    if (renderTimer) return;
    renderTimer = setTimeout(function () { renderTimer = 0; render(); }, 220);
  }
  function roomLabel(n) { return n === '__local__' ? '(no room)' : n; }

  // =========================================================================
  // Measuring
  // =========================================================================
  function scan() {
    var gen = S.gen = ++GEN;
    lastYield = now();
    S.busy = true; S.est = null; S.ls = null; S.rooms = null; S.snaps = null; S.idb = null; S.caches = null;
    S.dbs = undefined; S.refs = null; S.server = null; S.serverErr = '';
    scanOffline();
    render();
    var steps = [
      ['Checking quota\u2026', scanEstimate], ['Measuring documents\u2026', scanLocal], ['Reading snapshots\u2026', scanSnaps],
      ['Measuring images & files\u2026', scanIdb], ['Measuring offline caches\u2026', scanCaches], ['', scanDbs],
    ];
    var i = 0;
    function next() {
      if (!alive(gen)) return Promise.resolve();
      if (i >= steps.length) { S.busy = false; S.step = ''; render(); return Promise.resolve(); }
      var st = steps[i++];
      S.step = st[0];
      soon();
      return Promise.resolve().then(function () { return st[1](gen); }).then(function () { soon(); return next(); }, function (e) {
        if (e === ABORT) return;
        try { console.warn('[storage] ' + st[0], e); } catch (x) {}
        soon();
        return next();
      });
    }
    return next();
  }

  function scanEstimate() {
    var ns = navigator.storage, jobs = [];
    S.persistApi = !!(ns && ns.persist);
    if (ns && ns.estimate) jobs.push(ns.estimate().then(function (e) { S.est = e || null; }, function () {}));
    if (ns && ns.persisted) jobs.push(ns.persisted().then(function (p) { S.persisted = !!p; }, function () {}));
    return Promise.all(jobs);
  }

  // localStorage: every logical key sized chunk-aware by the core store.
  function scanLocal(gen) {
    var st = Cade.store, keys = [];
    try { keys = st.keys(); } catch (e) {}
    var ls = { ok: st.ok !== false, total: 0, debris: 0, cats: { docs: 0, snaps: 0, files: 0, settings: 0 }, top: [], fbKeys: {}, snapKeys: [] };
    var byRoom = {}, k = 0;
    function room(name) {
      return byRoom[name] || (byRoom[name] = { name: name, text: 0, base: 0, ver: 0, snap: 0, other: 0, snapCount: 0, refsKey: false });
    }
    function loop() {
      return slice(gen).then(function () {
        var end = Math.min(keys.length, k + 120);
        for (; k < end; k++) {
          var key = keys[k], b = 0;
          try { b = st.sizeOf(key); } catch (e) {}
          var c = Logic.classifyKey(key);
          if (c.fb != null) ls.fbKeys[c.fb] = true;
          if (c.room && c.part === 'other' && key.indexOf('cade-room-refs:') === 0) room(c.room).refsKey = true;
          if (c.room && c.part === 'snap' && b) ls.snapKeys.push(key);
          if (!b) continue;                                   // memory-only: none of the quota
          ls.cats[c.cat] += b;
          if (c.room) room(c.room)[c.part] += b;
          else if (c.cat === 'settings') ls.top.push({ key: key, bytes: b });
        }
        if (k < keys.length) return loop();
      });
    }
    return loop().then(function () {
      try { ls.total = typeof st.rawBytes === 'function' ? st.rawBytes() : 0; } catch (e) {}
      if (!ls.total) ls.total = ls.cats.docs + ls.cats.snaps + ls.cats.files + ls.cats.settings;
      try { ls.debris = typeof st.sweepOrphanChunks === 'function' ? st.sweepOrphanChunks(true) : 0; } catch (e) {}
      ls.top.sort(function (a, b) { return b.bytes - a.bytes; });
      ls.top = ls.top.slice(0, 8);
      S.ls = ls;
      buildRooms(byRoom);
    });
  }

  function buildRooms(byRoom) {
    var api = rooms(), list = [], current = '', lastOpen = {};
    try { list = api ? api.list() : []; } catch (e) {}
    try { current = (api && api.activeRoom()) || ''; } catch (e) {}
    try { lastOpen = JSON.parse(Cade.store.get('cade-room-lastopen') || '{}') || {}; } catch (e) {}
    var all = !!setting('storage.syncOnlyAll'), names = {}, out = [];
    list.forEach(function (n) { names[n] = true; });
    Object.keys(byRoom).forEach(function (n) { names[n] = true; });
    if (current) names[current] = true;
    Object.keys(names).forEach(function (n) {
      var r = byRoom[n] || { name: n, text: 0, base: 0, ver: 0, snap: 0, other: 0, refsKey: false };
      var meta = {};
      try { meta = (api && api.meta(n)) || {}; } catch (e) {}
      r.inList = list.indexOf(n) !== -1 || n === '__local__';
      r.current = n === current;
      r.syncOnly = n !== '__local__' && (all || !!meta.nocache);
      try { r.archived = api && api.isArchived ? !!api.isArchived(n) : !!meta.archived; } catch (e) { r.archived = !!meta.archived; }
      try { r.pinned = api && api.isPinned ? !!api.isPinned(n) : !!meta.pinned; } catch (e) { r.pinned = !!meta.pinned; }
      r.local = (r.text + r.base) > 0;
      r.offloaded = n !== '__local__' && !r.local && !r.current;
      try { r.modified = api ? api.modifiedAt(n) : 0; } catch (e) { r.modified = 0; }
      r.opened = +lastOpen[n] || 0;
      r.img = { n: 0, bytes: 0 };
      r.total = r.text + r.base + r.ver + r.snap;
      out.push(r);
    });
    S.rooms = out;
  }

  // Snapshot stores: per-snapshot timestamps + serialized lengths (for exact
  // per-age plans) and the image refs they hold (those must stay).
  function scanSnaps(gen) {
    var keys = (S.ls && S.ls.snapKeys) || [], k = 0, out = [];
    var protect = { i: {}, f: {} };
    function loop() {
      return slice(gen).then(function () {
        if (k >= keys.length) return;
        var key = keys[k++], v = null, arr = null;
        try { v = Cade.store.get(key); arr = JSON.parse(v || '[]'); } catch (e) {}
        if (v && Array.isArray(arr) && arr.length) {
          out.push({ key: key, room: key.slice('cade-snap:'.length), valueLen: v.length, items: Logic.snapItems(arr) });
          arr.forEach(function (s) { if (s && s.c) Logic.hashesIn(s.c, protect); });
          var r = roomByName(key.slice('cade-snap:'.length));
          if (r) r.snapCount = arr.length;
        }
        return loop();
      });
    }
    return loop().then(function () {
      S.snaps = { stores: out };
      return collectRefs(gen, protect);
    });
  }
  function roomByName(n) {
    if (!S.rooms) return null;
    for (var i = 0; i < S.rooms.length; i++) if (S.rooms[i].name === n) return S.rooms[i];
    return null;
  }

  // Which image/file hashes are in use by text kept on this device (live doc,
  // room caches, sync bases, snapshots — `protect`), and which belong only to
  // rooms whose text lives on the server (their cade-room-refs index).
  function collectRefs(gen, protect) {
    var st = Cade.store, rs = S.rooms || [], k = 0, serverOnly = {}, perRoom = {}, current = '';
    try { Logic.hashesIn(Cade.editor.state.doc.toString(), protect); } catch (e) {}
    try { current = (rooms() && rooms().activeRoom()) || ''; } catch (e) {}
    function loop() {
      return slice(gen).then(function () {
        if (k >= rs.length) return;
        var r = rs[k++], own = { i: {}, f: {} }, local = false;
        // Re-checked now, not taken from the scan: a room opened since then
        // has its text back on this device and must protect its images.
        try { local = (st.sizeOf('cade-room-cache:' + r.name) + st.sizeOf('cade-room-synced:' + r.name)) > 0; } catch (e) { local = r.local; }
        if (local) {
          try { Logic.hashesIn(st.get('cade-room-cache:' + r.name), own); } catch (e) {}
          try { Logic.hashesIn(st.get('cade-room-synced:' + r.name), own); } catch (e) {}
          if (r.refsKey) { try { Logic.refsIndex(st.get('cade-room-refs:' + r.name), own); } catch (e) {} }
          merge(protect, own);
        } else if (r.refsKey) {
          try { Logic.refsIndex(st.get('cade-room-refs:' + r.name), own); } catch (e) {}
          if (r.name === current) merge(protect, own);
          else serverOnly[r.name] = own;
        }
        // The open room's live text (not yet flushed to its cache) counts too.
        if (r.name === current) { try { Logic.hashesIn(Cade.editor.state.doc.toString(), own); } catch (e) {} }
        perRoom[r.name] = own;
        return loop();
      });
    }
    return loop().then(function () { S.refs = { protect: protect, serverOnly: serverOnly, perRoom: perRoom }; });
  }
  function merge(into, from) {
    Object.keys(from.i).forEach(function (h) { into.i[h] = true; });
    Object.keys(from.f).forEach(function (h) { into.f[h] = true; });
  }

  // IndexedDB through the core's idbStore: every value read once (one at a
  // time, between time slices) just to learn its size.
  function scanIdb(gen) {
    var store = Cade.idbStore;
    var idb = { done: false, n: 0, scanned: 0, cats: { img: 0, file: 0, draw: 0, mod: 0, other: 0 }, items: [], mods: {} };
    S.idb = idb;
    if (!store || typeof store.keys !== 'function') { idb.done = true; idb.unsupported = true; return Promise.resolve(); }
    var fb = (S.ls && S.ls.fbKeys) || {};
    return store.keys().then(function (keys) {
      keys = (keys || []).filter(function (k) { return typeof k === 'string' && !fb[k]; });   // fallback keys were counted in localStorage
      idb.n = keys.length;
      var k = 0;
      function loop() {
        return slice(gen).then(function () {
          if (k >= keys.length) return;
          var key = keys[k++];
          return store.get(key).then(function (v) {
            if (!alive(gen)) throw ABORT;
            idb.scanned++;
            var bytes = Logic.valueSize(v), kind = 'other', hash = '', name = '', mod = null;
            if (key.indexOf('img:') === 0) { kind = 'img'; hash = key.slice(4); }
            else if (key.indexOf('file:') === 0) {
              kind = 'file'; hash = key.slice(5);
              if (typeof v === 'string') name = Logic.fileMeta(v.slice(0, 600)).name;
            } else if (key.indexOf('drawstrokes:') === 0) kind = 'draw';
            else {
              for (var m = 0; m < MODULE_CACHES.length; m++) if (key.indexOf(MODULE_CACHES[m].prefix) === 0) { mod = MODULE_CACHES[m]; break; }
              if (mod) kind = 'mod';
            }
            idb.cats[kind] += bytes;
            if (mod) {
              var e = idb.mods[mod.prefix] || (idb.mods[mod.prefix] = { def: mod, n: 0, bytes: 0, keys: [] });
              e.n++; e.bytes += bytes; e.keys.push(key);
            }
            idb.items.push({ key: key, kind: kind, hash: hash, bytes: bytes, name: name });
            if (idb.scanned % 25 === 0) soon();
          }, function () { idb.scanned++; }).then(loop);
        });
      }
      return loop();
    }).then(function () {
      idb.done = true;
      attributeImages();
    });
  }
  function attributeImages() {
    if (!S.idb || !S.refs || !S.rooms) return;
    var size = { i: {}, f: {} };
    S.idb.items.forEach(function (it) { if (it.kind === 'img') size.i[it.hash] = it.bytes; else if (it.kind === 'file') size.f[it.hash] = it.bytes; });
    S.rooms.forEach(function (r) {
      var own = S.refs.perRoom[r.name], n = 0, b = 0;
      if (!own) return;
      ['i', 'f'].forEach(function (k) {
        Object.keys(own[k]).forEach(function (h) { if (size[k][h] != null) { n++; b += size[k][h]; } });
      });
      r.img = { n: n, bytes: b };
    });
  }

  // Cache Storage: sizes from Content-Length, the known-size table, or (last
  // resort) the body blob. Opaque (no-cors) entries can't be measured by a page.
  // `quiet` re-measures in the background (after widgets were saved or
  // cleared) and swaps the result in only when it's complete.
  function scanCaches(gen, quiet) {
    var C = { done: false, supported: !!window.caches, buckets: [], pending: false, data: [] };
    var seq = ++S.cacheSeq;
    if (!quiet) S.caches = C;
    if (!window.caches || !caches.keys) { C.done = true; S.caches = C; return Promise.resolve(); }
    var regP = Promise.resolve(null);
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) regP = navigator.serviceWorker.getRegistration().catch(function () { return null; });
    } catch (e) {}
    return regP.then(function (reg) {
      C.pending = !!(reg && (reg.installing || reg.waiting));
      return caches.keys();
    }).then(function (names) {
      var split = Logic.appBuckets(names, C.pending), b = 0;
      function nextBucket() {
        if (b >= names.length) return;
        var name = names[b++], kind = Logic.bucketKind(name);
        var B = { name: name, kind: kind, current: split.keep.indexOf(name) !== -1, n: 0, bytes: 0, opaque: 0, items: [], voices: {} };
        C.buckets.push(B);
        return caches.open(name).then(function (cache) {
          return cache.keys().then(function (reqs) {
            B.n = reqs.length;
            var r = 0;
            function loop() {
              return slice(gen).then(function () {
                if (r >= reqs.length) return;
                var req = reqs[r++];
                return cache.match(req).then(function (res) { return measure(req.url, res); }).then(function (m) {
                  if (!alive(gen)) throw ABORT;
                  if (m.opaque) B.opaque++;
                  B.bytes += m.bytes;
                  B.items.push({ url: req.url, bytes: m.bytes, opaque: !!m.opaque, est: !!m.est });
                  var md = kind === 'app' && B.current && !m.opaque ? Logic.moduleData(req.url, m.bytes) : null;
                  if (md) C.data.push({ bucket: name, url: req.url, bytes: m.bytes, label: md.label });
                  if (kind === 'hd') {
                    var v = Logic.voiceId(req.url);
                    if (v) {
                      var e = B.voices[v.id] || (B.voices[v.id] = { id: v.id, bytes: 0, urls: [], model: false });
                      e.bytes += m.bytes; e.urls.push(req.url); if (v.model) e.model = true;
                    }
                  }
                  if (!quiet && r % 20 === 0) soon();
                }, function (e) { if (e === ABORT) throw e; }).then(loop);
              });
            }
            return loop();
          });
        }).then(nextBucket, function (e) { if (e === ABORT) throw e; return nextBucket(); });
      }
      return nextBucket();
    }).then(function () {
      C.done = true;
      if (seq === S.cacheSeq) S.caches = C;
    });
  }
  function measure(url, res) {
    if (!res) return { bytes: 0 };
    if (res.type === 'opaque' || res.type === 'opaqueredirect') return { bytes: 0, opaque: true };
    // Content-Length is the WIRE size: for compressed responses (and CORS ones,
    // which hide Content-Encoding) the stored body is bigger, so read the
    // body's size unless it's huge or one of the known pinned assets.
    var cl = parseInt(res.headers.get('content-length'), 10), enc = res.headers.get('content-encoding');
    if (cl > 0 && res.type === 'basic' && (!enc || enc === 'identity')) return { bytes: cl };
    var known = Logic.knownSize(url);
    if (known) return { bytes: known, est: true };
    if (cl > 20 * 1048576) return { bytes: cl, est: true };
    return res.blob().then(function (b) { return { bytes: b.size }; }, function () { return { bytes: cl > 0 ? cl : 0, est: cl > 0 }; });
  }
  // Re-measure the caches in the background (no spinners) when they changed
  // under us; a full scan in progress will pick the change up by itself.
  function refreshCaches() {
    if (!panelEl || S.busy || !S.caches || !S.caches.done) return;
    scanCaches(S.gen, true).then(function () { soon(); }, function () {});
  }

  function scanDbs() {
    if (!window.indexedDB || typeof indexedDB.databases !== 'function') { S.dbs = null; return Promise.resolve(); }
    return indexedDB.databases().then(function (list) {
      S.dbs = (list || []).map(function (d) { return d && d.name; }).filter(Boolean);
    }, function () { S.dbs = null; });
  }

  // Offline widgets: the core's own accounting of the current app cache.
  function scanOffline() {
    var api = offApi();
    if (!api) return Promise.resolve();
    var seq = ++S.offSeq;
    S.offLoading = true;
    return Promise.resolve().then(function () { return api.scan(); }).then(function (r) {
      if (!panelEl || seq !== S.offSeq) return;
      S.off = r && typeof r === 'object' ? r : null;
      S.offErr = '';
      S.offLoading = false;
      soon();
    }, function (e) {
      if (!panelEl || seq !== S.offSeq) return;
      S.offErr = (e && e.message) || 'Couldn\u2019t read the offline cache.';
      S.offLoading = false;
      soon();
    });
  }
  function onOfflineChange() {
    if (!panelEl) return;
    clearTimeout(offTimer);
    offTimer = setTimeout(function () {
      offTimer = 0;
      if (!panelEl) return;
      scanOffline();
    }, 350);
  }
  function offMod(id) {
    var mods = (S.off && S.off.modules) || [];
    for (var i = 0; i < mods.length; i++) if (mods[i] && mods[i].id === id) return mods[i];
    return null;
  }

  // =========================================================================
  // Derived numbers
  // =========================================================================
  function cats() {
    var api = !!offApi();
    return CATS.filter(function (c) { return api || !c.off; }).map(function (c) {
      return !api && c.id === 'app' ? { id: 'app', label: 'Offline app', note: 'app code, widgets, fonts, libraries', tab: 'clean' } : c;
    });
  }
  function catSizes() {
    var c = { docs: null, snaps: null, files: null, widgets: null, app: null, hd: null, cache: null, settings: null };
    if (S.ls) { c.docs = S.ls.cats.docs; c.snaps = S.ls.cats.snaps; c.settings = S.ls.cats.settings; }
    if (S.ls && S.idb && S.idb.done) {
      c.files = S.ls.cats.files + S.idb.cats.img + S.idb.cats.file + S.idb.cats.draw;
    }
    var appAll = 0, oldApp = 0;
    if (S.caches && S.caches.done) {
      c.hd = 0; c.cache = 0;
      S.caches.buckets.forEach(function (B) {
        if (B.kind === 'app') { appAll += B.bytes; if (!B.current) oldApp += B.bytes; }
        else c[B.kind === 'hd' ? 'hd' : 'cache'] += B.bytes;
      });
    }
    // The core's own accounting of the app caches says which part is widgets;
    // the rest (core files, add-ons, libraries, fonts) plus any old app
    // versions is "App core". Without it, the whole app cache is one slice.
    if (offApi() && S.off && S.off.supported !== false) {
      var os = Logic.offSummary(S.off);
      c.widgets = os.bytes;
      c.app = os.appBytes + oldApp;
    } else if (S.caches && S.caches.done) {
      c.app = appAll;
      if (offApi() && (S.off || S.offErr)) c.widgets = 0;
    }
    if (S.idb && S.idb.done && c.cache != null) c.cache += S.idb.cats.mod + S.idb.cats.other;
    else if (S.idb && S.idb.done && !(S.caches && S.caches.supported)) c.cache = S.idb.cats.mod + S.idb.cats.other;
    return c;
  }

  function snapPlanAll(days) {
    if (!S.snaps) return null;
    var cutoff = now() - days * 86400000, out = { removed: 0, freed: 0, rooms: [] };
    S.snaps.stores.forEach(function (s) {
      var p = Logic.snapPlan(s.items, s.valueLen, cutoff);
      if (!p.removed) return;
      out.removed += p.removed; out.freed += p.freed; out.rooms.push(s.room);
    });
    return out;
  }

  function imagePlan() {
    if (!S.idb || !S.idb.done || !S.refs) return null;
    return Logic.imageCandidates(S.idb.items, S.refs.protect, S.refs.serverOnly, pendingSet(), null);
  }

  function modPlan() {
    if (!S.idb || !S.idb.done || !S.caches || !S.caches.done) return null;
    var idb = Object.keys(S.idb.mods).map(function (k) { return S.idb.mods[k]; }), data = S.caches.data || [], b = 0;
    idb.forEach(function (m) { b += m.bytes; });
    data.forEach(function (d) { b += d.bytes; });
    return { idb: idb, data: data, bytes: b };
  }
  function hdBucket() {
    if (!S.caches) return null;
    for (var i = 0; i < S.caches.buckets.length; i++) if (S.caches.buckets[i].kind === 'hd') return S.caches.buckets[i];
    return null;
  }
  function oldAppBuckets() {
    if (!S.caches || !S.caches.done) return null;
    return S.caches.buckets.filter(function (B) { return B.kind === 'app' && !B.current; });
  }
  function offSum() { return S.off ? Logic.offSummary(S.off) : null; }
  // What the one-tap cleanups could free right now (for the overview's hint).
  function freeable() {
    var b = 0, any = false;
    if (S.ls && S.ls.debris) { b += S.ls.debris; any = true; }
    var sp = snapPlanAll(prefs.snapDays);
    if (sp && sp.freed) { b += sp.freed; any = true; }
    var old = oldAppBuckets();
    (old || []).forEach(function (B) { b += B.bytes; any = true; });
    var md = modPlan();
    if (md && md.bytes) { b += md.bytes; any = true; }
    var os = offSum();
    if (os && os.free && !(S.off && S.off.updating)) { b += os.free; any = true; }
    return any ? b : 0;
  }
  // Rooms as the grouping logic wants them.
  function roomRows() {
    return (S.rooms || []).map(function (r) {
      return { name: r.name, textBytes: r.text + r.base + r.ver, snapBytes: r.snap, imgBytes: r.img.bytes, r: r };
    });
  }

  // =========================================================================
  // Rendering helpers
  // =========================================================================
  var SVG = {
    search: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg>',
    chev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',
    lock: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>',
    info: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 7.2v3.6M8 5.2v.1"/></svg>',
    arrow: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4"/></svg>',
    open: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 3h4v4M13 3 7.5 8.5M12 9.5V12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2.5"/></svg>',
  };
  function spin(label) { return '<span class="si-spin" aria-hidden="true"></span>' + (label ? '<span class="si-wait">' + esc(label) + '</span>' : ''); }
  function sizeOrSpin(n) { return n == null ? (S.busy ? '<span class="si-skel si-skel-v"></span>' : '<span class="si-dash">\u2013</span>') : esc(fmt(n)); }
  // Still measuring → spinner; measuring finished without an answer → say so.
  function pend() { return S.busy ? spin('measuring') : 'Couldn\u2019t be measured in this browser.'; }
  function dash(n) { return n > 0 ? esc(fmt(n)) : '<span class="si-dash">\u2013</span>'; }
  function micro(t, extra) { return '<span class="si-micro"' + (extra || '') + '>' + t + '</span>'; }
  function cardHead(title, right) {
    return '<div class="si-card-h"><h3 class="si-micro">' + title + '</h3>' + (right ? '<span class="si-card-h-r">' + right + '</span>' : '') + '</div>';
  }
  function skelRows(n) {
    var h = '';
    for (var i = 0; i < n; i++) h += '<div class="si-skel-row"><span class="si-skel" style="width:' + (62 - i * 9) + '%"></span><span class="si-skel si-skel-v"></span></div>';
    return h;
  }
  // A proportional split bar: total length = scale (0..1) of the track,
  // split into text / snapshots / images (category colors).
  function splitBar(parts, scale, label) {
    var segs = Logic.segments(parts, 4), total = 0;
    parts.forEach(function (p) { total += p.bytes || 0; });
    var inner = segs.map(function (s) { return '<i class="si-c-' + s.id + '" style="width:' + s.pct.toFixed(2) + '%"></i>'; }).join('');
    var w = total > 0 ? Math.max(1.2, Math.min(1, scale) * 100) : 0;
    return '<span class="si-split"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + '>' +
      '<span class="si-split-in" style="width:' + w.toFixed(2) + '%">' + inner + '</span></span>';
  }
  function partsLabel(t, s, i) {
    var out = [];
    if (t) out.push('text ' + fmt(t));
    if (s) out.push('snapshots ' + fmt(s));
    if (i) out.push('images & files ' + fmt(i));
    return out.join(', ');
  }

  // A capacity meter: fill colored by fullness, threshold ticks at 60/85%,
  // the state said in words.
  function capMeter(o) {
    var f = Logic.fullness(o.used, o.cap);
    if (!f) return '';
    var line = Logic.capLine(o.name, o.used, o.cap, o.capText);
    return '<div class="si-cap si-lv-' + f.level + '">' +
      '<div class="si-cap-top"><span class="si-cap-name">' + esc(o.name) + (o.sub ? ' <span class="si-faint">' + esc(o.sub) + '</span>' : '') + '</span>' +
      '<span class="si-cap-amt"><b>' + esc(Logic.fmtOf(o.used, o.cap, o.capText)) + '</b> \u00b7 ' + esc(f.label) + '</span></div>' +
      '<div class="si-meter" role="img" aria-label="' + esc(line + ' (' + f.label + ')') + '"><i style="width:' + Math.max(f.width, o.used > 0 ? 0.8 : 0).toFixed(2) + '%"></i>' +
      '<b class="si-tick" style="left:60%"></b><b class="si-tick" style="left:85%"></b></div>' +
      '<div class="si-cap-state"><span class="si-state">' + esc(f.word.charAt(0).toUpperCase() + f.word.slice(1)) + '</span>' +
      (o.after ? '<span class="si-cap-after">' + o.after + '</span>' : '') + '</div>' +
      (o.note ? '<div class="si-note">' + o.note + '</div>' : '') + '</div>';
  }

  // =========================================================================
  // Overview
  // =========================================================================
  function heroHtml(cs) {
    var list = cats(), measured = 0, known = true, parts = [];
    list.forEach(function (c) {
      if (cs[c.id] == null) known = false; else measured += cs[c.id];
      parts.push({ id: c.id, bytes: cs[c.id] || 0 });
    });
    var segs = Logic.segments(parts, 1.2);
    var aria = 'Storage by category: ' + list.filter(function (c) { return cs[c.id]; }).map(function (c) { return c.label + ' ' + fmt(cs[c.id]); }).join(', ');
    var h = '<section class="si-card si-hero">' + cardHead('On this device');
    h += '<div class="si-hero-row"><span class="si-hero-n">' + (known ? esc(fmt(measured)) : measured ? '\u2265\u2009' + esc(fmt(measured)) : '<span class="si-skel si-skel-hero"></span>') + '</span>';
    var sub = [];
    if (S.rooms) sub.push(plural(S.rooms.filter(function (r) { return r.inList && r.name !== '__local__'; }).length, 'room'));
    var os = offSum();
    if (os && S.off && S.off.supported !== false) sub.push(plural(os.widgets, 'widget') + ' saved offline');
    h += '<span class="si-hero-sub">' + esc(sub.join(' \u00b7 ')) + '</span></div>';
    h += '<div class="si-stack' + (segs.length ? '' : ' si-skel') + '" role="img" aria-label="' + esc(aria) + '">' + segs.map(function (s) {
      var c = list.filter(function (x) { return x.id === s.id; })[0];
      return '<i class="si-c-' + s.id + '" style="width:' + s.pct.toFixed(2) + '%" title="' + esc(c.label + ': ' + fmt(s.bytes) + ' (' + Logic.pctLabel(s.share) + ')') + '"></i>';
    }).join('') + '</div>';
    h += '<div class="si-legend">' + list.map(function (c) {
      var v = cs[c.id], share = v && measured ? Logic.pctLabel((v / measured) * 100) : '';
      var val = v === 0 ? '<span class="si-dash">\u2013</span>' : sizeOrSpin(v);
      return '<button type="button" class="si-leg ix" data-act="goto" data-tab="' + c.tab + '" title="' + esc(c.label + (share ? ' (' + share + ')' : '') + ' \u2014 ' + c.note) + '">' +
        '<span class="si-sw si-c-' + c.id + '" aria-hidden="true"></span><span class="si-leg-name">' + esc(c.label) + '</span>' +
        '<span class="si-leg-v">' + val + '<span class="si-leg-pct">' + esc(share) + '</span></span></button>';
    }).join('') + '</div>';
    if (S.est && S.est.usage && !S.busy && cs.app != null) {
      var browserSide = (cs.files || 0) - ((S.ls && S.ls.cats.files) || 0) + (cs.app || 0) + (cs.widgets || 0) + (cs.hd || 0) + (cs.cache || 0);
      var gap = S.est.usage - browserSide;
      if (gap > 5 * 1048576) {
        h += '<div class="si-note">The browser reports ' + esc(fmt(gap)) + ' more than the items measured here: database overhead and ' +
          'cross-site library responses whose size the browser hides (Chrome counts each one as several MB).</div>';
      }
    }
    var fr = S.busy ? 0 : freeable();
    if (fr > 0) {
      h += '<button type="button" class="si-hint ix" data-act="goto" data-tab="clean"><span>Up to <b>' + esc(fmt(fr)) + '</b> could be freed</span>' +
        '<span class="si-hint-go">Clean up' + SVG.arrow + '</span></button>';
    }
    return h + '</section>';
  }

  function capacityHtml() {
    var h = '<section class="si-card">' + cardHead('Capacity');
    var any = false;
    if (S.ls) {
      any = true;
      var c = S.ls.cats, f = Logic.fullness(S.ls.total, LS_CAP);
      var bits = [['docs', 'Documents', c.docs], ['snaps', 'Snapshots', c.snaps], ['settings', 'Settings', c.settings], ['files', 'Image fallbacks', c.files]]
        .filter(function (b) { return b[2] > 0; })
        .map(function (b) { return '<span class="si-bit"><span class="si-sw si-c-' + b[0] + '" aria-hidden="true"></span>' + esc(b[1]) + ' <b>' + esc(fmt(b[2])) + '</b></span>'; }).join('');
      h += capMeter({
        name: 'Documents bucket', sub: 'localStorage', used: S.ls.total, cap: LS_CAP, capText: '~5 MB',
        after: f && f.level !== 'ok' ? '<button type="button" class="si-link ix" data-act="goto" data-tab="clean">Free space' + SVG.arrow + '</button>' : '',
        note: (bits ? '<div class="si-bits">' + bits + '</div>' : '') +
          'Room text, snapshots and settings share this small, separate bucket. It\u2019s the one that fills up.' +
          (S.ls.ok ? '' : ' <b class="si-warn">localStorage is unavailable, so changes are kept in memory only.</b>'),
      });
    } else if (S.busy) {
      any = true;
      h += '<div class="si-cap">' + skelRows(1) + '</div>';
    }
    if (S.est && S.est.quota) {
      any = true;
      h += capMeter({
        name: 'Browser storage', used: S.est.usage || 0, cap: S.est.quota,
        note: 'Images, files, offline widgets and voices count here. The browser sets this limit.',
      });
    } else if (S.est === null && !S.busy) {
      h += '<div class="si-note">This browser doesn\u2019t report its storage quota.</div>';
    }
    if (!any && !S.busy) h += '<div class="si-note">Nothing to measure in this browser.</div>';
    if (S.persisted != null || S.persistApi) {
      h += '<div class="si-persist">' + (S.persisted
        ? '<span class="si-chip" data-fam="teal" title="The browser won\u2019t clear this app\u2019s data to make room for other sites">\u2713 Persistent storage</span>' +
          '<span class="si-faint">The browser won\u2019t clear it to make room.</span>'
        : '<span class="si-chip" data-fam="plain" title="Under storage pressure the browser may clear this site\u2019s data (unsynced work could be lost)">Best-effort storage</span>' +
          (S.persistApi ? '<button type="button" class="si-btn si-btn-sm ix" data-act="persist">Make persistent</button>' : '')) + '</div>';
    }
    return h + '</section>';
  }

  // ---- largest stored items ---------------------------------------------------------
  function itemsHtml() {
    var h = '<section class="si-card">' + cardHead('Largest stored items'), items = [];
    var owner = {};
    if (S.refs) {
      Object.keys(S.refs.perRoom).forEach(function (room) {
        var own = S.refs.perRoom[room];
        Object.keys(own.i).forEach(function (x) { if (!owner['i' + x]) owner['i' + x] = room; });
        Object.keys(own.f).forEach(function (x) { if (!owner['f' + x]) owner['f' + x] = room; });
      });
    }
    if (S.idb) {
      S.idb.items.forEach(function (it) {
        if (!it.bytes) return;
        var label, where, cat = 'files';
        if (it.kind === 'img') { label = 'Image ' + it.hash.slice(0, 8); where = owner['i' + it.hash] ? 'in ' + roomLabel(owner['i' + it.hash]) : 'not used by a room on this device'; }
        else if (it.kind === 'file') { label = it.name || 'File ' + it.hash.slice(0, 8); where = owner['f' + it.hash] ? 'in ' + roomLabel(owner['f' + it.hash]) : 'not used by a room on this device'; }
        else if (it.kind === 'draw') { label = 'Drawing strokes'; where = 'editable whiteboard data'; }
        else { label = it.key.length > 40 ? it.key.slice(0, 38) + '\u2026' : it.key; where = it.kind === 'mod' ? 'module cache' : 'app database'; cat = 'cache'; }
        items.push({ label: label, where: where, bytes: it.bytes, cat: cat });
      });
    }
    if (S.caches) {
      S.caches.buckets.forEach(function (B) {
        B.items.forEach(function (it) {
          if (!it.bytes) return;
          var u = Logic.shortUrl(it.url);
          items.push({ label: typeof u === 'string' ? u : u.name, where: (typeof u === 'string' ? '' : u.host + ' \u00b7 ') + bucketLabel(B),
            bytes: it.bytes, est: it.est, title: it.url, cat: B.kind === 'app' ? 'app' : B.kind === 'hd' ? 'hd' : 'cache' });
        });
      });
    }
    if (S.ls) S.ls.top.forEach(function (o) { items.push({ label: o.key, where: 'setting / app data', bytes: o.bytes, cat: 'settings' }); });
    items.sort(function (a, b) { return b.bytes - a.bytes; });
    items = items.slice(0, 8);
    if (!items.length) return h + (S.busy ? skelRows(3) : '<div class="si-note">Nothing large stored.</div>') + '</section>';
    var max = items[0].bytes || 1;
    h += '<div class="si-rows">' + items.map(function (it) {
      return '<div class="si-item"><span class="si-sw si-c-' + it.cat + '" aria-hidden="true"></span><div class="si-item-main">' +
        '<div class="si-item-name" title="' + esc(it.title || it.label) + '">' + esc(it.label) + '</div>' +
        '<div class="si-item-meta">' + esc(it.where) + '</div></div>' +
        '<div class="si-item-r"><span class="si-num">' + (it.est ? '~' : '') + esc(fmt(it.bytes)) + '</span>' +
        '<span class="si-mini"><i style="width:' + Math.max(3, (it.bytes / max) * 100).toFixed(1) + '%"></i></span></div></div>';
    }).join('') + '</div>';
    if (S.busy) h += '<div class="si-note">' + spin('still measuring') + '</div>';
    return h + '</section>';
  }
  function bucketLabel(B) {
    if (B.kind === 'app') return B.current ? 'offline app' : 'old app version';
    if (B.kind === 'hd') return 'HD voices';
    if (B.name === 'cade-words') return 'spelling dictionary';
    return B.name;
  }

  // =========================================================================
  // Rooms by workspace
  // =========================================================================
  function roomsHtml() {
    var keys = '<span class="si-keys"><span><span class="si-sw si-c-docs"></span>Text</span><span><span class="si-sw si-c-snaps"></span>Snapshots</span>' +
      '<span><span class="si-sw si-c-files"></span>Images & files</span></span>';
    var h = '<section class="si-card">' + cardHead('Usage by workspace', keys);
    if (!S.rooms) return h + (S.busy ? skelRows(4) : '<div class="si-note">' + pend() + '</div>') + '</section>';
    var api = rooms(), ws = [];
    try { ws = api && api.workspaces ? api.workspaces() || [] : []; } catch (e) {}
    var rows = roomRows();
    if (!rows.length) return h + '<div class="si-note">No rooms on this device.</div></section>';
    var G = Logic.groupRooms(rows, ws, function (n) { return api && api.workspaceIds ? api.workspaceIds(n) : []; });
    var maxG = 0, maxR = 0;
    G.groups.forEach(function (g) { if (g.bytes > maxG) maxG = g.bytes; });
    rows.forEach(function (r) { var b = Logic.roomBytes(r); if (b > maxR) maxR = b; });
    var t = now();
    if (!S.ui.wsTouched && G.groups.length && G.groups[0].bytes > 0) S.ui.openWs[G.groups[0].none ? '__none__' : G.groups[0].id] = true;
    h += '<div class="si-wslist">' + G.groups.map(function (g) {
      var key = g.none ? '__none__' : g.id, open = !!S.ui.openWs[key];
      var gh = '<div class="si-ws' + (open ? ' is-open' : '') + '">' +
        '<button type="button" class="si-ws-head ix" data-act="ws" data-id="' + esc(key) + '" aria-expanded="' + open + '">' +
        '<span class="si-ws-dot ws-color-' + esc(g.color) + '" aria-hidden="true"></span>' +
        '<span class="si-ws-name">' + esc(g.name) + '</span>' +
        '<span class="si-ws-count">' + esc(plural(g.count, 'room')) + '</span>' +
        '<span class="si-ws-v si-num">' + dash(g.bytes) + '</span>' +
        '<span class="si-chev">' + SVG.chev + '</span>' +
        splitBar([{ id: 'docs', bytes: g.text }, { id: 'snaps', bytes: g.snap }, { id: 'files', bytes: g.img }], maxG ? g.bytes / maxG : 0,
          g.name + ': ' + (partsLabel(g.text, g.snap, g.img) || 'nothing stored')) +
        '</button>';
      if (open) {
        var list = g.rooms, more = !!S.ui.wsMore[key], shown = more ? list : list.slice(0, ROOMS_SHOWN);
        gh += '<div class="si-ws-rooms">' + (list.length ? shown.map(function (x) { return roomRowHtml(x, key, maxR, t); }).join('') :
          '<div class="si-note">No rooms in this workspace.</div>');
        if (list.length > ROOMS_SHOWN) gh += '<button type="button" class="si-link ix" data-act="ws-more" data-id="' + esc(key) + '">' + (more ? 'Show the largest ' + ROOMS_SHOWN : 'Show all ' + list.length + ' rooms') + '</button>';
        gh += '</div>';
      }
      return gh + '</div>';
    }).join('') + '</div>';
    var notes = [];
    if (G.multi) notes.push(plural(G.multi, 'room is', 'rooms are') + ' in more than one workspace and count toward each, so these totals can add up to more than the device total.');
    notes.push('An image used by several rooms counts toward each of them.');
    if (S.idb && !S.idb.done) notes.push(spin('adding image sizes'));
    h += '<div class="si-foot-note2">' + notes.join(' ') + '</div>';
    return h + '</section>';
  }
  function roomRowHtml(x, wsKey, maxR, t) {
    var r = x.r, key = r.name + '\u0001' + wsKey, open = S.ui.openRoom === key, bytes = Logic.roomBytes(x);
    var tags = '';
    if (r.current) tags += '<span class="si-tag" data-fam="teal">open</span>';
    if (r.pinned) tags += '<span class="si-tag" data-fam="plain" title="Pinned">\u2605</span>';
    if (r.archived) tags += '<span class="si-tag" data-fam="plain">archived</span>';
    if (r.syncOnly) tags += '<span class="si-tag" data-fam="plain" title="Its text isn\u2019t kept on this device">sync-only</span>';
    else if (r.offloaded && r.inList) tags += '<span class="si-tag" data-fam="plain" title="Its text is on the server, not on this device. It downloads when opened.">server only</span>';
    if (!r.inList) tags += '<span class="si-tag" data-fam="caut" title="Not in the room list: leftover data (Manage Storage can clear it)">orphaned</span>';
    var meta = [];
    if (x.textBytes) meta.push('text ' + fmt(x.textBytes));
    if (r.snapCount || x.snapBytes) meta.push(plural(r.snapCount || 0, 'snapshot'));
    if (r.img.n) meta.push(plural(r.img.n, 'image/file', 'images/files'));
    if (r.modified) meta.push('edited ' + Logic.relDays(r.modified, t));
    var h = '<div class="si-room' + (open ? ' is-open' : '') + (bytes ? '' : ' is-empty') + '">' +
      '<button type="button" class="si-room-head ix" data-act="room" data-id="' + esc(key) + '" aria-expanded="' + open + '">' +
      '<span class="si-room-name"><span class="si-ell" title="' + esc(roomLabel(r.name)) + '">' + esc(roomLabel(r.name)) + '</span>' + tags + '</span>' +
      '<span class="si-room-v si-num">' + dash(bytes) + '</span>' +
      splitBar([{ id: 'docs', bytes: x.textBytes }, { id: 'snaps', bytes: x.snapBytes }, { id: 'files', bytes: x.imgBytes }], maxR ? bytes / maxR : 0) +
      '<span class="si-room-meta">' + esc(meta.join(' \u00b7 ') || 'nothing stored here') + '</span></button>';
    if (open) {
      var ro = [
        ['docs', 'Text', x.textBytes ? fmt(x.textBytes) : ''],
        ['snaps', 'Snapshots' + (x.snapBytes && r.snapCount ? ' (' + r.snapCount + ')' : ''), x.snapBytes ? fmt(x.snapBytes) : ''],
        ['files', 'Images & files' + (x.imgBytes && r.img.n ? ' (' + r.img.n + ')' : ''), x.imgBytes ? fmt(x.imgBytes) : ''],
        ['', 'Edited', r.modified ? Logic.relDays(r.modified, t) : ''],
        ['', 'Opened here', r.opened ? Logic.relDays(r.opened, t) : ''],
      ];
      h += '<div class="si-room-more"><div class="si-kv2">' + ro.map(function (o) {
        return '<div class="si-kv2-r"><span class="si-kv2-k">' + (o[0] ? '<span class="si-sw si-c-' + o[0] + '" aria-hidden="true"></span>' : '') + esc(o[1]) + '</span>' +
          '<span class="si-kv2-v">' + (o[2] ? esc(o[2]) : '<span class="si-dash">\u2013</span>') + '</span></div>';
      }).join('') + '</div><div class="si-room-acts">';
      if (r.inList && !r.current && r.name !== '__local__' && rooms()) {
        h += '<button type="button" class="si-btn si-btn-sm ix" data-act="open-room" data-id="' + esc(r.name) + '">' + SVG.open + 'Open room</button>';
      }
      h += '<button type="button" class="si-btn si-btn-sm si-btn-ghost ix" data-act="manage" title="The app\u2019s per-room cleanup: clear offline copies of rooms (they reload from the server)">Manage Storage\u2026</button>';
      h += '</div></div>';
    }
    return h + '</div>';
  }

  // =========================================================================
  // Offline widgets
  // =========================================================================
  function offSummaryHtml() {
    var h = '<section class="si-card si-off">';
    if (S.offErr && !S.off) return h + cardHead('Offline widgets') + '<div class="si-note si-warn">' + esc(S.offErr) + '</div></section>';
    if (!S.off) return h + cardHead('Offline widgets') + skelRows(2) + '</section>';
    var off = S.off;
    if (off.supported === false) {
      return h + cardHead('Offline widgets') + '<div class="si-note">This browser has no Cache Storage, so widgets can\u2019t be saved for offline use.</div></section>';
    }
    var s = Logic.offSummary(off);
    h += cardHead('Offline widgets', S.offLoading ? spin('') : '');
    h += '<div class="si-off-head"><span class="si-hero-n">' + s.widgets + '</span><span class="si-off-l">' + (s.widgets === 1 ? 'widget' : 'widgets') +
      ' saved for offline \u00b7 <b class="si-num">' + esc(fmt(s.bytes)) + '</b></span></div>';
    var unknown = s.opaque ? '+' + s.opaque + ' of unknown size' : '';
    h += '<div class="si-band">' +
      '<div class="si-ro" title="The app itself, add-ons (' + s.addons + ' plugins & script packs), fonts and libraries' + esc(unknown ? '; ' + s.opaque + ' library files are from other sites, and the browser hides their size' : '') + '">' +
      '<span class="si-micro">App core</span><span class="si-ro-v si-num">' + dash(s.appBytes) + '</span><span class="si-ro-s">' + esc(unknown || 'always saved') + '</span></div>' +
      '<div class="si-ro"><span class="si-micro">Kept</span><span class="si-ro-v si-num">' + s.kept + '</span><span class="si-ro-s">' + (s.kept === 1 ? 'widget stays' : 'widgets stay') + ' saved</span></div>' +
      '<div class="si-ro"><span class="si-micro">Clearable</span><span class="si-ro-v si-num">' + dash(s.free) + '</span><span class="si-ro-s">' + esc(plural(s.clearIds.length, 'widget')) + '</span></div>' +
      '</div>';
    // `updating` is also true while widgets download (ours included).
    if (off.updating && !S.dl) h += '<div class="si-note si-note-box">' + spin('') + '<span>The app is updating or downloading widgets. The list refreshes when it\u2019s done.</span></div>';
    var busy = !!S.offWorking || (!!off.updating && !S.dl), on = S.offWorking === 'save' || s.all;
    h += '<label class="si-all"><span class="si-all-t">Keep all widgets<span class="si-all-s">' + esc(Logic.allLine(s)) + '</span></span>' +
      '<input type="checkbox" role="switch" class="si-switch" data-act="keep-all"' + (on ? ' checked' : '') + (busy ? ' disabled' : '') + ' aria-label="Keep all widgets offline"></label>';
    if (S.dl) {
      var pct = S.dl.total ? (S.dl.done / S.dl.total) * 100 : 0;
      h += '<div class="si-prog" role="progressbar" aria-valuemin="0" aria-valuemax="' + S.dl.total + '" aria-valuenow="' + S.dl.done + '" aria-label="Saving widgets for offline">' +
        '<div class="si-prog-top"><span>Saving widgets\u2026</span><span class="si-num">' + (S.dl.total ? S.dl.done + ' / ' + plural(S.dl.total, 'file') : 'starting') + '</span></div>' +
        '<div class="si-prog-bar"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>';
    }
    var bulk = '';
    if (s.left.length && !S.dl) bulk += '<button type="button" class="si-btn ix" data-act="off-save-left"' + (busy ? ' disabled' : '') + '>Download the missing ' + esc(plural(s.left.length, 'widget')) + '</button>';
    if (s.clearIds.length) bulk += '<button type="button" class="si-btn ix" data-act="off-clear-all"' + (busy ? ' disabled' : '') + '>Clear widgets you haven\u2019t kept <span class="si-btn-sub">~' + esc(fmt(s.free)) + ' \u00b7 ' + esc(plural(s.clearIds.length, 'widget')) + '</span></button>';
    if (bulk) h += '<div class="si-bulk">' + bulk + '</div>';
    var old = oldAppBuckets();
    if (old && old.length) {
      var ob = 0;
      old.forEach(function (B) { ob += B.bytes; });
      h += '<button type="button" class="si-hint ix" data-act="goto" data-tab="clean"><span>Old app versions use <b>' + esc(fmt(ob)) + '</b></span><span class="si-hint-go">Clean up' + SVG.arrow + '</span></button>';
    }
    return h + '</section>';
  }

  function offToolsHtml() {
    return '<div class="si-wl-tools">' +
      '<label class="si-search">' + SVG.search + '<input type="search" data-ctl="off-q" placeholder="Filter widgets" aria-label="Filter widgets" autocomplete="off" spellcheck="false"></label>' +
      '<label class="si-swl"><span>Show all</span><input type="checkbox" role="switch" class="si-switch" data-ctl="off-all"' + (prefs.offAll ? ' checked' : '') + '></label>' +
      '</div>' +
      '<p class="si-wl-note"><b>Keep</b> on: always on this device, updated with the app. Off: saved when you open it, dropped after 90 days without use.</p>';
  }

  function offListHtml() {
    if (!S.off) return S.offErr ? '' : skelRows(5);
    if (S.off.supported === false) return '';
    var mods = S.off.modules || [];
    var rows = Logic.offRows(mods, { all: prefs.offAll, q: S.ui.q });
    var total = Logic.offRows(mods, { all: prefs.offAll }).length;
    var max = 0;
    rows.forEach(function (m) { if (+m.bytes > max) max = +m.bytes; });
    var shown = S.ui.offMore ? rows : rows.slice(0, WIDGETS_SHOWN), t = now();
    var h = '<div class="si-wl-cap" aria-hidden="true"><span>Widget</span><span>Size</span><span>Keep</span><span></span></div>';
    if (!rows.length) {
      h += '<div class="si-empty">' + (S.ui.q ? 'No widget matches \u201c' + esc(S.ui.q) + '\u201d.' + (prefs.offAll ? '' : ' Turn on <b>Show all</b> to search every widget.')
        : 'No widgets saved for offline yet. They\u2019re saved when you open them, or turn on <b>Keep all widgets</b>.') + '</div>';
      return h;
    }
    h += '<div class="si-wl" role="list">' + shown.map(function (m) { return offRowHtml(m, max, t); }).join('') + '</div>';
    var s = Logic.offSummary(S.off);
    h += '<div class="si-wl-foot"><span>' + esc(rows.length < total || S.ui.q ? rows.length + ' of ' + total : plural(total, prefs.offAll ? 'widget' : 'saved widget')) +
      (s.addons && !S.ui.q ? ' \u00b7 plus ' + esc(plural(s.addons, 'add-on')) + ' (part of the app, ' + esc(fmt(s.addonBytes)) + ')' : '') + '</span>';
    if (rows.length > WIDGETS_SHOWN) h += '<button type="button" class="si-link ix" data-act="off-more">' + (S.ui.offMore ? 'Show fewer' : 'Show all ' + rows.length) + '</button>';
    return h + '</div>';
  }

  function offRowHtml(m, max, t) {
    var b = Logic.offBadge(m), busy = S.offBusy[m.id], cached = Logic.offCached(m);
    var name = m.name || m.id, id = esc(m.id);
    var on = busy && busy.on != null ? busy.on : Logic.offKept(m);
    var chips = '<span class="si-chip" data-fam="' + b.fam + '">' + (b.key === 'app' ? SVG.lock : '') + esc(b.label) + '</span>';
    var sub = [];
    if (m.usedAt) sub.push('opened ' + Logic.relDays(m.usedAt, t));
    if (m.note) sub.push(m.note);
    var own = +m.bytes || 0, free = Logic.offOwnBytes(m), borrowed = +m.borrowedBytes || 0;
    var sizeTitle = cached ? fmt(own) + ' in ' + plural(+m.files || 0, 'file') +
      (m.keep !== 'app' && free < own ? '; clearing it frees ' + fmt(free) + ' (other saved widgets use the rest)' : '') +
      (borrowed ? '; it also uses ' + fmt(borrowed) + ' of shared files (counted elsewhere)'
        : m.shared ? '; it also uses files another widget owns (not counted here)' : '') : 'Not saved on this device';
    var h = '<div class="si-w' + (cached ? '' : ' is-off') + (busy ? ' is-busy' : '') + '" role="listitem">' +
      '<span class="si-w-ic" aria-hidden="true">' + Logic.iconHtml(m.icon) + '</span>' +
      '<div class="si-w-main"><div class="si-w-name" title="' + esc(name) + '">' + esc(name) + '</div>' +
      '<div class="si-w-badges">' + chips + (sub.length ? '<span class="si-w-sub">' + esc(sub.join(' \u00b7 ')) + '</span>' : '') + '</div></div>' +
      '<div class="si-w-size" title="' + esc(sizeTitle) + '"><span class="si-num">' + (cached ? dash(+m.bytes || 0) : '<span class="si-dash">\u2013</span>') + '</span>' +
      '<span class="si-mini"><i style="width:' + (cached && max ? Math.max(3, ((+m.bytes || 0) / max) * 100) : 0).toFixed(1) + '%"></i></span></div>';
    if (m.keep === 'app') {
      h += '<span class="si-w-keep si-w-lock" title="Needed when the app starts, so it\u2019s always saved">' + SVG.lock + '<span class="si-sr">Always saved</span></span><span class="si-w-clr"></span>';
    } else {
      h += '<label class="si-w-keep" title="Keep offline"><input type="checkbox" role="switch" class="si-switch" data-act="keep" data-id="' + id + '"' +
        (on ? ' checked' : '') + (busy ? ' disabled' : '') + ' aria-label="Keep ' + esc(name) + ' offline"></label>';
      h += '<span class="si-w-clr">' + (busy ? spin('') : cached || +m.files > 0 ? '<button type="button" class="si-btn si-btn-sm si-btn-ghost ix" data-act="off-clear" data-id="' + id +
        '" aria-label="Clear ' + esc(name) + ' from offline storage">Clear</button>' : '') + '</span>';
    }
    return h + '</div>';
  }

  // =========================================================================
  // Clean up
  // =========================================================================
  function actRow(id, title, desc, btn, opts) {
    opts = opts || {};
    return '<div class="si-act' + (opts.muted ? ' si-act-muted' : '') + '" data-row="' + id + '"><div class="si-act-main">' +
      '<div class="si-act-title">' + title + '</div><div class="si-act-desc">' + desc + '</div></div>' +
      (btn ? '<div class="si-act-side">' + btn + '</div>' : '') + '</div>';
  }
  function runBtn(act, label, enabled, danger, extra) {
    return '<button type="button" class="si-btn ix' + (danger ? ' si-danger' : '') + '" data-act="' + act + '"' + (enabled ? '' : ' disabled') + (extra || '') + '>' + label + '</button>';
  }

  function actionsHtml() {
    var h = '<section class="si-card">' + cardHead('Free up space'), ro = S.working;
    // 0) stranded chunk fragments (pure debris)
    if (S.ls && S.ls.debris > 0) {
      h += actRow('debris', 'Stranded fragments', 'Pieces of half-written saves that nothing can read any more. Safe to remove.',
        runBtn('debris', 'Free ' + esc(fmt(S.ls.debris)), !ro, false));
    }
    // 1) old snapshots
    var plan = snapPlanAll(prefs.snapDays);
    var sel = '<select class="si-sel" data-pref="snapDays" aria-label="Snapshot age">' + SNAP_DAYS.map(function (d) {
      return '<option value="' + d + '"' + (d === prefs.snapDays ? ' selected' : '') + '>' + (d < 365 ? d + ' days' : '1 year') + '</option>';
    }).join('') + '</select>';
    var auto = String(setting('snapshots.maxAgeDays') || '0');
    var autoSel = '<select class="si-sel" data-setting="snapshots.maxAgeDays" aria-label="Auto-delete old snapshots">' +
      [['0', 'keep all'], ['1', 'after 1 day'], ['7', 'after 7 days'], ['30', 'after 30 days']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === auto ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select>';
    var sdesc = 'Older than ' + sel + ' \u00b7 ' + (plan == null ? pend() : plan.removed
      ? plural(plan.removed, 'snapshot') + ' in ' + plural(plan.rooms.length, 'room')
      : 'none that old') + '. The newest snapshot of every room is always kept.' +
      '<div class="si-sub">Auto-delete on this device: ' + autoSel + '</div>';
    h += actRow('snaps', 'Old snapshots', sdesc, runBtn('snaps', plan && plan.removed ? 'Free ' + esc(fmt(plan.freed)) : 'Nothing to free', !!(plan && plan.removed) && !ro, true));

    // 2) images & files of rooms not stored here
    var ip = imagePlan(), synced = syncConfigured();
    if (!synced) {
      h += actRow('imgs', 'Images of offloaded rooms', 'Needs sync: without a server copy, the image on this device is the only one, so nothing is offered.', '', { muted: true });
    } else {
      var ib = 0;
      (ip || []).forEach(function (c) { ib += c.bytes; });
      var idesc = ip == null ? pend()
        : ip.length ? plural(ip.length, 'image/file', 'images/files') + ' used only by rooms whose text isn\u2019t kept here (' +
          esc(uniqRooms(ip).slice(0, 3).map(roomLabel).join(', ')) + (uniqRooms(ip).length > 3 ? '\u2026' : '') + '). Each is checked against the server first; they download again when those rooms are opened online.'
        : 'Nothing to free. Every local image is used by a document kept here, or still uploading.';
      if (S.serverErr) idesc += '<div class="si-sub si-warn">' + esc(S.serverErr) + '</div>';
      h += actRow('imgs', 'Images of offloaded rooms', idesc, runBtn('imgs', ip && ip.length ? 'Check &amp; free ~' + esc(fmt(ib)) : 'Nothing to free', !!(ip && ip.length) && !ro, true));
    }

    // 3) offline widgets nobody kept (Cade.offline)
    if (offApi() && S.off && S.off.supported !== false) {
      var s = Logic.offSummary(S.off);
      h += actRow('offw', 'Offline widgets you haven\u2019t kept', s.clearIds.length
        ? plural(s.clearIds.length, 'widget') + '. Each downloads again the next time you open it online.'
        : 'None. Every saved widget is part of the app or kept.',
        runBtn('off-clear-all', s.clearIds.length ? 'Free ~' + esc(fmt(s.free)) : 'Nothing to free', !!s.clearIds.length && !S.offWorking && !S.off.updating, false), { muted: !s.clearIds.length });
    }

    // 4) old offline-app versions
    var old = oldAppBuckets();
    if (S.caches && !S.caches.supported) {
      h += actRow('app', 'Old app versions', 'This browser has no Cache Storage.', '', { muted: true });
    } else {
      var ob = 0;
      (old || []).forEach(function (B) { ob += B.bytes; });
      var adesc = old == null ? pend()
        : S.caches.pending ? 'An app update is installing right now. Try again in a moment.'
        : old.length ? plural(old.length, 'outdated cache') + ' (' + esc(old.map(function (B) { return B.name; }).join(', ')) + '). The current version stays, so offline use is unaffected.'
        : 'Only the current version is cached.';
      h += actRow('app', 'Old app versions', adesc, runBtn('app', old && old.length ? 'Free ' + esc(fmt(ob)) : 'Nothing to free', !!(old && old.length) && !ro, false), { muted: !!old && !old.length });
    }

    // 5) HD voices
    var hd = hdBucket();
    if (S.caches && S.caches.done) {
      if (hd && hd.n) {
        var vs = Object.keys(hd.voices).map(function (k) { return hd.voices[k]; }).filter(function (v) { return v.model; });
        var vl = vs.map(function (v) {
          return '<div class="si-voice"><span class="si-voice-n">' + esc(Logic.voiceLabel(v.id)) + '</span><span class="si-num">' + esc(fmt(v.bytes)) + '</span>' +
            (vs.length > 1 ? runBtn('voice', 'Remove', !ro, true, ' data-voice="' + esc(v.id) + '"') : '') + '</div>';
        }).join('');
        h += actRow('hd', 'Read Aloud HD voices', (vs.length ? plural(vs.length, 'voice') + ' downloaded for offline use. ' : '') +
          'Read Aloud keeps working with the standard voice; HD can be downloaded again (~66 MB, needs internet).' + (vl ? '<div class="si-voices">' + vl + '</div>' : ''),
          runBtn('hd', 'Free ' + esc(fmt(hd.bytes)), !ro, true));
      } else {
        h += actRow('hd', 'Read Aloud HD voices', 'No HD voice downloaded.', '', { muted: true });
      }
    }

    // 6) module data caches (IndexedDB lookups + big CDN data files)
    var md = modPlan();
    if (md) {
      var mlines = md.idb.map(function (m) { return esc(m.def.label) + ' \u2014 ' + plural(m.n, 'item') + ', ' + esc(fmt(m.bytes)); })
        .concat(md.data.map(function (d) { return esc(d.label) + ' \u2014 ' + esc(fmt(d.bytes)); }));
      h += actRow('mods', 'Module data caches', mlines.length
        ? mlines.join('<br>') + '<div class="si-sub">Downloaded or looked up on demand. Fetched again the next time a feature needs it (needs internet then).</div>'
        : 'No cached module data.', mlines.length ? runBtn('mods', 'Free ' + esc(fmt(md.bytes)), !ro, false) : '', { muted: !mlines.length });
    }

    // 7) handovers to the core's own flows
    h += '<div class="si-core">' +
      '<button type="button" class="si-btn ix" data-act="manage" title="The app\u2019s per-room cleanup: clear offline copies of rooms (they reload from the server)">Manage Storage\u2026</button>' +
      '<button type="button" class="si-btn ix" data-act="files" title="Every file attachment: download, delete, purge unreferenced">Attached Files\u2026</button>' +
      '</div>';
    return h + '</section>';
  }
  function uniqRooms(cands) {
    var seen = {}, out = [];
    cands.forEach(function (c) { c.rooms.forEach(function (r) { if (!seen[r]) { seen[r] = 1; out.push(r); } }); });
    return out;
  }

  function detailsHtml() {
    var open = prefs.details;
    var h = '<section class="si-card"><button type="button" class="si-disc ix" data-act="details" aria-expanded="' + open + '">' +
      '<span class="si-micro">Details</span><span class="si-chev">' + SVG.chev + '</span></button>';
    if (!open) return h + '</section>';
    var rows = [];
    if (S.est && S.est.usageDetails) {
      Object.keys(S.est.usageDetails).forEach(function (k) { rows.push(['Browser: ' + k, fmt(S.est.usageDetails[k])]); });
    }
    if (S.caches && S.caches.done) {
      S.caches.buckets.forEach(function (B) {
        rows.push(['Cache \u201c' + B.name + '\u201d', plural(B.n, 'item') + ' \u00b7 ' + fmt(B.bytes) + (B.opaque ? ' + ' + B.opaque + ' unsized' : '')]);
      });
    }
    if (S.off && S.off.cacheName) {
      rows.push(['App caches (core\u2019s count)', S.off.cacheName + ' \u00b7 ' + fmt(S.off.total || 0)]);
      if (S.off.other) rows.push(['\u2003Unclaimed files', plural(+S.off.other.files || 0, 'file') + ' \u00b7 ' + fmt(+S.off.other.bytes || 0) +
        (S.off.other.opaque ? ' + ' + S.off.other.opaque + ' size unknown' : '')]);
    }
    if (S.idb && S.idb.done) rows.push(['IndexedDB (app store)', S.idb.items.length + ' entr' + (S.idb.items.length === 1 ? 'y' : 'ies')]);
    if (S.dbs) rows.push(['IndexedDB databases', S.dbs.length ? S.dbs.join(', ') : 'none']);
    else if (S.dbs === null) rows.push(['IndexedDB databases', 'not listed by this browser']);
    if (S.ls) {
      rows.push(['localStorage', fmt(S.ls.total) + ' \u00b7 settings & app data ' + fmt(S.ls.cats.settings)]);
      S.ls.top.forEach(function (o) { if (o.bytes >= 4096) rows.push(['\u2003' + o.key, fmt(o.bytes)]); });
    }
    h += '<div class="si-kv">' + rows.map(function (r) { return '<div class="si-kv-r"><span class="si-ell" title="' + esc(r[0]) + '">' + esc(r[0]) + '</span><span class="si-num">' + esc(r[1]) + '</span></div>'; }).join('') + '</div>';
    return h + '</section>';
  }

  // =========================================================================
  // Render: tabs → a view of slots; each slot is only rewritten when its HTML
  // changed, so typing in the filter box or a focused control survives.
  // =========================================================================
  var VIEWS = {
    overview: ['ov-hero', 'ov-cap', 'ov-items'],
    rooms: ['rooms'],
    widgets: ['w-sum', ['w-tools', 'w-list']],
    clean: ['clean', 'details'],
  };
  var SLOTS = {
    'ov-hero': heroHtml, 'ov-cap': capacityHtml, 'ov-items': itemsHtml, rooms: roomsHtml,
    'w-sum': offSummaryHtml, 'w-list': offListHtml, clean: actionsHtml, details: detailsHtml,
  };
  function tabList() { return TABS.filter(function (t) { return t[0] !== 'widgets' || !!offApi(); }); }
  function viewHtml(tab) {
    return VIEWS[tab].map(function (s) {
      if (typeof s === 'string') return '<div class="si-slot" data-slot="' + s + '"></div>';
      // a card whose head (w-tools) is static and whose body is a slot
      return '<section class="si-card si-wl-card">' + offToolsHtml() + '<div class="si-slot" data-slot="' + s[1] + '"></div></section>';
    }).join('');
  }
  function tabsHtml(list) {
    return list.map(function (t) {
      var on = t[0] === prefs.tab;
      return '<button type="button" role="tab" class="ix" data-act="tab" data-tab="' + t[0] + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '">' + t[1] + '</button>';
    }).join('');
  }
  function focusSel(el) {
    var parts = [];
    ['data-act', 'data-id', 'data-tab', 'data-pref', 'data-setting', 'data-ctl', 'data-voice'].forEach(function (a) {
      var v = el.getAttribute(a);
      if (v != null) parts.push('[' + a + '="' + (window.CSS && CSS.escape ? CSS.escape(v) : v.replace(/["\\]/g, '\\$&')) + '"]');
    });
    return parts.length ? parts.join('') : null;
  }
  function put(el, html) {
    if (el.__html === html) return;
    var ae = document.activeElement, sel = null;
    if (ae && el.contains(ae)) sel = focusSel(ae);
    el.innerHTML = html;
    el.__html = html;
    if (sel) {
      var f = el.querySelector(sel);
      if (f && !f.disabled) { try { f.focus({ preventScroll: true }); } catch (e) {} }
    }
  }
  function render() {
    if (!panelEl) return;
    clearTimeout(renderTimer); renderTimer = 0;
    var list = tabList();
    if (!list.some(function (t) { return t[0] === prefs.tab; })) prefs.tab = 'overview';
    var tabs = panelEl.querySelector('.si-tabs'), main = panelEl.querySelector('.si-main');
    put(tabs, tabsHtml(list));
    var top = main.scrollTop;
    if (main.getAttribute('data-tab') !== prefs.tab) {
      main.innerHTML = viewHtml(prefs.tab);
      main.setAttribute('data-tab', prefs.tab);
      main.setAttribute('aria-labelledby', '');
      var q = main.querySelector('[data-ctl="off-q"]');
      if (q) q.value = S.ui.q;
      top = 0;
    }
    var cs = catSizes();
    Array.prototype.forEach.call(main.querySelectorAll('[data-slot]'), function (el) {
      var fn = SLOTS[el.getAttribute('data-slot')];
      if (fn) put(el, fn(cs));
    });
    main.scrollTop = top;
    var btn = panelEl.querySelector('.si-rescan'), st = panelEl.querySelector('.si-foot-note');
    if (btn) { btn.disabled = S.busy || !!S.working; btn.textContent = S.busy ? 'Measuring\u2026' : '\u21bb Rescan'; }
    if (st) {
      var sh = S.busy ? spin(S.step || 'Measuring\u2026') : S.working ? spin('Working\u2026') : '<span class="si-ell">Measured on this device only. Nothing here touches the server.</span>';
      if (st.__html !== sh) { st.innerHTML = sh; st.__html = sh; }
    }
  }
  function setTab(tab) {
    if (tab === prefs.tab) return;
    prefs.tab = tab;
    savePrefs();
    render();
  }

  // =========================================================================
  // Confirm sheet (inside the panel; names exactly what goes)
  // =========================================================================
  function askConfirm(o) {
    closeConfirm();
    var sheet = document.createElement('div');
    sheet.className = 'si-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', o.title);
    var list = '';
    if (o.items && o.items.length) {
      list = '<ul class="si-sheet-list">' + o.items.slice(0, 8).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
        (o.items.length > 8 ? '<li class="si-faint">\u2026and ' + (o.items.length - 8) + ' more</li>' : '') + '</ul>';
    }
    sheet.innerHTML = '<div class="si-sheet-box"><div class="si-sheet-title">' + esc(o.title) + '</div>' +
      '<div class="si-sheet-body">' + o.body + '</div>' + list +
      '<div class="si-sheet-btns"><button type="button" class="si-btn ix" data-sheet="cancel">Cancel</button>' +
      '<button type="button" class="si-btn ix ' + (o.safe ? 'si-primary' : 'si-danger-solid') + '" data-sheet="ok">' + esc(o.ok) + '</button></div></div>';
    panelEl.appendChild(sheet);
    S.confirm = { el: sheet, run: o.run, back: document.activeElement };
    var c = sheet.querySelector('[data-sheet="cancel"]');
    try { c.focus({ preventScroll: true }); } catch (e) { c.focus(); }
  }
  function closeConfirm() {
    if (!S.confirm) return;
    var back = S.confirm.back;
    S.confirm.el.remove();
    S.confirm = null;
    if (back && back.isConnected && panelEl && panelEl.contains(back)) { try { back.focus({ preventScroll: true }); } catch (e) {} }
  }
  function onSheet(which) {
    var C = S.confirm;
    closeConfirm();
    if (which === 'ok' && C && C.run) C.run();
  }

  // Run a cleanup, then rescan.
  function work(label, fn) {
    if (S.working) return;
    S.working = label;
    render();
    Promise.resolve().then(fn).then(function (msg) {
      S.working = '';
      if (msg) toast(msg, 'success', 3200);
      if (panelEl) scan();
    }, function (e) {
      S.working = '';
      toast((e && e.message) || 'That didn\u2019t work', 'error', 3200);
      if (panelEl) render();
    });
  }

  // =========================================================================
  // Actions
  // =========================================================================
  function actDebris() {
    var n = S.ls ? S.ls.debris : 0;
    askConfirm({
      title: 'Remove stranded fragments?', ok: 'Free ' + fmt(n), safe: true,
      body: 'These are leftover pieces of saves that were interrupted (usually when storage was full). No document, snapshot or setting reads them.',
      run: function () {
        work('debris', function () {
          var freed = Cade.store.sweepOrphanChunks();
          return 'Freed ' + fmt(freed);
        });
      },
    });
  }

  function actSnaps() {
    var days = prefs.snapDays, plan = snapPlanAll(days);
    if (!plan || !plan.removed) return;
    askConfirm({
      title: 'Delete ' + plural(plan.removed, 'old snapshot') + '?',
      ok: 'Delete & free ' + fmt(plan.freed),
      body: 'Snapshots older than <b>' + (days < 365 ? days + ' days' : '1 year') + '</b> will be permanently deleted from these rooms. ' +
        'Snapshots exist only on this device, so <b>this can\u2019t be undone</b>. The newest snapshot of each room is kept, and your documents themselves are not touched.',
      items: plan.rooms.map(roomLabel),
      run: function () {
        work('snaps', function () {
          var cutoff = now() - days * 86400000, removed = 0, freed = 0;
          S.snaps.stores.forEach(function (s) {
            var v = Cade.store.get(s.key), arr = null;
            try { arr = JSON.parse(v || '[]'); } catch (e) { return; }
            if (!Array.isArray(arr)) return;
            var kept = Logic.pruneSnaps(arr, cutoff);
            if (kept.length === arr.length) return;
            var nv = JSON.stringify(kept);
            Cade.store.set(s.key, nv);
            removed += arr.length - kept.length;
            freed += (v.length - nv.length) * 2;
          });
          return 'Deleted ' + plural(removed, 'snapshot') + ', ' + fmt(freed) + ' freed';
        });
      },
    });
  }

  // Server check: the shallow REST listing of images/<fp> and files/<fp> —
  // the same request the core's Attached Files manager makes.
  function keyFingerprint(key) {
    if (Cade.storage && typeof Cade.storage.keyFingerprint === 'function') return Promise.resolve(Cade.storage.keyFingerprint());
    if (!window.crypto || !crypto.subtle || typeof TextEncoder === 'undefined') return Promise.resolve(null);
    // Same derivation as the core's _computeKeyFingerprint (the Firebase path component).
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('ws-fp:' + key)).then(function (buf) {
      return Array.prototype.slice.call(new Uint8Array(buf), 0, 8).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    });
  }
  function serverListing() {
    var url = Cade.store.get('cade-firebase-url') || '', key = Cade.store.get('cade-sync-key') || '';
    if (!url || !key) return Promise.reject(new Error('Sync isn\u2019t set up on this device.'));
    if (navigator.onLine === false) return Promise.reject(new Error('You\u2019re offline, so the server copies can\u2019t be confirmed. Nothing was removed.'));
    return keyFingerprint(key).then(function (fp) {
      if (!fp) throw new Error('This browser can\u2019t compute the sync fingerprint.');
      var base = url.replace(/\/+$/, '');
      function get(path) {
        return fetch(base + '/' + path + '/' + fp + '.json?shallow=true', { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('The server said ' + r.status + '. Nothing was removed.');
          return r.json();
        });
      }
      return Promise.all([get('images'), get('files')]).then(function (v) {
        var out = { i: {}, f: {} };
        if (v[0] && typeof v[0] === 'object') Object.keys(v[0]).forEach(function (h) { out.i[h] = true; });
        if (v[1] && typeof v[1] === 'object') Object.keys(v[1]).forEach(function (h) { out.f[h] = true; });
        return out;
      });
    });
  }

  function actImages() {
    if (!S.idb || !S.refs) return;
    S.serverErr = '';
    S.working = 'imgs'; render();
    // Re-collect what's in use right now (the scan may be minutes old) before
    // asking the server, then confirm only what it actually holds.
    var gen = S.gen, protect = { i: {}, f: {} };
    Promise.resolve().then(function () {
      Cade.store.keys().forEach(function (k) {
        if (k.indexOf('cade-snap:') !== 0) return;
        try { (JSON.parse(Cade.store.get(k) || '[]') || []).forEach(function (x) { if (x && x.c) Logic.hashesIn(x.c, protect); }); } catch (e) {}
      });
      return collectRefs(gen, protect);
    }).then(function () {
      return serverListing();
    }).then(function (server) {
      S.working = '';
      if (!panelEl) return;
      var cands = Logic.imageCandidates(S.idb.items, S.refs.protect, S.refs.serverOnly, pendingSet(), server);
      var all = imagePlan() || [];
      var skipped = all.length - cands.length;
      render();
      if (!cands.length) { toast('None of them could be confirmed on the server, so nothing was removed.', 'info', 3600); return; }
      var bytes = 0;
      cands.forEach(function (c) { bytes += c.bytes; });
      var rs = uniqRooms(cands);
      askConfirm({
        title: 'Remove ' + cands.length + ' local cop' + (cands.length === 1 ? 'y' : 'ies') + '?',
        ok: 'Remove & free ~' + fmt(bytes),
        body: 'These images/files are used only by rooms whose text isn\u2019t kept on this device, and the server confirmed it holds every one of them. ' +
          'Only this device\u2019s copy goes: they download again when you open those rooms <b>online</b>. Offline, they won\u2019t show until then.' +
          (skipped > 0 ? ' (' + skipped + ' more stay because the server doesn\u2019t list them.)' : ''),
        items: rs.map(roomLabel),
        run: function () {
          work('imgs', function () {
            var p = pendingSet(), freed = 0, n = 0;
            return cands.reduce(function (chain, c) {
              return chain.then(function () {
                if ((c.kind === 'img' && p.i[c.hash]) || (c.kind === 'file' && p.f[c.hash])) return;
                return Cade.idbStore.remove(c.key).then(function () { freed += c.bytes; n++; });
              });
            }, Promise.resolve()).then(function () {
              return 'Removed ' + n + ' local cop' + (n === 1 ? 'y' : 'ies') + ', ~' + fmt(freed) + ' freed (still on the server)';
            });
          });
        },
      });
    }, function (e) {
      if (e === ABORT) { S.working = ''; return; }
      S.working = '';
      S.serverErr = (e && e.message) || 'Couldn\u2019t reach the server, so nothing was removed.';
      render();
    });
  }

  function actApp() {
    var old = oldAppBuckets();
    if (!old || !old.length) return;
    var b = 0;
    old.forEach(function (B) { b += B.bytes; });
    askConfirm({
      title: 'Delete ' + plural(old.length, 'old app cache') + '?',
      ok: 'Free ' + fmt(b), safe: true,
      body: 'Leftover copies of earlier app versions. The version you\u2019re running keeps its cache, so the app still works offline. None of your documents are in these.',
      items: old.map(function (B) { return B.name + ' \u2014 ' + fmt(B.bytes); }),
      run: function () {
        work('app', function () {
          return Promise.all(old.map(function (B) { return caches['delete'](B.name); })).then(function () { return 'Deleted ' + plural(old.length, 'old app cache'); });
        });
      },
    });
  }

  function actHd(voice) {
    var hd = hdBucket();
    if (!hd) return;
    var v = voice ? hd.voices[voice] : null;
    var bytes = v ? v.bytes : hd.bytes;
    askConfirm({
      title: v ? 'Remove the ' + Logic.voiceLabel(v.id) + ' HD voice?' : 'Remove all HD voice data?',
      ok: 'Remove & free ' + fmt(bytes),
      body: (v ? 'This voice\u2019s model' : 'Every downloaded HD voice and the speech engine') + ' will be removed from this device. ' +
        'Read Aloud keeps working with the standard voice; to use ' + (v ? 'this voice' : 'HD') + ' again, download it from Read Aloud (~66 MB, needs internet).',
      run: function () {
        work('hd', function () {
          if (!v) return caches['delete'](Logic.HD_BUCKET).then(function () { return 'HD voice data removed'; });
          return caches.open(Logic.HD_BUCKET).then(function (c) {
            return Promise.all(v.urls.map(function (u) { return c['delete'](u); })).then(function () { return c.keys(); });
          }).then(function (left) {
            // Nothing but the runtime left → drop the whole bucket.
            var models = (left || []).filter(function (r) { var x = Logic.voiceId(r.url); return x && x.model; });
            return models.length ? null : caches['delete'](Logic.HD_BUCKET);
          }).then(function () { return Logic.voiceLabel(v.id) + ' removed'; });
        });
      },
    });
  }

  function actMods() {
    var md = modPlan();
    if (!md || !(md.idb.length || md.data.length)) return;
    askConfirm({
      title: 'Clear module data caches?', ok: 'Free ' + fmt(md.bytes), safe: true,
      body: 'Cached lookups and downloaded data files only: no documents or settings. Each is fetched again the next time its feature needs it; ' +
        '<b>offline, that feature waits until you\u2019re back online</b>.',
      items: md.idb.map(function (m) { return m.def.label + ' \u2014 ' + plural(m.n, 'item'); })
        .concat(md.data.map(function (d) { return d.label + ' \u2014 ' + fmt(d.bytes); })),
      run: function () {
        work('mods', function () {
          var keys = [];
          md.idb.forEach(function (m) { keys = keys.concat(m.keys); });
          return Cade.idbStore.keys().then(function (all) {
            // Index keys under the same prefix (e.g. dict:__index) go too.
            (all || []).forEach(function (k) {
              if (typeof k !== 'string' || keys.indexOf(k) !== -1) return;
              for (var i = 0; i < md.idb.length; i++) if (k.indexOf(md.idb[i].def.prefix) === 0) { keys.push(k); return; }
            });
            return keys.reduce(function (ch, k) { return ch.then(function () { return Cade.idbStore.remove(k); }); }, Promise.resolve());
          }).then(function () {
            if (!md.data.length || !window.caches) return;
            return md.data.reduce(function (ch, d) {
              return ch.then(function () { return caches.open(d.bucket).then(function (c) { return c['delete'](d.url); }); });
            }, Promise.resolve());
          }).then(function () { return 'Module caches cleared, ' + fmt(md.bytes) + ' freed'; });
        });
      },
    });
  }

  function actPersist() {
    if (!navigator.storage || !navigator.storage.persist) return;
    navigator.storage.persist().then(function (ok) {
      S.persisted = !!ok;
      render();
      toast(ok ? 'Storage is now persistent. The browser won\u2019t clear it to make room.'
        : 'The browser declined for now (it decides by how much you use the app; installing it to the Home Screen helps)', ok ? 'success' : 'info', 4200);
    }, function () { toast('Couldn\u2019t request persistent storage', 'error'); });
  }

  // ---- offline widgets -----------------------------------------------------------
  // After a save/clear: the core fires onChange (→ one debounced scan); the
  // byte-level cache measurements behind "Largest items" refresh quietly.
  function offDone() { onOfflineChange(); refreshCaches(); }
  function offFail(e, what) { toast((e && e.message) || what || 'That didn\u2019t work', 'error', 3600); }
  function actKeep(id, on) {
    var api = offApi(), m = offMod(id);
    if (!api || !m || m.keep === 'app' || S.offBusy[id]) return;
    var name = m.name || id, arg = Logic.keepArg(m, on);
    if (on && navigator.onLine === false && !Logic.offCached(m)) {
      toast('You\u2019re offline. ' + name + ' will be saved once you\u2019re back online.', 'info', 3600);
    }
    S.offBusy[id] = { op: 'keep', on: on };
    render();
    // keep() downloads whatever ends up kept (a pin, or a flagged widget back
    // to its default).
    Promise.resolve().then(function () { return api.keep(id, arg); }).then(function () {
      toast(on ? name + ' will stay saved for offline use' : name + ' is no longer kept. Its saved copy stays until you clear it.', 'success', 3000);
    }, function (e) { offFail(e, 'Couldn\u2019t change ' + name); }).then(function () {
      delete S.offBusy[id];
      offDone();
    });
  }
  function actOffClear(id) {
    var api = offApi(), m = offMod(id);
    if (!api || !m || m.keep === 'app' || S.offBusy[id]) return;
    var name = m.name || id;
    function run(unkeep) {
      S.offBusy[id] = { op: 'clear', on: unkeep ? false : null };
      render();
      Promise.resolve().then(function () { if (unkeep) return api.keep(id, Logic.keepArg(m, false)); })
        .then(function () { return api.clear([id]); })
        .then(function (r) {
          var freed = (r && +r.freed) || 0;
          toast(freed ? 'Cleared ' + name + ', ' + fmt(freed) + ' freed. It downloads again when you next open it online.'
            : 'Cleared ' + name + '. Its files are shared with other saved widgets, so they stay.', 'success', 3600);
        }, function (e) { offFail(e, 'Couldn\u2019t clear ' + name); })
        .then(function () { delete S.offBusy[id]; offDone(); });
    }
    if (Logic.offKept(m)) {
      askConfirm({
        title: 'Clear ' + name + '?', ok: 'Clear ' + fmt(m.bytes || 0), safe: true,
        body: 'It\u2019s set to stay saved for offline use. Clearing turns that off and removes its saved copy; it downloads again the next time you open it online.',
        run: function () { run(true); },
      });
    } else run(false);
  }
  function actOffClearAll() {
    var api = offApi(), s = offSum();
    if (!api || !s || !s.clearIds.length || S.offWorking) return;
    var names = (S.off.modules || []).filter(function (m) { return s.clearIds.indexOf(m.id) !== -1; })
      .sort(function (a, b) { return (+b.bytes || 0) - (+a.bytes || 0); })
      .map(function (m) { return (m.name || m.id) + ' \u2014 ' + fmt(+m.bytes || 0); });
    askConfirm({
      title: 'Clear ' + plural(s.clearIds.length, 'widget') + ' you haven\u2019t kept?', ok: 'Clear & free ~' + fmt(s.free), safe: true,
      body: 'Frees about <b>' + esc(fmt(s.free)) + '</b>. Widgets that are part of the app or set to stay offline aren\u2019t touched. ' +
        'The others download again the next time you open them online; <b>offline, they won\u2019t open until then</b>.',
      items: names,
      run: function () {
        S.offWorking = 'clear';
        render();
        var res = null;
        Promise.resolve().then(function () { return api.clearAll(); }).then(function (r) {
          res = r || {};
          return api.scan();
        }).then(function (after) {
          if (panelEl && after) { S.off = after; S.offSeq++; }
          // clear() keeps files something kept still uses: say which stayed.
          var stuck = ((after && after.modules) || []).filter(function (m) { return Logic.isWidget(m) && m.keep == null && Logic.offCached(m); })
            .map(function (m) { return m.name || m.id; });
          toast('Freed ' + fmt(+res.freed || 0) + (stuck.length ? '. ' + plural(stuck.length, 'widget') + ' stay because the app or a kept widget uses their files: ' + stuck.slice(0, 3).join(', ') +
            (stuck.length > 3 ? '\u2026' : '') : ''), 'success', stuck.length ? 5200 : 3200);
        }).catch(function (e) { offFail(e, 'Couldn\u2019t clear the widgets'); }).then(function () { S.offWorking = ''; offDone(); });
      },
    });
  }
  // Runs a download (all of them, or what is missing) and says how it went.
  function saveRun(start) {
    S.offWorking = 'save';
    S.dl = { done: 0, total: 0 };
    render();
    Promise.resolve().then(function () {
      return start(function (done, total) {
        if (!panelEl) return;
        S.dl = { done: +done || 0, total: +total || 0 };
        soon();
      });
    }).then(function () { return offApi().scan(); }).then(function (after) {
      if (panelEl && after) { S.off = after; S.offSeq++; }
      var left = Logic.offSummary(after).left.length;
      toast(left ? plural(left, 'widget') + ' couldn\u2019t be downloaded yet. The app tries again the next time you open it online.' : 'All widgets are on this device', left ? 'info' : 'success', left ? 5200 : 3200);
    }, function (e) { offFail(e, 'Couldn\u2019t save the widgets'); }).then(function () { S.offWorking = ''; S.dl = null; offDone(); render(); });
  }
  function actKeepAll(on, box) {
    var api = offApi(), s = offSum();
    if (!api || !api.keepAll || !s || S.offWorking) { box.checked = !on; return; }
    if (!on) {
      S.offWorking = 'keep';
      Promise.resolve().then(function () { return api.keepAll(false); }).then(function () {
        toast('Saved widgets stay until you clear them. New ones are saved when you open them.', 'success', 4200);
      }, function (e) { offFail(e, 'Couldn\u2019t change that'); }).then(function () { S.offWorking = ''; offDone(); });
      return;
    }
    var n = s.saveIds.length;
    if (n && navigator.onLine === false) { box.checked = false; toast('You\u2019re offline. Saving widgets needs an internet connection.', 'info', 3200); return; }
    if (n < 10) { saveRun(function (p) { return api.keepAll(true, p); }); return; }
    box.checked = false;   // (it turns on when it's confirmed)
    fetch('./txt/files.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (l) {
      if (!panelEl) return;
      var size = l && +l.widgetBytes ? Math.max(0, +l.widgetBytes - s.bytes) : 0;
      askConfirm({
        title: 'Keep all widgets offline?', ok: 'Download ' + plural(n, 'widget'), safe: true,
        body: (size ? 'About <b>' + esc(fmt(size)) + '</b>. ' : '') + 'New widgets are saved when the app updates.',
        run: function () { saveRun(function (p) { return api.keepAll(true, p); }); },
      });
    });
  }
  function actOffSaveLeft() {
    var api = offApi(), s = offSum();
    if (!api || !s || !s.left.length || S.offWorking) return;
    if (navigator.onLine === false) { toast('You\u2019re offline. Saving widgets needs an internet connection.', 'info', 3200); return; }
    var ids = s.left.slice();
    saveRun(function (p) { return api.download(ids, p); });
  }

  // The core modals sit below floating panels, so hand over by closing first.
  function handOver(fn) { close(); setTimeout(fn, 30); }
  function actManage() {
    var f = (Cade.storage && Cade.storage.openManager) || window.__promptStorageCleanup;
    if (typeof f !== 'function') { toast('Manage Storage isn\u2019t available here', 'error'); return; }
    handOver(function () { try { f(true); } catch (e) {} });
  }
  function actFiles() {
    var f = (Cade.storage && Cade.storage.openFileManager) || window.openFileManager;
    if (typeof f !== 'function') { toast('Attached Files isn\u2019t available here', 'error'); return; }
    handOver(function () { try { f(); } catch (e) {} });
  }

  // =========================================================================
  // Events
  // =========================================================================
  var FREE_ACTS = { tab: 1, goto: 1, details: 1, ws: 1, 'ws-more': 1, room: 1, 'off-more': 1, 'open-room': 1 };
  function onClick(e) {
    var t = e.target, b;
    if (!t.closest) return;
    if ((b = t.closest('[data-sheet]'))) { onSheet(b.getAttribute('data-sheet')); return; }
    if (S.confirm && t.classList.contains('si-sheet')) { closeConfirm(); return; }
    if (t.closest('.si-rescan')) { if (!S.busy && !S.working) scan(); return; }
    b = t.closest('[data-act]');
    if (!b || b.disabled || b.tagName === 'INPUT') return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (S.working && !FREE_ACTS[act] && act.indexOf('off-') !== 0) { toast('One moment, still working'); return; }
    if (act === 'tab' || act === 'goto') setTab(b.getAttribute('data-tab'));
    else if (act === 'debris') actDebris();
    else if (act === 'snaps') actSnaps();
    else if (act === 'imgs') actImages();
    else if (act === 'app') actApp();
    else if (act === 'hd') actHd(null);
    else if (act === 'voice') actHd(b.getAttribute('data-voice'));
    else if (act === 'mods') actMods();
    else if (act === 'persist') actPersist();
    else if (act === 'manage') actManage();
    else if (act === 'files') actFiles();
    else if (act === 'details') { prefs.details = !prefs.details; savePrefs(); render(); }
    else if (act === 'ws') { S.ui.wsTouched = true; S.ui.openWs[id] = !S.ui.openWs[id]; render(); }
    else if (act === 'ws-more') { S.ui.wsMore[id] = !S.ui.wsMore[id]; render(); }
    else if (act === 'room') { S.ui.openRoom = S.ui.openRoom === id ? '' : id; render(); }
    else if (act === 'open-room') {
      var api = rooms();
      if (api && id) { close(); try { api.switchRoom(id); } catch (x) {} }
    }
    else if (act === 'off-clear') actOffClear(id);
    else if (act === 'off-clear-all') actOffClearAll();
    else if (act === 'off-save-left') actOffSaveLeft();
    else if (act === 'off-more') { S.ui.offMore = !S.ui.offMore; render(); }
  }
  function onChange(e) {
    var t = e.target;
    if (t.getAttribute('data-act') === 'keep') { actKeep(t.getAttribute('data-id'), !!t.checked); return; }
    if (t.getAttribute('data-act') === 'keep-all') { actKeepAll(!!t.checked, t); return; }
    if (t.getAttribute('data-ctl') === 'off-all') { prefs.offAll = !!t.checked; S.ui.offMore = false; savePrefs(); render(); return; }
    if (t.getAttribute('data-pref') === 'snapDays') { prefs.snapDays = +t.value || 30; savePrefs(); render(); }
    else if (t.getAttribute('data-setting')) {
      try { Cade.Settings.set(t.getAttribute('data-setting'), t.value); toast('Saved. Applies the next time snapshots are taken or opened.', 'success', 2400); } catch (x) {}
    }
  }
  function onInput(e) {
    var t = e.target;
    if (t.getAttribute('data-ctl') !== 'off-q') return;
    S.ui.q = t.value;
    S.ui.offMore = false;
    clearTimeout(qTimer);
    qTimer = setTimeout(render, 120);
  }
  function onKey(e) {
    var t = e.target, tag = t && t.tagName;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (S.confirm) closeConfirm();
      else if (t && t.getAttribute && t.getAttribute('data-ctl') === 'off-q' && t.value) { t.value = ''; S.ui.q = ''; render(); }
      else close(true);
      return;
    }
    // Arrow keys move between tabs (roving tabindex).
    if (t && t.getAttribute && t.getAttribute('data-act') === 'tab' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      var list = tabList().map(function (x) { return x[0]; }), i = list.indexOf(prefs.tab);
      var nx = list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length];
      e.preventDefault();
      setTab(nx);
      var nb = panelEl.querySelector('[data-act="tab"][data-tab="' + nx + '"]');
      if (nb) nb.focus();
      return;
    }
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') e.stopPropagation();
  }

  // =========================================================================
  // Open / close
  // =========================================================================
  function cleanup() {
    clearTimeout(renderTimer); renderTimer = 0;
    clearTimeout(offTimer); offTimer = 0;
    clearTimeout(qTimer); qTimer = 0;
    if (offUnsub) { try { offUnsub(); } catch (e) {} offUnsub = null; }
    S.gen++;                                    // aborts a running scan at its next slice
    panelEl = null;
    S = fresh();
  }
  function close(focusEditor) {
    var p = panelEl;
    if (p) { p.remove(); cleanup(); }
    if (focusEditor && Cade.editor) { try { Cade.editor.focus(); } catch (e) {} }
  }
  function open() {
    Cade.closeAllMenus();
    if (panelEl && panelEl.isConnected) { close(false); return; }
    loadPrefs();
    S = fresh();
    var p = Cade.mkPanel(PANEL_ID, '\ud83d\udcbe Storage Insights',
      '<div class="si-tabs" role="tablist" aria-label="Storage Insights sections"></div>' +
      '<div class="si-main" tabindex="-1" role="tabpanel"></div>' +
      '<div class="si-foot"><span class="si-foot-note"></span>' +
      '<button type="button" class="si-btn si-btn-sm ix si-rescan">\u21bb Rescan</button></div>');
    panelEl = p;
    p._onClose = cleanup;
    p.addEventListener('click', onClick);
    p.addEventListener('change', onChange);
    p.addEventListener('input', onInput);
    p.addEventListener('keydown', onKey);
    var api = offApi();
    if (api && typeof api.onChange === 'function') {
      try { offUnsub = api.onChange(onOfflineChange); } catch (e) { offUnsub = null; }
      if (typeof offUnsub !== 'function') offUnsub = null;
    }
    scan();
  }

  Cade.registerWidget({
    name: 'Storage Insights',
    description: 'See what Cade.txt stores on this device \u2014 and free space safely',
    icon: '\ud83d\udcbe',
    tags: 'storage,space,quota,disk,cache,cleanup,clean,free space,snapshots,images,offline,persist,usage,manage storage',
    open: open,
    _logic: Logic,
  });
})();
