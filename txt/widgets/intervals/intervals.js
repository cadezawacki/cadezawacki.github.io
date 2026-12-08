/* Interval Trainer for Cade.txt — structured workouts: build a routine from
 * blocks, run it with a big countdown, cues and a progress ring, keep a log.
 *
 * Routines: a list of blocks. A block is an interval (warm-up, work, rest or
 * cool-down; a duration, an optional exercise name and note) or a repeat
 * group (its intervals × rounds × sets, with an optional rest between sets).
 * The trailing rest of a set's last round gives way to the set rest, and the
 * very last one can be skipped ("skip the last rest"). Routines expand into a
 * flat timeline of steps (`expand`), with an optional "get ready" lead-in.
 *
 * Timing: the run state machine works on wall-clock timestamps only — while
 * running, position = now − base — so a throttled tab or a briefly locked
 * phone loses nothing: the next tick lands on the right step. Pause, resume,
 * skip and back move `base`/`pos`; time actually run is credited per step
 * (`ran`), which gives the completion. Cues (3-2-1 beeps, step starts,
 * halfway, next-up, the end) are computed for a position window; beeps are
 * scheduled ahead on the AudioContext clock (so they stay on time in a
 * background tab), speech and haptics fire when due, and cues missed by a big
 * jump are dropped (one late announcement of the current step instead).
 * An unfinished run survives a reload or a closed panel (Cade.store).
 *
 * Storage: Cade.syncedBlob('intervals') holds custom routines and the workout
 * log. Core is whole-blob last-write-wins, so this module merges: per routine
 * the newest edit (`u`, seconds) wins, log entries are a union by id, and
 * deletions leave tombstones (`gone`). A local shadow copy catches edits that
 * a remote copy overwrote while the widget wasn't loaded. Blob shape (v1):
 *   { v: 1,
 *     routines: [ { id, name, icon, o, c, u,
 *                   blocks: [ { k, d, n?, note? }                       // interval
 *                           | { t: 'g', r, s, sr, skip, items: [ … ] } ] } ],
 *     log: [ { id, at, day, rid, n, dur, plan, w, pct, done, u } ],
 *     gone: { <id>: secs } }
 * Device-only: preferences ('cade-intervals-prefs'), the unfinished run
 * ('cade-intervals-run') and the shadow copy ('cade-intervals-shadow').
 *
 * The Model below is DOM-free and unit-tested by intervals.test.js.
 * All built-in routines and exercise lists are original.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var DAY = 864e5;
    var KINDS = ['warm', 'work', 'rest', 'cool'];             // what a user interval can be
    var LABEL = { warm: 'Warm-up', work: 'Work', rest: 'Rest', cool: 'Cool-down', set: 'Set rest', prep: 'Get ready' };
    var RESTY = { rest: 1, set: 1, prep: 1 };                  // phases you recover in
    var ICONS = ['🔥', '⚡', '💪', '🏃', '🧘', '🚴', '🥊', '⏱'];
    var MAX_D = 5999, MAX_ROUNDS = 99, MAX_SETS = 20, MAX_BLOCKS = 60, MAX_ITEMS = 40, MAX_STEPS = 2000, MAX_LEAD = 60;
    var MAX_ROUTINES = 40, MAX_LOG = 600, NAME_MAX = 40, NOTE_MAX = 140;
    var GONE_KEEP = 400 * 86400;      // tombstones kept (seconds)
    var BACK_GRACE = 2000;            // "back" within 2 s of a step's start goes to the previous step
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
    var ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function pad4(n) { return n >= 1000 ? String(n) : ('000' + n).slice(-4); }
    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

    // ---- small sanitizers ------------------------------------------------------
    function cut(s, max) {
      if (s.length <= max) return s;
      s = s.slice(0, max);
      return /[\uD800-\uDBFF]$/.test(s) ? s.slice(0, -1) : s;
    }
    function cleanText(v, max) {
      if (v == null || typeof v === 'object') return '';
      return cut(String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim(), max);
    }
    function cleanNote(v) { return cleanText(v, NOTE_MAX); }
    function clampInt(v, lo, hi, def) {
      if (typeof v !== 'number' && typeof v !== 'string') return def;
      if (typeof v === 'string' && !/\S/.test(v)) return def;
      v = Math.floor(+v);
      return isFinite(v) ? clamp(v, lo, hi) : def;
    }
    function ts(v) {
      if (typeof v !== 'number' && typeof v !== 'string') return 0;
      v = Math.floor(+v);
      return v > 0 && isFinite(v) ? v : 0;
    }
    function sortObj(o) {
      var out = {}, ks = Object.keys(o).sort();
      for (var i = 0; i < ks.length; i++) out[ks[i]] = o[ks[i]];
      return out;
    }

    // ---- durations -----------------------------------------------------------------
    // "1:30", "1.30", "90s", "2m", "1m30s", "1h5m" — or bare digits read like a
    // microwave keypad (the last two digits are seconds: "130" → 1:30, "45" → 0:45,
    // "90" → 1:30), so a phone's number pad is enough. NaN when it isn't a duration.
    function parseDur(str) {
      var s = String(str == null ? '' : str).trim().toLowerCase().replace(/\s+/g, ''), m, v = NaN;
      if (!s) return NaN;
      if ((m = /^(\d{1,2}):(\d{1,2}):(\d{1,2})$/.exec(s))) v = +m[1] * 3600 + +m[2] * 60 + +m[3];
      else if ((m = /^(\d{1,3})[:.](\d{1,2})$/.exec(s))) v = +m[1] * 60 + (m[2].length === 1 ? +m[2] * 10 : +m[2]);
      else if ((m = /^(\d{1,4})$/.exec(s))) v = s.length <= 2 ? +s : +s.slice(0, -2) * 60 + +s.slice(-2);
      else if ((m = /^(?:(\d{1,2})h)?(?:(\d{1,3})m(?:in)?)?(?:(\d{1,4})s(?:ec)?)?$/.exec(s)) && (m[1] || m[2] || m[3])) {
        v = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
      }
      return isFinite(v) ? Math.min(v, MAX_D) : NaN;
    }
    // 75 → "1:15", 3725 → "1:02:05"
    function fmtClock(sec) {
      sec = Math.max(0, Math.round(sec || 0));
      var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
      return h ? h + ':' + p2(m) + ':' + p2(s) : m + ':' + p2(s);
    }
    // 20 → "20s", 120 → "2m", 90 → "1:30"
    function fmtShort(sec) {
      sec = Math.max(0, Math.round(sec || 0));
      if (sec < 60) return sec + 's';
      if (sec % 60 === 0 && sec < 3600) return sec / 60 + 'm';
      return fmtClock(sec);
    }
    // totals: "45s", "24m", "1h 42m"
    function fmtTotal(sec) {
      sec = Math.max(0, Math.round(sec || 0));
      if (sec < 60) return sec + 's';
      var m = Math.round(sec / 60);
      return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + m % 60 + 'm' : '');
    }
    // spoken: "12 seconds", "1 minute 5 seconds"
    function secsWords(sec) {
      sec = Math.max(0, Math.round(sec || 0));
      var m = Math.floor(sec / 60), s = sec % 60, out = [];
      if (m) out.push(m + (m === 1 ? ' minute' : ' minutes'));
      if (s || !m) out.push(s + (s === 1 ? ' second' : ' seconds'));
      return out.join(' ');
    }

    // ---- blocks & routines ---------------------------------------------------------------
    function normInterval(b) {
      if (!isObj(b)) return null;
      return { t: 'i', k: KINDS.indexOf(b.k) >= 0 ? b.k : 'work', d: clampInt(b.d, 1, MAX_D, 30), n: cleanText(b.n, NAME_MAX), note: cleanNote(b.note) };
    }
    function normGroup(b) {
      var items = [];
      function add(x) { var iv = normInterval(x); if (iv && items.length < MAX_ITEMS) items.push(iv); }
      (Array.isArray(b.items) ? b.items : []).forEach(function (x) {
        if (isObj(x) && x.t === 'g') (Array.isArray(x.items) ? x.items : []).forEach(add);   // no nesting: flatten
        else add(x);
      });
      return { t: 'g', r: clampInt(b.r, 1, MAX_ROUNDS, 1), s: clampInt(b.s, 1, MAX_SETS, 1), sr: clampInt(b.sr, 0, MAX_D, 0), skip: !!b.skip, items: items };
    }
    // keepEmpty: the builder keeps an emptied group around (drop target); saved routines don't.
    function normBlocks(arr, keepEmpty) {
      var out = [];
      (Array.isArray(arr) ? arr : []).forEach(function (b) {
        if (!isObj(b) || out.length >= MAX_BLOCKS) return;
        if (b.t === 'g') { var g = normGroup(b); if (g.items.length || keepEmpty) out.push(g); }
        else { var iv = normInterval(b); if (iv) out.push(iv); }
      });
      return out;
    }
    function cleanIcon(v) { var s = cleanText(v, 8); return s || '⏱'; }
    function normRoutine(r, nowS) {
      if (!isObj(r) || typeof r.id !== 'string' || !ID_RE.test(r.id)) return null;
      return {
        id: r.id, name: cleanText(r.name, NAME_MAX) || 'Routine', icon: cleanIcon(r.icon),
        blocks: normBlocks(r.blocks), o: clampInt(r.o, 0, 1e6, 0), c: ts(r.c) || nowS || 0, u: ts(r.u),
      };
    }
    function serBlock(b) {
      if (b.t === 'g') return { t: 'g', r: b.r, s: b.s, sr: b.sr, skip: b.skip ? 1 : 0, items: b.items.map(serBlock) };
      var o = { k: b.k, d: b.d };
      if (b.n) o.n = b.n;
      if (b.note) o.note = b.note;
      return o;
    }
    function serRoutine(r) { return { id: r.id, name: r.name, icon: r.icon, o: r.o, c: r.c, u: r.u, blocks: r.blocks.map(serBlock) }; }
    function cloneRoutine(r) { return normRoutine(serRoutine(r), r.c) || r; }
    function cloneBlocks(bs) { return normBlocks(bs.map(serBlock), true); }

    function iv(k, d, n, note) { return { k: k, d: d, n: n || '', note: note || '' }; }
    function grp(r, items, o) { o = o || {}; return { t: 'g', r: r, s: o.s || 1, sr: o.sr || 0, skip: o.skip ? 1 : 0, items: items }; }
    // Built-in routines (original). Fresh normalized copies on every call.
    function builtins() {
      var cir = [['Jumping jacks', 'Light on the toes'], ['Squats', 'Hips back, chest up'], ['Push-ups', 'Knees down is fine'],
        ['Reverse lunges', 'Alternate legs'], ['Plank hold', 'Squeeze glutes, long spine'], ['Mountain climbers', 'Drive the knees'],
        ['Glute bridges', 'Pause at the top'], ['Burpees', 'Step back if you need to']];
      var circuit = [];
      cir.forEach(function (x) { circuit.push(iv('work', 40, x[0], x[1])); circuit.push(iv('rest', 20)); });
      var stretch = [['Neck side bend — left'], ['Neck side bend — right'], ['Shoulder cross-body — left'], ['Shoulder cross-body — right'],
        ['Chest opener', 'Hands behind you, lift the chest'], ['Standing quad — left'], ['Standing quad — right'],
        ['Forward fold', 'Soft knees, let the head hang'], ['Low lunge — left', 'Sink the hips'], ['Low lunge — right', 'Sink the hips'],
        ['Figure-four — left'], ['Figure-four — right'], ['Child’s pose', 'Breathe into the back', 45], ['Cat-cow', 'Slow, with the breath', 45]];
      var sb = [];
      stretch.forEach(function (x, i) {
        if (i) sb.push(iv('rest', 5, 'Switch'));
        sb.push(iv('cool', x[2] || 30, x[0], x[1]));
      });
      var plankNote = 'Elbows under shoulders, long spine';
      var ladder = [20, 30, 40, 50, 60, 50, 40, 30, 20], rests = [10, 15, 20, 25, 25, 20, 15, 10], lb = [];
      ladder.forEach(function (d, i) {
        lb.push(iv('work', d, i === 4 ? 'Plank — top of the ladder' : i === ladder.length - 1 ? 'Last plank' : 'Plank', plankNote));
        if (i < rests.length) lb.push(iv('rest', rests[i]));
      });
      var list = [
        { id: 'b-tabata', name: 'Tabata 20/10', icon: '🔥', blocks: [grp(8, [iv('work', 20, '', 'All out'), iv('rest', 10)])] },
        { id: 'b-hiit', name: 'HIIT 30/30', icon: '⚡', blocks: [iv('warm', 180, 'Easy pace'), grp(10, [iv('work', 30, '', 'Hard but steady'), iv('rest', 30)], { skip: 1 }), iv('cool', 180, 'Easy pace')] },
        { id: 'b-emom', name: 'EMOM 12 min', icon: '⏱', blocks: [grp(4, [
          iv('work', 60, 'Squats ×12', 'Rest for what’s left of the minute'),
          iv('work', 60, 'Push-ups ×10', 'Rest for what’s left of the minute'),
          iv('work', 60, 'Sit-ups ×15', 'Rest for what’s left of the minute')])] },
        { id: 'b-circuit', name: 'Bodyweight circuit', icon: '💪', blocks: [iv('warm', 120, 'March in place'), grp(1, circuit, { s: 3, sr: 60, skip: 1 }), iv('cool', 120, 'Walk and breathe')] },
        { id: 'b-stretch', name: 'Full-body stretch', icon: '🧘', blocks: sb },
        { id: 'b-run', name: 'Run/walk intervals', icon: '🏃', blocks: [iv('warm', 300, 'Brisk walk'), grp(8, [iv('work', 60, 'Run', 'Comfortable, steady pace'), iv('rest', 90, 'Walk')], { skip: 1 }), iv('cool', 300, 'Easy walk')] },
        { id: 'b-plank', name: 'Plank ladder', icon: '🪜', blocks: lb },
      ];
      return list.map(function (r, i) { r.o = i; r.c = 1; r.u = 0; return normRoutine(r, 1); });
    }
    function isBuiltin(id) { return /^b-/.test(String(id)); }

    // ---- expansion: routine → flat timeline ---------------------------------------------------
    // step: { k, d (s), n, note, g (block index of its group, −1 when none), r/R (round), s/S (set), at (ms offset) }
    function expand(routine, opts) {
      opts = opts || {};
      var steps = [], at = 0, cut = false;
      var blocks = routine && Array.isArray(routine.blocks) ? routine.blocks : [];
      function push(k, d, n, note, g, r, R, s, S) {
        if (steps.length >= MAX_STEPS) { cut = true; return; }
        steps.push({ k: k, d: d, n: n || '', note: note || '', g: g, r: r, R: R, s: s, S: S, at: at });
        at += d * 1000;
      }
      blocks.forEach(function (b, bi) {
        if (b.t !== 'g') { push(b.k, b.d, b.n, b.note, -1, 0, 0, 0, 0); return; }
        if (!b.items.length) return;
        var lastActive = -1, i;
        for (i = 0; i < b.items.length; i++) if (b.items[i].k !== 'rest') lastActive = i;
        for (var s = 1; s <= b.s; s++) {
          for (var r = 1; r <= b.r; r++) {
            var lastRound = r === b.r, setRest = lastRound && s < b.s && b.sr > 0;
            var dropTrail = lastRound && (s < b.s ? b.sr > 0 : b.skip);
            for (i = 0; i < b.items.length; i++) {
              var it = b.items[i];
              if (dropTrail && i > lastActive && it.k === 'rest') continue;
              push(it.k, it.d, it.n, it.note, bi, r, b.r, s, b.s);
            }
            if (setRest) push('set', b.sr, '', '', bi, r, b.r, s, b.s);
          }
        }
      });
      var lead = clampInt(opts.lead, 0, MAX_LEAD, 0), leadMs = 0;
      if (lead > 0 && steps.length) {
        leadMs = lead * 1000;
        steps.forEach(function (st) { st.at += leadMs; });
        steps.unshift({ k: 'prep', d: lead, n: '', note: '', g: -1, r: 0, R: 0, s: 0, S: 0, at: 0 });
        at += leadMs;
      }
      return { steps: steps, total: at, lead: leadMs, cut: cut };
    }
    // Planned seconds of a routine (no lead-in).
    function totalSecs(routine) { return expand(routine).total / 1000; }
    // Seconds per phase: { warm, work, rest, cool, set, prep }
    function phaseSums(tl) {
      var o = { warm: 0, work: 0, rest: 0, cool: 0, set: 0, prep: 0 };
      tl.steps.forEach(function (st) { o[st.k] += st.d; });
      return o;
    }
    function label(st) { return st ? st.n || LABEL[st.k] : ''; }
    // Card subtitle: "8 × 20s/10s", "10 × 30s/30s · 2 sets", "27 intervals"
    function describe(routine) {
      var groups = routine.blocks.filter(function (b) { return b.t === 'g' && b.items.length; });
      if (groups.length === 1) {
        // "8 × 20s/10s" for a short work/rest pattern, "4 rounds · 3 exercises" otherwise.
        var g = groups[0], efforts = g.items.filter(function (x) { return x.k !== 'rest'; }).length, head;
        if (g.items.length <= 3 && efforts < g.items.length) head = (g.r > 1 ? g.r + ' × ' : '') + g.items.map(function (x) { return fmtShort(x.d); }).join('/');
        else head = (g.r > 1 ? g.r + ' rounds · ' : '') + efforts + (efforts === 1 ? ' exercise' : ' exercises');
        return head + (g.s > 1 ? ' · ' + g.s + ' sets' : '');
      }
      var n = expand(routine).steps.length;
      return groups.length ? groups.length + ' groups · ' + n + ' intervals' : n + (n === 1 ? ' interval' : ' intervals');
    }
    // Named work steps, in order, without repeats.
    function exercises(routine, max) {
      var seen = {}, out = [];
      expand(routine).steps.forEach(function (st) {
        if (st.k === 'work' && st.n && !own(seen, st.n.toLowerCase())) { seen[st.n.toLowerCase()] = 1; out.push(st.n); }
      });
      if (max && out.length > max) { out.length = max; out.push('…'); }
      return out;
    }

    // ---- builder edits on a block list (paths: [i] top level, [g, c] inside group g) ------------------
    function getAt(blocks, p) {
      if (!p || !p.length) return null;
      var b = blocks[p[0]];
      if (p.length === 1) return b || null;
      return b && b.t === 'g' ? b.items[p[1]] || null : null;
    }
    function removeAt(blocks, p) {
      if (!getAt(blocks, p)) return null;
      return (p.length === 1 ? blocks : blocks[p[0]].items).splice(p[p.length - 1], 1)[0];
    }
    // Move the block at `from` into group `toG` (−1 = the top level) at index `idx`, counted in
    // that list as it is before the move. Groups don't nest. → the new path, or null.
    function moveTo(blocks, from, toG, idx) {
      var b = getAt(blocks, from);
      if (!b) return null;
      var fromG = from.length === 1 ? -1 : from[0], fromI = from[from.length - 1];
      if (toG >= 0 && (b.t === 'g' || !blocks[toG] || blocks[toG].t !== 'g')) return null;
      if (toG >= 0 && toG !== fromG && blocks[toG].items.length >= MAX_ITEMS) return null;
      if (toG === -1 && fromG !== -1 && blocks.length >= MAX_BLOCKS) return null;
      removeAt(blocks, from);
      if (fromG === toG && fromI < idx) idx--;
      if (fromG === -1 && toG > fromI) toG--;      // the group moved up one place
      var list = toG === -1 ? blocks : blocks[toG].items;
      idx = clamp(idx, 0, list.length);
      list.splice(idx, 0, b);
      return toG === -1 ? [idx] : [toG, idx];
    }
    // One place up (dir −1) or down (+1) in reading order: an interval steps into a neighboring
    // group and out of its own at the edges; a group swaps with its neighbor. → new path or null.
    function moveStep(blocks, p, dir) {
      var b = getAt(blocks, p);
      if (!b) return null;
      if (p.length === 1) {
        var i = p[0], j = i + dir;
        if (j < 0 || j >= blocks.length) return null;
        if (b.t !== 'g' && blocks[j].t === 'g') return moveTo(blocks, p, j, dir < 0 ? blocks[j].items.length : 0);
        blocks.splice(i, 1);
        blocks.splice(j, 0, b);
        return [j];
      }
      var g = p[0], c = p[1], items = blocks[g].items, k = c + dir;
      if (k >= 0 && k < items.length) { items.splice(c, 1); items.splice(k, 0, b); return [g, k]; }
      return moveTo(blocks, p, -1, dir < 0 ? g : g + 1);
    }

    // ---- the run: a state machine on wall-clock timestamps (ms) ------------------------------------
    // status: ready → running ⇄ paused → done (reached the end) | stopped (ended early)
    function stepIndexAt(tl, pos) {
      var st = tl.steps, n = st.length;
      if (!n || pos >= tl.total) return n;
      if (pos <= 0) return 0;
      var lo = 0, hi = n - 1;
      while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (st[mid].at <= pos) lo = mid; else hi = mid - 1; }
      return lo;
    }
    function newRun(tl) {
      var ran = [];
      for (var i = 0; i < tl.steps.length; i++) ran.push(0);
      return { status: 'ready', base: 0, pos: 0, cp: 0, ran: ran, active: 0, runFrom: 0, started: 0, ended: 0, skips: 0 };
    }
    function posAt(tl, run, now) {
      var p = run.status === 'running' ? now - run.base : run.pos;
      return p < 0 ? 0 : p > tl.total ? tl.total : p;
    }
    // Credit the time run from the checkpoint up to `to` to the steps it covered.
    function credit(tl, run, to) {
      var from = run.cp;
      if (!(to > from)) return;
      var i = stepIndexAt(tl, from);
      while (i < tl.steps.length && from < to) {
        var st = tl.steps[i], end = st.at + st.d * 1000, seg = Math.min(end, to) - from;
        if (seg > 0) { run.ran[i] = Math.min(st.d * 1000, (run.ran[i] || 0) + seg); from += seg; }
        i++;
      }
      run.cp = to;
    }
    function finishAt(tl, run, endWall, creditTo) {
      if (run.status === 'running') {
        credit(tl, run, creditTo);
        run.active += Math.max(0, endWall - run.runFrom);
      }
      run.status = 'done';
      run.pos = run.cp = tl.total;
      run.ended = endWall;
    }
    // Bring a running run up to `now` (any jump: the end is placed where it really was). → true when it just finished.
    function update(tl, run, now) {
      if (run.status !== 'running') return false;
      var raw = now - run.base;
      if (raw >= tl.total) { finishAt(tl, run, run.base + tl.total, tl.total); return true; }
      credit(tl, run, raw);
      return false;
    }
    function start(tl, run, now) {
      if (run.status !== 'ready') return false;
      run.status = 'running';
      run.started = run.runFrom = now;
      run.base = now - run.pos;
      run.cp = run.pos;
      if (!tl.steps.length) finishAt(tl, run, now, 0);
      return true;
    }
    function pause(tl, run, now) {
      if (run.status !== 'running' || update(tl, run, now)) return false;
      run.pos = posAt(tl, run, now);
      run.active += Math.max(0, now - run.runFrom);
      run.status = 'paused';
      return true;
    }
    function resume(tl, run, now) {
      if (run.status !== 'paused') return false;
      run.status = 'running';
      run.base = now - run.pos;
      run.runFrom = now;
      run.cp = run.pos;
      return true;
    }
    function toggle(tl, run, now) {
      return run.status === 'ready' ? start(tl, run, now) : run.status === 'running' ? pause(tl, run, now) : resume(tl, run, now);
    }
    function seek(tl, run, now, to) {
      to = clamp(to, 0, tl.total);
      if (run.status === 'running') run.base = now - to; else run.pos = to;
      run.cp = to;
    }
    function movable(run) { return run.status === 'running' || run.status === 'paused' || run.status === 'ready'; }
    // To the next step's start; past the last step the workout is done.
    function skip(tl, run, now) {
      if (run.status === 'running' && update(tl, run, now)) return false;
      if (!movable(run)) return false;
      var i = stepIndexAt(tl, posAt(tl, run, now));
      if (i + 1 >= tl.steps.length) {
        if (run.status === 'ready') return false;
        run.skips++;
        finishAt(tl, run, now, posAt(tl, run, now));
        return true;
      }
      run.skips++;
      seek(tl, run, now, tl.steps[i + 1].at);
      return true;
    }
    // To this step's start, or to the previous step's when this one only just began.
    function back(tl, run, now) {
      if (run.status === 'running' && update(tl, run, now)) return false;
      if (!movable(run) || !tl.steps.length) return false;
      var pos = posAt(tl, run, now), i = Math.min(stepIndexAt(tl, pos), tl.steps.length - 1);
      var j = pos - tl.steps[i].at > BACK_GRACE || i === 0 ? i : i - 1;
      seek(tl, run, now, tl.steps[j].at);
      return true;
    }
    function stop(tl, run, now) {
      if (run.status === 'running') {
        if (update(tl, run, now)) return false;
        run.pos = posAt(tl, run, now);
        run.active += Math.max(0, now - run.runFrom);
      } else if (run.status !== 'paused') return false;
      run.status = 'stopped';
      run.ended = now;
      return true;
    }
    // Share of the routine (lead-in excluded) actually run, 0..1.
    function completion(tl, run) {
      var tot = 0, got = 0;
      tl.steps.forEach(function (st, i) {
        if (st.k === 'prep') return;
        tot += st.d * 1000;
        got += Math.min(run.ran[i] || 0, st.d * 1000);
      });
      return tot ? got / tot : 0;
    }
    function workDone(tl, run) {
      var ms = 0;
      tl.steps.forEach(function (st, i) { if (st.k === 'work') ms += Math.min(run.ran[i] || 0, st.d * 1000); });
      return Math.round(ms / 1000);
    }
    function activeMs(run, now) { return run.active + (run.status === 'running' ? Math.max(0, now - run.runFrom) : 0); }
    // Time spent training: the running time without the get-ready lead-in.
    function trainMs(tl, run, now) {
      var prep = tl.lead && tl.steps.length && tl.steps[0].k === 'prep' ? Math.min(run.ran[0] || 0, tl.lead) : 0;
      return Math.max(0, activeMs(run, now || 0) - prep);
    }
    function view(tl, run, now) {
      var pos = posAt(tl, run, now), n = tl.steps.length, i = stepIndexAt(tl, pos);
      var st = i < n ? tl.steps[i] : null, left = st ? st.at + st.d * 1000 - pos : 0;
      return {
        status: run.status, pos: pos, i: i, n: n, step: st, next: i + 1 < n ? tl.steps[i + 1] : null,
        left: left, frac: st ? clamp(1 - left / (st.d * 1000), 0, 1) : 1,
        remaining: tl.total - pos, elapsed: Math.max(0, pos - tl.lead), plan: tl.total - tl.lead,
      };
    }

    // ---- cues ------------------------------------------------------------------------------------
    // Per step: 'start' at its start; 'half' halfway through a work / warm-up / cool-down of 20 s or more;
    // 'next' (next-up) in a rest of 8 s or more, 4–10 s before its end; 'count' 3-2-1 before its end.
    // 'end' when the workout ends. opts: { count, half, next } (false turns one off).
    function stepCues(tl, i, o) {
      o = o || {};
      var st = tl.steps[i], end = st.at + st.d * 1000, out = [{ pos: st.at, type: 'start', i: i }];
      if (o.half !== false && !RESTY[st.k] && st.d >= 20) out.push({ pos: st.at + Math.floor(st.d / 2) * 1000, type: 'half', i: i });
      if (o.next !== false && RESTY[st.k] && i + 1 < tl.steps.length && st.d >= 8) {
        out.push({ pos: end - Math.min(10, Math.floor(st.d / 2)) * 1000, type: 'next', i: i });
      }
      if (o.count !== false) {
        for (var c = 3; c >= 1; c--) { var p = end - c * 1000; if (p > st.at) out.push({ pos: p, type: 'count', i: i, n: c }); }
      }
      return out;
    }
    // Every cue in the window (from, to], in order.
    function cuesBetween(tl, from, to, o) {
      var out = [], n = tl.steps.length;
      if (!n || !(to > from)) return out;
      for (var i = from < 0 ? 0 : stepIndexAt(tl, from); i < n && tl.steps[i].at <= to; i++) {
        stepCues(tl, i, o).forEach(function (c) { if (c.pos > from && c.pos <= to) out.push(c); });
      }
      if (tl.total > from && tl.total <= to) out.push({ pos: tl.total, type: 'end', i: n });
      out.sort(function (a, b) { return a.pos - b.pos; });
      return out;
    }
    // The cues to act on after moving from `from` to `to`: those at most `maxLate` ms old (and the
    // end, always). When a jump swallowed a step start, the current step is announced once, late.
    function catchUp(tl, from, to, maxLate, o) {
      var fire = [], dropped = false;
      cuesBetween(tl, from, to, o).forEach(function (c) {
        if (c.type === 'end' || c.pos >= to - maxLate) { if (c.pos < to - maxLate) c.late = true; fire.push(c); }
        else if (c.type === 'start') dropped = true;
      });
      if (dropped && to < tl.total && !fire.some(function (c) { return c.type === 'start'; })) {
        var i = stepIndexAt(tl, to), st = tl.steps[i];
        fire.unshift({ pos: to, type: 'start', i: i, late: true, left: st.at + st.d * 1000 - to });
      }
      return fire;
    }
    function lastRoundStart(tl, i) {
      var st = tl.steps[i], pr = tl.steps[i - 1];
      if (!st || st.g < 0 || st.R < 2 || st.r !== st.R || st.s !== st.S) return false;
      return !pr || pr.g !== st.g || pr.r !== st.r || pr.s !== st.s;
    }
    // What to say for a cue ('' = nothing).
    function cueText(tl, c) {
      var st = tl.steps[c.i], nx = tl.steps[c.i + 1], s;
      switch (c.type) {
        case 'end': return 'Workout complete. Nice work!';
        case 'half': return 'Halfway';
        case 'next': return nx ? 'Next up: ' + label(nx) : '';
        case 'start':
          if (!st) return '';
          if (st.k === 'prep') s = 'Get ready' + (nx ? '. First up: ' + label(nx) : '');
          else if (st.k === 'work') s = (lastRoundStart(tl, c.i) ? 'Last round. ' : '') + (st.n || 'Work');
          else if (st.k === 'rest') s = st.n || 'Rest';
          else if (st.k === 'set') s = 'Set ' + st.s + ' of ' + st.S + ' done. Rest';
          else s = LABEL[st.k] + (st.n ? '. ' + st.n : '');
          if (RESTY[st.k] && st.k !== 'prep' && nx && st.d < 8) s += '. Next: ' + label(nx);
          if (c.late && c.left > 0) s += '. ' + secsWords(Math.ceil(c.left / 1000)) + ' left';
          return s;
      }
      return '';
    }

    // ---- day keys (local 'YYYY-MM-DD'; arithmetic through UTC so DST never shifts a day) ----------
    function toMs(k) {
      var m = typeof k === 'string' ? KEY_RE.exec(k) : null;
      if (!m) return NaN;
      var y = +m[1], mo = +m[2], d = +m[3];
      if (y < 1970 || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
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
    function weekStart(k, wk) { return addDays(k, -((dow(k) - (wk || 0) + 7) % 7)); }
    function localKey(d) { d = d == null ? new Date() : new Date(+d); return pad4(d.getFullYear()) + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function fmtDay(k, year) {
      var t = toMs(k);
      if (isNaN(t)) return '';
      var d = new Date(t);
      return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (year ? ' ' + d.getUTCFullYear() : '');
    }
    // Weeks (rows of 7 day keys) covering a month (m 0–11), weeks starting on `wk` (0 = Sun).
    function monthGrid(y, m, wk) {
      var first = fromMs(Date.UTC(y, m, 1)), dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      var k = weekStart(first, wk), last = addDays(first, dim - 1), weeks = [], ym = first.slice(0, 7);
      while (diffDays(k, last) <= 0) {
        var row = [];
        for (var i = 0; i < 7; i++) { row.push({ k: k, inMonth: k.slice(0, 7) === ym }); k = addDays(k, 1); }
        weeks.push(row);
      }
      return weeks;
    }

    // ---- the workout log ---------------------------------------------------------------------------
    // entry: { id, at (start, ms), day, rid, n (routine name then), dur (s run), plan (s), w (work s), pct, done, u }
    function normEntry(e) {
      if (!isObj(e) || typeof e.id !== 'string' || !ID_RE.test(e.id)) return null;
      var at = ts(e.at), day = isKey(e.day) ? e.day : at ? localKey(at) : '';
      if (!at || !day) return null;
      return {
        id: e.id, at: at, day: day, rid: typeof e.rid === 'string' && ID_RE.test(e.rid) ? e.rid : '',
        n: cleanText(e.n, NAME_MAX) || 'Workout', dur: clampInt(e.dur, 0, 864000, 0), plan: clampInt(e.plan, 0, 864000, 0),
        w: clampInt(e.w, 0, 864000, 0), pct: clampInt(e.pct, 0, 100, 0), done: e.done ? 1 : 0, u: ts(e.u) || Math.floor(at / 1000),
      };
    }
    function makeEntry(o) {
      return normEntry({
        id: o.id, at: o.at, day: o.day, rid: o.rid, n: o.n, dur: Math.round(o.durMs / 1000), plan: o.plan,
        w: o.w, pct: Math.floor(o.frac * 100 + 1e-9), done: o.done, u: o.nowS,
      });
    }
    function entryFromRun(tl, run, info) {
      return makeEntry({
        id: info.id, at: run.started, day: localKey(run.started), rid: info.rid, n: info.name, durMs: trainMs(tl, run),
        plan: Math.round((tl.total - tl.lead) / 1000), w: workDone(tl, run), frac: completion(tl, run),
        done: run.status === 'done', nowS: info.nowS,
      });
    }
    // A day counts toward the streak when a workout on it got at least halfway.
    function counts(e) { return e.pct >= 50; }
    function dayStats(log) {
      var o = {};
      log.forEach(function (e) {
        var d = o[e.day] || (o[e.day] = { n: 0, secs: 0, ok: false, list: [] });
        d.n++; d.secs += e.dur; d.list.push(e);
        if (counts(e)) d.ok = true;
      });
      return o;
    }
    // { cur, best, today } — today never breaks a streak (it is pending until it ends).
    function streak(log, today) {
      var days = {}, keys, best = 0, run = 0, prev = null, cur = 0;
      log.forEach(function (e) { if (counts(e)) days[e.day] = 1; });
      keys = Object.keys(days).sort();
      keys.forEach(function (k) { run = prev && diffDays(k, prev) === 1 ? run + 1 : 1; if (run > best) best = run; prev = k; });
      for (var d = days[today] ? today : addDays(today, -1); days[d]; d = addDays(d, -1)) cur++;
      return { cur: cur, best: best, today: !!days[today] };
    }
    // Workouts that counted this week (week starting on wk) up to today.
    function weekCount(log, today, wk) {
      var ws = weekStart(today, wk), n = 0;
      log.forEach(function (e) { if (counts(e) && e.day >= ws && e.day <= today) n++; });
      return n;
    }
    function monthTotals(log, ym) {
      var o = { n: 0, secs: 0 };
      log.forEach(function (e) { if (e.day.slice(0, 7) === ym) { o.n++; o.secs += e.dur; } });
      return o;
    }

    // ---- synced state: normalize / serialize / merge -------------------------------------------------
    function emptyState() { return { v: 1, routines: [], log: [], gone: {} }; }
    function byOrder(a, b) { return a.o - b.o || a.c - b.c || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function byNewest(a, b) { return b.at - a.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function normalize(raw, nowS) {
      var st = emptyState(), seen = {}, k;
      if (!isObj(raw)) return st;
      if (isObj(raw.gone)) {
        for (k in raw.gone) {
          var g = ts(raw.gone[k]);
          if (own(raw.gone, k) && ID_RE.test(k) && g && !(nowS && nowS - g > GONE_KEEP)) st.gone[k] = g;
        }
      }
      (Array.isArray(raw.routines) ? raw.routines : []).forEach(function (r) {
        var x = normRoutine(r, nowS);
        if (!x || isBuiltin(x.id) || own(seen, x.id) || (own(st.gone, x.id) && st.gone[x.id] >= x.u)) return;
        seen[x.id] = 1;
        st.routines.push(x);
      });
      st.routines.sort(byOrder);
      if (st.routines.length > MAX_ROUTINES) st.routines.length = MAX_ROUTINES;
      seen = {};
      (Array.isArray(raw.log) ? raw.log : []).forEach(function (e) {
        var x = normEntry(e);
        if (!x || own(seen, x.id) || (own(st.gone, x.id) && st.gone[x.id] >= x.u)) return;
        seen[x.id] = 1;
        st.log.push(x);
      });
      st.log.sort(byNewest);
      if (st.log.length > MAX_LOG) st.log.length = MAX_LOG;
      return st;
    }
    function serEntry(e) { return { id: e.id, at: e.at, day: e.day, rid: e.rid, n: e.n, dur: e.dur, plan: e.plan, w: e.w, pct: e.pct, done: e.done, u: e.u }; }
    function serialize(st) {
      return { v: 1, routines: st.routines.map(serRoutine), log: st.log.map(serEntry), gone: sortObj(st.gone) };
    }
    function same(a, b) { return JSON.stringify(serialize(a)) === JSON.stringify(serialize(b)); }
    // Newest edit wins per routine and per log entry (ties go to `remote`); tombstones win over older edits.
    function merge(local, remote) {
      var out = emptyState();
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      function pick(la, ra, keep) {
        var L = {}, ids = [], R = {};
        la.forEach(function (x) { L[x.id] = x; ids.push(x.id); });
        ra.forEach(function (x) { R[x.id] = x; if (!own(L, x.id)) ids.push(x.id); });
        ids.forEach(function (id) {
          var a = own(L, id) ? L[id] : null, b = own(R, id) ? R[id] : null;
          var w = a && b ? (a.u > b.u ? a : b) : a || b;
          if (own(out.gone, id) && out.gone[id] >= w.u) return;
          keep.push(w);
        });
      }
      pick(local.routines, remote.routines, out.routines);
      out.routines = out.routines.map(cloneRoutine).sort(byOrder);
      if (out.routines.length > MAX_ROUTINES) out.routines.length = MAX_ROUTINES;
      pick(local.log, remote.log, out.log);
      out.log = out.log.map(function (e) { return normEntry(serEntry(e)); }).sort(byNewest);
      if (out.log.length > MAX_LOG) out.log.length = MAX_LOG;
      return out;
    }
    // Keep the serialized blob under `maxBytes` (the synced-blob cap) by dropping the oldest log entries.
    function fit(st, maxBytes) {
      var dropped = 0;
      while (st.log.length && JSON.stringify(serialize(st)).length > maxBytes) {
        var n = Math.max(1, Math.ceil(st.log.length / 20));
        st.log.splice(st.log.length - n, n);
        dropped += n;
      }
      return dropped;
    }
    function removeEntry(st, id, nowS) {
      var n = st.log.length;
      st.log = st.log.filter(function (e) { return e.id !== id; });
      if (st.log.length !== n) st.gone[id] = nowS;
      return st.log.length !== n;
    }
    function removeRoutine(st, id, nowS) {
      var n = st.routines.length;
      st.routines = st.routines.filter(function (r) { return r.id !== id; });
      if (st.routines.length !== n) st.gone[id] = nowS;
      return st.routines.length !== n;
    }
    // Save a routine (new or edited): stamps its edit time; a new one goes last.
    function putRoutine(st, r, nowS) {
      var x = normRoutine(serRoutine(r), nowS);
      if (!x) return null;
      x.u = nowS;
      var at = -1;
      st.routines.forEach(function (y, i) { if (y.id === x.id) at = i; });
      if (at >= 0) { x.o = st.routines[at].o; x.c = st.routines[at].c; st.routines[at] = x; }
      else {
        if (st.routines.length >= MAX_ROUTINES) return null;
        x.o = st.routines.reduce(function (m, y) { return Math.max(m, y.o + 1); }, 0);
        x.c = nowS;
        st.routines.push(x);
      }
      if (own(st.gone, x.id)) delete st.gone[x.id];
      st.routines.sort(byOrder);
      return x;
    }

    // ---- note summary ----------------------------------------------------------------------------------
    function mdEsc(s) { return String(s).replace(/([\\`*_[\]<>|#])/g, '\\$1'); }
    // o: { time: '6:05 pm', exercises: [names], streak: n }
    function summaryText(e, o) {
      o = o || {};
      var status = e.done ? (e.pct >= 100 ? 'finished ✓' : 'finished, ' + e.pct + '% done') : 'stopped at ' + e.pct + '%';
      var lines = ['**Workout · ' + mdEsc(e.n) + '** — ' + fmtDay(e.day, true) + (o.time ? ', ' + o.time : '')];
      lines.push('- Time: ' + fmtClock(e.dur) + (e.plan && Math.abs(e.plan - e.dur) >= 1 ? ' (planned ' + fmtClock(e.plan) + ')' : '') + ' · ' + status);
      if (e.w) lines.push('- Work: ' + fmtClock(e.w));
      if (o.exercises && o.exercises.length) lines.push('- Exercises: ' + o.exercises.map(mdEsc).join(', '));
      if (o.streak > 1) lines.push('- Streak: ' + o.streak + ' days');
      return lines.join('\n');
    }
    // Where a block lands in the note: on the cursor's line when it is blank, else after it,
    // with a blank line on either side. → { from, to, insert, cursor }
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

    return {
      KINDS: KINDS, LABEL: LABEL, RESTY: RESTY, ICONS: ICONS, DOW: DOW, MON: MON, MONTHS: MONTHS,
      MAX_D: MAX_D, MAX_ROUNDS: MAX_ROUNDS, MAX_SETS: MAX_SETS, MAX_BLOCKS: MAX_BLOCKS, MAX_ITEMS: MAX_ITEMS, MAX_STEPS: MAX_STEPS,
      MAX_ROUTINES: MAX_ROUTINES, MAX_LOG: MAX_LOG, NAME_MAX: NAME_MAX, NOTE_MAX: NOTE_MAX, BACK_GRACE: BACK_GRACE,
      cleanText: cleanText, parseDur: parseDur, fmtClock: fmtClock, fmtShort: fmtShort, fmtTotal: fmtTotal, secsWords: secsWords,
      normInterval: normInterval, normGroup: normGroup, normBlocks: normBlocks, normRoutine: normRoutine, serRoutine: serRoutine,
      cloneRoutine: cloneRoutine, cloneBlocks: cloneBlocks, builtins: builtins, isBuiltin: isBuiltin,
      expand: expand, totalSecs: totalSecs, phaseSums: phaseSums, label: label, describe: describe, exercises: exercises,
      getAt: getAt, removeAt: removeAt, moveTo: moveTo, moveStep: moveStep,
      stepIndexAt: stepIndexAt, newRun: newRun, posAt: posAt, update: update, start: start, pause: pause, resume: resume,
      toggle: toggle, skip: skip, back: back, stop: stop, completion: completion, workDone: workDone, activeMs: activeMs, trainMs: trainMs, view: view,
      stepCues: stepCues, cuesBetween: cuesBetween, catchUp: catchUp, cueText: cueText,
      toMs: toMs, fromMs: fromMs, isKey: isKey, addDays: addDays, diffDays: diffDays, dow: dow, weekStart: weekStart,
      localKey: localKey, fmtDay: fmtDay, monthGrid: monthGrid,
      normEntry: normEntry, makeEntry: makeEntry, entryFromRun: entryFromRun, counts: counts, dayStats: dayStats, streak: streak,
      weekCount: weekCount, monthTotals: monthTotals,
      emptyState: emptyState, normalize: normalize, serialize: serialize, same: same, merge: merge, fit: fit,
      removeEntry: removeEntry, removeRoutine: removeRoutine, putRoutine: putRoutine,
      summaryText: summaryText, insertPlan: insertPlan,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('intervals.css');

  var PANEL_ID = 'intervals-panel';
  var TITLE = '🏋️ Interval Trainer';
  var PREFS_KEY = 'cade-intervals-prefs', RUN_KEY = 'cade-intervals-run', SHADOW_KEY = 'cade-intervals-shadow';
  var BLOB_MAX = 230000;            // stay under the synced blob's 256 KB cap
  var MAX_LATE = 1500;              // cues older than this after a jump are dropped
  var STALE_MS = 12 * 3600e3;       // a paused workout older than this is logged and closed
  var MIN_LOG_S = 15;               // shorter attempts aren't logged
  var CIRC = 2 * Math.PI * 92;      // the ring's circumference (r = 92 in a 200 box)
  var LEADS = [0, 5, 10, 15];
  var VOL = [0, 0.09, 0.2, 0.42];   // sound: off, soft, normal, loud
  var KIND_SHORT = { warm: 'Warm', work: 'Work', rest: 'Rest', cool: 'Cool' };
  var DUR_CHIPS = [10, 20, 30, 45, 60, 90, 120, 300];

  function svg(body, extra) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '>' + body + '</svg>';
  }
  var IC = {
    play: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
    pause: svg('<rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor" stroke="none"/>'),
    prev: svg('<path d="M6 5.5v13"/><path d="M18 6l-9 6 9 6z" fill="currentColor"/>'),
    next: svg('<path d="M18 5.5v13"/><path d="M6 6l9 6-9 6z" fill="currentColor"/>'),
    fs: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    fsExit: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
    gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    sound: svg('<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
    soundOff: svg('<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
    voice: svg('<path d="M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3"/>'),
    voiceOff: svg('<path d="M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3M4 4l16 16"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    grip: svg('<circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none"/>'),
    up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    copy: svg('<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    trash: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>'),
    insert: svg('<path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 19h14"/>'),
    repeat: svg('<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>'),
    ungroup: svg('<path d="M4 6h16M4 12h10M4 18h16"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    stop: svg('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>'),
  };

  var blob = null, state = null, P = null, R = null;
  var BUILT = Model.builtins();
  var A = { ac: null, nodes: [] };   // sound
  var prefs = null;

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function today() { return Model.localKey(new Date()); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function coarse() { try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  function timeLabel(ms) {
    try { return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?([AP])M$/i, function (m, a) { return ' ' + a.toLowerCase() + 'm'; }); }
    catch (e) { var d = new Date(ms); return d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }
  }
  function relDay(k) {
    var n = Model.diffDays(today(), k);
    return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? n + 'd ago' : Model.fmtDay(k);
  }
  function pathStr(p) { return p.join('.'); }
  function parsePath(s) { return String(s || '').split('.').filter(function (x) { return x !== ''; }).map(Number); }
  function findRoutine(id) {
    var i;
    for (i = 0; i < state.routines.length; i++) if (state.routines[i].id === id) return state.routines[i];
    for (i = 0; i < BUILT.length; i++) if (BUILT[i].id === id) return BUILT[i];
    return null;
  }
  function kindLabel(k) { return Model.LABEL[k] || k; }

  // ---- preferences (this device) ---------------------------------------------------------------
  function defPrefs() {
    var lang = (navigator.language || 'en-US');
    return { sound: 2, voice: true, voiceName: '', rate: 1, count: true, half: true, next: true, vib: true, wake: true, lead: 10, fs: true,
      wk: /-(US|CA|MX|BR|JP|IL|PH|KR|TW|IN)$/i.test(lang) || lang === 'en' ? 0 : 1, tab: 'list' };
  }
  function loadPrefs() {
    var d = defPrefs(), p = null;
    try { p = JSON.parse(Cade.store.get(PREFS_KEY) || 'null'); } catch (e) {}
    if (p && typeof p === 'object') {
      Object.keys(d).forEach(function (k) { if (typeof p[k] === typeof d[k]) d[k] = p[k]; });
    }
    d.sound = Math.max(0, Math.min(3, d.sound | 0));
    d.rate = [0.85, 1, 1.2].indexOf(d.rate) >= 0 ? d.rate : 1;
    d.lead = LEADS.indexOf(d.lead) >= 0 ? d.lead : 10;
    d.wk = d.wk === 1 ? 1 : 0;
    if (d.tab !== 'hist') d.tab = 'list';
    prefs = d;
  }
  function savePrefs() { try { Cade.store.set(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }
  function cueOpts() { return { count: prefs.count, half: prefs.half, next: prefs.next }; }

  // ---- data: synced blob + local shadow ---------------------------------------------------
  function load() {
    var ns = nowS(), shadow = null;
    blob = Cade.syncedBlob('intervals', { onChange: onRemote });
    var cur = Model.normalize(blob.get(), ns);
    try { shadow = JSON.parse(Cade.store.get(SHADOW_KEY) || 'null'); } catch (e) {}
    state = shadow ? Model.merge(Model.normalize(shadow, ns), cur) : cur;
    if (shadow && !Model.same(state, cur)) persist();
  }
  function saveShadow(ser) { try { Cade.store.set(SHADOW_KEY, JSON.stringify(ser)); } catch (e) {} }
  function persist() {
    if (Model.fit(state, BLOB_MAX)) toast('Oldest workouts trimmed to make room', 'info', 2400);
    var ser = Model.serialize(state);
    try { blob.set(ser); } catch (e) {}
    saveShadow(ser);
  }
  function onRemote(data) {
    var remote = Model.normalize(data, nowS());
    if (!state) state = Model.emptyState();
    state = Model.merge(state, remote);
    if (!Model.same(state, remote)) persist();
    else saveShadow(Model.serialize(state));
    if (!P) return;
    if (P.view === 'list' || P.view === 'hist') render();
  }

  // ---- the active workout ------------------------------------------------------------------------
  function makeR(routine, lead, run) {
    var tl = Model.expand(routine, { lead: lead });
    if (!run || !Array.isArray(run.ran) || run.ran.length !== tl.steps.length) run = Model.newRun(tl);
    return { rid: routine.id, routine: routine, lead: lead, tl: tl, run: run, fired: -1, sched: -1, pump: 0, raf: 0,
      lastSec: -1, lastI: -2, lastSt: '', saveAt: 0, wake: null, wakeP: false, dom: null, entry: null, logged: false, prevFs: null, chip: '' };
  }
  function saveRun() {
    if (!R || R.entry) return;
    R.saveAt = Date.now();
    try {
      Cade.store.set(RUN_KEY, JSON.stringify({ v: 1, lead: R.lead, routine: Model.serRoutine(R.routine), run: R.run, saved: R.saveAt }));
    } catch (e) {}
  }
  function clearRun() { try { Cade.store.remove(RUN_KEY); } catch (e) {} }
  function loadRun() {
    var s = null;
    try { s = JSON.parse(Cade.store.get(RUN_KEY) || 'null'); } catch (e) {}
    if (!s || typeof s !== 'object' || !s.run || typeof s.run !== 'object') return null;
    var r = Model.normRoutine(s.routine, nowS()), run = s.run;
    if (!r || ['running', 'paused'].indexOf(run.status) < 0) return null;
    var nums = ['base', 'pos', 'cp', 'active', 'runFrom', 'started', 'ended', 'skips'];
    for (var i = 0; i < nums.length; i++) if (typeof run[nums[i]] !== 'number' || !isFinite(run[nums[i]])) return null;
    var lead = LEADS.indexOf(s.lead) >= 0 ? s.lead : 0;
    var x = makeR(r, lead, run);
    if (x.run !== run) return null;
    return { R: x, saved: +s.saved || 0 };
  }

  // ---- sound --------------------------------------------------------------------------------------
  function ensureAudio() {
    if (!prefs.sound) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!A.ac || A.ac.state === 'closed') A.ac = new AC();
      if (A.ac.state !== 'running') { var r = A.ac.resume(); if (r && r.catch) r.catch(function () {}); }
    } catch (e) {}
  }
  function tone(freq, dur, at, vol, type) {
    var ac = A.ac;
    if (!ac || ac.state === 'closed' || !vol) return;
    try {
      var o = ac.createOscillator(), g = ac.createGain(), t = Math.max(at, ac.currentTime);
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.03);
      A.nodes.push(o);
      o.onended = function () { var i = A.nodes.indexOf(o); if (i >= 0) A.nodes.splice(i, 1); };
    } catch (e) {}
  }
  function cancelTones() {
    A.nodes.splice(0).forEach(function (o) { try { o.onended = null; o.stop(); } catch (e) {} });
  }
  function closeAudio() {
    cancelTones();
    if (A.ac) { try { var r = A.ac.close(); if (r && r.catch) r.catch(function () {}); } catch (e) {} A.ac = null; }
  }
  // Beeps: 3-2-1 short and plain; a step start long and bright (work) or low and soft (rest); a chime at the end.
  function beep(tl, c, at) {
    var v = VOL[prefs.sound];
    if (!v) return;
    if (c.type === 'count') tone(660, 0.13, at, v);
    else if (c.type === 'half') { tone(880, 0.07, at, v * 0.7); tone(880, 0.07, at + 0.13, v * 0.7); }
    else if (c.type === 'end') [523.25, 659.25, 783.99, 1046.5].forEach(function (f, k) { tone(f, k === 3 ? 0.7 : 0.22, at + k * 0.15, v, 'triangle'); });
    else if (c.type === 'start' && !c.late) {
      var st = tl.steps[c.i];
      if (!st) return;
      if (st.k === 'prep') tone(440, 0.18, at, v * 0.8);
      else if (Model.RESTY[st.k]) tone(494, 0.45, at, v, 'sine');
      else tone(988, 0.45, at, v, 'triangle');
    }
  }
  // Schedule the beeps of the next stretch on the audio clock (on time even in a throttled tab).
  function scheduleBeeps(pos) {
    var ac = A.ac;
    if (!prefs.sound || !ac || ac.state !== 'running') { R.sched = pos; return; }
    var to = Math.min(R.tl.total, pos + (document.hidden ? 65000 : 1200));   // hidden tabs may tick once a minute
    if (!(to > R.sched)) return;
    var base = ac.currentTime;
    Model.cuesBetween(R.tl, R.sched, to, cueOpts()).forEach(function (c) {
      if (c.pos < pos - MAX_LATE) return;
      beep(R.tl, c, base + Math.max(0, c.pos - pos) / 1000);
    });
    R.sched = to;
  }

  // ---- speech -------------------------------------------------------------------------------------
  function speechOk() { return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'; }
  function voices() { try { return speechOk() ? window.speechSynthesis.getVoices() || [] : []; } catch (e) { return []; } }
  function pickVoice() {
    if (!prefs.voiceName) return null;
    var vs = voices();
    for (var i = 0; i < vs.length; i++) if (vs[i].voiceURI === prefs.voiceName || vs[i].name === prefs.voiceName) return vs[i];
    return null;
  }
  function say(text, queue) {
    if (!prefs.voice || !text || !speechOk()) return;
    try {
      var ss = window.speechSynthesis;
      if (queue && ss.speaking) return;
      if (!queue) ss.cancel();
      var u = new window.SpeechSynthesisUtterance(text), v = pickVoice();
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = prefs.rate;
      ss.speak(u);
    } catch (e) {}
  }
  function hush() { try { if (speechOk()) window.speechSynthesis.cancel(); } catch (e) {} }
  function vibrate(pat) { if (prefs.vib) { try { Cade.haptic(pat); } catch (e) {} } }

  // ---- screen wake lock ----------------------------------------------------------------------------
  function wakeCheck() {
    var want = !!(R && !R.entry && R.run.status === 'running' && prefs.wake && !document.hidden);
    if (!want) { wakeRelease(); return; }
    if (R.wake || R.wakeP || !navigator.wakeLock || !navigator.wakeLock.request) return;
    var u = R;
    u.wakeP = true;
    try {
      navigator.wakeLock.request('screen').then(function (lock) {
        u.wakeP = false;
        if (R !== u || u.entry || u.run.status !== 'running' || document.hidden) { try { lock.release(); } catch (e) {} return; }
        u.wake = lock;
        lock.addEventListener('release', function () { if (u.wake === lock) u.wake = null; });
      }, function () { u.wakeP = false; });
    } catch (e) { u.wakeP = false; }
  }
  function wakeRelease() {
    if (R && R.wake) { var l = R.wake; R.wake = null; try { var r = l.release(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  }

  // ---- running: the pump (cues, state) and the painter (rAF) ---------------------------------------
  function onCue(c) {
    var tl = R.tl, st = tl.steps[c.i];
    if (c.type === 'start' || c.type === 'end') { R.flash = true; paint(true); }
    if (c.type === 'count') { if (!prefs.sound) say(String(c.n), true); }
    else say(Model.cueText(tl, c));
    if (c.late) return;
    if (c.type === 'count') vibrate(35);
    else if (c.type === 'half') vibrate([50, 60, 50]);
    else if (c.type === 'end') vibrate([180, 90, 180, 90, 380]);
    else if (c.type === 'start' && st) vibrate(st.k === 'prep' ? 40 : Model.RESTY[st.k] ? [90, 70, 90] : 260);
  }
  function pump() {
    if (!R || R.entry) return;
    var tl = R.tl, run = R.run, now = Date.now();
    var finished = Model.update(tl, run, now);
    if (run.status !== 'running' && !finished) { loops(); return; }
    var pos = Model.posAt(tl, run, now), ac = A.ac;
    // Beeps were scheduled on the audio clock; if it stood still meanwhile (a locked phone, a
    // suspended context), drop them — they'd play late — and schedule afresh from here.
    if (ac && R.acRef && Math.abs((now - R.acRef.now) / 1000 - (ac.currentTime - R.acRef.t)) > 0.25) { cancelTones(); R.sched = pos; }
    R.acRef = ac ? { now: now, t: ac.currentTime } : null;
    scheduleBeeps(pos);
    var fire = Model.catchUp(tl, R.fired, pos, MAX_LATE, cueOpts());
    R.fired = pos;
    fire.forEach(onCue);
    if (finished) { finish(); return; }
    if (isMin()) chipUpdate();
    if (now - R.saveAt > 10000) saveRun();
    wakeCheck();
  }
  function frame() {
    if (!R) return;
    R.raf = 0;
    if (R.entry || !P || P.view !== 'run') return;
    paint(false);
    if (R.run.status === 'running' && !document.hidden && !isMin()) R.raf = requestAnimationFrame(frame);
  }
  // Start / stop the pump and the painter to match the state.
  function loops() {
    if (!R) return;
    var on = !R.entry && R.run.status === 'running';
    if (on && !R.pump) R.pump = setInterval(pump, 200);
    if (!on && R.pump) { clearInterval(R.pump); R.pump = 0; }
    var paintOn = on && P && P.view === 'run' && !document.hidden && !isMin();
    if (paintOn && !R.raf) R.raf = requestAnimationFrame(frame);
    if (!paintOn && R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; }
    wakeCheck();
  }
  function stopLoops() {
    if (!R) return;
    if (R.pump) { clearInterval(R.pump); R.pump = 0; }
    if (R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; }
    wakeRelease();
  }
  function chipLabel() {
    if (!R) return 'Intervals';
    if (R.entry) return '✓ Workout done';
    var v = Model.view(R.tl, R.run, Date.now());
    var ph = v.step ? (v.step.n || kindLabel(v.step.k)) : 'Done';
    return (R.run.status === 'paused' ? '⏸ ' : '🏋️ ') + Model.fmtClock(Math.ceil(v.left / 1000)) + ' ' + ph;
  }
  function chipUpdate() {
    var chip = P && P.el.__dockChip;
    if (!chip || !R) return;
    var t = chipLabel();
    if (t !== R.chip) { R.chip = t; chip.textContent = t; }
  }

  // ---- workout actions -------------------------------------------------------------------------------
  function startRoutine(id) {
    var r = findRoutine(id);
    if (!r) return;
    if (R && !R.entry) { toast('A workout is in progress — end it first', 'info', 2200); showRun(); return; }
    var rr = Model.cloneRoutine(r);
    var x = makeR(rr, prefs.lead, null);
    if (!x.tl.steps.length) { toast('Add an interval first', 'error'); return; }
    R = x;
    R.name = r.name;
    ensureAudio();
    Model.start(R.tl, R.run, Date.now());
    R.fired = R.sched = -1;
    if (prefs.fs && coarse() && window.innerWidth < 600 && !P.fs) { R.prevFs = false; setFs(true); }
    saveRun();
    P.view = 'run';
    render();
    pump();       // the first cue speaks inside this tap (needed on iOS)
    loops();
    focusRun();
  }
  function showRun() { if (!R || !P) return; P.view = 'run'; render(); loops(); focusRun(); }
  function focusRun() { var el = P && P.main.querySelector('.iv-run'); if (el) { try { el.focus({ preventScroll: true }); } catch (e) {} } }
  function atStepStart() {
    var pos = Model.posAt(R.tl, R.run, Date.now()), i = Model.stepIndexAt(R.tl, pos);
    return i < R.tl.steps.length && R.tl.steps[i].at === pos;
  }
  function togglePause() {
    if (!R || R.entry) return;
    var now = Date.now(), was = R.run.status;
    if (was === 'running') {
      if (!Model.pause(R.tl, R.run, now)) { pump(); return; }
      cancelTones(); hush();
    } else if (was === 'paused') {
      ensureAudio();
      var fresh = atStepStart();
      Model.resume(R.tl, R.run, now);
      var pos = Model.posAt(R.tl, R.run, now);
      R.fired = R.sched = fresh ? pos - 1 : pos;   // resuming right at a step start announces it
      R.acRef = null;
    }
    saveRun();
    paint(true);
    loops();
    if (R.run.status === 'running') pump();
  }
  function moveStep(dir) {
    if (!R || R.entry) return;
    var now = Date.now();
    var ok = dir > 0 ? Model.skip(R.tl, R.run, now) : Model.back(R.tl, R.run, now);
    if (!ok) { if (R.run.status === 'done') finish(); return; }
    cancelTones(); hush();
    if (R.run.status === 'done') { finish(); return; }
    var pos = Model.posAt(R.tl, R.run, now);
    R.fired = R.sched = pos - 1;
    R.acRef = null;
    saveRun();
    paint(true);
    if (R.run.status === 'running') pump();
  }
  function endWorkout() {
    if (!R || R.entry) return;
    Model.stop(R.tl, R.run, Date.now());
    cancelTones(); hush();
    finish();
  }
  // The run ended (done or stopped): log it, show the result.
  function finish(quiet) {
    if (!R || R.entry) return;
    stopLoops();
    var e = Model.entryFromRun(R.tl, R.run, { id: newId('w'), rid: R.rid, name: R.name || R.routine.name, nowS: nowS() });
    R.entry = e || { n: R.routine.name, pct: 0, dur: 0, w: 0, done: 0 };
    R.logged = !!(e && (e.dur >= MIN_LOG_S || (R.run.status === 'done' && e.pct >= 50)));
    if (R.logged) { state.log.unshift(e); state.log.sort(function (a, b) { return b.at - a.at; }); persist(); }
    clearRun();
    if (R.prevFs === false && P && P.fs) setFs(false);
    if (!P) { R = null; return; }
    if (quiet) return;
    P.view = 'done';
    render();
    if (isMin()) chipUpdate();
  }

  // ---- full screen ---------------------------------------------------------------------------------
  function setFs(on) {
    if (!P) return;
    P.fs = !!on;
    P.el.classList.toggle('iv-fs', P.fs);
    var b = P.el.querySelector('[data-act="fs"]');
    if (b) {
      b.innerHTML = P.fs ? IC.fsExit : IC.fs;
      var t = P.fs ? 'Exit full screen (F)' : 'Full screen (F)';
      b.title = t; b.setAttribute('aria-label', t);
    }
    if (R && R.prevFs === false && !P.fs) R.prevFs = null;   // the user chose: leave it
    if (P.view === 'run') paint(true);
  }

  // ---- note summary -----------------------------------------------------------------------------------
  function insertSummary(e) {
    var ed = Cade.editor;
    if (!ed || !e) return;
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2000); return; }
    var r = findRoutine(e.rid), sk = Model.streak(state.log, today());
    var text = Model.summaryText(e, { time: timeLabel(e.at), exercises: r ? Model.exercises(r, 12) : [], streak: sk.cur });
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var prev = line.number > 1 ? doc.line(line.number - 1).text : null, next = line.number < doc.lines ? doc.line(line.number + 1).text : null;
    var plan = Model.insertPlan(line.text, line.from, line.to, prev, next, text);
    ed.dispatch({ changes: { from: plan.from, to: plan.to, insert: plan.insert }, selection: { anchor: plan.from + plan.cursor }, scrollIntoView: true, userEvent: 'input.intervals' });
    toast('Summary inserted — Ctrl+Z to undo', 'success', 1800);
  }

  // =====================================================================================
  // Rendering
  // =====================================================================================
  function readout(lbl, val, cls) {
    return '<div class="iv-rd' + (cls ? ' ' + cls : '') + '"><span class="iv-lbl">' + esc(lbl) + '</span><b>' + val + '</b></div>';
  }
  function segBar(tl, cls) {
    if (!tl.steps.length) return '<div class="iv-bar ' + (cls || '') + ' empty" aria-hidden="true"></div>';
    var h = '';
    if (tl.steps.length <= 400) tl.steps.forEach(function (st) { h += '<i class="k-' + st.k + '" style="flex-grow:' + st.d + '"></i>'; });
    else h = '<i class="k-work" style="flex-grow:1"></i>';
    return '<div class="iv-bar ' + (cls || '') + '" aria-hidden="true"><div class="iv-segs">' + h + '</div><div class="iv-shade"></div><div class="iv-cur"></div></div>';
  }
  function tabsHtml() {
    var t = P.view === 'hist' ? 'hist' : 'list';
    return '<div class="iv-top"><div class="iv-tabs" role="tablist">' +
      '<button type="button" role="tab" data-act="tab" data-v="list" aria-selected="' + (t === 'list') + '">Routines</button>' +
      '<button type="button" role="tab" data-act="tab" data-v="hist" aria-selected="' + (t === 'hist') + '">History</button></div></div>';
  }
  function resumeHtml() {
    if (!R || R.entry) return '';
    var v = Model.view(R.tl, R.run, Date.now());
    return '<button type="button" class="iv-resume" data-act="r-show"><span class="iv-pulse' + (R.run.status === 'paused' ? ' off' : '') + '"></span>' +
      '<span class="iv-tx"><span class="iv-name">' + esc(R.name || R.routine.name) + '</span><span class="iv-meta">' +
      (R.run.status === 'paused' ? 'Paused' : 'Running') + ' · ' + Model.fmtClock(Math.ceil(v.remaining / 1000)) + ' left</span></span>' +
      '<span class="iv-resgo">' + (R.run.status === 'paused' ? 'Resume' : 'Show') + '</span></button>';
  }
  function lastDone() {
    var o = {};
    for (var i = state.log.length - 1; i >= 0; i--) o[state.log[i].rid] = state.log[i].day;
    return o;
  }
  function cardHtml(r, last) {
    var tot = Model.totalSecs(r);
    var meta = '<b>' + Model.fmtClock(tot) + '</b> · ' + esc(Model.describe(r)) + (last ? ' · <i>' + esc(relDay(last)) + '</i>' : '');
    return '<div class="iv-card" role="button" tabindex="0" data-act="edit" data-id="' + esc(r.id) + '" title="' + (Model.isBuiltin(r.id) ? 'Open (edit a copy)' : 'Edit') + '">' +
      '<span class="iv-ico" aria-hidden="true">' + esc(r.icon) + '</span>' +
      '<span class="iv-tx"><span class="iv-name">' + esc(r.name) + '</span><span class="iv-meta">' + meta + '</span></span>' +
      '<button type="button" class="iv-go" data-act="start" data-id="' + esc(r.id) + '" title="Start" aria-label="Start ' + esc(r.name) + '">' + IC.play + '</button></div>';
  }
  function listHtml() {
    var t = today(), sk = Model.streak(state.log, t), mt = Model.monthTotals(state.log, t.slice(0, 7)), last = lastDone();
    var h = tabsHtml() + '<div class="iv-pad">';
    h += resumeHtml();
    h += '<div class="iv-reads">' + readout('Streak', '<span class="iv-fl' + (sk.cur ? '' : ' zero') + '" aria-hidden="true">🔥</span>' + sk.cur + '<small>' + (sk.cur === 1 ? ' day' : ' days') + '</small>') +
      readout('This week', Model.weekCount(state.log, t, prefs.wk)) + readout(Model.MON[+t.slice(5, 7) - 1], mt.secs ? esc(Model.fmtTotal(mt.secs)) : '–') + '</div>';
    h += '<div class="iv-sec"><span>Your routines</span><button type="button" class="iv-btn sm" data-act="new">＋ New</button></div>';
    if (!state.routines.length) h += '<div class="iv-none">Build your own — or open a built-in one below and save your changes as a copy.</div>';
    state.routines.forEach(function (r) { h += cardHtml(r, last[r.id]); });
    h += '<div class="iv-sec"><span>Built-in</span></div>';
    BUILT.forEach(function (r) { h += cardHtml(r, last[r.id]); });
    return h + '</div>';
  }

  // ---- history ----
  function histHtml() {
    var t = today(), sk = Model.streak(state.log, t), stats = Model.dayStats(state.log);
    if (!P.cal) P.cal = { y: +t.slice(0, 4), m: +t.slice(5, 7) - 1, sel: '' };
    var c = P.cal, ym = c.y + '-' + ('0' + (c.m + 1)).slice(-2), mt = Model.monthTotals(state.log, ym);
    var h = tabsHtml() + '<div class="iv-pad">';
    h += '<div class="iv-reads">' + readout('Streak', '<span class="iv-fl' + (sk.cur ? '' : ' zero') + '" aria-hidden="true">🔥</span>' + sk.cur) + readout('Best', sk.best) +
      readout('This week', Model.weekCount(state.log, t, prefs.wk)) + readout(Model.MON[c.m], mt.n ? mt.n + '<small> · ' + esc(Model.fmtTotal(mt.secs)) + '</small>' : '–') + '</div>';
    h += '<div class="iv-cal"><div class="iv-calh">' +
      '<button type="button" class="iv-ibtn" data-act="cal" data-v="-1" aria-label="Previous month">' + IC.back + '</button>' +
      '<b>' + Model.MONTHS[c.m] + ' ' + c.y + '</b>' +
      '<button type="button" class="iv-ibtn flip" data-act="cal" data-v="1" aria-label="Next month">' + IC.back + '</button></div>' +
      '<div class="iv-calg" role="grid">';
    for (var d = 0; d < 7; d++) h += '<span class="iv-dow">' + Model.DOW[(d + prefs.wk) % 7].charAt(0) + '</span>';
    Model.monthGrid(c.y, c.m, prefs.wk).forEach(function (row) {
      row.forEach(function (cell) {
        var s = stats[cell.k], lv = 0;
        if (s && s.ok) lv = s.secs < 600 ? 1 : s.secs < 1200 ? 2 : s.secs < 2400 ? 3 : 4;
        var cls = 'iv-day lv' + lv + (s && !s.ok ? ' part' : '') + (cell.inMonth ? '' : ' out') + (cell.k === t ? ' td' : '') + (cell.k === c.sel ? ' sel' : '') + (cell.k > t ? ' fut' : '');
        var lbl = Model.fmtDay(cell.k, true) + (s ? ' — ' + plural(s.n, 'workout') + ', ' + Model.fmtTotal(s.secs) : '');
        h += '<button type="button" class="' + cls + '" data-act="day" data-k="' + cell.k + '" title="' + esc(lbl) + '" aria-label="' + esc(lbl) + '">' + (+cell.k.slice(8)) + '</button>';
      });
    });
    h += '</div></div>';
    var list = c.sel ? (stats[c.sel] ? stats[c.sel].list : []) : state.log.slice(0, 30);
    h += '<div class="iv-sec"><span>' + (c.sel ? esc(Model.fmtDay(c.sel, true)) : 'Recent') + '</span>' +
      (c.sel ? '<button type="button" class="iv-btn sm ghost" data-act="day" data-k="' + c.sel + '">Show recent</button>' : '') + '</div>';
    if (!list.length) h += '<div class="iv-none">' + (c.sel ? 'No workouts this day.' : 'Finished and stopped workouts show up here — with a streak and a calendar.') + '</div>';
    list.forEach(function (e) { h += entryHtml(e); });
    return h + '</div>';
  }
  function entryHtml(e) {
    var mark = e.done && e.pct >= 100 ? '<span class="iv-hm ok" title="Finished">' + IC.check + '</span>' :
      '<span class="iv-hm' + (Model.counts(e) ? ' half' : '') + '" title="' + (e.done ? 'Finished' : 'Stopped') + ' — ' + e.pct + '% done">' + e.pct + '<small>%</small></span>';
    return '<div class="iv-hrow">' + mark +
      '<span class="iv-tx"><span class="iv-name">' + esc(e.n) + '</span><span class="iv-meta">' + esc(Model.fmtDay(e.day)) + ' · ' + esc(timeLabel(e.at)) +
      ' · <b>' + Model.fmtClock(e.dur) + '</b>' + (e.w ? ' · work ' + Model.fmtClock(e.w) : '') + '</span></span>' +
      '<button type="button" class="iv-ibtn" data-act="h-ins" data-id="' + esc(e.id) + '" title="Insert a summary in the note" aria-label="Insert a summary in the note">' + IC.insert + '</button>' +
      '<button type="button" class="iv-ibtn" data-act="h-del" data-id="' + esc(e.id) + '" title="Delete" aria-label="Delete this workout">' + IC.x + '</button></div>';
  }

  // ---- run ----
  function runHtml() {
    var tl = R.tl;
    return '<div class="iv-run k-prep" tabindex="-1" aria-label="Workout">' +
      '<div class="iv-rhead"><button type="button" class="iv-ibtn" data-act="r-list" title="Routines (the workout keeps going)" aria-label="Back to routines">' + IC.back + '</button>' +
      '<span class="iv-rname"><span aria-hidden="true">' + esc(R.routine.icon) + '</span> ' + esc(R.name || R.routine.name) + '</span>' +
      '<span class="iv-rstep" data-r="step"></span></div>' +
      segBar(tl, 'run') +
      '<div class="iv-stage"><div class="iv-ring">' +
        '<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="iv-rbg" cx="100" cy="100" r="92"/>' +
        '<circle class="iv-rfg" cx="100" cy="100" r="92" stroke-dasharray="' + CIRC.toFixed(1) + '" transform="rotate(-90 100 100)"/></svg>' +
        '<div class="iv-face"><div class="iv-phase" data-r="phase" aria-live="polite"></div>' +
        '<div class="iv-time" data-r="time" role="timer"></div>' +
        '<div class="iv-ex" data-r="ex"></div></div>' +
      '</div></div>' +
      '<div class="iv-note" data-r="note"></div>' +
      '<div class="iv-cnt">' + readout('Round', '', 'c-round') + readout('Set', '', 'c-set') + readout('Remaining', '', 'c-left') + '</div>' +
      '<div class="iv-next" data-r="next"></div>' +
      '<div class="iv-ctrl">' +
        '<button type="button" class="iv-cbtn" data-act="r-back" title="Back (←)" aria-label="Back">' + IC.prev + '</button>' +
        '<button type="button" class="iv-cbtn play" data-act="r-toggle" data-r="play"></button>' +
        '<button type="button" class="iv-cbtn" data-act="r-skip" title="Skip (→)" aria-label="Skip">' + IC.next + '</button>' +
      '</div>' +
      '<div class="iv-ctrl2">' +
        '<button type="button" class="iv-tbtn" data-act="r-sound" data-r="sound"></button>' +
        '<button type="button" class="iv-tbtn" data-act="r-voice" data-r="voice"></button>' +
        '<button type="button" class="iv-tbtn end" data-act="r-end" title="End the workout and log it">' + IC.stop + '<span>End</span></button>' +
      '</div></div>';
  }
  function bindRun() {
    var root = P.main.querySelector('.iv-run');
    if (!root) { R.dom = null; return; }
    var q = function (s) { return root.querySelector(s); };
    R.dom = {
      root: root, phase: q('[data-r="phase"]'), time: q('[data-r="time"]'), ex: q('[data-r="ex"]'), note: q('[data-r="note"]'),
      step: q('[data-r="step"]'), next: q('[data-r="next"]'), play: q('[data-r="play"]'), sound: q('[data-r="sound"]'), voice: q('[data-r="voice"]'),
      round: q('.c-round b'), roundBox: q('.c-round'), set: q('.c-set b'), setBox: q('.c-set'), left: q('.c-left b'),
      ring: q('.iv-rfg'), shade: q('.iv-bar.run .iv-shade'), cur: q('.iv-bar.run .iv-cur'),
    };
    R.lastI = -2; R.lastSec = -1; R.lastSt = '';
    paint(true);
  }
  function paint(force) {
    if (!R || !R.dom || !P || P.view !== 'run' || R.entry) return;
    var d = R.dom, tl = R.tl, v = Model.view(tl, R.run, Date.now()), st = v.step, status = R.run.status;
    if (force || v.i !== R.lastI || status !== R.lastSt) {
      R.lastI = v.i; R.lastSt = status;
      var k = st ? st.k : 'set';
      d.root.className = 'iv-run k-' + k + (status === 'paused' ? ' paused' : '') + (R.flash ? ' flash' : '');
      if (R.flash) { R.flash = false; clearTimeout(R.flashT); R.flashT = setTimeout(function () { if (R && R.dom) R.dom.root.classList.remove('flash'); }, 700); }
      d.phase.textContent = status === 'paused' ? 'Paused · ' + kindLabel(k) : kindLabel(k);
      d.ex.textContent = st && st.n ? st.n : '';
      d.note.textContent = st && st.note ? st.note : '';
      var userN = tl.steps.length - (tl.lead ? 1 : 0), idx = v.i - (tl.lead ? 1 : 0) + 1;
      d.step.innerHTML = st && st.k !== 'prep' ? '<b>' + idx + '</b>/' + userN : '<b>–</b>/' + userN;
      d.roundBox.classList.toggle('off', !(st && st.R > 1));
      d.round.textContent = st && st.R > 1 ? st.r + '/' + st.R : '–';
      d.setBox.classList.toggle('off', !(st && st.S > 1));
      d.set.textContent = st && st.S > 1 ? st.s + '/' + st.S : '–';
      var nx = v.next;
      d.next.innerHTML = nx ? '<span class="iv-lbl">Next</span><i class="iv-dot k-' + nx.k + '"></i><span class="iv-nn">' + esc(Model.label(nx)) + '</span><span class="iv-nd">' + Model.fmtClock(nx.d) + '</span>' :
        '<span class="iv-lbl">Next</span><span class="iv-nn">Finish</span>';
      var paused = status !== 'running';
      d.play.innerHTML = paused ? IC.play : IC.pause;
      d.play.title = (paused ? 'Resume' : 'Pause') + ' (Space)';
      d.play.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
      d.sound.innerHTML = (prefs.sound ? IC.sound : IC.soundOff);
      d.sound.title = prefs.sound ? 'Beeps on (M)' : 'Beeps off (M)';
      d.sound.setAttribute('aria-pressed', String(!!prefs.sound));
      d.sound.setAttribute('aria-label', 'Beeps');
      d.voice.innerHTML = prefs.voice ? IC.voice : IC.voiceOff;
      d.voice.title = prefs.voice ? 'Spoken cues on (V)' : 'Spoken cues off (V)';
      d.voice.setAttribute('aria-pressed', String(!!prefs.voice));
      d.voice.setAttribute('aria-label', 'Spoken cues');
      d.voice.hidden = !speechOk();
    }
    var sec = Math.ceil(v.left / 1000);
    if (force || sec !== R.lastSec) {
      R.lastSec = sec;
      var tx = Model.fmtClock(sec);
      d.time.textContent = tx;
      d.time.classList.toggle('long', tx.length > 5);
      d.left.textContent = Model.fmtClock(Math.ceil(v.remaining / 1000));
    }
    d.ring.style.strokeDashoffset = (CIRC * v.frac).toFixed(2);
    var pct = tl.total ? v.pos / tl.total * 100 : 0;
    if (d.shade) d.shade.style.width = pct.toFixed(3) + '%';
    if (d.cur) d.cur.style.left = pct.toFixed(3) + '%';
  }

  // ---- done ----
  function doneHtml() {
    var e = R.entry, ok = R.run.status === 'done', full = ok && e.pct >= 100, sk = Model.streak(state.log, today());
    var title = full ? 'Workout complete' : ok ? 'Workout finished' : 'Workout ended';
    var sub = esc(e.n) + (e.day ? ' · ' + esc(Model.fmtDay(e.day)) + ', ' + esc(timeLabel(e.at)) : '');
    var h = '<div class="iv-pad iv-done">' +
      '<div class="iv-dmark' + (full ? ' ok' : '') + '" aria-hidden="true">' + (full ? IC.check : '<b>' + e.pct + '<small>%</small></b>') + '</div>' +
      '<div class="iv-dtitle">' + title + '</div><div class="iv-dsub">' + sub + '</div>' +
      '<div class="iv-reads">' + readout('Time', Model.fmtClock(e.dur)) + readout('Work', e.w ? Model.fmtClock(e.w) : '–') + readout('Done', e.pct + '<small>%</small>') +
      readout('Streak', '<span class="iv-fl' + (sk.cur ? '' : ' zero') + '" aria-hidden="true">🔥</span>' + sk.cur) + '</div>';
    if (!R.logged) h += '<div class="iv-none">Not logged — under ' + MIN_LOG_S + ' seconds.</div>';
    h += '<div class="iv-dbtns">' +
      (R.logged ? '<button type="button" class="iv-btn" data-act="d-ins">' + IC.insert + 'Insert summary in note</button>' : '') +
      '<button type="button" class="iv-btn" data-act="d-again">' + IC.repeat + 'Again</button>' +
      '<button type="button" class="iv-btn primary" data-act="d-close">Done</button></div></div>';
    return h;
  }

  // ---- settings ----
  function seg(act, cur, opts) {
    return '<div class="iv-seg" role="group">' + opts.map(function (o) {
      return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function tog(key, label, hint, disabled) {
    return '<label class="iv-tog' + (disabled ? ' dis' : '') + '"><span class="iv-tx"><span class="iv-name">' + esc(label) + '</span>' + (hint ? '<span class="iv-meta">' + esc(hint) + '</span>' : '') + '</span>' +
      '<input type="checkbox" data-pref="' + key + '"' + (prefs[key] ? ' checked' : '') + (disabled ? ' disabled' : '') + '><i aria-hidden="true"></i></label>';
  }
  function setHtml() {
    var vs = voices().slice().sort(function (a, b) {
      var l = (navigator.language || 'en').slice(0, 2).toLowerCase();
      var am = String(a.lang).toLowerCase().indexOf(l) === 0 ? 0 : 1, bm = String(b.lang).toLowerCase().indexOf(l) === 0 ? 0 : 1;
      return am - bm || String(a.name).localeCompare(String(b.name));
    });
    var vopts = '<option value="">System default</option>' + vs.map(function (v) {
      var id = v.voiceURI || v.name;
      return '<option value="' + esc(id) + '"' + (id === prefs.voiceName ? ' selected' : '') + '>' + esc(v.name + ' (' + v.lang + ')') + '</option>';
    }).join('');
    var h = '<div class="iv-ebar"><button type="button" class="iv-ibtn" data-act="set-back" aria-label="Back">' + IC.back + '</button><span class="iv-etitle">Settings</span></div><div class="iv-pad">';
    h += '<div class="iv-sec"><span>Sound</span></div><div class="iv-frow"><span class="iv-fl2">Beeps</span>' + seg('p-sound', prefs.sound, [[0, 'Off'], [1, 'Soft'], [2, 'Normal'], [3, 'Loud']]) + '</div>';
    if (speechOk()) {
      h += tog('voice', 'Spoken cues', 'Exercise names, “halfway”, “next up”');
      h += '<div class="iv-frow"><span class="iv-fl2">Voice</span><select class="iv-in" data-pref-sel="voiceName"' + (prefs.voice ? '' : ' disabled') + '>' + vopts + '</select></div>';
      h += '<div class="iv-frow"><span class="iv-fl2">Speed</span>' + seg('p-rate', prefs.rate, [[0.85, 'Slow'], [1, 'Normal'], [1.2, 'Fast']]) +
        '<button type="button" class="iv-btn sm" data-act="p-test"' + (prefs.voice ? '' : ' disabled') + '>Test</button></div>';
    } else h += '<div class="iv-none">Spoken cues aren’t available in this browser.</div>';
    h += '<div class="iv-sec"><span>Cues</span></div>';
    h += tog('count', '3-2-1 countdown', 'Beeps in the last three seconds of each interval');
    h += tog('half', 'Halfway', 'In work, warm-up and cool-down of 20 seconds or more');
    h += tog('next', 'Next up', 'Announced during rests');
    h += '<div class="iv-frow"><span class="iv-fl2">Get ready</span>' + seg('p-lead', prefs.lead, LEADS.map(function (s) { return [s, s ? s + 's' : 'Off']; })) + '</div>';
    h += '<div class="iv-sec"><span>Device</span></div>';
    if (navigator.vibrate) h += tog('vib', 'Vibration', 'Taps on phase changes and the countdown');
    h += tog('wake', 'Keep the screen on', 'While a workout runs', !(navigator.wakeLock && navigator.wakeLock.request));
    h += tog('fs', 'Full screen on phones', 'When a workout starts');
    h += '<div class="iv-frow"><span class="iv-fl2">Week starts</span>' + seg('p-wk', prefs.wk, [[0, 'Sunday'], [1, 'Monday']]) + '</div>';
    h += '<p class="iv-help">Your routines and workout log follow you to your other devices when Sync is on. These settings stay on this device.</p>';
    return h + '</div>';
  }

  // ---- builder ----
  function groupSecs(g) { return Model.expand({ blocks: [g] }).total / 1000; }
  // The ×N badge already shows the rounds; the meta line says what each round holds and how sets work.
  function groupMeta(g) {
    var p = [g.s > 1 ? g.s + ' sets' : plural(g.items.length, 'interval') + (g.r > 1 ? ' a round' : '')];
    if (g.s > 1 && g.sr) p.push(Model.fmtShort(g.sr) + ' between sets');
    if (g.skip) p.push('no final rest');
    return p.join(' · ');
  }
  function rowHtml(b, p, open) {
    var ps = pathStr(p);
    var h = '<div class="iv-item k-' + b.k + (open ? ' open' : '') + '" data-p="' + ps + '">' +
      '<div class="iv-row">' +
      '<button type="button" class="iv-grip" data-drag="' + ps + '" title="Drag to reorder (or ↑ ↓)" aria-label="Move ' + esc(Model.label(b)) + ' — arrow keys move it">' + IC.grip + '</button>' +
      '<button type="button" class="iv-rmain" data-act="e-open" data-p="' + ps + '" aria-expanded="' + !!open + '">' +
        '<i class="iv-dot"></i><span class="iv-rk">' + esc(KIND_SHORT[b.k]) + '</span>' +
        '<span class="iv-rn' + (b.n ? '' : ' none') + '" data-l="n">' + esc(b.n || (b.note ? b.note : '')) + '</span>' +
        '<span class="iv-rdur" data-l="d">' + Model.fmtClock(b.d) + '</span></button></div>';
    if (open) {
      h += '<div class="iv-ed">' +
        '<div class="iv-seg kinds" role="group" aria-label="Phase">' + Model.KINDS.map(function (k) {
          return '<button type="button" class="k-' + k + '" data-act="e-kind" data-v="' + k + '" aria-pressed="' + (b.k === k) + '"><i class="iv-dot"></i>' + esc(kindLabel(k)) + '</button>';
        }).join('') + '</div>' +
        '<label class="iv-f"><span class="iv-lbl">Exercise</span><input class="iv-in" data-f="n" maxlength="' + Model.NAME_MAX + '" value="' + esc(b.n) + '" placeholder="Optional — e.g. Squats" autocomplete="off"></label>' +
        '<div class="iv-f"><span class="iv-lbl">Time</span><div class="iv-dur">' +
          '<button type="button" class="iv-step" data-act="e-dur" data-v="-5" aria-label="5 seconds less">−</button>' +
          '<input class="iv-in num" data-f="d" inputmode="numeric" value="' + Model.fmtClock(b.d) + '" aria-label="Duration (m:ss)" autocomplete="off">' +
          '<button type="button" class="iv-step" data-act="e-dur" data-v="5" aria-label="5 seconds more">＋</button></div></div>' +
        '<div class="iv-chips">' + DUR_CHIPS.map(function (s) { return '<button type="button" data-act="e-durset" data-v="' + s + '" aria-pressed="' + (b.d === s) + '">' + Model.fmtShort(s) + '</button>'; }).join('') + '</div>' +
        '<label class="iv-f"><span class="iv-lbl">Note</span><input class="iv-in" data-f="note" maxlength="' + Model.NOTE_MAX + '" value="' + esc(b.note) + '" placeholder="Optional cue — shown while it runs" autocomplete="off"></label>' +
        '<div class="iv-eacts">' +
          '<button type="button" class="iv-ibtn" data-act="e-move" data-v="-1" title="Move up" aria-label="Move up">' + IC.up + '</button>' +
          '<button type="button" class="iv-ibtn" data-act="e-move" data-v="1" title="Move down" aria-label="Move down">' + IC.down + '</button>' +
          '<span class="iv-sp"></span>' +
          '<button type="button" class="iv-btn sm ghost" data-act="e-dup">' + IC.copy + 'Duplicate</button>' +
          '<button type="button" class="iv-btn sm ghost danger" data-act="e-del">' + IC.trash + 'Delete</button></div>' +
        '</div>';
    }
    return h + '</div>';
  }
  function groupHtml(g, gi, openPs) {
    var ps = String(gi), open = openPs === ps;
    var h = '<div class="iv-grp' + (open ? ' open' : '') + '" data-p="' + ps + '">' +
      '<div class="iv-row ghead">' +
      '<button type="button" class="iv-grip" data-drag="' + ps + '" title="Drag to reorder (or ↑ ↓)" aria-label="Move this repeat group — arrow keys move it">' + IC.grip + '</button>' +
      '<button type="button" class="iv-rmain" data-act="e-open" data-p="' + ps + '" aria-expanded="' + open + '">' +
        '<span class="iv-gk">' + IC.repeat + '<b>×' + g.r + '</b></span><span class="iv-rn" data-l="g">' + esc(groupMeta(g)) + '</span>' +
        '<span class="iv-rdur" data-l="gd">' + Model.fmtClock(groupSecs(g)) + '</span></button></div>';
    if (open) {
      h += '<div class="iv-ed grp">' +
        '<div class="iv-nums">' + numField('Rounds', 'r', g.r) + numField('Sets', 's', g.s) + '</div>' +
        (g.s > 1 ? '<div class="iv-f"><span class="iv-lbl">Rest between sets</span><div class="iv-dur">' +
          '<button type="button" class="iv-step" data-act="e-sr" data-v="-15" aria-label="15 seconds less">−</button>' +
          '<input class="iv-in num" data-g="sr" inputmode="numeric" value="' + Model.fmtClock(g.sr) + '" aria-label="Rest between sets (m:ss)" autocomplete="off">' +
          '<button type="button" class="iv-step" data-act="e-sr" data-v="15" aria-label="15 seconds more">＋</button></div></div>' : '') +
        '<label class="iv-tog"><span class="iv-tx"><span class="iv-name">Skip the last rest</span><span class="iv-meta">End the final round on its last effort</span></span>' +
          '<input type="checkbox" data-g="skip"' + (g.skip ? ' checked' : '') + '><i aria-hidden="true"></i></label>' +
        '<div class="iv-eacts">' +
          '<button type="button" class="iv-ibtn" data-act="e-move" data-v="-1" title="Move up" aria-label="Move up">' + IC.up + '</button>' +
          '<button type="button" class="iv-ibtn" data-act="e-move" data-v="1" title="Move down" aria-label="Move down">' + IC.down + '</button>' +
          '<span class="iv-sp"></span>' +
          '<button type="button" class="iv-btn sm ghost" data-act="e-ungroup" title="Keep the intervals, drop the repeats">' + IC.ungroup + 'Ungroup</button>' +
          '<button type="button" class="iv-btn sm ghost" data-act="e-dup">' + IC.copy + 'Duplicate</button>' +
          '<button type="button" class="iv-btn sm ghost danger" data-act="e-del">' + IC.trash + 'Delete</button></div>' +
        '</div>';
    }
    h += '<div class="iv-gitems">';
    g.items.forEach(function (b, ci) { var p = [gi, ci]; h += rowHtml(b, p, openPs === pathStr(p)); });
    if (!g.items.length) h += '<div class="iv-gempty">Empty — drag intervals here</div>';
    h += '</div><button type="button" class="iv-gadd" data-act="e-addin" data-p="' + ps + '">＋ Interval</button></div>';
    return h;
  }
  function numField(lbl, key, v) {
    return '<div class="iv-f"><span class="iv-lbl">' + lbl + '</span><div class="iv-dur">' +
      '<button type="button" class="iv-step" data-act="e-num" data-k="' + key + '" data-v="-1" aria-label="One fewer">−</button>' +
      '<input class="iv-in num sm" data-g="' + key + '" inputmode="numeric" value="' + v + '" aria-label="' + lbl + '" autocomplete="off">' +
      '<button type="button" class="iv-step" data-act="e-num" data-k="' + key + '" data-v="1" aria-label="One more">＋</button></div></div>';
  }
  function totalsHtml() {
    var tl = Model.expand(P.ed.r), ps = Model.phaseSums(tl), n = tl.steps.length;
    return '<div class="iv-reads">' + readout('Total', Model.fmtClock(tl.total / 1000)) + readout('Intervals', n) + readout('Work', ps.work ? Model.fmtClock(ps.work) : '–') +
      readout('Rest', ps.rest + ps.set ? Model.fmtClock(ps.rest + ps.set) : '–') + '</div>' + segBar(tl, 'mini') +
      (tl.cut ? '<div class="iv-warn">Long routine — only the first ' + Model.MAX_STEPS + ' intervals will run.</div>' : '');
  }
  function editHtml() {
    var ed = P.ed, r = ed.r, bi = ed.builtin;
    var h = '<div class="iv-ebar"><button type="button" class="iv-ibtn" data-act="e-back" aria-label="Back">' + IC.back + '</button>' +
      '<span class="iv-etitle">' + (ed.src ? (bi ? 'Built-in routine' : 'Edit routine') : 'New routine') + '</span>' +
      '<button type="button" class="iv-btn sm primary" data-act="e-save">' + (bi ? 'Save copy' : 'Save') + '</button></div><div class="iv-pad">';
    if (bi) h += '<div class="iv-banner">Built-in routines stay as they are — your changes are saved as your own copy.</div>';
    h += '<div class="iv-namerow"><input class="iv-in big" data-e="name" maxlength="' + Model.NAME_MAX + '" value="' + esc(r.name) + '" placeholder="Routine name" aria-label="Routine name" autocomplete="off"></div>';
    h += '<div class="iv-icons" role="group" aria-label="Icon">' + Model.ICONS.map(function (ic) {
      return '<button type="button" data-act="e-icon" data-v="' + esc(ic) + '" aria-pressed="' + (r.icon === ic) + '">' + esc(ic) + '</button>';
    }).join('') + '</div>';
    h += '<div class="iv-etot">' + totalsHtml() + '</div>';
    h += '<div class="iv-blist">';
    r.blocks.forEach(function (b, i) { h += b.t === 'g' ? groupHtml(b, i, ed.open) : rowHtml(b, [i], ed.open === String(i)); });
    if (!r.blocks.length) h += '<div class="iv-none">No intervals yet — add some below.</div>';
    h += '<div class="iv-drop" aria-hidden="true"></div></div>';
    h += '<div class="iv-adds"><span class="iv-lbl">Add</span>' +
      Model.KINDS.map(function (k) { return '<button type="button" class="iv-add k-' + k + '" data-act="e-add" data-v="' + k + '"><i class="iv-dot"></i>' + esc(kindLabel(k)) + '</button>'; }).join('') +
      '<button type="button" class="iv-add grp" data-act="e-add" data-v="g">' + IC.repeat + 'Repeat group</button></div>';
    h += '<div class="iv-efoot">' +
      '<button type="button" class="iv-btn primary" data-act="e-start">' + IC.play + 'Start</button>' +
      (ed.src && !bi ? '<button type="button" class="iv-btn ghost" data-act="e-copy">' + IC.copy + 'Duplicate</button>' +
        '<button type="button" class="iv-btn ghost danger" data-act="e-delr">' + IC.trash + 'Delete</button>' : '') + '</div>';
    return h + '</div>';
  }
  function refreshTotals() {
    var el = P && P.main.querySelector('.iv-etot');
    if (el) el.innerHTML = totalsHtml();
  }
  function syncGroupHead(gi) {
    var g = P.ed.r.blocks[gi], gel = P.main.querySelector('.iv-grp[data-p="' + gi + '"]');
    if (!g || g.t !== 'g' || !gel) return;
    var x;
    if ((x = gel.querySelector(':scope > .ghead [data-l="g"]'))) x.textContent = groupMeta(g);
    if ((x = gel.querySelector(':scope > .ghead [data-l="gd"]'))) x.textContent = Model.fmtClock(groupSecs(g));
    if ((x = gel.querySelector(':scope > .ghead .iv-gk b'))) x.textContent = '×' + g.r;
  }
  // Bring the open block's row, editor fields and totals up to date without a re-render (keeps the focus).
  function syncOpen() {
    var ed = P.ed, bl = edBlock();
    if (!bl) return;
    ed.dirty = true;
    var p = parsePath(ed.open), act = document.activeElement, x;
    if (bl.t === 'g') {
      var gel = P.main.querySelector('.iv-grp[data-p="' + p[0] + '"]');
      syncGroupHead(p[0]);
      if (gel) {
        ['r', 's'].forEach(function (k) { var i = gel.querySelector(':scope > .iv-ed [data-g="' + k + '"]'); if (i && i !== act) i.value = bl[k]; });
        if ((x = gel.querySelector(':scope > .iv-ed [data-g="sr"]')) && x !== act) x.value = Model.fmtClock(bl.sr);
      }
    } else {
      var it = P.main.querySelector('.iv-item[data-p="' + ed.open + '"]');
      if (it) {
        if ((x = it.querySelector(':scope > .iv-row [data-l="d"]'))) x.textContent = Model.fmtClock(bl.d);
        if ((x = it.querySelector(':scope > .iv-ed [data-f="d"]')) && x !== act) x.value = Model.fmtClock(bl.d);
        [].forEach.call(it.querySelectorAll(':scope > .iv-ed .iv-chips button'), function (c) { c.setAttribute('aria-pressed', String(+c.getAttribute('data-v') === bl.d)); });
      }
      if (p.length === 2) syncGroupHead(p[0]);
    }
    refreshTotals();
  }

  function render() {
    if (!P) return;
    disarm();
    var v = P.view, h;
    if ((v === 'run' || v === 'done') && !R) v = P.view = 'list';
    if (v === 'done' && !R.entry) v = P.view = 'run';
    if (v === 'run' && R && R.entry) v = P.view = 'done';
    if (v === 'edit' && !P.ed) v = P.view = 'list';
    if (v === 'list') h = listHtml();
    else if (v === 'hist') h = histHtml();
    else if (v === 'run') h = runHtml();
    else if (v === 'done') h = doneHtml();
    else if (v === 'set') h = setHtml();
    else h = editHtml();
    var keepScroll = P.shown === v + (v === 'edit' ? P.ed.key : '') ? P.main.scrollTop : 0;
    P.main.className = 'iv-main v-' + v;
    P.main.innerHTML = h;
    P.main.scrollTop = keepScroll;
    P.shown = v + (v === 'edit' ? P.ed.key : '');
    var gear = P.el.querySelector('[data-act="settings"]');
    if (gear) gear.classList.toggle('on', v === 'set');
    if (v === 'run') { bindRun(); loops(); }
    else if (R) { R.dom = null; loops(); }
  }

  // =====================================================================================
  // Builder actions
  // =====================================================================================
  function openEditor(id) {
    var r = id ? findRoutine(id) : null;
    if (id && !r) return;
    var draft = r ? Model.cloneRoutine(r) : Model.normRoutine({ id: newId('r'), name: '', icon: '🔥', blocks: [] }, nowS());
    draft.blocks = Model.cloneBlocks(draft.blocks);
    P.ed = { r: draft, src: r ? r.id : null, builtin: !!(r && Model.isBuiltin(r.id)), open: null, dirty: false, key: newId('k') };
    P.back = P.view === 'hist' ? 'hist' : 'list';
    P.view = 'edit';
    render();
  }
  function edBlock() { return P.ed && P.ed.open != null ? Model.getAt(P.ed.r.blocks, parsePath(P.ed.open)) : null; }
  function touched() { P.ed.dirty = true; refreshTotals(); }
  function addBlock(kind) {
    var bs = P.ed.r.blocks;
    if (bs.length >= Model.MAX_BLOCKS) { toast('That’s the most blocks a routine can hold', 'error'); return; }
    var defs = { warm: [120, ''], work: [30, ''], rest: [15, ''], cool: [120, ''] };
    if (kind === 'g') bs.push(Model.normGroup({ r: 8, items: [{ k: 'work', d: 20 }, { k: 'rest', d: 10 }] }));
    else bs.push(Model.normInterval({ k: kind, d: defs[kind][0] }));
    P.ed.open = String(bs.length - 1);
    P.ed.dirty = true;
    render();
    scrollToOpen();
  }
  function addInto(gi) {
    var g = P.ed.r.blocks[gi];
    if (!g || g.t !== 'g') return;
    if (g.items.length >= Model.MAX_ITEMS) { toast('That’s the most intervals a group can hold', 'error'); return; }
    var lastK = g.items.length ? g.items[g.items.length - 1].k : 'rest';
    g.items.push(Model.normInterval({ k: lastK === 'work' ? 'rest' : 'work', d: lastK === 'work' ? 10 : 20 }));
    P.ed.open = gi + '.' + (g.items.length - 1);
    P.ed.dirty = true;
    render();
    scrollToOpen();
  }
  function scrollToOpen() {
    var el = P.main.querySelector('.iv-item.open, .iv-grp.open');
    if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }
  function moveOpen(dir) {
    var p = parsePath(P.ed.open), np = Model.moveStep(P.ed.r.blocks, p, dir);
    if (!np) return;
    P.ed.open = pathStr(np);
    P.ed.dirty = true;
    render();
    scrollToOpen();
  }
  function dupOpen() {
    var p = parsePath(P.ed.open), b = Model.getAt(P.ed.r.blocks, p);
    if (!b) return;
    var list = p.length === 1 ? P.ed.r.blocks : P.ed.r.blocks[p[0]].items;
    if (list.length >= (p.length === 1 ? Model.MAX_BLOCKS : Model.MAX_ITEMS)) { toast('No room for another', 'error'); return; }
    list.splice(p[p.length - 1] + 1, 0, Model.cloneBlocks([b])[0]);
    p[p.length - 1]++;
    P.ed.open = pathStr(p);
    P.ed.dirty = true;
    render();
  }
  function delOpen() {
    var p = parsePath(P.ed.open);
    Model.removeAt(P.ed.r.blocks, p);
    P.ed.open = null;
    P.ed.dirty = true;
    render();
  }
  function ungroupOpen() {
    var p = parsePath(P.ed.open), g = Model.getAt(P.ed.r.blocks, p);
    if (!g || g.t !== 'g') return;
    if (P.ed.r.blocks.length - 1 + g.items.length > Model.MAX_BLOCKS) { toast('Too many blocks to ungroup', 'error'); return; }
    Array.prototype.splice.apply(P.ed.r.blocks, [p[0], 1].concat(g.items));
    P.ed.open = null;
    P.ed.dirty = true;
    render();
  }
  function validDraft() {
    var r = P.ed.r;
    r.name = Model.cleanText(r.name, Model.NAME_MAX);
    if (!Model.normBlocks(Model.serRoutine(r).blocks).length) { toast('Add at least one interval', 'error'); return false; }
    return true;
  }
  // Save the draft → the saved routine (or null).
  function saveDraft() {
    if (!validDraft()) return null;
    var ed = P.ed, r = Model.cloneRoutine(ed.r);
    if ((ed.builtin || !ed.src) && state.routines.length >= Model.MAX_ROUTINES) { toast('You have the most routines there’s room for — delete one first', 'error', 2600); return null; }
    if (ed.builtin) r.id = newId('r');
    if (!r.name) r.name = ed.builtin ? findRoutine(ed.src).name + ' (copy)' : 'My routine';
    else if (ed.builtin && r.name === findRoutine(ed.src).name) r.name += ' (copy)';
    var saved = Model.putRoutine(state, r, nowS());
    if (!saved) { toast('Couldn’t save that routine', 'error'); return null; }
    persist();
    return saved;
  }
  function leaveEditor() {
    var back = P.back || 'list';
    P.ed = null;
    P.view = back;
    render();
  }

  // ---- drag to reorder (grips capture the pointer) ----
  function dragSlots(isGroup) {
    var list = P.main.querySelector('.iv-blist'), lr = list.getBoundingClientRect(), slots = [];
    var kids = [].slice.call(list.children).filter(function (el) { return el.hasAttribute('data-p'); });
    function y(el, edge) { var r = el.getBoundingClientRect(); return (edge ? r.bottom : r.top) - lr.top; }
    kids.forEach(function (el, i) {
      slots.push({ g: -1, i: i, y: y(el) - 2, x: 0 });
      if (isGroup || !el.classList.contains('iv-grp')) return;
      var items = [].slice.call(el.querySelectorAll(':scope > .iv-gitems > .iv-item'));
      items.forEach(function (it, c) { slots.push({ g: i, i: c, y: y(it), x: 1 }); });
      slots.push({ g: i, i: items.length, y: y(el.querySelector(':scope > .iv-gadd')), x: 1 });
    });
    if (kids.length) slots.push({ g: -1, i: kids.length, y: y(kids[kids.length - 1], true) + 2, x: 0 });
    return slots;
  }
  function onPointerDown(e) {
    if (!P) return;
    var g = e.target && e.target.closest ? e.target.closest('[data-drag]') : null;
    if (!g || P.view !== 'edit' || P.drag || (e.button && e.button !== 0)) return;
    var path = parsePath(g.getAttribute('data-drag')), blk = Model.getAt(P.ed.r.blocks, path);
    if (!blk) return;
    e.preventDefault();
    var el = g.closest('[data-p]'), top0 = el.getBoundingClientRect().top;
    P.el.classList.add('iv-dragging');       // folds open editors away
    var slots = dragSlots(blk.t === 'g'), shift = top0 - el.getBoundingClientRect().top;
    P.drag = { g: g, el: el, path: path, slots: slots, y0: e.clientY - shift, s0: P.main.scrollTop, pid: e.pointerId, slot: null, moved: false };
    if (shift) el.style.transform = 'translateY(' + shift + 'px)';
    try { g.setPointerCapture(e.pointerId); } catch (x) {}
    el.classList.add('lift');
    g.addEventListener('pointermove', onDragMove);
    g.addEventListener('pointerup', onDragEnd);
    g.addEventListener('pointercancel', onDragEnd);
    try { Cade.haptic(8); } catch (x) {}
  }
  function onDragMove(e) {
    var d = P && P.drag;
    if (!d || e.pointerId !== d.pid) return;
    e.preventDefault();
    var mr = P.main.getBoundingClientRect();
    if (e.clientY < mr.top + 32) P.main.scrollTop -= 10;
    else if (e.clientY > mr.bottom - 32) P.main.scrollTop += 10;
    var dy = e.clientY - d.y0 + (P.main.scrollTop - d.s0);
    if (Math.abs(e.clientY - d.y0) > 4 || d.moved) d.moved = true;
    d.el.style.transform = 'translateY(' + dy + 'px)';
    var list = P.main.querySelector('.iv-blist'), ly = e.clientY - list.getBoundingClientRect().top, best = null;
    d.slots.forEach(function (s) { if (!best || Math.abs(s.y - ly) < Math.abs(best.y - ly)) best = s; });
    var drop = list.querySelector('.iv-drop');
    if (best && best !== d.slot) {
      d.slot = best;
      drop.style.top = best.y + 'px';
      drop.classList.toggle('in', !!best.x);
      drop.classList.add('on');
    }
  }
  function endDrag() {
    var d = P && P.drag;
    if (!d) return null;
    P.drag = null;
    d.g.removeEventListener('pointermove', onDragMove);
    d.g.removeEventListener('pointerup', onDragEnd);
    d.g.removeEventListener('pointercancel', onDragEnd);
    try { d.g.releasePointerCapture(d.pid); } catch (x) {}
    P.el.classList.remove('iv-dragging');
    return d;
  }
  function onDragEnd(e) {
    var d = endDrag();
    if (!d) return;
    if (e.type === 'pointerup' && d.moved && d.slot) {
      var openB = edBlock();
      var np = Model.moveTo(P.ed.r.blocks, d.path, d.slot.g, d.slot.i);
      if (np) {
        if (openB) P.ed.open = locate(openB);
        P.ed.dirty = true;
      } else if (d.slot.g >= 0) toast('Groups can’t go inside groups', 'info');
    } else if (e.type === 'pointerup' && !d.moved) {
      // a tap on the grip opens the row
      var ps = pathStr(d.path);
      P.ed.open = P.ed.open === ps ? null : ps;
    }
    render();
  }
  function locate(b) {
    var bs = P.ed.r.blocks;
    for (var i = 0; i < bs.length; i++) {
      if (bs[i] === b) return String(i);
      if (bs[i].t === 'g') for (var c = 0; c < bs[i].items.length; c++) if (bs[i].items[c] === b) return i + '.' + c;
    }
    return null;
  }

  // =====================================================================================
  // Events
  // =====================================================================================
  // Two taps confirm a destructive action: the first arms the button for 3 s.
  function arm(key, btn, label, fn) {
    if (P.armed && P.armed.key === key) { disarm(); fn(); return; }
    disarm();
    P.armed = { key: key, btn: btn, html: btn.innerHTML, t: setTimeout(disarm, 3000) };
    btn.classList.add('armed');
    btn.textContent = label;
  }
  function disarm() {
    if (!P || !P.armed) return;
    var a = P.armed;
    P.armed = null;
    clearTimeout(a.t);
    if (a.btn && a.btn.isConnected) { a.btn.classList.remove('armed'); a.btn.innerHTML = a.html; }
  }
  function onClick(e) {
    if (!P) return;
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !P.el.contains(b) || b.disabled) return;
    var act = b.getAttribute('data-act'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id'), ed = P.ed, bl, en;
    if (P.armed && P.armed.btn !== b) disarm();
    switch (act) {
      case 'tab': P.view = v === 'hist' ? 'hist' : 'list'; prefs.tab = P.view; savePrefs(); render(); break;
      case 'settings': if (P.view === 'set') P.view = P.setBack || 'list'; else { P.setBack = P.view; P.view = 'set'; } render(); break;
      case 'fs': setFs(!P.fs); break;
      case 'new': openEditor(null); break;
      case 'edit': openEditor(id); break;
      case 'start': startRoutine(id); break;
      case 'r-show': showRun(); break;
      case 'r-list': P.view = 'list'; render(); break;
      case 'r-toggle': togglePause(); break;
      case 'r-skip': moveStep(1); break;
      case 'r-back': moveStep(-1); break;
      case 'r-end': arm('end', b, 'End workout?', endWorkout); break;
      case 'r-sound': prefs.sound = prefs.sound ? 0 : 2; savePrefs(); if (prefs.sound) ensureAudio(); else cancelTones(); if (R) R.sched = Model.posAt(R.tl, R.run, Date.now()); paint(true); toast(prefs.sound ? 'Beeps on' : 'Beeps off', 'info', 1000); break;
      case 'r-voice': prefs.voice = !prefs.voice; savePrefs(); if (!prefs.voice) hush(); paint(true); toast(prefs.voice ? 'Spoken cues on' : 'Spoken cues off', 'info', 1000); break;
      case 'd-ins': if (R && R.entry) insertSummary(R.entry); break;
      case 'd-again': if (R) { var rid = R.rid; R = null; if (findRoutine(rid)) startRoutine(rid); else { P.view = 'list'; render(); toast('That routine is gone'); } } break;
      case 'd-close': R = null; P.view = 'list'; render(); break;
      case 'cal':
        P.cal.m += +v;
        if (P.cal.m < 0) { P.cal.m = 11; P.cal.y--; } else if (P.cal.m > 11) { P.cal.m = 0; P.cal.y++; }
        render(); break;
      case 'day': P.cal.sel = P.cal.sel === b.getAttribute('data-k') ? '' : b.getAttribute('data-k'); render(); break;
      case 'h-ins': en = state.log.filter(function (x) { return x.id === id; })[0]; if (en) insertSummary(en); break;
      case 'h-del': arm('del' + id, b, 'Delete?', function () { if (Model.removeEntry(state, id, nowS())) { persist(); toast('Workout deleted'); } render(); }); break;
      // settings
      case 'set-back': P.view = P.setBack || 'list'; render(); break;
      case 'p-sound': prefs.sound = +v; savePrefs(); if (prefs.sound) { ensureAudio(); var t0 = A.ac ? A.ac.currentTime + 0.05 : 0; tone(988, 0.3, t0, VOL[prefs.sound], 'triangle'); } else cancelTones(); render(); break;
      case 'p-rate': prefs.rate = +v; savePrefs(); render(); break;
      case 'p-lead': prefs.lead = +v; savePrefs(); render(); break;
      case 'p-wk': prefs.wk = +v; savePrefs(); render(); break;
      case 'p-test': say('Next up: Push-ups'); break;
      // builder
      case 'e-back':
        if (ed && ed.dirty) arm('leave', b, 'Discard changes?', leaveEditor);
        else leaveEditor();
        break;
      case 'e-save': if (saveDraft()) { toast('Saved', 'success', 1200); leaveEditor(); } break;
      case 'e-start':
        if (!ed.dirty && ed.src) { var sid = ed.src; P.ed = null; startRoutine(sid); }
        else { var sv = saveDraft(); if (sv) { P.ed = null; startRoutine(sv.id); } }
        break;
      case 'e-copy':
        if (ed.dirty && !saveDraft()) break;
        var cp = Model.cloneRoutine(ed.r); cp.id = newId('r'); cp.name = Model.cleanText(ed.r.name + ' (copy)', Model.NAME_MAX);
        var nr = Model.putRoutine(state, cp, nowS());
        if (!nr) { toast('You have the most routines there’s room for', 'error'); break; }
        persist(); toast('Duplicated', 'success', 1200); openEditor(nr.id); break;
      case 'e-delr': arm('delr', b, 'Delete routine?', function () { Model.removeRoutine(state, ed.src, nowS()); persist(); toast('Routine deleted'); leaveEditor(); }); break;
      case 'e-icon': ed.r.icon = v; ed.dirty = true; [].forEach.call(P.main.querySelectorAll('.iv-icons button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); }); break;
      case 'e-open': var p = b.getAttribute('data-p'); ed.open = ed.open === p ? null : p; render(); break;
      case 'e-add': addBlock(v); break;
      case 'e-addin': addInto(+b.getAttribute('data-p')); break;
      case 'e-kind': if ((bl = edBlock()) && bl.t !== 'g') { bl.k = v; ed.dirty = true; render(); } break;
      case 'e-dur':
        if ((bl = edBlock()) && bl.t !== 'g') {
          var nd = bl.d + +v;
          if (bl.d % 5) nd = (+v > 0 ? Math.ceil : Math.floor)(bl.d / 5) * 5;   // snap to the 5 s grid first
          bl.d = Math.max(1, Math.min(Model.MAX_D, nd || 1));
          syncOpen();
        }
        break;
      case 'e-durset': if ((bl = edBlock()) && bl.t !== 'g') { bl.d = +v; syncOpen(); } break;
      case 'e-sr': if ((bl = edBlock()) && bl.t === 'g') { bl.sr = Math.max(0, Math.min(Model.MAX_D, bl.sr + +v)); syncOpen(); } break;
      case 'e-num':
        if ((bl = edBlock()) && bl.t === 'g') {
          var key = b.getAttribute('data-k'), max = key === 'r' ? Model.MAX_ROUNDS : Model.MAX_SETS, was = bl.s;
          bl[key] = Math.max(1, Math.min(max, bl[key] + +v));
          if (key === 's' && was === 1 && bl.s === 2 && !bl.sr) bl.sr = 60;
          if (key === 's' && (was > 1) !== (bl.s > 1)) { ed.dirty = true; render(); } else syncOpen();
        }
        break;
      case 'e-move': moveOpen(+v); break;
      case 'e-dup': dupOpen(); break;
      case 'e-del': arm('del-b', b, 'Delete?', delOpen); break;
      case 'e-ungroup': ungroupOpen(); break;
    }
  }
  function onInput(e) {
    var t = e.target, ed = P && P.ed, bl, f;
    if (!P) return;
    if (ed && t.getAttribute('data-e') === 'name') { ed.r.name = t.value; ed.dirty = true; return; }
    if (ed && (f = t.getAttribute('data-f')) && (bl = edBlock()) && bl.t !== 'g') {
      var row = P.main.querySelector('.iv-item[data-p="' + ed.open + '"] > .iv-row');
      if (f === 'n' || f === 'note') {
        bl[f] = t.value;
        var ln = row && row.querySelector('[data-l="n"]');
        if (ln) { ln.textContent = Model.cleanText(bl.n || bl.note, 60); ln.classList.toggle('none', !Model.cleanText(bl.n, 60)); }
        ed.dirty = true;
      } else if (f === 'd') {
        var s = Model.parseDur(t.value);
        if (s >= 1) { bl.d = s; syncOpen(); }
      }
      return;
    }
  }
  function onChange(e) {
    var t = e.target, ed = P && P.ed, bl, k;
    if (!P) return;
    if ((k = t.getAttribute('data-pref'))) {
      prefs[k] = !!t.checked; savePrefs();
      if (k === 'voice' && !prefs.voice) hush();
      if (k === 'wake') wakeCheck();
      if (P.view === 'set') render();
      return;
    }
    if (t.getAttribute('data-pref-sel') === 'voiceName') { prefs.voiceName = t.value; savePrefs(); say('Halfway'); return; }
    if (ed && t.getAttribute('data-f') === 'd' && (bl = edBlock()) && bl.t !== 'g') {
      var s = Model.parseDur(t.value);
      if (!(s >= 1)) toast('Type a time like 0:45, 1:30, 90s or 2m', 'error', 2200);
      else bl.d = s;
      t.value = Model.fmtClock(bl.d);
      syncOpen();
      return;
    }
    if (ed && (k = t.getAttribute('data-g')) && (bl = edBlock()) && bl.t === 'g') {
      var was = bl.s;
      if (k === 'skip') bl.skip = !!t.checked;
      else if (k === 'sr') { var sr = Model.parseDur(t.value); if (sr >= 0) bl.sr = sr; else if (!/\S/.test(t.value)) bl.sr = 0; t.value = Model.fmtClock(bl.sr); }
      else { var n = parseInt(t.value, 10); if (n >= 1) bl[k] = Math.min(k === 'r' ? Model.MAX_ROUNDS : Model.MAX_SETS, n); t.value = bl[k]; }
      if (k === 's' && was === 1 && bl.s > 1 && !bl.sr) bl.sr = 60;
      if (k === 's' && (was > 1) !== (bl.s > 1)) { ed.dirty = true; render(); } else syncOpen();
      return;
    }
    if (ed && t.getAttribute('data-f')) { touched(); }
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t.tagName, k = e.key;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();
      if (k === 'Enter' && tag === 'INPUT' && !e.isComposing && t.type !== 'checkbox') { e.preventDefault(); t.blur(); }
      else if (k === 'Escape') { e.preventDefault(); t.blur(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // grips: arrow keys move the block
    if (t.hasAttribute && t.hasAttribute('data-drag') && (k === 'ArrowUp' || k === 'ArrowDown') && P.view === 'edit') {
      e.preventDefault(); e.stopPropagation();
      var ps = t.getAttribute('data-drag'), openB = edBlock();
      var np = Model.moveStep(P.ed.r.blocks, parsePath(ps), k === 'ArrowUp' ? -1 : 1);
      if (np) {
        if (openB) P.ed.open = locate(openB);
        P.ed.dirty = true;
        render();
        var g = P.main.querySelector('[data-drag="' + pathStr(np) + '"]');
        if (g) g.focus();
      }
      return;
    }
    if (P.view === 'run') {
      if (tag === 'BUTTON' && (k === ' ' || k === 'Enter')) return;    // the button's own click
      var hit = true;
      if (k === ' ' || k === 'Spacebar' || k === 'k' || k === 'K') togglePause();
      else if (k === 'ArrowRight' || k === 'n' || k === 'N') moveStep(1);
      else if (k === 'ArrowLeft' || k === 'p' || k === 'P') moveStep(-1);
      else if (k === 'f' || k === 'F') setFs(!P.fs);
      else if (k === 'm' || k === 'M') { var sb = P.main.querySelector('[data-act="r-sound"]'); if (sb) sb.click(); }
      else if ((k === 'v' || k === 'V') && speechOk()) { var vb = P.main.querySelector('[data-act="r-voice"]'); if (vb) vb.click(); }
      else hit = false;
      if (hit) { e.preventDefault(); e.stopPropagation(); return; }
    }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.armed) { disarm(); return; }
      if (P.fs && (P.view === 'run' || P.view === 'done')) { setFs(false); return; }
      if (P.view === 'edit') {
        if (P.ed.open != null) { P.ed.open = null; render(); return; }
        var bk = P.main.querySelector('[data-act="e-back"]');
        if (bk) bk.click();
        return;
      }
      if (P.view === 'set') { P.view = P.setBack || 'list'; render(); return; }
      if (P.view === 'done') { R = null; P.view = 'list'; render(); return; }
      close();
    }
  }
  function onCardKey(e) {
    var c = e.target;
    if (c.classList && c.classList.contains('iv-card') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openEditor(c.getAttribute('data-id')); }
  }

  // ---- visibility, minimize ----
  function onVis() {
    if (!P) return;
    if (!R || R.entry) return;
    if (document.hidden) { saveRun(); loops(); return; }
    pump();                 // catch up at once
    if (R && !R.entry) { paint(true); loops(); }
  }
  function onMinimize() {
    if (!P) return;
    if (P.drag) { endDrag(); render(); }
    disarm();
    if (R) { R.chip = ''; loops(); chipUpdate(); }
  }
  function onRestore() { if (R && !R.entry) { paint(true); loops(); } }
  function onPageHide() { saveRun(); }
  function onVoices() { var a = document.activeElement; if (P && P.view === 'set' && !(a && a.tagName === 'SELECT' && P.el.contains(a))) render(); }

  // ---- open / close ------------------------------------------------------------------------------
  function cleanup() {
    if (!P) return;
    endDrag();
    disarm();
    if (R && !R.entry) {
      if (R.run.status === 'running') { Model.pause(R.tl, R.run, Date.now()); if (R.run.status === 'done') finish(true); else toast('Workout paused — reopen Interval Trainer to resume', 'info', 2600); }
      if (R && !R.entry) saveRun();
    }
    if (R) { stopLoops(); clearTimeout(R.flashT); }
    R = null;
    cancelTones(); hush(); closeAudio();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onPageHide);
    if (speechOk()) { try { window.speechSynthesis.removeEventListener('voiceschanged', onVoices); } catch (e) {} }
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function open() {
    Cade.closeAllMenus();
    if (document.getElementById(PANEL_ID)) { close(); return; }
    if (!state) load();
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="iv-main" tabindex="-1"></div>');
    var tools = document.createElement('div');
    tools.className = 'iv-tools';
    tools.innerHTML = '<button type="button" class="iv-hbtn" data-act="fs" title="Full screen (F)" aria-label="Full screen">' + IC.fs + '</button>' +
      '<button type="button" class="iv-hbtn" data-act="settings" title="Settings" aria-label="Settings">' + IC.gear + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-sharebtn') || el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = chipLabel;
    P = { el: el, main: el.querySelector('.iv-main'), view: prefs.tab, shown: '', ed: null, cal: null, fs: false, drag: null, armed: null, back: 'list', setBack: 'list' };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('keydown', onCardKey);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    if (speechOk()) { try { window.speechSynthesis.addEventListener('voiceschanged', onVoices); } catch (e) {} }
    // an unfinished workout from before (closed panel, reload, a killed tab)
    var s = loadRun();
    if (s) {
      R = s.R;
      var rr = findRoutine(R.rid);
      R.name = rr ? rr.name : R.routine.name;
      var now = Date.now();
      if (R.run.status === 'running' && Model.update(R.tl, R.run, now)) { finish(true); P.view = 'done'; }
      else if (R.run.status === 'paused' && now - s.saved > STALE_MS) {
        Model.stop(R.tl, R.run, s.saved);
        finish(true);
        R = null;
        toast('Logged an unfinished workout from earlier', 'info', 2600);
      } else {
        var pos = Model.posAt(R.tl, R.run, now);
        R.fired = R.sched = pos;
        P.view = 'run';
        if (R.run.status === 'running') ensureAudio();
      }
    } else clearRun();
    render();
    try { (P.view === 'run' ? P.main.querySelector('.iv-run') : P.main).focus({ preventScroll: true }); } catch (e) {}
  }

  Cade.registerWidget({
    name: 'Interval Trainer',
    description: 'Workout intervals — build routines, run them with a big timer, beeps and spoken cues; log, streak, calendar',
    icon: '🏋️',
    tags: 'interval,intervals,interval timer,workout,exercise,fitness,hiit,tabata,emom,circuit,training,gym,timer,rounds,sets,stretching,running,plank,routine,streak,boxing,round timer',
    open: open,
    close: close,
  });
})();
