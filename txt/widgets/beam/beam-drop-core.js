/* Beam folder and Beam drive — the pure part: no network, no page, so node can
 * test it (node txt/widgets/beam/beam-drop.test.js). beam-drop.js (folder) and
 * beam-drive.js (drive) do the rest.
 *
 *   identity   a file is its fingerprint: a hash of its path in the folder
 *              (case-insensitive), its size and its modified time. The same
 *              name with new contents (or just re-saved) is a new fingerprint,
 *              so an amended file counts as new. pathKey() hashes the path
 *              alone: the drive's index keeps one entry per path.
 *   watching   a scan of the linked folder is a Map lowerPath → { path, size,
 *              mtime }. diffScan() compares it with what was seen before
 *              ({ known: fingerprint → lowPath, pend: lowPath → first sight }):
 *              a fingerprint not known yet is a candidate, and becomes "fresh"
 *              (to be offered) once its size and modified time held still
 *              across two scans at least SETTLE apart — a file still being
 *              copied in or downloaded isn't offered half-written. Fresh files
 *              at a path that was known before are "amended". Files present
 *              when the folder was linked are a baseline: not offered unless
 *              they change.
 *   drive      the drive publishes an index entry per file; indexDiff() says
 *              which entries to write (new or changed, once settled) and which
 *              to delete (gone from the folder); tree() lists one folder of it
 *              for browsing; safeDir() cleans the folder an upload asks for.
 *   skipping   dot files, dot folders, and the temp files browsers, editors
 *              and the OS leave around (.crdownload, .part, ~$x.docx, …).
 *   packing    a file over BIG (the cloud relay's limit) that isn't already
 *              compressed (by name, type or its first bytes) is worth a gzip
 *              try: a sample is compressed first, and only a sample that
 *              shrinks enough leads to compressing the whole file. The result
 *              is kept only if it gets under BIG; it travels as "<name>.gz"
 *              with z 'gzip' and is unpacked on arrival.
 *   offers     what the folder's device publishes, one per file, sealed; an
 *              offer is pending for TTL (24 h) after it went up, then expires
 *              everywhere: it stops showing, and the host withdraws it.
 *   choices    each device remembers what it accepted or dismissed (so an
 *              offer leaves its list), for as long as the offer could live.
 * UMD: module.exports in node, window.__cadeBeamDropCore in the browser. */
(function (root) {
  'use strict';

  var MB = 1024 * 1024;
  var C = {
    TTL: 24 * 3600 * 1000,      // a pending offer lives this long
    BIG: 100 * MB,              // = the cloud relay's cap (beam-core C.RELAY_MAX): bigger files try gzip first
    SAMPLE: 4 * MB,             // compressed first, to see whether the whole file is worth it
    SAMPLE_RATIO: 0.9,          // the sample must shrink below this share of its size
    SETTLE: 2500,               // a new file's size / mtime must hold still this long
    MAX_DEPTH: 4,               // subfolders looked into
    MAX_ENTRIES: 5000,          // files listed per scan at most
    MAX_OFFERS: 300,            // offers listed at most (newest first)
    POLL: 4000,                 // scan interval without a FileSystemObserver (visible page)
    POLL_OBSERVED: 30000,       // …and the safety-net interval with one
    PULL_WAIT: 20000,           // an Accept that gets no answer from the folder's device by then fails
    HOST_ONLINE: 3 * 60 * 1000, // a host presence older than this is a device that went away
    DRIVE_DEPTH: 8,             // a drive's subfolders listed
    DRIVE_MAX: 5000,            // a drive's index holds at most this many files
    PACK_KEEP: 24 * 3600 * 1000 // a drive keeps a compressed copy of a big file this long
  };

  // ---- hashing: cyrb53 (53 bits, plenty for one folder's files), as 14 hex digits -------------
  function hash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, s = String(str);
    for (var i = 0; i < s.length; i++) {
      var ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    var n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
    return ('00000000000000' + n.toString(16)).slice(-14);
  }
  function lowPath(path) { return String(path || '').normalize ? String(path || '').normalize('NFC').toLowerCase() : String(path || '').toLowerCase(); }
  // Which file, in which version: path + size + modified time.
  function fingerprint(path, size, mtime) { return hash(lowPath(path) + '\n' + (+size || 0) + '\n' + (+mtime || 0)); }
  // Which file, whatever its version: the path alone.
  function pathKey(path) { return hash('p\n' + lowPath(path)); }

  // ---- which files ---------------------------------------------------------------------------
  var TEMP_RE = /(\.(crdownload|part|partial|download|tmp|temp|swp|swx|lock|lck|opdownload|filepart)$)|(^~\$)|(^~.*\.tmp$)|(^\.~lock\.)|(^(desktop\.ini|thumbs\.db|icon\r?)$)/i;
  function skipName(name) {
    var n = String(name || '');
    if (!n || n.charAt(0) === '.') return true;
    return TEMP_RE.test(n);
  }

  // ---- already compressed? ---------------------------------------------------------------------
  var PACKED_EXT = ('zip,gz,tgz,bz2,tbz,xz,txz,lz,lzma,lz4,zst,7z,rar,cab,arj,z,br,' +
    'jpg,jpeg,png,gif,webp,avif,heic,heif,jxl,' +
    'mp3,aac,m4a,ogg,oga,opus,flac,wma,' +
    'mp4,m4v,mov,mkv,webm,avi,wmv,flv,3gp,hevc,' +
    'pdf,docx,xlsx,pptx,odt,ods,odp,epub,jar,apk,aab,ipa,xpi,crx,whl,nupkg,dmg,pkg,msi,deb,rpm,appimage,snap,woff,woff2').split(',');
  var PACKED_MIME = /^(image\/(jpeg|png|gif|webp|avif|heic|heif|jxl)|audio\/(?!wav$|x-wav$|wave$|aiff$|x-aiff$|basic$).+|video\/.+|application\/(zip|gzip|x-gzip|x-bzip2|x-xz|x-7z-compressed|vnd\.rar|x-rar-compressed|zstd|pdf|epub\+zip|java-archive|vnd\.android\.package-archive|x-apple-diskimage|vnd\.openxmlformats-officedocument\..*|vnd\.oasis\.opendocument\..*))$/i;
  function extOf(name) { var m = /\.([a-z0-9]{1,10})$/i.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; }
  // The first bytes of a compressed container (gzip, zip, 7z, xz, zstd, bzip2, rar, brotli-framed is unmarked).
  function sniffPacked(b) {
    if (!b || b.length < 4) return false;
    if (b[0] === 0x1F && b[1] === 0x8B) return true;                                           // gzip
    if (b[0] === 0x50 && b[1] === 0x4B && (b[2] === 3 || b[2] === 5 || b[2] === 7)) return true; // zip
    if (b[0] === 0x37 && b[1] === 0x7A && b[2] === 0xBC && b[3] === 0xAF) return true;          // 7z
    if (b[0] === 0xFD && b[1] === 0x37 && b[2] === 0x7A && b[3] === 0x58) return true;          // xz
    if (b[0] === 0x28 && b[1] === 0xB5 && b[2] === 0x2F && b[3] === 0xFD) return true;          // zstd
    if (b[0] === 0x42 && b[1] === 0x5A && b[2] === 0x68) return true;                           // bzip2
    if (b[0] === 0x52 && b[1] === 0x61 && b[2] === 0x72 && b[3] === 0x21) return true;          // rar
    return false;
  }
  function isPacked(name, mime, head) {
    if (PACKED_EXT.indexOf(extOf(name)) >= 0) return true;
    if (PACKED_MIME.test(String(mime || '').split(';')[0].trim())) return true;
    return sniffPacked(head);
  }
  // Worth trying gzip at all: over BIG and not already compressed.
  function wantsPacking(size, name, mime, head) { return size > C.BIG && !isPacked(name, mime, head); }
  // The sample shrank enough to compress the whole thing.
  function sampleWorth(sampleSize, packedSize) { return sampleSize > 0 && packedSize < sampleSize * C.SAMPLE_RATIO; }
  // Keep the compressed copy only when it gets under the threshold.
  function keepPacked(size, packedSize) { return packedSize > 0 && packedSize < C.BIG && packedSize < size; }
  function wireName(name, z) { return z === 'gzip' ? name + '.gz' : name; }
  function unwireName(name) { var n = String(name || ''); return /\.gz$/i.test(n) && n.length > 3 ? n.slice(0, -3) : n; }

  // ---- watching ----------------------------------------------------------------------------------
  // seen: { known: { fingerprint: lowPath }, pend: { lowPath: { s size, m mtime, f firstSeen, a amended } } }
  // listing: Map lowPath → { path, size, mtime }. → { fresh: [entry + { fp, amended }], seen, changed }
  // Only fingerprints still in the folder stay known: a file put back later is new again.
  function normSeen(seen) {
    if (seen && typeof seen === 'object' && seen.known && typeof seen.known === 'object') return { known: seen.known, pend: seen.pend && typeof seen.pend === 'object' ? seen.pend : {} };
    // the first version kept { lowPath: { s, m, f, k } }
    var out = { known: {}, pend: {} };
    Object.keys(seen || {}).forEach(function (low) {
      var p = seen[low];
      if (!p || typeof p !== 'object') return;
      if (p.k) out.known[fingerprint(low, p.s, p.m)] = low; else out.pend[low] = { s: p.s, m: p.m, f: p.f || 0 };
    });
    return out;
  }
  function diffScan(seen, listing, now) {
    seen = normSeen(seen);
    var known = {}, pend = {}, fresh = [], changed = false, wasAt = {};
    Object.keys(seen.known).forEach(function (fp) { wasAt[seen.known[fp]] = 1; });
    listing.forEach(function (e, low) {
      var fp = fingerprint(e.path, e.size, e.mtime);
      if (seen.known[fp]) { known[fp] = low; return; }
      var p = seen.pend[low], amended = !!(wasAt[low] || (p && p.a));
      if (!p || p.s !== e.size || p.m !== e.mtime) {
        pend[low] = { s: e.size, m: e.mtime, f: now };
        if (amended) pend[low].a = 1;
        changed = true;
        return;
      }
      if (now - p.f >= C.SETTLE) {
        known[fp] = low;
        fresh.push({ path: e.path, name: e.name, handle: e.handle, size: e.size, mtime: e.mtime, fp: fp, amended: amended });
        changed = true;
      } else pend[low] = p;
    });
    if (!changed) {
      // something left the folder (or a known version was replaced)
      if (Object.keys(seen.known).length !== Object.keys(known).length || Object.keys(seen.pend).length !== Object.keys(pend).length) changed = true;
    }
    return { fresh: fresh, seen: { known: known, pend: pend }, changed: changed };
  }
  // Everything in the folder when it is linked: known, not offered (unless it changes).
  function baseline(listing) {
    var known = {};
    listing.forEach(function (e, low) { known[fingerprint(e.path, e.size, e.mtime)] = low; });
    return { known: known, pend: {} };
  }
  function pending(seen) { return Object.keys(normSeen(seen).pend).length; }

  // ---- offers ---------------------------------------------------------------------------------------
  function expired(at, now) { return !(at > 0) || now - at >= C.TTL; }
  function leftMs(at, now) { return Math.max(0, at + C.TTL - now); }
  function fmtLeft(ms) {
    var m = Math.ceil(ms / 60000);
    if (m <= 1) return 'expires in a minute';
    if (m < 60) return m + ' min left';
    return Math.ceil(m / 60) + ' h left';
  }
  function okId(id) { return typeof id === 'string' && /^[a-z0-9]{8,32}$/.test(id); }
  function str(v, n) { return String(v == null ? '' : v).slice(0, n); }
  // (id, cloud node, unsealed body) → a normalised offer, or null when anything is off.
  // body: { n name, s size, t mime, z, zs packed size, p path in the folder, fo folder, d host device id, hn host name, hk host kind,
  //         h fingerprint, m modified time, u 1 = an amended file (a new version of one offered or there before) }
  function validOffer(id, node, o, safeName, safeMime) {
    if (!okId(id) || !node || !o || typeof o !== 'object') return null;
    var at = +node.at;
    if (!(at > 0)) return null;
    if (typeof o.s !== 'number' || !(o.s >= 0) || o.s % 1 !== 0) return null;
    if (typeof o.d !== 'string' || !o.d) return null;
    var z = o.z === 'gzip' ? 'gzip' : '', zs = z && typeof o.zs === 'number' && o.zs > 0 ? o.zs : 0;
    if (z && !zs) z = '';
    return {
      id: id, at: at, name: safeName ? safeName(o.n) : str(o.n, 120), size: o.s, mime: safeMime ? safeMime(o.t) : str(o.t, 100),
      z: z, zs: zs, path: str(o.p, 400), folder: str(o.fo, 80), did: str(o.d, 64), host: str(o.hn || 'Device', 40),
      kind: o.hk === 'phone' || o.hk === 'tablet' ? o.hk : 'desktop',
      fp: typeof o.h === 'string' && /^[0-9a-f]{14}$/.test(o.h) ? o.h : '', mtime: +o.m > 0 ? +o.m : 0, amended: o.u === 1
    };
  }
  // What travels: the packed size when packed.
  function wireSize(of) { return of.z ? of.zs : of.size; }
  // The offers this device should show: live, not its own folder's, not accepted / dismissed here; newest first.
  function visible(offers, choices, myDid, now) {
    choices = choices || {};
    return (offers || []).filter(function (o) {
      return o && !expired(o.at, now) && o.did !== myDid && !choices[o.id];
    }).sort(function (a, b) { return b.at - a.at; }).slice(0, C.MAX_OFFERS);
  }
  // Choices (id → when) older than the TTL can go: their offers are gone too.
  function pruneChoices(choices, now) {
    var out = {}, n = 0;
    Object.keys(choices || {}).forEach(function (id) { var t = +choices[id]; if (t > 0 && now - t < C.TTL + 3600000 && n++ < 2000) out[id] = t; });
    return out;
  }
  // The host's own records whose time is up: [id].
  function expiredIds(recs, now) { return Object.keys(recs || {}).filter(function (id) { return expired(recs[id] && recs[id].at, now); }); }

  // ---- drive ---------------------------------------------------------------------------------------------
  // The index to publish from a scan. pub: { key: fingerprint } already published; pend: { lowPath: { s, m, f } }.
  // → { put: [entry + { key, fp }] (new or changed and settled), del: [key] (gone), pend, changed }
  function indexDiff(pub, pend, listing, now) {
    pub = pub || {}; pend = pend || {};
    var put = [], del = [], np = {}, here = {}, changed = false;
    listing.forEach(function (e, low) {
      var key = pathKey(e.path), fp = fingerprint(e.path, e.size, e.mtime);
      here[key] = 1;
      if (pub[key] === fp) return;
      var p = pend[low];
      if (!p || p.s !== e.size || p.m !== e.mtime) { np[low] = { s: e.size, m: e.mtime, f: now }; changed = true; return; }
      if (now - p.f >= C.SETTLE) { put.push({ path: e.path, name: e.name, size: e.size, mtime: e.mtime, mime: e.mime || '', key: key, fp: fp }); changed = true; }
      else np[low] = p;
    });
    Object.keys(pub).forEach(function (key) { if (!here[key]) { del.push(key); changed = true; } });
    if (Object.keys(pend).length !== Object.keys(np).length) changed = true;
    return { put: put, del: del, pend: np, changed: changed };
  }
  // An index entry from the cloud, normalised — or null. body: { p path, s size, m mtime, t mime, h fingerprint }
  function validEntry(key, body, safeName, safeMime) {
    if (!/^[0-9a-f]{14}$/.test(String(key)) || !body || typeof body !== 'object') return null;
    var path = cleanPath(body.p, safeName);
    if (!path || typeof body.s !== 'number' || !(body.s >= 0) || body.s % 1 !== 0) return null;
    return { key: key, path: path, name: path.split('/').pop(), size: body.s, mtime: +body.m > 0 ? +body.m : 0,
      mime: safeMime ? safeMime(body.t) : str(body.t, 100), fp: typeof body.h === 'string' ? body.h.slice(0, 14) : '' };
  }
  // A relative path from the network: segments made safe, no '..', at most DRIVE_DEPTH folders deep. '' when nothing is left.
  function cleanPath(p, safeName) {
    var segs = String(p == null ? '' : p).split(/[\\/]+/).filter(function (x) { return x && x !== '.' && x !== '..'; });
    segs = segs.slice(0, C.DRIVE_DEPTH + 1).map(function (x) { return safeName ? safeName(x) : x.slice(0, 120); }).filter(Boolean);
    return segs.join('/');
  }
  // The folder an upload goes to: the same cleaning, one level less (it's a folder, the name comes on its own).
  function safeDir(dir, safeName) { var c = cleanPath(dir, safeName); return c ? c.split('/').slice(0, C.DRIVE_DEPTH).join('/') : ''; }
  // One folder of an index for browsing: → { dirs: [{ name, path, files, size }], files: [entry] }, names sorted.
  function tree(entries, dir) {
    var pre = dir ? lowPath(dir) + '/' : '', dirs = {}, files = [];
    (entries || []).forEach(function (e) {
      var low = lowPath(e.path);
      if (pre && low.indexOf(pre) !== 0) return;
      var rest = e.path.slice(pre.length), i = rest.indexOf('/');
      if (i < 0) { files.push(e); return; }
      var name = rest.slice(0, i), k = name.toLowerCase();
      var d = dirs[k] || (dirs[k] = { name: name, path: (dir ? dir + '/' : '') + name, files: 0, size: 0 });
      d.files++; d.size += e.size || 0;
    });
    var by = function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }); };
    return { dirs: Object.keys(dirs).map(function (k) { return dirs[k]; }).sort(by), files: files.sort(by) };
  }
  // A name that isn't taken in a folder: "a.txt", "a (2).txt", … exists(lowerName) → bool.
  function freeName(name, exists) {
    if (!exists(name.toLowerCase())) return name;
    var dot = name.lastIndexOf('.'), base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    for (var k = 2; k < 1000; k++) { var n = base + ' (' + k + ')' + ext; if (!exists(n.toLowerCase())) return n; }
    return base + ' (' + Date.now() + ')' + ext;
  }

  var api = {
    C: C, skipName: skipName, extOf: extOf, sniffPacked: sniffPacked, isPacked: isPacked, wantsPacking: wantsPacking, sampleWorth: sampleWorth,
    keepPacked: keepPacked, wireName: wireName, unwireName: unwireName, diffScan: diffScan, baseline: baseline, pending: pending,
    expired: expired, leftMs: leftMs, fmtLeft: fmtLeft, okId: okId, validOffer: validOffer, wireSize: wireSize, visible: visible,
    pruneChoices: pruneChoices, expiredIds: expiredIds, hash: hash, fingerprint: fingerprint, pathKey: pathKey, normSeen: normSeen,
    indexDiff: indexDiff, validEntry: validEntry, cleanPath: cleanPath, safeDir: safeDir, tree: tree, freeName: freeName
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined' && !window.__cadeBeamDropCore) window.__cadeBeamDropCore = api;
})(typeof self !== 'undefined' ? self : this);
