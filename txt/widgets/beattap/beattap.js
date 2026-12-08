/* Beat Tap — a rhythm game for Cade.txt.
 *
 * Ten original synthesized songs (beattap-engine.js composes them from seeds;
 * beattap-audio.js plays them with Web Audio), charts generated from each
 * song's own events at four difficulties, and a lane playfield on a canvas.
 *
 * Timing: one AudioContext clock. The audible time is estimated from
 * getOutputTimestamp() (falling back to currentTime − outputLatency) and
 * smoothed into an offset against performance.now(), so a frame and an input
 * event's timeStamp map to the same clock. Presses are judged at that time
 * minus the player's audio offset; notes are drawn at it plus the visual
 * offset. Both offsets come from Settings → Calibrate.
 *
 * Loop: one requestAnimationFrame loop while a song is on screen, driven by
 * that clock (never by counting frames); nothing in it allocates — notes and
 * hit effects are pooled, HUD strings are rebuilt only when a value changes.
 * Pausing (button, Escape, the tab hidden, the panel minimized, the window
 * losing focus) silences the music and suspends the context; resuming counts
 * 3-2-1 while the song rewinds two seconds so you can find the beat again.
 *
 * Storage: settings and bests in Cade.store ('cade-beattap'); bests also in
 * Cade.syncedBlob('beattap') as { v: 1, b: { '<song>:<difficulty>': best } },
 * merged field by field (max) both ways. Chart ratings for the difficulty
 * dots are cached in 'cade-beattap-ratings'.
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('beattap.css');
  var BASE = typeof Cade.baseURL === 'function' ? Cade.baseURL() : './txt/widgets/beattap/';

  var NAME = 'Beat Tap', ICON = '🎶', PANEL_ID = 'beattap-panel';
  var SKEY = 'cade-beattap', RKEY = 'cade-beattap-ratings';
  var FILES = [['beattap-engine.js', '__BeatTapEngine'], ['beattap-audio.js', '__BeatTapAudio']];
  var LANE_HUES = { 4: ['teal', 'blue', 'purple', 'pink'], 3: ['teal', 'purple', 'pink'] };
  var FADE_H = 88;
  var CD_SEC = 2.4, REWIND_SEC = 2, FX_N = 24, FT_N = 240;
  var JUDGE_MS = 520;
  var E = null, AU = null, S = null;

  var IC = {
    gear: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.7L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'
  };
  var KEY_NAMES = { Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', Enter: 'Enter', ShiftLeft: 'L⇧', ShiftRight: 'R⇧', Tab: 'Tab' };
  function keyName(code) {
    if (!code) return '';
    if (KEY_NAMES[code]) return KEY_NAMES[code];
    var m = /^Key([A-Z])$/.exec(code) || /^Digit(\d)$/.exec(code) || /^Numpad(\w+)$/.exec(code);
    return m ? m[1] : code.slice(0, 5);
  }

  // ---- small helpers ----
  function esc(s) { return Cade.escapeHtml(String(s)); }
  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function jget(k) { try { return JSON.parse(sget(k) || 'null'); } catch (e) { return null; } }
  function toast(m, t) { try { Cade.showToast(m, t || 'info', 2200); } catch (e) {} }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function isMin() { return !!(S && Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function mq(q) { try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; } }
  function fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtPct(a) { return (Math.round(a * 100) / 100).toFixed(2) + '%'; }
  function signed(ms) { return (ms > 0 ? '+' : ms < 0 ? '−' : '') + Math.abs(Math.round(ms)) + ' ms'; }
  function evMs(e) {
    var now = performance.now(), t = e && e.timeStamp;
    return t > 0 && Math.abs(t - now) < 1000 ? t : now;
  }

  var libP = null;
  function addScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true; s.onload = res;
      s.onerror = function () { rej(new Error('Could not load ' + src.split('/').pop())); };
      document.head.appendChild(s);
    });
  }
  function libs() {
    if (!libP) {
      libP = Promise.all(FILES.map(function (f) { return window[f[1]] ? null : addScript(BASE + f[0]); })).then(function () {
        E = window.__BeatTapEngine; AU = window.__BeatTapAudio;
        if (!E || !AU) throw new Error('Beat Tap did not load');
      }).catch(function (e) { libP = null; throw e; });
    }
    return libP;
  }

  // =========================================================================
  // Persistence
  // =========================================================================
  function loadLocal() {
    var o = jget(SKEY) || {};
    return { set: E.normSettings(o.settings), bests: E.normBests(o.bests) };
  }
  function saveSoon() { if (!S) return; clearTimeout(S.saveT); S.saveT = setTimeout(saveNow, 400); }
  function saveNow() {
    if (!S) return;
    clearTimeout(S.saveT); S.saveT = 0;
    sset(SKEY, JSON.stringify({ v: 1, settings: S.set, bests: S.bests }));
  }
  function initBlob() {
    if (typeof Cade.syncedBlob !== 'function') return;
    try {
      S.blob = Cade.syncedBlob('beattap', { onChange: function (data) { if (S && S.blob) absorb(data && data.b); } });
      var d = S.blob.get();
      absorb(d && d.b);
    } catch (e) { S.blob = null; }
  }
  // Merge a remote copy of the bests into ours; push back what it lacked.
  function absorb(remote) {
    var r = E.normBests(remote), merged = E.mergeBests(S.bests, r);
    if (!E.sameBests(merged, S.bests)) { S.bests = merged; saveSoon(); if (S.screen === 'home') updateHome(); }
    if (!E.sameBests(merged, r)) pushBlob();
  }
  function pushBlob() { if (S && S.blob) { try { S.blob.set({ v: 1, b: S.bests }); } catch (e) {} } }

  // Chart ratings (difficulty dots), computed in idle time and cached.
  function loadRatings() {
    var o = jget(RKEY);
    return o && o.v === E.VERSION && o.r && typeof o.r === 'object' ? o.r : {};
  }
  function idle(fn) {
    if (window.requestIdleCallback) return window.requestIdleCallback(fn, { timeout: 400 });
    return setTimeout(fn, 30);
  }
  function rateNext() {
    if (!S || S.rateT) return;
    var diff = S.set.diff, todo = null;
    for (var i = 0; i < E.SONGS.length; i++) if (S.ratings[E.bestKey(E.SONGS[i].id, diff)] == null) { todo = E.SONGS[i]; break; }
    if (!todo) {
      for (var d = 0; d < E.DIFFS.length && !todo; d++) for (i = 0; i < E.SONGS.length; i++) if (S.ratings[E.bestKey(E.SONGS[i].id, E.DIFFS[d])] == null) { todo = E.SONGS[i]; break; }
      if (!todo) return;
    }
    S.rateIdle = !!window.requestIdleCallback;
    S.rateT = idle(function () {
      if (!S) return;
      S.rateT = 0; S.rateIdle = false;
      if (S.screen === 'play') { S.rateT = setTimeout(function () { if (S) { S.rateT = 0; rateNext(); } }, 2000); return; }
      var song = E.buildSong(todo);
      E.DIFFS.forEach(function (d) { S.ratings[E.bestKey(todo.id, d)] = E.buildChart(song, d).stats.rating; });
      sset(RKEY, JSON.stringify({ v: E.VERSION, r: S.ratings }));
      if (S.screen === 'home') updateDots();
      rateNext();
    });
  }

  // Songs and charts in play (a couple kept around).
  function getSong(id) {
    if (S.songCache[id]) return S.songCache[id];
    var keys = Object.keys(S.songCache);
    if (keys.length >= 2) delete S.songCache[keys[0]];
    return (S.songCache[id] = E.buildSong(E.songDef(id)));
  }
  function getChart(song, diff) {
    var k = E.bestKey(song.id, diff);
    if (!S.chartCache[k]) S.chartCache[k] = E.buildChart(song, diff);
    S.ratings[k] = S.chartCache[k].stats.rating;
    return S.chartCache[k];
  }

  // =========================================================================
  // Theme, layout, sprites
  // =========================================================================
  function readTheme() {
    if (!S) return;
    var cs = getComputedStyle(S.panel);
    function v(n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; }
    var fam = '';
    try { fam = getComputedStyle(document.body).fontFamily; } catch (e) {}
    fam = fam || 'system-ui, sans-serif';
    S.col = {
      dark: document.documentElement.getAttribute('data-theme') === 'dark',
      bg: v('--surface', '#fff'), bg2: v('--surface-2', '#f5f5f4'), border: v('--border', '#e2e0dc'), text: v('--text', '#1c1917'),
      muted: v('--text-muted', '#78716c'), faint: v('--text-faint', '#a8a29e'), accent: v('--accent', '#0f9598'),
      error: v('--error', '#dc2626'), success: v('--success', '#16a34a'), blue: v('--ws-blue-fg', '#0284c7'), amber: v('--ws-amber-fg', '#b45309'),
      hue: {}
    };
    ['teal', 'blue', 'purple', 'pink', 'amber', 'green', 'orange'].forEach(function (h) {
      S.col.hue[h] = { fg: v('--ws-' + h + '-fg', '#0d9488'), bg: v('--ws-' + h + '-bg', 'rgba(20,184,166,0.10)'), bd: v('--ws-' + h + '-bd', 'rgba(20,184,166,0.35)') };
    });
    S.F = {
      lbl: '600 10px ' + fam, val: '700 17px ' + fam, mult: '700 12px ' + fam, combo: '700 34px ' + fam,
      judge: '700 16px ' + fam, small: '600 10px ' + fam, key: '600 12px ' + fam, cd: '700 72px ' + fam, title: '700 18px ' + fam, sub: '500 12px ' + fam
    };
    S.spritesDirty = true;
  }
  function availH() {
    var vh = window.innerHeight || 700, vv = window.visualViewport;
    if (vv && vv.height && vv.scale <= 1.01) vh = Math.min(vh, vv.height);
    var r = S.panel.getBoundingClientRect(), hd = S.panel.querySelector('.cade-panel-head');
    var solo = S.panel.classList.contains('cade-solo-panel');
    var top = solo ? 0 : clamp(r.top, 0, 160);
    return vh - top - (hd ? hd.offsetHeight || 40 : 40) - (solo ? 4 : 14);
  }
  function layout() {
    if (!S) return;
    var phone = (window.innerWidth || 800) < 600;
    var h = Math.floor(clamp(availH(), 340, phone ? 920 : 720));
    S.stage.style.height = h + 'px';
    var w = Math.floor(S.stage.clientWidth || (phone ? window.innerWidth - 12 : 420));
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    S.W = w; S.H = h; S.dpr = dpr;
    S.cv.style.width = w + 'px'; S.cv.style.height = h + 'px';
    S.cv.width = Math.round(w * dpr); S.cv.height = Math.round(h * dpr);
    S.coarse = mq('(pointer: coarse)');
    geometry();
  }
  function geometry() {
    var lanes = S.G ? S.G.lanes : (S.set.diff === 'easy' ? 3 : 4);
    var lw = Math.floor(Math.min(lanes === 3 ? 108 : 92, (S.W - 16) / lanes));
    var keyH = Math.round(clamp(S.H * 0.15, 60, 96));
    S.L = {
      lanes: lanes, lw: lw, lx: Math.round((S.W - lw * lanes) / 2), hitY: S.H - keyH, keyH: keyH,
      nw: lw - 12, nh: Math.round(clamp(lw * 0.2, 12, 18)), bw: Math.max(8, Math.round(lw * 0.34)),
      comboY: Math.round(S.H * 0.34), judgeY: Math.round(S.H * 0.47)
    };
    S.spritesDirty = true;
  }
  function rrect(x, X, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    x.beginPath();
    x.moveTo(X + r, y); x.lineTo(X + w - r, y); x.arcTo(X + w, y, X + w, y + r, r);
    x.lineTo(X + w, y + h - r); x.arcTo(X + w, y + h, X + w - r, y + h, r);
    x.lineTo(X + r, y + h); x.arcTo(X, y + h, X, y + h - r, r);
    x.lineTo(X, y + r); x.arcTo(X, y, X + r, y, r);
    x.closePath();
  }
  function mkCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * S.dpr)); c.height = Math.max(1, Math.ceil(h * S.dpr));
    var x = c.getContext('2d');
    x.scale(S.dpr, S.dpr);
    return { c: c, x: x };
  }
  // Pre-rendered note heads per lane, receptor outlines and the hit beam.
  function fadeSprite(w, h, color, up) {
    var k = mkCanvas(w, h), x = k.x, g = x.createLinearGradient(0, up ? h : 0, 0, up ? 0 : h);
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    if (!up) g.addColorStop(0.52, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, w, h);
    return k.c;
  }
  function buildSprites() {
    if (!S || !S.col || !S.L) return;
    S.spritesDirty = false;
    var L = S.L, C = S.col, hues = LANE_HUES[L.lanes];
    S.spr = [];
    for (var i = 0; i < L.lanes; i++) {
      var fg = C.hue[hues[i]].fg, k = mkCanvas(L.nw, L.nh), x = k.x;
      rrect(x, 0, 0, L.nw, L.nh, L.nh / 2); x.fillStyle = fg; x.fill();
      x.globalAlpha = C.dark ? 0.28 : 0.34; x.fillStyle = '#ffffff';
      rrect(x, 4, 2, L.nw - 8, Math.max(2, L.nh * 0.3), L.nh * 0.15); x.fill();
      S.spr.push(k.c);
    }
    // a beam per lane (its own hue, fading upward): any color syntax, so paint then mask
    S.beams = [];
    for (i = 0; i < L.lanes; i++) S.beams.push(fadeSprite(16, 128, C.hue[hues[i]].fg, true));
    // the surface color over the HUD band, fading out below it
    S.fade = fadeSprite(8, FADE_H, C.bg, false);
    S.laneCol = hues.map(function (h) { return C.hue[h]; });
  }

  // =========================================================================
  // Audio context and the shared clock
  // =========================================================================
  function ensureAC() {
    if (S.ac && S.ac.state !== 'closed') { if (S.ac.state === 'suspended') { try { S.ac.resume(); } catch (e) {} } return S.ac; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { S.ac = new AC({ latencyHint: 'interactive' }); } catch (e) { try { S.ac = new AC(); } catch (e2) { return null; } }
    S.clk.ok = false;
    return S.ac;
  }
  // The audible time now (seconds on the context clock), smoothed against performance.now().
  function syncClock() {
    var ac = S.ac;
    if (!ac || ac.state !== 'running') return;
    var now = performance.now(), est = ac.currentTime - (ac.outputLatency || ac.baseLatency || 0);
    if (ac.getOutputTimestamp) {
      var ts = ac.getOutputTimestamp();
      if (ts && ts.performanceTime > 0 && ts.contextTime > 0) {
        var e2 = ts.contextTime + (now - ts.performanceTime) / 1000;
        if (Math.abs(e2 - est) < 0.3) est = e2;
      }
    }
    var off = est - now / 1000;
    if (!S.clk.ok || Math.abs(off - S.clk.off) > 0.035) { S.clk.off = off; S.clk.ok = true; }
    else S.clk.off += (off - S.clk.off) * 0.06;
  }
  function audAt(ms) { return ms / 1000 + S.clk.off; }
  function vol() { return S.set.vol / 100; }

  // =========================================================================
  // Game
  // =========================================================================
  function newFx() { var a = []; for (var i = 0; i < FX_N; i++) a.push({ on: 0, lane: 0, t0: 0, k: 0 }); return a; }
  function buildKeyMap(lanes) {
    var keys = lanes === 3 ? S.set.keys3 : S.set.keys4, map = {};
    keys.forEach(function (arr, lane) { arr.forEach(function (c) { map[c] = lane; }); });
    S.keyMap = map;
    S.keyLbl = keys.map(function (arr) { return arr.map(keyName).join(' '); });
  }
  function startGame(id, diff, practice) {
    var ac = ensureAC();
    if (!ac) { toast('This browser can’t play Web Audio', 'error'); return; }
    if (S.G) endGame(true);
    var song = getSong(id), chart = getChart(song, diff);
    var tl = practice ? E.timeline(song, { rate: practice.rate, from: practice.sec, loop: practice.loop && practice.sec >= 0 }) : E.timeline(song, {});
    var notes = E.playNotes(chart, tl);
    var play = new E.Play(notes, chart.lanes, { rate: tl.rate, noFail: S.set.noFail || !!practice });
    var approach = E.approachSec(S.set.speed), leadIn = Math.max(2, approach + 0.8);
    var G = {
      id: id, diff: diff, song: song, chart: chart, tl: tl, notes: notes, play: play, rate: tl.rate, lanes: chart.lanes,
      practice: practice || null, approachV: approach * tl.rate, startV: -leadIn * tl.rate,
      endV: tl.endV + 0.6 * tl.rate, paused: false, over: false, cdEnd: 0, pauseV: 0, first: 0,
      jk: -1, jt: 0, jside: 0, hudDirty: true, hud: { acc: '100.00%', score: '0', combo: '', mult: '' },
      title: song.name, sub: E.DIFF_LABEL[diff] + (practice ? ' · practice ' + Math.round(tl.rate * 100) + '%' : '') + ' · ' + song.bpm + ' bpm',
      pr: practice ? 'PRACTICE · ' + Math.round(tl.rate * 100) + '%' + (tl.from >= 0 ? ' · ' + song.sections[tl.from].label.toUpperCase() + (tl.loop ? ' LOOP' : '') : '') : '',
      vD: 0, vJ: 0
    };
    G.ctx0 = ac.currentTime + leadIn + 0.08;
    G.vD = G.vJ = G.startV;
    G.mixer = new AU.Mixer(ac, song.inst, vol(), song.bpm, tl.rate);
    G.sched = new AU.Scheduler(ac, G.mixer, song, tl, G.ctx0, 0);
    play.onJudge = onJudge;
    S.G = G;
    S.clk.ok = false;
    resetInput();
    buildKeyMap(G.lanes);
    geometry();
    S.screen = 'play';
    S.ovl.innerHTML = ''; S.ovl.hidden = true;
    S.root.classList.add('btp-playing');
    syncHead();
    G.sched.tick(0.3);
    startSchedTimer();
    S.live.textContent = song.name + ', ' + E.DIFF_LABEL[diff] + '. ' + (S.coarse ? 'Tap the lanes as notes reach the line.' : 'Keys ' + S.keyLbl.join(', ') + '.');
    kick();
  }
  // Stop the current run (no results). quiet: no screen change.
  function endGame(quiet) {
    var G = S.G;
    if (!G) return;
    G.over = true;
    if (G.mixer) G.mixer.kill(0.05);
    G.sched = null;
    stopSchedTimer(); stopLoop();
    clearTimeout(S.failT);
    S.G = null;
    resetInput();
    S.root.classList.remove('btp-playing');
    if (!quiet) syncHead();
  }
  function onJudge(kind, lane, ms, idx, tail) {
    var G = S.G;
    if (!G) return;
    G.hudDirty = true;
    if (kind < 3) {
      if (!tail || G.jk < 0 || performance.now() - G.jt > 200) {
        var f = null, old = 0;
        for (var i = 0; i < FX_N; i++) { if (!S.fx[i].on) { f = S.fx[i]; break; } if (S.fx[i].t0 < S.fx[old].t0) old = i; }
        if (!f) f = S.fx[old];
        f.on = 1; f.lane = lane; f.t0 = performance.now(); f.k = kind;
      }
      if (!tail) { G.jk = kind; G.jt = performance.now(); G.jside = kind > 0 ? (ms < 0 ? -1 : 1) : 0; }
    } else {
      S.missT[lane] = performance.now();
      G.jk = 3; G.jt = performance.now(); G.jside = 0;
    }
  }
  function refreshHud(G) {
    var p = G.play;
    G.hud.acc = fmtPct(p.accuracy());
    G.hud.score = fmtInt(p.score);
    G.hud.combo = p.combo >= 4 ? String(p.combo) : '';
    var m = E.multiplier(p.combo);
    G.hud.mult = m > 1 ? '×' + m : '';
    G.hudDirty = false;
  }

  // ---- loop ----
  function loopOn() { return !!(S && S.G && !S.G.over && !S.G.paused && !document.hidden && !isMin()); }
  function kick() { if (S && !S.raf && loopOn()) S.raf = requestAnimationFrame(frame); }
  function stopLoop() { if (S && S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; } }
  function startSchedTimer() {
    stopSchedTimer();
    S.schedT = setInterval(function () { if (S && S.G && S.G.sched && !S.G.paused) S.G.sched.tick(0.3); }, 25);
  }
  function stopSchedTimer() { if (S && S.schedT) { clearInterval(S.schedT); S.schedT = 0; } }
  function frame() {
    if (!S) return;
    S.raf = 0;
    if (!S.panel.isConnected) { teardown(); return; }
    var G = S.G;
    if (!G || !loopOn()) return;
    var t0 = performance.now();
    syncClock();
    pollPad(t0);
    if (!S.G || G.paused) return;
    var aud = audAt(t0);
    G.vJ = E.tapV(aud, G.ctx0, G.rate, S.set.audioMs);
    G.vD = E.viewV(aud, G.ctx0, G.rate, S.set.visualMs);
    G.play.update(G.vJ);
    if (G.sched) G.sched.tick(0.3);
    if (S.spritesDirty) buildSprites();
    draw(G, G.vD, t0);
    if (G.play.failed) { fail(); return; }
    if ((G.vJ >= G.endV && G.play.done()) || G.vJ >= G.endV + 3 * G.rate) { finish(); return; }
    S.ft[S.fi % FT_N] = performance.now() - t0; S.fi++;
    S.raf = requestAnimationFrame(frame);
  }

  // ---- drawing (no allocations) ----
  function draw(G, v, now) {
    var c = S.ctx, W = S.W, H = S.H, C = S.col, L = S.L, lanes = L.lanes, i, x;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
    var lx = L.lx, lw = L.lw, hitY = L.hitY, lanesW = lw * lanes;
    // lanes, with a pulse on every beat
    var pulse = 0;
    if (S.set.pulse && !S.rm) {
      var ph = v / G.song.beatSec;
      ph -= Math.floor(ph);
      pulse = G.paused ? 0 : Math.exp(-ph * 5);
    }
    for (i = 0; i < lanes; i++) {
      x = lx + i * lw;
      c.fillStyle = S.laneCol[i].bg; c.fillRect(x, 0, lw, H);
      if (pulse > 0.02) { c.globalAlpha = pulse * 0.55; c.fillRect(x, 0, lw, hitY); c.globalAlpha = 1; }
      if (S.down[i] > 0) { c.globalAlpha = 0.2; c.drawImage(S.beams[i], x, hitY - 150, lw, 150); c.globalAlpha = 1; }
    }
    c.fillStyle = C.border;
    for (i = 0; i <= lanes; i++) c.fillRect(lx + i * lw - (i === lanes ? 1 : 0), 0, 1, H);
    // bar lines
    var pxV = hitY / G.approachV, barV = G.song.barSec;
    var vTop = v + (hitY + 20) / pxV, vBot = v - (H - hitY + 20) / pxV;
    c.globalAlpha = 0.5;
    for (var b = Math.ceil(vBot / barV); b * barV <= vTop; b++) {
      var by = hitY - (b * barV - v) * pxV;
      c.fillRect(lx, by, lanesW, 1);
    }
    c.globalAlpha = 1;
    // hit line and receptors
    c.fillStyle = C.text; c.globalAlpha = 0.32; c.fillRect(lx, hitY - 1, lanesW, 2); c.globalAlpha = 1;
    var nw = L.nw, nh = L.nh;
    for (i = 0; i < lanes; i++) {
      x = lx + i * lw + 6;
      var miss = now - S.missT[i];
      c.strokeStyle = miss < 260 ? C.error : S.laneCol[i].fg;
      c.globalAlpha = miss < 260 ? 0.9 - miss / 300 : S.down[i] > 0 ? 0.95 : 0.4;
      c.lineWidth = S.down[i] > 0 ? 2 : 1.5;
      rrect(c, x, hitY - nh / 2, nw, nh, nh / 2); c.stroke();
      if (S.down[i] > 0) { c.globalAlpha = 0.22; c.fillStyle = S.laneCol[i].fg; c.fill(); }
    }
    c.globalAlpha = 1;
    // combo: behind the notes, so it never hides one
    if (G.hudDirty) refreshHud(G);
    if (G.hud.combo && !G.cdEnd) {
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.font = S.F.lbl; c.fillStyle = C.muted; c.fillText('COMBO', W / 2, L.comboY - 30);
      c.font = S.F.combo; c.fillStyle = C.text; c.globalAlpha = 0.72; c.fillText(G.hud.combo, W / 2, L.comboY + 4); c.globalAlpha = 1;
      if (G.hud.mult) { c.font = S.F.mult; c.fillStyle = C.accent; c.fillText(G.hud.mult, W / 2, L.comboY + 24); }
    }
    // notes
    var notes = G.notes, st = G.play.st, n = notes.length, nt, s, y;
    i = G.first;
    while (i < n && (st[i] === 3 || (st[i] === 4 && notes[i].end < vBot))) i++;
    G.first = i;
    for (; i < n; i++) {
      nt = notes[i];
      if (nt.t > vTop) break;
      s = st[i];
      if (s === 3) continue;
      x = lx + nt.lane * lw;
      y = hitY - (nt.t - v) * pxV;
      if (nt.hold) {
        var yEnd = hitY - (nt.end - v) * pxV, yHead = s === 2 ? hitY : y;
        if (yHead > yEnd) {
          c.fillStyle = S.laneCol[nt.lane].fg;
          c.globalAlpha = s === 4 ? 0.14 : s === 2 ? 0.62 : 0.4;
          c.fillRect(x + (lw - L.bw) / 2, yEnd, L.bw, yHead - yEnd);
          c.globalAlpha = s === 4 ? 0.2 : 0.85;
          c.fillRect(x + 8, yEnd - 2, lw - 16, 4);
        }
        if (s === 2) { c.globalAlpha = 0.3; c.drawImage(S.beams[nt.lane], x, hitY - 110, lw, 110); }
        y = yHead;
      }
      if (y < -nh || y > H + nh) continue;
      if (nt.chord && i + 1 < n && notes[i + 1].t === nt.t && st[i + 1] !== 3) {
        var x2 = lx + notes[i + 1].lane * lw;
        c.globalAlpha = s === 4 ? 0.15 : 0.45; c.fillStyle = C.muted;
        c.fillRect(x + lw / 2, y - 1, x2 - x, 2);
      }
      c.globalAlpha = s === 4 ? 0.28 : 1;
      c.drawImage(S.spr[nt.lane], x + 6, y - nh / 2, nw, nh);
    }
    c.globalAlpha = 1;
    // hit effects (pooled)
    for (i = 0; i < FX_N; i++) {
      var f = S.fx[i];
      if (!f.on) continue;
      var age = (now - f.t0) / 320;
      if (age >= 1 || age < 0) { f.on = 0; continue; }
      x = lx + f.lane * lw;
      var hgt = S.rm ? 90 : 70 + 60 * age;
      c.globalAlpha = (1 - age) * (f.k === 0 ? 0.75 : f.k === 1 ? 0.5 : 0.3);
      c.drawImage(S.beams[f.lane], x + 2, hitY - hgt, lw - 4, hgt);
      c.fillStyle = f.k === 0 ? C.accent : S.laneCol[f.lane].fg;
      var grow = S.rm ? 0 : 6 * age;
      rrect(c, x + 6 - grow, hitY - nh / 2 - grow, nw + 2 * grow, nh + 2 * grow, nh / 2 + grow);
      c.globalAlpha = (1 - age) * 0.5; c.fill();
    }
    c.globalAlpha = 1;
    // keys under the line
    if (!S.coarse) {
      c.font = S.F.key; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (i = 0; i < lanes; i++) {
        c.fillStyle = S.down[i] > 0 ? S.laneCol[i].fg : C.faint;
        c.fillText(S.keyLbl[i], lx + i * lw + lw / 2, hitY + L.keyH * 0.5);
      }
    }
    // top fade + HUD
    c.drawImage(S.fade, 0, 0, W, FADE_H);
    var p = G.play, prog = clamp((G.vJ - 0) / (G.tl.endV || 1), 0, 1);
    c.fillStyle = C.accent; c.globalAlpha = 0.55; c.fillRect(0, 0, W * prog, 2); c.globalAlpha = 1;
    c.textBaseline = 'alphabetic';
    c.font = S.F.lbl; c.fillStyle = C.muted; c.textAlign = 'left'; c.fillText('ACCURACY', 12, 21);
    c.textAlign = 'right'; c.fillText('SCORE', W - 12, 21);
    c.font = S.F.val; c.fillStyle = C.text; c.textAlign = 'left'; c.fillText(G.hud.acc, 12, 41);
    c.textAlign = 'right'; c.fillText(G.hud.score, W - 12, 41);
    c.textAlign = 'center';
    if (!p.noFail) {
      var hw = Math.min(120, lanesW * 0.5), hx = (W - hw) / 2, hv = p.health;
      c.font = S.F.lbl; c.fillStyle = C.muted; c.fillText('HEALTH', W / 2, 21);
      c.fillStyle = C.border; c.fillRect(hx, 30, hw, 4);
      c.fillStyle = hv > 0.5 ? C.success : hv > 0.25 ? C.amber : C.error;
      c.fillRect(hx, 30, hw * hv, 4);
    } else if (G.pr) {
      c.font = S.F.lbl; c.fillStyle = C.muted; c.fillText(G.pr, W / 2, 21);
    }
    // judgment
    if (G.jk >= 0) {
      var ja = (now - G.jt) / JUDGE_MS;
      if (ja < 1) {
        var jy = L.judgeY - (S.rm ? 0 : 4 * (1 - Math.min(1, ja * 4)));
        c.globalAlpha = ja < 0.6 ? 1 : (1 - ja) / 0.4;
        c.font = S.F.judge;
        c.fillStyle = G.jk === 0 ? C.accent : G.jk === 1 ? C.blue : G.jk === 2 ? C.muted : C.error;
        c.fillText(E.J_NAMES[G.jk], W / 2, jy);
        if (G.jside) { c.font = S.F.small; c.fillStyle = C.muted; c.fillText(G.jside < 0 ? 'EARLY' : 'LATE', W / 2, jy + 16); }
        c.globalAlpha = 1;
      }
    }
    // lead-in title, countdown
    if (v < 0 && !G.cdEnd) {
      c.globalAlpha = clamp(-v / G.rate - 0.3, 0, 1);
      c.font = S.F.title; c.fillStyle = C.text; c.fillText(G.title, W / 2, L.judgeY - 10);
      c.font = S.F.sub; c.fillStyle = C.muted; c.fillText(G.sub, W / 2, L.judgeY + 12);
      c.globalAlpha = 1;
    }
    if (G.cdEnd) {
      var left = G.cdEnd - now;
      if (left <= 0) G.cdEnd = 0;
      else {
        var k = Math.ceil(left / (CD_SEC * 1000 / 3)), frac = left / (CD_SEC * 1000 / 3) - (k - 1);
        c.globalAlpha = clamp(frac * 1.6, 0, 1) * 0.9;
        c.font = S.F.cd; c.fillStyle = C.accent; c.textBaseline = 'middle';
        c.fillText(k === 3 ? '3' : k === 2 ? '2' : '1', W / 2, L.judgeY - 40);
        c.globalAlpha = 1; c.textBaseline = 'alphabetic';
      }
    }
  }

  // ---- input ----
  function resetInput() {
    S.down = new Int8Array(4); S.keysDown = {}; S.ptr = {}; S.missT = new Float64Array(4).fill(-1e9);
    S.pad = { b: new Uint8Array(20) };
  }
  function laneDown(lane, ms) {
    var G = S.G;
    if (!G || lane < 0 || lane >= G.lanes) return;
    S.down[lane]++;
    if (S.down[lane] === 1 && !G.paused && !G.over) G.play.press(lane, E.tapV(audAt(ms), G.ctx0, G.rate, S.set.audioMs));
    if (!S.raf) kick();
  }
  function laneUp(lane, ms) {
    var G = S.G;
    if (!G || lane < 0 || lane >= G.lanes || S.down[lane] <= 0) return;
    S.down[lane]--;
    if (S.down[lane] === 0 && !G.paused && !G.over) G.play.release(lane, E.tapV(audAt(ms), G.ctx0, G.rate, S.set.audioMs));
  }
  function releaseAll() {
    if (!S.down) return;
    for (var i = 0; i < 4; i++) S.down[i] = 0;
    S.keysDown = {}; S.ptr = {};
  }
  function laneAt(clientX) {
    var r = S.cv.getBoundingClientRect(), x = clientX - r.left;
    return clamp(Math.floor((x - S.L.lx) / S.L.lw), 0, S.L.lanes - 1);
  }
  // Gamepad: d-pad left / LB → lane 1, d-pad up or down / LT → 2, X / A / RT → 3, B / Y / RB → 4 (3 lanes: left, A, right).
  var PAD4 = [[14, 4], [12, 13, 6], [2, 0, 7], [1, 3, 5]], PAD3 = [[14, 4, 6], [12, 13, 0, 2], [1, 3, 5, 7]];
  function pollPad(now) {
    var pads = null;
    try { pads = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { pads = null; }
    if (!pads || !S.G) return;
    var p = null;
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected !== false) { p = pads[i]; break; }
    if (!p) return;
    var ms = p.timestamp > 0 && Math.abs(p.timestamp - now) < 200 ? p.timestamp : now;
    var map = S.G.lanes === 3 ? PAD3 : PAD4;
    for (var l = 0; l < map.length; l++) {
      for (var k = 0; k < map[l].length; k++) {
        var bi = map[l][k], btn = p.buttons[bi], on = !!btn && (btn.pressed || btn.value > 0.5) ? 1 : 0;
        if (on !== S.pad.b[bi]) { S.pad.b[bi] = on; if (on) laneDown(l, ms); else laneUp(l, ms); }
      }
    }
    var stb = p.buttons[9], sv = stb && stb.pressed ? 1 : 0;
    if (sv && !S.pad.b[9]) pause();
    S.pad.b[9] = sv;
  }
  function onKeyDown(e) {
    if (!S) return;
    if (!S.panel.isConnected) { teardown(); return; }
    if (isMin() || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target, inPanel = t && S.panel.contains(t);
    if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !(inPanel && t.type !== 'text')) return;
    if (t && t.isContentEditable && !inPanel) return;
    var code = e.code || '';
    if (S.bind) { bindKey(e, code); return; }
    if (S.screen === 'play' && S.G) {
      var G = S.G;
      if (code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (G.paused) resume(); else pause(); return; }
      if (G.paused) {
        if ((code === 'Enter' || code === 'Space') && !(t && t.tagName === 'BUTTON' && inPanel)) { e.preventDefault(); if (!e.repeat) resume(); }
        return;
      }
      var lane = S.keyMap[code];
      if (lane != null) {
        e.preventDefault(); e.stopPropagation();
        if (e.repeat || S.keysDown[code]) return;
        S.keysDown[code] = 1;
        laneDown(lane, evMs(e));
        return;
      }
      if (code === 'KeyP') { e.preventDefault(); pause(); }
      return;
    }
    if (S.screen === 'calib' && S.cal && S.cal.run && (code === 'Space' || S.set.keys4.some(function (a) { return a.indexOf(code) >= 0; }) || S.set.keys3.some(function (a) { return a.indexOf(code) >= 0; }))) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) calTap(evMs(e));
      return;
    }
    var ours = inPanel || !t || t === document.body || t === document.documentElement;
    if (!ours) return;
    if (code === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); return; }
    if (S.screen === 'home') {
      if (code === 'ArrowDown' || code === 'ArrowUp') { e.preventDefault(); moveSel(code === 'ArrowDown' ? 1 : -1); return; }
      if ((code === 'Enter' || code === 'NumpadEnter') && S.open) {
        // Enter plays the open song: from the page, or from its own (focused) row
        var onRow = t && t.classList && t.classList.contains('btp-row-main') && t.getAttribute('data-id') === S.open;
        if (onRow || !(t && /^(BUTTON|INPUT)$/.test(t.tagName) && inPanel)) { e.preventDefault(); play(); }
      }
    }
  }
  function onKeyUp(e) {
    if (!S) return;
    var code = e.code || '';
    if (S.keysDown && S.keysDown[code]) {
      delete S.keysDown[code];
      var lane = S.keyMap[code];
      if (lane != null) laneUp(lane, evMs(e));
    }
  }

  // ---- pause, countdown, end ----
  function pause() {
    var G = S && S.G;
    if (!G || G.paused || G.over) return;
    var now = performance.now();
    syncClock();
    G.pauseV = Math.max(G.startV, E.tapV(audAt(now), G.ctx0, G.rate, S.set.audioMs));
    if (G.cdEnd) G.pauseV = Math.max(G.pauseV, G.resumeV || G.pauseV);
    G.play.update(G.pauseV);
    G.play.settleHolds();
    releaseAll();
    G.paused = true; G.cdEnd = 0;
    if (G.mixer) G.mixer.kill(0.04);
    G.sched = null;
    stopSchedTimer(); stopLoop();
    try { if (S.ac && S.ac.state === 'running') S.ac.suspend(); } catch (e) {}
    G.vD = Math.max(G.startV, G.pauseV + S.set.visualMs / 1000 * G.rate);
    if (S.spritesDirty) buildSprites();
    draw(G, G.vD, now);
    showPause();
    syncHead();
  }
  function resume() {
    var G = S && S.G;
    if (!G || !G.paused || G.over) return;
    var ac = ensureAC();
    hideOverlay();
    var go = function () {
      if (!S || S.G !== G || !G.paused) return;
      S.clk.ok = false;
      syncClock();
      var nowAud = S.clk.ok ? audAt(performance.now()) : ac.currentTime;
      var vFrom = Math.max(G.startV, G.pauseV - REWIND_SEC * G.rate);
      G.resumeV = G.pauseV;
      G.ctx0 = nowAud + CD_SEC - G.pauseV / G.rate;
      G.mixer = new AU.Mixer(ac, G.song.inst, vol(), G.song.bpm, G.rate);
      G.sched = new AU.Scheduler(ac, G.mixer, G.song, G.tl, G.ctx0, Math.max(0, vFrom));
      G.paused = false;
      G.cdEnd = performance.now() + CD_SEC * 1000;
      G.first = 0;
      G.sched.tick(0.3);
      startSchedTimer();
      syncHead();
      kick();
    };
    if (ac.state === 'running') go();
    else ac.resume().then(go, go);
  }
  function fail() {
    var G = S.G;
    if (!G || G.over) return;
    G.over = true;
    if (G.mixer) G.mixer.kill(0.9);
    G.sched = null;
    stopSchedTimer(); stopLoop(); releaseAll();
    S.live.textContent = 'Out of health.';
    showBanner('Out of health', 'The song stopped. Turn the health meter off in Settings to play through.');
    S.failT = setTimeout(function () { if (S && S.G === G) finish(true); }, 1600);
  }
  function finish(failed) {
    var G = S.G;
    if (!G) return;
    G.over = true;
    if (G.mixer) G.mixer.kill(failed ? 0.05 : 1.2);
    G.sched = null;
    stopSchedTimer(); stopLoop(); releaseAll();
    var res = G.play.result(), rec = null;
    if (!G.practice) {
      rec = E.recordBest(S.bests, E.bestKey(G.id, G.diff), res, Math.floor(Date.now() / 1000));
      S.bests = rec.bests;
      saveNow(); pushBlob();
    }
    S.lastRun = { id: G.id, diff: G.diff, practice: G.practice };
    S.G = null;
    S.root.classList.remove('btp-playing');
    showResults(G, res, rec);
  }

  // =========================================================================
  // Screens (DOM overlay)
  // =========================================================================
  function hideOverlay() { S.ovl.hidden = true; S.ovl.innerHTML = ''; }
  function showOverlay(html, cls) {
    S.ovl.className = 'btp-ovl' + (cls ? ' ' + cls : '');
    S.ovl.innerHTML = html;
    S.ovl.hidden = false;
    S.ovl.scrollTop = 0;
  }
  function syncHead() {
    if (!S || !S.hb) return;
    var playing = !!(S.G && S.screen === 'play');
    var pb = S.hb.querySelector('[data-h="pause"]'), gb = S.hb.querySelector('[data-h="settings"]');
    pb.hidden = !playing || S.G.paused || S.G.over;
    gb.hidden = playing;
    gb.classList.toggle('on', S.screen === 'settings' || S.screen === 'calib');
    gb.setAttribute('aria-pressed', String(S.screen === 'settings' || S.screen === 'calib'));
  }
  function back() {
    if (S.screen === 'calib') { stopCal(); showSettings(); return; }
    if (S.screen === 'settings' || S.screen === 'results') { showHome(); return; }
    if (S.screen === 'home') {
      if (S.open) { S.open = null; S.pracOpen = false; updateHome(); return; }
      closePanel();
    }
  }

  // ---- home: song list ----
  function dotsHtml(id) {
    var r = S.ratings[E.bestKey(id, S.set.diff)];
    if (r == null) return '<span class="btp-dots is-wait" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
    var d = E.dotsFor(S.set.diff, r), h = '';
    for (var i = 1; i <= 5; i++) h += '<i class="' + (i <= d ? 'on' : '') + '"></i>';
    return '<span class="btp-dots" title="Difficulty ' + d + ' of 5 on ' + E.DIFF_LABEL[S.set.diff] + '" aria-label="Difficulty ' + d + ' of 5">' + h + '</span>';
  }
  function bestHtml(id, diff) {
    var b = S.bests[E.bestKey(id, diff)];
    if (!b || !b.s) return '<span class="btp-best is-none">' + (b && b.n ? 'not cleared' : '–') + '</span>';
    return '<span class="btp-best"><b class="btp-g btp-g-' + E.GRADES[b.g] + '">' + E.GRADES[b.g] + '</b><span class="btp-num">' + (b.a / 100).toFixed(2) + '%</span>' + (b.fc ? '<i class="btp-fc" title="Full combo">FC</i>' : '') + '</span>';
  }
  function bestsCount() {
    var n = Object.keys(S.bests).length;
    return n === 0 ? 'No bests yet' : n === 1 ? 'One best (a song on one difficulty)' : n + ' bests across songs and difficulties';
  }
  function showHome() {
    stopCal();
    S.screen = 'home'; S.bind = null;
    var m = S.metas, rows = m.map(function (x) {
      return '<div class="btp-row" data-id="' + x.id + '">' +
        '<button type="button" class="btp-row-main" data-act="sel" data-id="' + x.id + '" aria-expanded="false">' +
        '<span class="btp-row-top"><span class="btp-name">' + esc(x.name) + '</span><span class="btp-slot-best"></span></span>' +
        '<span class="btp-row-meta"><span class="btp-tag btp-hue-' + x.hue + '">' + esc(x.styleLabel) + '</span>' +
        (x.meter === 3 ? '<span class="btp-tag btp-hue-neutral">3/4</span>' : '') +
        '<span><b class="btp-num">' + x.bpm + '</b> bpm</span><span class="btp-num">' + E.fmtTime(x.dur) + '</span><span class="btp-slot-dots"></span></span>' +
        '</button><div class="btp-detail" hidden></div></div>';
    }).join('');
    var tips = S.set.calibrated ? '' :
      '<div class="btp-tip"><b>First time?</b> Notes fall to the line — hit their lane as they cross it. <button type="button" class="btp-link" data-act="calib">Calibrate your timing</button> so hits land where you hear them.</div>';
    showOverlay(
      '<div class="btp-home">' +
      '<div class="btp-diffs" role="group" aria-label="Difficulty">' + E.DIFFS.map(function (d) {
        return '<button type="button" data-act="diff" data-diff="' + d + '" aria-pressed="false">' + E.DIFF_LABEL[d] + '</button>';
      }).join('') + '</div>' +
      '<div class="btp-diffnote"></div>' + tips +
      '<div class="btp-lbl btp-songs-h"><span>Songs</span><span class="btp-num">' + m.length + '</span></div>' +
      '<div class="btp-list">' + rows + '</div>' +
      '<div class="btp-foot"></div></div>', 'btp-scroll');
    updateHome();
    syncHead();
    rateNext();
    // bring the selected song back into view (after a run, settings, …)
    var open = S.ovl.querySelector('.btp-row.is-open');
    if (open) {
      var ot = open.offsetTop, oh = open.offsetHeight, vh = S.ovl.clientHeight;
      if (ot + oh > vh) S.ovl.scrollTop = Math.max(0, Math.min(ot - 8, ot + oh - vh + 8));
    }
  }
  var DIFF_NOTE = {
    easy: '3 lanes · quarter notes · a few long holds',
    normal: '4 lanes · eighth notes · holds',
    hard: '4 lanes · eighths, some sixteenths · holds, chords on downbeats',
    expert: '4 lanes · sixteenths · holds and chords'
  };
  function updateDots() {
    if (!S || S.screen !== 'home') return;
    S.metas.forEach(function (x) {
      var row = S.ovl.querySelector('.btp-row[data-id="' + x.id + '"] .btp-slot-dots');
      if (row) row.innerHTML = dotsHtml(x.id);
    });
  }
  function updateHome() {
    if (!S || S.screen !== 'home') return;
    var diff = S.set.diff;
    S.ovl.querySelectorAll('[data-act="diff"]').forEach(function (b) {
      var on = b.getAttribute('data-diff') === diff;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    var dn = S.ovl.querySelector('.btp-diffnote');
    if (dn) dn.textContent = DIFF_NOTE[diff];
    var lanes = diff === 'easy' ? S.set.keys3 : S.set.keys4;
    var foot = S.ovl.querySelector('.btp-foot');
    if (foot) foot.innerHTML = S.coarse ? 'Tap the lanes with your thumbs — any height works.' :
      'Keys <span class="btp-kbd">' + lanes.map(function (a) { return esc(a.map(keyName).join('/')); }).join('</span> <span class="btp-kbd">') + '</span> · Esc pauses';
    S.metas.forEach(function (x) {
      var row = S.ovl.querySelector('.btp-row[data-id="' + x.id + '"]');
      if (!row) return;
      var open = S.open === x.id, main = row.querySelector('.btp-row-main');
      row.classList.toggle('is-open', open);
      main.setAttribute('aria-expanded', String(open));
      row.querySelector('.btp-slot-best').innerHTML = bestHtml(x.id, diff);
      row.querySelector('.btp-slot-dots').innerHTML = dotsHtml(x.id);
      var det = row.querySelector('.btp-detail');
      if (open) { det.innerHTML = detailHtml(x); det.hidden = false; }
      else if (!det.hidden) { det.hidden = true; det.innerHTML = ''; }
    });
  }
  function detailHtml(x) {
    var pr = S.set.practice, cells = E.DIFFS.map(function (d) {
      var b = S.bests[E.bestKey(x.id, d)], on = d === S.set.diff;
      var val = b && b.s ? '<b class="btp-g btp-g-' + E.GRADES[b.g] + '">' + E.GRADES[b.g] + '</b><span class="btp-num">' + (b.a / 100).toFixed(1) + '%</span>' + (b.fc ? '<i class="btp-fc">FC</i>' : '')
        : '<span class="btp-none">' + (b && b.n ? 'not cleared' : 'not played') + '</span>';
      return '<button type="button" class="btp-dbc' + (on ? ' on' : '') + '" data-act="diff" data-diff="' + d + '" aria-pressed="' + on + '"><span class="btp-lbl">' + E.DIFF_LABEL[d] + '</span><span class="btp-dbv">' + val + '</span>' +
        (b && b.s ? '<span class="btp-dbs btp-num">' + fmtInt(b.s) + '</span>' : '') + '</button>';
    }).join('');
    var secs = '<button type="button" class="btp-chip' + (pr.sec < 0 ? ' on' : '') + '" data-act="psec" data-sec="-1" aria-pressed="' + (pr.sec < 0) + '">Whole song</button>' +
      x.sections.map(function (s, i) { return '<button type="button" class="btp-chip' + (pr.sec === i ? ' on' : '') + '" data-act="psec" data-sec="' + i + '" aria-pressed="' + (pr.sec === i) + '">' + esc(s.label) + '</button>'; }).join('');
    var rates = [0.5, 0.6, 0.75, 0.9, 1].map(function (r) {
      return '<button type="button" data-act="prate" data-rate="' + r + '" class="' + (pr.rate === r ? 'on' : '') + '" aria-pressed="' + (pr.rate === r) + '">' + Math.round(r * 100) + '%</button>';
    }).join('');
    var structure = x.sections.map(function (s) { return s.label.replace(/ \d$/, ''); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' · ');
    return '<div class="btp-db">' + cells + '</div>' +
      '<div class="btp-info">' + esc(x.key) + ' · ' + x.meter + '/4 · ' + esc(structure) + '</div>' +
      '<div class="btp-acts"><button type="button" class="btp-btn' + (S.pracOpen ? '' : ' btp-primary') + '" data-act="play">' + IC.play + '<span>Play ' + E.DIFF_LABEL[S.set.diff] + '</span></button>' +
      '<button type="button" class="btp-btn' + (S.pracOpen ? ' on' : '') + '" data-act="prac" aria-expanded="' + !!S.pracOpen + '">Practice</button></div>' +
      (S.pracOpen ? '<div class="btp-prac">' +
        '<div class="btp-field"><span class="btp-lbl">Speed</span><div class="btp-seg" role="group" aria-label="Practice speed">' + rates + '</div></div>' +
        '<div class="btp-field"><span class="btp-lbl">Start from</span><div class="btp-chips">' + secs + '</div></div>' +
        '<label class="btp-check' + (pr.sec < 0 ? ' is-off' : '') + '"><input type="checkbox" data-act="ploop"' + (pr.loop ? ' checked' : '') + (pr.sec < 0 ? ' disabled' : '') + '> Loop that section</label>' +
        '<div class="btp-acts"><button type="button" class="btp-btn btp-primary" data-act="prac-go">' + IC.play + '<span>Start practice</span></button><span class="btp-muted">No health, no bests.</span></div>' +
        '</div>' : '');
  }
  function moveSel(dir) {
    var ids = S.metas.map(function (x) { return x.id; }), i = ids.indexOf(S.open || S.set.song);
    i = S.open ? clamp(i + dir, 0, ids.length - 1) : Math.max(0, i);
    select(ids[i], true);
  }
  function select(id, focus) {
    S.open = id; S.set.song = id; S.pracOpen = false;
    saveSoon();
    updateHome();
    var row = S.ovl.querySelector('.btp-row[data-id="' + id + '"]');
    if (row) {
      try { row.scrollIntoView({ block: 'nearest', behavior: S.rm ? 'auto' : 'smooth' }); } catch (e) { row.scrollIntoView(false); }
      if (focus) { var mb = row.querySelector('.btp-row-main'); if (mb) mb.focus({ preventScroll: true }); }
    }
  }
  function play() {
    if (!S.open) return;
    startGame(S.open, S.set.diff, null);
  }

  // ---- pause card / banner ----
  function showPause() {
    var G = S.G;
    showOverlay('<div class="btp-card btp-pausecard" role="dialog" aria-label="Paused">' +
      '<div class="btp-lbl">Paused</div><div class="btp-ctitle">' + esc(G.song.name) + '</div>' +
      '<div class="btp-muted">' + esc(G.sub) + '</div>' +
      '<div class="btp-pstats"><span><span class="btp-lbl">Accuracy</span><b class="btp-num">' + fmtPct(G.play.accuracy()) + '</b></span><span><span class="btp-lbl">Combo</span><b class="btp-num">' + G.play.combo + '</b></span><span><span class="btp-lbl">Score</span><b class="btp-num">' + fmtInt(G.play.score) + '</b></span></div>' +
      '<button type="button" class="btp-btn btp-primary btp-wide" data-act="resume">' + IC.play + '<span>Resume</span></button>' +
      '<div class="btp-acts btp-center"><button type="button" class="btp-btn" data-act="restart">Restart</button>' +
      (G.practice ? '<button type="button" class="btp-btn" data-act="end-prac">End practice</button>' : '') +
      '<button type="button" class="btp-btn" data-act="quit">Songs</button></div>' +
      '<div class="btp-muted btp-small">Resuming counts 3-2-1 and replays the last two seconds.</div></div>', 'btp-dim');
    var rb = S.ovl.querySelector('[data-act="resume"]');
    if (rb && !S.coarse) { try { rb.focus({ preventScroll: true }); } catch (e) {} }
  }
  function showBanner(title, text) {
    showOverlay('<div class="btp-card btp-banner" role="alert"><div class="btp-ctitle">' + esc(title) + '</div><div class="btp-muted">' + esc(text) + '</div></div>', 'btp-dim');
  }

  // ---- results ----
  function showResults(G, res, rec) {
    S.screen = 'results';
    var song = G.song, hist = E.histogram(res.errs, 10), max = 1, i;
    for (i = 0; i < hist.bins.length; i++) if (hist.bins[i] > max) max = hist.bins[i];
    var bars = hist.bins.map(function (n, k) {
      var mid = hist.lo + (k + 0.5) * hist.bin, a = Math.abs(mid), cls = a <= E.WINDOWS[0] ? 'p' : a <= E.WINDOWS[1] ? 'g' : 'o';
      return '<i class="btp-hb-' + cls + '" style="height:' + (n ? Math.max(4, Math.round(n / max * 100)) : 0) + '%" title="' + (mid - 5) + ' to ' + (mid + 5) + ' ms: ' + n + '"></i>';
    }).join('');
    var tot = res.counts[0] + res.counts[1] + res.counts[2] + res.counts[3] || 1;
    function jrow(label, n, cls) {
      return '<div class="btp-jrow"><span class="btp-jl">' + label + '</span><span class="btp-jbar"><i class="btp-j-' + cls + '" style="width:' + Math.round(n / tot * 100) + '%"></i></span><b class="btp-num">' + n + '</b></div>';
    }
    var holds = res.tailOk + res.tailMiss;
    var meanTxt = res.errs.length >= 5 ? (Math.abs(hist.mean) < 3 ? 'Right on time on average' : 'On average ' + Math.abs(Math.round(hist.mean)) + ' ms ' + (hist.mean < 0 ? 'early' : 'late')) + ' · spread ±' + Math.round(hist.sd) + ' ms' : 'Not enough hits for a timing read.';
    var hint = res.errs.length >= 20 && Math.abs(hist.mean) >= 18 ?
      '<div class="btp-tip">Consistently ' + (hist.mean < 0 ? 'early' : 'late') + '? <button type="button" class="btp-link" data-act="nudge" data-ms="' + Math.round(hist.mean) + '">Shift the audio offset by ' + signed(hist.mean) + '</button></div>' : '';
    var badges = (res.failed ? '<span class="btp-badge btp-badge-err">Out of health</span>' : '') +
      (res.fc ? '<span class="btp-badge btp-badge-fc">' + (res.allPerfect ? 'All perfect' : 'Full combo') + '</span>' : '') +
      (rec && rec.isNew ? '<span class="btp-badge btp-badge-new">New best</span>' : '') +
      (G.practice ? '<span class="btp-badge">Practice · not saved</span>' : '');
    var prev = rec && rec.prev && rec.prev.s ? '<span class="btp-muted btp-small">Best before: ' + fmtInt(rec.prev.s) + '</span>' : '';
    showOverlay('<div class="btp-res">' +
      '<div class="btp-lbl">' + esc(E.DIFF_LABEL[G.diff]) + (G.practice ? ' · practice ' + Math.round(G.rate * 100) + '%' : '') + '</div>' +
      '<div class="btp-ctitle">' + esc(song.name) + '</div>' +
      '<div class="btp-hero"><span class="btp-grade btp-g btp-g-' + res.grade + '">' + res.grade + '</span>' +
      '<span class="btp-heroside"><span class="btp-lbl">Score</span><b class="btp-num btp-big">' + fmtInt(res.score) + '</b>' + prev + '</span></div>' +
      '<div class="btp-badges">' + badges + '</div>' +
      '<div class="btp-readouts"><span><span class="btp-lbl">Accuracy</span><b class="btp-num">' + fmtPct(res.acc) + '</b></span>' +
      '<span><span class="btp-lbl">Max combo</span><b class="btp-num">' + res.maxCombo + '</b></span>' +
      '<span><span class="btp-lbl">Holds</span><b class="btp-num">' + (holds ? res.tailOk + '/' + holds : '–') + '</b></span></div>' +
      '<div class="btp-sec"><div class="btp-lbl">Judgments</div>' +
      jrow('Perfect', res.counts[0], 'p') + jrow('Great', res.counts[1], 'g') + jrow('Good', res.counts[2], 'o') + jrow('Miss', res.counts[3], 'm') + '</div>' +
      '<div class="btp-sec"><div class="btp-lbl btp-hist-h"><span>Timing</span><span class="btp-num">' + res.early + ' early · ' + res.late + ' late</span></div>' +
      '<div class="btp-hist" role="img" aria-label="Timing histogram: ' + esc(meanTxt) + '">' + bars + '<span class="btp-hist-mid"></span></div>' +
      '<div class="btp-hist-axis"><span>Early</span><span>0</span><span>Late</span></div>' +
      '<div class="btp-muted btp-small">' + esc(meanTxt) + '</div>' + hint + '</div>' +
      '<div class="btp-acts btp-end"><button type="button" class="btp-btn" data-act="songs">' + IC.back + '<span>Songs</span></button>' +
      '<button type="button" class="btp-btn btp-primary" data-act="retry">' + IC.play + '<span>' + (G.practice ? 'Practice again' : 'Retry') + '</span></button></div>' +
      '</div>', 'btp-scroll');
    syncHead();
    S.live.textContent = 'Finished ' + song.name + '. Grade ' + res.grade + ', ' + fmtPct(res.acc) + ' accuracy, score ' + fmtInt(res.score) + '.';
    var rb = S.ovl.querySelector('[data-act="retry"]');
    if (rb && !S.coarse) { try { rb.focus({ preventScroll: true }); } catch (e) {} }
  }

  // ---- settings ----
  function keyGrid(which) {
    var keys = which === 3 ? S.set.keys3 : S.set.keys4, hues = LANE_HUES[which], h = '';
    for (var row = 0; row < 2; row++) {
      for (var l = 0; l < which; l++) {
        var code = keys[l][row], listening = S.bind && S.bind.set === which && S.bind.lane === l && S.bind.slot === row;
        h += '<button type="button" class="btp-key btp-hue-' + hues[l] + (listening ? ' is-listen' : '') + (code ? '' : ' is-empty') + '" data-act="bind" data-set="' + which + '" data-lane="' + l + '" data-slot="' + row + '" aria-label="Lane ' + (l + 1) + (row ? ' alternate key' : ' key') + ': ' + (code ? keyName(code) : 'none') + '">' +
          (listening ? 'Press…' : code ? esc(keyName(code)) : '+') + '</button>';
      }
    }
    return '<div class="btp-keys" style="--n:' + which + '">' + h + '</div>';
  }
  function settingsHtml() {
    var s = S.set, ap = E.approachSec(s.speed);
    return '<div class="btp-set">' +
      '<div class="btp-bar"><button type="button" class="btp-back" data-act="back">' + IC.back + '<span>Songs</span></button><span class="btp-bartitle">Settings</span></div>' +
      '<div class="btp-sec"><div class="btp-lbl">Gameplay</div>' +
      '<label class="btp-rowc"><span class="btp-rl">Note speed<small>' + ap.toFixed(1) + ' s from top to line</small></span><span class="btp-rv"><input type="range" min="1" max="10" step="1" value="' + s.speed + '" data-act="speed" aria-label="Note speed"><b class="btp-num">' + s.speed + '</b></span></label>' +
      '<div class="btp-rowc"><span class="btp-rl">Health meter<small>' + (s.noFail ? 'Off — you always finish the song' : 'On — run out and the song stops') + '</small></span><span class="btp-rv"><button type="button" class="btp-toggle' + (s.noFail ? '' : ' on') + '" data-act="health" role="switch" aria-checked="' + !s.noFail + '" aria-label="Health meter"><i></i></button></span></div>' +
      '<div class="btp-rowc"><span class="btp-rl">Beat pulse<small>' + (S.rm ? 'Off while your system asks for reduced motion' : 'Lanes brighten on every beat') + '</small></span><span class="btp-rv"><button type="button" class="btp-toggle' + (s.pulse && !S.rm ? ' on' : '') + '" data-act="pulse" role="switch" aria-checked="' + (s.pulse && !S.rm) + '" aria-label="Beat pulse"' + (S.rm ? ' disabled' : '') + '><i></i></button></span></div>' +
      '<label class="btp-rowc"><span class="btp-rl">Volume</span><span class="btp-rv"><input type="range" min="0" max="100" step="5" value="' + s.vol + '" data-act="vol" aria-label="Volume"><b class="btp-num">' + s.vol + '</b></span></label>' +
      '</div>' +
      '<div class="btp-sec"><div class="btp-lbl">Timing</div>' +
      offsetRow('Audio offset', 'audio', s.audioMs, 'Taps are judged this much earlier') +
      offsetRow('Visual offset', 'visual', s.visualMs, 'Notes are drawn this much further along') +
      '<div class="btp-acts"><button type="button" class="btp-btn btp-primary" data-act="calib">Calibrate…</button><button type="button" class="btp-btn" data-act="zero"' + (s.audioMs || s.visualMs ? '' : ' disabled') + '>Reset offsets</button></div>' +
      '</div>' +
      '<div class="btp-sec"><div class="btp-lbl">Keys</div>' +
      '<div class="btp-keyh"><span>4 lanes</span><span class="btp-muted">key · alternate</span></div>' + keyGrid(4) +
      '<div class="btp-keyh"><span>3 lanes (Easy)</span></div>' + keyGrid(3) +
      '<div class="btp-acts"><span class="btp-muted btp-small">' + (S.bind ? 'Press a key · Backspace clears · Esc cancels' : 'Tap a key to change it.') + '</span><button type="button" class="btp-btn" data-act="keys-reset">Reset keys</button></div>' +
      '<div class="btp-muted btp-small">Gamepads work too: d-pad and shoulders on the left lanes, face buttons and triggers on the right; Start pauses.</div>' +
      '</div>' +
      '<div class="btp-sec"><div class="btp-lbl">Records</div>' +
      (S.resetArm ? '<div class="btp-acts"><span class="btp-muted">Erase every best on all your devices?</span><button type="button" class="btp-btn btp-danger" data-act="reset-yes">Erase</button><button type="button" class="btp-btn" data-act="reset-no">Keep</button></div>'
        : '<div class="btp-acts"><span class="btp-muted btp-small">' + bestsCount() + ', synced when sync is on.</span><button type="button" class="btp-btn" data-act="reset">Reset bests…</button></div>') +
      '</div></div>';
  }
  function offsetRow(label, which, ms, hint) {
    return '<div class="btp-rowc"><span class="btp-rl">' + label + '<small>' + hint + '</small></span><span class="btp-rv btp-step">' +
      '<button type="button" class="btp-sbtn" data-act="off" data-which="' + which + '" data-d="-5" aria-label="' + label + ' minus 5 ms">−</button>' +
      '<b class="btp-num">' + signed(ms) + '</b>' +
      '<button type="button" class="btp-sbtn" data-act="off" data-which="' + which + '" data-d="5" aria-label="' + label + ' plus 5 ms">+</button></span></div>';
  }
  function showSettings() {
    stopCal();
    S.screen = 'settings';
    showOverlay(settingsHtml(), 'btp-scroll');
    syncHead();
  }
  function rerenderSettings(focusSel) {
    var top = S.ovl.scrollTop;
    S.ovl.innerHTML = settingsHtml();
    S.ovl.scrollTop = top;
    if (focusSel) { var f = S.ovl.querySelector(focusSel); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function bindKey(e, code) {
    e.preventDefault(); e.stopPropagation();
    var b = S.bind, sel = '[data-act="bind"][data-set="' + b.set + '"][data-lane="' + b.lane + '"][data-slot="' + b.slot + '"]';
    S.bind = null;
    if (code === 'Escape' || !code) { rerenderSettings(sel); return; }
    var keys = b.set === 3 ? S.set.keys3 : S.set.keys4;
    if (code === 'Backspace' || code === 'Delete') {
      if (b.slot === 1 || keys[b.lane].length > 1) keys[b.lane].splice(b.slot, 1);
    } else {
      keys.forEach(function (arr) { var k = arr.indexOf(code); if (k >= 0) arr.splice(k, 1); });
      var lane = keys[b.lane];
      // replace what was in the slot (the alternate slot fills in behind the key)
      if (b.slot === 0 && lane.length) lane[0] = code;
      else if (b.slot === 1 && lane.length) lane[1] = code;
      else lane.push(code);
      keys.forEach(function (arr, i) { if (!arr.length) arr.push((b.set === 3 ? E.DEFAULT_KEYS3 : E.DEFAULT_KEYS4)[i][0]); });
    }
    S.set = E.normSettings(S.set);
    saveSoon();
    rerenderSettings(sel);
  }

  // ---- calibration ----
  var CAL_P = 0.6, CAL_IN = 4, CAL_N = 16;
  function calHtml() {
    var cal = S.cal || {}, r = cal.res, dots = '';
    for (var i = 0; i < CAL_IN + CAL_N; i++) dots += '<i class="' + (i < CAL_IN ? 'is-in' : '') + '"></i>';
    var resTxt = cal.run ? 'Listening…' : r ? 'Your taps land <b>' + Math.abs(r.offsetMs) + ' ms ' + (r.offsetMs < 0 ? 'early' : 'late') + '</b> (spread ±' + r.spreadMs + ' ms, ' + r.n + ' taps).' + (r.spreadMs > 45 ? ' That’s uneven — try again for a steadier read.' : '')
      : cal.err ? esc(cal.err) : 'Current audio offset: <b>' + signed(S.set.audioMs) + '</b>';
    return '<div class="btp-cal">' +
      '<div class="btp-bar"><button type="button" class="btp-back" data-act="back">' + IC.back + '<span>Settings</span></button><span class="btp-bartitle">Calibrate</span></div>' +
      '<div class="btp-sec"><div class="btp-lbl">1 · Audio offset</div>' +
      '<p class="btp-p">Tap along with the click: on the pad, Space or any lane key. Four clicks count you in, then tap sixteen.</p>' +
      '<div class="btp-beats" aria-hidden="true">' + dots + '</div>' +
      '<button type="button" class="btp-pad" data-act="cal-pad"' + (cal.run ? '' : ' disabled') + '>' + (cal.run ? 'Tap' : 'Press Start') + '</button>' +
      '<div class="btp-strip" aria-hidden="true"><span class="btp-strip-mid"></span><span class="btp-strip-l">early</span><span class="btp-strip-r">late</span></div>' +
      '<div class="btp-calres" aria-live="polite">' + resTxt + '</div>' +
      '<div class="btp-acts">' + (r && !cal.run ? '<button type="button" class="btp-btn btp-primary" data-act="cal-use">Use ' + signed(r.offsetMs) + '</button><button type="button" class="btp-btn" data-act="cal-start">Try again</button>'
        : '<button type="button" class="btp-btn btp-primary" data-act="cal-start"' + (cal.run ? ' disabled' : '') + '>Start</button>') + '</div></div>' +
      '<div class="btp-sec"><div class="btp-lbl">2 · Visual offset</div>' +
      '<p class="btp-p">Watch the note meet the line with the click. If it arrives late, add; if early, subtract.</p>' +
      '<canvas class="btp-vcv" aria-label="Visual timing preview"></canvas>' +
      '<div class="btp-acts btp-center">' + offsetRow('Visual offset', 'visual', S.set.visualMs, '').replace('<small></small>', '') + '</div>' +
      '<div class="btp-acts btp-center"><button type="button" class="btp-btn' + (cal.vis ? ' on' : '') + '" data-act="vis" aria-pressed="' + !!cal.vis + '">' + (cal.vis ? 'Stop preview' : 'Preview with click') + '</button></div></div>' +
      '</div>';
  }
  function showCalib() {
    stopCal();
    S.screen = 'calib';
    S.cal = { run: false, vis: false, clicks: [], taps: [], res: null };
    showOverlay(calHtml(), 'btp-scroll');
    calVisCanvas();
    syncHead();
  }
  function rerenderCal() {
    var top = S.ovl.scrollTop;
    S.ovl.innerHTML = calHtml();
    S.ovl.scrollTop = top;
    calVisCanvas();
    drawCalTaps();
  }
  function calVisCanvas() {
    var cv = S.ovl.querySelector('.btp-vcv');
    if (!cv) return;
    var w = Math.min(280, (cv.parentNode.clientWidth || 280)), h = 120;
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.width = Math.round(w * S.dpr); cv.height = Math.round(h * S.dpr);
    S.cal.cv = cv; S.cal.cx = cv.getContext('2d'); S.cal.w = w; S.cal.h = h;
    drawCalVis(performance.now());
  }
  function calClickAt(i, t) { AU.click(S.ac, S.cal.out, t, i % 4 === 0); }
  function startCal() {
    var ac = ensureAC();
    if (!ac) return;
    stopCalAudio();
    var cal = S.cal;
    cal.run = true; cal.res = null; cal.err = ''; cal.taps = []; cal.clicks = [];
    cal.out = ac.createGain(); cal.out.gain.value = vol(); cal.out.connect(ac.destination);
    var t0 = ac.currentTime + 0.6;
    for (var i = 0; i < CAL_IN + CAL_N; i++) { cal.clicks.push(t0 + i * CAL_P); calClickAt(i, t0 + i * CAL_P); }
    cal.end = t0 + (CAL_IN + CAL_N - 1) * CAL_P + CAL_P * 0.6;
    S.clk.ok = false;
    rerenderCal();
    calLoop();
  }
  function calTap(ms) {
    var cal = S.cal;
    if (!cal || !cal.run) return;
    var a = audAt(ms);
    if (a < cal.clicks[CAL_IN] - CAL_P / 2) { flashPad(); return; }
    cal.taps.push(a);
    flashPad();
    drawCalTaps();
  }
  function flashPad() {
    var pad = S.ovl.querySelector('.btp-pad');
    if (!pad) return;
    pad.classList.remove('is-hit'); void pad.offsetWidth; pad.classList.add('is-hit');
  }
  function drawCalTaps() {
    var cal = S.cal, strip = S.ovl.querySelector('.btp-strip');
    if (!strip || !cal) return;
    var old = strip.querySelectorAll('.btp-tapdot');
    for (var i = 0; i < old.length; i++) old[i].remove();
    var clicks = cal.clicks.slice(CAL_IN);
    cal.taps.forEach(function (a) {
      var best = 1e9;
      clicks.forEach(function (c) { if (Math.abs(a - c) < Math.abs(best)) best = a - c; });
      if (Math.abs(best) > CAL_P / 2) return;
      var d = document.createElement('i');
      d.className = 'btp-tapdot';
      d.style.left = clamp(50 + best * 1000 / 4, 2, 98) + '%';
      strip.appendChild(d);
    });
  }
  function calLoop() {
    if (!S || S.screen !== 'calib' || !S.cal) return;
    var cal = S.cal;
    cal.raf = 0;
    if (!S.panel.isConnected || isMin() || document.hidden) return;
    var now = performance.now();
    syncClock();
    var a = audAt(now);
    if (cal.run) {
      var k = Math.floor((a - cal.clicks[0]) / CAL_P + 0.02), dots = S.ovl.querySelectorAll('.btp-beats i');
      for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i <= k && a >= cal.clicks[0] - 0.02);
      if (S.ac.currentTime >= cal.end) {
        cal.run = false;
        cal.res = E.calibrate(cal.clicks.slice(CAL_IN), cal.taps, CAL_P);
        if (!cal.res) cal.err = 'Not enough taps landed near the clicks. Try again — tap with the sound, not after it.';
        rerenderCal();
      }
    }
    if (cal.vis) {
      if (S.ac.currentTime + 0.3 > cal.nextT) { calClickAt(cal.nextI, cal.nextT); cal.vclicks.push(cal.nextT); cal.nextI++; cal.nextT += CAL_P; if (cal.vclicks.length > 8) cal.vclicks.shift(); }
      drawCalVis(now);
    }
    if (cal.run || cal.vis) cal.raf = requestAnimationFrame(calLoop);
  }
  function drawCalVis(now) {
    var cal = S.cal;
    if (!cal || !cal.cx) return;
    var c = cal.cx, w = cal.w, h = cal.h, C = S.col, lineY = h - 26, lw = 64, x = (w - lw) / 2, nh = 14;
    c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    c.fillStyle = C.bg2; c.fillRect(0, 0, w, h);
    c.fillStyle = C.hue.teal.bg; c.fillRect(x, 0, lw, h);
    c.fillStyle = C.text; c.globalAlpha = 0.35; c.fillRect(x - 12, lineY - 1, lw + 24, 2); c.globalAlpha = 1;
    if (!cal.vis || !S.clk.ok) return;
    var a = audAt(now) + S.set.visualMs / 1000, travel = 0.9;
    for (var i = 0; i < cal.vclicks.length + 2; i++) {
      var t = cal.vclicks.length ? cal.vclicks[0] + i * CAL_P : cal.nextT;
      var y = lineY - (t - a) / travel * lineY;
      if (y < -nh || y > h + nh) continue;
      c.fillStyle = C.hue.teal.fg; c.globalAlpha = y > lineY + 2 ? 0.3 : 1;
      rrect(c, x + 6, y - nh / 2, lw - 12, nh, nh / 2); c.fill();
    }
    c.globalAlpha = 1;
  }
  function toggleVis() {
    var cal = S.cal;
    if (cal.vis) { cal.vis = false; stopCalAudio(); rerenderCal(); return; }
    var ac = ensureAC();
    if (!ac) return;
    cal.run = false;
    stopCalAudio();
    cal.vis = true;
    cal.out = ac.createGain(); cal.out.gain.value = vol(); cal.out.connect(ac.destination);
    cal.nextT = ac.currentTime + 0.9; cal.nextI = 0; cal.vclicks = [];
    S.clk.ok = false;
    rerenderCal();
    calLoop();
  }
  function stopCalAudio() {
    var cal = S && S.cal;
    if (!cal) return;
    if (cal.out) { var o = cal.out; cal.out = null; try { o.gain.setValueAtTime(0, S.ac.currentTime); } catch (e) {} setTimeout(function () { try { o.disconnect(); } catch (e) {} }, 100); }
  }
  function stopCal() {
    if (!S || !S.cal) return;
    if (S.cal.raf) cancelAnimationFrame(S.cal.raf);
    stopCalAudio();
    S.cal = null;
  }

  // =========================================================================
  // Events (delegated)
  // =========================================================================
  function onOvlClick(e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!S) return;
    if (!b || !S.ovl.contains(b)) {
      // tap outside a song row deselects it
      if (S.screen === 'home' && S.open && !(e.target.closest && e.target.closest('.btp-row'))) { S.open = null; S.pracOpen = false; updateHome(); }
      return;
    }
    var act = b.getAttribute('data-act');
    switch (act) {
      case 'sel':
        var id = b.getAttribute('data-id');
        if (S.open === id) { S.open = null; S.pracOpen = false; updateHome(); } else select(id, false);
        break;
      case 'diff':
        S.set.diff = b.getAttribute('data-diff'); saveSoon(); updateHome(); rateNext();
        var nb = S.ovl.querySelector('.btp-diffs [data-diff="' + S.set.diff + '"]');
        if (e.detail === 0 && nb && b.closest('.btp-diffs')) { try { nb.focus({ preventScroll: true }); } catch (er) {} }
        break;
      case 'play': play(); break;
      case 'prac': S.pracOpen = !S.pracOpen; updateHome(); break;
      case 'prate': S.set.practice.rate = +b.getAttribute('data-rate'); saveSoon(); updateHome(); break;
      case 'psec': S.set.practice.sec = +b.getAttribute('data-sec'); saveSoon(); updateHome(); break;
      case 'prac-go':
        if (S.open) startGame(S.open, S.set.diff, { rate: S.set.practice.rate, sec: S.set.practice.sec, loop: S.set.practice.loop });
        break;
      case 'resume': resume(); break;
      case 'restart': var G = S.G; if (G) startGame(G.id, G.diff, G.practice); break;
      case 'end-prac': if (S.G) finish(false); break;
      case 'quit': endGame(); showHome(); break;
      case 'retry': if (S.lastRun) startGame(S.lastRun.id, S.lastRun.diff, S.lastRun.practice); break;
      case 'songs': showHome(); break;
      case 'nudge':
        S.set.audioMs = clamp(S.set.audioMs + (+b.getAttribute('data-ms') || 0), -300, 300); saveSoon();
        toast('Audio offset ' + signed(S.set.audioMs), 'success');
        b.closest('.btp-tip').remove();
        break;
      case 'calib': showCalib(); break;
      case 'back': back(); break;
      case 'health': S.set.noFail = !S.set.noFail; saveSoon(); rerenderSettings('[data-act="health"]'); break;
      case 'pulse': S.set.pulse = !S.set.pulse; saveSoon(); rerenderSettings('[data-act="pulse"]'); break;
      case 'off':
        var which = b.getAttribute('data-which'), d = +b.getAttribute('data-d');
        if (which === 'audio') S.set.audioMs = clamp(S.set.audioMs + d, -300, 300); else S.set.visualMs = clamp(S.set.visualMs + d, -200, 200);
        saveSoon();
        var sel = '[data-act="off"][data-which="' + which + '"][data-d="' + d + '"]';
        if (S.screen === 'calib') { rerenderCal(); var f = S.ovl.querySelector(sel); if (f) { try { f.focus({ preventScroll: true }); } catch (er) {} } }
        else rerenderSettings(sel);
        break;
      case 'zero': S.set.audioMs = 0; S.set.visualMs = 0; saveSoon(); rerenderSettings(); break;
      case 'bind':
        S.bind = { set: +b.getAttribute('data-set'), lane: +b.getAttribute('data-lane'), slot: +b.getAttribute('data-slot') };
        rerenderSettings('[data-act="bind"][data-set="' + S.bind.set + '"][data-lane="' + S.bind.lane + '"][data-slot="' + S.bind.slot + '"]');
        break;
      case 'keys-reset':
        S.set.keys4 = E.DEFAULT_KEYS4.map(function (a) { return a.slice(); }); S.set.keys3 = E.DEFAULT_KEYS3.map(function (a) { return a.slice(); });
        S.bind = null; saveSoon(); rerenderSettings(); toast('Keys reset', 'info');
        break;
      case 'reset': S.resetArm = true; rerenderSettings('[data-act="reset-no"]'); break;
      case 'reset-no': S.resetArm = false; rerenderSettings('[data-act="reset"]'); break;
      case 'reset-yes':
        S.resetArm = false; S.bests = {}; saveNow();
        if (S.blob) { try { S.blob.set({ v: 1, b: {} }); } catch (er) {} }
        rerenderSettings(); toast('Bests erased', 'info');
        break;
      case 'cal-start': startCal(); break;
      case 'cal-use':
        if (S.cal && S.cal.res) {
          S.set.audioMs = clamp(S.cal.res.offsetMs, -300, 300); S.set.calibrated = true; saveSoon();
          toast('Audio offset set to ' + signed(S.set.audioMs), 'success');
          S.cal.res = null; rerenderCal();
        }
        break;
      case 'vis': toggleVis(); break;
    }
  }
  function onOvlInput(e) {
    var t = e.target, act = t.getAttribute && t.getAttribute('data-act');
    if (!S || !act) return;
    if (act === 'speed') {
      S.set.speed = clamp(+t.value, 1, 10);
      var row = t.closest('.btp-rowc');
      row.querySelector('b').textContent = S.set.speed;
      row.querySelector('small').textContent = E.approachSec(S.set.speed).toFixed(1) + ' s from top to line';
      saveSoon();
    } else if (act === 'vol') {
      S.set.vol = clamp(+t.value, 0, 100);
      t.closest('.btp-rowc').querySelector('b').textContent = S.set.vol;
      if (S.cal && S.cal.out) S.cal.out.gain.value = vol();
      saveSoon();
    } else if (act === 'ploop') {
      S.set.practice.loop = !!t.checked; saveSoon();
    }
  }
  function onOvlPointerDown(e) {
    var b = e.target.closest ? e.target.closest('[data-act="cal-pad"]') : null;
    if (b && S.cal && S.cal.run) { e.preventDefault(); calTap(evMs(e)); }
  }

  // =========================================================================
  // Open / close
  // =========================================================================
  function teardown() {
    if (!S) return;
    var s = S;
    try { saveNow(); } catch (e) {}
    if (s.G && s.G.mixer) s.G.mixer.kill(0.03);
    S = null;
    if (s.raf) cancelAnimationFrame(s.raf);
    if (s.cal && s.cal.raf) cancelAnimationFrame(s.cal.raf);
    clearInterval(s.schedT);
    clearTimeout(s.saveT); clearTimeout(s.failT); clearTimeout(s.resizeT);
    if (s.rateT) { if (s.rateIdle && window.cancelIdleCallback) window.cancelIdleCallback(s.rateT); else clearTimeout(s.rateT); }
    document.removeEventListener('keydown', s.onKey, true);
    document.removeEventListener('keyup', s.onKeyUp, true);
    document.removeEventListener('visibilitychange', s.onVis);
    window.removeEventListener('blur', s.onBlur);
    window.removeEventListener('resize', s.onResize);
    window.removeEventListener('pagehide', s.onHide);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', s.onResize);
    if (s.themeObs) s.themeObs.disconnect();
    if (s.mqRm && s.mqRm.removeEventListener) s.mqRm.removeEventListener('change', s.onRm);
    if (s.ac) { try { s.ac.close(); } catch (e) {} }
  }
  function closePanel() {
    var p = document.getElementById(PANEL_ID);
    teardown();
    if (p) p.remove();
  }
  function init(p) {
    var loc = loadLocal();
    S.set = loc.set; S.bests = loc.bests; S.ratings = loadRatings();
    S.metas = E.SONGS.map(E.songMeta);
    S.open = S.set.song;
    readTheme();
    layout();
    buildSprites();
    initBlob();
    showHome();
    requestAnimationFrame(function () {
      if (!S || S.panel !== p) return;
      layout();
      var row = S.ovl.querySelector('.btp-row.is-open');
      if (row) { try { row.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    });
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel();
      return;
    }
    var p = Cade.mkPanel(PANEL_ID, ICON + ' ' + NAME,
      '<div class="btp"><div class="btp-stage"><canvas class="btp-cv" aria-label="Beat Tap lanes"></canvas>' +
      '<div class="btp-ovl btp-scroll"><div class="btp-loading">Loading songs…</div></div></div>' +
      '<div class="btp-live" aria-live="polite"></div></div>');
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    var head = p.querySelector('.cade-panel-head'), hb = document.createElement('div');
    hb.className = 'btp-hb';
    hb.innerHTML = '<button type="button" data-h="settings" title="Settings" aria-label="Settings">' + IC.gear + '</button>' +
      '<button type="button" data-h="pause" title="Pause (Esc)" aria-label="Pause" hidden>' + IC.pause + '</button>';
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    var mm = window.matchMedia;
    S = {
      panel: p, root: p.querySelector('.btp'), stage: p.querySelector('.btp-stage'), cv: p.querySelector('.btp-cv'), ovl: p.querySelector('.btp-ovl'),
      live: p.querySelector('.btp-live'), hb: hb, ctx: null, screen: 'loading', G: null, raf: 0, schedT: 0,
      clk: { off: 0, ok: false }, fx: newFx(), ft: new Float32Array(FT_N), fi: 0, songCache: {}, chartCache: {},
      rm: mq('(prefers-reduced-motion: reduce)'), coarse: mq('(pointer: coarse)'), ratings: {}, keyMap: {}, keyLbl: [],
      W: 0, H: 0, dpr: 1, L: null, set: null
    };
    resetInput();
    S.ctx = S.cv.getContext('2d', { alpha: false }) || S.cv.getContext('2d');
    p._onClose = teardown;

    S.onKey = onKeyDown; S.onKeyUp = onKeyUp;
    document.addEventListener('keydown', S.onKey, true);
    document.addEventListener('keyup', S.onKeyUp, true);
    S.onVis = function () {
      if (!S) return;
      if (document.hidden) { pause(); if (S.cal) { S.cal.run = false; S.cal.vis = false; stopCalAudio(); } saveNow(); }
    };
    document.addEventListener('visibilitychange', S.onVis);
    S.onBlur = function () { if (S && S.G && !S.G.paused) { pause(); } };
    window.addEventListener('blur', S.onBlur);
    S.onHide = function () { if (S) saveNow(); };
    window.addEventListener('pagehide', S.onHide);
    p.addEventListener('cade-panel-minimize', function () {
      if (!S || S.panel !== p) return;
      pause(); stopLoop();
      if (S.cal) { if (S.cal.raf) cancelAnimationFrame(S.cal.raf); S.cal.run = false; S.cal.vis = false; stopCalAudio(); }
    });
    p.addEventListener('cade-panel-restore', function () {
      if (!S || S.panel !== p) return;
      requestAnimationFrame(function () {
        if (!S || S.panel !== p || !S.set) return;
        if (S.themeDirty) { S.themeDirty = false; readTheme(); }
        layout(); buildSprites();
        if (S.G && S.G.paused) draw(S.G, S.G.vD, performance.now());
        if (S.screen === 'calib') rerenderCal();
      });
    });
    S.onResize = function () {
      if (!S) return;
      clearTimeout(S.resizeT);
      S.resizeT = setTimeout(function () {
        if (!S || !S.set || isMin()) return;
        layout(); buildSprites();
        if (S.G && (S.G.paused || !S.raf)) draw(S.G, S.G.vD, performance.now());
      }, 120);
    };
    window.addEventListener('resize', S.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', S.onResize);
    try {
      S.themeObs = new MutationObserver(function () {
        if (!S || !S.set) return;
        if (isMin()) { S.themeDirty = true; return; }
        readTheme(); buildSprites();
        if (S.G && S.G.paused) draw(S.G, S.G.vD, performance.now());
        if (S.cal) drawCalVis(performance.now());
      });
      S.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}
    try {
      S.mqRm = mm('(prefers-reduced-motion: reduce)');
      S.onRm = function () { if (S) S.rm = S.mqRm.matches; };
      if (S.mqRm.addEventListener) S.mqRm.addEventListener('change', S.onRm);
    } catch (e) {}

    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    hb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !S || !S.set) return;
      var h = b.getAttribute('data-h');
      if (h === 'pause') pause();
      else if (h === 'settings') { if (S.screen === 'settings' || S.screen === 'calib') showHome(); else showSettings(); }
    });

    // the playfield: multi-touch lanes, pointerdown for the lowest latency
    function noTouch(e) { if (e.cancelable) e.preventDefault(); }
    S.cv.addEventListener('touchstart', noTouch, { passive: false });
    S.cv.addEventListener('touchmove', noTouch, { passive: false });
    S.cv.addEventListener('touchend', noTouch, { passive: false });
    ['gesturestart', 'gesturechange', 'dblclick'].forEach(function (t) { S.stage.addEventListener(t, noTouch, { passive: false }); });
    S.cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    S.cv.addEventListener('pointerdown', function (e) {
      if (!S || !S.G || e.button > 0) return;
      e.preventDefault();
      if (S.G.paused) return;
      var lane = laneAt(e.clientX);
      try { S.cv.setPointerCapture(e.pointerId); } catch (x) {}
      S.ptr[e.pointerId] = lane;
      laneDown(lane, evMs(e));
    });
    function release(e) {
      if (!S || S.ptr[e.pointerId] == null) return;
      var lane = S.ptr[e.pointerId];
      delete S.ptr[e.pointerId];
      laneUp(lane, evMs(e));
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { S.cv.addEventListener(t, release); });
    S.ovl.addEventListener('click', onOvlClick);
    S.ovl.addEventListener('input', onOvlInput);
    S.ovl.addEventListener('change', onOvlInput);
    S.ovl.addEventListener('pointerdown', onOvlPointerDown);

    libs().then(function () {
      if (!S || S.panel !== p) return;
      init(p);
    }, function (err) {
      if (!S || S.panel !== p) return;
      S.ovl.innerHTML = '<div class="btp-loading">' + esc(err && err.message || 'Could not load the game') + ' <button type="button" class="btp-btn" data-retry>Retry</button></div>';
      var rb = S.ovl.querySelector('[data-retry]');
      if (rb) rb.addEventListener('click', function () { closePanel(); open(); });
    });
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Tap the lanes in time to ten synthesized songs — four difficulties, holds, calibration and practice loops',
    icon: ICON,
    tags: 'game,rhythm,music,beat,tap,lanes,arcade,songs,timing,practice',
    open: open,
    // for tests: the engine once loaded, the live state, and frame-time stats
    _debug: function () {
      if (!S) return null;
      var n = Math.min(S.fi, FT_N), arr = Array.prototype.slice.call(S.ft, 0, n).sort(function (a, b) { return a - b; });
      return {
        E: E, screen: S.screen, G: S.G, set: S.set, L: S.L, cal: S.cal, bests: S.bests, clk: S.clk, ac: S.ac, open: S.open,
        frames: S.fi, ftAvg: n ? arr.reduce(function (a, b) { return a + b; }, 0) / n : 0, ftP95: n ? arr[Math.floor(n * 0.95)] : 0, ftMax: n ? arr[n - 1] : 0,
        audAt: function (ms) { return audAt(ms); }
      };
    }
  });
})();
