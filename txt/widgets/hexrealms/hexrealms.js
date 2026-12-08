/* Mossmarch — a compact hex conquest game for Cade.txt (widget id: hexrealms).
 * Everything is original: the map maker, the realms, units, buildings, numbers and look.
 * The rules live in hexrealms-engine.js (DOM-free, node-tested, loaded on open). This file is the UI:
 * - a devicePixelRatio canvas: terrain drawn once per zoom level into 256-px chunks (LRU cached),
 *   fog and borders kept as Path2D in map units (rebuilt only when they change), units and
 *   overlays on top; one rAF loop that runs only while something moves and stops when hidden;
 * - tap to select, a path preview with turn markers, tap again to go; a combat preview before
 *   every attack; Escape / × / tapping empty ground to let go;
 * - CPU turns time-sliced across frames (a few ms each) with brief tweens and a fast-forward;
 * - autosave every turn (and after moves) to Cade.idbStore, three manual slots, hot-seat;
 *   settings and the last setup in a small synced blob.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined' || !window.Cade || !window.Cade.registerWidget) return;
  var Cade = window.Cade;
  Cade.loadCSS('hexrealms.css');
  var ENGINE_URL = Cade.asset ? Cade.asset('hexrealms-engine.js') : 'txt/widgets/hexrealms/hexrealms-engine.js';

  var NAME = 'Mossmarch', PANEL_ID = 'hexrealms-panel';
  var AUTO_KEY = 'cade-hexrealms-auto', SLOT_KEY = 'cade-hexrealms-slot-', META_KEY = 'cade-hexrealms-slots', PREF_KEY = 'cade-hexrealms-prefs';
  var NSLOTS = 3;
  var ZMIN = 9, ZMAX = 64, LEVELS = [12, 17, 23, 31, 42, 56, 64];
  var CS = 256;                                   // terrain chunk size in CSS px
  var SQ3 = Math.sqrt(3), HH = SQ3 / 2;
  var HV = [[0, -1], [HH, -0.5], [HH, 0.5], [0, 1], [-HH, 0.5], [-HH, -0.5]];   // pointy-top corners, radius 1
  var EDGE = [[1, 2], [0, 1], [5, 0], [4, 5], [3, 4], [2, 3]];                  // corners of the edge toward NB direction d
  var SEATS = ['off', 'easy', 'normal', 'hard', 'human'];
  var SEAT_NAME = { off: 'Off', easy: 'Easy', normal: 'Normal', hard: 'Hard', human: 'Human' };
  var SIZE_TIME = { S: 'about 15 minutes', M: 'about 25 minutes', L: 'about 40 minutes' };
  var FOCUS = [['bal', 'Balanced'], ['food', 'Food'], ['prod', 'Production'], ['gold', 'Gold']];
  var E = null, S = null, blob = null, prefs = null;

  // ---------------- small helpers ----------------
  function esc(s) { return Cade.escapeHtml ? Cade.escapeHtml(String(s)) : String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function sget(k) { try { return Cade.store ? Cade.store.get(k) : null; } catch (e) { return null; } }
  function sset(k, v) { try { if (Cade.store) Cade.store.set(k, v); } catch (e) {} }
  function win() { return (S && S.panel && S.panel.ownerDocument.defaultView) || window; }
  function toast(m, ty) { try { if (Cade.showToast) Cade.showToast(m, ty || 'info', 2600); } catch (e) {} }
  function reduced() { try { return win().matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : (b || a + 's')); }
  function ago(t) {
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }
  function colorVar(p) { return 'var(--ws-' + E.COLORS[p].id + '-fg)'; }
  function dot(p) { return '<span class="hr-dot" style="--hr-c:' + colorVar(p) + '"></span>'; }

  // ---------------- settings and last setup (small, synced) ----------------
  var DEF_SET = { anim: 1, confirm: 1, auto: 1 };
  function normPrefs(d) {
    var o = { v: 1, set: {}, setup: { size: 'M', seats: ['human', 'normal', 'normal', 'off'], seed: '' }, t: 0 };
    d = d && typeof d === 'object' ? d : {};
    var s = d.set && typeof d.set === 'object' ? d.set : {};
    for (var k in DEF_SET) o.set[k] = s[k] === 0 || s[k] === false ? 0 : s[k] == null ? DEF_SET[k] : 1;
    var su = d.setup && typeof d.setup === 'object' ? d.setup : {};
    if (su.size === 'S' || su.size === 'M' || su.size === 'L') o.setup.size = su.size;
    if (Array.isArray(su.seats)) for (var i = 1; i < 4; i++) if (SEATS.indexOf(su.seats[i]) >= 0) o.setup.seats[i] = su.seats[i];
    if (o.setup.seats.slice(1).every(function (x) { return x === 'off'; })) o.setup.seats[1] = 'normal';
    o.t = +d.t || 0;
    return o;
  }
  function loadPrefs() {
    if (!blob && Cade.syncedBlob) {
      try {
        blob = Cade.syncedBlob('hexrealms', { onChange: function (d) { prefs = normPrefs(d); if (S) { render(); invalidate(); } } });
      } catch (e) { blob = null; }
    }
    var d = null;
    try { d = blob ? blob.get() : null; } catch (e) { d = null; }
    if (!d) { try { d = JSON.parse(sget(PREF_KEY) || 'null'); } catch (e) { d = null; } }
    prefs = normPrefs(d);
    return prefs;
  }
  function savePrefs() {
    prefs.t = Date.now();
    var o = { v: 1, set: prefs.set, setup: { size: prefs.setup.size, seats: prefs.setup.seats.slice() }, t: prefs.t };
    try { if (blob) blob.set(o); else sset(PREF_KEY, JSON.stringify(o)); } catch (e) { sset(PREF_KEY, JSON.stringify(o)); }
  }

  // ---------------- the engine (lazy) ----------------
  var engineWait = null;
  function loadEngine(cb) {
    if (E) { cb(E); return; }
    if (window.__HexRealmsEngine) { E = window.__HexRealmsEngine; cb(E); return; }
    if (engineWait) { engineWait.push(cb); return; }
    engineWait = [cb];
    var s = document.createElement('script');
    s.src = ENGINE_URL; s.async = true;
    function done(ok) {
      E = ok ? window.__HexRealmsEngine || null : null;
      if (!E) s.remove();
      var l = engineWait; engineWait = null;
      l.forEach(function (f) { try { f(E); } catch (e) { console.error(e); } });
    }
    s.onload = function () { done(true); };
    s.onerror = function () { done(false); };
    document.head.appendChild(s);
  }

  // ---------------- saves ----------------
  // Games go to IndexedDB as JSON text (a Medium game is ~15 KB); the slot list is a tiny index in Cade.store.
  function idbGet(key) {
    var st = Cade.idbStore;
    var p = st ? Promise.resolve().then(function () { return st.get(key); }) : Promise.resolve(sget(key));
    return p.then(function (v) {
      if (v == null) return null;
      if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } }
      return typeof v === 'object' ? v : null;
    }).catch(function () { return null; });
  }
  function idbSet(key, obj) {
    var txt = JSON.stringify(obj), st = Cade.idbStore;
    if (!st) { sset(key, txt); return Promise.resolve(true); }
    return Promise.resolve().then(function () { return st.set(key, txt); }).catch(function () { sset(key, txt); return false; });
  }
  function idbRemove(key) {
    var st = Cade.idbStore;
    if (!st) { try { Cade.store.remove(key); } catch (e) {} return Promise.resolve(); }
    return Promise.resolve().then(function () { return st.remove(key); }).catch(function () {});
  }
  function slotMeta() {
    var m = null;
    try { m = JSON.parse(sget(META_KEY) || 'null'); } catch (e) { m = null; }
    var out = [];
    for (var i = 0; i < NSLOTS; i++) out.push(m && m[i] && typeof m[i] === 'object' ? m[i] : null);
    return out;
  }
  function describe(g) {
    var rivals = g.players.length - 1;
    return { at: Date.now(), turn: g.turn, size: g.size, seed: E.seedCode(g.seed), rivals: rivals,
      names: g.players.map(function (P) { return P.name; }), over: g.over ? 1 : 0 };
  }
  function scheduleSave(ms) {
    if (!S || !S.g) return;
    S.saveDirty = true;
    var w = win();
    if (S.saveT) w.clearTimeout(S.saveT);
    S.saveT = w.setTimeout(flushSave, ms == null ? 1200 : ms);
  }
  function flushSave() {
    if (!S) return;
    if (S.saveT) { win().clearTimeout(S.saveT); S.saveT = 0; }
    if (!S.saveDirty || !S.g || S.noSave) return;
    S.saveDirty = false;
    try { idbSet(AUTO_KEY, { app: 'mossmarch', when: Date.now(), game: E.serialize(S.g), ui: { view: S.view, news: S.newsLog } }); } catch (e) { console.error(e); }
  }

  // ---------------- theme ----------------
  var probe = null;
  function parseColor(v) {
    if (!probe) probe = document.createElement('canvas').getContext('2d');
    probe.fillStyle = '#000'; probe.fillStyle = v || '#000';
    var s = probe.fillStyle, m;
    if (s.charAt(0) === '#') return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16), 1];
    m = s.match(/rgba?\(([^)]+)\)/);
    if (m) { var a = m[1].split(',').map(parseFloat); return [a[0], a[1], a[2], a.length > 3 ? a[3] : 1]; }
    return [0, 0, 0, 1];
  }
  function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1]; }
  function css(c, alpha) {
    var r = Math.round(c[0]), g = Math.round(c[1]), b = Math.round(c[2]);
    return alpha == null ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }
  function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  function readTheme() {
    var cs = win().getComputedStyle(S.root);
    function v(n, d) { var x = cs.getPropertyValue(n).trim(); return parseColor(x || d); }
    var surf = v('--surface', '#ffffff'), s2 = v('--surface-2', '#f5f5f4'), bg = v('--bg', '#fafaf9'), text = v('--text', '#1c1917');
    var dark = lum(surf) < 0.4, k = dark ? 1.35 : 1;
    var c = {};
    ['blue', 'green', 'amber', 'orange', 'neutral', 'purple', 'pink', 'teal'].forEach(function (n) { c[n] = v('--ws-' + n + '-fg', '#888888'); });
    function m(n, t) { return css(mixC(surf, c[n], Math.min(1, t * k))); }
    var P = {
      dark: dark, surfC: surf, textC: text,
      surf: css(surf), s2: css(s2), text: css(text), muted: css(v('--text-muted', '#78716c')), faint: css(v('--text-faint', '#a8a29e')),
      accent: css(v('--accent', '#0f9598')), accentC: v('--accent', '#0f9598'), err: css(v('--error', '#dc2626')), errC: v('--error', '#dc2626'),
      ok: css(v('--success', '#16a34a')), warn: css(c.amber), border: css(v('--border', '#e2e0dc')),
      font: cs.getPropertyValue('--font-sans').trim() || 'system-ui, -apple-system, Segoe UI, sans-serif',
      voidc: css(mixC(bg, s2, 0.5)),
      ter: [m('blue', 0.30), m('blue', 0.16), m('amber', 0.13), m('green', 0.22), m('green', 0.36), m('orange', 0.20), m('neutral', 0.40), m('amber', 0.30)],
      gly: [m('blue', 0.44), null, null, null, m('green', 0.68), m('orange', 0.52), m('neutral', 0.82), m('amber', 0.55)],
      snow: css(surf, 0.85), river: m('blue', 0.62), edge: css(text, dark ? 0.10 : 0.07),
      fogU: css(mixC(bg, s2, 0.5)), fogS: css(surf, dark ? 0.52 : 0.46),
      res: { orchard: css(c.pink), deer: css(c.orange), ore: css(mixC(c.neutral, text, 0.4)), gems: css(c.purple), oasis: css(c.blue), fish: css(c.blue), leaf: css(c.green) },
      own: [], yf: css(c.green), yp: css(c.orange), yg: css(c.amber)
    };
    for (var p = 0; p < 4; p++) {
      var fg = c[E.COLORS[p].id];
      P.own.push({ fg: css(fg), fgC: fg, bg: css(mixC(surf, fg, dark ? 0.30 : 0.20)), soft: css(fg, dark ? 0.10 : 0.08), line: css(fg, 0.9), ink: css(dark ? fg : mixC(fg, text, 0.25)) });
    }
    S.pal = P;
  }

  // ---------------- view: camera, layout ----------------
  // World units: hex radius 1 (tile centers from E.center). S.z = CSS px per world unit; S.cx/S.cy = world point at the stage center.
  var C2 = [0, 0];
  function cen(i) { return E.center(S.g.geo, i, C2); }
  function sx(wx) { return (wx - S.cx) * S.z + S.W / 2; }
  function sy(wy) { return (wy - S.cy) * S.z + S.H / 2; }
  function worldBounds() { var g = S.g; return { x0: -HH, y0: -1, x1: SQ3 * (g.W - 0.5) + HH, y1: 1.5 * (g.H - 1) + 1 }; }
  // Keep the map in view: it may slide up to a third of the way off any edge.
  function clampCam() {
    if (!S.g || !S.W) return;
    var b = worldBounds(), vw = S.W / S.z, vh = S.H / S.z;
    var ins = S.ins || { r: 0, b: 0 }, xr = ins.r / S.z, yb = ins.b / S.z;   // what a card or sheet covers may hang past the edge
    S.cx = b.x1 - b.x0 <= vw * 0.9 ? (b.x0 + b.x1) / 2 + xr / 2 : clamp(S.cx, b.x0 + vw * 0.17, b.x1 - vw * 0.17 + xr);
    S.cy = b.y1 - b.y0 <= vh * 0.9 ? (b.y0 + b.y1) / 2 + yb / 2 : clamp(S.cy, b.y0 + vh * 0.17, b.y1 - vh * 0.17 + yb);
  }
  function layout() {
    if (!S) return;
    var w = Math.max(100, Math.floor(S.stage.clientWidth)), h = Math.max(100, Math.floor(S.stage.clientHeight));
    var dpr = Math.min(2, win().devicePixelRatio || 1);
    if (w === S.W && h === S.H && dpr === S.dpr) return;
    if (dpr !== S.dpr) clearChunks();
    S.dpr = dpr; S.W = w; S.H = h;
    S.cv.width = Math.round(w * dpr); S.cv.height = Math.round(h * dpr);
    S.cv.style.width = w + 'px'; S.cv.style.height = h + 'px';
    layoutMini();
    clampCam();
    invalidate();
  }
  // What part of the stage the open sheet or card covers (camera centering keeps clear of it).
  function insets() {
    var r = { r: 0, b: 0 };
    if (S.sheetEl && !S.sheetEl.hidden && !S.wide) r.b = S.sheetEl.offsetHeight;   // wide: the sheet sits beside the map
    if (S.cardEl && !S.cardEl.hidden) r.b = Math.max(r.b, S.cardEl.offsetHeight + 8);
    return r;
  }
  // Pan just enough that these tiles clear the edges, the card and the sheet.
  function ensureVisible(list) {
    var ins = S.ins || insets(), m = Math.max(24, S.z * 0.9 + 6), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(function (i) { if (i < 0) return; cen(i); var x = sx(C2[0]), y = sy(C2[1]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    if (x0 > x1) return;
    var L = m, R = S.W - ins.r - m, T = m, B = S.H - ins.b - m, dx = 0, dy = 0;
    if (R <= L || B <= T) return;
    if (x1 - x0 > R - L) dx = (x0 + x1) / 2 - (L + R) / 2; else if (x0 < L) dx = x0 - L; else if (x1 > R) dx = x1 - R;
    if (y1 - y0 > B - T) dy = (y0 + y1) / 2 - (T + B) / 2; else if (y0 < T) dy = y0 - T; else if (y1 > B) dy = y1 - B;
    if (!dx && !dy) return;
    var tx = S.cx + dx / S.z, ty = S.cy + dy / S.z;
    if (prefs.set.anim && !reduced()) S.glide = { x0: S.cx, y0: S.cy, x1: tx, y1: ty, t0: now(), dur: 220 };
    else { S.cx = tx; S.cy = ty; clampCam(); }
    invalidate();
  }
  function centerOn(i, glide) {
    if (!S.g || i < 0) return;
    cen(i);
    var ins = insets(), tx = C2[0] + ins.r / 2 / S.z, ty = C2[1] + ins.b / 2 / S.z;
    if (glide && prefs.set.anim && !reduced()) S.glide = { x0: S.cx, y0: S.cy, x1: tx, y1: ty, t0: now(), dur: 260 };
    else { S.cx = tx; S.cy = ty; S.glide = null; clampCam(); }
    invalidate();
  }
  function onScreen(i, margin) {
    cen(i);
    var x = sx(C2[0]), y = sy(C2[1]), m = margin || 0, ins = insets();
    return x > m && y > m && x < S.W - ins.r - m && y < S.H - ins.b - m;
  }
  function zoomAt(f, px, py) {
    var z2 = clamp(S.z * f, ZMIN, ZMAX);
    if (z2 === S.z) return;
    var wx = (px - S.W / 2) / S.z + S.cx, wy = (py - S.H / 2) / S.z + S.cy;
    S.z = z2;
    S.cx = wx - (px - S.W / 2) / S.z; S.cy = wy - (py - S.H / 2) / S.z;
    S.glide = null;
    clampCam(); invalidate();
  }
  function pickAt(px, py) {
    if (!S.g) return -1;
    return E.pick(S.g.geo, (px - S.W / 2) / S.z + S.cx, (py - S.H / 2) / S.z + S.cy);
  }

  // ---------------- terrain chunks (cached per zoom level) ----------------
  function clearChunks() { if (S && S.chunks) { S.chunks.forEach(function (c) { c.width = 0; c.height = 0; }); S.chunks.clear(); } }
  function levelFor(z) { for (var k = 0; k < LEVELS.length; k++) if (LEVELS[k] >= z - 0.01) return LEVELS[k]; return LEVELS[LEVELS.length - 1]; }
  function hexPath(ctx, x, y, r) {
    ctx.moveTo(x + HV[0][0] * r, y + HV[0][1] * r);
    for (var k = 1; k < 6; k++) ctx.lineTo(x + HV[k][0] * r, y + HV[k][1] * r);
    ctx.closePath();
  }
  function renderChunk(L, ci, cj) {
    var g = S.g, geo = g.geo, P = S.pal, dpr = S.dpr, px = Math.ceil(CS * dpr);
    var cv = document.createElement('canvas');
    cv.width = px; cv.height = px;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = P.voidc; ctx.fillRect(0, 0, px, px);
    var a = dpr * L;
    ctx.setTransform(a, 0, 0, a, -ci * CS * dpr, -cj * CS * dpr);
    var x0 = ci * CS / L, y0 = cj * CS / L, x1 = (ci + 1) * CS / L, y1 = (cj + 1) * CS / L;
    var r0 = Math.max(0, Math.floor((y0 - 1.2) / 1.5)), r1 = Math.min(g.H - 1, Math.ceil((y1 + 1.2) / 1.5));
    var c0 = Math.max(0, Math.floor(x0 / SQ3) - 1), c1 = Math.min(g.W - 1, Math.ceil(x1 / SQ3) + 1);
    var list = [], r, c, i, t;
    for (r = r0; r <= r1; r++) for (c = c0; c <= c1; c++) list.push(r * g.W + c);
    // fills, grouped by terrain (one path each)
    for (t = 0; t < 8; t++) {
      ctx.beginPath(); var any = false;
      for (var k = 0; k < list.length; k++) { i = list[k]; if (g.ter[i] !== t) continue; E.center(geo, i, C2); hexPath(ctx, C2[0], C2[1], 1.01); any = true; }
      if (any) { ctx.fillStyle = P.ter[t]; ctx.fill(); }
    }
    if (L >= 17) {   // hairline grid
      ctx.beginPath();
      for (k = 0; k < list.length; k++) { E.center(geo, list[k], C2); hexPath(ctx, C2[0], C2[1], 1); }
      ctx.strokeStyle = P.edge; ctx.lineWidth = 1 / L; ctx.stroke();
    }
    if (L >= 12) for (k = 0; k < list.length; k++) { i = list[k]; E.center(geo, i, C2); glyph(ctx, g.ter[i], C2[0], C2[1], i, L); }
    rivers(ctx, list);
    if (L >= 17) for (k = 0; k < list.length; k++) { i = list[k]; if (g.res[i]) { E.center(geo, i, C2); resIcon(ctx, E.RES[g.res[i]].id, C2[0] + 0.42, C2[1] + 0.36, 0.2); } }
    return cv;
  }
  function glyph(ctx, t, x, y, i, L) {
    var P = S.pal, col = P.gly[t];
    if (!col) return;
    var j = ((i * 2654435761) >>> 0) % 7 / 7 - 0.5;   // a little per-tile variety, stable
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (t === 4) {           // forest: three small trees
      ctx.beginPath();
      tree(ctx, x - 0.38, y + 0.14 + j * 0.1, 0.25); tree(ctx, x + 0.04, y - 0.24, 0.29); tree(ctx, x + 0.4, y + 0.16 - j * 0.1, 0.24);
      ctx.fill();
    } else if (t === 5) {    // hills: two bumps
      ctx.beginPath(); ctx.lineWidth = 0.09;
      ctx.moveTo(x - 0.58, y + 0.22); ctx.quadraticCurveTo(x - 0.3, y - 0.26, x - 0.02, y + 0.22);
      ctx.moveTo(x + 0.02, y + 0.04); ctx.quadraticCurveTo(x + 0.3, y - 0.42, x + 0.58, y + 0.04);
      ctx.stroke();
    } else if (t === 6) {    // mountains: a peak with snow
      ctx.beginPath();
      ctx.moveTo(x - 0.62, y + 0.42); ctx.lineTo(x - 0.12, y - 0.5); ctx.lineTo(x + 0.1, y - 0.12); ctx.lineTo(x + 0.27, y - 0.34); ctx.lineTo(x + 0.66, y + 0.42); ctx.closePath();
      ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 0.12, y - 0.5); ctx.lineTo(x + 0.02, y - 0.25); ctx.lineTo(x - 0.1, y - 0.2); ctx.lineTo(x - 0.24, y - 0.28); ctx.closePath();
      ctx.fillStyle = S.pal.snow; ctx.fill();
    } else if (t === 7) {    // desert: a dune and a few grains
      ctx.beginPath(); ctx.lineWidth = 0.06;
      ctx.moveTo(x - 0.5, y + 0.2); ctx.quadraticCurveTo(x - 0.15, y - 0.06 + j * 0.1, x + 0.24, y + 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 0.35, y - 0.28); ctx.arc(x + 0.3, y - 0.28, 0.05, 0, 6.283);
      ctx.moveTo(x - 0.18, y - 0.3); ctx.arc(x - 0.22, y - 0.3, 0.04, 0, 6.283);
      ctx.moveTo(x + 0.06, y + 0.42); ctx.arc(x + 0.02, y + 0.42, 0.04, 0, 6.283);
      ctx.fill();
    } else if (t === 0 && L >= 23 && (i % 3) === 0) {   // ocean: an occasional wave
      ctx.beginPath(); ctx.lineWidth = 0.05;
      ctx.moveTo(x - 0.3, y + j * 0.3); ctx.quadraticCurveTo(x - 0.15, y - 0.12 + j * 0.3, x, y + j * 0.3); ctx.quadraticCurveTo(x + 0.15, y + 0.12 + j * 0.3, x + 0.3, y + j * 0.3);
      ctx.stroke();
    }
  }
  function tree(ctx, x, y, s) { ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.78, y + s * 0.72); ctx.lineTo(x - s * 0.78, y + s * 0.72); ctx.closePath(); }
  function rivers(ctx, list) {
    var g = S.g, geo = g.geo, NB = geo.NB, any = false, cx, cy, ox, oy, k, d;
    ctx.beginPath();
    for (k = 0; k < list.length; k++) {
      var t = list[k];
      if (!g.riv[t]) continue;
      var out = NB[t * 6 + g.riv[t] - 1];
      if (out < 0) continue;
      E.center(geo, t, C2); cx = C2[0]; cy = C2[1];
      E.center(geo, out, C2); ox = (cx + C2[0]) / 2; oy = (cy + C2[1]) / 2;
      var inc = 0;
      for (d = 0; d < 6; d++) {
        var n = NB[t * 6 + d];
        if (n < 0 || !g.riv[n] || NB[n * 6 + g.riv[n] - 1] !== t) continue;
        E.center(geo, n, C2);
        ctx.moveTo((cx + C2[0]) / 2, (cy + C2[1]) / 2); ctx.quadraticCurveTo(cx, cy, ox, oy);
        inc++;
      }
      if (!inc) { ctx.moveTo(cx, cy); ctx.lineTo(ox, oy); }
      any = true;
    }
    if (!any) return;
    ctx.strokeStyle = S.pal.river; ctx.lineWidth = 0.15; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke();
  }
  // A resource marker: a small disc with a shape (map units or px, depending on the transform).
  function resIcon(ctx, id, x, y, r) {
    var P = S.pal, col = P.res[id] || P.muted;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fillStyle = P.surf; ctx.fill();
    ctx.lineWidth = r * 0.18; ctx.strokeStyle = col; ctx.stroke();
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round';
    var s = r * 0.55;
    ctx.beginPath();
    if (id === 'orchard') { ctx.arc(x, y + s * 0.15, s * 0.6, 0, 6.283); ctx.fill(); ctx.beginPath(); ctx.moveTo(x, y - s * 0.4); ctx.lineTo(x + s * 0.5, y - s * 0.9); ctx.strokeStyle = P.res.leaf; ctx.stroke(); }
    else if (id === 'deer') { ctx.moveTo(x, y + s); ctx.lineTo(x, y - s * 0.1); ctx.moveTo(x, y - s * 0.1); ctx.lineTo(x - s * 0.8, y - s); ctx.moveTo(x, y - s * 0.1); ctx.lineTo(x + s * 0.8, y - s); ctx.stroke(); }
    else if (id === 'ore') { ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.85, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.85, y); ctx.closePath(); ctx.fill(); }
    else if (id === 'gems') { ctx.moveTo(x - s * 0.9, y - s * 0.3); ctx.lineTo(x - s * 0.45, y - s * 0.8); ctx.lineTo(x + s * 0.45, y - s * 0.8); ctx.lineTo(x + s * 0.9, y - s * 0.3); ctx.lineTo(x, y + s); ctx.closePath(); ctx.fill(); }
    else if (id === 'oasis') { ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x + s * 0.9, y + s * 0.2, x, y + s * 0.9); ctx.quadraticCurveTo(x - s * 0.9, y + s * 0.2, x, y - s); ctx.fill(); }
    else if (id === 'fish') { ctx.ellipse(x - s * 0.15, y, s * 0.7, s * 0.42, 0, 0, 6.283); ctx.moveTo(x + s * 0.45, y); ctx.lineTo(x + s, y - s * 0.45); ctx.lineTo(x + s, y + s * 0.45); ctx.closePath(); ctx.fill(); }
  }
  function chunk(L, ci, cj, budget) {
    var key = L + ':' + ci + ':' + cj, c = S.chunks.get(key);
    if (c) { S.chunks.delete(key); S.chunks.set(key, c); return c; }   // LRU touch
    if (budget.n <= 0) return null;
    budget.n--;
    var t0 = S.perf ? now() : 0;
    c = renderChunk(L, ci, cj);
    if (S.perf) S.perf.ch.push(+(now() - t0).toFixed(1));
    S.chunks.set(key, c);
    if (S.chunks.size > 56) { var first = S.chunks.keys().next().value, old = S.chunks.get(first); old.width = 0; old.height = 0; S.chunks.delete(first); }
    return c;
  }

  // ---------------- fog, borders, territory (Path2D in map units; rebuilt when the state changes) ----------------
  function bumpDyn() { if (S) { S.dynVer++; S.miniDirty = true; S.reachKey = ''; } }
  function buildDyn() {
    var g = S.g, geo = g.geo, N = geo.N, P = viewer(), NB = geo.NB, i, d;
    var O = S.dynO && S.dynO.length === N ? S.dynO : (S.dynO = new Int8Array(N));
    var K = S.dynK && S.dynK.length === N ? S.dynK : (S.dynK = new Int8Array(N).fill(-1)), same = !!S.dyn && S.dynFor === S.view;
    for (i = 0; i < N; i++) {   // most state changes (a rival's move in the fog) leave what this viewer sees alone: then keep the paths
      var ow = P.vis[i] ? E.ownerAt(g, i) : P.known[i] ? P.kown[i] : -1, key = P.known[i] ? (P.vis[i] ? 16 : 8) + ow + 1 : 0;
      O[i] = ow;
      if (K[i] !== key) { K[i] = key; same = false; }
    }
    S.dynBuilt = S.dynVer;
    if (same) return;
    S.dynFor = S.view;
    var pu = new Path2D(), pe = new Path2D(), ps = new Path2D(), terr = [], bord = [];
    for (i = 0; i < N; i++) {
      E.center(geo, i, C2);
      var x = C2[0], y = C2[1];
      if (!P.known[i]) {
        hexPath(pu, x, y, 1.02);
        for (d = 0; d < 6; d++) {   // the fog's outer edge only: a stroke there hides the grid's hairlines
          var nu = NB[i * 6 + d];
          if (nu >= 0 && !P.known[nu]) continue;
          var eu = EDGE[d], ua = HV[eu[0]], ub = HV[eu[1]];
          pe.moveTo(x + ua[0] * 1.02, y + ua[1] * 1.02); pe.lineTo(x + ub[0] * 1.02, y + ub[1] * 1.02);
        }
        continue;
      }
      if (!P.vis[i]) hexPath(ps, x, y, 1.0);
      var o = O[i];
      if (o < 0) continue;
      hexPath(terr[o] || (terr[o] = new Path2D()), x, y, 1.0);
      for (d = 0; d < 6; d++) {
        var nb = NB[i * 6 + d];
        if (nb >= 0 && O[nb] === o) continue;
        var e = EDGE[d], a = HV[e[0]], b = HV[e[1]], k = 0.9;
        var bp = bord[o] || (bord[o] = new Path2D());
        bp.moveTo(x + a[0] * k, y + a[1] * k); bp.lineTo(x + b[0] * k, y + b[1] * k);
      }
    }
    S.dyn = { pu: pu, pe: pe, ps: ps, terr: terr, bord: bord };
  }

  // ---------------- drawing ----------------
  function draw() {
    var ctx = S.ctx, P = S.pal, dpr = S.dpr, W = S.W, H = S.H;
    if (!P) return;   // the engine (and so the palette) isn't loaded yet
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = P.voidc; ctx.fillRect(0, 0, S.cv.width, S.cv.height);
    if (!S.g || S.phase === 'pass' || S.phase === 'load' || S.overlay) { if (S.mini && S.g) drawMini(); return; }
    if (S.dynBuilt !== S.dynVer) buildDyn();
    // terrain chunks at the level just above the zoom, scaled down a little
    var L = levelFor(S.z), sc = S.z / L, cw = CS * sc;
    var ox = W / 2 - S.cx * S.z, oy = H / 2 - S.cy * S.z;
    var b = worldBounds();
    var ci0 = Math.max(Math.floor(-ox / cw), Math.floor(b.x0 * L / CS)), ci1 = Math.min(Math.floor((W - ox) / cw), Math.floor(b.x1 * L / CS));
    var cj0 = Math.max(Math.floor(-oy / cw), Math.floor(b.y0 * L / CS)), cj1 = Math.min(Math.floor((H - oy) / cw), Math.floor(b.y1 * L / CS));
    var budget = { n: 10 }, missing = false;
    ctx.imageSmoothingEnabled = true;
    for (var cj = cj0; cj <= cj1; cj++) {
      for (var ci = ci0; ci <= ci1; ci++) {
        var c = chunk(L, ci, cj, budget);
        if (!c) { missing = true; continue; }
        var x0 = Math.round((ox + ci * cw) * dpr), y0 = Math.round((oy + cj * cw) * dpr);
        var x1 = Math.round((ox + (ci + 1) * cw) * dpr), y1 = Math.round((oy + (cj + 1) * cw) * dpr);
        ctx.drawImage(c, x0, y0, x1 - x0, y1 - y0);
      }
    }
    if (missing) S.need = true;
    // fog and borders, in map units
    var a = dpr * S.z, D = S.dyn, p;
    ctx.setTransform(a, 0, 0, a, ox * dpr, oy * dpr);
    for (p = 0; p < D.terr.length; p++) if (D.terr[p]) { ctx.fillStyle = P.own[p].soft; ctx.fill(D.terr[p]); }
    ctx.fillStyle = P.fogS; ctx.fill(D.ps);
    ctx.fillStyle = P.fogU; ctx.fill(D.pu);
    ctx.strokeStyle = P.fogU; ctx.lineWidth = 2.5 / S.z; ctx.stroke(D.pe);   // covers the grid hairlines at the fog's edge
    ctx.lineCap = 'round';
    for (p = 0; p < D.bord.length; p++) if (D.bord[p]) { ctx.strokeStyle = P.own[p].line; ctx.lineWidth = Math.max(1.5, Math.min(3, S.z * 0.09)) / S.z; ctx.stroke(D.bord[p]); }
    // overlays in screen px
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawOverlays(ctx);
    drawCities(ctx);
    drawUnits(ctx);
    drawFx(ctx);
    if (S.hover >= 0 && !S.coarse && S.phase === 'human') {
      cen(S.hover);
      ctx.beginPath(); hexPath(ctx, sx(C2[0]), sy(C2[1]), S.z * 0.96);
      ctx.strokeStyle = css(S.pal.textC, 0.35); ctx.lineWidth = 1.5; ctx.stroke();
    }
    drawMini();
    S.drawn = true;
  }
  function tileFill(ctx, i, col, r) { cen(i); ctx.beginPath(); hexPath(ctx, sx(C2[0]), sy(C2[1]), S.z * (r || 0.98)); ctx.fillStyle = col; ctx.fill(); }
  function drawOverlays(ctx) {
    var g = S.g, P = S.pal, u = selUnit(), k, i;
    // the open city's tiles with their yields; worked tiles lit
    var c = S.sheet && S.sheet.k === 'city' ? g.cityById[S.sheet.id] : null;
    if (c) {
      var worked = {};
      c.work.forEach(function (t) { worked[t] = 1; });
      for (k = 0; k < c.tiles.length; k++) {
        i = c.tiles[k];
        if (!onScreenFast(i)) continue;
        if (worked[i] || i === c.i) tileFill(ctx, i, css(S.pal.accentC, 0.16));
        cen(i);
        ctx.beginPath(); hexPath(ctx, sx(C2[0]), sy(C2[1]), S.z * 0.9);
        ctx.strokeStyle = css(S.pal.accentC, worked[i] ? 0.8 : 0.3); ctx.lineWidth = worked[i] ? 2 : 1; ctx.stroke();
        if (S.z >= 16) yieldPips(ctx, i, c);
      }
    }
    if (u && S.phase === 'human') {
      var R = reachOf(u);
      ctx.beginPath();
      for (var key in R.reach) { i = +key; if (!onScreenFast(i)) continue; cen(i); hexPath(ctx, sx(C2[0]), sy(C2[1]), S.z * 0.97); }
      ctx.fillStyle = css(S.pal.accentC, 0.13); ctx.fill();
      for (k = 0; k < R.targets.length; k++) {
        i = R.targets[k]; cen(i);
        ctx.beginPath(); hexPath(ctx, sx(C2[0]), sy(C2[1]), S.z * 0.86);
        ctx.strokeStyle = css(S.pal.errC, 0.85); ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
      }
      // standing orders
      if (u.goal >= 0 && !S.pend && R.goal) drawPath(ctx, u.i, R.goal, 0.55, u.goal);
      if (S.pend) {
        if (S.pend.path) drawPath(ctx, u.i, S.pend.path, 1, S.pend.kind === 'toward' ? -1 : S.pend.i);
        if (S.pend.kind === 'attack' || S.pend.kind === 'toward') reticle(ctx, S.pend.i);
      }
      // the selected tile
      cen(u.i);
      ctx.beginPath(); hexPath(ctx, sx(C2[0]), sy(C2[1]), S.z * 0.94);
      ctx.strokeStyle = P.accent; ctx.lineWidth = 2.5; ctx.stroke();
    }
    if (S.info >= 0) {
      cen(S.info);
      ctx.beginPath(); hexPath(ctx, sx(C2[0]), sy(C2[1]), S.z * 0.94);
      ctx.strokeStyle = css(S.pal.textC, 0.6); ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function onScreenFast(i) { cen(i); var x = sx(C2[0]), y = sy(C2[1]), m = S.z * 1.2; return x > -m && y > -m && x < S.W + m && y < S.H + m; }
  function yieldPips(ctx, i, c) {
    var y = E.tileYield(S.g, i, c, { f: 0, p: 0, g: 0 });
    if (i === c.i) return;
    cen(i);
    var x0 = sx(C2[0]), y0 = sy(C2[1]) + S.z * 0.42, r = Math.max(2, Math.min(3.5, S.z * 0.08)), gap = r * 2.4;
    var items = [], k;
    for (k = 0; k < Math.min(4, y.f); k++) items.push(0);
    for (k = 0; k < Math.min(4, y.p); k++) items.push(1);
    for (k = 0; k < Math.min(4, y.g); k++) items.push(2);
    var x = x0 - (items.length - 1) * gap / 2, P = S.pal;
    for (k = 0; k < items.length; k++) {
      ctx.beginPath();
      if (items[k] === 0) ctx.arc(x, y0, r, 0, 6.283);
      else if (items[k] === 1) ctx.rect(x - r * 0.9, y0 - r * 0.9, r * 1.8, r * 1.8);
      else { ctx.moveTo(x, y0 - r * 1.15); ctx.lineTo(x + r * 1.05, y0); ctx.lineTo(x, y0 + r * 1.15); ctx.lineTo(x - r * 1.05, y0); ctx.closePath(); }
      ctx.fillStyle = [P.yf, P.yp, P.yg][items[k]]; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = P.surf; ctx.stroke();
      x += gap;
    }
  }
  function reticle(ctx, i) {
    cen(i);
    var x = sx(C2[0]), y = sy(C2[1]), r = S.z * 0.78;
    ctx.beginPath(); hexPath(ctx, x, y, S.z * 0.92);
    ctx.strokeStyle = S.pal.err; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x - r * 0.62, y); ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y - r * 0.62); ctx.moveTo(x, y + r * 0.62); ctx.lineTo(x, y + r);
    ctx.lineWidth = 2; ctx.stroke();
  }
  // A path through tile centers with a marker where each turn's moving ends.
  function drawPath(ctx, from, path, alpha, dest) {
    if (!path.length) return;
    var P = S.pal, pts = [], k;
    cen(from); pts.push([sx(C2[0]), sy(C2[1]), -1]);
    for (k = 0; k < path.length; k++) { cen(path[k].i); pts.push([sx(C2[0]), sy(C2[1]), path[k].turn]); }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (k = 1; k < pts.length; k++) {
        if (pass === 1 && pts[k][2] > 0 && pts[k - 1][2] < pts[k][2]) { ctx.stroke(); ctx.beginPath(); ctx.moveTo(pts[k - 1][0], pts[k - 1][1]); ctx.setLineDash([6, 5]); }
        ctx.lineTo(pts[k][0], pts[k][1]);
      }
      ctx.strokeStyle = pass ? P.accent : P.surf; ctx.lineWidth = pass ? 3 : 6;
      ctx.stroke(); ctx.setLineDash([]);
    }
    var multi = path[path.length - 1].turn > 0;
    for (k = 0; k < path.length; k++) {
      var last = k === path.length - 1, end = last || path[k + 1].turn > path[k].turn;
      if (!end) continue;
      var x = pts[k + 1][0], y = pts[k + 1][1];
      if (multi) {
        var r = 8.5;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283);
        ctx.fillStyle = P.accent; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.surf; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '700 10px ' + P.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(path[k].turn + 1), x, y + 0.5);
      } else {
        ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.283); ctx.fillStyle = P.accent; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = P.surf; ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---- unit tokens: vector shapes, tinted by owner ----
  function icon(ctx, id, x, y, r, col) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(r, r);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    switch (id) {
      case 'founders':   // a hut
        ctx.moveTo(-0.46, 0.36); ctx.lineTo(-0.46, -0.04); ctx.lineTo(0, -0.46); ctx.lineTo(0.46, -0.04); ctx.lineTo(0.46, 0.36); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.rect(-0.1, 0.08, 0.2, 0.28); ctx.fillStyle = S.pal.surf; ctx.fill(); break;
      case 'scout':      // a pennant
        ctx.lineWidth = 0.12; ctx.moveTo(-0.28, 0.48); ctx.lineTo(-0.28, -0.48); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-0.22, -0.46); ctx.lineTo(0.46, -0.22); ctx.lineTo(-0.22, 0.04); ctx.closePath(); ctx.fill(); break;
      case 'spear':      // a spear
        ctx.lineWidth = 0.12; ctx.moveTo(0, 0.5); ctx.lineTo(0, -0.16); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -0.56); ctx.lineTo(0.18, -0.12); ctx.lineTo(-0.18, -0.12); ctx.closePath(); ctx.fill(); break;
      case 'sling':      // a sling cup and its stone
        ctx.lineWidth = 0.12; ctx.arc(0, -0.08, 0.38, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -0.2, 0.15, 0, 6.283); ctx.fill(); break;
      case 'riders':     // a horseshoe
        ctx.lineWidth = 0.17; ctx.arc(0, -0.02, 0.33, 0.9 * Math.PI, 2.1 * Math.PI); ctx.lineTo(0.36, 0.42); ctx.moveTo(-0.31, 0.1); ctx.lineTo(-0.36, 0.42); ctx.stroke(); break;
      case 'thrower':    // an arm, a base, a stone
        ctx.lineWidth = 0.11; ctx.moveTo(-0.46, 0.36); ctx.lineTo(0.46, 0.36); ctx.moveTo(-0.16, 0.34); ctx.lineTo(0.22, -0.3); ctx.stroke();
        ctx.beginPath(); ctx.arc(0.27, -0.38, 0.15, 0, 6.283); ctx.fill(); break;
      case 'wardens':    // a shield
        ctx.moveTo(0, -0.5); ctx.lineTo(0.42, -0.34); ctx.lineTo(0.38, 0.08); ctx.quadraticCurveTo(0.26, 0.38, 0, 0.52); ctx.quadraticCurveTo(-0.26, 0.38, -0.38, 0.08); ctx.lineTo(-0.42, -0.34); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.lineWidth = 0.08; ctx.strokeStyle = S.pal.surf; ctx.moveTo(0, -0.34); ctx.lineTo(0, 0.36); ctx.stroke(); break;
      case 'skiff':      // a hull and a sail
        ctx.moveTo(-0.5, 0.14); ctx.lineTo(0.5, 0.14); ctx.lineTo(0.32, 0.42); ctx.lineTo(-0.32, 0.42); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0.02, 0.08); ctx.lineTo(0.02, -0.5); ctx.lineTo(0.42, 0.04); ctx.closePath(); ctx.fill(); break;
    }
    ctx.restore();
  }
  function token(ctx, u, x, y, r, opts) {
    var P = S.pal, O = P.own[u.p], ty = E.UNITS[u.t];
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283);
    ctx.fillStyle = O.bg; ctx.fill();
    ctx.lineWidth = Math.max(1.4, r * 0.12); ctx.strokeStyle = O.fg;
    if (ty.civ) ctx.setLineDash([Math.max(2, r * 0.3), Math.max(1.5, r * 0.18)]);
    ctx.stroke(); ctx.setLineDash([]);
    if (u.fort) { ctx.beginPath(); ctx.arc(x, y, r + 3, 0, 6.283); ctx.lineWidth = 1.5; ctx.strokeStyle = css(O.fgC, 0.55); ctx.stroke(); }
    icon(ctx, ty.id, x, y, r * 0.82, O.ink);
    if (u.hp < 100) {
      var w = r * 1.6, h = Math.max(2.5, r * 0.18), bx = x - w / 2, by = y + r + 2.5;
      ctx.fillStyle = css(P.textC, 0.18); ctx.fillRect(bx, by, w, h);
      ctx.fillStyle = u.hp > 60 ? P.ok : u.hp > 30 ? P.warn : P.err; ctx.fillRect(bx, by, w * u.hp / 100, h);
    }
    if (opts && opts.pip) {
      ctx.beginPath(); ctx.arc(x + r * 0.78, y - r * 0.78, Math.max(3, r * 0.24), 0, 6.283);
      ctx.fillStyle = opts.pip; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = P.surf; ctx.stroke();
    }
  }
  function unitR() { return clamp(S.z * 0.48, 6.5, 22); }
  function drawUnits(ctx) {
    var g = S.g, V = viewer(), r = unitR(), myTurn = S.phase === 'human' && g.cur === S.view;
    var list = g.units, k, ac = S.ac;
    for (var pass = 0; pass < 2; pass++) {   // Founders first, fighters over them
      for (k = 0; k < list.length; k++) {
        var u = list[k], civ = !!E.UNITS[u.t].civ;
        if (civ !== (pass === 0)) continue;
        var vp = S.vp[u.id], ti = vp ? vp.i : u.i, x, y, seen;
        cen(ti); x = C2[0]; y = C2[1]; seen = V.vis[ti] || u.p === S.view;
        if (ac && ac.u === u.id) {
          var t = clamp((now() - ac.t0) / ac.dur, 0, 1), e = ac.e;
          if (e.k === 'mv') {
            var q = t * t * (3 - 2 * t); cen(e.from); var fx = C2[0], fy = C2[1]; cen(e.to);
            x = fx + (C2[0] - fx) * q; y = fy + (C2[1] - fy) * q; seen = seen || V.vis[e.from] || V.vis[e.to];
          } else if (e.k === 'atk') {
            var lp = Math.sin(t * Math.PI) * 0.38; cen(e.to); var tx = C2[0], tyy = C2[1]; cen(e.from);
            x = C2[0] + (tx - C2[0]) * lp; y = C2[1] + (tyy - C2[1]) * lp;
          }
        }
        if (!seen) continue;
        var X = sx(x), Y = sy(y);
        if (X < -r * 2 || Y < -r * 2 || X > S.W + r * 2 || Y > S.H + r * 2) continue;
        var rr = r, inCity = S.g.cityAt[ti] && !(ac && ac.u === u.id);
        if (civ) { rr = r * 0.78; if (g.mil[ti] || inCity) { X -= S.z * 0.36; Y += S.z * 0.3; } }
        else if (inCity) { rr = r * 0.82; X += S.z * 0.34; Y -= S.z * 0.34; }
        var pip = null;
        if (myTurn && u.p === S.view) pip = E.needsOrders(g, u) ? S.pal.accent : u.goal >= 0 && u.mp > 0 ? S.pal.faint : null;
        token(ctx, u, X, Y, rr, { pip: pip });
        if (u.id === S.sel) {
          ctx.beginPath(); ctx.arc(X, Y, rr + 4, 0, 6.283);
          ctx.lineWidth = 2.5; ctx.strokeStyle = S.pal.accent; ctx.stroke();
        }
      }
    }
  }
  // Cities: what the viewer sees now, else the last thing they saw (faded).
  function drawCities(ctx) {
    var g = S.g, V = viewer(), k;
    for (k = 0; k < g.cities.length; k++) { var c = g.cities[k]; if (V.vis[c.i]) cityMark(ctx, c.i, c.p, c.pop, c.b.walls, c.cap >= 0, c.name, c.hp, false, c.q.length === 0 && c.p === S.view); }
    for (var id in V.memo) { var m = V.memo[id]; if (!V.vis[m[0]]) cityMark(ctx, m[0], m[1], m[2], m[3], m[4] >= 0, m[5], m[6], true, false); }
  }
  function cityMark(ctx, i, p, pop, walls, cap, name, hp, stale, idle) {
    if (!onScreenFast(i)) return;
    var P = S.pal, O = P.own[p] || P.own[0], x = sx(C2[0]), y = sy(C2[1]);
    var s = clamp(S.z * 0.44, 7, 21), w = s * 2.05, h = s * 1.5, bx = x - w / 2, by = y - h / 2 + s * 0.12;
    ctx.save();
    if (stale) ctx.globalAlpha = 0.72;
    if (walls) { rrect(ctx, bx - 3, by - 3, w + 6, h + 6, s * 0.4); ctx.lineWidth = 1.5; ctx.strokeStyle = O.fg; ctx.stroke(); }
    rrect(ctx, bx, by, w, h, s * 0.3);
    ctx.fillStyle = O.bg; ctx.fill();
    ctx.lineWidth = Math.max(1.5, s * 0.13); ctx.strokeStyle = O.fg;
    if (stale) ctx.setLineDash([3, 2.5]);
    ctx.stroke(); ctx.setLineDash([]);
    // roofs
    ctx.beginPath();
    ctx.moveTo(bx + w * 0.12, by); ctx.lineTo(bx + w * 0.3, by - s * 0.42); ctx.lineTo(bx + w * 0.48, by);
    ctx.moveTo(bx + w * 0.52, by); ctx.lineTo(bx + w * 0.7, by - s * 0.42); ctx.lineTo(bx + w * 0.88, by);
    ctx.fillStyle = O.fg; ctx.fill();
    if (cap) star(ctx, x, by - s * 0.78, s * 0.34, O.fg);
    ctx.fillStyle = O.ink; ctx.font = '700 ' + Math.round(clamp(s * 0.95, 9, 16)) + 'px ' + P.font;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(pop), x, by + h / 2 + 0.5);
    if (hp < 100) {
      var bw = w, bh = 3, hy = by + h + 3;
      ctx.fillStyle = css(P.textC, 0.18); ctx.fillRect(bx, hy, bw, bh);
      ctx.fillStyle = hp > 60 ? P.ok : hp > 30 ? P.warn : P.err; ctx.fillRect(bx, hy, bw * hp / 100, bh);
    }
    if (S.z >= 14 && name) {
      var fs = S.z >= 24 ? 11 : 10;
      ctx.font = '600 ' + fs + 'px ' + P.font;
      var tw = ctx.measureText(name).width + 10, ly = y + S.z * 0.74 + (hp < 100 ? 3 : 0);
      rrect(ctx, x - tw / 2, ly - fs * 0.75, tw, fs * 1.5, fs * 0.75);
      ctx.fillStyle = css(P.surfC, 0.9); ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = idle ? P.accent : css(O.fgC, 0.5); ctx.stroke();
      ctx.fillStyle = stale ? P.muted : O.ink; ctx.fillText(name, x, ly + 0.5);
    }
    ctx.restore();
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function star(ctx, x, y, r, col) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  // Floating numbers, flashes and fading ghosts of fallen units.
  function drawFx(ctx) {
    var t = now(), P = S.pal, keep = [];
    for (var k = 0; k < S.fx.length; k++) {
      var f = S.fx[k], a = (t - f.t0) / f.dur;
      if (a >= 1) continue;
      keep.push(f);
      if (a < 0) continue;
      cen(f.i);
      var x = sx(C2[0]), y = sy(C2[1]);
      ctx.save();
      if (f.k === 'num') {
        ctx.globalAlpha = a < 0.7 ? 1 : (1 - a) / 0.3;
        ctx.font = '700 ' + (f.big ? 14 : 12) + 'px ' + P.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var yy = y - S.z * 0.5 - a * 22 + (f.dy || 0);
        ctx.lineWidth = 3; ctx.strokeStyle = P.surf; ctx.strokeText(f.text, x, yy);
        ctx.fillStyle = f.col || P.err; ctx.fillText(f.text, x, yy);
      } else if (f.k === 'ring') {
        ctx.globalAlpha = 1 - a;
        ctx.beginPath(); hexPath(ctx, x, y, S.z * (0.7 + a * 0.4));
        ctx.lineWidth = 2.5; ctx.strokeStyle = f.col || P.err; ctx.stroke();
      } else if (f.k === 'ghost') {
        ctx.globalAlpha = 1 - a;
        token(ctx, { t: f.t, p: f.p, hp: 100, fort: 0 }, x, y + a * 6, unitR() * (1 - a * 0.3), null);
      }
      ctx.restore();
    }
    S.fx = keep;
  }

  // ---------------- minimap ----------------
  function layoutMini() {
    if (!S.g || !S.mini) return;
    var g = S.g, ww = SQ3 * (g.W + 0.5), wh = 1.5 * (g.H - 1) + 2;
    var mw = S.W < 520 ? 104 : 140, mh = Math.round(mw * wh / ww);
    if (S.miniW === mw && S.miniH === mh && S.miniDpr === S.dpr) return;
    S.miniW = mw; S.miniH = mh; S.miniDpr = S.dpr;
    S.mini.width = Math.round(mw * S.dpr); S.mini.height = Math.round(mh * S.dpr);
    S.mini.style.width = mw + 'px'; S.mini.style.height = mh + 'px';
    S.miniDirty = true;
  }
  function miniScale() { var g = S.g; return S.miniW / (SQ3 * (g.W + 0.5)); }
  function drawMini() {
    if (!S.mini || S.miniEl.hidden) return;
    var g = S.g, ctx = S.mctx, dpr = S.dpr, P = S.pal, k = miniScale();
    if (S.miniDirty || !S.miniImg) {
      S.miniDirty = false;
      var im = S.miniImg || (S.miniImg = document.createElement('canvas'));
      im.width = S.mini.width; im.height = S.mini.height;
      var c = im.getContext('2d'), V = viewer(), N = g.geo.N, O = S.dynO;
      c.setTransform(dpr * k, 0, 0, dpr * k, dpr * k * HH, dpr * k);
      c.fillStyle = P.fogU; c.fillRect(-2, -2, g.W * 2 + 4, g.H * 2 + 4);
      for (var i = 0; i < N; i++) {
        if (!V.known[i]) continue;
        E.center(g.geo, i, C2);
        var o = O ? O[i] : -1;
        c.fillStyle = o >= 0 ? P.own[o].bg : P.ter[g.ter[i]];
        c.fillRect(C2[0] - HH - 0.05, C2[1] - 0.8, SQ3 + 0.1, 1.6);
        if (!V.vis[i]) { c.fillStyle = P.fogS; c.fillRect(C2[0] - HH - 0.05, C2[1] - 0.8, SQ3 + 0.1, 1.6); }
      }
      for (var id in V.memo) { var m = V.memo[id]; E.center(g.geo, m[0], C2); c.fillStyle = P.own[m[1]].fg; c.fillRect(C2[0] - 1.3, C2[1] - 1.3, 2.6, 2.6); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, S.mini.width, S.mini.height);
    ctx.drawImage(S.miniImg, 0, 0);
    // the camera's view
    var vx = (S.cx - S.W / 2 / S.z + HH) * k, vy = (S.cy - S.H / 2 / S.z + 1) * k, vw = S.W / S.z * k, vh = S.H / S.z * k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var x0 = clamp(vx, 1, S.miniW - 5), y0 = clamp(vy, 1, S.miniH - 5), x1 = clamp(vx + vw, x0 + 4, S.miniW - 1), y1 = clamp(vy + vh, y0 + 4, S.miniH - 1);
    ctx.lineWidth = 1.5; ctx.strokeStyle = P.accent;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
  function miniTo(px, py) {
    var k = miniScale();
    S.cx = px / k - HH; S.cy = py / k - 1; S.glide = null;
    clampCam(); invalidate();
  }

  // ---------------- game flow ----------------
  function humansAlive() { var n = 0; S.g.players.forEach(function (P) { if (P.k === 'human' && P.alive) n++; }); return n; }
  function firstHuman(g) { for (var p = 0; p < g.players.length; p++) if (g.players[p].k === 'human') return p; return 0; }
  function homeTile(p) {
    var g = S.g, P = g.players[p], c = P.cap ? g.cityById[P.cap] : null, k;
    if (c && c.p === p) return c.i;
    for (k = 0; k < g.cities.length; k++) if (g.cities[k].p === p) return g.cities[k].i;
    for (k = 0; k < g.units.length; k++) if (g.units[k].p === p) return g.units[k].i;
    return -1;
  }
  function startGame(g, ui) {
    ui = ui || {};
    S.g = g; g.ev = [];
    var v = ui.view;
    S.view = v != null && g.players[v] && g.players[v].k === 'human' ? v : g.players[g.cur].k === 'human' ? g.cur : firstHuman(g);
    S.lastHuman = -1;   // hot-seat: the first human turn after loading starts behind the pass screen
    S.sel = 0; S.pend = null; S.info = -1; S.sheet = null; S.ff = false; S.run = null; S.endArm = 0; S.arm = '';
    S.aq = []; S.ac = null; S.vp = {}; S.fx = []; S.afterAnim = null; S.msg = null;
    S.news = {}; S.newsNow = []; S.newsLog = ui.news && typeof ui.news === 'object' ? ui.news : {};
    clearChunks(); S.dynBuilt = -1; S.dyn = null; bumpDyn(); S.miniImg = null; S.miniW = 0;
    S.z = S.W < 600 ? 26 : 30;
    layoutMini();
    var home = homeTile(S.view);
    if (home >= 0) centerOn(home, false);
    S.overlay = null;
    afterTurnChange();
    render(); invalidate();
  }
  function afterTurnChange() {
    var g = S.g;
    S.arm = ''; S.endArm = 0;
    if (g.over) {
      S.phase = 'over'; S.run = null; S.ff = false; S.sel = 0; S.pend = null; S.sheet = null;
      var N = g.geo.N, all = new Uint8Array(N).fill(1);
      S.fullV = { vis: all, known: all, kown: new Int8Array(N).fill(-1), mc: new Int32Array(N), memo: {} };   // the end reveals the whole map
      bumpDyn();
      S.overlay = 'over'; S.saveDirty = true; flushSave();
      render(); invalidate(); return;
    }
    var p = g.cur, P = g.players[p];
    if (P.k === 'cpu') { startAI(p); return; }
    S.ff = false;
    if (humansAlive() > 1 && S.lastHuman !== p) {
      S.phase = 'pass'; S.overlay = 'pass'; S.sel = 0; S.pend = null; S.info = -1; S.sheet = null;
      if (S.view !== p) { S.view = p; bumpDyn(); }
      scheduleSave(0); render(); invalidate(); return;
    }
    beginHumanTurn();
  }
  function beginHumanTurn() {
    var g = S.g, p = g.cur;
    S.phase = 'human'; S.overlay = null; S.msg = null;
    if (S.view !== p) { S.view = p; bumpDyn(); }
    S.lastHuman = p;
    E.runOrders(g, p);
    drainEvents();
    S.newsNow = S.news[p] || [];
    S.news[p] = [];
    if (g.turn === 1 && !S.newsNow.length) say('Your Founders stand ready: found your first city here (B) or walk to a better spot.');
    else if (S.newsNow.length) say(S.newsNow[0].text + (S.newsNow.length > 1 ? ' (+' + (S.newsNow.length - 1) + ' more in Reports)' : ''), S.newsNow[0].tone);
    S.saveDirty = true; flushSave();   // autosave: every turn
    var lost = S.newsNow.filter(function (n) { return n.tone === 'bad' && n.i >= 0; })[0];
    if (lost) centerOn(lost.i, true);
    if (prefs.set.auto) { S.afterAnim = function () { if (S && S.phase === 'human' && !S.sel) selectNext(true, 0, !!lost); }; if (!animBusy()) { var f = S.afterAnim; S.afterAnim = null; f(); } }
    else if (!lost) { var h = homeTile(p); if (h >= 0 && !onScreen(h, 30)) centerOn(h, true); }
    render(); invalidate();
  }
  function startAI(p) {
    S.phase = 'ai'; S.aiP = p; S.run = E.aiTurn(S.g, p); S.aiDone = false;
    S.sel = 0; S.pend = null;
    if (S.sheet && S.sheet.k === 'city') S.sheet = null;
    render(); invalidate();
  }
  // One frame's share of the CPU turn: a few milliseconds of steps, pausing to let visible moves play.
  function aiTick() {
    if (S.phase !== 'ai' || !S.run) return;
    if (animBusy() && !S.ff) return;
    var t0 = now(), budget = S.ff ? 12 : 6;
    while (!S.aiDone && now() - t0 < budget) {
      var more = false;
      try { more = S.run.step(); } catch (e) { console.error('Mossmarch CPU turn', e); more = false; }
      var shown = drainEvents();
      if (!more) S.aiDone = true;
      else if (shown && !S.ff) break;
    }
    if (S.aiDone && (S.ff || !animBusy())) {
      if (S.ff) flushAnims();
      S.run = null;
      try { E.endTurn(S.g); } catch (e) { console.error('Mossmarch end of turn', e); }
      drainEvents();
      afterTurnChange();
    }
    renderBar();
  }

  // ---------------- events: news for each human, tweens for what the viewer can see ----------------
  function cityNameOf(id) { var c = S.g.cityById[id]; return c ? c.name : 'a city'; }
  function itemName(id) { var it = E.ITEM[id]; return it ? it.d.name : id; }
  function realm(p) { return S.g.players[p] ? S.g.players[p].name : ''; }
  function newsFor(e) {
    var g = S.g;
    for (var h = 0; h < g.players.length; h++) {
      var P = g.players[h];
      if (P.k !== 'human') continue;
      var m = null, tone = '', at = -1, c;
      switch (e.k) {
        case 'grow': if (e.p === h) { m = cityNameOf(e.cid) + ' grew to ' + e.pop + '.'; at = -1; } break;
        case 'starve': if (e.p === h) { m = cityNameOf(e.cid) + ' is starving and lost a citizen.'; tone = 'bad'; } break;
        case 'built':
          if (e.p === h) { c = g.cityById[e.cid]; m = cityNameOf(e.cid) + ' finished ' + itemName(e.item) + '.' + (c && !c.q.length ? ' Its queue is empty.' : ''); tone = c && !c.q.length ? 'warn' : ''; }
          break;
        case 'cap':
          if (e.from === h) { m = realm(e.to) + ' captured ' + cityNameOf(e.cid) + '!'; tone = 'bad'; at = e.i; }
          else if (e.to === h && g.cur !== h) m = 'You took ' + cityNameOf(e.cid) + '.';
          break;
        case 'die': if (e.p === h && g.cur !== h) { m = 'Your ' + E.UNITS[e.t].name + ' was destroyed.'; tone = 'bad'; at = e.i; } break;
        case 'atk':
          if (g.cur === h || e.p === h) break;
          if (e.kind === 'city' && e.dp === h && !e.cap) { m = realm(e.p) + ' ' + E.UNITS[e.t].name + ' attacked ' + cityNameOf(e.cid) + ' (−' + e.dmgD + ').'; tone = 'bad'; at = e.to; }
          else if (e.kind === 'unit' && e.dp === h && !e.kill) { m = realm(e.p) + ' ' + E.UNITS[e.t].name + ' attacked your ' + E.UNITS[e.dt].name + ' (−' + e.dmgD + ').'; tone = 'bad'; at = e.to; }
          else if (e.kind === 'civ' && e.dp === h) { m = realm(e.p) + ' captured your Founders.'; tone = 'bad'; at = e.to; }
          break;
        case 'fire': if (e.vp === h && !e.kill) { m = cityNameOf(e.cid) + ' shot at your ' + E.UNITS[e.vt].name + ' (−' + e.dmg + ').'; tone = 'bad'; at = e.to; } break;
        case 'elim': m = e.p === h ? 'Your realm has fallen.' : realm(e.p) + ' has fallen.'; tone = e.p === h ? 'bad' : ''; break;
        case 'disband': if (e.p === h && !S.acting) { m = 'Upkeep unpaid: a unit left your service.'; tone = 'bad'; } break;
      }
      if (!m) continue;
      var n = { text: m, tone: tone, i: at, turn: g.turn };
      (S.news[h] || (S.news[h] = [])).push(n);
      var L = S.newsLog[h] || (S.newsLog[h] = []);
      L.push(n);
      if (L.length > 60) L.splice(0, L.length - 60);
    }
  }
  function drainEvents() {
    var g = S.g, ev = g.ev;
    if (!ev || !ev.length) return false;
    g.ev = [];
    var V = g.players[S.view], anim = prefs.set.anim && !reduced() && !S.ff, shown = false, t = now();
    for (var k = 0; k < ev.length; k++) {
      var e = ev[k];
      newsFor(e);
      var vis = e.k === 'mv' || e.k === 'atk' ? V.vis[e.from] || V.vis[e.to] : e.k === 'die' ? V.vis[e.i] : e.k === 'fire' ? V.vis[e.to] : e.k === 'cap' || e.k === 'found' ? V.vis[e.i] : false;
      if (!vis) continue;
      if (e.k === 'mv' || e.k === 'atk' || e.k === 'fire') {
        if (anim) { enqueue(e); shown = true; }
        else if (e.k !== 'mv') hitFx(e, t);
      } else if (e.k === 'die') {
        if (anim) { enqueue(e); shown = true; }
      } else if (e.k === 'cap' || e.k === 'found') {
        S.fx.push({ k: 'ring', i: e.i, t0: t, dur: anim ? 700 : 1, col: e.k === 'cap' ? S.pal.err : S.pal.accent });
      }
    }
    bumpDyn();
    return shown;
  }
  function enqueue(e) {
    if (e.k === 'mv') { var v = S.vp[e.id] || (S.vp[e.id] = { i: e.from, n: 0 }); v.n++; }
    S.aq.push(e);
  }
  function animBusy() { return !!(S.ac || S.aq.length); }
  function hitFx(e, t) {
    if (e.k === 'atk') {
      if (e.kind === 'civ') { S.fx.push({ k: 'num', i: e.to, t0: t, dur: 1100, text: 'Captured', col: S.pal.accent }); return; }
      if (e.dmgD) S.fx.push({ k: 'num', i: e.to, t0: t, dur: 1100, text: '−' + e.dmgD, big: true });
      if (e.dmgA) S.fx.push({ k: 'num', i: e.from, t0: t + 120, dur: 1100, text: '−' + e.dmgA });
      if (e.cap) S.fx.push({ k: 'num', i: e.to, t0: t + 200, dur: 1400, text: 'Captured', col: S.pal.accent, dy: -16 });
      S.fx.push({ k: 'ring', i: e.to, t0: t, dur: 420 });
    } else if (e.k === 'fire') {
      S.fx.push({ k: 'ring', i: e.to, t0: t, dur: 420 });
      S.fx.push({ k: 'num', i: e.to, t0: t, dur: 1100, text: '−' + e.dmg, big: true });
    }
  }
  function pump(t) {
    if (S.ac && t - S.ac.t0 >= S.ac.dur) { endAnim(S.ac); S.ac = null; }
    while (!S.ac && S.aq.length) {
      var e = S.aq.shift(), dur = 0, u = 0;
      if (e.k === 'mv') { dur = S.phase === 'ai' ? 120 : 85; u = e.id; }
      else if (e.k === 'atk') { dur = 300; u = e.id; hitFx(e, t + 120); }
      else if (e.k === 'fire') { dur = 260; hitFx(e, t); }
      else if (e.k === 'die') { S.fx.push({ k: 'ghost', i: e.i, t: e.t, p: e.p, t0: t, dur: 520 }); continue; }
      if (dur) { S.ac = { e: e, u: u, t0: t, dur: dur }; }
      else endAnim({ e: e });
    }
  }
  function endAnim(a) {
    var e = a.e;
    if (e.k === 'mv') { var v = S.vp[e.id]; if (v) { v.i = e.to; if (--v.n <= 0) delete S.vp[e.id]; } }
  }
  function flushAnims() {
    if (!S.ac && !S.aq.length) return;
    S.ac = null; S.aq = []; S.vp = {};
    invalidate();
  }

  // ---------------- selection ----------------
  function selUnit() {
    if (!S.sel || !S.g) return null;
    var u = S.g.unitById[S.sel];
    if (!u || u.dead || u.p !== S.view) { S.sel = 0; return null; }
    return u;
  }
  function uname(u) { return E.UNITS[u.t].name; }
  function select(id, center, keepMsg) {
    S.sel = id; S.pend = null; S.info = -1; S.arm = '';
    if (!keepMsg) S.msg = null;
    render();
    var u = selUnit();
    if (u && center && !onScreen(u.i, 48)) centerOn(u.i, true);
    else if (u) ensureVisible([u.i]);
    invalidate();
  }
  // Tiles the selected unit can reach this turn, the enemies it can hit now, and its standing route.
  function reachOf(u) {
    var key = u.id + ':' + u.i + ':' + u.mp + ':' + u.goal + ':' + S.dynVer;
    if (S.reachKey === key && S.reachVal) return S.reachVal;
    var g = S.g, ty = E.UNITS[u.t], reach = u.mp > 0 ? E.reachable(g, u) : {}, targets = [];
    if (u.mp > 0 && !ty.civ) {
      var buf = S.rbuf || (S.rbuf = new Int32Array(64)), n = E.rangeInto(g.geo, u.i, ty.rs > 0 ? ty.rng : 1, buf);
      for (var k = 0; k < n; k++) if (buf[k] !== u.i && !E.attackCheck(g, u, buf[k])) targets.push(buf[k]);
    }
    S.reachKey = key;
    S.reachVal = { reach: reach, targets: targets, goal: u.goal >= 0 ? E.pathArray(g, u, u.goal) : null };
    return S.reachVal;
  }
  function deselect(quiet) {
    S.sel = 0; S.pend = null; S.info = -1; S.arm = '';
    if (!quiet) { render(); invalidate(); }
  }
  function waiting() {
    var g = S.g, p = S.view, us = [], cs = [], k;
    for (k = 0; k < g.units.length; k++) { var u = g.units[k]; if (u.p === p && E.needsOrders(g, u)) us.push(u); }
    for (k = 0; k < g.cities.length; k++) { var c = g.cities[k]; if (c.p === p && !c.q.length) cs.push(c); }
    us.sort(function (a, b) { return a.id - b.id; });
    return { units: us, cities: cs };
  }
  function selectNext(auto, dir, noCenter) {
    if (S.phase !== 'human') return;
    var w = waiting(), list = w.units;
    if (!list.length) {
      deselect(true);
      if (!auto && w.cities.length) { openCity(w.cities[0].id, true); return; }
      if (auto) say(w.cities.length ? cityNameOf(w.cities[0].id) + ' has nothing to build: tap Next or the city.' : 'Everyone has orders. End the turn when you’re ready (Enter).');
      render(); invalidate(); return;
    }
    var k = 0, cur = S.sel;
    if (cur) {
      if (dir < 0) { for (k = list.length - 1; k >= 0 && list[k].id >= cur; k--); if (k < 0) k = list.length - 1; }
      else { for (k = 0; k < list.length && list[k].id <= cur; k++); if (k >= list.length) k = 0; }
    }
    select(list[k].id, !noCenter, auto);
  }
  function afterAct(u) {
    S.arm = '';
    if (!prefs.set.auto || !u || (!u.dead && E.needsOrders(S.g, u))) return;
    if (u.dead || u.mp <= 0 || u.fort || u.skip || u.goal >= 0) {
      S.afterAnim = function () { if (S && S.phase === 'human' && (!S.sel || S.sel === u.id)) selectNext(true); };
      if (!animBusy()) { var f = S.afterAnim; S.afterAnim = null; f(); }
    }
  }
  function say(text, tone) { S.msg = { text: text, tone: tone || '' }; }

  // ---------------- tapping the map ----------------
  function ownAt(i) {
    var g = S.g, p = S.view, m = g.mil[i] ? g.unitById[g.mil[i]] : null, c = g.civ[i] ? g.unitById[g.civ[i]] : null, ct = E.cityAt(g, i);
    return { mil: m && m.p === p ? m : null, civ: c && c.p === p ? c : null, city: ct && ct.p === p ? ct : null };
  }
  function tap(i) {
    if (!S.g) return;
    hideTip();
    if (S.phase !== 'human') { if (i >= 0 && (S.phase === 'ai' || S.phase === 'over')) { S.info = S.info === i ? -1 : i; render(); invalidate(); } return; }
    flushAnims();
    var g = S.g, u = selUnit();
    if (i < 0) { if (u) say('Let go of the ' + uname(u) + '.'); deselect(); return; }
    var o = ownAt(i);
    if (S.info >= 0 && !u) { S.info = -1; }
    if (u) {
      if (S.pend && S.pend.i === i && (S.pend.kind === 'move' || S.pend.kind === 'toward' || S.pend.kind === 'attack')) { commit(); return; }
      if (i === u.i) { cycleAt(i); return; }
      var same = E.UNITS[u.t].civ ? o.civ : o.mil;
      if (same) { select(same.id); return; }
      if (plan(u, i)) { render(); ensureVisible(S.pend.kind === 'move' ? [i] : [u.i, i]); invalidate(); return; }
      say('Let go of the ' + uname(u) + '.');
      deselect(); return;
    }
    if (o.mil || o.civ) {
      var pick = o.mil && (E.needsOrders(g, o.mil) || !o.civ || !E.needsOrders(g, o.civ)) ? o.mil : o.civ || o.mil;
      select(pick.id); return;
    }
    if (o.city) { openCity(o.city.id); return; }
    var V = g.players[S.view];
    if (V.known[i] && (V.mc[i] || (V.vis[i] && (g.mil[i] || g.civ[i])))) { S.info = i; S.msg = null; render(); invalidate(); return; }
    if (S.sheet && !S.wide) { closeSheet(); return; }
    S.info = -1; S.msg = null; render(); invalidate();
  }
  // Tapping your own stack again steps through it: fighter, Founders, the city, then nothing.
  function cycleAt(i) {
    var o = ownAt(i), items = [];
    if (o.mil) items.push({ u: o.mil.id }); if (o.civ) items.push({ u: o.civ.id }); if (o.city) items.push({ c: o.city.id });
    var k = -1;
    for (var j = 0; j < items.length; j++) if (items[j].u && items[j].u === S.sel) k = j;
    if (k < 0 && S.sheet && S.sheet.k === 'city') for (j = 0; j < items.length; j++) if (items[j].c === S.sheet.id) k = j;
    var nx = items[k + 1];
    if (!nx) { deselect(); if (S.sheet && S.sheet.k === 'city') closeSheet(); return; }
    if (nx.u) select(nx.u); else { deselect(true); openCity(nx.c); }
  }
  function enemyAt(i) {
    var g = S.g, V = g.players[S.view], p = S.view;
    if (!V.vis[i]) { var m = V.mc[i] && V.memo[V.mc[i]]; return m && m[1] !== p ? { city: 1, name: m[5] } : null; }
    var c = E.cityAt(g, i), m2 = E.unitAt(g, i), cv = E.civAt(g, i);
    if (c && c.p !== p) return { city: 1, name: c.name, p: c.p };
    if (m2 && m2.p !== p) return { unit: m2, p: m2.p };
    if (cv && cv.p !== p) return { unit: cv, p: cv.p };
    return null;
  }
  function plan(u, i) {
    var g = S.g, ty = E.UNITS[u.t], en = enemyAt(i), path;
    if (en && !ty.civ) {
      var why = E.attackCheck(g, u, i);
      if (!why) { S.pend = { i: i, kind: 'attack', pv: E.preview(g, u, i) }; S.msg = null; return true; }
      if (why !== 'moves') {
        path = E.pathArray(g, u, i, true);
        if (path && path.length) { S.pend = { i: i, kind: 'toward', path: path, why: why }; S.msg = null; return true; }
      }
      S.pend = { i: i, kind: 'no', why: why }; S.msg = null;
      return true;
    }
    if (en) return false;
    path = E.pathArray(g, u, i, false);
    if (!path || !path.length) return false;
    S.pend = { i: i, kind: 'move', path: path }; S.msg = null;
    return true;
  }
  function commit() {
    var p = S.pend, u = selUnit();
    if (!p || !u) return;
    S.pend = null;
    if (p.kind === 'attack') doAttack(u, p.i);
    else if (p.kind === 'move' || p.kind === 'toward') doMove(u, p.i, p.kind === 'toward');
  }

  // ---------------- actions ----------------
  var STOP = { spotted: 'Stopped: an enemy came into view.', blocked: 'Stopped: the way is blocked.', busy: 'Stopped short: a friendly unit holds that tile.', nopath: 'There’s no way there.' };
  function doMove(u, dest, toward) {
    flushAnims();
    var g = S.g, from = u.i;
    E.moveAlong(g, u, dest, toward);
    var why = g.why;
    drainEvents();
    if (why && STOP[why]) say(STOP[why], why === 'spotted' ? 'warn' : '');
    else if (u.goal >= 0) { var pa = E.pathArray(g, u, u.goal); say(uname(u) + ' is on the way: ' + (pa && pa.length ? plural(pa[pa.length - 1].turn + 1, 'more turn') : 'next turn') + '.'); }
    else if (u.i === from) say('Couldn’t move.');
    else S.msg = null;
    scheduleSave();
    afterAct(u);
    render(); invalidate();
  }
  function describeTarget(i) {
    var g = S.g, c = E.cityAt(g, i), m = E.unitAt(g, i), cv = E.civAt(g, i);
    if (c) return c.name;
    if (m) return realm(m.p) + ' ' + uname(m);
    if (cv) return realm(cv.p) + ' Founders';
    return 'the target';
  }
  function doAttack(u, t) {
    flushAnims();
    var g = S.g, name = describeTarget(t), r = E.attack(g, u, t);
    if (r.err) { say(E.ATK_WHY[r.err] || 'Can’t attack that.'); render(); return; }
    drainEvents();
    if (r.kind === 'civ') say('Captured the ' + name + '.');
    else if (r.kind === 'city') say(r.capture ? 'You took ' + name + '!' : r.atkDies ? 'Your ' + uname(u) + ' fell at ' + name + '.' : 'Hit ' + name + ' for ' + r.dmgD + (r.dmgA ? ', took ' + r.dmgA : '') + '.', r.atkDies ? 'bad' : '');
    else say(r.defDies ? name + ' destroyed' + (r.atkDies ? ', but your ' + uname(u) + ' fell too.' : '.') : r.atkDies ? 'Your ' + uname(u) + ' fell.' : 'Hit ' + name + ' for ' + r.dmgD + (r.dmgA ? ', took ' + r.dmgA : '') + '.', r.atkDies ? 'bad' : '');
    if (Cade.haptic) Cade.haptic(15);
    scheduleSave();
    if (g.over) { S.afterAnim = function () { if (S) afterTurnChange(); }; if (!animBusy()) { S.afterAnim = null; afterTurnChange(); } render(); invalidate(); return; }
    afterAct(u);
    render(); invalidate();
  }
  function doFound(u) {
    var g = S.g, r = E.found(g, u);
    if (r.err) { say(E.WHY[r.err] || 'Can’t settle here.', 'warn'); render(); return; }
    drainEvents();
    S.sel = 0; S.pend = null;
    if (Cade.haptic) Cade.haptic(12);
    say('Founded ' + r.city.name + '. Choose what it builds.');
    openCity(r.city.id);
    scheduleSave();
  }
  function doFortify(u) {
    E.fortify(S.g, u);
    say(u.fort ? uname(u) + ' fortified: +' + E.FORT + '% defense, and it heals while it rests.' : uname(u) + ' is awake.');
    scheduleSave(); afterAct(u); render(); invalidate();
  }
  function doSkip(u) { E.skip(S.g, u); S.msg = null; afterAct(u); render(); invalidate(); }
  function doDisband(u) {
    if (S.arm !== 'disband' + u.id) { S.arm = 'disband' + u.id; render(); return; }
    S.arm = ''; S.acting = true;
    var nm = uname(u);
    E.disband(S.g, u);
    S.acting = false;
    drainEvents(); deselect(true);
    say(nm + ' disbanded.');
    scheduleSave();
    if (S.g.over) { afterTurnChange(); return; }
    if (prefs.set.auto) selectNext(true);
    render(); invalidate();
  }
  function endTurnPress() {
    if (S.phase !== 'human') return;
    flushAnims();
    var w = waiting();
    if (prefs.set.confirm && (w.units.length || w.cities.length) && !(S.endArm && now() < S.endArm)) {
      S.endArm = now() + 4000;
      var bits = [];
      if (w.units.length) bits.push(plural(w.units.length, 'unit') + ' can still move');
      if (w.cities.length) bits.push(w.cities.length === 1 ? w.cities[0].name + ' has nothing to build' : plural(w.cities.length, 'city', 'cities') + ' have nothing to build');
      say(bits.join(' and ') + '. Press End turn again to end it anyway.', 'warn');
      win().setTimeout(function () { if (S && S.endArm && now() >= S.endArm) { S.endArm = 0; render(); } }, 4100);
      render(); return;
    }
    S.endArm = 0; S.sel = 0; S.pend = null; S.info = -1;
    if (S.sheet && S.sheet.k === 'city') S.sheet = null;
    try { E.endTurn(S.g); } catch (e) { console.error('Mossmarch end of turn', e); }
    drainEvents();
    afterTurnChange();
  }

  // ---------------- input: pointer, wheel, keys ----------------
  function local(e) { var r = S.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function onDown(e) {
    if (!S || !S.g || (e.pointerType === 'mouse' && e.button !== 0)) return;
    try { S.cv.setPointerCapture(e.pointerId); } catch (x) {}
    var p = local(e);
    S.ptrs[e.pointerId] = { x: p[0], y: p[1] };
    S.glide = null; S.fling = null;
    var ids = Object.keys(S.ptrs);
    if (ids.length === 1) {
      S.drag = { id: e.pointerId, x0: p[0], y0: p[1], cx0: S.cx, cy0: S.cy, moved: false, t0: now(), lx: p[0], ly: p[1], lt: now(), vx: 0, vy: 0, touch: e.pointerType !== 'mouse' };
      clearLP();
      if (e.pointerType !== 'mouse') S.lpT = win().setTimeout(function () { S.lpT = 0; if (S && S.drag && !S.drag.moved) { S.drag.lp = true; longPress(pickAt(S.drag.x0, S.drag.y0)); } }, 480);
    } else if (ids.length === 2) {
      clearLP();
      var a = S.ptrs[ids[0]], b = S.ptrs[ids[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      S.pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: S.z, wx: (mx - S.W / 2) / S.z + S.cx, wy: (my - S.H / 2) / S.z + S.cy };
      if (S.drag) S.drag.moved = true;
    }
  }
  function onMove(e) {
    if (!S || !S.g) return;
    var p = local(e), pt = S.ptrs[e.pointerId];
    if (!pt) {   // hovering with a mouse
      if (e.pointerType === 'mouse' && !e.buttons) hover(pickAt(p[0], p[1]), e);
      return;
    }
    pt.x = p[0]; pt.y = p[1];
    var ids = Object.keys(S.ptrs);
    if (S.pinch && ids.length >= 2) {
      var a = S.ptrs[ids[0]], b = S.ptrs[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      S.z = clamp(S.pinch.z0 * d / S.pinch.d0, ZMIN, ZMAX);
      S.cx = S.pinch.wx - (mx - S.W / 2) / S.z; S.cy = S.pinch.wy - (my - S.H / 2) / S.z;
      clampCam(); invalidate();
      return;
    }
    var dr = S.drag;
    if (!dr || dr.id !== e.pointerId) return;
    var dx = p[0] - dr.x0, dy = p[1] - dr.y0;
    if (!dr.moved && Math.hypot(dx, dy) > (dr.touch ? 10 : 5)) { dr.moved = true; clearLP(); hideTip(); }
    if (dr.moved) {
      S.cx = dr.cx0 - dx / S.z; S.cy = dr.cy0 - dy / S.z;
      var t = now(), dt = Math.max(1, t - dr.lt);
      dr.vx = 0.7 * dr.vx + 0.3 * (p[0] - dr.lx) / dt; dr.vy = 0.7 * dr.vy + 0.3 * (p[1] - dr.ly) / dt;
      dr.lx = p[0]; dr.ly = p[1]; dr.lt = t;
      clampCam(); invalidate();
    }
  }
  function onUp(e) {
    if (!S || !S.ptrs[e.pointerId]) return;
    var p = local(e);
    delete S.ptrs[e.pointerId];
    var ids = Object.keys(S.ptrs);
    if (S.pinch) {
      if (ids.length === 1) { var q = S.ptrs[ids[0]]; S.drag = { id: +ids[0], x0: q.x, y0: q.y, cx0: S.cx, cy0: S.cy, moved: true, t0: now(), lx: q.x, ly: q.y, lt: now(), vx: 0, vy: 0, touch: true }; }
      if (!ids.length) { S.pinch = null; S.drag = null; }
      if (ids.length < 2) S.pinch = null;
      return;
    }
    var dr = S.drag;
    S.drag = null; clearLP();
    if (!dr || dr.id !== e.pointerId || e.type === 'pointercancel') return;
    if (!dr.moved && !dr.lp) { tap(pickAt(p[0], p[1])); return; }
    var sp = Math.hypot(dr.vx, dr.vy);
    if (dr.moved && sp > 0.35 && now() - dr.lt < 80 && prefs.set.anim && !reduced()) { S.fling = { vx: dr.vx, vy: dr.vy, t: now() }; invalidate(); }
  }
  function clearLP() { if (S && S.lpT) { win().clearTimeout(S.lpT); S.lpT = 0; } }
  function onWheel(e) {
    if (!S || !S.g) return;
    e.preventDefault();
    var p = local(e), d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    zoomAt(Math.exp(-clamp(d, -300, 300) * 0.0022), p[0], p[1]);
    hideTip();
  }
  function longPress(i) {
    if (i < 0) return;
    if (Cade.haptic) Cade.haptic(10);
    S.info = i; S.pend = null; render(); invalidate();
  }
  // Desktop: resting the mouse on a tile shows its yields (also on long-press and right-click).
  function hover(i, e) {
    if (i === S.hover) { if (S.tipEl && !S.tipEl.hidden) placeTip(e); return; }
    S.hover = i;
    hideTip();
    if (S.tipT) win().clearTimeout(S.tipT);
    if (i >= 0) {
      var cx = e.clientX, cy = e.clientY;
      S.tipT = win().setTimeout(function () { S.tipT = 0; if (S && S.hover === i && !S.drag) showTip(i, cx, cy); }, 380);
    }
    invalidate();
  }
  function showTip(i, cx, cy) {
    var V = S.g.players[S.view];
    if (!V.known[i]) return;
    S.tipEl.innerHTML = tileInfoHtml(i, true);
    S.tipEl.hidden = false;
    placeTip({ clientX: cx, clientY: cy });
  }
  function placeTip(e) {
    var r = S.root.getBoundingClientRect(), t = S.tipEl, w = t.offsetWidth, h = t.offsetHeight;
    var x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
    if (x + w > r.width - 6) x = e.clientX - r.left - w - 14;
    if (y + h > r.height - 6) y = e.clientY - r.top - h - 14;
    t.style.transform = 'translate(' + Math.max(4, x) + 'px,' + Math.max(4, y) + 'px)';
  }
  function hideTip() { if (S && S.tipEl && !S.tipEl.hidden) S.tipEl.hidden = true; if (S && S.tipT) { win().clearTimeout(S.tipT); S.tipT = 0; } }

  function onKey(e) {
    if (!S || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!S.panel.isConnected) { teardown(); return; }
    if (Cade.isMinimized && Cade.isMinimized(S.panel)) return;
    var t = e.target, inPanel = S.panel.contains(t), doc = S.panel.ownerDocument;
    if (!inPanel && t !== doc.body && t !== doc.documentElement) return;   // typing elsewhere stays there
    var k = e.key, typing = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (k === 'Escape') {
      if (!inPanel && !S.sheet && !S.sel && S.info < 0 && !S.pend && S.overlay !== 'setup') return;
      e.preventDefault(); e.stopPropagation();
      escape();
      return;
    }
    if (!inPanel || typing) return;
    var onMap = t === S.stage || t === S.root || t === S.cv || t === doc.body;
    if (S.overlay) return;   // overlays are plain buttons: Tab / Enter / Space work as usual
    var kl = k.length === 1 ? k.toLowerCase() : k, u = selUnit(), step = 90;
    var pan = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }[kl];
    if (pan && (onMap || kl.length === 1)) { e.preventDefault(); S.glide = null; S.cx += pan[0] * step / S.z; S.cy += pan[1] * step / S.z; clampCam(); invalidate(); return; }
    if (k === '+' || k === '=') { e.preventDefault(); zoomAt(1.25, S.W / 2, S.H / 2); return; }
    if (k === '-' || k === '_') { e.preventDefault(); zoomAt(0.8, S.W / 2, S.H / 2); return; }
    if (S.phase !== 'human') { if (k === ' ' && S.phase === 'ai' && onMap) { e.preventDefault(); S.ff = true; render(); } return; }
    if (k === 'Tab' && onMap) { e.preventDefault(); selectNext(false, e.shiftKey ? -1 : 1); return; }
    if (k === 'Enter' && onMap) { e.preventDefault(); if (S.pend && (S.pend.kind === 'move' || S.pend.kind === 'toward' || S.pend.kind === 'attack')) commit(); else endTurnPress(); return; }
    if (k === ' ' && onMap) { e.preventDefault(); if (u) doSkip(u); else selectNext(false, 1); return; }
    if (kl === 'f' && u) { e.preventDefault(); doFortify(u); return; }
    if (kl === 'b' && u && E.UNITS[u.t].civ) { e.preventDefault(); doFound(u); return; }
    if (kl === 'c') { e.preventDefault(); var h = u ? u.i : homeTile(S.view); if (h >= 0) centerOn(h, true); return; }
    if (kl === 'h') { e.preventDefault(); var hh = homeTile(S.view); if (hh >= 0) centerOn(hh, true); return; }
  }
  // Escape: the closest thing first — a preview, the tile card, a sheet, the selection, then the panel.
  function escape() {
    hideTip();
    if (S.overlay === 'setup') { if (S.g && !S.g.over) { S.overlay = null; render(); invalidate(); } else if (S.g && S.g.over) { S.overlay = 'over'; render(); } else closePanel(); return; }
    if (S.overlay === 'over') { S.overlay = null; render(); invalidate(); return; }
    if (S.overlay) { closePanel(); return; }
    if (S.pend) { S.pend = null; S.msg = null; render(); invalidate(); return; }
    if (S.info >= 0) { S.info = -1; render(); invalidate(); return; }
    if (S.sheet) { closeSheet(); return; }
    if (S.sel) { deselect(); return; }
    closePanel();
  }

  // ---------------- DOM: keyed updates (a section is rewritten only when its markup changes) ----------------
  var IC = {
    menu: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    help: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.2 6.3a1.9 1.9 0 0 1 3.7.4c0 1.3-1.9 1.5-1.9 2.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="8" cy="11.6" r=".9" fill="currentColor"/></svg>',
    x: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    minus: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    home: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    map: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M1.8 3.6l4-1.4 4.4 1.6 4-1.4v10l-4 1.4-4.4-1.6-4 1.4z M5.8 2.2v10 M10.2 3.8v10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8h8M8 4.5L11.5 8 8 11.5M13.5 3.5v9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ff: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2.5 3.5L8 8l-5.5 4.5zM8 3.5L13.5 8 8 12.5z" fill="currentColor"/></svg>',
    up: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M8 1.6l1.9 4 4.4.5-3.3 3 .9 4.3L8 11.2l-3.9 2.2.9-4.3-3.3-3 4.4-.5z" fill="currentColor"/></svg>'
  };
  function setHtml(el, html) { if (el && el._hrk !== html) { el.innerHTML = html; el._hrk = html; return true; } return false; }
  function render() {
    if (!S) return;
    renderTop(); renderStatus(); renderBar(); renderCard(); renderSheet(); renderOverlay();
    S.ins = insets();
  }
  function viewer() { return S.phase === 'over' && S.fullV ? S.fullV : S.g.players[S.view]; }
  function cell(a, label, val, cls) { return '<button type="button" class="hr-c' + (cls ? ' ' + cls : '') + '" data-a="' + a + '"><i>' + label + '</i><b>' + val + '</b></button>'; }
  function signed(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }
  function renderTop() {
    var g = S.g;
    if (!g) { setHtml(S.topEl, ''); return; }
    var p = S.view, P = g.players[p], inc = E.income(g, p), nc = E.citiesOf(g, p).length;
    var html = '<button type="button" class="hr-c hr-realm" data-a="realms"><i>Realm</i><b>' + dot(p) + esc(P.name) + '</b></button>' +
      cell('realms', 'Turn', g.turn + (g.limit ? '<u>/' + g.limit + '</u>' : '')) +
      cell('treasury', 'Gold', P.gold + ' <u class="' + (inc < 0 ? 'dn' : 'up') + '">' + signed(inc) + '</u>') +
      cell('cities', 'Cities', String(nc)) +
      cell('realms', 'Score', String(E.score(g, p)), 'hr-c-score');
    setHtml(S.topEl, html);
  }
  function statusMsg() {
    var g = S.g;
    if (!g) return { text: S.loadMsg || 'Loading…' };
    if (S.phase === 'ai') return { text: realm(S.aiP) + ' is moving…' };
    if (S.phase === 'pass') return { text: 'Waiting for ' + realm(g.cur) + '…' };
    if (S.phase === 'over') return { text: overTitle() + '.' };
    if (S.msg) return S.msg;
    var u = selUnit();
    if (u) {
      var ty = E.UNITS[u.t];
      if (S.pend) {
        if (S.pend.kind === 'move') return { text: 'Tap the marked tile again (or Go) to move there.' };
        if (S.pend.kind === 'attack') return { text: 'Check the odds below; tap the target again (or Attack) to strike.' };
        if (S.pend.kind === 'toward') return { text: 'Tap again to close in. ' + (E.ATK_WHY[S.pend.why] || '') };
        return { text: E.ATK_WHY[S.pend.why] || 'Can’t do that from here.', tone: 'warn' };
      }
      if (S.info >= 0) return { text: 'Tile details. × or Escape closes them.' };
      if (ty.civ) { var fw = E.foundCheck(g, u.p, u.i); return { text: fw ? E.WHY[fw] + ' Tap a tile to walk there.' : 'A fine spot? Found a city here (B), or tap a tile to walk on.' }; }
      if (u.mp <= 0) return { text: uname(u) + ' has no moves left this turn.' };
      return { text: 'Tap a tile to plan a route, or a red-ringed enemy to see the odds.' };
    }
    var w = waiting();
    if (w.units.length) return { text: 'Your turn · ' + plural(w.units.length, 'unit') + ' waiting for orders. Tab or Next picks one.' };
    if (w.cities.length) return { text: w.cities[0].name + ' has nothing to build. Tap Next.', tone: 'warn' };
    return { text: 'Everyone has orders. End the turn when you’re ready (Enter).' };
  }
  function renderStatus() {
    var m = statusMsg(), n = S.g && S.newsLog[S.view] ? S.newsLog[S.view].length : 0, fresh = S.phase === 'human' ? S.newsNow.length : 0;
    var html = '<span class="hr-msg' + (m.tone ? ' hr-t-' + m.tone : '') + '">' + (S.g && S.phase !== 'over' ? dot(S.phase === 'ai' ? S.aiP : S.g.cur) : '') + '<span>' + esc(m.text) + '</span></span>' +
      (n ? '<button type="button" class="hr-news" data-a="log">Reports' + (fresh ? ' <u>' + fresh + '</u>' : '') + '</button>' : '');
    setHtml(S.nowEl, html);
  }
  function renderBar() {
    var html = '', g = S.g;
    if (!g || S.phase === 'load') html = '';
    else if (S.phase === 'ai') {
      var pr = S.run ? Math.round(S.run.progress() * 100) : 100;
      html = '<div class="hr-ai"><span class="hr-ai-t">' + dot(S.aiP) + esc(realm(S.aiP)) + ' is moving…</span><span class="hr-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pr + '"><i style="width:' + pr + '%"></i></span>' +
        '<button type="button" class="hr-b" data-a="ff"' + (S.ff ? ' aria-pressed="true"' : '') + '>' + IC.ff + '<span>' + (S.ff ? 'Skipping' : 'Fast-forward') + '</span></button></div>';
    } else if (S.phase === 'over') {
      html = '<span class="hr-sp"></span><button type="button" class="hr-b" data-a="new">New game</button><button type="button" class="hr-b hr-primary" data-a="summary">Results</button>';
    } else if (S.phase === 'human') {
      var w = waiting(), nU = w.units.length, armed = S.endArm && now() < S.endArm;
      var nextLabel = nU ? 'Next unit' : w.cities.length ? 'Next city' : 'Next';
      html = '<button type="button" class="hr-b" data-a="next"' + (nU || w.cities.length ? '' : ' aria-disabled="true"') + ' title="Next unit (Tab)">' + IC.next + '<span>' + nextLabel + '</span>' + (nU ? '<u>' + nU + '</u>' : '') + '</button>' +
        '<span class="hr-sp"></span>' +
        '<button type="button" class="hr-b hr-primary' + (armed ? ' hr-armed' : '') + (!nU && !w.cities.length ? ' hr-ready' : '') + '" data-a="end" title="End turn (Enter)">' + (armed ? 'End anyway' : 'End turn') + '</button>';
    }
    setHtml(S.barEl, html);
  }

  // ---- the card over the map: the selected unit, its plan or combat odds, or a tile's details ----
  function renderCard() {
    var html = '';
    if (S.g && S.phase !== 'load' && S.phase !== 'pass') {
      if (S.info >= 0) html = '<div class="hr-ch"><b>' + esc(tileTitle(S.info)) + '</b><span class="hr-sp"></span><button type="button" class="hr-x" data-a="info-x" aria-label="Close" title="Close (Esc)">' + IC.x + '</button></div>' + tileInfoHtml(S.info, false);
      else if (S.phase === 'human') { var u = selUnit(); if (u) html = unitCard(u); }
    }
    var changed = setHtml(S.cardEl, html);
    if (S.cardEl.hidden !== !html) { S.cardEl.hidden = !html; changed = true; }
    if (changed) invalidate();
  }
  function stat(label, val, cls) { return '<span class="hr-kv' + (cls ? ' ' + cls : '') + '"><i>' + label + '</i><b>' + val + '</b></span>'; }
  function unitCard(u) {
    var g = S.g, ty = E.UNITS[u.t], o = ownAt(u.i), h = '';
    var role = { civ: 'Settlers', scout: 'Explorer', melee: 'Infantry', ranged: 'Ranged', mounted: 'Mounted', siege: 'Siege', heavy: 'Heavy infantry', naval: 'Boat' }[ty.role] || '';
    h += '<div class="hr-ch">' + dot(u.p) + '<b>' + esc(ty.name) + '</b><i class="hr-role">' + role + '</i>';
    if (u.fort) h += '<span class="hr-chip">Fortified</span>';
    if (u.goal >= 0) h += '<span class="hr-chip">Orders</span>';
    h += '<span class="hr-sp"></span><button type="button" class="hr-x" data-a="desel" aria-label="Let go" title="Let go (Esc)">' + IC.x + '</button></div>';
    h += '<div class="hr-kvs">';
    if (!ty.civ) h += stat('Strength', ty.s + (ty.rs ? ' <u>· ranged ' + ty.rs + ', ' + ty.rng + ' tiles</u>' : ''));
    h += stat('Moves', u.mp + '<u>/' + ty.m + '</u>') + stat('Health', u.hp, u.hp < 100 ? (u.hp > 60 ? '' : u.hp > 30 ? 'hr-warn' : 'hr-bad') : '') + '</div>';
    var pd = S.pend;
    if (pd && pd.kind === 'attack') h += combatHtml(pd.pv, u, pd.i);
    else if (pd && (pd.kind === 'move' || pd.kind === 'toward')) {
      var last = pd.path[pd.path.length - 1], turns = last.turn + 1;
      h += '<div class="hr-plan"><span>' + (pd.kind === 'toward' ? 'Close in on ' + esc(describeTarget(pd.i)) + ' · ' : 'Move · ') + '<b>' + (turns === 1 ? 'this turn' : turns + ' turns') + '</b>' +
        (pd.kind === 'toward' && pd.why ? '<u>' + esc(E.ATK_WHY[pd.why] || '') + '</u>' : '') + '</span><button type="button" class="hr-b hr-primary" data-a="go">Go</button></div>';
    } else if (pd && pd.kind === 'no') {
      h += '<div class="hr-plan hr-t-warn"><span>' + esc(E.ATK_WHY[pd.why] || 'Can’t attack that from here.') + '</span></div>';
    } else h += '<p class="hr-info">' + esc(ty.info) + '</p>';
    if (pd && pd.kind !== 'no') return h;   // a plan or the odds: one clear action, × or Escape to back out
    var acts = [];
    if (ty.civ) {
      var fw = E.foundCheck(g, u.p, u.i);
      acts.push('<button type="button" class="hr-b' + (fw || pd ? '' : ' hr-primary') + '" data-a="found"' + (fw ? ' aria-disabled="true" title="' + esc(E.WHY[fw]) + '"' : ' title="Found a city here (B)"') + '>Found city</button>');
    }
    if (u.goal >= 0) acts.push('<button type="button" class="hr-b" data-a="cancel">Cancel orders</button>');
    if (!ty.civ) acts.push('<button type="button" class="hr-b" data-a="fort" title="Fortify (F)">' + (u.fort ? 'Wake' : 'Fortify') + '</button>');
    acts.push('<button type="button" class="hr-b" data-a="skip" title="Skip this turn (Space)"' + (u.mp > 0 && !u.skip ? '' : ' aria-disabled="true"') + '>Skip</button>');
    var other = ty.civ ? o.mil : o.civ;
    if (other) acts.push('<button type="button" class="hr-b" data-a="sel" data-id="' + other.id + '">' + esc(uname(other)) + '</button>');
    if (o.city) acts.push('<button type="button" class="hr-b" data-a="city" data-id="' + o.city.id + '">' + esc(o.city.name) + '</button>');
    var armed = S.arm === 'disband' + u.id;
    acts.push('<button type="button" class="hr-b hr-quiet' + (armed ? ' hr-danger' : '') + '" data-a="disband">' + (armed ? 'Disband?' : 'Disband') + '</button>');
    h += '<div class="hr-acts">' + acts.join('') + '</div>';
    return h;
  }
  function modsText(base, mods) {
    var bits = base.map(function (b) { return esc(b[0]) + ' ' + b[1]; });
    mods.forEach(function (m) { bits.push(esc(m[0]) + ' ' + (m[1] >= 0 ? '+' : '−') + Math.abs(m[1]) + '%'); });
    return bits.join(' · ');
  }
  function hpBar(a, b) {
    return '<span class="hr-hp"><i style="width:' + b + '%"></i><s style="left:' + b + '%;width:' + Math.max(0, a - b) + '%"></s></span>';
  }
  function combatHtml(pv, u, t) {
    if (!pv || pv.err) return '<div class="hr-plan hr-t-warn"><span>' + esc(E.ATK_WHY[pv && pv.err] || 'Can’t attack.') + '</span></div>';
    if (pv.kind === 'civ') return '<div class="hr-cb"><div class="hr-cb-h"><i>Capture</i><b>' + esc(describeTarget(t)) + '</b><span class="hr-res hr-t-good">No fight</span></div>' +
      '<p class="hr-info">Founders can’t fight back: they join your side.</p><div class="hr-acts"><button type="button" class="hr-b hr-primary" data-a="go">Capture</button></div></div>';
    var res = pv.capture ? ['City falls', 'good'] : pv.defDies && pv.atkDies ? ['Both fall', 'warn'] : pv.defDies ? ['Destroyed', 'good'] : pv.atkDies ? ['You fall', 'bad'] : pv.ranged ? ['Safe shot', ''] : ['Both hurt', ''];
    var ty = E.UNITS[u.t], h = '<div class="hr-cb">';
    h += '<div class="hr-cb-h"><i>' + (pv.ranged ? 'Shoot' : 'Attack') + '</i><b>' + esc(describeTarget(t)) + '</b><span class="hr-res' + (res[1] ? ' hr-t-' + res[1] : '') + '">' + res[0] + '</span></div>';
    h += '<div class="hr-cb-r"><span class="hr-who">You</span><b class="hr-str" title="Attack strength">' + pv.A.toFixed(1) + '</b>' + hpBar(pv.atkHp0, pv.atkHp) + '<span class="hr-hpn">' + pv.atkHp0 + ' → <b>' + pv.atkHp + '</b></span></div>';
    h += '<div class="hr-mods">' + modsText([[ty.name, pv.base]], pv.aMods) + '</div>';
    h += '<div class="hr-cb-r"><span class="hr-who">Them</span><b class="hr-str" title="Defense strength">' + pv.D.toFixed(1) + '</b>' + hpBar(pv.defHp0, pv.defHp) + '<span class="hr-hpn">' + pv.defHp0 + ' → <b>' + pv.defHp + '</b></span></div>';
    h += '<div class="hr-mods">' + modsText(pv.dBase || [], pv.dMods) + '</div>';
    h += '<div class="hr-acts"><button type="button" class="hr-b hr-primary hr-atk" data-a="go">' + (pv.ranged ? 'Shoot' : 'Attack') + '</button><span class="hr-hint">Damage is exact: no dice.</span></div></div>';
    return h;
  }
  function tileTitle(i) {
    var g = S.g, V = viewer();
    if (!V.known[i]) return 'Unexplored';
    var t = E.TER[g.ter[i]], bits = [t.name];
    if (g.riv[i]) bits.push('river');
    if (g.res[i]) bits.push(E.RES[g.res[i]].name);
    return bits.join(' · ');
  }
  function tileInfoHtml(i, tip) {
    var g = S.g, V = viewer(), h = '';
    if (tip) h += '<b class="hr-tip-t">' + esc(tileTitle(i)) + '</b>';
    if (!V.known[i]) return h + '<p class="hr-info">No one from your realm has been here yet.</p>';
    var T = E.TER[g.ter[i]], y = E.tileYield(g, i, null, { f: 0, p: 0, g: 0 });
    h += '<div class="hr-kvs">' + stat('Food', y.f) + stat('Production', y.p) + stat('Gold', y.g) +
      stat('Moves', T.water ? 'boats' : g.ter[i] === E.T.MOUNT ? '—' : T.cost) + (T.def ? stat('Defense', '+' + T.def + '%') : '') + '</div>';
    if (!tip) h += '<p class="hr-info">' + esc(T.info) + (g.res[i] ? ' ' + esc(E.RES[g.res[i]].name) + ' adds ' + resText(E.RES[g.res[i]]) + '.' : '') + (g.riv[i] ? ' The river adds 1 gold.' : '') + '</p>';
    var o = V.vis[i] ? E.ownerAt(g, i) : V.kown[i];
    var lines = [];
    if (o >= 0) { var cid = g.tc[i], cn = V.vis[i] && cid ? g.cityById[cid].name : ''; lines.push(dot(o) + esc(realm(o)) + ' land' + (cn ? ' (' + esc(cn) + ')' : '')); }
    var c = V.vis[i] ? E.cityAt(g, i) : null, m = !c && V.mc[i] ? V.memo[V.mc[i]] : null;
    if (c) lines.push(dot(c.p) + '<b>' + esc(c.name) + '</b> · ' + plural(c.pop, 'citizen') + ' · strength ' + E.cityStr(g, c) + (c.b.walls ? ' · walls' : '') + (c.hp < 100 ? ' · health ' + c.hp : ''));
    else if (m) lines.push(dot(m[1]) + '<b>' + esc(m[5]) + '</b> · last seen with ' + plural(m[2], 'citizen'));
    if (V.vis[i]) {
      [E.unitAt(g, i), E.civAt(g, i)].forEach(function (u) {
        if (!u) return;
        var ty = E.UNITS[u.t];
        lines.push(dot(u.p) + esc(realm(u.p)) + ' ' + esc(ty.name) + (ty.civ ? '' : ' · strength ' + ty.s) + ' · health ' + u.hp + (u.fort ? ' · fortified' : ''));
      });
    } else lines.push('<span class="hr-faint">Seen before: not in sight now.</span>');
    if (lines.length) h += '<div class="hr-lines">' + lines.map(function (l) { return '<div>' + l + '</div>'; }).join('') + '</div>';
    return h;
  }
  function resText(R) { var b = []; if (R.f) b.push(R.f + ' food'); if (R.p) b.push(R.p + ' production'); if (R.g) b.push(R.g + ' gold'); return b.join(' and '); }

  // ---------------- sheets ----------------
  function openSheet(k, id) { S.sheet = { k: k, id: id }; hideTip(); render(); invalidate(); }
  function toggleSheet(k) { if (S.sheet && S.sheet.k === k) closeSheet(); else openSheet(k); }
  function closeSheet() { S.sheet = null; render(); invalidate(); try { S.stage.focus({ preventScroll: true }); } catch (e) {} }
  function openCity(id, center) {
    var c = S.g.cityById[id];
    if (!c) return;
    S.sel = 0; S.pend = null; S.info = -1;
    openSheet('city', id);
    if (center || !onScreen(c.i, 40)) centerOn(c.i, true);
  }
  function renderSheet() {
    var sh = S.sheet, html = '', title = '';
    if (sh && (S.g || sh.k === 'menu' || sh.k === 'help')) {
      if (sh.k === 'city') { var c = S.g.cityById[sh.id]; if (!c || c.p !== S.view) { S.sheet = null; sh = null; } else { title = cityTitle(c); html = cityHtml(c); } }
      else if (sh.k === 'menu') { title = 'Game'; html = menuHtml(); }
      else if (sh.k === 'help') { title = 'How to play'; html = helpHtml(); }
      else if (sh.k === 'log') { title = 'Reports'; html = logHtml(); }
      else if (sh.k === 'realms') { title = 'Realms'; html = realmsHtml(); }
      else if (sh.k === 'treasury') { title = 'Treasury'; html = treasuryHtml(); }
      else if (sh.k === 'cities') { title = 'Your cities'; html = citiesHtml(); }
    }
    var was = !S.sheetEl.hidden;
    setHtml(S.sheetTitle, title);
    var body = S.sheetBody, st = body.scrollTop;
    if (setHtml(body, html)) body.scrollTop = st;
    S.sheetEl.hidden = !html;
    S.sheetEl.setAttribute('data-k', sh ? sh.k : '');
    S.root.classList.toggle('hr-sheet-on', !S.sheetEl.hidden);
    if (was !== !S.sheetEl.hidden) { if (S.wide) layout(); invalidate(); }
  }
  function cityTitle(c) { return '<span class="hr-ct">' + dot(c.p) + esc(c.name) + (c.cap >= 0 ? '<span class="hr-cap" title="Capital">' + IC.star + '</span>' : '') + '</span>'; }
  function yLines(lines) { return '<div class="hr-yl">' + lines.map(function (l) { return '<div><span>' + esc(l[0]) + '</span><b>' + signed(l[1]) + '</b></div>'; }).join('') + '</div>'; }
  function cityHtml(c) {
    var g = S.g, y = E.cityYield(g, c, true), mine = S.phase === 'human' && g.cur === S.view, h = '', P = g.players[c.p], lines = [];
    var str = E.cityStr(g, c, lines);
    h += '<div class="hr-kvs hr-city-kv">' + stat('Citizens', c.pop) + stat('Strength', str) + stat('Health', c.hp, c.hp < 100 ? 'hr-warn' : '') + stat('Tiles', c.work.length + '<u>/' + (c.tiles.length - 1) + ' worked</u>') + '</div>';
    // yields with their reasons (tap a row to open it)
    var gt = y.surplus > 0 ? 'grows in ' + plural(y.grow, 'turn') : y.surplus < 0 ? 'starving: shrinks in ' + plural(-y.grow, 'turn') : 'not growing';
    var rows = [
      ['f', 'Food', signed(y.surplus), c.food + '/' + y.need + ' · ' + gt, y.lines.f, y.surplus < 0 ? 'hr-bad' : ''],
      ['p', 'Production', String(y.p), c.q[0] === 'trade' ? 'all into trade goods' : 'a turn', y.lines.p, ''],
      ['g', 'Gold', '+' + y.g, 'a turn, before upkeep', y.lines.g, ''],
      ['s', 'Defense', String(str), 'shoots ' + (c.b.walls ? 2 : 1) + ' tile' + (c.b.walls ? 's' : '') + ' at the end of your turn', lines, '']
    ];
    h += '<div class="hr-ys">' + rows.map(function (r) {
      var open = S.openY[r[0]];
      return '<div class="hr-y' + (open ? ' open' : '') + '"><button type="button" class="hr-yh" data-a="ytog" data-id="' + r[0] + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<i class="hr-y-' + r[0] + '">' + r[1] + '</i><b class="' + r[5] + '">' + r[2] + '</b><span>' + esc(r[3]) + '</span><span class="hr-chev">' + IC.down + '</span></button>' +
        (open ? yLines(r[4]) : '') + '</div>';
    }).join('') + '</div>';
    if (y.surplus > 0) h += '<div class="hr-grow"><i style="width:' + Math.min(100, Math.round(c.food / y.need * 100)) + '%"></i></div>';
    // production
    h += '<div class="hr-sec"><div class="hr-sec-h"><i>Building</i><span class="hr-sp"></span>' + (c.q.length ? '<u>' + c.q.length + '/5 queued</u>' : '') + '</div>';
    if (!c.q.length) h += '<p class="hr-empty">Nothing in production. Pick something below: a city with an empty queue wastes its work.</p>';
    else {
      var pr = Math.max(1, y.p), cum = -c.prod;
      c.q.forEach(function (id, k) {
        var it = E.ITEM[id], cost = E.itemCost(g, c.p, id), isTrade = id === 'trade';
        cum += cost;
        var turns = isTrade ? 0 : Math.max(1, Math.ceil(cum / pr));
        h += '<div class="hr-q' + (k === 0 ? ' hr-q0' : '') + '"><div class="hr-q-t"><b>' + esc(it.d.name) + '</b>' +
          '<span>' + (isTrade ? '+' + y.trade + ' gold a turn while first' : (k === 0 ? Math.min(c.prod, cost) + '/' + cost + ' · ' : '') + plural(turns, 'turn')) + '</span>' +
          (k === 0 && !isTrade ? '<span class="hr-qbar"><i style="width:' + Math.min(100, Math.round(c.prod / cost * 100)) + '%"></i></span>' : '') + '</div>';
        if (mine) h += '<span class="hr-q-b"><button type="button" data-a="q-up" data-k="' + k + '" aria-label="Move up"' + (k ? '' : ' aria-disabled="true"') + '>' + IC.up + '</button>' +
          '<button type="button" data-a="q-down" data-k="' + k + '" aria-label="Move down"' + (k < c.q.length - 1 ? '' : ' aria-disabled="true"') + '>' + IC.down + '</button>' +
          '<button type="button" data-a="q-del" data-k="' + k + '" aria-label="Remove">' + IC.x + '</button></span>';
        h += '</div>';
      });
      var bc = E.buyCost(g, c);
      if (mine && bc > 0) h += '<div class="hr-buy"><button type="button" class="hr-b" data-a="buy"' + (P.gold >= bc ? '' : ' aria-disabled="true"') + '>Buy now · ' + bc + ' gold</button><u>' + (P.gold >= bc ? 'Finishes it at the start of your next turn.' : 'You have ' + P.gold + ' gold.') + '</u></div>';
    }
    h += '</div>';
    if (mine) {
      var opts = E.buildOptions(g, c);
      h += '<div class="hr-sec"><div class="hr-sec-h"><i>Add to the queue</i></div><div class="hr-opts">' + opts.map(function (o) {
        var dis = o.why && o.why !== 'queued' ? o.why : c.q.length >= 5 ? 'full' : o.why === 'queued' ? 'queued' : '';
        var note = { need: 'Needs a workshop', coast: 'Needs a coastal city', queued: 'In the queue', full: 'Queue is full' }[dis] || '';
        return '<button type="button" class="hr-opt hr-k-' + o.kind + '" data-a="q-add" data-id="' + o.id + '"' + (dis ? ' aria-disabled="true"' : '') + '>' +
          '<span class="hr-opt-t"><b>' + esc(o.name) + '</b><span>' + (o.kind === 'p' ? 'gold' : o.cost + ' · ' + plural(o.turns, 'turn')) + '</span></span>' +
          '<u>' + esc(note || o.info) + '</u></button>';
      }).join('') + '</div></div>';
      h += '<div class="hr-sec"><div class="hr-sec-h"><i>Citizens favor</i></div><div class="hr-seg" role="group" aria-label="Citizens favor">' + FOCUS.map(function (f) {
        return '<button type="button" data-a="focus" data-id="' + f[0] + '" aria-pressed="' + (c.focus === f[0]) + '">' + f[1] + '</button>';
      }).join('') + '</div></div>';
    }
    var bl = E.BLD.filter(function (b) { return c.b[b.id]; });
    h += '<div class="hr-sec"><div class="hr-sec-h"><i>Buildings</i></div>' + (bl.length ? '<div class="hr-chips">' + bl.map(function (b) { return '<span class="hr-chip" title="' + esc(b.info) + '">' + esc(b.name) + '</span>'; }).join('') + '</div>' : '<p class="hr-empty">None yet. Walls and a granary are good first picks.</p>') + '</div>';
    h += '<p class="hr-foot">The map shows this city’s tiles: lit ones are worked; dots are food, squares production, diamonds gold.</p>';
    return h;
  }
  function citiesHtml() {
    var g = S.g, list = E.citiesOf(g, S.view);
    if (!list.length) return '<p class="hr-empty">No cities yet. Select your Founders and press Found city (B) on good land: grassland and rivers feed a city, forests and hills build it.</p>';
    return '<div class="hr-list">' + list.map(function (c) {
      var y = E.cityYield(g, c, false), cur = c.q[0] ? E.ITEM[c.q[0]].d.name : '';
      return '<button type="button" class="hr-li" data-a="city" data-id="' + c.id + '"><span class="hr-li-t">' + dot(c.p) + '<b>' + esc(c.name) + '</b>' + (c.cap >= 0 ? '<span class="hr-cap">' + IC.star + '</span>' : '') + '</span>' +
        '<span class="hr-li-s">' + plural(c.pop, 'citizen') + ' · ' + (cur ? esc(cur) : '<span class="hr-t-warn">nothing to build</span>') + ' · +' + y.p + ' production</span></button>';
    }).join('') + '</div>';
  }
  function realmsHtml() {
    var g = S.g, h = '<div class="hr-list">';
    g.players.forEach(function (P, p) {
      var who = p === S.view ? 'You' : P.k === 'human' ? 'Human' : 'CPU · ' + E.DIFF[P.d].name;
      h += '<div class="hr-li hr-li-static"><span class="hr-li-t">' + dot(p) + '<b>' + esc(P.name) + '</b><u>' + who + '</u>' + (P.alive ? '' : '<span class="hr-chip hr-chip-bad">Fallen</span>') + '</span>' +
        '<span class="hr-li-s">Score <b>' + E.score(g, p) + '</b> · ' + plural(E.citiesOf(g, p).length, 'city', 'cities') + '</span></div>';
    });
    h += '</div><p class="hr-foot">Win by holding every original capital (or by being the last realm standing).' + (g.limit ? ' After turn ' + g.limit + ' the highest score wins.' : '') +
      ' Score: 5 a city, 2 a citizen, 2 a building, 1 for every 5 tiles of land.</p><p class="hr-foot">Seed <b class="hr-mono">' + E.seedCode(g.seed) + '</b> · ' + E.SIZES[g.size].name + ' map</p>';
    return h;
  }
  function treasuryHtml() {
    var g = S.g, p = S.view, P = g.players[p], list = E.citiesOf(g, p), tot = 0, h = '<div class="hr-yl hr-yl-big">';
    list.forEach(function (c) { var gg = E.cityYield(g, c, false).g; tot += gg; h += '<div><span>' + esc(c.name) + '</span><b>+' + gg + '</b></div>'; });
    var n = E.unitsOf(g, p).filter(function (u) { return !E.UNITS[u.t].civ; }).length, free = 2 + list.length, up = E.upkeep(g, p);
    h += '<div><span>Upkeep: ' + plural(n, 'fighting unit') + ', ' + free + ' free</span><b>' + signed(-up) + '</b></div>';
    h += '<div class="hr-yl-sum"><span>Each turn</span><b>' + signed(tot - up) + '</b></div></div>';
    h += '<p class="hr-foot">Every fighting unit beyond the free ones costs 1 gold a turn, and 2 beyond twice that. If the treasury runs dry a unit leaves. Gold can rush a build (3 gold per missing production) and Trade goods turn production into gold.</p>';
    h += '<p class="hr-foot">Treasury: <b>' + P.gold + ' gold</b></p>';
    return h;
  }
  function logHtml() {
    var L = (S.newsLog[S.view] || []).slice().reverse();
    if (!L.length) return '<p class="hr-empty">Nothing to report yet. News about your cities and borders shows up here at the start of each turn.</p>';
    return '<div class="hr-list">' + L.map(function (n, k) {
      return '<button type="button" class="hr-li hr-news-li' + (n.tone ? ' hr-t-' + n.tone : '') + '" data-a="news" data-k="' + (L.length - 1 - k) + '"' + (n.i >= 0 ? '' : ' aria-disabled="true"') + '><span class="hr-li-s"><u>Turn ' + n.turn + '</u> ' + esc(n.text) + '</span></button>';
    }).join('') + '</div>';
  }
  function menuHtml() {
    var g = S.g, h = '', meta = slotMeta();
    if (g) h += '<div class="hr-sec"><div class="hr-sec-h"><i>This game</i></div><p class="hr-foot">' + E.SIZES[g.size].name + ' map · seed <b class="hr-mono">' + E.seedCode(g.seed) + '</b> · turn ' + g.turn + (g.limit ? ' of ' + g.limit : '') + '. It saves itself every turn.</p></div>';
    h += '<div class="hr-sec"><div class="hr-sec-h"><i>Save slots</i></div><div class="hr-slots">';
    for (var k = 0; k < NSLOTS; k++) {
      var m = meta[k], armL = S.arm === 'load' + k, armS = S.arm === 'save' + k;
      h += '<div class="hr-slot"><span class="hr-slot-t"><b>Slot ' + (k + 1) + '</b><u>' + (m ? 'Turn ' + m.turn + ' · ' + esc(E.SIZES[m.size] ? E.SIZES[m.size].name : '') + ' · ' + (m.rivals) + (m.rivals === 1 ? ' rival' : ' rivals') + (m.over ? ' · finished' : '') + ' · ' + ago(m.at) : 'Empty') + '</u></span>' +
        (g && !g.over && S.phase === 'human' ? '<button type="button" class="hr-b' + (armS ? ' hr-danger' : '') + '" data-a="slot-save" data-k="' + k + '">' + (armS ? 'Replace?' : 'Save') + '</button>' : '') +
        (m ? '<button type="button" class="hr-b' + (armL ? ' hr-danger' : '') + '" data-a="slot-load" data-k="' + k + '">' + (armL ? 'Load?' : 'Load') + '</button>' : '') + '</div>';
    }
    h += '</div></div>';
    h += '<div class="hr-sec"><div class="hr-sec-h"><i>Settings</i></div>' +
      tog('anim', 'Animate moves and battles', 'Off, or with reduced motion, everything happens at once.') +
      tog('auto', 'Jump to the next unit', 'After a unit has its orders, select the next one waiting.') +
      tog('confirm', 'Ask before ending a turn early', 'When units can still move or a city has nothing to build.') + '</div>';
    h += '<div class="hr-acts hr-acts-end"><button type="button" class="hr-b" data-a="help">How to play</button><button type="button" class="hr-b hr-primary" data-a="new">New game…</button></div>';
    return h;
  }
  function tog(k, label, note) {
    var on = !!prefs.set[k];
    return '<button type="button" class="hr-tog" role="switch" aria-checked="' + on + '" data-a="set" data-id="' + k + '"><span class="hr-tog-t"><b>' + label + '</b><u>' + note + '</u></span><span class="hr-sw" aria-hidden="true"><i></i></span></button>';
  }
  function helpHtml() {
    return '<div class="hr-help">' +
      '<p><b>Goal.</b> Take every rival capital (the cities with a star), or have the highest score when the turn limit comes. A realm with no cities and no Founders is out.</p>' +
      '<p><b>Moving.</b> Tap a unit to select it; lit tiles are reachable this turn. Tap a tile to see the route (numbered circles mark where each turn ends), then tap it again or press Go. Forests and hills cost 2 moves; mountains block. Ending next to an enemy stops you (its zone of control), except for Pathfinders.</p>' +
      '<p><b>Fighting.</b> Red rings mark enemies you can hit now. Tapping one shows the exact result before you commit: there are no dice. Hills, forests, fortifying (+25%) and walls help defenders; each friend beside the target adds 10% to a melee attack. Slingers and Stonethrowers shoot 2 tiles and take no damage back. Only melee units capture cities; a city at 0 health falls.</p>' +
      '<p><b>Cities.</b> Founders settle on dry land at least 4 tiles from any city. Each citizen works one tile; food grows the city, production builds the queue, gold pays upkeep and can buy the current build. Cities heal and shoot the nearest enemy at the end of your turn.</p>' +
      '<p><b>Fog.</b> Dim tiles are remembered, not seen: cities there show as you last saw them. Unexplored land is blank.</p>' +
      '<p><b>Keys.</b> Arrows or WASD pan · + and − zoom · Tab next unit · F fortify · Space skip · B found a city · C center · Enter go or end the turn · Escape steps back.</p>' +
      '<p><b>Touch.</b> Drag to pan, pinch to zoom, long-press a tile for its details. Tap your own unit again to step through what stands there.</p></div>';
  }

  // ---------------- overlays: setup, pass the device, results, loading ----------------
  function overTitle() {
    var g = S.g, o = g.over;
    if (!o) return '';
    if (o.w < 0) return 'No realm stands';
    var me = g.players[o.w].k === 'human' && humansCount() === 1;
    return o.why === 'fallen' ? 'Your realm has fallen' : me ? 'You win' : realm(o.w) + ' wins';
  }
  function humansCount() { var n = 0; S.g.players.forEach(function (P) { if (P.k === 'human') n++; }); return n; }
  function overReason() {
    var g = S.g, o = g.over;
    if (!o) return '';
    var n = o.w >= 0 ? realm(o.w) : '';
    if (o.why === 'capitals') return n + ' holds every original capital (turn ' + o.turn + ').';
    if (o.why === 'conquest') return 'Only ' + n + ' remains (turn ' + o.turn + ').';
    if (o.why === 'score') return 'Time’s up after turn ' + o.turn + ': ' + n + ' leads on score.';
    if (o.why === 'fallen') return 'No human realm stands. ' + n + ' leads the rest.';
    return '';
  }
  function renderOverlay() {
    var o = S.overlay, html = '';
    if (o === 'load') html = '<div class="hr-ov-in hr-center"><p class="hr-faint">' + esc(S.loadMsg || 'Loading…') + '</p></div>';
    else if (o === 'error') html = '<div class="hr-ov-in hr-center"><p>' + esc(S.loadMsg || 'Something went wrong.') + '</p><button type="button" class="hr-b" data-a="retry">Try again</button></div>';
    else if (o === 'setup') html = setupHtml();
    else if (o === 'pass') {
      var p = S.g.cur;
      html = '<div class="hr-ov-in hr-center hr-pass"><i class="hr-micro">Turn ' + S.g.turn + '</i><h2>' + dot(p) + esc(realm(p)) + '’s turn</h2>' +
        '<p>Hand the device to ' + esc(realm(p)) + '. The map stays hidden until they’re ready.</p><button type="button" class="hr-b hr-primary hr-big" data-a="pass-go">Start ' + esc(realm(p)) + '’s turn</button></div>';
    } else if (o === 'over') html = overHtml();
    var changed = setHtml(S.ovlEl, html);
    S.ovlEl.hidden = !html;
    S.root.classList.toggle('hr-has-ovl', !!html);
    if (changed && o === 'setup') { var inp = S.ovlEl.querySelector('.hr-seed input'); if (inp && S.setup) inp.value = S.setup.seed || ''; }
    if (changed && o === 'over') drawChart();
    if (changed && html) { var f = S.ovlEl.querySelector('.hr-primary'); if (f && !S.coarse) { try { f.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function setupHtml() {
    var st = S.setup, sz = E.SIZES[st.size], h = '<div class="hr-ov-in hr-setup">';
    h += '<div class="hr-brand"><svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><path d="M20 3l14.7 8.5v17L20 37 5.3 28.5v-17z" fill="var(--ws-green-bg)" stroke="var(--ws-green-fg)" stroke-width="1.6"/><path d="M11 27l6-9 4 5 3-4 6 8z" fill="var(--ws-green-fg)"/></svg>' +
      '<div><h2>Mossmarch</h2><p>Found cities in the marsh country, grow them, and take every rival capital, or lead on score when time runs out.</p></div></div>';
    if (S.g && !S.g.over) h += '<div class="hr-resume"><span>A game is in progress (turn ' + S.g.turn + '). Starting a new one replaces its autosave; keep it in a save slot first if you want it.</span><button type="button" class="hr-b" data-a="back">Back to it</button></div>';
    h += '<div class="hr-f"><i class="hr-micro">Map</i><div class="hr-seg" role="group" aria-label="Map size">' + ['S', 'M', 'L'].map(function (k) {
      return '<button type="button" data-a="size" data-id="' + k + '" aria-pressed="' + (st.size === k) + '">' + E.SIZES[k].name + '</button>';
    }).join('') + '</div><u>' + sz.W + '×' + sz.H + ' tiles · ' + sz.limit + ' turns · ' + SIZE_TIME[st.size] + '</u></div>';
    h += '<div class="hr-f"><i class="hr-micro">Realms</i><div class="hr-seats">';
    h += '<div class="hr-seat"><span class="hr-seat-n">' + dot(0) + E.COLORS[0].name + '</span><span class="hr-you">You</span></div>';
    for (var s = 1; s < 4; s++) {
      h += '<div class="hr-seat"><span class="hr-seat-n">' + dot(s) + E.COLORS[s].name + '</span><div class="hr-seg hr-seg-s" role="group" aria-label="' + E.COLORS[s].name + '">' + SEATS.map(function (v) {
        return '<button type="button" data-a="seat" data-k="' + s + '" data-id="' + v + '" aria-pressed="' + (st.seats[s] === v) + '">' + SEAT_NAME[v] + '</button>';
      }).join('') + '</div></div>';
    }
    h += '</div><u>Easy rivals are slow to arm; Hard ones get +25% yields (they see no more than you do). Human seats share this device: the map hides between turns.</u></div>';
    h += '<div class="hr-f"><i class="hr-micro">Seed</i><div class="hr-seed"><input type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="12" placeholder="Random" aria-label="Map seed"><button type="button" class="hr-b" data-a="dice">New seed</button></div><u>The same seed and map size always make the same map.</u></div>';
    h += '<div class="hr-acts hr-acts-end"><button type="button" class="hr-b hr-primary hr-big" data-a="start">Start</button></div></div>';
    return h;
  }
  function overHtml() {
    var g = S.g, o = g.over, h = '<div class="hr-ov-in hr-over">';
    h += '<i class="hr-micro">Game over · turn ' + o.turn + '</i><h2>' + (o.w >= 0 ? dot(o.w) : '') + esc(overTitle()) + '</h2><p>' + esc(overReason()) + '</p>';
    h += '<div class="hr-chart-w"><canvas class="hr-chart" aria-label="Score by turn"></canvas></div>';
    h += '<div class="hr-tbl-w"><table class="hr-tbl"><thead><tr><th>Realm</th><th>Score</th><th>Cities</th><th>Largest</th><th class="hr-xc">Built</th><th>Won</th><th class="hr-xc">Lost</th><th class="hr-xc">Taken</th></tr></thead><tbody>';
    var order = g.players.map(function (P, p) { return p; }).sort(function (a, b) { return E.score(g, b) - E.score(g, a); });
    order.forEach(function (p) {
      var P = g.players[p], st = P.st;
      h += '<tr' + (p === o.w ? ' class="hr-win"' : '') + '><td>' + dot(p) + esc(P.name) + '<u>' + (P.k === 'human' ? 'human' : E.DIFF[P.d].name.toLowerCase()) + '</u></td><td><b>' + E.score(g, p) + '</b></td><td>' + E.citiesOf(g, p).length + '</td><td>' + st.peak + '</td><td class="hr-xc">' + st.built + '</td><td>' + st.killed + '</td><td class="hr-xc">' + st.lost + '</td><td class="hr-xc">' + st.captured + '</td></tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="hr-acts hr-acts-end"><button type="button" class="hr-b" data-a="view-map">See the map</button><button type="button" class="hr-b" data-a="rematch">Same map again</button><button type="button" class="hr-b hr-primary" data-a="new">New game</button></div></div>';
    return h;
  }
  // A small line chart: each realm's score per turn, its final value at the line's end.
  function drawChart() {
    var cv = S.ovlEl.querySelector('.hr-chart');
    if (!cv) return;
    var g = S.g, w = Math.max(200, Math.floor(cv.parentNode.clientWidth)), h = 132, dpr = S.dpr || 1, P = S.pal;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = 1, mx = 5;
    g.players.forEach(function (Pl) { n = Math.max(n, Pl.sc.length); Pl.sc.forEach(function (v) { if (v > mx) mx = v; }); });
    var l = 30, r = 36, t = 10, b = 20, W = w - l - r, H = h - t - b;
    mx = Math.ceil(mx / 10) * 10;
    ctx.font = '10px ' + P.font; ctx.fillStyle = P.muted; ctx.strokeStyle = P.border; ctx.lineWidth = 1;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    [0, 0.5, 1].forEach(function (f) {
      var y = Math.round(t + H - f * H) + 0.5;
      ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(l + W, y); ctx.stroke();
      ctx.fillText(String(Math.round(mx * f)), l - 6, y);
    });
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('turn 1', l + 12, t + H + 6); ctx.fillText('turn ' + n, l + W - 14, t + H + 6);
    var order = g.players.map(function (Pl, p) { return p; }).sort(function (a, b) { return (g.over && a === g.over.w) - (g.over && b === g.over.w); });
    order.forEach(function (p) {
      var sc = g.players[p].sc;
      if (!sc.length) return;
      ctx.beginPath();
      sc.forEach(function (v, k) { var x = l + (n === 1 ? 0 : k / (n - 1) * W), y = t + H - v / mx * H; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.strokeStyle = P.own[p].fg; ctx.lineWidth = g.over && p === g.over.w ? 2.5 : 1.75; ctx.lineJoin = 'round'; ctx.stroke();
      var lx = l + (n === 1 ? 0 : (sc.length - 1) / (n - 1) * W), ly = t + H - sc[sc.length - 1] / mx * H;
      ctx.fillStyle = P.own[p].ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '600 10px ' + P.font;
      ctx.fillText(String(sc[sc.length - 1]), lx + 5, ly);
    });
  }

  // ---------------- buttons ----------------
  function act(a, el) {
    if (!S) return;
    var id = el ? el.getAttribute('data-id') : null, kk = el ? +el.getAttribute('data-k') : 0, g = S.g, u = g ? selUnit() : null;
    var off = el && el.getAttribute('aria-disabled') === 'true';
    if (off && a !== 'found') return;
    hideTip();
    switch (a) {
      case 'menu': case 'help': case 'log': case 'realms': case 'treasury': case 'cities':
        if (!g && a !== 'help' && a !== 'menu') return;
        toggleSheet(a); return;
      case 'sheet-x': closeSheet(); return;
      case 'zin': zoomAt(1.25, S.W / 2, S.H / 2); return;
      case 'zout': zoomAt(0.8, S.W / 2, S.H / 2); return;
      case 'home': { var h = u ? u.i : homeTile(S.view); if (h >= 0) centerOn(h, true); return; }
      case 'mini': S.miniEl.hidden = !S.miniEl.hidden; sset('cade-hexrealms-mini', S.miniEl.hidden ? '0' : '1'); el.setAttribute('aria-pressed', String(!S.miniEl.hidden)); S.miniDirty = true; invalidate(); return;
      case 'next': selectNext(false, 1); return;
      case 'end': endTurnPress(); return;
      case 'ff': S.ff = true; flushAnims(); renderBar(); return;
      case 'desel': deselect(); return;
      case 'info-x': S.info = -1; render(); invalidate(); return;
      case 'go': commit(); return;
      case 'found': if (u) doFound(u); return;
      case 'fort': if (u) doFortify(u); return;
      case 'skip': if (u) doSkip(u); return;
      case 'disband': if (u) doDisband(u); return;
      case 'cancel': if (u) { u.goal = -1; S.msg = null; scheduleSave(); render(); invalidate(); } return;
      case 'sel': if (id) select(+id); return;
      case 'city': if (id) { if (S.sheet && S.sheet.k === 'cities') S.sheet = null; openCity(+id, true); } return;
      case 'news': {
        var L = S.newsLog[S.view] || [], n = L[kk];
        if (n && n.i >= 0) { if (!S.wide) S.sheet = null; render(); centerOn(n.i, true); }
        return;
      }
      case 'ytog': S.openY[id] = !S.openY[id]; renderSheet(); return;
      case 'q-add': case 'q-up': case 'q-down': case 'q-del': case 'buy': case 'focus': cityAct(a, id, kk); return;
      case 'set': prefs.set[id] = prefs.set[id] ? 0 : 1; savePrefs(); render(); invalidate(); return;
      case 'slot-save': slotSave(kk); return;
      case 'slot-load': slotLoad(kk); return;
      case 'new': showSetup(); return;
      case 'back': S.overlay = null; render(); invalidate(); return;
      case 'size': S.setup.size = id; render(); return;
      case 'seat': S.setup.seats[kk] = id; render(); return;
      case 'dice': { var inp = S.ovlEl.querySelector('.hr-seed input'); S.setup.seed = E.seedCode((Math.random() * 4294967296) >>> 0); if (inp) inp.value = S.setup.seed; return; }
      case 'start': startNew(S.setup); return;
      case 'pass-go': beginHumanTurn(); try { S.stage.focus({ preventScroll: true }); } catch (e) {} return;
      case 'view-map': S.overlay = null; S.sheet = null; render(); invalidate(); return;
      case 'summary': S.overlay = 'over'; render(); return;
      case 'rematch': {
        var players = g.players.map(function (P) { return { k: P.k, d: P.d }; });
        var g2 = E.newGame({ seed: g.seed, size: g.size, players: players, limit: g.limit });
        S.noSave = false; startGame(g2); return;
      }
      case 'retry': boot(); return;
    }
  }
  function cityAct(a, id, k) {
    var g = S.g, c = S.sheet && S.sheet.k === 'city' ? g.cityById[S.sheet.id] : null;
    if (!c || c.p !== S.view || S.phase !== 'human' || g.cur !== S.view) return;
    if (a === 'q-add') {
      var why = E.queueAdd(g, c, id);
      if (why) { say({ need: 'That needs a workshop in this city first.', coast: 'Only a coastal city can build that.', full: 'The queue holds 5 items.', queued: 'It’s already in the queue.' }[why] || 'Can’t build that here.', 'warn'); renderStatus(); return; }
    } else if (a === 'q-up') E.queueMove(g, c, k, -1);
    else if (a === 'q-down') E.queueMove(g, c, k, 1);
    else if (a === 'q-del') E.queueRemove(g, c, k);
    else if (a === 'buy') {
      var r = E.buy(g, c);
      if (r === 'gold') { say('Not enough gold.', 'warn'); renderStatus(); return; }
      if (!r) { say('Bought: ' + E.ITEM[c.q[0]].d.name + ' is ready at the start of your next turn.'); if (Cade.haptic) Cade.haptic(10); }
    } else if (a === 'focus') { c.focus = id; E.chooseWork(g, c); bumpDyn(); }
    scheduleSave();
    render(); invalidate();
  }
  function slotSave(k) {
    var g = S.g, meta = slotMeta();
    if (!g || S.phase !== 'human') return;
    if (meta[k] && S.arm !== 'save' + k) { S.arm = 'save' + k; renderSheet(); return; }
    S.arm = '';
    idbSet(SLOT_KEY + k, { app: 'mossmarch', when: Date.now(), game: E.serialize(g), ui: { view: S.view, news: S.newsLog } }).then(function () {
      meta[k] = describe(g);
      sset(META_KEY, JSON.stringify(meta));
      if (!S) return;
      say('Saved in slot ' + (k + 1) + '.'); render();
    });
  }
  function slotLoad(k) {
    if (S.g && !S.g.over && S.arm !== 'load' + k) { S.arm = 'load' + k; renderSheet(); return; }
    S.arm = '';
    idbGet(SLOT_KEY + k).then(function (o) {
      if (!S) return;
      var g = parseSave(o, true);
      if (!g) return;
      S.noSave = false;
      startGame(g, o.ui || {});
      S.saveDirty = true; flushSave();
      say('Loaded slot ' + (k + 1) + '.'); render();
    });
  }
  function parseSave(o, loud) {
    if (!o || !o.game) { if (loud) toast('That save is empty or damaged.', 'error'); return null; }
    try { return E.deserialize(o.game); }
    catch (e) {
      if (loud) toast(/newer/.test(e && e.message) ? 'That game was saved by a newer version of the app.' : 'That save is damaged.', 'error');
      return null;
    }
  }
  function showSetup() {
    var su = prefs.setup;
    S.setup = { size: su.size, seats: su.seats.slice(), seed: '' };
    S.overlay = 'setup'; S.sheet = null; S.sel = 0; S.pend = null; S.info = -1;
    render(); invalidate();
  }
  function startNew(st) {
    var players = [{ k: 'human' }];
    for (var s = 1; s < 4; s++) { var v = st.seats[s]; if (v === 'off') continue; players.push(v === 'human' ? { k: 'human' } : { k: 'cpu', d: v }); }
    if (players.length < 2) { toast('Pick at least one rival.'); return; }
    var inp = S.ovlEl.querySelector('.hr-seed input');
    if (inp) st.seed = inp.value.trim();
    var seed = st.seed ? E.codeSeed(st.seed) : (Math.random() * 4294967296) >>> 0, g;
    try { g = E.newGame({ seed: seed, size: st.size, players: players }); }
    catch (e) { console.error(e); toast('Couldn’t make that map. Try another seed.', 'error'); return; }
    prefs.setup = { size: st.size, seats: st.seats.slice(), seed: '' };
    savePrefs();
    S.noSave = false;
    S.newsLog = {};
    startGame(g);
  }

  // ---------------- the frame loop (runs only while something moves) ----------------
  function running() { return !!S && S.panel.isConnected && !S.panel.ownerDocument.hidden && !(Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function invalidate() { if (S) { S.need = true; schedule(); } }
  function schedule() { if (!S || S.raf || !running()) return; S.rafW = win(); S.raf = S.rafW.requestAnimationFrame(frame); }
  function frame() {
    if (!S) return;
    S.raf = 0;
    if (!running()) return;
    var t = now(), busy = false;
    if (S.glide) {
      var a = clamp((t - S.glide.t0) / S.glide.dur, 0, 1), q = 1 - Math.pow(1 - a, 3);
      S.cx = S.glide.x0 + (S.glide.x1 - S.glide.x0) * q; S.cy = S.glide.y0 + (S.glide.y1 - S.glide.y0) * q;
      if (a >= 1) { S.glide = null; clampCam(); }
      busy = true; S.need = true;
    }
    if (S.fling) {
      var dt = Math.min(50, t - S.fling.t), dec = Math.exp(-dt / 200);
      S.fling.t = t;
      S.cx -= S.fling.vx * dt / S.z; S.cy -= S.fling.vy * dt / S.z;
      S.fling.vx *= dec; S.fling.vy *= dec;
      clampCam();
      if (Math.hypot(S.fling.vx, S.fling.vy) < 0.02) S.fling = null;
      busy = true; S.need = true;
    }
    if (S.g) {
      pump(t);
      if (animBusy()) { busy = true; S.need = true; }
      else if (S.afterAnim) { var f = S.afterAnim; S.afterAnim = null; f(); }
      if (S.phase === 'ai') { var a0 = S.perf ? now() : 0; aiTick(); if (S && S.perf) S.perf.ai.push(+(now() - a0).toFixed(1)); busy = true; S.need = true; }
      if (S.fx.length) { busy = true; S.need = true; }
    }
    if (S && S.need) { S.need = false; var d0 = S.perf ? now() : 0; draw(); if (S.perf) S.perf.fr.push(+(now() - d0).toFixed(1)); }
    if (S && busy) schedule();
    else if (S && S.need) schedule();
  }

  // ---------------- open / close ----------------
  function bindWin() {
    unbindWin();
    var w = win(), d = S.panel.ownerDocument;
    S.bound = { w: w, d: d };
    d.addEventListener('visibilitychange', S.onVis);
    d.addEventListener('keydown', S.onKey, true);
    w.addEventListener('pagehide', S.onHide);
    w.addEventListener('resize', S.onResize);
    try { S.ro = new w.ResizeObserver(function () { if (S) S.onResize(); }); S.ro.observe(S.stage); } catch (e) { S.ro = null; }
  }
  function unbindWin() {
    var b = S && S.bound;
    if (!b) return;
    b.d.removeEventListener('visibilitychange', S.onVis);
    b.d.removeEventListener('keydown', S.onKey, true);
    b.w.removeEventListener('pagehide', S.onHide);
    b.w.removeEventListener('resize', S.onResize);
    if (S.ro) { S.ro.disconnect(); S.ro = null; }
    S.bound = null;
  }
  function teardown() {
    if (!S) return;
    var s = S;
    try { flushSave(); } catch (e) {}
    if (s.raf) { try { (s.rafW || win()).cancelAnimationFrame(s.raf); } catch (e) {} s.raf = 0; }
    clearLP(); hideTip();
    if (s.saveT) { try { win().clearTimeout(s.saveT); } catch (e) {} }
    if (s.resizeT) { try { win().clearTimeout(s.resizeT); } catch (e) {} }
    unbindWin();
    if (s.themeObs) s.themeObs.disconnect();
    clearChunks();
    s.cv.width = 0; s.cv.height = 0; if (s.mini) { s.mini.width = 0; s.mini.height = 0; }
    s.g = null;
    S = null;
  }
  function closePanel() {
    var p = S ? S.panel : document.getElementById(PANEL_ID), x = p && p.querySelector('.cade-panel-x');
    if (x) { x.click(); if (!S) return; }
    teardown();
    if (p) p.remove();
  }
  // Load the engine, then the autosave (or show the setup).
  function boot() {
    S.phase = 'load'; S.overlay = 'load'; S.loadMsg = 'Loading…';
    render();
    loadEngine(function (eng) {
      if (!S) return;
      if (!eng) { S.overlay = 'error'; S.loadMsg = 'Couldn’t load the game files. Check the connection and try again.'; render(); return; }
      readTheme();
      idbGet(AUTO_KEY).then(function (o) {
        if (!S) return;
        var g = o && o.app === 'mossmarch' ? parseSave(o, false) : null;
        if (o && o.game && !g) toast('The saved game couldn’t be opened; starting fresh.', 'error');
        layout();
        if (g) startGame(g, o.ui || {});
        else { S.phase = 'setup'; showSetup(); }
      });
    });
  }
  function open() {
    if (Cade.closeAllMenus) Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel();
      return;
    }
    loadPrefs();
    var miniOn = sget('cade-hexrealms-mini') !== '0';
    var body = '<div class="hr" tabindex="-1">' +
      '<div class="hr-top" role="group" aria-label="Your realm"></div>' +
      '<div class="hr-now" aria-live="polite"></div>' +
      '<div class="hr-main"><div class="hr-stage" tabindex="0" aria-label="Map. Arrow keys pan, plus and minus zoom, Tab picks the next unit, Enter ends the turn, Escape steps back.">' +
      '<canvas class="hr-cv"></canvas>' +
      '<div class="hr-mini"' + (miniOn ? '' : ' hidden') + '><canvas aria-label="Overview map: tap to jump"></canvas></div>' +
      '<div class="hr-zoom"><button type="button" data-a="zin" aria-label="Zoom in" title="Zoom in (+)">' + IC.plus + '</button><button type="button" data-a="zout" aria-label="Zoom out" title="Zoom out (−)">' + IC.minus + '</button>' +
      '<button type="button" data-a="home" aria-label="Center" title="Center on the selection or your capital (C)">' + IC.home + '</button>' +
      '<button type="button" data-a="mini" aria-label="Overview map" aria-pressed="' + miniOn + '" title="Overview map">' + IC.map + '</button></div>' +
      '<div class="hr-card" hidden></div><div class="hr-tip" hidden></div></div>' +
      '<div class="hr-sheet" hidden><div class="hr-sh-head"><span class="hr-sh-t"></span><button type="button" class="hr-x" data-a="sheet-x" aria-label="Close" title="Close (Esc)">' + IC.x + '</button></div><div class="hr-sh-body"></div></div></div>' +
      '<div class="hr-bar"></div>' +
      '<div class="hr-ovl" hidden></div></div>';
    var p = Cade.mkPanel(PANEL_ID, NAME, body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    var head = p.querySelector('.cade-panel-head'), hb = document.createElement('div');
    hb.className = 'hr-hb';
    hb.innerHTML = '<button type="button" data-a="help" title="How to play" aria-label="How to play">' + IC.help + '</button><button type="button" data-a="menu" title="Saves, settings, new game" aria-label="Game menu">' + IC.menu + '</button>';
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-popbtn') || p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    var root = p.querySelector('.hr'), mm = window.matchMedia;
    S = {
      panel: p, root: root, stage: root.querySelector('.hr-stage'), cv: root.querySelector('.hr-cv'),
      miniEl: root.querySelector('.hr-mini'), mini: root.querySelector('.hr-mini canvas'),
      topEl: root.querySelector('.hr-top'), nowEl: root.querySelector('.hr-now'), barEl: root.querySelector('.hr-bar'),
      cardEl: root.querySelector('.hr-card'), tipEl: root.querySelector('.hr-tip'),
      sheetEl: root.querySelector('.hr-sheet'), sheetTitle: root.querySelector('.hr-sh-t'), sheetBody: root.querySelector('.hr-sh-body'),
      ovlEl: root.querySelector('.hr-ovl'),
      g: null, phase: 'load', overlay: 'load', view: 0, sel: 0, pend: null, info: -1, sheet: null, msg: null,
      cx: 0, cy: 0, z: 26, W: 0, H: 0, dpr: 0, wide: false, coarse: !!(mm && mm('(pointer: coarse)').matches),
      chunks: new Map(), dynVer: 0, dynBuilt: -1, dyn: null, miniDirty: true,
      ptrs: {}, drag: null, pinch: null, hover: -1, fx: [], aq: [], ac: null, vp: {}, news: {}, newsNow: [], newsLog: {},
      openY: {}, arm: '', endArm: 0, raf: 0, need: false
    };
    S.ctx = S.cv.getContext('2d');
    S.mctx = S.mini.getContext('2d');
    p._onClose = teardown;
    S.onVis = function () { if (!S) return; if (S.panel.ownerDocument.hidden) flushSave(); else invalidate(); };
    S.onHide = function () { flushSave(); };
    S.onKey = onKey;
    S.onResize = function () {
      if (!S) return;
      var w = win();
      if (S.resizeT) w.clearTimeout(S.resizeT);
      S.resizeT = w.setTimeout(function () { if (!S) return; S.resizeT = 0; S.wide = S.root.clientWidth >= 700; layout(); render(); if (S.overlay === 'over') drawChart(); }, 60);
    };
    bindWin();
    p.addEventListener('cade-panel-minimize', function () { if (S && S.panel === p) flushSave(); });
    p.addEventListener('cade-panel-restore', function () {
      if (!S || S.panel !== p) return;
      win().requestAnimationFrame(function () { if (!S || S.panel !== p) return; S.W = 0; layout(); invalidate(); });
    });
    ['cade-panel-popout', 'cade-panel-popin'].forEach(function (ty) {
      p.addEventListener(ty, function () {
        if (!S || S.panel !== p) return;
        bindWin(); if (S.g) readTheme(); clearChunks(); bumpDyn(); S.W = 0; layout(); render(); invalidate();
      });
    });
    try {
      S.themeObs = new MutationObserver(function () { if (S && S.g) { readTheme(); clearChunks(); bumpDyn(); S.miniImg = null; render(); invalidate(); if (S.overlay === 'over') drawChart(); } });
      S.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}
    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    hb.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (b && S) act(b.getAttribute('data-a'), b); });
    S.cv.addEventListener('pointerdown', onDown);
    S.cv.addEventListener('pointermove', onMove);
    S.cv.addEventListener('pointerup', onUp);
    S.cv.addEventListener('pointercancel', onUp);
    S.cv.addEventListener('pointerleave', function (e) { if (S && e.pointerType === 'mouse' && !S.ptrs[e.pointerId]) { S.hover = -1; hideTip(); invalidate(); } });
    S.cv.addEventListener('wheel', onWheel, { passive: false });
    S.cv.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (!S || !S.g) return;
      var q = local(e), i = pickAt(q[0], q[1]);
      if (S.sel || S.pend) { deselect(); return; }
      if (i >= 0) longPress(i);
    });
    var miniDrag = false;
    S.mini.addEventListener('pointerdown', function (e) { if (!S || !S.g) return; e.preventDefault(); miniDrag = true; try { S.mini.setPointerCapture(e.pointerId); } catch (x) {} var r = S.mini.getBoundingClientRect(); miniTo(e.clientX - r.left, e.clientY - r.top); });
    S.mini.addEventListener('pointermove', function (e) { if (!S || !miniDrag) return; var r = S.mini.getBoundingClientRect(); miniTo(e.clientX - r.left, e.clientY - r.top); });
    ['pointerup', 'pointercancel'].forEach(function (ty) { S.mini.addEventListener(ty, function () { miniDrag = false; }); });
    ['gesturestart', 'gesturechange'].forEach(function (ty) { p.addEventListener(ty, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); });
    root.addEventListener('click', function (e) {
      if (!S) return;
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !root.contains(b)) return;
      var a = b.getAttribute('data-a');
      if (a) act(a, b);
    });
    root.addEventListener('input', function (e) { if (S && S.setup && e.target.matches && e.target.matches('.hr-seed input')) S.setup.seed = e.target.value; });
    root.addEventListener('keydown', function (e) { if (S && e.key === 'Enter' && e.target.matches && e.target.matches('.hr-seed input')) { e.preventDefault(); startNew(S.setup); } });
    S.wide = root.clientWidth >= 700;
    layout();
    boot();
    if (!S.coarse) { try { S.stage.focus({ preventScroll: true }); } catch (e) {} }
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Hex conquest: found cities, grow them and take every rival capital — vs up to 3 CPU realms or hot-seat',
    icon: '🗺️',
    tags: 'game,strategy,4x,hex,conquest,turn-based,civilization,empire,war,map,cpu,hot-seat,board,fun',
    open: open,
    _engine: function () { return E; },
    _debug: {   // for browser checks
      state: function () {
        if (!S) return null;
        var u = S.g && selUnit();
        return { phase: S.phase, overlay: S.overlay, turn: S.g && S.g.turn, cur: S.g && S.g.cur, view: S.view, sel: S.sel, selTile: u ? u.i : -1, pend: S.pend && { i: S.pend.kind === 'x' ? 0 : S.pend.i, kind: S.pend.kind },
          sheet: S.sheet && S.sheet.k, info: S.info, z: S.z, cx: S.cx, cy: S.cy, msg: statusMsg().text, over: S.g && S.g.over, anim: animBusy(), raf: !!S.raf, ff: !!S.ff, glide: !!S.glide };
      },
      game: function () { return S && S.g; },
      screen: function (i) { if (!S || !S.g) return null; cen(i); var r = S.cv.getBoundingClientRect(); return { x: r.left + sx(C2[0]), y: r.top + sy(C2[1]) }; },
      center: function (i) { if (S && S.g) { centerOn(i, false); S.glide = null; } },
      start: function (o) {
        if (!S || !E) return;
        S.setup = { size: o.size || 'S', seats: o.seats || ['human', 'normal', 'off', 'off'], seed: o.seed || '' };
        var inp = S.ovlEl.querySelector('.hr-seed input'); if (inp) inp.value = S.setup.seed;
        startNew(S.setup);
      },
      win: function (p, why) { if (!S || !S.g) return; E.forceWin(S.g, p == null ? S.view : p, why || 'capitals'); afterTurnChange(); },
      redraw: function () { if (S) { S.need = true; draw(); } },
      reveal: function () { if (!S || !S.g) return; var V = S.g.players[S.view]; V.known.fill(1); V.vis.fill(1); bumpDyn(); invalidate(); },
      perf: function (on) { if (!S) return null; var r = S.perf; S.perf = on ? { fr: [], ch: [], ai: [] } : null; return r; },
      zoom: function (z) { if (S) { S.z = clamp(z, ZMIN, ZMAX); clampCam(); invalidate(); } }
    }
  });
})();
