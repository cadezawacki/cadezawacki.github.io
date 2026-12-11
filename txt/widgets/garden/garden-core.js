/* Plants & Garden for Cade.txt — the core: the model, sync and merge, and the
 * daily reminder. Loaded by the boot file, garden.js, only when there is work:
 * the panel opens, today’s reminder could be due, or a synced copy arrives
 * while this device has edits that copy may lack (see garden.js).
 *
 * Houseplants and a garden in one place: care
 * schedules that adapt to the stage and the season, a “Today” list of what’s
 * due, proper life cycles with projected dates, a photo growth log, frost-date
 * sowing calendar, bed and container layouts, and a harvest log with charts.
 *
 * DAYS. Dates are local 'YYYY-MM-DD' keys; all day arithmetic runs on the keys
 * through UTC, so DST, month ends and travel never shift a day. Frost dates
 * are 'MM-DD' and recur every year (29 Feb lands on 28 Feb in common years).
 *
 * LIFE CYCLES. A plant follows the stage list of its life-cycle type (annual,
 * biennial, perennial, tree / shrub, bulb, houseplant), each type editable in
 * settings, or its own list once its stages are edited. A stage has a name, an
 * expected length in days (0 = open-ended), a water and a feed multiplier (0
 * pauses the task), and a kind: plan (not started yet — no care), rest
 * (dormant: the season multiplier is skipped, the stage already accounts for
 * it) or end. A type may loop back after its last stage (perennials: dormant →
 * regrowth → vegetative …). The template’s nominal lengths between the
 * plant’s anchor stage (sown, or transplanted when its days to maturity count
 * from transplanting) and its goal stage (harvest, else flowering) are scaled
 * so that the goal lands exactly days-to-maturity later; “sown” lasts the
 * days to germinate. History is a list of [stage, date]; projections run from
 * the current stage’s expected end (or today when it is overdue, or the
 * planned sowing date / frost-based window while still planned).
 *
 * CARE. Tasks: water, fertilize, mist, repot, prune, rotate, pest check and
 * “sow again” (succession). Each has a base interval; the effective interval
 * is base × the current stage’s multiplier × the season multiplier of the
 * season the task was last done in (meteorological seasons, by hemisphere),
 * rounded, at least 1 day. Due = last done + interval (never done: the day the
 * task started + interval), or the snooze date when later. History is a set
 * of days per task, so logging twice on one day is one entry and undo removes
 * it. Succession sowing runs only inside the sowing season when frost dates
 * are set.
 *
 * STORAGE. Cade.syncedBlob('garden') is whole-blob last-write-wins in core, so
 * this module merges per record: a plant’s fields (u), custom stages (stu),
 * stage history (shu), status (xu), each task’s settings (care[t].u), its task
 * days (per-day edit stamps hm for recent edits, hu for the rest), journal
 * entries (u each, tombstones xg); beds, harvests, types and statuses carry
 * their own u, and deletions leave tombstones (gone). Photos stay on the
 * device (Cade.idbStore); a tiny cover thumbnail may sync while all of them
 * together stay small. Blob shape (v1, keys kept short):
 *   { v: 1, cfg: { lf, ff, hemi, place, lat, units, sm: { w: {wi,sp,su,au}, f: {…} }, u },
 *     types: { <id>: { n, d, st: [stage], lp, def, u } }, stats: { <id>: { n, c, u } },
 *     plants: [ { id, n, v, lib, ty, cat, ic, loc, d0, src, note, light, soil, tags, qty,
 *                 germ, dtm, df, sp, fr, pet, ind, how, si, ds, tp, fs, sk, sd, goal, ad, pd, pic, c, u,
 *                 st, sl, stu, sh: [[stage, day, name]], shu, stat, sn, xu,
 *                 care: { <task>: { i, a, s, u } }, h: { <task>: 'base36 day numbers' },
 *                 hm: { '<task>:<dn>': secs }, hu, ev: [ { id, k, d, t, s, u } ], xg } ],
 *     beds: [ { id, n, kind, w, h, cs, cells: { 'x,y': plantId }, note, o, u } ],
 *     harv: [ { id, p, pn, d, q, un, n, u } ],
 *     gone: { <id>: secs },
 *     r: revision (new on every write), nd: the first day something is due, as
 *        the writer saw it (both for the boot file; derived, never merged) }
 *
 * REMINDERS. Once a day per device, while the app is open. The boot file
 * decides from nd (or this device’s newer look at the same revision, kept in
 * 'cade-garden-hint') whether loading this file could be worth it.
 *
 * The Model below is DOM-free and unit-tested by garden.test.js. The panel
 * lives in garden-ui.js (+ garden.css) and the plant library in garden-lib.js,
 * both loaded on the first open.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5;
    var EPOCH = Date.UTC(2000, 0, 1);
    var KEEP_DAYS = 800;               // task history kept (days)
    var MAX_TASK_DAYS = 300;           // per task
    var FIT_MAX = 1500000;             // characters of JSON a stored blob may reach before old history is trimmed
    var STAMP_KEEP = 30 * 86400;       // per-day edit stamps kept (seconds)
    var GONE_KEEP = 400 * 86400;       // tombstones kept (seconds)
    var MAX_PLANTS = 400, MAX_BEDS = 60, MAX_HARV = 3000, MAX_EV = 200, MAX_STAGES = 30, MAX_TAGS = 12;
    var PIC_MAX = 3200;                // one synced cover thumbnail (data URL characters)
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var MD_RE = /^(\d{2})-(\d{2})$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
    var SID_RE = /^[A-Za-z0-9_-]{1,24}$/;
    var PIC_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var PALETTE = ['green', 'teal', 'blue', 'purple', 'pink', 'orange', 'amber', 'neutral'];
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return !!o && hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return n >= 1000 ? String(n) : ('000' + n).slice(-4); }

    // ---- day keys -----------------------------------------------------------------
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1970 || y > 2999 || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
      var t = Date.UTC(y, mo - 1, d);
      return new Date(t).getUTCDate() === d ? t : NaN;
    }
    function fromMs(t) {
      var d = new Date(t);
      return pad4(d.getUTCFullYear()) + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    }
    function isKey(k) { return !isNaN(toMs(k)); }
    function addDays(k, n) { return fromMs(toMs(k) + Math.round(n) * DAY); }
    function diffDays(a, b) { return Math.round((toMs(a) - toMs(b)) / DAY); }
    function localKey(d) { d = d == null ? new Date() : new Date(+d); return pad4(d.getFullYear()) + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function dow(k) { return new Date(toMs(k)).getUTCDay(); }
    function monthOf(k) { return +k.slice(5, 7); }
    function weekStart(k) { return addDays(k, -((dow(k) + 6) % 7)); }      // Monday
    function maxKey(a, b) { return !a ? b : !b ? a : a > b ? a : b; }
    function minKey(a, b) { return !a ? b : !b ? a : a < b ? a : b; }
    // Day numbers (since 2000-01-01) — the compact form of task history.
    function dayNum(k) { return Math.round((toMs(k) - EPOCH) / DAY); }
    function fromDayNum(n) { return fromMs(EPOCH + n * DAY); }
    // The next local midnight after `t` (a DST day resolves correctly through the Date constructor).
    function nextMidnight(t) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime(); }

    function isMD(s) {
      var m = typeof s === 'string' ? MD_RE.exec(s) : null;
      if (!m) return false;
      var mo = +m[1], d = +m[2];
      return mo >= 1 && mo <= 12 && d >= 1 && d <= (mo === 2 ? 29 : MDAYS[mo - 1]);
    }
    // 'MM-DD' in a year → key (29 Feb → 28 Feb in common years).
    function mdKey(year, md) {
      var mo = +md.slice(0, 2), d = +md.slice(3, 5);
      var k = pad4(year) + '-' + md;
      return isKey(k) ? k : pad4(year) + '-' + p2(mo) + '-' + p2(d - 1);
    }
    // Day of year in a common (non-leap) year, 0-based; 29 Feb counts as 28 Feb.
    function doyNL(k) {
      var mo = +k.slice(5, 7), d = Math.min(+k.slice(8, 10), mo === 2 ? 28 : 31), n = 0;
      for (var i = 0; i < mo - 1; i++) n += MDAYS[i];
      return n + d - 1;
    }
    function mdFromDoy(n) {
      n = ((Math.round(n) % 365) + 365) % 365;
      for (var i = 0; i < 12; i++) { if (n < MDAYS[i]) return p2(i + 1) + '-' + p2(n + 1); n -= MDAYS[i]; }
      return '12-31';
    }

    function fmtDay(k, year) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (year ? ' ' + d.getUTCFullYear() : '');
    }
    function fmtDM(k, year) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (year ? ' ' + d.getUTCFullYear() : '');
    }
    function fmtMD(md) { return isMD(md) ? (+md.slice(3, 5)) + ' ' + MON[+md.slice(0, 2) - 1] : ''; }
    // "today", "tomorrow", "in 3 days", "2 days ago", else a date.
    function rel(k, today) {
      var n = diffDays(k, today);
      if (n === 0) return 'today';
      if (n === 1) return 'tomorrow';
      if (n === -1) return 'yesterday';
      if (n > 1 && n < 14) return 'in ' + n + ' days';
      if (n < -1 && n > -14) return -n + ' days ago';
      return fmtDM(k, k.slice(0, 4) !== today.slice(0, 4));
    }

    // ---- seasons --------------------------------------------------------------------
    var SEASONS = [['wi', 'Winter'], ['sp', 'Spring'], ['su', 'Summer'], ['au', 'Autumn']];
    function season(k, hemi) {
      var m = monthOf(k);
      if (hemi === 'S') m = (m + 5) % 12 + 1;
      return m === 12 || m <= 2 ? 'wi' : m <= 5 ? 'sp' : m <= 8 ? 'su' : 'au';
    }
    function seasonName(code) { for (var i = 0; i < SEASONS.length; i++) if (SEASONS[i][0] === code) return SEASONS[i][1]; return ''; }

    // ---- small sanitizers ---------------------------------------------------------------
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function cleanText(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
    }
    function cleanNote(v, max) {
      if (v == null || typeof v === 'object') return '';
      var s = String(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ')
        .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      return cut(s, max || 2000);
    }
    function ts(v) {
      if (typeof v !== 'number' && typeof v !== 'string') return 0;
      v = Math.floor(+v);
      return v > 0 && isFinite(v) ? v : 0;
    }
    function clampInt(v, lo, hi, def) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      if (v === '') return def;
      v = Math.round(+v);
      return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
    }
    function clampNum(v, lo, hi, def, dec) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      if (v === '') return def;
      v = +v;
      if (!isFinite(v)) return def;
      var f = Math.pow(10, dec == null ? 2 : dec);
      return Math.max(lo, Math.min(hi, Math.round(v * f) / f));
    }
    function hash(s) {
      var h = 5381;
      for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return h;
    }
    function sortObj(o) {
      var out = {}, ks = Object.keys(o).sort();
      for (var i = 0; i < ks.length; i++) out[ks[i]] = o[ks[i]];
      return out;
    }
    function fold(s) { s = String(s || '').toLowerCase(); return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s; }
    function oneOf(v, list, def) { return list.indexOf(v) !== -1 ? v : def; }
    function normRange(r, lo, hi) {
      if (!Array.isArray(r) || r.length !== 2) return null;
      var a = clampInt(r[0], lo, hi, NaN), b = clampInt(r[1], lo, hi, NaN);
      if (isNaN(a) || isNaN(b)) return null;
      return [a, b];
    }
    function normTags(v) {
      var out = [], seen = {};
      if (!Array.isArray(v)) return out;
      for (var i = 0; i < v.length && out.length < MAX_TAGS; i++) {
        var t = cleanText(v[i], 24).toLowerCase();
        if (t && !seen[t]) { seen[t] = 1; out.push(t); }
      }
      return out;
    }

    // ---- catalogs ---------------------------------------------------------------------
    var TASKS = [
      { k: 'w', n: 'Water', verb: 'Watered', ic: '💧' },
      { k: 'f', n: 'Fertilize', verb: 'Fertilized', ic: '🧪' },
      { k: 'm', n: 'Mist', verb: 'Misted', ic: '💨' },
      { k: 'r', n: 'Repot', verb: 'Repotted', ic: '🪴' },
      { k: 'p', n: 'Prune', verb: 'Pruned', ic: '✂️' },
      { k: 'o', n: 'Rotate', verb: 'Rotated', ic: '🔄' },
      { k: 'x', n: 'Pest check', verb: 'Checked for pests', ic: '🔍' },
      { k: 's', n: 'Sow again', verb: 'Sowed another round', ic: '🌱' },
    ];
    var TASK = {}, TASK_KEYS = [];
    TASKS.forEach(function (t, i) { TASK[t.k] = t; t.o = i; TASK_KEYS.push(t.k); });
    var CARE_KEYS = TASK_KEYS.concat(['g']);     // g = the stage / sowing check (snooze only)

    var CATS = [
      { k: 'house', n: 'Houseplant', ic: '🪴' },
      { k: 'veg', n: 'Vegetable', ic: '🥕' },
      { k: 'herb', n: 'Herb', ic: '🌿' },
      { k: 'flower', n: 'Flower', ic: '🌼' },
      { k: 'fruit', n: 'Fruit', ic: '🍓' },
      { k: 'peren', n: 'Perennial', ic: '🌾' },
      { k: 'tree', n: 'Tree & shrub', ic: '🌳' },
    ];
    var CAT = {}, CAT_KEYS = [];
    CATS.forEach(function (c) { CAT[c.k] = c; CAT_KEYS.push(c.k); });

    var STATUSES = [
      { id: 'healthy', n: 'Healthy', c: 'green' },
      { id: 'thirsty', n: 'Thirsty', c: 'blue' },
      { id: 'attn', n: 'Needs attention', c: 'amber' },
      { id: 'pest', n: 'Pests', c: 'orange' },
      { id: 'sick', n: 'Diseased', c: 'red' },
      { id: 'recov', n: 'Recovering', c: 'purple' },
    ];
    var STATUS = {};
    STATUSES.forEach(function (s) { STATUS[s.id] = s; });

    var LIGHT = { low: 'Low light', med: 'Medium, indirect', bri: 'Bright, indirect', part: 'Part sun', sun: 'Full sun', shade: 'Shade' };
    var WATER = { dry: 'Let the soil dry out', top: 'When the top inch is dry', even: 'Keep evenly moist', moist: 'Keep moist' };
    var HUMID = { low: 'Low', avg: 'Average', high: 'High' };
    var FROST = { tender: 'Frost-tender', half: 'Half-hardy', hardy: 'Frost-hardy' };
    var HOWS = { indoor: 'Seeds started indoors', direct: 'Sown outdoors', plant: 'Planted (start, bulb or cutting)' };
    var UNITS = {
      g: { n: 'g', g: 1 }, kg: { n: 'kg', g: 1000 }, oz: { n: 'oz', g: 28.3495 }, lb: { n: 'lb', g: 453.592 },
      pc: { n: 'pieces', count: true }, bunch: { n: 'bunches', count: true },
    };
    var UNIT_KEYS = ['g', 'kg', 'oz', 'lb', 'pc', 'bunch'];
    var DEFAULT_SM = { w: { wi: 1.5, sp: 1, su: 0.8, au: 1.2 }, f: { wi: 0, sp: 1, su: 1, au: 1.5 } };

    // ---- life-cycle templates ---------------------------------------------------------------
    // S(id, name, nominal days, opts): wm / fm water and feed multipliers (0 = paused),
    // k: 'plan' | 'rest' | 'end', io: only when started indoors, dk: 'germ' (days to germinate).
    function S(id, n, d, o) {
      o = o || {};
      return { id: id, n: n, d: d, wm: o.wm == null ? 1 : o.wm, fm: o.fm == null ? 1 : o.fm, k: o.k || '', io: o.io ? 1 : 0, dk: o.dk || '' };
    }
    function seedStages() {
      return [
        S('plan', 'Seed', 0, { k: 'plan', wm: 0, fm: 0 }),
        S('sown', 'Sown', 7, { dk: 'germ', wm: 0.5, fm: 0 }),
        S('germinated', 'Germinated', 7, { wm: 0.5, fm: 0 }),
        S('seedling', 'Seedling', 21, { wm: 0.7, fm: 0 }),
        S('harden', 'Hardening off', 7, { io: 1, wm: 0.7, fm: 0 }),
        S('transplanted', 'Transplanted', 10, { io: 1, wm: 0.5, fm: 0 }),
      ];
    }
    var TYPES = [
      { id: 'annual', n: 'Annual', d: 'One season from seed to harvest: vegetables, annual herbs and flowers', lp: '',
        st: seedStages().concat([
          S('vegetative', 'Vegetative', 30), S('budding', 'Budding', 7), S('flowering', 'Flowering', 10),
          S('fruiting', 'Fruiting', 25), S('harvest', 'Harvest', 42), S('done', 'Done', 0, { k: 'end', wm: 0, fm: 0 }),
        ]) },
      { id: 'biennial', n: 'Biennial', d: 'Leaves the first year, flowers and seeds the second', lp: '',
        st: seedStages().concat([
          S('vegetative', 'Vegetative', 120), S('dormant', 'Dormant', 0, { k: 'rest', wm: 3, fm: 0 }), S('regrowth', 'Regrowth', 30),
          S('budding', 'Budding', 14), S('flowering', 'Flowering', 30), S('seeding', 'Setting seed', 30, { fm: 0 }),
          S('done', 'Done', 0, { k: 'end', wm: 0, fm: 0 }),
        ]) },
      { id: 'perennial', n: 'Perennial', d: 'Herbs, flowers and fruit that come back every year', lp: 'vegetative',
        st: seedStages().concat([
          S('vegetative', 'Vegetative', 45), S('budding', 'Budding', 14), S('flowering', 'Flowering', 30), S('fruiting', 'Fruiting', 30),
          S('harvest', 'Harvest', 30), S('dormant', 'Dormant', 0, { k: 'rest', wm: 3, fm: 0 }), S('regrowth', 'Regrowth', 30),
        ]) },
      { id: 'woody', n: 'Tree, shrub or vine', d: 'Woody plants: a year to establish, then a yearly cycle', lp: 'dormant',
        st: [
          S('plan', 'Planned', 0, { k: 'plan', wm: 0, fm: 0 }), S('planted', 'Planted', 30, { wm: 0.5, fm: 0 }),
          S('establishing', 'Establishing', 300, { wm: 0.7 }), S('dormant', 'Dormant', 0, { k: 'rest', wm: 3, fm: 0 }),
          S('regrowth', 'Bud break', 21), S('vegetative', 'Vegetative', 45), S('flowering', 'Flowering', 21),
          S('fruiting', 'Fruiting', 60), S('harvest', 'Harvest', 30),
        ] },
      { id: 'bulb', n: 'Bulb, corm or tuber', d: 'Sprouts, flowers, dies back and rests', lp: 'sprouting',
        st: [
          S('plan', 'Planned', 0, { k: 'plan', wm: 0, fm: 0 }), S('planted', 'Planted', 30, { fm: 0 }),
          S('sprouting', 'Sprouting', 21), S('vegetative', 'Leafing out', 21), S('budding', 'Budding', 10),
          S('flowering', 'Flowering', 14), S('dieback', 'Dying back', 42, { wm: 1.5, fm: 0 }),
          S('dormant', 'Dormant', 180, { k: 'rest', wm: 4, fm: 0 }),
        ] },
      { id: 'house', n: 'Houseplant', d: 'Indoors: settles in, then alternates growth and rest', lp: 'growth',
        st: [
          S('settling', 'Settling in', 21, { fm: 0 }), S('growth', 'Active growth', 210),
          S('rest', 'Rest', 0, { k: 'rest', wm: 1.5, fm: 0 }),
        ] },
    ];
    var TYPE = {}, TYPE_KEYS = [];
    TYPES.forEach(function (t) { TYPE[t.id] = t; TYPE_KEYS.push(t.id); });
    var END = {
      _done: { id: '_done', n: 'Done', d: 0, wm: 0, fm: 0, k: 'end', io: 0, dk: '' },
      _died: { id: '_died', n: 'Died', d: 0, wm: 0, fm: 0, k: 'end', io: 0, dk: '' },
    };
    function defaultType(cat) { return cat === 'house' ? 'house' : cat === 'tree' ? 'woody' : 'annual'; }

    function normStage(r) {
      if (!isObj(r)) return null;
      var id = typeof r.id === 'string' && SID_RE.test(r.id) && r.id.charAt(0) !== '_' ? r.id : '';
      if (!id) return null;
      return {
        id: id, n: cleanText(r.n, 32) || 'Stage', d: clampInt(r.d, 0, 3650, 0),
        wm: clampNum(r.wm, 0, 10, 1, 2), fm: clampNum(r.fm, 0, 10, 1, 2),
        k: oneOf(r.k, ['', 'plan', 'rest', 'end'], ''), io: r.io ? 1 : 0, dk: r.dk === 'germ' ? 'germ' : '',
      };
    }
    function normStages(v) {
      if (!Array.isArray(v)) return null;
      var out = [], seen = {};
      for (var i = 0; i < v.length && out.length < MAX_STAGES; i++) {
        var s = normStage(v[i]);
        if (s && !seen[s.id]) { seen[s.id] = 1; out.push(s); }
      }
      return out.length ? out : null;
    }
    function copyStage(s) { return { id: s.id, n: s.n, d: s.d, wm: s.wm, fm: s.fm, k: s.k, io: s.io, dk: s.dk }; }
    function serStage(s) {
      var o = { id: s.id, n: s.n, d: s.d };
      if (s.wm !== 1) o.wm = s.wm;
      if (s.fm !== 1) o.fm = s.fm;
      if (s.k) o.k = s.k;
      if (s.io) o.io = 1;
      if (s.dk) o.dk = s.dk;
      return o;
    }
    function idxOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return i; return -1; }

    // The template for a type id: the built-in, an override from settings, or a custom type.
    function typeOf(st, id) {
      var base = own(TYPE, id) ? TYPE[id] : null, o = st && own(st.types, id) ? st.types[id] : null;
      if (o && !o.def && o.st) return { id: id, n: o.n || (base ? base.n : 'Custom'), d: o.d || (base ? base.d : ''), st: o.st, lp: o.lp && idxOf(o.st, o.lp) >= 0 ? o.lp : '', edited: !!base, custom: !base };
      return base;
    }
    function typeList(st) {
      var out = TYPES.map(function (t) { return typeOf(st, t.id); });
      if (st && st.types) Object.keys(st.types).sort().forEach(function (id) { if (!own(TYPE, id)) { var t = typeOf(st, id); if (t) out.push(t); } });
      return out;
    }

    // Concrete stages for a plant → { list, loop, custom }.
    function resolveStages(st, p) {
      if (p.st && p.st.length) return { list: p.st.map(copyStage), loop: p.sl && idxOf(p.st, p.sl) >= 0 ? p.sl : '', custom: true };
      var tpl = typeOf(st, p.ty) || TYPE[defaultType(p.cat)], list = [], i, s;
      var direct = p.how === 'direct', bought = p.how === 'plant';
      var tpAt = idxOf(tpl.st, 'transplanted');
      for (i = 0; i < tpl.st.length; i++) {
        s = tpl.st[i];
        if (s.io && direct) continue;
        if (bought && tpAt > i && s.k !== 'plan') continue;     // a nursery start skips the seed stages
        if (p.sk.indexOf(s.id) !== -1) continue;
        var c = copyStage(s);
        if (own(p.sd, s.id)) c.d = p.sd[s.id];
        else if (s.dk === 'germ' && p.germ > 0) c.d = p.germ;
        if (bought && s.k === 'plan' && c.n === 'Seed') c.n = 'Planned';
        if (bought && s.id === 'transplanted' && c.n === 'Transplanted') c.n = 'Planted';
        list.push(c);
      }
      if (!list.length) list.push(S('growth', 'Growing', 0));
      var at = function (id) { return idxOf(list, id); };
      // Indoors: the seedling stage fills the weeks between sowing (at the start
      // of the indoor window) and planting out (at the start of the transplant
      // window); those indoor stages then keep their lengths.
      var sd = at('seedling'), keep = {};
      if (p.how === 'indoor' && p.si && sd >= 0 && !own(p.sd, 'seedling')) {
        var total = Math.max(28, Math.round((p.si[0] + (p.tp ? p.tp[0] : -(p.si[0] - p.si[1]) / 2)) * 7)), other = 0;
        ['sown', 'germinated', 'harden'].forEach(function (id) { var j = at(id); if (j >= 0) { other += list[j].d; keep[id] = 1; } });
        list[sd].d = Math.max(7, total - other);
        keep.seedling = 1;
      }
      // Scale the stages from the anchor to the goal so the goal lands days-to-maturity later.
      if (p.dtm > 0) {
        // A direct-sown crop timed from transplanting needs ~3 more weeks; a bought start is ~4 weeks old.
        var dtm = Math.max(14, p.dtm + (p.df === 'tp' && direct ? 21 : 0) - (p.df !== 'tp' && bought ? 28 : 0));
        var ai = p.df === 'tp' && at('transplanted') >= 0 ? at('transplanted') : at('sown') >= 0 ? at('sown') : at('transplanted') >= 0 ? at('transplanted') : at('planted');
        var gi = p.goal && at(p.goal) >= 0 ? at(p.goal) : at('harvest') >= 0 ? at('harvest') : at('flowering');
        if (ai >= 0 && gi > ai) {
          var fixed = 0, scal = [], sum = 0, j;
          for (j = ai; j < gi; j++) {
            s = list[j];
            if (s.dk === 'germ' || own(p.sd, s.id) || keep[s.id]) fixed += s.d;
            else if (s.d > 0) { scal.push(j); sum += s.d; }
          }
          if (scal.length && sum > 0) {
            var target = Math.max(scal.length, dtm - fixed), got = 0, parts = [];
            scal.forEach(function (j2) {
              var exact = list[j2].d * target / sum, fl = Math.max(1, Math.floor(exact));
              parts.push({ j: j2, fr: exact - Math.floor(exact) });
              list[j2].d = fl; got += fl;
            });
            parts.sort(function (a, b) { return b.fr - a.fr || a.j - b.j; });
            for (var q = 0; got < target && parts.length; q = (q + 1) % parts.length) { list[parts[q].j].d++; got++; }
          }
        }
      }
      var loop = tpl.lp && at(tpl.lp) >= 0 ? tpl.lp : '';
      return { list: list, loop: loop, custom: false };
    }
    function lastStageEntry(p) { return p.sh.length ? p.sh[p.sh.length - 1] : null; }
    // → { idx, s, since, R, end }
    function current(st, p, R) {
      R = R || resolveStages(st, p);
      var last = lastStageEntry(p);
      if (!last) return { idx: 0, s: R.list[0], since: p.d0, R: R, end: false };
      if (own(END, last[0])) return { idx: -1, s: END[last[0]], since: last[1], R: R, end: true };
      var i = idxOf(R.list, last[0]);
      var s = i >= 0 ? R.list[i] : { id: last[0], n: last[2] || 'Stage', d: 0, wm: 1, fm: 1, k: '', io: 0, dk: '' };
      return { idx: i, s: s, since: last[1], R: R, end: s.k === 'end' };
    }
    function nextIdx(R, i) {
      if (i < 0 || i >= R.list.length || R.list[i].k === 'end') return -1;
      if (i + 1 < R.list.length) return i + 1;
      return R.loop ? idxOf(R.list, R.loop) : -1;
    }
    function stageName(st, p, id, fallback) {
      if (own(END, id)) return END[id].n;
      var R = resolveStages(st, p), i = idxOf(R.list, id);
      return i >= 0 ? R.list[i].n : fallback || 'Stage';
    }

    // ---- frost dates & sowing windows -------------------------------------------------------
    function frostFor(cfg, year) {
      if (!cfg || !isMD(cfg.lf) || !isMD(cfg.ff)) return null;
      var lf = mdKey(year, cfg.lf), ff = mdKey(year, cfg.ff);
      if (ff <= lf) ff = mdKey(year + 1, cfg.ff);
      return { y: year, lf: lf, ff: ff };
    }
    // The growing season a day belongs to: the first whose first fall frost (+2 weeks) hasn't passed.
    function seasonFrost(cfg, today) {
      var y = +today.slice(0, 4);
      for (var k = y - 1; k <= y + 1; k++) {
        var f = frostFor(cfg, k);
        if (!f) return null;
        if (addDays(f.ff, 14) >= today) return f;
      }
      return frostFor(cfg, y + 1);
    }
    function wk(base, w) { return addDays(base, w * 7); }
    // Windows for one season → { si, ds, tp, fs: [from, to], hv: [[from, to], …] }.
    function windows(p, fr) {
      var w = { hv: [] };
      if (!fr) return w;
      if (p.si) w.si = [wk(fr.lf, -p.si[0]), wk(fr.lf, -p.si[1])];
      if (p.ds) w.ds = [wk(fr.lf, p.ds[0]), wk(fr.lf, p.ds[1])];
      if (p.tp) w.tp = [wk(fr.lf, p.tp[0]), wk(fr.lf, p.tp[1])];
      if (p.fs) w.fs = [wk(fr.ff, -p.fs[0]), wk(fr.ff, -p.fs[1])];
      ['si', 'ds', 'tp', 'fs'].forEach(function (k) { if (w[k] && w[k][1] < w[k][0]) w[k] = [w[k][1], w[k][0]]; });
      if (p.dtm > 0) {
        var hw = own(p.sd, 'harvest') ? p.sd.harvest : 28, starts = [], first = null, bought = Math.max(14, p.dtm - 28);
        if (p.df === 'tp') first = p.how === 'direct' && w.ds ? [w.ds, p.dtm + 21] : w.tp ? [w.tp, p.dtm] : w.ds ? [w.ds, p.dtm + 21] : null;
        else first = p.how === 'indoor' && w.si ? [w.si, p.dtm] : p.how === 'plant' && w.tp ? [w.tp, bought] : w.ds ? [w.ds, p.dtm] :
          w.si ? [w.si, p.dtm] : w.tp ? [w.tp, bought] : null;
        if (first) starts.push(first);
        if (w.fs) starts.push([w.fs, p.dtm + (p.df === 'tp' && p.how === 'direct' ? 21 : 0)]);
        starts.forEach(function (x) {
          var a = addDays(x[0][0], x[1]), b = addDays(x[0][1], x[1] + hw);
          if (p.fr === 'tender') { if (b > fr.ff) b = fr.ff; }
          else if (p.fr === 'half') { var lim = addDays(fr.ff, 21); if (b > lim) b = lim; }
          if (a <= b) w.hv.push([a, b]);
        });
      }
      return w;
    }
    // The window a planned plant is waiting for, by how it starts.
    function planWindow(p, w) {
      if (p.how === 'indoor') return w.si || w.ds || w.tp || null;
      if (p.how === 'direct') return w.ds || w.fs || null;
      return w.tp || w.fs || w.ds || null;
    }
    // When a planned plant is expected to start: its planned date, else the
    // frost-based window (this season, or the next once it has passed).
    function planDate(cfg, p, today) {
      if (p.pd && p.pd >= today) return p.pd;
      var fr = seasonFrost(cfg, today);
      if (!fr) return '';
      for (var n = 0; n < 2; n++) {
        var w = windows(p, fr), win = planWindow(p, w);
        if (win && win[1] >= today) return maxKey(win[0], today);
        if (p.how !== 'indoor' && w.fs && w.fs[1] >= today && win !== w.fs) return maxKey(w.fs[0], today);
        fr = frostFor(cfg, fr.y + 1);
      }
      return '';
    }
    // Rough frost dates from latitude alone (offline fallback): typical inland
    // values, on the late side for spring and the early side for fall.
    var LAT_T = [26, 30, 35, 40, 45, 50, 55, 60, 65];
    var LAT_LF = [31, 56, 89, 110, 128, 140, 151, 161, 171];
    var LAT_FF = [364, 339, 309, 291, 274, 265, 255, 244, 232];
    function frostFromLat(lat) {
      lat = +lat;
      if (!isFinite(lat) || Math.abs(lat) > 90) return null;
      var a = Math.abs(lat), hemi = lat < 0 ? 'S' : 'N';
      if (a < LAT_T[0]) return { free: true, hemi: hemi, lf: '', ff: '' };
      a = Math.min(a, LAT_T[LAT_T.length - 1]);
      var i = 0;
      while (i < LAT_T.length - 2 && a > LAT_T[i + 1]) i++;
      var f = (a - LAT_T[i]) / (LAT_T[i + 1] - LAT_T[i]);
      var lf = LAT_LF[i] + f * (LAT_LF[i + 1] - LAT_LF[i]), ff = LAT_FF[i] + f * (LAT_FF[i + 1] - LAT_FF[i]);
      if (hemi === 'S') { lf += 182; ff += 182; }
      return { free: false, hemi: hemi, lf: mdFromDoy(lf), ff: mdFromDoy(ff) };
    }
    // Median frost dates from daily minimum temperatures (°C): per year, the
    // last day ≤ 0° of the spring half and the first of the fall half. Of two
    // middle values the later spring / earlier fall one is taken (conservative).
    function frostFromDaily(dates, mins, hemi) {
      var years = {}, i;
      for (i = 0; i < dates.length; i++) {
        var k = dates[i], t = mins[i];
        if (!isKey(k)) continue;
        var y = +k.slice(0, 4), mo = monthOf(k), sp, yk;
        if (hemi === 'S') { sp = mo >= 7; yk = sp ? y : y - 1; }          // spring Jul–Dec, fall the next Jan–Jun
        else { sp = mo < 7 || (mo === 7 && +k.slice(8, 10) <= 15); yk = y; }
        var Y = years[yk] || (years[yk] = { n: 0, lf: -1, ff: -1, ns: 0, nf: 0 });
        if (sp) Y.ns++; else Y.nf++;
        if (typeof t !== 'number' || !isFinite(t)) continue;
        var d = doyNL(k);
        if (t <= 0) {
          if (sp) { if (d > Y.lf || Y.lf < 0) Y.lf = d; }
          else if (Y.ff < 0 || d < Y.ff) Y.ff = d;
        }
      }
      var lfs = [], ffs = [], n = 0;
      Object.keys(years).forEach(function (yk) {
        var Y = years[yk];
        if (Y.ns < 150 || Y.nf < 150) return;          // only (nearly) complete seasons
        n++;
        if (Y.lf >= 0) lfs.push(Y.lf);
        if (Y.ff >= 0) ffs.push(Y.ff);
      });
      if (!n) return null;
      if (lfs.length * 2 < n || ffs.length * 2 < n) return { free: true, years: n, hemi: hemi, lf: '', ff: '' };
      var num = function (a, b) { return a - b; };
      // SH springs run Jul→Dec, NH falls Jul→Dec: plain day-of-year order works; SH falls run Jan→Jun too.
      lfs.sort(num); ffs.sort(num);
      var mid = function (a, late) { var m = a.length >> 1; return a.length % 2 ? a[m] : late ? a[m] : a[m - 1]; };
      return { free: false, years: n, hemi: hemi, lf: mdFromDoy(mid(lfs, true)), ff: mdFromDoy(mid(ffs, false)) };
    }

    // ---- the dormant season & stage ends ---------------------------------------------------------
    function onOrAfter(k, md) { var d = mdKey(+k.slice(0, 4), md); return d >= k ? d : mdKey(+k.slice(0, 4) + 1, md); }
    function onOrBefore(k, md) { var d = mdKey(+k.slice(0, 4), md); return d <= k ? d : mdKey(+k.slice(0, 4) - 1, md); }
    // Outdoors with frost dates: first fall frost → last spring frost. Otherwise
    // a fixed autumn → late-winter span by hemisphere (indoors a little earlier).
    function restMDs(cfg, p) {
      if (!p.ind && cfg && isMD(cfg.lf) && isMD(cfg.ff)) return [cfg.ff, cfg.lf];
      var S2 = cfg && cfg.hemi === 'S';
      return p.ind ? (S2 ? ['04-15', '09-01'] : ['10-15', '03-01']) : (S2 ? ['05-01', '10-01'] : ['11-01', '04-01']);
    }
    // The dormant season starting on or after `from` → [start, end] (now, when `from` is already in one).
    function restSpan(cfg, p, from) {
      var md = restMDs(cfg, p), pa = onOrBefore(from, md[0]), pe = onOrAfter(addDays(pa, 1), md[1]);
      if (from < pe && diffDays(pe, from) >= 14) return [from, pe];
      var a = onOrAfter(from, md[0]);
      return [a, onOrAfter(addDays(a, 1), md[1])];
    }
    // When a stage that began on `since` is expected to end ('' = open-ended). A
    // seasonal rest stage (length 0) ends in spring; a stage followed by one
    // runs on until the dormant season starts (when that is within ~8 months).
    function stageEnd(st, p, R, i, since, s) {
      s = s || R.list[i];
      var cfg = st && st.cfg;
      if (s.k === 'rest' && !(s.d > 0)) return onOrAfter(addDays(since, 14), restMDs(cfg, p)[1]);
      if (!(s.d > 0)) return '';
      var end = addDays(since, s.d), j = i >= 0 ? nextIdx(R, i) : -1;
      if (j >= 0 && R.list[j].k === 'rest' && !(R.list[j].d > 0)) {
        var rs = restSpan(cfg, p, end)[0];
        if (diffDays(rs, end) <= 250) end = rs;
      }
      return end;
    }

    // ---- projections & progress ------------------------------------------------------------
    // Timeline: past stages (from history), the current one and projected ones.
    // → [{ id, n, from, to, past, cur, proj, exp, late }]
    function project(st, p, today) {
      var c = current(st, p), R = c.R, out = [], i;
      if (p.sh.length) {
        for (i = 0; i < p.sh.length; i++) {
          var e = p.sh[i], nx = p.sh[i + 1];
          out.push({ id: e[0], n: own(END, e[0]) ? END[e[0]].n : (idxOf(R.list, e[0]) >= 0 ? R.list[idxOf(R.list, e[0])].n : e[2] || 'Stage'),
            from: e[1], to: nx ? nx[1] : '', past: !!nx, cur: !nx, proj: false });
        }
      } else out.push({ id: c.s.id, n: c.s.n, from: c.since, to: '', past: false, cur: true, proj: false });
      var cur = out[out.length - 1];
      if (c.end) return out;
      var end = stageEnd(st, p, R, c.idx, c.since, c.s);
      cur.exp = end;
      cur.late = end && end < today ? diffDays(today, end) : 0;
      var t = end ? maxKey(end, today) : '';
      if (c.s.k === 'plan') t = planDate(st.cfg, p, today);
      if (!t) return out;
      var j = nextIdx(R, c.idx), steps = 0, horizon = addDays(today, 800), seen = {};
      seen[c.idx] = 1;
      while (j >= 0 && !seen[j] && steps < 40 && t <= horizon) {
        seen[j] = 1;
        var ns = R.list[j], item = { id: ns.id, n: ns.n, from: t, to: '', past: false, cur: false, proj: true };
        out.push(item);
        var e2 = ns.k === 'end' ? '' : stageEnd(st, p, R, j, t, ns);
        if (!e2) break;
        t = e2;
        item.to = t;
        j = nextIdx(R, j);                      // stops after one full cycle (a stage seen again)
        steps++;
      }
      return out;
    }
    // → { idx, n, frac, pct, late, exp } for the stage progress indicator.
    function progress(st, p, today) {
      var c = current(st, p), n = c.R.list.length;
      if (c.end) return { idx: n - 1, n: n, frac: 1, pct: 1, late: 0, exp: '', end: true, died: c.s.id === '_died', s: c.s };
      var frac = 0, exp = stageEnd(st, p, c.R, c.idx, c.since, c.s), late = 0;
      if (exp) {
        var len = Math.max(1, diffDays(exp, c.since));
        frac = Math.max(0, Math.min(1, diffDays(today, c.since) / len));
        late = exp < today ? diffDays(today, exp) : 0;
      }
      var idx = Math.max(0, c.idx);
      return { idx: idx, n: n, frac: frac, pct: n ? Math.min(1, (idx + frac) / n) : 0, late: late, exp: exp, end: false, died: false, s: c.s };
    }

    // ---- care: effective intervals and due dates ----------------------------------------------
    function taskDays(p, t) { var h = p.h[t]; return h ? Object.keys(h).sort() : []; }
    function lastDone(p, t) {
      var h = p.h[t], best = '';
      if (h) for (var k in h) if (own(h, k) && k > best) best = k;
      if (t === 's') {                       // a succession counts from the last sowing too
        for (var i = p.sh.length - 1; i >= 0; i--) if (p.sh[i][0] === 'sown') { best = maxKey(best, p.sh[i][1]); break; }
      }
      return best;
    }
    function stageMult(s, t) {
      if (!s) return 1;
      if (s.k === 'plan' || s.k === 'end') return 0;
      return t === 'w' ? s.wm : t === 'f' ? s.fm : 1;
    }
    function seasonMult(cfg, p, s, t, k) {
      if (!p.ad || (t !== 'w' && t !== 'f') || (s && s.k === 'rest')) return 1;
      var sm = cfg && cfg.sm ? cfg.sm : DEFAULT_SM, tab = sm[t] || DEFAULT_SM[t], v = tab[season(k, cfg && cfg.hemi)];
      return typeof v === 'number' ? v : 1;
    }
    // Is the succession task in season? (between the first sowing window and
    // the last date that still matures before the fall frost)
    function inSowSeason(cfg, p, today) {
      var fr = seasonFrost(cfg, today);
      if (!fr) return true;
      var w = windows(p, fr), first = '';
      ['si', 'ds', 'tp', 'fs'].forEach(function (k) { if (w[k]) first = minKey(first, w[k][0]); });
      var last = addDays(fr.ff, -(p.dtm > 0 ? p.dtm : 30) + (p.fr === 'hardy' ? 21 : 0));
      if (w.fs) last = maxKey(last, w.fs[1]);
      return (!first || today >= first) && today <= last;
    }
    // → { on, i, base, last, due, snz, days (due − today), why }
    function taskInfo(st, p, t, today, c) {
      var cs = p.care[t], base = cs && cs.i > 0 ? cs.i : 0;
      var r = { on: false, i: 0, base: base, last: lastDone(p, t), due: '', snz: '', days: 0, why: '' };
      if (!base) { r.why = 'off'; return r; }
      c = c || current(st, p);
      var sm = c.end ? 0 : stageMult(c.s, t);
      if (!sm) { r.why = c.end ? 'ended' : c.s.k === 'plan' ? 'planned' : 'stage'; return r; }
      if (t === 's' && !inSowSeason(st.cfg, p, today)) { r.why = 'season'; return r; }
      var from = r.last || cs.a || p.d0 || today;
      var qm = seasonMult(st.cfg, p, c.s, t, from);
      if (!qm) { r.why = 'season'; return r; }
      r.i = Math.max(1, Math.round(base * sm * qm));
      r.on = true;
      var due = addDays(from, r.i);
      if (cs.s && cs.s > due && cs.s > (r.last || '')) { r.snz = cs.s; due = cs.s; }
      r.due = due;
      r.days = diffDays(due, today);
      return r;
    }
    function activePlants(st) {
      return st.plants.filter(function (p) { var e = lastStageEntry(p); return !(e && own(END, e[0])); });
    }
    function groupOf(p) { return p.loc || (p.ind ? 'Indoors' : 'Garden'); }
    // Everything due by `today` (+ `ahead` days for "coming up"):
    // → { items: [{ kind: 'task'|'stage'|'sow', p, t, due, days, info|next|win }], due, over, soon }
    function dueItems(st, today, ahead) {
      ahead = ahead || 0;
      var items = [], lim = addDays(today, ahead);
      st.plants.forEach(function (p) {
        var c = current(st, p);
        if (c.end) return;
        TASK_KEYS.forEach(function (t) {
          var f = taskInfo(st, p, t, today, c);
          if (f.on && f.due <= lim) items.push({ kind: 'task', p: p, t: t, due: f.due, days: f.days, info: f });
        });
        var g = p.care.g, gs = g && g.s ? g.s : '';
        if (c.s.k === 'plan') {
          var fr = seasonFrost(st.cfg, today), win = null;
          if (p.pd) {
            var pdue = maxKey(p.pd, gs > p.pd ? gs : '');
            if (pdue <= lim) items.push({ kind: 'sow', p: p, t: 'g', due: pdue, days: diffDays(pdue, today), win: null });
          } else if (fr) {
            var w = windows(p, fr);
            win = planWindow(p, w);
            if (win && !(win[0] <= lim && win[1] >= today)) win = w.fs && w.fs[0] <= lim && w.fs[1] >= today ? w.fs : null;
          }
          if (win) {
            var sdue = maxKey(win[0], gs > win[0] ? gs : '');
            if (sdue <= lim && sdue <= win[1]) items.push({ kind: 'sow', p: p, t: 'g', due: sdue, days: diffDays(sdue, today), win: win });
          }
        } else {
          var j = nextIdx(c.R, c.idx), exp = j >= 0 ? stageEnd(st, p, c.R, c.idx, c.since, c.s) : '';
          if (exp) {
            var sd = gs > exp ? gs : exp;
            if (sd <= lim) items.push({ kind: 'stage', p: p, t: 'g', due: sd, days: diffDays(sd, today), next: c.R.list[j] });
          }
        }
      });
      items.sort(function (a, b) {
        return a.due < b.due ? -1 : a.due > b.due ? 1 : fold(a.p.n) < fold(b.p.n) ? -1 : fold(a.p.n) > fold(b.p.n) ? 1 :
          (a.t === 'g' ? 99 : TASK[a.t].o) - (b.t === 'g' ? 99 : TASK[b.t].o);
      });
      var due = 0, over = 0, soon = 0;
      // Only chores run late: a stage check or an open sowing window is due, never overdue.
      items.forEach(function (x) { if (x.due <= today) { due++; if (x.due < today && x.kind === 'task') over++; } else soon++; });
      return { items: items, due: due, over: over, soon: soon };
    }
    // Due items grouped by location (most overdue group first): → [{ loc, items }]
    function groupByLoc(items) {
      var map = {}, order = [];
      items.forEach(function (x) {
        var g = groupOf(x.p);
        if (!own(map, g)) { map[g] = { loc: g, items: [], first: x.due }; order.push(g); }
        map[g].items.push(x);
        if (x.due < map[g].first) map[g].first = x.due;
      });
      return order.map(function (g) { return map[g]; }).sort(function (a, b) {
        return a.first < b.first ? -1 : a.first > b.first ? 1 : fold(a.loc) < fold(b.loc) ? -1 : fold(a.loc) > fold(b.loc) ? 1 : 0;
      });
    }

    // The first day, from `today`, that the daily reminder would have something to say: the
    // earliest due day when something is due already (so a device a day behind agrees), else the
    // first day within `ahead` days (default 30) with something due, else the day after that (look
    // again then). NEVER when no plant is active. The boot file reads it (blob nd) to skip loading
    // the core on quiet days. Chores and stage checks fall due on fixed days, so only those days get
    // a full look; plants whose sowing waits on a season or a window are looked at day by day.
    var NEVER = '9999-12-31';
    function nextDue(st, today, ahead) {
      if (!activePlants(st).length) return NEVER;
      ahead = ahead == null ? 30 : ahead;
      var r = dueItems(st, today, 0), d = today;
      if (r.due) {
        r.items.forEach(function (x) { if (x.due < d) d = x.due; });
        return d;
      }
      var fixed = {}, moving = [], sub = {}, k;
      dueItems(st, today, ahead).items.forEach(function (x) { fixed[x.due] = 1; });
      st.plants.forEach(function (p) {
        var c = current(st, p);
        if (!c.end && (c.s.k === 'plan' || (p.care.s && p.care.s.i > 0))) moving.push(p);
      });
      for (k in st) if (own(st, k)) sub[k] = st[k];
      sub.plants = moving;
      for (var i = 1; i <= ahead; i++) {
        d = addDays(today, i);
        if (own(fixed, d) ? dueItems(st, d, 0).due : moving.length && dueItems(sub, d, 0).due) return d;
      }
      return addDays(today, ahead + 1);
    }

    // ---- normalize: never trust the blob's shape ---------------------------------------------
    function emptyState() {
      return { cfg: { lf: '', ff: '', hemi: 'N', place: '', lat: null, units: 'us', sm: cloneSM(DEFAULT_SM), u: 0 }, types: {}, stats: {}, plants: [], beds: [], harv: [], gone: {} };
    }
    function cloneSM(sm) { return { w: { wi: sm.w.wi, sp: sm.w.sp, su: sm.w.su, au: sm.w.au }, f: { wi: sm.f.wi, sp: sm.f.sp, su: sm.f.su, au: sm.f.au } }; }
    function normSM(v) {
      var out = cloneSM(DEFAULT_SM);
      if (!isObj(v)) return out;
      ['w', 'f'].forEach(function (t) {
        if (!isObj(v[t])) return;
        ['wi', 'sp', 'su', 'au'].forEach(function (s) { out[t][s] = clampNum(v[t][s], 0, 4, out[t][s], 2); });
      });
      return out;
    }
    function normCfg(c) {
      var o = emptyState().cfg;
      if (!isObj(c)) return o;
      o.lf = isMD(c.lf) ? c.lf : '';
      o.ff = isMD(c.ff) ? c.ff : '';
      o.hemi = c.hemi === 'S' ? 'S' : 'N';
      o.place = cleanText(c.place, 80);
      o.lat = typeof c.lat === 'number' && isFinite(c.lat) && Math.abs(c.lat) <= 90 ? Math.round(c.lat * 100) / 100 : null;
      o.units = c.units === 'metric' ? 'metric' : 'us';
      o.sm = normSM(c.sm);
      o.u = ts(c.u);
      return o;
    }
    function normGone(g, nowS) {
      var out = {};
      if (!isObj(g)) return out;
      for (var k in g) {
        if (!own(g, k) || !ID_RE.test(k)) continue;
        var t = ts(g[k]);
        if (t && (!nowS || t >= nowS - GONE_KEEP)) out[k] = t;
      }
      return out;
    }
    function validPic(s) { return typeof s === 'string' && s.length <= PIC_MAX && PIC_RE.test(s) ? s : ''; }
    function normCareOne(v) {
      if (!isObj(v)) return null;
      var o = { i: clampInt(v.i, 0, 3650, 0), a: isKey(v.a) ? v.a : '', s: isKey(v.s) ? v.s : '', u: ts(v.u) };
      return o.i || o.s || o.u ? o : null;
    }
    function decodeDays(s) {
      var out = {};
      if (typeof s === 'string') {
        s.split(',').forEach(function (x) {
          if (!/^[0-9a-z]{1,4}$/.test(x)) return;
          var n = parseInt(x, 36);
          if (n >= 0 && n < 400000) out[fromDayNum(n)] = 1;
        });
      } else if (Array.isArray(s)) s.forEach(function (k) { if (isKey(k)) out[k] = 1; });
      return out;
    }
    function encodeDays(h) { return Object.keys(h).sort().map(function (k) { return dayNum(k).toString(36); }).join(','); }
    function trimDays(h, today) {
      var ks = Object.keys(h).sort(), newest = ks.length ? ks[ks.length - 1] : '', cutoff = addDays(newest && newest < today ? newest : today, -KEEP_DAYS);
      var keep = ks.filter(function (k) { return k >= cutoff; });
      if (keep.length > MAX_TASK_DAYS) keep = keep.slice(keep.length - MAX_TASK_DAYS);
      var out = {};
      keep.forEach(function (k) { out[k] = 1; });
      return out;
    }
    function normEv(e) {
      if (!isObj(e) || typeof e.id !== 'string' || !ID_RE.test(e.id) || !isKey(e.d)) return null;
      var k = oneOf(e.k, ['n', 's'], 'n');
      return { id: e.id, k: k, d: e.d, t: cleanNote(e.t, 1000), s: k === 's' ? cleanText(e.s, 32) : '', u: ts(e.u) };
    }
    function byEv(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.u - a.u || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function normSD(v) {
      var out = {};
      if (!isObj(v)) return out;
      for (var k in v) if (own(v, k) && SID_RE.test(k)) { var n = clampInt(v[k], 0, 3650, NaN); if (!isNaN(n)) out[k] = n; }
      return out;
    }
    function normPlant(r, i, today, nowS) {
      if (!isObj(r)) return null;
      var name = cleanText(r.n, 60) || 'Plant';
      var cat = oneOf(r.cat, CAT_KEYS, 'house');
      var p = {
        id: typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : 'p' + hash(name + '|' + i).toString(36),
        n: name, v: cleanText(r.v, 60), lib: typeof r.lib === 'string' && SID_RE.test(r.lib) ? r.lib : '',
        ty: typeof r.ty === 'string' && SID_RE.test(r.ty) ? r.ty : defaultType(cat), cat: cat,
        ic: cleanText(r.ic, 16), loc: cleanText(r.loc, 40), d0: isKey(r.d0) ? r.d0 : today, src: cleanText(r.src, 80),
        note: cleanNote(r.note, 2000), light: cleanText(r.light, 200), soil: cleanText(r.soil, 200), tags: normTags(r.tags),
        qty: clampInt(r.qty, 1, 9999, 1),
        germ: clampInt(r.germ, 0, 365, 0), dtm: clampInt(r.dtm, 0, 1500, 0), df: r.df === 'tp' ? 'tp' : 'sow', sp: clampInt(r.sp, 0, 2000, 0),
        fr: oneOf(r.fr, ['tender', 'half', 'hardy'], 'tender'), pet: r.pet ? 1 : 0, ind: r.ind ? 1 : 0,
        how: oneOf(r.how, ['indoor', 'direct', 'plant'], 'plant'),
        si: normRange(r.si, 0, 26), ds: normRange(r.ds, -26, 30), tp: normRange(r.tp, -26, 30), fs: normRange(r.fs, -10, 30),
        sk: Array.isArray(r.sk) ? r.sk.filter(function (x) { return typeof x === 'string' && SID_RE.test(x); }).slice(0, MAX_STAGES) : [],
        sd: normSD(r.sd), goal: typeof r.goal === 'string' && SID_RE.test(r.goal) ? r.goal : '',
        ad: r.ad === 0 || r.ad === false ? 0 : 1, pd: isKey(r.pd) ? r.pd : '', pic: validPic(r.pic),
        c: ts(r.c), u: ts(r.u),
        st: normStages(r.st), sl: typeof r.sl === 'string' && SID_RE.test(r.sl) ? r.sl : '', stu: ts(r.stu),
        sh: [], shu: ts(r.shu),
        stat: typeof r.stat === 'string' && SID_RE.test(r.stat) ? r.stat : 'healthy', sn: cleanText(r.sn, 200), xu: ts(r.xu),
        care: {}, h: {}, hm: {}, hu: ts(r.hu), ev: [], xg: normGone(r.xg, nowS),
      };
      if (Array.isArray(r.sh)) {
        r.sh.forEach(function (e) {
          if (!Array.isArray(e) || typeof e[0] !== 'string' || !(SID_RE.test(e[0]) || own(END, e[0])) || !isKey(e[1])) return;
          if (p.sh.length < 200) p.sh.push([e[0], e[1], cleanText(e[2], 32)]);
        });
        p.sh.sort(function (a, b) { return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0; });   // stable: same-day order kept
      }
      if (isObj(r.care)) CARE_KEYS.forEach(function (t) { var c = normCareOne(r.care[t]); if (c) p.care[t] = c; });
      if (isObj(r.h)) TASK_KEYS.forEach(function (t) { var d = trimDays(decodeDays(r.h[t]), today); if (Object.keys(d).length) p.h[t] = d; });
      if (isObj(r.hm)) {
        for (var k in r.hm) {
          if (!own(r.hm, k)) continue;
          var m = /^([a-z]):([0-9a-z]{1,4})$/.exec(k), t2 = ts(r.hm[k]);
          if (!m || !own(TASK, m[1]) || !t2 || t2 < nowS - STAMP_KEEP) continue;
          var dk = fromDayNum(parseInt(m[2], 36));
          (p.hm[m[1]] || (p.hm[m[1]] = {}))[dk] = t2;
        }
      }
      if (Array.isArray(r.ev)) {
        var seen = {};
        r.ev.forEach(function (x) {
          var e = normEv(x);
          if (!e || (own(p.xg, e.id) && p.xg[e.id] >= e.u)) return;
          if (own(seen, e.id)) { if (e.u > p.ev[seen[e.id]].u) p.ev[seen[e.id]] = e; return; }
          seen[e.id] = p.ev.length;
          p.ev.push(e);
        });
        p.ev.sort(byEv);
        if (p.ev.length > MAX_EV) p.ev.length = MAX_EV;
      }
      return p;
    }
    function lastEdit(p) {
      var t = Math.max(p.u, p.stu, p.shu, p.xu, p.hu, p.c), k;
      for (k in p.care) if (own(p.care, k) && p.care[k].u > t) t = p.care[k].u;
      for (var i = 0; i < p.ev.length; i++) if (p.ev[i].u > t) t = p.ev[i].u;
      for (k in p.xg) if (own(p.xg, k) && p.xg[k] > t) t = p.xg[k];
      return t;
    }
    function normBed(r, i) {
      if (!isObj(r)) return null;
      var b = {
        id: typeof r.id === 'string' && ID_RE.test(r.id) ? r.id : 'b' + hash(String(r.n) + '|' + i).toString(36),
        n: cleanText(r.n, 40) || 'Bed', kind: r.kind === 'pot' ? 'pot' : 'bed',
        w: clampInt(r.w, 1, 24, 4), h: clampInt(r.h, 1, 24, 8), cs: clampInt(r.cs, 5, 200, 30),
        cells: {}, note: cleanText(r.note, 200), o: typeof r.o === 'number' && isFinite(r.o) ? r.o : i, u: ts(r.u),
      };
      if (isObj(r.cells)) {
        for (var k in r.cells) {
          if (!own(r.cells, k)) continue;
          var m = /^(\d{1,2}),(\d{1,2})$/.exec(k), v = r.cells[k];
          if (m && +m[1] < b.w && +m[2] < b.h && typeof v === 'string' && ID_RE.test(v)) b.cells[(+m[1]) + ',' + (+m[2])] = v;
        }
      }
      return b;
    }
    function normHarv(r) {
      if (!isObj(r) || typeof r.id !== 'string' || !ID_RE.test(r.id) || !isKey(r.d)) return null;
      var q = clampNum(r.q, 0, 1e6, 0, 2);
      if (!(q > 0)) return null;
      return { id: r.id, p: typeof r.p === 'string' && ID_RE.test(r.p) ? r.p : '', pn: cleanText(r.pn, 80) || 'Harvest', d: r.d, q: q,
        un: oneOf(r.un, UNIT_KEYS, 'g'), n: cleanText(r.n, 200), u: ts(r.u) };
    }
    function byHarv(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.u - a.u || (a.id < b.id ? -1 : 1); }
    function byPlant(a, b) {
      var x = fold(a.n), y = fold(b.n);
      return x < y ? -1 : x > y ? 1 : (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }
    function byBed(a, b) { return a.o - b.o || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function normTypes(v) {
      var out = {};
      if (!isObj(v)) return out;
      for (var id in v) {
        if (!own(v, id) || !SID_RE.test(id) || !isObj(v[id])) continue;
        var r = v[id], stg = normStages(r.st);
        var t = { n: cleanText(r.n, 40), d: cleanText(r.d, 120), st: stg, lp: typeof r.lp === 'string' && SID_RE.test(r.lp) ? r.lp : '', def: r.def || !stg ? 1 : 0, u: ts(r.u) };
        if (!own(TYPE, id) && t.def) continue;          // a custom type needs stages
        out[id] = t;
      }
      return out;
    }
    function normStats(v) {
      var out = {};
      if (!isObj(v)) return out;
      for (var id in v) {
        if (!own(v, id) || !SID_RE.test(id) || own(STATUS, id) || !isObj(v[id])) continue;
        var n = cleanText(v[id].n, 24);
        if (n) out[id] = { n: n, c: oneOf(v[id].c, PALETTE, 'neutral'), u: ts(v[id].u) };
      }
      return out;
    }
    function normalize(raw, today, nowS) {
      var out = emptyState();
      if (!isObj(raw)) return out;
      out.cfg = normCfg(raw.cfg);
      out.gone = normGone(raw.gone, nowS);
      out.types = normTypes(raw.types);
      out.stats = normStats(raw.stats);
      var k;
      for (k in out.types) if (own(out.types, k) && own(out.gone, k) && out.gone[k] >= out.types[k].u) delete out.types[k];
      for (k in out.stats) if (own(out.stats, k) && own(out.gone, k) && out.gone[k] >= out.stats[k].u) delete out.stats[k];
      var list = Array.isArray(raw.plants) ? raw.plants : [], seen = {}, i;
      for (i = 0; i < list.length && i < 2000; i++) {
        var p = normPlant(list[i], i, today, nowS);
        if (!p || (own(out.gone, p.id) && out.gone[p.id] >= lastEdit(p))) continue;
        if (own(seen, p.id)) { out.plants[seen[p.id]] = mergePlant(out.plants[seen[p.id]], p); continue; }
        seen[p.id] = out.plants.length;
        out.plants.push(p);
      }
      out.plants.sort(byPlant);
      if (out.plants.length > MAX_PLANTS) out.plants.length = MAX_PLANTS;
      seen = {};
      (Array.isArray(raw.beds) ? raw.beds : []).forEach(function (r, j) {
        var b = normBed(r, j);
        if (!b || (own(out.gone, b.id) && out.gone[b.id] >= b.u)) return;
        if (own(seen, b.id)) { if (b.u > out.beds[seen[b.id]].u) out.beds[seen[b.id]] = b; return; }
        seen[b.id] = out.beds.length;
        out.beds.push(b);
      });
      out.beds.sort(byBed);
      if (out.beds.length > MAX_BEDS) out.beds.length = MAX_BEDS;
      seen = {};
      (Array.isArray(raw.harv) ? raw.harv : []).forEach(function (r) {
        var h = normHarv(r);
        if (!h || (own(out.gone, h.id) && out.gone[h.id] >= h.u)) return;
        if (own(seen, h.id)) { if (h.u > out.harv[seen[h.id]].u) out.harv[seen[h.id]] = h; return; }
        seen[h.id] = out.harv.length;
        out.harv.push(h);
      });
      out.harv.sort(byHarv);
      if (out.harv.length > MAX_HARV) out.harv.length = MAX_HARV;
      return out;
    }

    // ---- serialize ---------------------------------------------------------------------------
    function serPlant(p) {
      var o = { id: p.id, n: p.n }, k;
      ['v', 'lib', 'ic', 'loc', 'src', 'note', 'light', 'soil', 'goal', 'pd', 'pic', 'sn', 'sl'].forEach(function (f) { if (p[f]) o[f] = p[f]; });
      o.ty = p.ty; o.cat = p.cat; o.d0 = p.d0; o.how = p.how; o.fr = p.fr; o.df = p.df;
      if (p.tags.length) o.tags = p.tags.slice();
      if (p.qty !== 1) o.qty = p.qty;
      ['germ', 'dtm', 'sp'].forEach(function (f) { if (p[f]) o[f] = p[f]; });
      if (p.pet) o.pet = 1;
      if (p.ind) o.ind = 1;
      if (!p.ad) o.ad = 0;
      ['si', 'ds', 'tp', 'fs'].forEach(function (f) { if (p[f]) o[f] = p[f].slice(); });
      if (p.sk.length) o.sk = p.sk.slice();
      if (Object.keys(p.sd).length) o.sd = sortObj(p.sd);
      if (p.st) o.st = p.st.map(serStage);
      if (p.sh.length) o.sh = p.sh.map(function (e) { return e[2] ? [e[0], e[1], e[2]] : [e[0], e[1]]; });
      if (p.stat !== 'healthy') o.stat = p.stat;
      var care = {}, hc = false;
      CARE_KEYS.forEach(function (t) {
        var c = p.care[t];
        if (!c) return;
        var x = { u: c.u };
        if (c.i) x.i = c.i;
        if (c.a) x.a = c.a;
        if (c.s) x.s = c.s;
        care[t] = x; hc = true;
      });
      if (hc) o.care = care;
      var h = {}, hh = false;
      TASK_KEYS.forEach(function (t) { if (p.h[t] && Object.keys(p.h[t]).length) { h[t] = encodeDays(p.h[t]); hh = true; } });
      if (hh) o.h = h;
      var hm = {}, hhm = false;
      for (k in p.hm) {
        if (!own(p.hm, k)) continue;
        for (var d in p.hm[k]) if (own(p.hm[k], d)) { hm[k + ':' + dayNum(d).toString(36)] = p.hm[k][d]; hhm = true; }
      }
      if (hhm) o.hm = sortObj(hm);
      if (p.ev.length) o.ev = p.ev.map(function (e) { var x = { id: e.id, k: e.k, d: e.d, u: e.u }; if (e.t) x.t = e.t; if (e.s) x.s = e.s; return x; });
      if (Object.keys(p.xg).length) o.xg = sortObj(p.xg);
      o.c = p.c; o.u = p.u;
      if (p.stu) o.stu = p.stu;
      if (p.shu) o.shu = p.shu;
      if (p.xu) o.xu = p.xu;
      if (p.hu) o.hu = p.hu;
      return o;
    }
    function serialize(st) {
      var types = {}, stats = {}, k;
      for (k in st.types) {
        if (!own(st.types, k)) continue;
        var t = st.types[k], x = { u: t.u };
        if (t.def) x.def = 1;
        else { if (t.n) x.n = t.n; if (t.d) x.d = t.d; x.st = t.st.map(serStage); if (t.lp) x.lp = t.lp; }
        types[k] = x;
      }
      for (k in st.stats) if (own(st.stats, k)) stats[k] = { n: st.stats[k].n, c: st.stats[k].c, u: st.stats[k].u };
      var c = st.cfg;
      return {
        v: 1,
        cfg: { lf: c.lf, ff: c.ff, hemi: c.hemi, place: c.place, lat: c.lat, units: c.units, sm: cloneSM(c.sm), u: c.u },
        types: sortObj(types), stats: sortObj(stats),
        plants: st.plants.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }).map(serPlant),
        beds: st.beds.map(function (b) { var o = { id: b.id, n: b.n, kind: b.kind, w: b.w, h: b.h, cs: b.cs, cells: sortObj(b.cells), o: b.o, u: b.u }; if (b.note) o.note = b.note; return o; }),
        harv: st.harv.map(function (h) { var o = { id: h.id, p: h.p, pn: h.pn, d: h.d, q: h.q, un: h.un, u: h.u }; if (h.n) o.n = h.n; return o; }),
        gone: sortObj(st.gone),
      };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    // Keep a serialized blob under `max` characters of JSON (sync and localStorage both hold it):
    // trims, in order, task days older than a year, journals to the newest 40 entries, cover
    // thumbnails, then task days older than 120 days. Leaves small blobs untouched. → { ser, trimmed }
    function fit(ser, max) {
      max = max || FIT_MAX;
      var len = JSON.stringify(ser).length;
      if (len <= max) return { ser: ser, trimmed: 0, len: len };
      var o = JSON.parse(JSON.stringify(ser)), step = 0, newest = 0;
      (o.plants || []).forEach(function (p) {
        for (var t in p.h || {}) { var ds = String(p.h[t]).split(','); var n = parseInt(ds[ds.length - 1], 36); if (n > newest) newest = n; }
      });
      function days(keep) {
        o.plants.forEach(function (p) {
          for (var t in p.h || {}) {
            var kept = String(p.h[t]).split(',').filter(function (x) { return parseInt(x, 36) >= newest - keep; });
            if (kept.length) p.h[t] = kept.join(','); else delete p.h[t];
          }
        });
      }
      var steps = [
        function () { days(366); },
        function () { o.plants.forEach(function (p) { if (p.ev && p.ev.length > 40) p.ev.length = 40; }); },
        function () { o.plants.forEach(function (p) { delete p.pic; }); },
        function () { days(120); },
      ];
      while (len > max && step < steps.length) { steps[step++](); len = JSON.stringify(o).length; }
      return { ser: o, trimmed: step, len: len };
    }

    // ---- merge: newest edit wins per part; ties go to `remote` --------------------------------
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function clonePlant(p) {
      var c = clone(p);
      // JSON drops nothing here (no undefined values), but keep the null custom stage list.
      c.st = p.st ? p.st.map(copyStage) : null;
      return c;
    }
    function mergePlant(a, b) {
      var h = clonePlant(a.u > b.u ? a : b), k;
      h.c = a.c && b.c ? Math.min(a.c, b.c) : a.c || b.c;
      var sx = a.stu > b.stu ? a : b;
      h.st = sx.st ? sx.st.map(copyStage) : null; h.sl = sx.sl; h.stu = sx.stu;
      var hx = a.shu > b.shu ? a : b;
      h.sh = hx.sh.map(function (e) { return e.slice(); }); h.shu = hx.shu;
      var xx = a.xu > b.xu ? a : b;
      h.stat = xx.stat; h.sn = xx.sn; h.xu = xx.xu;
      h.care = {};
      CARE_KEYS.forEach(function (t) {
        var ca = a.care[t], cb = b.care[t];
        var c = ca && cb ? (ca.u > cb.u ? ca : cb) : ca || cb;
        if (c) h.care[t] = { i: c.i, a: c.a, s: c.s, u: c.u };
      });
      // task days: per day, the newer stamp decides; unstamped days follow the newer history
      var newer = a.hu > b.hu ? a : b;
      h.h = {}; h.hm = {};
      TASK_KEYS.forEach(function (t) {
        var keys = {}, out = {}, hm = {}, any = false;
        [a.h[t], b.h[t], a.hm[t], b.hm[t]].forEach(function (o) { if (o) for (var x in o) if (own(o, x)) keys[x] = 1; });
        for (k in keys) {
          var ta = (a.hm[t] && a.hm[t][k]) || 0, tb = (b.hm[t] && b.hm[t][k]) || 0;
          var src = ta || tb ? (ta > tb ? a : b) : newer;
          if (src.h[t] && src.h[t][k]) { out[k] = 1; any = true; }
          if (ta || tb) hm[k] = Math.max(ta, tb);
        }
        if (any) h.h[t] = out;
        if (Object.keys(hm).length) h.hm[t] = hm;
      });
      h.hu = Math.max(a.hu, b.hu);
      h.xg = {};
      [a.xg, b.xg].forEach(function (g) { for (var x in g) if (own(g, x) && !(h.xg[x] >= g[x])) h.xg[x] = g[x]; });
      var evs = {};
      [a.ev, b.ev].forEach(function (list) { list.forEach(function (e) { if (!own(evs, e.id) || e.u >= evs[e.id].u) evs[e.id] = e; }); });
      h.ev = [];
      for (k in evs) {
        if (!own(evs, k) || (own(h.xg, k) && h.xg[k] >= evs[k].u)) continue;
        var e = evs[k];
        h.ev.push({ id: e.id, k: e.k, d: e.d, t: e.t, s: e.s, u: e.u });
      }
      h.ev.sort(byEv);
      if (h.ev.length > MAX_EV) h.ev.length = MAX_EV;
      return h;
    }
    function mergeList(la, lb, gone, mergeOne, stampOf) {
      var A = {}, B = {}, ids = [], out = [];
      la.forEach(function (x) { A[x.id] = x; ids.push(x.id); });
      lb.forEach(function (x) { B[x.id] = x; if (!own(A, x.id)) ids.push(x.id); });
      ids.forEach(function (id) {
        var a = own(A, id) ? A[id] : null, b = own(B, id) ? B[id] : null;
        var r = a && b ? mergeOne(a, b) : clone(a || b);
        if (own(gone, id) && gone[id] >= stampOf(r)) return;
        out.push(r);
      });
      return out;
    }
    function newerRec(a, b) { return clone(a.u > b.u ? a : b); }
    function merge(local, remote) {
      var out = emptyState(), k;
      out.cfg = clone(local.cfg.u > remote.cfg.u ? local.cfg : remote.cfg);
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      ['types', 'stats'].forEach(function (f) {
        var keys = {};
        [local[f], remote[f]].forEach(function (o) { for (var x in o) if (own(o, x)) keys[x] = 1; });
        for (k in keys) {
          var a = own(local[f], k) ? local[f][k] : null, b = own(remote[f], k) ? remote[f][k] : null;
          var r = a && b ? (a.u > b.u ? a : b) : a || b;
          if (own(out.gone, k) && out.gone[k] >= r.u) continue;
          out[f][k] = clone(r);
          if (f === 'types' && r.st) out[f][k].st = r.st.map(copyStage);
        }
      });
      out.plants = mergeList(local.plants, remote.plants, out.gone, mergePlant, lastEdit).map(function (p) {
        if (p.st === undefined) p.st = null;
        return p;
      });
      out.plants.sort(byPlant);
      if (out.plants.length > MAX_PLANTS) out.plants.length = MAX_PLANTS;
      out.beds = mergeList(local.beds, remote.beds, out.gone, newerRec, function (b) { return b.u; });
      out.beds.sort(byBed);
      out.harv = mergeList(local.harv, remote.harv, out.gone, newerRec, function (h) { return h.u; });
      out.harv.sort(byHarv);
      return out;
    }

    // ---- edits (mutate; stamp edit times in seconds) ------------------------------------------
    function findPlant(st, id) { for (var i = 0; i < st.plants.length; i++) if (st.plants[i].id === id) return st.plants[i]; return null; }
    function findBed(st, id) { for (var i = 0; i < st.beds.length; i++) if (st.beds[i].id === id) return st.beds[i]; return null; }
    var FIELD_KEYS = ['n', 'v', 'lib', 'ty', 'cat', 'ic', 'loc', 'd0', 'src', 'note', 'light', 'soil', 'tags', 'qty', 'germ', 'dtm', 'df', 'sp', 'fr',
      'pet', 'ind', 'how', 'si', 'ds', 'tp', 'fs', 'sk', 'sd', 'goal', 'ad', 'pd', 'pic'];
    function applyFields(p, f, today) {
      var tmp = {};
      FIELD_KEYS.forEach(function (k) { tmp[k] = own(f, k) ? f[k] : p[k]; });
      tmp.id = p.id;
      var n = normPlant(tmp, 0, today, 0);
      FIELD_KEYS.forEach(function (k) { p[k] = n[k]; });
      if (own(f, 'n') && !cleanText(f.n, 60)) p.n = p.n || 'Plant';
    }
    // f: plant fields plus optional care: { t: interval }, stage: id, since: day, last: { t: day }.
    function makePlant(f, id, today, nowS, st) {
      f = f || {};
      var cat = oneOf(f.cat, CAT_KEYS, 'house');
      var p = normPlant({ id: id, n: 'Plant', cat: cat, ty: defaultType(cat), d0: today, ind: cat === 'house' ? 1 : 0 }, 0, today, nowS);
      applyFields(p, f, today);
      p.c = nowS; p.u = nowS;
      if (f.care) TASK_KEYS.forEach(function (t) { var i = clampInt(f.care[t], 0, 3650, 0); if (i) p.care[t] = { i: i, a: today, s: '', u: nowS }; });
      if (f.stage) {
        var R = resolveStages(st || null, p), si = idxOf(R.list, f.stage);
        if (si >= 0) { p.sh = [[f.stage, isKey(f.since) ? f.since : p.d0, R.list[si].n]]; p.shu = nowS; }
      }
      if (f.last) TASK_KEYS.forEach(function (t) { if (isKey(f.last[t]) && p.care[t]) logTask(p, t, f.last[t], nowS); });
      if (f.stat && (own(STATUS, f.stat) || SID_RE.test(f.stat))) { p.stat = f.stat; p.xu = nowS; }
      return p;
    }
    function updatePlant(p, f, today, nowS) { applyFields(p, f, today); p.u = nowS; }
    function addPlant(st, p) { st.plants.push(p); st.plants.sort(byPlant); delete st.gone[p.id]; }
    function removePlant(st, id, nowS) {
      st.plants = st.plants.filter(function (p) { return p.id !== id; });
      st.gone[id] = nowS;
      st.beds.forEach(function (b) {
        var ch = false;
        for (var k in b.cells) if (own(b.cells, k) && b.cells[k] === id) { delete b.cells[k]; ch = true; }
        if (ch) b.u = nowS;
      });
    }
    // Log a task on a day (idempotent). → true when it changed anything.
    function logTask(p, t, day, nowS) {
      if (!own(TASK, t) || !isKey(day)) return false;
      var h = p.h[t] || (p.h[t] = {});
      if (h[day]) return false;
      h[day] = 1;
      (p.hm[t] || (p.hm[t] = {}))[day] = nowS;
      p.hu = Math.max(p.hu, nowS);
      return true;
    }
    function unlogTask(p, t, day, nowS) {
      if (!p.h[t] || !p.h[t][day]) return false;
      delete p.h[t][day];
      if (!Object.keys(p.h[t]).length) delete p.h[t];
      (p.hm[t] || (p.hm[t] = {}))[day] = nowS;
      p.hu = Math.max(p.hu, nowS);
      return true;
    }
    function setCare(p, t, patch, today, nowS) {
      if (CARE_KEYS.indexOf(t) === -1) return;
      var c = p.care[t] || { i: 0, a: '', s: '', u: 0 };
      if (patch.i != null) {
        var i = clampInt(patch.i, 0, 3650, 0);
        if (i && !c.i) c.a = today;         // a task that starts now counts from today
        c.i = i;
      }
      if (patch.s != null) c.s = isKey(patch.s) ? patch.s : '';
      c.u = nowS;
      p.care[t] = c;
    }
    function snooze(p, t, until, nowS) { setCare(p, t, { s: until }, '', nowS); }
    // Enter a stage on a day (history stays in date order; same-day entries keep their order).
    function setStage(p, id, day, nowS, name) {
      if (!isKey(day)) return false;
      var e = [id, day, cleanText(name, 32)];
      var i = p.sh.length;
      while (i > 0 && p.sh[i - 1][1] > day) i--;
      p.sh.splice(i, 0, e);
      p.shu = nowS;
      return true;
    }
    function advance(st, p, day, nowS) {
      var c = current(st, p), j = nextIdx(c.R, c.idx);
      if (c.end || j < 0) return null;
      var s = c.R.list[j];
      if (!p.sh.length) p.sh.push([c.s.id, p.d0, c.s.n]);
      setStage(p, s.id, maxKey(day, c.since), nowS, s.n);
      return s;
    }
    // The day a plant really began: its first stage past “planned” (a plan made in December isn’t a sowing date).
    function startedOn(st, p, c) {
      c = c || current(st, p);
      if (c.s.k === 'plan') return p.d0;
      for (var i = 0; i < p.sh.length; i++) {
        var j = idxOf(c.R.list, p.sh[i][0]);
        if (j < 0 || c.R.list[j].k !== 'plan') return isKey(p.sh[i][1]) ? p.sh[i][1] : p.d0;
      }
      return p.d0;
    }
    function removeStageEntry(p, i, nowS) {
      if (i < 0 || i >= p.sh.length) return false;
      p.sh.splice(i, 1);
      p.shu = nowS;
      return true;
    }
    function setStatus(p, id, note, day, evId, nowS) {
      p.stat = id; p.sn = cleanText(note, 200); p.xu = nowS;
      if (evId && isKey(day)) {
        p.ev.push({ id: evId, k: 's', d: day, t: p.sn, s: id, u: nowS });
        p.ev.sort(byEv);
        if (p.ev.length > MAX_EV) p.ev.length = MAX_EV;
      }
    }
    function addNote(p, id, day, text, nowS) {
      var t = cleanNote(text, 1000);
      if (!t || !isKey(day)) return null;
      var e = { id: id, k: 'n', d: day, t: t, s: '', u: nowS };
      p.ev.push(e); p.ev.sort(byEv);
      if (p.ev.length > MAX_EV) p.ev.length = MAX_EV;
      return e;
    }
    function removeEv(p, id, nowS) {
      var n = p.ev.length;
      p.ev = p.ev.filter(function (e) { return e.id !== id; });
      p.xg[id] = nowS;
      return p.ev.length !== n;
    }
    // Freeze the plant's resolved stages into its own list (then edit it).
    function customizeStages(st, p, nowS) {
      if (p.st) return p.st;
      var R = resolveStages(st, p);
      p.st = R.list.map(copyStage);
      p.st.forEach(function (s) { s.dk = ''; s.io = 0; });
      p.sl = R.loop; p.stu = nowS;
      return p.st;
    }
    function setPlantStages(p, list, loop, nowS) {
      var s = normStages(list);
      p.st = s; p.sl = s && loop && idxOf(s, loop) >= 0 ? loop : ''; p.stu = nowS;
    }
    function resetPlantStages(p, nowS) { p.st = null; p.sl = ''; p.stu = nowS; }
    function setType(st, id, def, nowS) {
      if (!SID_RE.test(id)) return false;
      var s = normStages(def.st);
      if (!s) return false;
      st.types[id] = { n: cleanText(def.n, 40), d: cleanText(def.d, 120), st: s, lp: def.lp && idxOf(s, def.lp) >= 0 ? def.lp : '', def: 0, u: nowS };
      delete st.gone[id];
      return true;
    }
    function resetType(st, id, nowS) {
      if (own(TYPE, id)) st.types[id] = { n: '', d: '', st: null, lp: '', def: 1, u: nowS };
      else { delete st.types[id]; st.gone[id] = nowS; }
    }
    function statusList(st) {
      var out = STATUSES.map(function (s) { return { id: s.id, n: s.n, c: s.c, builtin: true }; });
      Object.keys(st.stats).sort().forEach(function (id) { out.push({ id: id, n: st.stats[id].n, c: st.stats[id].c, builtin: false }); });
      return out;
    }
    function statusOf(st, id) {
      if (own(STATUS, id)) return STATUS[id];
      if (st && own(st.stats, id)) return { id: id, n: st.stats[id].n, c: st.stats[id].c };
      return { id: id, n: 'Unknown', c: 'neutral' };
    }
    function setCfg(st, patch, nowS) {
      var c = st.cfg;
      if (patch.lf != null) c.lf = isMD(patch.lf) ? patch.lf : '';
      if (patch.ff != null) c.ff = isMD(patch.ff) ? patch.ff : '';
      if (patch.hemi != null) c.hemi = patch.hemi === 'S' ? 'S' : 'N';
      if (patch.place != null) c.place = cleanText(patch.place, 80);
      if (patch.lat !== undefined) c.lat = typeof patch.lat === 'number' && isFinite(patch.lat) && Math.abs(patch.lat) <= 90 ? Math.round(patch.lat * 100) / 100 : null;
      if (patch.units != null) c.units = patch.units === 'metric' ? 'metric' : 'us';
      if (patch.sm != null) c.sm = normSM(patch.sm);
      c.u = nowS;
    }

    // ---- beds & spacing --------------------------------------------------------------------------
    function makeBed(f, id, o, nowS) {
      var b = normBed({ id: id, n: f.n, kind: f.kind, w: f.w, h: f.h, cs: f.cs, note: f.note, o: o }, 0);
      b.u = nowS;
      return b;
    }
    function updateBed(b, f, nowS) {
      var n = normBed({ id: b.id, n: f.n != null ? f.n : b.n, kind: f.kind || b.kind, w: f.w != null ? f.w : b.w, h: f.h != null ? f.h : b.h,
        cs: f.cs != null ? f.cs : b.cs, note: f.note != null ? f.note : b.note, o: b.o, cells: b.cells }, 0);
      b.n = n.n; b.kind = n.kind; b.w = n.w; b.h = n.h; b.cs = n.cs; b.note = n.note; b.cells = n.cells; b.u = nowS;
    }
    function setCell(b, x, y, pid, nowS) {
      if (x < 0 || y < 0 || x >= b.w || y >= b.h) return false;
      var k = x + ',' + y;
      if ((b.cells[k] || '') === (pid || '')) return false;
      if (pid) b.cells[k] = pid; else delete b.cells[k];
      b.u = nowS;
      return true;
    }
    function removeBed(st, id, nowS) { st.beds = st.beds.filter(function (b) { return b.id !== id; }); st.gone[id] = nowS; }
    // Square-grid spacing: how many plants share a cell, or how many cells (side × side) one plant needs.
    function spacing(sp, cs) {
      if (!(sp > 0) || !(cs > 0)) return { perCell: 1, side: 1, cells: 1 };
      if (sp <= cs) { var k = Math.max(1, Math.floor(cs / sp + 1e-9)); return { perCell: k * k, side: 1, cells: 1 }; }
      var s = Math.ceil(sp / cs - 1e-9);
      return { perCell: 0, side: s, cells: s * s };
    }
    // Per plant in a bed: cells used, how many plants fit, the plant's quantity, crowding.
    function bedReport(st, b) {
      var counts = {}, out = [];
      for (var k in b.cells) if (own(b.cells, k)) counts[b.cells[k]] = (counts[b.cells[k]] || 0) + 1;
      Object.keys(counts).forEach(function (pid) {
        var p = findPlant(st, pid), n = counts[pid];
        var s = spacing(p ? p.sp : 0, b.cs), fit = s.perCell ? n * s.perCell : Math.floor(n / s.cells);
        out.push({ pid: pid, p: p, cells: n, sp: s, fit: fit, qty: p ? p.qty : 0, crowded: !!p && p.qty > fit });
      });
      out.sort(function (a, b2) { return b2.cells - a.cells || (a.pid < b2.pid ? -1 : 1); });
      return out;
    }

    // ---- harvests ---------------------------------------------------------------------------------
    function toGrams(q, un) { return own(UNITS, un) && UNITS[un].g ? q * UNITS[un].g : 0; }
    function addHarvest(st, f, id, nowS) {
      var h = normHarv({ id: id, p: f.p, pn: f.pn, d: f.d, q: f.q, un: f.un, n: f.n, u: nowS });
      if (!h) return null;
      st.harv.push(h); st.harv.sort(byHarv);
      delete st.gone[id];
      return h;
    }
    function removeHarvest(st, id, nowS) { st.harv = st.harv.filter(function (h) { return h.id !== id; }); st.gone[id] = nowS; }
    function harvestYears(st) {
      var ys = {};
      st.harv.forEach(function (h) { ys[h.d.slice(0, 4)] = 1; });
      return Object.keys(ys).sort();
    }
    // Totals for a year: weekly weight (Mon-based weeks, first to last harvest), per plant.
    function harvestStats(st, year) {
      var list = st.harv.filter(function (h) { return h.d.slice(0, 4) === String(year); });
      var byP = {}, weeks = {}, g = 0, cnt = 0, first = '', last = '';
      list.forEach(function (h) {
        var key = h.p && findPlant(st, h.p) ? h.p : 'n:' + fold(h.pn);
        var rec = byP[key] || (byP[key] = { key: key, n: h.p && findPlant(st, h.p) ? plantLabel(findPlant(st, h.p)) : h.pn, g: 0, pc: 0, bunch: 0, k: 0 });
        var gr = toGrams(h.q, h.un);
        rec.k++;
        if (gr) { rec.g += gr; g += gr; var w = weekStart(h.d); weeks[w] = (weeks[w] || 0) + gr; first = minKey(first, w); last = maxKey(last, w); }
        else { rec[h.un] += h.q; cnt += h.q; }
      });
      var wl = [];
      if (first) for (var w2 = first; w2 <= last; w2 = addDays(w2, 7)) wl.push({ wk: w2, g: weeks[w2] || 0 });
      var plants = Object.keys(byP).map(function (k) { return byP[k]; }).sort(function (a, b) { return b.g - a.g || (b.pc + b.bunch) - (a.pc + a.bunch) || (a.n < b.n ? -1 : 1); });
      return { n: list.length, g: g, count: cnt, weeks: wl, plants: plants, entries: list };
    }
    function fmtWeight(g, units) {
      if (units === 'metric') return g >= 1000 ? (Math.round(g / 100) / 10) + ' kg' : Math.round(g) + ' g';
      var lb = g / 453.592;
      return lb >= 1 ? (Math.round(lb * 10) / 10) + ' lb' : (Math.round(g / 28.3495 * 10) / 10) + ' oz';
    }
    function fmtLen(cm, units) {
      if (!(cm > 0)) return '';
      if (units === 'metric') return cm >= 100 ? (Math.round(cm / 10) / 10) + ' m' : cm + ' cm';
      var inch = cm / 2.54;
      return inch >= 36 ? (Math.round(inch / 12 * 2) / 2) + ' ft' : Math.round(inch) + ' in';
    }
    function fmtTemp(c, units) { return units === 'metric' ? Math.round(c) + '°C' : Math.round(c * 9 / 5 + 32) + '°F'; }

    // Plant fields from a library entry (the plant keeps its own copy, so the library is optional later).
    function libFields(e, soilText) {
      var f = { n: e.n, lib: e.id, ty: e.ty, cat: e.cat, ic: e.ic, germ: e.germ, dtm: e.dtm, df: e.df, sp: e.sp, fr: e.fr, pet: e.pet,
        ind: e.ind ? 1 : 0, how: e.how, si: e.si, ds: e.ds, tp: e.tp, fs: e.fs, sk: (e.sk || []).slice(), sd: {}, goal: e.goal || '',
        light: own(LIGHT, e.light) ? LIGHT[e.light] : '', soil: soilText || '', care: {} };
      for (var k in e.sd) if (own(e.sd, k)) f.sd[k] = e.sd[k];
      TASK_KEYS.forEach(function (t) { if (e.care && e.care[t]) f.care[t] = e.care[t]; });
      return f;
    }

    // ---- labels & summaries ------------------------------------------------------------------------
    function plantLabel(p) { return p.n + (p.v ? ' · ' + p.v : ''); }
    // "Water Monstera", "Check Fern for pests"; done: "Watered Monstera", "Checked Fern for pests".
    function taskText(t, label, done) {
      if (t === 'x') return (done ? 'Checked ' : 'Check ') + label + ' for pests';
      if (t === 's') return (done ? 'Sowed more ' : 'Sow more ') + label;
      return (done ? TASK[t].verb : TASK[t].n) + ' ' + label;
    }
    function icon(p) { return p.ic || (own(CAT, p.cat) ? CAT[p.cat].ic : '🌱'); }
    function mdCell(s) { return String(s).replace(/\\/g, '\\\\').replace(/\|/g, '\\|'); }
    function dueWord(days) { return days < 0 ? (-days === 1 ? '1 day overdue' : -days + ' days overdue') : days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days'; }
    function itemText(st, x) {
      if (x.kind === 'task') return taskText(x.t, plantLabel(x.p));
      if (x.kind === 'stage') return plantLabel(x.p) + ': ready for ' + x.next.n + '?';
      var how = x.p.how === 'indoor' ? 'Start ' + plantLabel(x.p) + ' indoors' : x.p.how === 'direct' ? 'Sow ' + plantLabel(x.p) : 'Plant ' + plantLabel(x.p);
      return how + (x.win && x.win[1] !== x.win[0] ? ' (window until ' + fmtDM(x.win[1]) + ')' : '');
    }
    function summaryToday(st, today) {
      var d = dueItems(st, today, 0);
      var items = d.items.filter(function (x) { return x.due <= today; });
      if (!items.length) return '';
      var out = ['**Garden · ' + fmtDay(today, true) + '** — ' + items.length + ' to do' + (d.over ? ' (' + d.over + ' overdue)' : '')];
      groupByLoc(items).forEach(function (g) {
        out.push('', '**' + g.loc + '**');
        g.items.forEach(function (x) {
          var ic = x.kind === 'task' ? TASK[x.t].ic : x.kind === 'stage' ? '🌿' : '🌱';
          out.push('- [ ] ' + ic + ' ' + itemText(st, x) + (x.days < 0 ? ' · ' + dueWord(x.days) : ''));
        });
      });
      return out.join('\n');
    }
    function summaryPlant(st, p, today) {
      var c = current(st, p), pr = progress(st, p, today), s = statusOf(st, p.stat), out = [];
      out.push('**' + icon(p) + ' ' + plantLabel(p) + '**');
      var meta = [];
      if (own(CAT, p.cat)) meta.push(CAT[p.cat].n);
      if (p.loc) meta.push(p.loc);
      meta.push((c.s.k === 'plan' ? 'added ' : 'since ') + fmtDM(startedOn(st, p, c), true));
      out.push(meta.join(' · '));
      out.push('', '- Stage: ' + c.s.n + (c.end ? '' : ' (' + (pr.idx + 1) + ' of ' + pr.n + ', since ' + fmtDM(c.since) + ')'));
      out.push('- Status: ' + s.n + (p.sn ? ' — ' + p.sn : ''));
      if (p.light) out.push('- Light: ' + p.light);
      if (p.soil) out.push('- Soil: ' + p.soil);
      var rows = [];
      TASK_KEYS.forEach(function (t) {
        var f = taskInfo(st, p, t, today, c);
        if (!f.base) return;
        rows.push('| ' + TASK[t].ic + ' ' + TASK[t].n + ' | ' + (f.on ? 'every ' + f.i + ' d' : 'paused') + ' | ' + (f.last ? fmtDM(f.last) : '–') + ' | ' + (f.on ? rel(f.due, today) : '–') + ' |');
      });
      if (rows.length) out.push('', '| Care | Interval | Last | Next |', '|:--|:--|:--|:--|', rows.join('\n'));
      var proj = project(st, p, today).filter(function (x) { return x.proj; }).slice(0, 4);
      if (proj.length) out.push('', 'Next: ' + proj.map(function (x) { return x.n + ' ~' + fmtDM(x.from); }).join(' → '));
      if (p.note) out.push('', p.note);
      return out.join('\n');
    }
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
    // The daily reminder: once per device per day, from `hour` on, when something is due.
    function reminder(st, today, hourNow, lastDay, hour) {
      if (lastDay === today || hourNow < (hour == null ? 8 : hour)) return null;
      var d = dueItems(st, today, 0), n = d.due;
      if (!n) return null;
      var tasks = d.items.filter(function (x) { return x.due <= today; });
      var names = [], seen = {};
      tasks.forEach(function (x) { if (!seen[x.p.id] && names.length < 3) { seen[x.p.id] = 1; names.push(x.p.n); } });
      return { title: '🪴 ' + n + ' garden task' + (n === 1 ? '' : 's') + ' today' + (d.over ? ' · ' + d.over + ' overdue' : ''), body: names.join(', ') + (Object.keys(seen).length < tasks.length && tasks.length > 3 ? '…' : '') };
    }

    return {
      DAY: DAY, MON: MON, DOW: DOW, PALETTE: PALETTE, TASKS: TASKS, TASK: TASK, TASK_KEYS: TASK_KEYS, CATS: CATS, CAT: CAT, CAT_KEYS: CAT_KEYS,
      STATUSES: STATUSES, STATUS: STATUS, LIGHT: LIGHT, WATER: WATER, HUMID: HUMID, FROST: FROST, HOWS: HOWS, UNITS: UNITS, UNIT_KEYS: UNIT_KEYS,
      DEFAULT_SM: DEFAULT_SM, SEASONS: SEASONS, TYPES: TYPES, TYPE: TYPE, TYPE_KEYS: TYPE_KEYS, END: END, PIC_MAX: PIC_MAX, MAX_PLANTS: MAX_PLANTS,
      toMs: toMs, fromMs: fromMs, isKey: isKey, addDays: addDays, diffDays: diffDays, localKey: localKey, dow: dow, weekStart: weekStart,
      dayNum: dayNum, fromDayNum: fromDayNum, nextMidnight: nextMidnight, isMD: isMD, mdKey: mdKey, doyNL: doyNL, mdFromDoy: mdFromDoy,
      fmtDay: fmtDay, fmtDM: fmtDM, fmtMD: fmtMD, rel: rel, season: season, seasonName: seasonName, maxKey: maxKey, minKey: minKey,
      cleanText: cleanText, cleanNote: cleanNote, clampInt: clampInt, fold: fold, hash: hash,
      S: S, normStages: normStages, typeOf: typeOf, typeList: typeList, defaultType: defaultType, resolveStages: resolveStages, current: current,
      nextIdx: nextIdx, idxOf: idxOf, startedOn: startedOn, stageName: stageName, project: project, progress: progress, restSpan: restSpan, stageEnd: stageEnd,
      frostFor: frostFor, seasonFrost: seasonFrost, windows: windows, planWindow: planWindow, planDate: planDate, frostFromLat: frostFromLat, frostFromDaily: frostFromDaily,
      taskDays: taskDays, lastDone: lastDone, taskInfo: taskInfo, inSowSeason: inSowSeason, activePlants: activePlants, groupOf: groupOf,
      dueItems: dueItems, groupByLoc: groupByLoc, nextDue: nextDue, NEVER: NEVER,
      emptyState: emptyState, normalize: normalize, serialize: serialize, same: same, fit: fit, merge: merge, mergePlant: mergePlant, lastEdit: lastEdit,
      encodeDays: encodeDays, decodeDays: decodeDays,
      findPlant: findPlant, findBed: findBed, makePlant: makePlant, updatePlant: updatePlant, addPlant: addPlant, removePlant: removePlant,
      logTask: logTask, unlogTask: unlogTask, setCare: setCare, snooze: snooze, setStage: setStage, advance: advance, removeStageEntry: removeStageEntry,
      setStatus: setStatus, addNote: addNote, removeEv: removeEv, customizeStages: customizeStages, setPlantStages: setPlantStages,
      resetPlantStages: resetPlantStages, setType: setType, resetType: resetType, statusList: statusList, statusOf: statusOf, setCfg: setCfg,
      makeBed: makeBed, updateBed: updateBed, setCell: setCell, removeBed: removeBed, spacing: spacing, bedReport: bedReport,
      toGrams: toGrams, addHarvest: addHarvest, removeHarvest: removeHarvest, harvestYears: harvestYears, harvestStats: harvestStats,
      fmtWeight: fmtWeight, fmtLen: fmtLen, fmtTemp: fmtTemp,
      plantLabel: plantLabel, taskText: taskText, icon: icon, mdCell: mdCell, dueWord: dueWord, itemText: itemText, summaryToday: summaryToday, summaryPlant: summaryPlant,
      insertPlan: insertPlan, reminder: reminder, validPic: validPic, libFields: libFields,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined' || window.__cadeGarden) return;

  // =========================================================================
  // Data and the daily reminder. The widget itself is registered by the boot
  // file, garden.js, which loads this file.
  // =========================================================================
  var Cade = window.Cade, boot = window.__cadeGardenBoot;
  var BASE = (boot && boot.base) || './txt/widgets/garden/';
  var SHADOW_KEY = 'cade-garden-shadow';
  var LOCAL_KEY = 'cade-garden-local';      // this device: { rem, hour, remDay, view, hu } (the boot file reads rem, hour, remDay)
  var HINT_KEY = 'cade-garden-hint';        // for the boot file: { r: revision, nd: first due day seen here, d: 1 = edits a newer copy may lack }
  var NAME = 'Plants & Garden';

  var blob = null, state = null, local = null, subs = [];
  var saveT = 0, remT = 0, bgOn = false, dirty = false, hintMark = '';

  function nowS() { return Math.floor(Date.now() / 1000); }
  function today() { return Model.localKey(new Date()); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }

  // ---- device-local prefs ------------------------------------------------------
  function loadLocal() {
    var l = null;
    try { l = JSON.parse(Cade.store.get(LOCAL_KEY) || 'null'); } catch (e) {}
    local = { rem: true, hour: 9, remDay: '', view: 'grid' };
    if (l && typeof l === 'object') {
      if (typeof l.rem === 'boolean') local.rem = l.rem;
      if (typeof l.hour === 'number' && l.hour >= 0 && l.hour <= 23) local.hour = Math.floor(l.hour);
      if (Model.isKey(l.remDay)) local.remDay = l.remDay;
      if (l.view === 'list' || l.view === 'grid') local.view = l.view;
      if (typeof l.hu === 'string' && Model.UNIT_KEYS.indexOf(l.hu) !== -1) local.hu = l.hu;
    }
  }
  function saveLocal() { try { Cade.store.set(LOCAL_KEY, JSON.stringify(local)); } catch (e) {} }

  // ---- synced blob + shadow (debounced writes, flushed when the page hides) -------
  function load() {
    var ns = nowS(), t = today(), shadow = null;
    blob = Cade.syncedBlob('garden', { onChange: onRemote });     // takes over from the boot file
    var cur = Model.normalize(blob.get(), t, ns);
    try { shadow = JSON.parse(Cade.store.get(SHADOW_KEY) || 'null'); } catch (e) {}
    try { hintMark = Cade.store.get(HINT_KEY) || ''; dirty = !!(JSON.parse(hintMark || 'null') || {}).d; } catch (e) {}
    state = shadow ? Model.merge(Model.normalize(shadow, t, ns), cur) : cur;
    // A remote copy replaced this device's data while the widget wasn't loaded: put the local edits back.
    // (A copy without a revision predates the boot hints: write it once so the boot file can read them.)
    if ((shadow && !Model.same(state, cur)) || (state.plants.length && !rev())) persistNow();
    else {
      if (boot && boot.remote) dirty = false;    // loaded for a synced copy, and it already holds everything here
      refreshHint(t);
    }
  }
  function rev() { var d = blob && blob.get(); return d && typeof d.r === 'string' ? d.r : ''; }
  // The boot file's hint, kept current: which revision it describes, the first day something is due
  // as seen here, and whether this device has edits a newer copy from elsewhere may lack.
  function writeHint(r, nd, d) {
    dirty = !!d;
    var v = JSON.stringify({ r: r, nd: nd, d: dirty ? 1 : 0 });
    if (v === hintMark) return;
    hintMark = v;
    try { Cade.store.set(HINT_KEY, v); } catch (e) {}
  }
  function refreshHint(t) {
    if (!state || saveT) return;                                  // a pending write brings its own
    var h = null, r = rev();
    try { h = JSON.parse(hintMark || 'null'); } catch (e) {}
    if (h && h.r === r && !h.d === !dirty && Model.isKey(h.nd) && h.nd > t) return;   // still says nothing is due yet
    writeHint(r, Model.nextDue(state, t), dirty);
  }
  function persistNow() {
    clearTimeout(saveT); saveT = 0;
    if (!state) return;
    var ser = Model.fit(Model.serialize(state)).ser, t = today();
    ser.r = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    ser.nd = Model.nextDue(state, t);
    try { blob.set(ser); } catch (e) {}
    try { Cade.store.set(SHADOW_KEY, JSON.stringify(ser)); } catch (e) {}
    writeHint(ser.r, ser.nd, 1);
  }
  function persist() {
    clearTimeout(saveT);
    saveT = setTimeout(persistNow, 350);
    rearm();
  }
  function flush() { if (saveT) persistNow(); }
  function onRemote(data) {
    var remote = Model.normalize(data, today(), nowS());
    if (!state) state = Model.emptyState();
    state = Model.merge(state, remote);
    if (!Model.same(state, remote)) persist();
    else {
      // Everything this device had is in the copy: nothing left for the boot file to merge back.
      try { Cade.store.set(SHADOW_KEY, JSON.stringify(Model.serialize(state))); } catch (e) {}
      if (!saveT) writeHint(rev(), Model.nextDue(state, today()), 0);
    }
    emit('remote');
  }
  function emit(why) { subs.slice().forEach(function (fn) { try { fn(why); } catch (e) { console.warn(e); } }); }
  function onChange(fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; }

  // ---- the daily reminder (once a day per device, while the app is open) -----------
  function notifyOk() { try { return !!window.Notification && Notification.permission === 'granted'; } catch (e) { return false; } }
  // The one place a reminder is shown: a system notification when allowed (through the shared
  // CadeAlerts API, so it goes via the service worker and a tap opens the garden), else a toast
  // while the page is visible. → true when it was shown.
  function notify(title, body) {
    if (notifyOk()) {
      var CA = window.CadeAlerts;
      if (CA && typeof CA.notify === 'function') {
        try {
          Promise.resolve(CA.notify('🌱 ' + title, { body: body, tag: 'cade-garden', data: { kind: 'cade-garden' },
            onClick: function () { open(); } })).catch(function () {});
          return true;
        } catch (e) {}
      }
      try { new Notification(title, { body: body, tag: 'cade-garden' }); return true; } catch (e) {}
    }
    if (document.hidden) return false;
    toast(title + (body ? ' · ' + body : ''), 'info', 5000);
    return true;
  }
  function checkReminder() {
    clearTimeout(remT); remT = 0;
    if (!state || !local.rem) return;
    var d = new Date(), t = Model.localKey(d);
    var r = Model.reminder(state, t, d.getHours(), local.remDay, local.hour);
    // Nothing could be shown (a hidden tab without notifications): try again when it is visible.
    if (r && notify(r.title, r.body)) { local.remDay = t; saveLocal(); }
    refreshHint(t);
    // Next look: at the reminder hour, the next midnight, or in an hour, whichever is first.
    var at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), local.hour, 0, 5).getTime();
    var next = Math.min(at > d.getTime() ? at : Infinity, Model.nextMidnight(d.getTime()) + 5000, d.getTime() + 3600e3);
    remT = setTimeout(checkReminder, Math.max(5000, next - d.getTime()));
  }
  function onVis() {
    if (document.hidden) flush();
    else checkReminder();
  }
  // Background work runs only while there is something to look after.
  function rearm() {
    var want = !!(state && state.plants.length && local.rem);
    if (want && !bgOn) {
      bgOn = true;
      document.addEventListener('visibilitychange', onVis);
      setTimeout(checkReminder, 3000);
    } else if (!want && bgOn) {
      bgOn = false;
      document.removeEventListener('visibilitychange', onVis);
      clearTimeout(remT); remT = 0;
    }
  }
  window.addEventListener('pagehide', flush);

  // ---- lazy files: the panel and the plant library --------------------------------
  function loadScript(file, ready) {
    return new Promise(function (resolve, reject) {
      if (ready()) { resolve(); return; }
      var s = document.createElement('script');
      s.src = BASE + file;
      s.async = true;
      s.onload = function () { ready() ? resolve() : reject(new Error(file + ' missing')); };
      s.onerror = function () { reject(new Error('load failed: ' + file)); };
      document.head.appendChild(s);
    });
  }
  // The panel's stylesheet, resolved once it applies (or fails, or after 4 s): the panel is
  // drawn only after it, so it never shows unstyled. Not in the manifest's css (startup cost).
  function loadCss(id, file) {
    return new Promise(function (resolve) {
      var href = new URL(BASE + file, location.href).href;
      var l = document.getElementById(id) || [].filter.call(document.querySelectorAll('link[rel="stylesheet"]'), function (x) { return x.href === href; })[0];
      var t = setTimeout(resolve, 4000);
      var done = function () { clearTimeout(t); resolve(); };
      if (l) { if (l.sheet) done(); else { l.addEventListener('load', done); l.addEventListener('error', done); } return; }
      l = document.createElement('link');
      l.id = id; l.rel = 'stylesheet'; l.href = href;
      l.onload = l.onerror = done;
      document.head.appendChild(l);
    });
  }
  var uiLoad = null, libLoad = null;
  function loadUI() {
    if (api.ui) return Promise.resolve();
    if (uiLoad) return uiLoad;
    uiLoad = Promise.all([loadCss('gd-css', 'garden.css'), loadScript('garden-ui.js', function () { return !!api.ui; })])
      .then(function () {}, function (e) { uiLoad = null; throw e; });
    return uiLoad;
  }
  function loadLib() {
    if (api.lib) return Promise.resolve(api.lib);
    if (!libLoad) {
      libLoad = loadScript('garden-lib.js', function () { return !!window.__cadeGardenLib; }).then(function () {
        api.lib = window.__cadeGardenLib;
        return api.lib;
      }, function (e) { libLoad = null; throw e; });
    }
    return libLoad;
  }
  function open() {
    if (!state) load();
    loadUI().then(function () { api.ui.open(); }, function () { toast('Couldn’t load Plants & Garden — check the connection', 'error', 3000); });
  }
  function close() { if (api.ui) api.ui.close(); }

  var api = {
    Model: Model, base: BASE, name: NAME,
    state: function () { return state; },
    persist: persist, persistNow: persistNow, flush: flush,
    local: function () { return local; }, saveLocal: saveLocal,
    onChange: onChange, checkReminder: checkReminder, rearm: rearm, notify: notify,
    loadLib: loadLib, lib: null, ui: null,
    open: open, close: close,
  };
  window.__cadeGarden = api;

  loadLocal();
  load();
  rearm();
})();
