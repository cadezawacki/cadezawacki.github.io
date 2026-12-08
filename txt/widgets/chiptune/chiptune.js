/* Chiptune Tracker — a calm, four-channel pattern tracker for Cade.txt.
 *
 * Two pulse channels (12.5 / 25 / 50 / 75 % duty, PolyBLEP), a 32-step wave
 * channel (triangle or the instrument's own table) and a noise channel (long
 * or periodic). Instruments have drawn macros (volume, arpeggio, pitch, duty),
 * a release, vibrato and glide. Each row has note · instrument · volume · one
 * effect (own letters, listed in the in-app reference).
 *
 * Files:
 *   chiptune-core.js   the DOM-free model + engine. Also runs as the AudioWorklet
 *                      (realtime) and as the export Worker, so realtime and WAV
 *                      export share one engine. Node tests: chiptune.test.js
 *   chiptune-demos.js  four original demo songs, loaded on demand
 *
 * Audio: an AudioWorklet renders sample-accurately (a ScriptProcessor running
 * the same engine is the fallback) and reports each row start with its frame;
 * the follow cursor shows a row when the audio clock reaches it. The context is
 * created on the first play / preview, suspended a moment after the music
 * stops, and closed when the panel closes.
 *
 * Grid: one canvas (devicePixelRatio aware) over a native scroller; only the
 * visible rows are drawn, and only after a change or a new playback row.
 *
 * Storage: songs are saved on this device (Cade.idbStore, as share codes) with
 * a small index in Cade.store; the song list and songs up to 12k characters
 * sync through Cade.syncedBlob('chiptune') (bigger songs stay on this device).
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.Cade) return;
  var Cade = window.Cade;
  Cade.loadCSS('chiptune.css');
  var CORE_URL = Cade.asset('chiptune-core.js'), DEMOS_URL = Cade.asset('chiptune-demos.js');

  var PANEL_ID = 'chiptune-panel', TITLE = '🎛️ Chiptune Tracker', NAME = 'Chiptune Tracker';
  var K_INDEX = 'cade-chiptune-index', K_PREFS = 'cade-chiptune-prefs', K_SONG = 'cade-chiptune-song:';
  var SYNC_MAX = 12000, SYNC_BUDGET = 180000, EXPORT_SR = 44100;
  var VIEWS = [['pat', 'Pattern', 'Pattern'], ['ins', 'Instruments', 'Instr.'], ['song', 'Song', 'Song'], ['lib', 'Files', 'Files']];
  // Piano keys by physical position (layout-independent): lower row from Z, upper row from Q.
  var PIANO = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11,
    Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
    KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23,
    KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28
  };
  var CH_COLOR = ['teal', 'blue', 'purple', 'amber'];
  var FX_CAT_COLOR = { pitch: 'purple', vol: 'green', time: 'amber', flow: 'pink' };
  var DUTY_LABELS = [['12.5', '25', '50', '75'], ['12.5', '25', '50', '75'], ['tri', 'table', 'saw', 'sine'], ['long', 'per.', 'long', 'per.']];

  var C = null, DM = null, P = null, A = null, blob = null, loading = null;

  // ---- small utils ----------------------------------------------------------------------------
  function noop() {}
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function hex2(n) { return ('0' + (n >>> 0).toString(16).toUpperCase()).slice(-2); }
  function dec2(n) { return ('0' + n).slice(-2); }
  function num2(n) { return P && !P.hex ? dec2(n) : hex2(n); }
  function fmtTime(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function fmtBytes(b) { return b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB' : (b / 1048576).toFixed(1) + ' MB'; }
  function jget(k) { try { var s = Cade.store.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function jset(k, v) { try { Cade.store.set(k, JSON.stringify(v)); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function coarse() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
  function q(sel) { return P ? P.el.querySelector(sel) : null; }
  function qa(sel) { return P ? Array.prototype.slice.call(P.el.querySelectorAll(sel)) : []; }
  function newId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function slug(s) { return (String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)) || 'song'; }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }

  function loadScript(url) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = url; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { s.remove(); rej(new Error('load ' + url)); };
      document.head.appendChild(s);
    });
  }
  function loadCore() {
    if (C) return Promise.resolve();
    if (loading) return loading;
    loading = (window.__ChipCore ? Promise.resolve() : loadScript(CORE_URL)).then(function () {
      C = window.__ChipCore;
      if (!C) throw new Error('core missing');
    }).catch(function (e) { loading = null; throw e; });
    return loading;
  }
  function loadDemos() {
    if (DM) return Promise.resolve(DM);
    return (window.__ChipDemos ? Promise.resolve() : loadScript(DEMOS_URL)).then(function () { DM = window.__ChipDemos; return DM; });
  }

  // =========================================================================================
  // Library: index (Cade.store) + song codes (Cade.idbStore) + sync (Cade.syncedBlob)
  // =========================================================================================
  // index: [{ id, n: name, m: modified ms, z: code length, s: seconds }]
  function readIndex() { var x = jget(K_INDEX); return Array.isArray(x) ? x.filter(function (e) { return e && typeof e.id === 'string'; }) : []; }
  function writeIndex(ix) { jset(K_INDEX, ix); }
  function indexEntry(id) { var ix = P ? P.index : readIndex(); for (var i = 0; i < ix.length; i++) if (ix[i].id === id) return ix[i]; return null; }
  function idbGet(k) { try { return Cade.idbStore.get(k).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
  function idbSet(k, v) { try { return Cade.idbStore.set(k, v).catch(noop); } catch (e) { return Promise.resolve(); } }
  function idbDel(k) { try { return Cade.idbStore.remove(k).catch(noop); } catch (e) { return Promise.resolve(); } }

  function songSeconds(s) { try { return C.songTiming(s, 1, 8000).seconds; } catch (e) { return 0; } }
  function markDirty() {
    if (!P) return;
    P.dirty = true;
    clearTimeout(P.saveT);
    P.saveT = setTimeout(saveNow, 800);
  }
  function saveNow() {
    if (!P || !P.dirty) return;
    clearTimeout(P.saveT);
    P.dirty = false;
    var s = P.song, code;
    try { code = C.toCode(s); } catch (e) { return; }
    var now = Date.now(), e = indexEntry(P.songId);
    if (!e) { e = { id: P.songId }; P.index.unshift(e); }
    e.n = s.name; e.m = now; e.z = code.length; e.s = Math.round(songSeconds(s));
    P.index.sort(function (a, b) { return b.m - a.m; });
    writeIndex(P.index);
    idbSet(K_SONG + P.songId, code);
    P.code = code;
    syncPush(P.songId, e, code);
    if (P.view === 'lib') renderLib();
  }
  function flush() { if (P && P.dirty) saveNow(); }

  // ---- sync ----
  function syncOn() { return !!(Cade.syncedBlob && blob); }
  function syncLocal() {
    var b = null;
    try { b = blob && blob.get(); } catch (e) {}
    return b && typeof b === 'object' ? b : { v: 1, s: {}, g: {} };
  }
  // Which songs carry their code: all that fit under SYNC_MAX, newest first, within the budget.
  function trimCodes(b) {
    var ids = Object.keys(b.s).sort(function (x, y) { return b.s[y].m - b.s[x].m; }), used = 0;
    ids.forEach(function (id) {
      var e = b.s[id], len = (e.c || '').length;
      if (!len) return;
      if (len > SYNC_MAX || used + len > SYNC_BUDGET) e.c = ''; else used += len;
    });
    return b;
  }
  function syncPush(id, e, code) {
    if (!syncOn()) return;
    var b = C.syncMerge(syncLocal(), null);
    b.s[id] = { n: e.n, m: e.m, z: e.z, c: code.length <= SYNC_MAX ? code : '' };
    delete b.g[id];
    try { blob.set(trimCodes(b)); } catch (er) {}
  }
  function syncDelete(id) {
    if (!syncOn()) return;
    var b = C.syncMerge(syncLocal(), null);
    delete b.s[id]; b.g[id] = Date.now();
    try { blob.set(b); } catch (er) {}
  }
  function syncState(id) {
    if (!syncOn()) return 'off';
    var e = syncLocal().s[id];
    if (!e) return 'pending';
    return e.c ? 'synced' : 'local';
  }
  // Another device changed the list: bring in newer songs, drop deleted ones, push back our extras.
  function onRemote(data) {
    if (!C) return;
    var local = syncLocal(), merged = C.syncMerge(local, data), ix = P ? P.index : readIndex(), changed = false, jobs = [];
    var byId = {}; ix.forEach(function (e) { byId[e.id] = e; });
    Object.keys(merged.s).forEach(function (id) {
      var r = merged.s[id], mine = byId[id];
      if (r.c && (!mine || r.m > mine.m)) {
        var got = C.fromCode(r.c);
        if (!got.song) return;
        if (P && P.songId === id && P.dirty) return;            // editing it here: ours wins on the next save
        jobs.push(idbSet(K_SONG + id, r.c));
        if (!mine) { mine = byId[id] = { id: id }; ix.push(mine); }
        mine.n = r.n; mine.m = r.m; mine.z = r.z || r.c.length; mine.s = Math.round(songSeconds(got.song));
        changed = true;
        if (P && P.songId === id) { P.song = got.song; P.hist.clear(); refreshSong(); }
      }
    });
    Object.keys(merged.g).forEach(function (id) {
      var mine = byId[id];
      if (mine && merged.g[id] >= mine.m && !(P && P.songId === id)) {
        ix.splice(ix.indexOf(mine), 1); jobs.push(idbDel(K_SONG + id)); changed = true;
      }
    });
    if (changed) { ix.sort(function (a, b) { return b.m - a.m; }); writeIndex(ix); if (P) P.index = ix; }
    // our own songs the other copy lacks (or has older)
    ix.forEach(function (e) {
      var r = merged.s[e.id];
      if (!r || e.m > r.m) merged.s[e.id] = { n: e.n, m: e.m, z: e.z, c: '' };
    });
    Promise.all(jobs).then(function () {
      var need = ix.filter(function (e) { var r = merged.s[e.id]; return r && !r.c && e.z <= SYNC_MAX; });
      return Promise.all(need.map(function (e) { return idbGet(K_SONG + e.id).then(function (code) { if (typeof code === 'string' && code.length <= SYNC_MAX) merged.s[e.id].c = code; }); }));
    }).then(function () {
      trimCodes(merged);
      if (JSON.stringify(merged) !== JSON.stringify(data)) { try { blob.set(merged); } catch (er) {} }
      if (P && P.view === 'lib') renderLib();
    });
  }

  // =========================================================================================
  // Audio
  // =========================================================================================
  var ACtx = window.AudioContext || window.webkitAudioContext;
  function audioInit() {
    if (A) return A.ready;
    if (!ACtx) { toast('This browser has no Web Audio', 'error', 2500); return Promise.reject(new Error('no audio')); }
    var ac;
    try { ac = new ACtx({ latencyHint: 'interactive' }); } catch (e) { try { ac = new ACtx(); } catch (e2) { toast('Could not start audio', 'error'); return Promise.reject(e2); } }
    A = { ac: ac, node: null, eng: null, kind: '', sr: ac.sampleRate, ready: null, idleT: 0 };
    try { var b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, ac.sampleRate); b.connect(ac.destination); b.start(0); } catch (e) {}  // iOS unlock
    var me = A;
    A.ready = (ac.audioWorklet && typeof AudioWorkletNode === 'function'
      ? ac.audioWorklet.addModule(CORE_URL).then(function () {
        if (A !== me) return;
        var node = new AudioWorkletNode(ac, 'chiptune-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
        node.port.onmessage = function (e) { onEngine(e.data); };
        node.connect(ac.destination);
        me.node = node; me.kind = 'worklet';
      })
      : Promise.reject(new Error('no worklet'))
    ).catch(function () {
      if (A !== me) return;
      scriptFallback(me);
    }).then(function () {
      if (A !== me || !P) return;
      send({ t: 'song', song: C.cloneSong(P.song) });
      send({ t: 'mask', mask: P.mask });
      send({ t: 'scope', on: true });
    });
    return A.ready;
  }
  // Fallback: the same engine on the page, pulled by a ScriptProcessor.
  function scriptFallback(a) {
    var ac = a.ac, eng = new C.Engine(ac.sampleRate), sp = ac.createScriptProcessor(1024, 1, 2), sent = 0, blocks = 0, posted = false;
    sp.onaudioprocess = function (ev) {
      var out = ev.outputBuffer, L = out.getChannelData(0), base = Math.round(ev.playbackTime * ac.sampleRate) - eng.frame;
      eng.render(L, 0, L.length);
      for (var c = 1; c < out.numberOfChannels; c++) out.getChannelData(c).set(L);
      while (sent < eng.evN) {
        var k = sent & 31;
        onEngine({ t: 'row', f: base + eng.evF[k], o: eng.evO[k], r: eng.evR[k], p: eng.evP[k] });
        sent++;
      }
      if (++blocks >= 2 && (eng.playing || eng.anyVoice())) {
        blocks = 0; posted = true;
        var lv = [eng.v[0].peak, eng.v[1].peak, eng.v[2].peak, eng.v[3].peak];
        for (var i = 0; i < C.NV; i++) eng.v[i].peak = 0;
        onEngine({ t: 'lv', lv: lv, sc: eng.scopeOn ? eng.scope.slice() : null, w: eng.scopeW, playing: eng.playing });
      } else if (!eng.playing && posted && !eng.anyVoice()) { posted = false; onEngine({ t: 'idle' }); }
    };
    sp.connect(ac.destination);
    a.node = sp; a.eng = eng; a.kind = 'script'; a.sent = function () { sent = eng.evN; };
  }
  function send(m) {
    if (!A || !A.kind) return;
    if (A.kind === 'worklet') { try { A.node.port.postMessage(m); } catch (e) {} }
    else { if (m.t === 'play' && A.sent) A.sent(); C.engineMsg(A.eng, m); }
  }
  function resume() {
    if (!A) return;
    clearTimeout(A.idleT);
    if (A.ac.state !== 'running') { try { var pr = A.ac.resume(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
  }
  function armSuspend(ms) {
    if (!A) return;
    clearTimeout(A.idleT);
    A.idleT = setTimeout(function () {
      if (!A || (P && (P.playing || P.held.length))) return;
      try { var pr = A.ac.suspend(); if (pr && pr.catch) pr.catch(noop); } catch (e) {}
      if (P) syncTransport();
    }, ms == null ? 1500 : ms);
  }
  function latencyFrames() {
    if (!A) return 0;
    var l = (A.ac.outputLatency || 0) + (A.ac.baseLatency || 0);
    return Math.round(Math.min(0.3, l) * A.sr);
  }
  function onEngine(m) {
    if (!P || !m) return;
    if (m.t === 'row') {
      if (!P.playing) return;
      P.evq.push(m);
      if (P.evq.length > 64) P.evq.splice(0, P.evq.length - 64);
      startRaf();
    } else if (m.t === 'lv') {
      P.levels = m.lv; if (m.sc) { P.scope = m.sc; P.scopeW = m.w; }
      P.scopeT = performance.now();
      startRaf();
    } else if (m.t === 'idle') {
      if (!P.playing && !P.held.length) armSuspend(400);
    }
  }
  function postMeta() { var s = P.song; send({ t: 'meta', bpm: s.bpm, tpr: s.tpr, swing: s.swing, loop: s.loop, order: s.order.slice() }); }
  function postPat(pi) { send({ t: 'pat', i: pi, p: C.clonePattern(P.song.pats[pi]) }); }
  function postInst(i) { send({ t: 'inst', i: i, inst: C.cloneInst(P.song.inst[i]) }); }
  function postSong() { send({ t: 'song', song: C.cloneSong(P.song) }); }

  // ---- transport ----
  function play(fromCursor) {
    if (!P) return;
    if (A) resume();
    var o = fromCursor ? P.cur.o : (P.mode ? P.cur.o : 0), r = fromCursor ? P.cur.r : 0;
    P.playing = true; P.evq = []; P.playStart = null; P.playShown = null;
    syncTransport();
    var gen = ++P.playGen;
    audioInit().then(function () {
      if (!P || !P.playing || P.playGen !== gen) return;
      resume();
      send({ t: 'play', o: o, r: r, mode: P.mode });
      startRaf();
    }).catch(function () { if (P) { P.playing = false; syncTransport(); } });
  }
  function stop() {
    if (!P) return;
    var was = P.playing;
    P.playing = false; P.evq = []; P.playShown = null;
    send({ t: 'stop' });
    syncTransport();
    requestDraw();
    if (was) armSuspend(1200);
  }
  function togglePlay(fromCursor) { if (P.playing) stop(); else play(fromCursor); }
  // Preview a note (entry, the instrument editor's keys); `id` pairs the key-up.
  function previewOn(ch, n, inst, id) {
    if (!P || n < C.NOTE_LO) return;
    P.held = P.held.filter(function (h) { return h.id !== id; });
    P.held.push({ id: id, ch: ch });
    if (A) resume();
    audioInit().then(function () { if (!P) return; resume(); send({ t: 'on', ch: ch, n: n, i: inst }); startRaf(); }).catch(noop);
  }
  function previewOff(id) {
    if (!P) return;
    var h = null;
    P.held = P.held.filter(function (x) { if (x.id === id) { h = x; return false; } return true; });
    if (h && !P.held.some(function (x) { return x.ch === h.ch; })) send({ t: 'off', ch: h.ch });
    if (!P.playing && !P.held.length) armSuspend(1500);
  }
  function tapPreview(ch, n, inst) {
    var id = 'tap' + (++P.tapN);
    previewOn(ch, n, inst, id);
    setTimeout(function () { previewOff(id); }, 260);
  }
  function syncTransport() {
    if (!P) return;
    var b = q('[data-act="play"]');
    if (b) {
      b.classList.toggle('on', P.playing);
      b.setAttribute('aria-label', P.playing ? 'Pause (Space)' : 'Play (Space)');
      b.innerHTML = P.playing ? '<svg viewBox="0 0 16 16"><rect x="4" y="3" width="3" height="10" rx="1"/><rect x="9" y="3" width="3" height="10" rx="1"/></svg>' : '<svg viewBox="0 0 16 16"><path d="M5 3l8 5-8 5z"/></svg>';
    }
    qa('[data-mode]').forEach(function (x) { x.classList.toggle('on', +x.getAttribute('data-mode') === P.mode); x.setAttribute('aria-pressed', +x.getAttribute('data-mode') === P.mode ? 'true' : 'false'); });
    var sus = A && A.ac.state !== 'running' && P.playing;
    P.root.classList.toggle('ct-sus', !!sus);
    if (!P.playing) setReadout(null);
  }
  function setReadout(ev) {
    var s = P.song, o = ev ? ev.o : P.cur.o, r = ev ? ev.r : P.cur.r;
    var ro = P.ui.ro;
    ro.ord.textContent = num2(o) + '/' + num2(s.order.length - 1);
    ro.row.textContent = num2(r);
    ro.time.textContent = ev && P.playStart != null && A ? fmtTime((ev.f - P.playStart) / A.sr) : fmtTime(0);
  }

  // ---- the follow cursor + scopes: one rAF loop, only while something moves ----
  function startRaf() { if (P && !P.raf && !document.hidden && !isMin()) P.raf = requestAnimationFrame(frame); }
  function stopRaf() { if (P && P.raf) { cancelAnimationFrame(P.raf); P.raf = 0; } }
  function frame() {
    P.raf = 0;
    if (!P || document.hidden || isMin()) return;
    var more = false;
    if (P.playing && A) {
      more = true;
      var now = A.ac.currentTime * A.sr - latencyFrames(), ev = null;
      while (P.evq.length && P.evq[0].f <= now) ev = P.evq.shift();
      if (ev) {
        if (P.playStart == null) P.playStart = ev.f;
        P.playShown = ev;
        setReadout(ev);
        if (P.follow) {
          if (P.cur.o !== ev.o) { P.cur.o = ev.o; onOrderChanged(); }
          P.cur.r = ev.r;
          if (P.view === 'pat') ensureVisible(true);
        }
        markOrders();
        requestDraw();
      }
    }
    if (P.view === 'pat') more = drawScopes() || more;
    if (more) P.raf = requestAnimationFrame(frame);
  }
  function drawScopes() {
    var fresh = P.scopeT && performance.now() - P.scopeT < 250;
    var cv = P.ui.scopes;
    for (var i = 0; i < cv.length; i++) {
      var c = cv[i], ch = +c.getAttribute('data-ch'), g = c.getContext('2d'), w = c.width, h = c.height;
      g.clearRect(0, 0, w, h);
      g.strokeStyle = P.colors['ch' + ch] || '#888'; g.lineWidth = Math.max(1, P.dpr); g.globalAlpha = fresh ? 0.9 : 0.35;
      g.beginPath();
      if (!fresh || !P.scope) { g.moveTo(0, h / 2); g.lineTo(w, h / 2); }
      else {
        var sc = P.scope, base = ch * 256, start = (P.scopeW - 128) & 255, gain = ch === 2 ? 1.4 : 2.2;
        for (var k = 0; k < 128; k++) {
          var y = h / 2 - clamp(sc[base + ((start + k) & 255)] * gain, -1, 1) * (h / 2 - 1);
          if (k) g.lineTo(k * w / 127, y); else g.moveTo(0, y);
        }
      }
      g.stroke();
    }
    return !!fresh;
  }

  // =========================================================================================
  // Editing
  // =========================================================================================
  function curPi() { return P.song.order[P.cur.o]; }
  function curPat() { return P.song.pats[curPi()]; }
  function pushHist(e) { P.hist.push(e); syncUndo(); }
  // Runs fn on the current pattern and records one undo step if anything changed.
  function editPat(fn) {
    var pi = curPi(), b = C.snap(P.song, 'pat', pi), r = fn(P.song.pats[pi]);
    var a = C.snap(P.song, 'pat', pi);
    if (!C.snapEqual('pat', b, a)) {
      pushHist({ k: 'pat', i: pi, b: b, a: a, o: P.cur.o, r: P.cur.r, c: P.cur.c });
      postPat(pi); markDirty(); requestDraw();
    }
    return r;
  }
  function editSong(fn) {
    var b = C.snap(P.song, 'song'), r = fn(P.song), a = C.snap(P.song, 'song');
    if (!C.snapEqual('song', b, a)) {
      pushHist({ k: 'song', b: b, a: a, o: P.cur.o, r: P.cur.r, c: P.cur.c });
      fixCursor(); postSong(); markDirty(); renderAll();
    }
    return r;
  }
  function editInst(i, fn, b) {
    b = b || C.snap(P.song, 'inst', i);
    fn(P.song.inst[i]);
    P.song.inst[i] = C.normInst(P.song.inst[i]);
    var a = C.snap(P.song, 'inst', i);
    if (!C.snapEqual('inst', b, a)) { pushHist({ k: 'inst', i: i, b: b, a: a, v: 'ins' }); postInst(i); markDirty(); }
  }
  function undo() {
    var e = P.hist.undo(P.song);
    if (!e) { toast('Nothing to undo', 'info', 1000); return; }
    afterHistory(e, 'Undone');
  }
  function redo() {
    var e = P.hist.redo(P.song);
    if (!e) { toast('Nothing to redo', 'info', 1000); return; }
    afterHistory(e, 'Redone');
  }
  function afterHistory(e) {
    if (e.k === 'pat') {
      var o = P.song.order.indexOf(e.i);
      if (P.song.order[P.cur.o] !== e.i && o >= 0) P.cur.o = o;
      if (P.song.order[P.cur.o] === e.i) { P.cur.r = clamp(e.r, 0, curPat().len - 1); P.cur.c = e.c; }
      postPat(e.i);
    } else if (e.k === 'inst') { P.insSel = e.i; postInst(e.i); }
    else { fixCursor(); postSong(); }
    P.sel = null;
    markDirty(); syncUndo(); renderAll();
  }
  function syncUndo() {
    var u = q('[data-act="undo"]'), r = q('[data-act="redo"]');
    if (u) u.disabled = !P.hist.canUndo();
    if (r) r.disabled = !P.hist.canRedo();
  }
  function fixCursor() {
    var s = P.song;
    P.cur.o = clamp(P.cur.o, 0, s.order.length - 1);
    P.cur.r = clamp(P.cur.r, 0, curPat().len - 1);
    P.inst = clamp(P.inst, 0, Math.max(0, s.inst.length - 1));
    P.insSel = clamp(P.insSel, 0, Math.max(0, s.inst.length - 1));
  }

  // ---- cursor positions: per channel note · inst(2) · vol(1–2) · fx letter + 2 digits ----
  function fieldDigits(f) { return f === 0 ? 1 : f === 1 ? 2 : f === 2 ? (P.hex ? 1 : 2) : 3; }
  function positions() {
    var out = [];
    for (var f = 0; f < 4; f++) for (var d = 0; d < fieldDigits(f); d++) out.push([f, d]);
    return out;
  }
  function moveH(dir) {
    var pos = positions(), i = 0;
    for (var k = 0; k < pos.length; k++) if (pos[k][0] === P.cur.f && pos[k][1] === P.cur.d) i = k;
    i += dir;
    if (i < 0) { if (P.cur.c > 0) { P.cur.c--; i = pos.length - 1; } else i = 0; }
    else if (i >= pos.length) { if (P.cur.c < C.NCH - 1) { P.cur.c++; i = 0; } else i = pos.length - 1; }
    P.cur.f = pos[i][0]; P.cur.d = pos[i][1];
    showCursorChannel(); cursorMoved();
  }
  function setChannel(c) { P.cur.c = clamp(c, 0, C.NCH - 1); P.cur.f = Math.min(P.cur.f, 3); P.cur.d = Math.min(P.cur.d, fieldDigits(P.cur.f) - 1); showCursorChannel(); cursorMoved(); }
  function moveV(dr, wrap) {
    var len = curPat().len, r = P.cur.r + dr;
    if (wrap) r = ((r % len) + len) % len; else r = clamp(r, 0, len - 1);
    P.cur.r = r; cursorMoved();
  }
  function advance() { if (P.step) moveV(P.step, true); }
  function cursorMoved() { ensureVisible(false); requestDraw(); setReadoutIdle(); announce(); if (P.sheet && /^(note|inst|vol|fx)$/.test(P.sheet)) syncSheetToCursor(); }
  function setReadoutIdle() { if (!P.playing) setReadout(null); }
  function announce() {
    clearTimeout(P.annT);
    P.annT = setTimeout(function () {
      if (!P) return;
      var c = C.cell(curPat(), P.cur.c, P.cur.r);
      var parts = ['Row ' + P.cur.r, C.CH_NAMES[P.cur.c], ['note', 'instrument', 'volume', 'effect'][P.cur.f]];
      parts.push(C.noteName(c[0]) === '···' ? 'empty' : C.noteName(c[0]));
      P.ui.live.textContent = parts.join(', ');
    }, 250);
  }

  // ---- entry ----
  function enterNote(n, noPreview) {
    var c = P.cur.c, r = P.cur.r;
    editPat(function (p) {
      var b = C.idx(c, r, 0);
      p.d[b] = n;
      if (n !== C.OFF) p.d[b + 1] = P.inst + 1;
      else p.d[b + 1] = 0;
    });
    if (n !== C.OFF && !P.playing && !noPreview) tapPreview(c, n, P.inst);
    advance();
  }
  function enterDigit(v) {
    var c = P.cur.c, r = P.cur.r, f = P.cur.f, d = P.cur.d, nd = fieldDigits(f), done = true;
    if (f === 0) return false;
    var ok = editPat(function (p) {
      var b = C.idx(c, r, 0);
      if (f === 1) {
        var o = p.d[b + 1], val;
        if (P.hex) val = d === 0 ? (v << 4) | (o & 15) : (o & 0xf0) | v;
        else val = d === 0 ? v * 10 + o % 10 : Math.floor(o / 10) * 10 + v;
        p.d[b + 1] = clamp(val, 0, C.MAX_INST);
      } else if (f === 2) {
        var ov = Math.max(0, p.d[b + 2]);
        if (P.hex) p.d[b + 2] = v;
        else p.d[b + 2] = clamp(d === 0 ? v * 10 + ov % 10 : Math.floor(ov / 10) * 10 + v, 0, 15);
      } else {
        if (!p.d[b + 3]) return false;
        var fp = p.d[b + 4];
        p.d[b + 4] = d === 1 ? (v << 4) | (fp & 15) : (fp & 0xf0) | v;
      }
      return true;
    });
    if (ok === false) { toast('Type an effect letter first — see ? for the list', 'info', 1800); return true; }
    if (d < nd - 1) { P.cur.d = d + 1; done = false; }
    else P.cur.d = 0;
    if (done) advance(); else cursorMoved();
    return true;
  }
  function enterFx(k) {
    var fx = C.FX_INDEX[k];
    if (!fx) return false;
    var c = P.cur.c, r = P.cur.r;
    editPat(function (p) { var b = C.idx(c, r, 0); p.d[b + 3] = fx; });
    P.cur.d = 1; cursorMoved();
    return true;
  }
  function clearField(all) {
    var c = P.cur.c, r = P.cur.r, f = P.cur.f;
    editPat(function (p) {
      var b = C.idx(c, r, 0);
      if (all) { C.clearCell(p, c, r); return; }
      if (f === 0) { p.d[b] = 0; p.d[b + 1] = 0; }
      else if (f === 1) p.d[b + 1] = 0;
      else if (f === 2) p.d[b + 2] = -1;
      else { p.d[b + 3] = 0; p.d[b + 4] = 0; }
    });
    P.cur.d = 0;
    advance(); if (!P.step) cursorMoved();
  }
  function insertRow(all) { var c0 = all ? 0 : P.cur.c, c1 = all ? C.NCH - 1 : P.cur.c, r = P.cur.r; editPat(function (p) { C.insertRow(p, c0, c1, r); }); }
  function pullRow(all) {
    var c0 = all ? 0 : P.cur.c, c1 = all ? C.NCH - 1 : P.cur.c, r = Math.max(0, P.cur.r - 1);
    editPat(function (p) { C.pullRow(p, c0, c1, r); });
    if (P.cur.r > 0) moveV(-1);
  }

  // ---- selection ----
  function selOrCursor() { return P.sel ? C.normSel(P.sel, curPat()) : { c0: P.cur.c, c1: P.cur.c, r0: P.cur.r, r1: P.cur.r }; }
  function setSel(s) { P.sel = s; requestDraw(); renderSelbar(); }
  function extendSel(dc, dr) {
    if (!P.sel) P.sel = { c0: P.cur.c, c1: P.cur.c, r0: P.cur.r, r1: P.cur.r };
    if (dc) { P.cur.c = clamp(P.cur.c + dc, 0, C.NCH - 1); showCursorChannel(); }
    if (dr) P.cur.r = clamp(P.cur.r + dr, 0, curPat().len - 1);
    P.sel.c1 = P.cur.c; P.sel.r1 = P.cur.r;
    cursorMoved(); renderSelbar();
  }
  function clearSel() { if (P.sel) { P.sel = null; requestDraw(); renderSelbar(); return true; } return false; }
  function selectAll() {
    var len = curPat().len, s = P.sel && C.normSel(P.sel, curPat());
    if (s && s.c0 === P.cur.c && s.c1 === P.cur.c && s.r0 === 0 && s.r1 === len - 1) setSel({ c0: 0, c1: C.NCH - 1, r0: 0, r1: len - 1 });
    else setSel({ c0: P.cur.c, c1: P.cur.c, r0: 0, r1: len - 1 });
  }
  function op(name) {
    var p = curPat(), s = selOrCursor(), n;
    switch (name) {
      case 'copy': P.clip = C.copyRange(p, s); toast('Copied ' + (s.c1 - s.c0 + 1) + ' × ' + (s.r1 - s.r0 + 1), 'info', 1000); break;
      case 'cut': P.clip = C.copyRange(p, s); editPat(function (pp) { C.clearRange(pp, s); }); break;
      case 'clear': editPat(function (pp) { C.clearRange(pp, s); }); break;
      case 'paste': case 'mix':
        if (!P.clip) { toast('Copy something first', 'info', 1200); return; }
        var c0 = P.sel ? s.c0 : P.cur.c, r0 = P.sel ? s.r0 : P.cur.r;
        editPat(function (pp) { C.pasteClip(pp, c0, r0, P.clip, name === 'mix'); });
        break;
      case 'up1': case 'dn1': case 'up12': case 'dn12':
        n = editPat(function (pp) { return C.transpose(pp, s, { up1: 1, dn1: -1, up12: 12, dn12: -12 }[name]); });
        if (!n) toast('No notes to transpose here', 'info', 1100);
        break;
      case 'interp':
        if (s.r1 - s.r0 < 2) { toast('Select 3 rows or more, with volumes at the ends', 'info', 1800); return; }
        n = editPat(function (pp) { return C.interpolateVol(pp, s); });
        if (!n) toast('Put a volume on the first or last row', 'info', 1600);
        break;
      case 'fill':
        if (!P.clip) { toast('Copy a phrase first — Fill repeats it down the selection', 'info', 2000); return; }
        if (!P.sel) { toast('Select where to fill', 'info', 1200); return; }
        editPat(function (pp) { C.fillClip(pp, s, P.clip); });
        break;
    }
    renderSelbar();
  }

  // =========================================================================================
  // Pattern grid (canvas)
  // =========================================================================================
  function readColors() {
    var cs = getComputedStyle(P.el);
    function v(n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; }
    P.colors = {
      text: v('--text', '#1c1917'), muted: v('--text-muted', '#78716c'), faint: v('--text-faint', '#a8a29e'),
      surface: v('--surface', '#fff'), surface2: v('--surface-2', '#f5f5f4'), border: v('--border', '#e2e0dc'),
      accent: v('--accent', '#0f9598'), accentBg: v('--accent-bg', 'rgba(14,165,233,.08)'),
      inst: v('--ws-blue-fg', '#0284c7'), vol: v('--ws-green-fg', '#16a34a'), off: v('--ws-orange-fg', '#c2410c'),
      pitch: v('--ws-purple-fg', '#7c3aed'), volfx: v('--ws-green-fg', '#16a34a'), time: v('--ws-amber-fg', '#b45309'), flow: v('--ws-pink-fg', '#be185d'),
      mono: v('--font-mono', 'monospace'), dark: document.documentElement.getAttribute('data-theme') === 'dark'
    };
    for (var i = 0; i < C.NCH; i++) P.colors['ch' + i] = v('--ws-' + CH_COLOR[i] + '-fg', '#888');
  }
  function layout() {
    var rw = P.root.clientWidth;
    P.root.classList.toggle('ct-wide', rw >= 720);
    P.root.classList.toggle('ct-narrow', rw > 0 && rw < 560);
    var g = P.grid, wrap = P.ui.gwrap, W = P.ui.scroll.clientWidth || wrap.clientWidth, H = wrap.clientHeight;
    if (!W || !H) return false;
    var touch = coarse(), fs = touch ? 14 : 12, ctx = g.ctx;
    ctx.font = '500 ' + fs + 'px ' + P.colors.mono;
    var cw = ctx.measureText('0').width || fs * 0.6;
    var rowH = touch ? 30 : 18, rnW = Math.ceil(cw * 2 + 14);
    var volW = P.hex ? 1 : 2, chars = 3 + 2 + volW + 3, minG = cw * 0.7, minPad = 5;
    var need = chars * cw + 3 * minG + 2 * minPad;
    var fit4 = (W - rnW) >= 4 * need, fit2 = (W - rnW) >= 2 * need, nvis;
    if (touch && W < 700) nvis = fit2 ? 2 : 1;          // phones: 1–2 channels, paged
    else nvis = fit4 ? 4 : fit2 ? 2 : 1;
    var avail = Math.floor((W - rnW) / nvis);
    var gap = clamp((avail - chars * cw - 2 * minPad) / 3, minG, cw * 2.2);
    var pad = Math.max(minPad, (avail - chars * cw - 3 * gap) / 2);
    var fx = [pad, pad + 3 * cw + gap, pad + 5 * cw + 2 * gap, pad + (5 + volW) * cw + 3 * gap];
    var fw = [3 * cw, 2 * cw, volW * cw, 3 * cw];
    var pages = Math.ceil(C.NCH / nvis);
    if (P.page >= pages) P.page = 0;
    var first = P.page * nvis;
    g.W = W; g.H = H; g.fs = fs; g.cw = cw; g.rowH = rowH; g.rnW = rnW; g.chW = avail; g.nvis = nvis; g.first = first; g.fx = fx; g.fw = fw; g.pages = pages;
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    P.dpr = dpr;
    var cv = g.canvas;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    var len = curPat().len, sheetPad = P.sheetH || 0;
    P.ui.spacer.style.height = (len * rowH + 4 + sheetPad) + 'px';
    renderChannelHeads();
    return true;
  }
  function relayout() { if (P && P.view === 'pat' && layout()) { ensureVisible(false); requestDraw(); } }
  function requestDraw() { if (P && !P.dq && P.view === 'pat') P.dq = requestAnimationFrame(drawGrid); }
  function chVisible(c) { var g = P.grid; return c >= g.first && c < g.first + g.nvis; }
  function showCursorChannel() {
    var g = P.grid;
    if (!g.nvis || chVisible(P.cur.c)) return;
    P.page = Math.floor(P.cur.c / g.nvis);
    layout(); renderPager(); requestDraw();
  }
  function drawGrid() {
    P.dq = 0;
    if (!P || P.view !== 'pat' || isMin()) return;
    var g = P.grid, ctx = g.ctx, col = P.colors;
    if (!g.W && !layout()) return;
    var W = g.W, H = g.H, rowH = g.rowH, top = P.ui.scroll.scrollTop, pat = curPat(), len = pat.len, d = pat.d, cw = g.cw;
    ctx.setTransform(P.dpr, 0, 0, P.dpr, 0, 0);
    ctx.fillStyle = col.surface; ctx.fillRect(0, 0, W, H);
    ctx.font = '500 ' + g.fs + 'px ' + col.mono;
    ctx.textBaseline = 'middle';
    var r0 = Math.max(0, Math.floor(top / rowH)), r1 = Math.min(len - 1, Math.floor((top + H) / rowH));
    var pl = P.playing && P.playShown && P.playShown.o === P.cur.o ? P.playShown.r : -1;
    var sel = P.sel ? C.normSel(P.sel, pat) : null, hexRows = P.hex;
    var beatA = col.dark ? 0.045 : 0.03, barA = col.dark ? 0.09 : 0.065;
    for (var r = r0; r <= r1; r++) {
      var y = r * rowH - top, mid = y + rowH / 2 + 0.5;
      if (r % 16 === 0) { ctx.globalAlpha = barA; ctx.fillStyle = col.text; ctx.fillRect(0, y, W, rowH); }
      else if (r % 4 === 0) { ctx.globalAlpha = beatA; ctx.fillStyle = col.text; ctx.fillRect(0, y, W, rowH); }
      ctx.globalAlpha = 1;
      if (r === pl) { ctx.fillStyle = col.accent; ctx.globalAlpha = col.dark ? 0.28 : 0.16; ctx.fillRect(0, y, W, rowH); ctx.globalAlpha = 1; }
      if (r === P.cur.r) { ctx.fillStyle = col.accent; ctx.globalAlpha = 0.07; ctx.fillRect(0, y, W, rowH); ctx.globalAlpha = 1; }
      // row number
      ctx.fillStyle = r === pl ? col.accent : r % 4 === 0 ? col.muted : col.faint;
      ctx.textAlign = 'right';
      ctx.fillText(hexRows ? hex2(r) : dec2(r), g.rnW - 7, mid);
      ctx.textAlign = 'left';
      for (var vi = 0; vi < g.nvis; vi++) {
        var c = g.first + vi;
        if (c >= C.NCH) break;
        var x0 = g.rnW + vi * g.chW;
        if (sel && c >= sel.c0 && c <= sel.c1 && r >= sel.r0 && r <= sel.r1) {
          ctx.fillStyle = col.accent; ctx.globalAlpha = col.dark ? 0.26 : 0.15; ctx.fillRect(x0 + 1, y, g.chW - 1, rowH); ctx.globalAlpha = 1;
        }
        var b = C.idx(c, r, 0), n = d[b], ins = d[b + 1], vol = d[b + 2], fx = d[b + 3], fp = d[b + 4], muted = P.mask >> c & 1 ? 1 : 0.45;
        ctx.globalAlpha = muted;
        // note
        if (n === C.OFF) { ctx.fillStyle = col.off; ctx.fillText('OFF', x0 + g.fx[0], mid); }
        else if (n) { ctx.fillStyle = col.text; ctx.fillText(C.noteName(n), x0 + g.fx[0], mid); }
        else { ctx.fillStyle = col.faint; ctx.globalAlpha = muted * 0.6; ctx.fillText('···', x0 + g.fx[0], mid); ctx.globalAlpha = muted; }
        // instrument
        if (ins) { ctx.fillStyle = col.inst; ctx.fillText(P.hex ? hex2(ins) : dec2(ins), x0 + g.fx[1], mid); }
        else { ctx.fillStyle = col.faint; ctx.globalAlpha = muted * 0.6; ctx.fillText('··', x0 + g.fx[1], mid); ctx.globalAlpha = muted; }
        // volume
        if (vol >= 0) { ctx.fillStyle = col.vol; ctx.fillText(P.hex ? vol.toString(16).toUpperCase() : dec2(vol), x0 + g.fx[2], mid); }
        else { ctx.fillStyle = col.faint; ctx.globalAlpha = muted * 0.6; ctx.fillText(P.hex ? '·' : '··', x0 + g.fx[2], mid); ctx.globalAlpha = muted; }
        // effect
        if (fx) {
          var def = C.FX[fx];
          ctx.fillStyle = col[{ pitch: 'pitch', vol: 'volfx', time: 'time', flow: 'flow' }[def.cat]];
          ctx.font = '700 ' + g.fs + 'px ' + col.mono;
          ctx.fillText(def.k, x0 + g.fx[3], mid);
          ctx.font = '500 ' + g.fs + 'px ' + col.mono;
          ctx.fillStyle = col.muted; ctx.fillText(hex2(fp), x0 + g.fx[3] + cw, mid);
        } else { ctx.fillStyle = col.faint; ctx.globalAlpha = muted * 0.6; ctx.fillText('···', x0 + g.fx[3], mid); }
        ctx.globalAlpha = 1;
      }
    }
    // rows past the pattern's end
    var endY = len * rowH - top;
    if (endY < H) { ctx.fillStyle = col.surface2; ctx.fillRect(0, Math.max(0, endY), W, H - Math.max(0, endY)); }
    // channel hairlines
    ctx.fillStyle = col.border;
    for (var k = 0; k <= g.nvis; k++) { var lx = Math.round(g.rnW + k * g.chW) - 0.5; if (k < g.nvis || g.first + g.nvis <= C.NCH) ctx.fillRect(lx, 0, 1, Math.min(H, endY)); }
    // cursor
    if (chVisible(P.cur.c)) {
      var cy = P.cur.r * rowH - top, cx = g.rnW + (P.cur.c - g.first) * g.chW + g.fx[P.cur.f];
      var digW = P.cur.f === 0 ? g.fw[0] : cw, dx = P.cur.f === 0 ? 0 : P.cur.d * cw;
      ctx.strokeStyle = col.accent; ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.35; roundRect(ctx, cx - 3, cy + 1.5, g.fw[P.cur.f] + 6, rowH - 3, 4); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = col.accent; ctx.fillRect(cx + dx, cy + rowH - 4, digW, 2);
    }
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function ensureVisible(center) {
    var g = P.grid, sc = P.ui.scroll;
    if (!g.rowH) return;
    var H = g.H - (P.sheetH || 0), y = P.cur.r * g.rowH, top = sc.scrollTop, m = g.rowH * 2;
    if (center) { var t = Math.round(y - H / 2 + g.rowH / 2); if (Math.abs(t - top) > 1) sc.scrollTop = t; }
    else if (y < top + m) sc.scrollTop = Math.max(0, y - m);
    else if (y + g.rowH > top + H - m) sc.scrollTop = y + g.rowH - H + m;
  }
  // Grid coordinates → { r, c, f, d } (null outside the cells)
  function hit(clientX, clientY) {
    var g = P.grid, rc = P.ui.gwrap.getBoundingClientRect(), x = clientX - rc.left, y = clientY - rc.top + P.ui.scroll.scrollTop;
    var r = Math.floor(y / g.rowH);
    if (r < 0 || r >= curPat().len || x < g.rnW) return r >= 0 && r < curPat().len ? { r: r, c: -1 } : null;
    var vi = Math.floor((x - g.rnW) / g.chW), c = g.first + vi;
    if (vi >= g.nvis || c >= C.NCH) return null;
    var lx = x - g.rnW - vi * g.chW, f = 0;
    for (var k = 3; k >= 0; k--) if (lx >= g.fx[k] - g.cw * 0.4) { f = k; break; }
    var d = f === 0 ? 0 : clamp(Math.floor((lx - g.fx[f]) / g.cw), 0, fieldDigits(f) - 1);
    return { r: r, c: c, f: f, d: d };
  }
  function renderChannelHeads() {
    var g = P.grid, el = P.ui.chead, html = '<div class="ct-rn" style="width:' + g.rnW + 'px"></div>';
    for (var vi = 0; vi < g.nvis; vi++) {
      var c = g.first + vi;
      if (c >= C.NCH) break;
      var muted = !(P.userMask >> c & 1), solo = P.solo === c;
      html += '<div class="ct-ch ws-color-' + CH_COLOR[c] + (muted ? ' muted' : '') + '" style="width:' + g.chW + 'px" data-ch="' + c + '">' +
        '<span class="ct-chn" title="' + esc(C.CH_NAMES[c]) + '"><b>' + C.CH_SHORT[c] + '</b><small>' + esc(C.CH_NAMES[c]) + '</small></span>' +
        '<canvas class="ct-scope" data-ch="' + c + '" aria-hidden="true"></canvas>' +
        '<button type="button" class="ct-ms' + (muted ? ' on' : '') + '" data-act="mute" data-ch="' + c + '" aria-pressed="' + muted + '" title="Mute ' + esc(C.CH_NAMES[c]) + '">M</button>' +
        '<button type="button" class="ct-ms' + (solo ? ' on' : '') + '" data-act="solo" data-ch="' + c + '" aria-pressed="' + solo + '" title="Solo ' + esc(C.CH_NAMES[c]) + '">S</button></div>';
    }
    el.innerHTML = html;
    P.ui.scopes = qa('.ct-scope');
    P.ui.scopes.forEach(function (cv) {
      var w = clamp(g.chW - 150, 24, 64), h = 18;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = Math.round(w * P.dpr); cv.height = Math.round(h * P.dpr);
    });
    drawScopes();
  }
  function applyMask() {
    var m = P.solo >= 0 ? (1 << P.solo) : P.userMask;
    P.mask = m;
    send({ t: 'mask', mask: m });
    renderChannelHeads(); requestDraw();
  }
  function renderPager() {
    var el = q('.ct-pager'), g = P.grid;
    if (!el) return;
    if (!g.pages || g.pages < 2) { el.hidden = true; return; }
    el.hidden = false;
    var h = '';
    for (var pg = 0; pg < g.pages; pg++) {
      var names = [];
      for (var c = pg * g.nvis; c < Math.min(C.NCH, (pg + 1) * g.nvis); c++) names.push(C.CH_SHORT[c]);
      h += '<button type="button" data-page="' + pg + '" class="' + (pg === P.page ? 'on' : '') + '" aria-pressed="' + (pg === P.page) + '">' + names.join(' · ') + '</button>';
    }
    el.innerHTML = h;
  }

  // ---- grid pointer input ----
  function onGridDown(e) {
    if (e.button && e.button !== 0) return;
    var h = hit(e.clientX, e.clientY);
    P.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), type: e.pointerType, h: h, drag: false };
    if (e.pointerType === 'mouse' && h && h.c >= 0) {
      try { P.ui.gwrap.focus({ preventScroll: true }); } catch (er) {}
      if (e.shiftKey) { if (!P.sel) P.sel = { c0: P.cur.c, c1: P.cur.c, r0: P.cur.r, r1: P.cur.r }; P.sel.c1 = h.c; P.sel.r1 = h.r; P.cur.r = h.r; P.cur.c = h.c; cursorMoved(); renderSelbar(); P.ptr = null; e.preventDefault(); return; }
      setCursorFromHit(h);
      P.ptr.anchor = { c: h.c, r: h.r };
      try { P.ui.scroll.setPointerCapture(e.pointerId); } catch (er) {}
      e.preventDefault();
    }
  }
  function onGridMove(e) {
    var pt = P.ptr;
    if (!pt || pt.id !== e.pointerId || pt.type !== 'mouse' || !pt.anchor) return;
    var h = hit(e.clientX, clamp(e.clientY, P.ui.gwrap.getBoundingClientRect().top + 1, P.ui.gwrap.getBoundingClientRect().bottom - 1));
    if (!h || h.c < 0) return;
    if (!pt.drag && (h.r !== pt.anchor.r || h.c !== pt.anchor.c)) pt.drag = true;
    if (pt.drag) {
      P.sel = { c0: pt.anchor.c, c1: h.c, r0: pt.anchor.r, r1: h.r };
      P.cur.r = h.r; P.cur.c = h.c;
      cursorMoved(); renderSelbar();
    }
  }
  function onGridUp(e) {
    var pt = P.ptr;
    if (!pt || pt.id !== e.pointerId) return;
    P.ptr = null;
    try { P.ui.scroll.releasePointerCapture(e.pointerId); } catch (er) {}
    if (pt.type === 'mouse') { if (!pt.drag && P.sel) clearSel(); return; }
    // touch / pen: a tap (not a scroll) puts the cursor there and opens the keypad
    var moved = Math.abs(e.clientX - pt.x) + Math.abs(e.clientY - pt.y);
    if (moved > 10 || Date.now() - pt.t > 700) return;
    var h = hit(e.clientX, e.clientY);
    if (!h || h.c < 0) return;
    if (P.selMode) {
      if (!P.sel) P.sel = { c0: h.c, c1: h.c, r0: h.r, r1: h.r };
      else { P.sel.c1 = h.c; P.sel.r1 = h.r; }
      P.cur.c = h.c; P.cur.r = h.r; P.cur.f = h.f; P.cur.d = h.d;
      cursorMoved(); renderSelbar();
      return;
    }
    setCursorFromHit(h);
    openSheet(['note', 'inst', 'vol', 'fx'][h.f]);
  }
  function setCursorFromHit(h) {
    P.cur.r = h.r; P.cur.c = h.c; P.cur.f = h.f; P.cur.d = h.d;
    if (P.sel && !P.selMode) { P.sel = null; renderSelbar(); }
    cursorMoved();
  }

  // =========================================================================================
  // Views
  // =========================================================================================
  function skeleton() {
    return '<div class="ct" data-view="pat">' +
      '<div class="ct-top">' +
        '<button type="button" class="ct-play" data-act="play" aria-label="Play (Space)"></button>' +
        '<button type="button" class="ct-stop" data-act="stop" aria-label="Stop"><svg viewBox="0 0 16 16"><rect x="4" y="4" width="8" height="8" rx="1.5"/></svg></button>' +
        '<div class="ct-seg ct-modeseg" role="group" aria-label="What plays"><button type="button" data-mode="0" title="Play the song from the top">Song</button><button type="button" data-mode="1" title="Loop the pattern under the cursor"><span class="ct-lg">Pattern</span><span class="ct-sm">Pat</span></button></div>' +
        '<div class="ct-pos"><span class="ct-ro"><i>Order</i><b data-ro="ord">00/00</b></span><span class="ct-ro"><i>Row</i><b data-ro="row">00</b></span><span class="ct-ro ct-time"><i>Time</i><b data-ro="time">0:00</b></span></div>' +
        '<span class="ct-sp"></span>' +
        '<label class="ct-ro ct-in ct-bpm"><i>BPM</i><input type="number" inputmode="numeric" min="32" max="255" data-in="bpm" aria-label="Tempo in BPM"></label>' +
        '<label class="ct-ro ct-in ct-tpr"><i>Ticks</i><input type="number" inputmode="numeric" min="1" max="31" data-in="tpr" aria-label="Ticks per row"></label>' +
        '<button type="button" class="ct-ib" data-act="undo" aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)"><svg viewBox="0 0 16 16"><path d="M5.5 4L2.5 7l3 3M3 7h6.5a3.5 3.5 0 010 7H8"/></svg></button>' +
        '<button type="button" class="ct-ib" data-act="redo" aria-label="Redo (Ctrl+Shift+Z)" title="Redo (Ctrl+Shift+Z)"><svg viewBox="0 0 16 16"><path d="M10.5 4l3 3-3 3M13 7H6.5a3.5 3.5 0 000 7H8"/></svg></button>' +
        '<button type="button" class="ct-btn ct-pri" data-act="export" title="Render a WAV file"><svg viewBox="0 0 16 16"><path d="M8 2.5v8M4.5 7L8 10.5 11.5 7M3 13.5h10"/></svg><span>WAV</span></button>' +
      '</div>' +
      '<div class="ct-v" data-v="pat">' +
        '<div class="ct-pbar">' +
          '<div class="ct-ordnav"><button type="button" class="ct-ib" data-act="ord-" aria-label="Previous order (Ctrl+←)">‹</button><span class="ct-ro"><i>Pattern</i><b data-ro="pat">00</b></span><button type="button" class="ct-ib" data-act="ord+" aria-label="Next order (Ctrl+→)">›</button></div>' +
          '<label class="ct-ro ct-in"><i>Rows</i><input type="number" inputmode="numeric" min="1" max="64" data-in="len" aria-label="Rows in this pattern"></label>' +
          '<div class="ct-ro ct-stp ct-octc"><i>Octave</i><span><button type="button" data-act="oct-" aria-label="Octave down ([)">−</button><b data-ro="oct">4</b><button type="button" data-act="oct+" aria-label="Octave up (])">+</button></span></div>' +
          '<div class="ct-ro ct-stp ct-stepc"><i>Step</i><span><button type="button" data-act="step-" aria-label="Edit step down (-)">−</button><b data-ro="step">1</b><button type="button" data-act="step+" aria-label="Edit step up (=)">+</button></span></div>' +
          '<button type="button" class="ct-instpick" data-act="instpick" title="Instrument for new notes ({ })"><i>Inst</i><b data-ro="inst">01</b><span data-ro="iname"></span></button>' +
          '<span class="ct-sp"></span>' +
          '<div class="ct-seg ct-pager" role="group" aria-label="Channels shown" hidden></div>' +
          '<button type="button" class="ct-tog ct-follow" data-act="follow" aria-pressed="true" title="Keep the playing row in view">Follow</button>' +
          '<button type="button" class="ct-tog ct-selbtn" data-act="selmode" aria-pressed="false" title="Tap cells to select a block">Select</button>' +
          '<button type="button" class="ct-ib ct-kpb" data-act="keypad" aria-label="Keypad" title="On-screen keypad"><svg viewBox="0 0 16 16"><rect x="1.5" y="4" width="13" height="8.5" rx="1.5"/><path d="M4 7h1M7.5 7h1M11 7h1M5 10h6"/></svg></button>' +
          '<button type="button" class="ct-ib" data-act="help" aria-label="Effects and keys" title="Effects and keys (?)">?</button>' +
        '</div>' +
        '<div class="ct-pmain"><div class="ct-ords" role="listbox" aria-label="Order list"></div>' +
          '<div class="ct-gcol"><div class="ct-chead"></div>' +
          '<div class="ct-gwrap" tabindex="0" role="application" aria-label="Pattern grid — arrows move, piano keys enter notes, ? for help" aria-roledescription="tracker pattern">' +
            '<div class="ct-scroll"><div class="ct-spacer"></div></div><canvas class="ct-canvas" aria-hidden="true"></canvas></div></div></div>' +
        '<div class="ct-selbar" hidden></div>' +
      '</div>' +
      '<div class="ct-v" data-v="ins" hidden></div>' +
      '<div class="ct-v" data-v="song" hidden></div>' +
      '<div class="ct-v" data-v="lib" hidden></div>' +
      '<div class="ct-sheet" hidden role="dialog" aria-modal="false"></div>' +
      '<div class="ct-live" aria-live="polite"></div>' +
      '</div>';
  }
  function setView(v) {
    if (!P) return;
    if (P.sheet && P.sheet !== 'export' && P.sheet !== 'help') closeSheet();
    P.view = v;
    P.root.setAttribute('data-view', v);
    qa('.ct-v').forEach(function (el) { el.hidden = el.getAttribute('data-v') !== v; });
    P.seg.querySelectorAll('[data-view]').forEach(function (b) { var on = b.getAttribute('data-view') === v; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    savePrefs();
    renderView();
    if (v === 'pat') { requestAnimationFrame(function () { relayout(); if (!coarse()) { try { P.ui.gwrap.focus({ preventScroll: true }); } catch (e) {} } }); }
  }
  function renderView() {
    if (P.view === 'pat') renderPatView();
    else if (P.view === 'ins') renderIns();
    else if (P.view === 'song') renderSongView();
    else renderLib();
  }
  function renderAll() { renderTop(); renderView(); syncUndo(); }
  function refreshSong() { fixCursor(); P.sel = null; renderAll(); }
  function renderTop() {
    var s = P.song, ib = q('[data-in="bpm"]'), it = q('[data-in="tpr"]');
    if (document.activeElement !== ib) ib.value = s.bpm;
    if (document.activeElement !== it) it.value = s.tpr;
    syncTransport();
    var t = P.el.querySelector('.cade-panel-title');
    if (t) t.textContent = TITLE + ' — ' + s.name;
  }
  function renderPatView() {
    var s = P.song, ro = P.ui.ro;
    ro.pat.textContent = num2(curPi());
    var li = q('[data-in="len"]'); if (document.activeElement !== li) li.value = curPat().len;
    ro.oct.textContent = P.oct; ro.step.textContent = P.step;
    var ins = s.inst[P.inst];
    ro.inst.textContent = s.inst.length ? num2(P.inst + 1) : '––';
    ro.iname.textContent = ins ? ins.name : 'no instruments';
    var sb = q('.ct-selbtn'); sb.classList.toggle('on', P.selMode); sb.setAttribute('aria-pressed', P.selMode ? 'true' : 'false');
    var fb = q('.ct-follow'); fb.classList.toggle('on', P.follow); fb.setAttribute('aria-pressed', P.follow ? 'true' : 'false');
    renderOrders();
    if (layout()) { renderPager(); requestDraw(); }
    renderSelbar();
    setReadoutIdle();
  }
  function onOrderChanged() {
    if (P.view !== 'pat') return;
    P.cur.r = clamp(P.cur.r, 0, curPat().len - 1);
    P.sel = null;
    P.ui.ro.pat.textContent = num2(curPi());
    var li = q('[data-in="len"]'); if (document.activeElement !== li) li.value = curPat().len;
    layout(); markOrders(); renderSelbar(); requestDraw();
  }
  function renderOrders() {
    var s = P.song, h = '';
    for (var i = 0; i < s.order.length; i++) {
      h += '<button type="button" role="option" data-ord="' + i + '"><i>' + num2(i) + '</i><b>' + num2(s.order[i]) + '</b>' + (i === s.loop ? '<span class="ct-loopmk" title="Loop point">↻</span>' : '') + '</button>';
    }
    P.ui.ords.innerHTML = h;
    markOrders();
  }
  function markOrders() {
    var pl = P.playing && P.playShown ? P.playShown.o : -1, cur = null;
    var bs = P.ui.ords.children;
    for (var i = 0; i < bs.length; i++) {
      var on = i === P.cur.o;
      bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      bs[i].classList.toggle('pl', i === pl);
      if (on) cur = bs[i];
    }
    if (cur && P.view === 'pat') {
      var box = P.ui.ords, t = cur.offsetTop, hh = cur.offsetHeight;
      if (t < box.scrollTop) box.scrollTop = t; else if (t + hh > box.scrollTop + box.clientHeight) box.scrollTop = t + hh - box.clientHeight;
    }
  }
  function renderSelbar() {
    var el = q('.ct-selbar');
    if (!el) return;
    var show = !!P.sel || P.selMode;
    el.hidden = !show;
    if (!show) return;
    var s = P.sel ? C.normSel(P.sel, curPat()) : null;
    var info = s ? (s.c1 - s.c0 + 1) + ' ch × ' + (s.r1 - s.r0 + 1) + ' rows' : 'Tap a cell, then another';
    el.innerHTML = '<span class="ct-ro"><i>Selection</i><b>' + info + '</b></span>' +
      '<div class="ct-selops">' +
      btn('copy', 'Copy', 'Copy (Ctrl+C)') + btn('cut', 'Cut', 'Cut (Ctrl+X)') + btn('paste', 'Paste', 'Paste at the selection (Ctrl+V)') +
      btn('dn12', '−12', 'Down an octave (Ctrl+Shift+↓)') + btn('dn1', '−1', 'Down a semitone (Ctrl+↓)') + btn('up1', '+1', 'Up a semitone (Ctrl+↑)') + btn('up12', '+12', 'Up an octave (Ctrl+Shift+↑)') +
      btn('interp', 'Interp', 'Interpolate volumes (Ctrl+I)') + btn('fill', 'Fill', 'Repeat the clipboard down the selection (Ctrl+E)') + btn('clear', 'Clear', 'Clear (Delete)') +
      '</div><button type="button" class="ct-ib" data-act="selx" aria-label="Clear the selection (Esc)" title="Done (Esc)">×</button>';
    function btn(o, label, tip) { return '<button type="button" class="ct-chip" data-op="' + o + '" title="' + tip + '"' + (s || o === 'paste' ? '' : ' disabled') + '>' + label + '</button>'; }
  }

  // ---- instruments view ----
  function renderIns() {
    var s = P.song, el = q('[data-v="ins"]'), i = P.insSel, ins = s.inst[i];
    var list = s.inst.map(function (it, k) {
      return '<button type="button" class="ct-irow' + (k === i ? ' on' : '') + '" data-isel="' + k + '"><i>' + num2(k + 1) + '</i><span>' + esc(it.name) + '</span></button>';
    }).join('') + (s.inst.length < C.MAX_INST ? '<button type="button" class="ct-irow ct-iadd" data-act="iadd"><i>＋</i><span>New instrument</span></button>' : '');
    if (!ins) {
      el.innerHTML = '<div class="ct-ilist">' + list + '</div><div class="ct-empty"><b>No instruments yet</b><p>Add one, or load a preset — a lead, a bass, drums.</p></div>';
      return;
    }
    var used = 0;
    s.pats.forEach(function (p) { for (var c = 0; c < C.NCH; c++) for (var r = 0; r < p.len; r++) if (p.d[C.idx(c, r, 1)] === i + 1) used++; });
    var pre = '<option value="">Load a preset…</option>' + C.PRESETS.map(function (p) { var x = p.make(); return '<option value="' + p.id + '">' + esc(x.name) + ' · ' + C.CH_SHORT[p.ch] + '</option>'; }).join('');
    var pc = P.prevCh, dl = DUTY_LABELS[pc];
    var lanes = C.MACROS.map(function (m, k) {
      var mac = ins[m.k];
      return '<div class="ct-lane" data-lane="' + m.k + '">' +
        '<div class="ct-lhead"><span class="ct-ro"><i>' + esc(m.name) + '</i><b>' + (mac.v.length ? mac.v.length + ' steps' : 'off') + (mac.loop >= 0 ? ' · loop ' + mac.loop : '') + '</b></span>' +
        '<span class="ct-lhint">' + ['0–15 per tick · the last step holds', 'semitones · −12…+24', '1/16 semitone added per tick', k === 3 ? (pc === 2 ? 'tri · table · saw · sine' : pc === 3 ? 'long · periodic' : '12.5 · 25 · 50 · 75 %') : ''][k] + '</span>' +
        '<span class="ct-sp"></span><button type="button" class="ct-ib" data-act="lshrink" data-lane="' + m.k + '" aria-label="Shorten ' + esc(m.name) + '"' + (mac.v.length ? '' : ' disabled') + '>−</button>' +
        '<button type="button" class="ct-ib" data-act="lgrow" data-lane="' + m.k + '" aria-label="Lengthen ' + esc(m.name) + '"' + (mac.v.length < C.MACRO_MAX ? '' : ' disabled') + '>+</button>' +
        '<button type="button" class="ct-chip" data-act="lclear" data-lane="' + m.k + '"' + (mac.v.length ? '' : ' disabled') + '>Clear</button></div>' +
        '<canvas class="ct-lcv" data-lane="' + m.k + '" aria-label="' + esc(m.name) + ' macro: draw bars; tap the top strip to set the loop"></canvas></div>';
    }).join('');
    var seg = function (act, cur, labels) { return '<div class="ct-seg">' + labels.map(function (l, v) { return '<button type="button" data-' + act + '="' + v + '" class="' + (v === cur ? 'on' : '') + '" aria-pressed="' + (v === cur) + '">' + l + '</button>'; }).join('') + '</div>'; };
    var numIn = function (key, val, min, max, label) { return '<label class="ct-ro ct-in"><i>' + label + '</i><input type="number" inputmode="numeric" min="' + min + '" max="' + max + '" data-iin="' + key + '" value="' + val + '"></label>'; };
    el.innerHTML = '<div class="ct-ilist" role="listbox" aria-label="Instruments">' + list + '</div>' +
      '<div class="ct-ied">' +
        '<div class="ct-ihead"><span class="ct-ino">' + num2(i + 1) + '</span><input type="text" class="ct-iname" data-iin="name" maxlength="24" value="' + esc(ins.name) + '" aria-label="Instrument name">' +
        '<select data-iin="preset" aria-label="Load a preset">' + pre + '</select>' +
        '<button type="button" class="ct-chip" data-act="idup"' + (s.inst.length < C.MAX_INST ? '' : ' disabled') + '>Duplicate</button>' +
        '<button type="button" class="ct-chip ct-danger" data-act="idel">Delete</button></div>' +
        '<p class="ct-meta">' + (used ? 'Used in ' + used + ' cell' + (used === 1 ? '' : 's') : 'Not used in the song yet') + ' · new notes use <b>' + num2(P.inst + 1) + '</b>' + (P.inst !== i ? ' <button type="button" class="ct-link" data-act="iuse">use this one</button>' : '') + '</p>' +
        '<div class="ct-preview"><span class="ct-ro"><i>Preview on</i></span>' + seg('pch', pc, C.CH_SHORT) +
          '<div class="ct-ro ct-stp"><i>Octave</i><span><button type="button" data-act="poct-" aria-label="Preview octave down">−</button><b>' + P.prevOct + '</b><button type="button" data-act="poct+" aria-label="Preview octave up">+</button></span></div>' +
          '<div class="ct-mini" data-kb="preview"></div></div>' +
        '<div class="ct-lanes">' + lanes +
          '<div class="ct-lane" data-lane="wave"><div class="ct-lhead"><span class="ct-ro"><i>Wave table</i><b>32 steps</b></span><span class="ct-lhint">for the wave channel at duty 1 (“table”)</span><span class="ct-sp"></span>' +
          '<button type="button" class="ct-chip" data-act="wpreset" data-w="tri">Tri</button><button type="button" class="ct-chip" data-act="wpreset" data-w="saw">Saw</button><button type="button" class="ct-chip" data-act="wpreset" data-w="sine">Sine</button><button type="button" class="ct-chip" data-act="wpreset" data-w="sq">Square</button></div>' +
          '<canvas class="ct-lcv" data-lane="wave" aria-label="Wave table: draw 32 levels"></canvas></div>' +
        '</div>' +
        '<div class="ct-iparams">' +
          '<div class="ct-ro"><i>Start duty / wave</i>' + seg('duty0', ins.duty0, dl) + '</div>' +
          numIn('rel', ins.rel, 0, 64, 'Release ticks') + numIn('glide', ins.glide, 0, 255, 'Glide') +
          numIn('vspd', ins.vib.spd, 0, 15, 'Vib speed') + numIn('vdep', ins.vib.dep, 0, 15, 'Vib depth') + numIn('vdly', ins.vib.dly, 0, 255, 'Vib delay') +
        '</div>' +
        '<p class="ct-help">Draw on the bars with a finger or the mouse; drawing past the end makes a macro longer. Tap the thin strip above the bars to set (or clear) the loop. Glide slides into each new note; release fades after a note-off (0 stops at once).</p>' +
      '</div>';
    buildMiniKeys(q('[data-kb="preview"]'), 'prev');
    requestAnimationFrame(drawLanes);
  }
  var LANE_RANGE = { vol: [0, 15], arp: [-12, 24], pit: [-32, 32], duty: [0, 3], wave: [0, 15] };
  function drawLanes() {
    if (!P || P.view !== 'ins') return;
    qa('.ct-lcv').forEach(drawLane);
  }
  function drawLane(cv) {
    var key = cv.getAttribute('data-lane'), ins = P.song.inst[P.insSel];
    if (!ins) return;
    var W = cv.clientWidth, H = cv.clientHeight, dpr = P.dpr || 1;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var g = cv.getContext('2d'), col = P.colors, rg = LANE_RANGE[key], isWave = key === 'wave';
    var vals = isWave ? ins.wave : ins[key].v, loop = isWave ? -1 : ins[key].loop, n = isWave ? C.WAVE_LEN : C.MACRO_MAX;
    var strip = isWave ? 0 : 12, bw = W / n, top = strip + 2, bh = H - top - 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = col.surface2; g.fillRect(0, top, W, bh);
    var zero = rg[0] < 0 ? top + bh * (rg[1] / (rg[1] - rg[0])) : top + bh;
    g.fillStyle = col.border;
    for (var k = 1; k < n; k++) if (k % 4 === 0) g.fillRect(Math.round(k * bw), top, 1, bh);
    if (rg[0] < 0) g.fillRect(0, Math.round(zero), W, 1);
    var c = { vol: col.vol, arp: col.pitch, pit: col.pitch, duty: col.time, wave: col.ch2 }[key];
    for (var i = 0; i < n; i++) {
      var x = i * bw + 1, w = Math.max(1, bw - 2);
      if (i < vals.length) {
        var v = vals[i], y = top + bh * ((rg[1] - v) / (rg[1] - rg[0]));
        var neg = v < 0 && rg[0] < 0, by = neg ? zero : Math.min(y, zero), bhh = neg ? Math.max(2, y - zero) : Math.max(2, Math.abs(zero - y));
        g.fillStyle = c; g.globalAlpha = 0.85;
        g.fillRect(x, by, w, bhh);
        g.globalAlpha = 1;
        if (bw > 13 && !isWave) {
          // the value: just outside the bar's end, or inside it when there is no room
          var room = neg ? top + bh - (by + bhh) : by - top, ly, inside = room < 11;
          if (neg) ly = inside ? by + bhh - 3 : by + bhh + 10; else ly = inside ? by + 10 : by - 3;
          g.fillStyle = inside ? col.surface : col.muted; g.font = '600 9px ' + col.mono; g.textAlign = 'center';
          g.fillText(String(v), x + w / 2, ly);
        }
      } else if (!isWave) { g.fillStyle = col.faint; g.globalAlpha = 0.25; g.fillRect(x, top + bh - 2, w, 2); g.globalAlpha = 1; }
    }
    if (!isWave) {
      g.fillStyle = col.border; g.fillRect(0, strip, W, 1);
      if (loop >= 0) {
        g.fillStyle = col.accent;
        g.fillRect(loop * bw, 2, (vals.length - loop) * bw, 3);
        g.beginPath(); g.moveTo(loop * bw, 0); g.lineTo(loop * bw + 7, 3.5); g.lineTo(loop * bw, 7); g.fill();
      }
      if (vals.length < n) { g.fillStyle = col.faint; g.globalAlpha = 0.5; g.fillRect(vals.length * bw, top, 1, bh); g.globalAlpha = 1; }
    }
  }
  function laneValueAt(cv, e) {
    var key = cv.getAttribute('data-lane'), rc = cv.getBoundingClientRect(), rg = LANE_RANGE[key], isWave = key === 'wave';
    var n = isWave ? C.WAVE_LEN : C.MACRO_MAX, strip = isWave ? 0 : 12, top = strip + 2, bh = rc.height - top - 2;
    var i = clamp(Math.floor((e.clientX - rc.left) / (rc.width / n)), 0, n - 1);
    var y = e.clientY - rc.top;
    var v = Math.round(rg[1] - (clamp(y - top, 0, bh) / bh) * (rg[1] - rg[0]));
    return { i: i, v: clamp(v, rg[0], rg[1]), strip: !isWave && y < strip + 1 };
  }
  function onLaneDown(e) {
    var cv = e.target.closest && e.target.closest('.ct-lcv');
    if (!cv || (e.button && e.button !== 0)) return;
    e.preventDefault();
    var key = cv.getAttribute('data-lane'), i = P.insSel, hv = laneValueAt(cv, e);
    if (hv.strip) {
      editInst(i, function (ins) { var m = ins[key]; if (!m.v.length) return; var at = Math.min(hv.i, m.v.length - 1); m.loop = m.loop === at ? -1 : at; });
      renderIns(); return;
    }
    P.laneDrag = { cv: cv, key: key, b: C.snap(P.song, 'inst', i), last: null, id: e.pointerId };
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    paintLane(hv);
  }
  function paintLane(hv) {
    var d = P.laneDrag, ins = P.song.inst[P.insSel], key = d.key;
    var arr = key === 'wave' ? ins.wave : ins[key].v, def = C.MACROS.filter(function (m) { return m.k === key; })[0];
    function setAt(i, v) {
      if (key !== 'wave') while (arr.length <= i) arr.push(arr.length ? arr[arr.length - 1] : def.def);
      arr[i] = v;
    }
    if (d.last && d.last.i !== hv.i) {
      var a = d.last, step = hv.i > a.i ? 1 : -1;
      for (var k = a.i + step; k !== hv.i; k += step) setAt(k, Math.round(a.v + (hv.v - a.v) * (k - a.i) / (hv.i - a.i)));
    }
    setAt(hv.i, hv.v);
    d.last = hv;
    drawLane(d.cv);
    if (key === 'wave') send({ t: 'inst', i: P.insSel, inst: C.cloneInst(ins) });
  }
  function onLaneMove(e) { var d = P.laneDrag; if (!d || d.id !== e.pointerId) return; paintLane(laneValueAt(d.cv, e)); }
  function onLaneUp(e) {
    var d = P.laneDrag;
    if (!d || d.id !== e.pointerId) return;
    P.laneDrag = null;
    editInst(P.insSel, noop, d.b);
    renderIns();
  }

  // Small on-screen keyboards (instrument preview, note entry sheet).
  var KB_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  function buildMiniKeys(el, kind) {
    if (!el) return;
    var whites = [0, 2, 4, 5, 7, 9, 11, 12], blacks = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]], h = '';
    whites.forEach(function (s) { h += '<button type="button" class="ct-wk" data-semi="' + s + '" data-kind="' + kind + '"><span>' + KB_NAMES[s % 12] + (s === 12 ? '' : '') + '</span></button>'; });
    blacks.forEach(function (b) { h += '<button type="button" class="ct-bk" data-semi="' + b[0] + '" data-kind="' + kind + '" style="left:calc(' + (b[1] * 12.5) + '% - 4.5%)" aria-label="' + KB_NAMES[b[0]] + '"></button>'; });
    el.innerHTML = h;
  }
  function onKeyPress(e) {
    var k = e.target.closest && e.target.closest('[data-semi]');
    if (!k) return;
    e.preventDefault();
    var semi = +k.getAttribute('data-semi'), kind = k.getAttribute('data-kind');
    k.classList.add('down');
    var id = 'kb' + e.pointerId;
    try { k.setPointerCapture(e.pointerId); } catch (er) {}
    var up = function () { k.classList.remove('down'); previewOff(id); k.removeEventListener('pointerup', up); k.removeEventListener('pointercancel', up); };
    k.addEventListener('pointerup', up); k.addEventListener('pointercancel', up);
    if (kind === 'prev') previewOn(P.prevCh, (P.prevOct + 1) * 12 + semi, P.insSel, id);
    else {
      var n = (P.oct + 1) * 12 + semi;
      if (n < C.NOTE_LO || n > C.NOTE_HI) return;
      if (!P.playing) previewOn(P.cur.c, n, P.inst, id);
      enterNote(n, true);
      haptic(6);
    }
  }

  // ---- song view ----
  function renderSongView() {
    var s = P.song, el = q('[data-v="song"]'), t = P.timing || { s1: 0, s2: 0 };
    var rows = s.order.map(function (pi, i) {
      return '<div class="ct-orow' + (i === P.cur.o ? ' on' : '') + '" data-orow="' + i + '">' +
        '<button type="button" class="ct-oidx" data-osel="' + i + '"><i>' + num2(i) + '</i></button>' +
        '<div class="ct-opat"><button type="button" class="ct-ib" data-act="opat-" data-o="' + i + '" aria-label="Previous pattern">−</button>' +
        '<b>' + num2(pi) + '</b><button type="button" class="ct-ib" data-act="opat+" data-o="' + i + '" aria-label="Next pattern">+</button></div>' +
        '<span class="ct-olen">' + s.pats[pi].len + ' rows · ' + C.patternNotes(s.pats[pi]) + ' cells</span>' +
        '<button type="button" class="ct-loop' + (i === s.loop ? ' on' : '') + '" data-act="setloop" data-o="' + i + '" aria-pressed="' + (i === s.loop) + '" title="Loop back here at the end">↻</button>' +
        '</div>';
    }).join('');
    var unused = 0; s.pats.forEach(function (p, i) { if (!C.patternUsed(s, i)) unused++; });
    el.innerHTML =
      '<div class="ct-songset">' +
        '<label class="ct-ro ct-in ct-wide"><i>Title</i><input type="text" data-sin="name" maxlength="48" value="' + esc(s.name) + '"></label>' +
        '<label class="ct-ro ct-in"><i>BPM</i><input type="number" inputmode="numeric" min="32" max="255" data-sin="bpm" value="' + s.bpm + '"></label>' +
        '<label class="ct-ro ct-in"><i>Ticks / row</i><input type="number" inputmode="numeric" min="1" max="31" data-sin="tpr" value="' + s.tpr + '"></label>' +
        '<label class="ct-ro ct-in ct-swing"><i>Swing <span data-ro="swing">' + s.swing + '%</span></i><input type="range" min="0" max="50" step="2" data-sin="swing" value="' + s.swing + '"></label>' +
        '<div class="ct-ro"><i>Numbers</i><div class="ct-seg"><button type="button" data-hex="1" class="' + (P.hex ? 'on' : '') + '">Hex</button><button type="button" data-hex="0" class="' + (P.hex ? '' : 'on') + '">Decimal</button></div></div>' +
        '<div class="ct-ro"><i>Length</i><b data-ro="len">' + (t.s1 ? fmtTime(t.s1) + ' · loop ' + fmtTime(t.s2 - t.s1) : '…') + '</b></div>' +
      '</div>' +
      '<div class="ct-oh"><span class="ct-ro"><i>Order list</i><b>' + s.order.length + (s.order.length === 1 ? ' order · ' : ' orders · ') + s.pats.length + (s.pats.length === 1 ? ' pattern' : ' patterns') + '</b></span><span class="ct-sp"></span>' +
        '<button type="button" class="ct-chip" data-act="oadd" title="A new empty pattern after the selected order">＋ New</button>' +
        '<button type="button" class="ct-chip" data-act="orep" title="Play the same pattern again">Repeat</button>' +
        '<button type="button" class="ct-chip" data-act="oclone" title="A copy you can change on its own">Clone</button>' +
        '<button type="button" class="ct-ib" data-act="oup" aria-label="Move up">↑</button><button type="button" class="ct-ib" data-act="odn" aria-label="Move down">↓</button>' +
        '<button type="button" class="ct-chip ct-danger" data-act="odel"' + (s.order.length > 1 ? '' : ' disabled') + '>Remove</button></div>' +
      '<div class="ct-olist">' + rows + '</div>' +
      '<p class="ct-help">Each order plays one pattern (all four channels). ↻ marks where the song loops back to. Patterns: ' + s.pats.length +
        (unused ? ' · ' + unused + ' unused <button type="button" class="ct-link" data-act="oclean">remove unused</button>' : '') + '.</p>';
    updateTiming();
  }
  function updateTiming() {
    clearTimeout(P.timT);
    P.timT = setTimeout(function () {
      if (!P) return;
      var a = C.songTiming(P.song, 1, 8000), b = C.songTiming(P.song, 2, 8000);
      P.timing = { s1: a.seconds, s2: b.seconds };
      var el = q('[data-v="song"] [data-ro="len"]');
      if (el) el.textContent = fmtTime(a.seconds) + ' · loop ' + fmtTime(b.seconds - a.seconds);
    }, 120);
  }

  // ---- library view ----
  function renderLib() {
    flush();
    var el = q('[data-v="lib"]'), s = P.song, ix = P.index, st = syncState(P.songId);
    var remote = [];
    if (syncOn()) {
      var b = syncLocal(), have = {}; ix.forEach(function (e) { have[e.id] = 1; });
      Object.keys(b.s).forEach(function (id) { if (!have[id]) remote.push({ id: id, n: b.s[id].n, m: b.s[id].m, c: b.s[id].c }); });
    }
    var badge = function (state) {
      return { synced: '<span class="ct-badge ws-color-green" title="Synced to your other devices">synced</span>', local: '<span class="ct-badge ws-color-amber" title="Too big to sync — kept on this device">this device</span>', pending: '<span class="ct-badge ws-color-neutral">saving…</span>', off: '' }[state] || '';
    };
    var rows = ix.map(function (e) {
      var on = e.id === P.songId;
      return '<div class="ct-srow' + (on ? ' on' : '') + '"><button type="button" class="ct-sopen" data-open="' + e.id + '"' + (on ? ' aria-current="true"' : '') + '><b>' + esc(e.n || 'Untitled') + '</b>' +
        '<small>' + fmtTime(e.s || 0) + ' · ' + new Date(e.m || Date.now()).toLocaleDateString() + '</small></button>' + badge(syncState(e.id)) + '</div>';
    }).join('');
    remote.forEach(function (r) {
      rows += '<div class="ct-srow ct-remote"><div class="ct-sopen"><b>' + esc(r.n) + '</b><small>on another device · too big to sync</small></div>' + badge('local') + '</div>';
    });
    var demos = DM ? DM.list.map(function (d) {
      return '<button type="button" class="ct-demo" data-demo="' + d.id + '"><b>' + esc(d.name) + '</b><small>' + esc(d.blurb) + '</small></button>';
    }).join('') : '<p class="ct-help">Loading demos…</p>';
    if (!DM) loadDemos().then(function () { if (P && P.view === 'lib') renderLib(); }).catch(noop);
    el.innerHTML =
      '<section class="ct-card"><div class="ct-ch2"><span class="ct-ro"><i>Open song</i><b>' + esc(s.name) + '</b></span>' + badge(st) + '<span class="ct-sp"></span>' +
        '<button type="button" class="ct-chip" data-act="snew">＋ New</button><button type="button" class="ct-chip" data-act="sdup">Duplicate</button><button type="button" class="ct-chip ct-danger" data-act="sdel">Delete</button></div>' +
        '<div class="ct-share"><div class="ct-ro"><i>Share code</i><b>' + (P.code ? fmtBytes(P.code.length) : '') + ' · checksummed</b></div>' +
          '<textarea class="ct-code" readonly rows="3" aria-label="Share code">' + esc(P.code || '') + '</textarea>' +
          '<div class="ct-row"><button type="button" class="ct-btn" data-act="copycode">Copy code</button><button type="button" class="ct-btn" data-act="tonote">Insert into the note</button></div></div>' +
      '</section>' +
      '<section class="ct-card"><div class="ct-ch2"><span class="ct-ro"><i>Import</i><b>Paste a share code</b></span></div>' +
        '<textarea class="ct-code" data-in="import" rows="2" placeholder="chip1.…" aria-label="Paste a share code"></textarea>' +
        '<div class="ct-row"><button type="button" class="ct-btn" data-act="import">Import</button><button type="button" class="ct-btn" data-act="fromnote">From the open note</button></div></section>' +
      '<section class="ct-card"><div class="ct-ch2"><span class="ct-ro"><i>Your songs</i><b>' + ix.length + '</b></span></div><div class="ct-slist">' + (rows || '<p class="ct-help">Nothing saved yet.</p>') + '</div>' +
        '<p class="ct-help">' + (syncOn() ? 'Songs up to ' + Math.round(SYNC_MAX / 1000) + 'k characters sync to your other devices; bigger ones stay on this device.' : 'Songs are saved on this device. Turn on sync to see the list on your other devices.') + '</p></section>' +
      '<section class="ct-card"><div class="ct-ch2"><span class="ct-ro"><i>Demos</i><b>Original songs — opening one adds a copy</b></span></div><div class="ct-demos">' + demos + '</div></section>';
    if (!P.code) { try { P.code = C.toCode(s); var ta = q('.ct-code'); if (ta) ta.value = P.code; } catch (e) {} }
  }

  // ---- songs: open, new, duplicate, delete, import ----
  function openSong(id) {
    if (id === P.songId) return;
    flush();
    return idbGet(K_SONG + id).then(function (code) {
      if (!P) return;
      var got = typeof code === 'string' ? C.fromCode(code) : { error: 'missing' };
      if (!got.song) { toast('That song could not be read', 'error', 2200); return; }
      useSong(id, got.song);
      toast('Opened “' + got.song.name + '”', 'success', 1200);
    });
  }
  function useSong(id, song) {
    stop();
    P.songId = id; P.song = song; P.hist.clear(); P.code = '';
    P.cur = { o: 0, r: 0, c: 0, f: 0, d: 0 }; P.sel = null; P.inst = 0; P.insSel = 0; P.timing = null;
    postSong();
    savePrefs();
    renderAll();
  }
  function addSong(song, msg) {
    var id = newId();
    useSong(id, song);
    P.dirty = true; saveNow();
    if (msg) toast(msg, 'success', 1600);
  }
  function deleteSong() {
    var id = P.songId, name = P.song.name;
    var go = function () {
      P.index = P.index.filter(function (e) { return e.id !== id; });
      writeIndex(P.index); idbDel(K_SONG + id); syncDelete(id);
      P.dirty = false;
      var next = P.index[0];
      if (next) { P.songId = null; openSong(next.id); }
      else addSong(C.newSong('Untitled'));
      toast('Deleted “' + name + '”', 'info', 1600);
    };
    if (window.CadeDialog && CadeDialog.confirm) {
      Promise.resolve(CadeDialog.confirm({ title: 'Delete this song?', message: '“' + name + '” will be removed from this device' + (syncOn() ? ' and your other devices' : '') + '.', buttons: [{ label: 'Cancel', value: false }, { label: 'Delete', value: true, danger: true }] }))
        .then(function (ok) { if (ok && P) go(); });
    } else if (window.confirm('Delete “' + name + '”?')) go();
  }
  function importCode(text) {
    var got = C.fromCode(text);
    if (!got.song) {
      toast({ format: 'That isn’t a song code (they start with chip1.)', checksum: 'The checksum doesn’t match — the code is incomplete or changed', damaged: 'The code is damaged' }[got.error] || 'Could not import', 'error', 2600);
      return false;
    }
    addSong(got.song, 'Imported “' + got.song.name + '”');
    setView('pat');
    return true;
  }
  function editorOk() {
    var ed = Cade.editor;
    if (!ed || !ed.state) { toast('Open a note first', 'error'); return null; }
    if (ed.state.readOnly) { toast('This note is read-only', 'error'); return null; }
    return ed;
  }
  function insertIntoNote() {
    var ed = editorOk();
    if (!ed) return;
    flush();
    var code = P.code || C.toCode(P.song), text = C.codeBlock(P.song, code);
    var st = ed.state, doc = st.doc, line = doc.lineAt(st.selection.main.head), full = doc.toString();
    var blocks = C.findBlocks(full), at, ins;
    for (var i = 0; i < blocks.length; i++) if (line.from >= blocks[i].from && line.from <= blocks[i].to) line = doc.lineAt(blocks[i].to);
    if (!line.text.trim()) { at = line.from; ins = text + '\n'; }
    else { at = line.to; ins = '\n\n' + text + '\n'; }
    ed.dispatch({ changes: { from: at, insert: ins }, selection: { anchor: at + ins.length }, scrollIntoView: true, userEvent: 'input' });
    toast('Share code added to the note', 'success', 1500);
  }
  function importFromNote() {
    var ed = Cade.editor;
    if (!ed || !ed.state) { toast('Open a note first', 'error'); return; }
    var blocks = C.findBlocks(ed.state.doc.toString());
    if (!blocks.length) { toast('No ```chiptune block in this note', 'info', 2200); return; }
    if (blocks.length === 1 || !(window.CadeDialog && CadeDialog.menu)) { importCode(blocks[0].code); return; }
    var anchor = q('[data-act="fromnote"]');
    CadeDialog.menu(anchor, blocks.map(function (b, i) { return { label: (b.title || 'Song ' + (i + 1)), action: function () { importCode(b.code); } }; }));
  }
  function copyText(t) {
    var done = function () { toast('Copied', 'success', 1000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
    function fallback() { var ta = q('.ct-code'); if (ta) { ta.focus(); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Select the code and copy it', 'info'); } } }
  }

  // =========================================================================================
  // Sheets (bottom, inside the panel): note / inst / vol / fx entry, help, export
  // =========================================================================================
  function openSheet(kind) {
    P.sheet = kind;
    var el = P.ui.sheet;
    el.hidden = false;
    P.root.classList.add('ct-sheeton');
    el.className = 'ct-sheet ct-sheet-' + kind;
    el.setAttribute('aria-label', { note: 'Note keypad', inst: 'Instrument picker', vol: 'Volume keypad', fx: 'Effect keypad', help: 'Effects and keys', 'export': 'Export WAV', ipick: 'Instrument for new notes' }[kind] || '');
    renderSheet();
    if (/^(note|inst|vol|fx)$/.test(kind)) {
      requestAnimationFrame(function () {
        if (!P || P.sheet !== kind) return;
        P.sheetH = el.offsetHeight;
        layout(); ensureVisible(false); requestDraw();
      });
    }
  }
  function closeSheet() {
    if (!P || !P.sheet) return false;
    if (P.sheet === 'export' && P.exp && P.exp.busy) cancelExport();
    P.sheet = null; P.sheetH = 0;
    P.ui.sheet.hidden = true; P.ui.sheet.innerHTML = ''; P.ui.sheet.removeAttribute('data-built');
    P.root.classList.remove('ct-sheeton');
    if (P.view === 'pat') { layout(); requestDraw(); if (!coarse()) { try { P.ui.gwrap.focus({ preventScroll: true }); } catch (e) {} } }
    return true;
  }
  function syncSheetToCursor() {
    var want = ['note', 'inst', 'vol', 'fx'][P.cur.f];
    if (P.sheet !== want) { P.sheet = want; P.ui.sheet.className = 'ct-sheet ct-sheet-' + want; }
    renderSheet();
    var h = P.ui.sheet.offsetHeight;
    if (h && h !== P.sheetH) { P.sheetH = h; layout(); ensureVisible(false); requestDraw(); }
  }
  function sheetHead(label, sub) {
    var nav = '<div class="ct-shnav"><button type="button" class="ct-ib" data-act="up" aria-label="Row up">↑</button><button type="button" class="ct-ib" data-act="down" aria-label="Row down">↓</button>' +
      '<button type="button" class="ct-ib" data-act="left" aria-label="Previous column">←</button><button type="button" class="ct-ib" data-act="right" aria-label="Next column">→</button></div>';
    return '<div class="ct-shead"><span class="ct-ro"><i>' + label + '</i><b>' + sub + '</b></span><span class="ct-sp"></span>' + nav +
      '<button type="button" class="ct-ib ct-shx" data-act="sheetx" aria-label="Close (Esc)">×</button></div>';
  }
  function renderSheet() {
    var el = P.ui.sheet, k = P.sheet, s = P.song;
    if (!k) return;
    var pos = 'Row ' + num2(P.cur.r) + ' · ' + C.CH_SHORT[P.cur.c];
    var cellv = /^(note|inst|vol|fx)$/.test(k) ? C.cell(curPat(), P.cur.c, P.cur.r) : null;
    if (k === 'note' && el.getAttribute('data-built') === 'note' && el.querySelector('[data-kb="entry"]')) {
      var sub = el.querySelector('.ct-shead .ct-ro b');
      if (sub) sub.textContent = pos + ' · ' + (cellv[0] ? C.noteName(cellv[0]) : 'empty');
      var ob = el.querySelectorAll('.ct-shbar .ct-stp b');
      if (ob[0]) ob[0].textContent = P.oct;
      if (ob[1]) ob[1].textContent = P.step;
      var ib = el.querySelector('.ct-instpick b'), isp = el.querySelector('.ct-instpick span');
      if (ib) ib.textContent = num2(P.inst + 1);
      if (isp) isp.textContent = s.inst[P.inst] ? s.inst[P.inst].name : '';
      return;
    }
    el.setAttribute('data-built', k);
    if (k === 'note') {
      el.innerHTML = sheetHead('Note', pos + ' · ' + (cellv[0] ? C.noteName(cellv[0]) : 'empty')) +
        '<div class="ct-shbar"><div class="ct-ro ct-stp"><i>Octave</i><span><button type="button" data-act="oct-">−</button><b>' + P.oct + '</b><button type="button" data-act="oct+">+</button></span></div>' +
        '<div class="ct-ro ct-stp"><i>Step</i><span><button type="button" data-act="step-">−</button><b>' + P.step + '</b><button type="button" data-act="step+">+</button></span></div>' +
        '<button type="button" class="ct-instpick" data-act="instpick"><i>Inst</i><b>' + num2(P.inst + 1) + '</b><span>' + esc(s.inst[P.inst] ? s.inst[P.inst].name : '') + '</span></button></div>' +
        '<div class="ct-mini ct-big" data-kb="entry"></div>' +
        '<div class="ct-shbar"><button type="button" class="ct-btn" data-act="noteoff">Note off</button><button type="button" class="ct-btn" data-act="clr">Clear</button>' +
        '<button type="button" class="ct-btn" data-act="insrow" title="Push rows down">Insert row</button><button type="button" class="ct-btn" data-act="pullrow" title="Pull rows up">Pull row</button></div>';
      buildMiniKeys(q('[data-kb="entry"]'), 'entry');
    } else if (k === 'inst' || k === 'ipick') {
      var forCell = k === 'inst', curI = forCell ? cellv[1] - 1 : P.inst;
      el.innerHTML = sheetHead(forCell ? 'Instrument' : 'Instrument for new notes', forCell ? pos : 'Also { and } on a keyboard') +
        '<div class="ct-igrid">' + s.inst.map(function (it, i) {
          return '<button type="button" class="ct-ipk' + (i === curI ? ' on' : '') + '" data-ipick="' + i + '"><i>' + num2(i + 1) + '</i><span>' + esc(it.name) + '</span></button>';
        }).join('') + '</div>' +
        (forCell ? '<div class="ct-shbar"><button type="button" class="ct-btn" data-act="clr">Clear</button></div>' : '');
    } else if (k === 'vol') {
      var cv = cellv[2], h = '';
      for (var v = 0; v < 16; v++) h += '<button type="button" class="ct-key' + (v === cv ? ' on' : '') + '" data-vol="' + v + '"><b>' + (P.hex ? v.toString(16).toUpperCase() : v) + '</b><span style="height:' + (v / 15 * 100) + '%"></span></button>';
      el.innerHTML = sheetHead('Volume', pos + ' · ' + (cv >= 0 ? cv : 'empty')) + '<div class="ct-vgrid">' + h + '</div>' +
        '<div class="ct-shbar"><button type="button" class="ct-btn" data-act="clr">Clear</button><span class="ct-help">Empty = full volume on a new note</span></div>';
    } else if (k === 'fx') {
      var fx = cellv[3], fp = cellv[4], def = C.FX[fx];
      var letters = C.FX.slice(1).map(function (f, i) {
        return '<button type="button" class="ct-fxk ws-color-' + FX_CAT_COLOR[f.cat] + (fx === i + 1 ? ' on' : '') + '" data-fx="' + f.k + '" title="' + esc(f.d) + '"><b>' + f.k + '</b><span>' + esc(f.name) + '</span></button>';
      }).join('');
      var hexk = '';
      for (var d = 0; d < 16; d++) hexk += '<button type="button" class="ct-key" data-hexd="' + d + '"><b>' + d.toString(16).toUpperCase() + '</b></button>';
      var digit = P.cur.d === 2 ? 'low' : 'high';
      el.innerHTML = sheetHead('Effect', pos + ' · ' + (fx ? def.k + hex2(fp) + ' ' + def.name : 'none')) +
        '<div class="ct-fxgrid">' + letters + '</div>' +
        (fx ? '<p class="ct-fxd"><b>' + def.k + ' ' + esc(def.name) + '</b> ' + esc(def.d) + '</p><div class="ct-shbar"><span class="ct-ro"><i>Value</i><b class="ct-fpv"><u class="' + (P.cur.d !== 2 ? 'cur' : '') + '">' + hex2(fp)[0] + '</u><u class="' + (P.cur.d === 2 ? 'cur' : '') + '">' + hex2(fp)[1] + '</u></b></span><span class="ct-help">typing the ' + digit + ' digit</span></div><div class="ct-hgrid">' + hexk + '</div>' : '<p class="ct-help">Pick an effect, then type its two digits.</p>') +
        '<div class="ct-shbar"><button type="button" class="ct-btn" data-act="clr">Clear</button></div>';
    } else if (k === 'help') {
      el.innerHTML = '<div class="ct-shead"><span class="ct-ro"><i>Reference</i><b>Effects and keys</b></span><span class="ct-sp"></span><button type="button" class="ct-ib ct-shx" data-act="sheetx" aria-label="Close (Esc)">×</button></div>' +
        '<div class="ct-ref"><table class="ct-fxtable"><tbody>' + C.FX.slice(1).map(function (f) {
          return '<tr><td><span class="ct-fxl ws-color-' + FX_CAT_COLOR[f.cat] + '">' + f.k + '</span><code>' + f.p + '</code></td><td><b>' + esc(f.name) + '</b> ' + esc(f.d) + '<br><small>' + esc(f.ex) + '</small></td></tr>';
        }).join('') + '</tbody></table>' +
        '<div class="ct-keys"><h4>Keyboard</h4><dl>' + [
          ['Z S X D C … / Q 2 W 3 E …', 'piano keys (two octaves) · 1 = note off'],
          ['[ ]', 'octave down / up'], ['- =', 'edit step'], ['{ }', 'instrument for new notes'],
          ['0–9 A–F', 'instrument, volume and effect digits'], ['Letters on the effect column', 'pick the effect'],
          ['Space · Shift+Space', 'play / stop · play from the cursor'], ['Arrows · Tab · PgUp PgDn', 'move · next channel · 16 rows'],
          ['Ctrl+← →', 'previous / next order'], ['Delete · Shift+Delete', 'clear the field · the cell'],
          ['Insert · Backspace', 'push rows down · pull rows up (Shift: all channels)'],
          ['Shift+arrows · Ctrl+A', 'select · channel, then pattern'], ['Ctrl+C X V · Ctrl+Shift+V', 'copy, cut, paste · paste into empty cells'],
          ['Ctrl+↑ ↓ · Ctrl+Shift+↑ ↓', 'transpose ±1 · ±12'], ['Ctrl+I · Ctrl+E', 'interpolate volumes · fill with the clipboard'],
          ['Ctrl+Z · Ctrl+Shift+Z', 'undo · redo'], ['Esc', 'close a sheet, clear the selection, then close']
        ].map(function (x) { return '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>' +
        '<h4>Touch</h4><p class="ct-help">Tap a cell for its keypad. “Select”, then tap two cells, for a block to copy, transpose or fill. Swipe the grid to scroll; the channel buttons page between channels.</p>' +
        '<h4>Cells</h4><p class="ct-help"><b>note</b> · <b>instrument</b> · <b>volume</b> (0–F; empty = full on a new note) · <b>effect</b>. A row is a sixteenth note; ticks per row set the effect resolution and, with BPM, nothing else.</p></div></div>';
    } else if (k === 'export') renderExport();
  }

  // ---- export ----
  function renderExport() {
    var el = P.ui.sheet, x = P.exp || (P.exp = { loops: 2, mode: 'song', busy: false, pct: 0, url: null, name: '', size: 0 });
    var loops = x.mode === 'song' ? 1 : x.loops, t = C.songTiming(P.song, loops, EXPORT_SR), secs = t.seconds + 0.6, bytes = 44 + Math.round(secs * EXPORT_SR) * 2;
    el.innerHTML = '<div class="ct-shead"><span class="ct-ro"><i>Export</i><b>WAV · 44.1 kHz · 16-bit mono</b></span><span class="ct-sp"></span><button type="button" class="ct-ib ct-shx" data-act="sheetx" aria-label="Close (Esc)">×</button></div>' +
      '<div class="ct-shbar"><div class="ct-seg"><button type="button" data-xmode="song" class="' + (x.mode === 'song' ? 'on' : '') + '">Song once</button><button type="button" data-xmode="loop" class="' + (x.mode === 'loop' ? 'on' : '') + '">Loop ×' + x.loops + '</button></div>' +
        (x.mode === 'loop' ? '<div class="ct-ro ct-stp"><i>Times</i><span><button type="button" data-act="xl-">−</button><b>' + x.loops + '</b><button type="button" data-act="xl+">+</button></span></div>' : '') + '</div>' +
      '<div class="ct-xinfo"><span class="ct-ro"><i>Length</i><b>' + fmtTime(secs) + (t.capped ? ' (capped)' : '') + '</b></span><span class="ct-ro"><i>File</i><b>' + fmtBytes(bytes) + '</b></span><span class="ct-ro"><i>Channels</i><b>' + (P.mask === 15 ? 'all four' : 'as heard (mutes apply)') + '</b></span></div>' +
      (x.busy ? '<div class="ct-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(x.pct) + '"><span style="width:' + x.pct.toFixed(1) + '%"></span></div><div class="ct-shbar"><span class="ct-help">Rendering ' + Math.round(x.pct) + '% — keep editing if you like</span><span class="ct-sp"></span><button type="button" class="ct-btn" data-act="xcancel">Cancel</button></div>'
        : '<div class="ct-shbar"><button type="button" class="ct-btn ct-pri" data-act="xgo">Render WAV</button>' + (x.url ? '<a class="ct-btn" href="' + x.url + '" download="' + esc(x.name) + '">Download again · ' + fmtBytes(x.size) + '</a>' : '') + '</div>');
  }
  function startExport() {
    var x = P.exp;
    if (x.busy) return;
    flush();
    var song = C.cloneSong(P.song), loops = x.mode === 'song' ? 1 : x.loops, id = ++P.expN;
    x.busy = true; x.pct = 0; x.id = id;
    if (x.url) { try { URL.revokeObjectURL(x.url); } catch (e) {} x.url = null; }
    renderExport();
    var name = slug(song.name) + (loops > 1 ? '-x' + loops : '') + '.wav';
    var finish = function (buf) {
      if (!P || P.exp !== x || x.id !== id) return;
      x.busy = false; x.worker = null;
      var blob = new Blob([buf], { type: 'audio/wav' });
      x.url = URL.createObjectURL(blob); x.name = name; x.size = blob.size;
      P.urls.push(x.url);
      var a = document.createElement('a'); a.href = x.url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      toast('Saved ' + name + ' · ' + fmtBytes(blob.size), 'success', 2200);
      if (P.sheet === 'export') renderExport();
    };
    var fail = function (msg) { if (!P || x.id !== id) return; x.busy = false; x.worker = null; toast('Export failed: ' + msg, 'error', 2600); if (P.sheet === 'export') renderExport(); };
    var progress = function (pct) { x.pct = pct; var bar = q('.ct-prog span'); if (bar) { bar.style.width = pct.toFixed(1) + '%'; bar.parentNode.setAttribute('aria-valuenow', Math.round(pct)); var h = q('.ct-prog + .ct-shbar .ct-help'); if (h) h.textContent = 'Rendering ' + Math.round(pct) + '% — keep editing if you like'; } };
    var w = null;
    try { w = typeof Worker === 'function' ? new Worker(CORE_URL) : null; } catch (e) { w = null; }
    if (w) {
      x.worker = w;
      var started = false;
      w.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.id !== id) return;
        if (m.t === 'start') started = true;
        else if (m.t === 'progress') progress(m.done / m.total * 100);
        else if (m.t === 'done') { w.terminate(); finish(m.buf); }
        else if (m.t === 'error') { w.terminate(); fail(m.msg); }
      };
      w.onerror = function (ev) {
        try { ev.preventDefault(); } catch (e) {}
        w.terminate();
        if (!started && x.id === id && x.busy) { x.worker = null; sliceExport(song, loops, id, progress, finish); }
        else fail('worker error');
      };
      w.postMessage({ t: 'render', id: id, song: song, sr: EXPORT_SR, loops: loops, mask: P.mask });
    } else sliceExport(song, loops, id, progress, finish);
  }
  // No Worker: render on the page in ~12 ms slices.
  function sliceExport(song, loops, id, progress, finish) {
    var r = new C.Renderer(song, { sr: EXPORT_SR, loops: loops, mask: P.mask }), total = r.total;
    var buf = new ArrayBuffer(44 + total * 2), view = new DataView(buf), chunk = new Float32Array(4096), at = 0;
    C.wavHeader(view, total, EXPORT_SR);
    (function step() {
      if (!P || !P.exp || P.exp.id !== id || !P.exp.busy) return;
      var t0 = performance.now(), n;
      while (performance.now() - t0 < 12 && (n = r.next(chunk)) > 0) { C.writePCM(view, at, chunk, n); at += n; }
      progress(at / total * 100);
      if (at >= total) finish(buf); else P.exp.timer = setTimeout(step, 0);
    })();
  }
  function cancelExport() {
    var x = P.exp;
    if (!x || !x.busy) return;
    x.busy = false; x.id = -1;
    if (x.worker) { try { x.worker.terminate(); } catch (e) {} x.worker = null; }
    clearTimeout(x.timer);
    toast('Export cancelled', 'info', 1200);
    if (P.sheet === 'export') renderExport();
  }

  // =========================================================================================
  // Input
  // =========================================================================================
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button, [data-open], [data-demo], a') : null;
    if (!t || !P.el.contains(t) || t.disabled) return;
    var act = t.getAttribute('data-act'), s = P.song;
    if (t.hasAttribute('data-view')) { setView(t.getAttribute('data-view')); return; }
    if (t.hasAttribute('data-mode')) { P.mode = +t.getAttribute('data-mode'); savePrefs(); if (P.playing) play(false); else syncTransport(); return; }
    if (t.hasAttribute('data-ord')) { P.cur.o = +t.getAttribute('data-ord'); onOrderChanged(); setReadoutIdle(); return; }
    if (t.hasAttribute('data-page')) { P.page = +t.getAttribute('data-page'); var g = P.grid; if (!chVisible(P.cur.c)) P.cur.c = P.page * g.nvis; layout(); renderPager(); requestDraw(); return; }
    if (t.hasAttribute('data-op')) { op(t.getAttribute('data-op')); return; }
    if (t.hasAttribute('data-isel')) { P.insSel = +t.getAttribute('data-isel'); renderIns(); return; }
    if (t.hasAttribute('data-ipick')) {
      var ip = +t.getAttribute('data-ipick');
      if (P.sheet === 'inst') { var cc = P.cur.c, rr = P.cur.r; editPat(function (p) { p.d[C.idx(cc, rr, 1)] = ip + 1; }); P.inst = ip; renderPatView(); P.cur.d = 0; advance(); }
      else { P.inst = ip; closeSheet(); renderPatView(); }
      savePrefs();
      return;
    }
    if (t.hasAttribute('data-vol')) { var vv = +t.getAttribute('data-vol'), c2 = P.cur.c, r2 = P.cur.r; editPat(function (p) { p.d[C.idx(c2, r2, 2)] = vv; }); P.cur.d = 0; advance(); return; }
    if (t.hasAttribute('data-fx')) { enterFx(t.getAttribute('data-fx')); renderSheet(); return; }
    if (t.hasAttribute('data-hexd')) { if (P.cur.d === 0) P.cur.d = 1; enterDigit(+t.getAttribute('data-hexd')); renderSheet(); return; }
    if (t.hasAttribute('data-pch')) { P.prevCh = +t.getAttribute('data-pch'); renderIns(); return; }
    if (t.hasAttribute('data-duty0')) { var dv = +t.getAttribute('data-duty0'); editInst(P.insSel, function (ins) { ins.duty0 = dv; }); renderIns(); return; }
    if (t.hasAttribute('data-hex')) { P.hex = t.getAttribute('data-hex') === '1'; P.cur.d = 0; savePrefs(); renderAll(); return; }
    if (t.hasAttribute('data-xmode')) { P.exp.mode = t.getAttribute('data-xmode'); renderExport(); return; }
    if (t.hasAttribute('data-osel')) { P.cur.o = +t.getAttribute('data-osel'); renderSongView(); return; }
    if (t.hasAttribute('data-open')) { openSong(t.getAttribute('data-open')); return; }
    if (t.hasAttribute('data-demo')) {
      var did = t.getAttribute('data-demo'), d = DM && DM.list.filter(function (x) { return x.id === did; })[0];
      if (d) { addSong(d.build(C), 'Opened a copy of “' + d.name + '”'); setView('pat'); }
      return;
    }
    switch (act) {
      case 'play': togglePlay(false); break;
      case 'stop': stop(); break;
      case 'follow': P.follow = !P.follow; savePrefs(); renderPatView(); if (P.follow && P.playing) ensureVisible(true); break;
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'export': if (P.sheet === 'export') closeSheet(); else openSheet('export'); break;
      case 'ord-': if (P.cur.o > 0) { P.cur.o--; onOrderChanged(); setReadoutIdle(); } break;
      case 'ord+': if (P.cur.o < s.order.length - 1) { P.cur.o++; onOrderChanged(); setReadoutIdle(); } break;
      case 'oct-': P.oct = clamp(P.oct - 1, 0, 8); savePrefs(); renderPatView(); if (P.sheet === 'note') renderSheet(); break;
      case 'oct+': P.oct = clamp(P.oct + 1, 0, 8); savePrefs(); renderPatView(); if (P.sheet === 'note') renderSheet(); break;
      case 'step-': P.step = clamp(P.step - 1, 0, 16); savePrefs(); renderPatView(); if (P.sheet === 'note') renderSheet(); break;
      case 'step+': P.step = clamp(P.step + 1, 0, 16); savePrefs(); renderPatView(); if (P.sheet === 'note') renderSheet(); break;
      case 'instpick': openSheet('ipick'); break;
      case 'selmode': P.selMode = !P.selMode; if (!P.selMode) P.sel = null; if (P.selMode) closeSheet(); renderPatView(); break;
      case 'selx': P.selMode = false; clearSel(); renderPatView(); break;
      case 'keypad': if (P.sheet && P.sheet !== 'help' && P.sheet !== 'export') closeSheet(); else openSheet(['note', 'inst', 'vol', 'fx'][P.cur.f]); break;
      case 'help': if (P.sheet === 'help') closeSheet(); else openSheet('help'); break;
      case 'sheetx': closeSheet(); break;
      case 'up': moveV(-1); break;
      case 'down': moveV(1); break;
      case 'left': moveH(-1); break;
      case 'right': moveH(1); break;
      case 'noteoff': enterNote(C.OFF); break;
      case 'clr': clearField(false); break;
      case 'insrow': insertRow(false); break;
      case 'pullrow': pullRow(false); break;
      case 'mute': {
        var mc = +t.getAttribute('data-ch');
        P.userMask ^= 1 << mc; if (P.solo === mc) P.solo = -1;
        applyMask(); break;
      }
      case 'solo': { var sc2 = +t.getAttribute('data-ch'); P.solo = P.solo === sc2 ? -1 : sc2; applyMask(); break; }
      // instruments
      case 'iadd': editSong(function (so) { so.inst.push(C.preset('lead')); so.inst[so.inst.length - 1].name = 'Instrument ' + so.inst.length; }); P.insSel = s.inst.length - 1; renderIns(); break;
      case 'idup': { var di = P.insSel; editSong(function (so) { var cp = C.cloneInst(so.inst[di]); cp.name = (cp.name + ' copy').slice(0, 24); so.inst.splice(di + 1, 0, cp); remapInst(so, di + 2, 1); }); P.insSel = di + 1; renderIns(); break; }
      case 'idel': {
        var ix2 = P.insSel;
        editSong(function (so) { so.inst.splice(ix2, 1); remapInst(so, ix2 + 1, -1); });
        if (P.inst > ix2) P.inst--;
        P.insSel = clamp(ix2, 0, s.inst.length - 1); toast('Instrument deleted — Undo brings it back', 'info', 2000); renderIns(); break;
      }
      case 'iuse': P.inst = P.insSel; savePrefs(); renderIns(); break;
      case 'lshrink': editInst(P.insSel, function (ins) { var m = ins[t.getAttribute('data-lane')]; m.v.pop(); if (m.loop >= m.v.length) m.loop = -1; }); renderIns(); break;
      case 'lgrow': editInst(P.insSel, function (ins) { var key = t.getAttribute('data-lane'), m = ins[key], def = C.MACROS.filter(function (x) { return x.k === key; })[0]; m.v.push(m.v.length ? m.v[m.v.length - 1] : def.def); }); renderIns(); break;
      case 'lclear': editInst(P.insSel, function (ins) { ins[t.getAttribute('data-lane')] = { v: [], loop: -1 }; }); renderIns(); break;
      case 'wpreset': editInst(P.insSel, function (ins) { var w = t.getAttribute('data-w'); for (var i = 0; i < 32; i++) ins.wave[i] = w === 'tri' ? (i < 16 ? i : 31 - i) : w === 'saw' ? Math.floor(i / 2) : w === 'sine' ? Math.round(7.5 + 7.5 * Math.sin(i * Math.PI / 16)) : (i < 16 ? 15 : 0); }); renderIns(); break;
      case 'poct-': P.prevOct = clamp(P.prevOct - 1, 0, 8); renderIns(); break;
      case 'poct+': P.prevOct = clamp(P.prevOct + 1, 0, 8); renderIns(); break;
      // song
      case 'setloop': { var lo = +t.getAttribute('data-o'); editSong(function (so) { so.loop = lo; }); break; }
      case 'opat-': case 'opat+': {
        var oi = +t.getAttribute('data-o'), dir = act === 'opat+' ? 1 : -1;
        editSong(function (so) {
          var np = so.order[oi] + dir;
          if (np < 0) return;
          if (np >= so.pats.length) { if (so.pats.length >= C.MAX_PATS) return; so.pats.push(C.emptyPattern(so.pats[so.order[oi]].len)); }
          so.order[oi] = np;
        });
        break;
      }
      case 'oadd': orderOp('add'); break;
      case 'orep': orderOp('rep'); break;
      case 'oclone': orderOp('clone'); break;
      case 'oup': orderOp('up'); break;
      case 'odn': orderOp('dn'); break;
      case 'odel': orderOp('del'); break;
      case 'oclean': orderOp('clean'); break;
      // library
      case 'snew': flush(); addSong(C.newSong('Untitled'), 'New song'); setView('pat'); break;
      case 'sdup': { flush(); var cp2 = C.cloneSong(P.song); cp2.name = (cp2.name + ' copy').slice(0, 48); addSong(cp2, 'Duplicated'); break; }
      case 'sdel': deleteSong(); break;
      case 'copycode': flush(); copyText(P.code || C.toCode(P.song)); break;
      case 'tonote': insertIntoNote(); break;
      case 'import': { var ta = q('[data-in="import"]'); if (ta && ta.value.trim()) importCode(ta.value); else toast('Paste a code first', 'info', 1200); break; }
      case 'fromnote': importFromNote(); break;
      // export
      case 'xgo': startExport(); break;
      case 'xcancel': cancelExport(); break;
      case 'xl-': P.exp.loops = clamp(P.exp.loops - 1, 2, 16); renderExport(); break;
      case 'xl+': P.exp.loops = clamp(P.exp.loops + 1, 2, 16); renderExport(); break;
    }
  }
  // Instrument numbers in the patterns after an insert (+1) or a delete (−1) at `at` (1-based).
  function remapInst(so, at, dir) {
    so.pats.forEach(function (p) {
      for (var c = 0; c < C.NCH; c++) for (var r = 0; r < C.MAX_ROWS; r++) {
        var k = C.idx(c, r, 1), v = p.d[k];
        if (!v) continue;
        if (dir > 0) { if (v >= at) p.d[k] = Math.min(C.MAX_INST, v + 1); }
        else if (v === at) p.d[k] = 0;
        else if (v > at) p.d[k] = v - 1;
      }
    });
  }
  function orderOp(kind) {
    var o = P.cur.o;
    editSong(function (so) {
      var pi = so.order[o];
      if (kind === 'add') { if (so.pats.length >= C.MAX_PATS || so.order.length >= C.MAX_ORDERS) return; so.pats.push(C.emptyPattern(64)); so.order.splice(o + 1, 0, so.pats.length - 1); P.cur.o = o + 1; }
      else if (kind === 'rep') { if (so.order.length >= C.MAX_ORDERS) return; so.order.splice(o + 1, 0, pi); P.cur.o = o + 1; }
      else if (kind === 'clone') { if (so.pats.length >= C.MAX_PATS || so.order.length >= C.MAX_ORDERS) return; so.pats.push(C.clonePattern(so.pats[pi])); so.order.splice(o + 1, 0, so.pats.length - 1); P.cur.o = o + 1; }
      else if (kind === 'up' && o > 0) { so.order.splice(o - 1, 0, so.order.splice(o, 1)[0]); if (so.loop === o) so.loop--; else if (so.loop === o - 1) so.loop++; P.cur.o = o - 1; }
      else if (kind === 'dn' && o < so.order.length - 1) { so.order.splice(o + 1, 0, so.order.splice(o, 1)[0]); if (so.loop === o) so.loop++; else if (so.loop === o + 1) so.loop--; P.cur.o = o + 1; }
      else if (kind === 'del' && so.order.length > 1) { so.order.splice(o, 1); if (so.loop > o || so.loop >= so.order.length) so.loop = Math.max(0, so.loop - 1); P.cur.o = Math.min(o, so.order.length - 1); }
      else if (kind === 'clean') {
        var map = [], keep = [];
        so.pats.forEach(function (p, i) { if (so.order.indexOf(i) >= 0) { map[i] = keep.length; keep.push(p); } });
        so.pats = keep; so.order = so.order.map(function (i) { return map[i]; });
      }
    });
  }
  function onInput(e) {
    var t = e.target;
    if (t.getAttribute('data-sin') === 'swing') { var sv = q('[data-ro="swing"]'); if (sv) sv.textContent = t.value + '%'; }
  }
  function onChange(e) {
    var t = e.target, key = t.getAttribute('data-in') || t.getAttribute('data-sin'), ikey = t.getAttribute('data-iin');
    if (key === 'bpm' || key === 'tpr' || key === 'swing' || key === 'name') {
      var v = key === 'name' ? t.value.trim().slice(0, 48) || 'Untitled' : Math.round(+t.value);
      var lim = { bpm: [32, 255], tpr: [1, 31], swing: [0, 50] }[key];
      if (lim) { if (!isFinite(v)) v = P.song[key]; v = clamp(v, lim[0], lim[1]); t.value = v; }
      if (P.song[key] !== v) { editSong(function (so) { so[key] = v; }); postMeta(); }
      renderTop();
      return;
    }
    if (key === 'len') {
      var n = clamp(Math.round(+t.value) || curPat().len, 1, 64);
      t.value = n;
      editPat(function (p) { p.len = n; });
      P.cur.r = clamp(P.cur.r, 0, n - 1);
      layout(); requestDraw();
      return;
    }
    if (ikey) {
      var i = P.insSel;
      if (ikey === 'preset') { if (t.value) { var pr = C.preset(t.value); editInst(i, function (ins) { for (var k in pr) ins[k] = pr[k]; }); toast('Loaded preset “' + C.preset(t.value).name + '”', 'success', 1200); renderIns(); } return; }
      editInst(i, function (ins) {
        var val = Math.round(+t.value);
        if (ikey === 'name') ins.name = t.value.trim().slice(0, 24) || 'Instrument';
        else if (ikey === 'rel') ins.rel = clamp(val || 0, 0, 64);
        else if (ikey === 'glide') ins.glide = clamp(val || 0, 0, 255);
        else if (ikey === 'vspd') ins.vib.spd = clamp(val || 0, 0, 15);
        else if (ikey === 'vdep') ins.vib.dep = clamp(val || 0, 0, 15);
        else if (ikey === 'vdly') ins.vib.dly = clamp(val || 0, 0, 255);
      });
      if (ikey === 'name') { var row = q('[data-isel="' + i + '"] span'); if (row) row.textContent = P.song.inst[i].name; }
      else renderIns();
    }
  }
  function inText(t) {
    if (!t || !t.tagName) return false;
    if (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true;
    return t.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(t.type);
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var k = e.key, code = e.code, mod = e.ctrlKey || e.metaKey, t = e.target;
    if (!P.el.contains(t)) return;
    if (inText(t)) {
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); t.blur(); }
      else if (k === 'Enter' && t.tagName === 'INPUT') { t.blur(); }
      return;
    }
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (closeSheet()) return;
      if (P.selMode) { P.selMode = false; P.sel = null; renderPatView(); return; }
      if (clearSel()) return;
      close();
      return;
    }
    if (mod && !e.altKey && (k === 'z' || k === 'Z')) { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && !e.altKey && (k === 'y' || k === 'Y')) { e.preventDefault(); e.stopPropagation(); redo(); return; }
    if (k === ' ' && !mod) {
      e.preventDefault(); e.stopPropagation();
      if (t && t !== document.body && t.blur && t.tagName === 'BUTTON') t.blur();
      if (!e.repeat) togglePlay(e.shiftKey);
      return;
    }
    if (P.view === 'pat') { if (gridKey(e)) { e.preventDefault(); e.stopPropagation(); } }
    else if (P.view === 'ins' && !mod && !e.altKey && PIANO[code] != null) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) previewOn(P.prevCh, (P.prevOct + 1) * 12 + PIANO[code], P.insSel, 'k' + code);
    }
  }
  function onKeyUp(e) {
    if (!P) return;
    if (PIANO[e.code] != null) previewOff('k' + e.code);
  }
  function gridKey(e) {
    var k = e.key, code = e.code, mod = e.ctrlKey || e.metaKey, sh = e.shiftKey, f = P.cur.f;
    if (mod && !e.altKey) {
      var lk = k.length === 1 ? k.toLowerCase() : k;
      if (lk === 'c') { op('copy'); return true; }
      if (lk === 'x') { op('cut'); return true; }
      if (lk === 'v') { op(sh ? 'mix' : 'paste'); return true; }
      if (lk === 'a') { selectAll(); return true; }
      if (lk === 'i') { op('interp'); return true; }
      if (lk === 'e') { op('fill'); return true; }
      if (k === 'ArrowUp') { op(sh ? 'up12' : 'up1'); return true; }
      if (k === 'ArrowDown') { op(sh ? 'dn12' : 'dn1'); return true; }
      if (k === 'ArrowLeft') { if (P.cur.o > 0) { P.cur.o--; onOrderChanged(); setReadoutIdle(); } return true; }
      if (k === 'ArrowRight') { if (P.cur.o < P.song.order.length - 1) { P.cur.o++; onOrderChanged(); setReadoutIdle(); } return true; }
      return false;
    }
    if (e.altKey) return false;
    switch (k) {
      case 'ArrowUp': if (sh) extendSel(0, -1); else { clearSel(); moveV(-1); } return true;
      case 'ArrowDown': if (sh) extendSel(0, 1); else { clearSel(); moveV(1); } return true;
      case 'ArrowLeft': if (sh) extendSel(-1, 0); else { clearSel(); moveH(-1); } return true;
      case 'ArrowRight': if (sh) extendSel(1, 0); else { clearSel(); moveH(1); } return true;
      case 'PageUp': if (sh) extendSel(0, -16); else moveV(-16); return true;
      case 'PageDown': if (sh) extendSel(0, 16); else moveV(16); return true;
      case 'Home': if (sh) extendSel(0, -P.cur.r); else { P.cur.r = 0; cursorMoved(); } return true;
      case 'End': if (sh) extendSel(0, curPat().len - 1 - P.cur.r); else { P.cur.r = curPat().len - 1; cursorMoved(); } return true;
      case 'Tab': setChannel(P.cur.c + (sh ? -1 : 1)); P.cur.f = 0; P.cur.d = 0; cursorMoved(); return true;
      case 'Delete': if (P.sel) op('clear'); else clearField(sh); return true;
      case 'Insert': insertRow(sh); return true;
      case 'Backspace': if (P.sel) op('clear'); else pullRow(sh); return true;
      case 'Enter': openSheet(['note', 'inst', 'vol', 'fx'][f]); return true;
      case '[': P.oct = clamp(P.oct - 1, 0, 8); savePrefs(); renderPatView(); toast('Octave ' + P.oct, 'info', 700); return true;
      case ']': P.oct = clamp(P.oct + 1, 0, 8); savePrefs(); renderPatView(); toast('Octave ' + P.oct, 'info', 700); return true;
      case '{': P.inst = clamp(P.inst - 1, 0, Math.max(0, P.song.inst.length - 1)); savePrefs(); renderPatView(); return true;
      case '}': P.inst = clamp(P.inst + 1, 0, Math.max(0, P.song.inst.length - 1)); savePrefs(); renderPatView(); return true;
      case '-': if (code === 'Minus') { P.step = clamp(P.step - 1, 0, 16); savePrefs(); renderPatView(); return true; } break;
      case '=': P.step = clamp(P.step + 1, 0, 16); savePrefs(); renderPatView(); return true;
      case '?': openSheet('help'); return true;
    }
    if (code === 'NumpadAdd') { P.oct = clamp(P.oct + 1, 0, 8); renderPatView(); return true; }
    if (code === 'NumpadSubtract') { P.oct = clamp(P.oct - 1, 0, 8); renderPatView(); return true; }
    if (k.length !== 1) return false;
    if (f === 0) {
      if (code === 'Digit1' || code === 'Backquote') { if (!e.repeat) enterNote(C.OFF); return true; }
      if (PIANO[code] != null) {
        if (e.repeat) return true;
        var n = (P.oct + 1) * 12 + PIANO[code];
        if (n >= C.NOTE_LO && n <= C.NOTE_HI) {
          var c = P.cur.c;
          enterNote(n, true);
          if (!P.playing) previewOn(c, n, P.inst, 'k' + code);
        }
        return true;
      }
      if (k === '.') { clearField(false); return true; }
      return false;
    }
    if (f === 3 && P.cur.d === 0) {
      var L = k.toUpperCase();
      if (C.FX_INDEX[L]) { enterFx(L); return true; }
      if (k === '.') { clearField(false); return true; }
      return false;
    }
    var hv = parseInt(k, 16);
    if (/^[0-9a-fA-F]$/.test(k) && !(P.hex === false && f !== 3 && hv > 9)) return enterDigit(hv);
    if (k === '.') { clearField(false); return true; }
    return false;
  }

  // ---- prefs ----
  function savePrefs() {
    if (!P) return;
    jset(K_PREFS, { cur: P.songId, oct: P.oct, step: P.step, follow: P.follow, hex: P.hex, view: P.view, inst: P.inst, mode: P.mode });
  }

  // =========================================================================================
  // Open / close
  // =========================================================================================
  function teardown() {
    if (!P) return;
    var st = P;
    flush();
    try { stop(); } catch (e) {}
    clearTimeout(st.saveT); clearTimeout(st.timT); clearTimeout(st.annT);
    if (st.exp) { if (st.exp.worker) { try { st.exp.worker.terminate(); } catch (e) {} } clearTimeout(st.exp.timer); }
    stopRaf(); if (st.dq) cancelAnimationFrame(st.dq);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', flush);
    if (st.ro) st.ro.disconnect();
    if (st.mo) st.mo.disconnect();
    st.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    if (A) {
      var a = A; A = null;
      try { if (a.kind === 'worklet') a.node.port.postMessage({ t: 'bye' }); a.node.disconnect(); } catch (e) {}
      try { a.ac.close(); } catch (e) {}
    }
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    teardown();
  }
  function onVis() {
    if (!P) return;
    if (document.hidden) { stopRaf(); flush(); }
    else { if (P.playing) startRaf(); requestDraw(); }
  }
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    if (document.getElementById(PANEL_ID)) { close(); return; }
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="ct-loading">Loading the tracker…</div>');
    el._onClose = teardown;
    loadCore().then(function () {
      if (!el.isConnected) return;
      return start(el);
    }).catch(function () {
      var body = el.querySelector('.cade-panel-body');
      if (body) body.innerHTML = '<div class="ct-loading">Couldn’t load the tracker. Check the connection and try again.</div>';
    });
  }
  function start(el) {
    var prefs = jget(K_PREFS) || {};
    var body = el.querySelector('.cade-panel-body');
    body.innerHTML = skeleton();
    var seg = document.createElement('div');
    seg.className = 'ct-vseg'; seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'View');
    seg.innerHTML = VIEWS.map(function (v) { return '<button type="button" role="tab" data-view="' + v[0] + '" aria-label="' + v[1] + '"><span class="ct-lg">' + v[1] + '</span><span class="ct-sm" aria-hidden="true">' + v[2] + '</span></button>'; }).join('');
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(seg, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    seg.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    P = {
      el: el, seg: seg, root: el.querySelector('.ct'), song: C.newSong('Untitled'), songId: null, index: readIndex(), dirty: false, saveT: 0, code: '',
      hist: new C.History(300), view: 'pat', cur: { o: 0, r: 0, c: 0, f: 0, d: 0 }, sel: null, selMode: false, clip: null,
      oct: clamp(prefs.oct == null ? 4 : prefs.oct | 0, 0, 8), step: clamp(prefs.step == null ? 1 : prefs.step | 0, 0, 16),
      follow: prefs.follow !== false, hex: prefs.hex !== false, mode: prefs.mode ? 1 : 0, inst: prefs.inst | 0, insSel: 0,
      prevCh: 0, prevOct: 4, playing: false, playGen: 0, evq: [], playShown: null, playStart: null, held: [], tapN: 0,
      page: 0, userMask: 15, solo: -1, mask: 15, levels: null, scope: null, scopeW: 0, scopeT: 0,
      sheet: null, sheetH: 0, exp: null, expN: 0, urls: [], timing: null, raf: 0, dq: 0, dpr: 1, colors: {},
      grid: {}, ui: {}, ptr: null, laneDrag: null
    };
    var u = P.ui;
    u.gwrap = q('.ct-gwrap'); u.scroll = q('.ct-scroll'); u.spacer = q('.ct-spacer'); u.chead = q('.ct-chead'); u.ords = q('.ct-ords');
    u.sheet = q('.ct-sheet'); u.live = q('.ct-live'); u.scopes = [];
    u.ro = { ord: q('[data-ro="ord"]'), row: q('[data-ro="row"]'), time: q('[data-ro="time"]'), pat: q('[data-ro="pat"]'), oct: q('[data-ro="oct"]'), step: q('[data-ro="step"]'), inst: q('[data-ro="inst"]'), iname: q('[data-ro="iname"]') };
    P.grid.canvas = q('.ct-canvas'); P.grid.ctx = P.grid.canvas.getContext('2d');
    readColors();
    // events
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    u.scroll.addEventListener('pointerdown', onGridDown);
    u.scroll.addEventListener('pointermove', onGridMove);
    u.scroll.addEventListener('pointerup', onGridUp);
    u.scroll.addEventListener('pointercancel', function () { P.ptr = null; });
    u.scroll.addEventListener('scroll', function () { requestDraw(); }, { passive: true });
    u.gwrap.addEventListener('focus', function () { P.root.classList.add('ct-gfocus'); });
    u.gwrap.addEventListener('blur', function () { P.root.classList.remove('ct-gfocus'); });
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('[data-semi]')) onKeyPress(e);
      else if (e.target.closest && e.target.closest('.ct-lcv')) onLaneDown(e);
    });
    el.addEventListener('pointermove', function (e) { if (P && P.laneDrag) onLaneMove(e); });
    el.addEventListener('pointerup', function (e) { if (!P) return; if (P.laneDrag) onLaneUp(e); if (P.held.length) previewOff('kb' + e.pointerId); });
    el.addEventListener('pointercancel', function (e) { if (P && P.laneDrag) onLaneUp(e); });
    el.addEventListener('touchend', function () { if (A && A.ac.state !== 'running' && (P.playing || P.held.length)) resume(); }, { passive: true });
    el.addEventListener('cade-panel-minimize', function () { stopRaf(); });
    el.addEventListener('cade-panel-restore', function () { relayout(); if (P.playing) startRaf(); });
    el.addEventListener('keydown', onKey);
    el.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    if (typeof ResizeObserver === 'function') {
      var rq = 0;
      P.ro = new ResizeObserver(function () { if (rq) return; rq = requestAnimationFrame(function () { rq = 0; if (!P) return; relayout(); if (P.view === 'ins') drawLanes(); }); });
      P.ro.observe(u.gwrap); P.ro.observe(P.root);
    }
    P.mo = new MutationObserver(function () { if (!P) return; readColors(); requestDraw(); renderChannelHeads(); if (P.view === 'ins') drawLanes(); });
    P.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (P) relayout(); });
    // sync
    if (Cade.syncedBlob && !blob) { try { blob = Cade.syncedBlob('chiptune', { onChange: function (d) { onRemote(d); } }); } catch (e) { blob = null; } }
    // the song to open: last one, else the first saved, else a demo copy
    var want = prefs.cur && indexEntry(prefs.cur) ? prefs.cur : P.index[0] && P.index[0].id;
    var go = want ? idbGet(K_SONG + want).then(function (code) {
      var got = typeof code === 'string' ? C.fromCode(code) : {};
      if (got.song) return { id: want, song: got.song };
      return null;
    }) : Promise.resolve(null);
    return go.then(function (got) {
      if (!P) return;
      if (got) { useSong(got.id, got.song); P.inst = clamp(prefs.inst | 0, 0, Math.max(0, P.song.inst.length - 1)); }
      else return loadDemos().then(function () {
        if (!P) return;
        addSong(DM.list[0].build(C));
        toast('Here’s a demo to start from — press Space or ▶ to hear it', 'info', 3200);
      });
    }).then(function () {
      if (!P) return;
      var v = ['pat', 'ins', 'song', 'lib'].indexOf(prefs.view) >= 0 ? prefs.view : 'pat';
      setView(v);
      renderAll();
    });
  }

  Cade.registerWidget({
    name: NAME,
    description: '4-channel chiptune tracker — pulse, wave and noise, drawn instrument macros, effects, demos and WAV export',
    icon: '🎛️',
    tags: 'music,chiptune,tracker,chip,8-bit,8bit,retro,synth,sequencer,pattern,compose,song,pulse,square,triangle,noise,arpeggio,wav,export,demo,game music',
    open: open,
    close: close
  });
})();
