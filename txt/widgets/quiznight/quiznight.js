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
    function usedBy(G, pid, k, v) { return Object.keys(G.pl).some(function (o) { return o !== pid && !G.out[o] && G.pl[o][k] === v; }); }
    function profile(G, pid, d) {
      var e = G.pl[pid];
      if (!e || G.out[pid]) return 'not playing';
      d = d && typeof d === 'object' ? d : {};
      // a color or avatar another player already has is refused (the player keeps theirs)
      if (d.c != null) { var c = clampInt(d.c, 0, NCOLORS - 1, e.c); if (!usedBy(G, pid, 'c', c)) e.c = c; }
      if (d.av != null) { var av = clampInt(d.av, 0, AVATARS.length - 1, e.av); if (!usedBy(G, pid, 'av', av)) e.av = av; }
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
      var Q = qAt(G, i), row = S.per[i] || {}, res = {}, fast = null;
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
          // the ranks before this question (none while everyone was still on zero: no moves to show)
          var pt = score(G, i - 1).tot;
          if (Object.keys(pt).some(function (p) { return pt[p]; })) v.pr = ranks(G, pt).rk;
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
    // A picture embedded in an imported JSON file (re-encoded smaller on import): up to ~2 MB.
    var BIG_IMG = 2800000;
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
          r.qs.forEach(function (q, qi) { var o = sq[qi]; if (o && !q.img && validImg(o.img, BIG_IMG)) q.bigImg = o.img; });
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
  // =========================================================================
  // UI — the panel. Modes: loading, home, join, msg, lib (the quiz library and editor,
  // quiznight-editor.js), game (host stage, player phone, or pass and play). A screen is
  // built when it changes and patched in place otherwise ([data-p] slots), so a typed
  // answer or a focused button is never rebuilt under the player's hands.
  // =========================================================================
  Cade.loadCSS('quiznight.css');
  var NET_URL = Cade.asset('../partynet/partynet.js');
  var PACKS_URL = Cade.asset('quiznight-packs.js');
  var EDITOR_URL = Cade.asset('quiznight-editor.js');
  var GAME = 'quiznight', PANEL_ID = 'quiznight-panel', NAME = 'Quiz Night', EMOJI = '🛎️', TITLE = EMOJI + ' ' + NAME;
  var K_NAME = 'cade-quiznight-name', K_ME = 'cade-quiznight-me', K_GAMES = 'cade-quiznight-games', K_SEL = 'cade-quiznight-sel',
    K_RAND = 'cade-quiznight-random', K_OPT = 'cade-quiznight-opt', K_PP = 'cade-quiznight-pp', K_HBAK = 'cade-quiznight-hostbak', K_SHADOW = 'cade-quiznight-lib', K_IMG = 'cade-quiznight-img-';
  var SS_OPEN = 'cade-quiznight-open', SS_LINK = 'cade-quiznight-link';
  var LIB_MAX = 180000, MAX_GAMES = 12, GAME_TTL = 2 * 86400000, MAX_PLAYERS = 16, PP_MAX = 12;
  var OPT_HUE = ['blue', 'amber', 'teal', 'pink'];
  var PN = null, netP = null, packsP = null, edP = null;
  var U = null;     // the open panel
  var X = null;     // the game it shows: { host, pp, s (PartyNet session), view, M (host model), … }
  var LIB = null, blob = null, libP = null, shadowT = 0;
  var imgs = {}, imgWait = {};   // pictures kept on this device, by 'idb:<key>'

  function loadScript(url, global) {
    if (window[global]) return Promise.resolve(window[global]);
    return new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = url; sc.async = true;
      sc.onload = function () { if (window[global]) res(window[global]); else rej(new Error(global + ' missing')); };
      sc.onerror = function () { rej(new Error('Could not load ' + url)); };
      document.head.appendChild(sc);
    });
  }
  function loadNet() {
    if (!netP) netP = loadScript(NET_URL, '__PartyNet').then(function (x) { PN = x; return x; }, function (e) { netP = null; throw e; });
    return netP;
  }
  function loadPacks() { if (!packsP) packsP = loadScript(PACKS_URL, '__QuizNightPacks').catch(function () { packsP = null; return []; }); return packsP; }
  function loadEditor() { if (!edP) edP = loadScript(EDITOR_URL, '__QuizNightEditor').catch(function (e) { edP = null; throw e; }); return edP; }

  // ---------------------------------------------------------------- small helpers
  function noop() { /* nothing */ }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg, type, ms) { try { Cade.showToast(msg, type || 'info', ms || 2400); } catch (e) { /* ignore */ } }
  function sget(k, d) { try { var v = JSON.parse(Cade.store.get(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function sset(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } }
  function fine() { try { return matchMedia('(pointer: fine)').matches; } catch (e) { return true; } }
  function reduced() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallbackCopy(t); });
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  function ago(t) {
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 90) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }
  function fmtDate(t) { try { return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; } }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function pts(n) { return Model.fmtNum(n); }
  function signed(n) { return n > 0 ? '+' + pts(n) : n < 0 ? pts(n) : '0'; }
  function secs(ms) { return (ms / 1000).toFixed(1) + ' s'; }
  var ICONS = {
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    share: '<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14a5 5 0 0 1 3 5"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    skip: '<path d="M6 5l9 7-9 7z"/><path d="M18 5v14"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h5"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    down: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    up: '<path d="M12 19V6"/><path d="M7 11l5-5 5 5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'
  };
  function icon(n, sz) {
    sz = sz || 16;
    return '<svg class="qn-i" viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  }
  function btn(a, label, o) {
    o = o || {};
    return '<button type="button" class="qn-btn' + (o.cls ? ' ' + o.cls : '') + '" data-a="' + a + '"' + (o.data || '') + (o.disabled ? ' disabled' : '') +
      (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + (o.primary ? ' data-primary="1"' : '') + '>' +
      (o.icon ? icon(o.icon, o.isz || 15) : '') + (label ? '<span>' + label + '</span>' : '') + (o.kbd ? '<kbd class="qn-kbd">' + o.kbd + '</kbd>' : '') + '</button>';
  }
  var SHAPE_SVG = ['<circle cx="12" cy="12" r="8.5"/>', '<path d="M12 3l9.5 17h-19z"/>', '<rect x="4" y="4" width="16" height="16" rx="1.5"/>', '<path d="M12 2l10 10-10 10L2 12z"/>'];
  function shape(i, sz) { return '<svg class="qn-shape" viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="currentColor" aria-hidden="true">' + SHAPE_SVG[i] + '</svg>'; }
  function colorHex(c) { var C = PN && PN.COLORS; return C && C[c] ? C[c].hex : '#6b7280'; }
  function avatar(p, cls) {
    p = p || { c: 7, av: 0 };
    return '<span class="qn-av' + (cls ? ' ' + cls : '') + '" style="--pc:' + colorHex(p.c) + '" aria-hidden="true">' + (Model.AVATARS[p.av] || '🙂') + '</span>';
  }
  function nameHtml(p) { return '<span class="qn-pn" style="--pc:' + colorHex(p ? p.c : 7) + '">' + esc(p ? p.n : 'Someone') + '</span>'; }
  function typeChip(t) { return '<span class="qn-tchip qn-t-' + t + '">' + esc(Model.TYPE_SHORT[t] || '') + '</span>'; }
  function remain(v, now) { if (!v || !v.dl) return null; return Math.max(0, v.dl - (v.ps || now)); }

  // ---------------------------------------------------------------- this device
  function myName() { return PN ? PN.cleanName(Cade.store.get(K_NAME) || '') : String(Cade.store.get(K_NAME) || '').trim().slice(0, 24); }
  function myLook() {
    var m = sget(K_ME, null);
    if (!m || typeof m !== 'object') { m = { c: Math.floor(Math.random() * Model.NCOLORS), av: Math.floor(Math.random() * Model.AVATARS.length) }; sset(K_ME, m); }
    return { c: Math.max(0, Math.min(Model.NCOLORS - 1, m.c | 0)), av: Math.max(0, Math.min(Model.AVATARS.length - 1, m.av | 0)) };
  }
  function payloadOf(party) { var u = PN.joinUrl(party, 'x'); return u.slice(u.indexOf('#party=') + 7); }
  function linkOf(party) { return PN.joinUrl(party, location.origin + location.pathname); }
  function games() {
    var a = sget(K_GAMES, []), cut = Date.now() - GAME_TTL;
    return Array.isArray(a) ? a.filter(function (g) { return g && typeof g.p === 'string' && typeof g.id === 'string' && +g.at > cut; }) : [];
  }
  function noteGame(party, fields) {
    var list = games(), e = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === party.id) { e = list.splice(i, 1)[0]; break; }
    e = e || { id: party.id, p: payloadOf(party), local: party.db === 'local' };
    for (var k in fields) e[k] = fields[k];
    e.at = Date.now();
    list.unshift(e);
    sset(K_GAMES, list.slice(0, MAX_GAMES));
  }
  function dropGame(id) { sset(K_GAMES, games().filter(function (g) { return g.id !== id; })); }
  function gameEntry(id) { return games().filter(function (g) { return g.id === id; })[0] || null; }
  function lastOpt(local) {
    var o = sget(K_OPT, {}) || {};
    return { speed: local ? o.speedLocal !== false : !!o.speedSync, streak: o.streak !== false, neg: !!o.neg, board: o.board === 'round' ? 'round' : 'each', auto: o.auto !== false };
  }
  function keepOpt(opt, local) {
    var o = sget(K_OPT, {}) || {};
    o.streak = opt.streak; o.neg = opt.neg; o.board = opt.board; o.auto = opt.auto;
    if (local) o.speedLocal = opt.speed; else o.speedSync = opt.speed;
    sset(K_OPT, o);
  }

  // ---------------------------------------------------------------- the quiz library (synced)
  // Cade.syncedBlob is whole-blob last-write-wins: this device keeps its own copy (a shadow
  // in IndexedDB) and merges it with whatever arrives, per quiz, so edits made on two
  // devices both survive.
  function libLoad() {
    if (libP) return libP;
    try { blob = Cade.syncedBlob('quiznight', { onChange: libRemote }); } catch (e) { blob = null; }
    var cur = Model.libNorm(blob ? blob.get() : null);
    LIB = LIB ? Model.libMerge(LIB, cur, Date.now()) : cur;
    libP = Promise.resolve().then(function () { return Cade.idbStore.get(K_SHADOW); }).catch(function () { return null; }).then(function (raw) {
      var sh = null;
      try { sh = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { sh = null; }
      if (sh && typeof sh === 'object') {
        LIB = Model.libMerge(LIB, sh, Date.now());
        if (!Model.same(Model.libMerge(cur, cur, Date.now()), LIB)) libPersist();
      }
      return LIB;
    });
    return libP;
  }
  function libRemote(data) {
    var remote = Model.libNorm(data);
    LIB = Model.libMerge(LIB || Model.libEmpty(), remote, Date.now());
    if (!Model.same(LIB, Model.libMerge(remote, remote, Date.now()))) libPersist(); else libShadow();
    if (!U) return;
    if (U.ed && U.ed.remote) U.ed.remote();
    else if (U.mode === 'home') { U.key = ''; render(); }
  }
  function libShadow() {
    clearTimeout(shadowT);
    shadowT = setTimeout(function () { shadowT = 0; try { Promise.resolve(Cade.idbStore.set(K_SHADOW, JSON.stringify(LIB))).catch(noop); } catch (e) { /* ignore */ } }, 400);
  }
  function libFlush() { if (shadowT) { clearTimeout(shadowT); shadowT = 0; try { Promise.resolve(Cade.idbStore.set(K_SHADOW, JSON.stringify(LIB))).catch(noop); } catch (e) { /* ignore */ } } }
  function libPersist() { if (blob) { try { blob.set(Model.copy(LIB)); } catch (e) { /* ignore */ } } libShadow(); }
  // Save one quiz; false when the library would get too big to sync.
  function libSave(z) {
    var before = LIB.qz[z.id] ? Model.copy(LIB.qz[z.id]) : null, had = LIB.gone[z.id];
    var saved = Model.libPut(LIB, z, Date.now());
    if (Model.libSize(LIB) > LIB_MAX) {
      if (before) LIB.qz[z.id] = before; else delete LIB.qz[z.id];
      if (had) LIB.gone[z.id] = had;
      return false;
    }
    libPersist();
    return saved;
  }
  function libRemove(id) { if (Model.libDel(LIB, id, Date.now())) { libPersist(); if (selGet() === id) selSet(''); return true; } return false; }

  // ---------------------------------------------------------------- which quiz
  function packs() { return window.__QuizNightPacks || []; }
  function selGet() { return Cade.store.get(K_SEL) || ''; }
  function selSet(id) { try { Cade.store.set(K_SEL, id || ''); } catch (e) { /* ignore */ } }
  function quizById(id) {
    if (!id) return null;
    if (id.indexOf('pack:') === 0) { var p = packs().filter(function (x) { return 'pack:' + x.id === id; })[0]; return p ? p.quiz : null; }
    if (id === 'random') { var r = sget(K_RAND, null); return r && Array.isArray(r.rounds) ? Model.cleanQuiz(r) : null; }
    return LIB && LIB.qz[id] ? LIB.qz[id] : null;
  }
  function selQuiz() { return quizById(selGet()) || (packs()[0] ? packs()[0].quiz : null); }
  function selId() { var id = selGet(); return quizById(id) ? id : (packs()[0] ? 'pack:' + packs()[0].id : ''); }
  function quizIcon(id) {
    if (id && id.indexOf('pack:') === 0) { var p = packs().filter(function (x) { return 'pack:' + x.id === id; })[0]; return p ? p.icon : '📦'; }
    return id === 'random' ? '🎲' : '📝';
  }
  function quizSummary(z) {
    if (!z) return '';
    var play = Model.forPlay(z), n = Model.count(play), r = play.rounds.length;
    return plural(n, 'question') + (r > 1 ? ' · ' + plural(r, 'round') : '') + ' · ' + Model.typesOf(play).map(function (t) { return Model.TYPE_SHORT[t]; }).join(', ');
  }

  // ---------------------------------------------------------------- pictures on this device
  function imgGet(ref) {
    if (!Model.validImgRef(ref)) return Promise.resolve(null);
    if (imgs[ref] !== undefined) return Promise.resolve(imgs[ref]);
    if (!imgWait[ref]) {
      imgWait[ref] = Promise.resolve().then(function () { return Cade.idbStore.get(K_IMG + ref.slice(4)); }).catch(function () { return null; }).then(function (v) {
        imgs[ref] = typeof v === 'string' && v.indexOf('data:image/') === 0 ? v : null;
        delete imgWait[ref];
        return imgs[ref];
      });
    }
    return imgWait[ref];
  }
  function imgPut(data) {
    var ref = 'idb:' + Model.newId('i');
    imgs[ref] = data;
    return Promise.resolve().then(function () { return Cade.idbStore.set(K_IMG + ref.slice(4), data); }).then(function () { return ref; });
  }
  // The best picture this device has for a question: its own big one, else the inline one, else the thumbnail.
  function picOf(Q, done) {
    if (!Q || !Q.img) return '';
    if (Model.validImgRef(Q.img)) {
      if (imgs[Q.img]) return imgs[Q.img];
      if (imgs[Q.img] === undefined) imgGet(Q.img).then(function (v) { if (v && done) done(); });
      return Q.th || '';
    }
    return Q.img;
  }

  // ---------------------------------------------------------------- the connection
  function validG(g) { return !!g && typeof g === 'object' && g.v === 1 && !!g.quiz && Array.isArray(g.flat) && /^(lobby|round|q|lock|reveal|board|final)$/.test(g.phase) && !!g.pl; }
  function validView(v) { return !!v && typeof v === 'object' && v.v === 1 && /^(lobby|round|q|lock|reveal|board|final)$/.test(v.ph) && !!v.pl && !!v.opt; }
  function present(x) {
    if (x.pp) return Model.active(x.M);
    return x.roster.filter(function (p) { return !p.host && !p.left && p.on; }).map(function (p) { return p.id; });
  }
  // The host publishes its whole game (kept, never sent) and the public view.
  function commit(x) {
    var G = x.M, v = Model.view(G);
    if (x.pp) ppSaveSoon();
    else {
      G.sv = (G.sv || 0) + 1;   // a save counter: the newest copy wins when the host comes back
      x.s.setSecret(G);
      try { x.s.setState(v); } catch (e) { toast('This quiz is too big to share — try one with fewer pictures', 'error'); }
    }
    x.view = v;
    onView(x);
  }
  function hostIntent(x, it, pl) {
    var r = Model.handle(x.M, it, pl, present(x), x.s.now());
    if (r === true) commit(x);
    return r;
  }
  function hostRoster(x) {
    if (!x.M) return;
    var pl = x.roster.filter(function (p) { return !p.host && !p.left; }).map(function (p) { return { id: p.id, name: p.name, color: p.color }; });
    var changed = Model.seat(x.M, pl);
    var G = x.M;
    if (G.phase === 'q' && G.opt.auto && Model.qAt(G, G.cur).t !== 'buzz' && Model.allIn(G, present(x))) { Model.lock(G, x.s.now()); changed = true; }
    if (changed) commit(x);
  }
  function connectTo(party, role, name, M) {
    disconnect();
    var host = role === 'host';
    var x = X = { party: party, host: host, pp: false, s: null, view: null, roster: [], status: 'connecting', meta: null, M: M || null,
      away: {}, onlineAt: 0, t0: Date.now(), mine: {}, sending: {}, prof: '', noted: '', locked: false, kept: {}, seenK: 0, seenRev: '' };
    var e0 = gameEntry(party.id);
    if (e0 && e0.locked) x.locked = true;
    var mine = function (f) { return function () { if (X === x && U) return f.apply(null, arguments); return undefined; }; };
    var opts = {
      party: party, role: role, name: name || undefined, mode: 'host', listen: 'own', throttle: 150,
      meta: host ? { max: MAX_PLAYERS, title: name || 'Host' } : undefined,
      onStatus: mine(function (st) { x.status = st; if (st === 'online' && !x.onlineAt) x.onlineAt = Date.now(); if (st !== 'online') x.onlineAt = 0; render(); }),
      onRoster: mine(function (list) {
        var now = Date.now();
        list.forEach(function (p) { if (p.on || p.left) delete x.away[p.id]; else if (!x.away[p.id]) x.away[p.id] = now; });
        x.roster = list;
        if (x.host) hostRoster(x);
        render();
      }),
      onMeta: mine(function (m) { x.meta = m; render(); }),
      onState: mine(function (v) { if (x.host) return; x.view = validView(v) ? v : null; onView(x); }),
      onEnd: mine(function () { finished('ended'); }),
      onKicked: mine(function () { finished('kicked'); }),
      onError: mine(function (code) { finished(code); })
    };
    if (host) opts.onIntent = function (it, pl) { return X === x && x.M ? hostIntent(x, it, pl) : 'closed'; };
    try { x.s = PN.connect(opts); } catch (e) { X = null; showMsg('bad'); return; }
    noteGame(party, { role: role, title: M ? M.quiz.title : (e0 && e0.title) || '' });
    ssSet(SS_OPEN, payloadOf(party));
    ssDel(SS_LINK);
    setMode('game');
    x.s.start().then(function () {
      if (X !== x) return;
      if (host) {
        if (!x.M) x.M = hostRestore(party, validG(x.s.secret) ? x.s.secret : null) || Model.create(selQuiz(), lastOpt(party.db === 'local'));
        x.roster = x.s.roster();
        hostRoster(x);
        commit(x);
      }
      render();
    }, function (e) { if (X === x) finished(e && e.code === 'busy' ? 'busy' : 'error'); });
  }
  // The host's game is saved by PartyNet (to IndexedDB, a moment after each change); a page
  // that goes away (a reload) can beat that write. So the host also keeps a synchronous copy
  // when the page hides, and on the way back the newer of the two wins.
  function hostBackup() {
    var x = X;
    if (!x || !x.host || x.pp || !x.M || !x.party) return;
    try { var s = JSON.stringify({ p: x.party.id, G: x.M }); if (s.length < 400000) Cade.store.set(K_HBAK, s); } catch (e) { /* ignore */ }
  }
  function hostRestore(party, sec) {
    var b = sget(K_HBAK, null);
    if (b && b.p === party.id && validG(b.G) && (!sec || (+b.G.sv || 0) > (+sec.sv || 0))) return b.G;
    return sec;
  }
  function disconnect() {
    var x = X;
    X = null;
    if (U) { U.ppTurn = null; U.peek = 0; }
    if (x && x.pp) ppFlush();
    if (x && x.s) { try { x.s.close(); } catch (e) { /* ignore */ } }
  }
  // The game is over for this tab: the host ended it, we were removed, or couldn't get in.
  function finished(code) {
    var x = X;
    if (!x) return;
    var hostName = hostLabel(x);
    if (code === 'ended') { dropGame(x.party.id); PN.forget(x.party); }
    else if (code !== 'busy' && code !== 'error') { if (!PN.idsHere(x.party).length) dropGame(x.party.id); }
    if (code !== 'error') ssDel(SS_OPEN);
    disconnect();
    U.retry = code === 'error' || code === 'busy' ? x.party : null;
    showMsg(code, hostName);
  }
  function hostLabel(x) {
    if (x.pp) return 'You';
    var h = null;
    x.roster.forEach(function (p) { if (p.host) h = p; });
    return (h && h.name) || (x.meta && x.meta.title) || 'The host';
  }
  function onView(x) {
    var v = x.view;
    if (v) {
      if (!x.host) {
        var me = v.pl[x.s.me], look = myLook();
        if (me && x.prof !== v.g + ':' + look.c + ':' + look.av && (me.c !== look.c || me.av !== look.av)) {
          x.prof = v.g + ':' + look.c + ':' + look.av;
          x.s.intent('profile', { c: look.c, av: look.av }).then(noop, noop);
        }
        if (v.ph === 'q' && v.k && x.seenK !== v.k) { if (x.seenK && Date.now() - x.t0 > 1500) vibrate(25); x.seenK = v.k; }
        var rk = v.rev && v.k ? v.g + ':' + v.k : '';
        if (v.ph === 'reveal' && rk && x.seenRev !== rk) {
          x.seenRev = rk;
          var mr = v.rev.res[x.s.me];
          if (mr && Date.now() - x.t0 > 1500) vibrate(mr.ok ? [30, 60, 30] : 60);
        }
      }
      var sig = v.ph + ':' + v.g + ':' + hostLabel(x);
      if (!x.pp && x.noted !== sig) { x.noted = sig; noteGame(x.party, { role: x.host ? 'host' : 'guest', title: v.t, phase: v.ph, hostName: hostLabel(x), locked: x.locked }); }
      minLabel();
    }
    render();
  }
  // A host action, applied to the model (host and pass and play).
  function hostAct(type, data) {
    var x = X;
    if (!x || !x.host || !x.M) return 'closed';
    var r = Model.act(x.M, type, data || {}, x.pp ? Date.now() : x.s.now(), present(x));
    if (r === true) commit(x);
    else if (r !== 'game over') toast(why(r), 'error');
    return r;
  }
  var WHY = {
    'no players': 'Wait for at least one player to join.', 'no questions': 'This quiz has no playable questions yet.',
    late: 'Too late — time was up.', closed: 'Answers are locked.', stale: 'That question has passed.', already: 'You already answered.',
    paused: 'The game is paused.', 'locked out': 'You’re locked out of this one.', invalid: 'That answer didn’t look right.',
    'not playing': 'You’re not in this game.', timeout: 'Still sending — check your connection.', 'too big': 'That was too big to send.',
    'nobody is answering': 'Nobody is answering yet.', 'not open': 'The question isn’t open.'
  };
  function why(r) { return WHY[r] || 'That didn’t work (' + r + ').'; }

  // ---------------------------------------------------------------- pass and play (one device, no network)
  var ppT = 0;
  function ppLoad() {
    var o = sget(K_PP, null);
    return o && validG(o.G) ? o : null;
  }
  function ppSaveSoon() { clearTimeout(ppT); ppT = setTimeout(ppFlush, 300); }
  function ppFlush() {
    clearTimeout(ppT); ppT = 0;
    var x = X;
    if (x && x.pp && x.M) sset(K_PP, { G: x.M, at: Date.now() });
  }
  function ppStart(G) {
    disconnect();
    var x = X = { pp: true, host: true, party: null, s: null, view: null, roster: [], status: 'online', M: G, away: {}, mine: {}, sending: {}, t0: Date.now() };
    ssDel(SS_OPEN);
    setMode('game');
    commit(x);
  }
  function ppNew() {
    var z = selQuiz();
    if (!z) { toast('Pick a quiz first'); return; }
    var G = Model.create(z, Object.assign(lastOpt(true), { speed: false, pp: true }));
    ppStart(G);
  }
  function ppAdd(name) {
    var x = X, G = x && x.M;
    if (!G) return;
    name = Model.txt(name, 24);
    if (!name) { toast('Type a name first'); return; }
    if (Model.active(G).length >= PP_MAX) { toast('That’s the most players for one device'); return; }
    var used = {};
    Model.active(G).forEach(function (p) { used[G.pl[p].c] = 1; });
    var c = 0;
    while (c < Model.NCOLORS - 1 && used[c]) c++;
    Model.seat(G, [{ id: 'pp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name, color: c }]);
    commit(x);
  }

  // ---------------------------------------------------------------- the panel
  function open() {
    try { Cade.closeAllMenus(); } catch (e) { /* ignore */ }
    if (document.getElementById(PANEL_ID)) {
      if (U && String(location.hash || '').indexOf('party=') >= 0) { route(); return; }   // a link opened while it's up
      close();
      return;
    }
    var el = Cade.mkPanel(PANEL_ID, TITLE,
      '<div class="qn" tabindex="-1"><div class="qn-bar" hidden></div><div class="qn-banner" role="status" hidden></div>' +
      '<div class="qn-main"></div><div class="qn-scrim" hidden></div><div class="qn-sheet" hidden></div></div>');
    var root = el.querySelector('.qn');
    U = { el: el, root: root, bar: root.querySelector('.qn-bar'), banner: root.querySelector('.qn-banner'), main: root.querySelector('.qn-main'),
      scrim: root.querySelector('.qn-scrim'), sheet: root.querySelector('.qn-sheet'),
      mode: 'loading', key: '', barH: '', bannerT: '', sheetKind: '', armed: '', armT: 0, msg: null, msgN: 0, joinParty: null, joinNote: '',
      tickT: 0, raf: 0, confRaf: 0, retry: null, present: false, ppTurn: null, peek: 0, ed: null, pickFor: '', clockK: '', clockS: -1, inside: false };
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = minText;
    el._onClose = cleanup;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('keydown', onKey);
    root.addEventListener('submit', function (e) { e.preventDefault(); });
    root.addEventListener('focusin', onFocusIn);
    document.addEventListener('pointerdown', onDocDown, true);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('pagehide', onHide);
    U.tickT = setInterval(tick, 250);
    route();
    if (fine()) setTimeout(function () { try { if (U && !root.contains(document.activeElement)) root.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 0);
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function cleanup() {
    if (!U) return;
    var u = U;
    if (u.ed) { try { u.ed.unmount(); } catch (e) { /* ignore */ } u.ed = null; }
    hostBackup();
    disconnect();   // this tab stays in the game: reopening (or a reload) rejoins it
    clearInterval(u.tickT); clearTimeout(u.armT);
    if (u.raf) cancelAnimationFrame(u.raf);
    if (u.confRaf) cancelAnimationFrame(u.confRaf);
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('pointerdown', onDocDown, true);
    document.removeEventListener('fullscreenchange', onFs);
    window.removeEventListener('pagehide', onHide);
    try { if (document.fullscreenElement === u.el) document.exitFullscreen().catch(noop); } catch (e) { /* ignore */ }
    libFlush();
    U = null;
    try { if (!solo()) Cade.editor.focus(); } catch (e) { /* ignore */ }
  }
  // Keyboard focus stays in the panel while you use it: a re-render that removes the focused
  // button (Next, Kick, a sheet closing) hands focus to the panel itself, not the page, so
  // Escape, Space and the other keys keep working. Clicking elsewhere lets it go.
  function onFocusIn() { if (U) U.inside = true; }
  function onDocDown(e) { if (U && !U.root.contains(e.target)) U.inside = false; }
  function keepFocus() {
    if (!U || !U.inside) return;
    var a = document.activeElement;
    if (!a || a === document.body || a === document.documentElement) { try { U.root.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function onHide() { ppFlush(); libFlush(); hostBackup(); if (U && U.ed && U.ed.flush) U.ed.flush(); }
  function hiddenNow() { return !U || document.hidden || !!(Cade.isMinimized && Cade.isMinimized(U.el)); }
  function onVis() { if (!U) return; if (document.hidden) hostBackup(); else render(); }
  function onRestore() { if (U) { U.key = ''; render(); } }
  function onFs() { if (U) setPresent(document.fullscreenElement === U.el); }
  function setPresent(on) {
    if (!U || U.present === on) return;
    U.present = on;
    U.el.classList.toggle('qn-present', on);
    U.barH = ''; U.key = ''; render();
  }
  function togglePresent() {
    var el = U.el, fs = document.fullscreenElement;
    if (fs === el) { document.exitFullscreen().catch(function () { setPresent(false); }); return; }
    if (U.present) { setPresent(false); return; }
    if (el.requestFullscreen) el.requestFullscreen().then(function () { setPresent(true); }, function () { setPresent(true); });
    else setPresent(true);
  }
  function minText() {
    var x = X, v = x && x.view;
    if (v && v.ph === 'q' && !x.host) return EMOJI + (myAnswer(v) != null || (v.st && v.st[x.s.me]) ? ' Locked in' : ' Your turn to answer');
    if (v && (v.ph === 'q' || v.ph === 'lock' || v.ph === 'reveal' || v.ph === 'board')) return EMOJI + ' Question ' + (v.i + 1) + ' of ' + v.nq;
    if (v && v.ph === 'final') return EMOJI + ' Final results';
    return TITLE;
  }
  function minLabel() { if (U && U.el.__dockChip && Cade.isMinimized && Cade.isMinimized(U.el)) U.el.__dockChip.textContent = minText(); }

  // Where to go when the panel opens: an invite link in the address bar, this tab's
  // pending link or open game (a reload), else the start screen.
  function route() {
    setMode('loading');
    Promise.all([loadNet(), loadPacks(), libLoad()]).then(function () {
      if (!U) return;
      var r = PN.takeLink(GAME);
      if (r && !r.ok) { showMsg(r.why === 'game' ? 'game' : r.why === 'version' ? 'version' : 'bad'); return; }
      if (r && r.ok) { arrive(r.party); return; }
      var pend = ssGet(SS_LINK), p = pend && PN.decodeLink(pend, GAME);
      if (p) { arrive(p); return; }
      ssDel(SS_LINK);
      var cur = ssGet(SS_OPEN), q = cur && PN.decodeLink(cur, GAME);
      if (q) { arrive(q); return; }
      ssDel(SS_OPEN);
      setMode('home');
    }, function () { if (U) showMsg('load'); });
  }
  function arrive(party) {
    if (X && X.party && X.party.id === party.id && X.s && !X.s.closed) { ssDel(SS_LINK); setMode('game'); return; }
    var hostHere = PN.hostHere(party);
    if (hostHere && !PN.inUse(party, PN.HOST)) { connectTo(party, 'host', null); return; }
    if (PN.knownPid(party)) { connectTo(party, 'guest', null); return; }
    disconnect();
    U.joinParty = party;
    U.joinNote = hostHere ? 'You’re hosting this game in another tab. Join here as a player?' : '';
    ssSet(SS_LINK, payloadOf(party));
    setMode('join');
  }

  // ---------------------------------------------------------------- rendering
  function setMode(m) {
    if (!U) return;
    if (U.mode === 'lib' && m !== 'lib' && U.ed) { try { U.ed.unmount(); } catch (e) { /* ignore */ } U.ed = null; }
    U.mode = m; closeSheet(); disarm(); render();
  }
  function showMsg(code, name) { if (!U) return; U.msg = { code: code, name: name || '' }; U.msgN++; setMode('msg'); }
  function screen() {
    if (U.mode !== 'game') return U.mode;
    var x = X, v = x && x.view;
    if (!x) return 'home';
    if (!v) return 'connecting';
    if (x.pp && U.ppTurn && v.ph === 'q') return 'pp-ans';
    var pre = x.host ? 'h-' : 'g-';
    if (!x.host && !v.pl[x.s.me] && v.ph !== 'final') return 'g-wait';
    switch (v.ph) {
      case 'lobby': return pre + 'lobby';
      case 'round': return pre + 'round';
      case 'q': case 'lock': return pre + 'q';
      case 'reveal': return pre + 'reveal';
      case 'board': return pre + 'board';
      case 'final': return pre + 'final';
    }
    return 'connecting';
  }
  function screenKey(sc) {
    var v = X && X.view, b = v ? v.g + ':' + v.k : '';
    switch (sc) {
      case 'h-lobby': case 'g-lobby': return sc + ':' + v.g + (X.pp ? ':pp' : '');
      case 'h-round': case 'g-round': return sc + ':' + v.g + ':' + v.ri + ':' + v.rf;
      case 'h-q': return sc + ':' + b + ':' + (U.present ? 1 : 0);
      case 'g-q': return sc + ':' + b + ':' + gState(v);
      case 'pp-ans': return sc + ':' + b + ':' + U.ppTurn;
      case 'h-reveal': case 'g-reveal': case 'h-board': case 'g-board': return sc + ':' + b + ':' + (U.present ? 1 : 0);
      case 'h-final': case 'g-final': return sc + ':' + v.g + ':' + (U.present ? 1 : 0);
      case 'msg': return 'msg:' + U.msgN;
      default: return sc;
    }
  }
  function render() {
    if (!U) return;
    var sc = screen(), key = screenKey(sc);
    renderBar(sc);
    renderBanner();
    U.el.classList.toggle('qn-ingame', U.mode === 'game' && !!X);
    if (sc === 'lib') { renderLib(); keepFocus(); return; }
    if (key !== U.key) {
      U.key = key;
      U.clockK = ''; U.clockS = -1;
      if (U.confRaf) { cancelAnimationFrame(U.confRaf); U.confRaf = 0; }
      U.main.className = 'qn-main' + (FIT[sc] ? ' qn-fit' : '') + (STAGE[sc] ? ' qn-onstage' : '');
      U.main.innerHTML = (BUILD[sc] || BUILD.loading)();
      U.main.scrollTop = 0;
      if (AFTER[sc]) AFTER[sc]();
    }
    if (PATCH[sc]) PATCH[sc]();
    if (U.sheetKind) fillSheet();
    clock();
    keepFocus();
  }
  // Fill a [data-p] slot only when its HTML changed; keep keyboard focus on the same control.
  function fill(name, html) {
    var el = U.main.querySelector('[data-p="' + name + '"]');
    if (!el || el.__h === html) return el;
    var f = document.activeElement, sels = [];
    if (f && el.contains(f) && f.getAttribute('data-a')) {
      var base = '[data-a="' + f.getAttribute('data-a') + '"]';
      if (f.getAttribute('data-v') != null) sels.push(base + '[data-v="' + f.getAttribute('data-v') + '"]');
      sels.push(base);
    }
    el.__h = html;
    el.innerHTML = html;
    for (var i = 0; i < sels.length; i++) {
      var g = null;
      try { g = el.querySelector(sels[i]); } catch (e) { g = null; }
      if (g && !g.disabled) { g.focus({ preventScroll: true }); break; }
    }
    return el;
  }
  function q(sel) { return U ? U.main.querySelector(sel) : null; }

  function renderBar(sc) {
    var x = X, inGame = U.mode === 'game' && !!x;
    U.bar.hidden = !inGame;
    if (!inGame) { U.barH = ''; return; }
    var v = x.view, where = 'Connecting…';
    if (v) {
      if (v.ph === 'lobby') where = (x.pp ? 'Pass and play · ' : '') + 'Getting ready';
      else if (v.ph === 'final') where = 'Final results';
      else if (v.ph === 'round') where = 'Round ' + (v.ri + 1) + ' of ' + v.nr;
      else where = 'Question ' + (v.i + 1) + ' of ' + v.nq + (v.nr > 1 && v.q ? ' · round ' + (v.q.ri + 1) : '');
      if (v.t) where = v.t + ' · ' + where;
    }
    var h = '<span class="qn-where">' + esc(where) + '</span>';
    if (!x.pp) {
      var n = x.roster.filter(function (p) { return !p.left && !p.host; }).length;
      var stl = x.status === 'online' ? 'Online' : x.status === 'offline' ? 'Offline' : 'Connecting';
      h += '<button type="button" class="qn-chip" data-a="players" aria-label="Players: ' + n + ' — ' + stl + '" title="' + stl + '"><span class="qn-sd is-' + x.status + '"></span>' + icon('users', 14) + '<span class="qn-num">' + n + '</span></button>';
    } else {
      h += '<button type="button" class="qn-chip" data-a="players" aria-label="Players">' + icon('users', 14) + '<span class="qn-num">' + (v ? Object.keys(v.pl).length : 0) + '</span></button>';
    }
    if (x.host) h += '<button type="button" class="qn-ib" data-a="present" aria-pressed="' + U.present + '" aria-label="' + (U.present ? 'Leave full screen' : 'Present full screen') + '" title="' + (U.present ? 'Leave full screen (F)' : 'Present full screen (F)') + '">' + icon(U.present ? 'shrink' : 'screen', 17) + '</button>';
    h += '<button type="button" class="qn-ib" data-a="menu" aria-label="Game menu" aria-haspopup="menu" title="Game menu">' + icon('more', 18) + '</button>';
    if (h !== U.barH) { U.barH = h; U.bar.innerHTML = h; }
  }
  function renderBanner() {
    var x = X, t = '';
    if (U.mode === 'game' && x && !x.pp) {
      var v = x.view;
      if (x.status === 'offline') t = 'You’re offline. ' + (x.host ? 'Players wait until you’re back.' : 'Your answers go out when you’re back.');
      else if (!x.host && v && x.party.db !== 'local' && x.onlineAt && Date.now() - x.onlineAt > 3000) {
        var h = null;
        x.roster.forEach(function (p) { if (p.host) h = p; });
        if (h && !h.on) t = h.name + ' (the host) is away — the quiz carries on when they’re back.';
      } else if (!v && x.status === 'online' && Date.now() - x.t0 > 5000) t = 'Waiting for ' + hostLabel(x) + '’s device — the quiz shows up once it’s online.';
      if (!t && v && v.ph === 'q' && v.pz) t = 'Paused — ' + (x.host ? 'resume when you’re ready.' : 'the clock is stopped.');
    } else if (U.mode === 'game' && x && x.pp && x.view && x.view.ph === 'q' && x.view.pz) t = 'Paused.';
    U.banner.hidden = !t;
    if (t !== U.bannerT) { U.bannerT = t; U.banner.textContent = t; }
  }

  // ---------------------------------------------------------------- screens
  var BUILD = {}, AFTER = {}, PATCH = {};
  var FIT = { 'g-q': 1, 'pp-ans': 1 };   // phone screens that fit without scrolling
  var STAGE = { 'h-round': 1, 'h-q': 1, 'h-reveal': 1, 'h-board': 1, 'h-final': 1 };
  BUILD.loading = function () { return '<div class="qn-center qn-muted"><span class="qn-pulse"></span> Opening…</div>'; };
  BUILD.connecting = function () {
    return '<div class="qn-center"><div class="qn-bellart" aria-hidden="true">' + EMOJI + '</div><div class="qn-muted">Connecting to the quiz…</div>' +
      btn('m-home', 'Back to start', { cls: 'qn-quiet' }) + '</div>';
  };
  BUILD['g-wait'] = function () {
    return '<div class="qn-center"><div class="qn-bellart" aria-hidden="true">' + EMOJI + '</div><div class="qn-muted"><span class="qn-pulse"></span> Taking your seat…</div></div>';
  };

  // ---- home
  BUILD.home = function () {
    var h = PN.hosting(), list = games(), name = myName(), id = selId(), z = quizById(id), pp = ppLoad();
    var host = h.can
      ? btn('host', 'Host a quiz', { cls: 'qn-primary qn-wide', icon: 'link' }) +
        '<p class="qn-hint qn-c">Players join on their phones with a link or a QR code.</p>' +
        '<button type="button" class="qn-link" data-a="local">or try it in tabs on this device</button>'
      : '<div class="qn-note"><b>Inviting players uses Sync.</b> The quiz travels through your own Sync database, so turn it on to play across devices (Settings → Devices &amp; sync). Until then, each tab or window of this browser can be a player.</div>' +
        btn('local', 'Try it in tabs on this device', { cls: 'qn-primary qn-wide' });
    var rows = list.map(function (g) {
      var by = g.role === 'host' ? 'you’re hosting' : 'with ' + (g.hostName || 'friends');
      var phase = g.phase === 'final' ? 'finished' : g.phase && g.phase !== 'lobby' ? 'in progress' : 'in the lobby';
      return '<li class="qn-grow"><button type="button" class="qn-gopen" data-a="rejoin" data-id="' + esc(g.id) + '">' +
        '<span class="qn-gic">' + icon(g.role === 'host' ? 'screen' : 'phone', 16) + '</span>' +
        '<span class="qn-gmain"><span class="qn-gname">' + esc((g.title || NAME) + ' · ' + by) + '</span><span class="qn-gsub">' + esc(phase + ' · ' + ago(g.at) + (g.local ? ' · this device' : '')) + '</span></span>' +
        '<span class="qn-ggo">Rejoin</span></button>' +
        '<button type="button" class="qn-ib" data-a="forget" data-id="' + esc(g.id) + '" aria-label="Remove from this list" title="Remove from this list">' + icon('x', 14) + '</button></li>';
    }).join('');
    if (pp) {
      var G = pp.G, st = G.phase === 'final' ? 'finished' : G.phase === 'lobby' ? 'getting ready' : 'question ' + (G.cur + 1) + ' of ' + G.flat.length;
      rows = '<li class="qn-grow"><button type="button" class="qn-gopen" data-a="pp-resume">' +
        '<span class="qn-gic">' + icon('users', 16) + '</span>' +
        '<span class="qn-gmain"><span class="qn-gname">' + esc(G.quiz.title + ' · pass and play') + '</span><span class="qn-gsub">' + esc(st + ' · ' + ago(pp.at)) + '</span></span>' +
        '<span class="qn-ggo">Continue</span></button>' +
        '<button type="button" class="qn-ib' + (U.armed === 'pp-drop' ? ' is-armed' : '') + '" data-a="pp-drop" aria-label="Discard this game" title="Discard this game">' + (U.armed === 'pp-drop' ? 'Discard?' : icon('x', 14)) + '</button></li>' + rows;
    }
    return '<div class="qn-stack qn-home">' +
      '<div class="qn-hero"><div class="qn-heroart" aria-hidden="true"><i>' + shape(0, 14) + '</i><i>' + shape(1, 14) + '</i><i>' + shape(2, 14) + '</i><i>' + shape(3, 14) + '</i></div><div>' +
        '<h2 class="qn-title">' + NAME + '</h2>' +
        '<p class="qn-sub">Host a trivia night on the big screen. Everyone answers on their phone — choices, true or false, typed answers, closest number and buzz-in rounds — and a live scoreboard keeps count.</p></div></div>' +
      '<section class="qn-card qn-quizcard"><div class="qn-lab">The quiz</div>' +
        (z ? '<button type="button" class="qn-qz" data-a="lib"><span class="qn-qzic" aria-hidden="true">' + quizIcon(id) + '</span><span class="qn-qzmain"><span class="qn-qzt">' + esc(z.title) + '</span><span class="qn-qzs">' + esc(quizSummary(z)) + '</span></span><span class="qn-ggo">Change</span></button>'
          : '<button type="button" class="qn-qz" data-a="lib"><span class="qn-qzmain"><span class="qn-qzt">Pick a quiz</span><span class="qn-qzs">Starter packs, a random mix, or your own</span></span><span class="qn-chev">›</span></button>') +
      '</section>' +
      '<label class="qn-field"><span class="qn-lab">Your name</span><input class="qn-in" data-in="name" maxlength="24" autocomplete="nickname" spellcheck="false" placeholder="Shown to players as the host" value="' + esc(name) + '"></label>' +
      '<div class="qn-hostbox">' + host + '</div>' +
      '<button type="button" class="qn-rowbtn" data-a="pp-new">' + icon('users', 16) + '<span>Pass and play</span><span class="qn-muted">one device, handed round the table</span><span class="qn-chev">›</span></button>' +
      '<div class="qn-field"><span class="qn-lab">Got an invite link?</span><div class="qn-row"><input class="qn-in" data-in="link" spellcheck="false" autocomplete="off" placeholder="Paste it here" aria-label="Invite link">' + btn('paste-join', 'Join') + '</div></div>' +
      (rows ? '<section class="qn-sec"><div class="qn-lab">Your games</div><ul class="qn-glist">' + rows + '</ul></section>' : '') +
      '<button type="button" class="qn-rowbtn" data-a="lib">' + icon('list', 16) + '<span>Quizzes</span><span class="qn-muted">' + esc(libLine()) + '</span><span class="qn-chev">›</span></button>' +
    '</div>';
  };
  function libLine() {
    var n = LIB ? Object.keys(LIB.qz).length : 0;
    return n ? plural(n, 'quiz', 'quizzes') + ' of your own · make, import, export' : 'make your own, import or export';
  }
  function needName() {
    var inp = q('[data-in="name"]'), n = PN.cleanName(inp ? inp.value : myName());
    if (!n) {
      toast('Add your name first');
      if (inp) { inp.focus(); inp.classList.remove('qn-shake'); void inp.offsetWidth; inp.classList.add('qn-shake'); }
      return '';
    }
    Cade.store.set(K_NAME, n);
    return n;
  }
  function hostNew(local) {
    var name = needName();
    if (!name) return;
    var z = selQuiz();
    if (!z || !Model.count(Model.forPlay(z))) { toast('Pick a quiz with at least one question'); setLib('home'); return; }
    var h = PN.hosting(), db = local ? 'local' : h.db;
    if (!db) { toast('Hosting needs Sync — try it on this device instead'); return; }
    var G = Model.create(z, lastOpt(db === 'local'));
    try { Cade.store.remove(K_HBAK); } catch (e) { /* ignore */ }
    connectTo(PN.newParty({ game: GAME, db: db }), 'host', name, G);
  }

  // ---- join (from a link)
  // taken: the colors and avatars other players have (in the lobby), shown but not offered
  function lookHtml(look, taken) {
    var sw = '', av = '', tc = taken ? taken.c : {}, ta = taken ? taken.av : {};
    for (var i = 0; i < Model.NCOLORS; i++) {
      sw += '<button type="button" class="qn-sw' + (look.c === i ? ' is-on' : '') + (tc[i] ? ' is-taken' : '') + '" data-a="me-c" data-v="' + i + '" style="--pc:' + colorHex(i) + '" aria-pressed="' + (look.c === i) + '"' +
        (tc[i] ? ' disabled title="' + esc(tc[i]) + ' has this color"' : '') + ' aria-label="Color ' + (i + 1) + (tc[i] ? ', taken' : '') + '"></button>';
    }
    Model.AVATARS.forEach(function (a, j) {
      av += '<button type="button" class="qn-avb' + (look.av === j ? ' is-on' : '') + (ta[j] ? ' is-taken' : '') + '" data-a="me-av" data-v="' + j + '" aria-pressed="' + (look.av === j) + '"' +
        (ta[j] ? ' disabled title="' + esc(ta[j]) + ' has this one"' : '') + ' aria-label="Avatar ' + (j + 1) + (ta[j] ? ', taken' : '') + '">' + a + '</button>';
    });
    return '<div class="qn-field"><span class="qn-lab">Your color</span><div class="qn-sws" role="group" aria-label="Your color">' + sw + '</div></div>' +
      '<div class="qn-field"><span class="qn-lab">Your avatar</span><div class="qn-avs" role="group" aria-label="Your avatar">' + av + '</div></div>';
  }
  BUILD.join = function () {
    var p = U.joinParty, local = p && p.db === 'local';
    return '<div class="qn-stack qn-joincard">' +
      '<div class="qn-hero"><div class="qn-heroart" aria-hidden="true"><i>' + shape(0, 14) + '</i><i>' + shape(1, 14) + '</i><i>' + shape(2, 14) + '</i><i>' + shape(3, 14) + '</i></div><div>' +
        '<div class="qn-lab">You’re invited to play</div><h2 class="qn-title">' + NAME + '</h2>' +
        '<p class="qn-sub">The questions show on the host’s screen and on this one. Answer here — fast and right scores best.</p></div></div>' +
      (U.joinNote ? '<div class="qn-note">' + esc(U.joinNote) + '</div>' : '') +
      (local ? '<div class="qn-note">This quiz runs in this browser only — every player is a tab or window of it.</div>' : '') +
      '<label class="qn-field"><span class="qn-lab">Your name</span><input class="qn-in" data-in="name" maxlength="24" autocomplete="nickname" spellcheck="false" placeholder="What should we call you?" value="' + esc(myName()) + '"></label>' +
      '<div data-p="look"></div>' +
      btn('join', 'Join the quiz', { cls: 'qn-primary qn-wide' }) +
      '<button type="button" class="qn-link" data-a="m-home">Not now</button></div>';
  };
  PATCH.join = function () { fill('look', lookHtml(myLook())); };
  AFTER.join = function () { var i = q('[data-in="name"]'); if (i && fine()) i.focus(); };
  function joinNow() {
    var name = needName(), p = U.joinParty;
    if (!name || !p) return;
    connectTo(p, 'guest', name);
  }
  function setLook(k, v) {
    var m = myLook();
    m[k] = +v;
    sset(K_ME, m);
    var x = X;
    if (x && !x.host && x.view && x.view.pl[x.s.me]) {
      x.prof = x.view.g + ':' + m.c + ':' + m.av;
      x.s.intent('profile', { c: m.c, av: m.av }).then(noop, noop);
    }
    render();
  }

  // ---- messages
  var MSG = {
    ended: ['The quiz is over', '{h} ended this game. Thanks for playing!'],
    kicked: ['You’re out of this quiz', '{h} removed you from the game.'],
    full: ['This quiz is full', 'It already has ' + (MAX_PLAYERS - 1) + ' players. Ask the host about the next one.'],
    locked: ['This quiz is closed', 'The host isn’t letting new players in right now.'],
    busy: ['Open in another tab', 'You’re hosting this quiz in another tab of this browser. Carry on there, or close it and try again here.'],
    error: ['Couldn’t open the quiz', 'Something went wrong while connecting. Check your connection and try again.'],
    load: ['Couldn’t load the quiz', 'Part of Quiz Night didn’t load. Check your connection and try again.'],
    bad: ['That link isn’t complete', 'Party links are long: ask for it again, and copy all of it.'],
    game: ['That’s a link for another game', 'Open it from the game it belongs to.'],
    version: ['This link needs a newer Cade.txt', 'Reload the page to update, then open the link again.']
  };
  BUILD.msg = function () {
    var m = U.msg || { code: 'error' }, t = MSG[m.code] || MSG.error;
    var retry = m.code === 'load' || ((m.code === 'error' || m.code === 'busy') && U.retry);
    return '<div class="qn-center qn-msg"><div class="qn-bellart" aria-hidden="true">' + EMOJI + '</div>' +
      '<h2 class="qn-title">' + esc(t[0]) + '</h2><p class="qn-sub">' + esc(t[1].replace('{h}', m.name || 'The host')) + '</p>' +
      '<div class="qn-row qn-row-c">' + (retry ? btn('retry', 'Try again') : '') + btn('m-home', 'Back to start', { cls: 'qn-primary' }) + '</div></div>';
  };

  // ---- the library and editor (lazy-loaded)
  function setLib(pickFor) { U.pickFor = pickFor || 'home'; setMode('lib'); }
  function renderLib() {
    if (U.key === 'lib') return;
    U.key = 'lib';
    U.main.className = 'qn-main qn-libmain';
    U.main.innerHTML = '<div class="qn-center qn-muted"><span class="qn-pulse"></span> Opening your quizzes…</div>';
    loadEditor().then(function (ED) {
      if (!U || U.mode !== 'lib' || U.ed) return;
      U.main.innerHTML = '';
      var host = document.createElement('div');
      host.className = 'qn-edhost';
      U.main.appendChild(host);
      U.ed = ED.mount(host, edCtx());
    }, function () { if (U && U.mode === 'lib') showMsg('load'); });
  }
  function edCtx() {
    return {
      Model: Model, esc: esc, icon: icon, shape: shape, toast: toast, plural: plural, ago: ago, fine: fine, copyText: copyText, reduced: reduced, OPT_HUE: OPT_HUE,
      lib: function () { return LIB; }, save: libSave, remove: libRemove, size: function () { return Model.libSize(LIB); }, LIB_MAX: LIB_MAX,
      packs: packs, selected: selId, picking: U.pickFor,
      pick: function (id, quiz) {
        if (id === 'random') sset(K_RAND, quiz);
        selSet(id);
        leaveLib(quiz || quizById(id));
      },
      imgGet: imgGet, imgPut: imgPut, picOf: picOf,
      noteText: noteText, toNote: toNote, keepFocus: keepFocus, canNote: !solo(),
      back: function () { leaveLib(null); },
      scroller: U.main
    };
  }
  function leaveLib(quiz) {
    var x = X;
    if (U.pickFor === 'game' && x && x.host && x.M) {
      if (quiz && x.M.phase === 'lobby') { var r = Model.setQuiz(x.M, quiz); if (r === true) { commit(x); toast('Quiz changed to “' + x.M.quiz.title + '”', 'success'); } }
      setMode('game');
      return;
    }
    setMode('home');
  }
  // The open note: its selection, or all of it.
  // A solo link (?widget=quiznight) shows the panel without the note.
  function solo() { return document.documentElement.classList.contains('cade-solo'); }
  function noteText() {
    var ed = Cade.editor;
    try {
      if (!ed || !ed.state) return '';
      var sel = ed.state.selection.main;
      if (sel && sel.to > sel.from) return ed.state.doc.sliceString(sel.from, sel.to);
      return ed.state.doc.toString();
    } catch (e) { return ''; }
  }
  function toNote(text, what) {
    var ed = Cade.editor;
    if (!ed || !ed.state || solo()) { toast('No note is open here — copy it instead', 'error'); return false; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error'); return false; }
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var ins = (line.text.trim() ? '\n\n' : '') + text;
    var at = line.text.trim() ? line.to : line.from;
    ed.dispatch({ changes: { from: at, insert: ins }, selection: { anchor: at + ins.length }, scrollIntoView: true, userEvent: 'input.quiznight' });
    toast((what || 'It') + ' went into your note — Ctrl+Z to undo', 'success', 2400);
    return true;
  }

  // ---------------------------------------------------------------- the host: lobby
  BUILD['h-lobby'] = function () {
    var x = X;
    if (x.pp) {
      return '<div class="qn-stack qn-lobby">' +
        '<section class="qn-card"><div class="qn-lab">Players at the table <span class="qn-num" data-p="pcount"></span></div>' +
          '<form class="qn-row qn-addrow" data-a="noop"><input class="qn-in" data-in="ppname" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Add a player’s name" aria-label="Player name">' + btn('pp-add', 'Add', { icon: 'plus' }) + '</form>' +
          '<ul class="qn-players" data-p="players"></ul>' +
          '<p class="qn-hint">The device goes round: each player taps their name, answers in private, and passes it on. Tap an avatar to change it.</p></section>' +
        '<section class="qn-card" data-p="quiz"></section>' +
        '<section class="qn-card" data-p="opts"></section>' +
        '<div class="qn-foot" data-p="foot"></div></div>';
    }
    var local = x.party.db === 'local';
    return '<div class="qn-stack qn-lobby">' +
      '<section class="qn-card qn-invite"><div class="qn-lab">Join on your phone</div>' +
        '<div class="qn-invgrid"><div class="qn-qr" data-p="qr"></div><div class="qn-invside">' +
          '<p class="qn-invt">Scan the code with a phone camera, or open the link.</p>' +
          '<div class="qn-linkrow"><input class="qn-in qn-linkin" readonly aria-label="Invite link" value="' + esc(linkOf(x.party)) + '">' +
          btn('copy', 'Copy', { icon: 'copy' }) + (navigator.share && !local ? btn('share', '', { icon: 'share', label: 'Share' }) : '') + '</div>' +
          '<p class="qn-hint">' + (local ? 'This quiz lives in this browser: open the link in another tab or window for each player.'
            : 'The link carries the game’s key — share it only with your players.') + '</p></div></div></section>' +
      '<section class="qn-card"><div class="qn-row qn-cardhead"><div class="qn-lab">Players <span class="qn-num" data-p="pcount"></span></div><span class="qn-sp"></span><span data-p="lockbtn"></span></div><ul class="qn-players" data-p="players"></ul></section>' +
      '<section class="qn-card" data-p="quiz"></section>' +
      '<section class="qn-card" data-p="opts"></section>' +
      '<div class="qn-foot" data-p="foot"></div></div>';
  };
  AFTER['h-lobby'] = function () {
    var x = X;
    if (x.pp) { var i = q('[data-in="ppname"]'); if (i && fine() && !Object.keys(x.view.pl).length) i.focus(); return; }
    var box = q('[data-p="qr"]'), link = linkOf(x.party), qr = QR.encode(link);
    if (!box) return;
    if (!qr) { box.innerHTML = '<p class="qn-hint">This link is too long for a QR code — share the link instead.</p>'; box.classList.add('qn-qr-none'); return; }
    var p = QR.svgPath(qr, 3);
    box.innerHTML = '<svg viewBox="0 0 ' + p.size + ' ' + p.size + '" role="img" aria-label="QR code for the invite link" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + p.d + '" fill="#111"/></svg>';
  };
  PATCH['h-lobby'] = function () {
    var x = X, v = x.view, ids = Object.keys(v.pl).sort(function (a, b) { return v.pl[a].j - v.pl[b].j; }), n = ids.length;
    fill('pcount', x.pp ? String(n) : n + ' / ' + (MAX_PLAYERS - 1));
    fill('players', lobbyPlayers(ids));
    if (!x.pp) fill('lockbtn', '<button type="button" class="qn-tog' + (x.locked ? ' is-on' : '') + '" data-a="lockjoin" aria-pressed="' + x.locked + '">' + icon(x.locked ? 'lock' : 'unlock', 14) + '<span>' + (x.locked ? 'Joining locked' : 'Lock joining') + '</span></button>');
    fill('quiz', quizCardHtml());
    fill('opts', optsHtml(v.opt));
    var can = n > 0 && v.nq > 0;
    fill('foot', btn('start', can ? 'Start the quiz · ' + plural(n, 'player') : 'Start the quiz', { cls: 'qn-primary qn-wide', disabled: !can, primary: 1 }) +
      '<p class="qn-hint qn-c">' + (!v.nq ? 'This quiz has no playable questions — change it.' : !n ? (x.pp ? 'Add the players first.' : 'Waiting for players to join…') : x.pp ? 'Hand the device round when a question is up.' : 'Players can still join once it’s running.') + '</p>');
  };
  function lobbyPlayers(ids) {
    var x = X, v = x.view;
    if (!ids.length) return '<li class="qn-empty">' + (x.pp ? 'Nobody yet — add everyone who’s playing.' : 'Nobody yet. Players appear here as they join.') + '</li>';
    var on = {};
    x.roster.forEach(function (p) { on[p.id] = p; });
    return ids.map(function (pid) {
      var p = v.pl[pid], r = on[pid], arm = U.armed === 'kick:' + pid;
      var st = x.pp ? '' : r && r.on ? '' : r && !r.left ? 'away' : 'joining…';
      var kick = '<button type="button" class="qn-ib qn-kick' + (arm ? ' is-armed' : '') + '" data-a="kick" data-v="' + pid + '" aria-label="Remove ' + esc(p.n) + '" title="Remove ' + esc(p.n) + '">' + (arm ? 'Remove?' : icon('x', 14)) + '</button>';
      var av = x.pp ? '<button type="button" class="qn-avbtn" data-a="pp-av" data-v="' + pid + '" aria-label="Change ' + esc(p.n) + '’s avatar">' + avatar(p) + '</button>' : avatar(p);
      return '<li class="qn-pl">' + av + nameHtml(p) + '<span class="qn-pact">' + esc(st) + '</span>' + kick + '</li>';
    }).join('');
  }
  function quizCardHtml() {
    var x = X, v = x.view;
    var types = (x.M ? Model.typesOf(x.M.quiz) : []).map(function (t) { return typeChip(t); }).join('');
    return '<div class="qn-row qn-cardhead"><div class="qn-lab">The quiz</div><span class="qn-sp"></span>' + btn('change-quiz', 'Change', { cls: 'qn-small' }) + '</div>' +
      '<div class="qn-qzline"><span class="qn-qzt">' + esc(v.t) + '</span><span class="qn-qzs">' + plural(v.nq, 'question') + (v.nr > 1 ? ' · ' + plural(v.nr, 'round') : '') + '</span></div>' +
      '<div class="qn-chips">' + types + '</div>';
  }
  function toggle(k, on, label, sub, dis) {
    return '<button type="button" class="qn-set" role="switch" aria-checked="' + !!on + '" data-a="opt" data-k="' + k + '"' + (dis ? ' disabled' : '') + '>' +
      '<span class="qn-setl"><span>' + label + '</span><small>' + sub + '</small></span><span class="qn-switch' + (on ? ' is-on' : '') + '" aria-hidden="true"><i></i></span></button>';
  }
  function optsHtml(o) {
    var x = X, hasBuzz = x.M && Model.typesOf(x.M.quiz).indexOf('buzz') >= 0, remote = !x.pp && x.party.db !== 'local';
    return '<div class="qn-lab">The rules</div>' +
      (x.pp ? '' : toggle('speed', o.speed, 'Speed bonus', 'Faster right answers score up to 50 % more.' + (remote ? ' Fairest when everyone’s on the same Wi-Fi.' : ''))) +
      toggle('streak', o.streak, 'Streak bonus', '+10 % for each right answer in a row, up to +50 %.') +
      (hasBuzz ? toggle('neg', o.neg, 'Wrong buzz costs points', 'A wrong buzz loses half the question’s points.') : '') +
      toggle('auto', o.auto, 'Lock when everyone’s answered', 'No waiting for the clock once all answers are in.') +
      '<div class="qn-setrow"><span class="qn-setl"><span>Show the scores</span><small>The scoreboard between questions.</small></span>' +
        '<div class="qn-seg" role="group">' +
          '<button type="button" data-a="opt" data-k="board" data-v="each" aria-pressed="' + (o.board === 'each') + '"' + (o.board === 'each' ? ' class="is-on"' : '') + '>After each question</button>' +
          '<button type="button" data-a="opt" data-k="board" data-v="round" aria-pressed="' + (o.board === 'round') + '"' + (o.board === 'round' ? ' class="is-on"' : '') + '>After each round</button>' +
        '</div></div>';
  }
  function setOptFrom(b) {
    var x = X, k = b.getAttribute('data-k'), o = {};
    if (!x || !x.M) return;
    o[k] = k === 'board' ? b.getAttribute('data-v') : !x.M.opt[k];
    if (hostAct('opt', o) === true) keepOpt(x.M.opt, x.pp || x.party.db === 'local');
  }

  // ---------------------------------------------------------------- the host: stage
  // The stage scales with its width (container query units): the same screens serve the
  // panel, a maximized window and a TV in full screen.
  function stageHead(v, extra) {
    var Q = v.q;
    return '<div class="qn-qhead"><span class="qn-qn"><span class="qn-lab">Question</span><b class="qn-num">' + (v.i + 1) + '</b><span class="qn-of">/ ' + v.nq + '</span></span>' +
      typeChip(Q.t) + '<span class="qn-ptsl qn-num">' + Q.pts + ' pts</span>' + (v.nr > 1 ? '<span class="qn-rtl">' + esc(v.rt) + '</span>' : '') +
      '<span class="qn-sp"></span>' + (extra || '') + '</div>';
  }
  function ring(big) {
    var r = 21, c = 2 * Math.PI * r;
    return '<div class="qn-clock' + (big ? ' qn-clock-big' : '') + '" data-clock="ring" role="timer" aria-live="off"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="qn-ring0" cx="24" cy="24" r="' + r + '"/>' +
      '<circle class="qn-ring1" cx="24" cy="24" r="' + r + '" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="0" transform="rotate(-90 24 24)"/></svg><span class="qn-secs qn-num">–</span></div>';
  }
  function qText(Q, cls) { return '<div class="qn-qtext' + (cls ? ' ' + cls : '') + '">' + esc(Q.q) + '</div>'; }
  function stagePic(v) {
    var x = X, Q = x.M ? Model.qAt(x.M, v.i) : null;
    var src = Q ? picOf(Q, function () { if (U && X === x && x.view && x.view.i === v.i) { var f = q('[data-p="pic"]'); if (f) { f.__h = ''; fill('pic', picHtml(picOf(Q))); } } }) : v.q.img;
    return picHtml(src);
  }
  function picHtml(src) { return src ? '<img src="' + esc(src) + '" alt="">' : ''; }
  function optTiles(v, revealing) {
    var Q = v.q, rev = revealing ? v.rev : null, d = rev && rev.d, tot = 0;
    if (d && d.c) d.c.forEach(function (n) { tot += n; });
    var labels = Q.t === 'tf' ? ['True', 'False'] : Q.o;
    return '<div class="qn-tiles qn-tiles-' + labels.length + '">' + labels.map(function (o, i) {
      var right = rev ? (Q.t === 'tf' ? (rev.a.v ? 0 : 1) === i : rev.a.i === i) : false;
      var n = d && d.c ? d.c[i] || 0 : 0, pct = tot ? Math.round(n * 100 / tot) : 0;
      var mark = Q.t === 'tf' ? icon(i === 0 ? 'check' : 'x', 22) : shape(i, 22);
      return '<div class="qn-tile qn-h-' + (Q.t === 'tf' ? (i === 0 ? 'blue' : 'amber') : OPT_HUE[i]) + (rev ? (right ? ' is-right' : ' is-wrong') : '') + '">' +
        '<span class="qn-tmark">' + mark + '</span><span class="qn-tlabel">' + esc(o) + '</span>' +
        (rev ? '<span class="qn-tcount qn-num">' + n + '</span><span class="qn-tbar" style="--w:' + pct + '%"></span>' + (right ? '<span class="qn-tok">' + icon('check', 18) + '</span>' : '') : '') + '</div>';
    }).join('') + '</div>';
  }
  BUILD['h-round'] = function () {
    var v = X.view;
    return '<div class="qn-stage qn-roundcard">' +
      '<div class="qn-lab">' + (v.nr > 1 ? 'Round ' + (v.ri + 1) + ' of ' + v.nr : v.rf > 0 ? 'Next up' : 'Get ready') + '</div>' +
      '<h2 class="qn-big">' + esc(v.nr > 1 ? v.rt : v.t) + '</h2>' +
      '<p class="qn-rsub">' + plural(v.rq, 'question') + (v.rf > 0 ? ' · ' + plural(v.nq - v.rf, 'question') + ' to go' : '') + '</p>' +
      '<div class="qn-ctl" data-p="ctl"></div></div>';
  };
  PATCH['h-round'] = function () {
    fill('ctl', btn('next', X.view.rf > 0 ? 'Start the round' : 'First question', { cls: 'qn-primary qn-go', primary: 1, kbd: fine() ? 'Space' : '' }));
  };
  BUILD['h-q'] = function () {
    var v = X.view, Q = v.q;
    var body = Q.t === 'mc' || Q.t === 'tf' ? optTiles(v, false)
      : Q.t === 'type' ? '<div class="qn-hintbig">' + icon('phone', 22) + '<span>Type your answer on your phone</span></div>'
        : Q.t === 'num' ? '<div class="qn-hintbig">' + icon('phone', 22) + '<span>Guess the number' + (Q.u ? ' (' + esc(Q.u) + ')' : '') + ' — closest wins</span></div>'
          : '<div class="qn-buzzst" data-p="buzz"></div>';
    return '<div class="qn-stage qn-qstage qn-q-' + Q.t + '">' + stageHead(v, X.pp ? '' : ring(true)) + qText(Q) +
      '<figure class="qn-pic" data-p="pic"></figure>' + body +
      '<div class="qn-status" data-p="status"></div>' +
      '<div class="qn-ctl" data-p="ctl"></div></div>';
  };
  PATCH['h-q'] = function () {
    var x = X, v = x.view, Q = v.q;
    fill('pic', stagePic(v));
    if (Q.t === 'buzz') fill('buzz', buzzStage(v));
    fill('status', x.pp ? ppPass(v) : statusHtml(v));
    fill('ctl', hostQCtl(v));
  };
  function statusHtml(v) {
    var ids = v.order.slice().sort(function (a, b) { return v.pl[a].j - v.pl[b].j; }), n = 0;
    if (v.q.t === 'buzz') {
      return '<div class="qn-stline"><span class="qn-lab">' + (v.bz && v.bz.q.length ? plural(v.bz.q.length, 'buzz', 'buzzes') : 'Buzz on your phone') + '</span></div>';
    }
    var chips = ids.map(function (p) {
      var a = v.st && v.st[p];
      if (a) n++;
      return '<span class="qn-stc' + (a ? ' is-in' : '') + '" title="' + esc(v.pl[p].n) + (a ? ' — answered' : '') + '">' + avatar(v.pl[p], 'qn-av-s') + (a ? '<span class="qn-stok">' + icon('check', 11) + '</span>' : '') + '</span>';
    }).join('');
    return '<div class="qn-stline"><span class="qn-lab">' + (v.ph === 'lock' ? 'Answers locked' : 'Answered') + '</span><b class="qn-num">' + n + '</b><span class="qn-of">of ' + ids.length + '</span></div><div class="qn-stchips">' + chips + '</div>';
  }
  function buzzStage(v) {
    var b = v.bz || { q: [], out: [] }, up = b.up && v.pl[b.up], x = X;
    var queue = b.q.map(function (p, i) {
      var out = b.out.indexOf(p) >= 0, isUp = p === b.up;
      return '<li class="qn-bq' + (out ? ' is-out' : '') + (isUp ? ' is-up' : '') + '"><span class="qn-bqn qn-num">' + (i + 1) + '</span>' + avatar(v.pl[p], 'qn-av-s') + nameHtml(v.pl[p]) +
        (out ? '<span class="qn-bqx">' + icon('x', 14) + '</span>' : isUp ? '<span class="qn-bqup">answering</span>' : '') + '</li>';
    }).join('');
    var peek = '';
    if (x.host && x.M && U.peek && U.peek > Date.now()) peek = '<div class="qn-peek">' + icon('eye', 14) + '<span>' + esc(Model.qAt(x.M, v.i).a) + '</span></div>';
    return (up ? '<div class="qn-upnow">' + avatar(up, 'qn-av-l') + '<div><div class="qn-lab">Answering now</div><div class="qn-upname">' + nameHtml(up) + '</div></div></div>'
      : '<div class="qn-hintbig">' + icon('bell', 22) + '<span>' + (b.q.length ? 'Anyone else? Buzz in!' : 'Buzz in on your phone to answer out loud') + '</span></div>') +
      (queue ? '<ol class="qn-bqs">' + queue + '</ol>' : '') + peek;
  }
  function hostQCtl(v) {
    var x = X, Q = v.q, open = v.ph === 'q', kb = fine() ? 'Space' : '';
    var pause = open && !x.pp ? btn(v.pz ? 'resume' : 'pause', v.pz ? 'Resume' : 'Pause', { icon: v.pz ? 'play' : 'pause', title: (v.pz ? 'Resume' : 'Pause') + ' (P)' }) : '';
    var skip = btn('skip', U.armed === 'skip' ? 'Skip it?' : 'Skip', { icon: 'skip', cls: U.armed === 'skip' ? 'is-armed' : 'qn-quiet' });
    if (Q.t === 'buzz' && open) {
      var up = v.bz && v.bz.up;
      if (up) {
        return '<div class="qn-ctlrow">' + btn('peek', 'Peek', { icon: 'eye', cls: 'qn-quiet', title: 'Show the answer here for 4 seconds' }) + '<span class="qn-sp"></span>' +
          btn('judge-no', 'Wrong', { icon: 'x', cls: 'qn-no' }) + btn('judge-ok', 'Right', { icon: 'check', cls: 'qn-primary qn-go', primary: 1 }) + '</div>';
      }
      return '<div class="qn-ctlrow">' + pause + skip + btn('peek', 'Peek', { icon: 'eye', cls: 'qn-quiet', title: 'Show the answer here for 4 seconds' }) + '<span class="qn-sp"></span>' +
        btn('reveal', 'Reveal the answer', { cls: 'qn-primary qn-go', primary: 1, kbd: kb }) + '</div>';
    }
    if (open) return '<div class="qn-ctlrow">' + pause + skip + '<span class="qn-sp"></span>' + btn('lock', 'Lock answers', { cls: 'qn-primary qn-go', primary: 1, kbd: kb }) + '</div>';
    return '<div class="qn-ctlrow">' + skip + '<span class="qn-sp"></span>' + btn('reveal', 'Reveal the answer', { cls: 'qn-primary qn-go', primary: 1, kbd: kb }) + '</div>';
  }
  // Pass and play: whose turn it is to hold the device.
  function ppPass(v) {
    var ids = Object.keys(v.pl).sort(function (a, b) { return v.pl[a].j - v.pl[b].j; });
    if (v.q.t === 'buzz') {
      var b = v.bz || { q: [], out: [] };
      if (v.ph !== 'q' || b.up) return '';
      return '<div class="qn-stline"><span class="qn-lab">Who buzzed first?</span></div><div class="qn-ppgrid">' + ids.map(function (p) {
        var out = b.out.indexOf(p) >= 0, inq = b.q.indexOf(p) >= 0;
        return '<button type="button" class="qn-ppb' + (out ? ' is-out' : '') + '" data-a="pp-buzz" data-v="' + p + '"' + (out || inq ? ' disabled' : '') + '>' + avatar(v.pl[p], 'qn-av-s') + '<span>' + esc(v.pl[p].n) + '</span></button>';
      }).join('') + '</div>';
    }
    var n = 0;
    var bt = ids.map(function (p) {
      var a = v.st && v.st[p];
      if (a) n++;
      return '<button type="button" class="qn-ppb' + (a ? ' is-in' : '') + '" data-a="pp-turn" data-v="' + p + '"' + (a || v.ph !== 'q' ? ' disabled' : '') + '>' + avatar(v.pl[p], 'qn-av-s') + '<span>' + esc(v.pl[p].n) + '</span>' + (a ? icon('check', 14) : '') + '</button>';
    }).join('');
    return '<div class="qn-stline"><span class="qn-lab">' + (v.ph === 'lock' ? 'Answers locked' : 'Pass the device — tap your name') + '</span><b class="qn-num">' + n + '</b><span class="qn-of">of ' + ids.length + '</span></div><div class="qn-ppgrid">' + bt + '</div>';
  }

  // ---------------------------------------------------------------- the host: reveal
  BUILD['h-reveal'] = function () {
    var v = X.view, Q = v.q;
    return '<div class="qn-stage qn-revst qn-q-' + Q.t + '">' + stageHead(v, '<span class="qn-revtag">' + icon('check', 13) + 'The answer</span>') + qText(Q, 'qn-qtext-s') +
      '<div data-p="rev"></div><div class="qn-gains" data-p="gains"></div><div class="qn-ctl" data-p="ctl"></div></div>';
  };
  PATCH['h-reveal'] = function () {
    var v = X.view;
    fill('rev', revealBody(v, true));
    fill('gains', gainsHtml(v));
    fill('ctl', '<div class="qn-ctlrow"><span class="qn-sp"></span>' + btn('next', nextLabel(v), { cls: 'qn-primary qn-go', primary: 1, kbd: fine() ? 'Space' : '' }) + '</div>');
  };
  function revealBody(v, host) {
    var Q = v.q, rev = v.rev, a = rev.a, d = rev.d, h = '';
    if (Q.t === 'mc' || Q.t === 'tf') h = optTiles(v, true);
    else if (Q.t === 'type') {
      h = '<div class="qn-ansbig">' + icon('check', 22) + '<span>' + esc(a.l) + '</span></div>' + (a.alt && a.alt.length ? '<p class="qn-alt">Also accepted: ' + esc(a.alt.join(', ')) + '</p>' : '');
      if (d.g && d.g.length) {
        h += '<ul class="qn-groups">' + d.g.map(function (g) {
          var tog = host && X.host ? '<button type="button" class="qn-acc' + (g.ok ? ' is-on' : '') + '" data-a="accept" data-v="' + esc(g.key) + '" aria-pressed="' + !!g.ok + '" title="' + (g.ok ? 'Counted as right — tap to refuse' : 'Tap to accept as right') + '">' + icon(g.ok ? 'check' : 'plus', 13) + '<span>' + (g.ok ? 'Right' : g.c ? 'Close — accept?' : 'Accept') + '</span></button>' : (g.ok ? '<span class="qn-gok">' + icon('check', 13) + '</span>' : '');
          return '<li class="qn-grp' + (g.ok ? ' is-ok' : g.c ? ' is-close' : '') + '"><span class="qn-gl">' + esc(g.l) + '</span><span class="qn-gn qn-num">× ' + g.n + '</span>' + tog + '</li>';
        }).join('') + (d.more ? '<li class="qn-grp qn-muted">+ ' + plural(d.more, 'more answer') + '</li>' : '') + '</ul>';
      }
    } else if (Q.t === 'num') {
      h = '<div class="qn-ansbig qn-num">' + icon('check', 22) + '<span>' + esc(Model.fmtNum(a.v)) + (a.u ? ' <small>' + esc(a.u) + '</small>' : '') + '</span></div>' + numLine(v);
    } else {
      h = '<div class="qn-ansbig">' + icon('check', 22) + '<span>' + esc(a.l) + '</span></div>';
      var b = d.b || [];
      h += b.length ? '<ol class="qn-bqs">' + b.map(function (e, i) {
        return '<li class="qn-bq' + (e.ok === 1 ? ' is-ok' : e.ok === 0 ? ' is-out' : '') + '"><span class="qn-bqn qn-num">' + (i + 1) + '</span>' + avatar(v.pl[e.p], 'qn-av-s') + nameHtml(v.pl[e.p]) +
          '<span class="qn-bqx">' + (e.ok === 1 ? icon('check', 14) : e.ok === 0 ? icon('x', 14) : '') + '</span></li>';
      }).join('') + '</ol>' : '<p class="qn-alt">Nobody buzzed this time.</p>';
    }
    if (rev.note) h += '<p class="qn-fact"><span class="qn-lab">Did you know?</span> ' + esc(rev.note) + '</p>';
    return h;
  }
  // Closest number: every guess on one line, the answer and the scoring band marked.
  function numLine(v) {
    var a = v.rev.a, g = v.rev.d.g || [];
    if (!g.length) return '<p class="qn-alt">No guesses this time.</p>';
    var lo = Math.min(a.v - a.tol, g[0][0]), hi = Math.max(a.v + a.tol, g[g.length - 1][0]), span = hi - lo || 1;
    lo -= span * 0.06; hi += span * 0.06; span = hi - lo;
    var x = function (n) { return ((n - lo) / span * 100).toFixed(2) + '%'; };
    var axis = function (a0, a1) {
      var p0 = (a0 - lo) / span * 100, p1 = (a1 - lo) / span * 100;
      if (a0 === a1 || p1 - p0 < 14) return '<span style="left:' + ((p0 + p1) / 2).toFixed(2) + '%">' + esc(Model.fmtNum(a0)) + (a0 !== a1 ? '–' + esc(Model.fmtNum(a1)) : '') + '</span>';
      return '<span style="left:' + p0.toFixed(2) + '%">' + esc(Model.fmtNum(a0)) + '</span><span style="left:' + p1.toFixed(2) + '%">' + esc(Model.fmtNum(a1)) + '</span>';
    };
    var dots = g.map(function (e) { return '<span class="qn-nld' + (Math.abs(e[0] - a.v) < a.tol ? ' is-in' : '') + '" style="left:' + x(e[0]) + '" title="' + esc(Model.fmtNum(e[0])) + ' × ' + e[1] + '">' + (e[1] > 1 ? '<b>' + e[1] + '</b>' : '') + '</span>'; }).join('');
    return '<div class="qn-nl" aria-label="Guesses from ' + esc(Model.fmtNum(g[0][0])) + ' to ' + esc(Model.fmtNum(g[g.length - 1][0])) + '"><span class="qn-nlband" style="left:' + x(a.v - a.tol) + ';width:' + ((2 * a.tol) / span * 100).toFixed(2) + '%"></span>' +
      '<span class="qn-nlans" style="left:' + x(a.v) + '"></span>' + dots + '</div>' +
      // labels under their values: the lowest and highest guesses, the scoring range between
      '<div class="qn-nlax qn-num">' + axis(g[0][0], g[g.length - 1][0]) + '</div>' +
      '<p class="qn-nlcap">The green band scores: ± ' + esc(Model.fmtNum(a.tol)) + (v.q.u ? ' ' + esc(v.q.u) : '') + ' of the answer</p>';
  }
  function gainsHtml(v) {
    var rev = v.rev, ids = Object.keys(rev.res).filter(function (p) { return v.pl[p]; });
    var right = ids.filter(function (p) { return rev.res[p].ok; }).length, of = ids.length;
    ids.sort(function (a, b) { return rev.res[b].g - rev.res[a].g || v.pl[a].j - v.pl[b].j; });
    var top = ids.filter(function (p) { return rev.res[p].g !== 0; }).slice(0, 8).map(function (p) {
      var e = rev.res[p];
      return '<li class="qn-gain' + (e.g < 0 ? ' is-neg' : '') + '">' + avatar(v.pl[p], 'qn-av-s') + nameHtml(v.pl[p]) + '<b class="qn-num">' + signed(e.g) + '</b>' + (e.st > 1 && e.ok ? '<span class="qn-streak" title="' + e.st + ' right in a row">🔥' + e.st + '</span>' : '') + '</li>';
    }).join('');
    var f = rev.f && v.pl[rev.f.p] && v.q.t !== 'buzz' && v.q.t !== 'num' ? '<span class="qn-fast">⚡ Fastest: ' + nameHtml(v.pl[rev.f.p]) + ' <b class="qn-num">' + secs(rev.f.ms) + '</b></span>' : '';
    return '<div class="qn-gainhead"><span class="qn-lab">' + (v.q.t === 'buzz' ? '' : 'Right') + '</span>' + (v.q.t === 'buzz' ? '' : '<b class="qn-num">' + right + '</b><span class="qn-of">of ' + of + '</span>') + f + '</div>' +
      (top ? '<ul class="qn-gainl">' + top + '</ul>' : '');
  }
  function lastOfRound(v) { return v.q && v.q.qi === v.q.rn - 1; }
  function nextLabel(v) {
    var last = v.i >= v.nq - 1;
    if (v.ph === 'reveal' && (v.opt.board === 'each' || lastOfRound(v))) return last ? 'Final scores' : 'Scores';
    if (last) return 'Final results';
    return lastOfRound(v) ? 'Next round' : 'Next question';
  }

  // ---------------------------------------------------------------- scoreboard (host and players)
  function boardRows(v, limit, meId) {
    var rev = v.rev || { res: {} }, prev = {};
    v.order.forEach(function (p) { prev[p] = (v.sc[p] || 0) - ((rev.res[p] && rev.res[p].g) || 0); });
    var before = v.order.slice().sort(function (a, b) { return prev[b] - prev[a] || v.pl[a].j - v.pl[b].j; });
    var list = v.order.slice(0, limit || v.order.length);
    if (meId && v.order.indexOf(meId) >= limit) list.push(meId);
    return list.map(function (p, i) {
      var was = before.indexOf(p), mv = v.pr && v.pr[p] ? v.pr[p] - v.rk[p] : 0, e = rev.res[p];
      var move = mv > 0 ? '<span class="qn-mv is-up" title="Up ' + mv + '">▲' + mv + '</span>' : mv < 0 ? '<span class="qn-mv is-down" title="Down ' + (-mv) + '">▼' + (-mv) + '</span>' : '<span class="qn-mv"></span>';
      return '<li class="qn-brow' + (p === meId ? ' is-me' : '') + (v.rk[p] === 1 ? ' is-top' : '') + '" data-i="' + i + '" data-from-i="' + (meId && i >= limit ? i : Math.min(was, list.length - 1)) + '">' +
        '<span class="qn-brk qn-num">' + v.rk[p] + '</span>' + avatar(v.pl[p]) + '<span class="qn-bname">' + nameHtml(v.pl[p]) + (e && e.st > 2 && e.ok ? ' <span class="qn-streak">🔥' + e.st + '</span>' : '') + '</span>' +
        move + '<span class="qn-bgain qn-num">' + (e && e.g ? signed(e.g) : '') + '</span>' +
        '<span class="qn-bsc qn-num" data-from="' + prev[p] + '" data-to="' + (v.sc[p] || 0) + '">' + pts(v.sc[p] || 0) + '</span></li>';
    }).join('');
  }
  function animateBoard(list) {
    if (!list || reduced()) return;
    var rows = [].slice.call(list.querySelectorAll('.qn-brow')), tops = rows.map(function (r) { return r.offsetTop; });
    rows.forEach(function (r) {
      var f = +r.getAttribute('data-from-i'), i = +r.getAttribute('data-i'), d = (tops[f] != null ? tops[f] : tops[i]) - tops[i];
      if (d) { r.style.transition = 'none'; r.style.transform = 'translateY(' + d + 'px)'; }
    });
    void list.offsetHeight;
    requestAnimationFrame(function () {
      rows.forEach(function (r) { r.style.transition = 'transform 0.7s cubic-bezier(.2,.7,.2,1) 0.35s'; r.style.transform = ''; });
    });
    var els = [].slice.call(list.querySelectorAll('.qn-bsc')), t0 = performance.now();
    if (!els.some(function (e) { return e.getAttribute('data-from') !== e.getAttribute('data-to'); })) return;
    els.forEach(function (e) { e.textContent = pts(+e.getAttribute('data-from')); });
    (function step(t) {
      if (!U || !list.isConnected) return;
      var k = Math.min(1, Math.max(0, (t - t0 - 300) / 900)), ease = 1 - Math.pow(1 - k, 3);
      els.forEach(function (e) { var a = +e.getAttribute('data-from'), b = +e.getAttribute('data-to'); e.textContent = pts(Math.round(a + (b - a) * ease)); });
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  BUILD['h-board'] = function () {
    var v = X.view;
    return '<div class="qn-stage qn-boardst"><div class="qn-qhead"><span class="qn-lab">Scores after question ' + (v.i + 1) + ' of ' + v.nq + '</span></div>' +
      '<ol class="qn-board">' + boardRows(v, 16) + '</ol><div class="qn-ctl" data-p="ctl"></div></div>';
  };
  AFTER['h-board'] = function () { animateBoard(q('.qn-board')); };
  PATCH['h-board'] = function () {
    fill('ctl', '<div class="qn-ctlrow"><span class="qn-sp"></span>' + btn('next', nextLabel(X.view), { cls: 'qn-primary qn-go', primary: 1, kbd: fine() ? 'Space' : '' }) + '</div>');
  };

  // ---------------------------------------------------------------- final results
  function podium(v, meId) {
    var f = v.fin, top = f.players.slice(0, 3), order = [1, 0, 2].filter(function (k) { return top[k]; });
    var cols = order.map(function (k) {
      var e = top[k];
      var p = v.pl[e.p];
      return '<div class="qn-pod qn-pod-' + e.r + (e.p === meId ? ' is-me' : '') + '"><div class="qn-podwho">' + avatar(p, 'qn-av-l') + '<span class="qn-podn">' + nameHtml(p) + '</span><b class="qn-pods qn-num">' + pts(e.s) + '</b></div>' +
        '<div class="qn-podblock"><span class="qn-podr">' + ord(e.r) + '</span></div></div>';
    }).join('');
    return '<div class="qn-podium qn-podium-' + order.length + '">' + cols + '</div>';
  }
  function statsHtml(v) {
    var f = v.fin, tiles = [];
    tiles.push(['Questions', f.played + (f.skipped ? ' <small>+ ' + f.skipped + ' skipped</small>' : '')]);
    if (f.fast && v.pl[f.fast.p]) tiles.push(['Fastest right answer', nameHtml(v.pl[f.fast.p]) + ' <small class="qn-num">' + secs(f.fast.ms) + '</small>']);
    var best = null;
    f.players.forEach(function (e) { if (!best || e.best > best.best) best = e; });
    if (best && best.best > 1) tiles.push(['Longest streak', nameHtml(v.pl[best.p]) + ' <small class="qn-num">' + best.best + ' in a row</small>']);
    if (f.hard) tiles.push(['Hardest question', '<span class="qn-sq">“' + esc(f.hard.q) + '”</span> <small class="qn-num">' + f.hard.ok + ' of ' + f.hard.of + ' right</small>']);
    return '<div class="qn-stats">' + tiles.map(function (t) { return '<div class="qn-stat"><span class="qn-lab">' + t[0] + '</span><span class="qn-statv">' + t[1] + '</span></div>'; }).join('') + '</div>';
  }
  function restRows(v, meId) {
    var rest = v.fin.players.slice(3);
    if (!rest.length) return '';
    return '<ol class="qn-board qn-rest">' + rest.map(function (e) {
      return '<li class="qn-brow' + (e.p === meId ? ' is-me' : '') + '"><span class="qn-brk qn-num">' + e.r + '</span>' + avatar(v.pl[e.p]) + '<span class="qn-bname">' + nameHtml(v.pl[e.p]) + '</span><span class="qn-bgain qn-num">' + e.ok + ' / ' + e.of + '</span><span class="qn-bsc qn-num">' + pts(e.s) + '</span></li>';
    }).join('') + '</ol>';
  }
  BUILD['h-final'] = function () {
    var v = X.view;
    if (!v.fin.players.length) return '<div class="qn-stage qn-final"><div class="qn-lab">Final results</div><h2 class="qn-big">' + esc(v.t) + '</h2><p class="qn-rsub">Nobody played this time.</p><div class="qn-ctl" data-p="ctl"></div></div>';
    return '<div class="qn-stage qn-final"><canvas class="qn-confetti" aria-hidden="true"></canvas>' +
      '<div class="qn-qhead"><span class="qn-lab">Final results</span><span class="qn-rtl">' + esc(v.t) + '</span></div>' +
      podium(v) + restRows(v) + statsHtml(v) + '<div class="qn-ctl" data-p="ctl"></div></div>';
  };
  AFTER['h-final'] = function () { var cv = q('.qn-confetti'); if (cv) setTimeout(function () { if (U && cv.isConnected) confetti(cv); }, 250); };
  PATCH['h-final'] = function () {
    var has = X.view.fin.players.length, note = has && !solo();
    fill('ctl', '<div class="qn-ctlrow">' + btn('again', 'Play again', { icon: 'replay', cls: 'qn-quiet' }) +
      (note ? btn('copy-res', 'Copy', { icon: 'copy', cls: 'qn-quiet', title: 'Copy the results as a Markdown table' }) : '') + '<span class="qn-sp"></span>' +
      (note ? btn('note-res', 'Add results to the note', { icon: 'note', cls: 'qn-primary qn-go', primary: 1 })
        : has ? btn('copy-res', 'Copy the results', { icon: 'copy', cls: 'qn-primary qn-go', primary: 1, title: 'Copy the results as a Markdown table' }) : '') + '</div>');
  };
  function resultsText() {
    var v = X.view;
    return Model.resultsMarkdown(v.fin, v.pl, v.t, fmtDate(Date.now()));
  }
  function confetti(cv) {
    if (reduced() || hiddenNow()) return;
    var W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var ctx = cv.getContext('2d'), cols = PN.COLORS.map(function (c) { return c.hex; }), ps = [], N = 140;
    ctx.scale(dpr, dpr);
    for (var i = 0; i < N; i++) {
      ps.push({ x: W * (0.15 + 0.7 * Math.random()), y: H * 0.42 + Math.random() * 24, vx: (Math.random() - 0.5) * 8, vy: -5 - Math.random() * 8,
        r: 3 + Math.random() * 3.5, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length], s: i % 4 });
    }
    var t0 = performance.now(), last = t0;
    function frame(t) {
      if (!U || !cv.isConnected) return;
      var dt = Math.min(40, t - last) / 16.7, age = t - t0, alive = false;
      last = t;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = Math.max(0, Math.min(1, (3300 - age) / 700));
      for (var j = 0; j < ps.length; j++) {
        var p = ps[j];
        p.vy += 0.2 * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.y < H + 12) alive = true;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.beginPath();
        if (p.s === 0) ctx.arc(0, 0, p.r * 0.75, 0, 6.2832);
        else if (p.s === 1) { ctx.moveTo(0, -p.r); ctx.lineTo(p.r, p.r * 0.8); ctx.lineTo(-p.r, p.r * 0.8); }
        else if (p.s === 2) ctx.rect(-p.r * 0.7, -p.r * 0.7, p.r * 1.4, p.r * 1.4);
        else { ctx.moveTo(0, -p.r); ctx.lineTo(p.r, 0); ctx.lineTo(0, p.r); ctx.lineTo(-p.r, 0); }
        ctx.fill(); ctx.restore();
      }
      if (alive && age < 3400 && !hiddenNow()) U.confRaf = requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, W, H); U.confRaf = 0; }
    }
    U.confRaf = requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- players: lobby, waiting
  function meOf(v) { return X && X.s && v && v.pl ? v.pl[X.s.me] : null; }
  BUILD['g-lobby'] = function () {
    return '<div class="qn-stack qn-glob">' +
      '<div class="qn-me" data-p="me"></div>' +
      '<section class="qn-sec"><div class="qn-lab">Your look</div><div class="qn-stack" data-p="look"></div></section>' +
      '<section class="qn-sec"><div class="qn-lab">Players <span class="qn-num" data-p="pcount"></span></div><div class="qn-chipsl" data-p="pl"></div></section></div>';
  };
  PATCH['g-lobby'] = function () {
    var x = X, v = x.view, me = meOf(v), ids = Object.keys(v.pl).sort(function (a, b) { return v.pl[a].j - v.pl[b].j; });
    fill('me', avatar(me, 'qn-av-xl') + '<div class="qn-memain"><div class="qn-lab">You’re in</div><div class="qn-title">' + esc(me.n) + '</div>' +
      '<p class="qn-waitline"><span class="qn-pulse"></span>Waiting for ' + esc(hostLabel(x)) + ' to start “' + esc(v.t) + '”…</p></div>');
    var taken = { c: {}, av: {} };
    ids.forEach(function (p) { if (p !== x.s.me) { taken.c[v.pl[p].c] = v.pl[p].n; taken.av[v.pl[p].av] = v.pl[p].n; } });
    fill('look', lookHtml(me ? { c: me.c, av: me.av } : myLook(), taken).replace(/<span class="qn-lab">Your (color|avatar)<\/span>/g, ''));
    fill('pcount', String(ids.length));
    fill('pl', ids.map(function (p) { return '<span class="qn-pchip' + (p === x.s.me ? ' is-me' : '') + '">' + avatar(v.pl[p], 'qn-av-s') + nameHtml(v.pl[p]) + '</span>'; }).join(''));
  };
  function scoreLine(v) {
    var me = X.s.me, s = v.sc[me] || 0, rk = v.rk[me], n = v.order.length;
    return rk ? '<span class="qn-lab">Your score</span><b class="qn-num">' + pts(s) + '</b><span class="qn-of">' + ord(rk) + ' of ' + n + '</span>' : '';
  }
  BUILD['g-round'] = function () {
    var v = X.view;
    return '<div class="qn-center qn-gwait"><div class="qn-lab">' + (v.nr > 1 ? 'Round ' + (v.ri + 1) + ' of ' + v.nr : v.rf > 0 ? 'Next up' : 'Get ready') + '</div>' +
      '<h2 class="qn-big">' + esc(v.nr > 1 ? v.rt : v.t) + '</h2><p class="qn-waitline"><span class="qn-pulse"></span>' + plural(v.rq, 'question') + ' — eyes on the screen…</p>' +
      '<div class="qn-scoreline" data-p="score"></div></div>';
  };
  PATCH['g-round'] = function () { fill('score', scoreLine(X.view)); };

  // ---------------------------------------------------------------- players: the question
  function myAnswer(v) {
    var x = X;
    if (!x || !v || !v.k) return null;
    if (x.mine[v.k] != null) return x.mine[v.k];
    if (!x.s || x.pp) return null;
    var me = x.s.me, evs = x.s.events();
    for (var i = evs.length - 1; i >= 0; i--) {
      var e = evs[i];
      if (e.by === me && e.type === 'answer' && e.d && e.d.k === v.k && e.d.v != null) { x.mine[v.k] = e.d.v; return e.d.v; }
    }
    return null;
  }
  function gState(v) {
    if (!v.q) return '';
    if (v.q.t === 'buzz') return 'buzz';
    var me = X.s.me, mine = myAnswer(v) != null || (v.st && v.st[me]);
    return mine ? 'in' : v.ph === 'lock' ? 'lock' : 'ans';
  }
  function playTop(v, who) {
    return '<div class="qn-ptop">' + (who || '<span class="qn-pqn qn-num">' + (v.i + 1) + '<small>/' + v.nq + '</small></span>' + typeChip(v.q.t)) +
      '<span class="qn-sp"></span>' + (v.dl ? '<span class="qn-psecs qn-num" data-clock="text">–</span>' : '') + '</div>' +
      (v.dl ? '<div class="qn-pbar" aria-hidden="true"><i data-clock="bar"></i></div>' : '');
  }
  function answerArea(Q) {
    if (Q.t === 'mc') {
      return '<div class="qn-pans qn-pans-' + Q.o.length + '">' + Q.o.map(function (o, i) {
        return '<button type="button" class="qn-pa qn-h-' + OPT_HUE[i] + '" data-a="ans" data-v="' + i + '" aria-label="' + esc(Model.SHAPE_NAMES[i] + ': ' + o) + '">' +
          '<span class="qn-tmark">' + shape(i, 26) + '</span><span class="qn-palabel">' + esc(o) + '</span>' + (fine() ? '<kbd class="qn-kbd">' + (i + 1) + '</kbd>' : '') + '</button>';
      }).join('') + '</div>';
    }
    if (Q.t === 'tf') {
      return '<div class="qn-pans qn-pans-2 qn-pans-tf">' +
        '<button type="button" class="qn-pa qn-h-blue" data-a="ans" data-v="t"><span class="qn-tmark">' + icon('check', 28) + '</span><span class="qn-palabel">True</span></button>' +
        '<button type="button" class="qn-pa qn-h-amber" data-a="ans" data-v="f"><span class="qn-tmark">' + icon('x', 28) + '</span><span class="qn-palabel">False</span></button></div>';
    }
    if (Q.t === 'type') {
      return '<div class="qn-pform"><input class="qn-in qn-pin" data-in="ans" maxlength="80" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Type your answer" aria-label="Your answer">' +
        btn('send', 'Send', { cls: 'qn-primary qn-wide' }) + '<p class="qn-hint qn-c">Small typos are fine.</p></div>';
    }
    if (Q.t === 'num') {
      return '<div class="qn-pform"><div class="qn-numin"><input class="qn-in qn-pin qn-num" data-in="ans" inputmode="decimal" autocomplete="off" enterkeyhint="send" placeholder="Your guess" aria-label="Your guess">' +
        (Q.u ? '<span class="qn-unit">' + esc(Q.u) + '</span>' : '') + '</div>' + btn('send', 'Send', { cls: 'qn-primary qn-wide' }) + '<p class="qn-hint qn-c">Closest wins — near guesses score too.</p></div>';
    }
    return '';
  }
  function thumb(v) { return v.q.img ? '<img class="qn-pimg" src="' + esc(v.q.img) + '" alt="">' : ''; }
  function mineHtml(Q, a) {
    if (a == null) return '<span class="qn-muted">Sent</span>';
    if (Q.t === 'mc') return '<span class="qn-minec qn-h-' + OPT_HUE[a] + '">' + shape(a, 20) + '<span>' + esc(Q.o[a]) + '</span></span>';
    if (Q.t === 'tf') return '<span class="qn-minec qn-h-' + (a ? 'blue' : 'amber') + '">' + icon(a ? 'check' : 'x', 20) + '<span>' + (a ? 'True' : 'False') + '</span></span>';
    if (Q.t === 'num') return '<span class="qn-minet qn-num">' + esc(Model.fmtNum(+a)) + (Q.u ? ' <small>' + esc(Q.u) + '</small>' : '') + '</span>';
    return '<span class="qn-minet">“' + esc(a) + '”</span>';
  }
  BUILD['g-q'] = function () {
    var v = X.view, Q = v.q, st = gState(v);
    if (st === 'ans') return '<div class="qn-play qn-q-' + Q.t + '">' + playTop(v) + '<div class="qn-pq">' + esc(Q.q) + '</div>' + thumb(v) + answerArea(Q) + '</div>';
    if (st === 'buzz') return '<div class="qn-play qn-q-buzz">' + playTop(v) + '<div class="qn-pq">' + esc(Q.q) + '</div>' + thumb(v) + '<div class="qn-pbuzz" data-p="buzz"></div></div>';
    return '<div class="qn-play qn-q-' + Q.t + '">' + playTop(v) + '<div class="qn-pq qn-pq-s">' + esc(Q.q) + '</div>' +
      '<div class="qn-lockin" data-p="in"></div></div>';
  };
  AFTER['g-q'] = function () {
    var i = q('[data-in="ans"]');
    if (i && fine()) i.focus({ preventScroll: true });
  };
  PATCH['g-q'] = function () {
    var x = X, v = x.view, Q = v.q, st = gState(v);
    if (st === 'buzz') { fill('buzz', guestBuzz(v)); return; }
    if (st === 'ans') return;
    var a = myAnswer(v), n = Object.keys(v.st || {}).length;
    var head = st === 'lock' ? '<div class="qn-lockic is-none">' + icon('lock', 26) + '</div><div class="qn-lab">Time’s up</div><p class="qn-lockt">No answer this time.</p>'
      : '<div class="qn-lockic">' + icon('check', 26) + '</div><div class="qn-lab">' + (x.sending[v.k] ? 'Sending…' : 'Locked in') + '</div><div class="qn-mine">' + mineHtml(Q, a) + '</div>';
    fill('in', head + '<p class="qn-waitline">' + (v.ph === 'lock' ? '<span class="qn-pulse"></span>Answers are locked — the reveal is next.' : '<span class="qn-pulse"></span>Waiting for the others · <b class="qn-num">' + n + '</b> of ' + v.order.length + ' in') + '</p>');
  };
  function guestBuzz(v) {
    var x = X, me = x.s.me, b = v.bz || { q: [], out: [] }, pos = b.q.indexOf(me), out = b.out.indexOf(me) >= 0, up = b.up && v.pl[b.up];
    if (b.up === me) return '<div class="qn-bzstate is-up">' + avatar(v.pl[me], 'qn-av-xl') + '<div class="qn-lab">You’re up!</div><p class="qn-bzt">Say your answer out loud.</p></div>';
    if (out) return '<div class="qn-bzstate is-out"><div class="qn-lockic is-none">' + icon('x', 26) + '</div><div class="qn-lab">Not this time</div><p class="qn-bzt">You’re out of this question.</p>' + (up ? '<p class="qn-waitline">' + nameHtml(up) + ' is answering…</p>' : '') + '</div>';
    if (pos >= 0) return '<div class="qn-bzstate"><div class="qn-bzpos qn-num">' + ord(pos + 1) + '</div><div class="qn-lab">You buzzed</div>' + (up ? '<p class="qn-waitline">' + nameHtml(up) + ' is answering…</p>' : '') + '</div>';
    if (v.ph !== 'q') return '<div class="qn-bzstate"><div class="qn-lab">Buzzing is over</div></div>';
    return '<button type="button" class="qn-buzz" data-a="buzz"' + (v.pz ? ' disabled' : '') + '><span class="qn-buzzi">' + icon('bell', 40) + '</span><span>' + (up ? 'Buzz to be next' : 'Buzz!') + '</span></button>' +
      (up ? '<p class="qn-waitline">' + nameHtml(up) + ' is answering…</p>' : '<p class="qn-hint qn-c">First to buzz answers out loud.</p>');
  }
  // A player's answer: shown as locked in at once, sealed to the host.
  function send(val) {
    var x = X, v = x && x.view;
    if (!v || v.ph !== 'q' || !v.q) return;
    if (x.pp) { ppSend(val); return; }
    var k = v.k;
    if (myAnswer(v) != null || x.sending[k]) return;
    x.mine[k] = val; x.sending[k] = 1;
    vibrate(15);
    render();
    x.s.intent('answer', { k: k, v: val }, { private: true }).then(function (r) {
      delete x.sending[k];
      if (!r.ok && r.why !== 'already' && r.why !== 'timeout') { delete x.mine[k]; toast(why(r.why), 'error'); }
      if (X === x) { U.key = ''; render(); }
    });
  }
  function sendTyped() {
    var x = X, v = x && x.view, i = q('[data-in="ans"]');
    if (!v || !v.q || !i) return;
    var raw = i.value;
    if (v.q.t === 'num') {
      var n = Model.parseNum(raw);
      if (!isFinite(n)) { toast('Type a number', 'error'); i.focus(); return; }
      send(n);
    } else {
      var t = Model.txt(raw, Model.MAX.ans);
      if (!t) { toast('Type an answer first', 'error'); i.focus(); return; }
      send(t);
    }
  }
  function buzzIn() {
    var x = X, v = x && x.view;
    if (!v || v.ph !== 'q' || !v.q || v.q.t !== 'buzz' || x.buzzing === v.k) return;
    x.buzzing = v.k;
    vibrate(40);
    x.s.intent('buzz', { k: v.k }).then(function (r) {
      if (x.buzzing === v.k) x.buzzing = 0;
      if (!r.ok && r.why !== 'already') toast(why(r.why), 'error');
    });
  }

  // ---------------------------------------------------------------- players: reveal, scores, the end
  function answerHtml(v) {
    var Q = v.q, a = v.rev.a;
    if (Q.t === 'mc') return '<span class="qn-minec qn-h-' + OPT_HUE[a.i] + '">' + shape(a.i, 20) + '<span>' + esc(a.l) + '</span></span>';
    if (Q.t === 'tf') return '<span class="qn-minec qn-h-' + (a.v ? 'blue' : 'amber') + '">' + icon(a.v ? 'check' : 'x', 20) + '<span>' + (a.v ? 'True' : 'False') + '</span></span>';
    if (Q.t === 'num') return '<span class="qn-minet qn-num">' + esc(Model.fmtNum(a.v)) + (a.u ? ' <small>' + esc(a.u) + '</small>' : '') + '</span>';
    return '<span class="qn-minet">' + esc(a.l) + '</span>';
  }
  BUILD['g-reveal'] = function () {
    return '<div class="qn-stack qn-gres"><div data-p="res"></div><section class="qn-card" data-p="ans"></section><div class="qn-scoreline" data-p="score"></div></div>';
  };
  PATCH['g-reveal'] = function () {
    var x = X, v = x.view, me = x.s.me, e = v.rev.res[me], Q = v.q, a = myAnswer(v), h;
    if (Q.t === 'buzz' && !e) {
      var w = v.rev.d.b && v.rev.d.b.filter(function (b) { return b.ok === 1; })[0];
      h = '<div class="qn-result is-none"><div class="qn-resic">' + icon('bell', 30) + '</div><div class="qn-rtitle">' + (w ? esc(v.pl[w.p] ? v.pl[w.p].n : 'Someone') + ' got it' : 'Nobody got it') + '</div><p class="qn-muted">You sat this one out.</p></div>';
    } else if (!e || (!e.ok && a == null && Q.t !== 'buzz' && !e.g)) {
      h = '<div class="qn-result is-none"><div class="qn-resic">' + icon('lock', 30) + '</div><div class="qn-rtitle">No answer</div><p class="qn-muted">Be quicker next time!</p></div>';
    } else {
      var parts = [];
      if (e.g - e.sp - e.sb) parts.push(signed(e.g - e.sp - e.sb) + (e.ok ? '' : ' close'));
      if (e.sp) parts.push('+' + e.sp + ' speed');
      if (e.sb) parts.push('+' + e.sb + ' streak');
      h = '<div class="qn-result ' + (e.ok ? 'is-ok' : 'is-no') + '"><div class="qn-resic">' + icon(e.ok ? 'check' : 'x', 30) + '</div>' +
        '<div class="qn-rtitle">' + (e.ok ? 'Right!' : e.g > 0 ? 'Close!' : 'Not this time') + '</div>' +
        '<div class="qn-resp qn-num">' + signed(e.g) + ' <small>points</small></div>' +
        (parts.length > 1 ? '<div class="qn-chips qn-c">' + parts.map(function (p) { return '<span class="qn-bchip qn-num">' + esc(p) + '</span>'; }).join('') + '</div>' : '') +
        (e.ok && e.st > 1 ? '<p class="qn-streakl">🔥 ' + e.st + ' in a row</p>' : '') + '</div>';
    }
    fill('res', h);
    var mineG = Q.t === 'type' && a != null && v.rev.d.g ? v.rev.d.g.filter(function (g) { return g.key === Model.norm(a); })[0] : null;
    fill('ans', '<div class="qn-lab">The answer</div><div class="qn-mine">' + answerHtml(v) + '</div>' +
      (a != null && Q.t !== 'buzz' ? '<div class="qn-yours"><span class="qn-lab">You said</span>' + mineHtml(Q, a) + '</div>' : '') +
      (mineG && mineG.c && !mineG.ok ? '<p class="qn-hint">Close! The host can still accept it.</p>' : '') +
      (v.rev.note ? '<p class="qn-fact">' + esc(v.rev.note) + '</p>' : ''));
    fill('score', scoreLine(v));
  };
  BUILD['g-board'] = function () {
    var v = X.view, me = X.s.me;
    return '<div class="qn-stack qn-gboard"><div class="qn-myrank"><span class="qn-lab">You’re</span><b class="qn-num">' + ord(v.rk[me] || v.order.length) + '</b><span class="qn-of">of ' + v.order.length + ' · ' + plural(v.sc[me] || 0, 'point') + '</span></div>' +
      '<ol class="qn-board qn-board-s">' + boardRows(v, 5, me) + '</ol><p class="qn-waitline qn-c"><span class="qn-pulse"></span>Next question coming up…</p></div>';
  };
  AFTER['g-board'] = function () { animateBoard(q('.qn-board')); };
  BUILD['g-final'] = function () {
    var v = X.view, me = X.s.me, mine = v.fin.players.filter(function (e) { return e.p === me; })[0];
    var head = mine ? '<div class="qn-myrank qn-myfinal"><span class="qn-lab">You finished</span><b class="qn-num">' + ord(mine.r) + '</b><span class="qn-of">of ' + v.fin.players.length + ' · ' + plural(mine.s, 'point') + ' · ' + mine.ok + ' of ' + mine.of + ' right</span></div>' : '';
    return '<div class="qn-stack qn-gfinal"><canvas class="qn-confetti" aria-hidden="true"></canvas>' + head + podium(v, me) + restRows(v, me) +
      '<p class="qn-waitline qn-c">Thanks for playing!</p>' + btn('m-home', 'Back to start', { cls: 'qn-quiet qn-wide' }) + '</div>';
  };
  AFTER['g-final'] = function () {
    var v = X.view, mine = v.fin.players.filter(function (e) { return e.p === X.s.me; })[0], cv = q('.qn-confetti');
    if (cv && mine && mine.r <= 3) setTimeout(function () { if (U && cv.isConnected) confetti(cv); }, 250);
  };

  // ---------------------------------------------------------------- pass and play: one player's private turn
  BUILD['pp-ans'] = function () {
    var v = X.view, p = v.pl[U.ppTurn];
    if (!p) { U.ppTurn = null; return BUILD.loading(); }
    return '<div class="qn-play qn-ppans qn-q-' + v.q.t + '">' +
      playTop(v, avatar(p, 'qn-av-s') + '<span class="qn-ppwho">' + esc(p.n) + '’s answer</span>' + btn('pp-cancel', '', { icon: 'x', cls: 'qn-ib', label: 'Cancel' })) +
      '<div class="qn-pq">' + esc(v.q.q) + '</div>' + thumb(v) + answerArea(v.q) + '</div>';
  };
  AFTER['pp-ans'] = AFTER['g-q'];
  function ppSend(val) {
    var x = X, v = x.view, p = U.ppTurn;
    if (!p) return;
    var r = Model.act(x.M, 'answer', { p: p, k: v.k, v: val }, Date.now(), present(x));
    U.ppTurn = null;
    if (r === true) commit(x);   // the pass screen ticks their name: pass it on
    else { toast(why(r), 'error'); render(); }
  }

  // ---------------------------------------------------------------- sheets: the menu, the players
  function openSheet(kind) {
    if (U.sheetKind === kind) { closeSheet(); return; }
    U.sheetKind = kind;
    fillSheet();
    U.sheet.hidden = false; U.scrim.hidden = false;
    var f = U.sheet.querySelector('button:not([disabled])');
    if (f && fine()) f.focus();
  }
  function fillSheet() {
    var x = X;
    if (!x) { closeSheet(); return; }
    var v = x.view, playing = v && v.ph !== 'lobby' && v.ph !== 'final', h;
    if (U.sheetKind === 'menu') {
      var item = function (a, label, sub, cls) { return '<button type="button" role="menuitem" class="qn-mi' + (cls ? ' ' + cls : '') + '" data-a="' + a + '"><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>'; };
      h = '<div class="qn-menu" role="menu">' +
        (!x.pp ? item('copy', 'Copy the invite link') : '') +
        (x.host ? item('present', U.present ? 'Leave full screen' : 'Present full screen', 'For a TV or projector · F') : '') +
        (x.host && v && v.ph === 'q' && !x.pp ? item(v.pz ? 'resume' : 'pause', v.pz ? 'Resume' : 'Pause', 'Stops the clock · P') : '') +
        (x.host && v && (v.ph === 'q' || v.ph === 'lock') ? item('skip', 'Skip this question', 'It doesn’t count for anyone') : '') +
        (x.host && playing ? item('m-finish', U.armed === 'm-finish' ? 'Tap again to finish now' : 'Finish now', 'Straight to the final results') : '') +
        item('m-home', 'Back to start', x.pp ? 'The game is kept — continue it from the start screen' : 'You stay in the game — rejoin from the start screen') +
        (x.pp ? item('m-end', U.armed === 'm-end' ? 'Tap again to discard it' : 'Discard this game', 'It can’t be undone', 'qn-danger')
          : x.host ? item('m-end', U.armed === 'm-end' ? 'Tap again to end it' : 'End the game', 'For everyone — it can’t be undone', 'qn-danger')
            : item('m-leave', U.armed === 'm-leave' ? 'Tap again to leave' : 'Leave the game', 'Your score stays on the board', 'qn-danger')) + '</div>';
    } else {
      var ids = v ? v.order.slice() : [], on = {};
      x.roster.forEach(function (p) { on[p.id] = p; });
      var rows = ids.map(function (pid) {
        var p = v.pl[pid], r = on[pid], arm = U.armed === 'kick:' + pid;
        var st = x.pp ? '' : r && r.on ? '' : 'away';
        var kick = x.host && !(x.pp && v.ph !== 'lobby') ? '<button type="button" class="qn-ib qn-kick' + (arm ? ' is-armed' : '') + '" data-a="kick" data-v="' + pid + '" aria-label="Remove ' + esc(p.n) + '" title="Remove ' + esc(p.n) + '">' + (arm ? 'Remove?' : icon('x', 14)) + '</button>' : '';
        return '<li class="qn-pl' + (!x.pp && x.s && pid === x.s.me ? ' is-me' : '') + '"><span class="qn-brk qn-num">' + v.rk[pid] + '</span>' + avatar(p, 'qn-av-s') + nameHtml(p) + '<span class="qn-pact">' + esc(st) + '</span><b class="qn-num qn-psc">' + pts(v.sc[pid] || 0) + '</b>' + kick + '</li>';
      }).join('');
      h = '<div class="qn-psheet"><div class="qn-lab">Players' + (x.pp ? '' : ' · ' + (x.status === 'online' ? 'you’re online' : x.status === 'offline' ? 'you’re offline' : 'connecting')) + '</div><ul class="qn-players">' + (rows || '<li class="qn-empty">Nobody yet.</li>') + '</ul></div>';
    }
    if (U.sheet.__h !== h) { U.sheet.__h = h; U.sheet.innerHTML = h; }
  }
  function closeSheet() {
    if (!U || !U.sheetKind) return false;
    U.sheetKind = ''; U.sheet.hidden = true; U.scrim.hidden = true; U.sheet.innerHTML = ''; U.sheet.__h = '';
    keepFocus();
    return true;
  }
  function arm(what) {
    U.armed = what;
    clearTimeout(U.armT);
    U.armT = setTimeout(function () { if (U) { U.armed = ''; refresh(); } }, 3200);
  }
  function disarm() { if (U && U.armed) { U.armed = ''; clearTimeout(U.armT); refresh(); } }
  function refresh() {
    if (!U) return;
    if (U.sheetKind) { U.sheet.__h = ''; fillSheet(); }
    if (U.mode === 'home') U.key = '';
    render();
  }
  function kickPlayer(pid) {
    var x = X;
    if (!x || !x.host) return;
    if (U.armed !== 'kick:' + pid) { arm('kick:' + pid); refresh(); return; }
    disarm();
    var n = x.view && x.view.pl[pid] ? x.view.pl[pid].n : 'Player';
    if (!x.pp) x.s.kick(pid);
    if (hostAct('kick', { p: pid }) === true) toast(n + ' was removed');
  }

  // ---------------------------------------------------------------- input
  var ARMS = { kick: 1, 'm-end': 1, 'm-leave': 1, 'm-finish': 1, skip: 1, 'pp-drop': 1 };
  function onClick(e) {
    if (!U) return;
    if (e.target === U.scrim) { closeSheet(); disarm(); return; }
    var b = e.target.closest('[data-a]');
    if (!b || !U.root.contains(b) || b.disabled) return;
    var a = b.getAttribute('data-a'), val = b.getAttribute('data-v'), x = X;
    if (!ARMS[a] && U.armed) { U.armed = ''; clearTimeout(U.armT); }
    switch (a) {
      case 'noop': break;
      case 'host': hostNew(false); break;
      case 'local': hostNew(true); break;
      case 'pp-new': ppNew(); break;
      case 'pp-resume': { var pp = ppLoad(); if (pp) ppStart(pp.G); break; }
      case 'pp-drop':
        if (U.armed !== 'pp-drop') { arm('pp-drop'); refresh(); break; }
        disarm(); try { Cade.store.remove(K_PP); } catch (er) { /* ignore */ } U.key = ''; render(); break;
      case 'paste-join': {
        var inp = q('[data-in="link"]'), r = PN.parseLink(inp ? inp.value : '', GAME);
        if (!r.ok) { toast(MSG[r.why === 'game' ? 'game' : r.why === 'version' ? 'version' : 'bad'][0], 'error'); if (inp) inp.focus(); break; }
        arrive(r.party);
        break;
      }
      case 'rejoin': { var g = gameEntry(b.getAttribute('data-id')), p = g && PN.decodeLink(g.p, GAME); if (p) arrive(p); else toast('That game isn’t here anymore'); break; }
      case 'forget': { var id = b.getAttribute('data-id'), gg = gameEntry(id); dropGame(id); if (gg && gg.role !== 'host') { var pp2 = PN.decodeLink(gg.p, GAME); if (pp2) PN.forget(pp2); } U.key = ''; render(); break; }
      case 'lib': setLib('home'); break;
      case 'change-quiz': if (x && x.host && x.view && x.view.ph === 'lobby') setLib('game'); break;
      case 'join': joinNow(); break;
      case 'me-c': setLook('c', val); break;
      case 'me-av': setLook('av', val); break;
      case 'retry': if (U.retry) { var rp = U.retry; U.retry = null; arrive(rp); } else route(); break;
      case 'm-home': closeSheet(); if (x) { disconnect(); ssDel(SS_OPEN); } setMode('home'); break;
      case 'menu': openSheet('menu'); break;
      case 'players': openSheet('players'); break;
      case 'present': closeSheet(); togglePresent(); break;
      case 'copy': if (x && x.party) copyText(linkOf(x.party)).then(function (ok) { toast(ok ? 'Invite link copied' : 'Couldn’t copy — select the link and copy it', ok ? 'success' : 'error'); }); closeSheet(); break;
      case 'share': if (x && x.party && navigator.share) navigator.share({ title: NAME, text: 'Join my quiz', url: linkOf(x.party) }).catch(noop); break;
      case 'kick': kickPlayer(val); break;
      case 'lockjoin': if (x && x.host && !x.pp) { x.locked = !x.locked; x.s.lock(x.locked); noteGame(x.party, { locked: x.locked }); toast(x.locked ? 'Joining is locked' : 'Players can join again'); render(); } break;
      case 'opt': setOptFrom(b); break;
      case 'start': case 'next': hostAct('next'); break;
      case 'lock': hostAct('lock'); break;
      case 'reveal': hostAct('reveal'); break;
      case 'pause': closeSheet(); hostAct('pause'); break;
      case 'resume': closeSheet(); hostAct('resume'); break;
      case 'skip':
        if (U.armed !== 'skip') { arm('skip'); refresh(); break; }
        disarm(); closeSheet(); hostAct('skip'); break;
      case 'judge-ok': hostAct('judge', { ok: true }); break;
      case 'judge-no': hostAct('judge', { ok: false }); break;
      case 'peek': U.peek = Date.now() + 4000; if (PATCH['h-q']) PATCH['h-q'](); break;
      case 'accept': { var gs = x && x.view && x.view.rev && x.view.rev.d.g, grp = gs && gs.filter(function (g2) { return g2.key === val; })[0]; if (grp) hostAct('accept', { key: val, on: !grp.ok }); break; }
      case 'again': if (hostAct('again') === true) toast('Back in the lobby — same players, scores reset'); break;
      case 'copy-res': copyText(resultsText()).then(function (ok) { toast(ok ? 'Results copied as a Markdown table' : 'Couldn’t copy', ok ? 'success' : 'error'); }); break;
      case 'note-res':
        if (U.present) { if (document.fullscreenElement === U.el) document.exitFullscreen().catch(noop); else setPresent(false); }
        toNote(resultsText(), 'The results'); break;
      case 'm-finish':
        if (U.armed !== 'm-finish') { arm('m-finish'); refresh(); break; }
        disarm(); closeSheet(); hostAct('end'); break;
      case 'm-end':
        if (U.armed !== 'm-end') { arm('m-end'); refresh(); break; }
        disarm(); closeSheet();
        if (x && x.pp) { X = null; clearTimeout(ppT); try { Cade.store.remove(K_PP); } catch (er) { /* ignore */ } setMode('home'); toast('Game discarded'); break; }
        if (x) { var ep = x.party; X = null; dropGame(ep.id); ssDel(SS_OPEN); try { Cade.store.remove(K_HBAK); } catch (er) { /* ignore */ } x.s.end().then(function () { toast('The quiz is over'); }); setMode('home'); }
        break;
      case 'm-leave':
        if (U.armed !== 'm-leave') { arm('m-leave'); refresh(); break; }
        disarm(); closeSheet();
        if (x) { var lp = x.party; X = null; ssDel(SS_OPEN); x.s.leave().then(function () { if (!PN.idsHere(lp).length) dropGame(lp.id); if (U && U.mode === 'home') { U.key = ''; render(); } }); toast('You left the quiz'); setMode('home'); }
        break;
      case 'ans': if (val === 't' || val === 'f') send(val === 't'); else send(+val); break;
      case 'send': sendTyped(); break;
      case 'buzz': buzzIn(); break;
      case 'pp-add': { var ni = q('[data-in="ppname"]'); if (ni) { ppAdd(ni.value); ni.value = ''; ni.focus(); } break; }
      case 'pp-av': if (x && x.pp && x.M.pl[val]) { Model.profile(x.M, val, { av: (x.M.pl[val].av + 1) % Model.AVATARS.length }); commit(x); } break;
      case 'pp-turn': if (x && x.pp) { U.ppTurn = val; render(); } break;
      case 'pp-cancel': U.ppTurn = null; render(); break;
      case 'pp-buzz': if (x && x.pp && x.view && x.view.k) { var rb = Model.act(x.M, 'buzz', { p: val, k: x.view.k }, Date.now(), present(x)); if (rb === true) commit(x); else toast(why(rb), 'error'); } break;
    }
  }
  function onInput(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (k === 'name') { var n = PN ? PN.cleanName(t.value) : t.value.trim(); Cade.store.set(K_NAME, n); }
  }
  function primary() { var b = U.main.querySelector('[data-primary]:not([disabled])'); if (b) b.click(); return !!b; }
  function onKey(e) {
    if (!U) return;
    e.stopPropagation();   // the note's shortcuts stay out of the game
    if (e.defaultPrevented) return;   // the editor handled it
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in'), typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (closeSheet()) { disarm(); return; }
      if (U.armed) { disarm(); return; }
      if (U.ppTurn) { U.ppTurn = null; render(); return; }
      if (U.present) { if (document.fullscreenElement === U.el) document.exitFullscreen().catch(noop); else setPresent(false); return; }
      if (typing && t.value) { t.blur(); U.root.focus({ preventScroll: true }); return; }
      if (U.mode === 'lib') { if (!(U.ed && U.ed.escape && U.ed.escape())) leaveLib(null); return; }   // the library: back where you came from
      close();
      return;
    }
    if (e.key === 'Enter' && k) {
      e.preventDefault();
      if (k === 'name') { if (U.mode === 'join') joinNow(); else hostNew(!PN.hosting().can); }
      else if (k === 'link') { var b = q('[data-a="paste-join"]'); if (b) b.click(); }
      else if (k === 'ans') sendTyped();
      else if (k === 'ppname') { ppAdd(t.value); t.value = ''; }
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || U.mode !== 'game' || !X) return;
    var x = X, v = x.view, key = e.key.length === 1 ? e.key.toLowerCase() : e.key, onBtn = t.tagName === 'BUTTON';
    if (x.host && !U.ppTurn) {
      if ((key === ' ' || key === 'Enter') && onBtn) return;   // the focused button
      if (key === ' ' || key === 'Enter' || key === 'ArrowRight' || key === 'n') { if (primary()) e.preventDefault(); return; }
      if (key === 'p' && v && v.ph === 'q' && !x.pp) { e.preventDefault(); hostAct(v.pz ? 'resume' : 'pause'); return; }
      if (key === 'f') { e.preventDefault(); togglePresent(); return; }
      return;
    }
    if (v && v.ph === 'q' && v.q) {
      if (v.q.t === 'mc' && /^[1-4]$/.test(key) && +key <= v.q.o.length) { e.preventDefault(); send(+key - 1); return; }
      if (v.q.t === 'tf' && (key === 't' || key === 'f' || key === '1' || key === '2')) { e.preventDefault(); send(key === 't' || key === '1'); return; }
      if (v.q.t === 'buzz' && (key === ' ' || key === 'b') && !onBtn) { e.preventDefault(); buzzIn(); }
    }
  }

  // ---------------------------------------------------------------- the clock
  // The countdown is drawn from timestamps (the host's deadline, PartyNet's shared clock),
  // in one rAF loop that runs only while a question is open and the panel is visible.
  function clock() {
    if (!U) return;
    var v = X && X.view, has = U.mode === 'game' && v && v.q && v.dl && (v.ph === 'q' || v.ph === 'lock') && !U.ppTurn;
    var els = has ? U.main.querySelectorAll('[data-clock]') : [];
    if (els.length) paintClock(v, els);
    var run = els.length && v.ph === 'q' && !v.ps && !hiddenNow();
    if (run && !U.raf) U.raf = requestAnimationFrame(function () { if (U) { U.raf = 0; clock(); } });
    else if (!run && U.raf) { cancelAnimationFrame(U.raf); U.raf = 0; }
  }
  function paintClock(v, els) {
    var x = X, left = v.ph === 'lock' ? 0 : remain(v, x.s.now()), total = v.q.time * 1000, s = Math.ceil(left / 1000);
    var frac = total ? Math.max(0, Math.min(1, (reduced() ? s * 1000 : left) / total)) : 0, low = s <= 5;
    for (var i = 0; i < els.length; i++) {
      var el = els[i], kind = el.getAttribute('data-clock');
      if (kind === 'ring') {
        var c = el.querySelector('.qn-ring1'), tx = el.querySelector('.qn-secs');
        if (c) c.style.strokeDashoffset = (2 * Math.PI * 21 * (1 - frac)).toFixed(2);
        if (tx && tx.__s !== s) { tx.__s = s; tx.textContent = s; }
        el.classList.toggle('is-low', low && v.ph === 'q');
      } else if (kind === 'text') {
        if (el.__s !== s) { el.__s = s; el.textContent = s + 's'; }
        el.classList.toggle('is-low', low && v.ph === 'q');
      } else if (kind === 'bar') {
        el.style.transform = 'scaleX(' + frac.toFixed(4) + ')';
        el.classList.toggle('is-low', low);
      }
    }
  }
  // Four times a second: the host's countdown (it runs even while minimized or hidden),
  // a typed answer sent as time runs out, the peek, the banners.
  function tick() {
    if (!U) return;
    var x = X, v = x && x.view;
    if (x && x.host && !x.pp && x.M && x.M.phase === 'q' && Model.tick(x.M, x.s.now())) { commit(x); return; }
    if (U.peek && U.peek < Date.now()) { U.peek = 0; if (screen() === 'h-q') PATCH['h-q'](); }
    if (x && !x.host && v && v.ph === 'q' && v.q && (v.q.t === 'type' || v.q.t === 'num') && v.dl && !v.ps && myAnswer(v) == null && !x.sending[v.k]) {
      var inp = q('[data-in="ans"]'), left = remain(v, x.s.now());
      if (inp && inp.value.trim() && left != null && left < 350) {
        if (v.q.t === 'num' ? isFinite(Model.parseNum(inp.value)) : Model.txt(inp.value)) sendTyped();
      }
    }
    if (hiddenNow()) return;
    U.tk = ((U.tk || 0) + 1) % 4;
    if (!U.tk) renderBanner();
    if (!U.raf) clock();
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Host a trivia night on the big screen — players join by link or QR and answer on their phones',
    icon: EMOJI,
    tags: 'game,party,trivia,quiz,party game,multiplayer,quiz night,pub quiz,buzzer,scoreboard,friends,link,invite,qr,questions',
    open: open,
    close: close
  });
})();
