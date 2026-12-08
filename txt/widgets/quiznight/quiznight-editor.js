/* Quiz Night — the quiz library and editor. Loaded on demand by quiznight.js (a <script>
 * from its own folder) and mounted into the panel: window.__QuizNightEditor.mount(el, ctx)
 * → { unmount, escape, remote, flush }. ctx brings the Model, the library (synced, merged
 * per quiz by quiznight.js), the starter packs, the picture store and a few helpers.
 *
 * Views: the library (starter packs, a random mix, your quizzes with a size meter), the
 * editor (rounds and questions of every type; reorder by dragging the grip or with
 * Alt+↑/↓; duplicate; pictures downscaled — small ones inline and synced, bigger ones kept
 * on this device with a small synced thumbnail), and import (Markdown or JSON: pasted, from
 * a file, or from the open note). Edits save on their own, a moment after you stop typing.
 * Classes: qne-* (and the shared qn-* controls). */
(function () {
  'use strict';
  var INLINE_MAX = 14000, THUMB_MAX = 8500, BIG_SIDE = 1024;

  function mount(root, ctx) {
    var M = ctx.Model, esc = ctx.esc, icon = ctx.icon, MAX = M.MAX;
    var E = { view: 'lib', z: null, isNew: false, dirty: false, saveT: 0, open: '', armed: '', armT: 0, imp: '', impRes: null, impT: 0, help: false,
      rnd: { cats: [], n: 12 }, drag: null, busy: false, full: false, savedAt: 0 };
    var el = document.createElement('div');
    el.className = 'qne';
    root.appendChild(el);
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointerdown', onDown);

    // ------------------------------------------------------------ helpers
    function fmtKB(n) { return n < 1000 ? n + ' bytes' : (n / 1000).toFixed(n < 10000 ? 1 : 0) + ' KB'; }
    function lib() { return ctx.lib(); }
    function arm(what) { E.armed = what; clearTimeout(E.armT); E.armT = setTimeout(function () { E.armed = ''; render(); }, 3200); }
    function disarm() { if (E.armed) { E.armed = ''; clearTimeout(E.armT); } }
    function btn(a, label, o) {
      o = o || {};
      return '<button type="button" class="qn-btn' + (o.cls ? ' ' + o.cls : '') + '" data-e="' + a + '"' + (o.data || '') + (o.disabled ? ' disabled' : '') +
        (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + '>' +
        (o.icon ? icon(o.icon, o.isz || 15) : '') + (label ? '<span>' + label + '</span>' : '') + '</button>';
    }
    function ib(a, ic, label, o) {
      o = o || {};
      return '<button type="button" class="qn-ib' + (o.cls ? ' ' + o.cls : '') + '" data-e="' + a + '"' + (o.data || '') + (o.disabled ? ' disabled' : '') +
        ' aria-label="' + esc(label) + '" title="' + esc(o.title || label) + '">' + (o.text || icon(ic, o.isz || 15)) + '</button>';
    }
    function findQ(qid) {
      var z = E.z;
      for (var ri = 0; ri < z.rounds.length; ri++) for (var qi = 0; qi < z.rounds[ri].qs.length; qi++) if (z.rounds[ri].qs[qi].id === qid) return { ri: ri, qi: qi, q: z.rounds[ri].qs[qi] };
      return null;
    }
    function packQuiz(id) { var p = ctx.packs().filter(function (x) { return 'pack:' + x.id === id; })[0]; return p ? p.quiz : null; }
    function newQ(t) {
      var q = { id: M.newId('q'), t: t, q: '', time: M.DEF_TIME[t], pts: M.DEF_PTS };
      if (t === 'mc') { q.o = ['', '', '', '']; q.a = 0; }
      else if (t === 'tf') q.a = true;
      else if (t === 'type') q.a = [''];
      else if (t === 'num') { q.a = 0; q.tol = 0; q.u = ''; }
      else q.a = '';
      return q;
    }
    function quizLine(z) {
      var n = M.count(z), r = z.rounds.length, bad = M.problems(M.cleanQuiz(z)).length;
      return ctx.plural(n, 'question') + (r > 1 ? ' · ' + ctx.plural(r, 'round') : '') + (z.u ? ' · edited ' + ctx.ago(z.u) : '') + (bad ? ' · ' + bad + ' to fix' : '');
    }

    // ------------------------------------------------------------ rendering
    function render(keep) {
      var f = keep !== false ? focusKey() : null, sc = ctx.scroller ? ctx.scroller.scrollTop : 0;
      el.innerHTML = E.view === 'edit' ? editHtml() : E.view === 'import' ? importHtml() : libHtml();
      if (ctx.scroller) ctx.scroller.scrollTop = keep === false ? 0 : sc;
      if (f) refocus(f);
      if (ctx.keepFocus) ctx.keepFocus();
      if (E.view === 'import') patchImport();
    }
    function focusKey() {
      var a = document.activeElement;
      if (!a || !el.contains(a)) return null;
      return { e: a.getAttribute('data-e'), f: a.getAttribute('data-f'), v: a.getAttribute('data-v'), qid: a.getAttribute('data-qid'), ri: a.getAttribute('data-ri'),
        s: typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null };
    }
    function refocus(k) {
      var sel = k.e ? '[data-e="' + k.e + '"]' : k.f ? '[data-f="' + k.f + '"]' : '';
      if (!sel) return;
      if (k.v != null) sel += '[data-v="' + k.v + '"]';
      if (k.qid != null) sel += '[data-qid="' + k.qid + '"]';
      if (k.ri != null) sel += '[data-ri="' + k.ri + '"]';
      var t = null;
      try { t = el.querySelector(sel); } catch (e) { t = null; }
      if (!t || t.disabled) return;
      t.focus({ preventScroll: true });
      if (k.s && typeof t.setSelectionRange === 'function') { try { t.setSelectionRange(k.s[0], k.s[1]); } catch (e) { /* ignore */ } }
    }

    // ---- the library
    function libHtml() {
      var sel = ctx.selected(), L = lib(), mine = M.libList(L), size = ctx.size(), pct = Math.min(100, Math.round(size * 100 / ctx.LIB_MAX));
      var packs = ctx.packs().map(function (p) {
        var id = 'pack:' + p.id, on = sel === id;
        return '<li class="qne-item' + (on ? ' is-sel' : '') + '"><button type="button" class="qne-main" data-e="pick" data-id="' + id + '">' +
          '<span class="qne-ic" aria-hidden="true">' + p.icon + '</span><span class="qne-t"><span class="qne-tt">' + esc(p.title) + '</span><small>' + esc(ctx.plural(M.count(p.quiz), 'question') + ' · ' + p.blurb) + '</small></span>' +
          (on ? '<span class="qne-on">' + icon('check', 14) + 'Playing</span>' : '') + '</button>' +
          ib('dup-pack', 'copy', 'Copy “' + p.title + '” to edit', { data: ' data-id="' + id + '"' }) + '</li>';
      }).join('');
      var cats = ctx.packs().map(function (p) {
        var on = E.rnd.cats.indexOf(p.id) >= 0;
        return '<button type="button" class="qne-cat' + (on ? ' is-on' : '') + '" data-e="cat" data-v="' + p.id + '" aria-pressed="' + on + '">' + p.icon + ' ' + esc(p.title) + '</button>';
      }).join('');
      var rows = mine.map(function (z) {
        var on = sel === z.id, arm = E.armed === 'del:' + z.id;
        return '<li class="qne-item' + (on ? ' is-sel' : '') + '"><button type="button" class="qne-main" data-e="pick" data-id="' + esc(z.id) + '">' +
          '<span class="qne-ic" aria-hidden="true">📝</span><span class="qne-t"><span class="qne-tt">' + esc(z.title) + '</span><small>' + esc(quizLine(z)) + '</small></span>' +
          (on ? '<span class="qne-on">' + icon('check', 14) + 'Playing</span>' : '') + '</button>' +
          ib('edit', 'note', 'Edit “' + z.title + '”', { data: ' data-id="' + esc(z.id) + '"', text: '<span class="qne-ibt">Edit</span>' }) +
          ib('dup', 'copy', 'Duplicate “' + z.title + '”', { data: ' data-id="' + esc(z.id) + '"' }) +
          ib('del', 'x', 'Delete “' + z.title + '”', { data: ' data-id="' + esc(z.id) + '"', cls: arm ? 'is-armed' : '', text: arm ? 'Delete?' : '' }) + '</li>';
      }).join('');
      return '<div class="qne-head">' + ib('back', 'back', 'Back') + '<h2 class="qn-title">Quizzes</h2><span class="qn-sp"></span>' +
          btn('import', 'Import', { icon: 'down' }) + btn('new', 'New quiz', { cls: 'qn-primary', icon: 'plus' }) + '</div>' +
        '<p class="qn-hint">' + (ctx.picking === 'game' ? 'Pick the quiz for this game.' : 'Pick the quiz to play, or make your own.') + '</p>' +
        '<section class="qne-sec"><div class="qn-lab">Starter packs</div><ul class="qne-list">' + packs + '</ul></section>' +
        '<section class="qne-sec"><div class="qn-lab">Random mix</div><div class="qne-rnd"><div class="qne-cats" role="group" aria-label="Categories">' + cats + '</div>' +
          '<div class="qne-rndrow"><span class="qn-hint">' + (E.rnd.cats.length ? 'From the categories you picked' : 'From every category') + '</span><span class="qn-sp"></span>' +
          '<div class="qne-step"><button type="button" data-e="rnd-n" data-v="-1" aria-label="Fewer questions"' + (E.rnd.n <= 5 ? ' disabled' : '') + '>−</button><span class="qn-num">' + E.rnd.n + '</span><button type="button" data-e="rnd-n" data-v="1" aria-label="More questions"' + (E.rnd.n >= 40 ? ' disabled' : '') + '>+</button></div>' +
          btn('rnd-go', 'Make a mix', { icon: 'replay' }) + '</div></div></section>' +
        '<section class="qne-sec"><div class="qne-sechead"><div class="qn-lab">Your quizzes</div><span class="qn-sp"></span>' +
          '<span class="qne-meter' + (pct >= 85 ? ' is-full' : '') + '" title="Your quizzes sync between your devices; pictures take the most room."><i style="width:' + pct + '%"></i></span><span class="qne-metert qn-num">' + fmtKB(size) + ' of ' + fmtKB(ctx.LIB_MAX) + '</span></div>' +
          (rows ? '<ul class="qne-list">' + rows + '</ul>' : '<div class="qne-emptyc"><p>No quizzes of your own yet.</p><p class="qn-hint">Start one from scratch, copy a starter pack to change it, or import one written in Markdown or JSON' + (ctx.canNote ? ' — even from your note' : '') + '.</p></div>') +
        '</section>';
    }

    // ---- the editor
    function editHtml() {
      var z = E.z, probs = M.problems(M.cleanQuiz(z)), probBy = {};
      probs.forEach(function (p) { probBy[p.id] = p.why; });
      var n = 0;
      var rounds = z.rounds.map(function (r, ri) {
        var arm = E.armed === 'rdel:' + ri;
        var qs = r.qs.map(function (q, qi) { n++; return qRow(q, ri, qi, n, probBy[q.id]); }).join('');
        return '<section class="qne-round" data-ri="' + ri + '"><div class="qne-rhead"><span class="qn-lab">Round ' + (ri + 1) + '</span>' +
          '<input class="qn-in qne-rtitle" data-f="rtitle" data-ri="' + ri + '" maxlength="' + MAX.round + '" value="' + esc(r.title) + '" aria-label="Round ' + (ri + 1) + ' title" placeholder="Round title">' +
          ib('r-up', 'up', 'Move round up', { data: ' data-ri="' + ri + '"', disabled: ri === 0, text: '↑' }) + ib('r-down', 'down', 'Move round down', { data: ' data-ri="' + ri + '"', disabled: ri === z.rounds.length - 1, text: '↓' }) +
          ib('r-del', 'x', 'Delete round ' + (ri + 1), { data: ' data-ri="' + ri + '"', cls: arm ? 'is-armed' : '', text: arm ? 'Delete?' : '', disabled: z.rounds.length < 2 }) + '</div>' +
          '<ol class="qne-qs" data-ri="' + ri + '">' + (qs || '<li class="qne-qempty">No questions in this round yet.</li>') + '</ol>' +
          '<div class="qne-add"><span class="qn-lab">Add</span>' + M.TYPES.map(function (t) { return '<button type="button" class="qne-addb qn-t-' + t + '" data-e="q-add" data-v="' + t + '" data-ri="' + ri + '">' + icon('plus', 12) + esc(M.TYPE_SHORT[t]) + '</button>'; }).join('') + '</div></section>';
      }).join('');
      return '<div class="qne-head">' + ib('lib', 'back', 'Back to your quizzes') +
          '<input class="qn-in qne-title" data-f="title" maxlength="' + MAX.title + '" value="' + esc(z.title) + '" aria-label="Quiz title" placeholder="Quiz title">' +
          '<span class="qne-saved" data-s="saved">' + savedText() + '</span></div>' +
        '<div class="qne-tools">' + btn('play', 'Play this quiz', { cls: 'qn-primary', icon: 'play' }) + '<span class="qn-sp"></span><span class="qn-lab">Export</span>' +
          btn('x-md', 'Markdown', { icon: 'copy', cls: 'qn-small qn-quiet', title: 'Copy as Markdown' }) + (ctx.canNote ? btn('x-note', 'Note', { icon: 'note', cls: 'qn-small qn-quiet', title: 'Add to the note as Markdown' }) : '') +
          btn('x-json', 'JSON', { icon: 'down', cls: 'qn-small qn-quiet', title: 'Download as JSON (with pictures)' }) + '</div>' +
        '<p class="qne-probs' + (probs.length ? ' is-bad' : '') + '" data-s="probs">' + probsText(probs) + '</p>' +
        rounds + '<button type="button" class="qn-rowbtn qne-addround" data-e="r-add">' + icon('plus', 16) + '<span>Add a round</span><span class="qn-muted">up to ' + MAX.rounds + '</span></button>' +
        '<p class="qn-hint qne-keys">Drag a question by its grip to move it, or focus it and press Alt+↑ / Alt+↓.</p>';
    }
    function probsText(probs) {
      var n = M.count(E.z);
      if (!n) return 'Add a question to get started.';
      return probs.length ? ctx.plural(probs.length, 'question needs', 'questions need') + ' a fix — ' + (probs.length === 1 ? 'it’s' : 'they’re') + ' left out of games until then.' : ctx.plural(n, 'question') + ', all ready to play.';
    }
    function savedText() { return E.full ? 'Not saved — too big' : E.dirty ? 'Saving…' : E.isNew ? 'Not saved yet' : 'Saved'; }
    function qSummary(q) { return q.q || 'Untitled question'; }
    function qRow(q, ri, qi, n, prob) {
      var open = E.open === q.id;
      return '<li class="qne-q' + (open ? ' is-open' : '') + (prob ? ' has-prob' : '') + '" data-qid="' + esc(q.id) + '">' +
        '<div class="qne-qrow"><span class="qne-grip" data-grip="1" title="Drag to move" aria-hidden="true">' + grip() + '</span>' +
        '<button type="button" class="qne-qmain" data-e="toggle" data-qid="' + esc(q.id) + '" aria-expanded="' + open + '">' +
          '<span class="qne-qn qn-num">' + n + '</span><span class="qn-tchip qn-t-' + q.t + '">' + esc(M.TYPE_SHORT[q.t]) + '</span>' +
          '<span class="qne-qt' + (q.q ? '' : ' is-empty') + '" data-s="qt">' + esc(qSummary(q)) + '</span>' +
          (q.img ? '<span class="qne-qimg" title="Has a picture">' + icon('image', 13) + '</span>' : '') +
          (prob ? '<span class="qne-warn" title="' + esc(prob) + '">!</span>' : '') +
          '<span class="qne-qmeta qn-num">' + q.time + 's · ' + q.pts + '</span></button></div>' +
        (open ? formHtml(q, ri, qi, prob) : '') + '</li>';
    }
    function grip() { return '<svg viewBox="0 0 12 18" width="10" height="16" fill="currentColor"><circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/><circle cx="3" cy="9" r="1.5"/><circle cx="9" cy="9" r="1.5"/><circle cx="3" cy="15" r="1.5"/><circle cx="9" cy="15" r="1.5"/></svg>'; }
    function formHtml(q, ri, qi, prob) {
      var types = M.TYPES.map(function (t) { return '<button type="button" data-e="q-type" data-v="' + t + '" aria-pressed="' + (q.t === t) + '"' + (q.t === t ? ' class="is-on"' : '') + '>' + esc(M.TYPE_SHORT[t]) + '</button>'; }).join('');
      var pic = ctx.picOf(q, function () { if (E.open === q.id) render(); });
      var times = M.TIMES.slice();
      if (times.indexOf(q.time) < 0) { times.push(q.time); times.sort(function (a, b) { return a - b; }); }
      var ptsl = M.POINTS.slice();
      if (ptsl.indexOf(q.pts) < 0) { ptsl.push(q.pts); ptsl.sort(function (a, b) { return a - b; }); }
      var f = E.z, flat = 0, total = M.count(f);
      for (var i = 0; i < ri; i++) flat += f.rounds[i].qs.length;
      flat += qi;
      var arm = E.armed === 'qdel:' + q.id;
      return '<div class="qne-form">' +
        '<div class="qn-seg qne-types" role="group" aria-label="Question type">' + types + '</div>' +
        '<label class="qn-field"><span class="qn-lab">Question</span><textarea class="qn-in qne-ta" data-f="q" rows="2" maxlength="' + MAX.q + '" placeholder="What do you want to ask?">' + esc(q.q) + '</textarea></label>' +
        '<div class="qne-pic">' + (pic ? '<img src="' + esc(pic) + '" alt="">' + btn('pic-del', 'Remove picture', { icon: 'x', cls: 'qn-small qn-quiet' }) : btn('pic-add', 'Add a picture', { icon: 'image', cls: 'qn-small' })) +
          (q.img && M.validImgRef(q.img) ? '<span class="qn-hint">Kept on this device; other devices get a small copy.</span>' : '') + '<input type="file" accept="image/*" data-f="pic" hidden></div>' +
        answerForm(q) +
        '<label class="qn-field"><span class="qn-lab">A fact for the reveal <small>(optional)</small></span><input class="qn-in" data-f="note" maxlength="' + MAX.note + '" value="' + esc(q.note || '') + '" placeholder="Shown with the answer"></label>' +
        '<div class="qne-meta"><label class="qne-sel"><span class="qn-lab">Time</span><select class="qn-in" data-f="time">' + times.map(function (t) { return '<option value="' + t + '"' + (t === q.time ? ' selected' : '') + '>' + t + ' seconds</option>'; }).join('') + '</select></label>' +
          '<label class="qne-sel"><span class="qn-lab">Points</span><select class="qn-in" data-f="pts">' + ptsl.map(function (p) { return '<option value="' + p + '"' + (p === q.pts ? ' selected' : '') + '>' + p + ' points</option>'; }).join('') + '</select></label></div>' +
        (prob ? '<p class="qne-probline">' + esc(prob) + '</p>' : '') +
        '<div class="qne-qtools">' + btn('q-up', 'Up', { cls: 'qn-small qn-quiet', disabled: flat === 0, title: 'Move up (Alt+↑)' }) + btn('q-down', 'Down', { cls: 'qn-small qn-quiet', disabled: flat === total - 1, title: 'Move down (Alt+↓)' }) +
          btn('q-dup', 'Duplicate', { icon: 'copy', cls: 'qn-small qn-quiet' }) + '<span class="qn-sp"></span>' +
          btn('q-del', arm ? 'Delete it?' : 'Delete', { icon: 'x', cls: 'qn-small ' + (arm ? 'is-armed' : 'qn-quiet') }) + '</div></div>';
    }
    function answerForm(q) {
      if (q.t === 'mc') {
        var rows = q.o.map(function (o, i) {
          var right = q.a === i;
          return '<div class="qne-opt qn-h-' + ctx.OPT_HUE[i] + (right ? ' is-right' : '') + '">' +
            '<button type="button" class="qne-mark" data-e="o-right" data-v="' + i + '" aria-pressed="' + right + '" aria-label="' + (right ? 'The right answer' : 'Mark as the right answer') + '" title="' + (right ? 'The right answer' : 'Mark as right') + '">' + ctx.shape(i, 18) + (right ? '<span class="qne-ok">' + icon('check', 11) + '</span>' : '') + '</button>' +
            '<input class="qn-in" data-f="o" data-v="' + i + '" maxlength="' + MAX.opt + '" value="' + esc(o) + '" placeholder="Option ' + (i + 1) + '" aria-label="Option ' + (i + 1) + '">' +
            (q.o.length > 2 ? ib('o-del', 'x', 'Remove option ' + (i + 1), { data: ' data-v="' + i + '"' }) : '') + '</div>';
        }).join('');
        return '<div class="qn-field"><span class="qn-lab">Options — tap a shape to mark the right one</span>' + rows +
          (q.o.length < 4 ? btn('o-add', 'Add an option', { icon: 'plus', cls: 'qn-small qn-quiet' }) : '') + '</div>';
      }
      if (q.t === 'tf') {
        return '<div class="qn-field"><span class="qn-lab">The answer</span><div class="qn-seg" role="group">' +
          '<button type="button" data-e="tf" data-v="1" aria-pressed="' + q.a + '"' + (q.a ? ' class="is-on"' : '') + '>True</button>' +
          '<button type="button" data-e="tf" data-v="0" aria-pressed="' + !q.a + '"' + (!q.a ? ' class="is-on"' : '') + '>False</button></div></div>';
      }
      if (q.t === 'type') {
        var list = (q.a.length ? q.a : ['']).map(function (a, i) {
          return '<div class="qne-ans"><input class="qn-in" data-f="a" data-v="' + i + '" maxlength="' + MAX.ans + '" value="' + esc(a) + '" placeholder="' + (i ? 'Another accepted spelling' : 'The answer') + '" aria-label="Accepted answer ' + (i + 1) + '">' +
            (q.a.length > 1 ? ib('a-del', 'x', 'Remove this answer', { data: ' data-v="' + i + '"' }) : '') + '</div>';
        }).join('');
        return '<div class="qn-field"><span class="qn-lab">Accepted answers</span>' + list +
          (q.a.length < MAX.answers ? btn('a-add', 'Add a spelling', { icon: 'plus', cls: 'qn-small qn-quiet' }) : '') +
          '<p class="qn-hint">Case, accents, “the”, and small typos are forgiven. At the reveal you can accept close answers too.</p></div>';
      }
      if (q.t === 'num') {
        return '<div class="qne-numrow"><label class="qn-field"><span class="qn-lab">The answer</span><input class="qn-in qn-num" data-f="num" inputmode="decimal" value="' + esc(String(q.a)) + '"></label>' +
          '<label class="qn-field"><span class="qn-lab">Scores within ±</span><input class="qn-in qn-num" data-f="tol" inputmode="decimal" value="' + (q.tol ? esc(String(q.tol)) : '') + '" placeholder="20 %"></label>' +
          '<label class="qn-field"><span class="qn-lab">Unit</span><input class="qn-in" data-f="u" maxlength="' + MAX.unit + '" value="' + esc(q.u || '') + '" placeholder="e.g. km"></label></div>' +
          '<p class="qn-hint">The closest guess wins the points; other guesses inside the range score part of them.</p>';
      }
      return '<label class="qn-field"><span class="qn-lab">The answer (only the host sees it)</span><input class="qn-in" data-f="buzz" maxlength="' + MAX.buzz + '" value="' + esc(q.a || '') + '" placeholder="What the host listens for"></label>' +
        '<p class="qn-hint">Players buzz on their phones; the first answers out loud and the host marks it right or wrong.</p>';
    }

    // ---- import
    var HELP = '# Quiz title\n## Round title\n? Question {20s 200pts}\n- [x] Right option\n- Wrong option\n\n? True or false: a question\n- [x] True\n- False\n\n? Typed answer\n= Answer\n= Another spelling\n\n? Closest number\n~ 8849 ± 300 m\n\n? Buzz in\n! Answer for the host\n> A fact shown at the reveal';
    function importHtml() {
      return '<div class="qne-head">' + ib('lib', 'back', 'Back to your quizzes') + '<h2 class="qn-title">Import a quiz</h2></div>' +
        '<p class="qn-sub">Paste Markdown or JSON, open a file' + (ctx.canNote ? ', or take it from your note (its selection, or all of it)' : '') + '.</p>' +
        '<div class="qn-row">' + (ctx.canNote ? btn('imp-note', 'From the note', { icon: 'note', cls: 'qn-small' }) : '') + btn('imp-file', 'Open a file…', { icon: 'down', cls: 'qn-small' }) +
          '<input type="file" accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain" data-f="impfile" hidden>' +
          '<span class="qn-sp"></span>' + btn('imp-help', E.help ? 'Hide the format' : 'The Markdown format', { cls: 'qn-small qn-quiet' }) + '</div>' +
        (E.help ? '<pre class="qne-help">' + esc(HELP) + '</pre>' : '') +
        '<textarea class="qn-in qne-ta qne-imp" data-f="imp" rows="10" spellcheck="false" placeholder="# My quiz&#10;## Round one&#10;? A question&#10;- [x] The right option&#10;- A wrong one">' + esc(E.imp) + '</textarea>' +
        '<div class="qne-impres" data-s="impres"></div>' +
        btn('imp-go', 'Add to your quizzes', { cls: 'qn-primary qn-wide', disabled: true });
    }
    function parseImport(text) {
      var t = String(text || '').trim();
      if (!t) return null;
      if (t.charAt(0) === '{' || t.charAt(0) === '[') { var j = M.fromJSON(t); return { quizzes: j.quizzes, errors: j.errors, json: true }; }
      var r = M.fromMarkdown(t);
      return { quizzes: r.count ? [r.quiz] : [], errors: r.errors, json: false };
    }
    function patchImport() {
      var box = el.querySelector('[data-s="impres"]'), go = el.querySelector('[data-e="imp-go"]'), R = E.impRes;
      if (!box) return;
      var h = '';
      if (R) {
        var n = R.quizzes.reduce(function (a, z) { return a + M.count(z); }, 0);
        h = n ? '<p class="qne-found">' + ctx.icon('check', 14) + '<span>' + (R.quizzes.length > 1 ? ctx.plural(R.quizzes.length, 'quiz', 'quizzes') + ', ' : '“' + esc(R.quizzes[0].title) + '” · ') + ctx.plural(n, 'question') + '</span></p>'
          : '<p class="qne-found is-none">No questions found yet.</p>';
        if (R.errors.length) {
          h += '<ul class="qne-errs">' + R.errors.slice(0, 12).map(function (e) { return '<li>' + (e.line ? '<span class="qn-num">Line ' + e.line + '</span> ' : '') + esc(e.msg) + '</li>'; }).join('') +
            (R.errors.length > 12 ? '<li>…and ' + (R.errors.length - 12) + ' more</li>' : '') + '</ul>';
        }
        if (go) go.disabled = !n;
      } else if (go) go.disabled = true;
      box.innerHTML = h;
    }
    function setImport(text) {
      E.imp = text;
      E.impRes = parseImport(text);
      var ta = el.querySelector('[data-f="imp"]');
      if (ta && ta.value !== text) ta.value = text;
      patchImport();
    }

    // ------------------------------------------------------------ saving
    function touch() {
      E.dirty = true;
      clearTimeout(E.saveT);
      E.saveT = setTimeout(save, 700);
      patchSaved();
    }
    function patchSaved() { var s = el.querySelector('[data-s="saved"]'); if (s) s.textContent = savedText(); }
    function save() {
      clearTimeout(E.saveT); E.saveT = 0;
      if (!E.z || !E.dirty) return true;
      var r = ctx.save(M.copy(E.z));
      if (!r) {
        if (!E.full) ctx.toast('Your quizzes are too big to sync — remove some pictures or quizzes', 'error', 4200);
        E.full = true; patchSaved();
        return false;
      }
      E.z.u = r.u; E.z.c = r.c; E.dirty = false; E.isNew = false; E.full = false;
      patchSaved();
      return true;
    }
    function openEdit(z, isNew) {
      save();
      E.z = M.copy(z); E.isNew = !!isNew; E.dirty = false; E.full = false; E.open = '';
      if (isNew && E.z.rounds[0] && E.z.rounds[0].qs[0]) E.open = E.z.rounds[0].qs[0].id;
      E.view = 'edit';
      render(false);
      var t = el.querySelector(isNew ? '[data-f="title"]' : '.qne-qmain');
      if (t && ctx.fine()) { t.focus({ preventScroll: true }); if (isNew && t.select) t.select(); }
    }
    function toLib() {
      save();
      E.view = 'lib'; E.z = null; E.open = '';
      render(false);
    }
    function dupQuiz(z, title) {
      var c = M.copy(z);
      c.id = M.newId('z'); c.title = title || c.title; delete c.src; c.c = 0; c.u = 0;
      c.rounds.forEach(function (r) { r.id = M.newId('r'); r.qs.forEach(function (q) { q.id = M.newId('q'); }); });
      var r = ctx.save(c);
      if (!r) { ctx.toast('No room for another copy — your quizzes are too big to sync', 'error', 4000); return null; }
      return r;
    }

    // ------------------------------------------------------------ edits
    function moveQ(qid, ri, idx) {
      var at = findQ(qid);
      if (!at) return;
      var q = E.z.rounds[at.ri].qs.splice(at.qi, 1)[0];
      if (at.ri === ri && at.qi < idx) idx--;
      var list = E.z.rounds[ri].qs;
      idx = Math.max(0, Math.min(list.length, idx));
      list.splice(idx, 0, q);
      touch();
    }
    function stepQ(qid, d) {
      var at = findQ(qid), z = E.z;
      if (!at) return false;
      if (d < 0) {
        if (at.qi > 0) moveQ(qid, at.ri, at.qi - 1);
        else if (at.ri > 0) moveQ(qid, at.ri - 1, z.rounds[at.ri - 1].qs.length);
        else return false;
      } else {
        if (at.qi < z.rounds[at.ri].qs.length - 1) moveQ(qid, at.ri, at.qi + 2);
        else if (at.ri < z.rounds.length - 1) moveQ(qid, at.ri + 1, 0);
        else return false;
      }
      return true;
    }
    function setType(q, t) {
      if (q.t === t) return;
      var was = q.t, n = newQ(t);
      if (q.time === M.DEF_TIME[was]) q.time = n.time;
      if (t === 'mc') { q.o = was === 'mc' ? q.o : n.o; q.a = 0; }
      else if (t === 'tf') q.a = true;
      else if (t === 'type') q.a = was === 'buzz' && q.a ? [q.a] : [''];
      else if (t === 'num') { q.a = 0; q.tol = 0; q.u = ''; }
      else q.a = was === 'type' && q.a.length ? q.a[0] : '';
      if (t !== 'mc') delete q.o;
      if (t !== 'num') { delete q.tol; delete q.u; }
      q.t = t;
      touch();
    }
    function curQ() { return E.open ? findQ(E.open) : null; }

    // ------------------------------------------------------------ pictures
    function loadImg(src) {
      return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('bad image')); }; im.src = src; });
    }
    function draw(im, side, qual) {
      var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, side / Math.max(w, h));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
      var c2 = cv.getContext('2d');
      c2.fillStyle = '#fff'; c2.fillRect(0, 0, cv.width, cv.height);
      c2.drawImage(im, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', qual);
    }
    function fit(im, sides, quals, max) {
      for (var i = 0; i < sides.length; i++) for (var j = 0; j < quals.length; j++) { var d = draw(im, sides[i], quals[j]); if (d.length <= max) return d; }
      return null;
    }
    // A picture for a question: small enough → inline (it syncs); else kept on this device
    // with a small synced thumbnail.
    function picFor(src) {
      return loadImg(src).then(function (im) {
        var small = fit(im, [560, 440, 360], [0.78, 0.68], INLINE_MAX);
        if (small) return { img: small };
        var thumb = fit(im, [320, 260, 200, 150], [0.7, 0.6, 0.5], THUMB_MAX);
        return ctx.imgPut(draw(im, BIG_SIDE, 0.84)).then(function (ref) { var o = { img: ref }; if (thumb) o.th = thumb; return o; });
      });
    }
    function addPic(file) {
      var at = curQ();
      if (!file || !at) return;
      if (!/^image\//.test(file.type)) { ctx.toast('That isn’t a picture', 'error'); return; }
      var url = URL.createObjectURL(file), qid = at.q.id;
      E.busy = true;
      picFor(url).then(function (p) {
        var cur = findQ(qid);
        if (!cur) return;
        cur.q.img = p.img;
        if (p.th) cur.q.th = p.th; else delete cur.q.th;
        touch(); render();
      }, function () { ctx.toast('Couldn’t read that picture', 'error'); }).then(function () { E.busy = false; URL.revokeObjectURL(url); });
    }

    // ------------------------------------------------------------ import
    function importNow() {
      var R = E.impRes;
      if (!R || !R.quizzes.length) return;
      var jobs = R.quizzes.map(function (z) {
        var c = M.copy(z), waits = [];
        c.id = M.newId('z'); c.c = 0; c.u = 0; delete c.src;
        c.rounds.forEach(function (r) {
          r.qs.forEach(function (q) {
            if (q.bigImg) {
              var big = q.bigImg;
              delete q.bigImg;
              waits.push(picFor(big).then(function (p) { q.img = p.img; if (p.th) q.th = p.th; }, function () { /* skip the picture */ }));
            }
          });
        });
        return Promise.all(waits).then(function () { return c; });
      });
      Promise.all(jobs).then(function (list) {
        var saved = [];
        list.forEach(function (c) { var r = ctx.save(c); if (r) saved.push(r); });
        if (!saved.length) { ctx.toast('No room — your quizzes are too big to sync', 'error', 4000); return; }
        if (saved.length < list.length) ctx.toast('Only ' + saved.length + ' of ' + list.length + ' fit — your quizzes are nearly full', 'error', 4000);
        else ctx.toast(saved.length > 1 ? ctx.plural(saved.length, 'quiz', 'quizzes') + ' imported' : '“' + saved[0].title + '” imported', 'success');
        E.imp = ''; E.impRes = null;
        if (saved.length === 1) openEdit(saved[0], false); else { E.view = 'lib'; render(false); }
      });
    }
    function readFile(file) {
      if (!file) return;
      if (file.size > 4000000) { ctx.toast('That file is too big', 'error'); return; }
      var fr = new FileReader();
      fr.onload = function () { setImport(String(fr.result || '')); };
      fr.onerror = function () { ctx.toast('Couldn’t read that file', 'error'); };
      fr.readAsText(file);
    }
    function exportJSON() {
      var z = M.cleanQuiz(M.copy(E.z)), refs = [];
      z.rounds.forEach(function (r) { r.qs.forEach(function (q) { if (M.validImgRef(q.img)) refs.push(q.img); }); });
      Promise.all(refs.map(function (ref) { return ctx.imgGet(ref).then(function (d) { return [ref, d]; }); })).then(function (pairs) {
        var map = {};
        pairs.forEach(function (p) { if (p[1]) map[p[0]] = p[1]; });
        var blob = new Blob([M.toJSON(z, map)], { type: 'application/json' }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = (z.title || 'quiz').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '.quiz.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        ctx.toast('Downloaded', 'success');
      });
    }

    // ------------------------------------------------------------ input
    function onClick(e) {
      var b = e.target.closest('[data-e]');
      if (!b || !el.contains(b) || b.disabled) return;
      var a = b.getAttribute('data-e'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id'), at = curQ(), z = E.z;
      var keepArm = a === 'del' || a === 'r-del' || a === 'q-del';
      if (!keepArm) disarm();
      switch (a) {
        case 'back': save(); ctx.back(); break;
        case 'lib': toLib(); break;
        case 'pick': {
          var pz = id.indexOf('pack:') === 0 ? packQuiz(id) : lib().qz[id];
          if (pz && !M.count(M.forPlay(pz))) { ctx.toast('That quiz has no playable questions yet', 'error'); break; }
          if (pz) ctx.pick(id, pz);
          break;
        }
        case 'new': openEdit(M.cleanQuiz({ id: M.newId('z'), title: 'Untitled quiz', rounds: [{ title: 'Round 1', qs: [newQ('mc')] }] }), true); break;
        case 'edit': { var ez = lib().qz[id]; if (ez) openEdit(ez, false); break; }
        case 'dup': { var dz = lib().qz[id]; if (dz) { var c = dupQuiz(dz, dz.title + ' (copy)'); if (c) openEdit(c, false); } break; }
        case 'dup-pack': { var pk = packQuiz(id); if (pk) { var c2 = dupQuiz(pk, pk.title); if (c2) { ctx.toast('A copy is in your quizzes — change it as you like', 'success'); openEdit(c2, false); } } break; }
        case 'del':
          if (E.armed !== 'del:' + id) { arm('del:' + id); render(); break; }
          disarm(); if (ctx.remove(id)) ctx.toast('Quiz deleted'); render(); break;
        case 'import': E.view = 'import'; render(false); { var ta = el.querySelector('[data-f="imp"]'); if (ta && ctx.fine()) ta.focus(); } break;
        case 'cat': { var i = E.rnd.cats.indexOf(v); if (i >= 0) E.rnd.cats.splice(i, 1); else E.rnd.cats.push(v); render(); break; }
        case 'rnd-n': E.rnd.n = Math.max(5, Math.min(40, E.rnd.n + (+v))); render(); break;
        case 'rnd-go': { var rq = M.randomQuiz(ctx.packs(), E.rnd.cats, E.rnd.n); if (rq) ctx.pick('random', rq); break; }
        case 'play': {
          var cz = M.cleanQuiz(M.copy(z)), n = M.count(M.forPlay(cz));
          if (!n) { ctx.toast('Add a question that’s ready to play first', 'error'); break; }
          if (!save()) break;
          var bad = M.problems(cz).length;
          if (bad) ctx.toast(ctx.plural(bad, 'question') + ' still to fix — left out for now', 'info', 3000);
          ctx.pick(z.id, lib().qz[z.id] || cz);
          break;
        }
        case 'x-md': ctx.copyText(M.toMarkdown(z)).then(function (ok) { ctx.toast(ok ? 'Copied as Markdown' : 'Couldn’t copy', ok ? 'success' : 'error'); }); break;
        case 'x-note': ctx.toNote(M.toMarkdown(z), 'The quiz'); break;
        case 'x-json': exportJSON(); break;
        case 'toggle': { var qid = b.getAttribute('data-qid'); E.open = E.open === qid ? '' : qid; render(); var tb = el.querySelector('[data-e="toggle"][data-qid="' + qid + '"]'); if (tb) tb.focus({ preventScroll: true }); if (E.open) scrollIntoQ(qid); break; }
        case 'q-add': {
          var ri = +b.getAttribute('data-ri'), list = z.rounds[ri] && z.rounds[ri].qs;
          if (!list) break;
          if (M.count(z) >= MAX.total || list.length >= MAX.qs) { ctx.toast('That’s the most questions a quiz can have', 'error'); break; }
          var nq = newQ(v); list.push(nq); E.open = nq.id; touch(); render();
          var qt = el.querySelector('[data-f="q"]'); if (qt) { qt.focus(); } scrollIntoQ(nq.id);
          break;
        }
        case 'q-type': if (at) { setType(at.q, v); render(); } break;
        case 'q-up': case 'q-down': if (at && stepQ(at.q.id, a === 'q-up' ? -1 : 1)) { render(); scrollIntoQ(at.q.id); } break;
        case 'q-dup': if (at) {
          if (M.count(z) >= MAX.total) { ctx.toast('That’s the most questions a quiz can have', 'error'); break; }
          var cp = M.copy(at.q); cp.id = M.newId('q'); z.rounds[at.ri].qs.splice(at.qi + 1, 0, cp); E.open = cp.id; touch(); render(); scrollIntoQ(cp.id);
        } break;
        case 'q-del': if (at) {
          if (E.armed !== 'qdel:' + at.q.id) { arm('qdel:' + at.q.id); render(); break; }
          disarm(); z.rounds[at.ri].qs.splice(at.qi, 1); E.open = ''; touch(); render();
        } break;
        case 'o-right': if (at) { at.q.a = +v; touch(); render(); } break;
        case 'o-add': if (at && at.q.o.length < 4) { at.q.o.push(''); touch(); render(); var oi = el.querySelector('[data-f="o"][data-v="' + (at.q.o.length - 1) + '"]'); if (oi) oi.focus(); } break;
        case 'o-del': if (at && at.q.o.length > 2) { var k = +v; at.q.o.splice(k, 1); if (at.q.a === k) at.q.a = 0; else if (at.q.a > k) at.q.a--; touch(); render(); } break;
        case 'tf': if (at) { at.q.a = v === '1'; touch(); render(); } break;
        case 'a-add': if (at && at.q.a.length < MAX.answers) { at.q.a.push(''); touch(); render(); var ai = el.querySelector('[data-f="a"][data-v="' + (at.q.a.length - 1) + '"]'); if (ai) ai.focus(); } break;
        case 'a-del': if (at && at.q.a.length > 1) { at.q.a.splice(+v, 1); touch(); render(); } break;
        case 'pic-add': { var fi = el.querySelector('[data-f="pic"]'); if (fi) fi.click(); break; }
        case 'pic-del': if (at) { delete at.q.img; delete at.q.th; touch(); render(); } break;
        case 'r-add':
          if (z.rounds.length >= MAX.rounds) { ctx.toast('That’s the most rounds a quiz can have', 'error'); break; }
          z.rounds.push({ id: M.newId('r'), title: 'Round ' + (z.rounds.length + 1), qs: [] }); touch(); render();
          { var rt = el.querySelector('[data-f="rtitle"][data-ri="' + (z.rounds.length - 1) + '"]'); if (rt) { rt.focus(); rt.select(); } }
          break;
        case 'r-up': case 'r-down': {
          var r0 = +b.getAttribute('data-ri'), r1 = r0 + (a === 'r-up' ? -1 : 1);
          if (r1 < 0 || r1 >= z.rounds.length) break;
          var tmp = z.rounds[r0]; z.rounds[r0] = z.rounds[r1]; z.rounds[r1] = tmp; touch(); render();
          break;
        }
        case 'r-del': {
          var rd = +b.getAttribute('data-ri');
          if (z.rounds.length < 2) break;
          if (E.armed !== 'rdel:' + rd) { arm('rdel:' + rd); render(); break; }
          disarm(); z.rounds.splice(rd, 1); touch(); render();
          break;
        }
        case 'imp-note': { var t = ctx.noteText(); if (!t.trim()) ctx.toast('The note is empty', 'error'); else setImport(t); break; }
        case 'imp-file': { var ff = el.querySelector('[data-f="impfile"]'); if (ff) ff.click(); break; }
        case 'imp-help': E.help = !E.help; render(); break;
        case 'imp-go': importNow(); break;
      }
    }
    function scrollIntoQ(qid) {
      var li = el.querySelector('.qne-q[data-qid="' + qid + '"]');
      if (li && li.scrollIntoView) { try { li.scrollIntoView({ block: 'nearest', behavior: ctx.reduced() ? 'auto' : 'smooth' }); } catch (e) { /* ignore */ } }
    }
    function onInput(e) {
      var t = e.target, f = t.getAttribute('data-f'), v = t.getAttribute('data-v'), at = curQ();
      if (!f) return;
      if (f === 'imp') { E.imp = t.value; clearTimeout(E.impT); E.impT = setTimeout(function () { E.impRes = parseImport(E.imp); patchImport(); }, 250); return; }
      if (!E.z) return;
      switch (f) {
        case 'title': E.z.title = t.value; break;
        case 'rtitle': { var r = E.z.rounds[+t.getAttribute('data-ri')]; if (r) r.title = t.value; break; }
        case 'q': if (at) { at.q.q = t.value; var row = t.closest('.qne-q'), qt = row && row.querySelector('[data-s="qt"]'); if (qt) { qt.textContent = qSummary({ q: M.txt(t.value) }); qt.classList.toggle('is-empty', !M.txt(t.value)); } } break;
        case 'o': if (at) at.q.o[+v] = t.value; break;
        case 'a': if (at) at.q.a[+v] = t.value; break;
        case 'num': if (at) { var n = M.parseNum(t.value); if (isFinite(n)) at.q.a = n; } break;
        case 'tol': if (at) { var tl = M.parseNum(t.value); at.q.tol = isFinite(tl) && tl > 0 ? tl : 0; } break;
        case 'u': if (at) at.q.u = t.value; break;
        case 'buzz': if (at) at.q.a = t.value; break;
        case 'note': if (at) { if (t.value.trim()) at.q.note = t.value; else delete at.q.note; } break;
        default: return;
      }
      touch();
      patchProbs();
    }
    function patchProbs() {
      var p = el.querySelector('[data-s="probs"]');
      if (!p || !E.z) return;
      var probs = M.problems(M.cleanQuiz(M.copy(E.z)));
      p.textContent = probsText(probs);
      p.classList.toggle('is-bad', probs.length > 0);
    }
    function onChange(e) {
      var t = e.target, f = t.getAttribute('data-f'), at = curQ();
      if (f === 'pic') { addPic(t.files && t.files[0]); t.value = ''; return; }
      if (f === 'impfile') { readFile(t.files && t.files[0]); t.value = ''; return; }
      if (!at) return;
      if (f === 'time') { at.q.time = +t.value; touch(); render(); }
      else if (f === 'pts') { at.q.pts = +t.value; touch(); render(); }
      else if (f === 'num' || f === 'tol') render();
    }
    function onKey(e) {
      if (e.key === 'Escape') { if (escape(e.target)) e.preventDefault(); return; }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && E.view === 'edit') {
        var li = e.target.closest && e.target.closest('.qne-q');
        if (!li || (e.target.tagName !== 'BUTTON')) return;
        var qid = li.getAttribute('data-qid');
        e.preventDefault();
        if (stepQ(qid, e.key === 'ArrowUp' ? -1 : 1)) {
          render(false);
          var b = el.querySelector('[data-e="toggle"][data-qid="' + qid + '"]');
          if (b) { b.focus({ preventScroll: true }); scrollIntoQ(qid); }
        }
      }
    }
    function escape(target) {
      if (E.drag) { endDrag(false); return true; }
      if (E.armed) { disarm(); render(); return true; }
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) && el.contains(target)) { target.blur(); var r = el.closest('.qn'); if (r) r.focus({ preventScroll: true }); return true; }
      if (E.view === 'edit' && E.open) { var qid = E.open; E.open = ''; render(); var b = el.querySelector('[data-e="toggle"][data-qid="' + qid + '"]'); if (b) b.focus({ preventScroll: true }); return true; }
      if (E.view !== 'lib') { toLib(); return true; }
      return false;
    }

    // ------------------------------------------------------------ dragging a question by its grip
    function onDown(e) {
      var g = e.target.closest && e.target.closest('[data-grip]');
      if (!g || E.view !== 'edit' || (e.button && e.button !== 0)) return;
      var li = g.closest('.qne-q');
      if (!li) return;
      e.preventDefault();
      E.drag = { qid: li.getAttribute('data-qid'), li: li, y0: e.clientY, id: e.pointerId, g: g, to: null };
      try { g.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      li.classList.add('is-drag');
      el.classList.add('is-dragging');
      g.addEventListener('pointermove', onMove);
      g.addEventListener('pointerup', onUp);
      g.addEventListener('pointercancel', onCancel);
    }
    function onMove(e) {
      var d = E.drag;
      if (!d || e.pointerId !== d.id) return;
      d.li.style.transform = 'translateY(' + (e.clientY - d.y0) + 'px)';
      var rows = [].slice.call(el.querySelectorAll('.qne-q')).filter(function (r) { return r !== d.li; }), to = null;
      for (var i = 0; i < rows.length; i++) {
        var rc = rows[i].getBoundingClientRect();
        if (e.clientY < rc.top + rc.height / 2) { var at = findQ(rows[i].getAttribute('data-qid')); to = { ri: at.ri, idx: at.qi, el: rows[i], before: true }; break; }
      }
      if (!to) {
        var lists = [].slice.call(el.querySelectorAll('.qne-qs')), last = null;
        lists.forEach(function (l) { var rc2 = l.getBoundingClientRect(); if (e.clientY >= rc2.top - 8) last = l; });
        if (last) { var ri = +last.getAttribute('data-ri'); to = { ri: ri, idx: E.z.rounds[ri].qs.length, el: last, before: false }; }
      } else {
        // a pointer above this round's first row but below an empty earlier round lands there
        var lists2 = [].slice.call(el.querySelectorAll('.qne-qs'));
        lists2.forEach(function (l) { var rc3 = l.getBoundingClientRect(), ri2 = +l.getAttribute('data-ri'); if (!E.z.rounds[ri2].qs.length && e.clientY >= rc3.top - 8 && e.clientY <= rc3.bottom + 8) to = { ri: ri2, idx: 0, el: l, before: false }; });
      }
      if (d.to && d.to.el) d.to.el.classList.remove('is-target', 'is-targetend');
      d.to = to;
      if (to && to.el) to.el.classList.add(to.before ? 'is-target' : 'is-targetend');
      // keep the list scrolling while dragging near the edges
      var sc = ctx.scroller;
      if (sc) { var sr = sc.getBoundingClientRect(); if (e.clientY < sr.top + 40) sc.scrollTop -= 12; else if (e.clientY > sr.bottom - 40) sc.scrollTop += 12; }
    }
    function onUp(e) { if (E.drag && e.pointerId === E.drag.id) endDrag(true); }
    function onCancel() { endDrag(false); }
    function endDrag(apply) {
      var d = E.drag;
      if (!d) return;
      E.drag = null;
      d.g.removeEventListener('pointermove', onMove);
      d.g.removeEventListener('pointerup', onUp);
      d.g.removeEventListener('pointercancel', onCancel);
      el.classList.remove('is-dragging');
      if (apply && d.to) moveQ(d.qid, d.to.ri, d.to.idx);
      render();
      var b = el.querySelector('[data-e="toggle"][data-qid="' + d.qid + '"]');
      if (b && ctx.fine()) b.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------ the handle
    render(false);
    return {
      unmount: function () {
        save();
        clearTimeout(E.armT); clearTimeout(E.impT);
        if (E.drag) endDrag(false);
        el.removeEventListener('click', onClick);
        el.removeEventListener('input', onInput);
        el.removeEventListener('change', onChange);
        el.removeEventListener('keydown', onKey);
        el.removeEventListener('pointerdown', onDown);
        el.remove();
      },
      escape: function () { return escape(document.activeElement); },
      flush: save,
      // another device changed the library
      remote: function () {
        if (E.view === 'lib') { render(); return; }
        if (E.view !== 'edit' || !E.z) return;
        var theirs = lib().qz[E.z.id];
        if (!theirs && !E.isNew && !lib().qz[E.z.id] && lib().gone[E.z.id]) { ctx.toast('This quiz was deleted on another device'); E.z = null; E.view = 'lib'; render(false); return; }
        if (theirs && !E.dirty && theirs.u > (E.z.u || 0)) { E.z = M.copy(theirs); render(); }
      }
    };
  }
  window.__QuizNightEditor = { mount: mount };
})();
