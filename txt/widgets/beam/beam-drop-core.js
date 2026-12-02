/* Beam folder — the pure part: no network, no page, so node can test it
 * (node txt/widgets/beam/beam-drop.test.js). beam-drop.js does the rest.
 *
 *   watching   a scan of the linked folder is a Map lowerPath → { path, size,
 *              mtime }. diffScan() compares it with what was seen before: a
 *              path that wasn't there is a candidate, and becomes "fresh" (to
 *              be offered) once its size and modified time held still across
 *              two scans at least SETTLE apart — a file still being copied in
 *              or downloaded isn't offered half-written. Files present when
 *              the folder was linked are a baseline, never offered.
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
    HOST_ONLINE: 3 * 60 * 1000  // a host presence older than this is a device that went away
  };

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
  // seen: { lowPath: { s size, m mtime, f firstSeen, k: 1 (known: baseline or already offered) } }
  // listing: Map lowPath → { path, size, mtime }. → { fresh: [entry], seen, changed }
  // A path that disappears is forgotten (so a file put back later is new again).
  function diffScan(seen, listing, now) {
    var out = {}, fresh = [], changed = false;
    seen = seen || {};
    listing.forEach(function (e, low) {
      var p = seen[low];
      if (p && p.k) { out[low] = p; return; }
      if (!p || p.s !== e.size || p.m !== e.mtime) {
        out[low] = { s: e.size, m: e.mtime, f: now };
        changed = true;
        return;
      }
      if (now - p.f >= C.SETTLE) { out[low] = { s: e.size, m: e.mtime, f: p.f, k: 1 }; fresh.push(e); changed = true; }
      else out[low] = p;
    });
    Object.keys(seen).forEach(function (low) { if (!listing.has(low)) changed = true; });
    return { fresh: fresh, seen: out, changed: changed };
  }
  // Everything in the folder when it is linked: known, never offered.
  function baseline(listing) {
    var out = {};
    listing.forEach(function (e, low) { out[low] = { s: e.size, m: e.mtime, f: 0, k: 1 }; });
    return out;
  }
  function pending(seen) { return Object.keys(seen || {}).filter(function (k) { return !seen[k].k; }).length; }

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
  // body: { n name, s size, t mime, z, zs packed size, p path in the folder, fo folder, d host device id, hn host name, hk host kind }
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
      kind: o.hk === 'phone' || o.hk === 'tablet' ? o.hk : 'desktop'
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

  var api = {
    C: C, skipName: skipName, extOf: extOf, sniffPacked: sniffPacked, isPacked: isPacked, wantsPacking: wantsPacking, sampleWorth: sampleWorth,
    keepPacked: keepPacked, wireName: wireName, unwireName: unwireName, diffScan: diffScan, baseline: baseline, pending: pending,
    expired: expired, leftMs: leftMs, fmtLeft: fmtLeft, okId: okId, validOffer: validOffer, wireSize: wireSize, visible: visible,
    pruneChoices: pruneChoices, expiredIds: expiredIds
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined' && !window.__cadeBeamDropCore) window.__cadeBeamDropCore = api;
})(typeof self !== 'undefined' ? self : this);
