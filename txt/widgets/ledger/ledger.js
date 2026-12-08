/* Ledger for Cade.txt — plain-text budgeting.
 *
 * The data is ordinary lines in a note (a room, "ledger" by default, chosen in
 * the widget's settings), so it syncs like any note and stays readable and
 * editable by hand. The widget reads and writes it only through
 * Cade.roomsApi (read / write with `base` as a compare-and-swap / onChange /
 * watch), so edits made in the editor, on another device or here all meet in
 * the same text.
 *
 * Line format (forgiving; the in-widget help documents it):
 *   2026-12-08  Groceries at the market  -54.20  #food  @checking  ; a note
 *     date first (2026-12-08, 12/8/2026, 12/8, Dec 8, 8 Dec 2026 — a missing
 *     year comes from the line above, else this year); money out negative,
 *     money in positive: -54.20, (54.20), $-54.20, 54.20-, -$1,234.56,
 *     1.234,56 €; the first #tag is the category (#food/takeout for a sub-
 *     category), @account (else the default account), notes after `;`.
 *   2026-12-08  @checking > @savings  200      a transfer (also -> → =>)
 *   2026-01-01  Opening balance  2500  @checking   counts for balances only
 *   ~monthly Rent -1400 #housing @checking     a recurring template (~weekly,
 *     ~biweekly, ~quarterly, ~yearly, ~every 3 months; optional start date)
 *   budget #food 600/month                     an envelope (/week, /year, total)
 * Anything else (headings, prose, `; comments`, tables, fences) is ignored;
 * a line that looks like an entry but can't be read is reported with a reason.
 *
 * Amounts are integers in thousandths of a unit (SCALE) so sums are exact.
 * Dates are 'YYYY-MM-DD' strings and day arithmetic runs through UTC, so DST
 * never shifts a day.
 *
 * Settings (note name, currency symbol / position / decimals, date order,
 * default account) live in Cade.syncedBlob('ledger') — a tiny object, whole-
 * blob last-write-wins is right for it. View state is device-only (Cade.store).
 *
 * The Model below is DOM-free and unit-tested: node txt/widgets/ledger/ledger.test.js
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var SCALE = 1000;
    var DAY = 864e5;
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MONTH_WORDS = {
      jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
      jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
      nov: 11, november: 11, dec: 12, december: 12,
    };
    var WEEKDAY_RE = /^(?:mon|monday|tue|tues|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\.?,?\s+/i;
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var MONTH_RE = /^(\d{4})-(\d{2})$/;
    var TAG_BODY_RE = /^(?=[^\s]*[A-Za-z\u00C0-\uFFFF])[\w\u00C0-\uFFFF][\w\u00C0-\uFFFF&\-\/.'\u2019]*$/;
    var ARROW_RE = /^(?:>|->|=>|\u2192|\u27F6|to)$/i;
    var CUR_SYMS = '$\u20AC\u00A3\u00A5\u20B9\u20A9\u20BD\u20BA\u20AA\u0E3F\u20AB\u20B1\u20A6\u20B4\u20B8\u20A1\u20B2\u20B5\u00A2\u20BF';
    var CUR_WORDS = ['US$', 'CA$', 'AU$', 'NZ$', 'HK$', 'MX$', 'S$', 'R$', 'A$', 'C$', 'kr.', 'kr', 'z\u0142', 'K\u010D', 'Fr.', 'CHF',
      'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'INR', 'CAD', 'AUD', 'NZD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'MXN', 'BRL', 'ZAR',
      'HKD', 'SGD', 'KRW', 'TRY', 'ILS', 'THB', 'HUF', 'RON', 'PHP', 'IDR', 'MYR', 'VND', 'NGN', 'KES', 'ARS', 'CLP', 'COP'];
    var PERIODS = {
      daily: { n: 1, u: 'd' }, weekly: { n: 7, u: 'd' }, biweekly: { n: 14, u: 'd' }, fortnightly: { n: 14, u: 'd' },
      monthly: { n: 1, u: 'm' }, bimonthly: { n: 2, u: 'm' }, quarterly: { n: 3, u: 'm' },
      semiannually: { n: 6, u: 'm' }, semiannual: { n: 6, u: 'm' }, 'half-yearly': { n: 6, u: 'm' }, halfyearly: { n: 6, u: 'm' },
      yearly: { n: 12, u: 'm' }, annually: { n: 12, u: 'm' }, annual: { n: 12, u: 'm' },
    };
    var BUDGET_PER = {
      week: 'week', weekly: 'week', wk: 'week', w: 'week',
      month: 'month', monthly: 'month', mo: 'month', mon: 'month', m: 'month',
      year: 'year', yearly: 'year', annual: 'year', annually: 'year', yr: 'year', y: 'year',
    };
    var BUDGET_FILLER = { per: 1, a: 1, an: 1, each: 1, every: 1, '/': 1, of: 1, is: 1, '=': 1, ':': 1 };
    var TOTAL_WORDS = { total: 1, all: 1, '*': 1, overall: 1, everything: 1 };
    var OPENING_RE = /^(?:opening(?: balance)?|starting balance|initial balance|balance forward|brought forward|carried forward)$/i;
    var PAYEE_NOISE = {
      pos: 1, purchase: 1, debit: 1, card: 1, visa: 1, mastercard: 1, ach: 1, payment: 1, online: 1, www: 1, com: 1,
      inc: 1, llc: 1, ltd: 1, co: 1, the: 1, sq: 1, tst: 1, recurring: 1, transaction: 1, ref: 1, id: 1, us: 1, usa: 1,
      store: 1, txn: 1, pmt: 1, auth: 1, dd: 1, dda: 1, chk: 1, checkcard: 1,
    };
    var CHIP_COLORS = ['teal', 'blue', 'green', 'amber', 'orange', 'pink', 'purple'];
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function clampInt(v, lo, hi, def) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      if (v === '') return def;
      v = Math.floor(+v);
      return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
    }
    function hash(s) {
      var h = 5381;
      for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return h;
    }

    // ---- dates ----------------------------------------------------------------------------
    function dim(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
    function mkKey(y, m, d) {
      if (!(y >= 1900 && y <= 2199) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= dim(y, m))) return null;
      return y + '-' + p2(m) + '-' + p2(d);
    }
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      return mkKey(+m[1], +m[2], +m[3]) ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    }
    function fromMs(t) {
      var d = new Date(t);
      return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    }
    function isKey(k) { return !isNaN(toMs(k)); }
    function isMonth(mk) { var m = typeof mk === 'string' ? MONTH_RE.exec(mk) : null; return !!m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1900 && +m[1] <= 2199; }
    function addDays(k, n) { return fromMs(toMs(k) + n * DAY); }
    function diffDays(a, b) { return Math.round((toMs(a) - toMs(b)) / DAY); }
    function dow(k) { return new Date(toMs(k)).getUTCDay(); }
    function localKey(d) { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function monthOf(k) { return String(k).slice(0, 7); }
    function addMonths(mk, n) {
      var y = +mk.slice(0, 4), m = +mk.slice(5, 7) - 1 + n;
      y += Math.floor(m / 12);
      m = ((m % 12) + 12) % 12;
      return y + '-' + p2(m + 1);
    }
    function monthFirst(mk) { return mk + '-01'; }
    function monthLast(mk) { return mk + '-' + p2(dim(+mk.slice(0, 4), +mk.slice(5, 7))); }
    function monthLabel(mk, short) {
      if (!isMonth(mk)) return '';
      var m = +mk.slice(5, 7) - 1;
      return (short ? MON[m] : MONTHS[m]) + ' ' + mk.slice(0, 4);
    }
    // 'Dec 8' (+ year when asked or when it isn't `curYear`)
    function fmtDate(k, curYear, withDow) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t), y = d.getUTCFullYear();
      return (withDow ? DOW[d.getUTCDay()] + ', ' : '') + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + (curYear && y !== +curYear ? ', ' + y : '');
    }
    function y2(y) { y = +y; return y < 100 ? (y < 70 ? 2000 + y : 1900 + y) : y; }
    // A yearless date takes the year of the line above (ctx.year); a month far
    // before that line's month rolls into the next year (Dec lines, then "Jan 2").
    function yearFor(mo, ctx) {
      var y = ctx.year || new Date().getFullYear();
      if (ctx.month && mo < ctx.month - 6) y++;
      return y;
    }
    function dateResult(y, mo, d, len, text) {
      var key = mkKey(y, mo, d);
      return key ? { key: key, len: len } : { err: 'Not a real date: \u201C' + text + '\u201D', len: len };
    }
    var END = '(?=$|[\\s,;])';
    var RE_ISO = new RegExp('^(\\d{4})([-/.])(\\d{1,2})\\2(\\d{1,2})' + END);
    var RE_SLASH = new RegExp('^(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?' + END);
    var RE_DASH = new RegExp('^(\\d{1,2})-(\\d{1,2})-(\\d{4}|\\d{2})' + END);
    var RE_DOT = new RegExp('^(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4}|\\d{2})?' + END);
    var RE_MD = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(,?\s+(\d{4})\b)?/;
    var RE_DM = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\b\.?(,?\s+(\d{4})\b)?/;
    function okYear(y) { return y >= 1970 && y <= 2199; }

    function parseDateCore(s, ctx) {
      var m, mo, d, y;
      if ((m = RE_ISO.exec(s))) return dateResult(+m[1], +m[3], +m[4], m[0].length, m[0]);
      if ((m = RE_SLASH.exec(s)) || (m = RE_DASH.exec(s))) {
        var a = +m[1], b = +m[2];
        if (ctx.dmy) { d = a; mo = b; } else { mo = a; d = b; }
        if (mo > 12 && d <= 12) { var t = mo; mo = d; d = t; }   // 25/12 can only be day-first
        y = m[3] ? y2(m[3]) : yearFor(mo, ctx);
        return dateResult(y, mo, d, m[0].length, m[0]);
      }
      if ((m = RE_DOT.exec(s))) {
        d = +m[1]; mo = +m[2];
        y = m[3] ? y2(m[3]) : yearFor(mo, ctx);
        return dateResult(y, mo, d, m[0].length, m[0]);
      }
      if ((m = RE_MD.exec(s)) && own(MONTH_WORDS, m[1].toLowerCase())) {
        mo = MONTH_WORDS[m[1].toLowerCase()]; d = +m[2];
        var len = m[0].length;
        if (m[4] && okYear(+m[4])) y = +m[4];
        else { y = yearFor(mo, ctx); if (m[3]) len -= m[3].length; }
        if (!new RegExp('^' + END).test(s.slice(len))) return null;
        return dateResult(y, mo, d, len, s.slice(0, len));
      }
      if ((m = RE_DM.exec(s)) && own(MONTH_WORDS, m[2].toLowerCase())) {
        d = +m[1]; mo = MONTH_WORDS[m[2].toLowerCase()];
        var len2 = m[0].length;
        if (m[4] && okYear(+m[4])) y = +m[4];
        else { y = yearFor(mo, ctx); if (m[3]) len2 -= m[3].length; }
        if (!new RegExp('^' + END).test(s.slice(len2))) return null;
        return dateResult(y, mo, d, len2, s.slice(0, len2));
      }
      return null;
    }
    // A date at the start of `s` → { key, len } | { err, len } | null (no date there).
    function parseDateAt(s, ctx) {
      s = String(s == null ? '' : s);
      ctx = ctx || {};
      var w = WEEKDAY_RE.exec(s);
      if (w) {
        var r = parseDateCore(s.slice(w[0].length), ctx);
        if (r) { r.len += w[0].length; return r; }
        return null;
      }
      return parseDateCore(s, ctx);
    }

    // ---- amounts ----------------------------------------------------------------------------
    function curAt(t, sym, atEnd) {
      var list = sym ? [sym].concat(CUR_WORDS) : CUR_WORDS;
      for (var i = 0; i < list.length; i++) {
        var w = list[i];
        if (!w || w.length >= t.length) continue;
        if (atEnd ? t.slice(-w.length) === w : t.slice(0, w.length) === w) return w.length;
      }
      var c = atEnd ? t.charAt(t.length - 1) : t.charAt(0);
      return t.length > 1 && CUR_SYMS.indexOf(c) >= 0 ? 1 : 0;
    }
    // A token that is only a currency marker ("$", "USD", "€").
    function isCurOnly(t, sym) {
      if (!t) return false;
      if (sym && t === sym) return true;
      if (t.length === 1 && CUR_SYMS.indexOf(t) >= 0) return true;
      return CUR_WORDS.indexOf(t) >= 0 && /[A-Z$]/.test(t);
    }
    // Digits with optional grouping / decimal mark → { s: '1234.56', grp, dec } | null.
    function parseNum(t) {
      if (/^\d+$/.test(t)) return { s: t };
      if (/^\d*\.\d+$/.test(t)) return { s: (t.charAt(0) === '.' ? '0' : '') + t, dec: true };
      if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(t)) return { s: t.replace(/,/g, ''), grp: true, dec: t.indexOf('.') >= 0 };
      if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(t)) return { s: t.replace(/\./g, '').replace(',', '.'), grp: true, dec: true };
      if (/^\d{1,3}(?:\.\d{3}){2,}$/.test(t)) return { s: t.replace(/\./g, ''), grp: true };
      if (/^\d+,\d{1,2}$/.test(t)) return { s: t.replace(',', '.'), dec: true };
      if (/^\d{1,3}(?:['\u2019]\d{3})+(?:[.,]\d+)?$/.test(t)) return { s: t.replace(/['\u2019]/g, '').replace(',', '.'), grp: true, dec: /[.,]/.test(t) };
      return null;
    }
    // One token → { u (signed, thousandths), strong } | null. `strong` = it can
    // only be money (a sign, parentheses, a currency mark, decimals or grouping).
    function parseAmount(tok, sym) {
      var t = String(tok == null ? '' : tok).trim().replace(/[,;:!?]+$/, '');
      if (!t || !/\d/.test(t)) return null;
      var neg = false, strong = false, cur = false, signs = 0, m, g, n;
      if ((m = /^\((.+)\)$/.exec(t))) { neg = true; strong = true; t = m[1].trim(); }
      for (g = 0; g < 3 && t; g++) {
        var c = t.charAt(0);
        if (c === '-' || c === '\u2212' || c === '\u2013') { if (signs++) return null; neg = !neg; strong = true; t = t.slice(1); continue; }
        if (c === '+') { if (signs++) return null; strong = true; t = t.slice(1); continue; }
        n = cur ? 0 : curAt(t, sym, false);
        if (n) { cur = strong = true; t = t.slice(n); continue; }
        break;
      }
      for (g = 0; g < 2 && t; g++) {
        var e = t.charAt(t.length - 1);
        if ((e === '-' || e === '\u2212') && !signs && t.length > 1) { signs++; neg = !neg; strong = true; t = t.slice(0, -1); continue; }
        n = cur ? 0 : curAt(t, sym, true);
        if (n) { cur = strong = true; t = t.slice(0, t.length - n).replace(/\s+$/, ''); continue; }
        break;
      }
      var v = parseNum(t);
      if (!v) return null;
      if (v.grp || v.dec) strong = true;
      var u = Math.round(parseFloat(v.s) * SCALE);
      if (!isFinite(u) || u > 1e15) return null;
      return { u: neg && u ? -u : u, strong: strong };
    }

    // ---- formatting ----------------------------------------------------------------------------
    function fmtNum(u, dec, group) {
      var a = Math.abs(u), f = Math.pow(10, 3 - dec), p = Math.pow(10, dec), r = Math.round(a / f);
      var s = String(Math.floor(r / p));
      if (group) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return dec ? s + '.' + ('000' + (r % p)).slice(-dec) : s;
    }
    // Money for display: '−$1,234.50', '+54.20 €'. o: { plus, ascii, noSym, group }
    function fmtMoney(u, S, o) {
      o = o || {};
      var dec = S && S.dec != null ? S.dec : 2, num = fmtNum(u, dec, o.group !== false);
      var zero = Math.round(Math.abs(u) / Math.pow(10, 3 - dec)) === 0;
      var sym = o.noSym || !S ? '' : S.sym || '';
      var body = !sym ? num : S.pos === 'post' ? num + '\u00A0' + sym : sym + (/[A-Za-z.]$/.test(sym) ? '\u00A0' : '') + num;
      var sign = '';
      if (!zero) { if (u < 0) sign = o.ascii ? '-' : '\u2212'; else if (o.plus) sign = '+'; }
      return sign + body;
    }
    // Plain amount for a ledger line: '-54.20' (no grouping, no symbol, never loses precision).
    function fmtPlain(u, dec) {
      var need = u % 1000 === 0 ? 0 : u % 100 === 0 ? 1 : u % 10 === 0 ? 2 : 3;
      var d = Math.max(dec == null ? 2 : dec, need);
      return (u < 0 ? '-' : '') + fmtNum(u, d, false);
    }
    // Axis ticks: in full under 10,000, compact above (10k, 1.5m).
    function fmtAxis(u, maxU) {
      var v = Math.abs(u) / SCALE, max = Math.abs(maxU) / SCALE, s;
      if (max < 10000) s = fmtNum(Math.round(v) * SCALE, 0, true);
      else if (v >= 1e6) s = (Math.round(v / 1e5) / 10) + 'm';
      else if (v >= 1000) s = (Math.round(v / 100) / 10) + 'k';
      else s = String(Math.round(v));
      return (u < 0 ? '\u2212' : '') + s;
    }
    // 0, step, … covering max with ~count steps of 1 / 2 / 2.5 / 5 × 10^k (units).
    function niceTicks(maxU, count) {
      count = count || 4;
      if (!(maxU > 0)) return [0, SCALE];
      var raw = maxU / count, pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), steps = [1, 2, 2.5, 5, 10], step = pow;
      for (var i = 0; i < steps.length; i++) { if (steps[i] * pow >= raw) { step = steps[i] * pow; break; } }
      step = Math.max(step, SCALE / 100);
      var out = [];
      for (var v = 0; v < maxU + step * 0.999 && out.length < 12; v += step) out.push(Math.round(v));
      if (out.length < 2) out.push(Math.round(step));
      return out;
    }

    // ---- names ----------------------------------------------------------------------------
    function stripTrail(t) { return t.replace(/[.,:;!?)\]]+$/, ''); }
    function tagOf(t, ch) {
      if (!t || t.charAt(0) !== ch || t.length < 2) return null;
      var x = stripTrail(t.slice(1));
      return TAG_BODY_RE.test(x) ? x.toLowerCase() : null;
    }
    // A category / account name as written in a line (lower case, no spaces) — '' if unusable.
    function slug(s) {
      var x = String(s == null ? '' : s).trim().toLowerCase().replace(/^[#@]+/, '').replace(/\s+/g, '-')
        .replace(/[^\w\u00C0-\uFFFF&\-\/.'\u2019]/g, '').replace(/^[^\w\u00C0-\uFFFF]+/, '').replace(/[.\-\/]+$/, '');
      return TAG_BODY_RE.test(x) ? x.slice(0, 40) : '';
    }
    function cleanPayee(p) {
      return String(p == null ? '' : p).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/;/g, ',')
        .replace(/(^|\s)[#@~](?=\S)/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 120);
    }
    function cleanNote(n) { return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200); }
    function normRoom(n) {
      var s = String(n == null ? '' : n).trim().toLowerCase();
      if (!s || s.indexOf('__') === 0 || s.length > 100) return '';
      return s;
    }
    function payeeWords(p) {
      return String(p || '').toLowerCase().replace(/[^a-z\u00C0-\uFFFF\s]+/g, ' ').split(/\s+/)
        .filter(function (w) { return w.length > 1 && !own(PAYEE_NOISE, w); });
    }
    // A loose key for "the same payee": lower case, letters only, noise words out, first three words.
    function payeeKey(p) { return payeeWords(p).slice(0, 3).join(' '); }
    function chipColor(name) { return name ? CHIP_COLORS[hash(String(name)) % CHIP_COLORS.length] : 'neutral'; }

    // ---- one line ----------------------------------------------------------------------------
    // The part after the date (or after a recurring prefix): payee, amount, tags, account(s), note.
    function parseBody(str, ctx) {
      var out = { kind: 'entry', payee: '', u: 0, cat: '', tags: [], acct: '', to: '', note: '', open: false };
      var semi = str.indexOf(';');
      if (semi >= 0) { out.note = str.slice(semi + 1).trim(); str = str.slice(0, semi); }
      str = str.replace(/\s*(->|=>|\u2192|\u27F6)\s*/g, ' $1 ').replace(/(@[^\s>]+)\s*>\s*(?=@)/g, '$1 > ');
      var toks = str.split(/\s+/).filter(Boolean), cls = [], i;
      for (i = 0; i < toks.length; i++) {
        var t = toks[i], v;
        if ((v = tagOf(t, '#'))) cls.push({ k: 'tag', v: v, t: t });
        else if ((v = tagOf(t, '@'))) cls.push({ k: 'acct', v: v, t: t });
        else if (ARROW_RE.test(t)) cls.push({ k: 'arrow', t: t });
        else cls.push({ k: 'word', t: t });
      }
      for (i = 1; i < cls.length - 1; i++) {
        if (cls[i].k === 'arrow' && cls[i - 1].k === 'acct' && cls[i + 1].k === 'acct') {
          out.kind = 'transfer'; out.acct = cls[i - 1].v; out.to = cls[i + 1].v;
          cls[i - 1].used = cls[i].used = cls[i + 1].used = true;
          break;
        }
      }
      cls.forEach(function (c) {
        if (c.k === 'tag') { c.used = true; if (out.tags.indexOf(c.v) < 0) out.tags.push(c.v); }
      });
      if (out.kind !== 'transfer') {
        for (i = cls.length - 1; i >= 0; i--) if (cls[i].k === 'acct' && !cls[i].used) { out.acct = cls[i].v; cls[i].used = true; break; }
      }
      out.cat = out.tags[0] || '';
      var ws = cls.filter(function (c) { return !c.used; }).map(function (c) { return c.t; });
      var sym = ctx && ctx.sym, a = null, at = -1, j = ws.length - 1, k = 0;
      while (j >= 0 && isCurOnly(ws[j], sym)) j--;
      if (j >= 0) { a = parseAmount(ws[j], sym); if (a) at = j; }
      if (!a) {
        while (k < ws.length && isCurOnly(ws[k], sym)) k++;
        if (k < ws.length && k !== j) { a = parseAmount(ws[k], sym); if (a && a.strong) at = k; else a = null; }
      }
      if (!a) {
        for (i = ws.length - 1; i >= 0; i--) { var b = parseAmount(ws[i], sym); if (b && b.strong) { a = b; at = i; break; } }
      }
      if (!a) return { err: out.kind === 'transfer' ? 'Transfer has no amount' : 'No amount found' };
      var drop = {};
      drop[at] = 1;
      if (at > 0 && isCurOnly(ws[at - 1], sym)) drop[at - 1] = 1;
      else if (at + 1 < ws.length && isCurOnly(ws[at + 1], sym)) drop[at + 1] = 1;
      out.payee = ws.filter(function (w, x) { return !drop[x]; }).join(' ')
        .replace(/^[\s\-\u2013\u2014:|,\u00B7\u2022=]+|[\s\-\u2013\u2014:|,\u00B7\u2022=]+$/g, '');
      out.u = a.u;
      if (out.kind === 'transfer') {
        if (out.acct === out.to) return { err: 'A transfer needs two different accounts' };
        out.u = Math.abs(out.u);
      } else {
        out.open = OPENING_RE.test(out.payee) || out.cat === 'opening';
      }
      return out;
    }

    var BULLET_RE = /^(\s*(?:[-*+]\s+(?:\[[ xX]\]\s+)?)?)/;
    var COMMENT_RE = /^(?:;|\/\/|>|\||```|~~~|<!--|---|\*\*\*|___|===|#{1,6}(?:\s|$))/;
    var PERIOD_RE = /^(every\s+(?:(\d{1,3})\s+)?(day|week|month|year)s?|[a-z][a-z-]+)\b\s*/i;
    var ANCHOR_RE = /^(?:from|starting|since|on|beginning)\s+/i;

    function parseRecurring(t, ctx) {
      var rest = t.slice(1).trim(), m = PERIOD_RE.exec(rest), every;
      if (!m) return { type: 'error', msg: 'Recurring line needs a repeat, like ~monthly' };
      if (m[3]) {
        var n = m[2] ? +m[2] : 1, unit = m[3].toLowerCase();
        if (!(n >= 1 && n <= 400)) return { type: 'error', msg: 'Repeat must be 1 or more' };
        every = unit === 'day' ? { n: n, u: 'd' } : unit === 'week' ? { n: n * 7, u: 'd' } : unit === 'month' ? { n: n, u: 'm' } : { n: n * 12, u: 'm' };
      } else {
        var w = m[1].toLowerCase();
        if (!own(PERIODS, w)) return { type: 'error', msg: 'Unknown repeat \u201C~' + m[1] + '\u201D \u2014 try ~weekly, ~monthly or ~yearly' };
        every = { n: PERIODS[w].n, u: PERIODS[w].u };
      }
      rest = rest.slice(m[0].length);
      var anchor = null, am = ANCHOR_RE.exec(rest), rest2 = am ? rest.slice(am[0].length) : rest;
      var d = parseDateAt(rest2, { year: ctx.year, month: 0, dmy: ctx.dmy });
      if (d) {
        if (d.err) return { type: 'error', msg: d.err };
        anchor = d.key; rest = rest2.slice(d.len).replace(/^[\s,]+/, '');
      }
      var b = parseBody(rest, ctx);
      if (b.err) return { type: 'error', msg: b.err };
      b.type = 'recurring'; b.every = every; b.anchor = anchor;
      return b;
    }

    function parseBudget(t, ctx) {
      var semi = t.indexOf(';'), body = (semi >= 0 ? t.slice(0, semi) : t).replace(/^budget\b:?/i, '');
      body = body.replace(/(\d)\s*\/\s*(?=[A-Za-z])/g, '$1 / ');
      var toks = body.split(/\s+/).filter(Boolean), cat = '', u = null, per = '', i;
      for (i = 0; i < toks.length; i++) {
        var tk = toks[i], lo = tk.toLowerCase().replace(/[:,]+$/, ''), v, a;
        if ((v = tagOf(tk, '#'))) { if (cat) return { type: 'error', msg: 'A budget is for one #category' }; cat = v; continue; }
        if (own(BUDGET_FILLER, lo)) continue;
        if (own(TOTAL_WORDS, lo) && !cat) { cat = '*'; continue; }
        if (own(BUDGET_PER, lo) && u != null) { per = BUDGET_PER[lo]; continue; }
        if (u == null && (a = parseAmount(tk, ctx.sym))) { u = Math.abs(a.u); continue; }
        if (!cat && (v = slug(lo)) && !/\d/.test(v.charAt(0))) { cat = v; continue; }
        return { type: 'error', msg: 'Couldn\u2019t read \u201C' + tk + '\u201D in this budget' };
      }
      if (!cat) return { type: 'error', msg: 'Budget needs a #category (or \u201Ctotal\u201D)' };
      if (u == null) return { type: 'error', msg: 'Budget needs an amount, like 600/month' };
      return { type: 'budget', cat: cat, u: u, per: per || 'month' };
    }

    // Lines that look like money (an amount + a #tag or @account) but have no date.
    function looksLikeEntry(t, sym) {
      var toks = t.split(/\s+/), tagged = false, money = false;
      for (var i = 0; i < toks.length; i++) {
        if (tagOf(toks[i], '#') || tagOf(toks[i], '@')) tagged = true;
        else { var a = parseAmount(toks[i], sym); if (a && a.strong) money = true; }
      }
      return tagged && money;
    }

    // One line → { type: 'blank'|'comment'|'text'|'entry'|'recurring'|'budget'|'error', … }.
    // ctx: { year, month, dmy, sym } — year/month of the last dated line (for yearless dates).
    function parseLine(line, ctx) {
      ctx = ctx || {};
      line = String(line == null ? '' : line);
      if (!/\S/.test(line)) return { type: 'blank' };
      var prefix = BULLET_RE.exec(line)[1], t = line.slice(prefix.length).replace(/\s+$/, '');
      if (!t) return { type: 'comment', prefix: prefix };
      if (COMMENT_RE.test(t)) return { type: 'comment', prefix: prefix };
      var r;
      if (t.charAt(0) === '~') r = parseRecurring(t, ctx);
      else if (/^budget\b/i.test(t)) r = parseBudget(t, ctx);
      else {
        var d = parseDateAt(t, ctx);
        if (!d) return looksLikeEntry(t, ctx.sym) ? { type: 'error', prefix: prefix, msg: 'Doesn\u2019t start with a date' } : { type: 'text', prefix: prefix };
        if (d.err) return { type: 'error', prefix: prefix, msg: d.err };
        // separators after the date go, but not a minus that belongs to an amount ("2026-12-08 -54.20 …")
        var after = t.slice(d.len);
        var rest = /^[\s,:|]*[-\u2212]\d/.test(after) ? after.replace(/^[\s,:|]+/, '') : after.replace(/^[\s,:\-\u2013\u2014|]+/, '');
        r = parseBody(rest, ctx);
        if (r.err) r = { type: 'error', msg: r.err };
        else { r.type = 'entry'; r.date = d.key; }
      }
      if (r.type === 'error') r.msg = r.msg || r.err;
      r.prefix = prefix;
      return r;
    }

    // The whole note → the ledger. opts: { today, dmy, sym, acct (default account) }
    function parseLedger(text, opts) {
      opts = opts || {};
      var today = isKey(opts.today) ? opts.today : localKey();
      var defAcct = slug(opts.acct) || 'checking';
      var ctx = { year: +today.slice(0, 4), month: 0, dmy: !!opts.dmy, sym: opts.sym || '' };
      var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
      var L = { entries: [], recurring: [], budgets: [], errors: [], accounts: [], cats: [], lineCount: lines.length, defAcct: defAcct, today: today };
      var acctSeen = {}, catN = {}, budgetAt = {};
      function seeAcct(a) { if (a && !acctSeen[a]) { acctSeen[a] = 1; L.accounts.push(a); } }
      for (var i = 0; i < lines.length; i++) {
        var r = parseLine(lines[i], ctx);
        if (r.type === 'blank' || r.type === 'comment' || r.type === 'text') continue;
        r.ln = i; r.raw = lines[i];
        if (r.type === 'error') { L.errors.push({ ln: i, raw: lines[i], msg: r.msg }); continue; }
        if (r.type === 'budget') {
          if (own(budgetAt, r.cat)) L.budgets[budgetAt[r.cat]] = r;   // a later line wins
          else { budgetAt[r.cat] = L.budgets.length; L.budgets.push(r); }
          continue;
        }
        var isRec = r.type === 'recurring';
        delete r.type;
        r.explicitAcct = !!r.acct;
        if (!r.acct) r.acct = defAcct;
        if (isRec) { L.recurring.push(r); continue; }
        L.entries.push(r);
        ctx.year = +r.date.slice(0, 4); ctx.month = +r.date.slice(5, 7);
        seeAcct(r.acct); seeAcct(r.to);
        if (r.kind === 'entry' && r.cat) catN[r.cat] = (catN[r.cat] || 0) + 1;
      }
      L.recurring.forEach(function (r) { seeAcct(r.acct); seeAcct(r.to); });
      L.cats = Object.keys(catN).sort(function (a, b) { return catN[b] - catN[a] || (a < b ? -1 : 1); });
      L.catCount = catN;
      return L;
    }

    // ---- line rewriting --------------------------------------------------------------------------
    // A standard line for an entry / transfer / recurring template.
    // e: { date, kind, payee, u, cat, tags, acct, to, note, every?, anchor? }
    function formatLine(e, opts) {
      var dec = opts && opts.dec != null ? opts.dec : 2, parts = [], payee = cleanPayee(e.payee);
      if (e.every) parts.push(recurringWord(e.every) + (e.anchor ? ' ' + e.anchor : ''));
      else parts.push(e.date);
      var tags = [], c = slug(e.cat);
      if (c) tags.push(c);
      (e.tags || []).forEach(function (t) { t = slug(t); if (t && tags.indexOf(t) < 0) tags.push(t); });
      if (e.kind === 'transfer') {
        if (payee) parts.push(payee);
        parts.push('@' + slug(e.acct) + ' > @' + slug(e.to));
        parts.push(fmtPlain(Math.abs(e.u), dec));
      } else {
        if (payee) parts.push(payee);
        parts.push(fmtPlain(e.u, dec));
      }
      if (tags.length) parts.push(tags.map(function (t) { return '#' + t; }).join(' '));
      if (e.kind !== 'transfer' && slug(e.acct)) parts.push('@' + slug(e.acct));
      var note = cleanNote(e.note);
      if (note) parts.push('; ' + note);
      return parts.join('  ');
    }
    function recurringWord(ev) {
      if (ev.u === 'd') return ev.n === 1 ? '~daily' : ev.n === 7 ? '~weekly' : ev.n === 14 ? '~biweekly' : ev.n % 7 === 0 ? '~every ' + (ev.n / 7) + ' weeks' : '~every ' + ev.n + ' days';
      return ev.n === 1 ? '~monthly' : ev.n === 3 ? '~quarterly' : ev.n === 12 ? '~yearly' : ev.n % 12 === 0 ? '~every ' + (ev.n / 12) + ' years' : '~every ' + ev.n + ' months';
    }
    function splitLines(text) { return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n'); }
    // Append lines at the end (keeps a final newline if the note had one).
    function appendLines(text, add) {
      text = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
      add = [].concat(add).filter(function (l) { return l != null && l !== ''; });
      if (!add.length) return text;
      if (!/\S/.test(text)) return add.join('\n') + '\n';
      return /\n$/.test(text) ? text + add.join('\n') + '\n' : text + '\n' + add.join('\n');
    }
    // Replace (or with null delete) line `ln` whose text was `raw`. If the note
    // moved on, the nearest line still equal to `raw` is used; null when it's gone.
    function replaceLine(text, ln, raw, next) {
      var lines = splitLines(text), at = -1;
      if (lines[ln] === raw) at = ln;
      else {
        for (var d = 1; d < lines.length && at < 0; d++) {
          if (lines[ln - d] === raw) at = ln - d;
          else if (lines[ln + d] === raw) at = ln + d;
        }
      }
      if (at < 0) return null;
      if (next == null) lines.splice(at, 1);
      else lines[at] = next;
      return lines.join('\n');
    }
    // An entry rewritten from form fields, keeping its bullet prefix and extra tags.
    function rewriteEntry(old, fields, opts) {
      var e = {
        date: fields.date, kind: fields.kind, payee: fields.payee, u: fields.u, cat: fields.cat,
        tags: (old && old.tags ? old.tags.slice(1) : []), acct: fields.acct, to: fields.to, note: fields.note,
      };
      return (old && old.prefix ? old.prefix : '') + formatLine(e, opts);
    }

    // ---- analysis -----------------------------------------------------------------------------------
    function isFlow(e) { return e.kind === 'entry' && !e.open; }
    function tagMatch(e, c) {
      for (var i = 0; i < e.tags.length; i++) if (e.tags[i] === c || e.tags[i].indexOf(c + '/') === 0) return true;
      return false;
    }
    function byDateDesc(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.ln - a.ln; }

    // Balances as of `asOf` (later lines are counted as upcoming), accounts in order of first use.
    function balances(L, asOf) {
      var map = {}, fut = {}, total = 0;
      L.accounts.forEach(function (a) { map[a] = 0; fut[a] = 0; });
      L.entries.forEach(function (e) {
        if (asOf && e.date > asOf) { fut[e.acct] = (fut[e.acct] || 0) + 1; if (e.to) fut[e.to] = (fut[e.to] || 0) + 1; return; }
        if (e.kind === 'transfer') { map[e.acct] -= e.u; map[e.to] += e.u; }
        else { map[e.acct] += e.u; total += e.u; }
      });
      var used = {};
      L.entries.forEach(function (e) { used[e.acct] = 1; if (e.to) used[e.to] = 1; });
      var list = L.accounts.filter(function (a) { return used[a]; }).map(function (a) { return { name: a, u: map[a], future: fut[a] || 0 }; });
      return { list: list, total: total };
    }
    // Income / spending / net for one month and per category. Income = money in,
    // spent = money out; transfers and opening balances count for neither.
    function monthStats(L, mk) {
      var out = { month: mk, income: 0, spend: 0, net: 0, n: 0, cats: [] }, by = {};
      L.entries.forEach(function (e) {
        if (!isFlow(e) || e.date.slice(0, 7) !== mk) return;
        out.n++;
        if (e.u > 0) out.income += e.u; else out.spend -= e.u;
        var b = by[e.cat] || (by[e.cat] = { cat: e.cat, net: 0, pos: 0, neg: 0, n: 0 });
        b.net += e.u; b.n++;
        if (e.u > 0) b.pos += e.u; else b.neg -= e.u;
      });
      out.net = out.income - out.spend;
      out.cats = Object.keys(by).map(function (k) {
        var b = by[k];
        // A named category nets refunds against spending; uncategorized lines don't (pay + groceries ≠ 0).
        return { cat: b.cat, n: b.n, spend: b.cat ? Math.max(0, -b.net) : b.neg, income: b.cat ? Math.max(0, b.net) : b.pos, net: b.net };
      }).sort(function (a, b) { return b.spend - a.spend || b.income - a.income || (a.cat < b.cat ? -1 : 1); });
      return out;
    }
    // Category totals over all time (or a month), for the category list.
    function catTotals(L, mk) {
      if (mk) return monthStats(L, mk).cats;
      var by = {};
      L.entries.forEach(function (e) {
        if (!isFlow(e)) return;
        var b = by[e.cat] || (by[e.cat] = { cat: e.cat, net: 0, pos: 0, neg: 0, n: 0 });
        b.net += e.u; b.n++;
        if (e.u > 0) b.pos += e.u; else b.neg -= e.u;
      });
      return Object.keys(by).map(function (k) {
        var b = by[k];
        return { cat: b.cat, n: b.n, spend: b.cat ? Math.max(0, -b.net) : b.neg, income: b.cat ? Math.max(0, b.net) : b.pos, net: b.net };
      }).sort(function (a, b) { return b.spend - a.spend || b.income - a.income || (a.cat < b.cat ? -1 : 1); });
    }
    // n months ending at endMonth → [{ m, income, spend, net }]
    function series(L, endMonth, n) {
      var idx = {}, out = [];
      for (var i = n - 1; i >= 0; i--) { var m = addMonths(endMonth, -i); idx[m] = out.length; out.push({ m: m, income: 0, spend: 0, net: 0 }); }
      L.entries.forEach(function (e) {
        if (!isFlow(e)) return;
        var j = idx[e.date.slice(0, 7)];
        if (j == null) return;
        if (e.u > 0) out[j].income += e.u; else out[j].spend -= e.u;
        out[j].net += e.u;
      });
      return out;
    }
    // One category's spending per month (refunds netted; '' = uncategorized, not netted), n months ending at endMonth.
    function catSeries(L, cat, endMonth, n) {
      var idx = {}, out = [];
      for (var i = n - 1; i >= 0; i--) { var m = addMonths(endMonth, -i); idx[m] = out.length; out.push({ m: m, net: 0, pos: 0, neg: 0, spend: 0, income: 0 }); }
      L.entries.forEach(function (e) {
        if (!isFlow(e) || e.cat !== cat) return;
        var j = idx[e.date.slice(0, 7)];
        if (j == null) return;
        out[j].net += e.u;
        if (e.u > 0) out[j].pos += e.u; else out[j].neg -= e.u;
      });
      out.forEach(function (o) { o.spend = cat ? Math.max(0, -o.net) : o.neg; o.income = cat ? Math.max(0, o.net) : o.pos; });
      return out;
    }
    function periodRange(per, ref) {
      if (per === 'week') { var from = addDays(ref, -((dow(ref) + 6) % 7)); return { from: from, to: addDays(from, 6) }; }
      if (per === 'year') return { from: ref.slice(0, 4) + '-01-01', to: ref.slice(0, 4) + '-12-31' };
      return { from: monthFirst(ref.slice(0, 7)), to: monthLast(ref.slice(0, 7)) };
    }
    // Envelopes: spending in each budget's period around `ref` (a day). A budget
    // counts every line carrying its #tag or a sub-tag (#food/takeout); "total"
    // counts all spending. state: ok < 80% ≤ warn ≤ 100% < over.
    function budgetStatus(L, ref, today) {
      return L.budgets.map(function (b) {
        var r = periodRange(b.per, ref), net = 0, out = 0, n = 0;
        L.entries.forEach(function (e) {
          if (!isFlow(e) || e.date < r.from || e.date > r.to) return;
          if (b.cat === '*') { if (e.u < 0) { out -= e.u; n++; } return; }
          if (tagMatch(e, b.cat)) { net += e.u; n++; }
        });
        var spent = b.cat === '*' ? out : Math.max(0, -net);
        var ratio = b.u > 0 ? spent / b.u : spent > 0 ? Infinity : 0;
        var t = today || ref, pace = t < r.from ? 0 : t > r.to ? 1 : (diffDays(t, r.from) + 1) / (diffDays(r.to, r.from) + 1);
        return {
          cat: b.cat, per: b.per, budget: b.u, spent: spent, left: b.u - spent, ratio: ratio, n: n, from: r.from, to: r.to, pace: pace, ln: b.ln,
          state: ratio > 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok',
        };
      });
    }

    // ---- recurring ------------------------------------------------------------------------------------
    var DEFAULT_ANCHOR = '2024-01-01';   // a Monday, Jan 1: weekly → Mondays, monthly → the 1st
    function occurrences(r, from, to) {
      var out = [], ev = r.every, anchor = r.anchor || DEFAULT_ANCHOR;
      if (!ev || !isKey(from) || !isKey(to) || to < from) return out;
      var start = from < anchor ? anchor : from;
      if (start > to) return out;
      if (ev.u === 'd') {
        var q = Math.ceil(diffDays(start, anchor) / ev.n) * ev.n, k = addDays(anchor, q);
        while (k <= to && out.length < 400) { out.push(k); k = addDays(k, ev.n); }
      } else {
        var ay = +anchor.slice(0, 4), am = +anchor.slice(5, 7) - 1, ad = +anchor.slice(8, 10);
        var idx = +start.slice(0, 4) * 12 + (+start.slice(5, 7) - 1), aidx = ay * 12 + am;
        var off = ((idx - aidx) % ev.n + ev.n) % ev.n;
        if (off) idx += ev.n - off;
        for (; out.length < 400; idx += ev.n) {
          var y = Math.floor(idx / 12), mo = idx % 12 + 1, key = mkKey(y, mo, Math.min(ad, dim(y, mo)));
          if (!key || key > to) break;
          if (key >= start) out.push(key);
        }
      }
      return out;
    }
    function sameRec(e, r) {
      if (e.kind !== r.kind) return false;
      if (e.kind === 'transfer') return e.acct === r.acct && e.to === r.to;
      var ke = payeeKey(e.payee), kr = payeeKey(r.payee);
      if (kr && (ke === kr || ke.indexOf(kr + ' ') === 0)) return true;
      return !kr && e.u === r.u && e.cat === r.cat;
    }
    // This month's occurrences of every template: posted (a matching line near
    // the date), due (on or before today) or upcoming.
    function recurringStatus(L, mk, today) {
      var from = monthFirst(mk), to = monthLast(mk), used = {}, out = [];
      L.recurring.forEach(function (r) {
        var win = r.every.u === 'd' ? Math.floor(r.every.n / 2) : Math.min(15, r.every.n * 15);
        occurrences(r, from, to).forEach(function (k) {
          var best = null, bd = 1e9;
          L.entries.forEach(function (e) {
            if (used[e.ln] || !sameRec(e, r)) return;
            var dd = Math.abs(diffDays(e.date, k));
            if (dd <= win && dd < bd) { bd = dd; best = e; }
          });
          if (best) used[best.ln] = 1;
          out.push({ r: r, date: k, match: best, status: best ? 'posted' : k <= today ? 'due' : 'upcoming' });
        });
      });
      return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.r.ln - b.r.ln; });
    }
    function recurringLine(r, date, opts) {
      return formatLine({ date: date, kind: r.kind, payee: r.payee, u: r.u, cat: r.cat, tags: r.tags, acct: r.explicitAcct ? r.acct : '', to: r.to, note: r.note }, opts);
    }

    // ---- search ---------------------------------------------------------------------------------------
    // f: { q, month, cat ('' any, '-' uncategorized), acct } → entries, newest first.
    // Query words must all match: #tag, @account, >100 / <50 (size of the amount), else text.
    function filterEntries(L, f) {
      f = f || {};
      var toks = String(f.q || '').toLowerCase().split(/\s+/).filter(Boolean);
      return L.entries.filter(function (e) {
        if (f.month && e.date.slice(0, 7) !== f.month) return false;
        if (f.cat === '-' ? !!e.cat || e.kind === 'transfer' : f.cat && !tagMatch(e, f.cat)) return false;
        if (f.acct && e.acct !== f.acct && e.to !== f.acct) return false;
        var hay = null;
        for (var i = 0; i < toks.length; i++) {
          var t = toks[i], m;
          if (t.charAt(0) === '#' && t.length > 1) {
            var tg = t.slice(1), ok = false;
            for (var j = 0; j < e.tags.length; j++) if (e.tags[j].indexOf(tg) === 0) ok = true;
            if (!ok) return false;
          } else if (t.charAt(0) === '@' && t.length > 1) {
            var a = t.slice(1);
            if (e.acct.indexOf(a) !== 0 && (e.to || '').indexOf(a) !== 0) return false;
          } else if ((m = /^([<>]=?)(\d[\d,.]*)$/.exec(t))) {
            var lim = parseAmount(m[2]), v = Math.abs(e.u);
            if (!lim) return false;
            if (m[1] === '>' ? !(v > lim.u) : m[1] === '>=' ? !(v >= lim.u) : m[1] === '<' ? !(v < lim.u) : !(v <= lim.u)) return false;
          } else {
            if (hay == null) {
              hay = [e.date, e.payee, e.note, e.tags.map(function (x) { return '#' + x; }).join(' '), '@' + e.acct, e.to ? '@' + e.to : '',
                fmtNum(e.u, 2, false), fmtNum(e.u, 2, true), e.kind === 'transfer' ? 'transfer' : ''].join(' ').toLowerCase();
            }
            if (hay.indexOf(t) < 0) return false;
          }
        }
        return true;
      }).sort(byDateDesc);
    }

    // ---- suggestions -------------------------------------------------------------------------------------
    // Past payees → their usual category / account / amount (for the add form and CSV import).
    function payeeIndex(L) {
      var idx = { k3: {}, k2: {}, k1: {}, names: [] }, seen = {}, cnt = {};
      L.entries.forEach(function (e) {
        if (e.kind !== 'entry' || e.open) return;
        var w = payeeWords(e.payee);
        if (!w.length) return;
        [['k3', w.slice(0, 3).join(' ')], ['k2', w.slice(0, 2).join(' ')], ['k1', w[0].length >= 4 ? w[0] : '']].forEach(function (p) {
          if (!p[1]) return;
          var o = idx[p[0]][p[1]] || (idx[p[0]][p[1]] = { cats: {}, accts: {}, last: null, n: 0 });
          o.n++;
          if (e.cat) o.cats[e.cat] = (o.cats[e.cat] || 0) + 1;
          if (e.explicitAcct) o.accts[e.acct] = (o.accts[e.acct] || 0) + 1;
          if (!o.last || e.date >= o.last.date) o.last = e;
        });
        var nm = e.payee.toLowerCase();
        cnt[nm] = (cnt[nm] || 0) + 1;
        if (!seen[nm] || e.date >= seen[nm].date) seen[nm] = e;
      });
      idx.names = Object.keys(seen).sort(function (a, b) { return cnt[b] - cnt[a] || (a < b ? -1 : 1); }).map(function (k) { return seen[k].payee; });
      return idx;
    }
    function top(o) {
      var best = '', bn = 0;
      Object.keys(o).forEach(function (k) { if (o[k] > bn) { bn = o[k]; best = k; } });
      return best;
    }
    function suggest(idx, payee) {
      var w = payeeWords(payee);
      if (!w.length) return null;
      var o = idx.k3[w.slice(0, 3).join(' ')] || (w.length >= 2 && idx.k2[w.slice(0, 2).join(' ')]) || (w[0].length >= 4 && idx.k1[w[0]]) || null;
      if (!o) return null;
      return { cat: top(o.cats), acct: top(o.accts), u: o.last ? o.last.u : 0, payee: o.last ? o.last.payee : '' };
    }

    // ---- CSV import ----------------------------------------------------------------------------------------
    function countOutside(line, d) {
      var q = false, n = 0;
      for (var i = 0; i < line.length; i++) {
        var c = line.charAt(i);
        if (c === '"') q = !q;
        else if (c === d && !q) n++;
      }
      return n;
    }
    function detectDelim(text) {
      var lines = String(text).split(/\r?\n/).filter(function (l) { return /\S/.test(l); }).slice(0, 12), best = ',', bestScore = -1;
      [',', ';', '\t', '|'].forEach(function (d) {
        var counts = lines.map(function (l) { return countOutside(l, d); }), freq = {}, mode = 0, mf = 0;
        counts.forEach(function (c) { freq[c] = (freq[c] || 0) + 1; if (c && (freq[c] > mf || (freq[c] === mf && c > mode))) { mf = freq[c]; mode = c; } });
        if (!mode) return;
        var score = mf * 10 + Math.min(mode, 9);
        if (score > bestScore) { bestScore = score; best = d; }
      });
      return best;
    }
    // RFC 4180-ish: quoted fields, "" escapes, CRLF / LF, a BOM; blank rows dropped.
    function parseCSV(text, delim) {
      text = String(text == null ? '' : text).replace(/^\uFEFF/, '');
      var d = delim || detectDelim(text), rows = [], row = [], f = '', q = false, n = text.length;
      for (var i = 0; i < n; i++) {
        var c = text.charAt(i);
        if (q) {
          if (c === '"') { if (text.charAt(i + 1) === '"') { f += '"'; i++; } else q = false; }
          else f += c;
        } else if (c === '"' && !/\S/.test(f)) { q = true; f = ''; }
        else if (c === d) { row.push(f); f = ''; }
        else if (c === '\n' || c === '\r') {
          if (c === '\r' && text.charAt(i + 1) === '\n') i++;
          row.push(f); rows.push(row); row = []; f = '';
        } else f += c;
      }
      if (f !== '' || row.length) { row.push(f); rows.push(row); }
      rows = rows.map(function (r) { return r.map(function (x) { return x.trim(); }); })
        .filter(function (r) { return r.some(function (x) { return x !== ''; }); });
      return { rows: rows, delim: d };
    }
    function parseCsvDate(s, fmt, ctxYear) {
      s = String(s == null ? '' : s).trim().replace(/^"|"$/g, '');
      s = s.replace(/[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\s*(?:[AaPp][Mm])?\s*(?:Z|[+-]\d{2}:?\d{2})?$/, '').trim();
      var m;
      if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s))) return mkKey(+m[1], +m[2], +m[3]);
      if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return mkKey(+m[1], +m[2], +m[3]);
      if ((m = /^(\d{1,2})([\/.\-])(\d{1,2})\2(\d{2}|\d{4})$/.exec(s))) {
        var a = +m[1], b = +m[3], y = y2(m[4]);
        if (fmt === 'ymd') fmt = m[2] === '.' ? 'dmy' : 'mdy';
        return fmt === 'dmy' ? mkKey(y, b, a) : mkKey(y, a, b);
      }
      var r = parseDateAt(s, { year: ctxYear || new Date().getFullYear(), dmy: fmt === 'dmy' });
      return r && r.key && r.len === s.length ? r.key : null;
    }
    function detectDateFormat(values, dmyDefault) {
      var ymd = 0, n = 0, dm = false, md = false, dotted = 0;
      values.forEach(function (v) {
        v = String(v == null ? '' : v).trim();
        if (/^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}/.test(v) || /^\d{8}$/.test(v)) { ymd++; n++; return; }
        var m = /^(\d{1,2})([\/.\-])(\d{1,2})\2(\d{2,4})/.exec(v);
        if (!m) return;
        n++;
        if (+m[1] > 12) dm = true;
        if (+m[3] > 12) md = true;
        if (m[2] === '.') dotted++;
      });
      if (ymd && ymd >= n / 2) return 'ymd';
      if (dm && !md) return 'dmy';
      if (md && !dm) return 'mdy';
      if (dotted) return 'dmy';
      return dmyDefault ? 'dmy' : 'mdy';
    }
    // Column guesses from a header row (if any) and the values.
    function guessMapping(rows, hasHeader, sym) {
      var head = hasHeader && rows[0] ? rows[0].map(function (h) { return String(h).toLowerCase(); }) : [];
      var body = hasHeader ? rows.slice(1) : rows, ncol = 0, taken = {};
      rows.forEach(function (r) { ncol = Math.max(ncol, r.length); });
      var map = { date: -1, desc: -1, amount: -1, debit: -1, credit: -1, cat: -1, mode: 'amount' };
      function find(re, not) {
        for (var i = 0; i < head.length; i++) if (!taken[i] && re.test(head[i]) && !(not && not.test(head[i]))) { taken[i] = 1; return i; }
        return -1;
      }
      if (head.length) {
        map.date = find(/^(?:transaction |trans\.? |booking |value )?date$/);
        if (map.date < 0) map.date = find(/date/);
        map.amount = find(/amount|value|sum|betrag|montant|importe/, /balance|saldo|date|debit|credit|withdraw|deposit/);
        map.debit = find(/debit|withdraw|paid out|money out|outflow|charge|spent|spending/);
        map.credit = find(/credit|deposit|paid in|money in|inflow|received|income/);
        map.cat = find(/category|kategorie|categor/);
        map.desc = find(/description|payee|merchant|narrative|particulars|details/);
        if (map.desc < 0) map.desc = find(/memo|name|counterparty|beneficiary/);
        if (map.desc < 0) map.desc = find(/reference|transaction|text/, /type|date|id$|number|no\.?$/);
      }
      var sample = body.slice(0, 40);
      function share(col, test) {
        var ok = 0, n = 0;
        sample.forEach(function (r) { var v = r[col]; if (v == null || v === '') return; n++; if (test(v)) ok++; });
        return n ? ok / n : 0;
      }
      var c;
      if (map.date < 0) for (c = 0; c < ncol; c++) if (!taken[c] && share(c, function (v) { return !!parseCsvDate(v, 'mdy') || !!parseCsvDate(v, 'dmy'); }) >= 0.6) { map.date = c; taken[c] = 1; break; }
      if (map.amount < 0 && map.debit < 0 && map.credit < 0) {
        for (c = 0; c < ncol; c++) {
          if (taken[c] || (head[c] && /balance|saldo/.test(head[c]))) continue;
          if (share(c, function (v) { return !!parseAmount(v, sym); }) >= 0.6) { map.amount = c; taken[c] = 1; break; }
        }
      }
      if (map.desc < 0) {
        var bestLen = -1;
        for (c = 0; c < ncol; c++) {
          if (taken[c]) continue;
          var tot = 0;
          sample.forEach(function (r) { var v = r[c] || ''; if (!parseAmount(v, sym)) tot += v.length; });
          if (tot > bestLen) { bestLen = tot; map.desc = c; }
        }
        if (map.desc >= 0) taken[map.desc] = 1;
      }
      map.mode = map.amount >= 0 || (map.debit < 0 && map.credit < 0) ? 'amount' : 'split';
      return map;
    }
    // Bank descriptions → payees: control chars and card / reference numbers out, ALL CAPS → Title Case.
    function tidyPayee(s) {
      var t = cleanPayee(String(s == null ? '' : s).replace(/(^|\s)#\d+(?=\s|$)/g, '$1')).split(' ').filter(function (w) { return !/^(?:(?:#|x|\*|no\.?|ref:?|id:?)?\d{4,}|#\d+)$/i.test(w) && !/^\*+\d+$/.test(w); }).join(' ');
      if (!/[a-z]/.test(t) && /[A-Z].*[A-Z].*[A-Z]/.test(t)) {
        t = t.toLowerCase().replace(/(^|[\s\-\/&(])([a-z\u00E0-\u00FF])/g, function (x, a, b) { return a + b.toUpperCase(); });
      }
      return t.slice(0, 80);
    }
    // What each existing line does to each account: [{ d, u, a }] (transfers count twice).
    function effects(L) {
      var out = [];
      L.entries.forEach(function (e) {
        if (e.kind === 'transfer') { out.push({ d: e.date, u: -e.u, a: e.acct }); out.push({ d: e.date, u: e.u, a: e.to }); }
        else out.push({ d: e.date, u: e.u, a: e.acct });
      });
      return out;
    }
    // Marks items already in the ledger: same account and amount, same day first,
    // then up to 3 days apart (posting dates drift). Each existing line matches once,
    // so two real $4.50 coffees on one day stay two.
    function dedupe(items, L) {
      var pool = {};
      effects(L).forEach(function (t) { (pool[t.a + '|' + t.u] || (pool[t.a + '|' + t.u] = [])).push({ d: t.d, used: false }); });
      [0, 3].forEach(function (tol) {
        items.forEach(function (it) {
          if (it.status !== 'new') return;
          var list = pool[it.acctEff + '|' + it.u], best = null, bd = 99;
          if (!list) return;
          list.forEach(function (x) {
            if (x.used) return;
            var dd = Math.abs(diffDays(x.d, it.date));
            if (dd <= tol && dd < bd) { bd = dd; best = x; }
          });
          if (best) {
            best.used = true; it.status = 'dup'; it.on = false;
            it.msg = bd ? 'Already in the ledger (' + bd + ' day' + (bd > 1 ? 's' : '') + ' apart)' : 'Already in the ledger';
          }
        });
      });
      return items;
    }
    // cfg: { header, date, desc, amount, debit, credit, cat, mode, fmt, flip, acct }
    // opts: { sym, dec, acct (default account), today } → [{ i, date, payee, u, cat, auto, acct, line, status, msg, on }]
    function buildImport(rows, cfg, L, opts) {
      opts = opts || {};
      var body = cfg.header ? rows.slice(1) : rows, idx = payeeIndex(L), acct = slug(cfg.acct), defAcct = slug(opts.acct) || L.defAcct || 'checking';
      var year = +(opts.today || localKey()).slice(0, 4);
      var items = body.map(function (r, i) {
        var it = { i: i, date: '', payee: '', u: 0, cat: '', auto: false, acct: acct, acctEff: acct || defAcct, line: '', status: 'new', msg: '', on: true };
        function bad(msg) { it.status = 'bad'; it.msg = msg; it.on = false; return it; }
        var ds = cfg.date >= 0 ? r[cfg.date] : '';
        if (!ds) return bad('No date');
        it.date = parseCsvDate(ds, cfg.fmt, year) || '';
        if (!it.date) return bad('Unreadable date \u201C' + ds + '\u201D');
        if (cfg.mode === 'split') {
          var dv = cfg.debit >= 0 ? r[cfg.debit] : '', cv = cfg.credit >= 0 ? r[cfg.credit] : '';
          var da = dv ? parseAmount(dv, opts.sym) : null, ca = cv ? parseAmount(cv, opts.sym) : null;
          if ((dv && !da) || (cv && !ca)) return bad('Unreadable amount \u201C' + (dv && !da ? dv : cv) + '\u201D');
          if (!da && !ca) return bad('No amount');
          it.u = (ca ? Math.abs(ca.u) : 0) - (da ? Math.abs(da.u) : 0);
        } else {
          var av = cfg.amount >= 0 ? r[cfg.amount] : '', aa = av ? parseAmount(av, opts.sym) : null;
          if (!av) return bad('No amount');
          if (!aa) return bad('Unreadable amount \u201C' + av + '\u201D');
          it.u = aa.u;
        }
        if (cfg.flip) it.u = -it.u;
        it.payee = tidyPayee(cfg.desc >= 0 ? r[cfg.desc] : '');
        var cv2 = cfg.cat >= 0 ? slug(r[cfg.cat]) : '';
        if (cv2) it.cat = cv2;
        else { var s = suggest(idx, it.payee); if (s && s.cat) { it.cat = s.cat; it.auto = true; } }
        it.line = formatLine({ date: it.date, kind: 'entry', payee: it.payee, u: it.u, cat: it.cat, acct: acct }, opts);
        return it;
      });
      dedupe(items, L);
      return items;
    }
    // The chosen items as lines, oldest first.
    function importLines(items) {
      return items.filter(function (it) { return it.on && it.status !== 'bad'; })
        .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i; })
        .map(function (it) { return it.line; });
    }

    // ---- month summary (Markdown) ----------------------------------------------------------------------
    function mdCell(s) { return String(s).replace(/\|/g, '\\|'); }
    function summaryMd(L, mk, S, today) {
      var st = monthStats(L, mk), o = { ascii: true };
      var ref = today && today.slice(0, 7) === mk ? today : monthLast(mk);
      var bud = {};
      budgetStatus(L, ref, today).forEach(function (b) { if (b.per === 'month') bud[b.cat] = b; });
      var out = ['**Ledger \u2014 ' + monthLabel(mk) + '**', '',
        '| | Amount |', '|---|--:|',
        '| Income | ' + fmtMoney(st.income, S, o) + ' |',
        '| Spent | ' + fmtMoney(st.spend, S, o) + ' |',
        '| **Net** | **' + fmtMoney(st.net, S, { ascii: true, plus: true }) + '** |'];
      var cats = st.cats.filter(function (c) { return c.spend > 0; });
      if (cats.length) {
        out.push('', '| Category | Spent | Budget | Used |', '|---|--:|--:|--:|');
        cats.forEach(function (c) {
          var b = c.cat ? bud[c.cat] : null;
          out.push('| ' + mdCell(c.cat ? '#' + c.cat : 'Uncategorized') + ' | ' + fmtMoney(c.spend, S, o) + ' | ' +
            (b ? fmtMoney(b.budget, S, o) : '\u2013') + ' | ' + (b ? Math.round(b.ratio * 100) + '%' : '\u2013') + ' |');
        });
        if (bud['*']) out.push('| **All spending** | ' + fmtMoney(st.spend, S, o) + ' | ' + fmtMoney(bud['*'].budget, S, o) + ' | ' + Math.round(bud['*'].ratio * 100) + '% |');
      }
      return out.join('\n');
    }
    // Where a block lands in the note: on the cursor's line when it is blank,
    // else after it, with a blank line on either side. → { from, to, insert, cursor }
    function insertPlan(lineText, lineFrom, lineTo, prevText, nextText, block) {
      var blank = function (s) { return s != null && !/\S/.test(s); };
      if (blank(lineText)) {
        var pre = prevText != null && !blank(prevText) ? '\n' : '';
        var post = nextText != null && !blank(nextText) ? '\n' : '';
        return { from: lineFrom, to: lineTo, insert: pre + block + post, cursor: pre.length + block.length };
      }
      var tail = nextText != null && !blank(nextText) ? '\n' : '';
      return { from: lineTo, to: lineTo, insert: '\n\n' + block + tail, cursor: 2 + block.length };
    }

    // ---- settings --------------------------------------------------------------------------------------
    function cleanSym(s, def) {
      if (s == null) return def;
      return String(s).replace(/[\u0000-\u001f\u007f\s;#@~]+/g, '').replace(/\d/g, '').slice(0, 4);
    }
    function normSettings(o) {
      o = isObj(o) ? o : {};
      return {
        v: 1, room: normRoom(o.room) || 'ledger', sym: cleanSym(o.sym, '$'), pos: o.pos === 'post' ? 'post' : 'pre',
        dec: clampInt(o.dec, 0, 3, 2), acct: slug(o.acct) || 'checking', dmy: o.dmy === true, u: clampInt(o.u, 0, 1e13, 0),
      };
    }
    function parseOpts(S, today) { return { today: today, dmy: S.dmy, sym: S.sym, acct: S.acct, dec: S.dec }; }

    // A new note's starting text (comments only, so it adds nothing to the numbers).
    var STARTER = [
      '# Ledger',
      '; One line per transaction: date, payee, amount, #category, @account \u2014 money in is positive, money out negative.',
      ';   2026-12-08  Groceries at the market  -54.20  #food  @checking',
      ';   2026-12-08  @checking > @savings  200        (a transfer)',
      ';   ~monthly Rent -1400 #housing @checking       (a recurring template)',
      ';   budget #food 600/month                        (an envelope)',
      '; Lines starting with ; are notes. Open the Ledger widget\u2019s help (?) for the full format.',
      '',
    ].join('\n');

    return {
      SCALE: SCALE, MON: MON, MONTHS: MONTHS, STARTER: STARTER, CHIP_COLORS: CHIP_COLORS,
      isKey: isKey, isMonth: isMonth, addDays: addDays, diffDays: diffDays, dow: dow, localKey: localKey, monthOf: monthOf,
      addMonths: addMonths, monthFirst: monthFirst, monthLast: monthLast, monthLabel: monthLabel, fmtDate: fmtDate,
      parseDateAt: parseDateAt, parseAmount: parseAmount, parseNum: parseNum,
      fmtNum: fmtNum, fmtMoney: fmtMoney, fmtPlain: fmtPlain, fmtAxis: fmtAxis, niceTicks: niceTicks,
      slug: slug, cleanPayee: cleanPayee, normRoom: normRoom, payeeKey: payeeKey, chipColor: chipColor,
      parseLine: parseLine, parseLedger: parseLedger,
      formatLine: formatLine, recurringWord: recurringWord, appendLines: appendLines, replaceLine: replaceLine, rewriteEntry: rewriteEntry,
      isFlow: isFlow, balances: balances, monthStats: monthStats, catTotals: catTotals, series: series, catSeries: catSeries,
      periodRange: periodRange, budgetStatus: budgetStatus,
      occurrences: occurrences, recurringStatus: recurringStatus, recurringLine: recurringLine,
      filterEntries: filterEntries, payeeIndex: payeeIndex, suggest: suggest,
      detectDelim: detectDelim, parseCSV: parseCSV, parseCsvDate: parseCsvDate, detectDateFormat: detectDateFormat,
      guessMapping: guessMapping, tidyPayee: tidyPayee, dedupe: dedupe, buildImport: buildImport, importLines: importLines,
      summaryMd: summaryMd, insertPlan: insertPlan, normSettings: normSettings, parseOpts: parseOpts,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('ledger.css');

  var M = Model;
  var PANEL_ID = 'ledger-panel';
  var TITLE = '📒 Ledger';
  var UI_KEY = 'cade-ledger-ui';
  var VIEWS = [['overview', 'Overview'], ['charts', 'Charts'], ['cats', 'Categories'], ['lines', 'Lines']];
  var FORM_SHEETS = { add: 1, edit: 1, import: 1, settings: 1 };
  var MAX_FILE = 5 * 1024 * 1024;

  var S = M.normSettings(null);
  var blob = null;
  var R = { text: null, status: 'idle', room: '', seq: 0 };
  var L = null, IDX = null, BYLN = {};
  var P = null;
  var offRooms = null, offWatch = null, measureCtx = null;

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2000); } catch (e) {} }
  function today() { return M.localKey(new Date()); }
  function curMonth() { return M.monthOf(today()); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : ws || w + 's'); }
  function money(u, o) { return M.fmtMoney(u, S, o); }
  function api() { return Cade.roomsApi || null; }
  function q(sel) { return P ? P.main.querySelector(sel) : null; }
  function catName(c) { return c === '*' ? 'All spending' : c ? '#' + c : 'Uncategorized'; }
  function chip(c) { return '<span class="lg-chip c-' + (c === '*' ? 'neutral' : M.chipColor(c)) + '">' + esc(catName(c)) + '</span>'; }
  function micro(t) { return '<span class="lg-micro">' + t + '</span>'; }
  function sec(title, aside) { return '<div class="lg-sec"><span>' + title + '</span>' + (aside ? '<small>' + aside + '</small>' : '') + '</div>'; }
  function noteQuoted() { return '“' + esc(R.room || S.room) + '”'; }
  function byDateDesc(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.ln - a.ln; }

  function loadUi() {
    var o = null;
    try { o = JSON.parse(Cade.store.get(UI_KEY) || 'null'); } catch (e) {}
    o = o && typeof o === 'object' ? o : {};
    var ok = VIEWS.some(function (v) { return v[0] === o.view; });
    return { view: ok ? o.view : 'overview', tbl: o.tbl === true, catAll: o.catAll === true };
  }
  function saveUi() {
    if (!P) return;
    try { Cade.store.set(UI_KEY, JSON.stringify({ view: P.view, tbl: P.tbl, catAll: P.catAll })); } catch (e) {}
  }

  // ---- settings (synced) -----------------------------------------------------------------
  function loadSettings() {
    if (!blob) {
      try { blob = Cade.syncedBlob('ledger', { onChange: onRemoteSettings }); } catch (e) { blob = null; }
    }
    try { S = M.normSettings(blob ? blob.get() : null); } catch (e) { S = M.normSettings(null); }
  }
  function saveSettings(patch) {
    var next = {}, k;
    for (k in S) next[k] = S[k];
    for (k in patch) next[k] = patch[k];
    next.u = Date.now();
    next = M.normSettings(next);
    var roomChanged = next.room !== S.room, parseChanged = next.dmy !== S.dmy || next.acct !== S.acct || next.sym !== S.sym;
    S = next;
    try { if (blob) blob.set(S); } catch (e) {}
    if (!P) return;
    if (roomChanged) openRoom();
    else if (parseChanged) reparse();
  }
  function onRemoteSettings(d) {
    var prev = S;
    S = M.normSettings(d);
    if (!P) return;
    if (S.room !== prev.room) openRoom();
    else { reparse(); refreshSoon(); }
  }

  // ---- the note ------------------------------------------------------------------------------
  function roomExists(n) {
    var a = api();
    try { return a.list().indexOf(n) >= 0 || a.activeRoom() === n; } catch (e) { return false; }
  }
  function openRoom() {
    var a = api();
    if (offWatch) { try { offWatch(); } catch (e) {} offWatch = null; }
    R.room = S.room; R.text = null; L = null; IDX = null; BYLN = {};
    if (!a || typeof a.read !== 'function') { R.status = 'noapi'; render(); return; }
    R.status = 'loading';
    try { if (typeof a.watch === 'function') offWatch = a.watch([R.room]); } catch (e) {}
    var seq = ++R.seq, room = R.room;
    Promise.resolve(a.read(room)).then(function (t) {
      if (seq !== R.seq || !P) return;
      if (t == null) { R.status = roomExists(room) ? 'unavailable' : 'missing'; L = null; }
      else setText(t);
      render();
    }, function () {
      if (seq !== R.seq || !P) return;
      R.status = 'unavailable';
      render();
    });
    render();
  }
  function setText(t) { R.text = String(t); R.status = 'ok'; reparse(); }
  function reparse() {
    IDX = null; BYLN = {};
    if (R.text == null) { L = null; return; }
    L = M.parseLedger(R.text, M.parseOpts(S, today()));
    L.entries.forEach(function (e) { BYLN[e.ln] = e; });
  }
  function idx() { return IDX || (IDX = M.payeeIndex(L || M.parseLedger('', M.parseOpts(S, today())))); }
  function onRoomChange(name, text, info) {
    if (!P) return;
    info = info || {};
    if (info.kind === 'rename' && info.from === R.room) { saveSettings({ room: name }); toast('The ledger note is now “' + name + '”'); return; }
    if (name !== R.room) return;
    if (info.kind === 'delete') { R.text = null; L = null; R.status = 'missing'; refreshSoon(); return; }
    if (text == null || text === R.text) return;
    setText(text);
    refreshSoon();
  }
  function writeErr(err) {
    var code = err && err.code;
    return code === 'conflict' ? 'The note changed on the same lines meanwhile — reloaded, please try again'
      : code === 'read-only' ? 'Read-only mode is on — the note can’t be changed'
      : code === 'locked' ? 'That note is locked — unlock it first'
      : code === 'offline' ? 'That note can’t be changed while offline'
      : code === 'busy' ? 'The note is syncing — try again in a moment'
      : code === 'invalid' ? 'That isn’t a valid note name'
      : (err && err.message) || 'Couldn’t save the note';
  }
  // Every change goes through roomsApi.write with the text we last saw as `base`,
  // so edits made elsewhere meanwhile are merged rather than overwritten.
  function writeText(next, okMsg) {
    var a = api();
    if (!a || typeof a.write !== 'function') { toast('Notes can’t be changed from here', 'error'); return Promise.reject(new Error('no api')); }
    var opts = { reason: 'ledger', create: true };
    if (R.text != null) opts.base = R.text;
    return Promise.resolve(a.write(R.room, next, opts)).then(function (res) {
      setText(res && typeof res.text === 'string' ? res.text : next);
      if (okMsg) toast(okMsg + (res && res.merged ? ' — merged with other edits' : ''), 'success', 1800);
      refreshSoon();
      return res;
    }, function (err) {
      toast(writeErr(err), 'error', 3200);
      if (err && err.code === 'conflict' && typeof err.current === 'string') { setText(err.current); refreshSoon(); }
      throw err;
    });
  }
  function canWrite() {
    if (R.status === 'ok' || R.status === 'missing') return true;
    toast(R.status === 'loading' ? 'Still reading the note — one moment' : noteQuoted().replace(/&[^;]+;/g, '') + ' can’t be read right now', 'error', 2600);
    return false;
  }
  function addLines(lines, msg) {
    if (!canWrite()) return Promise.reject(new Error('not ready'));
    var created = R.text == null;
    return writeText(M.appendLines(created ? M.STARTER : R.text, lines), created ? msg + ' — created “' + R.room + '”' : msg);
  }
  function rewrite(e, line, msg) {
    if (R.text == null) return Promise.reject(new Error('no text'));
    var next = M.replaceLine(R.text, e.ln, e.raw, line);
    if (next == null) { toast('That line was changed in the note meanwhile', 'error', 2600); refreshSoon(true); return Promise.reject(new Error('gone')); }
    return writeText(next, msg);
  }
  function createNote() {
    if (!canWrite()) return;
    writeText(R.text == null ? M.STARTER : R.text, 'Created “' + R.room + '”').catch(function () {});
  }

  // ---- editor helpers -----------------------------------------------------------------------
  // Show line `ln` (whose text was `raw`) in the editor, opening the note first.
  function gotoLine(ln, raw) {
    var a = api(), room = R.room;
    if (!a) return;
    var go = function () {
      var ed = Cade.editor;
      if (!ed) return;
      var doc = ed.state.doc, n = ln + 1, line = null;
      if (raw != null) {
        for (var d = 0; d < doc.lines && !line; d++) {
          if (n - d >= 1 && n - d <= doc.lines && doc.line(n - d).text === raw) line = doc.line(n - d);
          else if (n + d >= 1 && n + d <= doc.lines && doc.line(n + d).text === raw) line = doc.line(n + d);
        }
      }
      if (!line && n >= 1 && n <= doc.lines) line = doc.line(n);
      if (!line) return;
      var spec = { selection: { anchor: line.from, head: line.to } };
      try { spec.effects = Cade.CM.EditorView.scrollIntoView(line.from, { y: 'center' }); } catch (e) { spec.scrollIntoView = true; }
      ed.dispatch(spec);
      try { ed.focus(); } catch (e) {}
      // On a phone the panel covers the note: tuck it into the dock.
      if (P && window.innerWidth < 600 && Cade.minimizePanel) Cade.minimizePanel(P.el);
    };
    openNote().then(function (ok) { if (ok) setTimeout(go, 80); });
  }
  function openNote() {
    var a = api(), room = R.room;
    if (!a) return Promise.resolve(false);
    if (a.activeRoom() === room) return Promise.resolve(true);
    if (!roomExists(room)) { toast('There’s no note called “' + room + '” yet', 'error'); return Promise.resolve(false); }
    var p = Cade.focusRoom ? Cade.focusRoom(room) : a.switchRoom(room);
    return Promise.resolve(p).then(function (ok) {
      if (ok === false || a.activeRoom() !== room) { toast('Couldn’t open “' + room + '”', 'error'); return false; }
      return true;
    }, function () { toast('Couldn’t open “' + room + '”', 'error'); return false; });
  }
  function insertSummary() {
    var ed = Cade.editor;
    if (!ed || !L) return;
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    var text = M.summaryMd(L, P.month, S, today());
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? doc.line(line.number - 1).text : null, next = line.number < doc.lines ? doc.line(line.number + 1).text : null;
    var plan = M.insertPlan(line.text, line.from, line.to, prev, next, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.ledger' });
    var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    toast(M.monthLabel(P.month) + ' summary inserted' + (coarse ? '' : ' — Ctrl+Z to undo'), 'success', 2200);
  }

  // ---- rendering: shared bits -------------------------------------------------------------------
  function stat(label, value, cls) {
    return '<div class="lg-stat">' + micro(label) + '<b class="' + (cls || '') + '">' + esc(value) + '</b></div>';
  }
  function amtCls(e) { return e.kind === 'transfer' ? ' xfer' : e.u > 0 ? ' in' : ''; }
  function entryRow(e) {
    var t = e.kind === 'transfer', y = today().slice(0, 4);
    var meta = t ? '<span class="lg-acct">@' + esc(e.acct) + ' → @' + esc(e.to) + '</span>'
      : (e.cat ? chip(e.cat) : '') + '<span class="lg-acct">@' + esc(e.acct) + '</span>' + (e.open ? '<span class="lg-tag">opening</span>' : '');
    return '<button type="button" class="lg-row' + (e.date > today() ? ' future' : '') + '" data-act="edit" data-ln="' + e.ln + '">' +
      '<span class="lg-rdate">' + esc(M.fmtDate(e.date, y)) + '</span>' +
      '<span class="lg-rmain"><span class="lg-rpay">' + esc(t ? e.payee || 'Transfer' : e.payee || '—') + '</span>' +
      '<span class="lg-rmeta">' + meta + (e.note ? '<span class="lg-note">' + esc(e.note) + '</span>' : '') + '</span></span>' +
      '<span class="lg-ramt' + amtCls(e) + '">' + esc(t ? '⇄ ' + money(e.u) : money(e.u, { plus: true })) + '</span></button>';
  }
  function meter(b) {
    var pct = Math.min(100, b.ratio * 100), pace = Math.round(b.pace * 1000) / 10;
    return '<span class="lg-meter st-' + b.state + '" aria-hidden="true"><i style="width:' + pct.toFixed(1) + '%"></i>' +
      (b.pace > 0 && b.pace < 1 ? '<s style="left:' + pace + '%"></s>' : '') + '</span>';
  }
  function perWord(b, mk) {
    if (b.per === 'week') return b.from.slice(0, 7) === b.to.slice(0, 7) ? 'week of ' + M.fmtDate(b.from) : 'week of ' + M.fmtDate(b.from);
    if (b.per === 'year') return b.from.slice(0, 4);
    return mk === curMonth() ? 'this month' : M.monthLabel(b.from.slice(0, 7), true);
  }
  function budgetRow(b, mk) {
    var pct = isFinite(b.ratio) ? Math.round(b.ratio * 100) : 100;
    var left = b.left >= 0 ? money(b.left, { group: true }) + ' left' : money(-b.left) + ' over';
    var label = catName(b.cat) + ': ' + money(b.spent) + ' of ' + money(b.budget) + ' spent, ' + pct + '%, ' + left;
    return '<button type="button" class="lg-brow st-' + b.state + '" data-act="cat" data-cat="' + esc(b.cat === '*' ? '' : b.cat) + '"' + (b.cat === '*' ? ' data-all="1"' : '') + ' aria-label="' + esc(label) + '">' +
      '<span class="lg-btop">' + chip(b.cat) + '<span class="lg-bper">' + esc(perWord(b, mk)) + '</span>' +
      '<span class="lg-bval"><b>' + esc(money(b.spent)) + '</b> of ' + esc(money(b.budget)) + '</span></span>' +
      meter(b) +
      '<span class="lg-bfoot"><span class="lg-pct">' + (b.state === 'over' ? '▲ ' : '') + pct + '%</span><span class="lg-left">' + esc(left) + '</span></span></button>';
  }
  function noticeHtml() {
    if (!L || !L.errors.length) return '';
    return '<button type="button" class="lg-warn" data-act="errors"><span class="lg-warn-ic" aria-hidden="true">!</span>' +
      '<span>' + plural(L.errors.length, 'line needs', 'lines need') + ' attention</span><span class="lg-warn-go">Review ›</span></button>';
  }
  function monthBar(extra) {
    var cur = curMonth(), isCur = P.month === cur;
    return '<div class="lg-mbar">' +
      '<button type="button" class="lg-ib" data-act="mprev" aria-label="Previous month">‹</button>' +
      '<div class="lg-mname">' + micro(isCur ? 'This month' : P.month < cur ? 'Past month' : 'Ahead') + '<b>' + esc(M.monthLabel(P.month)) + '</b></div>' +
      '<button type="button" class="lg-ib" data-act="mnext" aria-label="Next month">›</button>' +
      (isCur ? '' : '<button type="button" class="lg-link" data-act="mtoday">Today</button>') +
      '<span class="lg-sp"></span>' + (extra || '') + '</div>';
  }
  // The 12 months a chart shows: ending this month while the chosen month is in
  // them (so picking a bar doesn't slide the window), else ending at the choice.
  function windowEnd() {
    var cur = curMonth();
    if (P.month > cur) return P.month;
    return M.addMonths(P.month, 11) >= cur ? cur : P.month;
  }

  function statusHtml() {
    var st = R.status;
    if (st === 'loading' || st === 'idle') return '<div class="lg-empty">Reading ' + noteQuoted() + '…</div>';
    if (st === 'noapi') return '<div class="lg-card lg-intro"><b>Notes aren’t available here</b><p>This version of the app can’t read notes for widgets yet. Reload to update.</p></div>';
    if (st === 'missing') {
      return '<div class="lg-card lg-intro"><b>No note called ' + noteQuoted() + ' yet</b>' +
        '<p>Your ledger is a plain note: one line per transaction, like</p>' +
        '<code class="lg-code">2026-12-08  Groceries  -54.20  #food  @checking</code>' +
        '<p>Create it now, or just add your first line and it’s created for you. A different note works too.</p>' +
        '<div class="lg-btns"><button type="button" class="lg-btn primary" data-act="create">Create the note</button>' +
        '<button type="button" class="lg-btn" data-act="settings">Use another note</button></div></div>';
    }
    return '<div class="lg-card lg-intro"><b>' + noteQuoted() + ' can’t be read right now</b>' +
      '<p>It isn’t on this device and the server can’t be reached, or the note is locked.</p>' +
      '<div class="lg-btns"><button type="button" class="lg-btn primary" data-act="retry">Try again</button>' +
      '<button type="button" class="lg-btn" data-act="open-note">Open the note</button></div></div>';
  }
  function introHtml() {
    return '<div class="lg-card lg-intro"><b>Your ledger is empty</b>' +
      '<p>Add a line with ＋, import a bank export, or type straight into ' + noteQuoted() + ' — for example:</p>' +
      '<code class="lg-code">2026-12-01  Opening balance  2500  @checking\n2026-12-08  Groceries  -54.20  #food\nbudget #food 600/month</code>' +
      '<div class="lg-btns"><button type="button" class="lg-btn primary" data-act="add">＋ Add a line</button>' +
      '<button type="button" class="lg-btn" data-act="import">Import CSV</button>' +
      '<button type="button" class="lg-btn" data-act="help">Format</button></div></div>';
  }

  // ---- views ------------------------------------------------------------------------------------
  function overviewHtml() {
    var t = today(), mk = P.month, h = noticeHtml();
    if (!L.entries.length && !L.budgets.length && !L.recurring.length) return h + introHtml();
    var st = M.monthStats(L, mk);
    h += monthBar();
    h += '<div class="lg-stats">' + stat('Income', money(st.income)) + stat('Spent', money(st.spend)) +
      stat('Net', money(st.net, { plus: true }), st.net > 0 ? 'pos' : st.net < 0 ? 'neg' : '') + '</div>';
    var bal = M.balances(L, t);
    if (bal.list.length) {
      h += sec('Accounts', 'as of today') + '<div class="lg-card lg-list">' + bal.list.map(function (a) {
        return '<button type="button" class="lg-arow" data-act="acct" data-acct="' + esc(a.name) + '"><span class="lg-aname">@' + esc(a.name) + '</span>' +
          (a.future ? '<small>+' + a.future + ' ahead</small>' : '') +
          '<span class="lg-amt' + (a.u < 0 ? ' neg' : '') + '">' + esc(money(a.u)) + '</span></button>';
      }).join('') + (bal.list.length > 1 ? '<div class="lg-arow total"><span class="lg-aname">Net worth</span><span class="lg-amt' + (bal.total < 0 ? ' neg' : '') + '">' + esc(money(bal.total)) + '</span></div>' : '') + '</div>';
    }
    var ref = mk === M.monthOf(t) ? t : mk < M.monthOf(t) ? M.monthLast(mk) : M.monthFirst(mk);
    var bs = M.budgetStatus(L, ref, t);
    if (bs.length) {
      var over = bs.filter(function (b) { return b.state === 'over'; }).length;
      h += sec('Budgets', over ? over + ' over' : '') + '<div class="lg-card lg-list">' + bs.map(function (b) { return budgetRow(b, mk); }).join('') + '</div>';
    }
    var rs = P.recList = M.recurringStatus(L, mk, t);
    if (rs.length) {
      var posted = rs.filter(function (x) { return x.status === 'posted'; }).length;
      h += sec('Recurring', posted + ' of ' + rs.length + ' posted') + '<div class="lg-card lg-list">' + rs.map(function (x, i) {
        var r = x.r, label = r.kind === 'transfer' ? (r.payee || '@' + r.acct + ' → @' + r.to) : r.payee || catName(r.cat);
        return '<div class="lg-rrow st-' + x.status + '">' +
          '<span class="lg-rdate">' + esc(M.fmtDate(x.date)) + '</span>' +
          '<button type="button" class="lg-rlab" data-act="goto" data-ln="' + r.ln + '" title="Show the template in the note">' + esc(label) +
          '<small>' + esc(M.recurringWord(r.every).slice(1)) + '</small></button>' +
          '<span class="lg-ramt' + amtCls(r) + '">' + esc(r.kind === 'transfer' ? money(r.u) : money(r.u, { plus: true })) + '</span>' +
          (x.status === 'posted' ? '<span class="lg-done" title="Posted">✓</span>'
            : '<button type="button" class="lg-post' + (x.status === 'due' ? ' due' : '') + '" data-act="post" data-i="' + i + '">Post</button>') +
          '</div>';
      }).join('') + '</div>';
    }
    var lines = L.entries.filter(function (e) { return e.date.slice(0, 7) === mk; }).sort(byDateDesc);
    h += sec(mk === curMonth() ? 'This month’s lines' : 'Lines in ' + M.MONTHS[+mk.slice(5, 7) - 1], plural(lines.length, 'line'));
    if (lines.length) {
      h += '<div class="lg-card lg-list">' + lines.slice(0, 6).map(entryRow).join('') + '</div>';
      if (lines.length > 6) h += '<button type="button" class="lg-more" data-act="lines-month">All ' + lines.length + ' lines ›</button>';
    } else h += '<div class="lg-none">Nothing in ' + esc(M.monthLabel(mk)) + ' yet.</div>';
    return h;
  }

  function chartsHtml() {
    var st = M.monthStats(L, P.month);
    return noticeHtml() + monthBar() +
      '<section class="lg-card lg-chcard"><div class="lg-chhead"><b>Spending by category</b>' + micro(esc(M.monthLabel(P.month, true))) + '</div>' +
      '<div class="lg-chart" data-chart="cats"></div></section>' +
      '<section class="lg-card lg-chcard"><div class="lg-chhead"><b>Income and spending</b>' + micro('12 months') + '</div>' +
      '<div class="lg-legend"><span class="lg-lg"><i class="lg-sw in"></i>Income <b>' + esc(money(st.income)) + '</b></span>' +
      '<span class="lg-lg"><i class="lg-sw out"></i>Spent <b>' + esc(money(st.spend)) + '</b></span>' +
      '<span class="lg-lg">Net <b class="' + (st.net > 0 ? 'pos' : st.net < 0 ? 'neg' : '') + '">' + esc(money(st.net, { plus: true })) + '</b></span>' +
      '<span class="lg-lgm">' + esc(M.monthLabel(P.month, true)) + '</span></div>' +
      '<div class="lg-chart" data-chart="months"></div>' +
      '<button type="button" class="lg-link small" data-act="tbl" aria-expanded="' + P.tbl + '">' + (P.tbl ? 'Hide table' : 'Show as a table') + '</button>' +
      (P.tbl ? monthsTable() : '') + '</section>' +
      '<p class="lg-hint">Tap a month to look at it; tap a category for its lines.</p>';
  }
  function monthsTable() {
    var rows = M.series(L, windowEnd(), 12).slice().reverse();
    return '<div class="lg-tblwrap"><table class="lg-tbl"><thead><tr><th>Month</th><th>Income</th><th>Spent</th><th>Net</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (r.m === P.month ? ' class="sel"' : '') + '><td>' + esc(M.monthLabel(r.m, true)) + '</td><td>' + (r.income ? esc(money(r.income)) : '–') + '</td><td>' +
          (r.spend ? esc(money(r.spend)) : '–') + '</td><td class="' + (r.net > 0 ? 'pos' : r.net < 0 ? 'neg' : '') + '">' + (r.net ? esc(money(r.net, { plus: true })) : '–') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function catsHtml() {
    var seg = '<div class="lg-seg sm" role="group" aria-label="Period">' +
      '<button type="button" data-act="catall" data-v="0" class="' + (P.catAll ? '' : 'on') + '" aria-pressed="' + !P.catAll + '">Month</button>' +
      '<button type="button" data-act="catall" data-v="1" class="' + (P.catAll ? 'on' : '') + '" aria-pressed="' + P.catAll + '">All time</button></div>';
    var h = noticeHtml() + (P.catAll ? '<div class="lg-mbar"><div class="lg-mname">' + micro('Period') + '<b>All time</b></div><span class="lg-sp"></span>' + seg + '</div>' : monthBar(seg));
    if (P.cat != null) return h + drillHtml();
    var cats = M.catTotals(L, P.catAll ? '' : P.month);
    var spend = cats.filter(function (c) { return c.spend > 0; }), inc = cats.filter(function (c) { return c.income > 0 && !(c.spend > 0); });
    var ref = P.month === curMonth() ? today() : M.monthLast(P.month), bud = {};
    if (!P.catAll) M.budgetStatus(L, ref, today()).forEach(function (b) { if (b.per === 'month') bud[b.cat] = b; });
    var row = function (c, inc2) {
      var b = !inc2 && c.cat ? bud[c.cat] : null;
      return '<button type="button" class="lg-crow" data-act="cat" data-cat="' + esc(c.cat) + '">' + chip(c.cat) +
        '<span class="lg-cn">' + plural(c.n, 'line') + '</span>' +
        '<span class="lg-amt' + (inc2 ? ' in' : '') + '">' + esc(inc2 ? money(c.income, { plus: true }) : money(c.spend)) + '</span>' +
        (b ? '<span class="lg-cbud">' + meter(b) + '<small>' + Math.round(b.ratio * 100) + '% of ' + esc(money(b.budget)) + '</small></span>' : '') + '</button>';
    };
    if (!spend.length && !inc.length) return h + '<div class="lg-none">No categorized lines ' + (P.catAll ? 'yet' : 'in ' + esc(M.monthLabel(P.month))) + '.</div>';
    if (spend.length) h += sec('Spending', esc(money(spend.reduce(function (s, c) { return s + c.spend; }, 0)))) + '<div class="lg-card lg-list">' + spend.map(function (c) { return row(c, false); }).join('') + '</div>';
    if (inc.length) h += sec('Income', esc(money(inc.reduce(function (s, c) { return s + c.income; }, 0)))) + '<div class="lg-card lg-list">' + inc.map(function (c) { return row(c, true); }).join('') + '</div>';
    return h;
  }
  function drillHtml() {
    var c = P.cat, all = P.catAllCat;
    var list = M.filterEntries(L, { cat: all ? '' : c || '-', month: P.catAll ? '' : P.month });
    if (all) list = list.filter(function (e) { return M.isFlow(e) && e.u < 0; });
    var ser = all ? M.series(L, windowEnd(), 12).map(function (s) { return { m: s.m, spend: s.spend }; }) : M.catSeries(L, c, windowEnd(), 12);
    var tot = 0, net = 0;
    list.forEach(function (e) { if (e.kind === 'entry') { net += e.u; if (e.u < 0) tot -= e.u; } });
    var spent = all || !c ? tot : Math.max(0, -net), avg = 0, nm = 0;
    ser.forEach(function (s) { if (s.m <= curMonth()) { avg += s.spend; nm++; } });
    avg = nm ? Math.round(avg / nm) : 0;
    var b = null, ref = P.month === curMonth() ? today() : M.monthLast(P.month);
    M.budgetStatus(L, ref, today()).forEach(function (x) { if (x.cat === (all ? '*' : c)) b = x; });
    var h = '<div class="lg-dhead"><button type="button" class="lg-back" data-act="cat-back" aria-label="All categories">‹</button>' + chip(all ? '*' : c) + '<span class="lg-sp"></span>' +
      (c && !all ? '<button type="button" class="lg-link" data-act="add-cat">＋ Add to ' + esc(catName(c)) + '</button>' : '') + '</div>';
    h += '<div class="lg-stats">' + stat(P.catAll ? 'Spent, all time' : 'Spent', money(spent)) +
      (b ? stat('Budget / ' + b.per, money(b.budget), '') : stat('Lines', String(list.length))) +
      stat('Avg / month', money(avg)) + '</div>';
    if (b && !P.catAll) h += '<div class="lg-card lg-list">' + budgetRow(b, P.month) + '</div>';
    h += '<section class="lg-card lg-chcard"><div class="lg-chhead"><b>Spending per month</b>' + micro('12 months') + '</div><div class="lg-chart" data-chart="cat"></div></section>';
    h += sec(P.catAll ? 'All lines' : 'Lines in ' + esc(M.monthLabel(P.month, true)), plural(list.length, 'line'));
    h += list.length ? '<div class="lg-card lg-list">' + list.slice(0, 200).map(entryRow).join('') + '</div>' : '<div class="lg-none">No lines.</div>';
    return h;
  }

  function linesHtml() {
    var months = {}, opts = '<option value="">All time</option>';
    L.entries.forEach(function (e) { months[e.date.slice(0, 7)] = 1; });
    if (P.fm) months[P.fm] = 1;
    Object.keys(months).sort().reverse().forEach(function (m) { opts += '<option value="' + m + '"' + (m === P.fm ? ' selected' : '') + '>' + esc(M.monthLabel(m)) + '</option>'; });
    var cats = '<option value="">Category</option><option value="-"' + (P.fc === '-' ? ' selected' : '') + '>Uncategorized</option>' +
      L.cats.slice().sort().map(function (c) { return '<option value="' + esc(c) + '"' + (c === P.fc ? ' selected' : '') + '>#' + esc(c) + '</option>'; }).join('');
    var accts = '<option value="">Account</option>' + L.accounts.map(function (a) { return '<option value="' + esc(a) + '"' + (a === P.fa ? ' selected' : '') + '>@' + esc(a) + '</option>'; }).join('');
    return noticeHtml() +
      '<div class="lg-search"><input type="search" class="lg-in" data-k="q" value="' + esc(P.q) + '" placeholder="Search payee, #category, @account, >100" aria-label="Search lines" autocomplete="off" spellcheck="false"></div>' +
      '<div class="lg-filters"><select class="lg-sel" data-k="fm" aria-label="Month">' + opts + '</select>' +
      '<select class="lg-sel" data-k="fc" aria-label="Category">' + cats + '</select>' +
      '<select class="lg-sel" data-k="fa" aria-label="Account">' + accts + '</select></div>' +
      '<div class="lg-res" aria-live="polite">' + linesRes() + '</div>';
  }
  function linesRes() {
    var list = M.filterEntries(L, { q: P.q, month: P.fm, cat: P.fc, acct: P.fa }), inn = 0, out = 0;
    list.forEach(function (e) { if (!M.isFlow(e)) return; if (e.u > 0) inn += e.u; else out -= e.u; });
    var filtered = P.q || P.fm || P.fc || P.fa;
    var h = '<div class="lg-sum"><span>' + plural(list.length, 'line') + '</span>' +
      (inn ? '<span>in <b>' + esc(money(inn)) + '</b></span>' : '') + (out ? '<span>out <b>' + esc(money(out)) + '</b></span>' : '') +
      (filtered ? '<button type="button" class="lg-link small" data-act="clear">Clear</button>' : '') + '</div>';
    if (!list.length) return h + '<div class="lg-none">' + (L.entries.length ? 'No lines match.' : 'No lines yet — add one with ＋.') + '</div>';
    h += '<div class="lg-card lg-list">' + list.slice(0, P.limit).map(entryRow).join('') + '</div>';
    if (list.length > P.limit) h += '<button type="button" class="lg-more" data-act="more">Show ' + Math.min(200, list.length - P.limit) + ' more</button>';
    return h;
  }
  function updateLines() {
    if (!L) { render(); return; }
    var el = q('.lg-res');
    if (el) el.innerHTML = linesRes();
  }

  function footHtml() {
    if (R.status !== 'ok') return '';
    var sec2 = P.view === 'lines' ? '<button type="button" class="lg-btn" data-act="import">Import CSV</button>'
      : '<button type="button" class="lg-btn" data-act="summary" title="Insert a Markdown table for ' + esc(M.monthLabel(P.month)) + ' at the cursor">Insert summary</button>';
    return '<div class="lg-foot">' + sec2 + '<span class="lg-sp"></span><button type="button" class="lg-btn primary" data-act="add">＋ Add line</button></div>';
  }
  function tabsHtml() {
    return '<div class="lg-tabs" role="tablist" aria-label="Ledger views">' + VIEWS.map(function (v) {
      var on = v[0] === P.view;
      return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? 'on' : '') + '" data-act="view" data-v="' + v[0] + '">' + v[1] + '</button>';
    }).join('') + '</div>';
  }
  function viewHtml() {
    if (R.status !== 'ok' || !L) return statusHtml();
    if (P.view === 'charts') return chartsHtml();
    if (P.view === 'cats') return catsHtml();
    if (P.view === 'lines') return linesHtml();
    return overviewHtml();
  }
  function viewKey() { return P.sheet ? 'sheet:' + P.sheet : P.view + ':' + (P.cat == null ? '' : P.cat) + ':' + P.month + ':' + (P.catAll ? 1 : 0); }

  // ---- sheets ------------------------------------------------------------------------------------
  function sheetHead(title, sub) {
    return '<div class="lg-shead"><button type="button" class="lg-back" data-act="close-sheet" aria-label="Back">‹</button>' +
      '<div class="lg-stitle"><b>' + title + '</b>' + (sub ? micro(sub) : '') + '</div></div>';
  }
  function sheetHtml() {
    if (P.sheet === 'add' || P.sheet === 'edit') return formHtml();
    if (P.sheet === 'import') return importHtml();
    if (P.sheet === 'settings') return settingsHtml();
    if (P.sheet === 'errors') return errorsHtml();
    return helpHtml();
  }

  // Add / edit form
  function blankForm() { return { mode: 'add', type: 'out', date: today(), amt: '', payee: '', cat: '', acct: '', to: '', note: '', catTouched: false, acctTouched: false }; }
  function formFromEntry(e) {
    return {
      mode: 'edit', ln: e.ln, raw: e.raw, entry: e, type: e.kind === 'transfer' ? 'xfer' : e.u > 0 ? 'in' : 'out',
      date: e.date, amt: M.fmtPlain(Math.abs(e.u), S.dec), payee: e.payee, cat: e.cat, acct: e.kind === 'transfer' || e.explicitAcct ? e.acct : '',
      to: e.to || '', note: e.note, catTouched: true, acctTouched: true,
    };
  }
  // A labeled input; `adorn` (a prefix like "@" or "−$") sits inside it, the text padded past it.
  function input(f, label, val, attrs, adorn) {
    var pad = adorn ? ' style="padding-left:' + Math.round(14 + 8.5 * adorn.replace(/<[^>]*>/g, '').length) + 'px"' : '';
    return '<label class="lg-f"><span class="lg-micro">' + label + '</span><span class="lg-inw">' + (adorn ? '<span class="lg-adorn" data-adorn="' + f + '">' + adorn + '</span>' : '') +
      '<input class="lg-in" data-f="' + f + '" value="' + esc(val) + '" autocomplete="off"' + pad + ' ' + (attrs || '') + '></span></label>';
  }
  // Inputs with a symbol inside (#, @, \u2212$) start their text just past it, whatever the font.
  function fitAdorns() {
    var a = P.main.querySelectorAll('.lg-adorn');
    for (var i = 0; i < a.length; i++) {
      var inp = a[i].nextElementSibling, w = a[i].offsetWidth;
      if (inp && w) inp.style.paddingLeft = Math.ceil(a[i].offsetLeft + w + 6) + 'px';
    }
  }
  function datalists() {
    var ix = L ? idx() : { names: [] }, accts = L ? L.accounts.slice() : [];
    if (accts.indexOf(S.acct) < 0) accts.unshift(S.acct);
    return '<datalist id="lg-dl-pay">' + ix.names.slice(0, 300).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
      '<datalist id="lg-dl-cat">' + (L ? L.cats : []).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      '<datalist id="lg-dl-acct">' + accts.map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist>';
  }
  function suggHtml() {
    var f = P.form, list = [], s = f.payee ? M.suggest(idx(), f.payee) : null;
    if (s && s.cat) list.push(s.cat);
    (L ? L.cats : []).forEach(function (c) { if (list.length < 7 && list.indexOf(c) < 0) list.push(c); });
    if (!list.length) return '';
    return list.map(function (c) {
      return '<button type="button" class="lg-schip c-' + M.chipColor(c) + (M.slug(f.cat) === c ? ' on' : '') + '" data-act="fcat" data-cat="' + esc(c) + '">#' + esc(c) + '</button>';
    }).join('');
  }
  function formHtml() {
    var f = P.form, edit = f.mode === 'edit', x = f.type === 'xfer', sym = esc(S.sym || '');
    var seg = [['out', 'Expense'], ['in', 'Income'], ['xfer', 'Transfer']].map(function (o) {
      return '<button type="button" role="radio" aria-checked="' + (f.type === o[0]) + '" class="' + (f.type === o[0] ? 'on t-' + o[0] : '') + '" data-act="ftype" data-v="' + o[0] + '">' + o[1] + '</button>';
    }).join('');
    var sign = x ? '' : f.type === 'in' ? '+' : '−';
    var h = sheetHead(edit ? 'Edit line' : 'Add a line', edit ? 'Line ' + (f.ln + 1) + ' of ' + esc(R.room) : 'to ' + esc(R.room)) +
      '<div class="lg-scroll lg-form">' +
      '<div class="lg-seg" role="radiogroup" aria-label="Kind">' + seg + '</div>' +
      '<div class="lg-frow">' + input('date', 'Date', f.date, 'type="date" required') +
      input('amt', 'Amount', f.amt, 'inputmode="decimal" placeholder="0.00" spellcheck="false" aria-label="Amount"', '<span data-sign>' + sign + '</span>' + sym) + '</div>' +
      input('payee', x ? 'Description (optional)' : 'Payee', f.payee, 'list="lg-dl-pay" placeholder="' + (x ? 'Move to savings' : 'Who or what') + '" autocapitalize="sentences"');
    if (x) {
      h += '<div class="lg-frow">' + input('acct', 'From', f.acct, 'list="lg-dl-acct" placeholder="' + esc(S.acct) + '" autocapitalize="off" spellcheck="false"', '@') +
        input('to', 'To', f.to, 'list="lg-dl-acct" placeholder="savings" autocapitalize="off" spellcheck="false"', '@') + '</div>';
    } else {
      h += input('cat', 'Category', f.cat, 'list="lg-dl-cat" placeholder="food" autocapitalize="off" spellcheck="false"', '#') +
        '<div class="lg-sugg" data-sugg>' + suggHtml() + '</div>' +
        input('acct', 'Account', f.acct, 'list="lg-dl-acct" placeholder="' + esc(S.acct) + ' (default)" autocapitalize="off" spellcheck="false"', '@');
    }
    h += input('note', 'Note', f.note, 'placeholder="Optional"') +
      '<div class="lg-preview">' + micro(edit ? 'Line becomes' : 'Line to add') + '<code data-preview></code></div>' +
      '<div class="lg-ferr" data-ferr role="alert"></div>' + datalists() + '</div>' +
      '<div class="lg-foot">' +
      (edit ? '<button type="button" class="lg-btn danger" data-act="delete">Delete</button><button type="button" class="lg-btn" data-act="goto" data-ln="' + f.ln + '">In note</button>' : '<button type="button" class="lg-btn" data-act="close-sheet">Cancel</button>') +
      '<span class="lg-sp"></span><button type="button" class="lg-btn primary" data-act="save">' + (edit ? 'Save' : 'Add line') + '</button></div>';
    return h;
  }
  function formFields() {
    var f = P.form;
    if (!M.isKey(f.date)) return { err: 'Pick a date' };
    var a = M.parseAmount(String(f.amt).replace(/\s+/g, ''), S.sym);
    if (!a || !a.u) return { err: f.amt ? 'That amount doesn’t look like a number' : 'Enter an amount' };
    var u = Math.abs(a.u), acct = String(f.acct).trim() ? M.slug(f.acct) : '';
    if (String(f.acct).trim() && !acct) return { err: 'An account name needs a letter' };
    if (f.type === 'xfer') {
      var from = acct || S.acct, to = M.slug(f.to);
      if (!to) return { err: 'Which account does the money go to?' };
      if (from === to) return { err: 'Pick two different accounts' };
      return { date: f.date, kind: 'transfer', payee: f.payee, u: u, acct: from, to: to, note: f.note };
    }
    var cat = String(f.cat).trim() ? M.slug(f.cat) : '';
    if (String(f.cat).trim() && !cat) return { err: 'A category needs a letter' };
    return { date: f.date, kind: 'entry', payee: f.payee, u: f.type === 'in' ? u : -u, cat: cat, acct: acct, note: f.note };
  }
  function formLine(fl) { return P.form.mode === 'edit' ? M.rewriteEntry(P.form.entry, fl, S) : M.formatLine(fl, S); }
  function updatePreview() {
    var pv = q('[data-preview]'), er = q('[data-ferr]');
    if (!pv) return;
    var fl = formFields();
    pv.textContent = fl.err ? '—' : formLine(fl);
    pv.classList.toggle('dim', !!fl.err);
    if (er && P.form.tried) er.textContent = fl.err || '';
  }
  function updateSugg() { var el = q('[data-sugg]'); if (el) el.innerHTML = suggHtml(); }
  function autofill() {
    var f = P.form;
    if (f.mode !== 'add' || f.type === 'xfer') return;
    var s = M.suggest(idx(), f.payee);
    if (!s) return;
    if (!f.catTouched && s.cat) { f.cat = s.cat; var ci = q('[data-f="cat"]'); if (ci) ci.value = s.cat; }
    if (!f.acctTouched && s.acct && s.acct !== S.acct) { f.acct = s.acct; var ai = q('[data-f="acct"]'); if (ai) ai.value = s.acct; }
  }
  function openForm(e, preset) {
    P.form = e ? formFromEntry(e) : blankForm();
    if (preset) for (var k in preset) P.form[k] = preset[k];
    P.delArm = 0;
    openSheet(e ? 'edit' : 'add');
    updatePreview();
    var fi = q(e ? '[data-f="payee"]' : '[data-f="amt"]');
    if (fi) try { fi.focus({ preventScroll: true }); } catch (x) { fi.focus(); }
  }
  function submitForm() {
    if (P.busy) return;
    var fl = formFields();
    P.form.tried = true;
    if (fl.err) { updatePreview(); var er = q('[data-ferr]'); if (er) er.textContent = fl.err; return; }
    var line = formLine(fl), edit = P.form.mode === 'edit';
    P.busy = true;
    var p = edit ? rewrite(P.form.entry, line, 'Line saved') : addLines([line], 'Line added');
    p.then(function () {
      if (!P) return;
      P.busy = false;
      if (!edit && fl.date.slice(0, 7) !== P.month) P.month = fl.date.slice(0, 7);
      closeSheet();
    }, function () { if (P) P.busy = false; });
  }
  function deleteEntry() {
    var btn = q('[data-act="delete"]');
    if (!P.delArm || Date.now() - P.delArm > 4000) {
      P.delArm = Date.now();
      if (btn) { btn.textContent = 'Delete — sure?'; btn.classList.add('armed'); }
      return;
    }
    P.delArm = 0;
    rewrite(P.form.entry, null, 'Line deleted').then(function () { if (P) closeSheet(); }, function () {});
  }

  // CSV import
  function importHtml() {
    var I = P.imp;
    var h = sheetHead('Import a bank export', 'CSV → ' + esc(R.room)) + '<div class="lg-scroll lg-form">';
    if (!I.rows) {
      h += '<p class="lg-p">Choose a CSV file from your bank (or paste it). You’ll map its columns, check a preview, and only new lines are added — ones already in the ledger are skipped.</p>' +
        '<label class="lg-file"><input type="file" data-i="file" accept=".csv,.tsv,.txt,text/csv,text/plain"><span class="lg-btn primary">Choose a CSV file…</span></label>' +
        '<label class="lg-f"><span class="lg-micro">Or paste it here</span><textarea class="lg-in lg-ta" data-i="paste" rows="6" spellcheck="false" placeholder="Date,Description,Amount&#10;12/01/2026,COFFEE BAR,-4.50"></textarea></label>' +
        '<div class="lg-btns"><button type="button" class="lg-btn" data-act="imp-read">Use pasted text</button></div>';
      return h + '</div>';
    }
    var c = I.cfg, ncol = 0, head = I.rows[0] || [];
    I.rows.forEach(function (r) { ncol = Math.max(ncol, r.length); });
    var colOpts = function (sel, none) {
      var o = none ? '<option value="-1">— none —</option>' : '';
      for (var i = 0; i < ncol; i++) {
        var nm = c.header && head[i] ? head[i] : 'Column ' + (i + 1) + (I.rows[c.header ? 1 : 0] && I.rows[c.header ? 1 : 0][i] ? ': ' + I.rows[c.header ? 1 : 0][i] : '');
        o += '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(nm.length > 40 ? nm.slice(0, 39) + '…' : nm) + '</option>';
      }
      return o;
    };
    var sel = function (k, label, none) { return '<label class="lg-f"><span class="lg-micro">' + label + '</span><select class="lg-sel" data-i="' + k + '">' + colOpts(c[k], none) + '</select></label>'; };
    var dl = { ymd: 'Year-month-day', mdy: 'Month/day/year', dmy: 'Day/month/year' };
    var body = c.header ? I.rows.length - 1 : I.rows.length;
    h += '<div class="lg-impsrc"><span>' + esc(I.name || 'Pasted text') + ' · ' + plural(body, 'row') + ' · ' + ({ ',': 'commas', ';': 'semicolons', '\t': 'tabs', '|': 'pipes' }[I.delim] || 'commas') + '</span>' +
      '<button type="button" class="lg-link small" data-act="imp-reset">Change</button></div>' +
      '<label class="lg-check"><input type="checkbox" data-i="header"' + (c.header ? ' checked' : '') + '> First row is column names</label>' +
      '<div class="lg-frow">' + sel('date', 'Date') + '<label class="lg-f"><span class="lg-micro">Date order</span><select class="lg-sel" data-i="fmt">' +
      ['ymd', 'mdy', 'dmy'].map(function (k) { return '<option value="' + k + '"' + (c.fmt === k ? ' selected' : '') + '>' + dl[k] + '</option>'; }).join('') + '</select></label></div>' +
      sel('desc', 'Description') +
      '<div class="lg-seg sm" role="group" aria-label="Amount columns"><button type="button" data-act="imp-mode" data-v="amount" class="' + (c.mode === 'amount' ? 'on' : '') + '">One amount column</button>' +
      '<button type="button" data-act="imp-mode" data-v="split" class="' + (c.mode === 'split' ? 'on' : '') + '">Debit &amp; credit</button></div>' +
      (c.mode === 'split' ? '<div class="lg-frow">' + sel('debit', 'Debit (money out)', true) + sel('credit', 'Credit (money in)', true) + '</div>' : sel('amount', 'Amount')) +
      '<div class="lg-frow">' + sel('cat', 'Category', true) +
      '<label class="lg-f"><span class="lg-micro">Account</span><span class="lg-inw"><span class="lg-adorn">@</span><input class="lg-in" data-i="acct" value="' + esc(c.acct) + '" list="lg-dl-acct" placeholder="' + esc(S.acct) + '" autocomplete="off" autocapitalize="off" spellcheck="false"></span></label></div>' +
      '<label class="lg-check"><input type="checkbox" data-i="flip"' + (c.flip ? ' checked' : '') + '> Flip signs (the export shows spending as positive)</label>' + datalists();
    var it = I.items || [], n = { new: 0, dup: 0, bad: 0 }, on = 0;
    it.forEach(function (x) { n[x.status]++; if (x.on && x.status !== 'bad') on++; });
    h += '<div class="lg-impsum"><span><b>' + n.new + '</b> new</span><span><b>' + n.dup + '</b> already in the ledger</span>' + (n.bad ? '<span class="neg"><b>' + n.bad + '</b> unreadable</span>' : '') +
      '<span class="lg-impsel"><button type="button" class="lg-link small" data-act="imp-all">All</button><button type="button" class="lg-link small" data-act="imp-none">None</button></span></div>';
    h += '<div class="lg-card lg-list lg-implist">' + it.slice(0, 300).map(function (x, i) {
      return '<label class="lg-irow st-' + x.status + '"><input type="checkbox" data-imp="' + i + '"' + (x.on && x.status !== 'bad' ? ' checked' : '') + (x.status === 'bad' ? ' disabled' : '') + '>' +
        '<span class="lg-rdate">' + esc(x.date ? M.fmtDate(x.date, today().slice(0, 4)) : '—') + '</span>' +
        '<span class="lg-rmain"><span class="lg-rpay">' + esc(x.payee || '—') + '</span><span class="lg-rmeta">' +
        (x.cat ? chip(x.cat) + (x.auto ? '<span class="lg-auto" title="From past lines with this payee">auto</span>' : '') : '') +
        (x.msg ? '<span class="lg-imsg">' + esc(x.msg) + '</span>' : '') + '</span></span>' +
        '<span class="lg-ramt' + (x.u > 0 ? ' in' : '') + '">' + (x.status === 'bad' ? '' : esc(money(x.u, { plus: true }))) + '</span></label>';
    }).join('') + '</div>' + (it.length > 300 ? '<div class="lg-none">' + (it.length - 300) + ' more rows not shown (they follow the same choices).</div>' : '');
    h += '</div><div class="lg-foot"><button type="button" class="lg-btn" data-act="close-sheet">Cancel</button><span class="lg-sp"></span>' +
      '<button type="button" class="lg-btn primary" data-act="imp-go"' + (on ? '' : ' disabled') + '>Append ' + plural(on, 'line') + '</button></div>';
    return h;
  }
  function openImport() {
    P.imp = { rows: null, name: '', delim: ',', cfg: null, items: null };
    openSheet('import');
  }
  function loadCsv(text, name) {
    var I = P.imp, res = M.parseCSV(text);
    if (!res.rows.length) { toast('No rows found in that file', 'error'); return; }
    I.rows = res.rows; I.delim = res.delim; I.name = name || '';
    var head = res.rows[0] || [], numeric = head.filter(function (h) { return M.parseAmount(h) || M.parseCsvDate(h, 'mdy'); }).length;
    var hasHeader = numeric === 0 && res.rows.length > 1;
    var map = M.guessMapping(res.rows, hasHeader, S.sym);
    var body = hasHeader ? res.rows.slice(1) : res.rows;
    var fmt = M.detectDateFormat(body.slice(0, 200).map(function (r) { return map.date >= 0 ? r[map.date] : ''; }), S.dmy);
    I.cfg = { header: hasHeader, date: map.date, desc: map.desc, amount: map.amount, debit: map.debit, credit: map.credit, cat: map.cat, mode: map.mode, fmt: fmt, flip: false, acct: '' };
    // Spending as positive numbers (no negatives at all in a single amount column) usually means "flip".
    if (map.mode === 'amount' && map.amount >= 0) {
      var negs = 0, poss = 0;
      body.forEach(function (r) { var a = M.parseAmount(r[map.amount], S.sym); if (a) { if (a.u < 0) negs++; else if (a.u > 0) poss++; } });
      if (!negs && poss > 2) I.cfg.flip = true;
    }
    buildItems();
    render();
  }
  function buildItems() {
    var I = P.imp;
    I.items = M.buildImport(I.rows, I.cfg, L || M.parseLedger('', M.parseOpts(S, today())), { sym: S.sym, dec: S.dec, acct: S.acct, today: today() });
  }
  function doImport() {
    var lines = M.importLines(P.imp.items || []);
    if (!lines.length || P.busy) return;
    P.busy = true;
    addLines(lines, 'Imported ' + plural(lines.length, 'line')).then(function () { if (P) { P.busy = false; closeSheet(); } }, function () { if (P) P.busy = false; });
  }
  function readFile(file) {
    if (!file) return;
    if (file.size > MAX_FILE) { toast('That file is too big (5 MB at most)', 'error'); return; }
    var fr = new FileReader();
    fr.onload = function () { if (P && P.sheet === 'import') loadCsv(String(fr.result || ''), file.name); };
    fr.onerror = function () { toast('Couldn’t read that file', 'error'); };
    fr.readAsText(file);
  }

  // Settings
  function settingsHtml() {
    var rooms = [];
    try { rooms = api() ? api().list() : []; } catch (e) {}
    var segBtn = function (k, v, label, cur) { return '<button type="button" data-act="set" data-k="' + k + '" data-v="' + v + '" class="' + (String(cur) === String(v) ? 'on' : '') + '" aria-pressed="' + (String(cur) === String(v)) + '">' + label + '</button>'; };
    var ex = M.fmtMoney(-1234560, S);
    return sheetHead('Ledger settings', 'Saved to your account') + '<div class="lg-scroll lg-form">' +
      '<div class="lg-group">' + micro('Note') +
      '<div class="lg-frow wide"><span class="lg-inw"><input class="lg-in" data-s="room" value="' + esc(S.room) + '" list="lg-dl-room" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Ledger note name"></span>' +
      '<button type="button" class="lg-btn" data-act="use-room">Use</button><button type="button" class="lg-btn" data-act="open-note">Open</button></div>' +
      '<datalist id="lg-dl-room">' + rooms.map(function (r) { return '<option value="' + esc(r) + '">'; }).join('') + '</datalist>' +
      '<p class="lg-hint">The ledger is this note’s lines. A new name starts a fresh note the first time you add a line.</p></div>' +
      '<div class="lg-group">' + micro('Currency') +
      '<div class="lg-frow"><label class="lg-f"><span class="lg-micro">Symbol</span><input class="lg-in" data-s="sym" value="' + esc(S.sym) + '" maxlength="4" autocomplete="off" spellcheck="false" placeholder="none"></label>' +
      '<div class="lg-f"><span class="lg-micro">Position</span><div class="lg-seg sm">' + segBtn('pos', 'pre', 'Before', S.pos) + segBtn('pos', 'post', 'After', S.pos) + '</div></div></div>' +
      '<div class="lg-f"><span class="lg-micro">Decimals</span><div class="lg-seg sm">' + [0, 1, 2, 3].map(function (d) { return segBtn('dec', d, String(d), S.dec); }).join('') + '</div></div>' +
      '<p class="lg-hint">Shown as <b>' + esc(ex) + '</b>. Lines in the note stay plain (-1234.56); symbols typed in them are fine.</p></div>' +
      '<div class="lg-group">' + micro('Dates like 3/4') +
      '<div class="lg-seg sm">' + segBtn('dmy', 'false', 'Month first (Mar 4)', S.dmy) + segBtn('dmy', 'true', 'Day first (3 Apr)', S.dmy) + '</div></div>' +
      '<div class="lg-group">' + micro('Default account') +
      '<span class="lg-inw"><span class="lg-adorn">@</span><input class="lg-in" data-s="acct" value="' + esc(S.acct) + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Default account"></span>' +
      '<p class="lg-hint">Lines without an @account count toward this one.</p></div>' +
      '<div class="lg-btns"><button type="button" class="lg-btn" data-act="import">Import a bank CSV…</button><button type="button" class="lg-btn" data-act="help">Line format</button></div>' +
      '</div>';
  }
  function useRoom() {
    var el = q('[data-s="room"]');
    var n = M.normRoom(el ? el.value : '');
    if (!n) { toast('Pick a note name', 'error'); return; }
    if (n === S.room) { closeSheet(); return; }
    saveSettings({ room: n });
    toast('Ledger note: “' + n + '”' + (roomExists(n) ? '' : ' (new)'));
    closeSheet();
  }

  function errorsHtml() {
    var errs = L ? L.errors : [];
    return sheetHead('Needs attention', plural(errs.length, 'line') + ' in ' + esc(R.room)) + '<div class="lg-scroll">' +
      (errs.length ? '<p class="lg-p">These lines look like entries but couldn’t be read, so they aren’t counted. Fix them in the note (see the format in help).</p><div class="lg-card lg-list">' +
        errs.map(function (x) {
          return '<div class="lg-erow"><div class="lg-etop"><span class="lg-micro">Line ' + (x.ln + 1) + '</span><span class="lg-emsg">' + esc(x.msg) + '</span></div>' +
            '<code class="lg-code sm">' + esc(x.raw.trim()) + '</code>' +
            '<button type="button" class="lg-btn sm" data-act="goto" data-ln="' + x.ln + '">Go to line</button></div>';
        }).join('') + '</div>' : '<div class="lg-none">Every line reads fine.</div>') + '</div>';
  }

  function helpHtml() {
    var ex = function (s) { return '<code class="lg-code">' + esc(s) + '</code>'; };
    return sheetHead('Line format', 'Plain text, one line each') + '<div class="lg-scroll lg-help">' +
      '<p>The ledger is the note ' + noteQuoted() + '. Every line that starts with a date is a transaction; edit the note by hand any time and the widget follows.</p>' +
      ex('2026-12-08  Groceries at the market  -54.20  #food  @checking  ; split with Sam') +
      '<dl>' +
      '<dt>Date first</dt><dd>2026-12-08, 12/8/2026, 12/8, Dec 8, 8 Dec 2026, Tue Dec 8. A missing year comes from the line above (else this year). Day-first dates (8/12) are a setting.</dd>' +
      '<dt>Amount</dt><dd>Money in is positive, money out negative: -54.20, (54.20), 54.20-, $-54.20, −€54,20, +3,200.00, 1.234,56. Currency symbols and thousands separators are fine. The amount is the last number on the line.</dd>' +
      '<dt>#category</dt><dd>The first #tag is the category (#food, #eating-out, #food/takeout for a sub-category). More tags are kept.</dd>' +
      '<dt>@account</dt><dd>@checking, @card, @cash. Lines without one count toward your default account (' + esc('@' + S.acct) + ').</dd>' +
      '<dt>; note</dt><dd>Anything after a semicolon is a note.</dd></dl>' +
      '<h4>Transfers</h4>' + ex('2026-12-08  @checking > @savings  200') +
      '<p>Moves money between your accounts (also -> or →). Not income or spending.</p>' +
      '<h4>Opening balances</h4>' + ex('2026-01-01  Opening balance  2500  @checking') +
      '<p>Counts toward the balance only, not income.</p>' +
      '<h4>Recurring</h4>' + ex('~monthly Rent -1400 #housing @checking') + ex('~every 2 weeks 2026-01-09 Paycheck 2100 #salary') +
      '<p>~daily, ~weekly, ~biweekly, ~monthly, ~quarterly, ~yearly or ~every N days / weeks / months. An optional start date sets the day. Templates aren’t counted: the overview lists what’s due this month and <b>Post</b> adds the real line.</p>' +
      '<h4>Budgets</h4>' + ex('budget #food 600/month') + ex('budget #fun 50/week') + ex('budget total 3000/month') +
      '<p>Envelopes for a #category (sub-categories count too) per week, month or year. The bar turns amber at 80% and red past 100%; the tick shows how far through the period you are.</p>' +
      '<h4>Everything else</h4><p>Headings, prose, ; comments, tables and code blocks are ignored, and a leading “- ” bullet is fine. A line that looks like an entry but can’t be read is listed under <b>Needs attention</b> with the reason.</p>' +
      '<h4>Search</h4><p>Words match payees and notes; #food, @card, >100 and <20 narrow by tag, account and size.</p>' +
      '</div>';
  }

  function openSheet(name) {
    hideTip();
    P.sheet = name;
    render();
    try { P.main.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeSheet() {
    if (!P) return;
    P.sheet = null; P.form = null; P.imp = null; P.delArm = 0;
    render();
    try { P.main.focus({ preventScroll: true }); } catch (e) {}
  }

  // ---- charts (SVG, sized to their box) -----------------------------------------------------------------
  function measure(text, px, weight) {
    if (!measureCtx) { try { measureCtx = document.createElement('canvas').getContext('2d'); } catch (e) { measureCtx = null; } }
    if (!measureCtx) return String(text).length * px * 0.58;
    measureCtx.font = (weight || 400) + ' ' + px + 'px ' + (P && P.font || 'sans-serif');
    return measureCtx.measureText(String(text)).width;
  }
  function fit(text, px, w, weight) {
    text = String(text);
    if (measure(text, px, weight) <= w) return text;
    while (text.length > 1 && measure(text + '…', px, weight) > w) text = text.slice(0, -1);
    return text + '…';
  }
  function r1(n) { return Math.round(n * 10) / 10; }
  // A bar with a rounded data end (right / top), square at the baseline.
  function barRight(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w, h / 2));
    return 'M' + r1(x) + ' ' + r1(y) + 'H' + r1(x + w - r) + 'Q' + r1(x + w) + ' ' + r1(y) + ' ' + r1(x + w) + ' ' + r1(y + r) +
      'V' + r1(y + h - r) + 'Q' + r1(x + w) + ' ' + r1(y + h) + ' ' + r1(x + w - r) + ' ' + r1(y + h) + 'H' + r1(x) + 'Z';
  }
  function barTop(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h));
    return 'M' + r1(x) + ' ' + r1(y + h) + 'V' + r1(y + r) + 'Q' + r1(x) + ' ' + r1(y) + ' ' + r1(x + r) + ' ' + r1(y) +
      'H' + r1(x + w - r) + 'Q' + r1(x + w) + ' ' + r1(y) + ' ' + r1(x + w) + ' ' + r1(y + r) + 'V' + r1(y + h) + 'Z';
  }
  function tipId(d) { P.tips.push(d); return String(P.tips.length - 1); }

  function drawCharts() {
    if (!P || !L) return;
    var els = P.main.querySelectorAll('.lg-chart[data-chart]');
    if (!els.length) return;
    P.tips = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i], kind = el.getAttribute('data-chart');
      try {
        if (kind === 'cats') chartCats(el);
        else if (kind === 'months') chartColumns(el, M.series(L, windowEnd(), 12), [{ k: 'income', cls: 'in', name: 'Income' }, { k: 'spend', cls: 'out', name: 'Spent' }], true);
        else if (kind === 'cat') {
          var ser = P.catAllCat ? M.series(L, windowEnd(), 12) : M.catSeries(L, P.cat, windowEnd(), 12);
          chartColumns(el, ser, [{ k: 'spend', cls: 'out', name: 'Spent' }], false);
        }
      } catch (e) { console.warn('ledger chart:', e); el.textContent = ''; }
    }
    P.chartW = P.main.clientWidth;
  }
  function chartCats(el) {
    var st = M.monthStats(L, P.month), rows = st.cats.filter(function (c) { return c.spend > 0; });
    if (!rows.length) { el.innerHTML = '<div class="lg-chempty">No spending in ' + esc(M.monthLabel(P.month)) + '.</div>'; return; }
    var total = rows.reduce(function (s, c) { return s + c.spend; }, 0);
    if (rows.length > 8) {
      var rest = rows.slice(7), other = { other: true, cat: '', spend: 0, n: 0, k: rest.length };
      rest.forEach(function (c) { other.spend += c.spend; other.n += c.n; });
      rows = rows.slice(0, 7).concat([other]);
    }
    var W = Math.max(220, Math.floor(el.clientWidth)), rowH = 30, bh = 12, H = rows.length * rowH;
    var labs = rows.map(function (r) { return r.other ? r.k + ' more' : catName(r.cat); });
    var vals = rows.map(function (r) { return money(r.spend); });
    var lw = 0, vw = 0;
    labs.forEach(function (l) { lw = Math.max(lw, measure(l, 12, 500)); });
    vals.forEach(function (v) { vw = Math.max(vw, measure(v, 11, 500)); });
    lw = Math.min(Math.ceil(lw) + 14, Math.round(W * 0.36));
    vw = Math.ceil(vw) + 10;
    var pw = Math.max(30, W - lw - vw), max = 0;
    rows.forEach(function (r) { if (r.spend > max) max = r.spend; });
    var svg = ['<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Spending by category, ' + esc(M.monthLabel(P.month)) + '">'];
    rows.forEach(function (r, i) {
      var y = i * rowH, cy = y + rowH / 2, w = Math.max(2, r.spend / max * pw), pct = Math.round(r.spend / total * 100);
      var tid = tipId({ t: labs[i], rows: [[vals[i], 'spent', 'out'], [pct + '%', 'of spending'], [String(r.n), r.n === 1 ? 'line' : 'lines']] });
      var act = r.other ? 'data-act="view" data-v="cats"' : 'data-act="cat" data-cat="' + esc(r.cat) + '"';
      svg.push('<g class="lg-hit" ' + act + ' data-tip="' + tid + '" tabindex="0" role="button" aria-label="' + esc(labs[i] + ': ' + vals[i] + ', ' + pct + '% of spending') + '">' +
        '<rect class="lg-hitbox" x="0" y="' + (y + 1) + '" width="' + W + '" height="' + (rowH - 2) + '" rx="6"></rect>' +
        '<text class="lg-tl" x="6" y="' + cy + '" dy="0.35em">' + esc(fit(labs[i], 12, lw - 14, 500)) + '</text>' +
        '<path class="lg-bar out" d="' + barRight(lw, cy - bh / 2, w, bh, 4) + '"></path>' +
        '<text class="lg-tv" x="' + r1(lw + w + 6) + '" y="' + cy + '" dy="0.35em">' + esc(vals[i]) + '</text></g>');
    });
    svg.push('</svg>');
    el.innerHTML = svg.join('');
  }
  // Columns per month: one series, or two side by side with a 2px gap. The
  // chosen month sits on a quiet band; each month is one hit target.
  function chartColumns(el, data, series, net) {
    var W = Math.max(220, Math.floor(el.clientWidth)), H = 172, top = 10, bot = 22, ns = series.length, max = 0;
    data.forEach(function (d) { series.forEach(function (s) { if (d[s.k] > max) max = d[s.k]; }); });
    var ticks = M.niceTicks(max, 3), ymax = ticks[ticks.length - 1];
    var labels = ticks.map(function (t) { return M.fmtAxis(t, ymax); }), lw = 0;
    labels.forEach(function (l) { lw = Math.max(lw, measure(l, 10)); });
    var x0 = Math.ceil(lw) + 8, pw = W - x0 - 2, ph = H - top - bot, gw = pw / data.length;
    var bw = Math.max(2, Math.min(ns === 1 ? 20 : 12, Math.floor((gw * 0.7 - 2 * (ns - 1)) / ns)));
    var Y = function (v) { return top + ph - (ymax ? v / ymax * ph : 0); };
    var svg = ['<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="' + esc(series.map(function (s) { return s.name; }).join(' and ')) + ' per month">'];
    data.forEach(function (d, i) {
      if (d.m === P.month) svg.push('<rect class="lg-selband" x="' + r1(x0 + gw * i + 1) + '" y="' + top + '" width="' + r1(gw - 2) + '" height="' + ph + '" rx="5"></rect>');
    });
    ticks.forEach(function (t, i) {
      var y = Math.round(Y(t)) + 0.5;
      svg.push('<line class="' + (i ? 'lg-grid' : 'lg-base') + '" x1="' + x0 + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"></line>' +
        '<text class="lg-axis" x="' + (x0 - 6) + '" y="' + y + '" dy="0.32em" text-anchor="end">' + esc(labels[i]) + '</text>');
    });
    var short = gw < 27;
    data.forEach(function (d, i) {
      var cx = x0 + gw * (i + 0.5), tw = ns * bw + (ns - 1) * 2;
      series.forEach(function (s, j) {
        var v = d[s.k];
        if (!(v > 0)) return;
        var h = Math.max(1.5, v / ymax * ph), x = cx - tw / 2 + j * (bw + 2);
        svg.push('<path class="lg-bar ' + s.cls + '" d="' + barTop(x, Y(0) - h, bw, h, 4) + '"></path>');
      });
      var mi = +d.m.slice(5, 7) - 1;
      svg.push('<text class="lg-xl' + (d.m === P.month ? ' sel' : '') + '" x="' + r1(cx) + '" y="' + (H - 6) + '" text-anchor="middle">' + (short ? M.MON[mi].charAt(0) : M.MON[mi]) + '</text>');
      var rows = series.map(function (s) { return [money(d[s.k]), s.name.toLowerCase(), s.cls]; });
      if (net) rows.push([money(d.net, { plus: true }), 'net']);
      var tid = tipId({ t: M.monthLabel(d.m), rows: rows });
      svg.push('<rect class="lg-hitcol" x="' + r1(x0 + gw * i) + '" y="0" width="' + r1(gw) + '" height="' + H + '" data-act="pickmonth" data-m="' + d.m + '" data-tip="' + tid +
        '" tabindex="0" role="button" aria-label="' + esc(M.monthLabel(d.m) + ': ' + rows.map(function (r) { return r[1] + ' ' + r[0]; }).join(', ')) + '"></rect>');
    });
    svg.push('</svg>');
    el.innerHTML = svg.join('');
  }

  // ---- tooltip -------------------------------------------------------------------------------------
  function showTip(target, x, y) {
    if (!P || !P.tips) return;
    var d = P.tips[+target.getAttribute('data-tip')], tip = P.tip;
    if (!d) return;
    tip.textContent = '';
    var t = document.createElement('div');
    t.className = 'lg-tip-t'; t.textContent = d.t;
    tip.appendChild(t);
    d.rows.forEach(function (r) {
      var row = document.createElement('div'), v = document.createElement('b'), l = document.createElement('span');
      row.className = 'lg-tip-r';
      if (r[2]) { var k = document.createElement('i'); k.className = 'lg-key ' + r[2]; row.appendChild(k); }
      v.textContent = r[0]; l.textContent = r[1];
      row.appendChild(v); row.appendChild(l);
      tip.appendChild(row);
    });
    tip.hidden = false;
    var wr = P.wrap.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    if (x == null) { var b = target.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top; }
    var left = Math.max(4, Math.min(wr.width - tw - 4, x - wr.left + 12));
    var top = y - wr.top - th - 10;
    if (top < 4) top = y - wr.top + 16;
    tip.style.left = left + 'px'; tip.style.top = Math.min(wr.height - th - 4, top) + 'px';
  }
  function hideTip() { if (P && P.tip) P.tip.hidden = true; }
  function onPointerMove(e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var t = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t && P.wrap.contains(t)) showTip(t, e.clientX, e.clientY); else hideTip();
  }

  // ---- events -------------------------------------------------------------------------------------------
  function act(el, ev) {
    var a = el.getAttribute('data-act'), v = el.getAttribute('data-v');
    switch (a) {
      case 'view': P.view = v; P.cat = null; P.catAllCat = false; saveUi(); render(); break;
      case 'mprev': P.month = M.addMonths(P.month, -1); P.keepScroll = true; render(); break;
      case 'mnext': P.month = M.addMonths(P.month, 1); P.keepScroll = true; render(); break;
      case 'mtoday': P.month = curMonth(); P.keepScroll = true; render(); break;
      case 'pickmonth': P.month = el.getAttribute('data-m'); P.keepScroll = true; render(); break;
      case 'add': openForm(null); break;
      case 'add-cat': openForm(null, { cat: P.cat, catTouched: true }); break;
      case 'settings': openSheet('settings'); break;
      case 'help': openSheet('help'); break;
      case 'errors': openSheet('errors'); break;
      case 'import': if (R.status === 'ok' || R.status === 'missing') openImport(); else canWrite(); break;
      case 'close-sheet': closeSheet(); break;
      case 'edit': var e = BYLN[+el.getAttribute('data-ln')]; if (e) openForm(e); break;
      case 'cat':
        P.view = 'cats'; P.cat = el.getAttribute('data-cat') || ''; P.catAllCat = el.getAttribute('data-all') === '1';
        saveUi(); render(); break;
      case 'cat-back': P.cat = null; P.catAllCat = false; render(); break;
      case 'catall': P.catAll = v === '1'; saveUi(); render(); break;
      case 'acct': P.view = 'lines'; P.fa = el.getAttribute('data-acct'); P.fm = ''; P.fc = ''; P.q = ''; P.limit = 150; saveUi(); render(); break;
      case 'lines-month': P.view = 'lines'; P.fm = P.month; P.fa = ''; P.fc = ''; P.q = ''; P.limit = 150; saveUi(); render(); break;
      case 'clear': P.q = ''; P.fm = ''; P.fc = ''; P.fa = ''; P.limit = 150; render(); break;
      case 'more': P.limit += 200; updateLines(); break;
      case 'tbl': P.tbl = !P.tbl; saveUi(); render(); break;
      case 'summary': insertSummary(); break;
      case 'create': createNote(); break;
      case 'retry': openRoom(); break;
      case 'open-note': openNote(); break;
      case 'goto':
        var ln = +el.getAttribute('data-ln'), raw = null;
        if (L) {
          if (BYLN[ln]) raw = BYLN[ln].raw;
          L.recurring.concat(L.errors).forEach(function (x) { if (x.ln === ln) raw = x.raw; });
        }
        if (P.sheet === 'edit' && P.form && P.form.ln === ln) raw = P.form.raw;
        gotoLine(ln, raw); break;
      case 'post':
        var x = P.recList && P.recList[+el.getAttribute('data-i')];
        if (x) addLines([M.recurringLine(x.r, x.date, S)], 'Posted “' + (x.r.payee || 'transfer') + '” for ' + M.fmtDate(x.date)).catch(function () {});
        break;
      case 'ftype':
        P.form.type = v; P.form.tried = false;
        render(); updatePreview();
        break;
      case 'fcat':
        P.form.cat = el.getAttribute('data-cat'); P.form.catTouched = true;
        var ci = q('[data-f="cat"]'); if (ci) ci.value = P.form.cat;
        updateSugg(); updatePreview(); break;
      case 'save': submitForm(); break;
      case 'delete': deleteEntry(); break;
      case 'imp-read':
        var ta = q('[data-i="paste"]');
        if (!ta || !/\S/.test(ta.value)) { toast('Paste the CSV text first', 'error'); break; }
        loadCsv(ta.value, ''); break;
      case 'imp-reset': P.imp = { rows: null, name: '', delim: ',', cfg: null, items: null }; render(); break;
      case 'imp-mode': P.imp.cfg.mode = v; buildItems(); render(); break;
      case 'imp-all': case 'imp-none':
        (P.imp.items || []).forEach(function (it) { if (it.status !== 'bad') it.on = a === 'imp-all'; });
        render(); break;
      case 'imp-go': doImport(); break;
      case 'set':
        var k = el.getAttribute('data-k'), patch = {};
        patch[k] = k === 'dec' ? +v : k === 'dmy' ? v === 'true' : v;
        saveSettings(patch); render(); break;
      case 'use-room': useRoom(); break;
    }
  }
  function onClick(e) {
    if (!P) return;
    var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el || !P.el.contains(el) || el.disabled) return;
    hideTip();
    act(el, e);
  }
  function onInput(e) {
    if (!P) return;
    var t = e.target, f = t.getAttribute('data-f'), k = t.getAttribute('data-k');
    if (f && P.form) {
      P.form[f] = t.value;
      if (f === 'cat') { P.form.catTouched = !!t.value; updateSugg(); }
      if (f === 'acct') P.form.acctTouched = !!t.value;
      if (f === 'payee') { autofill(); updateSugg(); }
      updatePreview();
      return;
    }
    if (k === 'q') {
      P.q = t.value; P.limit = 150;
      clearTimeout(P.qt);
      P.qt = setTimeout(updateLines, 120);
    }
  }
  function onChange(e) {
    if (!P) return;
    var t = e.target, k = t.getAttribute('data-k'), s = t.getAttribute('data-s'), i = t.getAttribute('data-i'), imp = t.getAttribute('data-imp');
    if (k === 'fm' || k === 'fc' || k === 'fa') { P[k] = t.value; P.limit = 150; updateLines(); return; }
    if (s === 'sym') { saveSettings({ sym: t.value }); render(); return; }
    if (s === 'acct') { if (M.slug(t.value)) saveSettings({ acct: t.value }); else t.value = S.acct; render(); return; }
    if (imp != null && P.imp && P.imp.items) {
      var it = P.imp.items[+imp];
      if (it) it.on = t.checked;
      var on = P.imp.items.filter(function (x) { return x.on && x.status !== 'bad'; }).length, go = q('[data-act="imp-go"]');
      if (go) { go.textContent = 'Append ' + plural(on, 'line'); go.disabled = !on; }
      return;
    }
    if (i && P.imp) {
      if (i === 'file') { readFile(t.files && t.files[0]); return; }
      if (i === 'paste') return;
      var c = P.imp.cfg;
      if (!c) return;
      if (i === 'header') {
        c.header = t.checked;
        var m = M.guessMapping(P.imp.rows, c.header, S.sym);
        ['date', 'desc', 'amount', 'debit', 'credit', 'cat', 'mode'].forEach(function (x) { c[x] = m[x]; });
      } else if (i === 'flip') c.flip = t.checked;
      else if (i === 'fmt') c.fmt = t.value;
      else if (i === 'acct') c.acct = t.value;
      else c[i] = +t.value;
      buildItems();
      render();
    }
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key;
    var field = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (field) e.stopPropagation();   // typing here must not reach the editor's shortcuts
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (field && t.getAttribute('data-k') === 'q' && t.value) { t.value = ''; P.q = ''; updateLines(); return; }
      back();
      return;
    }
    if (k === 'Enter' && tag === 'INPUT' && !e.isComposing && t.type !== 'checkbox' && t.type !== 'file') {
      if (P.sheet === 'add' || P.sheet === 'edit') { e.preventDefault(); submitForm(); }
      else if (t.getAttribute('data-s') === 'room') { e.preventDefault(); useRoom(); }
      else if (t.getAttribute('data-s') || t.getAttribute('data-i') === 'acct') { e.preventDefault(); t.blur(); }
      return;
    }
    if ((k === 'Enter' || k === ' ') && !field && tag !== 'BUTTON' && t.getAttribute && t.getAttribute('role') === 'button' && t.hasAttribute('data-act')) {
      e.preventDefault(); act(t, e);
    }
  }
  function back() {
    if (P.sheet) { closeSheet(); return; }
    if (P.cat != null) { P.cat = null; P.catAllCat = false; render(); return; }
    close();
  }
  function onFocusIn(e) {
    var t = e.target;
    if (t && t.getAttribute && t.hasAttribute('data-tip') && t.matches && t.matches(':focus-visible')) showTip(t);
  }

  // ---- render ----------------------------------------------------------------------------------------
  function render() {
    if (!P) return;
    clearTimeout(P.rt); P.rt = 0;
    P.dirty = false;
    hideTip();
    var key = viewKey(), sc = q('.lg-scroll'), top = sc && (P.lastKey === key || P.keepScroll) ? sc.scrollTop : 0;
    P.keepScroll = false;
    var ae = document.activeElement, fk = ae && P.main.contains(ae) ? ae.getAttribute('data-k') || ae.getAttribute('data-f') : null;
    var fsel = fk && ae.selectionStart != null ? [ae.selectionStart, ae.selectionEnd] : null;
    // A button that was focused (keyboard use) gets its twin back, else the panel keeps focus so Escape still works.
    var fact = !fk && ae && P.main.contains(ae) ? [ae.getAttribute('data-act'), ae.getAttribute('data-v'), ae.getAttribute('data-cat')] : null;
    P.recList = null;
    var showTabs = R.status === 'ok' && !!L;
    P.main.innerHTML = P.sheet ? sheetHtml()
      : (showTabs ? tabsHtml() : '') + '<div class="lg-scroll">' + viewHtml() + '</div>' + footHtml();
    P.lastKey = key;
    sc = q('.lg-scroll');
    if (sc && top) sc.scrollTop = top;
    if (fk) {
      var f = q('[data-k="' + fk + '"]') || q('[data-f="' + fk + '"]');
      if (f) { try { f.focus({ preventScroll: true }); if (fsel && f.setSelectionRange) f.setSelectionRange(fsel[0], fsel[1]); } catch (x) {} }
      else try { P.main.focus({ preventScroll: true }); } catch (x) {}
    } else if (fact) {
      var sel = fact[0] ? '[data-act="' + fact[0] + '"]' + (fact[1] != null ? '[data-v="' + fact[1] + '"]' : '') + (fact[2] != null ? '[data-cat="' + fact[2] + '"]' : '') : '';
      var tw = null;
      try { tw = sel ? q(sel) : null; } catch (x) {}
      try { (tw || P.main).focus({ preventScroll: true }); } catch (x) {}
    }
    drawCharts();
    fitAdorns();
    if (sc && top && sc.scrollTop !== top) sc.scrollTop = top;   // charts set their height when drawn
    var tools = P.el.querySelectorAll('.lg-hbtn[data-act]');
    for (var i = 0; i < tools.length; i++) tools[i].classList.toggle('on', tools[i].getAttribute('data-act') === P.sheet);
  }
  function refreshSoon(force) {
    if (!P) return;
    if (!force && (isMin() || document.hidden)) { P.dirty = true; return; }
    if (P.sheet && FORM_SHEETS[P.sheet]) { P.dirty = true; return; }   // never redraw a form under the user
    clearTimeout(P.rt);
    P.rt = setTimeout(render, 30);
  }
  function onVis() { if (P && !document.hidden && P.dirty) refreshSoon(); }
  function onRestore() { if (P && P.dirty) refreshSoon(); }
  function onResize() {
    if (!P || isMin() || !P.main.querySelector('.lg-chart')) return;
    var w = P.main.clientWidth;
    if (Math.abs(w - (P.chartW || 0)) < 6) return;
    clearTimeout(P.zt);
    P.zt = setTimeout(drawCharts, 60);
  }

  // ---- open / close ------------------------------------------------------------------------------------
  function cleanup() {
    if (!P) return;
    clearTimeout(P.rt); clearTimeout(P.qt); clearTimeout(P.zt);
    if (P.ro) { try { P.ro.disconnect(); } catch (e) {} }
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('resize', onResize);
    if (offRooms) { try { offRooms(); } catch (e) {} offRooms = null; }
    if (offWatch) { try { offWatch(); } catch (e) {} offWatch = null; }
    R.seq++;
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    loadSettings();
    var ui = loadUi();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="lg-wrap"><div class="lg-main" tabindex="-1"></div><div class="lg-tip" role="tooltip" hidden></div></div>');
    var tools = document.createElement('div');
    tools.className = 'lg-tools';
    tools.innerHTML = '<button type="button" class="lg-hbtn" data-act="add" title="Add a line" aria-label="Add a line">＋</button>' +
      '<button type="button" class="lg-hbtn" data-act="settings" title="Settings" aria-label="Settings">⚙</button>' +
      '<button type="button" class="lg-hbtn" data-act="help" title="Line format" aria-label="Line format help">?</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // controls, not a drag handle
    P = {
      el: el, wrap: el.querySelector('.lg-wrap'), main: el.querySelector('.lg-main'), tip: el.querySelector('.lg-tip'),
      view: ui.view, tbl: ui.tbl, catAll: ui.catAll, cat: null, catAllCat: false, month: curMonth(), sheet: null, form: null, imp: null,
      q: '', fm: '', fc: '', fa: '', limit: 150, tips: [], recList: null, lastKey: '', dirty: false, busy: false, delArm: 0,
      rt: 0, qt: 0, zt: 0, chartW: 0, font: '',
    };
    try { P.font = getComputedStyle(P.main).fontFamily; } catch (e) {}
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('focusout', hideTip);
    P.wrap.addEventListener('pointermove', onPointerMove);
    P.wrap.addEventListener('pointerleave', hideTip);
    el.addEventListener('cade-panel-restore', onRestore);
    el.addEventListener('cade-panel-minimize', hideTip);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onResize);
    if (typeof ResizeObserver === 'function') { try { P.ro = new ResizeObserver(onResize); P.ro.observe(P.main); } catch (e) {} }
    var a = api();
    if (a && typeof a.onChange === 'function') offRooms = a.onChange(onRoomChange);
    openRoom();
  }

  Cade.registerWidget({
    name: 'Ledger',
    description: 'Plain-text budgeting in a note: balances, budgets, recurring bills, charts and bank CSV import',
    icon: '📒',
    tags: 'ledger,budget,budgeting,money,finance,expenses,spending,income,accounts,balance,transactions,bank,csv,import,envelope,recurring,bills,plain text accounting',
    open: open,
    close: close,
  });
})();
