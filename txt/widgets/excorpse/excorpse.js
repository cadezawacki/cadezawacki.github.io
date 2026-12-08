/* Exquisite Corpse — the surrealist parlor game (public domain), for 2–8 players over
 * invite links, or in several tabs of one browser to try it alone.
 *
 * Story: each turn one player writes a sentence or two, seeing only the last line (or
 * the last N words) of the turn before. The host sets the rounds; the order rotates
 * each round; a turn timer is optional. At the end the whole story plays back line by
 * line with its authors.
 * Drawing: a folded paper of three or four sections (head, body, legs, feet). Each
 * player draws one section seeing only a thin strip of the bottom edge of the one
 * before; strokes stream privately to the host while the others see "Ada is drawing…".
 * At the end the paper unfolds.
 *
 * Networking is the shared PartyNet layer (../partynet/partynet.js, loaded on first
 * use, listed in this widget's precache), host-authoritative: the host's device keeps
 * the whole game (PartyNet setSecret: cached, and sealed with the host's Sync key),
 * publishes a public view (who is up, progress — never the text or the drawings) and
 * seals each turn's prompt (the visible tail, the guide strip) for its author alone.
 * Players send intents (sealed to the host): write / done / undo / clear, and stroke
 * streams; the host validates them with the Model below.
 *
 * Keeping: a finished game goes to this device's gallery (Cade.idbStore), and can be
 * put into the note — the story as text with its authors, a drawing as an image
 * through the core's image pipeline (window.insertImageFile, like the Whiteboard).
 * This tab's open game is remembered (sessionStorage) so a reload rejoins it; the
 * games this device is in are in Cade.store 'cade-excorpse-games'.
 *
 * The Model is DOM-free and unit-tested by excorpse.test.js.
 */
(function () {
  'use strict';

  // =========================================================================
  // Model — no DOM, no Cade, no network. The host runs it; everyone renders view().
  // =========================================================================
  var Model = (function () {
    var W = 600, H = 300, GUIDE = 40;              // a section's logical size; the strip the next player sees
    var MAX_TEXT = 240, MIN_PLAYERS = 2, MAX_PLAYERS = 8;
    var MAX_SEC_NUMS = 24000;                      // numbers (x, y, …) one section may hold
    var GRACE = 6000;                              // after a deadline, the host waits this long for the auto-submit
    var STORY_TIMERS = [0, 60, 90, 120, 180], DRAW_TIMERS = [0, 90, 120, 180, 240];
    var INKS = ['#2f2b26', '#a3473c', '#b98328', '#4e7a58', '#3d6491', '#7a4f86'];
    var INK_NAMES = ['Charcoal', 'Brick', 'Ochre', 'Sage', 'Slate blue', 'Plum'];
    var WIDTHS = [3, 6, 12];
    var SECTIONS = { 3: ['Head', 'Body', 'Legs & feet'], 4: ['Head', 'Body', 'Legs', 'Feet'] };
    // Original first lines, offered when someone has to begin the story.
    var OPENERS = [
      'Every clock in the village sneezed at noon, and nobody said bless you.',
      'The lighthouse keeper’s cat had strong opinions about the tide.',
      'Grandmother kept a small door in her apron pocket.',
      'On the last Tuesday of the year, all the umbrellas went missing.',
      'The museum guard swore the portraits had swapped frames overnight.',
      'A blue fox moved into the bakery and asked for the night shift.',
      'The river forgot which way it was going.',
      'Our postman delivered a letter addressed to next week.',
      'The scarecrow resigned in a beautifully written note.',
      'Somewhere under the stairs, a piano was learning to whistle.',
      'The moon came down for a glass of water and stayed for supper.',
      'My neighbor grows teacups in long tidy rows.'
    ];

    function clamp(v, a, b) { v = Math.round(+v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : a; }
    function defaults() { return { mode: 'story', rounds: 2, show: 'line', words: 5, timer: 0, sections: 4, papers: 1 }; }
    function cleanCfg(c, prev) {
      var d = prev || defaults(), o = {};
      c = c && typeof c === 'object' ? c : {};
      function pick(k) { return c[k] !== undefined ? c[k] : d[k]; }
      o.mode = pick('mode') === 'draw' ? 'draw' : 'story';
      o.rounds = clamp(pick('rounds'), 1, 6);
      o.show = pick('show') === 'words' ? 'words' : 'line';
      o.words = clamp(pick('words'), 2, 12);
      o.sections = +pick('sections') === 3 ? 3 : 4;
      o.papers = clamp(pick('papers'), 1, 4);
      var opts = o.mode === 'draw' ? DRAW_TIMERS : STORY_TIMERS, t = +pick('timer') || 0;
      // a timer from the other mode snaps to this mode's nearest choice
      o.timer = opts.indexOf(t) >= 0 ? t : (t ? opts.reduce(function (b, x) { return x && Math.abs(x - t) < Math.abs(b - t) ? x : b; }, opts[1]) : 0);
      return o;
    }
    function create(cfg) {
      return { v: 1, phase: 'lobby', cfg: cleanCfg(cfg), game: 1, slots: [], cur: -1, round: 0, ptr: 0, names: {}, deadline: 0, started: 0, finished: 0 };
    }
    function cleanText(t) { return String(t == null ? '' : t).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim(); }
    function sentences(t) {
      t = cleanText(t);
      if (!t) return [];
      var out = t.split('\n').map(function (line) { return line.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)/g) || []; });
      return [].concat.apply([], out).map(function (x) { return x.trim(); }).filter(Boolean);
    }
    // What the next writer sees of a turn: its last line (last sentence), or its last n words.
    function tailOf(text, cfg) {
      text = cleanText(text);
      if (!text) return '';
      if (cfg && cfg.show === 'words') {
        var w = text.split(/\s+/), n = clamp(cfg.words, 2, 12);
        return (w.length > n ? '…' : '') + w.slice(-n).join(' ');
      }
      var s = sentences(text);
      var last = s[s.length - 1] || text;
      return (s.length > 1 ? '…' : '') + last;
    }
    function rotate(a, k) { if (!a.length) return a; k = ((k % a.length) + a.length) % a.length; return a.slice(k).concat(a.slice(0, k)); }
    function ids(players) { return (players || []).map(function (p) { return p.id; }); }
    function note(G, players) {
      (players || []).forEach(function (p) { G.names[p.id] = { n: String(p.name || 'Player').slice(0, 24), c: p.hex || p.c || '#777777' }; });
    }
    function total(G) { return G.cfg.mode === 'draw' ? G.cfg.papers : G.cfg.rounds; }
    function lastAuthor(G) { var s = G.slots[G.slots.length - 1]; return s ? s.a : null; }

    // A round (story) or a paper (drawing) is planned when it begins, from who is playing then.
    function planRound(G, players) {
      var list = ids(players), N = list.length;
      if (!N) return false;
      if (G.cfg.mode === 'story') {
        var order = rotate(list, G.round);
        if (N > 1 && order[0] === lastAuthor(G)) order = rotate(order, 1);
        order.forEach(function (pid) { G.slots.push({ a: pid, r: G.round, t: '', d: 0, at: 0 }); });
      } else {
        for (var s = 0; s < G.cfg.sections; s++) {
          var pid = list[G.ptr % N];
          if (N > 1 && pid === lastAuthor(G)) { G.ptr++; pid = list[G.ptr % N]; }
          G.ptr++;
          G.slots.push({ a: pid, r: G.round, x: s, st: [], d: 0, at: 0 });
        }
      }
      return true;
    }
    function nextActive(G, k, players) {
      var list = ids(players);
      if (!list.length) return null;
      var prev = k > 0 ? G.slots[k - 1].a : null, at = Math.max(0, list.indexOf(G.slots[k].a));
      for (var i = 1; i <= list.length; i++) { var c = list[(at + i) % list.length]; if (c !== prev || list.length === 1) return c; }
      return list[0];
    }
    function begin(G, k, now, players) {
      var s = G.slots[k];
      G.cur = k;
      if (players && ids(players).indexOf(s.a) < 0) { var n = nextActive(G, k, players); if (n) s.a = n; }
      s.at = now;
      G.deadline = G.cfg.timer ? now + G.cfg.timer * 1000 : 0;
      note(G, players);
    }
    function advance(G, now, players) {
      var k = G.cur + 1;
      if (k < G.slots.length) { begin(G, k, now, players); return; }
      G.round++;
      if (G.round < total(G) && planRound(G, players)) { begin(G, k, now, players); return; }
      finish(G, now);
    }
    function finish(G, now) {
      if (G.phase !== 'play') return 'not playing';
      // a game revealed early drops the turns nobody got to (keeping a drawing in progress)
      G.slots = G.slots.filter(function (s, i) { return s.d || (i === G.cur && s.st && s.st.length); });
      G.slots.forEach(function (s) {
        if (!s.d) s.d = 1;
        if (s.st) s.st.forEach(function (st) { st.p = simplify(st.p, 0.8); st.e = 1; });
      });
      G.phase = 'reveal'; G.cur = -1; G.deadline = 0; G.finished = now;
      return true;
    }
    function start(G, players, now) {
      if (G.phase !== 'lobby') return 'not in the lobby';
      if ((players || []).length < MIN_PLAYERS) return 'needs ' + MIN_PLAYERS + ' players';
      G.phase = 'play'; G.slots = []; G.round = 0; G.ptr = 0; G.names = {}; G.started = now; G.finished = 0;
      note(G, players);
      planRound(G, players);
      begin(G, 0, now, players);
      return true;
    }
    function current(G) { return G.phase === 'play' && G.cur >= 0 ? G.slots[G.cur] : null; }
    function mineNow(G, pid, k) {
      var s = current(G);
      if (!s) return 'not playing';
      if (k !== G.cur) return 'stale';
      if (s.a !== pid) return 'not your turn';
      return s;
    }
    function write(G, pid, k, text, now, players) {
      if (G.cfg.mode !== 'story') return 'not a story';
      var s = mineNow(G, pid, k);
      if (typeof s === 'string') return s;
      text = cleanText(text);
      if (!text) return 'empty';
      if (text.length > MAX_TEXT) return 'too long';
      s.t = text; s.d = 1;
      advance(G, now, players);
      return true;
    }
    // A stroke chunk (a PartyNet stream chunk): { id, seq, meta: { k, c, w } on the first, pts, end }.
    function stroke(G, pid, c) {
      if (G.cfg.mode !== 'draw' || !c) return false;
      var s = current(G);
      if (!s || s.a !== pid) return false;
      var st = null;
      for (var i = 0; i < s.st.length; i++) if (s.st[i].i === c.id) { st = s.st[i]; break; }
      if (!st) {
        if (c.seq !== 0 || !c.meta || c.meta.k !== G.cur || (c.meta.g != null && G.game != null && c.meta.g !== G.game)) return false;
        st = { i: String(c.id).slice(0, 40), c: clamp(c.meta.c, 0, INKS.length - 1), w: clamp(c.meta.w, 0, WIDTHS.length - 1), p: [], q: 0, e: 0 };
        s.st.push(st);
      }
      if (c.seq < st.q || st.e) return false;
      st.q = c.seq + 1;
      var used = 0;
      s.st.forEach(function (x) { used += x.p.length; });
      var pts = Array.isArray(c.pts) ? c.pts : [];
      for (var j = 0; j + 1 < pts.length && used < MAX_SEC_NUMS; j += 2, used += 2) {
        st.p.push(clamp(pts[j], -20, W + 20), clamp(pts[j + 1], -20, H + 20));
      }
      if (c.end) { st.e = 1; return 'end'; }
      return true;
    }
    function undo(G, pid, k) {
      if (G.cfg.mode !== 'draw') return 'not a drawing';
      var s = mineNow(G, pid, k);
      if (typeof s === 'string') return s;
      if (!s.st.length) return 'nothing to undo';
      s.st.pop();
      return true;
    }
    function clear(G, pid, k) {
      if (G.cfg.mode !== 'draw') return 'not a drawing';
      var s = mineNow(G, pid, k);
      if (typeof s === 'string') return s;
      s.st = [];
      return true;
    }
    function done(G, pid, k, now, players) {
      if (G.cfg.mode !== 'draw') return 'not a drawing';
      var s = mineNow(G, pid, k);
      if (typeof s === 'string') return s;
      s.st.forEach(function (st) { st.p = simplify(st.p, 0.8); st.e = 1; });
      s.d = 1;
      advance(G, now, players);
      return true;
    }
    // The host passes a turn (the player is away), or the timer ran out.
    function skip(G, k, now, players) {
      var s = current(G);
      if (!s) return 'not playing';
      if (k !== G.cur) return 'stale';
      if (s.st && s.st.length) { s.st.forEach(function (st) { st.p = simplify(st.p, 0.8); st.e = 1; }); s.d = 1; }
      else s.d = 2;
      advance(G, now, players);
      return true;
    }
    function tick(G, now, players) {
      if (G.phase !== 'play' || !G.deadline || now < G.deadline + GRACE) return false;
      return skip(G, G.cur, now, players) === true;
    }
    // A player left or was removed: their turn now goes to someone else.
    function drop(G, pid, players, now) {
      var s = current(G);
      if (!s || s.a !== pid) return false;
      var n = nextActive(G, G.cur, (players || []).filter(function (p) { return p.id !== pid; }));
      if (!n || n === pid) return false;
      s.a = n; s.t = ''; if (s.st) s.st = [];
      begin(G, G.cur, now, players);
      return true;
    }
    function again(G) {
      if (G.phase === 'lobby') return 'already in the lobby';
      G.phase = 'lobby'; G.game++; G.slots = []; G.cur = -1; G.round = 0; G.ptr = 0; G.deadline = 0; G.started = 0; G.finished = 0;
      return true;
    }
    function setCfg(G, c) {
      if (G.phase !== 'lobby') return 'only in the lobby';
      G.cfg = cleanCfg(c, G.cfg);
      return true;
    }
    function prevDone(G, k) {
      for (var i = k - 1; i >= 0; i--) if (G.slots[i].d === 1 && G.slots[i].t) return G.slots[i];
      return null;
    }
    // The strip of a section the next player sees: the parts of its strokes near the bottom
    // edge, moved up so the strip is 0…GUIDE tall.
    function guideOf(strokes) {
      var out = [], top = H - GUIDE, lim = top - 8;
      (strokes || []).forEach(function (st) {
        var p = st.p, run = [];
        var flushRun = function () { if (run.length >= 2) out.push({ c: st.c, w: st.w, p: run.map(function (v, i) { return i % 2 ? v - top : v; }) }); run = []; };
        // where a segment crosses into or out of the strip, cut it at the edge
        var cut = function (i0, i1) { var y0 = p[i0 + 1], y1 = p[i1 + 1], f = (lim - y0) / ((y1 - y0) || 1); run.push(Math.round(p[i0] + (p[i1] - p[i0]) * f), lim); };
        for (var i = 0; i + 1 < p.length; i += 2) {
          if (p[i + 1] >= lim) {
            if (!run.length && i >= 2) cut(i - 2, i);
            run.push(p[i], p[i + 1]);
            if (p.length === 2) run.push(p[i], p[i + 1]);
          } else if (run.length) { cut(i - 2, i); flushRun(); }
        }
        flushRun();
      });
      return out;
    }
    function privateFor(G, pid) {
      var s = current(G);
      if (!s || s.a !== pid) return null;
      if (G.cfg.mode === 'story') {
        var prev = prevDone(G, G.cur);
        return { g: G.game, k: G.cur, tail: prev ? tailOf(prev.t, G.cfg) : null };
      }
      var before = G.cur > 0 ? G.slots[G.cur - 1] : null;
      var same = before && before.r === s.r && before.x === s.x - 1;
      return { g: G.game, k: G.cur, sec: s.x, paper: s.r, guide: same && before.d === 1 ? guideOf(before.st) : null, blank: !!(same && before.d !== 1) };
    }
    // Compact strokes for the reveal and the gallery: [ink, width, x0, y0, dx1, dy1, …].
    function pack(strokes) {
      return (strokes || []).map(function (st) {
        var o = [st.c, st.w], p = st.p, px = 0, py = 0;
        for (var i = 0; i + 1 < p.length; i += 2) { o.push(p[i] - px, p[i + 1] - py); px = p[i]; py = p[i + 1]; }
        return o;
      });
    }
    function unpack(list) {
      return (list || []).map(function (o) {
        var p = [], x = 0, y = 0;
        for (var i = 2; i + 1 < o.length; i += 2) { x += o[i]; y += o[i + 1]; p.push(x, y); }
        return { c: o[0] | 0, w: o[1] | 0, p: p };
      });
    }
    function revealOf(G) {
      if (G.cfg.mode === 'story') return { lines: G.slots.map(function (s) { return { a: s.a, t: s.d === 1 ? s.t : '', s: s.d === 2 ? 1 : 0 }; }) };
      var papers = [];
      G.slots.forEach(function (s) {
        (papers[s.r] = papers[s.r] || []).push({ a: s.a, x: s.x, st: pack(s.st), s: s.d === 2 ? 1 : 0 });
      });
      return { papers: papers.filter(Boolean) };
    }
    // The public view: who's up and how far along — never the text or the drawings until the reveal.
    function view(G) {
      var s = current(G);
      return {
        phase: G.phase, game: G.game, cfg: G.cfg, names: G.names,
        slots: G.slots.map(function (x) { var o = { a: x.a, r: x.r, d: x.d }; if (x.x != null) o.x = x.x; return o; }),
        cur: G.cur, round: G.phase === 'play' && s ? s.r : 0, total: total(G), deadline: G.deadline,
        count: s && s.st ? s.st.length : 0, started: G.started, finished: G.finished,
        reveal: G.phase === 'reveal' ? revealOf(G) : null
      };
    }
    // Rebuild my own section from my own events: stroke chunks for turn k (of game g, when
    // given), undo and clear.
    function replayMine(events, k, g) {
      var G0 = { cfg: { mode: 'draw' }, phase: 'play', cur: k, slots: [], game: g };
      G0.slots[k] = { a: 'me', st: [] };
      (events || []).forEach(function (ev) {
        if (ev.type === '~') {
          var d = ev.d || {};
          stroke(G0, 'me', { id: ev.by + '/' + d.s, seq: +d.q || 0, meta: d.m, pts: d.p, end: !!d.e });
        } else if ((ev.type === 'undo' || ev.type === 'clear') && ev.d && ev.d.k === k && (g == null || ev.d.g == null || ev.d.g === g)) {
          if (ev.type === 'undo') G0.slots[k].st.pop(); else G0.slots[k].st = [];
        }
      });
      return G0.slots[k].st;
    }
    // Ramer–Douglas–Peucker on [x, y, …].
    function simplify(p, eps) {
      if (!p || p.length <= 4) return p ? p.slice() : [];
      var n = p.length / 2, keep = new Uint8Array(n), stack = [[0, n - 1]];
      keep[0] = keep[n - 1] = 1;
      while (stack.length) {
        var r = stack.pop(), a = r[0], b = r[1], ax = p[a * 2], ay = p[a * 2 + 1], bx = p[b * 2], by = p[b * 2 + 1];
        var dx = bx - ax, dy = by - ay, len = Math.sqrt(dx * dx + dy * dy) || 1, best = -1, bi = -1;
        for (var i = a + 1; i < b; i++) {
          var d = len === 1 && !dx && !dy ? Math.hypot(p[i * 2] - ax, p[i * 2 + 1] - ay) : Math.abs(dy * p[i * 2] - dx * p[i * 2 + 1] + bx * ay - by * ax) / len;
          if (d > best) { best = d; bi = i; }
        }
        if (best > eps && bi > 0) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
      }
      var out = [];
      for (var j = 0; j < n; j++) if (keep[j]) out.push(p[j * 2], p[j * 2 + 1]);
      return out;
    }
    // The host's one entry point for an intent from player pl ({ id, host }); players: who is
    // playing now (roster order, not left). → true, or the reason it was refused.
    function handle(G, it, pl, players, now) {
      var d = it && it.data && typeof it.data === 'object' ? it.data : {};
      var host = !!(pl && pl.host);
      // a turn's intents carry their game: one sent late from an earlier game is stale
      if (d.g != null && d.g !== G.game && /^(write|undo|clear|done|skip)$/.test(it.type)) return 'stale';
      switch (it && it.type) {
        case 'cfg': return host ? setCfg(G, d) : 'host only';
        case 'start': return host ? start(G, players, now) : 'host only';
        case 'write': return write(G, pl.id, d.k, d.text, now, players);
        case 'undo': return undo(G, pl.id, d.k);
        case 'clear': return clear(G, pl.id, d.k);
        case 'done': return done(G, pl.id, d.k, now, players);
        case 'skip': return host ? skip(G, d.k, now, players) : 'host only';
        case 'finish': return host ? finish(G, now) : 'host only';
        case 'again': return host ? again(G) : 'host only';
      }
      return 'unknown';
    }
    function storyText(lines, names, when) {
      var head = 'Exquisite Corpse' + (when ? ' · ' + when : '');
      return head + '\n' + lines.map(function (l) {
        var who = (names[l.a] && names[l.a].n) || l.n || 'Someone';
        return who + ': ' + (l.s ? '(passed)' : l.t);
      }).join('\n') + '\n';
    }
    return {
      W: W, H: H, GUIDE: GUIDE, MAX_TEXT: MAX_TEXT, MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS, GRACE: GRACE,
      STORY_TIMERS: STORY_TIMERS, DRAW_TIMERS: DRAW_TIMERS, INKS: INKS, INK_NAMES: INK_NAMES, WIDTHS: WIDTHS, SECTIONS: SECTIONS, OPENERS: OPENERS,
      defaults: defaults, cleanCfg: cleanCfg, create: create, setCfg: setCfg, start: start, current: current,
      write: write, stroke: stroke, undo: undo, clear: clear, done: done, skip: skip, tick: tick, drop: drop, finish: finish, again: again,
      handle: handle, tailOf: tailOf, sentences: sentences, cleanText: cleanText, privateFor: privateFor, guideOf: guideOf, view: view, revealOf: revealOf,
      pack: pack, unpack: unpack, replayMine: replayMine, simplify: simplify, storyText: storyText, rotate: rotate
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || !window.Cade) return;
  // UI_BELOW
})();
