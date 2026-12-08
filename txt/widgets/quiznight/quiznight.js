/* Quiz Night — host a trivia game on a big screen; players join by link on their phones.
 *
 * Roles. The HOST's panel is the stage (present it full-screen on a TV or laptop): a lobby
 * with a QR code and the link, the question with its countdown, who has answered (never
 * what), the reveal, an animated scoreboard, the podium. PLAYERS open the link on a phone,
 * pick a name, a color and an avatar, and answer with big buttons. One device and no Sync?
 * PASS AND PLAY: the device goes round the table. Several tabs of one browser can also be
 * the players (PartyNet's 'local' transport), for trying it alone and for tests.
 *
 * Question types: multiple choice (2–4 options, each with a color AND a shape: ● ▲ ■ ◆),
 * true or false, type the answer (fuzzy-matched; the host can accept close answers at the
 * reveal), closest number (closest wins, partial points within a tolerance), buzz in (the
 * first buzzer answers aloud and the host marks it; a wrong buzzer is locked out and the
 * next in the queue answers; the clock holds while someone is answering).
 *
 * Scoring (host-authoritative; the Model below is the whole rulebook and is unit-tested):
 *   - correct: the question's points (default 100).
 *   - speed bonus (option, OFF by default for games over Sync): up to +50 % of the points.
 *     Timing is the HOST's clock when the answer ARRIVES (PartyNet now()), measured from
 *     the moment the host opened the question. Tolerance: the first 1.0 s counts as instant
 *     for everyone (it absorbs most network delay), then the bonus falls linearly to 0 at
 *     the end of the countdown. Answers that arrive up to 0.8 s after the countdown ends
 *     still count (they were sent in time). Over the internet each player's delay differs
 *     (typically 0.1–0.6 s), so for remote play leave it off; it's on by default for tabs
 *     of one browser, where the delay is the same for everyone.
 *   - streak bonus (option): +10 % of the points per correct answer in a row after the
 *     first, up to +50 %. A wrong or missing answer resets it; a buzz question you didn't
 *     buzz on leaves it alone.
 *   - closest number: the closest guess(es) within the tolerance win the full points (an
 *     exact guess always does); other guesses within the tolerance get up to 75 %, falling
 *     linearly to 0 at the tolerance (default ±20 % of the answer).
 *   - buzz in: the right buzzer wins the points; a wrong buzz costs half (option, off).
 * Answers are sent as PRIVATE intents (sealed to the host). The public state carries only
 * status (answered or not, the buzz queue) until the reveal; the answers live in the
 * host's setSecret model.
 *
 * Quizzes: rounds of questions, each with an optional picture (downscaled; small ones are
 * kept inline and sync, larger ones stay in this device's IndexedDB with a small synced
 * thumbnail), per-question time and points. Saved in Cade.syncedBlob('quiznight'), merged
 * per quiz (newest edit wins) with tombstones for deletions. Import / export as JSON or as
 * Markdown:
 *     # Quiz title
 *     ## Round title
 *     ? Question text {20s 200pts}      ← optional time and points
 *     - [x] Right option                ← multiple choice: 2–4 options, one marked [x]
 *     - Wrong option                    ← (exactly "True" and "False" → true or false)
 *     = Accepted answer                 ← type the answer (one line per accepted spelling)
 *     ~ 8849 ± 300 m                    ← closest number (± tolerance and unit optional)
 *     ! Answer for the host             ← buzz in
 *     > A fact shown at the reveal      ← optional
 * Markdown carries text only; JSON carries pictures too. The editor's Import also reads the
 * open note (its selection, or all of it). Starter packs are in quiznight-packs.js (all
 * original questions), the editor in quiznight-editor.js; both load on demand.
 *
 * Networking: the shared PartyNet layer (../partynet/partynet.js, loaded on first use and
 * listed in this widget's precache), host-authoritative, like Exquisite Corpse.
 * The Model and the QR encoder are DOM-free; quiznight.test.js tests them in node.
 */
(function () {
  'use strict';

  // =========================================================================
  // Model — no DOM, no Cade, no network.
  // =========================================================================
  var Model = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    function own(o, k) { return o != null && hasOwn.call(o, k); }
    var TYPES = ['mc', 'tf', 'type', 'num', 'buzz'];
    var TYPE_LABEL = { mc: 'Multiple choice', tf: 'True or false', type: 'Type the answer', num: 'Closest number', buzz: 'Buzz in' };
    var TYPE_SHORT = { mc: 'Choice', tf: 'True/false', type: 'Typed', num: 'Number', buzz: 'Buzz' };
    var DEF_TIME = { mc: 20, tf: 15, type: 30, num: 25, buzz: 30 };
    var TIMES = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120];
    var POINTS = [50, 100, 200, 300, 500];
    var DEF_PTS = 100;
    var GRACE_MS = 1000;      // speed: the first second counts as instant
    var LATE_MS = 800;        // an answer arriving this soon after the countdown still counts
    var SPEED_SHARE = 0.5;    // the speed bonus is worth up to half the points
    var STREAK_STEP = 0.1, STREAK_MAX = 5;
    var NUM_PART = 0.75;      // best partial share for a number guess that isn't the closest
    var NUM_TOL = 0.2;        // default tolerance: ±20 % of the answer (1 when the answer is 0)
    var GONE_KEEP = 180 * 86400000;
    var MAX = { title: 80, round: 60, q: 280, opt: 100, ans: 80, buzz: 160, note: 200, unit: 16, rounds: 12, qs: 50, total: 150, answers: 8, img: 24000, th: 9000 };
    var AVATARS = ['🦊', '🐼', '🐙', '🦉', '🐢', '🦁', '🐸', '🐝', '🦄', '🐳', '🌵', '🍉', '🚀', '🎸', '🌻', '⭐'];
    var NCOLORS = 12;
    var SHAPES = ['●', '▲', '■', '◆'];
    var SHAPE_NAMES = ['Circle', 'Triangle', 'Square', 'Diamond'];

    // ---------------------------------------------------------------- small helpers
    function txt(s, max) {
      s = String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
      return max ? s.slice(0, max) : s;
    }
    function clampInt(v, lo, hi, d) { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
    function okId(s) { return typeof s === 'string' && /^[a-z0-9_-]{4,40}$/i.test(s); }
    var idN = 0;
    function newId(p) { idN = (idN + 1) % 1296; return (p || 'x') + Date.now().toString(36) + idN.toString(36) + Math.random().toString(36).slice(2, 6); }
    function uniq(a) { var seen = {}, out = []; a.forEach(function (x) { var k = String(x).toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(x); } }); return out; }
    function copy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    // "8,849" → 8849, "3,14" → 3.14, "1 000" → 1000, "−5" → -5; anything else → NaN
    function parseNum(v) {
      if (typeof v === 'number') return isFinite(v) ? v : NaN;
      var s = String(v == null ? '' : v).trim().replace(/[−–]/g, '-').replace(/[\s  ']/g, '');
      if (!s) return NaN;
      if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
      else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
      if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
      var n = parseFloat(s);
      return isFinite(n) ? n : NaN;
    }
    function fmtNum(n) {
      if (!isFinite(n)) return '';
      var neg = n < 0, a = Math.abs(n), s = String(Math.round(a * 1e6) / 1e6);
      var p = s.split('.');
      p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return (neg ? '−' : '') + p.join('.');
    }
    function validImg(s, max) { return typeof s === 'string' && s.length <= max && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s); }
    function validImgRef(s) { return typeof s === 'string' && /^idb:[a-z0-9_-]{4,60}$/i.test(s); }

    // ---------------------------------------------------------------- questions and quizzes
    function cleanQ(q) {
      q = q && typeof q === 'object' ? q : {};
      var t = TYPES.indexOf(q.t) >= 0 ? q.t : 'mc';
      var o = { id: okId(q.id) ? q.id : newId('q'), t: t, q: txt(q.q, MAX.q) };
      o.time = clampInt(q.time, 5, 300, DEF_TIME[t]);
      o.pts = clampInt(q.pts, 0, 1000, DEF_PTS);
      if (t === 'mc') {
        o.o = (Array.isArray(q.o) ? q.o : []).slice(0, 4).map(function (s) { return txt(s, MAX.opt); });
        while (o.o.length < 2) o.o.push('');
        o.a = clampInt(q.a, 0, o.o.length - 1, 0);
      } else if (t === 'tf') {
        o.a = q.a === true || q.a === 'true' || q.a === 1;
      } else if (t === 'type') {
        var arr = Array.isArray(q.a) ? q.a : q.a != null ? [q.a] : [];
        o.a = uniq(arr.map(function (s) { return txt(s, MAX.ans); }).filter(Boolean)).slice(0, MAX.answers);
      } else if (t === 'num') {
        var n = parseNum(q.a);
        o.a = isFinite(n) ? n : 0;
        var tl = parseNum(q.tol);
        o.tol = isFinite(tl) && tl > 0 ? tl : 0;
        o.u = txt(q.u, MAX.unit);
      } else {
        o.a = txt(q.a, MAX.buzz);
      }
      if (validImg(q.img, MAX.img) || validImgRef(q.img)) o.img = q.img;
      if (o.img && validImg(q.th, MAX.th)) o.th = q.th;
      var note = txt(q.note, MAX.note);
      if (note) o.note = note;
      return o;
    }
    // Why a question can't be played yet ('' = fine).
    function problem(q) {
      if (!q.q) return 'No question text';
      if (q.t === 'mc') {
        var filled = q.o.filter(Boolean).length;
        if (filled < 2) return 'Needs at least two options';
        if (filled < q.o.length) return 'An option is empty';
        if (!q.o[q.a]) return 'Mark the right option';
      }
      if (q.t === 'type' && !q.a.length) return 'Add an accepted answer';
      if (q.t === 'num' && !isFinite(q.a)) return 'Add the answer';
      return '';
    }
    function cleanRound(r, i) {
      r = r && typeof r === 'object' ? r : {};
      var qs = (Array.isArray(r.qs) ? r.qs : []).slice(0, MAX.qs).map(cleanQ);
      return { id: okId(r.id) ? r.id : newId('r'), title: txt(r.title, MAX.round) || 'Round ' + (i + 1), qs: qs };
    }
    function cleanQuiz(z) {
      z = z && typeof z === 'object' ? z : {};
      var rounds = (Array.isArray(z.rounds) ? z.rounds : []).slice(0, MAX.rounds).map(cleanRound);
      var total = 0;
      rounds.forEach(function (r) { var room = Math.max(0, MAX.total - total); if (r.qs.length > room) r.qs.length = room; total += r.qs.length; });
      if (!rounds.length) rounds.push(cleanRound({}, 0));
      var out = { id: okId(z.id) ? z.id : newId('z'), title: txt(z.title, MAX.title) || 'Untitled quiz', rounds: rounds,
        c: +z.c > 0 ? +z.c : 0, u: +z.u > 0 ? +z.u : 0 };
      if (typeof z.src === 'string' && /^pack:[a-z0-9-]{1,24}$/.test(z.src)) out.src = z.src;
      return out;
    }
    function count(z) { return z.rounds.reduce(function (n, r) { return n + r.qs.length; }, 0); }
    function problems(z) {
      var out = [];
      z.rounds.forEach(function (r, ri) { r.qs.forEach(function (q, qi) { var p = problem(q); if (p) out.push({ ri: ri, qi: qi, id: q.id, why: p }); }); });
      return out;
    }
    // What a game is played from: only the playable questions, rounds that have some.
    function forPlay(z) {
      z = cleanQuiz(copy(z));
      var rounds = z.rounds.map(function (r) { return { id: r.id, title: r.title, qs: r.qs.filter(function (q) { return !problem(q); }) }; })
        .filter(function (r) { return r.qs.length; });
      return { id: z.id, title: z.title, rounds: rounds };
    }
    function flatOf(z) {
      var out = [];
      z.rounds.forEach(function (r, ri) { r.qs.forEach(function (q, qi) { out.push([ri, qi]); }); });
      return out;
    }
    function typesOf(z) { var s = {}; z.rounds.forEach(function (r) { r.qs.forEach(function (q) { s[q.t] = 1; }); }); return TYPES.filter(function (t) { return s[t]; }); }

    // ---------------------------------------------------------------- fuzzy matching
    var NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
      thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
      fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000 };
    // Lowercase, accents off, "&" → "and", punctuation out, number words → digits, a leading article dropped.
    function norm(s) {
      s = String(s == null ? '' : s).toLowerCase();
      try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { /* old engine */ }
      s = s.replace(/&/g, ' and ').replace(/['’`]/g, '');
      var toks = s.match(/[a-z0-9]+(?:\.[0-9]+)?/g) || [];
      toks = toks.map(function (t) { return own(NUMW, t) ? String(NUMW[t]) : t; });
      if (toks.length > 1 && /^(the|a|an)$/.test(toks[0])) toks.shift();
      return toks.join(' ');
    }
    // Optimal-string-alignment distance (adjacent swaps count once), stopping early past max.
    function lev(a, b, max) {
      if (a === b) return 0;
      var la = a.length, lb = b.length;
      if (max == null) max = Math.max(la, lb);
      if (Math.abs(la - lb) > max) return max + 1;
      var prev2 = null, prev = new Array(lb + 1), cur;
      for (var j = 0; j <= lb; j++) prev[j] = j;
      for (var i = 1; i <= la; i++) {
        cur = new Array(lb + 1); cur[0] = i;
        var best = cur[0];
        for (j = 1; j <= lb; j++) {
          var c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
          var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
          if (prev2 && i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) v = Math.min(v, prev2[j - 2] + 1);
          cur[j] = v;
          if (v < best) best = v;
        }
        if (best > max) return max + 1;
        prev2 = prev; prev = cur;
      }
      return prev[lb];
    }
    function typos(n) { return n <= 4 ? 0 : n <= 8 ? 1 : n <= 13 ? 2 : 3; }
    function singular(s) { return s.split(' ').map(function (w) { return w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; }).join(' '); }
    function isNumStr(s) { return /^-?\d+(\.\d+)?$/.test(s); }
    // One typed answer against the accepted ones → { m: 'exact' | 'close' | 'no', d: distance }.
    // exact: same after norm(), plurals aside, or a few typos (by the shorter length: 0 up to
    // 4 letters, 1 up to 8, 2 up to 13, else 3). close: a few more typos, or one answer
    // containing the other word for word — the host decides those at the reveal. Numbers
    // must be equal.
    function matchType(v, answers) {
      var nv = norm(v), best = { m: 'no', d: Infinity };
      if (!nv) return best;
      (answers || []).forEach(function (ans) {
        var na = norm(ans);
        if (!na || best.m === 'exact') return;
        if (nv === na || nv.replace(/ /g, '') === na.replace(/ /g, '') || singular(nv) === singular(na)) { best = { m: 'exact', d: 0 }; return; }
        if (isNumStr(na.replace(/ /g, '')) || isNumStr(nv.replace(/ /g, ''))) {
          // a number must be that number ("5 sides" is fine for 5, "15" is not)
          var nums = nv.split(' ').filter(isNumStr);
          if (isNumStr(na) && nums.length === 1 && +nums[0] === +na) best = { m: 'exact', d: 0 };
          return;
        }
        var lim = typos(Math.min(nv.length, na.length)), d = lev(nv, na, lim + 3);
        if (d <= lim) { best = { m: 'exact', d: d }; return; }
        var tv = nv.split(' '), ta = na.split(' ');
        var within = function (xs, ys) { return xs.every(function (x) { return ys.indexOf(x) >= 0; }); };
        var shorter = Math.min(nv.length, na.length), longer = Math.max(nv.length, na.length);
        var prefix = shorter >= 4 && shorter >= longer * 0.4 && (na.indexOf(nv) === 0 || nv.indexOf(na) === 0);
        if (prefix || (d <= lim + 2 && d <= shorter / 2) || (ta.length && within(ta, tv) && tv.length - ta.length <= 3) || (tv.length && within(tv, ta) && nv.length >= 3)) {
          if (best.m !== 'close' || d < best.d) best = { m: 'close', d: d };
        }
      });
      return best;
    }

    // ---------------------------------------------------------------- scoring rules
    function speedBonus(ms, timeS, pts) {
      var max = Math.round(pts * SPEED_SHARE);
      if (!(ms > GRACE_MS)) return max;
      var win = Math.max(1, timeS * 1000 - GRACE_MS), f = 1 - (ms - GRACE_MS) / win;
      return Math.round(max * Math.max(0, Math.min(1, f)));
    }
    function streakBonus(pts, streak) { return streak >= 2 ? Math.round(pts * STREAK_STEP * Math.min(streak - 1, STREAK_MAX)) : 0; }
    function numTol(q) { return q.tol > 0 ? q.tol : (q.a ? Math.abs(q.a) * NUM_TOL : 1); }
    function numPartial(pts, err, tol) { return err >= tol ? 0 : Math.round(pts * NUM_PART * (1 - err / tol) / 5) * 5; }
    // One question's verdicts → { pid: { ok, b: base points, s: speed bonus, ms } }, for
    // everyone who answered (or buzzed and was judged).
    function judgeQ(Q, r, opt) {
      var out = {}, pid;
      if (!r) return out;
      if (Q.t === 'buzz') {
        var b = r.bz || { q: [], out: {}, t: {} };
        b.q.forEach(function (p) {
          var ms = b.t && b.t[p] != null ? b.t[p] : null;
          if (b.ok === p) out[p] = { ok: true, b: Q.pts, s: 0, ms: ms };
          else if (b.out[p]) out[p] = { ok: false, b: opt.neg ? -Math.round(Q.pts / 2) : 0, s: 0, ms: ms };
        });
        return out;
      }
      var min = Infinity, tol = 0;
      if (Q.t === 'num') { tol = numTol(Q); for (pid in r.ans) if (own(r.ans, pid)) min = Math.min(min, Math.abs(r.ans[pid].v - Q.a)); }
      for (pid in r.ans) {
        if (!own(r.ans, pid)) continue;
        var A = r.ans[pid], ok = false, base = 0, e = { ms: A.ms };
        if (Q.t === 'mc' || Q.t === 'tf') ok = A.v === Q.a;
        else if (Q.t === 'type') {
          var m = matchType(A.v, Q.a), key = norm(A.v);
          ok = own(r.acc, key) ? !!r.acc[key] : m.m === 'exact';
          if (m.m === 'close') e.c = 1;
        } else if (Q.t === 'num') {
          var err = Math.abs(A.v - Q.a);
          ok = err === 0 || (err <= min + 1e-9 && err < tol);
          base = ok ? Q.pts : numPartial(Q.pts, err, tol);
          e.e = err;
        }
        if (ok && Q.t !== 'num') base = Q.pts;
        e.ok = ok; e.b = base;
        e.s = ok && opt.speed && Q.t !== 'num' ? speedBonus(A.ms, Q.time, Q.pts) : 0;
        out[pid] = e;
      }
      return out;
    }

    // ---------------------------------------------------------------- the game
    function cleanOpt(o) {
      o = o && typeof o === 'object' ? o : {};
      return { speed: !!o.speed, streak: o.streak !== false, neg: !!o.neg, board: o.board === 'round' ? 'round' : 'each', auto: o.auto !== false, pp: !!o.pp };
    }
    function create(quiz, opt) {
      var qz = forPlay(quiz || {});
      return { v: 1, phase: 'lobby', game: 1, quiz: qz, flat: flatOf(qz), opt: cleanOpt(opt), ri: 0, cur: -1, k: 0, res: {}, pl: {}, out: {}, n: 0, started: 0, finished: 0 };
    }
    function qAt(G, i) { var f = G.flat[i]; return f ? G.quiz.rounds[f[0]].qs[f[1]] : null; }
    function cur(G) { return G.cur >= 0 ? G.res[G.cur] || null : null; }
    function setQuiz(G, quiz) {
      if (G.phase !== 'lobby') return 'not in the lobby';
      G.quiz = forPlay(quiz || {}); G.flat = flatOf(G.quiz);
      return true;
    }
    function setOpt(G, o) {
      if (G.phase !== 'lobby' && G.phase !== 'final') {   // mid-game only the scoreboard rhythm and auto-lock may change
        var keep = G.opt; G.opt = cleanOpt(Object.assign({}, keep, { board: o.board != null ? o.board : keep.board, auto: o.auto != null ? o.auto : keep.auto }));
        return true;
      }
      G.opt = cleanOpt(Object.assign({}, G.opt, o || {}));
      return true;
    }
    function pname(s) { return txt(s, 24) || 'Player'; }
    function hashOf(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
    // Players come from the roster (the host left out): new ones are seated, names follow.
    function seat(G, players) {
      var changed = false;
      (players || []).forEach(function (p) {
        if (!p || typeof p.id !== 'string' || !p.id || G.out[p.id]) return;
        var e = G.pl[p.id];
        if (!e) {
          var used = {};
          Object.keys(G.pl).forEach(function (k) { if (!G.out[k]) used[G.pl[k].av] = 1; });
          var av = hashOf(p.id) % AVATARS.length;
          for (var i = 0; i < AVATARS.length && used[av]; i++) av = (av + 1) % AVATARS.length;
          e = G.pl[p.id] = { n: pname(p.name), c: clampInt(p.color, 0, NCOLORS - 1, 0), av: av, j: ++G.n, k0: G.k };
          changed = true;
        } else if (p.name && pname(p.name) !== e.n) { e.n = pname(p.name); changed = true; }
      });
      return changed;
    }
    function profile(G, pid, d) {
      var e = G.pl[pid];
      if (!e || G.out[pid]) return 'not playing';
      d = d && typeof d === 'object' ? d : {};
      if (d.c != null) e.c = clampInt(d.c, 0, NCOLORS - 1, e.c);
      if (d.av != null) e.av = clampInt(d.av, 0, AVATARS.length - 1, e.av);
      if (d.n != null && txt(d.n, 24)) e.n = pname(d.n);
      return true;
    }
    function kick(G, pid) { if (!G.pl[pid] || G.out[pid]) return 'not playing'; G.out[pid] = 1; return true; }
    function active(G) {
      return Object.keys(G.pl).filter(function (p) { return !G.out[p]; }).sort(function (a, b) { return G.pl[a].j - G.pl[b].j; });
    }
    function start(G, now) {
      if (G.phase !== 'lobby') return 'not in the lobby';
      if (!G.flat.length) return 'no questions';
      if (!active(G).length) return 'no players';
      G.phase = 'round'; G.ri = G.flat[0][0]; G.cur = -1; G.res = {}; G.started = now; G.finished = 0;
      return true;
    }
    function open(G, now) {
      if (G.phase !== 'round') return 'not between questions';
      var idx = G.cur + 1, Q = qAt(G, idx);
      if (!Q) return finish(G, now);
      G.cur = idx; G.k++;
      G.res[idx] = { k: G.k, at: now, dl: G.opt.pp ? 0 : now + Q.time * 1000, ps: 0, ans: {}, acc: {}, sk: 0, done: 0, lk: 0,
        bz: Q.t === 'buzz' ? { q: [], up: null, out: {}, ok: null, w: [], t: {}, h: 0 } : null };
      G.phase = 'q';
      return true;
    }
    // The clock holds while someone is paused or answering a buzz aloud.
    function hold(r, now) { if (r.ps || (r.bz && r.bz.h)) return; r.ps = now; }
    function unhold(r, now) { if (!r.ps) return; var d = Math.max(0, now - r.ps); r.at += d; if (r.dl) r.dl += d; r.ps = 0; }
    function lock(G, now) {
      if (G.phase !== 'q') return 'not open';
      var r = cur(G);
      if (r.bz && r.bz.h) { r.bz.h = 0; }
      if (r.ps) unhold(r, now);
      r.pz = 0; r.lk = now; G.phase = 'lock';
      return true;
    }
    function reveal(G, now) {
      if (G.phase === 'q') lock(G, now);
      if (G.phase !== 'lock') return 'not locked';
      var r = cur(G);
      r.done = 1; r.rv = now; G.phase = 'reveal';
      return true;
    }
    function needBoard(G) {
      if (G.opt.board === 'each') return true;
      var n = G.cur + 1;
      return n >= G.flat.length || G.flat[n][0] !== G.flat[G.cur][0];
    }
    function board(G) { if (G.phase !== 'reveal') return 'not revealed'; G.phase = 'board'; return true; }
    function advance(G, now) {
      var n = G.cur + 1;
      if (n >= G.flat.length) return finish(G, now);
      if (G.flat[n][0] !== G.ri) { G.ri = G.flat[n][0]; G.phase = 'round'; return true; }
      G.phase = 'round';
      return open(G, now);
    }
    // The one primary action: whatever comes next.
    function next(G, now) {
      switch (G.phase) {
        case 'lobby': return start(G, now);
        case 'round': return open(G, now);
        case 'q': return lock(G, now);
        case 'lock': return reveal(G, now);
        case 'reveal': return needBoard(G) ? board(G) : advance(G, now);
        case 'board': return advance(G, now);
      }
      return 'game over';
    }
    function skip(G, now) {
      if (G.phase !== 'q' && G.phase !== 'lock') return 'nothing to skip';
      var r = cur(G);
      r.sk = 1; r.done = 1; r.ps = 0; if (r.bz) { r.bz.up = null; r.bz.h = 0; }
      return advance(G, now);
    }
    function finish(G, now) {
      if (G.phase === 'lobby' || G.phase === 'final') return 'not playing';
      var r = cur(G);
      if (r && (G.phase === 'q' || G.phase === 'lock')) { r.sk = 1; r.done = 1; r.ps = 0; }
      G.phase = 'final'; G.finished = now;
      return true;
    }
    function pause(G, now) {
      if (G.phase !== 'q') return 'not open';
      var r = cur(G);
      if (r.pz) return 'already paused';
      r.pz = 1;
      if (r.bz && r.bz.h) { r.bz.h = 0; r.ps = r.ps || now; }   // a buzz hold becomes the pause
      else hold(r, now);
      return true;
    }
    function resume(G, now) {
      if (G.phase !== 'q') return 'not open';
      var r = cur(G);
      if (!r.pz) return 'not paused';
      r.pz = 0;
      if (r.bz && r.bz.up) { r.bz.h = r.ps || now; return true; }   // still someone answering: keep holding
      unhold(r, now);
      return true;
    }
    function again(G) {
      if (G.phase !== 'final') return 'not finished';
      G.phase = 'lobby'; G.game++; G.cur = -1; G.ri = 0; G.res = {}; G.started = 0; G.finished = 0;
      Object.keys(G.pl).forEach(function (p) { G.pl[p].k0 = G.k; });
      return true;
    }
    function cleanAnswer(Q, v) {
      if (Q.t === 'mc') return typeof v === 'number' && v >= 0 && v < Q.o.length && v === Math.floor(v) ? v : undefined;
      if (Q.t === 'tf') return v === true || v === false ? v : undefined;
      if (Q.t === 'type') { var s = txt(v, MAX.ans); return s ? s : undefined; }
      if (Q.t === 'num') { var n = parseNum(v); return isFinite(n) && Math.abs(n) < 1e15 ? n : undefined; }
      return undefined;
    }
    function playerOk(G, pid) { return !!G.pl[pid] && !G.out[pid]; }
    function answer(G, pid, d, now) {
      if (G.phase !== 'q') return G.phase === 'lock' || G.phase === 'reveal' ? 'closed' : 'not open';
      var r = cur(G), Q = qAt(G, G.cur);
      d = d && typeof d === 'object' ? d : {};
      if (d.k !== r.k) return 'stale';
      if (!playerOk(G, pid)) return 'not playing';
      if (Q.t === 'buzz') return 'buzz';
      if (r.pz) return 'paused';
      if (r.dl && now > r.dl + LATE_MS) return 'late';
      if (r.ans[pid]) return 'already';
      var v = cleanAnswer(Q, d.v);
      if (v === undefined) return 'invalid';
      r.ans[pid] = { v: v, ms: Math.max(0, now - r.at) };
      return true;
    }
    function allIn(G, present) {
      var r = cur(G), list = (present || []).filter(function (p) { return playerOk(G, p); });
      return !!r && list.length > 0 && list.every(function (p) { return !!r.ans[p]; });
    }
    function buzz(G, pid, d, now) {
      if (G.phase !== 'q') return 'closed';
      var r = cur(G), Q = qAt(G, G.cur);
      d = d && typeof d === 'object' ? d : {};
      if (Q.t !== 'buzz') return 'not a buzz question';
      if (d.k !== r.k) return 'stale';
      if (!playerOk(G, pid)) return 'not playing';
      if (r.pz) return 'paused';
      if (r.dl && !r.bz.h && now > r.dl + LATE_MS) return 'late';
      var b = r.bz;
      if (b.out[pid]) return 'locked out';
      if (b.q.indexOf(pid) >= 0) return 'already';
      b.q.push(pid);
      b.t[pid] = Math.max(0, (r.ps || now) - r.at);
      if (!b.up) { b.up = pid; if (!r.ps) { r.ps = now; } b.h = r.ps; }
      return true;
    }
    // The host marks the player answering aloud right (the question is revealed) or wrong
    // (locked out; the next in the queue answers, else the clock runs on).
    function judge(G, ok, now) {
      if (G.phase !== 'q') return 'closed';
      var r = cur(G), Q = qAt(G, G.cur);
      if (Q.t !== 'buzz') return 'not a buzz question';
      var b = r.bz;
      if (!b.up) return 'nobody is answering';
      if (r.pz) return 'paused';
      if (ok) { b.ok = b.up; b.up = null; b.h = 0; return reveal(G, now); }
      b.out[b.up] = 1; b.w.push(b.up); b.up = null;
      for (var i = 0; i < b.q.length; i++) if (!b.out[b.q[i]] && playerOk(G, b.q[i])) { b.up = b.q[i]; break; }
      if (!b.up) { b.h = 0; unhold(r, now); } else b.h = r.ps || now;
      return true;
    }
    // At the reveal of a typed question the host can accept (or refuse) one spelling.
    function accept(G, key, on) {
      if (G.phase !== 'reveal' && G.phase !== 'lock' && G.phase !== 'board') return 'not now';
      var Q = qAt(G, G.cur);
      if (!Q || Q.t !== 'type') return 'not a typed question';
      if (typeof key !== 'string' || !key) return 'invalid';
      cur(G).acc[key] = on ? 1 : 0;
      return true;
    }
    // The host's clock: the countdown ran out (and the late grace) → locked.
    function tick(G, now) {
      if (G.phase !== 'q') return false;
      var r = cur(G);
      if (!r.dl || r.ps || (r.bz && r.bz.up)) return false;
      if (now > r.dl + LATE_MS) { lock(G, now); return true; }
      return false;
    }
    // An intent from a player (never the host: the host acts on the model directly).
    function handle(G, it, pl, present, now) {
      if (!it || !pl || pl.host) return 'unknown';
      var d = it.data && typeof it.data === 'object' ? it.data : {};
      if (!G.pl[pl.id] && !G.out[pl.id]) seat(G, [{ id: pl.id, name: pl.name, color: pl.color }]);
      switch (it.type) {
        case 'answer': {
          var r = answer(G, pl.id, d, now);
          if (r === true && G.opt.auto && allIn(G, present)) lock(G, now);
          return r;
        }
        case 'buzz': return buzz(G, pl.id, d, now);
        case 'profile': return profile(G, pl.id, d);
      }
      return 'unknown';
    }
    // The host's own actions (and pass and play).
    function act(G, type, d, now, present) {
      d = d && typeof d === 'object' ? d : {};
      switch (type) {
        case 'next': return next(G, now);
        case 'start': return start(G, now);
        case 'lock': return lock(G, now);
        case 'reveal': return reveal(G, now);
        case 'board': return board(G);
        case 'skip': return skip(G, now);
        case 'end': return finish(G, now);
        case 'pause': return pause(G, now);
        case 'resume': return resume(G, now);
        case 'again': return again(G);
        case 'judge': return judge(G, !!d.ok, now);
        case 'accept': return accept(G, d.key, !!d.on);
        case 'kick': return kick(G, d.p);
        case 'opt': return setOpt(G, d);
        case 'quiz': return setQuiz(G, d.quiz);
        case 'answer': { var r = answer(G, d.p, d, now); if (r === true && G.opt.auto && present && allIn(G, present)) lock(G, now); return r; }
        case 'buzz': return buzz(G, d.p, d, now);
      }
      return 'unknown';
    }

    // ---------------------------------------------------------------- totals and views
    // Scores from the start up to question `upto` (default: all), from the records alone.
    function score(G, upto) {
      var pids = active(G), tot = {}, st = {}, best = {}, corr = {}, played = {}, per = [];
      pids.forEach(function (p) { tot[p] = 0; st[p] = 0; best[p] = 0; corr[p] = 0; played[p] = 0; });
      var last = upto == null ? G.flat.length - 1 : Math.min(upto, G.flat.length - 1);
      for (var i = 0; i <= last; i++) {
        var r = G.res[i];
        if (!r || !r.done || r.sk) continue;
        var Q = qAt(G, i), j = judgeQ(Q, r, G.opt), row = {};
        pids.forEach(function (p) {
          var e = j[p], seated = G.pl[p].k0 < r.k || !!e;
          if (Q.t === 'buzz' && !e) { row[p] = null; return; }
          if (!seated) { row[p] = null; return; }
          played[p]++;
          if (e && e.ok) { st[p]++; corr[p]++; } else st[p] = 0;
          if (st[p] > best[p]) best[p] = st[p];
          var sb = e && e.ok && G.opt.streak ? streakBonus(Q.pts, st[p]) : 0;
          var g = e ? e.b + e.s + sb : 0;
          tot[p] += g;
          row[p] = { ok: e && e.ok ? 1 : 0, g: g, b: e ? e.b : 0, sp: e ? e.s : 0, sb: sb, st: st[p], ms: e ? e.ms : null, a: e ? 1 : 0, c: e && e.c ? 1 : 0 };
        });
        per[i] = row;
      }
      return { tot: tot, st: st, best: best, corr: corr, played: played, per: per };
    }
    // Competition ranks (1, 2, 2, 4); ties keep the join order on screen.
    function ranks(G, tot) {
      var order = active(G).slice().sort(function (a, b) { return (tot[b] || 0) - (tot[a] || 0) || G.pl[a].j - G.pl[b].j; });
      var rk = {};
      order.forEach(function (p, i) { rk[p] = i > 0 && (tot[p] || 0) === (tot[order[i - 1]] || 0) ? rk[order[i - 1]] : i + 1; });
      return { order: order, rk: rk };
    }
    function pubImg(q) {
      if (q.th) return q.th;
      return typeof q.img === 'string' && q.img.indexOf('data:') === 0 && q.img.length <= 16000 ? q.img : '';
    }
    // The question as players see it: never the answer.
    function pubQ(G, i) {
      var Q = qAt(G, i), f = G.flat[i], R = G.quiz.rounds[f[0]];
      var o = { id: Q.id, t: Q.t, q: Q.q, time: Q.time, pts: Q.pts, n: i + 1, ri: f[0], qi: f[1], rn: R.qs.length };
      if (Q.t === 'mc') o.o = Q.o.slice();
      if (Q.t === 'num' && Q.u) o.u = Q.u;
      var im = pubImg(Q);
      if (im) o.img = im;
      if (Q.img) o.big = 1;
      return o;
    }
    function answerOf(Q) {
      if (Q.t === 'mc') return { i: Q.a, l: Q.o[Q.a] };
      if (Q.t === 'tf') return { v: Q.a };
      if (Q.t === 'type') return { l: Q.a[0] || '', alt: Q.a.slice(1) };
      if (Q.t === 'num') return { v: Q.a, u: Q.u || '', tol: numTol(Q) };
      return { l: Q.a || '' };
    }
    // Groups of typed answers for the reveal (and the host's accept buttons).
    function typedGroups(G, i) {
      var Q = qAt(G, i), r = G.res[i], g = {}, list = [];
      if (!Q || Q.t !== 'type' || !r) return list;
      Object.keys(r.ans).forEach(function (p) {
        if (!playerOk(G, p)) return;
        var v = r.ans[p].v, key = norm(v);
        if (!g[key]) { var m = matchType(v, Q.a); g[key] = { key: key, l: v, n: 0, m: m.m, ok: own(r.acc, key) ? !!r.acc[key] : m.m === 'exact', set: own(r.acc, key) }; list.push(g[key]); }
        g[key].n++;
      });
      list.sort(function (a, b) { return (b.ok - a.ok) || ((b.m === 'close') - (a.m === 'close')) || (b.n - a.n) || (a.l.toLowerCase() < b.l.toLowerCase() ? -1 : 1); });
      return list;
    }
    function distOf(G, i) {
      var Q = qAt(G, i), r = G.res[i], pids = active(G), d = { none: 0 };
      pids.forEach(function (p) { if (!(r.ans[p] || (r.bz && r.bz.q.indexOf(p) >= 0))) d.none++; });
      if (Q.t === 'mc') { d.c = Q.o.map(function () { return 0; }); pids.forEach(function (p) { if (r.ans[p]) d.c[r.ans[p].v]++; }); }
      else if (Q.t === 'tf') { d.c = [0, 0]; pids.forEach(function (p) { if (r.ans[p]) d.c[r.ans[p].v ? 0 : 1]++; }); }
      else if (Q.t === 'type') {
        var gs = typedGroups(G, i);
        d.g = gs.slice(0, 8).map(function (x) { return { l: x.l, n: x.n, ok: x.ok ? 1 : 0, c: x.m === 'close' ? 1 : 0, key: x.key }; });
        d.more = gs.slice(8).reduce(function (n, x) { return n + x.n; }, 0);
      } else if (Q.t === 'num') {
        var m = {};
        pids.forEach(function (p) { if (r.ans[p]) { var v = r.ans[p].v; m[v] = (m[v] || 0) + 1; } });
        d.g = Object.keys(m).map(function (k) { return [+k, m[k]]; }).sort(function (a, b) { return a[0] - b[0]; });
        if (d.g.length > 24) d.g = d.g.slice(0, 12).concat(d.g.slice(-12));
      } else if (Q.t === 'buzz') {
        d.b = r.bz.q.filter(function (p) { return playerOk(G, p); }).map(function (p) { return { p: p, ok: r.bz.ok === p ? 1 : r.bz.out[p] ? 0 : -1 }; });
      }
      return d;
    }
    function revealOf(G, i, S) {
      var Q = qAt(G, i), r = G.res[i], row = S.per[i] || {}, res = {}, fast = null;
      Object.keys(row).forEach(function (p) {
        var e = row[p];
        if (!e) return;
        res[p] = { ok: e.ok, g: e.g, st: e.st, sb: e.sb, sp: e.sp };
        if (e.ok && e.ms != null && (!fast || e.ms < fast.ms)) fast = { p: p, ms: e.ms };
      });
      var o = { a: answerOf(Q), d: distOf(G, i), res: res, f: fast };
      if (Q.note) o.note = Q.note;
      return o;
    }
    function summary(G, S) {
      S = S || score(G);
      var R = ranks(G, S.tot), qs = [];
      for (var i = 0; i < G.flat.length; i++) {
        var r = G.res[i];
        if (!r || !r.done || r.sk) continue;
        var row = S.per[i] || {}, ok = 0, of = 0;
        Object.keys(row).forEach(function (p) { if (row[p]) { of++; if (row[p].ok) ok++; } });
        qs.push({ i: i, q: qAt(G, i).q.slice(0, 90), t: qAt(G, i).t, ok: ok, of: of });
      }
      var rated = qs.filter(function (x) { return x.of > 0; });
      var pct = function (x) { return x.ok / x.of; };
      var hard = rated.slice().sort(function (a, b) { return pct(a) - pct(b) || b.of - a.of; })[0] || null;
      var easy = rated.slice().sort(function (a, b) { return pct(b) - pct(a) || b.of - a.of; })[0] || null;
      var fastest = null;
      S.per.forEach(function (row, i) {
        if (!row || qAt(G, i).t === 'buzz') return;
        Object.keys(row).forEach(function (p) { var e = row[p]; if (e && e.ok && e.ms != null && (!fastest || e.ms < fastest.ms)) fastest = { p: p, ms: e.ms, i: i }; });
      });
      var players = R.order.map(function (p) {
        var times = [];
        S.per.forEach(function (row, i) { var e = row && row[p]; if (e && e.ok && e.ms != null && qAt(G, i).t !== 'buzz') times.push(e.ms); });
        return { p: p, s: S.tot[p], r: R.rk[p], ok: S.corr[p], of: S.played[p], best: S.best[p],
          avg: times.length ? Math.round(times.reduce(function (a, b) { return a + b; }, 0) / times.length) : null };
      });
      return { players: players, qs: qs, hard: hard && hard.ok < hard.of ? hard : null, easy: easy && easy.ok > 0 ? easy : null, fast: fastest,
        played: qs.length, skipped: Object.keys(G.res).filter(function (k) { return G.res[k].sk; }).length, total: G.flat.length };
    }
    // The public view: everything the players may see now — never an answer before its reveal.
    function view(G) {
      var ph = G.phase, i = G.cur, r = cur(G), S = score(G), R = ranks(G, S.tot), names = {};
      active(G).forEach(function (p) { var e = G.pl[p]; names[p] = { n: e.n, c: e.c, av: e.av, j: e.j }; });
      var v = { v: 1, ph: ph, g: G.game, t: G.quiz.title, nq: G.flat.length, nr: G.quiz.rounds.length, ri: G.ri,
        rt: G.quiz.rounds[G.ri] ? G.quiz.rounds[G.ri].title : '', opt: copy(G.opt), pl: names, i: i, sc: S.tot, rk: R.rk, order: R.order };
      if (ph === 'round') {
        var n = 0, first = -1;
        G.flat.forEach(function (f, x) { if (f[0] === G.ri) { n++; if (first < 0) first = x; } });
        v.rq = n; v.rf = first;
      }
      if (r && (ph === 'q' || ph === 'lock' || ph === 'reveal' || ph === 'board') && !r.sk) {
        v.q = pubQ(G, i);
        v.k = r.k; v.at = r.at; v.dl = r.dl; v.ps = r.ps; v.pz = r.pz ? 1 : 0;
        v.st = {};
        Object.keys(r.ans).forEach(function (p) { if (names[p]) v.st[p] = 1; });
        if (r.bz) v.bz = { q: r.bz.q.filter(function (p) { return !!names[p]; }), up: r.bz.up, out: Object.keys(r.bz.out), h: r.bz.h || 0 };
        if (ph === 'reveal' || ph === 'board') {
          v.rev = revealOf(G, i, S);
          v.pr = ranks(G, score(G, i - 1).tot).rk;
        }
      }
      if (ph === 'final') v.fin = summary(G, S);
      return v;
    }
    function resultsMarkdown(sum, names, title, when) {
      var cell = function (s) { return String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim(); };
      var out = '### Quiz Night — ' + cell(title || 'Quiz') + (when ? ' · ' + when : '') + '\n\n';
      out += '| # | Player | Score | Correct | Best streak |\n|---:|---|---:|---:|---:|\n';
      sum.players.forEach(function (x) {
        var nm = (names[x.p] && names[x.p].n) || 'Player';
        out += '| ' + x.r + ' | ' + cell(nm) + ' | ' + fmtNum(x.s).replace('−', '-') + ' | ' + x.ok + ' / ' + x.of + ' | ' + x.best + ' |\n';
      });
      var notes = [];
      if (sum.fast) notes.push('Fastest right answer: ' + cell((names[sum.fast.p] || {}).n || 'Player') + ', ' + (sum.fast.ms / 1000).toFixed(1) + ' s');
      if (sum.hard) notes.push('Hardest question: “' + cell(sum.hard.q) + '” (' + sum.hard.ok + ' of ' + sum.hard.of + ' right)');
      if (notes.length) out += '\n' + notes.join(' · ') + '\n';
      return out;
    }

    // ---------------------------------------------------------------- the library (synced)
    function libEmpty() { return { v: 1, qz: {}, gone: {} }; }
    function libNorm(raw) {
      var L = libEmpty();
      if (!raw || typeof raw !== 'object') return L;
      var qz = raw.qz && typeof raw.qz === 'object' ? raw.qz : {};
      Object.keys(qz).forEach(function (id) { if (!okId(id)) return; var z = cleanQuiz(qz[id]); z.id = id; L.qz[id] = z; });
      var g = raw.gone && typeof raw.gone === 'object' ? raw.gone : {};
      Object.keys(g).forEach(function (id) { if (okId(id) && +g[id] > 0) L.gone[id] = +g[id]; });
      Object.keys(L.gone).forEach(function (id) { if (L.qz[id] && L.gone[id] >= L.qz[id].u) delete L.qz[id]; });
      return L;
    }
    // Per quiz: the newest edit wins; a deletion wins over edits made before it. Commutative.
    function libMerge(a, b, now) {
      a = libNorm(a); b = libNorm(b);
      var out = libEmpty(), cut = (now || Date.now()) - GONE_KEEP;
      [a.gone, b.gone].forEach(function (g) { Object.keys(g).forEach(function (id) { if (g[id] > cut && !(out.gone[id] >= g[id])) out.gone[id] = g[id]; }); });
      var ids = {};
      Object.keys(a.qz).concat(Object.keys(b.qz)).forEach(function (id) { ids[id] = 1; });
      Object.keys(ids).sort().forEach(function (id) {
        var x = a.qz[id], y = b.qz[id], w;
        if (!x || !y) w = x || y;
        else if (x.u !== y.u) w = x.u > y.u ? x : y;
        else w = JSON.stringify(x) >= JSON.stringify(y) ? x : y;
        if (out.gone[id] >= w.u) return;
        out.qz[id] = copy(w);
      });
      return out;
    }
    function libPut(L, z, now) { z = cleanQuiz(z); z.u = Math.max(now || Date.now(), (z.u || 0) + 1); if (!z.c) z.c = z.u; L.qz[z.id] = z; delete L.gone[z.id]; return z; }
    function libDel(L, id, now) { if (!L.qz[id]) return false; delete L.qz[id]; L.gone[id] = now || Date.now(); return true; }
    function libList(L) { return Object.keys(L.qz).map(function (id) { return L.qz[id]; }).sort(function (a, b) { return b.u - a.u; }); }
    function libSize(L) { return JSON.stringify(L).length; }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

    // ---------------------------------------------------------------- Markdown and JSON
    function attrsOf(q) {
      var a = [];
      if (q.time !== DEF_TIME[q.t]) a.push(q.time + 's');
      if (q.pts !== DEF_PTS) a.push(q.pts + 'pts');
      return a.length ? ' {' + a.join(' ') + '}' : '';
    }
    function mdLine(s) { return String(s || '').replace(/\n/g, ' '); }
    function toMarkdown(z) {
      z = cleanQuiz(z);
      var out = ['# ' + mdLine(z.title), ''];
      z.rounds.forEach(function (r) {
        out.push('## ' + mdLine(r.title), '');
        r.qs.forEach(function (q) {
          out.push('? ' + mdLine(q.q) + attrsOf(q));
          if (q.t === 'mc') q.o.forEach(function (o, i) { out.push('- ' + (i === q.a ? '[x] ' : '') + mdLine(o)); });
          else if (q.t === 'tf') { out.push(q.a ? '- [x] True' : '- True'); out.push(q.a ? '- False' : '- [x] False'); }
          else if (q.t === 'type') q.a.forEach(function (a) { out.push('= ' + mdLine(a)); });
          else if (q.t === 'num') out.push('~ ' + String(q.a) + (q.tol ? ' ± ' + String(q.tol) : '') + (q.u ? ' ' + mdLine(q.u) : ''));
          else out.push('! ' + mdLine(q.a));
          if (q.note) out.push('> ' + mdLine(q.note));
          out.push('');
        });
      });
      return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
    }
    function fromMarkdown(text) {
      var lines = String(text == null ? '' : text).split(/\r?\n/), errors = [];
      var z = { title: '', rounds: [] }, round = null, q = null;
      function err(n, m) { if (errors.length < 50) errors.push({ line: n, msg: m }); }
      function finishQ() {
        if (!q) return;
        var o = { q: q.q, time: q.time, pts: q.pts }, right = q.opts.filter(function (x) { return x.r; }).length;
        if (q.num != null) { o.t = 'num'; o.a = q.num; o.tol = q.tol; o.u = q.unit; }
        else if (q.buzz != null) { o.t = 'buzz'; o.a = q.buzz; }
        else if (q.typed.length) { o.t = 'type'; o.a = q.typed; }
        else if (q.opts.length) {
          var labels = q.opts.map(function (x) { return x.t.toLowerCase(); });
          if (q.opts.length === 2 && labels.indexOf('true') >= 0 && labels.indexOf('false') >= 0) {
            o.t = 'tf';
            if (right !== 1) err(q.line, 'Mark True or False with [x]');
            var r = q.opts.filter(function (x) { return x.r; })[0];
            o.a = !!r && r.t.toLowerCase() === 'true';
          } else {
            o.t = 'mc';
            if (q.opts.length > 4) err(q.line, 'At most four options — the rest were left out');
            if (q.opts.length < 2) err(q.line, 'A choice question needs at least two options');
            if (right === 0) err(q.line, 'No option is marked right with [x]');
            if (right > 1) err(q.line, 'More than one option is marked right — the first one counts');
            var opts = q.opts.slice(0, 4), ai = 0;
            for (var i = 0; i < opts.length; i++) if (opts[i].r) { ai = i; break; }
            o.o = opts.map(function (x) { return x.t; }); o.a = ai;
          }
        } else { err(q.line, 'No answer for this question'); o.t = 'type'; o.a = []; }
        if (q.note) o.note = q.note;
        if (!round) { round = { title: 'Round 1', qs: [] }; z.rounds.push(round); }
        round.qs.push(o);
        q = null;
      }
      lines.forEach(function (raw, n0) {
        var n = n0 + 1, s = raw.trim(), m;
        if (!s) { if (q && !q.opts.length && !q.typed.length && q.num == null && q.buzz == null) q.closed = true; return; }
        if ((m = /^#\s+(.*)$/.exec(s))) { finishQ(); if (!z.title) z.title = m[1].trim(); else { round = { title: m[1].trim(), qs: [] }; z.rounds.push(round); } return; }
        if ((m = /^##+\s+(.*)$/.exec(s))) { finishQ(); round = { title: m[1].trim(), qs: [] }; z.rounds.push(round); return; }
        if ((m = /^\?\s*(.*)$/.exec(s))) {
          finishQ();
          var body = m[1], time, pts, am = /\{([^{}]*)\}\s*$/.exec(body);
          if (am) {
            var tm = /(\d+)\s*(?:s|sec|secs|seconds?)\b/i.exec(am[1]), pm = /(\d+)\s*(?:p|pt|pts|points?)\b/i.exec(am[1]);
            if (tm || pm) { body = body.slice(0, am.index).trim(); if (tm) time = +tm[1]; if (pm) pts = +pm[1]; }
          }
          q = { line: n, q: body, time: time, pts: pts, opts: [], typed: [], num: null, tol: 0, unit: '', buzz: null, note: '' };
          if (!body) err(n, 'Empty question');
          return;
        }
        if (!q) { err(n, 'Not inside a question (start one with “? ”)'); return; }
        if ((m = /^[-*+]\s+(?:\[([ xX])\]\s*)?(.*)$/.exec(s))) { q.opts.push({ t: m[2].trim(), r: !!m[1] && m[1] !== ' ' }); return; }
        if ((m = /^=\s*(.*)$/.exec(s))) { if (m[1].trim()) q.typed.push(m[1].trim()); return; }
        if ((m = /^~\s*(.*)$/.exec(s))) {
          var rest = m[1], tl = /(?:±|\+\/-|\+-)\s*([-\d.,]+)/.exec(rest);
          if (tl) { q.tol = parseNum(tl[1]) || 0; rest = rest.slice(0, tl.index) + ' ' + rest.slice(tl.index + tl[0].length); }
          var nm = /^\s*([-−]?[\d.,]+)\s*(.*)$/.exec(rest), val = nm ? parseNum(nm[1]) : NaN;
          if (!isFinite(val)) { err(n, 'Not a number'); return; }
          q.num = val; q.unit = txt(nm[2], MAX.unit);
          return;
        }
        if ((m = /^!\s*(.*)$/.exec(s))) { q.buzz = m[1].trim(); return; }
        if ((m = /^>\s*(.*)$/.exec(s))) { q.note = (q.note ? q.note + ' ' : '') + m[1].trim(); return; }
        if (!q.opts.length && !q.typed.length && q.num == null && q.buzz == null && !q.closed) { q.q = (q.q + ' ' + s).trim(); return; }
        err(n, 'Not understood: “' + s.slice(0, 40) + '”');
      });
      finishQ();
      var quiz = cleanQuiz(z);
      return { quiz: quiz, errors: errors, count: count(quiz) };
    }
    function toJSON(z, images) {
      var c = cleanQuiz(copy(z));
      if (images) c.rounds.forEach(function (r) { r.qs.forEach(function (q) { if (validImgRef(q.img) && images[q.img]) q.img = images[q.img]; }); });
      return JSON.stringify({ format: 'cade-quiznight', v: 1, quiz: c }, null, 1);
    }
    function fromJSON(text) {
      var o;
      try { o = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return { quizzes: [], errors: [{ line: 0, msg: 'Not valid JSON' }] }; }
      var list = [];
      if (o && Array.isArray(o.quizzes)) list = o.quizzes;
      else if (o && o.quiz) list = [o.quiz];
      else if (o && Array.isArray(o.rounds)) list = [o];
      else if (Array.isArray(o)) list = o;
      if (!list.length) return { quizzes: [], errors: [{ line: 0, msg: 'No quiz found in this file' }] };
      // big inline pictures are allowed on the way in (the app keeps them on this device)
      var quizzes = list.slice(0, 50).map(function (z) {
        var c = cleanQuiz(z), src = z && Array.isArray(z.rounds) ? z.rounds : [];
        c.rounds.forEach(function (r, ri) {
          var sq = src[ri] && Array.isArray(src[ri].qs) ? src[ri].qs : [];
          r.qs.forEach(function (q, qi) { var o = sq[qi]; if (o && !q.img && validImg(o.img, 600000)) q.bigImg = o.img; });
        });
        return c;
      });
      return { quizzes: quizzes, errors: [] };
    }

    // Pick a random quiz from packs: a round per chosen category, n questions in all.
    function randomQuiz(packs, cats, n, rnd) {
      rnd = rnd || Math.random;
      var chosen = packs.filter(function (p) { return !cats || !cats.length || cats.indexOf(p.id) >= 0; });
      if (!chosen.length) return null;
      var pools = chosen.map(function (p) {
        var all = [];
        p.quiz.rounds.forEach(function (r) { r.qs.forEach(function (q) { all.push(q); }); });
        for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = all[i]; all[i] = all[j]; all[j] = t; }
        return all;
      });
      var per = pools.map(function () { return 0; }), left = Math.max(1, n | 0), total = pools.reduce(function (a, p) { return a + p.length; }, 0);
      left = Math.min(left, total);
      for (var k = 0; left > 0; k = (k + 1) % pools.length) { if (per[k] < pools[k].length) { per[k]++; left--; } }
      var rounds = chosen.map(function (p, i) { return { title: p.title, qs: pools[i].slice(0, per[i]).map(function (q) { var c = copy(q); c.id = newId('q'); return c; }) }; })
        .filter(function (r) { return r.qs.length; });
      return cleanQuiz({ title: 'Random mix', rounds: rounds });
    }

    return {
      TYPES: TYPES, TYPE_LABEL: TYPE_LABEL, TYPE_SHORT: TYPE_SHORT, DEF_TIME: DEF_TIME, TIMES: TIMES, POINTS: POINTS, DEF_PTS: DEF_PTS,
      GRACE_MS: GRACE_MS, LATE_MS: LATE_MS, SPEED_SHARE: SPEED_SHARE, NUM_PART: NUM_PART, MAX: MAX, AVATARS: AVATARS, NCOLORS: NCOLORS,
      SHAPES: SHAPES, SHAPE_NAMES: SHAPE_NAMES, GONE_KEEP: GONE_KEEP,
      txt: txt, newId: newId, okId: okId, parseNum: parseNum, fmtNum: fmtNum, copy: copy, validImg: validImg, validImgRef: validImgRef,
      cleanQ: cleanQ, cleanQuiz: cleanQuiz, problem: problem, problems: problems, forPlay: forPlay, count: count, typesOf: typesOf,
      norm: norm, lev: lev, matchType: matchType, speedBonus: speedBonus, streakBonus: streakBonus, numTol: numTol, numPartial: numPartial, judgeQ: judgeQ,
      cleanOpt: cleanOpt, create: create, qAt: qAt, cur: cur, setQuiz: setQuiz, setOpt: setOpt, seat: seat, profile: profile, kick: kick, active: active,
      start: start, open: open, lock: lock, reveal: reveal, board: board, next: next, skip: skip, finish: finish, pause: pause, resume: resume,
      again: again, answer: answer, allIn: allIn, buzz: buzz, judge: judge, accept: accept, tick: tick, handle: handle, act: act,
      score: score, ranks: ranks, pubQ: pubQ, typedGroups: typedGroups, view: view, summary: summary, resultsMarkdown: resultsMarkdown,
      libEmpty: libEmpty, libNorm: libNorm, libMerge: libMerge, libPut: libPut, libDel: libDel, libList: libList, libSize: libSize, same: same,
      toMarkdown: toMarkdown, fromMarkdown: fromMarkdown, toJSON: toJSON, fromJSON: fromJSON, randomQuiz: randomQuiz
    };
  })();

  // =========================================================================
  // QR — a small QR Model 2 encoder: byte mode (UTF-8), error correction level M,
  // versions 1–15 (up to 412 bytes: a long invite link fits), mask chosen by the
  // standard penalty rules. encode(text, { mask }) → { version, size, mask, modules:
  // [y][x] booleans } or null when it doesn't fit. svgPath(qr, quiet) draws it.
  // =========================================================================
  var QR = (function () {
    // [EC codewords per block, blocks in group 1, data codewords each, blocks in group 2, data codewords each]
    var EC_M = [null, [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0], [16, 4, 27, 0, 0],
      [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44], [30, 1, 50, 4, 51], [22, 6, 36, 2, 37],
      [22, 8, 37, 1, 38], [24, 4, 40, 5, 41], [24, 5, 41, 5, 42]];
    var MAXV = 15;
    var EXP = new Array(512), LOG = new Array(256);
    (function () {
      var x = 1;
      for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
      for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    })();
    function mul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
    var genCache = {};
    function genPoly(n) {
      if (genCache[n]) return genCache[n];
      var g = [1];
      for (var i = 0; i < n; i++) {
        var r = [];
        for (var j = 0; j <= g.length; j++) r.push(0);
        for (j = 0; j < g.length; j++) { r[j] ^= g[j]; r[j + 1] ^= mul(g[j], EXP[i]); }
        g = r;
      }
      return (genCache[n] = g);
    }
    // Reed–Solomon: the n error-correction codewords for data.
    function rs(data, n) {
      var g = genPoly(n), buf = data.slice();
      for (var i = 0; i < n; i++) buf.push(0);
      for (i = 0; i < data.length; i++) {
        var c = buf[i];
        if (c) for (var j = 1; j < g.length; j++) buf[i + j] ^= mul(g[j], c);
      }
      return buf.slice(data.length);
    }
    function dataCap(v) { var e = EC_M[v]; return e[1] * e[2] + e[3] * e[4]; }
    function capacity(v) { return dataCap(v) - (v < 10 ? 2 : 3); }   // bytes in byte mode (4-bit mode + 8/16-bit count)
    function utf8(s) {
      var out = [];
      s = String(s);
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { var d = s.charCodeAt(i + 1); if (d >= 0xdc00 && d < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } }
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
      return out;
    }
    function codewords(bytes, v) {
      var bits = [], cap = dataCap(v) * 8;
      function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
      put(4, 4); put(bytes.length, v < 10 ? 8 : 16);
      bytes.forEach(function (b) { put(b, 8); });
      put(0, Math.min(4, cap - bits.length));
      while (bits.length % 8) bits.push(0);
      var out = [];
      for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; out.push(b); }
      for (var p = 0; out.length < dataCap(v); p++) out.push(p % 2 ? 0x11 : 0xec);
      // split into blocks, add EC, interleave
      var e = EC_M[v], blocks = [], k = 0;
      for (var g = 0; g < 2; g++) for (var bi = 0; bi < e[1 + g * 2]; bi++) { var d = out.slice(k, k + e[2 + g * 2]); k += d.length; blocks.push({ d: d, ec: rs(d, e[0]) }); }
      var res = [], maxD = Math.max(e[2], e[4]);
      for (i = 0; i < maxD; i++) blocks.forEach(function (bl) { if (i < bl.d.length) res.push(bl.d[i]); });
      for (i = 0; i < e[0]; i++) blocks.forEach(function (bl) { res.push(bl.ec[i]); });
      return res;
    }
    function alignPos(v) {
      if (v === 1) return [];
      var num = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (num * 2 - 2)) * 2, res = [6];
      for (var pos = v * 4 + 10; res.length < num; pos -= step) res.splice(1, 0, pos);
      return res;
    }
    function formatBits(mask) {   // level M = 00
      var data = mask, rem = data;
      for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      return ((data << 10) | rem) ^ 0x5412;
    }
    function versionBits(v) {
      var rem = v;
      for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      return (v << 12) | rem;
    }
    function grid(n, val) { var g = []; for (var y = 0; y < n; y++) { var row = []; for (var x = 0; x < n; x++) row.push(val); g.push(row); } return g; }
    function build(v, cws, mask) {
      var n = v * 4 + 17, M = grid(n, false), F = grid(n, false);
      function set(x, y, dark) { M[y][x] = dark; F[y][x] = true; }
      // timing
      for (var i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
      // finders + separators
      [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (c) {
        for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
          var x = c[0] + dx, y = c[1] + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
          if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
        }
      });
      // alignment
      var ap = alignPos(v), na = ap.length, dx, dy;
      for (var a = 0; a < na; a++) for (var b = 0; b < na; b++) {
        if ((a === 0 && b === 0) || (a === 0 && b === na - 1) || (a === na - 1 && b === 0)) continue;
        for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++) set(ap[a] + dx, ap[b] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
      // format (placeholder now, real bits after masking) and version
      drawFormat(M, F, n, 0);
      if (v >= 7) {
        var vb = versionBits(v);
        for (i = 0; i < 18; i++) { var bit = ((vb >>> i) & 1) === 1, p = n - 11 + (i % 3), q = Math.floor(i / 3); set(p, q, bit); set(q, p, bit); }
      }
      // data, zigzag from the bottom right
      var k = 0, total = cws.length * 8;
      for (var right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (var vert = 0; vert < n; vert++) {
          for (var j = 0; j < 2; j++) {
            var x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - vert : vert;
            if (!F[y][x] && k < total) { M[y][x] = ((cws[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
          }
        }
      }
      return { M: M, F: F, n: n };
    }
    function drawFormat(M, F, n, mask) {
      var bits = formatBits(mask);
      function set(x, y, dark) { M[y][x] = dark; F[y][x] = true; }
      function bit(i) { return ((bits >>> i) & 1) === 1; }
      for (var i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
      for (i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
      set(8, n - 8, true);
    }
    function maskFn(m) {
      return [
        function (x, y) { return (x + y) % 2 === 0; },
        function (x, y) { return y % 2 === 0; },
        function (x) { return x % 3 === 0; },
        function (x, y) { return (x + y) % 3 === 0; },
        function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
        function (x, y) { return (x * y) % 2 + (x * y) % 3 === 0; },
        function (x, y) { return ((x * y) % 2 + (x * y) % 3) % 2 === 0; },
        function (x, y) { return ((x + y) % 2 + (x * y) % 3) % 2 === 0; }
      ][m];
    }
    function applyMask(B, m) {
      var f = maskFn(m), n = B.n, out = [];
      for (var y = 0; y < n; y++) { var row = B.M[y].slice(); for (var x = 0; x < n; x++) if (!B.F[y][x] && f(x, y)) row[x] = !row[x]; out.push(row); }
      drawFormat(out, grid(n, false), n, m);
      return out;
    }
    function penalty(M) {
      var n = M.length, p = 0, dark = 0, x, y;
      function lines(get) {
        for (var a = 0; a < n; a++) {
          var run = 1, s = '';
          for (var b = 0; b < n; b++) {
            var c = get(a, b);
            s += c ? '1' : '0';
            if (b > 0) { if (c === get(a, b - 1)) run++; else { if (run >= 5) p += run - 2; run = 1; } }
          }
          if (run >= 5) p += run - 2;
          var pad = '0000' + s + '0000', idx = -1;
          while ((idx = pad.indexOf('1011101', idx + 1)) >= 0) {
            if (pad.slice(idx - 4, idx) === '0000' || pad.slice(idx + 7, idx + 11) === '0000') p += 40;
          }
        }
      }
      lines(function (a, b) { return M[a][b]; });
      lines(function (a, b) { return M[b][a]; });
      for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) { var c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (M[y][x]) dark++;
      p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
      return p;
    }
    function encode(text, opts) {
      var bytes = utf8(text), v = 1;
      while (v <= MAXV && bytes.length > capacity(v)) v++;
      if (v > MAXV) return null;
      if (opts && opts.minVersion) v = Math.max(v, Math.min(MAXV, opts.minVersion | 0));
      var B = build(v, codewords(bytes, v)), best = null, bm = 0;
      var forced = opts && opts.mask != null ? opts.mask | 0 : -1;
      for (var m = 0; m < 8; m++) {
        if (forced >= 0 && m !== forced) continue;
        var M = applyMask(B, m), pen = forced >= 0 ? 0 : penalty(M);
        if (!best || pen < best.p) { best = { M: M, p: pen }; bm = m; }
      }
      return { version: v, size: B.n, mask: bm, modules: best.M };
    }
    // One SVG path for the dark modules (runs per row), with a quiet zone.
    function svgPath(qr, quiet) {
      var q = quiet == null ? 4 : quiet, d = '';
      qr.modules.forEach(function (row, y) {
        for (var x = 0; x < row.length; x++) {
          if (!row[x]) continue;
          var s = x;
          while (x + 1 < row.length && row[x + 1]) x++;
          d += 'M' + (s + q) + ' ' + (y + q) + 'h' + (x - s + 1) + 'v1h-' + (x - s + 1) + 'z';
        }
      });
      return { d: d, size: qr.size + q * 2 };
    }
    return { encode: encode, svgPath: svgPath, capacity: capacity, rs: rs, formatBits: formatBits, versionBits: versionBits, alignPos: alignPos, utf8: utf8, EC_M: EC_M, MAXV: MAXV };
  })();
  Model.QR = QR;

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || !window.Cade) return;
  // @@UI@@
})();
