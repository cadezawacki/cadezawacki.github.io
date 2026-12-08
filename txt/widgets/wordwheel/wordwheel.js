/* Word Wheel — nine letters in a ring around a center letter; find every word
 * of four or more letters that uses the center. A new wheel every day (the
 * same for everyone, from the local date), an archive of past days, and an
 * endless mode with three sizes.
 *
 * RULES. A wheel is built from a nine-letter seed word: eight letters around,
 * one in the middle. A word counts when it has 4+ letters, uses the center
 * letter, and uses each wheel letter at most as often as it appears in the
 * wheel. Points by length (4→1, 5→2, 6→3, 7→5, 8→8, 9→13) plus 10 for a
 * nine-letter word. Ranks are shares of the most you can score from the
 * required words: Beginner, Speller, Puzzler, Lettered, Wordwise, Scholar,
 * Virtuoso, Wordsmith (70%). Hints (a hidden word’s length, then its letters
 * one by one) cost points.
 *
 * WORDS. Required words ("answers") are common words from wordwheel-words.txt,
 * a compact list built by build-words.js from the app’s own word data (the
 * Letter Tiles list, MIT, filtered by the frequency classes of the Rhyme &
 * Meter data; licenses in that file’s header). The same file lists the
 * curated wheels: every nine-letter seed with the center letters that give a
 * good puzzle and how many answers each has. Bonus words (accepted, scored,
 * never required) come from the full Letter Tiles list
 * (../lettertiles/lettertiles-words.js), loaded in the background. Both are
 * fetched lazily when the panel opens; a short blocklist keeps offensive
 * words out of both.
 *
 * DAILY. Day n since EPOCH takes seed perm[n mod S] of a fixed shuffle of the
 * daily-quality seeds (common, not a plain plural, 6+ distinct letters), a
 * center with 20–60 answers chosen by a hash of the date, and an outer order
 * from the same hash — so every device shows the same wheel.
 *
 * STORAGE. Progress per day { w: found words, h: hints, rv: revealed,
 * p: date first played } lives in Cade.store 'cade-wordwheel-data' and, when
 * sync is set up, Cade.syncedBlob('wordwheel'); core sync is whole-blob
 * last-write-wins, so a remote copy is merged in (union of found words per
 * day, the most-revealed hint per word, revealed if either says so) and pushed
 * back when ours added something. Endless progress and preferences stay on
 * this device. Finished dailies are written to the shared Daily Hub log
 * (Cade.store 'cade-daily-log') as { r: 'Wordsmith 42/48' }.
 *
 * The Model is DOM-free and unit-tested by wordwheel.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var MIN_LEN = 4, SIZE = 9;
    var EPOCH = '2026-11-01';            // the first daily wheel (the archive starts here)
    var DAILY_MIN = 20, DAILY_MAX = 60;  // answers in a daily wheel
    var DIFFS = [                        // endless sizes: answer counts
      { id: 'light', name: 'Light', lo: 15, hi: 25 },
      { id: 'classic', name: 'Classic', lo: 26, hi: 40 },
      { id: 'deep', name: 'Deep', lo: 41, hi: 75 }
    ];
    var PTS = [0, 0, 0, 0, 1, 2, 3, 5, 8, 13];
    var FULL_BONUS = 10;                 // extra for a word that uses all nine letters
    var RANKS = [
      { name: 'Beginner', pct: 0 }, { name: 'Speller', pct: 5 }, { name: 'Puzzler', pct: 12 },
      { name: 'Lettered', pct: 20 }, { name: 'Wordwise', pct: 30 }, { name: 'Scholar', pct: 42 },
      { name: 'Virtuoso', pct: 56 }, { name: 'Wordsmith', pct: 70 }
    ];
    var TOP = RANKS.length - 1;
    var HINT_WORD = 1, HINT_LETTER = 2;  // point costs: uncover a word's length, then each letter
    var RARE_CENTER = 'jqxzs';           // never the center letter
    var DAY = 864e5;
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var WORD_RE = /^[a-z]{4,9}$/;
    var MAX_SYNC = 180000;               // bytes of JSON before old days are compacted to summaries
    var hasOwn = Object.prototype.hasOwnProperty;

    // Offensive and crude words, never answers or bonus words (ROT13 so the source reads cleanly).
    var BLOCK_ROT13 =
      'nany nahf nefr nefrf nefrubyr nffubyr nffung onfgneq onfgneqf ovgpu ovgpurf ovgpul obyybpx obyybpxf ' +
      'obare obaref obbo obbof obbol ohttre ohttrel ohggubyr pyvg pyvgf pbpx pbpxf pbba pbbaf penc penccl ' +
      'phag phagf qnexvr qvpx qvpxf qvyqb qvyqbf qlxr qlxrf sntbg snttbg snttbgf sntf sneg snegf snegrq ' +
      'shpx shpxrq shpxre shpxref shpxvat shpxf tbbx tbbxf ubbxre ubbxref ubeal wvmm xvxr xvxrf anmv anmvf ' +
      'arteb artebrf avttn avttnf avttre avttref betnfz betnfzf betl crpxre cravf cravfrf cvff cvffrq ' +
      'cvffrf cvffvat cbea cbeab cbeal cevpx cevpxf chor chorf chffl dhrre dhrref encr encrq encre encrf ' +
      'encvat encvfg encvfgf ergneq ergneqrq ergneqf fpuybat fpebghz frzra frkl funt funtf fuvg fuvgf ' +
      'fuvggl fyhg fyhgf fyhggl fzhg fbqbzl fcrez fcvp fcvpf fchax gvgf gvggl genaal gheq gheqf gjng gjngf ' +
      'intvan intvanf jnax jnaxrq jnaxre jnaxref jrgonpx juber juberf jbcf ubaxl ubaxvrf ornare ornaref ' +
      'puvax puvaxf xenhg xenhgf fcnm tlccb ulzvr wvfz xvaxl ahqvr';
    function rot13(s) { return s.replace(/[a-z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97); }); }
    var BLOCK = {};
    rot13(BLOCK_ROT13).split(/\s+/).forEach(function (w) { if (w) BLOCK[w] = 1; });
    function blocked(w) { return hasOwn.call(BLOCK, w); }

    function own(o, k) { return o && hasOwn.call(o, k); }
    function obj(o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : null; }
    function p2(n) { return (n < 10 ? '0' : '') + n; }

    // ---- day keys (local calendar dates; arithmetic through UTC so DST never shifts a day) ----
    function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function isKey(k) { return typeof k === 'string' && KEY_RE.test(k); }
    function dayNum(k) { var m = KEY_RE.exec(k); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY) : NaN; }
    function fromNum(n) { var d = new Date(n * DAY); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
    function addDays(k, n) { return fromNum(dayNum(k) + n); }
    function dayIndex(k) { return dayNum(k) - dayNum(EPOCH); }

    // ---- small deterministic randomness ----
    function hash(s) {   // FNV-1a, 32-bit
      var h = 0x811c9dc5;
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      return h >>> 0;
    }
    function rng(seed) {  // mulberry32
      var a = seed >>> 0;
      return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function shuffle(arr, r) {
      for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
      return arr;
    }

    // ---- letters ----
    function counts(w) {
      var c = new Uint8Array(26);
      for (var i = 0; i < w.length; i++) c[w.charCodeAt(i) - 97]++;
      return c;
    }
    function mask(w) { var m = 0; for (var i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) - 97); return m; }
    function fits(w, cnt) {   // w uses each letter at most as often as cnt has it
      var use = new Uint8Array(26);
      for (var i = 0; i < w.length; i++) {
        var c = w.charCodeAt(i) - 97;
        if (c < 0 || c > 25 || ++use[c] > cnt[c]) return false;
      }
      return true;
    }

    // ---- front coding: a digit (letters shared with the word before) + the rest ----
    function decodeFront(s, each) {
      var cur = '', i = 0, n = s.length;
      while (i < n) {
        var k = s.charCodeAt(i) - 48; i++;
        var j = i;
        while (j < n) { var c = s.charCodeAt(j); if (c >= 48 && c <= 57) break; j++; }
        cur = cur.slice(0, k) + s.slice(i, j);
        each(cur);
        i = j;
      }
    }
    function encodeFront(words) {   // sorted words → one string
      var prev = '', out = '';
      words.forEach(function (w) {
        var k = 0;
        while (k < 9 && k < prev.length && k < w.length && prev.charAt(k) === w.charAt(k)) k++;
        out += k + w.slice(k);
        prev = w;
      });
      return out;
    }

    // ---- the Word Wheel data file (wordwheel-words.txt) ----
    // "#" comments; "@A" then front-coded answer lines; "@W" then one wheel per line:
    // "<seed> <d|-><letter><count>…" (d = daily quality; the centers that make a good puzzle).
    function parseData(text) {
      var answers = [], wheels = [], sec = '';
      String(text).split('\n').forEach(function (line) {
        line = line.replace(/\r$/, '');
        if (!line || line.charAt(0) === '#') return;
        if (line.charAt(0) === '@') { sec = line.slice(1).trim(); return; }
        if (sec === 'A') decodeFront(line, function (w) { if (WORD_RE.test(w) && !blocked(w)) answers.push(w); });
        else if (sec === 'W') {
          var m = /^([a-z]{9}) ([d-])((?:[a-z]\d+)+)$/.exec(line);
          if (!m) return;
          var centers = {}, re = /([a-z])(\d+)/g, x;
          while ((x = re.exec(m[3]))) centers[x[1]] = +x[2];
          wheels.push({ seed: m[1], daily: m[2] === 'd', centers: centers });
        }
      });
      answers.sort();
      var n = answers.length, masks = new Int32Array(n), set = Object.create(null);
      for (var i = 0; i < n; i++) { masks[i] = mask(answers[i]); set[answers[i]] = 1; }
      var daily = [], bySeed = Object.create(null);
      wheels.forEach(function (w, i) {
        bySeed[w.seed] = i;
        if (w.daily && dailyCenters(w).length) daily.push(i);
      });
      return { answers: answers, masks: masks, set: set, wheels: wheels, daily: daily, bySeed: bySeed, perms: {} };
    }
    function dailyCenters(entry) {
      return Object.keys(entry.centers).sort().filter(function (c) {
        var n = entry.centers[c];
        return n >= DAILY_MIN && n <= DAILY_MAX && RARE_CENTER.indexOf(c) < 0;
      });
    }

    // ---- wheels ----
    // { seed, center, outer: 8 letters in display order, cnt: letter counts, key }
    function makeWheel(seed, center, outer) {
      seed = String(seed || '').toLowerCase();
      if (!/^[a-z]{9}$/.test(seed) || seed.indexOf(center) < 0) return null;
      var rest = seed.split(''), at = rest.indexOf(center);
      rest.splice(at, 1);
      if (outer) {
        if (typeof outer !== 'string' || outer.length !== 8 || outer.split('').sort().join('') !== rest.slice().sort().join('')) outer = null;
      }
      return { seed: seed, center: center, outer: outer || rest.join(''), cnt: counts(seed), key: seed + ':' + center };
    }
    function permFor(data, cycle) {
      if (data.perms[cycle]) return data.perms[cycle];
      var p = [];
      for (var i = 0; i < data.daily.length; i++) p.push(i);
      shuffle(p, rng(0x5eed1e55 ^ Math.imul(cycle + 1, 0x9E3779B1)));
      return (data.perms[cycle] = p);
    }
    function daily(data, key) {
      if (!isKey(key) || !data.daily.length) return null;
      var n = dayIndex(key), L = data.daily.length;
      var cycle = Math.floor(n / L), i = n - cycle * L;
      var entry = data.wheels[data.daily[permFor(data, cycle)[i]]];
      var r = rng(hash('wordwheel:' + key));
      var cs = dailyCenters(entry);
      var center = cs[Math.floor(r() * cs.length)];
      var w = makeWheel(entry.seed, center);
      w.outer = shuffle(w.outer.split(''), r).join('');
      w.day = key;
      return w;
    }
    // Endless: a random curated wheel whose answer count is in the size's range.
    function diffOf(id) { for (var i = 0; i < DIFFS.length; i++) if (DIFFS[i].id === id) return DIFFS[i]; return DIFFS[1]; }
    function randomWheel(data, diffId, r, avoidSeed) {
      r = r || Math.random;
      var d = diffOf(diffId), pool = [];
      data.wheels.forEach(function (w) {
        if (w.seed === avoidSeed) return;
        Object.keys(w.centers).forEach(function (c) {
          var n = w.centers[c];
          if (n >= d.lo && n <= d.hi && RARE_CENTER.indexOf(c) < 0) pool.push([w.seed, c]);
        });
      });
      if (!pool.length) return null;
      var pick = pool[Math.floor(r() * pool.length)];
      var w = makeWheel(pick[0], pick[1]);
      w.outer = shuffle(w.outer.split(''), r).join('');
      return w;
    }

    // ---- the words of a wheel ----
    function hasCenter(w, wheel) { return w.indexOf(wheel.center) >= 0; }
    function answersFor(data, wheel) {
      var out = [], wm = mask(wheel.seed), cbit = 1 << (wheel.center.charCodeAt(0) - 97);
      for (var i = 0; i < data.answers.length; i++) {
        var m = data.masks[i];
        if ((m & ~wm) || !(m & cbit)) continue;
        if (fits(data.answers[i], wheel.cnt)) out.push(data.answers[i]);
      }
      return out;
    }
    // The Letter Tiles dictionary file: a JS wrapper around { n, p: [26 front-coded strings] }.
    function parseLetterTiles(text) {
      text = String(text);
      var a = text.indexOf('p: ['), b = text.lastIndexOf(']');
      if (a < 0 || b < a) return null;
      try {
        var p = JSON.parse(text.slice(a + 3, b + 1));
        return Array.isArray(p) && p.length === 26 ? p : null;
      } catch (e) { return null; }
    }
    // Every word of the wide list that the wheel makes (4–9 letters, with the center),
    // minus the answers: the bonus words. Scans only the initial letters the wheel has,
    // skipping runs of words that share a prefix the wheel can't make.
    function bonusFor(parts, wheel, answerSet) {
      var out = [], cnt = wheel.cnt, seen = {};
      for (var c = 0; c < 26; c++) {
        if (!cnt[c] || !parts[c]) continue;
        var s = parts[c], cur = '', bad = 99, i = 0, n = s.length;
        while (i < n) {
          var k = s.charCodeAt(i) - 48; i++;
          var j = i;
          while (j < n) { var ch = s.charCodeAt(j); if (ch >= 48 && ch <= 57) break; j++; }
          cur = cur.slice(0, k) + s.slice(i, j);
          i = j;
          if (bad < k) continue;              // shares a prefix the wheel can't make
          bad = 99;
          var use = new Uint8Array(26), L = cur.length, ok = true;
          for (var q = 0; q < L; q++) {
            var x = cur.charCodeAt(q) - 97;
            if (x < 0 || x > 25 || ++use[x] > cnt[x]) { bad = q; ok = false; break; }
          }
          if (!ok || L < MIN_LEN || L > SIZE || !hasCenter(cur, wheel)) continue;
          if (answerSet[cur] || blocked(cur) || seen[cur]) continue;
          seen[cur] = 1;
          out.push(cur);
        }
      }
      return out.sort();
    }

    // ---- checking a guess ----
    // → { ok: true, kind: 'answer'|'bonus' } or { ok: false, err: 'short'|'letters'|'center'|'found'|'word'|'pending' }
    // ('pending': not an answer, and the wide list isn't loaded yet)
    function check(word, wheel, found, answerSet, bonusSet) {
      word = String(word || '').toLowerCase();
      if (word.length < MIN_LEN) return { ok: false, err: 'short' };
      if (word.length > SIZE || !fits(word, wheel.cnt)) return { ok: false, err: 'letters' };
      if (!hasCenter(word, wheel)) return { ok: false, err: 'center' };
      if (found && found.indexOf(word) >= 0) return { ok: false, err: 'found' };
      if (answerSet[word]) return { ok: true, kind: 'answer' };
      if (blocked(word)) return { ok: false, err: 'word' };
      if (!bonusSet) return { ok: false, err: 'pending' };
      if (bonusSet[word]) return { ok: true, kind: 'bonus' };
      return { ok: false, err: 'word' };
    }

    // ---- scoring and ranks ----
    function points(w) { var n = w.length; return n < MIN_LEN ? 0 : (PTS[Math.min(n, SIZE)] || 0) + (n === SIZE ? FULL_BONUS : 0); }
    function maxScore(answers) { var s = 0; answers.forEach(function (w) { s += points(w); }); return s; }
    function hintCost(h) {
      var s = 0;
      if (h) for (var w in h) if (own(h, w)) s += HINT_WORD + HINT_LETTER * Math.max(0, h[w] | 0);
      return s;
    }
    function score(day) {   // { pts, cost, score }
      var pts = 0;
      (day.w || []).forEach(function (w) { pts += points(w); });
      var cost = hintCost(day.h);
      return { pts: pts, cost: cost, score: Math.max(0, pts - cost) };
    }
    function rankNeed(i, max) { return Math.ceil(max * RANKS[i].pct / 100); }
    function rankOf(sc, max) {
      var idx = 0;
      for (var i = 1; i < RANKS.length; i++) if (max > 0 && sc >= rankNeed(i, max)) idx = i;
      var next = idx < TOP ? idx + 1 : -1;
      return {
        idx: idx, name: RANKS[idx].name, top: idx === TOP,
        next: next, nextName: next >= 0 ? RANKS[next].name : '', need: next >= 0 ? Math.max(0, rankNeed(next, max) - sc) : 0,
        pct: max > 0 ? Math.min(1, sc / rankNeed(TOP, max)) : 0
      };
    }
    // One day's standing against its answers.
    function summary(day, answers, answerSet) {
      day = day || {};
      if (day.z && !(day.w && day.w.length)) {
        var z = day.z;
        return { n: z[0], N: z[1], b: 0, sc: z[3] || 0, mx: 0, rk: z[2], top: z[2] === TOP, rv: !!day.rv, all: z[0] >= z[1] && z[1] > 0, z: true };
      }
      var n = 0, b = 0;
      (day.w || []).forEach(function (w) { if (answerSet[w]) n++; else b++; });
      var s = score(day), mx = maxScore(answers), rk = rankOf(s.score, mx);
      return { n: n, N: answers.length, b: b, sc: s.score, mx: mx, rk: rk.idx, top: rk.top, rv: !!day.rv, all: n >= answers.length && answers.length > 0 };
    }

    // ---- hints ----
    function unfound(day, answers) { var f = day.w || []; return answers.filter(function (w) { return f.indexOf(w) < 0; }); }
    // Uncover a hidden word's length: a random unfound answer that has no hint yet.
    function addHint(day, answers, r) {
      day.h = day.h || {};
      var pool = unfound(day, answers).filter(function (w) { return !own(day.h, w); });
      if (!pool.length) return null;
      var w = pool[Math.floor((r || Math.random)() * pool.length)];
      day.h[w] = 0;
      return w;
    }
    // One more letter of a hinted word (never the whole word).
    function hintLetter(day, word) {
      if (!day.h || !own(day.h, word) || (day.w || []).indexOf(word) >= 0) return false;
      if (day.h[word] >= word.length - 1) return false;
      day.h[word]++;
      return true;
    }
    function hintPattern(word, n) { return word.slice(0, n) + new Array(word.length - n + 1).join('·'); }

    // ---- hint grid: answers left per starting letter × length ----
    function grid(answers, found) {
      var lens = [], rows = {}, tot = {}, left = {}, f = {};
      (found || []).forEach(function (w) { f[w] = 1; });
      answers.forEach(function (w) {
        var L = w.length, c = w.charAt(0);
        if (lens.indexOf(L) < 0) lens.push(L);
        var row = rows[c] || (rows[c] = { all: {}, left: {}, sumAll: 0, sumLeft: 0 });
        row.all[L] = (row.all[L] || 0) + 1; row.sumAll++;
        tot[L] = (tot[L] || 0) + 1;
        if (!f[w]) { row.left[L] = (row.left[L] || 0) + 1; row.sumLeft++; left[L] = (left[L] || 0) + 1; }
      });
      lens.sort(function (a, b) { return a - b; });
      return { lens: lens, letters: Object.keys(rows).sort(), rows: rows, tot: tot, left: left };
    }

    // ---- stored progress ----
    function normWords(a) {
      var out = [], seen = {};
      if (typeof a === 'string') a = a.split(' ');
      if (!Array.isArray(a)) return out;
      a.forEach(function (w) {
        w = String(w || '').toLowerCase();
        if (WORD_RE.test(w) && !seen[w]) { seen[w] = 1; out.push(w); }
      });
      return out.sort();
    }
    function normDay(d) {
      d = obj(d) || {};
      var out = { w: normWords(d.w), h: {}, rv: d.rv ? 1 : 0, p: isKey(d.p) ? d.p : '' };
      var h = obj(d.h);
      if (h) for (var k in h) if (own(h, k) && WORD_RE.test(k)) out.h[k] = Math.max(0, Math.min(k.length - 1, h[k] | 0));
      if (Array.isArray(d.z) && d.z.length >= 3) out.z = [d.z[0] | 0, d.z[1] | 0, Math.max(0, Math.min(TOP, d.z[2] | 0)), d.z[3] | 0];
      return out;
    }
    function emptyState() { return { v: 1, d: {} }; }
    function normalize(raw) {
      var s = emptyState(), src = obj(raw) && obj(raw.d);
      if (src) for (var k in src) if (own(src, k) && isKey(k)) s.d[k] = normDay(src[k]);
      return s;
    }
    function dayEmpty(d) { return !d.w.length && !Object.keys(d.h).length && !d.rv && !d.z; }
    function serialize(state) {
      var d = {};
      Object.keys(state.d).sort().forEach(function (k) {
        var x = state.d[k];
        if (dayEmpty(x)) return;
        var o = {};
        if (x.w.length) o.w = x.w.join(' ');
        if (Object.keys(x.h).length) o.h = x.h;
        if (x.rv) o.rv = 1;
        if (x.p) o.p = x.p;
        if (x.z) o.z = x.z;
        d[k] = o;
      });
      return { v: 1, d: d };
    }
    function mergeDay(a, b) {
      if (!a) return normDay(b);
      if (!b) return normDay(a);
      var out = { w: normWords(a.w.concat(b.w)), h: {}, rv: a.rv || b.rv ? 1 : 0, p: '' };
      [a.h, b.h].forEach(function (h) { for (var k in h) if (own(h, k)) out.h[k] = Math.max(out.h[k] || 0, h[k]); });
      out.p = a.p && b.p ? (a.p < b.p ? a.p : b.p) : (a.p || b.p);
      var z = a.z && b.z ? (a.z[0] >= b.z[0] ? a.z : b.z) : (a.z || b.z);
      if (z) out.z = z.slice();
      return out;
    }
    function merge(a, b) {
      var out = emptyState(), keys = {};
      Object.keys(a.d).forEach(function (k) { keys[k] = 1; });
      Object.keys(b.d).forEach(function (k) { keys[k] = 1; });
      Object.keys(keys).forEach(function (k) { out.d[k] = mergeDay(a.d[k], b.d[k]); });
      return out;
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    // Keep the synced copy small: the oldest days with word lists become summaries
    // [answers found, answers, rank, score] until the JSON fits. sumOf(key, day) → summary.
    function compact(state, sumOf, limit) {
      limit = limit || MAX_SYNC;
      var size = JSON.stringify(serialize(state)).length, n = 0;
      if (size <= limit) return 0;
      function sizeOf(k, d) { var o = {}; o[k] = d; return JSON.stringify(serialize({ d: o }).d[k] || null).length; }
      var keys = Object.keys(state.d).sort();
      for (var i = 0; i < keys.length && size > limit; i++) {
        var k = keys[i], d = state.d[k];
        if (!d.w.length) continue;
        var s = sumOf(k, d);
        if (!s) continue;
        var before = sizeOf(k, d);
        state.d[k] = { w: [], h: {}, rv: d.rv, p: d.p, z: [s.n, s.N, s.rk, s.sc] };
        size -= before - sizeOf(k, state.d[k]);
        n++;
      }
      return n;
    }
    // Mark progress: add a found word (returns false if already there); first play date.
    function addWord(day, word, today) {
      if (day.w.indexOf(word) >= 0) return false;
      day.w.push(word);
      day.w.sort();
      if (!day.p && today) day.p = today;
      return true;
    }

    // ---- stats over the daily history ----
    // days: { key: summary + { p } }; today: key.
    function stats(days, today) {
      var keys = Object.keys(days).filter(function (k) { var s = days[k]; return s && (s.n + s.b) > 0; }).sort();
      var out = { played: keys.length, top: 0, all: 0, best: -1, words: 0, cur: 0, max: 0, onDay: 0 };
      var onDay = {};
      keys.forEach(function (k) {
        var s = days[k];
        out.words += s.n + s.b;
        if (s.top) out.top++;
        if (s.all) out.all++;
        if (s.rk > out.best) out.best = s.rk;
        if (s.p === k) { onDay[k] = 1; out.onDay++; }
      });
      // Streak: consecutive days whose wheel was played on its own day.
      var run = 0, prev = NaN;
      Object.keys(onDay).sort().forEach(function (k) {
        var n = dayNum(k);
        run = n === prev + 1 ? run + 1 : 1;
        prev = n;
        if (run > out.max) out.max = run;
      });
      var t = dayNum(today), start = onDay[today] ? t : (onDay[fromNum(t - 1)] ? t - 1 : NaN);
      if (!isNaN(start)) { var c = 0; while (onDay[fromNum(start - c)]) c++; out.cur = c; }
      return out;
    }

    // ---- the Daily Hub log ----
    // A finished daily: the top rank reached, or the day over with something found.
    function logRecord(s, key, today) {
      if (!s || (s.n + s.b) <= 0) return null;
      var r = RANKS[s.rk].name + ' ' + s.n + '/' + s.N;
      if (s.rv && !s.top) return { r: r, f: 1 };
      if (s.top || key < today) return { r: r };
      return null;
    }
    // store: { get(k) → string|null, set(k, string) }. Returns true when it wrote.
    function writeLog(store, id, key, rec) {
      if (!rec) return false;
      try {
        var L = JSON.parse(store.get('cade-daily-log') || '{}') || {};
        if (typeof L !== 'object' || Array.isArray(L)) L = {};
        var mine = obj(L[id]) || {};
        var old = mine[key];
        if (old && old.r === rec.r && !old.f === !rec.f) return false;
        mine[key] = rec.f ? { r: rec.r, f: 1 } : { r: rec.r };
        L[id] = mine;
        store.set('cade-daily-log', JSON.stringify(L));
        return true;
      } catch (e) { return false; }
    }

    return {
      MIN_LEN: MIN_LEN, SIZE: SIZE, EPOCH: EPOCH, DAILY_MIN: DAILY_MIN, DAILY_MAX: DAILY_MAX, DIFFS: DIFFS, PTS: PTS,
      FULL_BONUS: FULL_BONUS, RANKS: RANKS, TOP: TOP, HINT_WORD: HINT_WORD, HINT_LETTER: HINT_LETTER, RARE_CENTER: RARE_CENTER,
      MAX_SYNC: MAX_SYNC,
      rot13: rot13, blocked: blocked, dayKey: dayKey, isKey: isKey, dayNum: dayNum, fromNum: fromNum, addDays: addDays,
      dayIndex: dayIndex, hash: hash, rng: rng, shuffle: shuffle, counts: counts, mask: mask, fits: fits,
      decodeFront: decodeFront, encodeFront: encodeFront, parseData: parseData, dailyCenters: dailyCenters,
      makeWheel: makeWheel, daily: daily, diffOf: diffOf, randomWheel: randomWheel, answersFor: answersFor,
      parseLetterTiles: parseLetterTiles, bonusFor: bonusFor, check: check, points: points, maxScore: maxScore,
      hintCost: hintCost, score: score, rankNeed: rankNeed, rankOf: rankOf, summary: summary, unfound: unfound,
      addHint: addHint, hintLetter: hintLetter, hintPattern: hintPattern, grid: grid, normWords: normWords,
      normDay: normDay, emptyState: emptyState, normalize: normalize, serialize: serialize, mergeDay: mergeDay,
      merge: merge, same: same, compact: compact, addWord: addWord, stats: stats, logRecord: logRecord, writeLog: writeLog
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('wordwheel.css');
  var DATA_URL = Cade.asset('wordwheel-words.txt');                    // resolve now, while the folder is ours
  var WIDE_URL = Cade.asset('../lettertiles/lettertiles-words.js');

  var PANEL_ID = 'wordwheel-panel', NAME = 'Word Wheel', ICON = '🌼', LOG_ID = 'wordwheel';
  var DATA_KEY = 'cade-wordwheel-data', ENDLESS_KEY = 'cade-wordwheel-endless', PREFS_KEY = 'cade-wordwheel-prefs';
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var PRAISE = ['', '', '', '', 'Nice', 'Good', 'Great', 'Superb', 'Brilliant', 'Full wheel!'];
  var SVG = {
    stats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V11M12 20V4M19 20v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 13a8 8 0 0 0 14.3 4.9L20 16M4 4v4h4M20 20v-4h-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h10.5A1.5 1.5 0 0 1 21 7.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-6-6zM12.5 9.5l5 5M17.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  var DATA = null, dataLoad = null;           // parsed wordwheel-words.txt (kept between opens)
  var WIDE = null, wideLoad = null;           // the Letter Tiles list's 26 front-coded parts
  var state = null, blob = null, endless = null, prefs = null;
  var S = null;                               // the open panel's session
  var sums = {};                              // day key → { sig, s } summary cache
  var saveTimer = 0;

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function jget(k) { var raw = sget(k); if (!raw) return null; try { return JSON.parse(raw); } catch (e) { return null; } }
  function today() { return Model.dayKey(new Date()); }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
  function toSet(list) { var o = Object.create(null); list.forEach(function (w) { o[w] = 1; }); return o; }
  function keyParts(k) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k); return { y: +m[1], m: +m[2] - 1, d: +m[3] }; }
  function niceDate(k) { var p = keyParts(k), dow = new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay(); return DOW3[dow] + ', ' + MON3[p.m] + ' ' + p.d; }
  function isMin() { return !!(S && Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function later(fn, ms) { if (!S) return 0; var t = setTimeout(function () { if (S) { S.timers = S.timers.filter(function (x) { return x !== t; }); fn(); } }, ms); S.timers.push(t); return t; }

  // ---- loading ----------------------------------------------------------------------------
  function fetchText(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  }
  function loadData() {
    if (DATA) return Promise.resolve(DATA);
    if (!dataLoad) {
      dataLoad = fetchText(DATA_URL).then(function (t) {
        var d = Model.parseData(t);
        if (!d.answers.length || !d.daily.length) throw new Error('empty word list');
        DATA = d;
        return d;
      });
      dataLoad.catch(function () { dataLoad = null; });
    }
    return dataLoad;
  }
  function loadWide() {
    if (WIDE) return Promise.resolve(WIDE);
    if (!wideLoad) {
      wideLoad = fetchText(WIDE_URL).then(function (t) {
        var p = Model.parseLetterTiles(t);
        if (!p) throw new Error('bad word list');
        WIDE = p;
        return p;
      });
      wideLoad.catch(function () { wideLoad = null; });
    }
    return wideLoad;
  }

  // ---- stored progress: Cade.store copy + synced blob (merged) ----------------------------------
  function loadState() {
    if (state) return;
    var shadow = Model.normalize(jget(DATA_KEY));
    var cur = Model.emptyState();
    try {
      if (typeof Cade.syncedBlob === 'function') {
        blob = Cade.syncedBlob('wordwheel', { onChange: onRemote });
        cur = Model.normalize(blob.get());
      }
    } catch (e) { blob = null; }
    state = Model.merge(shadow, cur);
    if (blob && !Model.same(state, cur)) saveSoon();
    endless = jget(ENDLESS_KEY) || {};
    endless.day = Model.normDay(endless.day);
    prefs = jget(PREFS_KEY) || {};
    if (typeof prefs.grid !== 'boolean') prefs.grid = false;
    if (!Model.diffOf(prefs.diff) || Model.diffOf(prefs.diff).id !== prefs.diff) prefs.diff = 'classic';
    if (prefs.mode !== 'endless') prefs.mode = 'daily';
    prefs.ends = prefs.ends | 0;
  }
  function savePrefs() { sset(PREFS_KEY, JSON.stringify(prefs)); }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500); }
  function flush() {
    clearTimeout(saveTimer); saveTimer = 0;
    if (!state) return;
    if (DATA) Model.compact(state, function (k) { return sumFor(k); });
    var ser = Model.serialize(state);
    sset(DATA_KEY, JSON.stringify(ser));
    try { if (blob) blob.set(ser); } catch (e) {}
    if (endless) sset(ENDLESS_KEY, JSON.stringify({ diff: endless.diff, seed: endless.seed, c: endless.c, o: endless.o, day: Model.serialize({ d: { '2000-01-01': endless.day } }).d['2000-01-01'] || {} }));
  }
  // A newer copy from another device: merge ours in and push back only if that added something.
  function onRemote(data) {
    if (!state) return;
    var remote = Model.normalize(data);
    state = Model.merge(state, remote);
    sums = {};
    if (!Model.same(state, remote)) saveSoon();
    else sset(DATA_KEY, JSON.stringify(Model.serialize(state)));
    if (S && S.wheel && S.mode === 'daily') { renderList(); renderMeta(); renderGrid(); if (S.sheet) renderSheet(); }
  }
  window.addEventListener('pagehide', function () { if (saveTimer) flush(); });

  // ---- per-day summaries (cached; the wheel and answers are cheap to rebuild) -------------------------
  function answersOf(key) { var w = Model.daily(DATA, key); return w ? Model.answersFor(DATA, w) : []; }
  function sumFor(key) {
    var d = state.d[key];
    if (!d || !DATA) return null;
    var sig = d.w.length + '|' + Model.hintCost(d.h) + '|' + d.rv + '|' + (d.z ? d.z.join() : '');
    var c = sums[key];
    if (c && c.sig === sig) return c.s;
    var ans = answersOf(key), s = Model.summary(d, ans, toSet(ans));
    s.p = d.p;
    sums[key] = { sig: sig, s: s };
    return s;
  }
  function logDay(key) {
    if (!DATA || !state.d[key]) return;
    Model.writeLog(Cade.store, LOG_ID, key, Model.logRecord(sumFor(key), key, today()));
  }
  // Days that ended since the last visit: log them with the rank they reached.
  function logRecent() {
    var t = today();
    Object.keys(state.d).forEach(function (k) { if (k < t && Model.dayNum(t) - Model.dayNum(k) <= 30) logDay(k); });
  }

  // ---- the session ----------------------------------------------------------------------------
  function day() {
    if (S.mode === 'endless') return endless.day;
    return state.d[S.key] || (state.d[S.key] = Model.normDay({}));
  }
  function ensureEndless(fresh) {
    var w = !fresh && endless.seed ? Model.makeWheel(endless.seed, endless.c, endless.o) : null;
    if (w && DATA.bySeed[w.seed] !== undefined) return w;
    w = Model.randomWheel(DATA, prefs.diff, Math.random, endless.seed);
    endless.diff = prefs.diff; endless.seed = w.seed; endless.c = w.center; endless.o = w.outer;
    endless.day = Model.normDay({});
    saveSoon();
    return w;
  }
  function setPuzzle(mode, key, freshEndless) {
    S.mode = mode;
    S.key = mode === 'daily' ? key : '';
    S.wheel = mode === 'endless' ? ensureEndless(freshEndless) : Model.daily(DATA, key);
    S.answers = Model.answersFor(DATA, S.wheel);
    S.aset = toSet(S.answers);
    S.max = Model.maxScore(S.answers);
    S.bset = null;
    S.pending = null;
    S.slots = S.wheel.outer.split('').map(function (ch, i) { return { id: i, ch: ch }; });
    S.entry = [];
    S.armed = '';
    S.expanded = false;
    S.lastRank = rank().idx;
    if (mode !== prefs.mode) { prefs.mode = mode; savePrefs(); }
    prepBonus();
    renderAll();
  }
  function prepBonus() {
    var s = S;
    loadWide().then(function () {
      if (S !== s || !S.wheel) return;
      S.bset = toSet(Model.bonusFor(WIDE, S.wheel, S.aset));
      var waiting = S.pending || [];
      S.pending = null;
      waiting.forEach(function (w) { submitWord(w, true); });
    }, function () {
      if (S !== s) return;
      S.wideFailed = true;
      if (S.pending) { S.pending = null; toast('Not in the main list (bonus words can’t load offline)', 'bad', 2400); }
    });
  }
  function rank() { return Model.rankOf(Model.score(day()).score, S.max); }
  function canPlay() { return !!(S && S.wheel && !day().rv); }

  // ---- rendering ---------------------------------------------------------------------------------
  function q(sel) { return S.root.querySelector(sel); }
  function bodyHtml() {
    return '<div class="ww-root">' +
      '<div class="ww-bar">' +
        '<div class="ww-modes" role="tablist" aria-label="Puzzle">' +
          '<button type="button" class="ww-mode" role="tab" data-act="mode" data-mode="daily">Today</button>' +
          '<button type="button" class="ww-mode" role="tab" data-act="mode" data-mode="archive">Archive</button>' +
          '<button type="button" class="ww-mode" role="tab" data-act="mode" data-mode="endless">Endless</button>' +
        '</div>' +
        '<button type="button" class="ww-ic" data-act="sheet" data-sheet="stats" title="Stats" aria-label="Stats">' + SVG.stats + '</button>' +
        '<button type="button" class="ww-ic ww-ic-q" data-act="sheet" data-sheet="help" title="How to play" aria-label="How to play">?</button>' +
      '</div>' +
      '<div class="ww-main">' +
        '<div class="ww-play">' +
          '<div class="ww-meta">' +
            '<div class="ww-meta-top"><span class="ww-lbl ww-when"></span><span class="ww-meta-acts"></span></div>' +
            '<div class="ww-score-row"><span class="ww-rank"></span><span class="ww-next"></span><span class="ww-score"><b class="ww-pts">0</b><span class="ww-unit">pts</span></span></div>' +
            '<div class="ww-track" aria-hidden="true"><div class="ww-fill"></div><div class="ww-ticks"></div></div>' +
          '</div>' +
          '<div class="ww-entry-wrap">' +
            '<div class="ww-toast" role="status" aria-live="polite"></div>' +
            '<div class="ww-entry" aria-label="Current word"></div>' +
            '<button type="button" class="ww-clear" data-act="clear" title="Clear (Esc)" aria-label="Clear the word" hidden>×</button>' +
          '</div>' +
          '<div class="ww-wheel-wrap"><svg class="ww-wheel" viewBox="-100 -100 200 200" role="group" aria-label="Letter wheel"></svg></div>' +
          '<div class="ww-ctrls">' +
            '<button type="button" class="ww-btn" data-act="del" title="Delete (Backspace)">' + SVG.back + '<span>Delete</span></button>' +
            '<button type="button" class="ww-btn ww-round" data-act="shuffle" title="Shuffle (Space)" aria-label="Shuffle">' + SVG.shuffle + '</button>' +
            '<button type="button" class="ww-btn ww-primary" data-act="enter" title="Enter">Enter</button>' +
          '</div>' +
        '</div>' +
        '<div class="ww-side"><div class="ww-side-in">' +
          '<div class="ww-side-head">' +
            '<span class="ww-lbl">Found</span><span class="ww-found"><b class="ww-found-n">0</b><span class="ww-found-of"></span></span>' +
            '<span class="ww-side-acts">' +
              '<button type="button" class="ww-chip" data-act="grid" aria-pressed="false" title="Words left per starting letter and length">Grid</button>' +
              '<button type="button" class="ww-chip" data-act="sheet" data-sheet="hints">Hints</button>' +
              '<button type="button" class="ww-chip ww-expand" data-act="expand" title="Show more" aria-label="Show more">' + SVG.expand + '</button>' +
            '</span>' +
          '</div>' +
          '<div class="ww-scroll"><div class="ww-grid" hidden></div><div class="ww-list"></div></div>' +
        '</div></div>' +
      '</div>' +
      '<div class="ww-sheet" hidden><div class="ww-sheet-card" role="dialog" aria-modal="true"></div></div>' +
      '<div class="ww-loading"><span class="ww-spin-dot"></span><span class="ww-loading-t">Loading words…</span></div>' +
    '</div>';
  }
  function renderAll() {
    renderBar(); renderWheel(); renderEntry(); renderMeta(); renderList(); renderGrid();
    if (S.sheet) renderSheet();
  }
  function renderBar() {
    var cur = S.mode === 'endless' ? 'endless' : S.key === today() ? 'daily' : 'archive';
    Array.prototype.forEach.call(S.root.querySelectorAll('.ww-mode'), function (b) {
      var on = b.getAttribute('data-mode') === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  // The wheel: eight ring segments and the center disc.
  function segPath(i) {
    var R = 97, r = 49, g = 2.4, c = -Math.PI / 2 + i * Math.PI / 4, h = Math.PI / 8;
    function pt(rad, a) { return (rad * Math.cos(a)).toFixed(2) + ' ' + (rad * Math.sin(a)).toFixed(2); }
    return 'M' + pt(R, c - h + g / R) + 'A' + R + ' ' + R + ' 0 0 1 ' + pt(R, c + h - g / R) +
      'L' + pt(r, c + h - g / r) + 'A' + r + ' ' + r + ' 0 0 0 ' + pt(r, c - h + g / r) + 'Z';
  }
  function renderWheel() {
    var html = '<g class="ww-ring">';
    for (var i = 0; i < 8; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 4;
      html += '<g class="ww-seg" role="button" data-seg="' + i + '"><path d="' + segPath(i) + '"/>' +
        '<text x="' + (73 * Math.cos(a)).toFixed(2) + '" y="' + (73 * Math.sin(a)).toFixed(2) + '"></text></g>';
    }
    html += '</g><g class="ww-seg ww-center" role="button" data-seg="8"><circle r="43"/><text x="0" y="0"></text></g>';
    q('.ww-wheel').innerHTML = html;
    renderSlots();
  }
  function renderSlots() {
    var used = {}, segs = S.root.querySelectorAll('.ww-seg');
    S.entry.forEach(function (id) { used[id] = 1; });
    var play = canPlay();
    for (var i = 0; i < 9; i++) {
      var g = segs[i], ch = i < 8 ? S.slots[i].ch : S.wheel.center, id = i < 8 ? S.slots[i].id : 8;
      var t = g.querySelector('text');
      if (t.textContent !== ch.toUpperCase()) t.textContent = ch.toUpperCase();
      g.setAttribute('data-id', id);
      g.classList.toggle('used', !!used[id]);
      g.setAttribute('aria-label', (i === 8 ? 'Center letter ' : 'Letter ') + ch.toUpperCase());
    }
    q('.ww-wheel').classList.toggle('off', !play);
    q('[data-act="enter"]').disabled = !play;
    q('[data-act="del"]').disabled = !play;
  }
  function renderEntry() {
    var el = q('.ww-entry'), html = '';
    if (!S.entry.length) {
      var d = day();
      html = '<span class="ww-ph">' + (d.rv ? 'Revealed — every word is listed' : 'Tap or type letters · use “' + S.wheel.center.toUpperCase() + '”') + '</span>';
    } else {
      S.entry.forEach(function (id) {
        var ch = letterOf(id);
        html += '<span class="ww-l' + (id === 8 ? ' ww-lc' : '') + '">' + ch.toUpperCase() + '</span>';
      });
      html += '<span class="ww-caret"></span>';
    }
    el.innerHTML = html;
    el.classList.toggle('ww-has', S.entry.length > 0);
    q('.ww-clear').hidden = !S.entry.length;
  }
  function letterOf(id) {
    if (id === 8) return S.wheel.center;
    for (var i = 0; i < 8; i++) if (S.slots[i].id === id) return S.slots[i].ch;
    return '';
  }
  function renderMeta() {
    var d = day(), sc = Model.score(d), r = Model.rankOf(sc.score, S.max);
    var when = q('.ww-when'), acts = q('.ww-meta-acts');
    if (S.mode === 'endless') {
      when.textContent = 'Endless · ' + Model.diffOf(endless.diff || prefs.diff).name + (d.rv ? ' · revealed' : '');
      acts.innerHTML = '<span class="ww-seg-ctl" role="radiogroup" aria-label="Size of the next wheel">' + Model.DIFFS.map(function (x) {
        return '<button type="button" role="radio" aria-checked="' + (prefs.diff === x.id) + '" class="' + (prefs.diff === x.id ? 'on' : '') + '" data-act="diff" data-diff="' + x.id + '" title="' + x.lo + '–' + x.hi + ' words">' + x.name + '</button>';
      }).join('') + '</span><button type="button" class="ww-quiet' + (S.armed === 'new' ? ' armed' : '') + '" data-act="new">' + (S.armed === 'new' ? 'Skip it?' : 'New') + '</button>';
    } else {
      var isToday = S.key === today();
      when.textContent = (isToday ? 'Today' : 'Archive') + ' · ' + niceDate(S.key);
      acts.innerHTML = isToday ? '' : d.rv ? '<span class="ww-tag">Revealed</span>' :
        '<button type="button" class="ww-quiet' + (S.armed === 'reveal' ? ' armed' : '') + '" data-act="reveal">' + (S.armed === 'reveal' ? 'Reveal every word?' : 'Reveal all') + '</button>';
    }
    q('.ww-rank').textContent = r.name;
    q('.ww-rank').setAttribute('data-rk', r.idx);
    q('.ww-pts').textContent = sc.score;
    q('.ww-fill').style.width = (r.pct * 100).toFixed(1) + '%';
    var ticks = '';
    for (var i = 1; i < Model.RANKS.length; i++) {
      var need = Model.rankNeed(i, S.max), x = Model.RANKS[i].pct / Model.RANKS[Model.TOP].pct * 100;
      ticks += '<i class="' + (sc.score >= need ? 'on' : '') + '" style="left:' + x.toFixed(2) + '%" title="' + Model.RANKS[i].name + ' · ' + need + ' pts"></i>';
    }
    q('.ww-ticks').innerHTML = ticks;
    var left = S.answers.length - foundAnswers(d);
    var next = r.top ? (d.rv ? 'top rank' : left ? plural(left, 'word') + ' still hidden' : 'every word found') :
      '<b>' + r.need + '</b> to ' + r.nextName;
    if (sc.cost) next += '<span class="ww-cost" title="Points spent on hints">−' + sc.cost + ' hints</span>';
    q('.ww-next').innerHTML = next;
    q('.ww-next').title = r.top ? '' : r.need + ' more ' + (r.need === 1 ? 'point' : 'points') + ' to reach ' + r.nextName;
    var n = foundAnswers(d);
    q('.ww-found-n').textContent = n;
    q('.ww-found-of').textContent = '/' + S.answers.length;
  }
  function foundAnswers(d) { var n = 0; d.w.forEach(function (w) { if (S.aset[w]) n++; }); return n; }

  // The found list: one group per length (sorted), hinted words as patterns, bonus words last.
  function groupHtml(L, isNew) {
    var d = day(), found = {}, hints = d.h, words = [];
    d.w.forEach(function (w) { found[w] = 1; });
    var tot = 0, got = 0;
    S.answers.forEach(function (w) {
      if (w.length !== L) return;
      tot++;
      if (found[w]) { got++; words.push('<span class="ww-w' + (w === isNew ? ' ww-new' : '') + '">' + esc(w) + '</span>'); }
      else if (d.rv) words.push('<span class="ww-w ww-miss" title="Missed">' + esc(w) + '</span>');
    });
    var hinted = [];
    Object.keys(hints).sort().forEach(function (w) {
      if (w.length === L && !found[w] && !d.rv) hinted.push('<span class="ww-w ww-hintw" title="Hint: ' + L + ' letters">' + esc(Model.hintPattern(w, hints[w]).toUpperCase()) + '</span>');
    });
    return '<div class="ww-gh"><span class="ww-lbl">' + L + ' letters</span><span class="ww-cnt' + (got === tot ? ' done' : '') + '">' + got + '<span>/' + tot + '</span></span></div>' +
      '<div class="ww-ws">' + words.join('') + hinted.join('') + (!words.length && !hinted.length ? '<span class="ww-none">–</span>' : '') + '</div>';
  }
  function bonusHtml(isNew) {
    var d = day(), b = d.w.filter(function (w) { return !S.aset[w]; });
    return '<div class="ww-gh"><span class="ww-lbl">Bonus words</span><span class="ww-cnt">' + b.length + '</span></div>' +
      '<div class="ww-ws">' + b.map(function (w) { return '<span class="ww-w ww-bonus' + (w === isNew ? ' ww-new' : '') + '">' + esc(w) + '</span>'; }).join('') + '</div>';
  }
  function lensOf() { var o = {}; S.answers.forEach(function (w) { o[w.length] = 1; }); return Object.keys(o).map(Number).sort(function (a, b) { return a - b; }); }
  function renderList() {
    var d = day(), el = q('.ww-list');
    if (!d.w.length && !Object.keys(d.h).length && !d.rv) {
      el.innerHTML = '<div class="ww-empty"><b>' + plural(S.answers.length, 'word') + ' to find.</b> Every word has 4+ letters and uses the center “' +
        S.wheel.center.toUpperCase() + '”; letters can’t be used more often than the wheel shows them. Found words gather here by length.' +
        '<div class="ww-empty-tip">Stuck? <b>Grid</b> counts the words left by starting letter, and <b>Hints</b> uncover one for a few points.</div></div>';
      return;
    }
    var html = '';
    lensOf().forEach(function (L) { html += '<section class="ww-grp" data-len="' + L + '">' + groupHtml(L) + '</section>'; });
    if (d.w.some(function (w) { return !S.aset[w]; })) html += '<section class="ww-grp ww-grp-b" data-len="b">' + bonusHtml() + '</section>';
    el.innerHTML = html;
  }
  // After a find: refresh only that word's group.
  function refreshGroup(word) {
    var isAns = !!S.aset[word], sec = q('.ww-grp[data-len="' + (isAns ? word.length : 'b') + '"]');
    if (!sec) { renderList(); markNew(word); return; }
    sec.innerHTML = isAns ? groupHtml(word.length, word) : bonusHtml(word);
    var chip = sec.querySelector('.ww-new');
    if (chip && chip.scrollIntoView) { try { chip.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }
  function markNew(word) {
    Array.prototype.forEach.call(S.root.querySelectorAll('.ww-list .ww-w'), function (c) {
      if (c.textContent === word && !c.classList.contains('ww-miss')) {
        c.classList.add('ww-new');
        try { c.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      }
    });
  }
  function renderGrid() {
    var el = q('.ww-grid'), btn = q('[data-act="grid"]');
    btn.classList.toggle('on', prefs.grid);
    btn.setAttribute('aria-pressed', prefs.grid ? 'true' : 'false');
    el.hidden = !prefs.grid;
    if (!prefs.grid) return;
    var d = day(), g = Model.grid(S.answers, d.rv ? S.answers : d.w);
    function cell(all, left, cls) {
      cls = cls ? cls + ' ' : '';
      if (!all) return '<td class="' + cls + 'nil">·</td>';
      if (!left) return '<td class="' + cls + 'done" title="All found">✓</td>';
      return '<td' + (cls ? ' class="' + cls.trim() + '"' : '') + '>' + left + '</td>';
    }
    var html = '<table class="ww-gt"><thead><tr><th></th>' + g.lens.map(function (L) { return '<th>' + L + '</th>'; }).join('') + '<th class="sum">Σ</th></tr></thead><tbody>';
    g.letters.forEach(function (c) {
      var row = g.rows[c];
      html += '<tr><th>' + c.toUpperCase() + '</th>' + g.lens.map(function (L) { return cell(row.all[L] || 0, row.left[L] || 0); }).join('') + cell(row.sumAll, row.sumLeft, 'sum') + '</tr>';
    });
    var allLeft = 0;
    g.lens.forEach(function (L) { allLeft += g.left[L] || 0; });
    html += '<tr class="tot"><th>Σ</th>' + g.lens.map(function (L) { return cell(g.tot[L], g.left[L] || 0); }).join('') + cell(S.answers.length, allLeft, 'sum') + '</tr></tbody></table>' +
      '<div class="ww-gnote">Words left to find, by first letter and length</div>';
    el.innerHTML = html;
  }

  // ---- feedback ---------------------------------------------------------------------------------
  function toast(msg, kind, ms) {
    if (!S) return;
    var t = q('.ww-toast');
    t.textContent = msg;
    t.className = 'ww-toast show ' + (kind || '');
    clearTimeout(S.toastT);
    S.toastT = setTimeout(function () { if (S) t.classList.remove('show'); }, ms || 1300);
  }
  // The word just submitted lifts away (or shakes) as a copy, so the next word can start at once.
  function ghost(cls) {
    if (reduced()) return;
    var e = q('.ww-entry'), g = e.cloneNode(true);
    g.className = 'ww-entry ww-ghost ' + cls;
    g.removeAttribute('aria-label');
    g.setAttribute('aria-hidden', 'true');
    e.parentNode.appendChild(g);
    later(function () { g.remove(); }, 420);
  }
  function anim(el, cls, ms) {
    if (!el || reduced()) return;
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    later(function () { el.classList.remove(cls); }, ms);
  }

  // ---- input ---------------------------------------------------------------------------------------
  function tapId(id) {
    if (!canPlay()) { if (day().rv) toast('This wheel is revealed', 'bad'); return; }
    if (S.entry.indexOf(id) >= 0) { anim(segEl(id), 'ww-nope', 260); return; }
    if (S.entry.length >= Model.SIZE) return;
    S.entry.push(id);
    renderEntry(); renderSlots();
    anim(segEl(id), 'ww-tap', 220);
  }
  function segEl(id) { return S.root.querySelector('.ww-seg[data-id="' + id + '"]'); }
  function typeLetter(ch) {
    if (!canPlay()) { if (S.wheel && day().rv) toast('This wheel is revealed', 'bad'); return; }
    var used = {};
    S.entry.forEach(function (id) { used[id] = 1; });
    if (S.wheel.center === ch && !used[8]) { tapId(8); return; }
    for (var i = 0; i < 8; i++) if (S.slots[i].ch === ch && !used[S.slots[i].id]) { tapId(S.slots[i].id); return; }
    anim(q('.ww-entry'), 'ww-shake', 320);
    toast('“' + ch.toUpperCase() + '” isn’t ' + (S.wheel.seed.indexOf(ch) >= 0 ? 'left on the wheel' : 'on the wheel'), 'bad', 900);
  }
  function backspace() {
    if (!S.entry.length) return;
    S.entry.pop();
    renderEntry(); renderSlots();
  }
  function clearEntry() { if (!S || !S.entry.length) return; S.entry = []; renderEntry(); renderSlots(); }
  function shuffleWheel() {
    if (!S || !S.wheel) return;
    var ring = q('.ww-ring');
    function swap() {
      var before = S.slots.map(function (s) { return s.id; }).join();
      for (var tries = 0; tries < 5; tries++) {
        Model.shuffle(S.slots, Math.random);
        if (S.slots.map(function (s) { return s.id; }).join() !== before) break;
      }
      renderSlots();
    }
    if (reduced()) { swap(); return; }
    ring.classList.add('ww-out');
    later(function () { swap(); ring.classList.remove('ww-out'); }, 120);
  }
  function submit() {
    if (!canPlay() || !S.entry.length) return;
    var word = S.entry.map(letterOf).join('');
    submitWord(word);
  }
  var ERR = {
    short: 'Too short — words need 4+ letters',
    letters: 'Uses letters the wheel doesn’t have',
    center: '', found: 'Already found',
    word: 'Not in the word list'
  };
  // late: a word that waited for the bonus list (the entry has already moved on).
  function submitWord(word, late) {
    var d = day(), res = Model.check(word, S.wheel, d.w, S.aset, S.bset);
    if (res.err === 'pending') {
      if (S.wideFailed) res = { ok: false, err: 'word' };
      else if (!late) { (S.pending = S.pending || []).push(word); ghost('ww-accept'); clearEntry(); toast('Checking…', '', 6000); return; }
    }
    if (!res.ok) {
      toast(res.err === 'center' ? 'Missing the center letter “' + S.wheel.center.toUpperCase() + '”' : ERR[res.err] || 'Not a word', res.err === 'found' ? 'dup' : 'bad');
      if (res.err === 'found') markNew(word);
      if (!late) { ghost('ww-shake'); clearEntry(); }
      return;
    }
    var before = Model.rankOf(Model.score(d).score, S.max);
    Model.addWord(d, word, S.mode === 'daily' ? today() : '');
    if (S.mode === 'daily') { if (sums[S.key]) delete sums[S.key]; }
    saveSoon();
    var pts = Model.points(word), after = Model.rankOf(Model.score(d).score, S.max);
    var nine = word.length === Model.SIZE;
    if (!late) { ghost('ww-accept'); S.entry = []; renderEntry(); renderSlots(); }
    if (nine) anim(q('.ww-wheel'), 'ww-spin', 800);
    haptic(nine ? 30 : 10);
    var msg = res.kind === 'bonus' ? 'Bonus word +' + pts : (PRAISE[word.length] || 'Nice') + ' +' + pts;
    var kind = res.kind === 'bonus' ? 'bonus' : nine ? 'great' : 'ok';
    var allDone = res.kind === 'answer' && foundAnswers(d) === S.answers.length;
    if (allDone) { msg = 'Every word found! +' + pts; kind = 'great'; }
    else if (after.idx > before.idx) { msg = (after.top ? 'Wordsmith! Top rank' : 'Rank up: ' + after.name) + ' · +' + pts; kind = 'great'; }
    toast(msg, kind, after.idx > before.idx || allDone ? 2200 : 1200);
    if (after.idx > before.idx) anim(q('.ww-rank'), 'ww-pop', 400);
    if (!q('.ww-list .ww-grp')) { renderList(); markNew(word); } else refreshGroup(word);
    renderMeta();
    if (prefs.grid) renderGrid();
    if (S.sheet === 'hints') renderSheet();
    if (S.mode === 'daily') logDay(S.key);
    else if (allDone) { prefs.ends++; savePrefs(); }
  }
  function reveal() {
    var d = day();
    if (S.mode === 'daily' && S.key >= today()) return;
    d.rv = 1;
    S.armed = '';
    S.entry = [];
    if (S.mode === 'daily') { delete sums[S.key]; logDay(S.key); }
    saveSoon();
    renderAll();
  }
  function arm(what) {
    S.armed = what;
    renderMeta();
    if (S.sheet === 'hints') renderSheet();
    clearTimeout(S.armT);
    S.armT = setTimeout(function () { if (S && S.armed === what) { S.armed = ''; renderMeta(); if (S.sheet === 'hints') renderSheet(); } }, 3500);
  }

  // ---- hints ----------------------------------------------------------------------------------------
  function hintWord() {
    if (!canPlay()) return;
    var w = Model.addHint(day(), S.answers, Math.random);
    if (!w) { toast('Every hidden word already has a hint', 'bad'); return; }
    afterHint(w);
    toast('A ' + w.length + '-letter word · −' + Model.HINT_WORD, 'hint');
  }
  function hintLetter(word) {
    if (!canPlay() || !Model.hintLetter(day(), word)) return;
    afterHint(word);
    toast('One more letter · −' + Model.HINT_LETTER, 'hint');
  }
  function afterHint(word) {
    if (S.mode === 'daily') delete sums[S.key];
    saveSoon();
    var sec = q('.ww-grp[data-len="' + word.length + '"]');
    if (sec) sec.innerHTML = groupHtml(word.length); else renderList();
    renderMeta();
    renderSheet();
  }

  // ---- sheets: help, stats, hints, archive ----------------------------------------------------------
  function openSheet(name) {
    S.sheet = name;
    if (name === 'archive' && !S.calMonth) S.calMonth = (S.mode === 'daily' ? S.key : today()).slice(0, 7);
    if (name === 'stats') S.calMonth = S.calMonth || today().slice(0, 7);
    renderSheet();
    var sh = q('.ww-sheet');
    sh.hidden = false;
    anim(sh, 'ww-in', 200);
  }
  function closeSheet() {
    if (!S || !S.sheet) return;
    S.sheet = '';
    q('.ww-sheet').hidden = true;
  }
  function sheetHead(title) {
    return '<div class="ww-sh-head"><span class="ww-sh-title">' + title + '</span><button type="button" class="ww-ic" data-act="close-sheet" aria-label="Close" title="Close (Esc)">×</button></div>';
  }
  function renderSheet() {
    var card = q('.ww-sheet-card'), html = '';
    if (S.sheet === 'help') html = helpHtml();
    else if (S.sheet === 'stats') html = statsHtml();
    else if (S.sheet === 'hints') html = hintsHtml();
    else if (S.sheet === 'archive') html = archiveHtml();
    var sc = card.querySelector('.ww-sh-body'), top = sc ? sc.scrollTop : 0;
    card.innerHTML = html;
    card.setAttribute('aria-label', S.sheet);
    sc = card.querySelector('.ww-sh-body');
    if (sc && top) sc.scrollTop = top;
  }
  function helpHtml() {
    var rk = Model.RANKS.map(function (r) { return '<tr><td>' + r.name + '</td><td>' + (r.pct ? r.pct + '%' : '–') + '</td></tr>'; }).join('');
    return sheetHead('How to play') + '<div class="ww-sh-body ww-prose">' +
      '<p>Make words from the wheel. Each word needs <b>4 or more letters</b> and must use the <b>center letter</b>. A letter can be used as many times as it appears on the wheel. Every wheel hides at least one <b>nine-letter word</b> that uses them all.</p>' +
      '<div class="ww-lbl">Points</div>' +
      '<div class="ww-pts-row">' + [4, 5, 6, 7, 8, 9].map(function (L) { return '<span><b>' + Model.PTS[L] + '</b>' + L + ' letters</span>'; }).join('') + '</div>' +
      '<p>A nine-letter word earns <b>+' + Model.FULL_BONUS + '</b> more. Bonus words — real but less common — score too, though you never need them.</p>' +
      '<div class="ww-lbl">Ranks</div><table class="ww-rt"><tbody>' + rk + '</tbody></table>' +
      '<p class="ww-muted">Ranks are shares of the points the required words are worth; Wordsmith is the top. Hints cost ' + Model.HINT_WORD + ' point to uncover a word’s length and ' + Model.HINT_LETTER + ' for each letter.</p>' +
      '<div class="ww-lbl">Keys</div><p class="ww-keys"><kbd>A–Z</kbd> type · <kbd>Enter</kbd> submit · <kbd>⌫</kbd> delete · <kbd>Space</kbd> shuffle · <kbd>Esc</kbd> clear</p>' +
      '<p class="ww-muted">A new wheel arrives every day at midnight, the same for everyone. Past days wait in the Archive; Endless deals fresh wheels in three sizes.</p>' +
    '</div>';
  }
  function hintsHtml() {
    var d = day(), cost = Model.hintCost(d.h), list = Object.keys(d.h).sort(function (a, b) { return a.length - b.length || (a < b ? -1 : 1); });
    var rows = list.map(function (w) {
      var found = d.w.indexOf(w) >= 0 || d.rv, n = d.h[w];
      return '<div class="ww-hr' + (found ? ' got' : '') + '"><span class="ww-hp">' + esc((found ? w : Model.hintPattern(w, n)).toUpperCase()) + '</span>' +
        '<span class="ww-hl">' + w.length + ' letters</span>' +
        (found ? '<span class="ww-hok">✓ found</span>' : n >= w.length - 1 ? '<span class="ww-hl">all but one</span>' :
          '<button type="button" class="ww-quiet" data-act="hint-letter" data-i="' + list.indexOf(w) + '">+ Letter <span class="ww-c">−' + Model.HINT_LETTER + '</span></button>') + '</div>';
    }).join('');
    var left = Model.unfound(d, S.answers).filter(function (w) { return !Object.prototype.hasOwnProperty.call(d.h, w); }).length;
    return sheetHead('Hints') + '<div class="ww-sh-body">' +
      '<p class="ww-muted">Uncover a hidden word to see how long it is, then reveal its letters one at a time. Each hint comes off your score.</p>' +
      '<div class="ww-hint-top"><button type="button" class="ww-btn ww-primary" data-act="hint-word"' + (left && canPlay() ? '' : ' disabled') + '>Uncover a word <span class="ww-c">−' + Model.HINT_WORD + '</span></button>' +
      '<span class="ww-lbl">Spent</span><b class="ww-num">' + (cost ? '−' + cost : '0') + '</b></div>' +
      (rows ? '<div class="ww-hlist">' + rows + '</div>' : '<div class="ww-empty">No hints yet. Uncovered words also show in the list as dots, like <b>GR···</b>.</div>') +
      (!d.rv && (S.mode === 'endless' || S.key < today()) ? '<div class="ww-hint-foot"><button type="button" class="ww-quiet' + (S.armed === 'reveal' ? ' armed' : '') + '" data-act="reveal">' +
        (S.armed === 'reveal' ? 'Tap again to reveal' : 'Reveal every word') + '</button><span class="ww-muted">Shows the words you missed and ends this wheel.</span></div>' : '') +
    '</div>';
  }
  function rkClass(s) { return s ? ' r' + s.rk + (s.top ? ' top' : '') + (s.rv ? ' rv' : '') : ''; }
  function calHtml(month, act) {
    var p = /^(\d{4})-(\d{2})$/.exec(month), y = +p[1], m = +p[2] - 1, t = today(), first = Model.EPOCH;
    var start = new Date(Date.UTC(y, m, 1)).getUTCDay(), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var prev = m === 0 ? (y - 1) + '-12' : y + '-' + (m < 10 ? '0' : '') + m;
    var next = m === 11 ? (y + 1) + '-01' : y + '-' + (m + 2 < 10 ? '0' : '') + (m + 2);
    var html = '<div class="ww-cal-nav"><button type="button" class="ww-ic" data-act="cal" data-m="' + prev + '"' + (prev < first.slice(0, 7) ? ' disabled' : '') + ' aria-label="Previous month">‹</button>' +
      '<span class="ww-cal-t">' + MON[m] + ' ' + y + '</span>' +
      '<button type="button" class="ww-ic" data-act="cal" data-m="' + next + '"' + (next > t.slice(0, 7) ? ' disabled' : '') + ' aria-label="Next month">›</button></div>' +
      '<div class="ww-cal">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(function (x) { return '<span class="ww-dow">' + x + '</span>'; }).join('');
    for (var i = 0; i < start; i++) html += '<span></span>';
    for (var dd = 1; dd <= days; dd++) {
      var k = month + '-' + (dd < 10 ? '0' : '') + dd, s = state.d[k] && (state.d[k].w.length || state.d[k].z || state.d[k].rv) ? sumFor(k) : null;
      var off = k < first || k > t, cur = S.mode === 'daily' && k === S.key;
      var title = niceDate(k) + (s ? ' · ' + Model.RANKS[s.rk].name + ' · ' + s.n + '/' + s.N + (s.rv ? ' · revealed' : '') : off ? '' : ' · not played');
      html += '<button type="button" class="ww-day' + rkClass(s) + (k === t ? ' today' : '') + (cur ? ' cur' : '') + '"' + (off || !act ? ' disabled' : ' data-act="day" data-key="' + k + '"') + ' title="' + title + '">' + dd + '</button>';
    }
    return html + '</div>';
  }
  function legendHtml() {
    return '<div class="ww-legend"><span class="ww-day r1"></span>Beginner<span class="ww-day r4"></span>Wordwise<span class="ww-day r6"></span>Virtuoso<span class="ww-day r7 top"></span>Wordsmith</div>';
  }
  function archiveHtml() {
    return sheetHead('Archive') + '<div class="ww-sh-body">' +
      '<p class="ww-muted">Every daily wheel since ' + niceDate(Model.EPOCH).replace(/^\w+, /, '') + ', ' + Model.EPOCH.slice(0, 4) + '. Pick a day to play it — past days can also be revealed.</p>' +
      calHtml(S.calMonth, true) + legendHtml() + '</div>';
  }
  function statsHtml() {
    var all = {};
    Object.keys(state.d).forEach(function (k) { var s = sumFor(k); if (s) all[k] = s; });
    var st = Model.stats(all, today()), dist = Model.RANKS.map(function () { return 0; });
    Object.keys(all).forEach(function (k) { if (all[k].n + all[k].b > 0) dist[all[k].rk]++; });
    var mx = Math.max.apply(null, dist.concat([1]));
    function tile(lbl, v) { return '<div class="ww-tile"><span class="ww-lbl">' + lbl + '</span><b class="ww-num' + (typeof v === 'string' && v.length > 2 ? ' ww-word' : '') + '" title="' + v + '">' + v + '</b></div>'; }
    return sheetHead('Stats') + '<div class="ww-sh-body">' +
      '<div class="ww-tiles">' + tile('Streak', st.cur) + tile('Best streak', st.max) + tile('Days played', st.played) +
        tile('Wordsmith', st.top) + tile('Best rank', st.best >= 0 ? Model.RANKS[st.best].name : '–') + tile('Words found', st.words) + '</div>' +
      '<div class="ww-lbl ww-sec">History</div>' + calHtml(S.calMonth || today().slice(0, 7), true) + legendHtml() +
      '<div class="ww-lbl ww-sec">Ranks reached</div><div class="ww-dist">' + Model.RANKS.map(function (r, i) {
        return '<div class="ww-dr"><span>' + r.name + '</span><i style="width:' + (dist[i] / mx * 100).toFixed(1) + '%"></i><b>' + (dist[i] || '–') + '</b></div>';
      }).slice().reverse().join('') + '</div>' +
      '<p class="ww-muted">A streak counts days you played the wheel on its own day. Endless wheels finished: ' + prefs.ends + '.</p>' +
    '</div>';
  }

  // ---- events ---------------------------------------------------------------------------------------
  function onClick(e) {
    var t = e.target, b;
    if (!S || !t.closest) return;
    if (t.classList && t.classList.contains('ww-sheet')) { closeSheet(); return; }   // the backdrop
    if (!(b = t.closest('[data-act]')) || !S.root.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act');
    if (!S.wheel && act !== 'close-sheet' && act !== 'sheet') return;
    if (act === 'mode') {
      var m = b.getAttribute('data-mode');
      closeSheet();
      if (m === 'archive') openSheet('archive');
      else if (m === 'endless') { if (S.mode !== 'endless') setPuzzle('endless'); }
      else if (S.mode !== 'daily' || S.key !== today()) setPuzzle('daily', today());
    } else if (act === 'sheet') { var nm = b.getAttribute('data-sheet'); if (S.sheet === nm) closeSheet(); else openSheet(nm); }
    else if (act === 'close-sheet') closeSheet();
    else if (act === 'enter') submit();
    else if (act === 'del') backspace();
    else if (act === 'clear') clearEntry();
    else if (act === 'shuffle') shuffleWheel();
    else if (act === 'grid') { prefs.grid = !prefs.grid; savePrefs(); renderGrid(); if (prefs.grid) q('.ww-scroll').scrollTop = 0; }
    else if (act === 'expand') { S.expanded = !S.expanded; S.root.classList.toggle('ww-expanded', S.expanded); }
    else if (act === 'reveal') { if (S.armed === 'reveal') reveal(); else arm('reveal'); }
    else if (act === 'new') {
      var d = day();
      if (S.armed === 'new' || !d.w.length || d.rv || foundAnswers(d) === S.answers.length) { S.armed = ''; setPuzzle('endless', '', true); toast('A new ' + Model.diffOf(prefs.diff).name.toLowerCase() + ' wheel', 'ok'); }
      else arm('new');
    } else if (act === 'diff') {
      prefs.diff = b.getAttribute('data-diff'); savePrefs();
      if (!day().w.length || day().rv) { setPuzzle('endless', '', true); }
      else { renderMeta(); toast('Next wheel: ' + Model.diffOf(prefs.diff).name + ' — tap “New wheel”', '', 1800); }
    } else if (act === 'hint-word') hintWord();
    else if (act === 'hint-letter') {
      var list = Object.keys(day().h).sort(function (a, c) { return a.length - c.length || (a < c ? -1 : 1); });
      var w = list[+b.getAttribute('data-i')];
      if (w) hintLetter(w);
    } else if (act === 'cal') { S.calMonth = b.getAttribute('data-m'); renderSheet(); }
    else if (act === 'day') {
      var k = b.getAttribute('data-key');
      closeSheet();
      setPuzzle('daily', k);
    }
  }
  function onWheelDown(e) {
    if (e.button && e.button !== 0) return;
    var g = e.target.closest && e.target.closest('.ww-seg');
    if (!g || !S) return;
    e.preventDefault();
    tapId(+g.getAttribute('data-id'));
  }
  function onKey(e) {
    if (!S || !S.panel.isConnected || !S.active || isMin()) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    var k = e.key, tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    // A button reached with Tab keeps its own Enter / Space.
    if ((k === 'Enter' || k === ' ') && tag === 'BUTTON' && S.panel.contains(e.target)) return;
    if (k === 'Escape') {
      if (S.sheet) closeSheet();
      else if (S.armed) { S.armed = ''; renderMeta(); }
      else if (S.entry.length) clearEntry();
      else if (S.expanded) { S.expanded = false; S.root.classList.remove('ww-expanded'); }
      else { close(); }
    } else if (S.sheet || !S.wheel) {
      return;
    } else if (k === 'Enter') submit();
    else if (k === 'Backspace') backspace();
    else if (k === ' ' || k === 'Spacebar') shuffleWheel();
    else if (k.length === 1 && /[a-z]/i.test(k)) typeLetter(k.toLowerCase());
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  // A press inside the panel arms the keyboard; a press elsewhere hands it back.
  function onDocPointer(e) { if (!S) return; var inside = S.panel.contains(e.target); if (!inside) S.leftAt = Date.now(); setActive(inside); }
  // Focus settling right after opening (the palette closing, the editor refocusing) must not
  // take the keyboard back, unless the user clicked somewhere else on purpose.
  function onDocFocus(e) {
    if (!S || S.panel.contains(e.target)) return;
    if (Date.now() - S.openedAt < 600 && !(S.leftAt && Date.now() - S.leftAt < 400)) { blurEditor(); return; }
    setActive(false);
  }
  function setActive(on) { if (!S || S.active === on) return; S.active = on; S.panel.classList.toggle('ww-idle', !on); if (on) blurEditor(); }
  function blurEditor() { try { if (Cade.editor && Cade.editor.hasFocus) Cade.editor.contentDOM.blur(); } catch (e) {} }
  function onResize() {
    if (!S) return;
    var w = S.root.getBoundingClientRect().width;
    S.root.classList.toggle('ww-wide', w >= 600);
  }
  // A new day while open: today's wheel moves on; yesterday is logged with its rank.
  function scheduleMidnight() {
    if (!S) return;
    var now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    clearTimeout(S.midT);
    S.midT = setTimeout(function () {
      if (!S) return;
      logRecent();
      if (S.wheel && S.mode === 'daily' && S.key === Model.addDays(today(), -1) && !S.entry.length && !S.sheet) {
        setPuzzle('daily', today());
        toast('A new wheel is ready', 'great', 2400);
      } else if (S.wheel) { renderBar(); renderMeta(); }
      scheduleMidnight();
    }, Math.min(next - now, 864e5));
  }

  // Keys and outside presses are watched on the document that holds the panel (its own window when popped out).
  function bindDoc(doc) {
    if (S.doc === doc) return;
    if (S.doc) {
      S.doc.removeEventListener('keydown', onKey, true);
      S.doc.removeEventListener('pointerdown', onDocPointer, true);
      S.doc.removeEventListener('focusin', onDocFocus, true);
    }
    S.doc = doc;
    if (!doc) return;
    doc.addEventListener('keydown', onKey, true);
    doc.addEventListener('pointerdown', onDocPointer, true);
    doc.addEventListener('focusin', onDocFocus, true);
  }
  function cleanup() {
    if (!S) return;
    bindDoc(null);
    S.timers.forEach(clearTimeout);
    clearTimeout(S.toastT); clearTimeout(S.armT); clearTimeout(S.midT);
    if (S.ro) S.ro.disconnect();
    if (saveTimer) flush();
    S = null;
  }
  function close() {
    var p = S && S.panel;
    cleanup();
    if (p) p.remove();
    try { Cade.editor.focus(); } catch (e) {}
  }

  function open() {
    Cade.closeAllMenus();
    var old = document.getElementById(PANEL_ID);
    if (old) {
      if (Cade.isMinimized && Cade.isMinimized(old) && Cade.restorePanel) { Cade.restorePanel(old); return; }
      close(); return;
    }
    loadState();
    var panel = Cade.mkPanel(PANEL_ID, ICON + ' ' + NAME, bodyHtml());
    panel._onClose = cleanup;
    S = { panel: panel, root: panel.querySelector('.ww-root'), timers: [], active: true, openedAt: Date.now(), sheet: '', calMonth: '', entry: [] };
    S.root.classList.add('ww-loading-on');
    blurEditor();
    bindDoc(document);
    panel.addEventListener('cade-panel-popout', function () { if (S && S.panel === panel) { bindDoc(panel.ownerDocument); setActive(true); } });
    panel.addEventListener('cade-panel-popin', function () { if (S && S.panel === panel) bindDoc(panel.ownerDocument); });
    panel.addEventListener('click', onClick);
    S.root.querySelector('.ww-wheel').addEventListener('pointerdown', onWheelDown);
    // Buttons must not take focus or start a selection on fast taps.
    panel.addEventListener('mousedown', function (e) { if (!(e.target.closest && e.target.closest('.cade-panel-head'))) e.preventDefault(); });
    if (window.ResizeObserver) { S.ro = new ResizeObserver(onResize); S.ro.observe(S.root); }
    onResize();
    var s = S;
    loadData().then(function () {
      if (S !== s) return;
      S.root.classList.remove('ww-loading-on');
      logRecent();
      setPuzzle(prefs.mode === 'endless' ? 'endless' : 'daily', today());
      scheduleMidnight();
      if (!prefs.seen) { prefs.seen = 1; savePrefs(); openSheet('help'); }
    }, function () {
      if (S !== s) return;
      q('.ww-loading-t').textContent = 'Couldn’t load the word list' + (navigator.onLine === false ? ' — it needs one online visit to save for offline' : '');
      S.root.classList.add('ww-load-failed');
    });
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Make words from nine letters around a center letter — a new wheel daily, archive, endless',
    icon: ICON,
    tags: 'game,word,word game,puzzle,daily,letters,anagram,wheel,spelling,vocabulary,nine letters,target',
    open: open,
    _model: Model   // the pure model, for tests and tooling
  });
  // Test-only peek (set window.__CADE_UNIT__ = {} before loading): feed a remote copy of the synced blob.
  if (window.__CADE_UNIT__) window.__CADE_UNIT__.wordwheel = { remote: function (data) { onRemote(data); }, state: function () { return state; } };
})();
