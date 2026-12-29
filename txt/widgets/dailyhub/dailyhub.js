/* Daily Hub — every daily puzzle and daily activity in Cade.txt in one place:
 * today's status, streaks, and a calendar of completions.
 *
 * READING, NOT OWNING. Each daily keeps its own state in Cade.store; the
 * adapters below only read it and turn it into one shape:
 *   { st: 'none' | 'progress' | 'done' | 'failed', r: result, note, label,
 *     days: { 'YYYY-MM-DD': { v, r } }, own: { best } }
 * v = 2 a finished daily (solved, played, seen, claimed); v = 1 tried but not
 * solved (a lost Word Guess, a missed chess daily, a revealed grid).
 * Where a widget keeps no per-day history, its streak fields still give the
 * run of days they cover (a 5-day streak ending Friday = Monday to Friday),
 * and six widgets add one entry per finished daily to the shared log
 * Cade.store 'cade-daily-log' (Word Guess, Sudoku, Mini Crossword, Word of the
 * Day, Redline Run, Street Heat):
 *   { <id>: { 'YYYY-MM-DD': { r: '3/6' } | { r: 'X/6', f: 1 } } }
 *
 * HISTORY FOLLOWS THE ACCOUNT. Cade.syncedBlob('dailyhub') holds the union of
 * every day any device has seen, per daily, as one digit per day from a start
 * date (0 none, 1 tried, 2 done; the last ~400 days), plus the settings (which
 * dailies show, their order, the first day of the week) stamped with an edit
 * time. Core sync is whole-blob last-write-wins, so a newer remote copy is
 * merged with ours (union of days, newest settings) and pushed back when ours
 * added something. Shape (v1):
 *   { v: 1, t: secs, vis: { <id>: bool }, order: [ids], wk: 0 | 1,
 *     hist: { <id>: 'YYYY-MM-DD:0122…' } }
 *
 * DAYS are local calendar dates ('YYYY-MM-DD'), as every daily here uses;
 * arithmetic runs on the key strings through UTC, so DST and travel never shift
 * a day. The panel refreshes when it gets focus, every 20 s while visible, and
 * at local midnight.
 *
 * The Model is DOM-free and unit-tested by dailyhub.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5;
    var KEEP = 400;          // days of history kept in the synced blob (and the log)
    var RECENT = 30;         // an extra daily shows itself when played within this many days
    var LOG_KEY = 'cade-daily-log';
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var ID_RE = /^[a-z0-9-]{1,24}$/;
    var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function obj(o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : null; }
    function num(v) { v = +v; return isFinite(v) ? v : 0; }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function each(o, fn) { o = obj(o); if (o) for (var k in o) if (own(o, k)) fn(k, o[k]); }

    // ---- day keys ----------------------------------------------------------------
    function toNum(k) { var m = KEY_RE.exec(k); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY) : NaN; }
    function fromNum(n) { var d = new Date(n * DAY); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
    function isKey(k) {
      if (typeof k !== 'string' || !KEY_RE.test(k)) return false;
      var n = toNum(k);
      return n >= 0 && +k.slice(0, 4) < 2200 && fromNum(n) === k;
    }
    function addDays(k, n) { return fromNum(toNum(k) + n); }
    function diffDays(a, b) { return toNum(a) - toNum(b); }
    function dow(k) { return ((toNum(k) + 4) % 7 + 7) % 7; }            // 0 = Sunday (1970-01-01 was a Thursday)
    // The local calendar day of a moment (the device's time zone).
    function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    // Milliseconds until the next local midnight (23 or 25 hours away across DST changes).
    function msToMidnight(now) {
      now = now || new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime() - now.getTime();
    }
    function monthOf(k) { return k.slice(0, 7); }
    function shiftMonth(ym, n) {
      var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n;
      y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
      return y + '-' + p2(m + 1);
    }
    function daysInMonth(ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(); }
    // Weeks of a month for a calendar: rows of 7 { key, d, inMonth }, starting on `wk` (0 Sun, 1 Mon).
    function monthGrid(ym, wk) {
      var first = ym + '-01', lead = (dow(first) - (wk ? 1 : 0) + 7) % 7, len = daysInMonth(ym);
      var start = toNum(first) - lead, cells = Math.ceil((lead + len) / 7) * 7, rows = [], row = null;
      for (var i = 0; i < cells; i++) {
        if (i % 7 === 0) rows.push(row = []);
        var k = fromNum(start + i);
        row.push({ key: k, d: +k.slice(8), inMonth: k.slice(0, 7) === ym });
      }
      return rows;
    }
    function weekdays(wk) { var out = []; for (var i = 0; i < 7; i++) out.push(DOW3[(i + (wk ? 1 : 0)) % 7]); return out; }
    function fmtDay(k, long) {
      var n = dow(k), m = +k.slice(5, 7) - 1, d = +k.slice(8);
      return long ? DOW3[n] + ', ' + MON3[m] + ' ' + d : MON3[m] + ' ' + d;
    }
    function fmtMonth(ym) { return MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }

    // ---- result formatting -------------------------------------------------------
    function fmtSecs(s) {
      s = Math.max(0, Math.round(num(s)));
      var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
      s %= 60;
      return (h ? h + ':' + p2(m) : m) + ':' + p2(s);
    }
    function fmtMs(ms) { return fmtSecs(Math.floor(num(ms) / 1000)); }
    function fmtInt(n) { return String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
    function fmtRace(t) { t = Math.max(0, num(t)); var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }
    function fmtLb(w) { w = num(w); return (w >= 100 ? String(Math.round(w)) : w >= 10 ? w.toFixed(1) : w.toFixed(2)) + ' lb'; }
    function stars(s) { s = Math.max(0, Math.min(3, Math.floor(num(s)))); return new Array(s + 1).join('★') + new Array(4 - s).join('☆'); }
    function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

    // ---- streaks -----------------------------------------------------------------
    // Days in a row whose value is ≥ min, ending today — or yesterday while today
    // is still open — and the longest run anywhere. map: { key: value }.
    function streaks(map, today, min) {
      min = min || 2;
      var ns = [], has = {};
      each(map, function (k, v) { if (num(v) >= min && isKey(k)) { var n = toNum(k); ns.push(n); has[n] = 1; } });
      ns.sort(function (a, b) { return a - b; });
      var best = 0, run = 0, prev = NaN;
      for (var i = 0; i < ns.length; i++) { run = ns[i] === prev + 1 ? run + 1 : 1; if (run > best) best = run; prev = ns[i]; }
      // today still open → yesterday's run is alive; today finished below min (a miss) → it's over
      var t = toNum(today), d = has[t] ? t : num(map && map[today]) > 0 ? NaN : t - 1, cur = 0;
      while (has[d]) { cur++; d--; }
      return { cur: cur, best: best, last: ns.length ? fromNum(ns[ns.length - 1]) : '' };
    }
    // A widget's own "streak n, last day L" means L-n+1 … L were all done.
    function inferRun(days, last, n) {
      n = Math.floor(num(n));
      if (!isKey(last) || n < 1) return;
      n = Math.min(n, KEEP);
      for (var i = 0; i < n; i++) {
        var k = addDays(last, -i), c = days[k];
        if (!c) days[k] = { v: 2, r: '' };
        else if (c.v < 2) c.v = 2;
      }
    }

    // ---- per-day history: one digit per day from a start date -------------------------
    function encodeDays(map, today) {
      var hi = toNum(today) + 1, lo = hi - KEEP, ns = [];
      each(map, function (k, v) { if (isKey(k) && num(v) > 0) { var n = toNum(k); if (n >= lo && n <= hi) ns.push(n); } });
      if (!ns.length) return '';
      ns.sort(function (a, b) { return a - b; });
      var s = '';
      for (var i = ns[0]; i <= ns[ns.length - 1]; i++) { var v = num(map[fromNum(i)]); s += v >= 2 ? '2' : v >= 1 ? '1' : '0'; }
      return fromNum(ns[0]) + ':' + s;
    }
    function decodeDays(str) {
      var out = {}, m = typeof str === 'string' ? /^(\d{4}-\d{2}-\d{2}):([012]{1,1000})$/.exec(str) : null;
      if (!m || !isKey(m[1])) return out;
      var n0 = toNum(m[1]);
      for (var i = 0; i < m[2].length; i++) { var c = m[2].charCodeAt(i) - 48; if (c > 0) out[fromNum(n0 + i)] = c; }
      return out;
    }
    function mergeDays(a, b) {
      var out = {};
      each(a, function (k, v) { if (num(v) > 0) out[k] = Math.min(2, num(v)); });
      each(b, function (k, v) { v = Math.min(2, num(v)); if (v > (out[k] || 0)) out[k] = v; });
      return out;
    }

    // ---- the shared log ('cade-daily-log', written by the widgets' one-line hooks) --
    function normLog(o) {
      var out = {};
      each(o, function (id, src) {
        if (!ID_RE.test(id) || !obj(src)) return;
        var dst = {};
        each(src, function (k, e) {
          if (!isKey(k)) return;
          if (typeof e === 'string') dst[k] = { v: 2, r: e.slice(0, 40) };
          else if (obj(e)) dst[k] = { v: e.f ? 1 : 2, r: typeof e.r === 'string' ? e.r.slice(0, 40) : typeof e.r === 'number' && isFinite(e.r) ? String(e.r) : '' };
          else if (e === true || e === 1) dst[k] = { v: 2, r: '' };
        });
        out[id] = dst;
      });
      return out;
    }
    // Drop entries older than KEEP days → the trimmed object, or null when nothing changed.
    function trimLog(raw, today) {
      if (!obj(raw)) return null;
      var lo = toNum(today) - KEEP, changed = false, out = {};
      each(raw, function (id, src) {
        if (!obj(src)) { changed = true; return; }
        var d = {};
        each(src, function (k, e) { if (isKey(k) && toNum(k) < lo) changed = true; else d[k] = e; });
        out[id] = d;
      });
      return changed ? out : null;
    }

    // ---- adapters: one per daily ---------------------------------------------------
    // id: our key (= the widget's folder), name: the palette command that opens it,
    // title: shown on the card, icon: fallback (the widget's registered icon wins),
    // core: shown unless hidden (the others show once played), what(today): a hint
    // while not started, done/fail: the chip words, read(env) → status.
    // env: { json(storeKey) → parsed value or null, today: 'YYYY-MM-DD' }.
    function blank() { return { st: 'none', r: '', note: '', label: '', days: {}, own: { best: 0 } }; }
    function J(env, k) { return obj(env.json(k)) || {}; }
    function str(v) { return typeof v === 'string' ? v : ''; }
    var CAP = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
    // Mirrors of a few widget constants, only for the "not started" hints.
    var SUDOKU_LEVEL = ['hard', 'easy', 'easy', 'medium', 'medium', 'hard', 'expert'];   // sudoku.js DAILY_LEVEL, Sun…Sat
    var FLOW_SIZE = [8, 6, 7, 8, 9, 10, 7];                                               // flowlines.js DAILY_SIZES, Sun…Sat
    function cryptoDiff(k) { var d = dow(k); return d === 0 ? 'easy' : d >= 5 ? 'hard' : 'medium'; }   // cryptogram.js dailyDiff
    var CRYPTO_GIVEN = { easy: 3, medium: 1, hard: 0 };
    var WORDLE_EPOCH = '2026-01-01', LADDER_EPOCH = '2024-01-01';

    var ADAPTERS = [
      {
        id: 'crossword', name: 'Mini Crossword', title: 'Mini Crossword', icon: '▦', kind: 'puzzle', core: true,
        what: function () { return '5×5 mini'; }, fail: 'Revealed',
        read: function (env) {
          var out = blank(), t = env.today, st = J(env, 'cade-xword-stats'), pg = J(env, 'cade-xword-progress'), pr = J(env, 'cade-xword-prefs');
          if (st.last === t) out.st = 'done';
          // the puzzle last opened from today's daily slot (prefs.date is that day)
          var rec = pr.date === t && pr.idx != null ? obj(pg[pr.idx]) : null;
          if (rec) {
            if (+rec.d === 1) { out.st = 'done'; out.r = fmtMs(rec.t); }
            else if (+rec.d === 2) { if (out.st !== 'done') { out.st = 'failed'; out.r = fmtMs(rec.t); } }
            else if (out.st === 'none' && /[A-Z]/.test(str(rec.g))) { out.st = 'progress'; out.r = fmtMs(rec.t); }
          }
          inferRun(out.days, st.last, st.streak);
          out.own.best = num(st.max);
          return out;
        }
      },
      {
        id: 'cryptogram', name: 'Cryptogram', title: 'Cryptogram', icon: '🔐', kind: 'puzzle', core: true,
        what: function (t) { return CAP[cryptoDiff(t)] + ' quote'; },
        read: function (env) {
          var out = blank(), t = env.today, d = obj(J(env, 'cade-cryptogram-stats').daily) || {};
          each(d.days, function (k, v) {
            if (isKey(k) && obj(v)) out.days[k] = { v: 2, r: fmtSecs(v.t) + (num(v.s) ? ' · ' + fmtInt(v.s) + ' pts' : '') };
          });
          var td = obj(obj(d.days) && d.days[t]);
          if (td) {
            out.st = 'done'; out.r = fmtSecs(td.t);
            out.note = (num(td.s) ? fmtInt(td.s) + ' pts' : '') + (num(td.h) ? (num(td.s) ? ' · ' : '') + plural(num(td.h), 'hint') : '');
          } else {
            var sl = J(env, 'cade-cryptogram-daily'), ds = obj(sl.desc);
            if (ds && ds.kind === 'daily' && ds.date === t && !sl.done) {
              var filled = obj(sl.g) ? Object.keys(sl.g).length : 0, given = CRYPTO_GIVEN[ds.diff] || 0;
              if (filled > given || num(sl.t) > 3000 || (Array.isArray(sl.hints) && sl.hints.length) || num(sl.checks)) { out.st = 'progress'; out.r = fmtMs(sl.t); }
            }
          }
          inferRun(out.days, d.last, d.streak);
          out.own.best = num(d.best);
          return out;
        }
      },
      {
        id: 'wordle', name: 'Word Guess', title: 'Word Guess', icon: '🟩', kind: 'puzzle', core: true,
        what: function () { return 'Five letters, six tries'; }, fail: 'Missed',
        read: function (env) {
          var out = blank(), g = obj(J(env, 'cade-wordle-state').daily), s = obj(J(env, 'cade-wordle-stats').daily) || {};
          if (g && num(g.day) === diffDays(env.today, WORDLE_EPOCH) && Array.isArray(g.guesses)) {
            var n = g.guesses.length, hard = g.hard ? '*' : '';
            if (g.status === 'won') { out.st = 'done'; out.r = n + '/6' + hard; }
            else if (g.status === 'lost') { out.st = 'failed'; out.r = 'X/6' + hard; }
            else if (n) { out.st = 'progress'; out.r = n + '/6'; out.note = n === 1 ? '1 guess' : n + ' guesses'; }
            if (g.hard && out.st !== 'none') out.note = out.note ? out.note + ' · hard' : 'Hard mode';
          }
          if (typeof s.lastWinDay === 'number') inferRun(out.days, addDays(WORDLE_EPOCH, s.lastWinDay), s.streak);
          out.own.best = num(s.maxStreak);
          return out;
        }
      },
      {
        id: 'sudoku', name: 'Sudoku', title: 'Sudoku', icon: '🔢', kind: 'puzzle', core: true,
        what: function (t) { return CAP[SUDOKU_LEVEL[dow(t)]] + ' today'; }, fail: 'Revealed',
        read: function (env) {
          var out = blank(), t = env.today, g = obj((obj(J(env, 'cade-sudoku-save').slots) || {}).daily), s = obj(J(env, 'cade-sudoku-stats').daily) || {};
          if (g && g.date === t) {
            if (g.done && !g.rev) { out.st = 'done'; out.r = fmtMs(g.t); }
            else if (g.done) out.st = 'failed';
            else if ((typeof g.val === 'string' && g.val !== g.puz) || num(g.t) > 5000) { out.st = 'progress'; out.r = fmtMs(g.t); }
            if (CAP[g.level]) out.note = CAP[g.level] + (num(g.mis) ? ' · ' + plural(num(g.mis), 'mistake') : '');
          }
          if (s.last === t && out.st !== 'done') out.st = 'done';
          inferRun(out.days, s.last, s.streak);
          out.own.best = num(s.max);
          return out;
        }
      },
      {
        id: 'flowlines', name: 'Flow Lines', title: 'Flow Lines', icon: '〰️', kind: 'puzzle', core: true,
        what: function (t) { var n = FLOW_SIZE[dow(t)]; return n + '×' + n + ' today'; },
        read: function (env) {
          var out = blank(), t = env.today, sv = J(env, 'cade-flowlines-save'), d = obj(sv.daily) || {};
          each(d, function (k, v) { if (isKey(k) && obj(v)) out.days[k] = { v: 2, r: stars(v.s) + (num(v.t) ? ' ' + fmtSecs(v.t) : '') }; });
          var td = obj(d[t]);
          if (td) { out.st = 'done'; out.r = num(td.t) ? fmtSecs(td.t) : stars(td.s); out.note = stars(td.s) + ' · ' + plural(num(td.m), 'move'); }
          else {
            var id = 'd' + t, pg = obj(sv.prog), wp = obj((obj(sv.wip) || {})[id]);
            var drawn = function (p) { return p && Array.isArray(p.paths) && p.paths.some(function (x) { return Array.isArray(x) && x.length > 1; }); };
            if ((pg && pg.id === id && drawn(pg)) || drawn(wp)) out.st = 'progress';
          }
          return out;
        }
      },
      {
        id: 'wordladder', name: 'Word Ladder', title: 'Word Ladder', icon: '🪜', kind: 'puzzle', core: true,
        what: function () { return 'Three ladders'; }, fail: 'Not solved',
        read: function (env) {
          var out = blank(), t = env.today, sv = J(env, 'cade-wordladder-save'), D = obj(sv.daily) || {}, per = {};
          each(D.done, function (k, r) {
            var m = /^(\d+):([345])$/.exec(k);
            if (!m || !obj(r)) return;
            var x = per[m[1]] || (per[m[1]] = { ok: 0, n: 0 });
            x.n++; if (r.ok) x.ok++;
          });
          each(per, function (dn, x) { var k = addDays(LADDER_EPOCH, +dn); if (isKey(k)) out.days[k] = { v: x.ok ? 2 : 1, r: x.ok + '/3' }; });
          var tn = diffDays(t, LADDER_EPOCH), x = per[tn], live = false;
          each(obj(sv.games) && sv.games.daily, function (n, g) { if (obj(g) && num(g.day) === tn && !g.done && Array.isArray(g.rungs) && g.rungs.length > 1) live = true; });
          if (x && x.ok) { out.st = 'done'; out.r = x.ok + '/3'; out.note = (x.ok === 1 ? '1 ladder' : x.ok + ' ladders') + (x.n < 3 ? ' · ' + (3 - x.n) + ' left' : ''); }
          else if (live || (x && x.n < 3)) { out.st = 'progress'; if (x) out.r = '0/3'; }
          else if (x) { out.st = 'failed'; out.r = '0/3'; }
          if (typeof D.last === 'number' && D.last >= 0) inferRun(out.days, addDays(LADDER_EPOCH, D.last), D.streak);
          out.own.best = num(D.best);
          return out;
        }
      },
      {
        id: 'wordsearch', name: 'Word Search', title: 'Word Search', icon: '🔎', kind: 'puzzle', core: true,
        what: function () { return 'Themed grid'; },
        read: function (env) {
          var out = blank(), t = env.today, d = obj(J(env, 'cade-wordsearch-save').daily) || {};
          each(d, function (k, v) { if (isKey(k) && num(v) > 0) out.days[k] = { v: 2, r: fmtSecs(v) }; });
          if (num(d[t]) > 0) { out.st = 'done'; out.r = fmtSecs(d[t]); }
          else {
            var g = J(env, 'cade-wordsearch-game');
            if (g.mode === 'daily' && g.day === t && Array.isArray(g.found)) {
              var f = g.found.filter(Boolean).length;
              out.st = 'progress'; out.r = f + '/' + g.found.length; out.note = plural(f, 'word') + ' found';
            }
          }
          return out;
        }
      },
      {
        id: 'chesspuzzles', name: 'Chess Puzzles', title: 'Chess Puzzles', icon: '♟️', kind: 'puzzle', core: true,
        what: function () { return 'Mate puzzle'; }, fail: 'Missed',
        read: function (env) {
          var out = blank(), t = env.today, sv = J(env, 'cade-chesspuzzles-save'), WORD = { clean: 'Clean', solved: 'With help', failed: 'Missed' };
          // (a miss has no result of its own: the chip already says “Missed”)
          each(sv.daily, function (k, v) { if (isKey(k) && WORD[v]) out.days[k] = { v: v === 'failed' ? 1 : 2, r: v === 'failed' ? '' : WORD[v] }; });
          var td = obj(sv.daily) && sv.daily[t];
          if (WORD[td]) { out.st = td === 'failed' ? 'failed' : 'done'; out.r = td === 'failed' ? '' : WORD[td]; }
          inferRun(out.days, sv.lastDaily, sv.dailyStreak);
          out.own.best = num(sv.bestDaily);
          return out;
        }
      },
      {
        id: 'prompts', name: 'Writing Prompts & Word of the Day', title: 'Word of the Day', icon: '✍', kind: 'word', core: true,
        what: function () { return 'A new word to learn'; }, done: 'Seen', none: 'Not yet',
        read: function () { return blank(); }   // only the shared log knows (Word of the Day writes it when today's word is shown)
      },
      {
        id: 'crawler', name: 'Dungeon Crawler', title: 'Dungeon Crawler', icon: '⚔', kind: 'game', core: true,
        what: function () { return 'Daily challenge'; }, done: 'Played',
        read: function (env) {
          var out = blank(), t = env.today, days = obj(obj(J(env, 'cade-crawler-roster').daily) || {}).days;
          each(days, function (k, v) { if (isKey(k) && obj(v) && typeof v.best === 'number') out.days[k] = { v: 2, r: fmtInt(v.best) + ' pts' }; });
          var run = J(env, 'cade-crawler-run-daily'), live = obj(run.daily) && run.daily.date === t && !run.over;
          var td = obj(obj(days) && days[t]);
          if (td && typeof td.best === 'number') {
            out.st = 'done'; out.r = fmtInt(td.best) + ' pts';
            out.note = 'floor ' + num(td.depth) + (num(td.tries) > 1 ? ' · ' + num(td.tries) + ' tries' : '') + (live ? ' · a run is going' : '');
          } else if (live) { out.st = 'progress'; out.note = 'floor ' + num(run.depth); }
          return out;
        }
      },
      {
        id: 'deckbuilder', name: 'Deck Delve', title: 'Deck Delve', icon: '🗡️', kind: 'game', core: false,
        what: function () { return 'Daily delve'; }, done: 'Played',
        read: function (env) {
          var out = blank(), t = env.today, d = obj(J(env, 'cade-deckbuilder-stats').daily) || {};
          each(d, function (k, v) { if (isKey(k) && obj(v)) out.days[k] = { v: 2, r: fmtInt(v.score) + ' pts' }; });
          var run = J(env, 'cade-deckbuilder-run'), live = run.daily === t && !run.over, td = obj(d[t]);
          if (td) { out.st = 'done'; out.r = fmtInt(td.score) + ' pts'; out.note = td.won ? 'Cleared all three acts' : 'Reached floor ' + num(td.floor); }
          else if (live) { out.st = 'progress'; out.note = 'Act ' + (num(run.act) || 1) + ' · floor ' + num(run.floor); }
          return out;
        }
      },
      {
        id: 'fishing', name: 'Reel Deep', title: 'Reel Deep', icon: '🎣', kind: 'game', core: false,
        what: function () { return 'Daily derby'; }, done: 'Fished',
        read: function (env) {
          var out = blank(), t = env.today, d = obj(J(env, 'cade-fishing-save').daily) || {};
          each(d, function (k, v) { if (isKey(k) && num(v) > 0) out.days[k] = { v: 2, r: fmtLb(v) }; });
          if (num(d[t]) > 0) { out.st = 'done'; out.r = fmtLb(d[t]); out.note = 'Best bag today'; }
          return out;
        }
      },
      {
        id: 'redline', name: 'Redline Run', title: 'Redline Run', icon: '🏁', kind: 'game', core: false,
        what: function () { return 'Daily race'; }, done: 'Raced',
        read: function (env) {
          var out = blank(), t = env.today, b = obj((obj(J(env, 'cade-redline-save').best) || {}).daily) || {};
          var ok = isKey(b.d) && typeof b.t === 'number' && isFinite(b.t);
          if (ok) out.days[b.d] = { v: 2, r: fmtRace(b.t) };
          if (ok && b.d === t) { out.st = 'done'; out.r = fmtRace(b.t); out.note = 'Best time today'; }
          return out;
        }
      },
      {
        id: 'streetheat', name: 'Street Heat', title: 'Street Heat', icon: '🚓', kind: 'game', core: false,
        what: function () { return 'Daily run'; }, done: 'Raced',
        read: function (env) {
          var out = blank(), t = env.today, d = obj(J(env, 'cade-streetheat-save').daily) || {};
          var rec = function (v) { return d.type === 'drift' ? fmtInt(v) + ' pts' : d.type === 'speedtrap' ? fmtInt(v) + ' km/h' : fmtRace(v); };
          var ok = isKey(d.d) && typeof d.best === 'number' && isFinite(d.best);
          if (ok) out.days[d.d] = { v: 2, r: rec(d.best) };
          if (ok && d.d === t) { out.st = 'done'; out.r = rec(d.best); out.note = 'Best today'; }
          return out;
        }
      },
      {
        id: 'autocomplete', name: 'Finish the Phrase', title: 'Finish the Phrase', icon: '✍️', kind: 'word', core: false,
        what: function () { return 'Daily round'; }, done: 'Played',
        read: function (env) {
          var out = blank(), t = env.today, d = obj(J(env, 'cade-autocomplete-save').daily) || {};
          if (isKey(d.date)) { out.days[d.date] = { v: 2, r: fmtInt(d.score) + ' pts' }; inferRun(out.days, d.date, d.streak); }
          if (d.date === t) { out.st = 'done'; out.r = fmtInt(d.score) + ' pts'; if (num(d.best) > num(d.score)) out.note = 'best ' + fmtInt(d.best); }
          return out;
        }
      },
      {
        id: 'tinyfarm', name: 'Tiny Farm', title: 'Tiny Farm', icon: '🌱', kind: 'game', core: false,
        what: function () { return 'Daily gift'; }, done: 'Claimed', none: 'Waiting',
        read: function (env) {
          // daily.last is the farm's local day number (days since 1970 of the local date)
          var out = blank(), d = obj(J(env, 'cade-tinyfarm-save').daily) || {};
          var last = typeof d.last === 'number' && d.last >= 0 ? fromNum(Math.floor(d.last)) : '';
          if (isKey(last)) inferRun(out.days, last, Math.max(1, num(d.streak)));
          if (last === env.today) { out.st = 'done'; out.r = num(d.streak) > 1 ? 'day ' + num(d.streak) : ''; out.note = 'Gift collected'; }
          out.own.best = num(d.best);
          return out;
        }
      },
      // Log-only adapters: these widgets write their finished day to the shared log
      // ('cade-daily-log'), which readOne folds in, so read() only supplies a blank.
      {
        id: 'wordwheel', name: 'Word Wheel', title: 'Word Wheel', icon: '🌼', kind: 'word', core: false,
        what: function () { return 'Nine letters, one center'; },
        read: function () { return blank(); }
      },
      {
        // unjam.js daily: Mon–Tue easy, Wed–Fri medium, Sat–Sun hard (6×6)
        id: 'unjam', name: 'Unjam', title: 'Unjam', icon: '🚙', kind: 'puzzle', core: false,
        what: function (t) { var d = dow(t); return (d === 1 || d === 2 ? 'Easy' : d >= 3 && d <= 5 ? 'Medium' : 'Hard') + ' lot'; },
        read: function () { return blank(); }
      },
      {
        id: 'arena', name: 'Ringward', title: 'Ringward', icon: '💠', kind: 'game', core: false,
        what: function () { return 'Daily challenge'; },
        read: function () { return blank(); }
      },
      // The ones built on the widget kit: K.daily(id, result) writes the log.
      logged('colorpour', 'Color Pour', '⚗️', 'puzzle', 'Daily pour'),
      logged('nonogram', 'Picture Cross', '🖼️', 'puzzle', '10×10 picture'),
      logged('queens', 'Queens', '👑', 'puzzle', function (t) { return dow(t) % 6 ? '8×8 board' : '9×9 board'; }),
      logged('blockfit', 'Block Fit', '🟧', 'puzzle', 'Same pieces for everybody', 'Played'),
      logged('mahjong', 'Mahjong Solitaire', '🀄', 'puzzle', 'Daily deal', 'Cleared'),
      logged('patience', 'FreeCell & More', '♦️', 'game', 'Daily deal', 'Won'),
      logged('fivedice', 'Five Dice', '🎲', 'game', 'Same rolls for everybody', 'Played'),
      logged('flashcards', 'Flashcards', '🎴', 'word', 'Cards due today', 'Studied'),
      logged('belldiver', 'Bell Diver', '🤿', 'game', 'Daily wreck', 'Played'),
      logged('betweenlines', 'Between the Lines', '🐜', 'puzzle', 'Daily page', 'Solved'),
      logged('borrowedtime', 'Borrowed Time', '⛏️', 'game', 'Daily dig', 'Played'),
      logged('crows', 'Council of Crows', '🐦‍⬛', 'game', 'Daily board', 'Played'),
      logged('customs', 'Customs at Dawn', '🛃', 'game', 'Daily shift', 'Worked'),
      logged('enemydraft', 'Enemy Draft', '🛡️', 'game', 'Daily pool', 'Played'),
      logged('erratum', 'The Erratum', '🎪', 'puzzle', 'Daily case', 'Solved'),
      logged('estatesale', 'Estate Sale', '🕰️', 'game', 'Daily sale', 'Played'),
      logged('floodplain', 'Floodplain', '🌊', 'puzzle', 'Daily valley', 'Solved'),
      logged('ghostkeys', 'Ghost Keys', '👻', 'puzzle', 'Daily rooms', 'Solved'),
      logged('indentkingdom', 'Indent Kingdom', '🤴', 'puzzle', 'Daily tree', 'Solved'),
      logged('kiln', 'Kiln', '🏺', 'game', 'Daily order', 'Fired'),
      logged('lastedition', 'Last Edition', '🗞️', 'word', 'Daily deadline', 'Printed'),
      logged('linguist', 'Pocket Linguist', '🗣️', 'word', 'Daily errand', 'Solved'),
      logged('marque', 'Letters of Marque', '🏴‍☠️', 'game', 'Daily captain', 'Won'),
      logged('museumtraffic', 'Museum Traffic', '🏛️', 'puzzle', 'Today\'s room', 'Solved'),
      logged('nightgrid', 'The Night Grid', '💡', 'game', 'Daily storm', 'Played'),
      logged('nightwatch', 'Night Watch', '🔦', 'game', 'Tonight\'s job', 'Played'),
      logged('oncamera', 'On Camera', '📷', 'game', 'Today\'s event', 'Shot'),
      logged('shadowcarver', 'Shadow Carver', '🗿', 'puzzle', 'Daily block', 'Carved'),
      logged('sheepdog', 'Sheepdog', '🐕', 'game', 'Daily field', 'Penned'),
      logged('signaldelay', 'Signal Delay', '🤖', 'puzzle', 'Daily site', 'Solved'),
      logged('genie', '20 Questions Genie', '🧞', 'game', 'Daily riddle', 'Guessed')
    ];
    function logged(id, name, icon, kind, what, done) {
      return { id: id, name: name, title: name, icon: icon, kind: kind, core: false, done: done, what: typeof what === 'function' ? what : function () { return what; }, read: function () { return blank(); } };
    }
    var BY_ID = {};
    ADAPTERS.forEach(function (a) { BY_ID[a.id] = a; });

    // One adapter's status for today, with the shared log folded in.
    function readOne(a, env) {
      var out;
      try { out = a.read(env) || blank(); } catch (e) { out = blank(); }
      if (!obj(out.days)) out.days = {};
      if (!obj(out.own)) out.own = { best: 0 };
      var t = env.today, lg = env.log && env.log[a.id];
      each(lg, function (k, e) {
        var c = out.days[k];
        if (!c) out.days[k] = { v: e.v, r: e.r };
        else { if (e.v > c.v) c.v = e.v; if (!c.r && e.r) c.r = e.r; }
      });
      var td = out.days[t];
      if (out.st === 'done') out.days[t] = { v: 2, r: out.r || (td && td.r) || '' };
      else if (out.st === 'failed' && !(td && td.v >= 2)) out.days[t] = { v: 1, r: out.r || (td && td.r) || '' };
      td = out.days[t];
      if (td && td.v >= 2 && out.st !== 'done') { out.r = td.r || (out.st === 'progress' ? '' : out.r); out.st = 'done'; out.label = ''; }
      else if (td && td.v === 1 && out.st === 'none') { out.st = 'failed'; out.r = out.r || td.r; }
      if (!out.r && td && td.r) out.r = td.r;
      return out;
    }
    function readAll(env) {
      var out = {};
      ADAPTERS.forEach(function (a) { out[a.id] = readOne(a, env); });
      return out;
    }
    function chipLabel(a, st) {
      if (st.label) return st.label;
      if (st.st === 'done') return a.done || 'Solved';
      if (st.st === 'failed') return a.fail || 'Missed';
      if (st.st === 'progress') return 'In progress';
      return a.none || 'Not started';
    }

    // ---- the synced state ------------------------------------------------------------
    function emptyState() { return { v: 1, t: 0, vis: {}, order: [], wk: 0, hist: {} }; }
    function normalize(o, today) {
      var s = emptyState();
      o = obj(o);
      if (!o) return s;
      s.t = Math.max(0, Math.floor(num(o.t)));
      each(o.vis, function (id, v) { if (ID_RE.test(id) && typeof v === 'boolean') s.vis[id] = v; });
      if (Array.isArray(o.order)) o.order.forEach(function (id) { if (typeof id === 'string' && ID_RE.test(id) && s.order.indexOf(id) < 0 && s.order.length < 64) s.order.push(id); });
      s.wk = o.wk === 1 ? 1 : 0;
      // unknown ids are kept: a newer client's dailies must survive this one's writes
      each(o.hist, function (id, e) { if (ID_RE.test(id)) { var m = decodeDays(e); if (Object.keys(m).length) s.hist[id] = m; } });
      if (today) prune(s, today);
      return s;
    }
    function prune(s, today) {
      var lo = toNum(today) - KEEP + 1;
      each(s.hist, function (id, m) {
        each(m, function (k) { if (toNum(k) < lo) delete m[k]; });
        if (!Object.keys(m).length) delete s.hist[id];
      });
    }
    function serialize(s, today) {
      var h = {}, vis = {};
      Object.keys(s.hist).sort().forEach(function (id) { var e = encodeDays(s.hist[id], today); if (e) h[id] = e; });
      Object.keys(s.vis).sort().forEach(function (id) { vis[id] = s.vis[id]; });
      return { v: 1, t: s.t, vis: vis, order: s.order.slice(), wk: s.wk, hist: h };
    }
    // Settings: the newer edit wins (ties go to `remote`); history: the union, the higher value per day.
    function merge(local, remote) {
      var nw = remote.t >= local.t ? remote : local, out = emptyState(), id;
      out.t = nw.t; out.wk = nw.wk; out.order = nw.order.slice();
      for (id in nw.vis) if (own(nw.vis, id)) out.vis[id] = nw.vis[id];
      var ids = {};
      for (id in local.hist) if (own(local.hist, id)) ids[id] = 1;
      for (id in remote.hist) if (own(remote.hist, id)) ids[id] = 1;
      for (id in ids) out.hist[id] = mergeDays(local.hist[id], remote.hist[id]);
      return out;
    }
    function same(a, b, today) { return JSON.stringify(serialize(a, today)) === JSON.stringify(serialize(b, today)); }
    // Fold what the widgets know into the history → true when something new was learned.
    function absorb(s, statuses, today) {
      var changed = false, lo = toNum(today) - KEEP + 1, hi = toNum(today) + 1;
      each(statuses, function (id, st) {
        if (!ID_RE.test(id) || !obj(st)) return;
        each(st.days, function (k, d) {
          if (!isKey(k) || !obj(d)) return;
          var n = toNum(k), v = d.v >= 2 ? 2 : d.v >= 1 ? 1 : 0;
          if (!v || n < lo || n > hi) return;
          var h = s.hist[id] || (s.hist[id] = {});
          if (v > (h[k] || 0)) { h[k] = v; changed = true; }
        });
      });
      return changed;
    }

    // ---- settings ----------------------------------------------------------------------
    function orderIds(order) {
      var out = [];
      (order || []).forEach(function (id) { if (BY_ID[id] && out.indexOf(id) < 0) out.push(id); });
      ADAPTERS.forEach(function (a) { if (out.indexOf(a.id) < 0) out.push(a.id); });
      return out;
    }
    function moveId(order, id, delta) {
      var o = orderIds(order), i = o.indexOf(id), j = i + delta;
      if (i < 0 || j < 0 || j >= o.length) return o;
      o.splice(i, 1); o.splice(j, 0, id);
      return o;
    }
    // Shown: the user's choice if they made one; else core dailies, and the others
    // once played (in the last RECENT days, or under way today).
    function isShown(s, id, today, statuses) {
      if (typeof s.vis[id] === 'boolean') return s.vis[id];
      var a = BY_ID[id];
      if (!a) return false;
      if (a.core) return true;
      var st = statuses && statuses[id];
      if (st && st.st !== 'none') return true;
      var lo = toNum(today) - RECENT, hit = false;
      each(s.hist[id], function (k) { if (toNum(k) > lo) hit = true; });
      return hit;
    }
    function shownIds(s, today, statuses) {
      return orderIds(s.order).filter(function (id) { return isShown(s, id, today, statuses); });
    }

    // ---- summaries -----------------------------------------------------------------------
    function dailyStats(s, id, today, ownBest) {
      var h = s.hist[id] || {}, st = streaks(h, today, 2), total = 0, tried = 0;
      each(h, function (k, v) { if (v >= 2) total++; else if (v >= 1) tried++; });
      return { cur: st.cur, best: Math.max(st.best, Math.floor(num(ownBest)), st.cur), total: total, tried: tried, last: st.last };
    }
    // Days on which at least one of `ids` was finished (solved or tried) → counts per day + the streak.
    function combined(s, ids, today) {
      var days = {};
      ids.forEach(function (id) { each(s.hist[id], function (k, v) { if (v >= 1) days[k] = (days[k] || 0) + 1; }); });
      var st = streaks(days, today, 1);
      return { days: days, cur: st.cur, best: st.best, total: Object.keys(days).length };
    }
    function todayCount(statuses, ids) {
      var done = 0, solved = 0;
      ids.forEach(function (id) { var st = statuses[id] && statuses[id].st; if (st === 'done' || st === 'failed') done++; if (st === 'done') solved++; });
      return { done: done, solved: solved, total: ids.length };
    }
    function heatLevel(count, n) {
      if (!count) return 0;
      if (!n) return 1;
      var f = count / n;
      return f >= 1 ? 4 : f >= 0.6 ? 3 : f >= 0.3 ? 2 : 1;
    }
    // A month of the combined calendar: rows of cells { key, d, inMonth, n, lvl, today, future }.
    function monthHeat(counts, ym, wk, total, today) {
      return monthGrid(ym, wk).map(function (row) {
        return row.map(function (c) {
          var n = counts[c.key] || 0;
          return { key: c.key, d: c.d, inMonth: c.inMonth, n: n, lvl: heatLevel(n, total), today: c.key === today, future: c.key > today };
        });
      });
    }
    function monthTotals(counts, ym) {
      var active = 0, total = 0;
      each(counts, function (k, n) { if (k.slice(0, 7) === ym && n > 0) { active++; total += n; } });
      return { active: active, total: total };
    }
    function monthCount(map, ym, min) {
      var c = 0;
      each(map, function (k, v) { if (k.slice(0, 7) === ym && v >= (min || 2)) c++; });
      return c;
    }

    return {
      KEEP: KEEP, RECENT: RECENT, LOG_KEY: LOG_KEY, ADAPTERS: ADAPTERS, BY_ID: BY_ID, WORDLE_EPOCH: WORDLE_EPOCH, LADDER_EPOCH: LADDER_EPOCH,
      isKey: isKey, toNum: toNum, fromNum: fromNum, addDays: addDays, diffDays: diffDays, dow: dow, dayKey: dayKey, msToMidnight: msToMidnight,
      monthOf: monthOf, shiftMonth: shiftMonth, daysInMonth: daysInMonth, monthGrid: monthGrid, weekdays: weekdays, fmtDay: fmtDay, fmtMonth: fmtMonth,
      fmtSecs: fmtSecs, fmtMs: fmtMs, fmtInt: fmtInt, fmtRace: fmtRace, fmtLb: fmtLb, stars: stars, plural: plural,
      streaks: streaks, inferRun: inferRun, encodeDays: encodeDays, decodeDays: decodeDays, mergeDays: mergeDays,
      normLog: normLog, trimLog: trimLog, blank: blank, readOne: readOne, readAll: readAll, chipLabel: chipLabel,
      emptyState: emptyState, normalize: normalize, serialize: serialize, merge: merge, same: same, absorb: absorb,
      orderIds: orderIds, moveId: moveId, isShown: isShown, shownIds: shownIds,
      dailyStats: dailyStats, combined: combined, todayCount: todayCount, heatLevel: heatLevel, monthHeat: monthHeat,
      monthTotals: monthTotals, monthCount: monthCount
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('dailyhub.css');

  var PANEL_ID = 'dailyhub-panel';
  var NAME = 'Daily Hub';
  var TITLE = '📆 Daily Hub';
  var POLL_MS = 20000;
  var GEAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M19.4 13.5a7.8 7.8 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.8 7.8 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

  var blob = null, state = null, P = null;

  function esc(s) { return Cade.escapeHtml ? Cade.escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function today() { return Model.dayKey(new Date()); }
  function toast(m, t) { try { Cade.showToast(m, t || 'info', 2200); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }

  // ---- data ----------------------------------------------------------------------------
  function load() {
    blob = Cade.syncedBlob('dailyhub', { onChange: onRemote });
    state = Model.normalize(blob.get(), today());
  }
  function persist() { try { blob.set(Model.serialize(state, today())); } catch (e) {} }
  // A newer copy from another device: union of days, newest settings; push back if ours added anything.
  function onRemote(data) {
    var t = today(), remote = Model.normalize(data, t);
    state = state ? Model.merge(state, remote) : remote;
    if (!Model.same(state, remote, t)) persist();
    if (P) poke();
  }
  function makeEnv(t) {
    var cache = {};
    function json(k) {
      if (Object.prototype.hasOwnProperty.call(cache, k)) return cache[k];
      var v = null;
      try { var raw = Cade.store.get(k); v = raw ? JSON.parse(raw) : null; } catch (e) { v = null; }
      return (cache[k] = v);
    }
    var raw = json(Model.LOG_KEY), cut = Model.trimLog(raw, t);
    if (cut) { try { Cade.store.set(Model.LOG_KEY, JSON.stringify(cut)); } catch (e) {} raw = cut; }
    return { json: json, today: t, log: Model.normLog(raw) };
  }
  function refresh() {
    if (!state) load();
    var t = today();
    P.sts = Model.readAll(makeEnv(t));
    if (Model.absorb(state, P.sts, t)) persist();
    if (P.day !== t) {
      ['cal', 'detail'].forEach(function (v) { if (Model.monthOf(P.day) === P.ym[v]) P.ym[v] = Model.monthOf(t); });
      if (P.sel === P.day) P.sel = t;
      P.day = t;
    }
  }
  // Called by focus, polls and midnight: never re-render under a press (it would eat the click).
  function update() {
    if (!P) return;
    if (P.down) { P.pending = true; return; }
    if (document.hidden || isMin()) { P.stale = true; return; }
    P.stale = false;
    refresh();
    render();
    scheduleMidnight();
  }
  function poke() {
    if (!P) return;
    var now = Date.now();
    if (now - P.poked < 600) return;
    P.poked = now;
    setTimeout(update, 0);
  }

  // ---- icons and names ------------------------------------------------------------------
  function commandIcons() {
    var out = {};
    try { (Cade.commands ? Cade.commands() : []).forEach(function (c) { if (c && c.name) out[String(c.name).toLowerCase()] = { icon: c.icon || '', kind: c.kind }; }); } catch (e) {}
    return out;
  }
  function iconHtml(a) {
    var c = P.cmds[a.name.toLowerCase()], ic = c && c.icon ? String(c.icon) : a.icon;
    return /^\s*<svg[\s>]/i.test(ic) ? ic : esc(ic);   // registered icons: an emoji or the manifest's inline svg
  }
  function available(a) { return !P.hasCmds || !!P.cmds[a.name.toLowerCase()]; }

  // ---- rendering ------------------------------------------------------------------------------
  function shown() { return Model.shownIds(state, P.day, P.sts).filter(function (id) { return available(Model.BY_ID[id]); }); }
  function streakHtml(n, title) {
    return '<span class="dh-stk' + (n ? '' : ' zero') + '" title="' + esc(title) + '"><span class="dh-fl" aria-hidden="true">🔥</span>' + n + '</span>';
  }
  function chipHtml(a, st) { return '<span class="dh-chip dh-c-' + st.st + '">' + esc(Model.chipLabel(a, st)) + '</span>'; }
  function tabsHtml() {
    return '<div class="dh-tabs" role="tablist">' + [['today', 'Today'], ['cal', 'Calendar']].map(function (t) {
      var on = P.view === t[0];
      return '<button type="button" role="tab" class="dh-tab' + (on ? ' on' : '') + '" aria-selected="' + on + '" data-act="view" data-v="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div>';
  }

  function todayHtml() {
    var ids = shown(), cnt = Model.todayCount(P.sts, ids), cb = Model.combined(state, ids, P.day), all = cnt.total > 0 && cnt.done === cnt.total;
    var h = tabsHtml();
    h += '<div class="dh-sum' + (all ? ' all' : '') + '">' +
      '<div class="dh-kpi"><div class="dh-lab">' + esc(Model.fmtDay(P.day, true)) + '</div>' +
        '<div class="dh-val"><b>' + cnt.done + '</b><span>/' + cnt.total + '</span></div><div class="dh-cap">dailies done today</div></div>' +
      '<div class="dh-kpi r"><div class="dh-lab">Streak</div>' +
        '<div class="dh-val">' + streakHtml(cb.cur, 'Days in a row with at least one daily') + '</div><div class="dh-cap">' + (cb.cur === 1 ? 'day' : 'days') + ' · best ' + cb.best + '</div></div>' +
      '<div class="dh-bar" role="img" aria-label="' + cnt.done + ' of ' + cnt.total + ' dailies done today">' +
        ids.map(function (id) { return '<i class="dh-c-' + P.sts[id].st + '"></i>'; }).join('') + '</div>' +
      (all ? '<div class="dh-cheer" role="status">✦ every daily done ✦</div>' : '') +
      '</div>';
    if (!ids.length) {
      return h + '<div class="dh-none">No dailies shown. <button type="button" class="dh-link" data-act="settings">Choose some</button></div>';
    }
    h += '<div class="dh-list">';
    ids.forEach(function (id) {
      var a = Model.BY_ID[id], st = P.sts[id], ds = Model.dailyStats(state, id, P.day, st.own.best);
      var meta = st.r ? '<b class="dh-res">' + esc(st.r) + '</b>' + (st.note ? ' · ' + esc(st.note) : '') : esc(st.note || a.what(P.day));
      h += '<div class="dh-card dh-s-' + st.st + '">' +
        '<button type="button" class="dh-go" data-act="launch" data-id="' + id + '" aria-label="' + esc('Open ' + a.title + ' — ' + Model.chipLabel(a, st) + (st.r ? ' ' + st.r : '')) + '">' +
          '<span class="dh-ic" aria-hidden="true">' + iconHtml(a) + '</span>' +
          '<span class="dh-tx"><span class="dh-nm">' + esc(a.title) + '</span><span class="dh-meta">' + meta + '</span></span>' +
          '<span class="dh-side">' + chipHtml(a, st) + streakHtml(ds.cur, 'Streak ' + ds.cur + ' · best ' + ds.best) + '</span>' +
        '</button>' +
        '<button type="button" class="dh-more" data-act="detail" data-id="' + id + '" aria-label="' + esc(a.title + ' history') + '" title="History">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
      '</div>';
    });
    h += '</div><div class="dh-foot">Tap a daily to play it · › for its calendar</div>';
    return h;
  }

  function monthNav(ym) {
    var cur = Model.monthOf(P.day);
    return '<div class="dh-mnav">' +
      '<button type="button" class="dh-ib" data-act="mprev" aria-label="Previous month">‹</button>' +
      '<b>' + esc(Model.fmtMonth(ym)) + '</b>' +
      '<button type="button" class="dh-ib" data-act="mnext" aria-label="Next month"' + (ym >= cur ? ' disabled' : '') + '>›</button>' +
      (ym !== cur ? '<button type="button" class="dh-link sm" data-act="mnow">Today</button>' : '') +
      '</div>';
  }
  function weekHead() { return Model.weekdays(state.wk).map(function (d) { return '<span class="dh-wd">' + d.charAt(0) + '</span>'; }).join(''); }

  function calHtml() {
    var ids = shown(), cb = Model.combined(state, ids, P.day), ym = P.ym.cal, tot = Model.monthTotals(cb.days, ym);
    var h = tabsHtml();
    h += '<div class="dh-cal">' + monthNav(ym) +
      '<div class="dh-kpis">' +
        '<div><span class="dh-lab">Active days</span><b>' + tot.active + '</b></div>' +
        '<div><span class="dh-lab">Dailies done</span><b>' + tot.total + '</b></div>' +
        '<div><span class="dh-lab">Streak</span><b>' + cb.cur + '</b><i> best ' + cb.best + '</i></div>' +
      '</div>' +
      '<div class="dh-grid dh-heat" role="grid" aria-label="' + esc(Model.fmtMonth(ym)) + ' — dailies done per day">' + weekHead();
    Model.monthHeat(cb.days, ym, state.wk, ids.length, P.day).forEach(function (row) {
      row.forEach(function (c) {
        if (!c.inMonth) { h += '<span class="dh-day out" aria-hidden="true"></span>'; return; }
        var lab = Model.fmtDay(c.key, true) + ': ' + (c.future ? 'upcoming' : c.n + ' of ' + ids.length + ' dailies');
        h += '<button type="button" class="dh-day l' + c.lvl + (c.today ? ' today' : '') + (c.future ? ' future' : '') + (P.sel === c.key ? ' sel' : '') + '"' +
          ' data-act="day" data-key="' + c.key + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '"' + (c.future ? ' disabled' : '') + '>' + c.d + '</button>';
      });
    });
    h += '</div><div class="dh-legend"><span>Less</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>More</span></div>';
    h += dayInfoHtml(P.sel && P.sel.slice(0, 7) === ym ? P.sel : (ym === Model.monthOf(P.day) ? P.day : ''), ids);
    return h + '</div>';
  }
  function dayInfoHtml(k, ids) {
    if (!k) return '<div class="dh-help">Pick a day to see which dailies were done.</div>';
    var rows = '', n = 0;
    ids.forEach(function (id) {
      var a = Model.BY_ID[id], v = (state.hist[id] || {})[k] || 0, d = P.sts[id].days[k];
      if (k === P.day && P.sts[id].st === 'progress') v = -1;
      if (!v) return;
      if (v > 0) n++;
      rows += '<button type="button" class="dh-drow" data-act="detail" data-id="' + id + '"><span class="dh-ic sm" aria-hidden="true">' + iconHtml(a) + '</span><span class="dh-nm">' + esc(a.title) + '</span>' +
        '<span class="dh-dres">' + esc(d && d.r && v > 0 ? d.r : '') + '</span>' +
        '<span class="dh-chip dh-c-' + (v === 2 ? 'done' : v === 1 ? 'failed' : 'progress') + '">' + esc(v === 2 ? (a.done || 'Solved') : v === 1 ? (a.fail || 'Missed') : 'In progress') + '</span></button>';
    });
    return '<div class="dh-dinfo"><div class="dh-lab">' + esc(Model.fmtDay(k, true)) + ' · ' + n + ' of ' + ids.length + '</div>' +
      (rows || '<div class="dh-help">No dailies that day.</div>') + '</div>';
  }

  function detailHtml() {
    var id = P.detail, a = Model.BY_ID[id], st = P.sts[id];
    if (!a || !st) { P.view = 'today'; return todayHtml(); }
    var ds = Model.dailyStats(state, id, P.day, st.own.best), h = state.hist[id] || {}, ym = P.ym.detail;
    var html = '<div class="dh-bk"><button type="button" class="dh-link" data-act="back">‹ All dailies</button></div>' +
      '<div class="dh-dtop"><span class="dh-ic big" aria-hidden="true">' + iconHtml(a) + '</span>' +
        '<div class="dh-tx"><span class="dh-nm big">' + esc(a.title) + '</span><span class="dh-meta">' + chipHtml(a, st) +
          (st.r ? ' <b class="dh-res">' + esc(st.r) + '</b>' : '') + (st.note ? ' <span>' + esc(st.note) + '</span>' : '') + '</span></div>' +
        '<button type="button" class="dh-btn primary" data-act="launch" data-id="' + id + '">' + (st.st === 'progress' ? 'Continue' : st.st === 'none' ? 'Play' : 'Open') + '</button></div>' +
      '<div class="dh-kpis four">' +
        '<div><span class="dh-lab">Streak</span><b>' + ds.cur + '</b></div>' +
        '<div><span class="dh-lab">Best</span><b>' + ds.best + '</b></div>' +
        '<div><span class="dh-lab">This month</span><b>' + Model.monthCount(h, ym, 2) + '</b></div>' +
        '<div><span class="dh-lab">All time</span><b>' + ds.total + '</b></div>' +
      '</div>' + monthNav(ym) +
      '<div class="dh-grid dh-one" role="grid" aria-label="' + esc(a.title + ', ' + Model.fmtMonth(ym)) + '">' + weekHead();
    Model.monthGrid(ym, state.wk).forEach(function (row) {
      row.forEach(function (c) {
        if (!c.inMonth) { html += '<span class="dh-day out" aria-hidden="true"></span>'; return; }
        var v = h[c.key] || 0, d = st.days[c.key], isT = c.key === P.day, fut = c.key > P.day;
        if (isT && st.st === 'progress') v = -1;
        var word = fut ? 'upcoming' : v === 2 ? (a.done || 'Solved') : v === 1 ? (a.fail || 'Missed') : v < 0 ? 'in progress' : 'not played';
        var lab = Model.fmtDay(c.key, true) + ': ' + word + (d && d.r && v > 0 ? ' · ' + d.r : '');
        html += '<span role="gridcell" class="dh-day ' + (v === 2 ? 'ok' : v === 1 ? 'bad' : v < 0 ? 'wip' : '') + (isT ? ' today' : '') + (fut ? ' future' : '') + '" title="' + esc(lab) + '" aria-label="' + esc(lab) + '">' + c.d + '</span>';
      });
    });
    html += '</div><div class="dh-legend"><i class="ok"></i><span>' + esc(a.done || 'Solved') + '</span><i class="bad"></i><span>' + esc(a.fail || 'Missed') + '</span></div>';
    // recent results this device knows
    var recent = Object.keys(st.days).filter(function (k) { return k <= P.day && st.days[k].r; }).sort().reverse().slice(0, 7);
    if (recent.length) {
      html += '<div class="dh-sec">Recent</div><div class="dh-recent">' + recent.map(function (k) {
        var d = st.days[k];
        return '<div class="dh-rrow' + (d.v < 2 ? ' miss' : '') + '"><span>' + esc(Model.fmtDay(k, true)) + '</span><b>' + esc(d.r) + '</b></div>';
      }).join('') + '</div>';
    }
    return html;
  }

  function settingsHtml() {
    var order = Model.orderIds(state.order), n = order.length;
    var h = '<div class="dh-bk"><button type="button" class="dh-link" data-act="back">‹ Done</button></div>' +
      '<div class="dh-sec first">Your dailies</div>' +
      '<p class="dh-help">Show the dailies you play, in your order. Hidden ones don’t count toward today’s total or the streak.</p>' +
      '<div class="dh-slist">';
    order.forEach(function (id, i) {
      var a = Model.BY_ID[id], on = Model.isShown(state, id, P.day, P.sts), av = available(a);
      h += '<div class="dh-srow' + (on ? '' : ' off') + '">' +
        '<label class="dh-tog"><input type="checkbox" data-act="vis" data-id="' + id + '"' + (on ? ' checked' : '') + (av ? '' : ' disabled') + '><span class="dh-sw" aria-hidden="true"></span>' +
          '<span class="dh-ic sm" aria-hidden="true">' + iconHtml(a) + '</span><span class="dh-stx"><span class="dh-nm">' + esc(a.title) + '</span>' +
          '<span class="dh-what">' + esc(av ? a.what(P.day) : 'not installed') + '</span></span></label>' +
        '<button type="button" class="dh-ib" data-act="up" data-id="' + id + '" aria-label="' + esc('Move ' + a.title + ' up') + '"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button type="button" class="dh-ib" data-act="down" data-id="' + id + '" aria-label="' + esc('Move ' + a.title + ' down') + '"' + (i < n - 1 ? '' : ' disabled') + '>↓</button>' +
        '</div>';
    });
    h += '</div><div class="dh-sec">Calendar</div><div class="dh-setrow"><span>Weeks start on</span><div class="dh-seg" role="group" aria-label="Weeks start on">' +
      [[0, 'Sunday'], [1, 'Monday']].map(function (w) { return '<button type="button" data-act="wk" data-v="' + w[0] + '" aria-pressed="' + (state.wk === w[0]) + '" class="' + (state.wk === w[0] ? 'on' : '') + '">' + w[1] + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="dh-setrow"><button type="button" class="dh-btn" data-act="reset">Reset order and choices</button></div>' +
      '<p class="dh-help foot">History syncs across your devices when Sync is on. Each daily’s own stats stay in that daily.</p>';
    return h;
  }

  function render() {
    if (!P) return;
    var html = P.view === 'cal' ? calHtml() : P.view === 'detail' ? detailHtml() : P.view === 'settings' ? settingsHtml() : todayHtml();
    P.gear.classList.toggle('on', P.view === 'settings');
    P.gear.setAttribute('aria-pressed', P.view === 'settings' ? 'true' : 'false');
    if (html === P.html) return;
    // keep keyboard focus on the same control across a re-render
    var ae = document.activeElement, fk = null;
    if (ae && P.main.contains(ae)) fk = [ae.getAttribute('data-act'), ae.getAttribute('data-id'), ae.getAttribute('data-key'), ae.getAttribute('data-v')];
    var top = P.view === P.lastView ? P.main.scrollTop : 0;
    P.main.innerHTML = html;
    P.html = html; P.lastView = P.view;
    P.main.scrollTop = top;
    if (fk && fk[0]) {
      var sel = '[data-act="' + fk[0] + '"]' + (fk[1] ? '[data-id="' + fk[1] + '"]' : '') + (fk[2] ? '[data-key="' + fk[2] + '"]' : '') + (fk[3] ? '[data-v="' + fk[3] + '"]' : '');
      var el = P.main.querySelector(sel);
      if (el && !el.disabled) { try { el.focus({ preventScroll: true }); } catch (e) {} }
    }
  }
  function vk() { return P.view === 'detail' ? 'detail' : 'cal'; }
  function go(view, extra) {
    var from = P.view;
    P.view = view;
    if (extra && extra.detail) { P.detail = extra.detail; P.ym.detail = Model.monthOf(P.day); }
    if (view === 'cal' && from === 'today') { P.ym.cal = Model.monthOf(P.day); P.sel = P.day; }
    P.main.scrollTop = 0;
    render();
    var first = P.main.querySelector(view === 'today' ? '.dh-tab.on' : '[data-act="back"], .dh-tab.on');
    if (first && P.kbd) { try { first.focus({ preventScroll: true }); } catch (e) {} }
  }

  // ---- actions ----------------------------------------------------------------------------------
  function editPrefs(fn) {
    fn();
    state.t = nowS();
    persist();
    render();
  }
  function launch(id) {
    var a = Model.BY_ID[id];
    if (!a) return;
    var ok = false;
    try { ok = Cade.runCommand(a.name) !== false; } catch (e) { ok = false; }
    if (!ok) toast(a.title + ' isn’t available here', 'error');
    else setTimeout(poke, 1500);
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-act]');
    if (!b || !P || !P.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (act === 'vis') return;   // checkbox: handled on change
    switch (act) {
      case 'launch': launch(id); break;
      case 'detail': P.from = P.view === 'cal' ? 'cal' : 'today'; go('detail', { detail: id }); break;
      case 'view': go(b.getAttribute('data-v')); break;
      case 'settings': go(P.view === 'settings' ? 'today' : 'settings'); break;
      case 'back': go(P.view === 'detail' && P.from === 'cal' ? 'cal' : 'today'); break;
      case 'mprev': P.ym[vk()] = Model.shiftMonth(P.ym[vk()], -1); render(); break;
      case 'mnext': if (P.ym[vk()] < Model.monthOf(P.day)) { P.ym[vk()] = Model.shiftMonth(P.ym[vk()], 1); render(); } break;
      case 'mnow': P.ym[vk()] = Model.monthOf(P.day); P.sel = P.day; render(); break;
      case 'day': P.sel = b.getAttribute('data-key'); render(); break;
      case 'up': case 'down':
        editPrefs(function () { state.order = Model.moveId(state.order, id, act === 'up' ? -1 : 1); });
        break;
      case 'wk': editPrefs(function () { state.wk = +b.getAttribute('data-v') === 1 ? 1 : 0; }); break;
      case 'reset': editPrefs(function () { state.order = []; state.vis = {}; }); toast('Back to the default dailies and order'); break;
    }
  }
  function onChange(e) {
    var t = e.target;
    if (!t || t.getAttribute('data-act') !== 'vis') return;
    var id = t.getAttribute('data-id');
    if (!Model.BY_ID[id]) return;
    editPrefs(function () { state.vis[id] = !!t.checked; });
  }
  function onKey(e) {
    if (!P || isMin()) return;
    P.kbd = true;
    var k = e.key;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.view === 'detail') go(P.from === 'cal' ? 'cal' : 'today');
      else if (P.view !== 'today') go('today');
      else close();
      return;
    }
    var t = e.target;
    if (t && t.classList && t.classList.contains('dh-day') && t.tagName === 'BUTTON') {
      var mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[k];
      if (mv) {
        e.preventDefault(); e.stopPropagation();
        var nk = Model.addDays(t.getAttribute('data-key'), mv);
        if (nk > P.day) return;
        if (Model.monthOf(nk) !== P.ym.cal) P.ym.cal = Model.monthOf(nk);
        P.sel = nk; render();
        var el = P.main.querySelector('.dh-day[data-key="' + nk + '"]');
        if (el) el.focus();
        return;
      }
    }
    // plain keys typed in the panel must not reach the editor's shortcuts (Ctrl/⌘ combos still do)
    if (!e.ctrlKey && !e.metaKey && !e.altKey && (k.length === 1 || k === 'Enter' || /^Arrow/.test(k))) e.stopPropagation();
  }
  function onDown() { if (P) { P.down = true; P.kbd = false; } }
  function onUp() {
    if (!P || !P.down) return;
    P.down = false;
    // after the click that this press makes
    if (P.pending) { P.pending = false; setTimeout(update, 0); } else poke();
  }
  function onVis() { if (P && !document.hidden) poke(); }
  function onFocus() { poke(); }

  // ---- timers: a light poll while visible, and local midnight ------------------------------------------
  function scheduleMidnight() {
    if (!P) return;
    clearTimeout(P.mid);
    var ms = Model.msToMidnight(new Date()) + 1000;
    P.mid = setTimeout(function () { if (P) { P.mid = 0; update(); } }, Math.max(1000, Math.min(ms, 6 * 3600e3)));   // re-checked at least every 6 h (clock or zone changes)
  }
  function cleanup() {
    if (!P) return;
    clearTimeout(P.mid); clearInterval(P.poll);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onUp, true);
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
    if (!state) load();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="dh-main"></div>');
    var tools = document.createElement('div');
    tools.className = 'dh-tools';
    tools.innerHTML = '<button type="button" class="dh-hbtn" data-act="settings" title="Choose and order dailies" aria-label="Choose and order dailies" aria-pressed="false">' + GEAR + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // a control, not a drag handle
    var cmds = commandIcons();
    P = {
      el: el, main: el.querySelector('.dh-main'), gear: tools.firstChild, view: 'today', detail: '', from: 'today',
      day: '', ym: { cal: '', detail: '' }, sel: '', sts: null, html: '', lastView: '', cmds: cmds, hasCmds: Object.keys(cmds).length > 0,
      down: false, pending: false, stale: false, poked: 0, kbd: false, mid: 0, poll: 0
    };
    P.day = today(); P.ym.cal = P.ym.detail = Model.monthOf(P.day); P.sel = P.day;
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointerdown', onDown, true);
    el.addEventListener('cade-panel-restore', function () { if (P && P.el === el) poke(); });
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    P.poll = setInterval(function () { if (P && !document.hidden && !isMin()) update(); }, POLL_MS);
    refresh();
    render();
    scheduleMidnight();
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Every daily puzzle in one place — today’s status, streaks, a calendar of completions; tap to play',
    icon: '📆',
    tags: 'daily,dailies,daily puzzle,puzzles,streak,streaks,today,calendar,heatmap,tracker,word of the day,crossword,sudoku,word guess,games,hub',
    open: open,
    close: close
  });
})();
