/* The Keepers of Forgotten Things — the case board (a cork board).
 *
 * Plain browser script (no build). Defines window.__KeepersBoard:
 *   var b = __KeepersBoard.mount(container, host);   // → { update(), destroy(), escape(), el }
 * host = {
 *   story, set,                 the story and its art set id
 *   me: 'A'|'B', them,          roles
 *   lanes,                      everybody's, when there are more than two (['A', 'B', 'C'])
 *   art,                        window.__KeepersArt
 *   img,                        window.__KeepersImg (the pictures made for the stories; optional)
 *   state(),                    the engine state S (read only)
 *   names(), colors(),          { A, B } names and string colors
 *   send(ev),                   send a board event body: { type: 'board', op: … }
 *   sfx(name),                  'pin' | 'string' | 'click' | 'page'
 *   canAccuse(), onAccuse(),    the accusation button
 *   talkingTo(),                npc id the player is talking to, or null
 *   profile(npcId),             { met, known, lvl, word, pts, rows: [[label, text]] } for a person (optional)
 *   onShowClue(clueId, npcId),  "show <clue> to <npc>"
 *   onAskLook(cardId),          show the partner a card (on their board it is brought up and lit)
 *   alone,                      one person plays it all: nobody else to ask
 *   shared,                     false: no other person sees this board
 *   baseSvg(base, by)           SVG text for a sketch's base picture, or ''
 * }
 * update() is cheap when nothing changed (cards are diffed by id; the DOM and
 * the scroll position are kept). escape() closes the menu / drawer / editing / handles /
 * string or marker mode and returns true if it did something.
 *
 * Layers, bottom to top: cards, marker ink, strings, pins, the handles of the
 * card being resized, the string being pulled. Cards have footprints (the
 * engine's board.boxOf: S/M/L, or one set with the handles), so the engine can
 * place new clues where nothing is, and so can we for new notes. Text on
 * notes and questions shrinks to fit its card.
 * Everything that comes from the other player is either validated by the
 * engine or put into the page as text; a sketch's base picture is shown as
 * an <img> of a data: URL, never as markup. */
(function (root) {
  'use strict';
  if (!root || typeof document === 'undefined') return;

  var SVGNS = 'http://www.w3.org/2000/svg';
  var KIND = { person: 'Person', thing: 'Evidence', word: 'Words', time: 'Time', lie: 'A lie', question: 'Question', note: 'Note', sketch: 'Sketch' };
  var CLUE_KINDS = { person: 1, thing: 1, word: 1, time: 1, lie: 1 };
  var PENS = ['me', '#e05d5d', '#3f7fd9', '#2f9e6e', '#d9902a', 'hl'];
  var HL = { c: '#f2cf3b', w: 16, o: 0.45 };
  var ZMIN = 0.4, ZMAX = 2, HOLD_MS = 420;
  // The resize handles: no top edge (the pin is there); corners last, so they win.
  var HANDLES = ['e', 's', 'w', 'nw', 'ne', 'se', 'sw'];
  var HX = { nw: -1, ne: 1, e: 1, se: 1, s: 0, sw: -1, w: -1 }, HY = { nw: -1, ne: -1, e: 0, se: 1, s: 1, sw: 1, w: 0 };
  var FIT_MIN = 7;   // px on the board: the smallest a note's words get before they fade out
  var VIEWS = {};   // per story + role, survives remounts: zoom, scroll, what was seen
  var uid = 0;

  // Our own little monoline icons (the art set has the rest).
  var IC = {
    pen: '<path d="M4.5 19.5l1.2-4.6L15.9 4.7a1.8 1.8 0 0 1 2.5 0l.9.9a1.8 1.8 0 0 1 0 2.5L9.1 18.3z"/><path d="M14 6.6l3.4 3.4"/>',
    eraser: '<path d="M9 20h11"/><path d="M5 15.6l9.4-9.4a2 2 0 0 1 2.8 0l2 2a2 2 0 0 1 0 2.8L11.6 18.6H8z"/><path d="M9.6 11l4.8 4.8"/>',
    undo: '<path d="M8.6 5.6L4.4 9.8l4.2 4.2"/><path d="M4.6 9.8h9.6a5.2 5.2 0 0 1 0 10.4H11"/>',
    note: '<path d="M5 4.6h14v9.2l-5.6 5.6H5z"/><path d="M13.4 19.4v-5.6H19"/>',
    more: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    cross: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    restore: '<path d="M5 12.5l4.4 4.4L19 7.2"/>',
    front: '<rect x="9" y="9" width="10.4" height="10.4" rx="1.4"/><path d="M5.6 14.6V6.4c0-.5.4-.9.9-.9h8.1"/>',
    edit: '<path d="M4.5 19.5l1.2-4.6L15.9 4.7a1.8 1.8 0 0 1 2.5 0l.9.9a1.8 1.8 0 0 1 0 2.5L9.1 18.3z"/>',
    answer: '<path d="M5 6h14M5 11h9M5 16h6"/><path d="M15 15.4l2 2 3.4-3.8"/>',
    open: '<path d="M14 4.6h5.4V10M19.2 4.8l-7.4 7.4"/><path d="M17 13.6v4.2c0 .9-.7 1.6-1.6 1.6H6.2c-.9 0-1.6-.7-1.6-1.6V8.6c0-.9.7-1.6 1.6-1.6h4.2"/>'
  };
  function own(name, size) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + IC[name] + '</svg>';
  }

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function rich(s) { return esc(s).replace(/\*([^*\n]+)\*/g, '<em>$1</em>'); }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function sv(tag, attrs) { var e = document.createElementNS(SVGNS, tag); for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); return e; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function hash(s) { var x = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function hexOk(c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c); }
  function utf8Len(s) { var n = 0; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if (c < 0x80) n++; else if (c < 0x800) n += 2; else if (c >= 0xd800 && c < 0xdc00) { n += 4; i++; } else n += 3; } return n; }

  // Geometry: the engine's (so the page and the placement agree), or a copy.
  var FALLBACK = {
    BOX: { person: [112, 152], thing: [172, 76], lie: [172, 76], word: [156, 64], time: [140, 64], question: [184, 108], note: [152, 136], sketch: [176, 0] },
    SCALE: { S: 0.8, M: 1, L: 1.3 }, FREE: { note: 1, question: 1 }, EV_MAX: 14000
  };
  function geo() { var E = root.__KeepersEngine; return (E && E.board) || null; }
  function boxOf(kind, sz, sk, wh) {
    var g = geo();
    if (g) return g.boxOf(kind, sz, sk, wh);
    if (wh && wh.length === 2) return [wh[0], wh[1]];
    var b = FALLBACK.BOX[kind] || FALLBACK.BOX.thing, f = FALLBACK.SCALE[sz] || 1, hh = b[1];
    if (kind === 'sketch') hh = Math.round(b[0] * Math.min(1.4, Math.max(0.5, sk && sk.w ? sk.h / sk.w : 0.75))) + 24;
    return [Math.round(b[0] * f), Math.round(hh * f)];
  }
  function scaleOf(sz) { return (geo() || FALLBACK).SCALE[sz] || 1; }
  // Notes and questions take any shape from their handles; other cards keep theirs.
  function isFree(kind) { return !!((geo() || {}).FREE || FALLBACK.FREE)[kind]; }
  // The footprint the handles may give a card (the engine's limits), or null.
  function fitBox(kind, w, hh, sk) {
    var g = geo();
    if (g && g.fit) return g.fit(kind, w, hh, sk);
    if (typeof w !== 'number' || !isFinite(w)) return null;
    var b = boxOf(kind, 'M', sk), lim = function (v, lo, hi) { return Math.round(clamp(v, lo, hi)); };
    if (isFree(kind)) return typeof hh === 'number' && isFinite(hh) ? [lim(w, b[0] * 0.5, b[0] * 3), lim(hh, b[1] * 0.5, b[1] * 3)] : null;
    var f = clamp(w / b[0], 0.6, 2.5);
    return [Math.round(b[0] * f), Math.round(b[1] * f)];
  }
  // A card's type size (x 12px): S/M/L, or from its own footprint.
  function fontOf(kind, sz, sk, wh) {
    if (!wh) return scaleOf(sz);
    var b = boxOf(kind, 'M', sk);
    return isFree(kind) ? clamp(Math.sqrt(wh[0] * wh[1] / (b[0] * b[1])), 0.75, 1.6) : wh[0] / b[0];
  }

  // Quadratic string from a to b that sags a little; and a piece of it (t0..t1).
  function sag(a, b) {
    var d = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
    return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + Math.min(80, d * 0.16) + 6], b, d];
  }
  function qd(p) { return 'M' + r1(p[0][0]) + ' ' + r1(p[0][1]) + 'Q' + r1(p[1][0]) + ' ' + r1(p[1][1]) + ' ' + r1(p[2][0]) + ' ' + r1(p[2][1]); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function qpart(p, t0, t1) {
    var at = function (t) { var u = 1 - t; return [u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1]]; };
    var c = [(1 - t0) * (1 - t1) * p[0][0] + ((1 - t0) * t1 + t0 * (1 - t1)) * p[1][0] + t0 * t1 * p[2][0], (1 - t0) * (1 - t1) * p[0][1] + ((1 - t0) * t1 + t0 * (1 - t1)) * p[1][1] + t0 * t1 * p[2][1]];
    return [at(t0), c, at(t1)];
  }

  // Ramer–Douglas–Peucker, for marker strokes.
  function simplify(pts, eps) {
    if (pts.length < 3) return pts.slice();
    var keep = new Array(pts.length), stack = [[0, pts.length - 1]];
    keep[0] = keep[pts.length - 1] = true;
    while (stack.length) {
      var seg = stack.pop(), a = pts[seg[0]], b = pts[seg[1]], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, far = -1, fd = eps * eps;
      for (var i = seg[0] + 1; i < seg[1]; i++) {
        var p = pts[i], t = L ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, 0, 1) : 0;
        var ex = a[0] + t * dx - p[0], ey = a[1] + t * dy - p[1], d = ex * ex + ey * ey;
        if (d > fd) { fd = d; far = i; }
      }
      if (far > 0) { keep[far] = true; stack.push([seg[0], far], [far, seg[1]]); }
    }
    return pts.filter(function (p, i) { return keep[i]; });
  }
  function strokeD(pts) {
    var R = function (v) { return Math.round(v); };
    if (pts.length === 1) return 'M' + R(pts[0][0]) + ' ' + R(pts[0][1]) + 'L' + R(pts[0][0] + 0.5) + ' ' + R(pts[0][1]);
    var d = 'M' + R(pts[0][0]) + ' ' + R(pts[0][1]);
    if (pts.length === 2) return d + 'L' + R(pts[1][0]) + ' ' + R(pts[1][1]);
    for (var i = 1; i < pts.length - 1; i++) d += 'Q' + R(pts[i][0]) + ' ' + R(pts[i][1]) + ' ' + R((pts[i][0] + pts[i + 1][0]) / 2) + ' ' + R((pts[i][1] + pts[i + 1][1]) / 2);
    var l = pts[pts.length - 1];
    return d + 'L' + R(l[0]) + ' ' + R(l[1]);
  }

  // ------------------------------------------------------------------ mount
  function mount(container, host) {
    var story = host.story, set = host.set || story.id, me = host.me, them = host.them || (me === 'A' ? 'B' : 'A');
    // of three or four: everybody but you is "them"
    var LN = host.lanes || ['A', 'B'], MANY = LN.length > 2;
    function theirs(by) { return MANY ? by !== me && LN.indexOf(by) >= 0 : by === them; }
    function cls(by) { return LN.indexOf(by) > 0 ? by : 'A'; }
    // who else plays: their names, for what is asked of them
    function company(s) { var l = MANY ? (host.alone ? [] : LN.filter(function (x) { return x !== me && s.p && s.p[x] && s.p[x].joined; })) : !host.alone && s.p && s.p[them] && s.p[them].joined ? [them] : []; return !l.length ? '' : l.length > 1 ? 'the others' : nameOf(l[0]); }
    var A = host.art || root.__KeepersArt, I = host.img || (root && root.__KeepersImg) || null;
    var vkey = story.id + ':' + me;
    var view = VIEWS[vkey] || (VIEWS[vkey] = { z: 0, sx: 0, sy: 0, seen: null, sseen: null });
    var V = {
      cards: {}, order: [], strs: {}, ink: {}, menu: null, drawer: null, dsig: '', edit: null, tie: null, pen: null,
      press: null, drag: null, pull: null, pan: null, pinch: null, draw: null, auto: null, hl: {}, W: 0, H: 0, z: 1, tf: null, rs: null,
      lsig: '', ssig: '', isig: '', csig: '', asig: '', restored: false, dead: false, timers: [], ptrs: {}, narrow: false, pending: null
    };
    var touchUI = !!(root.matchMedia && root.matchMedia('(hover: none)').matches);

    function S() { return host.state(); }
    function call(fn) { try { return typeof fn === 'function' ? fn.apply(null, [].slice.call(arguments, 1)) : undefined; } catch (e) { return undefined; } }
    function send(ev) { ev.type = 'board'; call(host.send, ev); }
    function sfx(n) { call(host.sfx, n); }
    function names() { return call(host.names) || { A: 'A', B: 'B' }; }
    function colors() { return call(host.colors) || { A: '#2a9d8f', B: '#e05d5d' }; }
    function nameOf(p) { var n = names(); return n[p] || p; }
    function icon(name, size) { return A && A.icon ? A.icon(name, { size: size || 18 }) : ''; }
    function later(fn, ms) { var t = setTimeout(function () { V.timers.splice(V.timers.indexOf(t), 1); if (!V.dead) fn(); }, ms); V.timers.push(t); return t; }

    // ---------------------------------------------------------------- DOM
    var el = h('div', 'kpb');
    el.innerHTML =
      '<div class="kpb-tools">' +
        '<button type="button" class="kp-btn is-sm" data-b="note">' + own('note', 15) + '<span>Note</span></button>' +
        '<button type="button" class="kp-btn is-sm" data-b="q">' + icon('question', 15) + '<span>Question</span></button>' +
        '<button type="button" class="kp-btn is-sm" data-b="pen" aria-pressed="false">' + own('pen', 15) + '<span>Marker</span></button>' +
        '<span class="kpb-sp"></span>' +
        '<button type="button" class="kp-ib" data-b="zout" aria-label="Zoom out" title="Zoom out">' + icon('minus', 18) + '</button>' +
        '<button type="button" class="kpb-zl" data-b="z1" title="Actual size">100%</button>' +
        '<button type="button" class="kp-ib" data-b="zin" aria-label="Zoom in" title="Zoom in">' + icon('plus', 18) + '</button>' +
      '</div>' +
      '<div class="kpb-accuse" hidden></div>' +
      '<div class="kpb-view">' +
        '<div class="kpb-scroll"><div class="kpb-sizer"></div><div class="kpb-cork">' +
          '<div class="kpb-cards"></div><svg class="kpb-ink" aria-hidden="true"></svg><svg class="kpb-strs"></svg>' +
          '<div class="kpb-pins"></div>' +
          '<div class="kpb-tf" hidden aria-hidden="true">' + HANDLES.map(function (k) { return '<span class="kpb-h is-' + k + (k.length === 1 ? ' is-edge' : '') + '" data-h="' + k + '"></span>'; }).join('') + '</div>' +
          '<svg class="kpb-band" aria-hidden="true"></svg><div class="kpb-pad" hidden></div>' +
          '<div class="kpb-empty" hidden>The clues you find are pinned here. Add your own notes and questions, tie strings between things that belong together, and draw on the board' + (host.shared === false ? '' : MANY ? ' — the others see it all' : ' — your partner sees it all') + '.</div>' +
        '</div></div>' +
        '<div class="kpb-banner" hidden role="status"></div>' +
        '<div class="kpb-penbar" hidden></div>' +
        '<div class="kpb-menu" hidden role="menu"></div>' +
        '<div class="kpb-drawer" aria-hidden="true" tabindex="-1"></div>' +
      '</div>' +
      '<div class="kpb-foot"><span class="kpb-legend"></span><span class="kpb-tip"></span></div>';
    container.appendChild(el);
    var $ = function (s) { return el.querySelector(s); };
    var ui = {
      tools: $('.kpb-tools'), accuse: $('.kpb-accuse'), view: $('.kpb-view'), scroll: $('.kpb-scroll'), sizer: $('.kpb-sizer'), cork: $('.kpb-cork'),
      cards: $('.kpb-cards'), ink: $('.kpb-ink'), strs: $('.kpb-strs'), pins: $('.kpb-pins'), tf: $('.kpb-tf'), band: $('.kpb-band'), pad: $('.kpb-pad'), empty: $('.kpb-empty'),
      banner: $('.kpb-banner'), penbar: $('.kpb-penbar'), menu: $('.kpb-menu'), drawer: $('.kpb-drawer'), legend: $('.kpb-legend'), tip: $('.kpb-tip'), zl: $('.kpb-zl')
    };
    var bandPath = sv('path', { class: 'kpb-pull' }); ui.band.appendChild(bandPath);
    var livePath = null;

    // ---------------------------------------------------------------- cards: what they are
    function cardIds(s) {
      var B = s.board, ids = Object.keys(s.clues).filter(function (id) { return has(story.clues, id); });
      ids.sort(function (a, b) { return s.clues[a].i - s.clues[b].i; });
      ['q', 'note', 'sk'].forEach(function (k) { if (B[k]) ids = ids.concat(Object.keys(B[k])); });
      return ids;
    }
    function kindOf(s, id) {
      var B = s.board;
      if (has(B.q, id)) return 'question';
      if (B.note && has(B.note, id)) return 'note';
      if (B.sk && has(B.sk, id)) return 'sketch';
      var c = story.clues[id];
      return c ? (CLUE_KINDS[c.kind] ? c.kind : 'thing') : null;
    }
    function isClue(kind) { return !!CLUE_KINDS[kind]; }
    function ownerOf(s, id) {
      var B = s.board;
      if (has(B.q, id)) return B.q[id].by;
      if (B.note && has(B.note, id)) return B.note[id].by;
      if (B.sk && has(B.sk, id)) return B.sk[id].by;
      return s.clues[id] ? s.clues[id].by : me;
    }
    function titleOf(s, id) {
      var B = s.board;
      if (has(B.q, id)) return B.q[id].text || 'A question';
      if (B.note && has(B.note, id)) return B.note[id].text || 'A note';
      if (B.sk && has(B.sk, id)) return B.sk[id].sk.title || 'A sketch';
      return story.clues[id] ? story.clues[id].title : id;
    }
    function short(t, n) { t = String(t).replace(/\s+/g, ' '); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
    function npcOf(id) { var c = story.clues[id]; return c && c.npc && story.npcs[c.npc] ? c.npc : null; }
    // a person: painted when large (a photograph pinned up); when small, graphic or photo as the
    // player chose for faces; else the drawing
    function portrait(npcId, size, mood) {
      var photo = size >= 96 || (host.faces && host.faces() === 'photo');
      var k = I && npcId && story.npcs[npcId] && I.pick(photo ? [I.person(set, npcId), I.avatar(set, npcId)] : [I.avatar(set, npcId), I.person(set, npcId)]), big = size >= 96;
      var drawn = function () {
        if (!A) return '';
        var n = story.npcs[npcId], pid = (n && n.art) || npcId;
        if (!pid || (A.hasPortrait && !A.hasPortrait(pid, set))) pid = 'stranger';
        return A.portrait(pid, { size: size, set: set, mood: mood });
      };
      return (k && I.tag(k, size, big && k === I.person(set, npcId) ? 'kp-img-photo' : 'kp-img-face', drawn)) || drawn();
    }
    // a clue's icon: the painted thing it is the art of, else the drawing
    function itemArt(key, size) {
      var tf = I && key && (story.items[key] ? key : Object.keys(story.items).filter(function (k) { return story.items[k].art === key; })[0]);
      var drawn = function () { return key && A && (!A.hasItem || A.hasItem(key, set)) ? A.item(key, { size: size, set: set }) : ''; };
      return (tf && I.tag(I.thing(set, tf), size, 'kp-img-thing', drawn)) || drawn();
    }
    function posOf(s, id) { var p = s.board.pos[id]; return p ? [clamp(p[0], 0, 4000), clamp(p[1], 0, 4000)] : [24, 24]; }

    var XMARK = '<svg class="kpb-xmark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M7 7L93 93M93 7L7 93"/></svg>';
    var MORE = '<button type="button" class="kpb-more" tabindex="-1" aria-label="More">' + own('more', 16) + '</button>';
    function cardInner(s, id, kind) {
      var B = s.board, c = story.clues[id], ic;
      switch (kind) {
        case 'person': {
          var npc = story.npcs[c.npc] || {}, ab = npc.about || {};
          return '<div class="kpb-photo">' + portrait(c.npc, 120) + '</div><div class="kpb-cap"><b>' + esc(c.title) + '</b><span>' + esc(cap(ab.role || npc.title || 'Person')) + '</span></div>' + XMARK + MORE;
        }
        case 'thing': case 'lie':
          ic = itemArt(c.icon, 40) || icon(kind === 'lie' ? 'exclaim' : 'eye', 26);
          return '<div class="kpb-ic">' + ic + '</div><div class="kpb-tx"><span class="kpb-k">' + (kind === 'lie' ? icon('exclaim', 11) : '') + esc(KIND[kind]) + '</span><b>' + esc(c.title) + '</b></div>' + XMARK + MORE;
        case 'word': case 'time':
          return '<div class="kpb-tx"><span class="kpb-k">' + icon(kind === 'time' ? 'clock' : 'text', 11) + esc(KIND[kind]) + '</span><b>' + esc(c.title) + '</b></div>' + XMARK + MORE;
        case 'question': {
          var q = B.q[id];
          return '<div class="kpb-qh"><span class="kpb-k">' + icon('question', 11) + 'Question</span></div><div class="kpb-txt">' + esc(q.text) + '</div>' +
            '<div class="kpb-ans' + (q.a ? '' : ' is-empty') + '">' + (q.a ? '<span class="kpb-k">Answer</span>' + esc(q.a) : '+ Answer') + '</div>' + XMARK + MORE;
        }
        case 'note': return '<div class="kpb-txt">' + esc(B.note[id].text) + '</div>' + XMARK + MORE;
        case 'sketch': return '<div class="kpb-skwrap"></div><div class="kpb-skcap">' + esc(B.sk[id].sk.title || 'Sketch') + '</div>' + XMARK + MORE;
      }
      return '';
    }
    function contentSig(s, id, kind) {
      var B = s.board;
      if (kind === 'question') return kind + '\u0001' + B.q[id].text + '\u0001' + (B.q[id].a || '');
      if (kind === 'note') return kind + '\u0001' + B.note[id].text;
      if (kind === 'sketch') return kind + '\u0001' + ((B.wh && B.wh[id] && B.wh[id].join('x')) || (B.sz && B.sz[id]) || 'M');
      return kind;
    }

    // A sketch, aw × ah px: its paper letterboxed to the sketch's shape, the
    // base picture as an <img>, strokes and words as SVG built from values the
    // engine checked.
    function sketchView(sk, by, aw, ah) {
      var k = Math.min(aw / sk.w, ah / sk.h), cw = sk.w * k, ch = sk.h * k;
      var wrap = h('div', 'kpb-skv');
      wrap.style.width = aw + 'px'; wrap.style.height = ah + 'px';
      var cv = wrap.appendChild(h('div', 'kpb-skc'));
      cv.style.left = (aw - cw) / 2 + 'px'; cv.style.top = (ah - ch) / 2 + 'px'; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
      if (hexOk(sk.bg)) cv.style.background = sk.bg;
      if (sk.base) {
        var src = call(host.baseSvg, sk.base, by);
        if (typeof src === 'string' && src) {
          // As keepers-tools.js sketchSvg draws it: the picture on white, filling the
          // canvas (contain), flipped and then turned about the center, then filtered.
          var img = new Image(), tf = sk.tf || {};
          img.alt = ''; img.draggable = false; img.decoding = 'async'; img.className = 'kpb-skb';
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
          img.style.left = '0'; img.style.top = '0'; img.style.width = cw + 'px'; img.style.height = ch + 'px';
          img.style.transform = 'rotate(' + (+tf.rot || 0) + 'deg) scale(' + (tf.fx ? -1 : 1) + ',' + (tf.fy ? -1 : 1) + ')';
          var f = (tf.lift ? 'brightness(14) ' : '') + (tf.hi ? 'contrast(16) ' : '') + (tf.gray ? 'grayscale(1) ' : '') + (tf.inv ? 'invert(1)' : '');
          if (f) img.style.filter = f;
          cv.appendChild(img);
        }
      }
      var o = sv('svg', { viewBox: '0 0 ' + sk.w + ' ' + sk.h, class: 'kpb-sko', 'aria-hidden': 'true' });
      (sk.strokes || []).forEach(function (st) {
        if (!hexOk(st.c) || typeof st.d !== 'string' || !/^M[MLQCZ0-9 ,.\-]*$/.test(st.d)) return;
        o.appendChild(sv('path', { d: st.d, stroke: st.c, 'stroke-width': +st.w || 3, 'stroke-opacity': +st.o || 1, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      });
      (sk.texts || []).forEach(function (t) {
        var e = sv('text', { x: +t.x || 0, y: +t.y || 0, 'font-size': +t.s || 16, fill: hexOk(t.c) ? t.c : '#1b2522' });
        e.textContent = String(t.t || '');
        o.appendChild(e);
      });
      cv.appendChild(o);
      return wrap;
    }

    // ---------------------------------------------------------------- update
    function update() {
      if (V.dead) return;
      var s = S();
      if (!s || !s.board) return;
      var B = s.board;
      if (V.pending) { var pd = V.pending; V.pending = null; if (pd.parentNode) pd.remove(); }
      chrome(s);
      // cards
      var ids = cardIds(s), seen = {}, lay = false, toFit = [];
      if (view.seen == null) { view.seen = {}; ids.forEach(function (id) { view.seen[id] = partnerT(s, id); }); }
      if (view.sseen == null) { view.sseen = {}; (B.strings || []).forEach(function (x) { view.sseen[x.id] = 1; }); }
      ids.forEach(function (id) {
        seen[id] = 1;
        var kind = kindOf(s, id), c = V.cards[id];
        if (!c) { c = V.cards[id] = newCard(id); lay = true; }
        var sig = contentSig(s, id, kind), sk = kind === 'sketch' ? B.sk[id].sk : null, wh = B.wh && B.wh[id];
        var sz = (B.sz && B.sz[id]) || 'M', p = posOf(s, id), bx = boxOf(kind, sz, sk, wh), f = fontOf(kind, sz, sk, wh);
        var dragging = V.drag && V.drag.id === id, sizing = V.rs && V.rs.id === id;
        var l = p[0] + ',' + p[1] + ',' + bx[0] + ',' + bx[1] + ',' + f + ',' + ((B.z && B.z[id]) || 0);
        if (c.l !== l && !dragging && !sizing) {
          c.x = p[0]; c.y = p[1]; c.w = bx[0]; c.h = bx[1]; c.f = f; c.zz = (B.z && B.z[id]) || 0; c.l = l;
          styleCard(c);
          lay = true;
        }
        if (c.sig !== sig && !(V.edit && V.edit.id === id) && !sizing) { renderCard(s, c, id, kind); c.sig = sig; lay = true; }
        if (kind === 'note' || kind === 'question') {
          c.want = sig + '\u0002' + c.w + 'x' + c.h + 'x' + c.f;
          if ((c.fsig !== c.want || c.unfit) && !(V.edit && V.edit.id === id) && !sizing) toFit.push(c);
        }
        var cls = 'kpb-card is-' + kind + (!wh && sz !== 'M' ? ' is-' + sz : '') + (B.x && B.x[id] ? ' is-x' : '') + (c.hl || '') + (V.edit && V.edit.id === id ? ' is-edit' : '') +
          (V.tie && V.tie.from === id ? ' is-from' : '') + (dragging ? ' is-drag' : '') + (V.menu && V.menu.id === id ? ' is-menu' : '') + (V.drawer === id ? ' is-open' : '') +
          (V.tf && V.tf.id === id ? ' is-tf' : '') + (sizing ? ' is-rs' : '') + (V.shown && V.shown.id === id ? ' is-shown' : '');
        if (c.el.className !== cls) c.el.className = cls;
        var pc = 'kpb-pin is-' + ownerOf(s, id);
        if (c.pinCls !== pc) { c.pinCls = pc; c.pin.className = pc + (c.covered ? ' is-under' : ''); }
        c.kind = kind;
      });
      toFit.forEach(fitText);
      Object.keys(V.cards).forEach(function (id) {
        if (seen[id]) return;
        var c = V.cards[id];
        c.el.remove(); c.pin.remove(); delete V.cards[id]; lay = true;
        if (V.rs && V.rs.id === id) { if (V.rs.raf) cancelAnimationFrame(V.rs.raf); V.rs = null; edge(); gesture(false); el.classList.remove('is-resizing'); }
        if (V.tf && V.tf.id === id) setTf(null);
        if (V.drawer === id) closeDrawer();
        if (V.menu && V.menu.id === id) closeMenu();
        if (V.tie && V.tie.from === id) setTie(null);
        if (V.edit && V.edit.id === id) { V.edit = null; }
      });
      if (lay || ids.join('\u0001') !== V.csig) { V.csig = ids.join('\u0001'); layout(s, ids); }
      strings(s, lay);
      ink(s);
      ui.empty.hidden = ids.length > 0;
      highlights(s);
      if (V.drawer) drawer(s, false);
      if (V.menu) placeMenu();
      if (V.pen) penbar();
      if (V.tf) placeTf();
    }

    function newCard(id) {
      var c = { id: id, el: h('div', 'kpb-card'), pin: h('span', 'kpb-pin'), sig: '', l: '', x: 0, y: 0, w: 0, h: 0, f: 1, zz: 0, hl: '', fsig: '', want: '', unfit: false };
      c.el.setAttribute('data-id', id); c.el.tabIndex = 0; c.el.setAttribute('role', 'button');
      c.pin.setAttribute('data-id', id); c.pin.title = 'Drag to another card to tie a string';
      var t = hash(id);
      c.el.style.setProperty('--kpb-tilt', (((t % 15) - 7) / 7 * 0.9).toFixed(2) + 'deg');
      ui.cards.appendChild(c.el); ui.pins.appendChild(c.pin);
      return c;
    }
    function renderCard(s, c, id, kind) {
      c.el.innerHTML = cardInner(s, id, kind);
      c.el.setAttribute('aria-label', KIND[kind] + ': ' + short(titleOf(s, id), 80));
      if (kind === 'sketch') drawSketch(s, c, id);
    }
    // a sketch is drawn to its card's size (c.w × c.h, type size c.f)
    function drawSketch(s, c, id) {
      var k = s.board.sk[id], w = c.el.querySelector('.kpb-skwrap');
      if (!k || !w) return;
      w.textContent = '';
      w.appendChild(sketchView(k.sk, k.by, c.w - 12 * c.f, c.h - 30 * c.f));
    }
    function styleCard(c) {
      var st = c.el.style;
      st.left = c.x + 'px'; st.top = c.y + 'px'; st.width = c.w + 'px'; st.height = c.h + 'px';
      st.fontSize = (12 * c.f) + 'px';
      st.setProperty('--kpb-f', (12 * c.f * 1.08 / 16).toFixed(3));
    }
    // The words on a note or a question get smaller until they fit the card
    // (down to FIT_MIN px; past that they fade out at the bottom). Measured on
    // the page, so a board that isn't showing waits until it is.
    function fitText(c) {
      var t = c.el.querySelector('.kpb-txt');
      if (!t || t.classList.contains('is-editing')) return;
      if (!c.el.clientHeight) { c.unfit = true; return; }
      c.unfit = false; c.fsig = c.want;
      var k0 = Math.min(1, FIT_MIN / (12 * c.f * (c.kind === 'question' ? 1.04 : 1.12)));
      var over = function () { return t.scrollHeight > t.clientHeight + 1 || c.el.scrollHeight > c.el.clientHeight + 1; };
      var set = function (k) { c.el.style.setProperty('--kpb-fit', k.toFixed(3)); };
      t.classList.remove('is-clip');
      set(1);
      if (!over()) { c.el.style.removeProperty('--kpb-fit'); return; }
      set(k0);
      if (over()) { t.classList.add('is-clip'); return; }
      var lo = k0, hi = 1;
      for (var i = 0; i < 7; i++) { var m = (lo + hi) / 2; set(m); if (over()) hi = m; else lo = m; }
      set(lo);
    }
    function refit(all) {
      for (var id in V.cards) {
        var c = V.cards[id];
        if ((all || c.unfit) && (c.kind === 'note' || c.kind === 'question') && !(V.edit && V.edit.id === id) && !(V.rs && V.rs.id === id)) fitText(c);
      }
    }

    // z-order, pins, the board's size
    function layout(s, ids) {
      var base = {};
      ids.forEach(function (id, i) { base[id] = i; });
      V.order = ids.slice().sort(function (a, b) { return (V.cards[a].zz - V.cards[b].zz) || (base[a] - base[b]); });
      var mx = 0, my = 0;
      V.order.forEach(function (id, r) {
        var c = V.cards[id];
        c.rank = r;
        c.el.style.zIndex = r + 1;
        mx = Math.max(mx, c.x + c.w); my = Math.max(my, c.y + c.h);
      });
      V.order.forEach(function (id) { placePin(V.cards[id]); });
      coverPins();
      size(mx, my);
    }
    function placePin(c) { var p = [c.x + c.w / 2, c.y + 1]; c.px = p; c.pin.style.left = p[0] + 'px'; c.pin.style.top = p[1] + 'px'; }
    function coverPins() {
      V.order.forEach(function (id, r) {
        var c = V.cards[id], under = false;
        for (var j = r + 1; j < V.order.length && !under; j++) {
          var o = V.cards[V.order[j]];
          if (c.px[0] > o.x && c.px[0] < o.x + o.w && c.px[1] > o.y + 2 && c.px[1] < o.y + o.h) under = true;
        }
        if (under !== !!c.covered) { c.covered = under; c.pin.classList.toggle('is-under', under); }
      });
    }
    function size(mx, my) {
      var vw = ui.scroll.clientWidth / V.z, vh = ui.scroll.clientHeight / V.z;
      var W = Math.max(V.W, mx + 480, vw), H = Math.max(V.H, my + 480, vh);
      if (W === V.W && H === V.H) return;
      V.W = W; V.H = H;
      ui.cork.style.width = W + 'px'; ui.cork.style.height = H + 'px';
      ui.sizer.style.width = Math.ceil(W * V.z) + 'px'; ui.sizer.style.height = Math.ceil(H * V.z) + 'px';
      ui.ink.setAttribute('width', W); ui.ink.setAttribute('height', H);
      ui.strs.setAttribute('width', W); ui.strs.setAttribute('height', H);
      ui.band.setAttribute('width', W); ui.band.setAttribute('height', H);
    }

    // ---------------------------------------------------------------- strings
    function strings(s, lay) {
      var B = s.board, list = B.strings || [];
      var sig = list.map(function (x) { return x.id; }).join(',');
      if (!lay && sig === V.ssig) return;
      V.ssig = sig;
      var keep = {};
      list.forEach(function (x) {
        var a = V.cards[x.a], b = V.cards[x.b];
        if (!a || !b) return;
        keep[x.id] = 1;
        var g = V.strs[x.id];
        if (!g) {
          g = V.strs[x.id] = { g: sv('g', { class: 'kpb-s is-' + cls(x.by), 'data-sid': x.id }), a: x.a, b: x.b, by: x.by };
          g.hit = g.g.appendChild(sv('path', { class: 'kpb-str-hit', 'data-sid': x.id }));
          g.vis = g.g.appendChild(sv('path', { class: 'kpb-str' }));
          ui.strs.appendChild(g.g);
          if (theirs(x.by) && !view.sseen[x.id]) g.g.classList.add('is-new');
        }
        drawStr(g);
      });
      Object.keys(V.strs).forEach(function (sid) { if (!keep[sid]) { V.strs[sid].g.remove(); delete V.strs[sid]; } });
    }
    function drawStr(g) {
      var a = V.cards[g.a], b = V.cards[g.b];
      if (!a || !b) return;
      var p = sag(a.px, b.px), cut = Math.min(0.42, 18 / Math.max(1, p[3]));
      g.vis.setAttribute('d', qd(p));
      g.hit.setAttribute('d', qd(qpart(p, cut, 1 - cut)));
    }
    function stringsOf(id) { var out = []; for (var sid in V.strs) if (V.strs[sid].a === id || V.strs[sid].b === id) out.push(V.strs[sid]); return out; }

    // ---------------------------------------------------------------- ink
    function ink(s) {
      var list = s.board.ink || [], sig = list.map(function (k) { return k.id; }).join(',');
      if (sig === V.isig) return;
      V.isig = sig;
      var keep = {};
      list.forEach(function (k) {
        keep[k.id] = 1;
        if (V.ink[k.id]) return;
        if (!hexOk(k.c) || typeof k.d !== 'string' || !/^M[MLQCZ0-9 ,.\-]*$/.test(k.d)) return;
        var g = sv('g', { 'data-id': k.id });
        g.appendChild(sv('path', { d: k.d, stroke: k.c, 'stroke-width': +k.w || 3, 'stroke-opacity': +k.o || 1, class: 'kpb-ink-p' }));
        if (k.by === me) g.appendChild(sv('path', { d: k.d, class: 'kpb-ink-hit', 'data-id': k.id, 'stroke-width': Math.max(18, (+k.w || 3) + 12) }));
        ui.ink.insertBefore(g, livePath && livePath.parentNode === ui.ink ? livePath : null);
        V.ink[k.id] = g;
      });
      Object.keys(V.ink).forEach(function (id) { if (!keep[id]) { V.ink[id].remove(); delete V.ink[id]; } });
    }

    // ---------------------------------------------------------------- toolbar, legend, accusation
    function chrome(s) {
      var col = colors(), nm = names(), ca = hexOk(col.A) ? col.A : '#2a9d8f', cb = hexOk(col.B) ? col.B : '#e05d5d';
      var duo = !!(s && s.p && s.p[them] && s.p[them].joined);
      var all = MANY ? LN.filter(function (x) { return s && s.p && s.p[x] && s.p[x].joined; }) : [];
      var sig = [ca, cb, MANY ? all.map(function (x) { return x + nm[x]; }).join() : nm.A, nm.B, V.tie ? 1 : 0, V.pen ? 1 : 0, touchUI, duo].join('\u0001');
      if (sig !== V.asig) {
        V.asig = sig;
        el.style.setProperty('--kpb-cA', ca); el.style.setProperty('--kpb-cB', cb);
        el.style.setProperty('--kpb-me', me === 'A' ? ca : cb); el.style.setProperty('--kpb-them', me === 'A' ? cb : ca);
        if (MANY) {
          LN.forEach(function (x) { if (hexOk(col[x])) el.style.setProperty('--kpb-c' + x, col[x]); });
          el.style.setProperty('--kpb-me', 'var(--kpb-c' + me + ')'); el.style.setProperty('--kpb-them', 'var(--kp-accent)');
        }
        ui.legend.innerHTML = MANY ? all.map(function (x) { return '<i class="is-' + x + '"></i>' + esc(nm[x] || '') + '<span>' + (x === me ? ' (you)' : '') + '</span>'; }).join('') : '<i class="is-' + me + '"></i>' + esc(nm[me] || '') + ' <span>(you)</span>' + (duo ? '<i class="is-' + them + '"></i>' + esc(nm[them] || '') : '');
        ui.tip.textContent = V.pen ? 'Draw on the board. Two fingers scroll.' : V.tie ? 'Tap the card to tie the string to.' :
          touchUI ? 'Drag a pin onto a card to tie a string · hold a card to move it, resize it or for more · pinch to zoom' : 'Drag a pin onto a card to tie a string · right-click a card for more · hold one to resize it';
      }
      var acc = !!call(host.canAccuse);
      if (acc !== V.acc) {
        V.acc = acc;
        ui.accuse.hidden = !acc;
        ui.accuse.innerHTML = acc ? '<button type="button" class="kp-btn is-commit" data-b="accuse">' + String((host.story.ui && host.story.ui.accuseButton) || 'Make your accusation').replace(/[<&]/g, '') + '</button>' : '';
      }
    }

    // ---------------------------------------------------------------- the partner's changes
    function partnerT(s, id) {
      var B = s.board, t = 0;
      if (B.ed && B.ed[id] && theirs(B.ed[id][0])) t = +B.ed[id][1] || 0;
      if (s.clues[id] && theirs(s.clues[id].by)) t = Math.max(t, +s.clues[id].t || 0);
      return t;
    }
    function shown() { return el.isConnected && el.offsetWidth > 0 && (typeof document.visibilityState !== 'string' || document.visibilityState !== 'hidden'); }
    function highlights(s) {
      s = s || S();
      var vis = shown(), sl = ui.scroll.scrollLeft / V.z, st = ui.scroll.scrollTop / V.z, vw = ui.scroll.clientWidth / V.z, vh = ui.scroll.clientHeight / V.z;
      for (var id in V.cards) {
        var c = V.cards[id], t = partnerT(s, id), want = '';
        if (t > (view.seen[id] || 0)) {
          if (vis && c.x < sl + vw && c.x + c.w > sl && c.y < st + vh && c.y + c.h > st) { view.seen[id] = t; want = ' is-hl-out'; ringOff(id); }
          else want = ' is-hl';
        } else if (c.hl === ' is-hl-out') want = c.hl;
        if (want !== c.hl) { c.el.classList.remove('is-hl', 'is-hl-out'); if (want) c.el.classList.add(want.slice(1)); c.hl = want; }
      }
      if (vis) for (var sid in V.strs) if (!view.sseen[sid]) {
        view.sseen[sid] = 1;
        (function (g) { later(function () { g.g.classList.remove('is-new'); }, 4200); })(V.strs[sid]);
      }
    }
    function ringOff(id) { later(function () { var c = V.cards[id]; if (c && c.hl === ' is-hl-out') { c.hl = ''; c.el.classList.remove('is-hl-out'); } }, 4200); }

    // ---------------------------------------------------------------- zoom and scroll
    function setZoom(z, cx, cy) {
      z = clamp(Math.round(z * 100) / 100, ZMIN, ZMAX);
      var sc = ui.scroll, z0 = V.z;
      if (cx == null) { cx = sc.clientWidth / 2; cy = sc.clientHeight / 2; }
      var bx = (sc.scrollLeft + cx) / z0, by = (sc.scrollTop + cy) / z0;
      V.z = view.z = z;
      ui.cork.style.transform = 'scale(' + z + ')';
      ui.sizer.style.width = Math.ceil(V.W * z) + 'px'; ui.sizer.style.height = Math.ceil(V.H * z) + 'px';
      ui.zl.textContent = Math.round(z * 100) + '%';
      el.style.setProperty('--kpb-z', z);
      el.style.setProperty('--kpb-iz', (1 / z).toFixed(4));
      var mx = 0, my = 0;
      for (var id in V.cards) { mx = Math.max(mx, V.cards[id].x + V.cards[id].w); my = Math.max(my, V.cards[id].y + V.cards[id].h); }
      size(mx, my);
      sc.scrollLeft = Math.max(0, bx * z - cx); sc.scrollTop = Math.max(0, by * z - cy);
      if (V.menu) closeMenu();
    }
    function toBoard(cx, cy) { var r = ui.cork.getBoundingClientRect(); return [(cx - r.left) / V.z, (cy - r.top) / V.z]; }
    function cardAt(bx, by, skip) {
      for (var i = V.order.length - 1; i >= 0; i--) {
        var id = V.order[i], c = V.cards[id];
        if (id !== skip && bx >= c.x && bx <= c.x + c.w && by >= c.y && by <= c.y + c.h) return id;
      }
      return null;
    }
    function center() { var sc = ui.scroll; return [(sc.scrollLeft + sc.clientWidth / 2) / V.z, (sc.scrollTop + sc.clientHeight * 0.4) / V.z]; }
    function reveal(id, flash) {
      var c = V.cards[id]; if (!c) return;
      var sc = ui.scroll, x = (c.x + c.w / 2) * V.z, y = (c.y + c.h / 2) * V.z, cw = sc.clientWidth, ch = sc.clientHeight;
      if (V.drawer && !V.narrow) cw -= ui.drawer.offsetWidth;
      if (V.drawer && V.narrow) ch -= ui.drawer.offsetHeight;
      if (x < sc.scrollLeft + 30 || x > sc.scrollLeft + cw - 30) sc.scrollLeft = Math.max(0, x - cw / 2);
      if (y < sc.scrollTop + 30 || y > sc.scrollTop + ch - 30) sc.scrollTop = Math.max(0, y - ch / 2);
      if (flash) { c.el.classList.remove('is-flash'); void c.el.offsetWidth; c.el.classList.add('is-flash'); later(function () { c.el.classList.remove('is-flash'); }, 1300); }
    }
    // Somebody shows you a card: it comes to the middle, large enough to read, and is lit up while the others step back.
    // (false: it isn't here. A board that has no size yet does it as soon as it has one.)
    function show(id) {
      var c = V.cards[id], sc = ui.scroll;
      if (!c) return false;
      if (!V.restored) { V.want = id; return true; }
      V.want = null;
      if (V.edit) endEdit(true);
      closeMenu(); closeDrawer(); setTf(null);
      if (V.tie) setTie(null);
      if (V.pen) setPen(false);
      var z = clamp(Math.min(1, (sc.clientWidth - 40) / c.w, (sc.clientHeight - 40) / c.h), ZMIN, ZMAX);
      if (V.z < Math.min(z, 0.9)) setZoom(z);
      sc.scrollLeft = Math.max(0, (c.x + c.w / 2) * V.z - sc.clientWidth / 2);
      sc.scrollTop = Math.max(0, (c.y + c.h / 2) * V.z - sc.clientHeight / 2);
      unshow();
      V.shown = { id: id, t: setTimeout(unshow, 5200) };
      void c.el.offsetWidth;
      c.el.classList.add('is-shown'); el.classList.add('is-showing');
      return true;
    }
    function unshow() {
      if (!V.shown) return;
      var c = V.cards[V.shown.id];
      clearTimeout(V.shown.t); V.shown = null;
      if (c) c.el.classList.remove('is-shown');
      el.classList.remove('is-showing');
    }
    // in the middle of something: a card isn't brought here over it
    function busy() { return !!(V.edit || V.drag || V.pull || V.rs || V.tf || V.tie || V.pen || V.menu || V.drawer); }
    var scrollRaf = 0;
    ui.scroll.addEventListener('scroll', function () {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(function () {
        scrollRaf = 0;
        if (V.dead) return;
        if (V.restored) { view.sx = ui.scroll.scrollLeft; view.sy = ui.scroll.scrollTop; }
        if (V.menu && Math.abs(ui.scroll.scrollLeft - V.menu.sl) + Math.abs(ui.scroll.scrollTop - V.menu.st) > 24) {
          var g = V.menu.sid && V.strs[V.menu.sid]; if (g) g.g.classList.remove('is-hot');
          closeMenu();
        }
        highlights();
      });
    }, { passive: true });
    function restore() {
      if (V.restored || !ui.scroll.clientWidth) return;
      V.restored = true;
      if (!z0) setZoom(ui.scroll.clientWidth < 520 ? 0.8 : 1, 0, 0);
      ui.scroll.scrollLeft = view.sx; ui.scroll.scrollTop = view.sy;
      if (V.want) show(V.want);
    }

    // ---------------------------------------------------------------- the context menu
    function menuItems(id) {
      var s = S(), kind = kindOf(s, id), B = s.board, items = [], x = B.x && B.x[id], tk = call(host.talkingTo);
      if (kind === 'note' || kind === 'question') items.push(['edit', own('edit', 16), 'Edit']);
      if (kind === 'question') items.push(['ans', own('answer', 16), B.q[id].a ? 'Edit the answer' : 'Answer it']);
      if (isClue(kind) || kind === 'sketch') items.push(['open', own('open', 16), kind === 'person' ? 'About ' + titleOf(s, id) : 'Details']);
      if (isClue(kind) && tk && story.npcs[tk]) items.push(['show', icon('hand', 16), 'Show it to ' + story.npcs[tk].name]);
      if (company(s)) items.push(['look', icon('eye', 16), 'Show ' + company(s)]);
      items.push(['x', own(x ? 'restore' : 'cross', 16), x ? 'Restore' : kind === 'person' ? 'Cross out (ruled out)' : 'Cross out']);
      items.push(['tie', icon('string', 16), 'Tie string from here']);
      items.push(['size']);
      items.push(['top', own('front', 16), 'Bring to front']);
      if (kind === 'note' || kind === 'question' || kind === 'sketch') items.push(['del', icon('trash', 16), 'Remove']);
      return items;
    }
    function openMenu(id, at) {
      closeMenu(); endEdit(true);
      var s = S(); if (!V.cards[id]) return;
      if (V.tf && V.tf.id !== id) setTf(null);
      var sz = sizeOf(s, id);
      V.menu = { id: id, at: at || null, arm: false, sl: ui.scroll.scrollLeft, st: ui.scroll.scrollTop };
      ui.menu.innerHTML = '<div class="kpb-mh"><span class="kp-micro">' + esc(KIND[kindOf(s, id)]) + '</span><b>' + esc(short(titleOf(s, id), 40)) + '</b></div>' + menuItems(id).map(function (it) {
        if (it[0] === 'size') return '<div class="kpb-mi kpb-sizes" role="group" aria-label="Size"><span>Size</span>' + ['S', 'M', 'L'].map(function (k) { return '<button type="button" role="menuitemradio" aria-checked="' + (k === sz) + '" data-m="size" data-v="' + k + '" class="' + (k === sz ? 'is-on' : '') + '">' + k + '</button>'; }).join('') + '</div>';
        return '<button type="button" role="menuitem" class="kpb-mi' + (it[0] === 'del' ? ' is-danger' : '') + '" data-m="' + it[0] + '">' + it[1] + '<span>' + esc(it[2]) + '</span></button>';
      }).join('');
      ui.menu.hidden = false;
      V.cards[id].el.classList.add('is-menu');
      placeMenu();
      sfx('click');
      var f = ui.menu.querySelector('[data-m]'); if (f && !touchUI) f.focus({ preventScroll: true });
    }
    function placeMenu() {
      var m = V.menu, c = m && V.cards[m.id];
      if (!c) return;
      var vr = ui.view.getBoundingClientRect(), mw = ui.menu.offsetWidth, mh = ui.menu.offsetHeight, x, y;
      if (m.at) { x = m.at[0] - vr.left + 4; y = m.at[1] - vr.top + 4; }
      else {
        var r = c.el.getBoundingClientRect();
        var gap = V.tf && V.tf.id === m.id ? 18 : 6;   // clear of the handles
        x = r.left - vr.left; y = r.bottom - vr.top + gap;
        if (y + mh > vr.height - 8 && r.top - vr.top - mh - gap > 8) y = r.top - vr.top - mh - gap;
      }
      ui.menu.style.left = clamp(x, 8, Math.max(8, vr.width - mw - 8)) + 'px';
      ui.menu.style.top = clamp(y, 8, Math.max(8, vr.height - mh - 8)) + 'px';
    }
    function closeMenu() {
      if (!V.menu) return false;
      var c = V.cards[V.menu.id];
      if (c) c.el.classList.remove('is-menu');
      V.menu = null; ui.menu.hidden = true; ui.menu.innerHTML = '';
      return true;
    }
    ui.menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b || !V.menu) return;
      var id = V.menu.id, a = b.getAttribute('data-m'), s = S();
      if (a === 'del' && !V.menu.arm) { V.menu.arm = true; b.classList.add('is-arm'); b.querySelector('span').textContent = 'Tap again to remove'; return; }
      if (a === 'size') { var v = b.getAttribute('data-v'); if (v !== sizeOf(s, id)) { send({ op: 'size', id: id, s: v }); sfx('pin'); } closeMenu(); return; }
      closeMenu();
      act(id, a);
    });
    ui.menu.addEventListener('keydown', function (e) {
      var bs = [].slice.call(ui.menu.querySelectorAll('button')), i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]; if (n) n.focus(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); var id = V.menu && V.menu.id; closeMenu(); if (id && V.cards[id]) V.cards[id].el.focus({ preventScroll: true }); }
    });
    // S, M or L; '' for a card sized with its handles
    function sizeOf(s, id) { var B = s.board; return B.wh && B.wh[id] ? '' : (B.sz && B.sz[id]) || 'M'; }
    function act(id, a) {
      var s = S(), B = s.board, kind = kindOf(s, id);
      if (!kind) return;
      if (a === 'edit') startEdit(id, 'text');
      else if (a === 'ans') startEdit(id, 'ans');
      else if (a === 'open') openDrawer(id);
      else if (a === 'show') { var tk = call(host.talkingTo); if (tk) call(host.onShowClue, id, tk); }
      else if (a === 'look') call(host.onAskLook, id);
      else if (a === 'x') { send({ op: 'x', id: id, on: !(B.x && B.x[id]) }); sfx('pin'); }
      else if (a === 'tie') setTie(id);
      else if (a === 'top') send({ op: 'top', id: id });
      else if (a === 'del') { send({ op: 'del', id: id }); sfx('click'); }
    }

    // ---------------------------------------------------------------- tying strings
    function setTie(id) {
      var prev = V.tie && V.cards[V.tie.from];
      if (prev) prev.el.classList.remove('is-from');
      V.tie = id ? { from: id } : null;
      if (id) {
        if (V.pen) setPen(false);
        setTf(null);
        V.cards[id].el.classList.add('is-from');
        ui.banner.innerHTML = '<span>' + icon('string', 16) + '</span><span class="kpb-bt">Tie <b>' + esc(short(titleOf(S(), id), 28)) + '</b> to… <span class="kpb-muted">tap a card</span></span><button type="button" class="kp-btn is-sm" data-b="untie">Cancel</button>';
        ui.banner.hidden = false;
      } else { ui.banner.hidden = true; ui.banner.innerHTML = ''; }
      V.asig = '';
      chrome(S());
    }
    function tie(a, b) {
      if (!a || !b || a === b) return;
      var dup = (S().board.strings || []).some(function (x) { return x.by === me && ((x.a === a && x.b === b) || (x.a === b && x.b === a)); });
      if (dup) { flashBanner('Those two are already tied.'); return; }
      send({ op: 'str', a: a, b: b });
      sfx('string');
    }
    function flashBanner(text) {
      if (V.tie) return;
      ui.banner.innerHTML = '<span class="kpb-bt">' + esc(text) + '</span>';
      ui.banner.hidden = false;
      later(function () { if (!V.tie) { ui.banner.hidden = true; ui.banner.innerHTML = ''; } }, 1800);
    }
    function stringMenu(sid, at) {
      var g = V.strs[sid], s = S(); if (!g) return;
      closeMenu();
      V.menu = { id: g.a, at: at, sid: sid, sl: ui.scroll.scrollLeft, st: ui.scroll.scrollTop };
      ui.menu.innerHTML = '<div class="kpb-mh"><span class="kp-micro">String · tied by ' + esc(nameOf(g.by)) + '</span><b>' + esc(short(titleOf(s, g.a), 26)) + ' — ' + esc(short(titleOf(s, g.b), 26)) + '</b></div>' +
        '<button type="button" class="kpb-mi" data-s="go-a">' + own('open', 16) + '<span>Go to ' + esc(short(titleOf(s, g.a), 24)) + '</span></button>' +
        '<button type="button" class="kpb-mi" data-s="go-b">' + own('open', 16) + '<span>Go to ' + esc(short(titleOf(s, g.b), 24)) + '</span></button>' +
        '<button type="button" class="kpb-mi is-danger" data-s="untie">' + own('cross', 16) + '<span>Untie it</span></button>';
      ui.menu.hidden = false;
      g.g.classList.add('is-hot');
      placeMenu();
    }
    ui.menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-s]'); if (!b || !V.menu || !V.menu.sid) return;
      var g = V.strs[V.menu.sid], a = b.getAttribute('data-s');
      if (g) g.g.classList.remove('is-hot');
      var sid = V.menu.sid;
      closeMenu();
      if (!g) return;
      if (a === 'untie') { send({ op: 'unstr', sid: sid }); sfx('click'); }
      else reveal(a === 'go-a' ? g.a : g.b, true);
    });

    // ---------------------------------------------------------------- editing on the card
    function startEdit(id, field) {
      endEdit(true); closeMenu(); setTf(null);
      var s = S(), B = s.board, c = V.cards[id], kind = kindOf(s, id);
      if (!c || (kind !== 'note' && kind !== 'question')) return;
      if (field === 'ans' && kind !== 'question') return;
      var cur = field === 'ans' ? (B.q[id].a || '') : kind === 'question' ? B.q[id].text : B.note[id].text;
      var slot = c.el.querySelector(field === 'ans' ? '.kpb-ans' : '.kpb-txt');
      if (!slot) return;
      var ta = h('textarea', 'kpb-ta');
      ta.value = cur; ta.maxLength = kind === 'note' && field === 'text' ? 300 : 200; ta.rows = 2;
      ta.placeholder = field === 'ans' ? 'The answer…' : kind === 'note' ? 'A note…' : 'A question…';
      ta.setAttribute('aria-label', field === 'ans' ? 'Answer' : kind === 'note' ? 'Note' : 'Question');
      slot.textContent = ''; slot.classList.remove('is-empty'); slot.classList.add('is-editing'); slot.appendChild(ta);
      c.el.classList.add('is-edit');
      V.edit = { id: id, field: field, kind: kind, ta: ta, orig: cur, el: c.el };
      wireTa(V.edit);
      ta.focus({ preventScroll: true });
      try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (x) { /* ignore */ }
      reveal(id);
    }
    function draftCard(kind, near) {
      endEdit(true); closeMenu(); setTie(null); setTf(null);
      if (V.pen) setPen(false);
      var k = kind === 'q' ? 'question' : 'note', bx = boxOf(k, 'M'), g = geo(), s = S();
      near = near || center();
      var p = g && g.free ? g.free(s, story, bx[0], bx[1], { near: near }) : [Math.round(near[0] - bx[0] / 2), Math.round(near[1] - bx[1] / 2)];
      var d = h('div', 'kpb-card is-' + k + ' is-draft is-edit');
      d.style.left = p[0] + 'px'; d.style.top = p[1] + 'px'; d.style.width = bx[0] + 'px'; d.style.height = bx[1] + 'px'; d.style.fontSize = '12px'; d.style.zIndex = 99990; d.style.setProperty('--kpb-f', (12 * 1.08 / 16).toFixed(3));
      d.innerHTML = (k === 'question' ? '<div class="kpb-qh"><span class="kpb-k">' + icon('question', 11) + 'Question</span></div>' : '') + '<div class="kpb-txt is-editing"></div>';
      var ta = h('textarea', 'kpb-ta');
      ta.maxLength = k === 'note' ? 300 : 200; ta.rows = 3;
      ta.placeholder = k === 'note' ? 'Write a note…' : 'Who was in the tower at midnight?';
      ta.setAttribute('aria-label', k === 'note' ? 'New note' : 'New question');
      d.querySelector('.kpb-txt').appendChild(ta);
      ui.cards.appendChild(d);
      V.edit = { id: null, draft: true, kind: k, ta: ta, el: d, x: p[0], y: p[1], orig: '' };
      wireTa(V.edit);
      ta.focus({ preventScroll: true });
      var sc = ui.scroll, cy = (p[1] + bx[1] / 2) * V.z, cx = (p[0] + bx[0] / 2) * V.z;
      if (cy < sc.scrollTop || cy > sc.scrollTop + sc.clientHeight || cx < sc.scrollLeft || cx > sc.scrollLeft + sc.clientWidth) { sc.scrollLeft = Math.max(0, cx - sc.clientWidth / 2); sc.scrollTop = Math.max(0, cy - sc.clientHeight * 0.4); }
    }
    function wireTa(E) {
      E.ta.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); endEdit(false); return; }
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); endEdit(true); }
      });
      E.ta.addEventListener('blur', function () { if (V.edit === E) later(function () { if (V.edit === E && document.activeElement !== E.ta) endEdit(true); }, 0); });
      E.ta.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    }
    function endEdit(commit) {
      var E = V.edit;
      if (!E) return false;
      V.edit = null;
      var v = E.ta.value.replace(/\s+$/, '').replace(/^\s+/, '');
      if (E.draft) {
        if (commit && v) {
          E.ta.readOnly = true; E.el.classList.add('is-pending');
          V.pending = E.el;
          E.ta.blur();
          send({ op: E.kind === 'question' ? 'q' : 'note', x: E.x, y: E.y, text: v });
          sfx('pin');
          later(function () { if (V.pending === E.el) { V.pending = null; E.el.remove(); } }, 1500);
        } else { E.ta.blur(); E.el.remove(); }
        return true;
      }
      if (commit) {
        if (E.field === 'ans') { if (v !== E.orig) send({ op: 'ans', id: E.id, text: v }); }
        else if (v && v !== E.orig) send({ op: 'edit', id: E.id, text: v });
      }
      var c = V.cards[E.id];
      if (c) { c.sig = ''; c.el.classList.remove('is-edit'); }
      if (document.activeElement === E.ta && c) c.el.focus({ preventScroll: true });
      update();
      return true;
    }

    // ---------------------------------------------------------------- the details drawer
    function openDrawer(id) {
      endEdit(true); closeMenu();
      var prev = V.drawer && V.cards[V.drawer];
      if (prev) prev.el.classList.remove('is-open');
      V.drawer = id; V.dsig = '';
      V.narrow = ui.view.clientWidth < 560;
      ui.drawer.classList.toggle('is-sheet', V.narrow);
      drawer(S(), true);
      if (V.cards[id]) V.cards[id].el.classList.add('is-open');
      ui.drawer.setAttribute('aria-hidden', 'false');
      void ui.drawer.offsetWidth;
      ui.drawer.classList.add('is-in');
      sfx('page');
      if (!V.narrow) reveal(id);
      ui.drawer.focus({ preventScroll: true });
    }
    function closeDrawer() {
      if (!V.drawer) return false;
      var c = V.cards[V.drawer];
      if (c) c.el.classList.remove('is-open');
      V.drawer = null;
      ui.drawer.classList.remove('is-in');
      ui.drawer.setAttribute('aria-hidden', 'true');
      if (ui.drawer.contains(document.activeElement)) { if (c) c.el.focus({ preventScroll: true }); else document.activeElement.blur(); }
      return true;
    }
    // Someone you have spoken with: what they think of you, on a bar from hostile to fond, and what
    // you have learned they like and can't stand, love and can't resist (for gifts and trades)
    function opinionHtml(pf) {
      var LV = ['Hostile', 'Wary', 'Neutral', 'Warm', 'Fond'], at = Math.max(0, Math.min(1, ((+pf.pts || 0) + 75) / 150));
      if (pf.lvl != null) at = Math.max((pf.lvl + 2) / 5 + 0.02, Math.min((pf.lvl + 3) / 5 - 0.02, at));
      // spoken with is enough to read them (the story's own gauge asks a little more)
      var known = pf.lvl != null, word = known ? LV[pf.lvl + 2] : 'Not sure yet';
      var bar = '<div class="kpb-op' + (known ? '' : ' is-unknown') + '" role="img" aria-label="' + esc('Their opinion of you: ' + word) + '">' +
        '<div class="kpb-op-h"><span class="kp-micro">Opinion of you</span><b>' + esc(word) + '</b></div>' +
        '<div class="kpb-op-bar">' + LV.map(function (l, i) { return '<i class="is-' + i + (known && pf.lvl + 2 === i ? ' is-on' : '') + '"></i>'; }).join('') +
        (known ? '<span class="kpb-op-pin" style="left:' + (at * 100).toFixed(1) + '%"></span>' : '') + '</div>' +
        '<div class="kpb-op-ends"><span>Hostile</span><span>Fond</span></div></div>';
      var rows = (pf.rows || []).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
      return bar + (rows ? '<dl class="kpb-dr-about kpb-dr-likes">' + rows + '</dl>' : '');
    }
    function drawer(s, force) {
      var id = V.drawer, B = s.board, kind = kindOf(s, id);
      if (!kind) { closeDrawer(); return; }
      var tk = call(host.talkingTo), links = (B.strings || []).filter(function (x) { return x.a === id || x.b === id; });
      var pf = kind === 'person' && npcOf(id) ? call(host.profile, npcOf(id)) : null;
      var sig = [id, host.faces ? host.faces() : '', B.x && B.x[id], tk, pf ? JSON.stringify(pf) : '', links.map(function (x) { return x.id; }).join(','), company(s), names()[me], names()[them], Object.keys(s.clues).length].join('\u0001');
      if (!force && sig === V.dsig) return;
      V.dsig = sig;
      var body = ui.drawer.querySelector('.kpb-dr-body'), keep = body ? body.scrollTop : 0;
      var c = story.clues[id], x = B.x && B.x[id], who = ownerOf(s, id), html = '', acts = [];
      var head = '<div class="kpb-dr-head"><div><span class="kp-micro">' + esc(KIND[kind]) + (isClue(kind) ? ' · found by ' + esc(nameOf(who)) : ' · pinned by ' + esc(nameOf(who))) + '</span><b>' + esc(titleOf(s, id)) + '</b></div>' +
        '<button type="button" class="kp-ib" data-d="close" aria-label="Close">' + icon('close', 18) + '</button></div>';
      if (kind === 'person') {
        var npcId = npcOf(id), npc = (npcId && story.npcs[npcId]) || {}, ab = npc.about && typeof npc.about === 'object' ? npc.about : null;
        html += '<div class="kpb-dr-hero"><div class="kpb-dr-face">' + portrait(npcId || '', 104) + '</div><div class="kpb-dr-who"><b>' + esc(npc.name || c.title) + '</b>' + (npc.title ? '<span>' + esc(cap(npc.title)) + '</span>' : '') + '</div></div>';
        if (ab) {
          var rows = Object.keys(ab).filter(function (k) { return typeof ab[k] === 'string' || typeof ab[k] === 'number'; }).slice(0, 6);
          if (rows.length) html += '<dl class="kpb-dr-about">' + rows.map(function (k) { return '<div><dt>' + esc(cap(k)) + '</dt><dd>' + esc(ab[k]) + '</dd></div>'; }).join('') + '</dl>';
        }
        if (pf && pf.met) html += opinionHtml(pf);
        if (typeof npc.desc === 'string' && npc.desc) html += '<p class="kpb-dr-desc">' + rich(npc.desc) + '</p>';
        if (c.text) html += '<div class="kp-micro">On your card</div><p>' + rich(c.text) + '</p>';
        var about = Object.keys(s.clues).filter(function (k) { return k !== id && story.clues[k] && story.clues[k].npc === npcId && npcId; });
        if (about.length) html += '<div class="kp-micro">Clues about them</div><ul class="kpb-dr-list">' + about.map(function (k) { return '<li><button type="button" data-go="' + esc(k) + '"><i class="kpb-dot is-' + esc(kindOf(s, k)) + '"></i>' + esc(story.clues[k].title) + '</button></li>'; }).join('') + '</ul>';
      } else if (isClue(kind)) {
        var art = itemArt(c.icon, 56);
        html += '<div class="kpb-dr-hero is-thing">' + (art ? '<div class="kpb-dr-ic">' + art + '</div>' : '') + '<p>' + rich(c.text || '') + '</p></div>';
        var np = npcOf(id), pc = np && Object.keys(s.clues).filter(function (k) { return story.clues[k] && story.clues[k].kind === 'person' && story.clues[k].npc === np; })[0];
        if (np) html += '<div class="kp-micro">About</div><ul class="kpb-dr-list"><li><button type="button"' + (pc ? ' data-go="' + esc(pc) + '"' : ' disabled') + '><span class="kpb-dr-mini">' + portrait(np, 22) + '</span>' + esc(story.npcs[np].name) + '</button></li></ul>';
      } else if (kind === 'sketch') {
        var sk = B.sk[id].sk, wv = Math.max(200, (V.narrow ? ui.view.clientWidth : Math.min(360, ui.view.clientWidth * 0.88)) - 34);
        html += '<div class="kpb-dr-sk"></div>';
      }
      if (x) html += '<p class="kpb-dr-x">' + own('cross', 14) + ' Crossed out by ' + esc(nameOf(x)) + '</p>';
      if (links.length) html += '<div class="kp-micro">Tied to</div><ul class="kpb-dr-list">' + links.map(function (l) {
        var o = l.a === id ? l.b : l.a;
        return '<li><button type="button" data-go="' + esc(o) + '"><i class="kpb-dot is-str is-' + cls(l.by) + '"></i>' + esc(short(titleOf(s, o), 44)) + '</button><button type="button" class="kpb-untie" data-untie="' + esc(l.id) + '" aria-label="Untie">' + own('cross', 14) + '</button></li>';
      }).join('') + '</ul>';
      if (isClue(kind) && tk && story.npcs[tk]) acts.push('<button type="button" class="kp-btn is-sm is-primary" data-d="show">' + icon('hand', 15) + ' Show it to ' + esc(story.npcs[tk].name) + '</button>');
      if (company(s)) acts.push('<button type="button" class="kp-btn is-sm" data-d="look">' + icon('eye', 15) + ' Show ' + esc(company(s)) + '</button>');
      acts.push('<button type="button" class="kp-btn is-sm" data-d="tie">' + icon('string', 15) + ' Tie a string</button>');
      acts.push('<button type="button" class="kp-btn is-sm" data-d="x">' + own(x ? 'restore' : 'cross', 15) + (x ? ' Restore' : ' Cross out') + '</button>');
      if (kind === 'sketch') acts.push('<button type="button" class="kp-btn is-sm is-danger" data-d="del">' + icon('trash', 15) + ' Remove</button>');
      ui.drawer.innerHTML = head + '<div class="kpb-dr-body">' + html + '</div><div class="kpb-dr-acts">' + acts.join('') + '</div>';
      if (kind === 'sketch') ui.drawer.querySelector('.kpb-dr-sk').appendChild(sketchView(sk, B.sk[id].by, wv, Math.min(wv * sk.h / sk.w, 380)));
      ui.drawer.querySelector('.kpb-dr-body').scrollTop = keep;
    }
    ui.drawer.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !V.drawer) return;
      var id = V.drawer, d = b.getAttribute('data-d');
      if (b.hasAttribute('data-go')) { var g = b.getAttribute('data-go'); if (V.narrow) closeDrawer(); reveal(g, true); return; }
      if (b.hasAttribute('data-untie')) { send({ op: 'unstr', sid: b.getAttribute('data-untie') }); sfx('click'); return; }
      if (d === 'close') { closeDrawer(); return; }
      if (d === 'show') { var tk = call(host.talkingTo); if (tk) call(host.onShowClue, id, tk); return; }
      if (d === 'look') { call(host.onAskLook, id); b.disabled = true; b.lastChild.textContent = ' Shown'; return; }
      if (d === 'tie') { if (V.narrow) closeDrawer(); setTie(id); return; }
      if (d === 'x') { send({ op: 'x', id: id, on: !(S().board.x && S().board.x[id]) }); sfx('pin'); return; }
      if (d === 'del') { if (!b.classList.contains('is-arm')) { b.classList.add('is-arm'); b.lastChild.textContent = ' Tap again to remove'; return; } closeDrawer(); send({ op: 'del', id: id }); }
    });

    // ---------------------------------------------------------------- the marker
    function setPen(on) {
      if (on) { endEdit(true); closeMenu(); setTie(null); setTf(null); if (V.narrow) closeDrawer(); }
      V.pen = on ? { c: (V.pen && V.pen.c) || 0, erase: false } : null;
      el.classList.toggle('is-pen', !!on);
      ui.pad.hidden = !on;
      ui.penbar.hidden = !on;
      var b = ui.tools.querySelector('[data-b="pen"]');
      b.classList.toggle('is-on', !!on); b.setAttribute('aria-pressed', String(!!on));
      V.asig = '';
      chrome(S());
      if (on) penbar();
    }
    function penColor(i) { var p = PENS[i]; return p === 'me' ? (colors()[me] || '#2a9d8f') : p === 'hl' ? HL.c : p; }
    function penbar() {
      var P = V.pen; if (!P) return;
      var mine = (S().board.ink || []).some(function (k) { return k.by === me; });
      var sig = [P.c, P.erase, mine, colors()[me]].join(',');
      if (sig === V.psig) return;
      V.psig = sig;
      ui.penbar.innerHTML = PENS.map(function (p, i) {
        return '<button type="button" class="kpb-sw' + (i === P.c && !P.erase ? ' is-on' : '') + (p === 'hl' ? ' is-hl' : '') + '" data-pc="' + i + '" style="--sw:' + penColor(i) + '" aria-label="' + (p === 'hl' ? 'Highlighter' : p === 'me' ? 'Your color' : 'Color ' + p) + '"></button>';
      }).join('') + '<span class="kpb-pdiv"></span>' +
        '<button type="button" class="kp-ib' + (P.erase ? ' is-on' : '') + '" data-pe="1" aria-label="Erase your marks" title="Erase your marks">' + own('eraser', 18) + '</button>' +
        '<button type="button" class="kp-ib" data-pu="1" aria-label="Undo" title="Undo"' + (mine ? '' : ' disabled') + '>' + own('undo', 18) + '</button>' +
        '<button type="button" class="kp-btn is-sm is-primary" data-pd="1">Done</button>';
    }
    ui.penbar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !V.pen) return;
      if (b.hasAttribute('data-pc')) { V.pen.c = +b.getAttribute('data-pc'); V.pen.erase = false; }
      else if (b.hasAttribute('data-pe')) V.pen.erase = !V.pen.erase;
      else if (b.hasAttribute('data-pu')) { var mine = (S().board.ink || []).filter(function (k) { return k.by === me; }); if (mine.length) send({ op: 'unink', id: mine[mine.length - 1].id }); }
      else if (b.hasAttribute('data-pd')) { setPen(false); return; }
      el.classList.toggle('is-erase', !!V.pen.erase);
      V.psig = ''; penbar();
    });
    function padDown(e) {
      if (!V.pen) return;
      e.preventDefault();
      V.ptrs[e.pointerId] = [e.clientX, e.clientY];
      var n = Object.keys(V.ptrs).length;
      try { ui.pad.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
      if (n >= 2) { // two fingers: pinch and scroll instead of drawing
        if (V.draw) { V.draw = null; if (livePath) { livePath.remove(); livePath = null; } }
        V.pan = { two: true };
        pinchStart(two());
        return;
      }
      if (V.pen.erase) { V.draw = { erase: true, pid: e.pointerId, gone: {} }; eraseAt(e); return; }
      var p = toBoard(e.clientX, e.clientY), col = penColor(V.pen.c), hl = PENS[V.pen.c] === 'hl';
      V.draw = { pid: e.pointerId, pts: [p], c: col, w: hl ? HL.w : 3, o: hl ? HL.o : 1 };
      livePath = sv('path', { class: 'kpb-ink-p is-live', stroke: col, 'stroke-width': V.draw.w, 'stroke-opacity': V.draw.o, d: strokeD([p]) });
      ui.ink.appendChild(livePath);
    }
    function two() { var ks = Object.keys(V.ptrs); return [V.ptrs[ks[0]], V.ptrs[ks[1]]]; }
    function padMove(e) {
      if (!V.pen) return;
      if (V.ptrs[e.pointerId]) V.ptrs[e.pointerId] = [e.clientX, e.clientY];
      if (V.pan && V.pan.two) { if (Object.keys(V.ptrs).length >= 2) pinchMove(two()); return; }
      var D = V.draw; if (!D || D.pid !== e.pointerId) return;
      if (D.erase) { eraseAt(e); return; }
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      if (!evs.length) evs = [e];
      evs.forEach(function (ce) {
        var p = toBoard(ce.clientX, ce.clientY), l = D.pts[D.pts.length - 1];
        if (Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) >= 1.2 / V.z) D.pts.push(p);
      });
      if (livePath) livePath.setAttribute('d', strokeD(D.pts));
    }
    function padUp(e) {
      delete V.ptrs[e.pointerId];
      if (V.pan && V.pan.two) {
        var left = Object.keys(V.ptrs).length;
        if (left < 2) pinchEnd();
        if (!left) V.pan = null;
        return;
      }
      var D = V.draw; if (!D || D.pid !== e.pointerId) return;
      V.draw = null;
      if (D.erase) return;
      if (livePath) { var lp = livePath; livePath = null; later(function () { lp.remove(); }, 400); }
      if (e.type === 'pointercancel' || !V.pen) return;
      var eps = 0.9, d, body;
      for (var k = 0; k < 7; k++, eps *= 1.8) {
        d = strokeD(simplify(D.pts, eps));
        body = { type: 'board', op: 'ink', c: D.c, w: D.w, o: D.o, d: d };
        if (utf8Len(JSON.stringify(body)) + 80 <= (geo() || FALLBACK).EV_MAX) break;
        body = null;
      }
      if (body) send(body);
    }
    function eraseAt(e) {
      var D = V.draw, hits = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : [];
      for (var i = 0; i < hits.length; i++) {
        var id = hits[i].getAttribute && hits[i].classList && hits[i].classList.contains('kpb-ink-hit') && hits[i].getAttribute('data-id');
        if (id && !D.gone[id]) { D.gone[id] = 1; send({ op: 'unink', id: id }); }
      }
    }
    ui.pad.addEventListener('pointerdown', padDown);
    ui.pad.addEventListener('pointermove', padMove);
    ui.pad.addEventListener('pointerup', padUp);
    ui.pad.addEventListener('pointercancel', padUp);

    // ---------------------------------------------------------------- pointers on the board
    function onDown(e) {
      if (V.pen || V.dead || V.pinch) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var t = e.target;
      if (t.closest('.kpb-ta') || t.closest('.kpb-more')) return;
      var hd = t.closest('.kpb-h');
      if (hd && V.tf && !V.press && !V.drag && !V.pull && !V.rs) { startResize(e, hd.getAttribute('data-h')); return; }
      if (V.menu && !ui.menu.contains(t)) closeMenu();
      if (V.press || V.drag || V.pull || V.rs) return;
      var pin = t.closest('.kpb-pin');
      if (pin) { if (V.tf && V.tf.id !== pin.getAttribute('data-id')) setTf(null); startPull(e, pin.getAttribute('data-id')); return; }
      var ce = t.closest('.kpb-card'), id = ce && !ce.classList.contains('is-draft') ? ce.getAttribute('data-id') : null;
      if (ce && ce.classList.contains('is-draft')) return;
      var hit = t.closest('.kpb-str-hit'), sid = hit ? hit.getAttribute('data-sid') : null;
      if (sid && !id) { var bp = toBoard(e.clientX, e.clientY); id = cardAt(bp[0], bp[1]); }
      if (V.tf && V.tf.id !== id) setTf(null);
      V.press = { pid: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, id: id, sid: sid, lifted: false, t: Date.now(), timer: 0, ans: !!t.closest('.kpb-ans'),
        pre: !!(id && V.tf && V.tf.id === id) };   // the card with handles moves at once
      if (id && e.pointerType !== 'mouse') {
        // hold: the card lifts, shows its handles, and moves with the finger; let go for the menu
        V.press.timer = later(function () {
          var P = V.press; if (!P || P.pid !== e.pointerId || !V.cards[P.id]) return;
          P.lifted = true;
          V.cards[P.id].el.classList.add('is-lift');
          setTf(P.id);
          if (host.haptic) host.haptic(8);
        }, HOLD_MS);
      } else if (id && e.pointerType === 'mouse') {
        // a mouse held still on a card shows its handles
        V.press.timer = later(function () { var P = V.press; if (P && P.pid === e.pointerId && V.cards[P.id]) { P.held = true; setTf(P.id); } }, HOLD_MS);
      } else if (!id && e.pointerType === 'mouse') {
        V.press.pan = { sl: ui.scroll.scrollLeft, st: ui.scroll.scrollTop };
      } else if (!id && e.pointerType !== 'mouse') {
        V.press.timer = later(function () { var P = V.press; if (P && P.pid === e.pointerId && !P.moved) { P.lifted = true; } }, HOLD_MS + 80);
      }
      gesture(true);
    }
    function onMove(e) {
      if (V.rs && e.pointerId === V.rs.pid) { rsMove(e); return; }
      if (V.pull && e.pointerId === V.pull.pid) { pullMove(e); return; }
      var P = V.press;
      if (V.drag && e.pointerId === V.drag.pid) { dragMove(e); return; }
      if (!P || e.pointerId !== P.pid) return;
      var dx = e.clientX - P.x, dy = e.clientY - P.y, far = Math.abs(dx) + Math.abs(dy);
      if (P.type === 'mouse') {
        if (P.id && far > 4) { startDrag(e); return; }
        if (P.pan && far > 3) { P.moved = true; ui.scroll.scrollLeft = P.pan.sl - dx; ui.scroll.scrollTop = P.pan.st - dy; el.classList.add('is-panning'); }
        return;
      }
      if (!P.lifted && !P.pre && far > 9) { cancelPress(); return; }
      if ((P.lifted || P.pre) && P.id && far > 6) startDrag(e);
    }
    function onUp(e) {
      if (V.rs && e.pointerId === V.rs.pid) { rsEnd(e); return; }
      if (V.pull && e.pointerId === V.pull.pid) { pullEnd(e); return; }
      if (V.drag && e.pointerId === V.drag.pid) { dragEnd(e); return; }
      var P = V.press;
      if (!P || e.pointerId !== P.pid) return;
      cancelPress();
      el.classList.remove('is-panning');
      if (e.type === 'pointercancel' || P.moved) return;
      var at = [e.clientX, e.clientY];
      if (P.lifted) { if (P.id) openMenu(P.id); else boardMenu(at); return; }
      if (P.held) return;
      if (V.tie) { if (P.id && P.id !== V.tie.from) { tie(V.tie.from, P.id); setTie(null); } else if (P.id === V.tie.from) setTie(null); return; }
      if (P.sid && V.strs[P.sid]) { stringMenu(P.sid, at); return; }
      if (P.id) { setTf(null); activate(P.id, P.ans); return; }
      if (V.drawer) closeDrawer();
    }
    function cancelPress() {
      var P = V.press; if (!P) return;
      if (P.timer) { clearTimeout(P.timer); V.timers.splice(V.timers.indexOf(P.timer), 1); }
      if (P.id && V.cards[P.id]) V.cards[P.id].el.classList.remove('is-lift');
      V.press = null;
      if (!V.drag && !V.pull) gesture(false);
    }
    var gOn = false;
    function gesture(on) {
      if (on === gOn) return;
      gOn = on;
      var f = on ? 'addEventListener' : 'removeEventListener';
      root[f]('pointermove', onMove, { passive: false });
      root[f]('pointerup', onUp);
      root[f]('pointercancel', onUp);
    }
    function activate(id, ans) {
      var s = S(), kind = kindOf(s, id);
      if (!kind) return;
      if (kind === 'note') startEdit(id, 'text');
      else if (kind === 'question') startEdit(id, ans ? 'ans' : 'text');
      else openDrawer(id);
    }

    // dragging a card
    function startDrag(e) {
      var P = V.press, c = P && V.cards[P.id];
      if (!c) { cancelPress(); return; }
      if (P.timer) { clearTimeout(P.timer); P.timer = 0; }
      V.press = null;
      closeMenu();
      V.drag = { id: P.id, pid: P.pid, x: P.x, y: P.y, ox: c.x, oy: c.y, c: c, strs: stringsOf(P.id), lx: e.clientX, ly: e.clientY, sl: ui.scroll.scrollLeft, st: ui.scroll.scrollTop };
      c.el.classList.remove('is-lift');
      c.el.classList.add('is-drag');
      c.el.style.zIndex = 99999;
      c.pin.classList.add('is-drag');
      el.classList.add('is-dragging');
      try { ui.scroll.setPointerCapture(P.pid); } catch (x) { /* ignore */ }
      dragMove(e);
    }
    function dragMove(e) {
      var D = V.drag;
      if (e) { D.lx = e.clientX; D.ly = e.clientY; if (e.cancelable) e.preventDefault(); }
      var dx = (D.lx - D.x + ui.scroll.scrollLeft - D.sl) / V.z, dy = (D.ly - D.y + ui.scroll.scrollTop - D.st) / V.z;
      var c = D.c;
      c.x = Math.max(0, Math.round(D.ox + dx)); c.y = Math.max(0, Math.round(D.oy + dy));
      c.el.style.left = c.x + 'px'; c.el.style.top = c.y + 'px';
      placePin(c);
      D.strs.forEach(drawStr);
      if (V.tf && V.tf.id === D.id) placeTf();
      edge(D.lx, D.ly, dragMove);
    }
    function dragEnd(e) {
      var D = V.drag; V.drag = null;
      edge();
      el.classList.remove('is-dragging');
      D.c.el.classList.remove('is-drag'); D.c.pin.classList.remove('is-drag');
      gesture(false);
      if (e.type === 'pointercancel' || (D.c.x === D.ox && D.c.y === D.oy)) { D.c.l = ''; update(); return; }
      D.c.l = '';
      send({ op: 'mv', card: D.id, x: D.c.x, y: D.c.y, top: 1 });
      sfx('pin');
      update();
    }
    // ---------------------------------------------------------------- handles: resizing a card
    // Hold a card (or press a mouse on it and wait) and it shows handles:
    // notes and questions take any shape, other cards scale. The card stays
    // selected until you press somewhere else.
    function setTf(id) {
      var prev = V.tf && V.cards[V.tf.id];
      if (prev) prev.el.classList.remove('is-tf');
      V.tf = id && V.cards[id] ? { id: id } : null;
      if (V.tf) V.cards[id].el.classList.add('is-tf');
      placeTf();
    }
    function placeTf() {
      var c = V.tf && V.cards[V.tf.id];
      if (!c) { ui.tf.hidden = true; return; }
      var st = ui.tf.style, cls = 'kpb-tf' + (isFree(c.kind) ? ' is-free' : '');
      if (ui.tf.className !== cls) ui.tf.className = cls;
      st.left = c.x + 'px'; st.top = c.y + 'px'; st.width = c.w + 'px'; st.height = c.h + 'px';
      ui.tf.hidden = false;
    }
    function startResize(e, hd) {
      var id = V.tf.id, c = V.cards[id], s = S(), kind = kindOf(s, id);
      if (!c || !kind || !HX.hasOwnProperty(hd)) return;
      if (!isFree(kind) && (!HX[hd] || !HY[hd])) return;   // a card that keeps its shape: corners only
      e.preventDefault();
      closeMenu();
      V.rs = { id: id, pid: e.pointerId, hx: HX[hd], hy: HY[hd], x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, sl: ui.scroll.scrollLeft, st: ui.scroll.scrollTop,
        ox: c.x, oy: c.y, ow: c.w, oh: c.h, c: c, kind: kind, sk: kind === 'sketch' ? s.board.sk[id].sk : null, free: isFree(kind), strs: stringsOf(id), raf: 0 };
      c.el.classList.add('is-rs');
      el.classList.add('is-resizing');
      try { ui.scroll.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
      gesture(true);
    }
    function rsMove(e) {
      var R = V.rs;
      if (e) { R.lx = e.clientX; R.ly = e.clientY; if (e.cancelable) e.preventDefault(); }
      var dx = (R.lx - R.x + ui.scroll.scrollLeft - R.sl) / V.z, dy = (R.ly - R.y + ui.scroll.scrollTop - R.st) / V.z;
      var w = R.ow + R.hx * dx, hh = R.oh + R.hy * dy, wh;
      // a handle on the left or the top stops at the board's edge
      if (R.hx < 0) w = Math.min(w, R.ox + R.ow);
      if (R.hy < 0) hh = Math.min(hh, R.oy + R.oh);
      if (R.free) wh = fitBox(R.kind, R.hx ? w : R.ow, R.hy ? hh : R.oh, R.sk);
      else {
        // the corner slides along the card's diagonal
        var k = (w * R.ow + hh * R.oh) / (R.ow * R.ow + R.oh * R.oh);
        if (R.hx < 0) k = Math.min(k, (R.ox + R.ow) / R.ow);
        if (R.hy < 0) k = Math.min(k, (R.oy + R.oh) / R.oh);
        wh = fitBox(R.kind, R.ow * k, R.oh * k, R.sk);
      }
      if (wh) {
        var c = R.c, nx = Math.max(0, R.hx < 0 ? R.ox + R.ow - wh[0] : R.ox), ny = Math.max(0, R.hy < 0 ? R.oy + R.oh - wh[1] : R.oy);
        if (c.x !== nx || c.y !== ny || c.w !== wh[0] || c.h !== wh[1]) {
          c.x = nx; c.y = ny; c.w = wh[0]; c.h = wh[1]; c.f = fontOf(R.kind, null, R.sk, wh);
          styleCard(c);
          placePin(c);
          R.strs.forEach(drawStr);
          placeTf();
          if (!R.raf) R.raf = requestAnimationFrame(function () {
            R.raf = 0;
            if (V.dead || V.rs !== R) return;
            if (R.kind === 'sketch') drawSketch(S(), c, R.id); else fitText(c);
          });
        }
      }
      edge(R.lx, R.ly, rsMove);
    }
    function rsEnd(e) {
      var R = V.rs; V.rs = null;
      if (R.raf) cancelAnimationFrame(R.raf);
      edge();
      gesture(false);
      el.classList.remove('is-resizing');
      var c = R.c, same = c.x === R.ox && c.y === R.oy && c.w === R.ow && c.h === R.oh;
      c.el.classList.remove('is-rs');
      c.l = ''; c.fsig = '';
      if (R.kind === 'sketch') c.sig = '';
      if (e.type === 'pointercancel' || same) { update(); return; }
      send({ op: 'box', id: R.id, w: c.w, h: c.h, x: c.x, y: c.y, top: 1 });
      sfx('pin');
      update();
    }

    // pulling a string from a pin
    function startPull(e, id) {
      var c = V.cards[id]; if (!c) return;
      e.preventDefault();
      closeMenu();
      V.pull = { id: id, pid: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, over: null };
      try { e.target.releasePointerCapture && e.target.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
      gesture(true);
    }
    function pullMove(e) {
      var U = V.pull;
      if (e) { U.lx = e.clientX; U.ly = e.clientY; if (e.cancelable) e.preventDefault(); }
      if (!U.moved && Math.abs(U.lx - U.x) + Math.abs(U.ly - U.y) < 6) return;
      if (!U.moved) { U.moved = true; el.classList.add('is-pulling'); V.cards[U.id].el.classList.add('is-from'); }
      var c = V.cards[U.id]; if (!c) return;
      var p = toBoard(U.lx, U.ly), over = cardAt(p[0], p[1], U.id);
      if (over !== U.over) {
        if (U.over && V.cards[U.over]) V.cards[U.over].el.classList.remove('is-target');
        U.over = over;
        if (over) V.cards[over].el.classList.add('is-target');
      }
      var end = over ? V.cards[over].px : p;
      bandPath.setAttribute('d', qd(sag(c.px, end)));
      bandPath.setAttribute('class', 'kpb-pull is-' + me + (over ? ' is-over' : ''));
      edge(U.lx, U.ly, pullMove);
    }
    function pullEnd(e) {
      var U = V.pull; V.pull = null;
      edge();
      gesture(false);
      el.classList.remove('is-pulling');
      bandPath.setAttribute('d', '');
      if (U.over && V.cards[U.over]) V.cards[U.over].el.classList.remove('is-target');
      if (V.cards[U.id] && !(V.tie && V.tie.from === U.id)) V.cards[U.id].el.classList.remove('is-from');
      if (e.type === 'pointercancel') return;
      if (!U.moved) { if (V.tie && V.tie.from !== U.id) { tie(V.tie.from, U.id); setTie(null); } else setTie(V.tie && V.tie.from === U.id ? null : U.id); return; }
      if (U.over) tie(U.id, U.over);
    }
    // scroll the board while dragging near its edges
    function edge(cx, cy, fn) {
      if (cx == null) { if (V.auto) { cancelAnimationFrame(V.auto.raf); V.auto = null; } return; }
      var r = ui.scroll.getBoundingClientRect(), m = 34, vx = 0, vy = 0;
      if (cx < r.left + m) vx = -1; else if (cx > r.right - m) vx = 1;
      if (cy < r.top + m) vy = -1; else if (cy > r.bottom - m) vy = 1;
      if (!vx && !vy) { if (V.auto) { cancelAnimationFrame(V.auto.raf); V.auto = null; } return; }
      if (V.auto) { V.auto.vx = vx; V.auto.vy = vy; return; }
      V.auto = { vx: vx, vy: vy, raf: 0 };
      var step = function () {
        if (!V.auto || V.dead) return;
        ui.scroll.scrollLeft += V.auto.vx * 9; ui.scroll.scrollTop += V.auto.vy * 9;
        fn();
        if (V.auto) V.auto.raf = requestAnimationFrame(step);
      };
      V.auto.raf = requestAnimationFrame(step);
    }
    // a long press or right click on empty board: add a card there
    function boardMenu(at) {
      closeMenu();
      var p = toBoard(at[0], at[1]);
      V.menu = { id: null, at: at, board: p, sl: ui.scroll.scrollLeft, st: ui.scroll.scrollTop };
      ui.menu.innerHTML = '<button type="button" class="kpb-mi" data-n="note">' + own('note', 16) + '<span>New note here</span></button>' +
        '<button type="button" class="kpb-mi" data-n="q">' + icon('question', 16) + '<span>New question here</span></button>';
      ui.menu.hidden = false;
      var vr = ui.view.getBoundingClientRect();
      ui.menu.style.left = clamp(at[0] - vr.left + 4, 8, Math.max(8, vr.width - ui.menu.offsetWidth - 8)) + 'px';
      ui.menu.style.top = clamp(at[1] - vr.top + 4, 8, Math.max(8, vr.height - ui.menu.offsetHeight - 8)) + 'px';
    }
    ui.menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-n]'); if (!b || !V.menu || !V.menu.board) return;
      var p = V.menu.board; closeMenu();
      draftCard(b.getAttribute('data-n'), p);
    });

    ui.scroll.addEventListener('pointerdown', onDown);
    ui.scroll.addEventListener('contextmenu', function (e) {
      if (V.pen) { e.preventDefault(); return; }
      if (e.target.closest('.kpb-ta')) return;
      e.preventDefault();
      if (V.press && V.press.type !== 'mouse') return;   // the hold timer handles touch
      var ce = e.target.closest('.kpb-card'), id = ce && !ce.classList.contains('is-draft') ? ce.getAttribute('data-id') : null;
      if (!id) { var bp = toBoard(e.clientX, e.clientY); id = cardAt(bp[0], bp[1]); }
      if (id) openMenu(id, [e.clientX, e.clientY]); else boardMenu([e.clientX, e.clientY]);
    });
    // While a card or a string is being dragged by touch, the board must not scroll.
    var stopTouch = function (e) { if (V.drag || V.pull || V.rs || (V.press && (V.press.lifted || V.press.pre))) { if (e.cancelable) e.preventDefault(); } };
    ui.scroll.addEventListener('touchmove', stopTouch, { passive: false });
    ui.scroll.addEventListener('click', function (e) {
      var m = e.target.closest('.kpb-more');
      if (m) { e.preventDefault(); var ce = m.closest('.kpb-card'); if (ce) openMenu(ce.getAttribute('data-id')); }
    });
    ui.scroll.addEventListener('pointerover', function (e) {
      var ce = e.target.closest && e.target.closest('.kpb-card'); if (!ce || e.pointerType !== 'mouse') return;
      stringsOf(ce.getAttribute('data-id')).forEach(function (g) { g.g.classList.add('is-hot'); });
    });
    ui.scroll.addEventListener('pointerout', function (e) {
      var ce = e.target.closest && e.target.closest('.kpb-card'); if (!ce || (e.relatedTarget && ce.contains(e.relatedTarget))) return;
      stringsOf(ce.getAttribute('data-id')).forEach(function (g) { if (!(V.menu && V.menu.sid === g.g.getAttribute('data-sid'))) g.g.classList.remove('is-hot'); });
    });
    ui.scroll.addEventListener('wheel', function (e) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      var r = ui.scroll.getBoundingClientRect();
      setZoom(V.z * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    // Pinch to zoom: two fingers zoom around the point between them, and the
    // board moves with them. (One finger still scrolls natively; in marker
    // mode the pad's pointers come here through the same pinchStart/Move.)
    function tpts(e) { return [[e.touches[0].clientX, e.touches[0].clientY], [e.touches[1].clientX, e.touches[1].clientY]]; }
    function pinchStart(pts) {
      var r = ui.scroll.getBoundingClientRect(), m = pinchMid(pts, r);
      V.pinch = { z0: V.z, d0: Math.max(12, pinchDist(pts)), bx: (ui.scroll.scrollLeft + m[0]) / V.z, by: (ui.scroll.scrollTop + m[1]) / V.z, pts: pts, raf: 0 };
      if (V.menu) closeMenu();
      el.classList.add('is-pinching');
    }
    function pinchMove(pts) {
      var P = V.pinch; if (!P) return;
      P.pts = pts;
      if (P.raf) return;
      P.raf = requestAnimationFrame(function () {
        P.raf = 0;
        if (V.dead || V.pinch !== P) return;
        var r = ui.scroll.getBoundingClientRect(), m = pinchMid(P.pts, r);
        setZoom(P.z0 * pinchDist(P.pts) / P.d0, m[0], m[1]);
        ui.scroll.scrollLeft = Math.max(0, P.bx * V.z - m[0]);
        ui.scroll.scrollTop = Math.max(0, P.by * V.z - m[1]);
      });
    }
    function pinchEnd() {
      if (!V.pinch) return;
      if (V.pinch.raf) cancelAnimationFrame(V.pinch.raf);
      V.pinch = null;
      el.classList.remove('is-pinching');
    }
    function pinchMid(pts, r) { return [(pts[0][0] + pts[1][0]) / 2 - r.left, (pts[0][1] + pts[1][1]) / 2 - r.top]; }
    function pinchDist(pts) { return Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]); }
    ui.scroll.addEventListener('touchstart', function (e) {
      if (V.pen || V.dead || e.touches.length !== 2 || V.drag || V.pull || V.rs) return;   // a card in hand: a second finger does nothing
      cancelPress();
      pinchStart(tpts(e));
    }, { passive: true });
    ui.scroll.addEventListener('touchmove', function (e) {
      if (!V.pinch || V.pen || e.touches.length < 2) return;
      if (e.cancelable) e.preventDefault();   // no native scroll fighting the pinch
      pinchMove(tpts(e));
    }, { passive: false });
    var touchUp = function (e) { if (V.pinch && !V.pen && e.touches.length < 2) pinchEnd(); };
    ui.scroll.addEventListener('touchend', touchUp);
    ui.scroll.addEventListener('touchcancel', touchUp);
    // Safari: a trackpad pinch arrives as gesture events (on iOS the touch pinch above has it).
    var gz = null;
    ui.scroll.addEventListener('gesturestart', function (e) { e.preventDefault(); gz = V.pinch || V.pen ? null : V.z; });
    ui.scroll.addEventListener('gesturechange', function (e) {
      e.preventDefault();
      if (gz == null || V.pinch) return;
      var r = ui.scroll.getBoundingClientRect();
      setZoom(gz * e.scale, e.clientX - r.left, e.clientY - r.top);
    });
    ui.scroll.addEventListener('gestureend', function (e) { e.preventDefault(); gz = null; });
    ui.scroll.addEventListener('keydown', function (e) {
      var ce = e.target.classList && e.target.classList.contains('kpb-card') ? e.target : null;
      if (!ce || ce.classList.contains('is-draft')) return;
      var id = ce.getAttribute('data-id');
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (V.tie) { if (id !== V.tie.from) tie(V.tie.from, id); setTie(null); } else activate(id); }
      else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); openMenu(id); }
    });
    // the menu closes when you press anywhere else
    var outside = function (e) {
      if (V.menu && !ui.menu.contains(e.target) && !(e.target.closest && e.target.closest('.kpb-more'))) {
        if (ui.scroll.contains(e.target)) return;   // onDown deals with it
        var g = V.menu.sid && V.strs[V.menu.sid]; if (g) g.g.classList.remove('is-hot');
        closeMenu();
      }
    };
    document.addEventListener('pointerdown', outside, true);

    // ---------------------------------------------------------------- toolbar
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-b]'); if (!b || !el.contains(b)) return;
      var a = b.getAttribute('data-b');
      if (a === 'note' || a === 'q') draftCard(a);
      else if (a === 'pen') setPen(!V.pen);
      else if (a === 'zin') setZoom(V.z * 1.2);
      else if (a === 'zout') setZoom(V.z / 1.2);
      else if (a === 'z1') setZoom(1);
      else if (a === 'untie') setTie(null);
      else if (a === 'accuse') call(host.onAccuse);
    });

    // ---------------------------------------------------------------- visibility, size
    var ro = root.ResizeObserver ? new root.ResizeObserver(function () {
      if (V.dead) return;
      restore();
      var n = ui.view.clientWidth < 560;
      if (n !== V.narrow && V.drawer) { V.narrow = n; ui.drawer.classList.toggle('is-sheet', n); }
      V.narrow = n;
      var mx = 0, my = 0;
      for (var id in V.cards) { mx = Math.max(mx, V.cards[id].x + V.cards[id].w); my = Math.max(my, V.cards[id].y + V.cards[id].h); }
      size(mx, my);
      highlights();
      refit(false);
      if (V.menu) placeMenu();
    }) : null;
    if (ro) ro.observe(ui.view);
    // the words were measured in a fallback font: again once the real one is in
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!V.dead) refit(true); }, function () { /* ignore */ });
    var onVis = function () { if (!V.dead) highlights(); };
    document.addEventListener('visibilitychange', onVis);

    function escape() {
      if (V.edit) { endEdit(false); return true; }
      if (V.menu) { var g = V.menu.sid && V.strs[V.menu.sid]; if (g) g.g.classList.remove('is-hot'); closeMenu(); return true; }
      if (V.pull || V.drag || V.rs) return true;
      if (V.tf) { setTf(null); return true; }
      if (V.tie) { setTie(null); return true; }
      if (V.pen) { setPen(false); return true; }
      if (V.drawer) { closeDrawer(); return true; }
      return false;
    }
    function destroy() {
      if (V.dead) return;
      if (V.restored) { view.sx = ui.scroll.scrollLeft; view.sy = ui.scroll.scrollTop; view.z = V.z; }
      V.dead = true;
      V.timers.forEach(clearTimeout); V.timers = [];
      if (V.shown) clearTimeout(V.shown.t);
      if (V.auto) cancelAnimationFrame(V.auto.raf);
      if (V.rs && V.rs.raf) cancelAnimationFrame(V.rs.raf);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      gesture(false);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('visibilitychange', onVis);
      if (ro) ro.disconnect();
      el.remove();
    }

    var z0 = view.z;
    V.z = 1;
    setZoom(z0 || 1, 0, 0);
    update();
    restore();
    return { update: update, destroy: destroy, escape: escape, show: show, busy: busy, el: el };
  }

  root.__KeepersBoard = { mount: mount };
})(typeof window !== 'undefined' ? window : null);
