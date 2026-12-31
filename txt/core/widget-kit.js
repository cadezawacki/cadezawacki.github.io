/* The widget kit: everything a phone-first widget needs around its own idea.
 *
 * A widget whose manifest entry says "kit": true finds it as window.CadeKit as
 * soon as its open() runs: core sends for this file and widget-kit.css along
 * with the widget's own. Nothing here runs at a start of the app.
 *
 *   Cade.registerWidget({ name: 'Hello', …, open: function () {
 *     var K = window.CadeKit;
 *     var F = K.panel({ id: 'hello', title: '👋 Hello', html: '<div class="ck-stage"></div>' });
 *     if (!F) return;          // it was open: now closed, or back from the dock
 *     …
 *   } });
 *
 * The panel fills the screen under the menu bar on a phone and has the size asked
 * for on a desktop; it follows rotation, the keyboard, a dragged edge, snapping,
 * its own window and the widget's own page. What is added through the frame (F.on,
 * F.later, F.every, F.loop, F.awake, F.camera …) is gone when the panel closes.
 * All of it is described in txt/docs/cade-api.md, "The widget kit".
 *
 * Without a page (tests: require('../../core/widget-kit.js')) only the first part is there.
 */
(function () {
  'use strict';
  const PAGE = typeof document !== 'undefined';
  if (PAGE && window.CadeKit) return;
  const K = { version: 1 };

  // =========================================================================
  // Numbers, days, words, merging — no page needed
  // =========================================================================
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pad = n => (n < 10 ? '0' : '') + n;

  // A number (32 bits) from a text: the same one on every device.
  function hash(s) {
    let h = 2166136261;
    s = String(s);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return (h ^ (h >>> 13)) >>> 0;
  }
  // Chance that can be repeated: rng('queens:2026-12-29') gives everybody the same
  // numbers from 0 to 1. Also .int(n) → 0 … n-1, .pick(list), .shuffle(list) (in place).
  function rng(seed) {
    let a = typeof seed === 'number' ? seed >>> 0 : hash(seed);
    const r = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = n => Math.floor(r() * n);
    r.pick = list => list[r.int(list.length)];
    r.shuffle = list => {
      for (let i = list.length - 1; i > 0; i--) { const j = r.int(i + 1), t = list[i]; list[i] = list[j]; list[j] = t; }
      return list;
    };
    return r;
  }
  // A short id nobody else has.
  function uid() {
    const abc = 'abcdefghijklmnopqrstuvwxyz0123456789', a = new Uint8Array(9);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (let i = 0; i < 9; i++) a[i] = Math.random() * 256;
    return Array.from(a, x => abc[x % 36]).join('');
  }

  // Days are local calendar days, 'YYYY-MM-DD'.
  const dayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dayNo = key => Math.round(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 864e5);
  const dayOf = no => new Date(no * 864e5).toISOString().slice(0, 10);
  // Days in a row, from { 'YYYY-MM-DD': anything true }: cur is still alive when only today is missing.
  function streak(days, today) {
    const n = Object.keys(days || {}).filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && days[k]).map(dayNo).sort((a, b) => a - b);
    const has = new Set(n);
    let best = 0, run = 0, cur = 0, at = dayNo(today || dayKey());
    n.forEach((x, i) => { run = i && x === n[i - 1] + 1 ? run + 1 : x === n[i - 1] ? run : 1; best = Math.max(best, run); });
    if (!has.has(at)) at--;
    while (has.has(at)) { cur++; at--; }
    return { cur, best };
  }

  // 65000 → '1:05' ('1:00:05' from an hour on); tenths: '1:05.0'
  function clock(ms, tenths) {
    ms = Math.max(0, ms || 0);
    const s = tenths ? Math.floor(ms / 100) / 10 : Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = Math.floor(s % 60);
    return (h ? h + ':' + pad(m) : m) + ':' + pad(r) + (tenths ? '.' + Math.floor((s * 10) % 10 + 1e-6) : '');
  }
  const num = (n, digits) => (n == null || !isFinite(n) ? '–' : Number(n).toLocaleString('en-US', digits == null ? { maximumFractionDigits: 2 } : { minimumFractionDigits: digits, maximumFractionDigits: digits }));
  const plural = (n, one, many) => num(n) + ' ' + (n === 1 ? one : many || one + 's');
  function ago(t, now) {
    const s = Math.max(0, ((now || Date.now()) - t) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 86400 * 30) return plural(Math.floor(s / 86400), 'day') + ' ago';
    const d = new Date(t);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // The same content, whatever the order of the keys?
  function same(a, b) {
    if (a === b) return true;
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
    if (!isObj(a) || !isObj(b)) return a !== a && b !== b;
    const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
    return ka.length === kb.length && ka.every(k => same(a[k], b[k]));
  }
  // Records of two devices put together: each is { id, u: time of its last edit, … }
  // (o: its place, if the order matters). The newer edit wins; one that was deleted
  // after its last edit (gone: { id: when }) stays away. The same result whichever
  // side is called a, or the devices would never agree.
  function mergeRows(a, b, goneA, goneB, keepGone) {
    const gone = {}, by = new Map();
    [goneA, goneB].forEach(g => Object.keys(g || {}).forEach(id => { gone[id] = Math.max(gone[id] || 0, +g[id] || 0); }));
    [a, b].forEach(list => (list || []).forEach(r => {
      if (!r || !r.id) return;
      const was = by.get(r.id);
      if (!was || (r.u || 0) > (was.u || 0) || ((r.u || 0) === (was.u || 0) && JSON.stringify(r) > JSON.stringify(was))) by.set(r.id, r);
    }));
    const rows = [...by.values()].filter(r => !((gone[r.id] || 0) >= (r.u || 0) && gone[r.id])).sort((x, y) => (x.o || 0) - (y.o || 0) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    rows.forEach(r => { delete gone[r.id]; });
    const ids = Object.keys(gone).sort((x, y) => gone[y] - gone[x] || (x < y ? -1 : 1));
    ids.slice(keepGone || 300).forEach(id => { delete gone[id]; });
    return { rows, gone };
  }
  // The largest square (in whole pixels) of which cols × rows fit in w × h.
  const fit = (w, h, cols, rows, max) => Math.max(1, Math.floor(Math.min(w / cols, h / rows, max || 1e4)));

  Object.assign(K, { clamp, pad, hash, rng, uid, dayKey, dayNo, dayOf, streak, clock, num, plural, ago, same, mergeRows, fit });
  if (typeof module === 'object' && module && module.exports) module.exports = K;
  if (!PAGE) return;

  // =========================================================================
  // The page
  // =========================================================================
  const Cade = window.Cade;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const media = q => { try { return window.matchMedia(q).matches; } catch (e) { return false; } };
  const coarse = () => media('(pointer: coarse)');
  const still = () => media('(prefers-reduced-motion: reduce)');      // the user wants no motion
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // el('button', { class: 'ck-b', onclick: fn }, 'Text' or a node or [nodes])
  function el(tag, attrs, kids) {
    const n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(k => {
      let v = attrs[k];
      if (k.slice(0, 5) === 'aria-' && typeof v === 'boolean') v = String(v);
      if (v == null || v === false) return;
      if (k === 'html') n.innerHTML = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    });
    (Array.isArray(kids) ? kids : [kids]).forEach(c => { if (c != null && c !== false) n.append(c); });
    return n;
  }
  Object.assign(K, { esc, el, coarse, still, IOS });

  // ---- icons: K.icon('undo') → '<svg …>' (they take the color and size of where they are) --------
  const dot = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 1.4) + '" fill="currentColor" stroke="none"/>';
  const ring = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
  const box = (x, y, w, h, r) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r == null ? 2 : r) + '"/>';
  const P = d => '<path d="' + d + '"/>', FILL = d => '<path d="' + d + '" fill="currentColor"/>';
  const ICONS = {
    undo: P('M8.5 14 4 9.5 8.5 5M4 9.5h10a5.5 5.5 0 0 1 0 11h-3'), redo: P('m15.5 14 4.5-4.5L15.5 5M20 9.5H10a5.5 5.5 0 0 0 0 11h3'),
    restart: P('M4 5v5h5M4.6 10A8 8 0 1 1 4 13.5'), refresh: P('M20 5v5h-5M4 19v-5h5M19.4 10A8 8 0 0 0 5.6 7.6M4.6 14a8 8 0 0 0 13.8 2.4'),
    hint: P('M9 18h6M10 21h4M8.4 13.8A6 6 0 1 1 15.6 13.8c-.7.7-1.1 1.3-1.1 2.2h-5c0-.9-.4-1.5-1.1-2.2z'),
    grid: box(4, 4, 6.5, 6.5, 1.5) + box(13.5, 4, 6.5, 6.5, 1.5) + box(4, 13.5, 6.5, 6.5, 1.5) + box(13.5, 13.5, 6.5, 6.5, 1.5),
    list: P('M9 6h11M9 12h11M9 18h11') + dot(4.5, 6) + dot(4.5, 12) + dot(4.5, 18), more: dot(5, 12, 1.7) + dot(12, 12, 1.7) + dot(19, 12, 1.7),
    help: ring(12, 12, 9) + P('M9.3 9.3a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4') + dot(12, 17.2, 1.1), info: ring(12, 12, 9) + P('M12 11v5.5') + dot(12, 7.7, 1.1),
    sliders: P('M4 7h9M19 7h1M4 17h1M11 17h9') + ring(16, 7, 2.5) + ring(8, 17, 2.5), menu: P('M4 7h16M4 12h16M4 17h16'),
    prev: P('m14.5 6-6 6 6 6'), next: P('m9.5 6 6 6-6 6'), up: P('m6 14.5 6-6 6 6'), down: P('m6 9.5 6 6 6-6'),
    left: P('M20 12H4M10 6l-6 6 6 6'), right: P('M4 12h16M14 6l6 6-6 6'), play: FILL('M8 5v14l11-7z'), pause: FILL('M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'), stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    plus: P('M12 5v14M5 12h14'), minus: P('M5 12h14'), x: P('M6 6l12 12M18 6 6 18'), check: P('m5 12.5 4.5 4.5L19 7.5'),
    trash: P('M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5'), edit: P('M4 20h4L19.5 8.5a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4'),
    share: P('M12 15V4M8 8l4-4 4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6'), copy: box(9, 9, 11, 11) + P('M5 15H4V5a1 1 0 0 1 1-1h10v1'), link: P('M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1-1'),
    download: P('M12 4v11M8 11l4 4 4-4M5 19h14'), upload: P('M12 20V9M8 13l4-4 4 4M5 5h14'), file: P('M6 3h8l4 4v14H6zM14 3v4h4'), folder: P('M3 6h6l2 2h10v11H3z'),
    camera: P('M4 8h3l1.8-3h6.4L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z') + ring(12, 13.5, 3.5), image: box(3, 5, 18, 14) + ring(8.5, 10, 1.5) + P('m4 18 5.5-5 3.5 3 3-2.5 4.5 4'),
    scan: P('M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16'), crop: P('M7 2v15h15M2 7h15v15'), rotate: P('M20 5v5h-5M19.3 10A8 8 0 1 0 20 13'), flash: P('M13 3 5 14h6l-1 7 8-11h-6z'),
    barcode: P('M4 6v12M7.5 6v12M10 6v12M14 6v12M16.5 6v12M20 6v12'), card: box(3, 5, 18, 14, 2.5) + P('M3 10h18M7 15h4'),
    search: ring(11, 11, 6.5) + P('m20 20-4.3-4.3'), filter: P('M4 6h16M7 12h10M10 18h4'), sort: P('M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3'), grip: dot(9, 6) + dot(15, 6) + dot(9, 12) + dot(15, 12) + dot(9, 18) + dot(15, 18),
    star: P('m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z'), starred: FILL('m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z'),
    heart: P('M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z'), flag: P('M5 21V4h13l-2.5 4L18 12H5'), trophy: P('M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5a3.5 3.5 0 0 0 3.7 4M16 6h3.5a3.5 3.5 0 0 1-3.7 4M12 14v4M8 20.5h8'),
    shuffle: P('M3 7h3.5c5.5 0 5.5 10 11 10H21M18 14l3 3-3 3M3 17h3.5c1.8 0 3-1 3.9-2.4M13.6 9.4C14.5 8 15.7 7 17.5 7H21M18 4l3 3-3 3'), swap: P('M7 4 3.5 7.5 7 11M3.5 7.5H17M17 13l3.5 3.5L17 20M20.5 16.5H7'),
    calendar: box(4, 5, 16, 15) + P('M4 10h16M8 3v4M16 3v4'), clock: ring(12, 12, 9) + P('M12 7v5l3.5 2'), timer: ring(12, 13.5, 7.5) + P('M12 9.5v4l2.5 1.5M9.5 2.5h5'), bell: P('M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4'),
    user: ring(12, 8, 4) + P('M4.5 20c.7-4 3.7-6 7.5-6s6.8 2 7.5 6'), users: ring(9, 8.5, 3.5) + P('M2.5 19.5c.6-3.5 3-5.5 6.5-5.5s5.9 2 6.5 5.5M15.5 5.3a3.5 3.5 0 0 1 0 6.4M18 14.5c2 .7 3.2 2.4 3.5 5'),
    robot: box(5, 8, 14, 11, 3) + P('M12 8V4.5M2.5 12.5v3M21.5 12.5v3') + dot(9, 13) + dot(15, 13) + dot(12, 4, 1.3),
    sound: P('M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11'), mute: P('M4 9.5v5h3.5L12 18V6L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5'), mic: box(9, 3, 6, 11, 3) + P('M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3'), note: ring(8, 17.5, 2.5) + ring(17, 15.5, 2.5) + P('M10.5 17.5V6l9-2v11.5'),
    pin: P('M12 21s-7-6.3-7-11.7a7 7 0 0 1 14 0C19 14.7 12 21 12 21z') + ring(12, 9.5, 2.5), compass: ring(12, 12, 9) + P('m15.5 8.5-2 5-5 2 2-5z'), target: ring(12, 12, 8) + ring(12, 12, 3) + P('M12 2v3M12 19v3M2 12h3M19 12h3'), route: ring(6, 18.5, 2.5) + ring(18, 5.5, 2.5) + P('M8.5 18.5H16a3.5 3.5 0 0 0 0-7H8a3 3 0 0 1 0-6h7.5'),
    car: P('M4 16v-4l2-5.5h12L20 12v4zM4 12h16M6 16v2.5M18 16v2.5') + dot(7.5, 14, 1) + dot(16.5, 14, 1), cart: P('M3 4h2.5l2.3 11h10l2-8H6.3') + ring(9, 19, 1.5) + ring(17, 19, 1.5), tag: P('M4 4h8l8.5 8.5-8 8L4 12z') + dot(8.5, 8.5), bag: P('M5 8h14l1 12H4zM8.5 8a3.5 3.5 0 0 1 7 0'),
    dumbbell: P('M8 12h8M5.5 7.5v9M8 6v12M16 6v12M18.5 7.5v9M3 10.5v3M21 10.5v3'), flame: P('M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 .8-3.5 2-4.7.2 1.5.9 2.4 1.9 2.7C10 8.5 10.5 5.5 12 3z'), pot: P('M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM3 10h18M9 6.5V4M12 6.5V4M15 6.5V4'), scale: P('M12 4v16M8 20h8M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z'),
    bolt: P('M13 3 5 14h6l-1 7 8-11h-6z'), eye: P('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z') + ring(12, 12, 3), hidden: P('M4 4l16 16M9.5 5.8A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.7 3.4M14.2 14.2a3 3 0 0 1-4.3-4.3M6.6 7.3A16 16 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4.1-1'), lock: box(5, 11, 14, 9) + P('M8 11V8a4 4 0 0 1 8 0v3'), unlock: box(5, 11, 14, 9) + P('M8 11V8a4 4 0 0 1 7.7-1.5'),
    chart: P('M4 4v16h16M8 16v-4M12 16V8M16 16v-6'), layers: P('m12 4 8.5 4.5L12 13 3.5 8.5zM4 12.5l8 4.2 8-4.2M4 16.3l8 4.2 8-4.2'), globe: ring(12, 12, 9) + P('M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18'), home: P('M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z'), expand: P('M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5'), shrink: P('M4 9h5V4M20 9h-5V4M15 20v-5h5M9 20v-5H4'),
    zoomin: ring(11, 11, 6.5) + P('m20 20-4.3-4.3M11 8.5v5M8.5 11h5'), zoomout: ring(11, 11, 6.5) + P('m20 20-4.3-4.3M8.5 11h5'), hand: P('M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1-6 6c-2.5 0-4-1-5.3-3.2L3.6 14a1.5 1.5 0 0 1 2.5-1.6L8 14.5'), book: P('M12 6.5C10 5 7.5 4.5 4 4.5v13.5c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4.5c-3.5 0-6 .5-8 2zM12 6.5V20'), dice: box(4, 4, 16, 16, 3.5) + dot(8.5, 8.5) + dot(15.5, 8.5) + dot(12, 12) + dot(8.5, 15.5) + dot(15.5, 15.5),
    sun: ring(12, 12, 4) + P('M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4'), moon: P('M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z'), palette: P('M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2-1 1.6-2.2-.6-1.7.4-2.8 2-2.8h2A3 3 0 0 0 20.5 12c0-4.7-3.8-8.5-8.5-8.5z') + dot(8, 10) + dot(12, 7.5) + dot(16, 10) + dot(7.5, 14)
  };
  function icon(name, cls) {
    return '<svg class="ck-i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.help) + '</svg>';
  }
  K.icon = icon;
  K.icons = Object.keys(ICONS);
  // K.stars(2) → two full ones and an empty one
  K.stars = (n, of) => '<span class="ck-stars" role="img" aria-label="' + n + ' of ' + (of || 3) + ' stars">' + Array.from({ length: of || 3 }, (x, i) => '<i' + (i < n ? ' class="on"' : '') + '>' + icon(i < n ? 'starred' : 'star') + '</i>').join('') + '</span>';

  // ---- colors of the theme, as they are now, for what is drawn on a canvas ----------------------
  let colorsMade = null;
  const themeFns = new Set();
  function colors() {
    if (colorsMade) return colorsMade;
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue('--' + n).trim();
    const c = colorsMade = { dark: document.documentElement.getAttribute('data-theme') === 'dark', bg: v('bg'), surface: v('surface'), surface2: v('surface-2'), hover: v('surface-hover'), border: v('border'), text: v('text'), muted: v('text-muted'), faint: v('text-faint'), accent: v('accent'), error: v('error'), success: v('success'), font: v('font-body') || 'system-ui, sans-serif', mono: v('font-mono') || 'monospace' };
    ['neutral', 'teal', 'blue', 'green', 'amber', 'orange', 'pink', 'purple'].forEach(n => { c[n] = { fg: v('ws-' + n + '-fg'), bg: v('ws-' + n + '-bg'), bd: v('ws-' + n + '-bd') }; });
    return c;
  }
  new MutationObserver(() => { colorsMade = null; themeFns.forEach(fn => { try { fn(colors()); } catch (e) { console.error(e); } }); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  K.colors = colors;
  // Twelve colors that can be told apart in both themes: pieces, tubes, players. (CSS: var(--ck-1) … var(--ck-12))
  K.hues = ['#17a3a0', '#ee6a5b', '#f0b43c', '#4c84e6', '#58b15c', '#8a6cdf', '#e877b0', '#f08c3a', '#54bde3', '#a5c33f', '#a8765b', '#7d8a93'];

  // ---- what is kept ------------------------------------------------------------------------------
  const store = { get: k => { try { return Cade.store.get(k); } catch (e) { return null; } }, set: (k, v) => { try { Cade.store.set(k, v); } catch (e) {} } };
  const readJSON = k => { try { return JSON.parse(store.get(k) || 'null'); } catch (e) { return null; } };
  // Small choices of this device: P = K.prefs('hello', { size: 5 }); P.size; P.set('size', 6)
  K.prefs = function (id, defaults) {
    const key = 'cade-' + id + '-prefs', p = Object.create({ set(k, v) { this[k] = v; const o = {}; Object.keys(this).forEach(n => { o[n] = this[n]; }); store.set(key, JSON.stringify(o)); return v; } });
    const was = readJSON(key);
    Object.assign(p, defaults);
    if (isObj(was)) Object.keys(was).forEach(k => { if (!(k in p) || p[k] === null || typeof was[k] === typeof p[k]) p[k] = was[k]; });
    return p;
  };
  // What a widget keeps, the same on all of the user's devices (Cade.syncedBlob: up to
  // about 190 KB; what is larger stays on this device) and in all open tabs:
  //   D = K.data('groceries', { clean(raw) → a sound state from anything, {} included,
  //                             merge(a, b) → both together, the same for (b, a) });
  //   D.state … change it … D.save() (or D.saveSoon() while something moves)
  // Core keeps the newest whole copy, so what the others had is merged in here.
  // { sync: false }: only on this device.
  const kept = new Map();
  K.data = function (id, spec) {
    if (kept.has(id)) return kept.get(id);
    const alone = spec.sync === false, key = alone ? 'cade-' + id + '-data' : 'cade-blob:' + id;
    const clean = raw => { try { return spec.clean(isObj(raw) ? raw : {}); } catch (e) { console.warn('kept data of "' + id + '" could not be read', e); return spec.clean({}); } };
    const blob = alone ? { get: () => readJSON(key), set: v => store.set(key, JSON.stringify(v)) } : Cade.syncedBlob(id, { onChange: raw => arrived(raw, false) });
    let last = '', timer = 0;
    const put = () => { last = JSON.stringify(D.state); try { blob.set(JSON.parse(last)); } catch (e) { console.warn(e); } };
    const D = {
      id, state: null, onChange: null,
      save() { clearTimeout(timer); timer = 0; if (JSON.stringify(D.state) !== last) put(); },
      saveSoon(ms) { clearTimeout(timer); timer = setTimeout(D.save, ms || 500); },
      flush() { if (timer) D.save(); }
    };
    // from another device, or (tab) from another tab of this one
    function arrived(raw, tab) {
      const theirs = clean(raw), both = spec.merge ? clean(spec.merge(clean(D.state), theirs)) : theirs;
      const changed = !same(both, D.state), more = !same(both, theirs);
      D.state = both; last = JSON.stringify(both);
      if (more || (tab && changed)) put();
      if (changed && D.onChange) D.onChange(D.state);
    }
    const mine = blob.get();
    D.state = clean(mine);
    if (mine) last = JSON.stringify(D.state);
    window.addEventListener('storage', e => { if (e.key !== key || !e.newValue) return; let v = null; try { v = JSON.parse(e.newValue); } catch (er) {} if (!alone) v = v && v.data; if (isObj(v)) arrived(v, true); });
    kept.set(id, D);
    return D;
  };
  // A daily that is finished, for the Daily Hub: K.daily('queens', '2:31') — or, not solved, K.daily('queens', 'X', { failed: true })
  K.daily = function (id, result, o) {
    const log = readJSON('cade-daily-log') || {}, day = (o && o.day) || dayKey();
    (log[id] = isObj(log[id]) ? log[id] : {})[day] = o && o.failed ? { r: String(result), f: 1 } : { r: String(result) };
    store.set('cade-daily-log', JSON.stringify(log));
  };

  // ---- sounds: made on the spot, no files -------------------------------------------------------
  // [wave, from Hz, to Hz, after s, for s, loudness]; 'noise' is a breath of air around that pitch
  const N = 'noise', T = 'triangle', S = 'sine', Q = 'square';
  const SOUNDS = {
    tap: [[S, 640, 560, 0, 0.045, 0.05]], pick: [[T, 420, 560, 0, 0.06, 0.06]], put: [[T, 440, 290, 0, 0.07, 0.07]], move: [[S, 330, 300, 0, 0.06, 0.05]],
    pop: [[S, 500, 900, 0, 0.08, 0.08]], clear: [[T, 523, 523, 0, 0.12, 0.06], [T, 784, 784, 0.06, 0.18, 0.06]], combo: [[T, 523, 523, 0, 0.1, 0.06], [T, 659, 659, 0.06, 0.1, 0.06], [T, 988, 988, 0.12, 0.22, 0.06]],
    bad: [[Q, 170, 130, 0, 0.13, 0.03]], card: [[N, 2600, 1300, 0, 0.05, 0.06]], flip: [[N, 1700, 3300, 0, 0.06, 0.05]], slide: [[N, 500, 1500, 0, 0.12, 0.04]], pour: [[N, 700, 1500, 0, 0.34, 0.035], [S, 260, 520, 0, 0.34, 0.025]],
    roll: [[N, 900, 700, 0, 0.05, 0.08], [N, 1200, 800, 0.09, 0.05, 0.07], [N, 1000, 700, 0.17, 0.05, 0.06], [N, 800, 600, 0.28, 0.06, 0.05]], thud: [[S, 150, 65, 0, 0.14, 0.16]], hit: [[T, 950, 420, 0, 0.05, 0.1], [N, 2200, 900, 0, 0.03, 0.05]],
    tick: [[S, 1500, 1500, 0, 0.03, 0.08]], tock: [[S, 1000, 1000, 0, 0.03, 0.08]], coin: [[Q, 988, 988, 0, 0.06, 0.03], [Q, 1319, 1319, 0.06, 0.2, 0.03]], star: [[T, 880, 880, 0, 0.1, 0.05], [T, 1175, 1175, 0.07, 0.22, 0.05]],
    go: [[T, 660, 660, 0, 0.09, 0.06], [T, 990, 990, 0.1, 0.18, 0.06]], ring: [[S, 880, 880, 0, 0.18, 0.12], [S, 880, 880, 0.24, 0.18, 0.12], [S, 1175, 1175, 0.48, 0.34, 0.12]], goal: [[Q, 392, 392, 0, 0.1, 0.03], [Q, 523, 523, 0.1, 0.1, 0.03], [Q, 784, 784, 0.2, 0.3, 0.03]],
    win: [[T, 523, 523, 0, 0.14, 0.07], [T, 659, 659, 0.11, 0.14, 0.07], [T, 784, 784, 0.22, 0.14, 0.07], [T, 1047, 1047, 0.33, 0.42, 0.07]], lose: [[T, 392, 392, 0, 0.18, 0.06], [T, 330, 330, 0.16, 0.18, 0.06], [T, 262, 262, 0.32, 0.4, 0.06]]
  };
  let ac = null, breath = null;
  function audio() {                                       // from a tap (iOS starts it only then)
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) try { ac = new A(); } catch (e) { ac = null; } }
    if (ac && ac.state !== 'running' && ac.state !== 'closed') try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    return ac;
  }
  K.audio = audio;
  // With the last panel gone and its last sound faded, the sound engine rests (it would run on for good).
  const hush = () => setTimeout(() => { if (ac && !frames.size && ac.state === 'running') try { const p = ac.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }, 1500);
  // K.sound('pop', { up: 4 }) — semitones up; after: seconds; loud: factor. (F.play does the same when the panel's sound is on.)
  K.sound = function (name, o) {
    const a = audio(), list = SOUNDS[name];
    if (!a || !list) return;
    o = o || {};
    const k = Math.pow(2, (o.up || 0) / 12), t0 = a.currentTime + (o.after || 0) + 0.004;
    list.forEach(v => {
      try {
        const g = a.createGain(), t = t0 + v[3], end = t + v[4], loud = v[5] * (o.loud || 1);
        let src;
        if (v[0] === N) {
          if (!breath) { breath = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = breath.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
          const f = a.createBiquadFilter();
          src = a.createBufferSource(); src.buffer = breath; f.type = 'bandpass'; f.Q.value = 1.1;
          f.frequency.setValueAtTime(v[1] * k, t); f.frequency.exponentialRampToValueAtTime(v[2] * k, end);
          src.connect(f); f.connect(g);
        } else {
          src = a.createOscillator(); src.type = v[0];
          src.frequency.setValueAtTime(v[1] * k, t); if (v[2] !== v[1]) src.frequency.exponentialRampToValueAtTime(v[2] * k, end);
          src.connect(g);
        }
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, end);
        g.connect(a.destination); src.start(t); src.stop(end + 0.02);
      } catch (e) {}
    });
  };
  const buzz = ms => { try { Cade.haptic(ms || 10); } catch (e) {} };
  K.buzz = buzz;

  // ---- sending things out -----------------------------------------------------------------------
  const toast = (text, kind, ms) => Cade.showToast(text, kind || 'info', ms || 2200);
  K.toast = toast;
  K.copy = function (text, said) {
    const ok = () => { toast(said || 'Copied', 'success', 1600); return true; };
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text).then(ok, () => { toast('Couldn’t copy', 'error'); return false; }) : Promise.resolve(false);
  };
  // The phone's share sheet, else the clipboard. { title, text, url, files }
  K.share = function (o) {
    const data = {}, whole = [o.text, o.url].filter(Boolean).join('\n');
    ['title', 'text', 'url', 'files'].forEach(k => { if (o[k]) data[k] = o[k]; });
    if (navigator.share && coarse() && (!o.files || (navigator.canShare && navigator.canShare({ files: o.files })))) return navigator.share(data).then(() => true, e => (e && e.name === 'AbortError' ? false : whole ? K.copy(whole) : false));
    return whole ? K.copy(whole) : Promise.resolve(false);
  };
  // A script that is no module (an engine of another widget, a library), once.
  const loads = {};
  K.load = src => loads[src] || (loads[src] = new Promise((ok, no) => document.head.append(el('script', { src, onload: () => ok(), onerror() { delete loads[src]; this.remove(); no(new Error('Could not load ' + src)); } }))));
  // A file for the user: the share sheet on a phone (there it can be saved or sent), a download elsewhere.
  K.give = function (blob, name) {
    let f = null;
    try { f = new File([blob], name, { type: blob.type }); } catch (e) {}
    if (f && coarse() && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] }).then(() => true, e => (e && e.name === 'AbortError' ? false : (load(), true)));
    load();
    return Promise.resolve(true);
    function load() { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  };
  // Files from the user, from a tap: K.pick({ accept: 'image/*', camera: true, many: true }) → Promise([File])
  K.pick = function (o) {
    o = o || {};
    return new Promise(done => {
      const i = el('input', { type: 'file', accept: o.accept || '', multiple: !!o.many, capture: o.camera ? 'environment' : null, style: 'position:fixed;left:-99px;top:0;opacity:0' });
      i.addEventListener('change', () => { done([...i.files]); i.remove(); });
      i.addEventListener('cancel', () => { done([]); i.remove(); });
      document.body.append(i); i.click();
    });
  };

  // ---- fingers ------------------------------------------------------------------------------------
  // K.drag(el, { down(p, e) → false: not this one, move(p, e), up(p, e), cancel(p) }) → off()
  // p = { id, x, y (in el), dx, dy (since down), t (ms since down), vx, vy (px/s), moved (false: a tap) }
  // One finger at a time, or each on its own with { many: true }. Give el touch-action: none (.ck-hold);
  // what scrolls inside of it needs its own (pan-y: only sideways moves come here). cancel: the system
  // took the finger away; without it, up is called with p.lost (and p.moved: it never counts as a tap).
  K.drag = function (node, h) {
    const on = new Map(), at = (e, p) => { const r = node.getBoundingClientRect(), k = r.width && node.offsetWidth ? node.offsetWidth / r.width : 1; p.x = (e.clientX - r.left) * k; p.y = (e.clientY - r.top) * k; return p; };
    function down(e) {
      if ((e.pointerType === 'mouse' && e.button) || (on.size && !h.many) || on.has(e.pointerId)) return;
      const p = at(e, { id: e.pointerId, dx: 0, dy: 0, t: 0, vx: 0, vy: 0, moved: false, type: e.pointerType });
      p.x0 = p.x; p.y0 = p.y; p.t0 = p.tl = e.timeStamp;
      if (h.down && h.down(p, e) === false) return;
      on.set(e.pointerId, p);
      try { node.setPointerCapture(e.pointerId); } catch (er) {}
      if (e.cancelable) e.preventDefault();
    }
    function move(e) {
      const p = on.get(e.pointerId);
      if (!p) return;
      const lx = p.x, ly = p.y, dt = Math.max(1, e.timeStamp - p.tl);
      at(e, p); p.dx = p.x - p.x0; p.dy = p.y - p.y0; p.t = e.timeStamp - p.t0; p.tl = e.timeStamp;
      p.vx = p.vx * 0.5 + (p.x - lx) / dt * 500; p.vy = p.vy * 0.5 + (p.y - ly) / dt * 500;
      if (!p.moved && Math.hypot(p.dx, p.dy) > (p.type === 'mouse' ? 3 : 7)) p.moved = true;
      if (h.move) h.move(p, e);
    }
    function end(e, lost) {
      const p = on.get(e.pointerId);
      if (!p) return;
      on.delete(e.pointerId);
      if (!lost) { at(e, p); p.t = e.timeStamp - p.t0; if (e.timeStamp - p.tl > 80) p.vx = p.vy = 0; if (h.up) h.up(p, e); } else { p.lost = p.moved = true; if (h.cancel) h.cancel(p, e); else if (h.up) h.up(p, e); }
    }
    const up = e => end(e), lost = e => end(e, true), no = e => e.preventDefault();
    node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move); node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', lost); node.addEventListener('lostpointercapture', lost); node.addEventListener('contextmenu', no);
    return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', lost); node.removeEventListener('lostpointercapture', lost); node.removeEventListener('contextmenu', no); on.clear(); };
  };
  // A button that repeats while it is held.
  function holds(btn, fn) {
    let t = 0;
    const stop = () => { clearTimeout(t); t = 0; };
    btn.addEventListener('pointerdown', e => { if (e.button) return; let ms = 420; const again = () => { fn(); ms = Math.max(45, ms * 0.82); t = setTimeout(again, ms); }; stop(); t = setTimeout(again, ms); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => btn.addEventListener(n, stop));
    btn.addEventListener('click', () => fn());
  }

  // ---- drawing --------------------------------------------------------------------------------------
  // K.rr(g, x, y, w, h, r): the path of a box with round corners
  K.rr = function (g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  // K.mix('#17a3a0', '#ffffff', 0.3) → a third of the way to white; K.alpha('#17a3a0', 0.5) → see-through
  const rgb = c => { const m = /^#([0-9a-f]{3,8})$/i.exec(String(c).trim()); if (m) { const h = m[1].length < 6 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); } const n = String(c).match(/[\d.]+/g); return n && n.length > 2 ? n.slice(0, 3).map(Number) : [0, 0, 0]; };
  K.mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',') + ')'; };
  K.alpha = (c, a) => 'rgba(' + rgb(c).map(Math.round).join(',') + ',' + a + ')';

  // ---- small controls (nodes) ---------------------------------------------------------------------
  // K.seg({ options: [['a', 'Label'], …] (or [value, label, icon]), value, label, onChange(v) }) → node with .value
  K.seg = function (o) {
    const n = el('div', { class: 'ck-seg' + (o.cls ? ' ' + o.cls : ''), role: 'radiogroup', 'aria-label': o.label || null }), set = v => { n.value = v; [...n.children].forEach((b, i) => { const on = o.options[i][0] === v; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); };
    o.options.forEach(x => n.append(el('button', { type: 'button', role: 'radio', title: x[3] || null, onclick: () => { if (n.value === x[0]) return; set(x[0]); if (o.onChange) o.onChange(x[0]); }, html: (x[2] ? icon(x[2]) : '') + (x[1] ? '<span>' + esc(x[1]) + '</span>' : '') })));
    n.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const b = [...n.children], i = (b.indexOf(e.target.closest('button')) + d + b.length) % b.length; b[i].focus(); b[i].click(); });
    n.set = set; set(o.value);
    return n;
  };
  // K.toggle({ label, value, onChange(on) }) → a row with a switch
  K.toggle = function (o) {
    const b = el('button', { type: 'button', class: 'ck-switch', role: 'switch', 'aria-checked': !!o.value, html: '<span>' + esc(o.label) + '</span><i></i>' });
    b.addEventListener('click', () => { const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); if (o.onChange) o.onChange(on); });
    return b;
  };
  // K.stepper({ value, min, max, step, label, show(v) → text, onChange(v) }) → − value +
  K.stepper = function (o) {
    const out = el('output', {}), n = el('div', { class: 'ck-stepper', role: 'group', 'aria-label': o.label || null }), step = o.step || 1;
    const less = el('button', { type: 'button', 'aria-label': 'Less', html: icon('minus') }), more = el('button', { type: 'button', 'aria-label': 'More', html: icon('plus') });
    const set = (v, tell) => { v = clamp(Math.round(v / step) * step, o.min == null ? -1e9 : o.min, o.max == null ? 1e9 : o.max); v = +v.toFixed(6); const changed = v !== n.value; n.value = v; out.textContent = o.show ? o.show(v) : num(v); less.disabled = v <= o.min; more.disabled = v >= o.max; if (changed && tell && o.onChange) o.onChange(v); };
    holds(less, () => set(n.value - step, true)); holds(more, () => set(n.value + step, true));
    n.append(less, out, more); n.set = v => set(v); set(o.value || 0);
    return n;
  };

  // =========================================================================
  // The panel
  // =========================================================================
  const frames = new Map();
  // The kit's panel in front (the last in the page): the keys are for it while the focus is nowhere.
  function front(doc) {
    let top = null;
    frames.forEach(f => { const q = f.panel; if (q.ownerDocument === doc && q.isConnected && !f.min && (!top || top.compareDocumentPosition(q) & 4)) top = q; });
    return top;
  }
  K.frame = id => frames.get(id) || null;                    // the open panel's frame, if it is open
  /* K.panel({
   *   id: 'hello',                 its panel is #hello-panel, its root has the class ck and hello
   *   title: '👋 Hello', html: '…' (into the root),
   *   game: true,                  the panel owns the screen: no editor, no selecting (Cade.markGamePanel)
   *   size: [420, 640],            on a desktop
   *   head: [{ id, icon, title, run }],      buttons in the title bar (few: a phone is narrow)
   *   more: () => [{ label, icon, run, on, danger, off } | '-'],   what is behind ⋯
   *   sound: true,                 a sound switch behind ⋯ (off until turned on), F.play(name)
   *   help: '<p>…</p>',            "How to play" / helpTitle behind ⋯, F.help()
   *   keys(k, e) → true if used,   k: 'a', 'ArrowUp', 'Enter', ' ' …; not while a sheet is open
   *   back() → true if used,       Escape with nothing open (else the panel closes)
   *   layout(w, h),                the root has this size now
   *   save(),                      put away what must not be lost: minimized, hidden, closed
   *   pause(), resume(),           minimized, hidden or under a sheet / back
   *   close()                      it is closed
   * }) → F, or null when it was open already
   */
  K.panel = function (o) {
    const pid = o.id + '-panel', was = document.getElementById(pid);
    Cade.closeAllMenus();
    if (was) {
      if (Cade.isMinimized(was)) { Cade.restorePanel(was); return null; }
      if (frames.has(o.id)) frames.get(o.id).close(); else was.remove();
      return null;
    }
    const p = Cade.mkPanel(pid, o.title, ''), body = p.querySelector('.cade-panel-body'), head = p.querySelector('.cade-panel-head');
    const rootEl = el('div', { class: 'ck ' + o.id + (o.cls ? ' ' + o.cls : ''), tabindex: '-1' });
    if (o.html) rootEl.innerHTML = o.html;
    const live = el('div', { class: 'ck-live', role: 'status', 'aria-live': 'polite' }), probe = el('i', { class: 'ck-probe', 'aria-hidden': 'true' });
    body.append(rootEl, probe); rootEl.append(live);
    p.classList.add('ck-panel');
    if (o.game) { p.classList.add('ck-game'); Cade.markGamePanel(p); }
    const finger = coarse(), size = o.size || [420, 660], prefs = K.prefs(o.id + '-kit', { sound: 0 }), offs = [], timers = new Set(), sheets = [];
    if (finger) p.classList.add('ck-touch');
    let alive = true, menu = null, held = false, raf = null, dims = '', given = false;   // given: the widget has its frame
    // The window the panel is in: the page, or one of its own ("Pop out"). The next picture is asked for there: the page
    // may lie behind another window meanwhile, and then draws none. → a function that takes the wish back
    const view = () => p.ownerDocument.defaultView || window, unseen = () => p.ownerDocument.hidden;
    function frame(fn) { const v = view(); let id = v.requestAnimationFrame(t => { id = 0; fn(t); }); return () => { if (id) try { v.cancelAnimationFrame(id); } catch (e) {} id = 0; }; }

    const F = {
      id: o.id, panel: p, root: rootEl, touch: finger, w: 0, h: 0, head: {},
      get open() { return alive; },
      get min() { return Cade.isMinimized(p); },
      get busy() { return sheets.length > 0; },                 // a sheet is open
      get paused() { return held; },
      q: s => rootEl.querySelector(s), qa: s => [...rootEl.querySelectorAll(s)],
      on(target, types, fn, opt) { types.split(' ').forEach(t => target.addEventListener(t, fn, opt)); const off = () => types.split(' ').forEach(t => target.removeEventListener(t, fn, opt)); offs.push(off); return off; },
      // clicks on anything with data-act="name": F.acts({ name(button, e) { … } })
      acts(map) { return F.on(rootEl, 'click', e => { const b = e.target.closest('[data-act]'); if (!b || !rootEl.contains(b) || b.disabled) return; const fn = map[b.dataset.act]; if (fn) fn(b, e); }); },
      later(fn, ms) { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); return t; },
      every(fn, ms) { const t = setInterval(() => { if (alive) fn(); }, ms); timers.add(t); return t; },
      stop(t) { clearTimeout(t); clearInterval(t); timers.delete(t); },
      off(fn) { offs.push(fn); return fn; },                     // call this when the panel closes
      onTheme(fn) { themeFns.add(fn); offs.push(() => themeFns.delete(fn)); },
      // What K.data gives, for as long as the panel is open: fn(state) when another device changed it
      follow(D, fn) { D.onChange = fn; offs.push(() => { D.onChange = null; D.flush(); }); return D; },
      say(text) { live.textContent = ''; live.textContent = text; },    // for screen readers
      play(name, op) { if (o.sound && prefs.sound) K.sound(name, op); },
      get soundOn() { return !!prefs.sound; },
      setSound(on) { prefs.set('sound', on ? 1 : 0); if (on) K.sound('tap'); },
      buzz,
      loop, tween, sheet, unsheet, menu: openMenu, confirm, result, flash, snack, confetti, coach, canvas, awake, camera, mic, layout: () => relayout(), close, help
    };
    frames.set(o.id, F);

    // ---- title bar
    // A tap on its buttons is a tap beside an open sheet, which closes: what it was about may be gone after it.
    const aside = () => sheets.slice().reverse().forEach(s => { if (!s.stay) s.close(); });
    const headBtns = (o.head || []).slice();
    if (o.more || o.sound || o.help) headBtns.push({ id: 'more', icon: 'more', title: 'More', run: () => openMenu(F.head.more, moreItems()) });
    if (headBtns.length) {
      const bar = el('span', { class: 'ck-head' });
      headBtns.forEach(b => { F.head[b.id] = el('button', { type: 'button', title: b.title, 'aria-label': String(b.title).replace(/ \(.*\)$/, ''), html: icon(b.icon), onclick: () => { aside(); b.run(F.head[b.id]); } }); bar.append(F.head[b.id]); });
      bar.addEventListener('pointerdown', e => e.stopPropagation());
      head.insertBefore(bar, head.querySelector('.cade-panel-popbtn, .cade-panel-minbtn, .cade-panel-x'));
    }
    function moreItems() {
      const items = o.more ? o.more().slice() : [];
      if (o.sound) items.push({ label: 'Sound', icon: prefs.sound ? 'sound' : 'mute', on: !!prefs.sound, run: () => F.setSound(!prefs.sound) });
      if (o.help) items.push({ label: o.helpTitle || 'How to play', icon: 'help', run: help });
      return items;
    }
    function help() { return sheet({ title: o.helpTitle || 'How to play', html: '<div class="ck-help">' + o.help + '</div>', buttons: [{ label: 'Got it', go: true }] }); }

    // ---- the size of everything
    function room() {
      const win = p.ownerDocument.defaultView || window, vv = win.visualViewport, vw = win.document.documentElement.clientWidth || win.innerWidth;
      if (p.classList.contains('cade-popped') || p.classList.contains('cade-sized')) return [body.clientWidth, body.clientHeight];
      let vh = win.innerHeight;
      if (vv && vv.scale < 1.02) vh = Math.min(vh, Math.round(vv.offsetTop + vv.height));   // above an open keyboard
      const cs = getComputedStyle(p), up = head.offsetHeight, foot = probe.offsetWidth, bar = probe.offsetHeight;
      if (p.classList.contains('cade-solo-panel')) return [vw, vh - up - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)];
      if (vw < 600 || (finger && win.innerHeight < 520)) return [vw - 14, vh - bar - 6 - up - 2 - (vh < win.innerHeight - 120 ? 6 : Math.max(6, foot))];   // (above a keyboard there is no lower edge to keep off)
      return [Math.min(size[0], vw - 26), Math.min(size[1], vh - bar - 12 - up - 14)];
    }
    function relayout(ifNew) {
      if (!alive || F.min) return;
      const r = room(), w = Math.max(200, Math.floor(r[0])), h = Math.max(160, Math.floor(r[1])), d = w + 'x' + h;
      if (ifNew === true && d === dims) return;
      dims = d;
      rootEl.style.width = w + 'px'; rootEl.style.height = h + 'px';
      rootEl.classList.toggle('ck-wide', w > 520 && w > h * 1.25);
      rootEl.classList.toggle('ck-low', h < 460);
      F.w = w; F.h = h;
      if (o.layout && given) try { o.layout(w, h); } catch (e) { console.error(e); }
      seat();
    }
    function soon() { if (!raf && alive) raf = frame(() => { raf = null; relayout(true); }); }
    F.on(window, 'resize', soon);
    if (window.visualViewport) F.on(window.visualViewport, 'resize scroll', soon);
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (F.min || !(p.classList.contains('cade-popped') || p.classList.contains('cade-sized'))) return; if (Math.floor(body.clientWidth) + 'x' + Math.floor(body.clientHeight) !== dims) soon(); }); ro.observe(body); offs.push(() => ro.disconnect()); }
    let leave = null;                                          // the window of its own, no longer listened to
    F.on(p, 'cade-panel-popout cade-panel-popin', () => {
      if (leave) leave();
      const v = view(), seen = () => { if (unseen()) put(); check(); };
      if (v !== window) { v.addEventListener('resize', soon); v.document.addEventListener('visibilitychange', seen); leave = () => { v.removeEventListener('resize', soon); v.document.removeEventListener('visibilitychange', seen); leave = null; }; }
      if (raf) { raf(); raf = null; }
      keysTo(); soon(); check(); loops.forEach(l => l.moved()); moving.forEach(m => m.moved());
    });
    offs.push(() => { if (leave) leave(); });

    // ---- put away, brought back
    function hold(on) {
      if (on === held) return;
      held = on;
      const fn = on ? o.pause : o.resume;
      if (fn) try { fn(); } catch (e) { console.error(e); }
      if (!on) loops.forEach(l => l.kick());
    }
    const check = () => { if (alive) hold(F.min || unseen() || sheets.some(s => s.stops)); };
    const put = () => { if (o.save) try { o.save(); } catch (e) { console.error(e); } kept.forEach(D => D.flush()); };
    F.on(p, 'cade-panel-minimize', () => { put(); closeMenu(); check(); });
    F.on(p, 'cade-panel-restore', () => { relayout(); check(); });
    F.on(document, 'visibilitychange', () => { if (unseen()) put(); check(); });
    F.on(window, 'pagehide', put);

    // ---- something that moves: L = F.loop((dt, t) => …) (dt: seconds, 0.05 at most); L.start(), L.stop()
    const loops = new Set(), moving = new Set();
    function loop(fn, auto) {
      let id = null, on = false, last = 0;
      const tick = t => { id = null; if (!on || held || !alive) return; const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60; last = t; id = frame(tick); fn(dt, t); };
      const L = { get on() { return on; }, start() { on = true; if (!id && !held && alive) { last = 0; id = frame(tick); } return L; }, stop() { on = false; if (id) id(); id = null; }, kick() { if (on) L.start(); }, moved() { if (id) id(); id = null; L.kick(); } };
      loops.add(L); offs.push(() => L.stop());
      if (auto !== false) L.start();
      return L;
    }

    // Something that takes a moment: F.tween(200, k => { … k from 0 to 1, eased }, done) → { end() } (at once when no motion is wanted)
    function tween(ms, step, done2) {
      let id = null, t0 = 0, over = false;
      const T = { end, get on() { return !over; }, moved: () => end() };
      function end() { if (over) return; over = true; if (id) id(); moving.delete(T); if (!alive) return; step(1); if (done2) done2(); }
      const tick = t => { if (over || !alive) return; if (!t0) t0 = t; const k = (t - t0) / ms; if (k >= 1) { end(); return; } step(1 - Math.pow(1 - k, 3)); id = frame(tick); };
      if (still() || !(ms > 0) || unseen()) end(); else { moving.add(T); id = frame(tick); }
      return T;
    }

    // ---- keys
    let keyDoc = null;
    function keysTo() { if (keyDoc) keyDoc.removeEventListener('keydown', onKey, true); keyDoc = p.ownerDocument; keyDoc.addEventListener('keydown', onKey, true); }
    function onKey(e) {
      if (!alive || F.min || !p.isConnected || e.isComposing) return;
      const t = e.target, a = p.ownerDocument.activeElement, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !/^(range|checkbox|radio|button)$/.test(t.type) || t.isContentEditable);
      if (a && a !== p.ownerDocument.body ? !p.contains(a) : front(p.ownerDocument) !== p) return;    // something else has the keyboard
      const k = e.key, used = () => { e.preventDefault(); e.stopPropagation(); };
      if (k === 'Escape') {
        used();
        if (menu) closeMenu(true);
        else if (sheets.length) { const s = sheets[sheets.length - 1]; if (!s.stay) s.close(); }
        else if (typing && t.dataset.esc !== 'back') t.blur();                    // data-esc="back": Escape in this field asks back() at once
        else if (!(o.back && o.back())) close();
        return;
      }
      if (menu) { menu.key(k, used); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) { if (!typing && (e.ctrlKey || e.metaKey) && /^[zy]$/i.test(k) && o.keys && !sheets.length && o.keys(k.toLowerCase() === 'y' || e.shiftKey ? 'redo' : 'undo', e)) used(); return; }
      if (sheets.length) { const s = sheets[sheets.length - 1]; if (k === 'Enter' && s.go && !(a && a.tagName === 'BUTTON' && s.el.contains(a))) { used(); s.go.click(); } return; }
      if ((k === 'Enter' || k === ' ') && a && a.tagName === 'BUTTON' && !a.dataset.pass) return;   // the button has it
      if (o.keys && o.keys(k.length === 1 ? k.toLowerCase() : k, e)) used();
    }
    keysTo();

    // ---- a menu at a button: F.menu(button, [{ label, icon, run, on, danger, off } | '-']) → Promise(item)
    function closeMenu(back) { if (!menu) return; const m = menu; menu = null; m.el.remove(); p.ownerDocument.removeEventListener('pointerdown', m.out, true); m.at.setAttribute('aria-expanded', 'false'); if (back) m.at.focus(); m.done(null); }
    function openMenu(at, items) {
      if (menu) { const again = menu.at === at; closeMenu(); if (again) return Promise.resolve(null); }
      return new Promise(done => {
        const box2 = el('div', { class: 'ck-menu', role: 'menu' });
        items.forEach(x => {
          if (x === '-') { box2.append(el('hr')); return; }
          if (!x) return;
          box2.append(el('button', { type: 'button', role: x.on == null ? 'menuitem' : 'menuitemcheckbox', 'aria-checked': x.on == null ? null : !!x.on, class: x.danger ? 'no' : null, disabled: !!x.off, html: (x.icon ? icon(x.icon) : '') + '<span>' + esc(x.label) + '</span>' + (x.on == null ? '' : icon(x.on ? 'check' : 'x', x.on ? 'on' : 'off')),
            onclick: () => { const m = menu; closeMenu(); if (m) (o.keys ? rootEl : at).focus({ preventScroll: true }); if (x.run) x.run(); done(x); } }));
        });
        rootEl.append(box2);
        const R = rootEl.getBoundingClientRect(), A = at.getBoundingClientRect(), W = box2.offsetWidth, H = box2.offsetHeight, below = A.bottom - R.top + 4;
        box2.style.left = clamp(A.right - R.left - W, 6, Math.max(6, R.width - W - 6)) + 'px';
        box2.style.top = (below + H > R.height - 6 && A.top - R.top - H - 4 > 0 ? A.top - R.top - H - 4 : clamp(below, 4, Math.max(4, R.height - H - 6))) + 'px';
        const out = e => { if (!box2.contains(e.target) && !at.contains(e.target)) closeMenu(); }, btns = () => [...box2.querySelectorAll('button:not([disabled])')];
        menu = { el: box2, at, out, done, key(k, used) { const b = btns(), i = b.indexOf(p.ownerDocument.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[k]; if (d) { used(); b[(i + d + b.length) % b.length].focus(); } else if (k === 'Tab') used(); } };
        at.setAttribute('aria-expanded', 'true');
        p.ownerDocument.addEventListener('pointerdown', out, true);
        if (!finger) { const b = btns()[0]; if (b) b.focus({ preventScroll: true }); }
      });
    }

    // ---- a sheet over the widget: from the bottom on a phone, in the middle elsewhere
    // F.sheet({ title, html | node, buttons: [{ label, icon, go (the main one), no (a dangerous one), run(sheet) → false: stay open }],
    //           mid: true (always in the middle), full: true (as tall as there is), cls, stay: true (only a button closes it), closed(), live: true (what moves goes on) }) → { el, body, close(), q }
    function sheet(so) {
      closeMenu(); if (party) party();
      const shade = el('div', { class: 'ck-shade' + (so.mid ? ' mid' : '') + (so.full ? ' full' : '') }), card = el('div', { class: 'ck-sheet' + (so.cls ? ' ' + so.cls : ''), role: 'dialog', 'aria-label': so.title || null, tabindex: '-1' });
      const inner = el('div', { class: 'ck-sheet-body' }), from = p.ownerDocument.activeElement;
      if (so.title || !so.stay) card.append(el('div', { class: 'ck-sheet-head' }, [so.title ? el('b', {}, so.title) : el('span'), so.stay ? null : el('button', { type: 'button', class: 'ck-x', 'aria-label': 'Close', html: icon('x'), onclick: () => s.close() })]));
      if (so.html) inner.innerHTML = so.html;
      if (so.node) inner.append(so.node);
      card.append(inner);
      const s = { el: card, body: inner, stay: !!so.stay, stops: !so.live, go: null, open: true, q: q => card.querySelector(q), qa: q => [...card.querySelectorAll(q)],
        close(how) { if (!s.open) return; s.open = false; sheets.splice(sheets.indexOf(s), 1); shade.remove(); check(); if (so.closed) so.closed(how); if (alive && !sheets.length && !finger) { try { (from && from !== document.body && p.contains(from) && from.isConnected ? from : rootEl).focus({ preventScroll: true }); } catch (e) {} } } };
      if (so.buttons && so.buttons.length) {
        const foot = el('div', { class: 'ck-sheet-foot' });
        so.buttons.forEach(b => { const n = el('button', { type: 'button', class: 'ck-b' + (b.go ? ' go' : '') + (b.no ? ' no' : ''), html: (b.icon ? icon(b.icon) : '') + '<span>' + esc(b.label) + '</span>', onclick: () => { if (b.run && b.run(s) === false) return; s.close(b); } }); if (b.go && !s.go) s.go = n; foot.append(n); });
        card.append(foot);
      }
      shade.append(card); rootEl.append(shade); sheets.push(s);
      let press = null;
      shade.addEventListener('pointerdown', e => { press = e.target; });
      shade.addEventListener('click', e => { if (e.target === shade && press === shade && !so.stay) s.close(); });
      if (!finger) (s.go || card).focus({ preventScroll: true }); else { try { p.ownerDocument.activeElement.blur(); } catch (e) {} }
      check();
      return s;
    }
    function unsheet() { sheets.slice().reverse().forEach(s => s.close()); }          // close them all
    // F.confirm({ title, text, ok: 'Delete', no: true }) → Promise(true | false)
    function confirm(c) { return new Promise(done => { let yes = false; sheet({ mid: true, title: c.title, html: c.text ? '<p class="ck-p">' + esc(c.text) + '</p>' : '', buttons: [{ label: c.cancel || 'Cancel' }, { label: c.ok || 'OK', go: !c.no, no: !!c.no, run: () => { yes = true; } }], closed: () => done(yes) }); }); }
    // The end of a game: F.result({ title: 'Solved', stars: 3, rows: [['Time', '1:05'], ['Best', '0:58', true (a new best)]], buttons, party: true })
    function result(r) {
      const rows = (r.rows || []).map(x => '<div class="ck-stat"><span class="ck-k">' + esc(x[0]) + '</span><b class="ck-v">' + esc(x[1]) + (x[2] ? '<em>new best</em>' : '') + '</b></div>').join('');
      const s = sheet({ mid: true, cls: 'ck-result' + (r.cls ? ' ' + r.cls : ''), title: r.title, html: (r.stars == null ? '' : K.stars(r.stars)) + (r.html || '') + (rows ? '<div class="ck-stats">' + rows + '</div>' : ''), buttons: r.buttons, closed: how => { if (party) party(); if (r.closed) r.closed(how); }, stay: r.stay });
      if (r.party) confetti();
      F.say(r.title + (r.rows ? ': ' + r.rows.map(x => x[0] + ' ' + x[1]).join(', ') : ''));
      return s;
    }

    // ---- words that come and go
    let flashEl = null, flashT = 0, snackEl = null, snackT = 0;
    function flash(text, ms, y) {                                                      // over the widget, for a moment; y: how far down (0 to 1), where it covers nothing of interest
      if (!flashEl) { flashEl = el('div', { class: 'ck-flash' }); rootEl.append(flashEl); }
      flashEl.style.top = y == null ? '' : y * 100 + '%';
      flashEl.textContent = text; flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); F.say(text);
      F.stop(flashT); flashT = F.later(() => flashEl.classList.remove('on'), ms || 1500);
    }
    function snack(text, label, run, ms) {                                             // at the bottom, above the bar of buttons, with something to tap: Undo
      if (snackEl) snackEl.remove();
      const n = snackEl = el('div', { class: 'ck-snack' }, [el('span', {}, text), label ? el('button', { type: 'button', onclick: () => { gone(); run(); } }, label) : null]);
      const gone = () => { n.remove(); if (snackEl === n) snackEl = null; };
      rootEl.append(n); F.say(text); F.stop(snackT); snackT = F.later(gone, ms || 5000);
      if (view().getComputedStyle(n).bottom !== '10px') return gone;                   // the widget's own style knows a place
      const R = rootEl.getBoundingClientRect(), bar = [...rootEl.children, ...rootEl.querySelectorAll('.ck-bar')].reverse().find(x => { const b = x.getBoundingClientRect(); return b.height && b.height < 130 && b.top > R.top + R.height / 2 && b.bottom > R.bottom - 30 && !x.closest('.ck-shade') && view().getComputedStyle(x).position !== 'absolute' && (x.matches('button') || x.querySelector('button, input')); });
      if (bar) { const b = bar.getBoundingClientRect(); if (b.left > R.left + 60) n.style.right = R.right - b.left + 8 + 'px'; else n.style.bottom = R.bottom - b.top + 8 + 'px'; }
      return gone;
    }
    // One line of help over the widget, once in a lifetime: F.coach('Tap a tube, then another'); F.coach.done() when it was understood.
    // F.coach(text, key, { at: 'top' }): at the upper edge of the stage, where the lower part is played on
    let coachEl = null;
    function coach(text, key, o) {
      const k = 'coach' + (key || '');
      if (prefs[k]) return;
      coach.done();
      coachEl = el('div', { class: 'ck-coach' }, text); coachEl.dataset.k = k; if (o && o.at === 'top') coachEl.classList.add('top'); rootEl.append(coachEl); F.say(text); seat();
    }
    function seat() {                                                                  // a wide panel: beside the board, where the column has room between the numbers and the buttons
      if (!coachEl) return;
      coachEl.classList.remove('side'); coachEl.removeAttribute('style');
      if (coachEl.classList.contains('top')) { const st = rootEl.querySelector(':scope > .ck-stage'); if (st) coachEl.style.top = st.getBoundingClientRect().top - rootEl.getBoundingClientRect().top + 10 + 'px'; return; }
      const bar = rootEl.querySelector(':scope > .ck-bar'), st = rootEl.querySelector(':scope > .ck-stage');
      if (!bar || !st || !rootEl.classList.contains('ck-wide') || view().getComputedStyle(coachEl).bottom !== '84px') return;
      const R = rootEl.getBoundingClientRect(), b = bar.getBoundingClientRect(), S = st.getBoundingClientRect();
      if (b.left < S.right) return;
      const top = [...rootEl.children].reduce((a, x) => { const r = x.getBoundingClientRect(); return x === bar || x === st || x === coachEl || r.height < 4 || r.right < b.left || r.bottom > b.top + 1 ? a : Math.max(a, r.bottom); }, R.top);
      if (b.top - top < 84) return;
      coachEl.classList.add('side'); coachEl.style.left = b.left - R.left + 'px'; coachEl.style.width = b.width + 'px'; coachEl.style.bottom = R.bottom - b.top + 14 + 'px';
    }
    coach.done = () => { if (!coachEl) return; prefs.set(coachEl.dataset.k, 1); coachEl.remove(); coachEl = null; };
    let party = null;                                                                  // ends the confetti that flies: the next sheet has the floor
    function confetti() {
      if (still()) return;
      if (party) party();
      const c = el('canvas', { class: 'ck-confetti', 'aria-hidden': 'true' }), g = c.getContext('2d'), w = c.width = rootEl.clientWidth, h = c.height = rootEl.clientHeight;
      let t0 = 0;
      const bits = Array.from({ length: 90 }, (x, i) => ({ x: w * (0.2 + Math.random() * 0.6), y: h * 0.42, vx: (Math.random() - 0.5) * w * 1.6, vy: -h * (0.5 + Math.random() * 0.8), r: 3 + Math.random() * 4, a: Math.random() * 6, s: (Math.random() - 0.5) * 14, c: K.hues[i % 9] }));
      rootEl.append(c);
      const step = t => { if (!t0) t0 = t; const s = (t - t0) / 1000; if (s > 1.9 || s < 0 || !alive) { c.remove(); return; } g.clearRect(0, 0, w, h); g.globalAlpha = Math.min(1, (1.9 - s) * 2); bits.forEach(b => { g.save(); g.translate(b.x + b.vx * s, b.y + b.vy * s + h * 1.1 * s * s); g.rotate(b.a + b.s * s); g.fillStyle = b.c; g.fillRect(-b.r, -b.r * 0.55, b.r * 2, b.r * 1.1); g.restore(); }); frame(step); };
      frame(step);
      F.later(() => c.remove(), 4000);
      const end = party = () => { if (party === end) party = null; c.style.opacity = 0; F.later(() => c.remove(), 260); };
    }

    // ---- a sharp canvas: C = F.canvas(node); C.size(w, h); draw on C.g in CSS pixels
    function canvas(node) {
      const C = { el: node, g: node.getContext('2d'), w: 0, h: 0, k: 1, size(w, h) { const k = Math.min(3, view().devicePixelRatio || 1); w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (w !== C.w || h !== C.h || k !== C.k) { C.w = w; C.h = h; C.k = k; node.width = Math.round(w * k); node.height = Math.round(h * k); node.style.width = w + 'px'; node.style.height = h + 'px'; } C.g.setTransform(k, 0, 0, k, 0, 0); return C; }, clear() { C.g.clearRect(0, 0, C.w, C.h); return C.g; } };
      return C;
    }

    // ---- what the phone can do; each lets go when the panel closes
    let lock = null, wantLock = false;
    function awake(on) {                                                               // the screen stays on
      wantLock = !!on;
      if (!wantLock) { if (lock) { const l = lock; lock = null; l.release().catch(() => {}); } return; }
      const n = view().navigator;
      if (lock || !n.wakeLock || unseen()) return;
      n.wakeLock.request('screen').then(l => { if (!alive || !wantLock) { l.release().catch(() => {}); return; } lock = l; l.addEventListener('release', () => { if (lock !== l) return; lock = null; if (alive && wantLock && view() !== window) awake(true); }); }, () => {});
    }
    F.on(document, 'visibilitychange', () => { if (!unseen() && wantLock) awake(true); });
    offs.push(() => awake(false));
    // F.camera(video, { front: true }) → Promise(stream); the error's .say is a sentence for the user
    function camera(video, c) {
      const md = navigator.mediaDevices, fail = say => { const e = new Error(say); e.say = say; return Promise.reject(e); };
      if (!md || !md.getUserMedia) return fail(window.isSecureContext === false ? 'The camera needs a secure (https) page.' : 'This browser can’t use the camera here.');
      return md.getUserMedia({ audio: false, video: Object.assign({ facingMode: { ideal: c && c.front ? 'user' : 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, (c && c.video) || {}) }).then(stream => {
        const end = () => stream.getTracks().forEach(t => t.stop());
        if (!alive) { end(); return fail('Closed'); }
        offs.push(end);
        if (video) { video.setAttribute('playsinline', ''); video.muted = true; video.srcObject = stream; const pl = video.play(); if (pl && pl.catch) pl.catch(() => {}); }
        stream.end = end;
        return stream;
      }, e => fail(why(e, 'camera')));
    }
    // F.mic() → Promise({ ac, source, stream, end() }): the sound as it is, without the phone's voice filters
    function mic() {
      const md = navigator.mediaDevices, a = audio(), fail = say => { const e = new Error(say); e.say = say; return Promise.reject(e); };
      if (!md || !md.getUserMedia || !a) return fail(window.isSecureContext === false ? 'The microphone needs a secure (https) page.' : 'This browser can’t use the microphone here.');
      return md.getUserMedia({ video: false, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(stream => {
        const source = a.createMediaStreamSource(stream), end = () => { try { source.disconnect(); } catch (e) {} stream.getTracks().forEach(t => t.stop()); };
        if (!alive) { end(); return fail('Closed'); }
        offs.push(end);
        return { ac: a, source, stream, end };
      }, e => fail(why(e, 'microphone')));
    }
    function why(e, what) { return e && /NotAllowed|Security/.test(e.name) ? 'The ' + what + ' is blocked for this site. Allow it in the browser’s settings.' : e && /NotFound|Overconstrained/.test(e.name) ? 'No ' + what + ' found.' : e && /NotReadable|Abort/.test(e.name) ? 'The ' + what + ' is in use by something else.' : 'The ' + what + ' didn’t start.'; }

    // ---- the end
    function close() { if (p.isConnected) p.remove(); done(); }
    function done() {
      if (!alive) return;
      put();
      alive = false;
      frames.delete(o.id);
      if (raf) raf();
      timers.forEach(t => { clearTimeout(t); clearInterval(t); });
      if (keyDoc) keyDoc.removeEventListener('keydown', onKey, true);
      offs.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
      if (menu) p.ownerDocument.removeEventListener('pointerdown', menu.out, true);
      if (o.close) try { o.close(); } catch (e) { console.error(e); }
      if (ac && !frames.size) hush();
      if (!finger) try { Cade.editor.focus(); } catch (e) {}
    }
    p._onClose = done;
    // A click on it brings the keys here, on a board too (K.drag keeps the browser from doing so).
    if (!finger) F.on(p, 'pointerdown', () => { const d = p.ownerDocument; if (!p.contains(d.activeElement)) try { rootEl.focus({ preventScroll: true }); } catch (e) {} }, { capture: true, passive: true });
    if (o.sound) F.on(p, 'pointerdown', () => { if (prefs.sound) audio(); }, { capture: true, passive: true });

    relayout();
    frame(() => { given = true; if (alive) relayout(); });   // before the first picture of it, with everything in place
    if (!finger) try { rootEl.focus({ preventScroll: true }); } catch (e) {}
    return F;
  };

  // iOS gives the motion sensors only when asked from a tap. → Promise('granted' | 'denied' | 'none')
  K.motion = function () {
    const D = window.DeviceOrientationEvent, M = window.DeviceMotionEvent;
    if (!D && !M) return Promise.resolve('none');
    const ask = [D, M].filter(x => x && typeof x.requestPermission === 'function').map(x => { try { return x.requestPermission().catch(() => 'denied'); } catch (e) { return Promise.resolve('denied'); } });
    return ask.length ? Promise.all(ask).then(r => (r.indexOf('granted') !== -1 ? 'granted' : 'denied')) : Promise.resolve('granted');
  };
  K.asksMotion = () => { const D = window.DeviceOrientationEvent; return !!(D && typeof D.requestPermission === 'function'); };

  window.CadeKit = K;
})();
