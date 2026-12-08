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
  // =========================================================================
  // UI — the panel. Screens: home, join, lobby, a turn (write / draw), waiting,
  // the reveal, the gallery, messages. Built when the screen changes, patched in
  // place otherwise (players, timers, progress), so a canvas or a half-written
  // line is never rebuilt under the player's hands.
  // =========================================================================
  Cade.loadCSS('excorpse.css');
  var NET_URL = Cade.asset('../partynet/partynet.js');
  var GAME = 'excorpse', PANEL_ID = 'excorpse-panel', NAME = 'Exquisite Corpse', TITLE = '🖋️ ' + NAME;
  var K_NAME = 'cade-excorpse-name', K_GAMES = 'cade-excorpse-games', K_CFG = 'cade-excorpse-cfg', K_PEN = 'cade-excorpse-pen', K_GAL = 'cade-excorpse-gallery';
  var SS_OPEN = 'cade-excorpse-open', SS_LINK = 'cade-excorpse-link', SS_DRAFT = 'cade-excorpse-draft-';
  var MAX_GAL = 40, MAX_GAMES = 12, GAME_TTL = 4 * 86400000, AWAY_MS = 15000;
  var PAPER = '#fbf8f1', FOLD = '#efe8da';
  var PN = null, netP = null;
  var U = null;   // the open panel
  var X = null;   // the game it is connected to

  function loadNet() {
    if (window.__PartyNet) { PN = window.__PartyNet; return Promise.resolve(PN); }
    if (!netP) {
      netP = new Promise(function (res, rej) {
        var sc = document.createElement('script');
        sc.src = NET_URL; sc.async = true;
        sc.onload = function () { if (window.__PartyNet) { PN = window.__PartyNet; res(PN); } else rej(new Error('PartyNet missing')); };
        sc.onerror = function () { rej(new Error('Could not load partynet.js')); };
        document.head.appendChild(sc);
      }).catch(function (e) { netP = null; throw e; });
    }
    return netP;
  }

  // ---------------------------------------------------------------- small helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg, type, ms) { try { Cade.showToast(msg, type || 'info', ms || 2400); } catch (e) { /* ignore */ } }
  function sget(k, d) { try { var v = JSON.parse(Cade.store.get(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function sset(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } }
  function fine() { try { return matchMedia('(pointer: fine)').matches; } catch (e) { return true; } }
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
  function timerLabel(s) { return !s ? 'Off' : s % 60 ? (s / 60).toFixed(1).replace('.5', '½').replace('.0', '') + ' min' : (s / 60) + ' min'; }
  function secNames(cfg) { return Model.SECTIONS[cfg && cfg.sections === 3 ? 3 : 4]; }
  function lower(s) { return String(s || '').toLowerCase(); }
  function colorCss(hex) {
    if (PN) for (var i = 0; i < PN.COLORS.length; i++) if (PN.COLORS[i].hex === hex) return PN.COLORS[i].css;
    return /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : 'var(--text-muted)';
  }
  var ICONS = {
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    share: '<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14a5 5 0 0 1 3 5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h5"/>',
    replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
    down: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4"/><path d="M8 7h7"/>',
    pen: '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M14 7l3 3"/>',
    fold: '<path d="M5 4h14v6H5z"/><path d="M5 10l3 4h11l-3-4"/><path d="M8 14v6h11v-6"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    wifi: '<path d="M2 8.5a15 15 0 0 1 20 0"/><path d="M5 12a10 10 0 0 1 14 0"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/>'
  };
  function icon(n, sz) {
    sz = sz || 16;
    return '<svg class="xc-i" viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  }
  function btn(a, label, o) {
    o = o || {};
    return '<button type="button" class="xc-btn' + (o.cls ? ' ' + o.cls : '') + '" data-a="' + a + '"' + (o.data || '') + (o.disabled ? ' disabled' : '') +
      (o.title ? ' title="' + esc(o.title) + '"' : '') + (o.p ? ' data-p="' + o.p + '"' : '') + '>' + (o.icon ? icon(o.icon, o.isz || 15) : '') + (label ? '<span>' + label + '</span>' : '') + '</button>';
  }

  // ---------------------------------------------------------------- this device
  function myName() { return PN ? PN.cleanName(Cade.store.get(K_NAME) || '') : String(Cade.store.get(K_NAME) || '').trim().slice(0, 24); }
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
  function lastCfg() { var c = sget(K_CFG, null); return c && typeof c === 'object' ? c : null; }
  function pen() { var p = sget(K_PEN, {}) || {}; return { c: Math.max(0, Math.min(Model.INKS.length - 1, p.c | 0)), w: p.w == null ? 1 : Math.max(0, Math.min(Model.WIDTHS.length - 1, p.w | 0)) }; }

  // ---------------------------------------------------------------- the gallery (this device)
  function galLoad() {
    return Promise.resolve().then(function () { return Cade.idbStore.get(K_GAL); }).then(function (raw) {
      var a = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(a) ? a.filter(function (g) { return g && g.id; }) : [];
    }).catch(function () { return []; });
  }
  var galQ = Promise.resolve();
  function galEdit(fn) {
    galQ = galQ.then(galLoad).then(function (list) {
      var out = fn(list);
      if (!out) return list;
      return Promise.resolve(Cade.idbStore.set(K_GAL, JSON.stringify(out.slice(0, MAX_GAL)))).then(function () { return out; }, function () { return out; });
    }).then(function (list) { if (U) { U.gal = list; if (U.mode === 'home' || U.mode === 'gallery') render(); } }).catch(function () { /* ignore */ });
    return galQ;
  }
  function keepFinished(x, v) {
    var id = x.party.id + ':' + v.game;
    if (x.kept[id] || !v.reveal) return;
    x.kept[id] = 1;
    var item = { id: id, at: v.finished || Date.now(), mode: v.cfg.mode, sections: v.cfg.sections, names: namesOf(v) };
    if (v.cfg.mode === 'story') {
      item.lines = v.reveal.lines;
      if (!item.lines.some(function (l) { return l.t; })) return;
    } else {
      item.papers = v.reveal.papers;
      if (!item.papers.some(function (pp) { return pp.some(function (s) { return s.st && s.st.length; }); })) return;
    }
    galEdit(function (list) { if (list.some(function (g) { return g.id === id; })) return null; list.unshift(item); return list; });
  }

  // ---------------------------------------------------------------- the connection
  function validG(g) { return !!g && typeof g === 'object' && g.v === 1 && Array.isArray(g.slots) && !!g.cfg && /^(lobby|play|reveal)$/.test(g.phase); }
  function validView(v) { return !!v && typeof v === 'object' && /^(lobby|play|reveal)$/.test(v.phase) && Array.isArray(v.slots) && !!v.cfg && typeof v.names === 'object'; }
  function players(x) {
    return x.s.roster().filter(function (p) { return !p.left; }).map(function (p) { return { id: p.id, name: p.name, hex: p.hex, host: p.host }; });
  }
  function ensureM(x) { if (!x.M) x.M = validG(x.s.secret) ? x.s.secret : Model.create(lastCfg()); return x.M; }
  // The host publishes: its whole game (kept, never sent), the public view, and the
  // current author's prompt sealed for them alone.
  function commit(x) {
    var G = ensureM(x), s = x.s, v = Model.view(G);
    s.setSecret(G);
    if (JSON.stringify(v).length > PN.MAX_STATE * 0.9) v = slim(G);
    try { s.setState(v); } catch (e) { toast('This game got too big to share', 'error'); }
    var cur = Model.current(G), key = cur ? G.game + ':' + G.cur + ':' + cur.a : '';
    if (cur && x.lastK !== key) {
      x.lastK = key;
      if (cur.a !== x.s.me) { try { s.setPrivate(cur.a, Model.privateFor(G, cur.a)); } catch (e) { /* too big: never with these caps */ } }
    }
    x.view = v;
    onView(x);
  }
  // Very large drawings: simplify harder until the reveal fits in one state.
  function slim(G) {
    var eps = [1.5, 3, 6, 12], v = Model.view(G);
    for (var i = 0; i < eps.length && JSON.stringify(v).length > PN.MAX_STATE * 0.9; i++) {
      G.slots.forEach(function (s) { (s.st || []).forEach(function (st) { st.p = Model.simplify(st.p, eps[i]); }); });
      v = Model.view(G);
    }
    return v;
  }
  function hostIntent(x, it, pl) {
    var r = Model.handle(ensureM(x), it, pl, players(x), x.s.now());
    if (r === true) commit(x);
    return r;
  }
  function hostStream(x, ch, pl) {
    var r = Model.stroke(ensureM(x), pl.id, ch);
    if (r === 'end') commit(x); else if (r) x.s.setSecret(x.M);
  }
  // A player gone mid-turn (left, or removed): the turn moves to someone still here.
  function hostRoster(x) {
    var G = x.M;
    if (!G || G.phase !== 'play') return;
    var cur = Model.current(G), p = cur && x.s.player(cur.a);
    if (cur && (!p || p.left) && Model.drop(G, cur.a, players(x), x.s.now())) commit(x);
  }
  function connectTo(party, role, name) {
    disconnect();
    var host = role === 'host';
    var x = X = { party: party, host: host, s: null, view: null, priv: null, roster: [], status: 'connecting', meta: null, M: null, lastK: '',
      away: {}, onlineAt: 0, sent: '', buzzed: '', kept: {}, hs: 0, t0: Date.now() };
    var mine = function (f) { return function () { if (X === x && U) return f.apply(null, arguments); return undefined; }; };
    var opts = {
      party: party, role: role, name: name || undefined, mode: 'host', listen: 'own', throttle: 120,
      meta: host ? { max: Model.MAX_PLAYERS, title: name || 'Host' } : undefined,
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
      onPrivate: mine(function (pv) { x.priv = pv && typeof pv === 'object' ? pv : null; render(); }),
      onEnd: mine(function () { finished('ended'); }),
      onKicked: mine(function () { finished('kicked'); }),
      onError: mine(function (code) { finished(code); })
    };
    if (host) {
      opts.onIntent = function (it, pl) { return X === x ? hostIntent(x, it, pl) : 'closed'; };
      opts.onStream = function (ch, pl) { if (X === x) hostStream(x, ch, pl); };
    }
    try { x.s = PN.connect(opts); } catch (e) { X = null; showMsg('bad'); return; }
    noteGame(party, { role: role });
    ssSet(SS_OPEN, payloadOf(party));
    ssDel(SS_LINK);
    setMode('game');
    x.s.start().then(function () {
      if (X !== x) return;
      if (host) commit(x);
      render();
    }, function (e) { if (X === x) finished(e && e.code === 'busy' ? 'busy' : 'error'); });
  }
  function disconnect() {
    var x = X;
    X = null;
    endStroke();
    if (U) U.D = null;
    if (x && x.s) { try { x.s.close(); } catch (e) { /* ignore */ } }
  }
  // The game is over for this tab: the host ended it, we were removed, or couldn't get in.
  function finished(code) {
    var x = X;
    if (!x) return;
    var hostName = hostLabel(x);
    if (code === 'ended') { dropGame(x.party.id); PN.forget(x.party); }
    else if (code !== 'busy' && code !== 'error') dropIfGone(x.party);
    if (code !== 'error') ssDel(SS_OPEN);
    disconnect();
    U.retry = code === 'error' || code === 'busy' ? x.party : null;
    showMsg(code, hostName);
  }
  // A player of this tab is out: keep the game on the shared list while another tab of
  // this browser still plays in it (the session already dropped this tab's player).
  function dropIfGone(party) {
    if (!PN.idsHere(party).length) dropGame(party.id);
  }
  function onView(x) {
    var v = x.view;
    if (v) {
      var me = x.s.me, cur = v.phase === 'play' ? v.slots[v.cur] : null, tk = v.game + ':' + v.cur;
      var mineNow = !!(cur && cur.a === me);
      x.s.setActivity(mineNow ? (v.cfg.mode === 'draw' ? 'drawing' : 'writing') : '');
      if (mineNow && x.buzzed !== tk) { x.buzzed = tk; if (Date.now() - x.t0 > 1500) vibrate(30); }
      if (x.sent && x.sent !== tk) x.sent = '';
      if (v.phase === 'reveal') keepFinished(x, v);
      var sig = v.cfg.mode + v.phase + hostLabel(x);
      if (x.noted !== sig) { x.noted = sig; noteGame(x.party, { role: x.host ? 'host' : 'guest', mode: v.cfg.mode, phase: v.phase, hostName: hostLabel(x) }); }
      minLabel();
    }
    render();
  }
  function hostLabel(x) {
    var h = null;
    x.roster.forEach(function (p) { if (p.host) h = p; });
    return (h && h.name) || (x.meta && x.meta.title) || (x.view && x.view.names && x.view.names[PN.HOST] && x.view.names[PN.HOST].n) || 'The host';
  }
  // My prompt for the turn that is up now (the tail I may see, or the guide strip).
  function prompt() {
    var x = X, v = x && x.view;
    if (!v || v.phase !== 'play') return null;
    var p = x.host ? Model.privateFor(ensureM(x), x.s.me) : x.priv;
    return p && p.g === v.game && p.k === v.cur ? p : null;
  }
  // A turn's action: the host applies it at once; a guest sends it sealed to the host.
  function act(type, data) {
    var x = X;
    if (!x) return Promise.resolve({ ok: false, why: 'closed' });
    if (x.host) {
      var r = Model.handle(ensureM(x), { type: type, data: data }, { id: x.s.me, host: true }, players(x), x.s.now());
      if (r === true) commit(x);
      return Promise.resolve({ ok: r === true, why: r === true ? null : r });
    }
    return x.s.intent(type, data, { private: true });
  }
  var WHY = {
    'not your turn': 'It isn’t your turn anymore.', stale: 'That turn has already passed.', empty: 'Write something first.',
    'too long': 'A little shorter, please — ' + Model.MAX_TEXT + ' characters at most.', 'not playing': 'The game isn’t running.',
    'host only': 'Only the host can do that.', 'too big': 'That was too big to send.', 'nothing to undo': 'Nothing to undo.'
  };
  function why(r) { return WHY[r] || (r && /^needs /.test(r) ? 'Start needs at least ' + Model.MIN_PLAYERS + ' players.' : 'That didn’t work (' + r + ').'); }
  function namesOf(v) {
    var o = {}, k;
    for (k in (v && v.names) || {}) o[k] = v.names[k];
    if (X) X.roster.forEach(function (p) { o[p.id] = { n: p.name, c: p.hex }; });
    return o;
  }
  function who(names, pid) { var n = names[pid]; return { n: (n && n.n) || 'Someone', c: colorCss(n && n.c) }; }
  function rosterName(pid) {
    var x = X, n = null;
    if (x) x.roster.forEach(function (p) { if (p.id === pid) n = p; });
    if (n) return { n: n.name, c: n.css, on: n.on, me: n.me };
    var w = who(namesOf(x && x.view), pid);
    return { n: w.n, c: w.c, on: false, me: !!(x && pid === x.s.me) };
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
      '<div class="xc" tabindex="-1"><div class="xc-bar" hidden></div><div class="xc-banner" role="status" hidden></div>' +
      '<div class="xc-main"></div><div class="xc-scrim" hidden></div><div class="xc-sheet" hidden></div></div>');
    var root = el.querySelector('.xc');
    U = { el: el, root: root, bar: root.querySelector('.xc-bar'), banner: root.querySelector('.xc-banner'), main: root.querySelector('.xc-main'),
      scrim: root.querySelector('.xc-scrim'), sheet: root.querySelector('.xc-sheet'),
      mode: 'loading', key: '', barH: '', bannerT: '', sheetKind: '', armed: '', armT: 0, msg: null, msgN: 0, joinParty: null, joinNote: '',
      gal: null, item: null, D: null, tickT: 0, retry: null };
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = minText;
    el._onClose = cleanup;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-restore', onRestore);
    document.addEventListener('visibilitychange', onVis);
    U.tickT = setInterval(tick, 1000);
    galLoad().then(function (list) { if (U && !U.gal) { U.gal = list; if (U.mode === 'home') render(); } });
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
    disconnect();   // this tab stays in the game: reopening (or a reload) rejoins it
    clearInterval(u.tickT); clearTimeout(u.armT);
    document.removeEventListener('visibilitychange', onVis);
    U = null;
    try { if (!document.documentElement.classList.contains('cade-solo')) Cade.editor.focus(); } catch (e) { /* ignore */ }
  }
  function hiddenNow() { return !U || document.hidden || !!(Cade.isMinimized && Cade.isMinimized(U.el)); }
  function onVis() { if (U && !document.hidden) render(); }
  function onRestore() { if (U) { U.key = ''; render(); } }
  function minText() {
    var x = X, v = x && x.view;
    if (v && v.phase === 'play' && v.slots[v.cur] && v.slots[v.cur].a === x.s.me) return '🖋️ Your turn';
    if (v && v.phase === 'reveal') return '🖋️ Reveal!';
    return '🖋️ ' + NAME;
  }
  function minLabel() { if (U && U.el.__dockChip && Cade.isMinimized && Cade.isMinimized(U.el)) U.el.__dockChip.textContent = minText(); }

  // Where to go when the panel opens: an invite link in the address bar, this tab's
  // pending link or open game (a reload), else the start screen.
  function route() {
    setMode('loading');
    loadNet().then(function () {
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
    if (X && X.party.id === party.id && !X.s.closed) { ssDel(SS_LINK); setMode('game'); return; }
    var hostHere = PN.hostHere(party);
    // a rejoin keeps the name this player had (the cache has it); the name typed last in
    // this browser may be another tab's player
    if (hostHere && !PN.inUse(party, PN.HOST)) { connectTo(party, 'host', null); return; }
    if (PN.knownPid(party)) { connectTo(party, 'guest', null); return; }
    disconnect();
    U.joinParty = party;
    U.joinNote = hostHere ? 'You’re hosting this game in another tab. Join here as another player?' : '';
    ssSet(SS_LINK, payloadOf(party));
    setMode('join');
  }

  // ---------------------------------------------------------------- rendering
  function setMode(m) { if (!U) return; U.mode = m; closeSheet(); disarm(); render(); }
  function showMsg(code, name) { if (!U) return; U.msg = { code: code, name: name || '' }; U.msgN++; setMode('msg'); }
  function screen() {
    if (U.mode !== 'game') return U.mode;
    var x = X, v = x && x.view;
    if (!x) return 'home';
    if (!v) return 'connecting';
    if (v.phase === 'lobby') return 'lobby';
    if (v.phase === 'reveal') return 'reveal';
    var s = v.slots[v.cur];
    return s && s.a === x.s.me ? (v.cfg.mode === 'draw' ? 'draw' : 'write') : 'wait';
  }
  function screenKey(sc) {
    var v = X && X.view;
    switch (sc) {
      case 'lobby': return 'lobby:' + v.game;
      case 'write': case 'draw': return sc + ':' + v.game + ':' + v.cur + ':' + (prompt() ? 1 : 0);
      case 'wait': return 'wait:' + v.game + ':' + v.cur;
      case 'reveal': return 'reveal:' + X.party.id + ':' + v.game;
      case 'item': return 'item:' + (U.item ? U.item.id : '');
      case 'msg': return 'msg:' + U.msgN;
      case 'gallery': return 'gallery:' + (U.gal ? U.gal.length : '-');
      default: return sc;
    }
  }
  function render() {
    if (!U) return;
    var sc = screen(), key = screenKey(sc);
    renderBar(sc);
    renderBanner();
    if (key !== U.key) {
      endStroke();
      U.D = null;
      U.key = key;
      U.main.innerHTML = (BUILD[sc] || BUILD.loading)();
      U.main.scrollTop = 0;
      if (AFTER[sc]) AFTER[sc]();
    }
    if (PATCH[sc]) PATCH[sc]();
    if (U.sheetKind === 'players') fillSheet();
  }
  // Fill a [data-p] slot only when its HTML changed; keep keyboard focus on the same control.
  function fill(name, html) {
    var el = U.main.querySelector('[data-p="' + name + '"]');
    if (!el || el.__h === html) return el;
    var f = document.activeElement, sels = [];
    if (f && el.contains(f) && f.getAttribute('data-a')) {
      var base = '[data-a="' + f.getAttribute('data-a') + '"]' + (f.getAttribute('data-k') ? '[data-k="' + f.getAttribute('data-k') + '"]' : '');
      if (f.getAttribute('data-v') != null) sels.push(base + '[data-v="' + f.getAttribute('data-v') + '"]');
      if (f.getAttribute('aria-label')) sels.push(base + '[aria-label="' + f.getAttribute('aria-label') + '"]');
    }
    el.__h = html;
    el.innerHTML = html;
    for (var i = 0; i < sels.length; i++) {
      var g = null;
      try { g = el.querySelector(sels[i]); } catch (e) { g = null; }
      if (g && !g.disabled) { g.focus(); break; }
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
      var kind = v.cfg.mode === 'draw' ? 'Drawing' : 'Story';
      if (v.phase === 'lobby') where = kind + ' · getting ready';
      else if (v.phase === 'reveal') where = kind + ' · the reveal';
      else where = kind + ' · ' + (v.cfg.mode === 'draw' ? 'paper ' : 'round ') + (v.round + 1) + ' of ' + v.total;
    }
    var n = x.roster.filter(function (p) { return !p.left; }).length;
    var stl = x.status === 'online' ? 'Online' : x.status === 'offline' ? 'Offline' : 'Connecting';
    var h = '<span class="xc-where">' + esc(where) + '</span>' +
      '<button type="button" class="xc-chip" data-a="players" aria-label="Players: ' + n + ' — ' + stl + '" title="' + stl + '"><span class="xc-sd is-' + x.status + '"></span>' + icon('users', 14) + '<span class="xc-num">' + n + '</span></button>' +
      '<button type="button" class="xc-ib" data-a="menu" aria-label="Game menu" aria-haspopup="menu" title="Game menu">' + icon('more', 18) + '</button>';
    if (h !== U.barH) { U.barH = h; U.bar.innerHTML = h; }
  }
  function renderBanner() {
    var x = X, t = '';
    if (U.mode === 'game' && x) {
      if (x.status === 'offline') t = 'You’re offline. Your moves are kept and go out when you’re back.';
      else if (!x.host && x.view && x.party.db !== 'local' && x.onlineAt && Date.now() - x.onlineAt > 3000) {
        var h = null;
        x.roster.forEach(function (p) { if (p.host) h = p; });
        if (h && !h.on) t = h.name + ' (the host) is away — the game carries on when they’re back.';
      } else if (!x.view && x.status === 'online' && Date.now() - x.t0 > 5000) t = 'Waiting for ' + hostLabel(x) + '’s device — the game shows up once it’s online.';
    }
    U.banner.hidden = !t;
    if (t !== U.bannerT) { U.bannerT = t; U.banner.textContent = t; }
  }

  // ---------------------------------------------------------------- screens
  var BUILD = {}, AFTER = {}, PATCH = {};
  BUILD.loading = function () { return '<div class="xc-center xc-muted"><span class="xc-pulse"></span> Opening…</div>'; };
  BUILD.connecting = function () {
    return '<div class="xc-center"><div class="xc-folded" aria-hidden="true"><i></i><i></i><i></i></div><div class="xc-muted">Connecting to the game…</div>' +
      btn('m-home', 'Back to start', { cls: 'xc-quiet' }) + '</div>';
  };

  // ---- home
  BUILD.home = function () {
    var h = PN.hosting(), list = games(), name = myName();
    var host = h.can
      ? btn('host', 'Host a game', { cls: 'xc-primary xc-wide', icon: 'link' }) +
        '<button type="button" class="xc-link" data-a="local">or try it in tabs on this device</button>'
      : '<div class="xc-note"><b>Inviting friends uses Sync.</b> The game travels through your own Sync database, so turn it on to play across devices (Settings → Devices &amp; sync). Until then you can try it here: each tab or window of this browser can be a player.</div>' +
        btn('local', 'Try it on this device', { cls: 'xc-primary xc-wide' });
    var rows = list.map(function (g) {
      var kind = g.mode === 'draw' ? 'Drawing' : 'Story', by = g.role === 'host' ? 'you’re hosting' : 'with ' + (g.hostName || 'friends');
      var phase = g.phase === 'reveal' ? 'finished' : g.phase === 'play' ? 'in progress' : 'in the lobby';
      return '<li class="xc-grow"><button type="button" class="xc-gopen" data-a="rejoin" data-id="' + esc(g.id) + '">' +
        '<span class="xc-gic">' + icon(g.mode === 'draw' ? 'pen' : 'book', 16) + '</span>' +
        '<span class="xc-gmain"><span class="xc-gname">' + esc(kind + ' · ' + by) + '</span><span class="xc-gsub">' + esc(phase + ' · ' + ago(g.at) + (g.local ? ' · this device' : '')) + '</span></span>' +
        '<span class="xc-ggo">Rejoin</span></button>' +
        '<button type="button" class="xc-ib" data-a="forget" data-id="' + esc(g.id) + '" aria-label="Remove from this list" title="Remove from this list">' + icon('x', 14) + '</button></li>';
    }).join('');
    var gn = U.gal ? U.gal.length : 0;
    return '<div class="xc-stack xc-home">' +
      '<div class="xc-hero"><div class="xc-hero-art" aria-hidden="true"><i></i><i></i><i></i></div><div>' +
        '<h2 class="xc-title">' + NAME + '</h2>' +
        '<p class="xc-sub">Write a line or draw a part, fold the paper, pass it on. Each player sees only the edge of the last piece — then everyone unfolds it together. For 2 to 8 players; best with 3 or more.</p></div></div>' +
      '<label class="xc-field"><span class="xc-lab">Your name</span><input class="xc-in" data-in="name" maxlength="24" autocomplete="nickname" spellcheck="false" placeholder="What should we call you?" value="' + esc(name) + '"></label>' +
      '<div class="xc-hostbox">' + host + '</div>' +
      '<div class="xc-field"><span class="xc-lab">Got an invite link?</span><div class="xc-row"><input class="xc-in" data-in="link" spellcheck="false" autocomplete="off" placeholder="Paste it here" aria-label="Invite link">' + btn('paste-join', 'Join') + '</div></div>' +
      (rows ? '<section class="xc-sec"><div class="xc-lab">Your games</div><ul class="xc-glist">' + rows + '</ul></section>' : '') +
      '<button type="button" class="xc-rowbtn" data-a="gallery">' + icon('grid', 16) + '<span>Gallery</span><span class="xc-muted">' + (gn ? plural(gn, 'finished game') : 'finished games land here') + '</span><span class="xc-chev">›</span></button>' +
    '</div>';
  };
  function needName() {
    var inp = q('[data-in="name"]'), n = PN.cleanName(inp ? inp.value : myName());
    if (!n) {
      toast('Add your name first');
      if (inp) { inp.focus(); inp.classList.remove('xc-shake'); void inp.offsetWidth; inp.classList.add('xc-shake'); }
      return '';
    }
    Cade.store.set(K_NAME, n);
    return n;
  }
  function hostNew(local) {
    var name = needName();
    if (!name) return;
    var h = PN.hosting(), db = local ? 'local' : h.db;
    if (!db) { toast('Hosting needs Sync — try it on this device instead'); return; }
    connectTo(PN.newParty({ game: GAME, db: db }), 'host', name);
  }

  // ---- join (from a link)
  BUILD.join = function () {
    var p = U.joinParty, local = p && p.db === 'local';
    return '<div class="xc-stack xc-joincard">' +
      '<div class="xc-hero"><div class="xc-hero-art" aria-hidden="true"><i></i><i></i><i></i></div><div>' +
        '<div class="xc-lab">You’re invited to play</div><h2 class="xc-title">' + NAME + '</h2>' +
        '<p class="xc-sub">Write a line or draw a part seeing only the edge of the last one — then unfold the whole thing together.</p></div></div>' +
      (U.joinNote ? '<div class="xc-note">' + esc(U.joinNote) + '</div>' : '') +
      (local ? '<div class="xc-note">This game runs in this browser only — every player is a tab or window of it.</div>' : '') +
      '<label class="xc-field"><span class="xc-lab">Your name</span><input class="xc-in" data-in="name" maxlength="24" autocomplete="nickname" spellcheck="false" placeholder="What should we call you?" value="' + esc(myName()) + '"></label>' +
      btn('join', 'Join the game', { cls: 'xc-primary xc-wide' }) +
      '<button type="button" class="xc-link" data-a="m-home">Not now</button></div>';
  };
  AFTER.join = function () { var i = q('[data-in="name"]'); if (i && fine()) i.focus(); };
  function joinNow() {
    var name = needName(), p = U.joinParty;
    if (!name || !p) return;
    connectTo(p, 'guest', name);
  }

  // ---- messages
  var MSG = {
    ended: ['The game is over', '{h} ended this game. Finished games are in your gallery.'],
    kicked: ['You’re out of this game', '{h} removed you from the game.'],
    full: ['This game is full', 'It already has ' + Model.MAX_PLAYERS + ' players. Ask the host about the next one.'],
    locked: ['This game is closed', 'It isn’t taking new players.'],
    busy: ['Open in another tab', 'You’re hosting this game in another tab of this browser. Carry on there, or close it and try again here.'],
    error: ['Couldn’t open the game', 'Something went wrong while connecting. Check your connection and try again.'],
    load: ['Couldn’t load the game', 'Part of the game didn’t load. Check your connection and try again.'],
    bad: ['That link isn’t complete', 'Party links are long: ask for it again, and copy all of it.'],
    game: ['That’s a link for another game', 'Open it from the game it belongs to.'],
    version: ['This link needs a newer Cade.txt', 'Reload the page to update, then open the link again.']
  };
  BUILD.msg = function () {
    var m = U.msg || { code: 'error' }, t = MSG[m.code] || MSG.error;
    var retry = m.code === 'load' || ((m.code === 'error' || m.code === 'busy') && U.retry);
    return '<div class="xc-center xc-msg"><div class="xc-msgic">' + icon('fold', 30) + '</div>' +
      '<h2 class="xc-title">' + esc(t[0]) + '</h2><p class="xc-sub">' + esc(t[1].replace('{h}', m.name || 'The host')) + '</p>' +
      '<div class="xc-row xc-row-c">' + (retry ? btn('retry', 'Try again') : '') + btn('m-home', 'Back to start', { cls: 'xc-primary' }) + '</div></div>';
  };

  // ---- the lobby
  BUILD.lobby = function () {
    var x = X, local = x.party.db === 'local';
    return '<div class="xc-stack">' +
      '<section class="xc-card"><div class="xc-lab">Invite players</div>' +
        '<div class="xc-linkrow"><input class="xc-in xc-linkin" readonly aria-label="Invite link" value="' + esc(linkOf(x.party)) + '">' +
        btn('copy', 'Copy', { icon: 'copy' }) + (navigator.share && !local ? btn('share', 'Share', { icon: 'share' }) : '') + '</div>' +
        '<p class="xc-hint">' + (local ? 'This game lives in this browser: open the link in another tab or window for each player.'
          : 'Anyone with the link can join until the game ends — it carries the game’s key, so send it only to your players.') + '</p></section>' +
      '<section class="xc-card"><div class="xc-lab">Players <span class="xc-num" data-p="pcount"></span></div><ul class="xc-players" data-p="players"></ul></section>' +
      '<section class="xc-card" data-p="cfg"></section>' +
      '<div class="xc-foot" data-p="foot"></div></div>';
  };
  PATCH.lobby = function () {
    var x = X, v = x.view, n = x.roster.filter(function (p) { return !p.left; }).length;
    fill('pcount', n + ' / ' + Model.MAX_PLAYERS);
    fill('players', playersHtml());
    fill('cfg', x.host ? cfgControls(v.cfg) : cfgSummary(v.cfg));
    var foot;
    if (x.host) {
      var ok = n >= Model.MIN_PLAYERS;
      foot = btn('start', ok ? 'Start · ' + plural(n, 'player') : 'Start', { cls: 'xc-primary xc-wide', disabled: !ok }) +
        '<p class="xc-hint">' + (!ok ? 'Waiting for at least one more player to join.' : n < 3 ? 'Works with two; it’s best with three or more. Players can still join later.' : 'Players who join later come in at the next round.') + '</p>';
    } else foot = '<p class="xc-waitline"><span class="xc-pulse"></span>Waiting for ' + esc(hostLabel(x)) + ' to start…</p>';
    fill('foot', foot);
  };
  function playersHtml() {
    var x = X;
    return x.roster.filter(function (p) { return !p.left; }).map(function (p) {
      var away = !p.on && x.away[p.id];
      var act = p.act ? p.act + '…' : away ? 'away' : !p.on ? 'joining…' : '';
      var arm = U.armed === 'kick:' + p.id;
      var kick = x.host && !p.me ? '<button type="button" class="xc-ib xc-kick' + (arm ? ' is-armed' : '') + '" data-a="kick" data-v="' + p.id + '" aria-label="Remove ' + esc(p.name) + '" title="Remove ' + esc(p.name) + '">' + (arm ? 'Remove?' : icon('x', 14)) + '</button>' : '';
      return '<li class="xc-pl" style="--pc:' + p.css + '"><span class="xc-pdot' + (p.on ? ' is-on' : '') + '" title="' + (p.on ? 'online' : 'away') + '"></span>' +
        '<span class="xc-pname">' + esc(p.name) + '</span>' + (p.host ? '<span class="xc-tag">host</span>' : '') + (p.me ? '<span class="xc-tag xc-tag-me">you</span>' : '') +
        '<span class="xc-pact">' + esc(act) + '</span>' + kick + '</li>';
    }).join('');
  }
  function seg(k, opts, cur) {
    return '<div class="xc-seg" role="group">' + opts.map(function (o) {
      var on = String(o[0]) === String(cur);
      return '<button type="button" data-a="cfg" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + on + '"' + (on ? ' class="is-on"' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function stepper(k, val, lo, hi, unit) {
    return '<div class="xc-step"><button type="button" data-a="cfg" data-k="' + k + '" data-v="' + (val - 1) + '" aria-label="Fewer"' + (val <= lo ? ' disabled' : '') + '>−</button>' +
      '<span class="xc-stepv">' + val + (unit ? ' <small>' + unit + '</small>' : '') + '</span>' +
      '<button type="button" data-a="cfg" data-k="' + k + '" data-v="' + (val + 1) + '" aria-label="More"' + (val >= hi ? ' disabled' : '') + '>+</button></div>';
  }
  function cfgControls(c) {
    var draw = c.mode === 'draw', n = X.roster.filter(function (p) { return !p.left; }).length || 1;
    var timers = (draw ? Model.DRAW_TIMERS : Model.STORY_TIMERS).map(function (t) { return [t, timerLabel(t)]; });
    var turns = draw ? c.papers * c.sections : c.rounds * n;
    var h = '<div class="xc-lab">The game</div>' +
      seg('mode', [['story', icon('book', 15) + ' Story'], ['draw', icon('pen', 15) + ' Drawing']], c.mode) +
      '<p class="xc-hint">' + (draw ? 'Each player draws one part of a creature, seeing only the bottom edge of the part above.' : 'Each turn is a sentence or two. Everyone writes once a round, in a new order each round.') + '</p>';
    if (draw) {
      h += '<div class="xc-set"><span class="xc-setl">Parts</span>' + seg('sections', [[3, 'Head · body · legs'], [4, 'Head · body · legs · feet']], c.sections) + '</div>' +
        '<div class="xc-set"><span class="xc-setl">Papers<small>one creature each</small></span>' + stepper('papers', c.papers, 1, 4) + '</div>';
    } else {
      h += '<div class="xc-set"><span class="xc-setl">Rounds</span>' + stepper('rounds', c.rounds, 1, 6) + '</div>' +
        '<div class="xc-set"><span class="xc-setl">The next writer sees</span>' + seg('show', [['line', 'The last line'], ['words', 'The last few words']], c.show) + '</div>' +
        (c.show === 'words' ? '<div class="xc-set"><span class="xc-setl">How many words</span>' + stepper('words', c.words, 2, 12) + '</div>' : '');
    }
    h += '<div class="xc-set"><span class="xc-setl">Turn timer</span>' + seg('timer', timers, c.timer) + '</div>' +
      '<p class="xc-hint xc-tnum">' + plural(turns, 'turn') + (draw ? '' : ' with ' + plural(n, 'player')) + '.</p>';
    return h;
  }
  function cfgSummary(c) {
    var draw = c.mode === 'draw', parts = [];
    if (draw) parts.push(c.sections === 3 ? 'Head, body, legs' : 'Head, body, legs, feet', plural(c.papers, 'paper'));
    else parts.push(plural(c.rounds, 'round'), c.show === 'words' ? 'you see the last ' + c.words + ' words' : 'you see the last line');
    parts.push(c.timer ? timerLabel(c.timer) + ' a turn' : 'no timer');
    return '<div class="xc-lab">The game</div><div class="xc-sumh">' + icon(draw ? 'pen' : 'book', 16) + '<b>' + (draw ? 'Drawing' : 'Story') + '</b></div>' +
      '<p class="xc-sub">' + esc(parts.join(' · ')) + '</p>';
  }
  function setCfg(k, val) {
    var x = X;
    if (!x || !x.host) return;
    var d = {};
    d[k] = k === 'mode' || k === 'show' ? val : +val;
    act('cfg', d).then(function (r) { if (r.ok) sset(K_CFG, x.M.cfg); });
  }

  // ---- whose turn it is (everyone but the author)
  BUILD.wait = function () {
    return '<div class="xc-wait">' +
      '<div class="xc-turnhead"><span class="xc-lab" data-p="wlab"></span><span class="xc-timer" data-p="timer"></span></div>' +
      '<div class="xc-folded" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<div class="xc-who" data-p="who"></div><div data-p="order"></div><div data-p="next"></div><div data-p="away"></div></div>';
  };
  PATCH.wait = function () {
    var x = X, v = x.view, s = v.slots[v.cur], draw = v.cfg.mode === 'draw', w = rosterName(s.a), secs = secNames(v.cfg);
    fill('wlab', draw ? 'Paper ' + (v.round + 1) + ' · ' + esc(secs[s.x] || '') : 'Round ' + (v.round + 1) + ' · line ' + (v.cur + 1));
    var doing = draw ? 'is drawing the ' + lower(secs[s.x]) + '…' : 'is writing…';
    fill('who', '<span class="xc-av" style="--pc:' + w.c + '">' + esc((w.n || '?').charAt(0).toUpperCase()) + '</span>' +
      '<div class="xc-whot"><div class="xc-whon">' + esc(w.n) + ' <span>' + doing + '</span></div>' +
      '<div class="xc-muted">' + (draw ? (v.count ? plural(v.count, 'stroke') + ' so far' : 'A blank part so far') : 'Their lines stay folded away until the end.') + '</div></div>');
    fill('order', orderHtml(v));
    fill('next', nextHtml(v));
    var since = x.away[s.a];
    fill('away', x.host && since && Date.now() - since > AWAY_MS
      ? '<div class="xc-note xc-awaybox"><span>' + esc(w.n) + ' seems to be away.</span>' + btn('skip', 'Skip their turn', { cls: 'xc-small' }) + '</div>' : '');
    patchTimer();
  };
  // This round's order (story) or this paper's parts (drawing): done, now, to come.
  function orderHtml(v) {
    var me = X.s.me, draw = v.cfg.mode === 'draw', secs = secNames(v.cfg), cur = v.slots[v.cur];
    var items = v.slots.map(function (s, i) { return { s: s, i: i }; }).filter(function (o) { return o.s.r === cur.r; });
    return '<ol class="xc-order" aria-label="' + (draw ? 'This paper' : 'This round') + '">' + items.map(function (o) {
      var s = o.s, w = rosterName(s.a), st = o.i === v.cur ? 'is-now' : s.d === 1 ? 'is-done' : s.d === 2 ? 'is-skip' : '';
      var mark = s.d === 1 ? '✓' : s.d === 2 ? '–' : o.i === v.cur ? '•' : '';
      return '<li class="xc-ord ' + st + '" style="--pc:' + w.c + '">' + (draw ? '<span class="xc-ordsec">' + esc(secs[s.x] || '') + '</span>' : '') +
        '<span class="xc-ordn">' + esc(s.a === me ? 'You' : w.n) + '</span><span class="xc-ordm" aria-hidden="true">' + mark + '</span></li>';
    }).join('') + '</ol>';
  }
  function nextHtml(v) {
    var me = X.s.me, cur = v.slots[v.cur], k = -1;
    for (var i = v.cur + 1; i < v.slots.length; i++) if (v.slots[i].a === me && !v.slots[i].d) { k = i; break; }
    if (k === v.cur + 1) return '<p class="xc-nextline is-soon">You’re next — get ready.</p>';
    if (k > 0) return '<p class="xc-nextline">You’re up after ' + esc(rosterName(v.slots[k - 1].a).n) + '.</p>';
    var inRound = v.slots.some(function (s) { return s.a === me && s.r === cur.r; });
    if (!inRound) return '<p class="xc-nextline">You’ll join in ' + (v.cfg.mode === 'draw' ? 'on the next paper' : 'from the next round') + '.</p>';
    return '';
  }
  function patchTimer() {
    var el = q('[data-p="timer"]'), v = X && X.view;
    if (!el || !v) return;
    var t = '', warn = false;
    if (v.phase === 'play' && v.deadline) {
      var left = Math.ceil((v.deadline - X.s.now()) / 1000);
      if (left <= 0) t = 'Time’s up';
      else { t = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2); warn = left <= 10; }
    }
    if (el.textContent !== t) el.textContent = t;
    el.classList.toggle('is-warn', warn);
  }

  // ---- my turn: the story
  function loadingTurn() {
    return '<div class="xc-center"><div class="xc-folded" aria-hidden="true"><i></i><i></i><i></i></div><div class="xc-lab">Your turn</div><div class="xc-muted">Unfolding the paper for you…</div></div>';
  }
  function draftKey() { return SS_DRAFT + X.party.id; }
  BUILD.write = function () {
    var x = X, v = x.view, p = prompt(), c = v.cfg;
    if (!p) return loadingTurn();
    var fold = p.tail
      ? '<div class="xc-fold"><div class="xc-lab">Folded over — all you can see</div><p class="xc-tail">' + esc(p.tail) + '</p></div>'
      : '<div class="xc-fold xc-fold-blank"><div class="xc-lab">' + (v.cur === 0 ? 'A blank page' : 'Nothing showing') + '</div>' +
        '<p>' + (v.cur === 0 ? 'You begin the story.' : 'The turns before yours were passed — start something new.') + '</p>' +
        '<button type="button" class="xc-link" data-a="idea">Need a first line?</button></div>';
    return '<div class="xc-turn">' +
      '<div class="xc-turnhead"><span class="xc-lab">Your turn · round ' + (v.round + 1) + ' of ' + v.total + '</span><span class="xc-timer" data-p="timer"></span></div>' +
      fold +
      '<textarea class="xc-ta" data-in="text" maxlength="' + (Model.MAX_TEXT + 40) + '" rows="4" placeholder="' + (p.tail ? 'Carry it on — a sentence or two…' : 'Begin with a sentence or two…') + '" aria-label="Your lines"></textarea>' +
      '<div class="xc-row"><span class="xc-cnt" data-p="cnt"></span><span class="xc-sp"></span>' + btn('pass', 'Fold &amp; pass', { cls: 'xc-primary', p: 'passb' }) + '</div>' +
      '<p class="xc-hint" data-p="whint">The next player sees only ' + (c.show === 'words' ? 'your last ' + c.words + ' words' : 'your last line') + '.</p></div>';
  };
  AFTER.write = function () {
    var ta = q('[data-in="text"]'), v = X.view;
    if (!ta) return;
    try { var d = JSON.parse(ssGet(draftKey()) || 'null'); if (d && d.g === v.game && d.k === v.cur) ta.value = d.t || ''; } catch (e) { /* ignore */ }
    if (fine()) ta.focus();
  };
  PATCH.write = function () {
    var ta = q('[data-in="text"]');
    if (!ta) return;
    var v = X.view, sent = X.sent === v.game + ':' + v.cur, len = Model.cleanText(ta.value).length;
    ta.disabled = sent;
    var b = q('[data-p="passb"]');
    if (b) { b.disabled = sent || !len; b.querySelector('span').textContent = sent ? 'Passed' : 'Fold & pass'; }
    var cnt = q('[data-p="cnt"]');
    if (cnt) { cnt.textContent = len + ' / ' + Model.MAX_TEXT; cnt.classList.toggle('is-over', len > Model.MAX_TEXT); }
    var hint = q('[data-p="whint"]');
    if (hint && sent) hint.textContent = X.status === 'online' ? 'Folded and passed — waiting for the next turn…' : 'Folded — it goes out when you’re back online.';
    patchTimer();
  };
  function pass() {
    var x = X, v = x && x.view, ta = q('[data-in="text"]');
    if (!ta || !v || x.sent === v.game + ':' + v.cur) return;
    var text = Model.cleanText(ta.value);
    if (!text) { toast(WHY.empty); ta.focus(); return; }
    if (text.length > Model.MAX_TEXT) { toast(WHY['too long']); ta.focus(); return; }
    var k = v.cur, g = v.game;
    x.sent = g + ':' + k;
    render();
    act('write', { k: k, g: g, text: text }).then(function (r) {
      if (r.ok) { ssDel(draftKey()); return; }
      if (r.why === 'timeout' || r.why === 'closed') return;   // still queued: it goes out when it can
      if (X === x && x.sent === g + ':' + k) { x.sent = ''; toast(why(r.why), 'error'); render(); }
    });
  }
  function idea() {
    var ta = q('[data-in="text"]');
    if (!ta) return;
    var pool = Model.OPENERS.filter(function (o) { return o !== ta.value; });
    ta.value = pool[Math.floor(Math.random() * pool.length)];
    saveDraft(ta);
    ta.focus();
    PATCH.write();
  }
  function saveDraft(ta) { var v = X && X.view; if (v) ssSet(draftKey(), JSON.stringify({ g: v.game, k: v.cur, t: ta.value })); }

  // ---- my turn: drawing
  BUILD.draw = function () {
    var x = X, v = x.view, p = prompt();
    if (!p) return loadingTurn();
    var secs = secNames(v.cfg), name = secs[p.sec] || 'part', prev = p.sec > 0 ? lower(secs[p.sec - 1]) : '', last = p.sec === secs.length - 1;
    var pp = pen();
    var inks = Model.INKS.map(function (c, i) {
      return '<button type="button" class="xc-ink' + (i === pp.c ? ' is-on' : '') + '" data-a="ink" data-v="' + i + '" style="--ink:' + c + '" aria-pressed="' + (i === pp.c) + '" aria-label="' + Model.INK_NAMES[i] + '" title="' + Model.INK_NAMES[i] + '"></button>';
    }).join('');
    var widths = Model.WIDTHS.map(function (w, i) {
      return '<button type="button" class="xc-wd' + (i === pp.w ? ' is-on' : '') + '" data-a="width" data-v="' + i + '" aria-pressed="' + (i === pp.w) + '" aria-label="' + ['Fine', 'Medium', 'Bold'][i] + ' line" title="' + ['Fine', 'Medium', 'Bold'][i] + '"><i style="--wd:' + Math.max(2, Math.round(w * 0.75)) + 'px"></i></button>';
    }).join('');
    var hint = p.sec === 0 ? 'Draw a head — a person, an animal, anything. Let the neck run off the bottom edge: the next player sees only that strip.'
      : p.guide ? 'The lines at the top are the bottom edge of the ' + prev + '. Join them up' + (last ? ' and finish the creature.' : ', and let your lines run off the bottom edge too.')
      : 'The ' + prev + ' was left blank — start fresh' + (last ? '.' : ', and let your lines run off the bottom edge.');
    return '<div class="xc-turn xc-dturn">' +
      '<div class="xc-turnhead"><span class="xc-lab">Your turn · the ' + esc(lower(name)) + (v.total > 1 ? ' · paper ' + (v.round + 1) + ' of ' + v.total : '') + '</span><span class="xc-timer" data-p="timer"></span></div>' +
      '<div class="xc-paper">' +
        (p.guide ? '<div class="xc-strip"><canvas class="xc-gcv" aria-hidden="true"></canvas><span class="xc-striplab">the ' + esc(prev) + ' ends here</span></div>'
          : p.sec > 0 ? '<div class="xc-strip xc-strip-blank"><span class="xc-striplab">the ' + esc(prev) + ' was left blank</span></div>' : '') +
        '<div class="xc-cvwrap"><canvas class="xc-cv" role="img" aria-label="Drawing area: the ' + esc(lower(name)) + '"></canvas><span class="xc-cvlab">' + esc(name) + '</span></div>' +
      '</div>' +
      '<div class="xc-tools" role="toolbar" aria-label="Pen"><div class="xc-inks">' + inks + '</div><div class="xc-wds">' + widths + '</div><span class="xc-sp"></span>' +
        '<button type="button" class="xc-ib" data-a="undo" data-p="undob" aria-label="Undo the last line" title="Undo">' + icon('undo', 17) + '</button>' +
        '<button type="button" class="xc-ib" data-a="clear" data-p="clearb" aria-label="Clear this part" title="Clear">' + icon('trash', 17) + '</button></div>' +
      '<p class="xc-hint" data-p="dhint">' + esc(hint) + '</p>' +
      '<div class="xc-row"><span class="xc-cnt" data-p="dcount"></span><span class="xc-sp"></span>' + btn('done', 'Fold &amp; pass', { cls: 'xc-primary', p: 'doneb' }) + '</div></div>';
  };
  function makeCanvas(cv, w, h) {
    var k = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    var ctx = cv.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    return ctx;
  }
  // One stroke, smoothed through the midpoints. dy shifts it (a section in a whole paper).
  function drawStroke(ctx, st, dy, minW) {
    var p = st.p, n = p.length;
    if (n < 2) return;
    dy = dy || 0;
    ctx.strokeStyle = Model.INKS[st.c] || Model.INKS[0];
    ctx.lineWidth = Math.max(minW || 0, Model.WIDTHS[st.w] || 6);
    ctx.beginPath();
    ctx.moveTo(p[0], p[1] + dy);
    if (n === 2) ctx.lineTo(p[0] + 0.01, p[1] + dy);
    else if (n === 4) ctx.lineTo(p[2], p[3] + dy);
    else {
      for (var i = 2; i < n - 2; i += 2) ctx.quadraticCurveTo(p[i], p[i + 1] + dy, (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2 + dy);
      ctx.lineTo(p[n - 2], p[n - 1] + dy);
    }
    ctx.stroke();
  }
  function paintSection(ctx, strokes, w, h, bg) {
    ctx.fillStyle = bg || PAPER;
    ctx.fillRect(0, 0, w, h);
    (strokes || []).forEach(function (st) { drawStroke(ctx, st); });
  }
  AFTER.draw = function () {
    var cv = q('.xc-cv');
    if (!cv) return;
    var x = X, v = x.view, p = prompt(), pp = pen();
    var strokes;
    if (x.host) strokes = (Model.current(x.M).st || []).map(function (s) { return { c: s.c, w: s.w, p: s.p.slice() }; });
    else strokes = Model.replayMine(x.s.events(), v.cur, v.game).map(function (s) { return { c: s.c, w: s.w, p: s.p }; });
    var D = U.D = { cv: cv, ctx: makeCanvas(cv, Model.W, Model.H), strokes: strokes, cur: null, st: null, pid: null, ink: pp.c, width: pp.w, k: v.cur, g: v.game, used: 0, full: false };
    strokes.forEach(function (s) { D.used += s.p.length; });
    redraw();
    var g = q('.xc-gcv');
    if (g && p && p.guide) {
      var gctx = makeCanvas(g, Model.W, Model.GUIDE);
      paintSection(gctx, p.guide, Model.W, Model.GUIDE, FOLD);
    }
    // The canvas consumes its touches: no scroll or fling starts under a quick stroke (a
    // fling would swallow the next tap, say on "Fold & pass").
    var eat = function (e) { if (e.cancelable) e.preventDefault(); };
    cv.addEventListener('touchstart', eat, { passive: false });
    cv.addEventListener('touchmove', eat, { passive: false });
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('lostpointercapture', onUp);
  };
  PATCH.draw = function () {
    var D = U.D, v = X.view;
    if (!D) return;
    var sent = X.sent === v.game + ':' + v.cur;
    var b = q('[data-p="doneb"]');
    if (b) { b.disabled = sent; b.querySelector('span').textContent = sent ? 'Passed' : U.armed === 'done' ? 'Pass it blank?' : 'Fold & pass'; }
    var u = q('[data-p="undob"]'), c = q('[data-p="clearb"]');
    if (u) u.disabled = sent || !D.strokes.length;
    if (c) { c.disabled = sent || !D.strokes.length; c.classList.toggle('is-armed', U.armed === 'clear'); c.setAttribute('aria-label', U.armed === 'clear' ? 'Tap again to clear' : 'Clear this part'); }
    var n = q('[data-p="dcount"]');
    if (n) n.textContent = sent ? (X.status === 'online' ? 'Folded and passed' : 'Folded — it goes out when you’re back online') : D.full ? 'This part is full' : D.strokes.length ? plural(D.strokes.length, 'line') : '';
    U.main.querySelector('.xc-cvwrap').classList.toggle('is-sent', sent);
    patchTimer();
  };
  function redraw() {
    var D = U && U.D;
    if (!D) return;
    paintSection(D.ctx, D.strokes, Model.W, Model.H);
  }
  function toLogical(e, cv) {
    var r = cv.getBoundingClientRect();
    return { x: Math.round((e.clientX - r.left) / (r.width || 1) * Model.W), y: Math.round((e.clientY - r.top) / (r.height || 1) * Model.H) };
  }
  // A stroke goes out as it is drawn: a PartyNet stream sealed for the host (the host's
  // own lines go straight into its model).
  function openStream(meta) {
    var x = X;
    if (!x.host) return x.s.stream({ kind: 'line', meta: meta, private: true, every: 80, max: 400 });
    var id = 'H/' + (++x.hs) + '-' + Date.now().toString(36), seq = 0, buf = [];
    var send = function (end) { Model.stroke(x.M, x.s.me, { id: id, seq: seq, meta: seq === 0 ? meta : undefined, pts: buf, end: end }); seq++; buf = []; };
    return {
      add: function (a, b) { buf.push(a, b); if (buf.length >= 64) send(false); return true; },
      end: function () { send(true); commit(x); }
    };
  }
  function onDown(e) {
    var D = U && U.D, v = X && X.view;
    if (!D || D.cur || !v || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (X.sent === v.game + ':' + v.cur) return;
    e.preventDefault();
    // keep the keys here (Ctrl+Z undoes a line), not wherever focus was left
    if (!U.root.contains(document.activeElement)) { try { U.root.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
    disarm();
    if (D.used >= Model.MAX_SEC_NUMS - 4) { D.full = true; toast('This part is full — fold and pass it on'); PATCH.draw(); return; }
    try { D.cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    var pt = toLogical(e, D.cv);
    D.pid = e.pointerId;
    D.cur = { c: D.ink, w: D.width, p: [pt.x, pt.y] };
    D.strokes.push(D.cur);
    D.st = openStream({ k: D.k, g: D.g, c: D.ink, w: D.width });
    D.st.add(pt.x, pt.y);
    D.used += 2;
    drawStroke(D.ctx, D.cur);
  }
  function onMove(e) {
    var D = U && U.D;
    if (!D || !D.cur || e.pointerId !== D.pid) return;
    e.preventDefault();
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (!evs || !evs.length) evs = [e];
    var p = D.cur.p, ctx = D.ctx;
    for (var i = 0; i < evs.length; i++) {
      var pt = toLogical(evs[i], D.cv), lx = p[p.length - 2], ly = p[p.length - 1];
      if (Math.abs(pt.x - lx) + Math.abs(pt.y - ly) < 2) continue;
      if (D.used >= Model.MAX_SEC_NUMS - 4) { D.full = true; endStroke(); PATCH.draw(); return; }
      p.push(pt.x, pt.y);
      D.used += 2;
      D.st.add(pt.x, pt.y);
      ctx.strokeStyle = Model.INKS[D.cur.c]; ctx.lineWidth = Model.WIDTHS[D.cur.w];
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(pt.x, pt.y); ctx.stroke();
    }
  }
  function onUp(e) {
    var D = U && U.D;
    if (!D || !D.cur || (e && e.pointerId !== D.pid)) return;
    endStroke();
    redraw();
    PATCH.draw();
  }
  function endStroke() {
    var D = U && U.D;
    if (!D || !D.cur) return;
    try { D.st.end(); } catch (e) { /* ignore */ }
    D.cur = null; D.st = null; D.pid = null;
  }
  function setPen(kind, i) {
    var D = U.D, p = pen();
    if (kind === 'ink') { p.c = i; if (D) D.ink = i; } else { p.w = i; if (D) D.width = i; }
    sset(K_PEN, p);
    U.main.querySelectorAll(kind === 'ink' ? '.xc-ink' : '.xc-wd').forEach(function (b) {
      var on = +b.getAttribute('data-v') === i;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
    });
  }
  function undoLine() {
    var D = U.D;
    if (!D || !D.strokes.length) return;
    endStroke();
    var gone = D.strokes.pop();
    D.used -= gone.p.length; D.full = false;
    redraw(); PATCH.draw();
    act('undo', { k: D.k, g: D.g });
  }
  function clearAll() {
    var D = U.D;
    if (!D || !D.strokes.length) return;
    if (U.armed !== 'clear') { arm('clear'); PATCH.draw(); return; }
    disarm();
    endStroke();
    D.strokes = []; D.used = 0; D.full = false;
    redraw(); PATCH.draw();
    act('clear', { k: D.k, g: D.g });
  }
  function doneDrawing() {
    var D = U.D, x = X, v = x && x.view;
    if (!D || !v || x.sent === v.game + ':' + v.cur) return;
    if (!D.strokes.length && U.armed !== 'done') { arm('done'); PATCH.draw(); return; }
    disarm();
    endStroke();
    x.sent = D.g + ':' + D.k;
    PATCH.draw();
    act('done', { k: D.k, g: D.g }).then(function (r) {
      if (r.ok || r.why === 'timeout' || r.why === 'closed') return;
      if (X === x && x.sent === D.g + ':' + D.k) { x.sent = ''; toast(why(r.why), 'error'); render(); }
    });
  }

  // ---- the reveal
  function storyHtml(lines, names, anim) {
    return '<div class="xc-story' + (anim ? ' is-anim' : '') + '" data-a="skipanim">' + lines.map(function (l, i) {
      var w = who(names, l.a);
      return '<p class="xc-line' + (l.s ? ' is-skip' : '') + '" style="--i:' + i + ';--pc:' + w.c + '"><span class="xc-by">' + esc(w.n) + '</span>' +
        '<span class="xc-tx">' + (l.s ? 'passed' : esc(l.t)) + '</span></p>';
    }).join('') + '</div>';
  }
  function papersHtml(papers, names, sections, anim) {
    var secs = Model.SECTIONS[sections === 3 ? 3 : 4];
    return '<div class="xc-papers">' + papers.map(function (paper, pi) {
      return '<figure class="xc-unf' + (anim ? ' is-anim' : '') + '">' + (papers.length > 1 ? '<figcaption class="xc-lab">Paper ' + (pi + 1) + '</figcaption>' : '') +
        '<div class="xc-sheet3d">' + paper.map(function (sec, j) {
          var w = who(names, sec.a);
          return '<div class="xc-psec" style="--i:' + j + '"><div class="xc-psin"><canvas data-pi="' + pi + '" data-j="' + j + '" role="img" aria-label="' + esc((secs[sec.x] || 'Part') + ' by ' + w.n) + '"></canvas>' +
            '<span class="xc-secby" style="--pc:' + w.c + '">' + esc(secs[sec.x] || '') + ' · ' + esc(w.n) + (sec.s ? ' · passed' : '') + '</span></div></div>';
        }).join('') + '</div>' +
        '<div class="xc-row xc-row-c">' + btn('insert', 'Put in my note', { icon: 'image', data: ' data-v="' + pi + '"' }) + btn('download', 'Download', { icon: 'down', data: ' data-v="' + pi + '"' }) + '</div></figure>';
    }).join('') + '</div>';
  }
  function paintPapers(papers) {
    U.main.querySelectorAll('.xc-papers canvas[data-pi]').forEach(function (cv) {
      var sec = papers[+cv.getAttribute('data-pi')][+cv.getAttribute('data-j')];
      paintSection(makeCanvas(cv, Model.W, Model.H), Model.unpack(sec.st), Model.W, Model.H);
    });
  }
  function current() {
    if (U.mode === 'item') return U.item;
    var v = X && X.view;
    if (!v || !v.reveal) return null;
    return { id: X.party.id + ':' + v.game, at: v.finished, mode: v.cfg.mode, sections: v.cfg.sections, names: namesOf(v), lines: v.reveal.lines, papers: v.reveal.papers };
  }
  function resultHtml(it, anim) {
    if (it.mode === 'story') {
      return '<div class="xc-lab">The story · ' + plural(it.lines.filter(function (l) { return !l.s; }).length, 'line') + '</div>' + storyHtml(it.lines, it.names, anim) +
        '<div class="xc-row xc-row-c">' + btn('replay', 'Replay', { icon: 'replay' }) + btn('copy-story', 'Copy', { icon: 'copy' }) + btn('note-story', 'Put in my note', { icon: 'note' }) + '</div>';
    }
    return '<div class="xc-row">' + '<div class="xc-lab">' + (it.papers.length > 1 ? plural(it.papers.length, 'creature') : 'The creature') + '</div><span class="xc-sp"></span>' + btn('replay', 'Replay', { icon: 'replay', cls: 'xc-quiet xc-small' }) + '</div>' +
      papersHtml(it.papers, it.names, it.sections, anim);
  }
  BUILD.reveal = function () {
    var x = X, it = current();
    var foot = x.host ? btn('again', 'Play again', { cls: 'xc-primary xc-wide' }) + '<p class="xc-hint">Back to the lobby with the same players. This game stays in your gallery.</p>'
      : '<p class="xc-hint">Saved in your gallery. ' + esc(hostLabel(x)) + ' can start another round from here.</p>';
    return '<div class="xc-stack xc-reveal">' + resultHtml(it, true) + '<div class="xc-foot">' + foot + '</div></div>';
  };
  AFTER.reveal = function () { var it = current(); if (it && it.papers) paintPapers(it.papers); };
  function replay() {
    var el = q('.xc-story') || null, figs = U.main.querySelectorAll('.xc-unf');
    [el].concat([].slice.call(figs)).forEach(function (n) { if (!n) return; n.classList.remove('is-anim'); void n.offsetWidth; n.classList.add('is-anim'); });
  }
  function storyToNote(it) {
    var ed = Cade.editor;
    if (!ed || !ed.state) { toast('No note is open', 'error'); return; }
    if (ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error'); return; }
    var text = Model.storyText(it.lines.filter(function (l) { return !l.s; }), it.names, fmtDate(it.at || Date.now()));
    var doc = ed.state.doc, line = doc.lineAt(ed.state.selection.main.head);
    var ins = (line.text.trim() ? '\n\n' : '') + text;
    var at = line.text.trim() ? line.to : line.from;
    ed.dispatch({ changes: { from: at, insert: ins }, selection: { anchor: at + ins.length }, scrollIntoView: true, userEvent: 'input.excorpse' });
    toast('The story is in your note — Ctrl+Z to undo', 'success', 2200);
  }
  function paperCanvas(it, pi) {
    var paper = it.papers[pi], secs = Model.SECTIONS[it.sections === 3 ? 3 : 4], W = Model.W, H = Model.H;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H * paper.length + 28;
    var ctx = cv.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, cv.width, cv.height);
    paper.forEach(function (sec, j) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, j * H, W, H); ctx.clip();
      Model.unpack(sec.st).forEach(function (st) { drawStroke(ctx, st, j * H); });
      ctx.restore();
      if (j) { ctx.save(); ctx.strokeStyle = 'rgba(90,70,50,0.18)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, j * H + 0.5); ctx.lineTo(W, j * H + 0.5); ctx.stroke(); ctx.restore(); }
    });
    ctx.fillStyle = 'rgba(60,48,36,0.55)';
    ctx.font = '12px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(NAME + ' · ' + paper.map(function (s) { return (secs[s.x] || '') + ': ' + who(it.names, s.a).n; }).join(' · '), 10, H * paper.length + 14, W - 20);
    return cv;
  }
  function paperBlob(it, pi) { return new Promise(function (res) { paperCanvas(it, pi).toBlob(res, 'image/png'); }); }
  function insertPaper(it, pi) {
    if (typeof window.insertImageFile !== 'function') { toast('Pictures can’t be added to the note here', 'error'); return; }
    paperBlob(it, pi).then(function (b) {
      if (!b) { toast('Couldn’t draw the picture', 'error'); return; }
      return Promise.resolve(window.insertImageFile(new File([b], 'exquisite-corpse.png', { type: 'image/png' })));
    }).catch(function () { toast('Couldn’t add the picture', 'error'); });
  }
  function downloadPaper(it, pi) {
    paperBlob(it, pi).then(function (b) {
      if (!b) return;
      var a = document.createElement('a'), url = URL.createObjectURL(b);
      a.href = url; a.download = 'exquisite-corpse-' + new Date(it.at || Date.now()).toISOString().slice(0, 10) + (it.papers.length > 1 ? '-' + (pi + 1) : '') + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
  }

  // ---- the gallery (this device)
  BUILD.gallery = function () {
    var list = U.gal || [];
    var items = list.map(function (g, i) {
      var names = Object.keys(g.names || {}).map(function (k) { return g.names[k].n; }).filter(Boolean);
      var body = g.mode === 'story'
        ? '<span class="xc-gx">' + esc(((g.lines || []).filter(function (l) { return l.t; })[0] || {}).t || '') + '</span>'
        : '<canvas class="xc-gthumb" data-gi="' + i + '" aria-hidden="true"></canvas>';
      return '<li><button type="button" class="xc-gitem" data-a="item" data-v="' + i + '">' + body +
        '<span class="xc-gmeta">' + icon(g.mode === 'story' ? 'book' : 'pen', 13) + esc(fmtDate(g.at)) + ' · ' + esc(names.slice(0, 4).join(', ') + (names.length > 4 ? '…' : '')) + '</span></button></li>';
    }).join('');
    return '<div class="xc-stack">' +
      '<div class="xc-row"><button type="button" class="xc-ib" data-a="m-home" aria-label="Back" title="Back">' + icon('back', 18) + '</button><div class="xc-lab">Gallery · on this device</div></div>' +
      (items ? '<ul class="xc-gal">' + items + '</ul>' : '<div class="xc-empty">' + icon('grid', 26) + '<p>Finished games land here — the stories with their authors and the unfolded creatures, kept on this device.</p></div>') + '</div>';
  };
  // Thumbnails are drawn at their own size, the lines kept at least ~1.4px wide on screen.
  AFTER.gallery = function () {
    U.main.querySelectorAll('canvas[data-gi]').forEach(function (cv) {
      var g = U.gal[+cv.getAttribute('data-gi')], paper = g && g.papers && g.papers[0];
      if (!paper) return;
      var w = cv.clientWidth || 160, h = cv.clientHeight || 120, k = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
      var n = paper.length, sc = Math.min(w / Model.W, h / (Model.H * n));
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      var ctx = cv.getContext('2d');
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.setTransform(k * sc, 0, 0, k * sc, k * (w - Model.W * sc) / 2, k * (h - Model.H * n * sc) / 2);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      paper.forEach(function (sec, j) { Model.unpack(sec.st).forEach(function (st) { drawStroke(ctx, st, j * Model.H, 1.4 / sc); }); });
    });
  };
  BUILD.item = function () {
    var it = U.item;
    if (!it) return BUILD.gallery();
    return '<div class="xc-stack xc-reveal">' +
      '<div class="xc-row"><button type="button" class="xc-ib" data-a="gallery" aria-label="Back to the gallery" title="Back">' + icon('back', 18) + '</button><div class="xc-lab">' + esc(fmtDate(it.at)) + '</div><span class="xc-sp"></span>' +
      btn('delete', U.armed === 'delete' ? 'Tap again to delete' : 'Delete', { icon: 'trash', cls: 'xc-quiet xc-small' + (U.armed === 'delete' ? ' is-armed' : '') }) + '</div>' +
      resultHtml(it, false) + '</div>';
  };
  AFTER.item = function () { if (U.item && U.item.papers) paintPapers(U.item.papers); };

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
    var v = x.view, playing = v && v.phase === 'play', h;
    if (U.sheetKind === 'menu') {
      var item = function (a, label, sub, cls) { return '<button type="button" role="menuitem" class="xc-mi' + (cls ? ' ' + cls : '') + '" data-a="' + a + '"><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>'; };
      h = '<div class="xc-menu" role="menu">' + item('copy', 'Copy the invite link') +
        (x.host && playing ? item('skip', 'Skip this turn', 'It goes to the next player') + item('m-finish', U.armed === 'm-finish' ? 'Tap again to reveal now' : 'Reveal now', 'End the game early and unfold it') : '') +
        item('m-home', 'Back to start', 'You stay in the game — rejoin from the start screen') +
        (x.host ? item('m-end', U.armed === 'm-end' ? 'Tap again to end it' : 'End the game', 'For everyone — it can’t be undone', 'xc-danger')
          : item('m-leave', U.armed === 'm-leave' ? 'Tap again to leave' : 'Leave the game', 'Your turns are passed on', 'xc-danger')) + '</div>';
    } else {
      h = '<div class="xc-psheet"><div class="xc-lab">Players · ' + (x.status === 'online' ? 'you’re online' : x.status === 'offline' ? 'you’re offline' : 'connecting') + '</div><ul class="xc-players">' + playersHtml() + '</ul></div>';
    }
    if (U.sheet.__h !== h) { U.sheet.__h = h; U.sheet.innerHTML = h; }
  }
  function closeSheet() {
    if (!U || !U.sheetKind) return false;
    U.sheetKind = ''; U.sheet.hidden = true; U.scrim.hidden = true; U.sheet.innerHTML = ''; U.sheet.__h = '';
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
    if (U.mode === 'item') { U.key = ''; }
    render();
  }

  // ---------------------------------------------------------------- input
  function onClick(e) {
    var b = e.target.closest('[data-a]');
    if (e.target === U.scrim) { closeSheet(); disarm(); return; }
    if (!b || !U.root.contains(b) || b.disabled) return;
    var a = b.getAttribute('data-a'), val = b.getAttribute('data-v'), x = X;
    if (a !== 'kick' && a !== 'clear' && a !== 'done' && a !== 'm-end' && a !== 'm-leave' && a !== 'm-finish' && a !== 'delete' && U.armed) { U.armed = ''; clearTimeout(U.armT); }
    switch (a) {
      case 'host': hostNew(false); break;
      case 'local': hostNew(true); break;
      case 'paste-join': {
        var inp = q('[data-in="link"]'), r = PN.parseLink(inp ? inp.value : '', GAME);
        if (!r.ok) { toast(MSG[r.why === 'game' ? 'game' : r.why === 'version' ? 'version' : 'bad'][0], 'error'); if (inp) inp.focus(); break; }
        arrive(r.party);
        break;
      }
      case 'rejoin': { var g = games().filter(function (z) { return z.id === val || z.id === b.getAttribute('data-id'); })[0], p = g && PN.decodeLink(g.p, GAME); if (p) arrive(p); else toast('That game isn’t here anymore'); break; }
      case 'forget': { var id = b.getAttribute('data-id'), gg = games().filter(function (z) { return z.id === id; })[0]; dropGame(id); if (gg && gg.role !== 'host') { var pp = PN.decodeLink(gg.p, GAME); if (pp) PN.forget(pp); } U.key = ''; render(); break; }
      case 'gallery': U.item = null; setMode('gallery'); break;
      case 'item': U.item = (U.gal || [])[+val] || null; if (U.item) setMode('item'); break;
      case 'delete': {
        if (U.armed !== 'delete') { arm('delete'); U.key = ''; render(); break; }
        var did = U.item && U.item.id; disarm(); U.item = null;
        galEdit(function (list) { return list.filter(function (g2) { return g2.id !== did; }); });
        setMode('gallery'); toast('Deleted from the gallery');
        break;
      }
      case 'join': joinNow(); break;
      case 'retry': if (U.retry) { var rp = U.retry; U.retry = null; arrive(rp); } else route(); break;
      case 'm-home': closeSheet(); if (x) { disconnect(); ssDel(SS_OPEN); } setMode('home'); break;
      case 'menu': openSheet('menu'); break;
      case 'players': openSheet('players'); break;
      case 'copy': if (x) copyText(linkOf(x.party)).then(function (ok) { toast(ok ? 'Invite link copied' : 'Couldn’t copy — select the link and copy it', ok ? 'success' : 'error'); }); closeSheet(); break;
      case 'share': if (x && navigator.share) navigator.share({ title: NAME, text: 'Come play ' + NAME + ' with me', url: linkOf(x.party) }).catch(function () { /* cancelled */ }); break;
      case 'kick': {
        if (!x || !x.host) break;
        if (U.armed !== 'kick:' + val) { arm('kick:' + val); refresh(); break; }
        disarm(); x.s.kick(val); toast('Removed'); break;
      }
      case 'cfg': setCfg(b.getAttribute('data-k'), val); break;
      case 'start': act('start', {}).then(function (r) { if (!r.ok) toast(why(r.why), 'error'); }); break;
      case 'skip': closeSheet(); if (x && x.view) act('skip', { k: x.view.cur, g: x.view.game }); break;
      case 'm-finish':
        if (U.armed !== 'm-finish') { arm('m-finish'); refresh(); break; }
        disarm(); closeSheet(); act('finish', {}); break;
      case 'm-end':
        if (U.armed !== 'm-end') { arm('m-end'); refresh(); break; }
        disarm(); closeSheet();
        if (x) { var ep = x.party; X = null; dropGame(ep.id); ssDel(SS_OPEN); x.s.end().then(function () { toast('The game is over'); }); setMode('home'); }
        break;
      case 'm-leave':
        if (U.armed !== 'm-leave') { arm('m-leave'); refresh(); break; }
        disarm(); closeSheet();
        if (x) { var lp = x.party; X = null; ssDel(SS_OPEN); x.s.leave().then(function () { dropIfGone(lp); if (U && U.mode === 'home') { U.key = ''; render(); } }); toast('You left the game'); setMode('home'); }
        break;
      case 'again': act('again', {}); break;
      case 'pass': pass(); break;
      case 'idea': idea(); break;
      case 'ink': setPen('ink', +val); break;
      case 'width': setPen('width', +val); break;
      case 'undo': undoLine(); break;
      case 'clear': clearAll(); break;
      case 'done': doneDrawing(); break;
      case 'replay': replay(); break;
      case 'skipanim': b.classList.remove('is-anim'); break;
      case 'copy-story': { var it = current(); if (it) copyText(Model.storyText(it.lines.filter(function (l) { return !l.s; }), it.names, fmtDate(it.at || Date.now()))).then(function (ok) { toast(ok ? 'Story copied' : 'Couldn’t copy', ok ? 'success' : 'error'); }); break; }
      case 'note-story': { var it2 = current(); if (it2) storyToNote(it2); break; }
      case 'insert': { var it3 = current(); if (it3) insertPaper(it3, +val); break; }
      case 'download': { var it4 = current(); if (it4) downloadPaper(it4, +val); break; }
    }
  }
  function onInput(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (k === 'name') { var n = PN ? PN.cleanName(t.value) : t.value.trim(); Cade.store.set(K_NAME, n); }
    else if (k === 'text') { saveDraft(t); PATCH.write(); }
  }
  function onKey(e) {
    if (!U) return;
    e.stopPropagation();   // the note's shortcuts stay out of the game
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (e.key === 'Escape') {
      e.preventDefault();
      if (closeSheet()) { disarm(); return; }
      if (U.armed) { disarm(); return; }
      if ((t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') && t.value) { t.blur(); U.root.focus({ preventScroll: true }); return; }
      close();
      return;
    }
    if (e.key === 'Enter' && k === 'name') { e.preventDefault(); if (U.mode === 'join') joinNow(); else hostNew(!PN.hosting().can); return; }
    if (e.key === 'Enter' && k === 'link') { e.preventDefault(); var b = q('[data-a="paste-join"]'); if (b) b.click(); return; }
    if (e.key === 'Enter' && k === 'text' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); pass(); return; }
    if ((e.key === 'z' || e.key === 'Z') && (e.metaKey || e.ctrlKey) && U.D && !k) { e.preventDefault(); undoLine(); }
  }

  // ---------------------------------------------------------------- the clock
  // Once a second: the host's turn timer (it runs even while minimized or hidden), the
  // countdowns, and sending a written turn the moment time runs out.
  function tick() {
    if (!U) return;
    var x = X, v = x && x.view;
    if (x && x.host && x.M && x.M.phase === 'play' && Model.tick(x.M, x.s.now(), players(x))) { commit(x); return; }
    if (!v || v.phase !== 'play') { if (x && !hiddenNow()) renderBanner(); return; }
    var mineNow = v.slots[v.cur] && v.slots[v.cur].a === x.s.me;
    if (mineNow && v.deadline && x.s.now() >= v.deadline - 400 && x.sent !== v.game + ':' + v.cur) {
      if (v.cfg.mode === 'story') { var ta = q('[data-in="text"]'); if (ta && Model.cleanText(ta.value)) pass(); }
      else if (U.D && U.D.strokes.length) doneDrawing();
    }
    if (hiddenNow()) return;
    renderBanner();
    var sc = screen();
    if (sc === 'wait') PATCH.wait(); else if (sc === 'write' || sc === 'draw') patchTimer();
  }

  window.__xcDebug = function () { return { X: X, U: U }; }; window.__xcRender = render;   // DEBUG-REMOVE
  Cade.registerWidget({
    name: NAME,
    description: 'The folding party game: write a line or draw a part seeing only the edge of the last, then unfold it together',
    icon: '🖋️',
    tags: 'game,party,party game,exquisite corpse,story,drawing,folding,multiplayer,friends,link,invite,surrealist,consequences,creative',
    open: open,
    close: close
  });
})();
