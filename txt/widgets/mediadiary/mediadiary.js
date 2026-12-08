/* Media Diary for Cade.txt — a private log of films, TV and books.
 *
 * Kinds: films (m), TV shows (t) and books (b); games (g) are accepted in the
 * data so a later version can add them without a migration. One title record
 * per film / show / book, and any number of diary entries per title (a watch,
 * a rewatch, a read, a reread) on a date.
 *
 * Ratings are half stars stored as integers 1–10 (1 = ½★, 10 = ★★★★★,
 * 0 = no rating). A title carries "your rating" (the latest rated entry, or a
 * rating given without logging) and a like; each entry keeps the rating and
 * like it was logged with.
 *
 * Lists: Top N and Worst N per kind are built from ratings (ties: liked, then
 * more entries, then most recently logged, then title) and can be pinned or
 * reordered by hand (pinned titles keep your order at the top, ratings fill
 * the rest). Custom lists are ranked or plain collections.
 *
 * Stats per year (or all time) and kind: count, hours watched, pages read,
 * rating histogram, by month, by release decade, top genres, top directors /
 * authors, day and week streaks, a yearly goal with pace, and a year in review.
 *
 * Dates are LOCAL 'YYYY-MM-DD' strings; day arithmetic runs on the strings
 * through UTC so time zones and DST never shift a day.
 *
 * Storage: Cade.syncedBlob('mediadiary') — whole-blob last-write-wins in core,
 * so this module merges per record: every title, entry and list carries an
 * edit time (u, seconds) and deletions leave a tombstone (gone). A shadow copy
 * in Cade.idbStore puts back local edits a remote copy replaced while the
 * widget wasn't loaded. Posters never sync: only their source URL (packed:
 * 'tm:…' TVmaze, 'ol:…' Open Library, 'wm:…' Wikimedia, 'mz:…' iTunes) does;
 * the images are downscaled and cached per device in Cade.idbStore. The blob
 * has a ~256 KB cap (after compression and encryption): the widget measures
 * it and warns when it gets close. Blob shape (v1, empty fields left out):
 *   { v: 1,
 *     t: [ { id, k, n, y, by: [..], g: [..], rt, pg, im, img, isbn, r, lk,
 *            wa: 'YYYY-MM-DD', wp: 1|2|3, st: 'p'|'d'|'x', at, eps: [..], ps, pe,
 *            nt, qt: [[text, page]], c, u } ],
 *     e: [ { id, t, d, r, lk, rw, rv, sp, tg: [..], wh, wi, ep, n, c, u } ],
 *     l: [ { id, nm, ds, k, rk, it: [titleId..], c, u } ],
 *     pins: { 'top-m': { ids: [..], u } },
 *     cfg: { goal: { '2026': { a, m, t, b } }, topN, u },
 *     gone: { id: secs } }
 * Title ids come from the source so the same title added on two devices is one
 * record: 'wd:Q…' (Wikidata), 'tv:…' (TVmaze), 'ol:…' (Open Library), 'it:…'
 * (iTunes), 'im:tt…' / 'ib:…' (imported by IMDb id / ISBN), 'x:…' (manual,
 * hashed from kind + name + year).
 *
 * The Model below is DOM-free and unit-tested by mediadiary.test.js; the
 * metadata sources live in mediadiary-net.js (loaded on first search).
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5;
    var GONE_KEEP = 400 * 86400;
    var MAX_TITLES = 5000, MAX_ENTRIES = 10000, MAX_LISTS = 80, MAX_LIST_ITEMS = 300;
    var NAME_MAX = 160, REVIEW_MAX = 4000, SPOIL_MAX = 2000, NOTE_MAX = 4000, QUOTE_MAX = 600, MAX_QUOTES = 40;
    var TAG_MAX = 32, MAX_TAGS = 12, PLACE_MAX = 60, BY_MAX = 80, MAX_BY = 4, MAX_GENRES = 5, GENRE_MAX = 32, URL_MAX = 500;
    var LIST_NAME_MAX = 80, LIST_DESC_MAX = 400, EP_MAX = 16;
    var SYNC_CAP = 256 * 1024;
    var KINDS = {
      m: { k: 'm', label: 'Film', plural: 'Films', icon: '🎬', verb: 'Watched', did: 'watched', again: 'Rewatch', want: 'Watchlist', by: 'Director', byPl: 'Directors', noun: 'film', nouns: 'films' },
      t: { k: 't', label: 'TV', plural: 'TV', icon: '📺', verb: 'Watched', did: 'watched', again: 'Rewatch', want: 'Watchlist', by: 'Network', byPl: 'Networks', noun: 'show', nouns: 'shows' },
      b: { k: 'b', label: 'Book', plural: 'Books', icon: '📖', verb: 'Read', did: 'read', again: 'Reread', want: 'Want to read', by: 'Author', byPl: 'Authors', noun: 'book', nouns: 'books' },
      g: { k: 'g', label: 'Game', plural: 'Games', icon: '🎮', verb: 'Played', did: 'played', again: 'Replay', want: 'Backlog', by: 'Studio', byPl: 'Studios', noun: 'game', nouns: 'games' },
    };
    var KIND_ORDER = ['m', 't', 'b'];
    var ALL_KINDS = ['m', 't', 'b', 'g'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var TID_RE = /^[a-z]{1,3}:[A-Za-z0-9_.-]{1,48}$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
    var IMDB_RE = /^tt\d{5,10}$/;
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return n >= 1000 ? String(n) : ('000' + n).slice(-4); }
    function plural(n, w, pl) { return n + ' ' + (n === 1 ? w : (pl || w + 's')); }

    // ---- day keys -------------------------------------------------------------
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1800 || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
      var t = Date.UTC(y, mo - 1, d);
      return new Date(t).getUTCDate() === d ? t : NaN;
    }
    function fromMs(t) {
      var d = new Date(t);
      return pad4(d.getUTCFullYear()) + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    }
    function isKey(k) { return !isNaN(toMs(k)); }
    function addDays(k, n) { return fromMs(toMs(k) + n * DAY); }
    function diffDays(a, b) { return Math.round((toMs(a) - toMs(b)) / DAY); }
    function dow(k) { return new Date(toMs(k)).getUTCDay(); }
    function localKey(d) { d = d || new Date(); return pad4(d.getFullYear()) + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function weekStart(k, wk) { return addDays(k, -((dow(k) - (wk || 0) + 7) % 7)); }
    function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
    function fmtDate(k, opt) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t), s = MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
      if (!opt || opt.year !== false) s += ', ' + d.getUTCFullYear();
      if (opt && opt.dow) s = DOW[d.getUTCDay()] + ', ' + s;
      return s;
    }
    function monthLabel(ym) {
      var m = /^(\d{4})-(\d{2})$/.exec(ym || '');
      return m ? MONTHS[+m[2] - 1] + ' ' + m[1] : '';
    }
    // Lenient dates from imports: ISO (with or without time), Y/M/D, US M/D/Y
    // (D/M/Y when the first part can't be a month), D.M.Y, "Dec 8, 2026", "8 Dec 2026".
    function parseDate(s) {
      if (s == null) return '';
      s = String(s).trim();
      if (!s) return '';
      var m, y, mo, d;
      if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:$|[T\s])/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
      else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(s))) {
        y = +m[3]; mo = +m[1]; d = +m[2];
        if (mo > 12 && d <= 12) { var x = mo; mo = d; d = x; }
      }
      else if ((m = /^(\d{1,2})[.\-](\d{1,2})[.\-](\d{4})$/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
      else if ((m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(s))) { mo = monIdx(m[1]); d = +m[2]; y = +m[3]; }
      else if ((m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s))) { d = +m[1]; mo = monIdx(m[2]); y = +m[3]; }
      else return '';
      if (y < 100) y += y < 70 ? 2000 : 1900;
      if (!mo) return '';
      var k = pad4(y) + '-' + p2(mo) + '-' + p2(d);
      return isKey(k) ? k : '';
    }
    function monIdx(s) {
      var i = MON.map(function (x) { return x.toLowerCase(); }).indexOf(String(s).slice(0, 3).toLowerCase());
      return i < 0 ? 0 : i + 1;
    }
    function parseYear(v) {
      if (v == null) return 0;
      var m = /(1[89]\d\d|20\d\d|21\d\d)/.exec(String(v));
      return m ? +m[1] : 0;
    }

    // ---- text sanitizers ---------------------------------------------------------
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function cleanText(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
    }
    function cleanLong(v, max) {
      if (v == null || typeof v === 'object') return '';
      var s = String(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ')
        .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      return cut(s, max);
    }
    function cleanTag(v) { return cleanText(v, TAG_MAX).replace(/^#+/, '').replace(/,/g, ' ').trim().toLowerCase(); }
    function cleanList(arr, max, each, n) {
      var out = [], seen = {};
      if (typeof arr === 'string') arr = arr.split(/\s*[,;|]\s*/);
      if (!Array.isArray(arr)) return out;
      for (var i = 0; i < arr.length && out.length < n; i++) {
        var s = each ? each(arr[i]) : cleanText(arr[i], max);
        var f = fold(s);
        if (s && !seen[f]) { seen[f] = 1; out.push(s); }
      }
      return out;
    }
    function normTags(arr) { return cleanList(arr, TAG_MAX, cleanTag, MAX_TAGS); }
    function int(v, lo, hi) {
      if (typeof v !== 'number' && typeof v !== 'string') return 0;
      v = Math.round(+v);
      return isFinite(v) && v >= lo ? Math.min(v, hi) : 0;
    }
    function ts(v) { return int(v, 1, 1e11); }
    function flag(v) { return v === true || v === 1 || v === '1' ? 1 : 0; }
    // Fold for matching: lowercase, no accents, punctuation as spaces, no leading article.
    function fold(s) {
      s = String(s == null ? '' : s).toLowerCase();
      try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
      s = s.replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
      var m = /^(.*) (the|a|an)$/.exec(s);           // "Matrix, The" → "the matrix"
      if (m) s = m[2] + ' ' + m[1];
      return s.replace(/^(the|a|an) /, '');
    }
    function hash(s) {
      var h1 = 5381, h2 = 52711;
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        h1 = ((h1 * 33) ^ c) >>> 0;
        h2 = ((h2 * 31) + c) >>> 0;
      }
      return h1.toString(36) + h2.toString(36);
    }
    function hue(s) { return parseInt(hash(String(s)).slice(0, 4), 36) % 7; }

    // ---- poster URLs: packed short forms (they're the only poster data that syncs) -----
    var IMG_PREFIX = [
      ['tm:', 'https://static.tvmaze.com/uploads/images/'],
      ['ol:', 'https://covers.openlibrary.org/b/id/'],
      ['wm:', 'https://upload.wikimedia.org/wikipedia/'],
      ['wt:', 'https://thumb.wikimedia.org/wikipedia/'],
      ['mz:', 'https://is1-ssl.mzstatic.com/image/thumb/'],
    ];
    function packImg(url) {
      if (!url || typeof url !== 'string') return '';
      url = url.trim();
      if (/^\/\//.test(url)) url = 'https:' + url;
      if (/^(tm|ol|wm|wt|mz):/.test(url)) return cut(url, URL_MAX);
      if (!/^https:\/\/[^\s"'<>]+$/.test(url)) return '';
      if (/wikimedia\.org/.test(url)) url = url.replace(/\?utm_[^#]*$/, '');
      for (var i = 0; i < IMG_PREFIX.length; i++) {
        if (url.indexOf(IMG_PREFIX[i][1]) === 0) return IMG_PREFIX[i][0] + url.slice(IMG_PREFIX[i][1].length);
      }
      return url.length <= URL_MAX ? url : '';
    }
    function unpackImg(s) {
      if (!s || typeof s !== 'string') return '';
      for (var i = 0; i < IMG_PREFIX.length; i++) {
        if (s.indexOf(IMG_PREFIX[i][0]) === 0) return IMG_PREFIX[i][1] + s.slice(IMG_PREFIX[i][0].length);
      }
      return /^https:\/\//.test(s) ? s : '';
    }

    // ---- ratings: half stars as integers 0..10 -------------------------------------------
    function clampRating(v) { return int(v, 0, 10); }
    function stars(r) { return clampRating(r) / 2; }
    function fromStars(s) {
      s = +s;
      if (!isFinite(s) || s <= 0) return 0;
      return Math.max(1, Math.min(10, Math.round(s * 2)));
    }
    function starText(r) {
      r = clampRating(r);
      if (!r) return '';
      var s = '';
      for (var i = 0; i < Math.floor(r / 2); i++) s += '★';
      return s + (r % 2 ? '½' : '');
    }
    function starLabel(r) {
      r = clampRating(r);
      if (!r) return 'No rating';
      var s = stars(r);
      return (s % 1 ? s.toFixed(1) : String(s)) + (s === 1 ? ' star' : ' stars');
    }
    // A tap at fraction x (0..1) across star i (0..4): the left half is a half star.
    function ratingAt(i, x) { return Math.max(1, Math.min(10, i * 2 + (x < 0.5 ? 1 : 2))); }
    // Ratings typed or imported: '4.5', '★★★★½', '9/10', '4/5', '90%', or a bare
    // number on `scale` (5 stars, 10 points or 100).
    function parseRating(v, scale) {
      if (v == null) return 0;
      if (typeof v === 'number') return numRating(v, scale || 5);
      var s = String(v).trim();
      if (!s) return 0;
      if (/[★☆½]/.test(s)) {
        var full = (s.match(/★/g) || []).length, half = /½/.test(s) ? 1 : 0;
        return clampRating(full * 2 + half);
      }
      var m = /^(-?\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/.exec(s);
      if (m) {
        var den = +m[2].replace(',', '.');
        return den > 0 ? fromStars(+m[1].replace(',', '.') / den * 5) : 0;
      }
      if ((m = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(s))) return fromStars(+m[1].replace(',', '.') / 20);
      if ((m = /^(\d+(?:[.,]\d+)?)$/.exec(s))) return numRating(+m[1].replace(',', '.'), scale || 5);
      return 0;
    }
    function numRating(n, scale) {
      if (!isFinite(n) || n <= 0) return 0;
      if (scale === 10) return fromStars(n / 2);
      if (scale === 100) return fromStars(n / 20);
      return fromStars(n);
    }
    // Which scale a column of bare numbers uses: 5 stars, 10 points or 100.
    function detectScale(values) {
      var max = 0;
      for (var i = 0; i < values.length; i++) {
        var s = values[i] == null ? '' : String(values[i]).trim();
        if (!/^\d+(?:[.,]\d+)?$/.test(s)) continue;
        max = Math.max(max, +s.replace(',', '.'));
      }
      return max > 10 ? 100 : max > 5 ? 10 : 5;
    }
    function avgStars(rs) {
      var n = 0, sum = 0;
      for (var i = 0; i < rs.length; i++) if (rs[i] > 0) { n++; sum += rs[i]; }
      return n ? Math.round(sum / n / 2 * 100) / 100 : 0;
    }

    // ---- records -------------------------------------------------------------------------
    function emptyState() {
      return { v: 1, t: {}, e: {}, l: {}, pins: {}, cfg: { goal: {}, topN: 10, u: 0 }, gone: {} };
    }
    function normTitle(raw) {
      if (!isObj(raw) || typeof raw.id !== 'string' || !TID_RE.test(raw.id)) return null;
      var n = cleanText(raw.n, NAME_MAX);
      if (!n) return null;
      var k = ALL_KINDS.indexOf(raw.k) >= 0 ? raw.k : 'm';
      var t = { id: raw.id, k: k, n: n, c: ts(raw.c), u: ts(raw.u) };
      var y = int(raw.y, 1800, 2200); if (y) t.y = y;
      var by = cleanList(raw.by, BY_MAX, null, MAX_BY); if (by.length) t.by = by;
      var g = cleanList(raw.g, GENRE_MAX, null, MAX_GENRES); if (g.length) t.g = g;
      var rt = int(raw.rt, 1, 2000); if (rt) t.rt = rt;
      var pg = int(raw.pg, 1, 50000); if (pg) t.pg = pg;
      if (typeof raw.im === 'string' && IMDB_RE.test(raw.im)) t.im = raw.im;
      var img = packImg(raw.img); if (img) t.img = img;
      var isbn = cleanIsbn(raw.isbn); if (isbn) t.isbn = isbn;
      var r = clampRating(raw.r); if (r) t.r = r;
      if (flag(raw.lk)) t.lk = 1;
      if (isKey(raw.wa)) { t.wa = raw.wa; t.wp = int(raw.wp, 1, 3) || 2; }
      if (raw.st === 'p' || raw.st === 'd' || raw.st === 'x') t.st = raw.st;
      var at = int(raw.at, 1, 50000); if (at) t.at = at;
      if (Array.isArray(raw.eps)) {
        var eps = raw.eps.slice(0, 80).map(function (x) { return int(x, 0, 999); });
        if (eps.some(function (x) { return x > 0; })) t.eps = eps;
      }
      var ps = int(raw.ps, 1, 99); if (ps) { t.ps = ps; t.pe = int(raw.pe, 0, 999); }
      var nt = cleanLong(raw.nt, NOTE_MAX); if (nt) t.nt = nt;
      if (Array.isArray(raw.qt)) {
        var qt = [];
        raw.qt.forEach(function (q) {
          if (qt.length >= MAX_QUOTES) return;
          var txt = Array.isArray(q) ? q[0] : isObj(q) ? q.t : q, page = Array.isArray(q) ? q[1] : isObj(q) ? q.p : '';
          txt = cleanLong(txt, QUOTE_MAX);
          if (txt) qt.push(page ? [txt, cleanText(page, 12)] : [txt]);
        });
        if (qt.length) t.qt = qt;
      }
      return t;
    }
    function cleanIsbn(v) {
      if (v == null) return '';
      var s = String(v).replace(/[^0-9Xx]/g, '').toUpperCase();
      return /^(\d{9}[\dX]|\d{13})$/.test(s) ? s : '';
    }
    function normEntry(raw) {
      if (!isObj(raw) || typeof raw.id !== 'string' || !ID_RE.test(raw.id)) return null;
      if (typeof raw.t !== 'string' || !TID_RE.test(raw.t) || !isKey(raw.d)) return null;
      var e = { id: raw.id, t: raw.t, d: raw.d, c: ts(raw.c), u: ts(raw.u) };
      var r = clampRating(raw.r); if (r) e.r = r;
      if (flag(raw.lk)) e.lk = 1;
      if (flag(raw.rw)) e.rw = 1;
      var rv = cleanLong(raw.rv, REVIEW_MAX); if (rv) e.rv = rv;
      var sp = cleanLong(raw.sp, SPOIL_MAX); if (sp) e.sp = sp;
      var tg = normTags(raw.tg); if (tg.length) e.tg = tg;
      var wh = cleanText(raw.wh, PLACE_MAX); if (wh) e.wh = wh;
      var wi = cleanText(raw.wi, PLACE_MAX); if (wi) e.wi = wi;
      var ep = cleanText(raw.ep, EP_MAX); if (ep) e.ep = ep;
      var n = int(raw.n, 1, 999); if (n > 1) e.n = n;
      return e;
    }
    function normList(raw) {
      if (!isObj(raw) || typeof raw.id !== 'string' || !ID_RE.test(raw.id)) return null;
      var nm = cleanText(raw.nm, LIST_NAME_MAX);
      if (!nm) return null;
      var L = { id: raw.id, nm: nm, it: [], c: ts(raw.c), u: ts(raw.u) };
      var ds = cleanLong(raw.ds, LIST_DESC_MAX); if (ds) L.ds = ds;
      if (ALL_KINDS.indexOf(raw.k) >= 0) L.k = raw.k;
      if (flag(raw.rk)) L.rk = 1;
      var seen = {};
      (Array.isArray(raw.it) ? raw.it : []).forEach(function (id) {
        if (typeof id === 'string' && TID_RE.test(id) && !seen[id] && L.it.length < MAX_LIST_ITEMS) { seen[id] = 1; L.it.push(id); }
      });
      return L;
    }
    function normPins(raw) {
      var out = {};
      if (!isObj(raw)) return out;
      Object.keys(raw).forEach(function (k) {
        if (!/^(top|worst)-[mtbg]$/.test(k) || !isObj(raw[k])) return;
        var ids = [], seen = {};
        (Array.isArray(raw[k].ids) ? raw[k].ids : []).forEach(function (id) {
          if (typeof id === 'string' && TID_RE.test(id) && !seen[id] && ids.length < 100) { seen[id] = 1; ids.push(id); }
        });
        out[k] = { ids: ids, u: ts(raw[k].u) };
      });
      return out;
    }
    function normCfg(raw) {
      var c = { goal: {}, topN: 10, u: 0 };
      if (!isObj(raw)) return c;
      c.u = ts(raw.u);
      var n = int(raw.topN, 3, 100); if (n) c.topN = n;
      if (isObj(raw.goal)) {
        Object.keys(raw.goal).forEach(function (y) {
          if (!/^\d{4}$/.test(y) || !isObj(raw.goal[y])) return;
          var g = {};
          ['a', 'm', 't', 'b', 'g'].forEach(function (k) { var v = int(raw.goal[y][k], 1, 9999); if (v) g[k] = v; });
          if (Object.keys(g).length) c.goal[y] = g;
        });
      }
      return c;
    }
    // Any blob (older / newer code, hand-edited, partial) → a valid state.
    function normalize(raw, nowS) {
      var s = emptyState();
      if (!isObj(raw)) return s;
      var cutoff = (nowS || 0) - GONE_KEEP, k;
      if (isObj(raw.gone)) for (k in raw.gone) if (own(raw.gone, k) && (TID_RE.test(k) || ID_RE.test(k))) {
        var g = ts(raw.gone[k]);
        if (g && (!nowS || g >= cutoff)) s.gone[k] = g;
      }
      var add = function (arr, map, fn, max) {
        var list = Array.isArray(arr) ? arr : isObj(arr) ? Object.keys(arr).map(function (x) { return arr[x]; }) : [];
        for (var i = 0; i < list.length; i++) {
          var r = fn(list[i]);
          if (!r || (own(s.gone, r.id) && s.gone[r.id] >= r.u)) continue;
          if (own(map, r.id) && map[r.id].u > r.u) continue;
          map[r.id] = r;
        }
        trim(map, max);
      };
      add(raw.t, s.t, normTitle, MAX_TITLES);
      add(raw.e, s.e, normEntry, MAX_ENTRIES);
      add(raw.l, s.l, normList, MAX_LISTS);
      for (k in s.e) if (own(s.e, k) && !own(s.t, s.e[k].t)) delete s.e[k];
      s.pins = normPins(raw.pins);
      s.cfg = normCfg(raw.cfg);
      return s;
    }
    function trim(map, max) {
      var ids = Object.keys(map);
      if (ids.length <= max) return;
      ids.sort(function (a, b) { return map[b].u - map[a].u; });
      for (var i = max; i < ids.length; i++) delete map[ids[i]];
    }
    function byId(a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }
    function vals(map) { return Object.keys(map).map(function (k) { return map[k]; }); }
    function serialize(s) {
      var out = { v: 1, t: vals(s.t).sort(byId), e: vals(s.e).sort(byId), l: vals(s.l).sort(byId) };
      var pk = Object.keys(s.pins).sort();
      if (pk.length) { out.pins = {}; pk.forEach(function (k) { out.pins[k] = s.pins[k]; }); }
      var c = { u: s.cfg.u };
      if (s.cfg.topN !== 10) c.topN = s.cfg.topN;
      if (Object.keys(s.cfg.goal).length) c.goal = s.cfg.goal;
      out.cfg = c;
      var gk = Object.keys(s.gone).sort();
      if (gk.length) { out.gone = {}; gk.forEach(function (k) { out.gone[k] = s.gone[k]; }); }
      return out;
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    function clone(x) { return JSON.parse(JSON.stringify(x)); }

    // ---- merge: newest edit wins per record; ties go to `remote`; tombstones win when newer -----
    function merge(local, remote) {
      var out = emptyState(), k;
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      ['t', 'e', 'l'].forEach(function (part) {
        var L = local[part], R = remote[part], ids = {};
        for (k in L) if (own(L, k)) ids[k] = 1;
        for (k in R) if (own(R, k)) ids[k] = 1;
        for (k in ids) {
          var a = own(L, k) ? L[k] : null, b = own(R, k) ? R[k] : null;
          var r = a && b ? (a.u > b.u ? a : b) : (a || b);
          if (own(out.gone, k) && out.gone[k] >= r.u) continue;
          out[part][k] = clone(r);
        }
      });
      for (k in out.e) if (own(out.e, k) && !own(out.t, out.e[k].t)) delete out.e[k];
      var pk = {};
      for (k in local.pins) if (own(local.pins, k)) pk[k] = 1;
      for (k in remote.pins) if (own(remote.pins, k)) pk[k] = 1;
      for (k in pk) {
        var pa = local.pins[k], pb = remote.pins[k];
        out.pins[k] = clone(pa && pb ? (pa.u > pb.u ? pa : pb) : (pa || pb));
      }
      out.cfg = clone(local.cfg.u > remote.cfg.u ? local.cfg : remote.cfg);
      return out;
    }

    // ---- ids ------------------------------------------------------------------------------
    function manualId(kind, name, year) { return 'x:' + hash(kind + '|' + fold(name) + '|' + (year || '')).slice(0, 16); }
    function freeTitleId(s, id) {
      if (!own(s.t, id) && !own(s.gone, id)) return id;
      for (var i = 2; i < 1000; i++) { var c = id.slice(0, 44) + '-' + i; if (!own(s.t, c) && !own(s.gone, c)) return c; }
      return id + '-' + Date.now().toString(36);
    }
    function newId(prefix) { return (prefix || 'e') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

    // ---- titles --------------------------------------------------------------------------
    // fields: anything a title can hold (from a metadata result or the manual form).
    function upsertTitle(s, fields, nowS) {
      var id = fields.id && TID_RE.test(fields.id) ? fields.id : manualId(fields.k || 'm', fields.n, fields.y);
      var prev = own(s.t, id) ? s.t[id] : null;
      var base = prev ? clone(prev) : { id: id, k: fields.k || 'm', c: nowS };
      ['k', 'n', 'y', 'by', 'g', 'rt', 'pg', 'im', 'img', 'isbn', 'eps'].forEach(function (f) {
        if (fields[f] != null && fields[f] !== '' && !(Array.isArray(fields[f]) && !fields[f].length)) base[f] = fields[f];
      });
      base.u = nowS;
      var t = normTitle(base);
      if (!t) return null;
      if (own(s.gone, id)) delete s.gone[id];
      s.t[id] = t;
      return t;
    }
    // Same kind + same folded name (+ same year when both have one), or the same IMDb id / ISBN.
    function findTitle(s, kind, name, year, im, isbn) {
      var f = fold(name), hit = null, loose = [];
      for (var k in s.t) {
        if (!own(s.t, k)) continue;
        var t = s.t[k];
        if (im && t.im === im) return t;
        if (isbn && t.isbn === isbn) return t;
        if (t.k !== kind || fold(t.n) !== f) continue;
        if (year && t.y) { if (t.y === year) hit = hit || t; }
        else loose.push(t);
      }
      return hit || (loose.length === 1 ? loose[0] : null);
    }
    function editTitle(s, id, fields, nowS) {
      var t = s.t[id];
      if (!t) return null;
      var c = clone(t);
      for (var f in fields) if (own(fields, f)) {
        if (fields[f] == null || fields[f] === '') delete c[f]; else c[f] = fields[f];
      }
      c.u = nowS;
      var n = normTitle(c);
      if (n) s.t[id] = n;
      return n;
    }
    function removeTitle(s, id, nowS) {
      if (!own(s.t, id)) return false;
      delete s.t[id];
      s.gone[id] = nowS;
      for (var k in s.e) if (own(s.e, k) && s.e[k].t === id) { delete s.e[k]; s.gone[k] = nowS; }
      for (k in s.l) if (own(s.l, k) && s.l[k].it.indexOf(id) >= 0) {
        s.l[k].it = s.l[k].it.filter(function (x) { return x !== id; });
        s.l[k].u = nowS;
      }
      for (k in s.pins) if (own(s.pins, k) && s.pins[k].ids.indexOf(id) >= 0) {
        s.pins[k].ids = s.pins[k].ids.filter(function (x) { return x !== id; });
        s.pins[k].u = nowS;
      }
      return true;
    }
    function setRating(s, id, r, nowS) { return editTitle(s, id, { r: clampRating(r) || null }, nowS); }
    function setLike(s, id, on, nowS) { return editTitle(s, id, { lk: on ? 1 : null }, nowS); }
    function setWatch(s, id, on, prio, today, nowS) {
      var t = s.t[id];
      if (!t) return null;
      return editTitle(s, id, on ? { wa: t.wa || today, wp: int(prio, 1, 3) || t.wp || 2 } : { wa: null, wp: null }, nowS);
    }

    // ---- entries --------------------------------------------------------------------------
    function addEntry(s, f, nowS) {
      if (!own(s.t, f.t)) return null;
      var e = normEntry({ id: f.id || newId('e'), t: f.t, d: f.d, r: f.r, lk: f.lk, rw: f.rw, rv: f.rv, sp: f.sp, tg: f.tg, wh: f.wh, wi: f.wi, ep: f.ep, n: f.n, c: nowS, u: nowS });
      if (!e) return null;
      if (own(s.gone, e.id)) delete s.gone[e.id];
      s.e[e.id] = e;
      afterEntry(s, e.t, nowS);
      return e;
    }
    function editEntry(s, id, f, nowS) {
      var e = s.e[id];
      if (!e) return null;
      var c = clone(e);
      for (var k in f) if (own(f, k) && k !== 'id' && k !== 't') { if (f[k] == null || f[k] === '' || f[k] === 0) delete c[k]; else c[k] = f[k]; }
      c.u = nowS;
      var n = normEntry(c);
      if (!n) return null;
      s.e[id] = n;
      afterEntry(s, n.t, nowS);
      return n;
    }
    function removeEntry(s, id, nowS) {
      var e = s.e[id];
      if (!e) return false;
      delete s.e[id];
      s.gone[id] = nowS;
      return true;
    }
    // After a log: the title's rating follows its latest rated entry; a liked
    // entry likes the title; logging a watchlist title takes it off the
    // watchlist; a book / show logged as finished is done.
    function afterEntry(s, tid, nowS) {
      var t = s.t[tid];
      if (!t) return;
      var list = entriesOf(s, tid), ch = {};
      var rated = list.filter(function (e) { return e.r; });
      if (rated.length && rated[0].r !== t.r) ch.r = rated[0].r;
      if (list.length && list[0].lk && !t.lk) ch.lk = 1;
      if (t.wa) { ch.wa = null; ch.wp = null; }
      if ((t.k === 'b' || t.k === 'm') && t.st === 'p') ch.st = null;
      if (Object.keys(ch).length) editTitle(s, tid, ch, nowS);
    }
    function cmpEntryDesc(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : (b.c - a.c) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0); }
    function entriesOf(s, tid) {
      var out = [];
      for (var k in s.e) if (own(s.e, k) && s.e[k].t === tid) out.push(s.e[k]);
      return out.sort(cmpEntryDesc);
    }

    // ---- index: derived lookups, rebuilt after every change -----------------------------------
    function index(s) {
      var ix = { diary: [], byTitle: {}, last: {}, first: {}, cnt: {}, tags: {}, wh: {}, wi: {}, years: [], counts: { m: 0, t: 0, b: 0, g: 0 } };
      var k, yrs = {};
      for (k in s.e) if (own(s.e, k)) ix.diary.push(s.e[k]);
      ix.diary.sort(cmpEntryDesc);
      ix.diary.forEach(function (e) {
        (ix.byTitle[e.t] = ix.byTitle[e.t] || []).push(e);
        if (!ix.last[e.t]) ix.last[e.t] = e.d;
        ix.first[e.t] = e.d;
        ix.cnt[e.t] = (ix.cnt[e.t] || 0) + 1;
        (e.tg || []).forEach(function (g) { ix.tags[g] = (ix.tags[g] || 0) + 1; });
        if (e.wh) ix.wh[e.wh] = (ix.wh[e.wh] || 0) + 1;
        if (e.wi) ix.wi[e.wi] = (ix.wi[e.wi] || 0) + 1;
        yrs[e.d.slice(0, 4)] = 1;
      });
      for (k in s.t) if (own(s.t, k)) ix.counts[s.t[k].k]++;
      ix.years = Object.keys(yrs).sort().reverse();
      return ix;
    }
    function topKeys(map, n) {
      return Object.keys(map).sort(function (a, b) { return map[b] - map[a] || (a < b ? -1 : 1); }).slice(0, n || 20);
    }
    function effRating(s, ix, t) {
      if (t.r) return t.r;
      var es = ix.byTitle[t.id] || [];
      for (var i = 0; i < es.length; i++) if (es[i].r) return es[i].r;
      return 0;
    }

    // ---- Top N / Worst N ------------------------------------------------------------------------
    // Top: rating ↓, liked first, more entries, most recently logged, title A→Z, id.
    // Worst: rating ↑, not liked first, fewer entries, most recently logged, title A→Z, id.
    function rankCmp(s, ix, dir) {
      var top = dir !== 'worst';
      return function (a, b) {
        var ra = effRating(s, ix, a), rb = effRating(s, ix, b);
        if (ra !== rb) return top ? rb - ra : ra - rb;
        var la = a.lk ? 1 : 0, lb = b.lk ? 1 : 0;
        if (la !== lb) return top ? lb - la : la - lb;
        var ca = ix.cnt[a.id] || 0, cb = ix.cnt[b.id] || 0;
        if (ca !== cb) return top ? cb - ca : ca - cb;
        var da = ix.last[a.id] || '', db = ix.last[b.id] || '';
        if (da !== db) return da < db ? 1 : -1;
        var na = fold(a.n), nb = fold(b.n);
        if (na !== nb) return na < nb ? -1 : 1;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      };
    }
    function autoRank(s, ix, kind, dir) {
      var list = [];
      for (var k in s.t) if (own(s.t, k) && (!kind || s.t[k].k === kind) && effRating(s, ix, s.t[k]) > 0) list.push(s.t[k]);
      return list.sort(rankCmp(s, ix, dir));
    }
    // Pinned titles (your order) first, then the automatic ranking; n items.
    function ranked(s, ix, kind, dir, n) {
      var key = (dir === 'worst' ? 'worst' : 'top') + '-' + kind, pin = s.pins[key], out = [], seen = {};
      if (pin) pin.ids.forEach(function (id) {
        var t = s.t[id];
        if (t && t.k === kind && !seen[id]) { seen[id] = 1; out.push({ t: t, pinned: true }); }
      });
      var auto = autoRank(s, ix, kind, dir);
      for (var i = 0; i < auto.length && out.length < n; i++) if (!seen[auto[i].id]) out.push({ t: auto[i], pinned: false });
      return out.slice(0, n);
    }
    function setPins(s, key, ids, nowS) {
      if (!/^(top|worst)-[mtbg]$/.test(key)) return;
      var clean = [], seen = {};
      ids.forEach(function (id) { if (own(s.t, id) && !seen[id] && clean.length < 100) { seen[id] = 1; clean.push(id); } });
      s.pins[key] = { ids: clean, u: nowS };
    }
    function togglePin(s, ix, key, id, n, nowS) {
      var m = /^(top|worst)-([mtbg])$/.exec(key);
      if (!m) return false;
      var cur = s.pins[key] ? s.pins[key].ids.slice() : [];
      var i = cur.indexOf(id);
      if (i >= 0) cur.splice(i, 1);
      else {
        // Pin at its current place: everything above it becomes pinned too, so nothing jumps.
        var list = ranked(s, ix, m[2], m[1], n).map(function (x) { return x.t.id; });
        var at = list.indexOf(id);
        cur = at >= 0 ? list.slice(0, at + 1) : cur.concat([id]);
      }
      setPins(s, key, cur, nowS);
      return i < 0;
    }

    // ---- custom lists ---------------------------------------------------------------------------
    function makeList(s, f, nowS) {
      var L = normList({ id: f.id || newId('l'), nm: f.nm, ds: f.ds, k: f.k, rk: f.rk, it: f.it || [], c: nowS, u: nowS });
      if (!L) return null;
      s.l[L.id] = L;
      return L;
    }
    function editList(s, id, f, nowS) {
      var L = s.l[id];
      if (!L) return null;
      var c = clone(L);
      for (var k in f) if (own(f, k) && k !== 'id') { if (f[k] == null || f[k] === '') delete c[k]; else c[k] = f[k]; }
      c.u = nowS;
      var n = normList(c);
      if (n) s.l[id] = n;
      return n;
    }
    function removeList(s, id, nowS) { if (!own(s.l, id)) return false; delete s.l[id]; s.gone[id] = nowS; return true; }
    function listToggle(s, lid, tid, nowS) {
      var L = s.l[lid];
      if (!L || !own(s.t, tid)) return null;
      var it = L.it.slice(), i = it.indexOf(tid);
      if (i >= 0) it.splice(i, 1); else it.push(tid);
      editList(s, lid, { it: it }, nowS);
      return i < 0;
    }
    function moveItem(arr, from, to) {
      arr = arr.slice();
      if (from < 0 || from >= arr.length) return arr;
      to = Math.max(0, Math.min(arr.length - 1, to));
      arr.splice(to, 0, arr.splice(from, 1)[0]);
      return arr;
    }

    // ---- watchlist + "pick something for tonight" ------------------------------------------------
    function watchlist(s, kind, sort) {
      var out = [];
      for (var k in s.t) if (own(s.t, k) && s.t[k].wa && (!kind || s.t[k].k === kind)) out.push(s.t[k]);
      var byName = function (a, b) { var x = fold(a.n), y = fold(b.n); return x < y ? -1 : x > y ? 1 : (a.id < b.id ? -1 : 1); };
      out.sort(function (a, b) {
        if (sort === 'added') return a.wa !== b.wa ? (a.wa < b.wa ? 1 : -1) : byName(a, b);
        if (sort === 'year') return (b.y || 0) - (a.y || 0) || byName(a, b);
        if (sort === 'title') return byName(a, b);
        return (a.wp || 2) - (b.wp || 2) || (a.wa !== b.wa ? (a.wa < b.wa ? 1 : -1) : byName(a, b));
      });
      return out;
    }
    // f: { kind, maxMin, genre, high, not: [ids] }; rnd() in [0, 1). High priority weighs 3, normal 2, low 1.
    function pickFilter(s, f) {
      f = f || {};
      return watchlist(s, f.kind || '', 'priority').filter(function (t) {
        if (f.maxMin && !(t.rt && t.rt <= f.maxMin)) return false;
        if (f.high && (t.wp || 2) !== 1) return false;
        if (f.genre && !(t.g || []).some(function (g) { return fold(g) === fold(f.genre); })) return false;
        return true;
      });
    }
    function pick(s, f, rnd) {
      var pool = pickFilter(s, f);
      var not = (f && f.not) || [];
      var fresh = pool.filter(function (t) { return not.indexOf(t.id) < 0; });
      if (fresh.length) pool = fresh;
      if (!pool.length) return null;
      var w = pool.map(function (t) { return 4 - (t.wp || 2); }), tot = w.reduce(function (a, b) { return a + b; }, 0);
      var x = (rnd || Math.random)() * tot;
      for (var i = 0; i < pool.length; i++) { x -= w[i]; if (x < 0) return pool[i]; }
      return pool[pool.length - 1];
    }

    // ---- TV + book progress -------------------------------------------------------------------
    function tvTotal(t) { return (t.eps || []).reduce(function (a, b) { return a + b; }, 0); }
    function tvWatched(t) {
      if (!t.ps) return 0;
      var n = 0, eps = t.eps || [];
      for (var i = 0; i < t.ps - 1; i++) n += eps[i] || 0;
      return n + (t.pe || 0);
    }
    function tvNext(t) {
      var eps = t.eps || [], s = t.ps || 0, e = t.pe || 0;
      if (!s) return { s: 1, e: 1 };
      if (eps[s - 1] && e >= eps[s - 1]) return s < eps.length ? { s: s + 1, e: 1 } : null;
      return { s: s, e: e + 1 };
    }
    function epLabel(s, e) { return 'S' + s + (e ? ' E' + e : ''); }
    function setTv(st, id, s, e, nowS) {
      var t = st.t[id];
      if (!t) return null;
      s = int(s, 0, 99); e = int(e, 0, 999);
      var eps = t.eps || [];
      if (s && eps[s - 1]) e = Math.min(e, eps[s - 1]);
      var done = s && eps.length && s === eps.length && eps[s - 1] && e >= eps[s - 1];
      return editTitle(st, id, s ? { ps: s, pe: e, st: done ? 'd' : 'p' } : { ps: null, pe: null }, nowS);
    }

    // ---- stats -------------------------------------------------------------------------------
    function inScope(s, e, year, kind) {
      if (year && e.d.slice(0, 4) !== String(year)) return false;
      var t = s.t[e.t];
      return !!t && (!kind || t.k === kind);
    }
    function minutesOf(t, e) {
      if (!t.rt) return 0;
      if (t.k === 'm') return t.rt;
      if (t.k === 't') return t.rt * (e.n || 1);
      return 0;
    }
    // year: 'YYYY' or '' (all time); kind: 'm' | 't' | 'b' | '' (all).
    function stats(s, ix, year, kind) {
      var es = ix.diary.filter(function (e) { return inScope(s, e, year, kind); });
      var r = {
        count: es.length, titles: 0, minutes: 0, pages: 0, rated: 0, avg: 0, liked: 0, rewatch: 0, reviews: 0,
        hist: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], dow: [0, 0, 0, 0, 0, 0, 0],
        years: {}, decades: {}, genres: [], people: [], byKind: { m: 0, t: 0, b: 0, g: 0 }, first: null, last: null, bestMonth: -1,
      };
      var uniq = {}, gen = {}, ppl = {}, rs = [];
      es.forEach(function (e) {
        var t = s.t[e.t];
        uniq[e.t] = 1;
        r.byKind[t.k]++;
        r.minutes += minutesOf(t, e);
        if (t.k === 'b' && t.pg) r.pages += t.pg;
        if (e.r) { r.rated++; r.hist[e.r - 1]++; rs.push(e.r); }
        if (e.lk) r.liked++;
        if (e.rw) r.rewatch++;
        if (e.rv) r.reviews++;
        r.months[+e.d.slice(5, 7) - 1]++;
        r.dow[dow(e.d)]++;
        var y = e.d.slice(0, 4);
        r.years[y] = (r.years[y] || 0) + 1;
        if (t.y) { var dc = Math.floor(t.y / 10) * 10; r.decades[dc] = (r.decades[dc] || 0) + 1; }
        (t.g || []).forEach(function (g) { gen[g] = (gen[g] || 0) + 1; });
        if (t.k !== 't') (t.by || []).forEach(function (p) { ppl[p] = (ppl[p] || 0) + 1; });
      });
      r.titles = Object.keys(uniq).length;
      r.avg = avgStars(rs);
      r.hours = Math.round(r.minutes / 6) / 10;
      r.genres = topKeys(gen, 8).map(function (g) { return [g, gen[g]]; });
      r.people = topKeys(ppl, 8).filter(function (p) { return ppl[p] > 0; }).map(function (p) { return [p, ppl[p]]; });
      if (es.length) { r.first = es[es.length - 1]; r.last = es[0]; }
      var bm = 0;
      r.months.forEach(function (n, i) { if (n > bm) { bm = n; r.bestMonth = i; } });
      r.streak = streaks(es.map(function (e) { return e.d; }), null);
      return r;
    }
    // Runs of consecutive days (and weeks) with at least one entry. `today`
    // makes `cur` the run that is still alive (ending today or yesterday — today
    // isn't over, so it never breaks a streak).
    function streaks(keys, today, wk) {
      var u = {}, i;
      keys.forEach(function (k) { if (isKey(k)) u[k] = 1; });
      var ds = Object.keys(u).sort();
      var res = { cur: 0, best: 0, bestFrom: '', bestTo: '', days: ds.length, wCur: 0, wBest: 0 };
      if (!ds.length) return res;
      var run = 1, from = ds[0];
      var take = function (to) { if (run > res.best) { res.best = run; res.bestFrom = from; res.bestTo = to; } };
      for (i = 1; i < ds.length; i++) {
        if (diffDays(ds[i], ds[i - 1]) === 1) run++;
        else { take(ds[i - 1]); run = 1; from = ds[i]; }
      }
      take(ds[ds.length - 1]);
      if (today) {
        var last = ds[ds.length - 1], gap = diffDays(today, last);
        res.cur = gap === 0 || gap === 1 ? run : 0;
      }
      var ws = {}, wl;
      ds.forEach(function (k) { ws[weekStart(k, wk)] = 1; });
      wl = Object.keys(ws).sort();
      var wr = 1;
      for (i = 1; i < wl.length; i++) {
        if (diffDays(wl[i], wl[i - 1]) === 7) wr++;
        else { res.wBest = Math.max(res.wBest, wr); wr = 1; }
      }
      res.wBest = Math.max(res.wBest, wr);
      if (today) {
        var wg = diffDays(weekStart(today, wk), wl[wl.length - 1]);
        res.wCur = wg === 0 || wg === 7 ? wr : 0;
      }
      return res;
    }
    // A yearly goal (count of entries) with pace for the current year.
    function goal(s, ix, year, kind, today) {
      var g = s.cfg.goal[year], target = g ? g[kind || 'a'] || 0 : 0;
      var done = ix.diary.filter(function (e) { return inScope(s, e, year, kind); }).length;
      var res = { target: target, done: done, pct: target ? Math.min(1, done / target) : 0, expected: 0, ahead: 0, left: Math.max(0, target - done) };
      if (target && today && today.slice(0, 4) === String(year)) {
        var y = +year, doy = diffDays(today, year + '-01-01') + 1, len = isLeap(y) ? 366 : 365;
        res.expected = Math.round(target * doy / len * 10) / 10;
        res.ahead = Math.round(done - res.expected);
        res.daysLeft = len - doy;
      }
      return res;
    }
    function setGoal(s, year, kind, n, nowS) {
      var c = clone(s.cfg), y = String(year);
      c.goal[y] = c.goal[y] || {};
      var v = int(n, 1, 9999);
      if (v) c.goal[y][kind || 'a'] = v; else delete c.goal[y][kind || 'a'];
      if (!Object.keys(c.goal[y]).length) delete c.goal[y];
      c.u = nowS;
      s.cfg = normCfg(c);
    }
    // Everything the year-in-review page shows.
    function yearReview(s, ix, year, kind, today) {
      var st = stats(s, ix, year, kind);
      var es = ix.diary.filter(function (e) { return inScope(s, e, year, kind); });
      var firstOf = {}, rate = {};
      es.forEach(function (e) { firstOf[e.t] = e.d; if (e.r && !rate[e.t]) rate[e.t] = e.r; });
      var seen = Object.keys(firstOf).map(function (id) { return s.t[id]; });
      var fresh = seen.filter(function (t) { return ix.first[t.id] && ix.first[t.id].slice(0, 4) === String(year); });
      var best = seen.filter(function (t) { return effRating(s, ix, t) > 0; }).sort(rankCmp(s, ix, 'top')).slice(0, 10);
      var worst = seen.filter(function (t) { return effRating(s, ix, t) > 0; }).sort(rankCmp(s, ix, 'worst')).slice(0, 3);
      var newRel = seen.filter(function (t) { return t.y && t.y >= +year - 1; }).length;
      return {
        year: String(year), kind: kind || '', stats: st, best: best, worst: worst, fresh: fresh.length, newReleases: newRel,
        liked: seen.filter(function (t) { return t.lk; }).length, goal: goal(s, ix, String(year), kind, today),
        streak: streaks(es.map(function (e) { return e.d; }), null),
      };
    }

    // ---- search in your own library ------------------------------------------------------------
    function searchLocal(s, q, kind, max) {
      var f = fold(q);
      if (!f) return [];
      var out = [];
      for (var k in s.t) {
        if (!own(s.t, k)) continue;
        var t = s.t[k];
        if (kind && t.k !== kind) continue;
        var n = fold(t.n), sc = n === f ? 0 : n.indexOf(f) === 0 ? 1 : n.indexOf(' ' + f) >= 0 ? 2 : n.indexOf(f) >= 0 ? 3 :
          fold((t.by || []).join(' ')).indexOf(f) >= 0 ? 4 : -1;
        if (sc >= 0) out.push([sc, t]);
      }
      out.sort(function (a, b) { return a[0] - b[0] || (fold(a[1].n) < fold(b[1].n) ? -1 : 1); });
      return out.slice(0, max || 8).map(function (x) { return x[1]; });
    }

    // ---- CSV ----------------------------------------------------------------------------------
    // RFC 4180 with a BOM, CRLF / LF / CR, quoted fields with "" and the
    // delimiter (comma, semicolon or tab) detected from the first line.
    function parseCSV(text) {
      text = String(text || '').replace(/^﻿/, '');
      var first = text.split(/\r\n|\n|\r/, 1)[0] || '', delim = ',';
      var counts = { ',': 0, ';': 0, '\t': 0 }, q = false;
      for (var i = 0; i < first.length; i++) {
        var ch = first[i];
        if (ch === '"') q = !q; else if (!q && own(counts, ch)) counts[ch]++;
      }
      if (counts[';'] > counts[delim]) delim = ';';
      if (counts['\t'] > counts[delim]) delim = '\t';
      var rows = [], row = [], f = '', inQ = false, j = 0, n = text.length;
      while (j < n) {
        var c = text[j];
        if (inQ) {
          if (c === '"') { if (text[j + 1] === '"') { f += '"'; j += 2; continue; } inQ = false; j++; continue; }
          f += c; j++; continue;
        }
        if (c === '"' && f === '') { inQ = true; j++; continue; }
        if (c === delim) { row.push(f); f = ''; j++; continue; }
        if (c === '\r' || c === '\n') {
          row.push(f); f = '';
          rows.push(row); row = [];
          j += c === '\r' && text[j + 1] === '\n' ? 2 : 1;
          continue;
        }
        f += c; j++;
      }
      if (f !== '' || row.length) { row.push(f); rows.push(row); }
      return rows.filter(function (r) { return r.length > 1 || (r[0] || '').trim() !== ''; });
    }
    function csvCell(v) {
      var s = v == null ? '' : String(v);
      if (/^[=+@]/.test(s) || /^-[^\d.]/.test(s)) s = "'" + s;     // never a spreadsheet formula
      return /[",\r\n]|^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    function toCSV(rows) { return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n'; }
    function unformula(s) { return /^'[=+@-]/.test(s) ? s.slice(1) : s; }

    var FIELDS = [
      ['name', ['name', 'title', 'film', 'movie', 'filmtitle', 'movietitle', 'show', 'series', 'book', 'booktitle', 'originaltitle']],
      ['year', ['year', 'releaseyear', 'yearreleased', 'released', 'yearpublished', 'originalpublicationyear', 'publicationyear', 'releasedate']],
      ['kind', ['kind', 'type', 'mediatype', 'media', 'format', 'category', 'titletype']],
      ['rating', ['rating', 'myrating', 'yourrating', 'stars', 'score', 'rating10', 'rating5']],
      ['date', ['watcheddate', 'datewatched', 'dateread', 'readdate', 'datefinished', 'finished', 'loggeddate', 'diarydate', 'watched', 'date', 'dateplayed']],
      ['review', ['review', 'myreview', 'reviewtext', 'notes', 'note', 'comment', 'comments']],
      ['spoiler', ['spoiler', 'spoilers', 'spoilertext']],
      ['tags', ['tags', 'tag', 'labels', 'bookshelves', 'shelves']],
      ['liked', ['liked', 'like', 'favorite', 'favourite', 'fav', 'heart', 'loved']],
      ['rewatch', ['rewatch', 'rewatched', 'reread', 'isrewatch', 'replay']],
      ['creator', ['director', 'directors', 'author', 'authors', 'creator', 'creators', 'by', 'network']],
      ['imdb', ['imdb', 'imdbid', 'const', 'tconst', 'imdbconst']],
      ['isbn', ['isbn13', 'isbn', 'isbn10']],
      ['where', ['where', 'location', 'venue', 'place', 'platform', 'service']],
      ['with', ['with', 'withwhom', 'watchedwith', 'company', 'people']],
      ['episode', ['episode', 'ep', 'season']],
      ['pages', ['pages', 'numberofpages', 'pagecount']],
      ['runtime', ['runtime', 'runtimemins', 'runtimeminutes', 'minutes', 'length', 'duration']],
      ['status', ['status', 'shelf', 'exclusiveshelf', 'list']],
    ];
    function hkey(h) { return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
    // { field: columnIndex | -1 } from a header row; earlier synonyms win.
    function guessMapping(headers) {
      var keys = headers.map(hkey), map = {}, used = {};
      FIELDS.forEach(function (f) {
        map[f[0]] = -1;
        for (var i = 0; i < f[1].length; i++) {
          var at = keys.indexOf(f[1][i]);
          if (at >= 0 && !used[at]) { map[f[0]] = at; used[at] = 1; return; }
        }
      });
      return map;
    }
    function kindFrom(v) {
      var s = String(v || '').toLowerCase();
      if (!s.trim()) return '';
      if (/book|novel|read|ebook|audio/.test(s)) return 'b';
      if (/tv|show|series|episode|season|mini/.test(s)) return 't';
      if (/game/.test(s)) return 'g';
      if (/film|movie|feature|short|cinema|documentary/.test(s)) return 'm';
      return '';
    }
    function yes(v) { return /^(1|y|yes|true|x|✓|♥|❤|liked)$/i.test(String(v == null ? '' : v).trim()); }
    // Rows → titles and entries. opts: { kind, scale (0 = detect), noDate: 'auto' | 'watch' | 'skip', today, nowS }.
    // Undated rows: 'auto' rates a rated row and puts an unrated one on the watchlist.
    // Titles and entries get ids hashed from their content, so importing the
    // same file twice (or on two devices) adds nothing new.
    function importRows(s, rows, map, opts) {
      opts = opts || {};
      var nowS = opts.nowS || 1, today = opts.today || localKey();
      var col = function (row, f) { var i = map[f]; return i != null && i >= 0 && i < row.length ? unformula(String(row[i] == null ? '' : row[i]).trim()) : ''; };
      var scale = opts.scale || detectScale(rows.map(function (r) { return col(r, 'rating'); }));
      var res = { rows: rows.length, entries: 0, titles: 0, watch: 0, rated: 0, dupes: 0, skipped: 0, scale: scale };
      var touched = {};
      rows.forEach(function (row) {
        var name = cleanText(col(row, 'name'), NAME_MAX);
        if (!name) { res.skipped++; return; }
        var kind = kindFrom(col(row, 'kind')) || opts.kind || 'm';
        var year = parseYear(col(row, 'year'));
        var im = (/tt\d{5,10}/.exec(col(row, 'imdb')) || [''])[0];
        var isbn = cleanIsbn(col(row, 'isbn'));
        var d = parseDate(col(row, 'date'));
        var r = parseRating(col(row, 'rating'), scale), lk = yes(col(row, 'liked')) ? 1 : 0;
        var wants = /want|to.?read|to.?watch|watchlist|backlog|plan/.test(col(row, 'status').toLowerCase());
        var mode = wants ? 'watch' : d ? '' : opts.noDate || 'auto';
        if (mode === 'skip') { res.skipped++; return; }
        var t = findTitle(s, kind, name, year, im, isbn);
        var fields = { k: kind, n: name, y: year || null, im: im || null, isbn: isbn || null,
          by: cleanList(col(row, 'creator'), BY_MAX, null, MAX_BY), pg: int(col(row, 'pages'), 1, 50000) || null, rt: int(col(row, 'runtime'), 1, 2000) || null };
        if (!t) {
          fields.id = freeTitleId(s, im ? 'im:' + im : isbn ? 'ib:' + isbn : manualId(kind, name, year));
          t = upsertTitle(s, fields, nowS);
          if (!t) { res.skipped++; return; }
          res.titles++;
        } else {
          var fill = {};
          ['y', 'im', 'isbn', 'pg', 'rt'].forEach(function (f) { if (fields[f] && !t[f]) fill[f] = fields[f]; });
          if (fields.by.length && !t.by) fill.by = fields.by;
          if (Object.keys(fill).length) t = editTitle(s, t.id, fill, nowS);
        }
        if (mode) {
          if (mode === 'auto' && (r || lk)) {
            editTitle(s, t.id, { r: r || t.r || null, lk: lk || t.lk || null }, nowS);
            res.rated++;
          } else if (!t.wa) { setWatch(s, t.id, true, 2, today, nowS); res.watch++; }
          else res.dupes++;
          return;
        }
        var rv = cleanLong(col(row, 'review'), REVIEW_MAX);
        var eid = 'i' + hash(t.id + '|' + d + '|' + r + '|' + rv.slice(0, 60)).slice(0, 18);
        var dupe = own(s.e, eid) || (entriesOf(s, t.id).some(function (e) { return e.d === d && (e.r || 0) === r && (e.rv || '') === rv; }));
        if (dupe || own(s.gone, eid)) { res.dupes++; return; }
        var e = normEntry({ id: eid, t: t.id, d: d, r: r, lk: lk, rw: yes(col(row, 'rewatch')) ? 1 : 0, rv: rv, sp: col(row, 'spoiler'),
          tg: col(row, 'tags'), wh: col(row, 'where'), wi: col(row, 'with'), ep: col(row, 'episode'), c: nowS, u: nowS });
        if (!e) { res.skipped++; return; }
        s.e[e.id] = e;
        touched[t.id] = 1;
        res.entries++;
      });
      Object.keys(touched).forEach(function (id) { afterEntry(s, id, nowS); });
      return res;
    }
    var DIARY_COLS = ['Date', 'Name', 'Year', 'Kind', 'Rating', 'Liked', 'Rewatch', 'Review', 'Spoiler', 'Tags', 'Where', 'With', 'Episode', 'Creator', 'IMDb', 'ISBN', 'Pages', 'Runtime'];
    function ratingCell(r) { return r ? String(stars(r)) : ''; }
    function diaryRows(s, ix, kind, year) {
      var rows = [DIARY_COLS];
      ix.diary.slice().reverse().forEach(function (e) {
        if (!inScope(s, e, year, kind)) return;
        var t = s.t[e.t];
        rows.push([e.d, t.n, t.y || '', KINDS[t.k].label, ratingCell(e.r), e.lk ? 'Yes' : '', e.rw ? 'Yes' : '', e.rv || '', e.sp || '',
          (e.tg || []).join(', '), e.wh || '', e.wi || '', e.ep || '', (t.by || []).join(', '), t.im || '', t.isbn || '', t.pg || '', t.rt || '']);
      });
      return rows;
    }
    function watchRows(s, kind) {
      var rows = [['Name', 'Year', 'Kind', 'Status', 'Priority', 'Added', 'Creator', 'IMDb', 'ISBN', 'Pages', 'Runtime']];
      watchlist(s, kind, 'added').reverse().forEach(function (t) {
        rows.push([t.n, t.y || '', KINDS[t.k].label, 'Watchlist', ['High', 'Normal', 'Low'][(t.wp || 2) - 1], t.wa, (t.by || []).join(', '), t.im || '', t.isbn || '', t.pg || '', t.rt || '']);
      });
      return rows;
    }

    // ---- Markdown for the note --------------------------------------------------------------------
    function mdEsc(s) { return String(s == null ? '' : s).replace(/([\\`*_\[\]|])/g, '\\$1'); }
    function titleLine(t) { return mdEsc(t.n) + (t.y ? ' (' + t.y + ')' : ''); }
    function mdReview(s, e) {
      var t = s.t[e.t];
      if (!t) return '';
      var K = KINDS[t.k], head = '### ' + titleLine(t) + (e.r ? ' ' + starText(e.r) : '') + (e.lk ? ' ♥' : '');
      var meta = [K.verb + ' ' + fmtDate(e.d)];
      if (e.ep) meta.push(e.ep);
      if (e.rw) meta.push(K.again.toLowerCase());
      if (e.wi) meta.push('with ' + mdEsc(e.wi));
      if (e.wh) meta.push('at ' + mdEsc(e.wh));
      var out = [head, '*' + meta.join(' · ') + '*'];
      if (e.rv) out.push('', e.rv);
      if (e.sp) out.push('', 'Spoilers: ||' + e.sp.replace(/\n+/g, ' ') + '||');
      if (e.tg && e.tg.length) out.push('', e.tg.map(function (g) { return '#' + g.replace(/\s+/g, '-'); }).join(' '));
      return out.join('\n');
    }
    function mdItems(s, ix, ts, numbered) {
      return ts.map(function (t, i) {
        var r = effRating(s, ix, t);
        return (numbered ? (i + 1) + '. ' : '- ') + '**' + titleLine(t) + '**' + (t.by && t.k !== 't' ? ' — ' + mdEsc(t.by[0]) : '') + (r ? ' ' + starText(r) : '') + (t.lk ? ' ♥' : '');
      }).join('\n');
    }
    function mdList(s, ix, name, ts, numbered, desc) {
      return '### ' + mdEsc(name) + '\n' + (desc ? '\n' + desc + '\n' : '') + '\n' + (ts.length ? mdItems(s, ix, ts, numbered) : '*(empty)*');
    }
    function mdWatchlist(s, ix, kind) {
      var w = watchlist(s, kind, 'priority');
      return '### ' + (kind ? KINDS[kind].want : 'Watchlist') + '\n\n' + (w.length ? w.map(function (t) {
        return '- [ ] ' + titleLine(t) + ((t.wp || 2) === 1 ? ' ⚑' : '');
      }).join('\n') : '*(empty)*');
    }
    function fmtHours(min) { var h = min / 60; return h >= 100 ? Math.round(h).toLocaleString('en-US') : h >= 10 ? String(Math.round(h)) : String(Math.round(h * 10) / 10); }
    function mdYear(s, ix, rv) {
      var st = rv.stats, K = rv.kind ? KINDS[rv.kind] : null, out = [];
      out.push('## ' + rv.year + ' in review' + (K ? ' — ' + K.plural : ''));
      var bits = [plural(st.count, 'entry', 'entries')];
      if (st.titles !== st.count) bits.push(plural(st.titles, 'title'));
      if (st.minutes) bits.push(fmtHours(st.minutes) + ' hours watched');
      if (st.pages) bits.push(st.pages.toLocaleString('en-US') + ' pages read');
      if (st.avg) bits.push('average ' + st.avg.toFixed(1) + '★');
      out.push('', bits.join(' · '));
      if (!K) {
        var kinds = KIND_ORDER.filter(function (k) { return st.byKind[k]; }).map(function (k) { return plural(st.byKind[k], KINDS[k].noun); });
        if (kinds.length) out.push('', kinds.join(', '));
      }
      if (rv.goal.target) out.push('', 'Goal: ' + rv.goal.done + ' of ' + rv.goal.target + (rv.goal.done >= rv.goal.target ? ' ✓' : ''));
      if (rv.best.length) out.push('', '**Favorites**', '', mdItems(s, ix, rv.best.slice(0, 10), true));
      var extra = [];
      if (st.bestMonth >= 0) extra.push('Busiest month: ' + MONTHS[st.bestMonth] + ' (' + st.months[st.bestMonth] + ')');
      if (st.genres.length) extra.push('Top genre: ' + st.genres[0][0]);
      if (st.people.length) extra.push('Most ' + (rv.kind === 'b' ? 'read author' : rv.kind === 'm' ? 'watched director' : 'logged creator') + ': ' + st.people[0][0] + ' (' + st.people[0][1] + ')');
      if (rv.streak.best > 1) extra.push('Longest streak: ' + rv.streak.best + ' days');
      if (st.rewatch) extra.push('Rewatches / rereads: ' + st.rewatch);
      if (extra.length) out.push('', extra.map(function (x) { return '- ' + x; }).join('\n'));
      if (st.first) out.push('', 'First: ' + titleLine(s.t[st.first.t]) + ' (' + fmtDate(st.first.d, { year: false }) + ') · Last: ' + titleLine(s.t[st.last.t]) + ' (' + fmtDate(st.last.d, { year: false }) + ')');
      return out.join('\n');
    }
    // Where to put a block at the cursor: on a blank line in place, else after the line, with blank lines around.
    function insertPlan(lineText, lineFrom, lineTo, prevText, nextText, block) {
      var blank = function (x) { return x != null && !/\S/.test(x); };
      if (blank(lineText)) {
        var pre = prevText != null && !blank(prevText) ? '\n' : '';
        var post = nextText != null && !blank(nextText) ? '\n' : '';
        return { from: lineFrom, to: lineTo, insert: pre + block + post, cursor: pre.length + block.length };
      }
      var tail = nextText != null && !blank(nextText) ? '\n' : '';
      return { from: lineTo, to: lineTo, insert: '\n\n' + block + tail, cursor: 2 + block.length };
    }

    // ---- JSON backup ---------------------------------------------------------------------------
    function toJSON(s, when) { return { app: 'cade-mediadiary', v: 1, exported: when || '', data: serialize(s) }; }
    function fromJSON(obj, nowS) {
      if (!isObj(obj)) return null;
      var raw = isObj(obj.data) ? obj.data : obj;
      if (!raw.t && !raw.e) return null;
      return normalize(raw, nowS);
    }
    function syncBytes(s) { return JSON.stringify(serialize(s)).length; }

    return {
      KINDS: KINDS, KIND_ORDER: KIND_ORDER, ALL_KINDS: ALL_KINDS, MON: MON, MONTHS: MONTHS, DOW: DOW, SYNC_CAP: SYNC_CAP, FIELDS: FIELDS, DIARY_COLS: DIARY_COLS,
      REVIEW_MAX: REVIEW_MAX, SPOIL_MAX: SPOIL_MAX, NOTE_MAX: NOTE_MAX, QUOTE_MAX: QUOTE_MAX, MAX_QUOTES: MAX_QUOTES, NAME_MAX: NAME_MAX, MAX_LIST_ITEMS: MAX_LIST_ITEMS,
      toMs: toMs, isKey: isKey, addDays: addDays, diffDays: diffDays, dow: dow, localKey: localKey, weekStart: weekStart, isLeap: isLeap,
      fmtDate: fmtDate, monthLabel: monthLabel, parseDate: parseDate, parseYear: parseYear, plural: plural, fmtHours: fmtHours,
      cleanText: cleanText, cleanLong: cleanLong, cleanTag: cleanTag, normTags: normTags, cleanIsbn: cleanIsbn, fold: fold, hash: hash, hue: hue,
      packImg: packImg, unpackImg: unpackImg,
      clampRating: clampRating, stars: stars, fromStars: fromStars, starText: starText, starLabel: starLabel, ratingAt: ratingAt,
      parseRating: parseRating, detectScale: detectScale, avgStars: avgStars,
      emptyState: emptyState, normalize: normalize, serialize: serialize, same: same, merge: merge, clone: clone,
      normTitle: normTitle, normEntry: normEntry, manualId: manualId, freeTitleId: freeTitleId, newId: newId,
      upsertTitle: upsertTitle, findTitle: findTitle, editTitle: editTitle, removeTitle: removeTitle, setRating: setRating, setLike: setLike, setWatch: setWatch,
      addEntry: addEntry, editEntry: editEntry, removeEntry: removeEntry, entriesOf: entriesOf,
      index: index, topKeys: topKeys, effRating: effRating, rankCmp: rankCmp, autoRank: autoRank, ranked: ranked, setPins: setPins, togglePin: togglePin,
      makeList: makeList, editList: editList, removeList: removeList, listToggle: listToggle, moveItem: moveItem,
      watchlist: watchlist, pickFilter: pickFilter, pick: pick,
      tvTotal: tvTotal, tvWatched: tvWatched, tvNext: tvNext, epLabel: epLabel, setTv: setTv,
      stats: stats, streaks: streaks, goal: goal, setGoal: setGoal, yearReview: yearReview, minutesOf: minutesOf,
      searchLocal: searchLocal,
      parseCSV: parseCSV, toCSV: toCSV, guessMapping: guessMapping, kindFrom: kindFrom, importRows: importRows, diaryRows: diaryRows, watchRows: watchRows,
      mdReview: mdReview, mdList: mdList, mdItems: mdItems, mdWatchlist: mdWatchlist, mdYear: mdYear, insertPlan: insertPlan,
      toJSON: toJSON, fromJSON: fromJSON, syncBytes: syncBytes,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  /*__UI__*/
})();
