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
      m: { k: 'm', label: 'Film', plural: 'Films', icon: '🎬', verb: 'Watched', did: 'watched', again: 'Rewatch', want: 'To watch', by: 'Director', byPl: 'Directors', noun: 'film', nouns: 'films' },
      t: { k: 't', label: 'TV', plural: 'TV', icon: '📺', verb: 'Watched', did: 'watched', again: 'Rewatch', want: 'To watch', by: 'Network', byPl: 'Networks', noun: 'show', nouns: 'shows' },
      b: { k: 'b', label: 'Book', plural: 'Books', icon: '📖', verb: 'Read', did: 'read', again: 'Reread', want: 'Want to read', by: 'Author', byPl: 'Authors', noun: 'book', nouns: 'books' },
      g: { k: 'g', label: 'Game', plural: 'Games', icon: '🎮', verb: 'Played', did: 'played', again: 'Replay', want: 'Backlog', by: 'Studio', byPl: 'Studios', noun: 'game', nouns: 'games' },
    };
    var KIND_ORDER = ['m', 't', 'b'];
    var WORST_BELOW = 8;   // half stars: worst lists hold titles rated under four stars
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
    function afterEntry(s, tid, nowS, known) {
      var t = s.t[tid];
      if (!t) return;
      var list = known ? known.slice().sort(cmpEntryDesc) : entriesOf(s, tid), ch = {};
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
      // A worst list is for the misses: four stars and up stay off it (unless pinned there).
      if (dir === 'worst') auto = auto.filter(function (t) { return effRating(s, ix, t) < WORST_BELOW; });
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
    // Genres across titles → [[genre, count]], most common first (ties by name).
    function genreCounts(ts) {
      var n = {}, name = {};
      ts.forEach(function (t) {
        var seen = {};
        (t && t.g || []).forEach(function (g) { var k = fold(g); if (!k || seen[k]) return; seen[k] = 1; n[k] = (n[k] || 0) + 1; if (!name[k]) name[k] = g; });
      });
      return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).map(function (k) { return [name[k], n[k]]; });
    }
    function hasGenre(t, g) { var k = fold(g); return !k || !!(t && (t.g || []).some(function (x) { return fold(x) === k; })); }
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
      // Lookups built once (a big import would otherwise rescan every title and entry per row).
      var byName = {}, byIm = {}, byIsbn = {}, ents = {};
      var addIdx = function (t) {
        var nk = t.k + '|' + fold(t.n);
        (byName[nk] = byName[nk] || []).push(t.id);
        if (t.im) byIm[t.im] = t.id;
        if (t.isbn) byIsbn[t.isbn] = t.id;
      };
      for (var k0 in s.t) if (own(s.t, k0)) addIdx(s.t[k0]);
      for (var k1 in s.e) if (own(s.e, k1)) (ents[s.e[k1].t] = ents[s.e[k1].t] || []).push(s.e[k1]);
      var find = function (kind, name, year, im, isbn) {
        if (im && s.t[byIm[im]]) return s.t[byIm[im]];
        if (isbn && s.t[byIsbn[isbn]]) return s.t[byIsbn[isbn]];
        var hit = null, loose = [];
        (byName[kind + '|' + fold(name)] || []).forEach(function (id) {
          var t = s.t[id];
          if (!t) return;
          if (year && t.y) { if (t.y === year) hit = hit || t; } else loose.push(t);
        });
        return hit || (loose.length === 1 ? loose[0] : null);
      };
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
        var t = find(kind, name, year, im, isbn);
        var fields = { k: kind, n: name, y: year || null, im: im || null, isbn: isbn || null,
          by: cleanList(col(row, 'creator'), BY_MAX, null, MAX_BY), pg: int(col(row, 'pages'), 1, 50000) || null, rt: int(col(row, 'runtime'), 1, 2000) || null };
        if (!t) {
          fields.id = freeTitleId(s, im ? 'im:' + im : isbn ? 'ib:' + isbn : manualId(kind, name, year));
          t = upsertTitle(s, fields, nowS);
          if (!t) { res.skipped++; return; }
          addIdx(t);
          res.titles++;
        } else {
          var fill = {};
          ['y', 'im', 'isbn', 'pg', 'rt'].forEach(function (f) { if (fields[f] && !t[f]) fill[f] = fields[f]; });
          if (fields.by.length && !t.by) fill.by = fields.by;
          if (Object.keys(fill).length) {
            t = editTitle(s, t.id, fill, nowS);
            if (t.im) byIm[t.im] = t.id;
            if (t.isbn) byIsbn[t.isbn] = t.id;
          }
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
        var dupe = own(s.e, eid) || ((ents[t.id] || []).some(function (e) { return e.d === d && (e.r || 0) === r && (e.rv || '') === rv; }));
        if (dupe || own(s.gone, eid)) { res.dupes++; return; }
        var e = normEntry({ id: eid, t: t.id, d: d, r: r, lk: lk, rw: yes(col(row, 'rewatch')) ? 1 : 0, rv: rv, sp: col(row, 'spoiler'),
          tg: col(row, 'tags'), wh: col(row, 'where'), wi: col(row, 'with'), ep: col(row, 'episode'), c: nowS, u: nowS });
        if (!e) { res.skipped++; return; }
        s.e[e.id] = e;
        (ents[t.id] = ents[t.id] || []).push(e);
        touched[t.id] = 1;
        res.entries++;
      });
      Object.keys(touched).forEach(function (id) { afterEntry(s, id, nowS, ents[id]); });
      return res;
    }
    var DIARY_COLS = ['Date', 'Name', 'Year', 'Kind', 'Rating', 'Liked', 'Rewatch', 'Review', 'Spoiler', 'Tags', 'Where', 'With', 'Episode', 'Creator', 'IMDb', 'ISBN', 'Pages', 'Runtime'];
    // A pasted list ("- Title", "1. Title (2019)", "Title [TV]", one per line) → [{ q, y, k }].
    // k is a kind hint ('m' | 't' | 'b' | ''): from a tag on the line, a "Season 2" suffix, a
    // "TV:" prefix, or a heading line such as "Movies:" that applies to the lines below it.
    var BULK_MAX = 200;
    function hintKind(s) {
      s = String(s || '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (/^(tv|tv shows?|tv series|shows?|series|mini ?series|miniseries|television|tv show|docuseries|anime)$/.test(s)) return 't';
      if (/^(films?|movies?|feature|documentary|doc|cinema)$/.test(s)) return 'm';
      if (/^(books?|novels?|reading|read|ebook|audiobook)$/.test(s)) return 'b';
      return '';
    }
    function parseList(text) {
      var out = [], seen = {}, section = '';
      String(text == null ? '' : text).split(/\r\n?|\n|\u2028/).forEach(function (raw) {
        if (out.length >= BULK_MAX) return;
        var s = String(raw).split('\t')[0].replace(/ /g, ' ').trim();
        if (!s) return;
        // Bullets, numbering and checkboxes (repeated: "- [ ] 1. Title").
        for (var i = 0; i < 4; i++) {
          var b = s.replace(/^(?:[-*•·◦▪▫‣⁃–—+>]+|\d{1,3}[.)\]:]|\(\d{1,3}\)|\[[ xX✓✔]?\]|[☐☑☒✓✔])\s*/, '');
          if (b === s) break;
          s = b;
        }
        s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^[*_`~"“]+|[*_`~"”]+$/g, '').trim();
        // "Movies:" / "## TV" headings set the kind for the lines below.
        var head = /^#{0,6}\s*([^:#]{1,24}?)\s*:?\s*$/.exec(s), hk = head && (/:\s*$/.test(s) || /^#/.test(raw.trim())) ? hintKind(head[1]) : '';
        if (hk) { section = hk; return; }
        s = s.replace(/^#{1,6}\s+/, '');
        var k = '', y = 0, m;
        if ((m = /^(tv|tv show|show|series|film|movie|book)\s*[:\-–—]\s*(.+)$/i.exec(s))) { k = hintKind(m[1]); s = m[2]; }
        s = s.replace(/\s*(?:[★☆½]+|\d(?:\.\d)?\s*\/\s*(?:5|10))\s*$/, '');
        // Trailing tags: "(2019)", "[TV]", "(2019 film)", "(TV series, 2022)", "(US)", " - 2019".
        for (var j = 0; j < 3; j++) {
          m = /^(.+?)\s*[(\[]([^()\[\]]{1,30})[)\]]\s*$/.exec(s);
          if (!m) break;
          var bits = m[2].split(/[,;/]|\s+/).filter(Boolean), yy = 0, kk = '', rest = [];
          bits.forEach(function (w) {
            if (/^(1[89]\d\d|20\d\d|21\d\d)$/.test(w)) yy = +w;
            else if (hintKind(w)) kk = kk || hintKind(w);
            else if (/^(us|uk|usa|au|nz|ca|american|british)$/i.test(w)) return;
            else rest.push(w);
          });
          var restK = hintKind(rest.join(' '));
          if (rest.length && !restK) break;
          kk = kk || restK;
          y = y || yy; k = k || kk; s = m[1];
        }
        if ((m = /^(.+?)\s+[-–—]\s+(1[89]\d\d|20\d\d|21\d\d)$/.exec(s))) { s = m[1]; y = y || +m[2]; }
        if ((m = /^(.+?)[\s,:-]+(?:s(?:eason)?\s*\d{1,2}(?:\s*e(?:p(?:isode)?)?\s*\d{1,3})?|series \d{1,2})$/i.exec(s))) { s = m[1]; k = k || 't'; }
        s = s.replace(/[\s,;:.\-–—]+$/, '').trim();
        var q = cleanText(s, NAME_MAX);
        if (!q || !/[\p{L}\p{N}]/u.test(q)) return;
        k = k || section;
        var key = fold(q) + '|' + y + '|' + k;
        if (own(seen, key)) return;
        seen[key] = 1;
        out.push({ q: q, y: y, k: k });
      });
      return out;
    }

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
        rows.push([t.n, t.y || '', KINDS[t.k].label, 'To watch', ['High', 'Normal', 'Low'][(t.wp || 2) - 1], t.wa, (t.by || []).join(', '), t.im || '', t.isbn || '', t.pg || '', t.rt || '']);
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
      return '### ' + (kind ? KINDS[kind].want : 'To watch') + '\n\n' + (w.length ? w.map(function (t) {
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
      searchLocal: searchLocal, genreCounts: genreCounts, hasGenre: hasGenre,
      parseList: parseList, BULK_MAX: BULK_MAX, parseCSV: parseCSV, toCSV: toCSV, guessMapping: guessMapping, kindFrom: kindFrom, importRows: importRows, diaryRows: diaryRows, watchRows: watchRows,
      mdReview: mdReview, mdList: mdList, mdItems: mdItems, mdWatchlist: mdWatchlist, mdYear: mdYear, insertPlan: insertPlan,
      toJSON: toJSON, fromJSON: fromJSON, syncBytes: syncBytes,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('mediadiary.css');
  var BASE = (function () { try { return Cade.baseURL(); } catch (e) { return './txt/widgets/mediadiary/'; } })();

  var K = Model.KINDS, KO = Model.KIND_ORDER;
  var PANEL_ID = 'mediadiary-panel';
  var TITLE = '🎞️ Media Diary';
  var PREFS_KEY = 'cade-mediadiary-prefs';
  var SHADOW_KEY = 'mediadiary:shadow';
  var POSTER_PFX = 'mediadiary:p:';
  var CHUNK = 60;
  var VIEWS = [['watch', 'To watch'], ['diary', 'Reviews'], ['lists', 'Lists'], ['stats', 'Stats']];
  var SORTS = [['priority', 'Priority'], ['added', 'Recently added'], ['year', 'Release year'], ['title', 'Title']];
  var PRIO = { 1: 'High', 2: 'Normal', 3: 'Low' };
  var HUES = ['teal', 'blue', 'green', 'amber', 'orange', 'pink', 'purple'];

  var I = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.1 4.1 0 0 1 12 7.3a4.1 4.1 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 0 1 13-5.1M19.5 12a7.5 7.5 0 0 1-13 5.1"/><path d="M17.8 3.5v3.7h-3.7M6.2 20.5v-3.7h3.7"/></svg>',
    dice: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01M12 12h.01" stroke-width="2.6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 4h5l-.8 5.5 3.3 3.2H7l3.3-3.2L9.5 4zM12 12.7V20"/></svg>',
    grip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01" stroke-width="2.8"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5h4l10-10-4-4-10 10v4zM13 7l4 4"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8.5l4 4v13H6z"/><path d="M14.5 3.5v4h4M9 12h6.5M9 15.5h4.5"/></svg>',
    out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 5H19v5.5M19 5l-8 8M17 14v5H5V7h5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14v10H9.5L5 19.5z"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 20.5v-16M6.5 4.5h11l-2.2 4 2.2 4h-11"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7M6.5 7l1 13h9l1-13"/></svg>',
    image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4.5" width="16" height="15" rx="2"/><path d="M4 16l4.5-4.5 4 4 2.5-2.5L20 18"/><circle cx="15" cy="9" r="1.4"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/></svg>',
    upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4.5M7.5 9L12 4.5 16.5 9M5 15.5v4h14v-4"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5V15M7.5 10.5L12 15l4.5-4.5M5 15.5v4h14v-4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5l10 6.5-10 6.5z"/></svg>',
    quote: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17.5c2.5-1 3.5-3 3.5-6V7H5v5h3M14.5 17.5c2.5-1 3.5-3 3.5-6V7h-4.5v5h3"/></svg>',
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  };

  var blob = null, state = null, ix = null, P = null;
  var prefs = { kind: '', view: 'watch', wsort: 'priority', wk: 0, posters: true, sYear: null };
  var persistT = 0, sizeT = 0, sizeInfo = null, sizeWarned = false, shadowLoaded = false, netP = null;
  var searchCache = new Map();
  var posterMem = new Map(), posterLoading = {}, posterQueue = [], posterActive = 0;

  // ---- small utils ------------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function today() { return Model.localKey(new Date()); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2000); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function coarse() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function offline() {
    try { if (Cade.net && Cade.net.online === false) return true; } catch (e) {}
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  }
  function typing() {
    var a = document.activeElement;
    return !!(P && a && P.el.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|range)$/.test(a.type))));
  }
  function wantName(k) { return k === 'b' ? 'Want to read' : 'To watch'; }
  // "to watch" / "to read": after a count, "Nothing" or "your" (… list).
  function wantShort(k) { return k === 'b' ? 'to read' : 'to watch'; }
  function loadPrefs() {
    try {
      var p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null');
      if (p && typeof p === 'object') {
        if (p.kind === '' || KO.indexOf(p.kind) >= 0) prefs.kind = p.kind;
        if (VIEWS.some(function (v) { return v[0] === p.view; })) prefs.view = p.view;
        if (SORTS.some(function (s) { return s[0] === p.wsort; })) prefs.wsort = p.wsort;
        if (p.wk === 0 || p.wk === 1) prefs.wk = p.wk;
        if (p.posters === false) prefs.posters = false;
      }
    } catch (e) {}
  }
  function savePrefs() {
    try { Cade.store.set(PREFS_KEY, JSON.stringify({ kind: prefs.kind, view: prefs.view, wsort: prefs.wsort, wk: prefs.wk, posters: prefs.posters })); } catch (e) {}
  }
  function idb() { return Cade.idbStore || null; }

  // ---- data: synced blob + shadow copy (merged per record) -----------------------------------
  function load() {
    blob = Cade.syncedBlob('mediadiary', { onChange: onRemote });
    state = Model.normalize(blob.get(), nowS());
    ix = Model.index(state);
    loadShadow();
  }
  // Edits a remote copy replaced while the widget wasn't loaded come back from the shadow.
  function loadShadow() {
    if (shadowLoaded || !idb()) return;
    shadowLoaded = true;
    idb().get(SHADOW_KEY).then(function (sh) {
      if (!sh || !state) return;
      var merged = Model.merge(Model.normalize(sh, nowS()), state);
      if (!Model.same(merged, state)) { state = merged; changed(); refreshSoon(); }
    }).catch(function () {});
  }
  function changed(noSave) {
    ix = Model.index(state);
    if (!noSave) { clearTimeout(persistT); persistT = setTimeout(flush, 300); }
  }
  function flush() {
    if (!persistT) return;
    clearTimeout(persistT); persistT = 0;
    var ser = Model.serialize(state);
    try { blob.set(ser); } catch (e) {}
    try { if (idb()) idb().set(SHADOW_KEY, ser).catch(function () {}); } catch (e) {}
    clearTimeout(sizeT);
    sizeT = setTimeout(function () { measure(ser); }, 1500);
  }
  function onRemote(data) {
    var remote = Model.normalize(data, nowS());
    state = Model.merge(state || Model.emptyState(), remote);
    if (!Model.same(state, remote)) changed();
    else {
      ix = Model.index(state);
      try { if (idb()) idb().set(SHADOW_KEY, Model.serialize(state)).catch(function () {}); } catch (e) {}
    }
    refreshSoon();
  }
  function refreshSoon() {
    if (!P) return;
    if (P.view === 'title' && !state.t[P.tid]) { P.view = 'diary'; P.stack = []; }
    if (P.view === 'list' && !/^(top|worst)-/.test(P.list) && !state.l[P.list]) { P.view = 'lists'; P.stack = []; }
    if (isMin() || document.hidden || P.sheetKind || typing() || P.drag) { P.dirty = true; return; }
    render();
  }
  // The sync cap is on the compressed + encrypted copy: estimate it with gzip (base64 adds a third).
  function measure(ser) {
    var json = JSON.stringify(ser), bytes;
    try { bytes = new TextEncoder().encode(json); } catch (e) { bytes = { length: json.length }; }
    var done = function (enc) {
      var was = sizeInfo ? sizeInfo.pct >= 0.9 : false;
      sizeInfo = { raw: bytes.length, enc: enc, pct: enc / Model.SYNC_CAP };
      if (was !== sizeInfo.pct >= 0.9 && P && P.view === 'diary') refreshSoon();
      if (sizeInfo.pct >= 0.8 && !sizeWarned) {
        sizeWarned = true;
        toast('Media Diary is at ' + Math.round(sizeInfo.pct * 100) + '% of what sync can carry — see ⋯ › Sync', 'error', 5000);
      }
      if (P && P.sheetKind === 'menu') renderSizeMeter();
    };
    try {
      if (typeof CompressionStream === 'function' && bytes instanceof Uint8Array) {
        new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
          .then(function (b) { done(Math.ceil((b.byteLength + 16) * 4 / 3)); }, function () { done(Math.ceil(bytes.length * 0.45)); });
        return;
      }
    } catch (e) {}
    done(Math.ceil(bytes.length * 0.45));
  }

  // ---- metadata sources (lazy) -------------------------------------------------------------------
  function loadNet() {
    if (window.__mediaDiaryNet) return Promise.resolve(window.__mediaDiaryNet);
    if (netP) return netP;
    netP = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = BASE + 'mediadiary-net.js';
      s.async = true;
      s.onload = function () { if (window.__mediaDiaryNet) resolve(window.__mediaDiaryNet); else { netP = null; reject(new Error('sources')); } };
      s.onerror = function () { netP = null; s.remove(); reject(new Error('sources')); };
      document.head.appendChild(s);
    });
    return netP;
  }
  function net() { return window.__mediaDiaryNet || null; }

  // ---- posters: cached per device in idbStore, downscaled JPEG data URLs ---------------------------
  function hueOf(t) { return HUES[Model.hue(t.n || t.id)]; }
  function initials(n) {
    var w = String(n || '').replace(/^(the|a|an)\s+/i, '').split(/\s+/).filter(Boolean);
    return w.length ? (w.length > 1 ? w[0].charAt(0) + w[1].charAt(0) : w[0].slice(0, 2)) : '?';
  }
  function posterHtml(t, size) {
    var src = posterMem.get(t.id);
    return '<span class="mdy-pst ' + (size || 'sm') + ' mdy-h-' + hueOf(t) + (src ? ' has' : '') + '" data-pid="' + esc(t.id) + '" aria-hidden="true">' +
      '<i>' + esc(size === 'lg' ? t.n : initials(t.n)) + '</i>' +
      (src ? '<img alt="" draggable="false" decoding="async" src="' + esc(src) + '">' : '') + '</span>';
  }
  function memSet(id, src) {
    posterMem.delete(id);
    posterMem.set(id, src);
    if (posterMem.size > 500) posterMem.delete(posterMem.keys().next().value);
  }
  function applyPoster(id, src) {
    if (!P) return;
    var els = P.el.querySelectorAll('.mdy-pst[data-pid="' + cssEsc(id) + '"]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], img = el.querySelector('img');
      if (!src) { if (img) img.remove(); el.classList.remove('has'); continue; }
      if (img && img.getAttribute('src') === src) continue;
      if (!img) { img = document.createElement('img'); img.alt = ''; img.draggable = false; img.decoding = 'async'; el.appendChild(img); }
      img.onerror = onImgError;
      img.src = src;
      el.classList.add('has');
    }
  }
  function onImgError() { var p = this.parentNode; this.remove(); if (p) p.classList.remove('has'); }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }
  function posterFor(id) {
    if (posterMem.has(id)) return Promise.resolve(posterMem.get(id));
    if (posterLoading[id]) return posterLoading[id];
    var t = state.t[id];
    var p = (idb() ? idb().get(POSTER_PFX + id).catch(function () { return null; }) : Promise.resolve(null)).then(function (v) {
      var cached = v && typeof v === 'object' && typeof v.d === 'string' ? v : null;
      if (cached && (cached.u === 'local' || !t || cached.u === (t.img || ''))) return cached.d;
      if (!t || !t.img) return cached ? cached.d : '';
      if (offline()) return cached ? cached.d : '';
      return fetchPoster(id, t.img).catch(function () { return cached ? cached.d : Model.unpackImg(t.img); });
    }).then(function (src) {
      delete posterLoading[id];
      if (src) memSet(id, src);
      return src;
    }, function () { delete posterLoading[id]; return ''; });
    posterLoading[id] = p;
    return p;
  }
  // Fetch (CORS) → downscale on a canvas → JPEG data URL → idbStore. Four at a time.
  function fetchPoster(id, packed) {
    return new Promise(function (resolve, reject) {
      posterQueue.push(function () {
        var url = Model.unpackImg(packed);
        if (!url) { reject(new Error('no url')); return Promise.resolve(); }
        return fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.blob();
        }).then(function (b) { return shrink(b, 200, 300); }).then(function (d) {
          if (idb()) idb().set(POSTER_PFX + id, { u: packed, d: d, at: Date.now() }).then(function (ok) { if (ok === false) idb().remove(POSTER_PFX + id); }).catch(function () {});
          resolve(d);
        }).catch(reject);
      });
      pumpPosters();
    });
  }
  function pumpPosters() {
    while (posterActive < 4 && posterQueue.length) {
      var job = posterQueue.shift();
      posterActive++;
      job().then(done, done);
    }
    function done() { posterActive--; pumpPosters(); }
  }
  function shrink(fileOrBlob, maxW, maxH) {
    var make = typeof createImageBitmap === 'function' ? createImageBitmap(fileOrBlob) : new Promise(function (res, rej) {
      var u = URL.createObjectURL(fileOrBlob), im = new Image();
      im.onload = function () { URL.revokeObjectURL(u); res(im); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('image')); };
      im.src = u;
    });
    return make.then(function (img) {
      var w = img.width, h = img.height;
      if (!w || !h) throw new Error('image');
      var sc = Math.min(1, maxW / w, maxH / h), cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
      var c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      var g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, cw, ch);
      if (img.close) img.close();
      return c.toDataURL('image/jpeg', 0.82);
    });
  }
  var posterIO = null;
  function hydratePosters(root) {
    if (!P || !prefs.posters) return;
    var els = (root || P.el).querySelectorAll('.mdy-pst[data-pid]:not(.has):not(.seen)');
    if (!posterIO && 'IntersectionObserver' in window) {
      posterIO = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (!en.isIntersecting) return;
          posterIO.unobserve(en.target);
          var id = en.target.getAttribute('data-pid');
          posterFor(id).then(function (src) { if (src) applyPoster(id, src); });
        });
      }, { root: null, rootMargin: '240px' });
    }
    for (var i = 0; i < els.length; i++) {
      var el = els[i], id = el.getAttribute('data-pid');
      el.classList.add('seen');
      if (posterMem.has(id)) { applyPoster(id, posterMem.get(id)); continue; }
      if (!state.t[id]) continue;
      if (posterIO) posterIO.observe(el);
      else loadPoster(id);
    }
  }
  function loadPoster(id) { posterFor(id).then(function (src) { if (src) applyPoster(id, src); }); }
  function setLocalCover(id, file) {
    return shrink(file, 240, 360).then(function (d) {
      memSet(id, d);
      applyPoster(id, d);
      return idb() ? idb().set(POSTER_PFX + id, { u: 'local', d: d, at: Date.now() }) : false;
    });
  }
  function dropCover(id) {
    posterMem.delete(id);
    return idb() ? idb().remove(POSTER_PFX + id).catch(function () {}) : Promise.resolve();
  }
  function clearPosterCache() {
    if (!idb()) return Promise.resolve(0);
    return idb().keys().then(function (keys) {
      var mine = keys.filter(function (k) { return k.indexOf(POSTER_PFX) === 0; });
      return Promise.all(mine.map(function (k) {
        return idb().get(k).then(function (v) { if (!v || v.u !== 'local') { posterMem.delete(k.slice(POSTER_PFX.length)); return idb().remove(k).then(function () { return 1; }); } return 0; });
      })).then(function (n) { return n.reduce(function (a, b) { return a + b; }, 0); });
    });
  }

  // ---- shared bits of markup ---------------------------------------------------------------------
  function starsHtml(r, cls) {
    if (!r) return '';
    return '<span class="mdy-stars' + (cls ? ' ' + cls : '') + '" title="' + Model.starLabel(r) + '" aria-label="' + Model.starLabel(r) + '">' + Model.starText(r) + '</span>';
  }
  function kindChip(k) { return '<span class="mdy-kc mdy-kc-' + k + '">' + esc(K[k].label) + '</span>'; }
  // The interactive rating: five stars, halves by tapping the left or right half.
  function rateInput(r, act, label) {
    var s = '';
    for (var i = 0; i < 5; i++) {
      var f = Math.max(0, Math.min(2, r - i * 2));
      s += '<span class="mdy-st" data-i="' + i + '"><i style="width:' + (f * 50) + '%">★</i>★</span>';
    }
    return '<span class="mdy-rate" role="slider" tabindex="0" data-act="' + act + '" data-r="' + r + '" aria-label="' + esc(label || 'Rating') + '" aria-valuemin="0" aria-valuemax="5" aria-valuenow="' + Model.stars(r) + '" aria-valuetext="' + Model.starLabel(r) + '">' + s + '</span>';
  }
  function setRateEl(el, r) {
    el.setAttribute('data-r', r);
    el.setAttribute('aria-valuenow', Model.stars(r));
    el.setAttribute('aria-valuetext', Model.starLabel(r));
    var st = el.querySelectorAll('.mdy-st i');
    for (var i = 0; i < st.length; i++) st[i].style.width = (Math.max(0, Math.min(2, r - i * 2)) * 50) + '%';
  }
  function ml(text) { return '<span class="mdy-ml">' + text + '</span>'; }
  function emptyHtml(icon, title, text, btns) {
    return '<div class="mdy-empty"><div class="mdy-empty-i" aria-hidden="true">' + icon + '</div><b>' + title + '</b><p>' + text + '</p>' + (btns ? '<div class="mdy-empty-b">' + btns + '</div>' : '') + '</div>';
  }
  function byLine(t) { return (t.by || []).slice(0, 2).join(', '); }
  function metaBits(t) {
    var b = [];
    if (t.y) b.push(String(t.y));
    if (t.k === 'm' && t.rt) b.push(fmtRuntime(t.rt));
    if (t.k === 't' && t.eps) b.push(Model.plural(t.eps.length, 'season'));
    if (t.k === 'b' && t.pg) b.push(t.pg + ' pages');
    return b;
  }
  // 'S1E3' watched as 3 in a row → 'S1 E1–3'.
  function epShow(ep, n) {
    var m = /^S(\d+)(?:E(\d+))?$/i.exec(ep || '');
    if (!m) return ep + (n > 1 ? ' ×' + n : '');
    if (!m[2]) return 'S' + m[1] + (n > 1 ? ' · ' + n + ' eps' : '');
    var e = +m[2];
    return n > 1 && e - n + 1 >= 1 ? 'S' + m[1] + ' E' + (e - n + 1) + '–' + e : 'S' + m[1] + ' E' + e + (n > 1 ? ' ×' + n : '');
  }
  function fmtRuntime(m) { return m >= 60 ? (Math.floor(m / 60) + 'h ' + (m % 60 ? (m % 60) + 'm' : '')).trim() : m + 'm'; }
  function fmtKB(b) { return b >= 1024 * 100 ? Math.round(b / 1024) + ' KB' : (Math.round(b / 102.4) / 10) + ' KB'; }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }

  // ---- chrome: kind tabs (the top-level split) + view tabs / sub header -----------------------------
  function renderChrome() {
    var total = Object.keys(state.t).length;
    var kinds = [['', 'All', total]].concat(KO.map(function (k) { return [k, K[k].plural, ix.counts[k]]; }));
    P.kindsEl.innerHTML = kinds.map(function (x) {
      var on = P.kind === x[0];
      return '<button type="button" role="tab" class="mdy-kt' + (on ? ' on' : '') + '" data-act="kind" data-k="' + x[0] + '" aria-selected="' + on + '">' +
        esc(x[1]) + (x[2] ? '<span class="mdy-kn">' + num(x[2]) + '</span>' : '') + '</button>';
    }).join('');
    var sub = P.view === 'search' || P.view === 'title' || P.view === 'list' || P.view === 'year';
    P.viewsEl.hidden = sub;
    P.subEl.hidden = !sub;
    if (!sub) {
      P.viewsEl.innerHTML = VIEWS.map(function (v) {
        var on = P.view === v[0], label = v[0] === 'watch' ? (P.kind === 'b' ? 'To read' : 'To watch') : v[1];
        return '<button type="button" role="tab" class="mdy-vt' + (on ? ' on' : '') + '" data-act="view" data-v="' + v[0] + '" aria-selected="' + on + '">' + label + '</button>';
      }).join('');
      return;
    }
    if (P.view === 'search') {
      if (!P.subEl.querySelector('.mdy-q')) {
        P.subEl.innerHTML = '<button type="button" class="mdy-ib" data-act="back" aria-label="Back" title="Back (Esc)">' + I.back + '</button>' +
          '<label class="mdy-search">' + I.search + '<input type="search" class="mdy-q" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search titles"></label>' +
          '<button type="button" class="mdy-ib sm" data-act="q-clear" aria-label="Clear search" title="Clear" hidden>' + I.x + '</button>';
        P.qEl = P.subEl.querySelector('.mdy-q');
        P.qX = P.subEl.querySelector('[data-act="q-clear"]');
        P.qEl.value = P.q || '';
      }
      P.qEl.placeholder = P.kind === 'b' ? 'Search books by title, author or ISBN…' : P.kind === 't' ? 'Search TV shows…' : P.kind === 'm' ? 'Search films…' : 'Search films, shows and books…';
      P.qX.hidden = !P.q;
      return;
    }
    var title = P.view === 'title' ? (state.t[P.tid] ? state.t[P.tid].n : '') : P.view === 'year' ? P.yYear + ' in review' : listName(P.list);
    P.subEl.innerHTML = '<button type="button" class="mdy-ib" data-act="back" aria-label="Back" title="Back (Esc)">' + I.back + '</button>' +
      '<span class="mdy-subt">' + esc(title) + '</span>' + subTools();
    P.qEl = null;
  }
  function subTools() {
    if (P.view === 'title') return '<button type="button" class="mdy-ib" data-act="title-more" aria-label="More for this title" title="Cover, details, insert, delete">' + I.more + '</button>';
    if (P.view === 'list') return '<button type="button" class="mdy-ib" data-act="list-insert" aria-label="Insert this list into the note" title="Insert into the note">' + I.note + '</button>' +
      (isRankKey(P.list) ? '' : '<button type="button" class="mdy-ib" data-act="list-edit" aria-label="Edit list" title="Rename, describe, delete">' + I.edit + '</button>');
    if (P.view === 'year') return '<button type="button" class="mdy-ib" data-act="year-insert" aria-label="Insert into the note" title="Insert into the note">' + I.note + '</button>';
    return '';
  }
  function isRankKey(k) { return /^(top|worst)-[mtbg]$/.test(k || ''); }
  function listName(key) {
    var m = /^(top|worst)-([mtbg])$/.exec(key || '');
    if (m) return (m[1] === 'top' ? 'Top ' : 'Worst ') + state.cfg.topN + ' ' + K[m[2]].nouns;
    return state.l[key] ? state.l[key].nm : '';
  }

  // ---- render -------------------------------------------------------------------------------------
  function viewKey() { return P.view + ':' + (P.view === 'title' ? P.tid : P.view === 'list' ? P.list : P.view === 'year' ? P.yYear : '') + ':' + P.kind; }
  function render() {
    if (!P) return;
    P.dirty = false;
    P.root.classList.toggle('mdy-nopst', !prefs.posters);
    var oldKey = P.shownKey, key = viewKey();
    if (oldKey) P.scrolls[oldKey] = P.main.scrollTop;
    var hadFocus = P.root.contains(document.activeElement) && document.activeElement !== P.root && !P.sheet.contains(document.activeElement);
    renderChrome();
    if (P.view === 'search') renderSearch();
    else {
      var v = P.view;
      var html = v === 'watch' ? watchHtml() : v === 'lists' ? listsHtml() : v === 'stats' ? statsHtml() : v === 'title' ? titleHtml() :
        v === 'list' ? listHtml() : v === 'year' ? yearHtml() : diaryHtml();
      P.main.innerHTML = html;
      P.main.scrollTop = P.scrolls[key] || 0;
      afterRender();
    }
    P.shownKey = key;
    // The focused control was replaced: keep focus in the panel so keys (Esc, /) still reach it.
    if (hadFocus && !P.root.contains(document.activeElement)) { try { P.root.focus({ preventScroll: true }); } catch (e) {} }
  }
  function afterRender() {
    hydratePosters(P.main);
    var more = P.main.querySelector('.mdy-more');
    if (P.moreIO) { P.moreIO.disconnect(); P.moreIO = null; }
    if (more && 'IntersectionObserver' in window) {
      P.moreIO = new IntersectionObserver(function (ents) { if (ents.some(function (e) { return e.isIntersecting; })) appendMore(); }, { root: P.main, rootMargin: '400px' });
      P.moreIO.observe(more);
    }
  }
  // Long lists render in chunks: the next chunk is appended (nothing above it re-renders).
  function appendMore() {
    if (!P) return;
    var more = P.main.querySelector('.mdy-more');
    if (!more) return;
    var html = '', done = false;
    if (P.view === 'diary' && P.dList) {
      var to = Math.min(P.dList.length, P.dShown + CHUNK);
      html = diaryChunk(P.dShown, to);
      P.dShown = to; done = to >= P.dList.length;
      P.main.querySelector('.mdy-diary').insertAdjacentHTML('beforeend', html);
    } else if (P.view === 'watch' && P.wList) {
      var to2 = Math.min(P.wList.length, P.wShown + CHUNK);
      html = P.wList.slice(P.wShown, to2).map(watchCard).join('');
      P.wShown = to2; done = to2 >= P.wList.length;
      P.main.querySelector('.mdy-grid').insertAdjacentHTML('beforeend', html);
    } else done = true;
    if (done) { more.remove(); if (P.moreIO) { P.moreIO.disconnect(); P.moreIO = null; } }
    hydratePosters(P.main);
  }

  // ---- Diary ---------------------------------------------------------------------------------------
  function diaryList(noGenre) {
    if (!P.kind && (!P.genre || noGenre)) return ix.diary;
    return ix.diary.filter(function (e) { var t = state.t[e.t]; return t && (!P.kind || t.k === P.kind) && (noGenre || Model.hasGenre(t, P.genre)); });
  }
  // Genre chips over these titles; the chosen one stays shown even when none of them has it.
  function genreBar(ts) {
    if (!ts.length) return '';
    var gs = Model.genreCounts(ts);
    if (P.genre && !gs.some(function (g) { return Model.fold(g[0]) === Model.fold(P.genre); })) gs.unshift([P.genre, 0]);
    if (!gs.length) return '';
    var on = Model.fold(P.genre);
    return '<div class="mdy-chips mdy-gchips" role="tablist" aria-label="Genre">' + [['', 'All genres', 0]].concat(gs.map(function (g) { return [g[0], g[0], g[1]]; })).map(function (c) {
      var sel = Model.fold(c[0]) === on;
      return '<button type="button" role="tab" class="mdy-chip' + (sel ? ' on' : '') + '" data-act="genre" data-g="' + esc(c[0]) + '" aria-selected="' + sel + '">' + esc(c[1]) +
        (c[2] ? '<span class="mdy-kn">' + c[2] + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function diaryHtml() {
    var list = diaryList();
    P.dList = list; P.dLastMonth = '';
    P.dMonthN = {};
    list.forEach(function (e) { var m = e.d.slice(0, 7); P.dMonthN[m] = (P.dMonthN[m] || 0) + 1; });
    var titles = {}, every = diaryList(true);
    every.forEach(function (e) { titles[e.t] = state.t[e.t]; });
    var head = sizeBanner() + nowStrip() + yearLine(list) + genreBar(Object.keys(titles).map(function (id) { return titles[id]; }));
    if (P.genre && !list.length && every.length) return head + '<div class="mdy-none">No reviews of ' + esc(P.genre) + ' titles' + (P.kind ? ' among ' + K[P.kind].nouns : '') + '.</div>';
    if (!list.length) {
      var kk = P.kind ? K[P.kind] : null;
      return head + emptyHtml('🎞️', kk ? 'No ' + kk.nouns + ' logged yet' : 'No reviews yet',
        'Search a ' + (kk ? kk.noun : 'film, show or book') + ', then log it with a date, a rating in half stars, a ♥ and a few words. ' +
        'Every watch or read gets its own entry, grouped here by month.',
        '<button type="button" class="mdy-btn primary" data-act="search">' + I.plus + ' Log something</button>' +
        '<button type="button" class="mdy-btn" data-act="bulk">' + I.list + ' Paste a list</button>' +
        '<button type="button" class="mdy-btn" data-act="import">' + I.upload + ' Import a CSV</button>');
    }
    P.dShown = Math.min(CHUNK, list.length);
    return head + '<div class="mdy-diary">' + diaryChunk(0, P.dShown) + '</div>' + (P.dShown < list.length ? '<div class="mdy-more" aria-hidden="true"></div>' : '');
  }
  function diaryChunk(from, to) {
    var out = '';
    for (var i = from; i < to; i++) {
      var e = P.dList[i], ym = e.d.slice(0, 7);
      if (ym !== P.dLastMonth) {
        P.dLastMonth = ym;
        out += '<div class="mdy-mo"><span>' + esc(Model.monthLabel(ym)) + '</span><span class="mdy-cnt">' + P.dMonthN[ym] + '</span></div>';
      }
      out += entryRow(e);
    }
    return out;
  }
  function entryRow(e) {
    var t = state.t[e.t];
    if (!t) return '';
    var d = new Date(Model.toMs(e.d)), meta = '';
    meta += e.r ? starsHtml(e.r) : '<span class="mdy-nr">no rating</span>';
    if (e.lk) meta += '<span class="mdy-ic lk" title="Liked">' + I.heart + '</span>';
    if (e.rw) meta += '<span class="mdy-ic" title="' + K[t.k].again + '">' + I.again + '</span>';
    if (e.rv) meta += '<span class="mdy-ic" title="Has a review">' + I.chat + '</span>';
    if (e.ep) meta += '<span class="mdy-ep">' + esc(epShow(e.ep, e.n)) + '</span>';
    else if (e.n > 1) meta += '<span class="mdy-ep">×' + e.n + '</span>';
    if (!P.kind) meta += kindChip(t.k);
    return '<div class="mdy-row" data-act="open" data-id="' + esc(t.id) + '" data-e="' + e.id + '" role="button" tabindex="0">' +
      '<span class="mdy-day"><b>' + d.getUTCDate() + '</b><span>' + Model.DOW[d.getUTCDay()] + '</span></span>' + posterHtml(t, 'sm') +
      '<span class="mdy-rtx"><span class="mdy-rn"><span class="mdy-nm">' + esc(t.n) + '</span>' + (t.y ? '<span class="mdy-yr">' + t.y + '</span>' : '') + '</span>' +
      '<span class="mdy-rm">' + meta + '</span></span>' +
      '<button type="button" class="mdy-ib sm" data-act="edit-entry" data-e="' + e.id + '" aria-label="Edit this entry" title="Edit entry">' + I.edit + '</button></div>';
  }
  function nowStrip() {
    var list = [];
    for (var k in state.t) if (state.t[k].st === 'p' && (!P.kind || state.t[k].k === P.kind)) list.push(state.t[k]);
    if (!list.length) return '';
    list.sort(function (a, b) { return b.u - a.u; });
    return '<div class="mdy-sec">' + ml(P.kind === 'b' ? 'Reading now' : P.kind ? 'Watching now' : 'In progress') + '</div><div class="mdy-now">' + list.slice(0, 12).map(function (t) {
      var prog = t.k === 't' ? (t.ps ? Model.epLabel(t.ps, t.pe) : 'Started') : t.k === 'b' ? (t.at ? 'p. ' + t.at + (t.pg ? ' / ' + t.pg : '') : 'Reading') : 'Started';
      var pct = t.k === 't' && Model.tvTotal(t) ? Model.tvWatched(t) / Model.tvTotal(t) : t.k === 'b' && t.pg && t.at ? t.at / t.pg : 0;
      return '<button type="button" class="mdy-nowc" data-act="open" data-id="' + esc(t.id) + '">' + posterHtml(t, 'md') +
        '<span class="mdy-nowp"><i style="width:' + Math.round(Math.min(1, pct) * 100) + '%"></i></span><span class="mdy-cn">' + esc(t.n) + '</span><span class="mdy-cy">' + esc(prog) + '</span></button>';
    }).join('') + '</div>';
  }
  function yearLine(list) {
    if (!list.length) return '';
    var y = today().slice(0, 4), n = 0, dates = [];
    list.forEach(function (e) { if (e.d.slice(0, 4) === y) n++; dates.push(e.d); });
    var st = Model.streaks(dates, today(), prefs.wk), g = Model.goal(state, ix, y, P.kind, today());
    var bits = '<b>' + y + '</b><span>' + Model.plural(n, 'entry', 'entries') + '</span>';
    if (st.cur > 1) bits += '<span title="Days in a row with an entry">🔥 ' + st.cur + '-day streak</span>';
    else if (st.wCur > 1) bits += '<span title="Weeks in a row with an entry">🔥 ' + st.wCur + ' weeks</span>';
    if (g.target) bits += '<span class="mdy-gl"><span class="mdy-gbar"><i style="width:' + Math.round(g.pct * 100) + '%"></i></span>' + g.done + '/' + g.target + '</span>';
    return '<button type="button" class="mdy-yline" data-act="view" data-v="stats" title="Open stats">' + bits + '</button>';
  }
  function sizeBanner() {
    if (!sizeInfo || sizeInfo.pct < 0.9) return '';
    return '<div class="mdy-warn" role="status">' + (sizeInfo.pct >= 1 ? 'Too big to sync — changes stay on this device.' : 'Nearly too big to sync (' + Math.round(sizeInfo.pct * 100) + '%).') +
      ' Long reviews and notes take the most room. <button type="button" class="mdy-link" data-act="menu">Details</button></div>';
  }

  // ---- Watchlist -------------------------------------------------------------------------------------
  function watchCard(t) {
    var p = t.wp || 2;
    return '<button type="button" class="mdy-card" data-act="open" data-id="' + esc(t.id) + '">' + posterHtml(t, 'md') +
      (p === 1 ? '<span class="mdy-prio" title="High priority">' + I.flag + '</span>' : '') +
      '<span class="mdy-cn">' + esc(t.n) + '</span><span class="mdy-cy">' + esc([t.y || '', P.kind ? '' : K[t.k].label].filter(Boolean).join(' · ')) + (p === 3 ? ' · low' : '') + '</span></button>';
  }
  function watchHtml() {
    var all = Model.watchlist(state, P.kind, prefs.wsort);
    var list = P.genre ? all.filter(function (t) { return Model.hasGenre(t, P.genre); }) : all;
    P.wList = list;
    if (!all.length) {
      return emptyHtml('🍿', 'Nothing ' + wantShort(P.kind) + ' yet',
        'Search with ＋ and tap ' + (P.kind === 'b' ? '“Want to read”' : '“To watch”') + ', or add from any title’s page. Then let the dice pick for tonight.',
        '<button type="button" class="mdy-btn primary" data-act="search">' + I.plus + ' Find something</button>' +
        '<button type="button" class="mdy-btn" data-act="bulk">' + I.list + ' Paste a list</button>');
    }
    var mins = 0;
    list.forEach(function (t) { if (t.k === 'm' && t.rt) mins += t.rt; });
    P.wShown = Math.min(CHUNK, list.length);
    return '<div class="mdy-bar"><button type="button" class="mdy-btn icon" data-act="pick" aria-label="Pick for tonight" title="Pick for tonight">' + I.dice + '</button>' +
      '<button type="button" class="mdy-btn primary" data-act="search" title="Find a title to add">' + I.plus + ' Add</button><span class="mdy-sp"></span>' +
      '<label class="mdy-sel"><span class="mdy-ml">Sort</span><select data-k="wsort" aria-label="Sort the list">' +
      SORTS.map(function (s) { return '<option value="' + s[0] + '"' + (prefs.wsort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label></div>' +
      genreBar(all) +
      '<div class="mdy-fine">' + Model.plural(list.length, 'title') + (P.genre ? ' in ' + esc(P.genre) : '') + (mins ? ' · about ' + Model.fmtHours(mins) + ' h of film' : '') + '</div>' +
      (list.length ? '' : '<div class="mdy-none">Nothing ' + wantShort(P.kind) + ' is tagged ' + esc(P.genre) + '.</div>') +
      '<div class="mdy-grid">' + list.slice(0, P.wShown).map(watchCard).join('') + '</div>' + (P.wShown < list.length ? '<div class="mdy-more" aria-hidden="true"></div>' : '');
  }

  // ---- Lists ---------------------------------------------------------------------------------------------
  function strip(ts) {
    var s = ts.slice(0, 5).map(function (t) { return posterHtml(t, 'xs'); }).join('');
    for (var i = ts.length; i < 5; i++) s += '<span class="mdy-pst xs mdy-ghost" aria-hidden="true"></span>';
    return '<span class="mdy-strip">' + s + '</span>';
  }
  function rankCard(k, dir) {
    var n = state.cfg.topN, items = Model.ranked(state, ix, k, dir, n), key = dir + '-' + k;
    var pins = items.filter(function (x) { return x.pinned; }).length;
    return '<button type="button" class="mdy-lcard" data-act="list" data-l="' + key + '">' + strip(items.map(function (x) { return x.t; })) +
      '<b>' + (dir === 'top' ? 'My top ' : 'My worst ') + n + ' ' + K[k].nouns + '</b>' +
      '<span>' + (items.length ? Model.plural(items.length, K[k].noun) + (pins ? ' · ' + pins + ' pinned' : ' · by rating') : dir === 'worst' && ix.counts[k] ? 'Nothing under four stars yet' : 'Rate some ' + K[k].nouns + ' to fill this') + '</span></button>';
  }
  function listsHtml() {
    var kinds = P.kind ? [P.kind] : KO, out = '<div class="mdy-sec">' + ml('Rankings') + '</div><div class="mdy-lgrid">';
    kinds.forEach(function (k) { out += rankCard(k, 'top') + rankCard(k, 'worst'); });
    out += '</div><div class="mdy-sec">' + ml('Your lists') + '<span class="mdy-sp"></span><button type="button" class="mdy-link" data-act="list-new">' + I.plus + ' New list</button></div>';
    var ls = Object.keys(state.l).map(function (id) { return state.l[id]; }).filter(function (L) { return !P.kind || !L.k || L.k === P.kind; })
      .sort(function (a, b) { return b.u - a.u; });
    if (!ls.length) {
      out += '<div class="mdy-none">Make lists like “Best of ' + today().slice(0, 4) + '” or “Comfort rewatches” — ranked or not. Add titles from any title’s page.</div>';
      return out;
    }
    out += '<div class="mdy-lgrid">' + ls.map(function (L) {
      var ts = L.it.map(function (id) { return state.t[id]; }).filter(Boolean);
      return '<button type="button" class="mdy-lcard" data-act="list" data-l="' + L.id + '">' + strip(ts) + '<b>' + esc(L.nm) + '</b><span>' +
        Model.plural(ts.length, 'title') + (L.rk ? ' · ranked' : '') + (L.k ? ' · ' + K[L.k].plural : '') + '</span></button>';
    }).join('') + '</div>';
    return out;
  }
  function listItems() {
    var m = /^(top|worst)-([mtbg])$/.exec(P.list);
    if (m) return Model.ranked(state, ix, m[2], m[1], state.cfg.topN);
    var L = state.l[P.list];
    return L ? L.it.map(function (id) { return state.t[id] ? { t: state.t[id], pinned: false } : null; }).filter(Boolean) : [];
  }
  function listHtml() {
    var m = /^(top|worst)-([mtbg])$/.exec(P.list), L = m ? null : state.l[P.list];
    if (!m && !L) return '';
    var items = listItems(), ranked = m || L.rk, out = '';
    if (m) {
      var pins = items.filter(function (x) { return x.pinned; }).length;
      out += '<div class="mdy-lhead"><p class="mdy-fine">' + (m[1] === 'top' ? 'Highest rated first; ties go to ♥, then more ' + (m[2] === 'b' ? 'rereads' : 'rewatches') + ', then most recent.' :
        'Lowest rated first, under four stars only; ties go to unliked, then fewer entries.') + ' Pin a title to keep it in place, or drag ≡ to reorder.</p>' +
        '<div class="mdy-bar"><span class="mdy-seg" role="group" aria-label="List length">' + [5, 10, 25, 50].map(function (n) {
          return '<button type="button" data-act="topn" data-n="' + n + '" class="' + (state.cfg.topN === n ? 'on' : '') + '" aria-pressed="' + (state.cfg.topN === n) + '">' + n + '</button>';
        }).join('') + '</span><span class="mdy-sp"></span>' + (pins ? '<button type="button" class="mdy-link" data-act="unpin-all">Reset to ratings</button>' : '') + '</div></div>';
    } else {
      out += '<div class="mdy-lhead">' + (L.ds ? '<p class="mdy-ldesc">' + esc(L.ds) + '</p>' : '') +
        '<div class="mdy-bar"><button type="button" class="mdy-btn" data-act="list-add">' + I.plus + ' Add titles</button><span class="mdy-sp"></span>' +
        '<span class="mdy-fine">' + Model.plural(items.length, 'title') + (L.rk ? ' · ranked' : '') + '</span></div></div>';
    }
    if (!items.length) return out + '<div class="mdy-none">' + (m ? (m[1] === 'worst' && ix.counts[m[2]] ? 'Nothing rated under four stars yet — lucky you.' : 'Rate some ' + K[m[2]].nouns + ' in Reviews and they’ll line up here.') : 'Empty for now — add titles here or from any title’s page.') + '</div>';
    out += '<ol class="mdy-lrows' + (ranked ? ' ranked' : '') + '">' + items.map(function (x, i) {
      var t = x.t, r = Model.effRating(state, ix, t);
      return '<li class="mdy-lrow' + (x.pinned ? ' pinned' : '') + '" data-id="' + esc(t.id) + '" tabindex="-1">' +
        (ranked ? '<span class="mdy-rank">' + (i + 1) + '</span>' : '') +
        '<button type="button" class="mdy-lmain" data-act="open" data-id="' + esc(t.id) + '">' + posterHtml(t, 'sm') +
        '<span class="mdy-rtx"><span class="mdy-rn"><span class="mdy-nm">' + esc(t.n) + '</span>' + (t.y ? '<span class="mdy-yr">' + t.y + '</span>' : '') + '</span>' +
        '<span class="mdy-rm">' + (r ? starsHtml(r) : '') + (t.lk ? '<span class="mdy-ic lk">' + I.heart + '</span>' : '') + (byLine(t) && t.k !== 't' ? '<span class="mdy-by">' + esc(byLine(t)) + '</span>' : '') + '</span></span></button>' +
        (m ? '<button type="button" class="mdy-ib sm' + (x.pinned ? ' on' : '') + '" data-act="pin" data-id="' + esc(t.id) + '" aria-pressed="' + x.pinned + '" aria-label="' + (x.pinned ? 'Unpin ' : 'Pin ') + esc(t.n) + '" title="' + (x.pinned ? 'Pinned — tap to let ratings place it' : 'Pin in this place') + '">' + I.pin + '</button>' :
          '<button type="button" class="mdy-ib sm" data-act="list-remove" data-id="' + esc(t.id) + '" aria-label="Remove ' + esc(t.n) + ' from this list" title="Remove from list">' + I.x + '</button>') +
        '<span class="mdy-grip" data-grip="' + i + '" role="button" tabindex="0" aria-label="Move ' + esc(t.n) + ' (Alt+↑/↓)" title="Drag to reorder">' + I.grip + '</span></li>';
    }).join('') + '</ol>';
    return out;
  }
  // A new order for the list on screen (ids top to bottom).
  function applyListOrder(ids) {
    var m = /^(top|worst)-([mtbg])$/.exec(P.list);
    if (m) Model.setPins(state, P.list, ids, nowS());
    else Model.editList(state, P.list, { it: ids }, nowS());
    changed();
  }

  // ---- Stats ------------------------------------------------------------------------------------------
  function statsYears() {
    var ys = ix.years.slice(), cy = today().slice(0, 4);
    if (ys.indexOf(cy) < 0) ys.push(cy);
    return ys.sort().reverse();
  }
  function readout(label, value, sub, tip) {
    return '<div class="mdy-ro"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + ml(label) + '<b>' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function dash() { return '<span class="mdy-dash">–</span>'; }
  function tableHtml(head, rows) {
    return '<table class="mdy-tbl" hidden><thead><tr><th>' + esc(head[0]) + '</th><th>' + esc(head[1]) + '</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  // Columns: one series, so one hue; the tallest gets its value, the rest live in the tooltip and table.
  function colChart(title, data, unit, head) {
    var max = 0, maxI = -1, total = 0;
    data.forEach(function (d, i) { total += d[1]; if (d[1] > max) { max = d[1]; maxI = i; } });
    var cols = data.map(function (d, i) {
      var h = d[1] ? Math.max(3, d[1] / max * 100) : 0, tip = (d[2] || d[0]) + ': ' + num(d[1]) + (unit ? ' ' + unit : '');
      return '<span class="mdy-col" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '" role="listitem"><span class="mdy-colb">' +
        (i === maxI && d[1] ? '<span class="mdy-colv" style="bottom:calc(' + h + '% + 2px)">' + num(d[1]) + '</span>' : '') +
        (h ? '<i style="height:' + h + '%"></i>' : '') + '</span><span class="mdy-coll">' + esc(d[0]) + '</span></span>';
    }).join('');
    return '<div class="mdy-chart"><div class="mdy-ch">' + ml(title) + '<span class="mdy-sp"></span><button type="button" class="mdy-link sm" data-act="tbl" aria-expanded="false">Table</button></div>' +
      (total ? '<div class="mdy-cols" role="list" aria-label="' + esc(title) + '">' + cols + '</div>' : '<div class="mdy-none sm">Nothing yet</div>') +
      tableHtml(head || ['', ''], data.map(function (d) { return [d[2] || d[0], d[1]]; })) + '</div>';
  }
  function barList(title, rows, unit, head) {
    if (!rows.length) return '';
    var max = rows[0][1] || 1;
    return '<div class="mdy-chart"><div class="mdy-ch">' + ml(title) + '<span class="mdy-sp"></span><button type="button" class="mdy-link sm" data-act="tbl" aria-expanded="false">Table</button></div><div class="mdy-hbs" role="list">' +
      rows.map(function (r) {
        var tip = r[0] + ': ' + num(r[1]) + ' ' + (unit || '');
        return '<div class="mdy-hb" role="listitem" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '"><span class="mdy-hbl" title="' + esc(r[0]) + '">' + esc(r[0]) + '</span>' +
          '<span class="mdy-hbt"><i style="width:' + Math.max(2, r[1] / max * 100) + '%"></i></span><span class="mdy-hbv">' + num(r[1]) + '</span></div>';
      }).join('') + '</div>' + tableHtml(head || ['', ''], rows) + '</div>';
  }
  function histData(st) {
    return st.hist.map(function (n, i) { var r = i + 1; return [r % 2 ? (r === 1 ? '½' : '') : String(r / 2), n, Model.starText(r)]; });
  }
  function statsHtml() {
    var ys = statsYears();
    if (P.sYear == null || (P.sYear && ys.indexOf(P.sYear) < 0)) P.sYear = ys[0];
    var y = P.sYear, kk = P.kind;
    var chips = '<div class="mdy-chips" role="tablist" aria-label="Year">' + [['', 'All time']].concat(ys.map(function (x) { return [x, x]; })).map(function (c) {
      return '<button type="button" role="tab" class="mdy-chip' + (y === c[0] ? ' on' : '') + '" data-act="syear" data-y="' + c[0] + '" aria-selected="' + (y === c[0]) + '">' + c[1] + '</button>';
    }).join('') + '</div>';
    if (!ix.diary.length) {
      return emptyHtml('📊', 'Stats grow with your reviews', 'Log a few films, episodes or books and this fills with counts, hours, pages, your rating spread, months, decades, genres, streaks and a yearly goal.',
        '<button type="button" class="mdy-btn primary" data-act="search">' + I.plus + ' Log something</button>');
    }
    var st = Model.stats(state, ix, y, kk);
    var dates = (kk ? ix.diary.filter(function (e) { return state.t[e.t] && state.t[e.t].k === kk; }) : ix.diary).map(function (e) { return e.d; });
    var stk = Model.streaks(dates, today(), prefs.wk);
    var out = chips + '<div class="mdy-ros">';
    out += readout('Entries', num(st.count), st.titles !== st.count ? Model.plural(st.titles, 'title') : '');
    if (kk !== 'b') out += readout('Hours', st.minutes ? Model.fmtHours(st.minutes) : dash(), st.byKind.t ? 'films + episodes' : '', 'From runtimes; TV counts episodes × episode length');
    if (kk === 'b' || (!kk && st.pages)) out += readout('Pages', st.pages ? num(st.pages) : dash(), st.byKind.b ? Model.plural(st.byKind.b, 'book') : '');
    out += readout('Avg rating', st.avg ? st.avg.toFixed(1) + '<span class="mdy-u">★</span>' : dash(), st.rated ? st.rated + ' rated' : '');
    out += readout('Liked', st.liked ? num(st.liked) : dash());
    out += readout(kk === 'b' ? 'Rereads' : 'Rewatches', st.rewatch ? num(st.rewatch) : dash());
    out += readout('Streak', stk.cur ? Model.plural(stk.cur, 'day') : dash(), 'best ' + Model.plural(stk.best, 'day'), 'Days in a row with an entry (today never breaks it)');
    out += readout('Weeks', stk.wCur ? num(stk.wCur) : dash(), 'best ' + stk.wBest, 'Weeks in a row with an entry');
    out += '</div>';
    if (y) out += goalCard(y);
    if (!st.count) return out + '<div class="mdy-none">Nothing logged ' + (y ? 'in ' + y : '') + (kk ? ' for ' + K[kk].nouns : '') + '.</div>';
    out += '<div class="mdy-charts">';
    out += colChart('Ratings', histData(st), 'entries', ['Rating', 'Entries']);
    if (y) out += colChart('By month', st.months.map(function (n, i) { return [Model.MON[i].charAt(0), n, Model.MONTHS[i]]; }), 'entries', ['Month', 'Entries']);
    else {
      var yk = Object.keys(st.years).sort().slice(-12);
      out += colChart('By year', yk.map(function (k) { return ["'" + k.slice(2), st.years[k], k]; }), 'entries', ['Year', 'Entries']);
    }
    // Decades run continuously from the oldest to the newest, empty ones included.
    var dk = Object.keys(st.decades).map(Number).sort(function (a, b) { return a - b; });
    if (dk.length > 1) { var d0 = dk[0], d1 = dk[dk.length - 1]; dk = []; for (var dd = Math.max(d0, d1 - 150); dd <= d1; dd += 10) dk.push(dd); }
    if (dk.length) out += colChart('By decade of release', dk.map(function (d) { return [dk.length > 8 && d % 20 ? '' : (dk.length > 6 ? "'" + String(d).slice(-2) : String(d).slice(-2) + 's'), st.decades[d] || 0, d + 's']; }), 'entries', ['Decade', 'Entries']);
    var wd = [];
    for (var i = 0; i < 7; i++) { var dI = (i + prefs.wk) % 7; wd.push([Model.DOW[dI].charAt(0), st.dow[dI], Model.DOW[dI]]); }
    out += colChart('By weekday', wd, 'entries', ['Weekday', 'Entries']);
    out += barList('Top genres', st.genres, 'entries', ['Genre', 'Entries']);
    out += barList(kk === 'b' ? 'Top authors' : kk === 'm' ? 'Top directors' : 'Top directors & authors', st.people, 'entries', ['Person', 'Entries']);
    out += '</div>';
    if (y) out += '<button type="button" class="mdy-btn wide" data-act="year" data-y="' + y + '">' + I.spark + ' ' + y + ' in review</button>';
    return out;
  }
  function goalCard(y) {
    var g = Model.goal(state, ix, y, P.kind, today()), what = P.kind ? K[P.kind].nouns : 'entries';
    if (!g.target) {
      return '<div class="mdy-goal none"><span>' + ml('Goal ' + y) + '<span class="mdy-fine">Set a target for ' + y + ' — how many ' + what + '?</span></span>' +
        '<button type="button" class="mdy-btn" data-act="goal">Set goal</button></div>';
    }
    var pace = g.expected ? (g.ahead > 0 ? g.ahead + ' ahead of pace' : g.ahead < 0 ? (-g.ahead) + ' behind pace' : 'right on pace') : g.done >= g.target ? 'done!' : '';
    return '<div class="mdy-goal' + (g.done >= g.target ? ' done' : '') + '"><span class="mdy-goal-t">' + ml('Goal ' + y) + '<b>' + g.done + '<span> of ' + g.target + ' ' + esc(what) + '</span></b>' +
      (pace ? '<small>' + pace + (g.daysLeft != null && g.left ? ' · ' + g.left + ' to go, ' + Model.plural(g.daysLeft, 'day') + ' left' : '') + '</small>' : '') + '</span>' +
      '<span class="mdy-gbar big" role="progressbar" aria-valuemin="0" aria-valuemax="' + g.target + '" aria-valuenow="' + g.done + '"><i style="width:' + Math.round(g.pct * 100) + '%"></i>' +
      (g.expected ? '<em style="left:' + Math.min(100, g.expected / g.target * 100) + '%" title="Where you’d be at an even pace"></em>' : '') + '</span>' +
      '<button type="button" class="mdy-link sm" data-act="goal">Edit</button></div>';
  }

  // ---- Year in review ------------------------------------------------------------------------------------
  function yearHtml() {
    var rv = Model.yearReview(state, ix, P.yYear, P.kind, today()), st = rv.stats, kk = P.kind;
    if (!st.count) return emptyHtml('🗓️', 'Nothing logged in ' + P.yYear, 'Your year in review fills in as you log' + (kk ? ' ' + K[kk].nouns : '') + '.', '');
    var out = '<div class="mdy-yrv"><div class="mdy-yhero"><span class="mdy-ml">' + (kk ? K[kk].plural : 'Films, TV & books') + '</span><b>' + P.yYear + '</b><span class="mdy-fine">your year in review</span></div>';
    out += '<div class="mdy-ros">' + readout('Entries', num(st.count), Model.plural(st.titles, 'title')) +
      (kk !== 'b' ? readout('Hours', st.minutes ? Model.fmtHours(st.minutes) : dash()) : '') +
      (kk === 'b' || st.pages ? readout('Pages', st.pages ? num(st.pages) : dash()) : '') +
      readout('Avg rating', st.avg ? st.avg.toFixed(1) + '<span class="mdy-u">★</span>' : dash()) +
      readout('New to you', num(rv.fresh), 'first time') + readout('Liked', st.liked ? num(st.liked) : dash()) + '</div>';
    if (rv.goal.target) out += goalCard(P.yYear);
    if (rv.best.length) {
      out += '<div class="mdy-sec">' + ml('Favorites') + '</div><div class="mdy-fav">' + rv.best.slice(0, 5).map(function (t, i) {
        return '<button type="button" class="mdy-card" data-act="open" data-id="' + esc(t.id) + '">' + posterHtml(t, 'md') + '<span class="mdy-favn">' + (i + 1) + '</span>' +
          '<span class="mdy-cn">' + esc(t.n) + '</span><span class="mdy-cy">' + starsHtml(Model.effRating(state, ix, t)) + '</span></button>';
      }).join('') + '</div>';
    }
    out += colChart('By month', st.months.map(function (n, i) { return [Model.MON[i].charAt(0), n, Model.MONTHS[i]]; }), 'entries', ['Month', 'Entries']);
    var hl = [];
    if (!kk) hl.push(['Mix', KO.filter(function (k) { return st.byKind[k]; }).map(function (k) { return Model.plural(st.byKind[k], K[k].noun); }).join(', ')]);
    if (st.bestMonth >= 0) hl.push(['Busiest month', Model.MONTHS[st.bestMonth] + ' · ' + st.months[st.bestMonth]]);
    if (st.genres.length) hl.push(['Top genre', st.genres[0][0] + ' · ' + st.genres[0][1]]);
    if (st.people.length) hl.push([kk === 'b' ? 'Most read' : kk === 'm' ? 'Most watched' : 'Most logged', st.people[0][0] + ' · ' + st.people[0][1]]);
    if (rv.streak.best > 1) hl.push(['Longest streak', rv.streak.best + ' days · ' + Model.fmtDate(rv.streak.bestFrom, { year: false }) + ' – ' + Model.fmtDate(rv.streak.bestTo, { year: false })]);
    if (rv.newReleases) hl.push(['Recent releases', Model.plural(rv.newReleases, 'title') + ' from ' + (+P.yYear - 1) + '–' + P.yYear]);
    if (st.rewatch) hl.push([kk === 'b' ? 'Rereads' : 'Rewatches', num(st.rewatch)]);
    if (st.reviews) hl.push(['Reviews written', num(st.reviews)]);
    if (rv.worst.length && rv.worst[0] && Model.effRating(state, ix, rv.worst[0]) <= 4) hl.push(['Lowest rated', rv.worst[0].n + ' · ' + Model.starText(Model.effRating(state, ix, rv.worst[0]))]);
    out += '<dl class="mdy-hl">' + hl.map(function (h) { return '<div><dt>' + ml(esc(h[0])) + '</dt><dd>' + esc(h[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (st.first) {
      out += '<div class="mdy-sec">' + ml('First & last') + '</div><div class="mdy-fl">' + [st.first, st.last].map(function (e, i) {
        var t = state.t[e.t];
        return '<button type="button" class="mdy-flc" data-act="open" data-id="' + esc(t.id) + '">' + posterHtml(t, 'sm') + '<span class="mdy-rtx">' + ml(i ? 'Last' : 'First') +
          '<span class="mdy-nm">' + esc(t.n) + '</span><span class="mdy-fine">' + Model.fmtDate(e.d, { year: false }) + '</span></span></button>';
      }).join('') + '</div>';
    }
    out += '<div class="mdy-bar end"><button type="button" class="mdy-btn" data-act="year-copy">Copy as text</button><button type="button" class="mdy-btn primary" data-act="year-insert">' + I.note + ' Insert into note</button></div></div>';
    return out;
  }

  // ---- Title detail -----------------------------------------------------------------------------------------
  function links(t) {
    var N = net(), out = [];
    if (t.k !== 'b') {
      var imdb = t.im ? 'https://www.imdb.com/title/' + t.im + '/' : 'https://www.imdb.com/find/?q=' + encodeURIComponent(t.n + (t.y ? ' ' + t.y : '')) + '&s=tt' + (t.k === 't' ? '&ttype=tv' : '&ttype=ft');
      out.push('<a class="mdy-out" href="' + esc(imdb) + '" target="_blank" rel="noopener noreferrer">' + (t.im ? 'Open on IMDb' : 'Find on IMDb') + I.out + '</a>');
    }
    var src = N ? N.sourceUrl(t.id) : '', sname = N ? N.sourceName(t.id) : '';
    if (!src && t.isbn) { src = 'https://openlibrary.org/isbn/' + t.isbn; sname = 'Open Library'; }
    if (src) out.push('<a class="mdy-out" href="' + esc(src) + '" target="_blank" rel="noopener noreferrer">' + esc(sname) + I.out + '</a>');
    return out.length ? '<div class="mdy-links">' + out.join('') + '</div>' : '';
  }
  function titleHtml() {
    var t = state.t[P.tid];
    if (!t) return '';
    var kk = K[t.k], es = ix.byTitle[t.id] || [], r = Model.effRating(state, ix, t);
    var bits = [kk.label].concat(metaBits(t));
    var byLbl = t.k === 'm' ? 'Directed by ' : t.k === 'b' ? 'By ' : 'On ';
    var out = '<div class="mdy-det"><div class="mdy-dhead">' +
      '<button type="button" class="mdy-cover" data-act="cover" aria-label="Change cover" title="Change cover">' + posterHtml(t, 'lg') + '</button>' +
      '<div class="mdy-dinfo">' + ml(esc(bits.join(' · '))) + '<h3 class="mdy-dname">' + esc(t.n) + '</h3>' +
      (t.by ? '<div class="mdy-dby">' + byLbl + esc(t.by.join(', ')) + '</div>' : '') +
      (t.g ? '<div class="mdy-gs">' + t.g.map(function (g) { return '<span class="mdy-g">' + esc(g) + '</span>'; }).join('') + '</div>' : '') +
      links(t) + '</div></div>';
    // your rating + like + watchlist
    out += '<div class="mdy-you"><div class="mdy-yr1">' + ml('Your rating') + rateInput(t.r || 0, 'rate-title', 'Your rating for ' + t.n) +
      '<button type="button" class="mdy-like' + (t.lk ? ' on' : '') + '" data-act="like" aria-pressed="' + !!t.lk + '" aria-label="Like" title="' + (t.lk ? 'Liked' : 'Like') + '">' + I.heart + '</button></div>' +
      (!t.r && r ? '<div class="mdy-fine">From your latest entry: ' + Model.starText(r) + '</div>' : '') + '</div>';
    out += '<div class="mdy-acts"><button type="button" class="mdy-btn primary" data-act="log">' + I.plus + ' ' + (es.length ? 'Log again' : t.k === 'b' ? 'Log a read' : t.k === 't' ? 'Log episodes' : 'Log a watch') + '</button>' +
      (t.wa ? '<span class="mdy-wl on">' + ml(esc(wantName(t.k))) + '<span class="mdy-seg sm" role="group" aria-label="Priority">' + [1, 2, 3].map(function (p) {
        return '<button type="button" data-act="prio" data-p="' + p + '" class="' + ((t.wp || 2) === p ? 'on' : '') + '" aria-pressed="' + ((t.wp || 2) === p) + '">' + PRIO[p] + '</button>';
      }).join('') + '</span><button type="button" class="mdy-ib sm" data-act="unwatch" aria-label="Remove from ' + esc(wantName(t.k)) + '" title="Remove">' + I.x + '</button></span>' :
        '<button type="button" class="mdy-btn" data-act="watch">' + I.plus + ' ' + esc(wantName(t.k)) + '</button>') +
      '<button type="button" class="mdy-btn" data-act="addlist">' + I.list + ' Lists</button></div>';
    if (t.k === 't') out += tvBlock(t);
    if (t.k === 'b') out += bookBlock(t);
    // diary entries
    out += '<div class="mdy-sec">' + ml('Your reviews') + '<span class="mdy-cnt">' + es.length + '</span></div>';
    if (!es.length) out += '<div class="mdy-none">No entries yet. “' + (t.k === 'b' ? 'Log a read' : 'Log a watch') + '” adds one with a date, a rating and a review.</div>';
    else out += '<div class="mdy-ents">' + es.map(function (e) { return entryCard(t, e); }).join('') + '</div>';
    if (t.k === 'b') out += quotesBlock(t);
    out += '<div class="mdy-sec">' + ml('Notes') + '<span class="mdy-fine">private · synced</span></div>' +
      '<textarea class="mdy-ta mdy-notes" data-k="notes" rows="3" maxlength="' + Model.NOTE_MAX + '" placeholder="' + (t.k === 'b' ? 'Thoughts, who recommended it, which edition…' : 'Thoughts, who recommended it, where to stream it…') + '">' + esc(t.nt || '') + '</textarea>';
    var inLists = Object.keys(state.l).map(function (id) { return state.l[id]; }).filter(function (L) { return L.it.indexOf(t.id) >= 0; });
    if (inLists.length) out += '<div class="mdy-sec">' + ml('In your lists') + '</div><div class="mdy-gs">' + inLists.map(function (L) {
      return '<button type="button" class="mdy-g btn" data-act="list" data-l="' + L.id + '">' + esc(L.nm) + '</button>';
    }).join('') + '</div>';
    return out + '</div>';
  }
  function entryCard(t, e) {
    var meta = [];
    if (e.ep) meta.push(esc(epShow(e.ep, e.n)));
    else if (e.n > 1) meta.push(e.n + ' episodes');
    if (e.wi) meta.push('with ' + esc(e.wi));
    if (e.wh) meta.push('at ' + esc(e.wh));
    var open = P.spoil[e.id];
    return '<div class="mdy-ent' + (P.flash === e.id ? ' flash' : '') + '" data-e="' + e.id + '"><div class="mdy-enth">' +
      '<span class="mdy-entd">' + Model.fmtDate(e.d, { dow: true }) + '</span>' + (e.r ? starsHtml(e.r) : '<span class="mdy-nr">no rating</span>') +
      (e.lk ? '<span class="mdy-ic lk" title="Liked">' + I.heart + '</span>' : '') + (e.rw ? '<span class="mdy-ic" title="' + K[t.k].again + '">' + I.again + '</span>' : '') +
      '<span class="mdy-sp"></span><button type="button" class="mdy-ib sm" data-act="ins-review" data-e="' + e.id + '" aria-label="Insert this entry into the note" title="Insert into the note">' + I.note + '</button>' +
      '<button type="button" class="mdy-ib sm" data-act="edit-entry" data-e="' + e.id + '" aria-label="Edit entry" title="Edit">' + I.edit + '</button></div>' +
      (meta.length ? '<div class="mdy-fine">' + meta.join(' · ') + '</div>' : '') +
      (e.rv ? '<p class="mdy-rv">' + esc(e.rv) + '</p>' : '') +
      (e.sp ? (open ? '<p class="mdy-rv mdy-spo">' + esc(e.sp) + ' <button type="button" class="mdy-link sm" data-act="spoil" data-e="' + e.id + '">Hide</button></p>' :
        '<button type="button" class="mdy-spoil" data-act="spoil" data-e="' + e.id + '">' + I.eye + ' Spoilers hidden — tap to show</button>') : '') +
      (e.tg ? '<div class="mdy-gs">' + e.tg.map(function (g) { return '<span class="mdy-tag">#' + esc(g) + '</span>'; }).join('') + '</div>' : '') + '</div>';
  }
  function statusSeg(t) {
    var opts = [['', 'Not started'], ['p', t.k === 'b' ? 'Reading' : 'Watching'], ['d', 'Finished'], ['x', 'Stopped']];
    return '<span class="mdy-seg" role="group" aria-label="Status">' + opts.map(function (o) {
      var on = (t.st || '') === o[0];
      return '<button type="button" data-act="status" data-st="' + o[0] + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + o[1] + '</button>';
    }).join('') + '</span>';
  }
  function tvBlock(t) {
    var total = Model.tvTotal(t), w = Model.tvWatched(t), next = Model.tvNext(t), eps = t.eps || [];
    var out = '<div class="mdy-prog"><div class="mdy-bar">' + ml('Progress') + '<span class="mdy-sp"></span>' + statusSeg(t) + '</div>';
    if (total) {
      out += '<div class="mdy-pline"><span class="mdy-gbar big"><i style="width:' + Math.round(w / total * 100) + '%"></i></span><span class="mdy-fine">' +
        (t.ps ? 'Through ' + Model.epLabel(t.ps, t.pe) + ' · ' : '') + w + ' of ' + total + ' episodes</span></div>';
    } else if (t.ps) out += '<div class="mdy-fine">Through ' + Model.epLabel(t.ps, t.pe) + '</div>';
    out += '<div class="mdy-bar">' + (next ? '<button type="button" class="mdy-btn" data-act="tv-next">' + I.play + ' Watched ' + Model.epLabel(next.s, next.e) + '</button>' : '<span class="mdy-fine">' + I.check + ' All caught up</span>') +
      '<span class="mdy-sp"></span>' + (t.ps ? '<button type="button" class="mdy-link sm" data-act="tv-reset">Reset</button>' : '') +
      (/^tv:\d+$/.test(t.id) && !eps.length ? '<button type="button" class="mdy-link sm" data-act="refresh">Get seasons</button>' : '') + '</div>';
    if (eps.length) {
      out += '<div class="mdy-seasons">' + eps.map(function (n, i) {
        var s = i + 1, done = s < (t.ps || 0) ? n : s === t.ps ? Math.min(n, t.pe || 0) : 0, on = P.openSeason === s;
        return '<button type="button" class="mdy-season' + (on ? ' on' : '') + (n && done >= n ? ' done' : '') + '" data-act="season" data-s="' + s + '" aria-expanded="' + on + '">' +
          '<b>S' + s + '</b><span class="mdy-gbar"><i style="width:' + (n ? Math.round(done / n * 100) : 0) + '%"></i></span><span class="mdy-fine">' + done + '/' + (n || '?') + '</span></button>';
      }).join('') + '</div>';
      if (P.openSeason && eps[P.openSeason - 1]) {
        var s = P.openSeason, n = eps[s - 1], cells = '';
        for (var e = 1; e <= n; e++) {
          var dn = s < (t.ps || 0) || (s === t.ps && e <= (t.pe || 0));
          cells += '<button type="button" class="mdy-epc' + (dn ? ' on' : '') + '" data-act="ep" data-s="' + s + '" data-e="' + e + '" aria-pressed="' + dn + '" aria-label="Watched through S' + s + ' E' + e + '">' + e + '</button>';
        }
        out += '<div class="mdy-eps" role="group" aria-label="Season ' + s + ' episodes">' + cells + '</div><div class="mdy-fine">Tap an episode to mark everything up to it as watched.</div>';
      }
    } else {
      out += '<div class="mdy-bar"><label class="mdy-fl2">' + ml('Season') + '<input class="mdy-in num" type="number" min="1" max="99" inputmode="numeric" data-k="tv-s" value="' + (t.ps || '') + '"></label>' +
        '<label class="mdy-fl2">' + ml('Episode') + '<input class="mdy-in num" type="number" min="0" max="999" inputmode="numeric" data-k="tv-e" value="' + (t.pe || '') + '"></label>' +
        '<button type="button" class="mdy-btn" data-act="tv-set">Set</button></div>';
    }
    return out + '</div>';
  }
  function bookBlock(t) {
    var out = '<div class="mdy-prog"><div class="mdy-bar">' + ml('Progress') + '<span class="mdy-sp"></span>' + statusSeg(t) + '</div>';
    if (t.st === 'p') {
      var pct = t.pg && t.at ? Math.min(1, t.at / t.pg) : 0;
      out += '<div class="mdy-bar"><label class="mdy-fl2">' + ml('Page') + '<input class="mdy-in num" type="number" min="0" max="50000" inputmode="numeric" data-k="page" value="' + (t.at || '') + '"></label>' +
        (t.pg ? '<span class="mdy-fine">of ' + t.pg + '</span>' : '') + '<span class="mdy-sp"></span><button type="button" class="mdy-btn" data-act="finish">' + I.check + ' Finished</button></div>' +
        (t.pg ? '<div class="mdy-pline"><span class="mdy-gbar big"><i style="width:' + Math.round(pct * 100) + '%"></i></span><span class="mdy-fine">' + Math.round(pct * 100) + '%</span></div>' : '');
    }
    return out + '</div>';
  }
  function quotesBlock(t) {
    var qs = t.qt || [];
    return '<div class="mdy-sec">' + ml('Quotes') + '<span class="mdy-cnt">' + qs.length + '</span></div>' +
      qs.map(function (q, i) {
        return '<blockquote class="mdy-q1"><p>' + esc(q[0]) + '</p><footer>' + (q[1] ? 'p. ' + esc(q[1]) : '') + '<span class="mdy-sp"></span>' +
          '<button type="button" class="mdy-ib sm" data-act="quote-ins" data-i="' + i + '" aria-label="Insert quote into the note" title="Insert into the note">' + I.note + '</button>' +
          '<button type="button" class="mdy-ib sm" data-act="quote-del" data-i="' + i + '" aria-label="Delete quote" title="Delete">' + I.trash + '</button></footer></blockquote>';
      }).join('') +
      (qs.length < Model.MAX_QUOTES ? '<div class="mdy-qadd"><textarea class="mdy-ta" data-k="quote" rows="2" maxlength="' + Model.QUOTE_MAX + '" placeholder="A line worth keeping…"></textarea>' +
        '<div class="mdy-bar"><label class="mdy-fl2">' + ml('Page') + '<input class="mdy-in num" type="text" inputmode="numeric" maxlength="12" data-k="quote-p"></label><span class="mdy-sp"></span>' +
        '<button type="button" class="mdy-btn" data-act="quote-add">' + I.quote + ' Save quote</button></div></div>' : '');
  }

  // ---- Search + add ---------------------------------------------------------------------------------------
  function searchKinds() { return P.kind ? [P.kind] : KO; }
  function renderSearch() {
    P.main.innerHTML = '<div class="mdy-srch"><div data-sec="hint"></div><div data-sec="local"></div>' + searchKinds().map(function (k) { return '<div data-sec="' + k + '"></div>'; }).join('') + '<div data-sec="manual"></div></div>';
    renderLocal();
    searchKinds().forEach(renderSection);
  }
  function qText() { return (P.q || '').trim(); }
  function renderLocal() {
    if (!P || P.view !== 'search') return;
    var q = qText(), hint = P.main.querySelector('[data-sec="hint"]'), loc = P.main.querySelector('[data-sec="local"]'), man = P.main.querySelector('[data-sec="manual"]');
    if (!hint) return;
    if (!q) {
      var recent = ix.diary.slice(0, 40).map(function (e) { return e.t; }).filter(function (id, i, a) { return a.indexOf(id) === i && (!P.kind || state.t[id].k === P.kind); }).slice(0, 5);
      hint.innerHTML = '<div class="mdy-hint">' + ml('Tip') + '<p>Type a title' + (P.kind === 'b' || !P.kind ? ' — an ISBN works for books' : '') + '. Films come from Wikipedia and Wikidata, TV from TVmaze, books from Open Library. ' +
        (offline() ? '<b>You’re offline</b> — you can still add anything by hand.' : 'Nothing found? Add it by hand.') + '</p></div>' +
        (recent.length ? '<div class="mdy-sec">' + ml('Recently logged') + '</div>' + recent.map(function (id) { return localRow(state.t[id]); }).join('') : '');
      loc.innerHTML = '';
      man.innerHTML = '<button type="button" class="mdy-sr add" data-act="manual">' + I.plus + '<span>Add a title by hand</span></button>' +
        '<button type="button" class="mdy-sr add" data-act="bulk">' + I.list + '<span>Paste a list — add many at once</span></button>';
      hydratePosters(hint);
      return;
    }
    hint.innerHTML = '';
    var hits = Model.searchLocal(state, q, P.kind, 6);
    loc.innerHTML = hits.length ? '<div class="mdy-sec">' + ml('In your diary') + '</div>' + hits.map(localRow).join('') : '';
    man.innerHTML = '<button type="button" class="mdy-sr add" data-act="manual">' + I.plus + '<span>Add “' + esc(q.slice(0, 60)) + '” by hand</span></button>';
    hydratePosters(loc);
  }
  function localRow(t) {
    var n = (ix.cnt[t.id] || 0), r = Model.effRating(state, ix, t);
    return '<button type="button" class="mdy-sr" data-act="open" data-id="' + esc(t.id) + '">' + posterHtml(t, 'sm') +
      '<span class="mdy-rtx"><span class="mdy-rn"><span class="mdy-nm">' + esc(t.n) + '</span>' + (t.y ? '<span class="mdy-yr">' + t.y + '</span>' : '') + '</span>' +
      '<span class="mdy-rm">' + (r ? starsHtml(r) : '') + (n ? '<span class="mdy-by">' + Model.plural(n, 'entry', 'entries') + '</span>' : t.wa ? '<span class="mdy-by">' + esc(wantName(t.k)) + '</span>' : '') +
      (P.kind ? '' : kindChip(t.k)) + '</span></span></button>';
  }
  function renderSection(k) {
    if (!P || P.view !== 'search') return;
    var el = P.main.querySelector('[data-sec="' + k + '"]');
    if (!el) return;
    var q = qText(), r = P.res[k];
    if (q.length < 2 || !r) { el.innerHTML = ''; return; }
    if (r.off) { el.innerHTML = k === searchKinds()[0] ? '<div class="mdy-none">You’re offline — add it by hand below; you can fetch details later.</div>' : ''; return; }
    var head = '<div class="mdy-sec">' + ml(K[k].plural) + (r.ok && r.ok.length ? '<span class="mdy-src">via ' + esc(r.ok.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(' + ')) + '</span>' : '') + '</div>';
    var body;
    if (r.busy) body = '<div class="mdy-skel"><i></i><i></i><i></i></div>';
    else if (r.err || (!r.list.length && r.failed && r.failed.length)) body = '<div class="mdy-none">Couldn’t reach ' + esc((r.failed && r.failed.length ? r.failed.filter(function (x, i, a) { return a.indexOf(x) === i; }) : ['the source']).join(' or ')) + '. <button type="button" class="mdy-link" data-act="retry">Try again</button></div>';
    else if (!r.list.length) body = '<div class="mdy-none">No ' + K[k].nouns + ' match “' + esc(q) + '”.</div>';
    else body = r.list.slice(0, 10).map(function (x, i) { return resultRow(k, x, i); }).join('');
    el.innerHTML = head + body;
  }
  function existing(x) { return state.t[x.id] || Model.findTitle(state, x.k, x.n, x.y, x.im, Model.cleanIsbn(x.isbn)); }
  function resultRow(k, x, i) {
    var ex = existing(x), h = HUES[Model.hue(x.n)];
    var sub = [];
    if (x.k === 't' && x.span) sub.push(x.span); else if (x.y) sub.push(x.y);
    if (x.by && x.by.length) sub.push(x.by.slice(0, 2).join(', '));
    else if (x.ds && !/^\d{4} film$/.test(x.ds)) sub.push(x.y ? x.ds.replace(new RegExp('^' + x.y + '\\s+'), '') : x.ds);
    return '<button type="button" class="mdy-sr" data-act="result" data-k="' + k + '" data-i="' + i + '">' +
      '<span class="mdy-pst sm mdy-h-' + h + (x.img ? ' has' : '') + '" aria-hidden="true"><i>' + esc(initials(x.n)) + '</i>' +
      (prefs.posters && x.img ? '<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(x.img) + '">' : '') + '</span>' +
      '<span class="mdy-rtx"><span class="mdy-rn"><span class="mdy-nm">' + esc(x.n) + '</span></span><span class="mdy-rm"><span class="mdy-by">' + esc(sub.join(' · ')) + '</span></span></span>' +
      (ex ? '<span class="mdy-badge">' + (ix.cnt[ex.id] ? 'Logged' : ex.wa ? wantName(ex.k) : 'Saved') + '</span>' : '') + '</button>';
  }
  function abortSearch() { if (P && P.qCtl) { try { P.qCtl.abort(); } catch (e) {} P.qCtl = null; } }
  function onQuery() {
    P.q = P.qEl.value;
    if (P.qX) P.qX.hidden = !P.q;
    clearTimeout(P.qT);
    renderLocal();
    var q = qText();
    if (q.length < 2) { abortSearch(); P.qSeq++; P.res = {}; searchKinds().forEach(renderSection); return; }
    P.qT = setTimeout(runSearch, 320);
  }
  // Debounced; a newer query aborts the requests of the one before.
  function runSearch() {
    if (!P || P.view !== 'search') return;
    clearTimeout(P.qT); P.qT = 0;
    abortSearch();
    var q = qText(), seq = ++P.qSeq, kinds = searchKinds();
    if (q.length < 2) return;
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    P.qCtl = ctl;
    kinds.forEach(function (k) {
      var key = k + '|' + Model.fold(q) + '|' + q.toLowerCase();
      P.res[k] = searchCache.has(key) ? searchCache.get(key) : offline() ? { off: true } : { busy: true };
      renderSection(k);
    });
    if (offline()) return;
    loadNet().then(function (N) {
      kinds.forEach(function (k) {
        var key = k + '|' + Model.fold(q) + '|' + q.toLowerCase();
        if (searchCache.has(key)) return;
        N.search(k, q, ctl ? ctl.signal : null).then(function (rep) {
          if (!P || seq !== P.qSeq) return;
          var r = { list: rep.results, ok: rep.ok, failed: rep.failed };
          if (rep.ok.length) {
            searchCache.set(key, r);
            if (searchCache.size > 60) searchCache.delete(searchCache.keys().next().value);
          }
          P.res[k] = r;
          renderSection(k);
        }, function () {
          if (!P || seq !== P.qSeq || (ctl && ctl.signal.aborted)) return;
          P.res[k] = { err: true, list: [], failed: [] };
          renderSection(k);
        });
      });
    }, function () {
      if (!P || seq !== P.qSeq) return;
      kinds.forEach(function (k) { P.res[k] = { err: true, list: [], failed: ['the search sources'] }; renderSection(k); });
    });
  }
  // A picked search result: details load in the background while the sheet is open.
  function startDetails(x) {
    if (x._det || offline()) return;
    x._det = loadNet().then(function (N) { return N.details(x); }).then(function (d) {
      d = d || {};
      for (var f in d) if (Object.prototype.hasOwnProperty.call(d, f) && d[f] && !(Array.isArray(d[f]) && !d[f].length)) { if (f === 'eps' || !x[f] || (Array.isArray(x[f]) && !x[f].length)) x[f] = d[f]; }
      var t = existing(x);
      if (t) applyDetails(t.id, d);
      if (P && P.sheetKind === 'add' && P.pending === x) renderAddSheet();
      return d;
    }, function () { return {}; });
  }
  function applyDetails(id, d) {
    var t = state.t[id];
    if (!t || !d) return;
    var ch = {};
    ['im', 'rt', 'pg', 'y'].forEach(function (f) { if (d[f] && !t[f]) ch[f] = d[f]; });
    ['by', 'g'].forEach(function (f) { if (d[f] && d[f].length && !(t[f] && t[f].length)) ch[f] = d[f]; });
    if (d.eps && d.eps.length && JSON.stringify(d.eps) !== JSON.stringify(t.eps || [])) ch.eps = d.eps;
    if (d.img && !t.img) ch.img = Model.packImg(d.img);
    if (Object.keys(ch).length) { Model.editTitle(state, id, ch, nowS()); changed(); refreshSoon(); }
  }
  // A search result → a title in the library (or the one already there, with gaps filled).
  function ensureTitle(x) {
    var ex = existing(x);
    if (ex) { applyDetails(ex.id, x); return state.t[ex.id]; }
    var t = Model.upsertTitle(state, { id: x.id && /^[a-z]{1,3}:/.test(x.id) ? x.id : null, k: x.k, n: x.n, y: x.y, by: x.by, g: x.g, rt: x.rt, pg: x.pg, im: x.im, img: Model.packImg(x.img), isbn: Model.cleanIsbn(x.isbn), eps: x.eps }, nowS());
    if (t && x._det) x._det.then(function (d) { applyDetails(t.id, d); });
    return t;
  }

  // ---- sheets -----------------------------------------------------------------------------------------------
  function sheetHead(title, sub) {
    return '<div class="mdy-shh"><span class="mdy-shht"><b>' + title + '</b>' + (sub ? '<span class="mdy-fine">' + sub + '</span>' : '') + '</span>' +
      '<button type="button" class="mdy-ib sm" data-act="sheet-x" aria-label="Close" title="Close (Esc)">' + I.x + '</button></div>';
  }
  function openSheet(kind, html, label) {
    P.sheetKind = kind;
    P.sheet.innerHTML = '<div class="mdy-sheet-in" role="dialog" aria-modal="true" tabindex="-1" aria-label="' + esc(label || kind) + '">' + html + '</div>';
    P.sheet.hidden = false;
    hydratePosters(P.sheet);
    var af = P.sheet.querySelector('[data-autofocus]');
    try { if (af && !coarse()) af.focus({ preventScroll: true }); else P.sheet.firstChild.focus({ preventScroll: true }); } catch (e) {}
  }
  function resheet(html) {
    var inner = P.sheet.querySelector('.mdy-sheet-in');
    if (!inner) return;
    var st = inner.scrollTop, hadFocus = inner.contains(document.activeElement);
    inner.innerHTML = html;
    inner.scrollTop = st;
    hydratePosters(inner);
    if (hadFocus && !inner.contains(document.activeElement)) { try { inner.focus({ preventScroll: true }); } catch (e) {} }
  }
  function closeSheet() {
    if (!P || !P.sheetKind) return false;
    var kind = P.sheetKind;
    P.sheet.hidden = true;
    P.sheet.innerHTML = '';
    P.sheetKind = '';
    if (kind === 'bulk') { abortBulk(); P.bk = null; }
    P.form = null; P.pk = null; P.imp = null; P.man = null; P.ask = null;
    if (kind === 'add') P.pending = null;
    if (P.dirty) render();
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  // Add sheet: a picked search result → log / watchlist / rate.
  function openAdd(x) {
    P.pending = x; P.addRate = false;
    startDetails(x);
    openSheet('add', addSheetHtml(), 'Add ' + x.n);
  }
  function renderAddSheet() { if (P && P.sheetKind === 'add') resheet(addSheetHtml()); }
  function addSheetHtml() {
    var x = P.pending, ex = existing(x), kk = K[x.k];
    var bits = [kk.label]; if (x.k === 't' && x.span) bits.push(x.span); else if (x.y) bits.push(String(x.y));
    if (x.rt && x.k === 'm') bits.push(fmtRuntime(x.rt)); if (x.pg) bits.push(x.pg + ' pages'); if (x.eps && x.eps.length) bits.push(Model.plural(x.eps.length, 'season'));
    var h = sheetHead(ex ? 'In your diary' : 'Add to your diary') +
      '<div class="mdy-addh"><span class="mdy-pst md mdy-h-' + HUES[Model.hue(x.n)] + (x.img ? ' has' : '') + '" aria-hidden="true"><i>' + esc(initials(x.n)) + '</i>' +
      (prefs.posters && x.img ? '<img alt="" decoding="async" referrerpolicy="no-referrer" src="' + esc(x.img) + '">' : '') + '</span>' +
      '<div class="mdy-dinfo">' + ml(esc(bits.join(' · '))) + '<h3 class="mdy-dname">' + esc(x.n) + '</h3>' +
      (x.by && x.by.length ? '<div class="mdy-dby">' + (x.k === 'm' ? 'Directed by ' : x.k === 'b' ? 'By ' : 'On ') + esc(x.by.join(', ')) + '</div>' : '') +
      (x.g && x.g.length ? '<div class="mdy-gs">' + x.g.map(function (g) { return '<span class="mdy-g">' + esc(g) + '</span>'; }).join('') + '</div>' : '') +
      (x.ov ? '<p class="mdy-ov">' + esc(x.ov) + '</p>' : x.ds ? '<p class="mdy-ov">' + esc(x.ds) + '</p>' : '') +
      '<span class="mdy-fine">From ' + esc(x.src || 'the web') + (x._det ? '' : '') + '</span></div></div>';
    h += '<div class="mdy-acts"><button type="button" class="mdy-btn primary" data-act="add-log" data-autofocus>' + I.plus + ' Log ' + (x.k === 'b' ? 'a read' : x.k === 't' ? 'episodes' : 'a watch') + '</button>' +
      '<button type="button" class="mdy-btn' + (ex && ex.wa ? ' on' : '') + '" data-act="add-watch" aria-pressed="' + !!(ex && ex.wa) + '">' + (ex && ex.wa ? I.check : I.plus) + ' ' + esc(wantName(x.k)) + '</button>' +
      '<button type="button" class="mdy-btn' + (P.addRate ? ' on' : '') + '" data-act="add-rate" aria-expanded="' + !!P.addRate + '">★ Rate</button></div>';
    if (P.addRate) {
      h += '<div class="mdy-you"><div class="mdy-yr1">' + ml('Your rating') + rateInput(ex ? ex.r || 0 : 0, 'rate-add', 'Your rating for ' + x.n) +
        '<button type="button" class="mdy-like' + (ex && ex.lk ? ' on' : '') + '" data-act="add-like" aria-pressed="' + !!(ex && ex.lk) + '" aria-label="Like">' + I.heart + '</button></div>' +
        '<div class="mdy-fine">Rating without a review — tap the left half of a star for a half.</div></div>';
    }
    if (ex) h += '<button type="button" class="mdy-link" data-act="open" data-id="' + esc(ex.id) + '">Open your page for it ›</button>';
    return h;
  }

  // Log sheet: a new diary entry (for a title or a picked result) or an edit.
  function epParse(s) { var m = /^S(\d{1,2})(?:\s*E(\d{1,3}))?$/i.exec(String(s || '').replace(/\s+/g, '')); return m ? { s: +m[1], e: m[2] ? +m[2] : 0 } : null; }
  function openLog(o) {
    var t, e = null;
    if (o.eid) { e = state.e[o.eid]; if (!e) return; t = state.t[e.t]; }
    else if (o.tid) t = state.t[o.tid];
    else t = o.res;
    if (!t) return;
    var inLib = !!state.t[t.id] && !o.res, prev = inLib ? (ix.byTitle[t.id] || []) : [];
    if (e) {
      var ep = epParse(e.ep);
      P.form = { mode: 'edit', eid: e.id, tid: e.t, k: t.k, d: e.d, r: e.r || 0, lk: e.lk || 0, rw: e.rw || 0, rv: e.rv || '', sp: e.sp || '', showSp: !!e.sp,
        tg: (e.tg || []).slice(), tag: '', wh: e.wh || '', wi: e.wi || '', es: ep ? ep.s : '', ee: ep && ep.e ? ep.e : '', epRaw: ep ? '' : (e.ep || ''), n: e.n || 1 };
    } else {
      var nx = t.k === 't' && inLib ? Model.tvNext(t) : null;
      P.form = { mode: 'new', tid: inLib ? t.id : null, res: inLib ? null : t, k: t.k, d: o.d || today(), r: 0, lk: 0, rw: prev.length ? 1 : 0, rv: '', sp: '', showSp: false,
        tg: [], tag: '', wh: '', wi: '', es: nx ? nx.s : '', ee: nx ? nx.e : '', epRaw: '', n: 1 };
    }
    P.form.name = t.n; P.form.y = t.y;
    openSheet('log', logHtml(), (e ? 'Edit entry for ' : 'Log ') + t.n);
  }
  function datalist(id, map) {
    return '<datalist id="' + id + '">' + Model.topKeys(map, 20).map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join('') + '</datalist>';
  }
  function logHtml() {
    var f = P.form, kk = K[f.k], t = f.tid ? state.t[f.tid] : f.res;
    var y = Model.addDays(today(), -1);
    var h = sheetHead(f.mode === 'edit' ? 'Edit entry' : kk.verb + '…', '') +
      '<div class="mdy-lgt">' + (f.tid ? posterHtml(state.t[f.tid], 'sm') : '<span class="mdy-pst sm mdy-h-' + HUES[Model.hue(t.n)] + (t.img ? ' has' : '') + '" aria-hidden="true"><i>' + esc(initials(t.n)) + '</i>' + (t.img ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(t.img) + '">' : '') + '</span>') +
      '<span class="mdy-rtx"><span class="mdy-nm">' + esc(f.name) + '</span><span class="mdy-fine">' + esc([f.y || '', kk.label].filter(Boolean).join(' · ')) + '</span></span></div>';
    h += '<div class="mdy-frow">' + ml('Date') + '<input class="mdy-in date" type="date" data-f="d" value="' + f.d + '" max="' + today() + '" aria-label="Date ' + kk.did + '">' +
      '<button type="button" class="mdy-chip' + (f.d === today() ? ' on' : '') + '" data-act="fdate" data-d="' + today() + '">Today</button>' +
      '<button type="button" class="mdy-chip' + (f.d === y ? ' on' : '') + '" data-act="fdate" data-d="' + y + '">Yesterday</button></div>';
    h += '<div class="mdy-frow">' + ml('Rating') + rateInput(f.r, 'rate-form', 'Rating') +
      '<button type="button" class="mdy-like' + (f.lk ? ' on' : '') + '" data-act="flike" aria-pressed="' + !!f.lk + '" aria-label="Like" title="Like">' + I.heart + '</button>' +
      '<button type="button" class="mdy-chip tog' + (f.rw ? ' on' : '') + '" data-act="frw" aria-pressed="' + !!f.rw + '">' + I.again + ' ' + kk.again + '</button></div>';
    if (f.k === 't') {
      h += '<div class="mdy-frow">' + ml('Episode') + '<label class="mdy-fl2">S<input class="mdy-in num" type="number" min="1" max="99" inputmode="numeric" data-f="es" value="' + (f.es || '') + '" aria-label="Season"></label>' +
        '<label class="mdy-fl2">E<input class="mdy-in num" type="number" min="0" max="999" inputmode="numeric" data-f="ee" value="' + (f.ee || '') + '" aria-label="Episode"></label>' +
        '<label class="mdy-fl2">×<input class="mdy-in num" type="number" min="1" max="999" inputmode="numeric" data-f="n" value="' + (f.n || 1) + '" aria-label="Episodes watched in this sitting" title="Episodes in this sitting (counts toward hours)"></label></div>';
    }
    h += '<textarea class="mdy-ta" data-f="rv" rows="4" maxlength="' + Model.REVIEW_MAX + '" placeholder="Add a review…" aria-label="Review">' + esc(f.rv) + '</textarea>';
    h += f.showSp ? '<textarea class="mdy-ta spo" data-f="sp" rows="2" maxlength="' + Model.SPOIL_MAX + '" placeholder="Spoilers — hidden until tapped" aria-label="Spoilers">' + esc(f.sp) + '</textarea>' :
      '<button type="button" class="mdy-link sm" data-act="show-sp">' + I.eye + ' Add spoilers (hidden until tapped)</button>';
    var sugg = Model.topKeys(ix.tags, 12).filter(function (g) { return f.tg.indexOf(g) < 0; }).slice(0, 8);
    h += '<div class="mdy-frow wrap">' + ml('Tags') + '<span class="mdy-tagbox">' + f.tg.map(function (g) {
      return '<button type="button" class="mdy-tag on" data-act="tag-x" data-g="' + esc(g) + '" aria-label="Remove tag ' + esc(g) + '">#' + esc(g) + ' ×</button>';
    }).join('') + '<input class="mdy-in tagin" type="text" data-f="tag" value="' + esc(f.tag) + '" placeholder="' + (f.tg.length ? 'more…' : 'date night, cinema…') + '" enterkeyhint="done" aria-label="Add a tag"></span></div>' +
      (sugg.length ? '<div class="mdy-sugg">' + sugg.map(function (g) { return '<button type="button" class="mdy-tag" data-act="tag-add" data-g="' + esc(g) + '">+' + esc(g) + '</button>'; }).join('') + '</div>' : '');
    h += '<div class="mdy-frow two"><label>' + ml('Where') + '<input class="mdy-in" type="text" data-f="wh" maxlength="60" value="' + esc(f.wh) + '" list="mdy-dl-wh" placeholder="' + (f.k === 'b' ? 'Library, beach…' : 'Cinema, home…') + '"></label>' +
      '<label>' + ml('With') + '<input class="mdy-in" type="text" data-f="wi" maxlength="60" value="' + esc(f.wi) + '" list="mdy-dl-wi" placeholder="Optional"></label></div>' +
      datalist('mdy-dl-wh', ix.wh) + datalist('mdy-dl-wi', ix.wi);
    h += '<div class="mdy-bar end">' + (f.mode === 'edit' ? '<button type="button" class="mdy-btn danger-t" data-act="entry-del">' + (P.ask === 'del' ? 'Tap again to delete' : I.trash + ' Delete') + '</button><span class="mdy-sp"></span>' : '') +
      '<button type="button" class="mdy-btn" data-act="sheet-x">Cancel</button><button type="button" class="mdy-btn primary" data-act="log-save">' + (f.mode === 'edit' ? 'Save' : I.check + ' Save') + '</button></div>';
    return h;
  }
  function addTag(raw) {
    var f = P.form;
    if (!f) return;
    String(raw || '').split(',').forEach(function (s) {
      var g = Model.cleanTag(s);
      if (g && f.tg.indexOf(g) < 0 && f.tg.length < 12) f.tg.push(g);
    });
    f.tag = '';
  }
  function saveLog() {
    var f = P.form;
    if (!f) return;
    addTag(f.tag);
    if (!Model.isKey(f.d)) { toast('Pick a date', 'error'); return; }
    var tid = f.tid, t;
    if (!tid) { t = ensureTitle(f.res); if (!t) { toast('Couldn’t add that title', 'error'); return; } tid = t.id; }
    t = state.t[tid];
    var es = parseInt(f.es, 10) || 0, ee = parseInt(f.ee, 10) || 0;
    var ep = f.k === 't' ? (es ? 'S' + es + (ee ? 'E' + ee : '') : f.epRaw || '') : '';
    var fields = { d: f.d, r: f.r, lk: f.lk, rw: f.rw, rv: f.rv, sp: f.showSp ? f.sp : '', tg: f.tg, wh: f.wh, wi: f.wi, ep: ep, n: f.k === 't' ? Math.max(1, parseInt(f.n, 10) || 1) : 0 };
    var ok = f.mode === 'edit' ? Model.editEntry(state, f.eid, fields, nowS()) : Model.addEntry(state, Object.assign({ t: tid }, fields), nowS());
    if (!ok) { toast('Couldn’t save that entry', 'error'); return; }
    // An episode past the saved progress moves it forward.
    if (f.k === 't' && es) {
      var cur = state.t[tid];
      if (!cur.ps || es > cur.ps || (es === cur.ps && ee > (cur.pe || 0))) Model.setTv(state, tid, es, ee || (cur.eps && cur.eps[es - 1]) || 0, nowS());
    }
    if (f.finish && f.k === 'b') Model.editTitle(state, tid, { st: 'd', at: state.t[tid].pg || null }, nowS());
    var name = t.n, r = f.r, mode = f.mode;
    changed();
    haptic(10);
    closeSheet();
    toast(mode === 'edit' ? 'Entry saved' : 'Logged ' + name + (r ? ' ' + Model.starText(r) : ''), 'success', 1800);
    render();
  }

  // Pick for tonight.
  function openPick() {
    P.pk = { maxMin: 0, high: false, genre: P.genre || '', cur: null, not: [] };
    rollPick();
    openSheet('pick', pickHtml(), 'Pick something for tonight');
  }
  function rollPick() {
    var pk = P.pk, f = { kind: P.kind, maxMin: pk.maxMin, high: pk.high, genre: pk.genre, not: pk.not };
    pk.cur = Model.pick(state, f, Math.random);
    if (pk.cur) { pk.not.push(pk.cur.id); if (pk.not.length > 30) pk.not.shift(); }
  }
  function pickHtml() {
    var pk = P.pk, pool = Model.pickFilter(state, { kind: P.kind, maxMin: pk.maxMin, high: pk.high, genre: pk.genre });
    var gs = {};
    Model.watchlist(state, P.kind, 'title').forEach(function (t) { (t.g || []).forEach(function (g) { gs[g] = (gs[g] || 0) + 1; }); });
    var h = sheetHead(I.dice + ' Pick for tonight', 'From your ' + (P.kind ? K[P.kind].noun + ' ' : '') + wantShort(P.kind) + ' list · ' + Model.plural(pool.length, 'match', 'matches'));
    h += '<div class="mdy-frow wrap">';
    if (P.kind !== 'b') h += '<span class="mdy-seg" role="group" aria-label="Length">' + [[0, 'Any length'], [120, 'Under 2 h'], [90, 'Under 90 min']].map(function (o) {
      return '<button type="button" data-act="pk-len" data-v="' + o[0] + '" class="' + (pk.maxMin === o[0] ? 'on' : '') + '" aria-pressed="' + (pk.maxMin === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</span>';
    h += '<button type="button" class="mdy-chip tog' + (pk.high ? ' on' : '') + '" data-act="pk-high" aria-pressed="' + pk.high + '">' + I.flag + ' High priority</button>';
    var gk = Model.topKeys(gs, 30);
    if (gk.length) h += '<label class="mdy-sel"><span class="mdy-ml">Genre</span><select data-k="pk-genre"><option value="">Any</option>' + gk.map(function (g) {
      return '<option value="' + esc(g) + '"' + (pk.genre === g ? ' selected' : '') + '>' + esc(g) + '</option>';
    }).join('') + '</select></label>';
    h += '</div>';
    var t = pk.cur;
    if (!t) h += '<div class="mdy-none">' + (pool.length ? '' : 'Nothing on your list matches — loosen a filter.') + '</div>';
    else {
      h += '<div class="mdy-pick" aria-live="polite">' + posterHtml(t, 'lg') + '<div class="mdy-dinfo">' + ml(esc([K[t.k].label].concat(metaBits(t)).join(' · '))) +
        '<h3 class="mdy-dname">' + esc(t.n) + '</h3>' + (t.by ? '<div class="mdy-dby">' + esc(byLine(t)) + '</div>' : '') +
        (t.g ? '<div class="mdy-gs">' + t.g.map(function (g) { return '<span class="mdy-g">' + esc(g) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="mdy-fine">Added ' + Model.fmtDate(t.wa) + ' · ' + PRIO[t.wp || 2].toLowerCase() + ' priority</div></div></div>' +
        '<div class="mdy-bar end"><button type="button" class="mdy-btn" data-act="pk-again"' + (pool.length > 1 ? '' : ' disabled') + '>' + I.dice + ' Another</button>' +
        '<button type="button" class="mdy-btn" data-act="open" data-id="' + esc(t.id) + '">Open</button>' +
        '<button type="button" class="mdy-btn primary" data-act="pk-log" data-id="' + esc(t.id) + '">' + I.play + ' ' + (t.k === 'b' ? 'Start it' : 'Log it') + '</button></div>';
    }
    return h;
  }

  // ⋯ menu: insert, export, import, settings, sync size.
  function openMenu() { openSheet('menu', menuHtml(), 'Media Diary menu'); renderSizeMeter(); }
  function menuHtml() {
    var kk = P.kind, y = today().slice(0, 4);
    var item = function (act, icon, title, sub, extra) {
      return '<button type="button" class="mdy-mi" data-act="' + act + '"' + (extra || '') + '>' + icon + '<span><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span></button>';
    };
    var tk = kk || 'm';
    return sheetHead('Media Diary', 'Private to you · synced across your devices') +
      '<div class="mdy-sec">' + ml('Insert into the note') + '</div><div class="mdy-menu">' +
      item('ins-top', I.list, 'My top ' + state.cfg.topN + ' ' + K[tk].nouns, 'A ranked Markdown list') +
      item('ins-year', I.spark, y + ' in review' + (kk ? ' — ' + K[kk].plural : ''), 'Counts, favorites and highlights') +
      item('ins-watch', I.flag, 'My ' + wantShort(kk) + ' list', 'A checklist') + '</div>' +
      '<div class="mdy-sec">' + ml('Export') + '</div><div class="mdy-menu">' +
      item('exp-diary', I.down, 'Reviews as CSV', (kk ? K[kk].plural : 'All kinds') + ' · Date, Name, Year, Rating, Review…') +
      item('exp-watch', I.down, wantName(kk) + ' as CSV') +
      item('exp-json', I.down, 'Full backup (JSON)', 'Everything except posters') + '</div>' +
      '<div class="mdy-sec">' + ml('Import') + '</div><div class="mdy-menu">' +
      item('bulk', I.list, 'Paste a list…', 'One title per line; films and TV are told apart for you') +
      item('import', I.upload, 'CSV or backup…', 'Diary exports from other apps: map Name, Year, Rating, WatchedDate, Review…') + '</div>' +
      '<div class="mdy-sec">' + ml('Settings') + '</div><div class="mdy-frow">' + ml('Week starts') +
      '<span class="mdy-seg" role="group" aria-label="Week starts on">' + [[0, 'Sunday'], [1, 'Monday']].map(function (o) {
        return '<button type="button" data-act="wk" data-v="' + o[0] + '" class="' + (prefs.wk === o[0] ? 'on' : '') + '" aria-pressed="' + (prefs.wk === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</span></div>' +
      '<div class="mdy-frow">' + ml('Posters') + '<span class="mdy-seg" role="group" aria-label="Posters">' + [[1, 'Show'], [0, 'Hide']].map(function (o) {
        var on = +prefs.posters === o[0];
        return '<button type="button" data-act="posters" data-v="' + o[0] + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + o[1] + '</button>';
      }).join('') + '</span></div>' +
      '<div class="mdy-menu">' + item('goal', I.spark, 'Yearly goals…', 'How many to watch and read in ' + y) +
      item('clear-posters', I.image, 'Clear downloaded posters', 'Frees space on this device; they download again when needed. Your own covers stay.') + '</div>' +
      '<div class="mdy-sec">' + ml('Sync') + '</div><div class="mdy-size" data-sec="size"></div>' +
      '<p class="mdy-fine">Posters stay on each device; only titles, ratings, entries and lists sync. Film data: Wikipedia &amp; Wikidata (CC0 / CC BY-SA), TV: TVmaze (CC BY-SA), books: Open Library. IMDb is linked, never scraped.</p>';
  }
  function renderSizeMeter() {
    if (!P || P.sheetKind !== 'menu') return;
    var el = P.sheet.querySelector('[data-sec="size"]');
    if (!el) return;
    if (!sizeInfo) { measure(Model.serialize(state)); el.innerHTML = '<span class="mdy-fine">Measuring…</span>'; return; }
    var pct = Math.min(1, sizeInfo.pct), warn = sizeInfo.pct >= 0.8;
    el.innerHTML = '<span class="mdy-gbar big' + (warn ? ' warn' : '') + '" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(sizeInfo.pct * 100) + '"><i style="width:' + Math.round(pct * 100) + '%"></i></span>' +
      '<span class="mdy-fine">About ' + fmtKB(sizeInfo.enc) + ' of ' + fmtKB(Model.SYNC_CAP) + ' (' + Math.round(sizeInfo.pct * 100) + '%) · ' + num(Object.keys(state.t).length) + ' titles, ' + num(Object.keys(state.e).length) + ' entries' +
      (warn ? ' — <b class="mdy-warn-t">getting full:</b> long reviews and notes take the most room; export a backup and trim old ones.' : '') + '</span>';
  }

  // Import: CSV mapping, or a JSON backup merged in.
  var MAIN_FIELDS = ['name', 'year', 'date', 'rating', 'review', 'kind'];
  var FIELD_LABEL = { name: 'Name', year: 'Year', kind: 'Kind', rating: 'Rating', date: 'Watched date', review: 'Review', spoiler: 'Spoilers', tags: 'Tags', liked: 'Liked', rewatch: 'Rewatch', creator: 'Director / author',
    imdb: 'IMDb id', isbn: 'ISBN', where: 'Where', with: 'With', episode: 'Episode', pages: 'Pages', runtime: 'Runtime', status: 'Status / shelf' };
  function onFile() {
    var file = P.file.files && P.file.files[0];
    P.file.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('That file is too big (8 MB max)', 'error'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var text = String(rd.result || '');
      if (/^\s*[\[{]/.test(text)) {
        var obj = null;
        try { obj = JSON.parse(text); } catch (e) {}
        var imp = obj ? Model.fromJSON(obj, nowS()) : null;
        if (!imp) { toast('That isn’t a Media Diary backup', 'error'); return; }
        var before = Object.keys(state.e).length, bt = Object.keys(state.t).length;
        state = Model.merge(state, imp);
        changed();
        closeSheet();
        render();
        toast('Backup merged: +' + (Object.keys(state.t).length - bt) + ' titles, +' + (Object.keys(state.e).length - before) + ' entries', 'success', 3000);
        return;
      }
      var rows = Model.parseCSV(text);
      if (rows.length < 2) { toast('No rows found in that file', 'error'); return; }
      var head = rows[0];
      P.imp = { name: file.name, head: head, rows: rows.slice(1), map: Model.guessMapping(head), kind: P.kind || 'm', scale: 0, noDate: 'auto', more: false };
      if (P.imp.map.name < 0) P.imp.map.name = 0;
      openSheet('import', importHtml(), 'Import CSV');
    };
    rd.onerror = function () { toast('Couldn’t read that file', 'error'); };
    rd.readAsText(file);
  }
  function importHtml() {
    var im = P.imp, fields = im.more ? Model.FIELDS.map(function (f) { return f[0]; }) : MAIN_FIELDS;
    var opts = function (sel) {
      return '<option value="-1">—</option>' + im.head.map(function (h, i) { return '<option value="' + i + '"' + (sel === i ? ' selected' : '') + '>' + esc(h || 'Column ' + (i + 1)) + '</option>'; }).join('');
    };
    var h = sheetHead('Import ' + esc(im.name), Model.plural(im.rows.length, 'row') + ' · match the columns');
    h += '<div class="mdy-map">' + fields.map(function (f) {
      return '<label class="mdy-maprow"><span>' + FIELD_LABEL[f] + (f === 'name' ? ' *' : '') + '</span><select data-k="map" data-f="' + f + '">' + opts(im.map[f]) + '</select></label>';
    }).join('') + '</div><button type="button" class="mdy-link sm" data-act="imp-more">' + (im.more ? 'Fewer fields' : 'More fields (tags, liked, rewatch, director, IMDb, ISBN…)') + '</button>';
    if (im.map.kind < 0) {
      h += '<div class="mdy-frow">' + ml('These are') + '<span class="mdy-seg" role="group" aria-label="Kind">' + KO.map(function (k) {
        return '<button type="button" data-act="imp-kind" data-k="' + k + '" class="' + (im.kind === k ? 'on' : '') + '" aria-pressed="' + (im.kind === k) + '">' + K[k].plural + '</button>';
      }).join('') + '</span></div>';
    }
    var auto = Model.detectScale(im.rows.map(function (r) { return im.map.rating >= 0 ? r[im.map.rating] : ''; }));
    h += '<div class="mdy-frow wrap">' + ml('Ratings out of') + '<span class="mdy-seg" role="group" aria-label="Rating scale">' + [[0, 'Auto (' + auto + ')'], [5, '5'], [10, '10'], [100, '100']].map(function (o) {
      return '<button type="button" data-act="imp-scale" data-v="' + o[0] + '" class="' + (im.scale === o[0] ? 'on' : '') + '" aria-pressed="' + (im.scale === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</span></div>';
    h += '<div class="mdy-frow wrap">' + ml('Rows with no date') + '<span class="mdy-seg" role="group" aria-label="Rows without a date">' + [['auto', 'Rate, else ' + wantShort(im.kind)], ['watch', wantName(im.kind)], ['skip', 'Skip']].map(function (o) {
      return '<button type="button" data-act="imp-nodate" data-v="' + o[0] + '" class="' + (im.noDate === o[0] ? 'on' : '') + '" aria-pressed="' + (im.noDate === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</span></div>';
    var sc = im.scale || auto;
    h += '<div class="mdy-sec">' + ml('Preview') + '</div><div class="mdy-prev">' + im.rows.slice(0, 4).map(function (r) {
      var c = function (f) { return im.map[f] >= 0 ? String(r[im.map[f]] || '').trim() : ''; };
      var d = Model.parseDate(c('date')), rt = Model.parseRating(c('rating'), sc);
      return '<div class="mdy-prow"><span class="mdy-nm">' + esc(c('name') || '—') + '</span><span class="mdy-fine">' + esc([Model.parseYear(c('year')) || '', d ? Model.fmtDate(d) : 'no date', Model.KINDS[Model.kindFrom(c('kind')) || im.kind].label].filter(Boolean).join(' · ')) +
        '</span>' + (rt ? starsHtml(rt) : '') + '</div>';
    }).join('') + '</div>';
    h += '<div class="mdy-bar end"><button type="button" class="mdy-btn" data-act="sheet-x">Cancel</button><button type="button" class="mdy-btn primary" data-act="imp-go"' + (im.map.name < 0 ? ' disabled' : '') + '>' + I.upload + ' Import ' + Model.plural(im.rows.length, 'row') + '</button></div>';
    return h;
  }
  function runImport() {
    var im = P.imp;
    if (!im || im.map.name < 0) return;
    var r = Model.importRows(state, im.rows, im.map, { kind: im.kind, scale: im.scale, noDate: im.noDate, today: today(), nowS: nowS() });
    changed();
    closeSheet();
    P.view = 'diary'; P.stack = [];
    render();
    var bits = [];
    if (r.entries) bits.push(Model.plural(r.entries, 'entry', 'entries'));
    if (r.watch) bits.push(r.watch + ' ' + wantShort(im.kind));
    if (r.rated) bits.push(r.rated + ' rated');
    if (r.dupes) bits.push(r.dupes + ' already here');
    if (r.skipped) bits.push(r.skipped + ' skipped');
    toast('Imported: ' + (bits.join(', ') || 'nothing new'), r.entries || r.watch || r.rated ? 'success' : 'info', 4000);
    measure(Model.serialize(state));
  }

  // Paste a list: one title per line → looked up (film or TV decided per line) → watchlist or diary.
  var BULK_MODES = [['a', 'Auto'], ['m', 'Films'], ['t', 'TV'], ['b', 'Books']];
  var BULK_PAR = 2;
  function bulkKinds(mode) { return mode === 'a' ? ['m', 't'] : [mode]; }
  function lineCount(text) { return Model.parseList(text).length; }
  function openBulk(text) {
    abortBulk();
    P.bk = { text: text || '', mode: P.kind === 'b' ? 'b' : P.kind === 't' ? 't' : 'a', stage: 'edit', items: [], dest: 'watch', d: today(), seq: 0, ctl: null };
    openSheet('bulk', bulkHtml(), 'Paste a list');
    if (text && lineCount(text)) bulkLookup();
  }
  function abortBulk() { if (P && P.bk && P.bk.ctl) { try { P.bk.ctl.abort(); } catch (e) {} P.bk.ctl = null; } }
  function bulkLookup() {
    var B = P.bk, list = Model.parseList(B.text);
    if (!list.length) { toast('No titles found — put one per line', 'error'); return; }
    if (offline()) { toast('You’re offline — titles can’t be looked up right now', 'error'); return; }
    abortBulk();
    B.items = list.map(function (x) { return { q: x.q, y: x.y, h: x.k, st: 'wait', c: {}, ko: '', sel: null, off: false }; });
    B.stage = 'review';
    B.seq++;
    B.ctl = typeof AbortController === 'function' ? new AbortController() : null;
    resheet(bulkHtml());
    var seq = B.seq, next = 0;
    loadNet().then(function (N) {
      var worker = function () {
        if (!P || P.bk !== B || B.seq !== seq || next >= B.items.length) return null;
        var i = next++;
        return bulkFetch(N, i, null).then(worker);
      };
      for (var w = 0; w < BULK_PAR; w++) worker();
    }, function () {
      B.items.forEach(function (it) { it.st = 'fail'; });
      resheet(bulkHtml());
    });
  }
  // Looks one line up (kinds: all the line needs, or one more after a switch), then repaints its row.
  function bulkFetch(N, i, kinds) {
    var B = P.bk, it = B.items[i], seq = B.seq;
    var want = kinds || (it.h ? [it.h] : bulkKinds(B.mode));
    it.st = 'busy';
    paintBulkRow(i);
    return N.lookup(it.q, it.y, want, B.ctl ? B.ctl.signal : null).then(function (c) {
      if (!P || P.bk !== B || B.seq !== seq) return;
      want.forEach(function (k) { it.c[k] = c[k] || []; });
      it.c.fail = (it.c.fail || []).filter(function (k) { return want.indexOf(k) < 0; }).concat(c.fail || []);
      it.st = it.c.fail.length ? 'fail' : 'ok';
      paintBulk();
    }, function () {
      if (!P || P.bk !== B || B.seq !== seq) return;
      it.st = 'fail';
      paintBulk();
    });
  }
  // The list's usual kind (from the lines that are clear-cut) settles the close calls.
  function bulkPrior() {
    var B = P.bk, n = { m: 0, t: 0 };
    if (B.mode !== 'a') return B.mode;
    var N = net();
    if (!N) return 'm';
    B.items.forEach(function (it) {
      if (it.off || it.st !== 'ok' || it.h) return;
      var d = N.decideKind(it.c, ['m', 't'], '', '');
      if (d.sure) n[d.k]++;
    });
    return n.t > n.m ? 't' : 'm';
  }
  // A line's pick → { k, x (result or null = add as typed), sure }.
  function bulkPick(it, prior) {
    var N = net(), B = P.bk;
    var kinds = it.h ? [it.h] : bulkKinds(B.mode);
    var d = it.ko ? { k: it.ko, sure: true } : N ? N.decideKind(it.c, kinds, it.h, prior) : { k: kinds[0], sure: false };
    var list = it.c[d.k] || [];
    var x = it.sel === -1 ? null : it.sel != null && list[it.sel] ? list[it.sel] : list.length && (list[0]._s || 0) >= 1 ? list[0] : null;
    return { k: d.k, x: x };
  }
  function bulkHtml() {
    var B = P.bk;
    if (B.stage === 'edit') {
      var n = lineCount(B.text);
      return sheetHead('Paste a list', 'One title per line') +
        '<textarea class="mdy-ta mdy-bkta" data-k="bk-text" rows="9" data-autofocus spellcheck="false" aria-label="Titles, one per line" placeholder="- House of Dynamite&#10;- Severance&#10;- Toy Story 5 (2026)&#10;- The Bear [TV]">' + esc(B.text) + '</textarea>' +
        '<div class="mdy-frow wrap">' + ml('Kind') + '<span class="mdy-seg" role="group" aria-label="Kind">' + BULK_MODES.map(function (o) {
          return '<button type="button" data-act="bk-mode" data-v="' + o[0] + '" class="' + (B.mode === o[0] ? 'on' : '') + '" aria-pressed="' + (B.mode === o[0]) + '"' +
            (o[0] === 'a' ? ' title="Films and TV: each line is matched to whichever fits"' : '') + '>' + o[1] + '</button>';
        }).join('') + '</span></div>' +
        '<div class="mdy-bar end"><button type="button" class="mdy-btn" data-act="sheet-x">Cancel</button>' +
        '<button type="button" class="mdy-btn primary" data-act="bk-go" data-n="' + n + '"' + (n ? '' : ' disabled') + '>' + I.search + ' ' + bulkGoLabel(n) + '</button></div>';
    }
    return sheetHead('Paste a list', '<span data-sec="bk-sum">' + bulkSummary() + '</span>') +
      '<div class="mdy-bkl">' + B.items.map(function (it, i) { return bulkRowHtml(i); }).join('') + '</div>' +
      '<div class="mdy-frow wrap">' + ml('Add to') + '<span class="mdy-seg" role="group" aria-label="Add to">' + [['watch', bulkWantName()], ['log', 'Reviews']].map(function (o) {
        return '<button type="button" data-act="bk-dest" data-v="' + o[0] + '" class="' + (B.dest === o[0] ? 'on' : '') + '" aria-pressed="' + (B.dest === o[0]) + '">' + esc(o[1]) + '</button>';
      }).join('') + '</span>' + (B.dest === 'log' ? '<input class="mdy-in date" type="date" data-k="bk-d" value="' + esc(B.d) + '" max="' + today() + '" aria-label="Date watched">' : '') + '</div>' +
      '<div class="mdy-bar end"><button type="button" class="mdy-btn" data-act="bk-edit">' + I.back + ' Edit list</button>' +
      '<button type="button" class="mdy-btn primary" data-act="bk-add" data-sec="bk-add">' + bulkAddLabel() + '</button></div>';
  }
  function bulkGoLabel(n) { return n ? 'Look up ' + Model.plural(n, 'title') : 'Look up'; }
  function bulkWantName() { return wantName(P.bk.mode); }
  function bulkLive() { return P.bk.items.filter(function (it) { return !it.off; }); }
  function bulkAddLabel() {
    var B = P.bk, n = bulkLive().length, busy = B.items.some(function (it) { return !it.off && (it.st === 'wait' || it.st === 'busy'); });
    return busy ? 'Looking up…' : I.plus + ' Add ' + Model.plural(n, 'title');
  }
  function bulkSummary() {
    var B = P.bk, live = bulkLive(), done = live.filter(function (it) { return it.st === 'ok' || it.st === 'fail'; }).length;
    if (done < live.length) return 'Looking up ' + done + ' of ' + live.length + '…';
    var prior = bulkPrior(), by = {}, typed = 0, fails = 0;
    live.forEach(function (it) {
      if (it.st === 'fail') fails++;
      var p = bulkPick(it, prior);
      by[p.k] = (by[p.k] || 0) + 1;
      if (!p.x) typed++;
    });
    var bits = KO.filter(function (k) { return by[k]; }).map(function (k) { return Model.plural(by[k], K[k].noun); });
    if (typed) bits.push(typed + ' as typed');
    if (fails) bits.push(fails + ' couldn’t be looked up');
    return esc(bits.join(' · ') || 'Nothing to add');
  }
  function bulkRowHtml(i) {
    var B = P.bk, it = B.items[i];
    if (it.off) return '<div class="mdy-bkr off" data-row="' + i + '"><span class="mdy-bkq">' + esc(it.q) + '</span><button type="button" class="mdy-link sm" data-act="bk-undo" data-i="' + i + '">Undo</button></div>';
    var head = '<div class="mdy-bkr" data-row="' + i + '">';
    var x_ = '<button type="button" class="mdy-ib sm" data-act="bk-del" data-i="' + i + '" aria-label="Leave out ' + esc(it.q) + '" title="Leave out">' + I.x + '</button>';
    if (it.st === 'wait' || it.st === 'busy') {
      return head + '<span class="mdy-pst sm mdy-h-' + HUES[Model.hue(it.q)] + ' mdy-bkwait" aria-hidden="true"><i>' + esc(initials(it.q)) + '</i></span>' +
        '<span class="mdy-rtx"><span class="mdy-rn"><span class="mdy-nm">' + esc(it.q) + '</span></span><span class="mdy-rm"><span class="mdy-by">' + (it.st === 'busy' ? 'Looking up…' : 'Waiting…') + '</span></span></span>' + x_ + '</div>';
    }
    var p = bulkPick(it, bulkPrior()), x = p.x, list = it.c[p.k] || [];
    var name = x ? x.n : it.q, sub = [];
    if (x) {
      if (x.k === 't' && x.span) sub.push(x.span); else if (x.y) sub.push(x.y);
      if (x.by && x.by.length) sub.push(x.by.slice(0, 2).join(', '));
      if (Model.fold(x.n) !== Model.fold(it.q)) sub.push('for “' + it.q + '”');
    } else sub.push(it.st === 'fail' && it.c.fail.indexOf(p.k) >= 0 ? 'Couldn’t look it up — adds as typed' : list.length ? 'Adds as typed' : 'No match — adds as typed');
    var ex = x ? existing(x) : Model.findTitle(state, p.k, it.q, it.y);
    var kindSeg = it.h === 'b' || P.bk.mode === 'b' ? '' : '<span class="mdy-seg sm" role="group" aria-label="Kind of ' + esc(it.q) + '">' + ['m', 't'].map(function (k) {
      return '<button type="button" data-act="bk-kind" data-i="' + i + '" data-k="' + k + '" class="' + (p.k === k ? 'on' : '') + '" aria-pressed="' + (p.k === k) + '">' + K[k].label + '</button>';
    }).join('') + '</span>';
    var selIdx = x ? list.indexOf(x) : -1;
    var alts = '<label class="mdy-sel mdy-bkalt"><select data-k="bk-sel" data-i="' + i + '" aria-label="Match for ' + esc(it.q) + '">' +
      list.slice(0, 8).map(function (r, j) {
        return '<option value="' + j + '"' + (j === selIdx ? ' selected' : '') + '>' + esc(r.n + (r.y ? ' (' + r.y + ')' : '')) + '</option>';
      }).join('') + '<option value="-1"' + (selIdx < 0 ? ' selected' : '') + '>“' + esc(it.q) + '” as typed</option></select></label>';
    return head + '<span class="mdy-pst sm mdy-h-' + HUES[Model.hue(name)] + (x && x.img ? ' has' : '') + '" aria-hidden="true"><i>' + esc(initials(name)) + '</i>' +
      (prefs.posters && x && x.img ? '<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(x.img) + '">' : '') + '</span>' +
      '<span class="mdy-rtx"><span class="mdy-rn"><span class="mdy-nm">' + esc(name) + '</span>' + (ex ? '<span class="mdy-badge">' + (ix.cnt[ex.id] ? 'Logged' : ex.wa ? wantName(ex.k) : 'Saved') + '</span>' : '') + '</span>' +
      '<span class="mdy-rm"><span class="mdy-by' + (x ? '' : ' mdy-bkwarn') + '">' + esc(sub.join(' · ')) + '</span>' + (it.st === 'fail' ? '<button type="button" class="mdy-link sm" data-act="bk-retry" data-i="' + i + '">Try again</button>' : '') + '</span>' +
      '<span class="mdy-bkc">' + kindSeg + alts + '</span></span>' + x_ + '</div>';
  }
  // Repaints the rows (a close call can flip once the list's usual kind is known), the count and the button.
  function paintBulk() {
    if (!P || P.sheetKind !== 'bulk' || P.bk.stage !== 'review') return;
    P.bk.items.forEach(function (it, i) { paintBulkRow(i); });
    var sum = P.sheet.querySelector('[data-sec="bk-sum"]'), add = P.sheet.querySelector('[data-sec="bk-add"]');
    if (sum) sum.innerHTML = bulkSummary();
    if (add) add.innerHTML = bulkAddLabel();
  }
  function paintBulkRow(i) {
    if (!P || P.sheetKind !== 'bulk') return;
    var el = P.sheet.querySelector('.mdy-bkr[data-row="' + i + '"]');
    if (!el) return;
    var html = bulkRowHtml(i);
    if (el.outerHTML === html) return;
    var had = el.contains(document.activeElement) ? document.activeElement.getAttribute('data-act') || document.activeElement.getAttribute('data-k') : '';
    el.outerHTML = html;
    if (had) { var nx = P.sheet.querySelector('.mdy-bkr[data-row="' + i + '"] [data-act="' + had + '"], .mdy-bkr[data-row="' + i + '"] [data-k="' + had + '"]'); if (nx) try { nx.focus({ preventScroll: true }); } catch (e) {} }
  }
  function bulkSetKind(i, k) {
    var B = P.bk, it = B.items[i];
    if (!it) return;
    it.ko = k; it.sel = null;
    if (!it.c[k] && it.st !== 'busy') { loadNet().then(function (N) { bulkFetch(N, i, [k]); }, function () {}); return; }
    paintBulk();
  }
  function bulkAdd() {
    var B = P.bk;
    if (!B || B.items.some(function (it) { return !it.off && (it.st === 'wait' || it.st === 'busy'); })) return;
    var prior = bulkPrior(), ns = nowS(), d = B.dest === 'log' && Model.isKey(B.d) ? B.d : today();
    var res = { added: 0, watch: 0, logged: 0, already: 0 }, fresh = [], done = {};
    bulkLive().forEach(function (it) {
      var p = bulkPick(it, prior), t;
      if (p.x) {
        var known = existing(p.x);
        t = ensureTitle(p.x);
        if (t && !known) { res.added++; fresh.push(p.x); }
      } else {
        t = Model.findTitle(state, p.k, it.q, it.y);
        if (!t) {
          t = Model.upsertTitle(state, { id: Model.freeTitleId(state, Model.manualId(p.k, it.q, it.y)), k: p.k, n: it.q, y: it.y || null }, ns);
          if (t) res.added++;
        }
      }
      if (!t) return;
      if (done[t.id]) { res.already++; return; }
      done[t.id] = 1;
      if (B.dest === 'log') {
        if ((ix.byTitle[t.id] || []).some(function (e) { return e.d === d; })) { res.already++; return; }
        if (Model.addEntry(state, { t: t.id, d: d }, ns)) res.logged++;
      } else if (ix.cnt[t.id] || t.wa) res.already++;
      else { Model.setWatch(state, t.id, true, 2, today(), ns); res.watch++; }
    });
    changed();
    var dest = B.dest;
    closeSheet();
    P.view = dest === 'log' ? 'diary' : 'watch'; P.stack = [];
    render();
    var bits = [];
    if (res.watch) bits.push(res.watch + ' ' + wantShort(B.mode));
    if (res.logged) bits.push(Model.plural(res.logged, 'entry', 'entries'));
    if (res.already) bits.push(res.already + ' already there');
    toast('Added ' + (bits.join(', ') || 'nothing new'), res.watch || res.logged ? 'success' : 'info', 3500);
    measure(Model.serialize(state));
    bulkDetails(fresh);
    clearTimeout(P.gT);
    P.gT = setTimeout(autoGenres, 4000 + fresh.length * 1500);
  }
  // Runtimes, genres, directors and seasons for the new titles, one at a time in the background.
  function bulkDetails(list) {
    if (!list.length || offline()) return;
    loadNet().then(function (N) {
      var i = 0;
      var step = function () {
        if (!P || i >= list.length) return;
        var x = list[i++];
        N.details(x).then(function (d) {
          var t = existing(x);
          if (t && P) applyDetails(t.id, d);
        }).then(function () { setTimeout(step, 350); }, function () { setTimeout(step, 350); });
      };
      step();
    }, function () {});
  }
  // Genres for titles that have none (added by hand, pasted as typed, or saved before details
  // loaded): by source id where there is one, else by an exact title (and year) match. Runs in
  // the background a few seconds after the panel opens, a title at a time; a title tried in the
  // last two weeks is left alone.
  var GENRE_TRIED = 'mdy-genre-tried', GENRE_RETRY = 14 * 86400, GENRE_BATCH = 40;
  function needsGenres(t) { return t && KO.indexOf(t.k) >= 0 && !(t.g && t.g.length); }
  function autoGenres() {
    if (!P || P.gRun || offline() || !idb()) return;
    var todo = Object.keys(state.t).map(function (id) { return state.t[id]; }).filter(needsGenres);
    if (!todo.length) return;
    P.gRun = true;
    var tried = {}, now = nowS();
    idb().get(GENRE_TRIED).catch(function () { return null; }).then(function (v) {
      if (v && typeof v === 'object') for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k) && now - v[k] < GENRE_RETRY && state.t[k]) tried[k] = v[k];
      todo = todo.filter(function (t) { return !tried[t.id]; }).slice(0, GENRE_BATCH);
      return loadNet();
    }).then(function (N) {
      var i = 0;
      var step = function () {
        if (!P || i >= todo.length) {
          if (P) P.gRun = false;
          try { idb().set(GENRE_TRIED, tried).catch(function () {}); } catch (e) {}
          return;
        }
        var t = state.t[todo[i++].id];
        if (!needsGenres(t)) { step(); return; }
        tried[t.id] = nowS();
        genresFor(N, t).then(function (d) { if (P && d && state.t[t.id]) applyDetails(t.id, d); }, function () {})
          .then(function () { setTimeout(step, 500); });
      };
      step();
    }, function () { if (P) P.gRun = false; });
  }
  function genresFor(N, t) {
    var x = { id: t.id, k: t.k, n: t.n, y: t.y, img: Model.unpackImg(t.img) };
    if (/^(wd:Q\d+|tv:\d+)$/.test(t.id)) return N.details(x);
    return N.lookup(t.n, t.y || 0, [t.k], null).then(function (c) {
      var r = (c[t.k] || [])[0];
      if (!r || (r._s || 0) < 3) return null;
      var d = { g: r.g, by: r.by, rt: r.rt, pg: r.pg, im: r.im, img: r.img, y: r.y };
      if (r.g && r.g.length) return d;
      return N.details(r).then(function (more) { for (var f in more) if (Object.prototype.hasOwnProperty.call(more, f)) d[f] = more[f]; return d; });
    });
  }
  function onPaste(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t && t.tagName;
    if (P.sheetKind && P.sheetKind !== 'bulk') return;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || ((tag === 'INPUT') && t !== P.qEl)) return;
    var text = e.clipboardData && e.clipboardData.getData('text/plain');
    if (!text || Model.parseList(text).length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    if (P.sheetKind === 'bulk' && P.bk.stage === 'edit') { P.bk.text = text; resheet(bulkHtml()); bulkLookup(); return; }
    openBulk(text);
  }

  // Manual title (add or edit details).
  function openManual(o) {
    var t = o && o.id ? state.t[o.id] : null;
    P.man = t ? { mode: 'edit', id: t.id, k: t.k, n: t.n, y: t.y || '', by: (t.by || []).join(', '), g: (t.g || []).join(', '), len: t.k === 'b' ? t.pg || '' : t.rt || '', code: t.k === 'b' ? t.isbn || '' : t.im || '', img: Model.unpackImg(t.img) }
      : { mode: 'new', k: (o && o.k) || P.kind || 'm', n: (o && o.n) || '', y: '', by: '', g: '', len: '', code: '', img: '' };
    openSheet('manual', manualHtml(), t ? 'Edit details' : 'Add by hand');
  }
  function manualHtml() {
    var m = P.man;
    var h = sheetHead(m.mode === 'edit' ? 'Edit details' : 'Add by hand', m.mode === 'edit' ? 'Your changes stay with this title' : 'Works offline — fill in what you know');
    if (m.mode === 'new') h += '<div class="mdy-frow">' + ml('Kind') + '<span class="mdy-seg" role="group" aria-label="Kind">' + KO.map(function (k) {
      return '<button type="button" data-act="man-kind" data-k="' + k + '" class="' + (m.k === k ? 'on' : '') + '" aria-pressed="' + (m.k === k) + '">' + K[k].label + '</button>';
    }).join('') + '</span></div>';
    var inp = function (f, label, attrs, ph) {
      return '<label class="mdy-fcol">' + ml(label) + '<input class="mdy-in" data-m="' + f + '" value="' + esc(m[f]) + '" ' + (attrs || 'type="text"') + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></label>';
    };
    h += '<div class="mdy-fgrid">' + inp('n', 'Title *', 'type="text" maxlength="160" data-autofocus') + inp('y', 'Year', 'type="number" min="1800" max="2200" inputmode="numeric"') +
      inp('by', K[m.k].byPl + (m.k === 't' ? ' / network' : ''), 'type="text" maxlength="160"', 'Comma-separated') + inp('g', 'Genres', 'type="text" maxlength="160"', 'Drama, Comedy') +
      inp('len', m.k === 'b' ? 'Pages' : m.k === 't' ? 'Episode length (min)' : 'Runtime (min)', 'type="number" min="1" max="50000" inputmode="numeric"') +
      inp('code', m.k === 'b' ? 'ISBN' : 'IMDb id', 'type="text" maxlength="20"', m.k === 'b' ? '978…' : 'tt…') + '</div>' +
      '<label class="mdy-fcol">' + ml('Cover image URL') + '<input class="mdy-in" data-m="img" type="url" value="' + esc(m.img) + '" placeholder="https://… (or upload one from the title page)"></label>';
    h += '<div class="mdy-bar end"><button type="button" class="mdy-btn" data-act="sheet-x">Cancel</button><button type="button" class="mdy-btn primary" data-act="man-save">' + (m.mode === 'edit' ? 'Save' : I.plus + ' Add') + '</button></div>';
    return h;
  }
  function saveManual() {
    var m = P.man;
    if (!m) return;
    var n = Model.cleanText(m.n, Model.NAME_MAX);
    if (!n) { toast('Give it a title', 'error'); var i = P.sheet.querySelector('[data-m="n"]'); if (i) i.focus(); return; }
    var y = parseInt(m.y, 10) || 0, len = parseInt(m.len, 10) || 0, code = String(m.code || '').trim();
    var img = m.img ? Model.packImg(m.img) : '';
    if (m.img && !img) { toast('Cover URLs need to start with https://', 'error'); return; }
    var fields = { k: m.k, n: n, y: y || null, by: m.by ? m.by.split(',') : null, g: m.g ? m.g.split(',') : null,
      pg: m.k === 'b' ? len || null : null, rt: m.k !== 'b' ? len || null : null,
      isbn: m.k === 'b' ? Model.cleanIsbn(code) || null : null, im: m.k !== 'b' && /^tt\d{5,10}$/.test(code) ? code : null, img: img || null };
    var id;
    if (m.mode === 'edit') {
      var old = state.t[m.id];
      if (old && (old.img || '') !== (img || '')) dropCover(m.id);
      Model.editTitle(state, m.id, fields, nowS());
      id = m.id;
    } else {
      var ex = Model.findTitle(state, m.k, n, y, fields.im, fields.isbn);
      if (ex) { closeSheet(); openTitle(ex.id); toast('Already in your diary', 'info'); return; }
      fields.id = Model.freeTitleId(state, Model.manualId(m.k, n, y));
      var t = Model.upsertTitle(state, fields, nowS());
      if (!t) { toast('Couldn’t add that', 'error'); return; }
      id = t.id;
    }
    changed();
    closeSheet();
    if (m.mode === 'edit') { posterMem.delete(id); render(); toast('Details saved', 'success', 1400); }
    else { openTitle(id); toast('Added ' + n, 'success', 1400); }
  }

  // Covers, title menu, lists, goals.
  function openCover(id) {
    var t = state.t[id];
    if (!t) return;
    P.coverFor = id;
    idb() ? idb().get(POSTER_PFX + id).then(function (v) { show(!!(v && v.u === 'local')); }, function () { show(false); }) : show(false);
    function show(local) {
      openSheet('cover', sheetHead('Cover', esc(t.n)) + '<div class="mdy-menu">' +
        '<button type="button" class="mdy-mi" data-act="cover-up">' + I.upload + '<span><b>Upload an image</b><span>Downscaled and kept on this device</span></span></button>' +
        (local ? '<button type="button" class="mdy-mi" data-act="cover-reset">' + I.x + '<span><b>Remove your image</b><span>Back to ' + (t.img ? 'the source poster' : 'the plain cover') + '</span></span></button>' : '') +
        '</div><label class="mdy-fcol">' + ml('Or an image URL (syncs to your other devices)') + '<span class="mdy-bar"><input class="mdy-in" type="url" data-k="cover-url" value="' + esc(Model.unpackImg(t.img)) + '" placeholder="https://…">' +
        '<button type="button" class="mdy-btn" data-act="cover-url">Use</button></span></label>', 'Change cover');
    }
  }
  function openTitleMenu() {
    var t = state.t[P.tid];
    if (!t) return;
    var es = ix.byTitle[t.id] || [], canRefresh = /^(tv|wd):/.test(t.id);
    P.ask = null;
    openSheet('tmenu', sheetHead(esc(t.n)) + '<div class="mdy-menu">' +
      '<button type="button" class="mdy-mi" data-act="cover">' + I.image + '<span><b>Change cover</b><span>Upload an image or use a URL</span></span></button>' +
      '<button type="button" class="mdy-mi" data-act="man-edit">' + I.edit + '<span><b>Edit details</b><span>Title, year, ' + K[t.k].by.toLowerCase() + ', genres, ' + (t.k === 'b' ? 'pages' : 'runtime') + '</span></span></button>' +
      (canRefresh ? '<button type="button" class="mdy-mi" data-act="refresh">' + I.again + '<span><b>Refresh details</b><span>Fill gaps from ' + esc((net() && net().sourceName(t.id)) || 'the source') + '</span></span></button>' : '') +
      (es.length ? '<button type="button" class="mdy-mi" data-act="ins-review" data-e="' + es[0].id + '">' + I.note + '<span><b>Insert latest entry into the note</b><span>' + Model.fmtDate(es[0].d) + '</span></span></button>' : '') +
      '<button type="button" class="mdy-mi danger" data-act="title-del">' + I.trash + '<span><b>Delete from your diary</b><span>' + (es.length ? 'Also deletes ' + Model.plural(es.length, 'entry', 'entries') : 'Removes it from lists too') + '</span></span></button>' +
      '</div>', 'Title options');
  }
  function openAddToList(id) {
    var t = state.t[id];
    if (!t) return;
    P.alFor = id;
    var ls = Object.keys(state.l).map(function (k) { return state.l[k]; }).filter(function (L) { return !L.k || L.k === t.k; }).sort(function (a, b) { return b.u - a.u; });
    var html = sheetHead('Add to lists', esc(t.n)) + (ls.length ? '<div class="mdy-menu">' + ls.map(function (L) {
      var on = L.it.indexOf(id) >= 0;
      return '<button type="button" class="mdy-mi chk' + (on ? ' on' : '') + '" data-act="al-toggle" data-l="' + L.id + '" aria-pressed="' + on + '"><span class="mdy-cb">' + (on ? I.check : '') + '</span><span><b>' + esc(L.nm) + '</b><span>' + Model.plural(L.it.length, 'title') + '</span></span></button>';
    }).join('') + '</div>' : '<div class="mdy-none">No lists yet — start one:</div>') +
      '<div class="mdy-bar"><input class="mdy-in" type="text" data-k="al-new" maxlength="80" placeholder="New list name…" aria-label="New list name"' + (ls.length ? '' : ' data-autofocus') + '>' +
      '<button type="button" class="mdy-btn" data-act="al-create">' + I.plus + ' Create</button></div>';
    if (P.sheetKind === 'addlist') resheet(html); else openSheet('addlist', html, 'Add to lists');
  }
  function openListEdit(id) {
    var L = id ? state.l[id] : null;
    P.le = L ? { id: L.id, nm: L.nm, ds: L.ds || '', k: L.k || '', rk: !!L.rk } : { id: null, nm: '', ds: '', k: P.kind || '', rk: true };
    P.ask = null;
    openSheet('listedit', listEditHtml(), L ? 'Edit list' : 'New list');
  }
  function listEditHtml() {
    var le = P.le;
    return sheetHead(le.id ? 'Edit list' : 'New list') +
      '<label class="mdy-fcol">' + ml('Name') + '<input class="mdy-in" type="text" data-le="nm" maxlength="80" value="' + esc(le.nm) + '" placeholder="Best of ' + today().slice(0, 4) + '" data-autofocus></label>' +
      '<label class="mdy-fcol">' + ml('Description') + '<textarea class="mdy-ta" data-le="ds" rows="2" maxlength="400" placeholder="Optional">' + esc(le.ds) + '</textarea></label>' +
      '<div class="mdy-frow wrap">' + ml('Holds') + '<span class="mdy-seg" role="group" aria-label="Holds">' + [['', 'Anything']].concat(KO.map(function (k) { return [k, K[k].plural]; })).map(function (o) {
        return '<button type="button" data-act="le-kind" data-k="' + o[0] + '" class="' + (le.k === o[0] ? 'on' : '') + '" aria-pressed="' + (le.k === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</span><button type="button" class="mdy-chip tog' + (le.rk ? ' on' : '') + '" data-act="le-rk" aria-pressed="' + le.rk + '">#1, #2… Ranked</button></div>' +
      '<div class="mdy-bar end">' + (le.id ? '<button type="button" class="mdy-btn danger-t" data-act="le-del">' + (P.ask === 'le-del' ? 'Tap again to delete' : I.trash + ' Delete list') + '</button><span class="mdy-sp"></span>' : '') +
      '<button type="button" class="mdy-btn" data-act="sheet-x">Cancel</button><button type="button" class="mdy-btn primary" data-act="le-save">' + (le.id ? 'Save' : I.plus + ' Create') + '</button></div>';
  }
  function openListAdd() {
    var L = state.l[P.list];
    if (!L) return;
    P.laQ = '';
    openSheet('listadd', sheetHead('Add to “' + esc(L.nm) + '”', 'From your reviews and ' + wantShort(L.k || P.kind) + ' list') +
      '<label class="mdy-search in">' + I.search + '<input type="search" class="mdy-in bare" data-k="la-q" placeholder="Filter your titles…" data-autofocus aria-label="Filter titles"></label><div class="mdy-la" data-sec="la"></div>', 'Add titles to list');
    renderListAdd();
  }
  function renderListAdd() {
    var L = state.l[P.list], el = P.sheet.querySelector('[data-sec="la"]');
    if (!L || !el) return;
    var q = P.laQ.trim(), ts;
    if (q) ts = Model.searchLocal(state, q, L.k || '', 40);
    else {
      var seen = {};
      ts = [];
      ix.diary.forEach(function (e) { if (!seen[e.t]) { seen[e.t] = 1; ts.push(state.t[e.t]); } });
      Object.keys(state.t).forEach(function (id) { if (!seen[id]) ts.push(state.t[id]); });
      ts = ts.filter(function (t) { return t && (!L.k || t.k === L.k); }).slice(0, 60);
    }
    el.innerHTML = ts.length ? ts.map(function (t) {
      var on = L.it.indexOf(t.id) >= 0;
      return '<button type="button" class="mdy-sr chk' + (on ? ' on' : '') + '" data-act="la-toggle" data-id="' + esc(t.id) + '" aria-pressed="' + on + '">' + posterHtml(t, 'sm') +
        '<span class="mdy-rtx"><span class="mdy-rn"><span class="mdy-nm">' + esc(t.n) + '</span>' + (t.y ? '<span class="mdy-yr">' + t.y + '</span>' : '') + '</span><span class="mdy-rm">' + (P.kind ? '' : kindChip(t.k)) + '</span></span>' +
        '<span class="mdy-cb">' + (on ? I.check : '') + '</span></button>';
    }).join('') : '<div class="mdy-none">' + (q ? 'No titles match.' : 'Your diary is empty.') + '</div>';
    hydratePosters(el);
  }
  function openGoal() {
    var y = P.view === 'stats' && P.sYear ? P.sYear : P.view === 'year' ? P.yYear : today().slice(0, 4), g = state.cfg.goal[y] || {};
    P.goalY = y;
    openSheet('goal', sheetHead('Goals for ' + y, 'Counted in reviews') + '<div class="mdy-fgrid">' + [['a', 'Everything']].concat(KO.map(function (k) { return [k, K[k].plural]; })).map(function (o) {
      return '<label class="mdy-fcol">' + ml(o[1]) + '<input class="mdy-in" type="number" min="0" max="9999" inputmode="numeric" data-goal="' + o[0] + '" value="' + (g[o[0]] || '') + '" placeholder="—"' + (o[0] === (P.kind || 'a') ? ' data-autofocus' : '') + '></label>';
    }).join('') + '</div><div class="mdy-bar end"><button type="button" class="mdy-btn" data-act="sheet-x">Cancel</button><button type="button" class="mdy-btn primary" data-act="goal-save">Save goals</button></div>', 'Yearly goals');
  }

  // ---- navigation -------------------------------------------------------------------------------------------
  function isMain(v) { return VIEWS.some(function (x) { return x[0] === v; }); }
  function go(v, o) {
    flushNotes();
    P.stack.push({ view: P.view, tid: P.tid, list: P.list, yYear: P.yYear });
    if (P.stack.length > 40) P.stack.shift();
    P.view = v;
    if (o) for (var k in o) P[k] = o[k];
    if (v === 'title') { P.openSeason = 0; P.spoil = {}; }
    if (v === 'search') { P.q = ''; P.res = {}; abortSearch(); if (P.qEl) P.qEl.value = ''; }
    render();
    if (v === 'search' && P.qEl) { try { P.qEl.focus({ preventScroll: true }); } catch (e) {} }
    else try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  function back() {
    flushNotes();
    if (P.view === 'search') abortSearch();
    var s = P.stack.pop();
    while (s && ((s.view === 'title' && !state.t[s.tid]) || (s.view === 'list' && !isRankKey(s.list) && !state.l[s.list]))) s = P.stack.pop();
    if (!s) { P.view = isMain(P.view) ? P.view : prefs.view; P.stack = []; }
    else { P.view = s.view; P.tid = s.tid; P.list = s.list; P.yYear = s.yYear; }
    render();
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  function openTitle(id, eid) {
    if (!state.t[id]) return;
    P.flash = eid || null;
    if (P.view === 'title' && P.tid === id) { render(); }
    else go('title', { tid: id });
    if (P.flash) { var f = P.flash; setTimeout(function () { if (P && P.flash === f) P.flash = null; }, 1500); }
  }
  function setKind(k) {
    if (P.kind === k) return;
    flushNotes();
    P.kind = k; prefs.kind = k; savePrefs();
    if (P.view === 'search') {
      P.res = {};
      render();
      if (qText().length >= 2) runSearch();
      return;
    }
    if (!isMain(P.view)) { P.view = prefs.view; P.stack = []; }
    render();
  }
  function setView(v) {
    P.view = v; P.stack = [];
    prefs.view = v; savePrefs();
    render();
  }

  // ---- notes (debounced) --------------------------------------------------------------------------------------
  function flushNotes() {
    if (!P || !P.notesT) return;
    clearTimeout(P.notesT); P.notesT = 0;
    var id = P.notesFor, t = state.t[id];
    if (t && (t.nt || '') !== P.notesVal) { Model.editTitle(state, id, { nt: Model.cleanLong(P.notesVal, Model.NOTE_MAX) || null }, nowS()); changed(); }
  }

  // ---- insert / export ---------------------------------------------------------------------------------------
  function insertText(text, what) {
    if (!text) { toast('Nothing to insert', 'info'); return; }
    var ed = Cade.editor;
    if (!ed || !ed.state) { copyText(text, 'No note open — copied instead'); return; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? doc.line(line.number - 1).text : null, next = line.number < doc.lines ? doc.line(line.number + 1).text : null;
    var plan = Model.insertPlan(line.text, line.from, line.to, prev, next, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.mediadiary' });
    toast(what + ' inserted — Ctrl+Z to undo', 'success', 1800);
  }
  function copyText(s, msg) {
    var done = function () { toast(msg || 'Copied', 'success', 1400); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(s).then(done, function () { if (fallbackCopy(s)) done(); }); return; }
    } catch (e) {}
    if (fallbackCopy(s)) done();
  }
  function fallbackCopy(s) {
    var ta = document.createElement('textarea');
    ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    if (!ok) toast('Couldn’t copy', 'error');
    return ok;
  }
  function download(name, text, type) {
    try {
      var b = new Blob([text], { type: type }), url = URL.createObjectURL(b), a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      return true;
    } catch (e) { toast('Couldn’t save the file', 'error'); return false; }
  }
  function mdEsc(s) { return String(s || '').replace(/([\\`*_\[\]<>#|])/g, '\\$1'); }
  function topMd(k, dir) {
    var n = state.cfg.topN, ts = Model.ranked(state, ix, k, dir, n).map(function (x) { return x.t; });
    return Model.mdList(state, ix, (dir === 'top' ? 'My top ' : 'My worst ') + n + ' ' + K[k].nouns, ts, true);
  }
  function listMd(key) {
    var m = /^(top|worst)-([mtbg])$/.exec(key);
    if (m) return topMd(m[2], m[1]);
    var L = state.l[key];
    return L ? Model.mdList(state, ix, L.nm, L.it.map(function (id) { return state.t[id]; }).filter(Boolean), !!L.rk, L.ds) : '';
  }
  function yearMd(y) { return Model.mdYear(state, ix, Model.yearReview(state, ix, y, P.kind, today())); }
  function quoteMd(t, q) {
    return q[0].split('\n').map(function (l) { return '> ' + l; }).join('\n') + '\n>\n> — *' + mdEsc(t.n) + '*' + (t.by ? ', ' + mdEsc(t.by[0]) : '') + (q[1] ? ', p. ' + mdEsc(q[1]) : '');
  }
  function fileStamp() { return (P.kind ? K[P.kind].nouns + '-' : '') + today(); }

  // ---- title actions -------------------------------------------------------------------------------------------
  function refreshDetails(id) {
    var t = state.t[id];
    if (!t) return;
    if (offline()) { toast('You’re offline — try again when you’re back', 'info'); return; }
    var before = JSON.stringify(t);
    toast('Fetching details…', 'info', 1200);
    loadNet().then(function (N) { return N.details({ id: t.id, k: t.k, n: t.n, y: t.y, img: Model.unpackImg(t.img) }); }).then(function (d) {
      applyDetails(id, d || {});
      var now = state.t[id];
      toast(now && JSON.stringify(now) !== before ? 'Details updated' : 'Nothing new found', now && JSON.stringify(now) !== before ? 'success' : 'info', 1600);
      if (P && !P.sheetKind) render();
    }, function () { toast('Couldn’t reach the source', 'error'); });
  }
  function tvNextLog(id) {
    var t = state.t[id], n = t && Model.tvNext(t);
    if (!n) return;
    Model.setTv(state, id, n.s, n.e, nowS());
    Model.addEntry(state, { t: id, d: today(), ep: 'S' + n.s + 'E' + n.e, n: 1 }, nowS());
    if (state.t[id].st !== 'd') Model.editTitle(state, id, { st: 'p' }, nowS());
    changed();
    haptic(10);
    toast('Logged ' + Model.epLabel(n.s, n.e) + ' — edit it in Reviews to rate it', 'success', 2200);
    render();
  }
  function deleteTitle(id) {
    var t = state.t[id];
    if (!t) return;
    Model.removeTitle(state, id, nowS());
    dropCover(id);
    changed();
    closeSheet();
    toast('Deleted ' + t.n, 'info', 1800);
    back();
  }

  // ---- star input -----------------------------------------------------------------------------------------------
  function paintRate(el, r) {
    var st = el.querySelectorAll('.mdy-st i');
    for (var i = 0; i < st.length; i++) st[i].style.width = (Math.max(0, Math.min(2, r - i * 2)) * 50) + '%';
  }
  function rateFromPointer(el, ev) {
    var st = ev.target.closest && ev.target.closest('.mdy-st'), rect;
    if (st && el.contains(st)) { rect = st.getBoundingClientRect(); return Model.ratingAt(+st.getAttribute('data-i'), (ev.clientX - rect.left) / (rect.width || 1)); }
    rect = el.getBoundingClientRect();
    var x = (ev.clientX - rect.left) / (rect.width || 1) * 5;
    return Model.ratingAt(Math.max(0, Math.min(4, Math.floor(x))), x - Math.floor(x));
  }
  function applyRate(el, r) {
    var act = el.getAttribute('data-act');
    r = Model.clampRating(r) || 0;
    setRateEl(el, r);
    if (act === 'rate-form') { if (P.form) P.form.r = r; return; }
    if (act === 'rate-title') {
      if (!state.t[P.tid]) return;
      Model.setRating(state, P.tid, r, nowS());
      changed();
      return;
    }
    if (act === 'rate-add' && P.pending) {
      var t = ensureTitle(P.pending);
      if (!t) return;
      Model.setRating(state, t.id, r, nowS());
      changed();
      P.dirty = true;
      var h = P.sheet.querySelector('.mdy-shht b');
      if (h) h.textContent = 'In your diary';
    }
  }
  function onRateKey(el, e) {
    var r = +el.getAttribute('data-r') || 0, k = e.key, n = null;
    if (k === 'ArrowRight' || k === 'ArrowUp') n = Math.min(10, r + 1);
    else if (k === 'ArrowLeft' || k === 'ArrowDown') n = Math.max(0, r - 1);
    else if (k === 'Home') n = 0;
    else if (k === 'End') n = 10;
    else if (/^[1-5]$/.test(k)) n = +k * 2;
    else if (k === '0' || k === 'Backspace' || k === 'Delete') n = 0;
    if (n === null) return false;
    e.preventDefault();
    if (n !== r) applyRate(el, n);
    return true;
  }

  // ---- drag to reorder (list view): the grip captures the pointer ---------------------------------------------
  function onPointerDown(e) {
    if (!P) return;
    var g = e.target && e.target.closest ? e.target.closest('[data-grip]') : null;
    if (!g || P.view !== 'list' || P.drag || (e.button && e.button !== 0)) return;
    var row = g.closest('.mdy-lrow'), list = row && row.parentNode;
    if (!list) return;
    e.preventDefault();
    var rows = [].slice.call(list.querySelectorAll('.mdy-lrow')), from = rows.indexOf(row);
    var pitch = rows.length > 1 ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : row.offsetHeight;
    P.drag = { g: g, row: row, rows: rows, from: from, to: from, y0: e.clientY, s0: P.main.scrollTop, pitch: pitch || 56, pid: e.pointerId };
    try { g.setPointerCapture(e.pointerId); } catch (x) {}
    row.classList.add('lift');
    P.el.classList.add('mdy-dragging');
    g.addEventListener('pointermove', onDragMove);
    g.addEventListener('pointerup', onDragEnd);
    g.addEventListener('pointercancel', onDragEnd);
    haptic(8);
  }
  function onDragMove(e) {
    var d = P && P.drag;
    if (!d || e.pointerId !== d.pid) return;
    e.preventDefault();
    var mr = P.main.getBoundingClientRect();
    if (e.clientY < mr.top + 32) P.main.scrollTop -= 8;
    else if (e.clientY > mr.bottom - 32) P.main.scrollTop += 8;
    var dy = e.clientY - d.y0 + (P.main.scrollTop - d.s0);
    var to = Math.max(0, Math.min(d.rows.length - 1, d.from + Math.round(dy / d.pitch)));
    d.row.style.transform = 'translateY(' + dy + 'px)';
    if (to === d.to) return;
    d.to = to;
    d.rows.forEach(function (r, i) {
      if (r === d.row) return;
      var s = d.from < to && i > d.from && i <= to ? -d.pitch : to < d.from && i >= to && i < d.from ? d.pitch : 0;
      r.style.transform = s ? 'translateY(' + s + 'px)' : '';
    });
    haptic(4);
  }
  function endDrag() {
    var d = P && P.drag;
    if (!d) return null;
    P.drag = null;
    d.g.removeEventListener('pointermove', onDragMove);
    d.g.removeEventListener('pointerup', onDragEnd);
    d.g.removeEventListener('pointercancel', onDragEnd);
    try { d.g.releasePointerCapture(d.pid); } catch (x) {}
    P.el.classList.remove('mdy-dragging');
    return d;
  }
  function onDragEnd(e) {
    var d = endDrag();
    if (!d) return;
    if (e && e.type === 'pointerup' && d.to !== d.from) {
      var ids = d.rows.map(function (r) { return r.getAttribute('data-id'); });
      applyListOrder(Model.moveItem(ids, d.from, d.to));
      haptic(10);
    }
    render();
  }
  function moveByKey(g, dir) {
    var row = g.closest('.mdy-lrow'), rows = [].slice.call(row.parentNode.querySelectorAll('.mdy-lrow')), from = rows.indexOf(row), to = from + dir;
    if (to < 0 || to >= rows.length) return;
    applyListOrder(Model.moveItem(rows.map(function (r) { return r.getAttribute('data-id'); }), from, to));
    render();
    var ng = P.main.querySelector('[data-grip="' + to + '"]');
    if (ng) { try { ng.focus(); } catch (x) {} }
  }

  // ---- tooltips (charts) --------------------------------------------------------------------------------------------
  function showTip(el, ms) {
    if (!P) return;
    var tip = P.tip, rr = P.root.getBoundingClientRect(), r = el.getBoundingClientRect();
    tip.textContent = el.getAttribute('data-tip');
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var x = Math.max(4, Math.min(rr.width - w - 4, r.left - rr.left + r.width / 2 - w / 2));
    var y = r.top - rr.top - h - 6;
    if (y < 4) y = r.bottom - rr.top + 6;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    clearTimeout(P.tipT);
    if (ms) P.tipT = setTimeout(hideTip, ms);
  }
  function hideTip() { if (P) { clearTimeout(P.tipT); P.tip.hidden = true; } }

  // ---- events -------------------------------------------------------------------------------------------------------
  function onClick(ev) {
    if (!P) return;
    var tipEl = ev.target.closest && ev.target.closest('[data-tip]');
    if (tipEl && P.root.contains(tipEl)) { showTip(tipEl, 2400); return; }
    var a = ev.target.closest && ev.target.closest('[data-act]');
    if (!a || !P.el.contains(a) || !a.closest('.mdy-root, .mdy-tools')) return;
    if (a.disabled) return;
    var act = a.getAttribute('data-act'), id = a.getAttribute('data-id'), t;
    if (a.classList.contains('mdy-rate')) { var nr = rateFromPointer(a, ev); applyRate(a, nr === +a.getAttribute('data-r') ? 0 : nr); haptic(6); return; }
    switch (act) {
      // chrome + navigation
      case 'kind': setKind(a.getAttribute('data-k')); return;
      case 'view': setView(a.getAttribute('data-v')); return;
      case 'back': back(); return;
      case 'search': closeSheet(); if (P.view === 'search') { try { P.qEl.focus(); } catch (e) {} } else go('search'); return;
      case 'menu': if (P.sheetKind === 'menu') closeSheet(); else openMenu(); return;
      case 'q-clear': P.qEl.value = ''; onQuery(); try { P.qEl.focus(); } catch (e) {} return;
      case 'retry': runSearch(); return;
      case 'open': if (P.sheetKind) closeSheet(); openTitle(id, a.getAttribute('data-e')); return;
      case 'result': {
        var rs = P.res[a.getAttribute('data-k')], x = rs && rs.list && rs.list[+a.getAttribute('data-i')];
        if (x) openAdd(x);
        return;
      }
      case 'manual': openManual({ n: P.view === 'search' ? qText() : '', k: P.kind || 'm' }); return;
      case 'import': P.file.click(); return;
      case 'bulk': closeSheet(); openBulk(''); return;
      case 'bk-mode': P.bk.mode = a.getAttribute('data-v'); resheet(bulkHtml()); return;
      case 'bk-go': bulkLookup(); return;
      case 'bk-edit': abortBulk(); P.bk.stage = 'edit'; P.bk.seq++; resheet(bulkHtml()); focusSheet('.mdy-bkta'); return;
      case 'bk-dest': P.bk.dest = a.getAttribute('data-v'); resheet(bulkHtml()); return;
      case 'bk-kind': bulkSetKind(+a.getAttribute('data-i'), a.getAttribute('data-k')); return;
      case 'bk-del': case 'bk-undo': {
        var bi = +a.getAttribute('data-i');
        if (P.bk.items[bi]) { P.bk.items[bi].off = act === 'bk-del'; paintBulk(); focusSheet('.mdy-bkr[data-row="' + bi + '"] [data-act]'); }
        return;
      }
      case 'bk-retry': { var ri = +a.getAttribute('data-i'); loadNet().then(function (N) { bulkFetch(N, ri, null); }, function () {}); return; }
      case 'bk-add': bulkAdd(); return;
      case 'pick': openPick(); return;
      case 'genre': P.genre = a.getAttribute('data-g') || ''; render(); return;
      case 'edit-entry': openLog({ eid: a.getAttribute('data-e') }); return;
      case 'list': if (P.sheetKind) closeSheet(); go('list', { list: a.getAttribute('data-l') }); return;
      case 'list-new': openListEdit(null); return;
      case 'list-edit': openListEdit(P.list); return;
      case 'list-add': openListAdd(); return;
      case 'list-insert': insertText(listMd(P.list), 'List'); return;
      case 'list-remove': Model.listToggle(state, P.list, id, nowS()); changed(); render(); return;
      case 'pin': {
        var pinned = Model.togglePin(state, ix, P.list, id, state.cfg.topN, nowS());
        changed(); render();
        toast(pinned ? 'Pinned in place' : 'Unpinned — ratings place it', 'info', 1400);
        return;
      }
      case 'unpin-all': Model.setPins(state, P.list, [], nowS()); changed(); render(); return;
      case 'topn': {
        var c = Model.clone(state.cfg);
        c.topN = +a.getAttribute('data-n'); c.u = nowS();
        state.cfg = c; changed(); render();
        return;
      }
      case 'syear': P.sYear = a.getAttribute('data-y'); render(); return;
      case 'tbl': {
        var ch = a.closest('.mdy-chart'), tb = ch.querySelector('.mdy-tbl'), plot = ch.querySelector('.mdy-cols, .mdy-hbs'), show = tb.hidden;
        tb.hidden = !show; if (plot) plot.hidden = show;
        a.textContent = show ? 'Chart' : 'Table'; a.setAttribute('aria-expanded', String(show));
        return;
      }
      case 'goal': openGoal(); return;
      case 'year': go('year', { yYear: a.getAttribute('data-y') }); return;
      case 'year-insert': insertText(yearMd(P.view === 'year' ? P.yYear : today().slice(0, 4)), 'Year in review'); return;
      case 'year-copy': copyText(yearMd(P.yYear)); return;

      // title page
      case 'title-more': openTitleMenu(); return;
      case 'cover': openCover(P.tid); return;
      case 'like':
        t = state.t[P.tid];
        if (!t) return;
        Model.setLike(state, t.id, !t.lk, nowS()); changed(); haptic(8);
        a.classList.toggle('on', !t.lk); a.setAttribute('aria-pressed', String(!t.lk)); a.title = !t.lk ? 'Liked' : 'Like';
        return;
      case 'log': openLog({ tid: P.tid }); return;
      case 'watch':
        Model.setWatch(state, P.tid, true, 2, today(), nowS()); changed(); render();
        toast('Added to your ' + wantShort(state.t[P.tid].k) + ' list', 'success', 1400);
        return;
      case 'unwatch': Model.setWatch(state, P.tid, false, 0, today(), nowS()); changed(); render(); return;
      case 'prio': Model.setWatch(state, P.tid, true, +a.getAttribute('data-p'), today(), nowS()); changed(); render(); return;
      case 'addlist': openAddToList(P.tid); return;
      case 'ins-review': {
        var e1 = state.e[a.getAttribute('data-e')];
        closeSheet();
        if (e1) insertText(Model.mdReview(state, e1), 'Entry');
        return;
      }
      case 'spoil': { var se = a.getAttribute('data-e'); P.spoil[se] = !P.spoil[se]; render(); return; }
      case 'status': {
        var sv = a.getAttribute('data-st');
        Model.editTitle(state, P.tid, { st: sv || null }, nowS()); changed(); render();
        return;
      }
      case 'tv-next': tvNextLog(P.tid); return;
      case 'tv-reset': Model.setTv(state, P.tid, 0, 0, nowS()); changed(); render(); return;
      case 'season': { var sn = +a.getAttribute('data-s'); P.openSeason = P.openSeason === sn ? 0 : sn; render(); return; }
      case 'ep': {
        t = state.t[P.tid];
        var s1 = +a.getAttribute('data-s'), e2 = +a.getAttribute('data-e');
        if (t.ps === s1 && t.pe === e2) { if (e2 > 1) Model.setTv(state, t.id, s1, e2 - 1, nowS()); else if (s1 > 1) Model.setTv(state, t.id, s1 - 1, (t.eps || [])[s1 - 2] || 0, nowS()); else Model.setTv(state, t.id, 0, 0, nowS()); }
        else Model.setTv(state, t.id, s1, e2, nowS());
        changed(); haptic(6); render();
        return;
      }
      case 'tv-set': {
        var si = P.main.querySelector('[data-k="tv-s"]'), ei = P.main.querySelector('[data-k="tv-e"]');
        Model.setTv(state, P.tid, si ? +si.value : 0, ei ? +ei.value : 0, nowS()); changed(); render();
        return;
      }
      case 'finish': openLog({ tid: P.tid }); if (P.form) P.form.finish = true; return;
      case 'quote-add': {
        var qa = P.main.querySelector('[data-k="quote"]'), qp = P.main.querySelector('[data-k="quote-p"]'), txt = Model.cleanLong(qa && qa.value, Model.QUOTE_MAX);
        if (!txt) { toast('Type the quote first', 'info'); if (qa) qa.focus(); return; }
        t = state.t[P.tid];
        var q = String(qp && qp.value || '').trim();
        Model.editTitle(state, t.id, { qt: (t.qt || []).concat([q ? [txt, q] : [txt]]) }, nowS()); changed(); render();
        toast('Quote saved', 'success', 1200);
        return;
      }
      case 'quote-del': {
        t = state.t[P.tid];
        var qi = +a.getAttribute('data-i'), qs = (t.qt || []).slice();
        if (P.ask !== 'q' + qi) { P.ask = 'q' + qi; a.classList.add('ask'); a.title = 'Tap again to delete'; a.setAttribute('aria-label', 'Tap again to delete this quote'); toast('Tap again to delete the quote', 'info', 1400); return; }
        P.ask = null;
        qs.splice(qi, 1);
        Model.editTitle(state, t.id, { qt: qs.length ? qs : null }, nowS()); changed(); render();
        return;
      }
      case 'quote-ins': { t = state.t[P.tid]; var qq = t && t.qt && t.qt[+a.getAttribute('data-i')]; if (qq) insertText(quoteMd(t, qq), 'Quote'); return; }

      // sheets
      case 'sheet-x': closeSheet(); return;
      case 'add-log': {
        var px = P.pending, ex = px && existing(px);
        if (!px) return;
        if (ex) { applyDetails(ex.id, px); openLog({ tid: ex.id }); } else openLog({ res: px });
        return;
      }
      case 'add-watch': {
        t = ensureTitle(P.pending);
        if (!t) return;
        var on = !t.wa;
        Model.setWatch(state, t.id, on, 2, today(), nowS()); changed(); P.dirty = true; haptic(8);
        renderAddSheet();
        toast((on ? 'Added to' : 'Removed from') + ' your ' + wantShort(t.k) + ' list', 'success', 1400);
        return;
      }
      case 'add-rate': P.addRate = !P.addRate; renderAddSheet(); return;
      case 'add-like': {
        t = ensureTitle(P.pending);
        if (!t) return;
        Model.setLike(state, t.id, !t.lk, nowS()); changed(); P.dirty = true; haptic(8);
        a.classList.toggle('on', !t.lk); a.setAttribute('aria-pressed', String(!t.lk));
        return;
      }
      case 'fdate': {
        P.form.d = a.getAttribute('data-d');
        var di = P.sheet.querySelector('[data-f="d"]');
        if (di) di.value = P.form.d;
        syncDateChips();
        return;
      }
      case 'flike': P.form.lk = P.form.lk ? 0 : 1; a.classList.toggle('on', !!P.form.lk); a.setAttribute('aria-pressed', String(!!P.form.lk)); haptic(6); return;
      case 'frw': P.form.rw = P.form.rw ? 0 : 1; a.classList.toggle('on', !!P.form.rw); a.setAttribute('aria-pressed', String(!!P.form.rw)); return;
      case 'show-sp': P.form.showSp = true; resheet(logHtml()); focusSheet('[data-f="sp"]'); return;
      case 'tag-x': P.form.tg = P.form.tg.filter(function (g) { return g !== a.getAttribute('data-g'); }); resheet(logHtml()); focusSheet('[data-f="tag"]'); return;
      case 'tag-add': addTag(a.getAttribute('data-g')); resheet(logHtml()); return;
      case 'entry-del': {
        if (P.ask !== 'del') { P.ask = 'del'; a.innerHTML = 'Tap again to delete'; a.classList.add('ask'); return; }
        Model.removeEntry(state, P.form.eid, nowS()); changed();
        closeSheet(); render();
        toast('Entry deleted', 'info', 1400);
        return;
      }
      case 'log-save': saveLog(); return;
      case 'pk-len': P.pk.maxMin = +a.getAttribute('data-v'); P.pk.not = []; rollPick(); resheet(pickHtml()); return;
      case 'pk-high': P.pk.high = !P.pk.high; P.pk.not = []; rollPick(); resheet(pickHtml()); return;
      case 'pk-again': rollPick(); resheet(pickHtml()); haptic(8); return;
      case 'pk-log': { var pid = id; closeSheet(); openLog({ tid: pid }); return; }
      case 'ins-top': closeSheet(); insertText(topMd(P.kind || 'm', 'top'), 'Top ' + state.cfg.topN); return;
      case 'ins-year': closeSheet(); insertText(yearMd(today().slice(0, 4)), 'Year in review'); return;
      case 'ins-watch': closeSheet(); insertText(Model.mdWatchlist(state, ix, P.kind), wantName(P.kind)); return;
      case 'exp-diary': {
        var rows = Model.diaryRows(state, ix, P.kind, '');
        if (rows.length < 2) { toast('No reviews to export', 'info'); return; }
        if (download('media-diary-' + fileStamp() + '.csv', Model.toCSV(rows), 'text/csv')) toast('Exported ' + Model.plural(rows.length - 1, 'entry', 'entries'), 'success', 1800);
        return;
      }
      case 'exp-watch': {
        var wr = Model.watchRows(state, P.kind);
        if (wr.length < 2) { toast('Your ' + wantShort(P.kind) + ' list is empty', 'info'); return; }
        if (download((P.kind === 'b' ? 'want-to-read-' : 'to-watch-') + fileStamp() + '.csv', Model.toCSV(wr), 'text/csv')) toast('Exported ' + Model.plural(wr.length - 1, 'title'), 'success', 1800);
        return;
      }
      case 'exp-json':
        if (download('media-diary-backup-' + today() + '.json', JSON.stringify(Model.toJSON(state, new Date().toISOString()), null, 1), 'application/json')) toast('Backup saved', 'success', 1800);
        return;
      case 'posters': prefs.posters = a.getAttribute('data-v') === '1'; savePrefs(); P.dirty = true; resheet(menuHtml()); renderSizeMeter(); render(); return;
      case 'wk': prefs.wk = +a.getAttribute('data-v'); savePrefs(); P.dirty = true; resheet(menuHtml()); renderSizeMeter(); return;
      case 'clear-posters':
        clearPosterCache().then(function (n) {
          posterMem.clear();
          toast(n ? 'Cleared ' + Model.plural(n, 'poster') : 'No downloaded posters to clear', 'info', 1800);
          if (P) P.dirty = true;
        });
        return;
      case 'imp-more': P.imp.more = !P.imp.more; resheet(importHtml()); return;
      case 'imp-kind': P.imp.kind = a.getAttribute('data-k'); resheet(importHtml()); return;
      case 'imp-scale': P.imp.scale = +a.getAttribute('data-v'); resheet(importHtml()); return;
      case 'imp-nodate': P.imp.noDate = a.getAttribute('data-v'); resheet(importHtml()); return;
      case 'imp-go': runImport(); return;
      case 'man-kind': P.man.k = a.getAttribute('data-k'); resheet(manualHtml()); return;
      case 'man-save': saveManual(); return;
      case 'man-edit': openManual({ id: P.tid }); return;
      case 'refresh': closeSheet(); refreshDetails(P.tid); return;
      case 'title-del': {
        if (P.ask !== 'title-del') {
          P.ask = 'title-del';
          var b = a.querySelector('b');
          if (b) b.textContent = 'Tap again to delete';
          a.classList.add('ask');
          return;
        }
        deleteTitle(P.tid);
        return;
      }
      case 'cover-up': P.coverFile.click(); return;
      case 'cover-reset': {
        var cid = P.coverFor;
        dropCover(cid).then(function () { closeSheet(); render(); });
        return;
      }
      case 'cover-url': {
        var ui = P.sheet.querySelector('[data-k="cover-url"]'), u = ui ? ui.value.trim() : '', pk = u ? Model.packImg(u) : '';
        if (u && !pk) { toast('Cover URLs need to start with https://', 'error'); return; }
        var ct = P.coverFor;
        dropCover(ct);
        Model.editTitle(state, ct, { img: pk || null }, nowS()); changed();
        closeSheet(); render();
        return;
      }
      case 'al-toggle': {
        var added = Model.listToggle(state, a.getAttribute('data-l'), P.alFor, nowS());
        changed(); P.dirty = true;
        openAddToList(P.alFor);
        if (added === true) toast('Added to “' + state.l[a.getAttribute('data-l')].nm + '”', 'success', 1200);
        return;
      }
      case 'al-create': createListFromSheet(); return;
      case 'le-kind': P.le.k = a.getAttribute('data-k'); resheet(listEditHtml()); return;
      case 'le-rk': P.le.rk = !P.le.rk; a.classList.toggle('on', P.le.rk); a.setAttribute('aria-pressed', String(P.le.rk)); return;
      case 'le-save': saveListEdit(); return;
      case 'le-del': {
        if (P.ask !== 'le-del') { P.ask = 'le-del'; a.innerHTML = 'Tap again to delete'; a.classList.add('ask'); return; }
        var lid = P.le.id;
        Model.removeList(state, lid, nowS()); changed();
        closeSheet();
        if (P.view === 'list' && P.list === lid) back(); else render();
        toast('List deleted', 'info', 1400);
        return;
      }
      case 'la-toggle': Model.listToggle(state, P.list, id, nowS()); changed(); P.dirty = true; renderListAdd(); return;
      case 'goal-save': {
        var ins = P.sheet.querySelectorAll('[data-goal]');
        for (var gi = 0; gi < ins.length; gi++) Model.setGoal(state, P.goalY, ins[gi].getAttribute('data-goal'), ins[gi].value, nowS());
        changed(); closeSheet(); render();
        toast('Goals saved', 'success', 1200);
        return;
      }
    }
  }
  function focusSheet(sel) { var el = P.sheet.querySelector(sel); if (el) { try { el.focus(); } catch (e) {} } }
  function syncDateChips() {
    var chips = P.sheet.querySelectorAll('[data-act="fdate"]');
    for (var i = 0; i < chips.length; i++) chips[i].classList.toggle('on', chips[i].getAttribute('data-d') === P.form.d);
  }
  function createListFromSheet() {
    var inp = P.sheet.querySelector('[data-k="al-new"]'), nm = Model.cleanText(inp && inp.value, 80);
    if (!nm) { toast('Name the list first', 'info'); if (inp) inp.focus(); return; }
    var L = Model.makeList(state, { nm: nm, rk: 1 }, nowS());
    if (!L) return;
    Model.listToggle(state, L.id, P.alFor, nowS());
    changed(); P.dirty = true;
    openAddToList(P.alFor);
    toast('Added to “' + nm + '”', 'success', 1200);
  }
  function saveListEdit() {
    var le = P.le, nm = Model.cleanText(le.nm, 80);
    if (!nm) { toast('Name the list', 'info'); focusSheet('[data-le="nm"]'); return; }
    if (le.id) {
      Model.editList(state, le.id, { nm: nm, ds: le.ds.trim() || null, k: le.k || null, rk: le.rk ? 1 : null }, nowS());
      changed(); closeSheet(); render();
      return;
    }
    var L = Model.makeList(state, { nm: nm, ds: le.ds.trim(), k: le.k, rk: le.rk ? 1 : 0 }, nowS());
    if (!L) return;
    changed(); closeSheet();
    go('list', { list: L.id });
  }

  function onInput(ev) {
    if (!P) return;
    var el = ev.target;
    if (el === P.qEl) { onQuery(); return; }
    var k = el.getAttribute('data-k');
    if (k === 'notes') {
      P.notesFor = P.tid; P.notesVal = el.value;
      clearTimeout(P.notesT);
      P.notesT = setTimeout(flushNotes, 700);
      return;
    }
    if (k === 'la-q') { P.laQ = el.value; renderListAdd(); return; }
    if (k === 'bk-text' && P.bk) {
      P.bk.text = el.value;
      var go = P.sheet.querySelector('[data-act="bk-go"]'), n = lineCount(el.value);
      if (go && +go.getAttribute('data-n') !== n) { go.setAttribute('data-n', n); go.disabled = !n; go.innerHTML = I.search + ' ' + bulkGoLabel(n); }
      return;
    }
    if (k === 'bk-d' && P.bk) { P.bk.d = el.value; return; }
    var f = el.getAttribute('data-f');
    if (f && P.form && P.sheetKind === 'log') {
      if (f === 'tag' && /,/.test(el.value)) { addTag(el.value); resheet(logHtml()); focusSheet('[data-f="tag"]'); return; }
      P.form[f] = el.value;
      if (f === 'd') syncDateChips();
      return;
    }
    var m = el.getAttribute('data-m');
    if (m && P.man) { P.man[m] = el.value; return; }
    var le = el.getAttribute('data-le');
    if (le && P.le) { P.le[le] = el.value; }
  }
  function onChange(ev) {
    if (!P) return;
    var el = ev.target, k = el.getAttribute('data-k');
    if (k === 'wsort') { prefs.wsort = el.value; savePrefs(); render(); return; }
    if (k === 'pk-genre') { P.pk.genre = el.value; P.pk.not = []; rollPick(); resheet(pickHtml()); return; }
    if (k === 'bk-sel' && P.bk) { var it = P.bk.items[+el.getAttribute('data-i')]; if (it) { it.sel = +el.value; paintBulk(); } return; }
    if (k === 'map' && P.imp) { P.imp.map[el.getAttribute('data-f')] = +el.value; resheet(importHtml()); return; }
    if (k === 'page') {
      var t = state.t[P.tid], v = parseInt(el.value, 10) || 0;
      if (!t) return;
      Model.editTitle(state, t.id, { at: v || null }, nowS()); changed(); render();
      if (t.pg && v >= t.pg) toast('That’s the last page — tap Finished to log it', 'info', 2200);
    }
  }
  function onFocusOut(ev) {
    if (P && ev.target.getAttribute && ev.target.getAttribute('data-k') === 'notes') flushNotes();
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.drag) { endDrag(); render(); return; }
      if (P.tip && !P.tip.hidden) { hideTip(); return; }
      if (closeSheet()) return;
      if (t === P.qEl && P.qEl.value) { P.qEl.value = ''; onQuery(); return; }
      if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && t !== P.qEl) { t.blur(); try { P.root.focus({ preventScroll: true }); } catch (x) {} return; }
      if (P.openSeason) { P.openSeason = 0; render(); return; }
      if (!isMain(P.view)) { back(); return; }
      close();
      return;
    }
    if (t.classList && t.classList.contains('mdy-rate')) { if (onRateKey(t, e)) e.stopPropagation(); return; }
    if (t.hasAttribute && t.hasAttribute('data-grip') && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault(); e.stopPropagation();
      moveByKey(t, k === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation(); // typing here must not reach the editor's shortcuts
      if (t === P.qEl && (k === 'ArrowDown')) { var first = P.main.querySelector('.mdy-sr'); if (first) { e.preventDefault(); first.focus(); } return; }
      if (k !== 'Enter' || e.isComposing) return;
      if (tag === 'TEXTAREA') {
        if ((e.ctrlKey || e.metaKey) && P.sheetKind === 'log') { e.preventDefault(); saveLog(); }
        if ((e.ctrlKey || e.metaKey) && P.sheetKind === 'bulk') { e.preventDefault(); bulkLookup(); }
        return;
      }
      if (t === P.qEl) {
        e.preventDefault();
        var stale = !!P.qT, r1 = P.main.querySelector('.mdy-sr[data-act="result"]');
        if (r1 && !stale) r1.click(); else runSearch();
        return;
      }
      var f = t.getAttribute('data-f'), dk = t.getAttribute('data-k');
      if (f === 'tag') { e.preventDefault(); if (t.value.trim()) { addTag(t.value); resheet(logHtml()); focusSheet('[data-f="tag"]'); } else saveLog(); return; }
      if (f && P.sheetKind === 'log') { e.preventDefault(); saveLog(); return; }
      if (t.getAttribute('data-m')) { e.preventDefault(); saveManual(); return; }
      if (t.getAttribute('data-le')) { e.preventDefault(); saveListEdit(); return; }
      if (t.getAttribute('data-goal')) { e.preventDefault(); P.sheet.querySelector('[data-act="goal-save"]').click(); return; }
      if (dk === 'al-new') { e.preventDefault(); createListFromSheet(); return; }
      if (dk === 'cover-url') { e.preventDefault(); P.sheet.querySelector('[data-act="cover-url"]').click(); return; }
      if (dk === 'tv-s' || dk === 'tv-e') { e.preventDefault(); P.main.querySelector('[data-act="tv-set"]').click(); return; }
      if (dk === 'quote-p') { e.preventDefault(); P.main.querySelector('[data-act="quote-add"]').click(); return; }
      if (dk === 'page') { e.preventDefault(); t.blur(); return; }
      return;
    }
    // Tabs: arrows move along the row and select.
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && t.getAttribute && t.getAttribute('role') === 'tab') {
      var tabs = [].slice.call(t.parentNode.querySelectorAll('[role="tab"]')), ti = tabs.indexOf(t);
      var nt = tabs[(ti + (k === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      e.preventDefault(); e.stopPropagation();
      if (nt) {
        var sel = nt.getAttribute('data-act') === 'kind' ? '[data-act="kind"][data-k="' + nt.getAttribute('data-k') + '"]' : nt.getAttribute('data-act') === 'view' ? '[data-act="view"][data-v="' + nt.getAttribute('data-v') + '"]' : '[data-act="syear"][data-y="' + nt.getAttribute('data-y') + '"]';
        nt.click();
        var again = P.root.querySelector(sel);
        if (again) again.focus();
      }
      return;
    }
    // Arrow keys walk the search results.
    if ((k === 'ArrowDown' || k === 'ArrowUp') && t.classList && t.classList.contains('mdy-sr')) {
      var all = [].slice.call((P.sheetKind ? P.sheet : P.main).querySelectorAll('.mdy-sr')), i = all.indexOf(t);
      e.preventDefault(); e.stopPropagation();
      if (k === 'ArrowUp' && i === 0 && P.qEl && P.view === 'search' && !P.sheetKind) { P.qEl.focus(); return; }
      var nx = all[Math.max(0, Math.min(all.length - 1, i + (k === 'ArrowDown' ? 1 : -1)))];
      if (nx) nx.focus();
      return;
    }
    if ((k === 'Enter' || k === ' ') && t.getAttribute && t.getAttribute('role') === 'button' && t.tagName !== 'BUTTON') { e.preventDefault(); t.click(); return; }
    if (k === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !P.sheetKind) { e.preventDefault(); e.stopPropagation(); if (P.view === 'search') P.qEl.focus(); else go('search'); }
  }
  function onOver(e) {
    if (!P || e.pointerType !== 'mouse') return;
    var tip = e.target.closest && e.target.closest('[data-tip]');
    if (tip && P.root.contains(tip)) showTip(tip);
    var rate = e.target.closest && e.target.closest('.mdy-rate');
    if (rate) paintRate(rate, rateFromPointer(rate, e));
  }
  function onMove(e) {
    if (!P || e.pointerType !== 'mouse') return;
    var rate = e.target.closest && e.target.closest('.mdy-rate');
    if (rate) { paintRate(rate, rateFromPointer(rate, e)); rate.classList.add('prev'); }
  }
  function onOut(e) {
    if (!P) return;
    var tip = e.target.closest && e.target.closest('[data-tip]');
    if (tip && !(e.relatedTarget && tip.contains(e.relatedTarget)) && e.pointerType === 'mouse') hideTip();
    var rate = e.target.closest && e.target.closest('.mdy-rate');
    if (rate && !(e.relatedTarget && rate.contains(e.relatedTarget))) { rate.classList.remove('prev'); paintRate(rate, +rate.getAttribute('data-r') || 0); }
  }
  function onImgErr(e) {
    var im = e.target;
    if (!im || im.tagName !== 'IMG') return;
    var p = im.parentNode;
    if (p && p.classList && p.classList.contains('mdy-pst')) { im.remove(); p.classList.remove('has'); }
  }
  function onCoverFile() {
    var file = P.coverFile.files && P.coverFile.files[0], id = P.coverFor;
    P.coverFile.value = '';
    if (!file || !id) return;
    if (!/^image\//.test(file.type || 'image/')) { toast('Pick an image file', 'error'); return; }
    setLocalCover(id, file).then(function (ok) {
      closeSheet();
      render();
      toast(ok === false ? 'Cover set for now — this device couldn’t store it' : 'Cover saved on this device', ok === false ? 'info' : 'success', 1800);
    }, function () { toast('Couldn’t read that image', 'error'); });
  }

  // ---- lifecycle ---------------------------------------------------------------------------------------------------
  function onVis() {
    if (!P) return;
    if (document.hidden) { flushNotes(); flush(); }
    else if (P.dirty && !P.sheetKind && !typing()) render();
  }
  function onPageHide() { flushNotes(); flush(); }
  function onMinimize() { if (!P) return; flushNotes(); flush(); hideTip(); }
  function onRestore() { if (P && P.dirty && !P.sheetKind && !typing()) render(); }
  function cleanup() {
    if (!P) return;
    flushNotes();
    flush();
    abortSearch();
    abortBulk();
    endDrag();
    clearTimeout(P.qT); clearTimeout(P.tipT); clearTimeout(P.netT); clearTimeout(P.sizeT0); clearTimeout(P.gT);
    if (P.moreIO) P.moreIO.disconnect();
    if (posterIO) { posterIO.disconnect(); posterIO = null; }
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onPageHide);
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    if (document.getElementById(PANEL_ID)) { close(); return; }
    loadPrefs();
    if (!state) load();
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="mdy-root" tabindex="-1">' +
        '<div class="mdy-top"><div class="mdy-kinds" role="tablist" aria-label="Kind"></div>' +
        '<div class="mdy-views" role="tablist" aria-label="View"></div><div class="mdy-subh" hidden></div></div>' +
        '<div class="mdy-main"></div>' +
        '<div class="mdy-sheet" hidden></div>' +
        '<div class="mdy-tip" role="tooltip" hidden></div>' +
        '<input type="file" class="mdy-file" accept=".csv,.tsv,.txt,.json,text/csv,application/json" hidden>' +
        '<input type="file" class="mdy-coverfile" accept="image/*" hidden>' +
      '</div>');
    var tools = document.createElement('div');
    tools.className = 'mdy-tools';
    tools.innerHTML = '<button type="button" class="mdy-hbtn" data-act="search" title="Find a film, show or book (/)" aria-label="Find and log a title">' + I.plus + '</button>' +
      '<button type="button" class="mdy-hbtn" data-act="menu" title="Insert, export, import &amp; settings" aria-label="Insert, export, import and settings">' + I.more + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // controls, not a drag handle
    var root = el.querySelector('.mdy-root');
    P = {
      el: el, root: root, kindsEl: root.querySelector('.mdy-kinds'), viewsEl: root.querySelector('.mdy-views'), subEl: root.querySelector('.mdy-subh'),
      main: root.querySelector('.mdy-main'), sheet: root.querySelector('.mdy-sheet'), tip: root.querySelector('.mdy-tip'),
      file: root.querySelector('.mdy-file'), coverFile: root.querySelector('.mdy-coverfile'),
      kind: prefs.kind, view: prefs.view, stack: [], tid: null, list: null, yYear: null, sYear: null,
      q: '', qEl: null, qX: null, qT: 0, qSeq: 0, qCtl: null, res: {}, scrolls: {}, shownKey: '', dirty: false,
      genre: '', sheetKind: '', form: null, pk: null, imp: null, bk: null, man: null, le: null, ask: null, pending: null, addRate: false,
      coverFor: null, alFor: null, laQ: '', goalY: null, openSeason: 0, spoil: {}, flash: null,
      dList: null, dShown: 0, dLastMonth: '', dMonthN: {}, wList: null, wShown: 0, moreIO: null, drag: null,
      notesT: 0, notesFor: null, notesVal: '', tipT: 0, netT: 0, sizeT0: 0, gT: 0, gRun: false,
    };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('focusout', onFocusOut);
    el.addEventListener('keydown', onKey);
    el.addEventListener('paste', onPaste);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerover', onOver);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerout', onOut);
    el.addEventListener('error', onImgErr, true);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    P.sheet.addEventListener('click', function (e) { if (e.target === P.sheet) closeSheet(); });   // tap outside the sheet
    P.main.addEventListener('scroll', hideTip, { passive: true });
    P.file.addEventListener('change', onFile);
    P.coverFile.addEventListener('change', onCoverFile);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    render();
    try { root.focus({ preventScroll: true }); } catch (e) {}
    // Warm up the search sources and measure the sync size once things settle.
    P.netT = setTimeout(function () { if (!offline()) loadNet().catch(function () {}); }, 1500);
    P.sizeT0 = setTimeout(function () { if (state) measure(Model.serialize(state)); }, 2500);
    P.gT = setTimeout(autoGenres, 5000);
  }

  Cade.registerWidget({
    name: 'Media Diary',
    description: 'Log films, TV and books with half-star ratings — reviews, to-watch list, top and worst lists, stats and goals',
    icon: '🎞️',
    tags: 'media,diary,films,film,movies,movie,cinema,tv,television,shows,series,episodes,books,reading,reading log,watchlist,want to read,to read,watched,ratings,stars,reviews,top 10,worst,rankings,lists,stats,year in review,goal,reading goal,streak,isbn,imdb,poster,letterboxd,goodreads,bookshelf,backlog',
    open: open,
    close: close,
  });
})();
