/* Music Player — the site's playlists (./playlists/) inside Cade.txt.
 *
 * The same player as music.html (Term Player): playlists, a track list,
 * play / pause, previous / next, shuffle, repeat (all / one), volume and mute,
 * a seek bar, a live spectrum visualizer, lock-screen and headset controls
 * through the Media Session, and keys while the panel has focus:
 * Space play · ←/→ previous / next · ↑/↓ volume · R repeat · S shuffle · M mute.
 *
 * Offline: tracks are kept in their own Cache Storage bucket, 'cade-music-v1'.
 * A track is saved there after it starts playing (unless the device asks to
 * save data), and "Save offline" saves a whole playlist. sw.js answers
 * ./playlists/ requests from that bucket, byte ranges included, so a saved
 * track plays with no network here and in music.html alike; nothing is stored
 * twice.
 *
 * Minimize (–) parks the panel in the footer and keeps playing; closing it
 * stops and frees everything. The <audio> element is never put in the panel,
 * so popping the panel out into its own window doesn't interrupt the music.
 *
 * Storage: Cade.store 'cade-music' (this device): playlist, track, position,
 * volume, mute, repeat, shuffle.
 *
 * The Model below is DOM-free and unit-tested: node txt/widgets/music/music.test.js
 */
(function () {
  'use strict';

  // =========================================================================
  // Model — playlists, names, time format, play order. No DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    function seq(prefix, n) { var a = []; for (var i = 1; i <= n; i++) a.push(prefix + i + '.mp3'); return a; }
    // Same lists as music.html. Files live in ./playlists/ at the site root.
    var PLAYLISTS = [
      { id: 'coding', name: 'Coding', icon: '⌨', tracks: seq('coding_', 13) },
      { id: 'phoenix', name: 'Phoenix', icon: '🔥', tracks: seq('phoenix_', 3) },
      // the Keepers of Forgotten Things' themes (tools/keepers-music/render.js)
      { id: 'keepers', name: 'Keepers', icon: '🗝', album: 'The Keepers of Forgotten Things', tracks: [
        'keepers/Forgotten_Things.mp3', 'keepers/Market_Day.mp3', 'keepers/The_Long_Road.mp3', 'keepers/Lamplight.mp3',
        'keepers/Footprints.mp3', 'keepers/Old_Photographs.mp3', 'keepers/After_Hours.mp3', 'keepers/Cold_City.mp3',
        'keepers/Dead_Drop.mp3', 'keepers/Night_Train.mp3', 'keepers/Sleeper_Car.mp3', 'keepers/Something_Is_Wrong.mp3',
        'keepers/Every_Piece_in_Place.mp3', 'keepers/Goodnight.mp3'
      ] }
    ];
    var REPEAT = ['off', 'all', 'one'];

    function playlist(id) {
      for (var i = 0; i < PLAYLISTS.length; i++) if (PLAYLISTS[i].id === id) return PLAYLISTS[i];
      return null;
    }
    // "keepers/Market_Day.mp3" → "Market Day", "coding_3.mp3" → "coding 3"
    function trackName(f) { return String(f).split('/').pop().replace(/\.mp3$/i, '').replace(/_/g, ' '); }
    function fmt(s) {
      if (!s || !isFinite(s) || s < 0) return '0:00';
      var m = Math.floor(s / 60), sec = Math.floor(s % 60);
      return m + ':' + (sec < 10 ? '0' : '') + sec;
    }
    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function identity(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
    // A shuffled play order of 0…n-1 that starts with `first` (when given), so
    // turning shuffle on never jumps away from the track that is playing.
    function shuffled(n, first, rand) {
      rand = rand || Math.random;
      var a = identity(n);
      for (var i = n - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
      if (first != null && first >= 0 && first < n) { a.splice(a.indexOf(first), 1); a.unshift(first); }
      return a;
    }
    // The track after `idx` in `order` (dir +1) or before it (dir -1), wrapping.
    function step(order, idx, dir) {
      var n = order.length;
      if (!n) return -1;
      var pos = order.indexOf(idx);
      if (pos < 0) return order[0];
      return order[((pos + dir) % n + n) % n];
    }
    // What to do when a track ends: 'again' (repeat one), the next track's
    // index, or -1 (the end of the list with repeat off: stop).
    function afterEnd(order, idx, repeat) {
      if (repeat === 'one') return 'again';
      var pos = order.indexOf(idx);
      if (repeat === 'all' || (pos >= 0 && pos < order.length - 1)) return step(order, idx, 1);
      return -1;
    }
    function nextRepeat(r) { return REPEAT[(REPEAT.indexOf(r) + 1) % REPEAT.length]; }
    // The saved state, cleaned: a stale or hand-edited copy never breaks the panel.
    function normState(o) {
      o = o && typeof o === 'object' ? o : {};
      var pl = playlist(o.pl) ? o.pl : null;
      var n = pl ? playlist(pl).tracks.length : 0;
      var idx = Math.floor(+o.idx);
      var vol = +o.vol, t = +o.t;
      return {
        pl: pl,
        idx: pl && isFinite(idx) && idx >= 0 && idx < n ? idx : 0,
        t: isFinite(t) && t > 0 ? Math.round(t) : 0,
        vol: isFinite(vol) ? clamp(Math.round(vol * 100) / 100, 0, 1) : 0.8,
        muted: o.muted === true,
        repeat: REPEAT.indexOf(o.repeat) >= 0 ? o.repeat : 'off',
        shuffle: o.shuffle === true
      };
    }
    // Parse an HTTP Range header against a body of `size` bytes:
    // { start, end } (inclusive), null (no usable range: send it all) or
    // false (unsatisfiable: 416). Mirrors what sw.js does for saved tracks.
    function parseRange(h, size) {
      var m = /^bytes=(\d*)-(\d*)$/.exec(String(h || '').trim());
      if (!m || (m[1] === '' && m[2] === '')) return null;
      var start, end;
      if (m[1] === '') { start = Math.max(0, size - (+m[2])); end = size - 1; }
      else { start = +m[1]; end = m[2] === '' ? size - 1 : Math.min(+m[2], size - 1); }
      if (start >= size || start > end) return false;
      return { start: start, end: end };
    }

    return {
      PLAYLISTS: PLAYLISTS, REPEAT: REPEAT, playlist: playlist, trackName: trackName, fmt: fmt, clamp: clamp,
      identity: identity, shuffled: shuffled, step: step, afterEnd: afterEnd, nextRepeat: nextRepeat,
      normState: normState, parseRange: parseRange
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The panel
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('music.css');

  var PANEL_ID = 'music-panel', TITLE = '🎵 Music Player', CHIP_ICON = '🎵';
  var K_STATE = 'cade-music', CACHE = 'cade-music-v1';
  var AC = window.AudioContext || window.webkitAudioContext;
  var NAV = window.navigator || {};
  var HAS_CACHE = typeof window.caches !== 'undefined' && !!window.caches;

  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    play: svg('<path d="M8 5v14l11-7z" fill="currentColor"/>'),
    pause: svg('<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" fill="currentColor"/>'),
    prev: svg('<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" fill="currentColor"/>'),
    next: svg('<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" fill="currentColor"/>'),
    shuffle: svg('<path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z" fill="currentColor"/>'),
    repeat: svg('<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" fill="currentColor"/>'),
    repeatOne: svg('<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" fill="currentColor"/><text x="12" y="15.5" text-anchor="middle" font-size="7" font-weight="bold" fill="currentColor" font-family="sans-serif">1</text>'),
    volHigh: svg('<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" fill="currentColor"/>'),
    volLow: svg('<path d="M7 9v6h4l5 5V4l-5 5H7z" fill="currentColor"/><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" fill="currentColor"/>'),
    volMute: svg('<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" fill="currentColor"/>'),
    save: svg('<path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
    saved: svg('<path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>')
  };

  var P = null;   // the open panel's state

  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };
  function noop() {}
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function loadJSON(k) { try { var s = Cade.store.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function saveJSON(k, o) { try { Cade.store.set(k, JSON.stringify(o)); } catch (e) {} }
  function q(sel) { return P ? P.root.querySelector(sel) : null; }
  function online() { return NAV.onLine !== false; }
  function saveData() { try { return !!(NAV.connection && NAV.connection.saveData); } catch (e) { return false; } }
  // The site root: txt.html sits there, so the page's own base URL points at it.
  function trackURL(f) { return new URL('playlists/' + f, document.baseURI).href; }

  function curList() { return P && P.pl ? Model.playlist(P.pl) : null; }
  function curFile() { var L = curList(); return L ? L.tracks[P.idx] : null; }
  function curName() { var f = curFile(); return f ? Model.trackName(f) : 'No track loaded'; }

  // ---- saving state ----
  function stateObj() {
    var a = P && P.audio;
    return {
      pl: P.pl, idx: P.idx, vol: P.vol, muted: P.muted, repeat: P.repeat, shuffle: P.shuffle,
      t: a && isFinite(a.currentTime) ? Math.round(a.currentTime) : 0
    };
  }
  function saveNow() { if (P) { clearTimeout(P.saveT); P.saveT = 0; saveJSON(K_STATE, stateObj()); } }
  function saveSoon() { if (P && !P.saveT) P.saveT = setTimeout(saveNow, 600); }

  // ---- offline copies (Cache Storage 'cade-music-v1') ----
  function openCache() { return HAS_CACHE ? window.caches.open(CACHE) : Promise.reject(new Error('no cache')); }
  function loadSaved() {
    if (!HAS_CACHE) return Promise.resolve();
    return openCache().then(function (c) { return c.keys(); }).then(function (reqs) {
      if (!P) return;
      var base = trackURL('');
      P.saved = {};
      reqs.forEach(function (r) {
        if (r.url.indexOf(base) === 0) P.saved[decodeURIComponent(r.url.slice(base.length))] = true;
      });
      P.savedReady = true;
      renderList(); renderSaveBtn();
      if (P.playing) autoSave(curFile());
    }, noop);
  }
  function saveTrack(f) {
    var url = trackURL(f);
    return fetch(url).then(function (r) {
      if (!r.ok || r.status !== 200) throw new Error('HTTP ' + r.status);
      return openCache().then(function (c) { return c.put(url, r); });
    }).then(function () { if (P) P.saved[f] = true; });
  }
  // Save the track that is playing, in the background, once.
  function autoSave(f) {
    if (!P || !HAS_CACHE || !P.savedReady || !f || P.saved[f] || P.pending[f] || saveData() || !online()) return;
    P.pending[f] = true;
    saveTrack(f).then(function () {
      if (!P) return;
      delete P.pending[f];
      markRow(f); renderSaveBtn();
    }, function () { if (P) delete P.pending[f]; });
  }
  function savedCount(L) { var n = 0; L.tracks.forEach(function (f) { if (P.saved[f]) n++; }); return n; }
  function savePlaylist() {
    var L = curList();
    if (!L || !HAS_CACHE || P.bulk) return;
    var todo = L.tracks.filter(function (f) { return !P.saved[f]; });
    if (!todo.length) { forgetPlaylist(L); return; }
    if (!online()) { toast('You’re offline', 'error'); return; }
    var bulk = P.bulk = { pl: L.id, done: 0, total: todo.length, failed: 0 };
    renderSaveBtn();
    var i = 0;
    (function nextOne() {
      if (!P || P.bulk !== bulk) return;
      if (i >= todo.length) {
        P.bulk = null;
        renderSaveBtn(); renderList();
        if (bulk.failed) toast(bulk.failed + ' track' + (bulk.failed === 1 ? '' : 's') + ' couldn’t be saved', 'error', 2600);
        else toast(L.name + ' saved for offline', 'success');
        return;
      }
      var f = todo[i++];
      P.pending[f] = true;
      saveTrack(f).then(null, function () { bulk.failed++; }).then(function () {
        if (!P) return;
        delete P.pending[f];
        bulk.done++;
        markRow(f); renderSaveBtn();
        nextOne();
      });
    })();
  }
  function forgetPlaylist(L) {
    var D = window.CadeDialog;
    var ask = D && D.confirm
      ? D.confirm({ title: 'Remove offline copies?', message: 'The ' + L.tracks.length + ' tracks in ' + L.name + ' will stream again instead of playing from this device.', okLabel: 'Remove', danger: true })
      : Promise.resolve(true);
    ask.then(function (yes) {
      if (!yes || !P) return;
      openCache().then(function (c) {
        return Promise.all(L.tracks.map(function (f) { return c.delete(trackURL(f)); }));
      }).then(function () {
        if (!P) return;
        L.tracks.forEach(function (f) { delete P.saved[f]; });
        renderList(); renderSaveBtn();
      }, noop);
    });
  }

  // ---- the analyser (visualizer), made on the first Play (a user gesture) ----
  function initGraph() {
    if (P.A || !AC) return;
    try {
      var ctx = new AC();
      var an = ctx.createAnalyser();
      an.fftSize = 256;
      an.smoothingTimeConstant = 0.75;
      var src = ctx.createMediaElementSource(P.audio);
      src.connect(an); an.connect(ctx.destination);
      P.A = { ctx: ctx, an: an, src: src, data: new Uint8Array(an.frequencyBinCount) };
    } catch (e) { P.A = null; }
  }
  function playbackSession() {
    try { if (NAV.audioSession && NAV.audioSession.type !== 'playback') NAV.audioSession.type = 'playback'; } catch (e) {}
  }

  // ---- transport ----
  function load(idx, autoplay) {
    var L = curList();
    if (!L) return;
    P.idx = Model.clamp(idx, 0, L.tracks.length - 1);
    P.err = '';
    P.resumeAt = 0;
    var f = curFile();
    P.audio.src = trackURL(f);
    P.audio.load();
    P.dur = 0;
    if (autoplay) play(); else { P.playing = false; afterState(); }
    renderTime(); renderActive(true);
    saveSoon();
  }
  function play() {
    if (!P) return;
    if (!curList()) { selectPlaylist(Model.PLAYLISTS[0].id, true); return; }
    playbackSession();
    initGraph();
    if (P.A && P.A.ctx.state !== 'running') { try { var r = P.A.ctx.resume(); if (r && r.catch) r.catch(noop); } catch (e) {} }
    P.err = '';
    P.playing = true;
    var pr;
    try { pr = P.audio.play(); } catch (e) { pr = Promise.reject(e); }
    if (pr && pr.then) {
      var a = P.audio;
      pr.then(null, function (e) {
        if (!P || P.audio !== a || (e && e.name === 'AbortError')) return;   // a newer load took over
        P.playing = false;
        P.err = failText();
        afterState();
      });
    }
    afterState();
    startViz();
  }
  function pause() {
    if (!P) return;
    P.playing = false;
    try { P.audio.pause(); } catch (e) {}
    afterState();
    saveNow();
  }
  function togglePlay() { if (P.playing) pause(); else play(); haptic(8); }
  function next() {
    var L = curList();
    if (!L) return;
    load(Model.step(P.order, P.idx, 1), true);
  }
  function prev() {
    var L = curList();
    if (!L) return;
    if (P.audio.currentTime > 3) { P.audio.currentTime = 0; renderTime(); return; }
    load(Model.step(P.order, P.idx, -1), true);
  }
  function failText() {
    var f = curFile();
    return !online() && f && !P.saved[f] ? 'not saved offline' : 'can’t play';
  }
  function selectPlaylist(id, autoplay) {
    var L = Model.playlist(id);
    if (!L) return;
    P.pl = id;
    P.order = P.shuffle ? Model.shuffled(L.tracks.length) : Model.identity(L.tracks.length);
    renderPlaylists(); renderList(); renderSaveBtn();
    load(P.order[0], autoplay);
  }

  // ---- repeat / shuffle / volume ----
  function cycleRepeat() { P.repeat = Model.nextRepeat(P.repeat); renderModes(); renderNow(); saveSoon(); }
  function toggleShuffle() {
    var L = curList();
    P.shuffle = !P.shuffle;
    if (L) P.order = P.shuffle ? Model.shuffled(L.tracks.length, P.idx) : Model.identity(L.tracks.length);
    renderModes(); renderNow(); renderList();
    saveSoon();
  }
  function setVol(v) {
    P.vol = Model.clamp(Math.round(v * 100) / 100, 0, 1);
    if (P.vol > 0) P.muted = false;
    applyVol(); renderVol(); saveSoon();
  }
  function toggleMute() { P.muted = !P.muted; applyVol(); renderVol(); saveSoon(); }
  function applyVol() { P.audio.volume = P.muted ? 0 : P.vol; P.audio.muted = P.muted; }

  // ---- audio element events ----
  function bindAudio(a) {
    a.addEventListener('loadedmetadata', function () {
      if (!P || P.audio !== a) return;
      P.dur = a.duration;
      if (P.resumeAt && P.resumeAt < a.duration - 1) { try { a.currentTime = P.resumeAt; } catch (e) {} }
      P.resumeAt = 0;
      renderTime(); mediaPos();
    });
    a.addEventListener('timeupdate', function () {
      if (!P || P.audio !== a) return;
      renderTime();
      var s = Math.floor(a.currentTime);
      if (P.playing && s !== P.lastSec) { P.lastSec = s; if (s % 5 === 0) saveSoon(); }
    });
    a.addEventListener('playing', function () {
      if (!P || P.audio !== a) return;
      autoSave(curFile());
      if (!P.playing) { P.playing = true; afterState(); startViz(); }
    });
    // Paused or played from outside the panel: the lock screen, a headset, another app.
    a.addEventListener('pause', function () { if (P && P.audio === a && P.playing && !a.ended) { P.playing = false; afterState(); saveNow(); } });
    a.addEventListener('play', function () { if (P && P.audio === a && !P.playing) { P.playing = true; afterState(); startViz(); } });
    a.addEventListener('ended', function () {
      if (!P || P.audio !== a) return;
      var nx = Model.afterEnd(P.order, P.idx, P.repeat);
      if (nx === 'again') { a.currentTime = 0; play(); }
      else if (nx >= 0) load(nx, true);
      else { P.playing = false; a.currentTime = 0; afterState(); saveNow(); }
    });
    a.addEventListener('error', function () {
      if (!P || P.audio !== a || !a.getAttribute('src')) return;
      P.playing = false;
      P.err = failText();
      afterState();
    });
  }

  // ---- lock screen and headset controls ----
  var MS_ACTS = ['play', 'pause', 'stop', 'nexttrack', 'previoustrack', 'seekto', 'seekforward', 'seekbackward'];
  function mediaSession(off) {
    var ms = NAV.mediaSession;
    if (!ms) return;
    try {
      if (off) {
        MS_ACTS.forEach(function (x) { try { ms.setActionHandler(x, null); } catch (e) {} });
        ms.metadata = null; ms.playbackState = 'none';
        return;
      }
      var L = curList();
      if (!L) return;
      if (typeof window.MediaMetadata === 'function') {
        ms.metadata = new window.MediaMetadata({ title: curName(), artist: L.name, album: L.album || L.name });
      }
      var a = P.audio;
      var h = {
        play: function () { if (P && !P.playing) play(); },
        pause: function () { if (P && P.playing) pause(); },
        stop: function () { if (P && P.playing) pause(); },
        nexttrack: function () { if (P) next(); },
        previoustrack: function () { if (P) prev(); },
        seekto: function (d) { if (P && a.duration && d && isFinite(d.seekTime)) { a.currentTime = Model.clamp(d.seekTime, 0, a.duration); mediaPos(); } },
        seekforward: function (d) { if (P && a.duration) { a.currentTime = Math.min(a.duration, a.currentTime + ((d && d.seekOffset) || 10)); mediaPos(); } },
        seekbackward: function (d) { if (P && a.duration) { a.currentTime = Math.max(0, a.currentTime - ((d && d.seekOffset) || 10)); mediaPos(); } }
      };
      MS_ACTS.forEach(function (x) { try { ms.setActionHandler(x, h[x]); } catch (e) {} });
      ms.playbackState = P.playing ? 'playing' : 'paused';
    } catch (e) {}
  }
  function mediaPos() {
    var ms = NAV.mediaSession, a = P && P.audio;
    if (!ms || !a || !ms.setPositionState || !a.duration || !isFinite(a.duration)) return;
    try { ms.setPositionState({ duration: a.duration, position: Math.min(a.currentTime, a.duration), playbackRate: a.playbackRate || 1 }); } catch (e) {}
  }
  function afterState() { renderPlay(); renderNow(); renderActive(false); mediaSession(); mediaPos(); renderChip(); }

  // ---- visualizer ----
  function win() { return (P && P.el.ownerDocument && P.el.ownerDocument.defaultView) || window; }
  function vizColors() {
    var cs = win().getComputedStyle(P.root);
    var acc = (cs.getPropertyValue('--accent') || '').trim() || '#0ea5e9';
    var mut = (cs.getPropertyValue('--text-faint') || '').trim() || '#a8a29e';
    return { acc: acc, mut: mut };
  }
  function startViz() {
    if (!P || P.raf) return;
    P.col = vizColors();
    var w = win();
    var frame = function () {
      if (!P) return;
      P.raf = 0;
      var hidden = (Cade.isMinimized && Cade.isMinimized(P.el)) || P.el.ownerDocument.hidden;
      drawViz();
      if (P.playing && !hidden) P.raf = w.requestAnimationFrame(frame);
    };
    P.raf = w.requestAnimationFrame(frame);
  }
  function stopViz() { if (P && P.raf) { try { win().cancelAnimationFrame(P.raf); } catch (e) {} P.raf = 0; } }
  function drawViz() {
    var c = P.canvas, g = c.getContext('2d');
    var dpr = win().devicePixelRatio || 1;
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    var col = P.col || (P.col = vizColors());
    if (!P.A || !P.playing) {                       // idle: a still, soft wave
      g.beginPath();
      for (var x = 0; x <= w; x += 2) {
        var y = h / 2 + Math.sin(x * 0.02 + 1) * 4 + Math.sin(x * 0.01 - 0.5) * 3;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokeStyle = col.mut; g.globalAlpha = 0.6; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1;
      return;
    }
    var an = P.A.an, data = P.A.data;
    an.getByteFrequencyData(data);
    var bars = Math.min(data.length, Math.max(8, Math.floor(w / 4)));
    var bw = w / bars;
    g.fillStyle = col.acc;
    for (var i = 0; i < bars; i++) {
      var v = data[i] / 255, bh = Math.max(1, v * h * 0.92);
      g.globalAlpha = 0.35 + v * 0.65;
      g.fillRect(i * bw + 0.5, h - bh, Math.max(1, bw - 1.5), bh);
    }
    g.globalAlpha = 1;
  }

  // ---- render ----
  function skeleton() {
    return '<div class="mus">' +
      '<div class="mus-top">' +
        '<div class="mus-now">' +
          '<div class="mus-name"></div>' +
          '<div class="mus-sub"><span class="mus-pl"></span><span class="mus-st"></span></div>' +
        '</div>' +
        '<div class="mus-seek">' +
          '<span class="mus-t0">0:00</span>' +
          '<input type="range" class="mus-pos" min="0" max="1000" step="1" value="0" aria-label="Seek">' +
          '<span class="mus-t1">0:00</span>' +
        '</div>' +
        '<div class="mus-ctl">' +
          '<button type="button" class="mus-b" data-act="shuffle" title="Shuffle (S)" aria-label="Shuffle">' + I.shuffle + '</button>' +
          '<button type="button" class="mus-b" data-act="prev" title="Previous (←)" aria-label="Previous">' + I.prev + '</button>' +
          '<button type="button" class="mus-b mus-play" data-act="play" title="Play / pause (Space)" aria-label="Play">' + I.play + '</button>' +
          '<button type="button" class="mus-b" data-act="next" title="Next (→)" aria-label="Next">' + I.next + '</button>' +
          '<button type="button" class="mus-b" data-act="repeat" title="Repeat (R)" aria-label="Repeat">' + I.repeat + '</button>' +
          '<span class="mus-sp"></span>' +
          '<button type="button" class="mus-b mus-mute" data-act="mute" title="Mute (M)" aria-label="Mute">' + I.volHigh + '</button>' +
          '<input type="range" class="mus-vol" min="0" max="100" step="1" aria-label="Volume">' +
        '</div>' +
      '</div>' +
      '<canvas class="mus-viz" aria-hidden="true"></canvas>' +
      '<div class="mus-pls" role="group" aria-label="Playlists"></div>' +
      '<div class="mus-bar"><span class="mus-ml">Tracks</span><button type="button" class="mus-save" data-act="save"></button></div>' +
      '<div class="mus-list" role="list"></div>' +
    '</div>';
  }
  function renderPlaylists() {
    var box = q('.mus-pls');
    box.innerHTML = Model.PLAYLISTS.map(function (L) {
      var on = L.id === P.pl;
      return '<button type="button" class="mus-plb' + (on ? ' on' : '') + '" data-pl="' + L.id + '" aria-pressed="' + on + '">' +
        '<span class="mus-pli" aria-hidden="true">' + esc(L.icon) + '</span><span class="mus-pln">' + esc(L.name) + '</span>' +
        '<span class="mus-cnt">' + L.tracks.length + '</span></button>';
    }).join('');
  }
  function renderList() {
    var box = q('.mus-list'), L = curList();
    if (!box) return;
    if (!L) { box.innerHTML = '<div class="mus-empty">Pick a playlist</div>'; return; }
    var off = !online();
    box.innerHTML = P.order.map(function (idx, pos) {
      var f = L.tracks[idx], sv = !!P.saved[f];
      return '<button type="button" role="listitem" class="mus-tr' + (off && !sv ? ' mus-unav' : '') + '" data-idx="' + idx + '" data-f="' + esc(f) + '">' +
        '<span class="mus-num">' + (pos < 9 ? '0' : '') + (pos + 1) + '</span>' +
        '<span class="mus-eq" aria-hidden="true"><i></i><i></i><i></i></span>' +
        '<span class="mus-tn">' + esc(Model.trackName(f)) + '</span>' +
        '<span class="mus-sv' + (sv ? ' on' : '') + '" title="Saved for offline" aria-label="' + (sv ? 'Saved for offline' : '') + '">' + (sv ? I.saved : '') + '</span>' +
      '</button>';
    }).join('');
    renderActive(true);
  }
  function markRow(f) {
    if (!P) return;
    var rows = P.root.querySelectorAll('.mus-tr');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute('data-f') !== f) continue;
      var sv = rows[i].querySelector('.mus-sv');
      if (sv) { sv.classList.add('on'); sv.innerHTML = I.saved; sv.setAttribute('aria-label', 'Saved for offline'); }
      rows[i].classList.remove('mus-unav');
    }
  }
  function renderActive(scroll) {
    var rows = P.root.querySelectorAll('.mus-tr');
    for (var i = 0; i < rows.length; i++) {
      var on = +rows[i].getAttribute('data-idx') === P.idx;
      rows[i].classList.toggle('on', on);
      rows[i].classList.toggle('playing', on && P.playing);
      if (on) rows[i].setAttribute('aria-current', 'true'); else rows[i].removeAttribute('aria-current');
      if (on && scroll) {
        var list = q('.mus-list'), r = rows[i];
        if (r.offsetTop < list.scrollTop || r.offsetTop + r.offsetHeight > list.scrollTop + list.clientHeight) {
          list.scrollTop = Math.max(0, r.offsetTop - list.clientHeight / 2 + r.offsetHeight / 2);
        }
      }
    }
  }
  function renderSaveBtn() {
    var b = q('.mus-save'), L = curList();
    if (!b) return;
    if (!L || !HAS_CACHE) { b.hidden = true; return; }
    b.hidden = false;
    var n = savedCount(L), bulk = P.bulk && P.bulk.pl === L.id ? P.bulk : null;
    b.classList.toggle('on', n === L.tracks.length);
    b.disabled = !!P.bulk;
    if (bulk) b.innerHTML = I.save + '<span>Saving ' + bulk.done + '/' + bulk.total + '…</span>';
    else if (n === L.tracks.length) b.innerHTML = I.saved + '<span>Saved offline</span>';
    else b.innerHTML = I.save + '<span>Save offline' + (n ? ' · ' + n + '/' + L.tracks.length : '') + '</span>';
    b.title = n === L.tracks.length && !bulk ? 'Remove the offline copies' : 'Keep this playlist on this device';
  }
  function renderPlay() {
    var b = q('.mus-play');
    b.innerHTML = P.playing ? I.pause : I.play;
    b.setAttribute('aria-label', P.playing ? 'Pause' : 'Play');
    P.root.classList.toggle('mus-playing', P.playing);
  }
  function renderNow() {
    var L = curList();
    q('.mus-name').textContent = curName();
    q('.mus-pl').textContent = L ? L.icon + ' ' + L.name : '';
    var st = q('.mus-st'), s, kind;
    if (!L) { s = 'idle'; kind = 'idle'; }
    else if (P.err) { s = P.err; kind = 'err'; }
    else { s = P.playing ? 'playing' : 'paused'; kind = P.playing ? 'play' : 'pause'; }
    if (L && !P.err) {
      if (P.repeat === 'all') s += ' · ↻ all';
      else if (P.repeat === 'one') s += ' · ↻ one';
      if (P.shuffle) s += ' · ⤮';
    }
    st.textContent = s;
    st.setAttribute('data-k', kind);
  }
  function renderTime() {
    var a = P.audio, d = a.duration && isFinite(a.duration) ? a.duration : 0;
    q('.mus-t0').textContent = Model.fmt(P.seeking != null ? P.seeking * d : a.currentTime);
    q('.mus-t1').textContent = Model.fmt(d);
    if (P.seeking == null) {
      var pos = q('.mus-pos');
      var v = d ? Math.round(a.currentTime / d * 1000) : 0;
      pos.value = String(v);
      pos.style.setProperty('--p', (v / 10) + '%');
    }
  }
  function renderModes() {
    var s = q('[data-act="shuffle"]'), r = q('[data-act="repeat"]');
    s.classList.toggle('on', P.shuffle); s.setAttribute('aria-pressed', String(P.shuffle));
    r.classList.toggle('on', P.repeat !== 'off'); r.setAttribute('aria-pressed', String(P.repeat !== 'off'));
    r.innerHTML = P.repeat === 'one' ? I.repeatOne : I.repeat;
    r.title = 'Repeat: ' + P.repeat + ' (R)';
  }
  function renderVol() {
    var m = q('.mus-mute'), v = q('.mus-vol');
    var quiet = P.muted || P.vol === 0;
    m.innerHTML = quiet ? I.volMute : P.vol < 0.5 ? I.volLow : I.volHigh;
    m.classList.toggle('on', quiet);
    m.setAttribute('aria-pressed', String(P.muted));
    v.value = String(Math.round(P.vol * 100));
    v.style.setProperty('--p', Math.round(P.vol * 100) + '%');
  }
  function chipLabel() {
    if (!P) return CHIP_ICON + ' Music';
    return CHIP_ICON + ' ' + (P.playing ? '' : '❚❚ ') + curName();
  }
  function renderChip() { if (P && P.el.__dockChip) { try { P.el.__dockChip.textContent = chipLabel(); } catch (e) {} } }
  function renderAll() {
    renderPlaylists(); renderList(); renderSaveBtn(); renderPlay(); renderNow(); renderTime(); renderModes(); renderVol();
    drawViz();
  }

  // ---- input ----
  function onClick(e) {
    if (!P) return;
    var t = e.target.closest ? e.target.closest('[data-act],[data-pl],[data-idx]') : null;
    if (!t || !P.root.contains(t)) return;
    var act = t.getAttribute('data-act');
    if (act === 'play') togglePlay();
    else if (act === 'next') next();
    else if (act === 'prev') prev();
    else if (act === 'shuffle') toggleShuffle();
    else if (act === 'repeat') cycleRepeat();
    else if (act === 'mute') toggleMute();
    else if (act === 'save') savePlaylist();
    else if (t.hasAttribute('data-pl')) {
      var id = t.getAttribute('data-pl');
      if (id !== P.pl) selectPlaylist(id, true);
    } else if (t.hasAttribute('data-idx')) {
      var idx = +t.getAttribute('data-idx');
      if (idx === P.idx && P.audio.getAttribute('src') && !P.err) togglePlay();
      else load(idx, true);
    }
  }
  function onInput(e) {
    var t = e.target;
    if (!P || !t.classList) return;
    if (t.classList.contains('mus-vol')) { setVol((+t.value || 0) / 100); return; }
    if (t.classList.contains('mus-pos')) {
      P.seeking = (+t.value || 0) / 1000;
      t.style.setProperty('--p', (P.seeking * 100) + '%');
      renderTime();
    }
  }
  function onChange(e) {
    var t = e.target;
    if (!P || !t.classList || !t.classList.contains('mus-pos')) return;
    var a = P.audio, f = (+t.value || 0) / 1000;
    P.seeking = null;
    if (a.duration && isFinite(a.duration)) { a.currentTime = f * a.duration; mediaPos(); saveSoon(); }
    renderTime();
  }
  function onKey(e) {
    if (!P || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName, range = tag === 'INPUT' && t.type === 'range';
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (tag === 'INPUT' && !range) return;
    if (e.key === ' ' || e.key === 'Spacebar') {
      if (tag === 'BUTTON' && !t.classList.contains('mus-play')) return;   // Space presses the focused button
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) togglePlay();
      return;
    }
    if (range) return;                              // arrows move the slider
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key, done = true;
    if (k === 'ArrowRight') next();
    else if (k === 'ArrowLeft') prev();
    else if (k === 'ArrowUp') setVol(P.vol + 0.05);
    else if (k === 'ArrowDown') setVol(P.vol - 0.05);
    else if (k === 'r') cycleRepeat();
    else if (k === 's') toggleShuffle();
    else if (k === 'm') toggleMute();
    else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); }
  }
  function onVis() {
    if (!P) return;
    // Back from the lock screen or another app: iOS may have stopped the visualizer's audio context.
    if (!document.hidden && P.playing && P.A && P.A.ctx.state !== 'running') { try { P.A.ctx.resume(); } catch (e) {} }
    if (!document.hidden && P.playing) startViz();
  }
  function onNet() { if (P) renderList(); }

  // ---- open / close ----
  function teardown() {
    if (!P) return;
    var st = P;
    saveNow();
    stopViz();
    clearTimeout(st.saveT);
    st.bulk = null;
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('online', onNet);
    window.removeEventListener('offline', onNet);
    mediaSession(true);
    try { st.audio.pause(); st.audio.removeAttribute('src'); st.audio.load(); } catch (e) {}
    if (st.A) { try { st.A.src.disconnect(); st.A.ctx.close(); } catch (e) {} }
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    teardown();
  }
  function open() {
    if (Cade.closeAllMenus) Cade.closeAllMenus();
    if (document.getElementById(PANEL_ID)) { close(); return; }
    var st = Model.normState(loadJSON(K_STATE));
    var el = Cade.mkPanel(PANEL_ID, TITLE, skeleton());
    var audio = new Audio();
    audio.preload = 'metadata';
    audio.setAttribute('playsinline', '');
    P = {
      el: el, root: el.querySelector('.mus'), canvas: el.querySelector('.mus-viz'), audio: audio,
      pl: st.pl, idx: st.idx, order: [], vol: st.vol, muted: st.muted, repeat: st.repeat, shuffle: st.shuffle,
      playing: false, err: '', dur: 0, A: null, raf: 0, col: null, saveT: 0, lastSec: -1,
      seeking: null, resumeAt: 0, saved: {}, savedReady: false, pending: {}, bulk: null
    };
    bindAudio(audio);
    applyVol();
    el._onClose = teardown;
    // Minimize (–) parks it in the footer, still playing, with the track's name.
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = chipLabel;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-restore', function () { if (P) { P.col = vizColors(); drawViz(); if (P.playing) startViz(); } });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    var L = curList();
    if (L) {
      P.order = P.shuffle ? Model.shuffled(L.tracks.length, P.idx) : Model.identity(L.tracks.length);
      P.audio.src = trackURL(curFile());
      P.resumeAt = st.t;
    }
    renderAll();
    if (L) mediaSession();
    loadSaved();
    try { P.root.querySelector('.mus-play').focus({ preventScroll: true }); } catch (e) {}
  }

  Cade.registerWidget({
    name: 'Music Player',
    description: 'Play the Coding, Phoenix and Keepers playlists — shuffle, repeat, a live visualizer, lock-screen controls, saved for offline',
    icon: '🎵',
    tags: 'music,music player,player,audio,songs,tracks,playlist,playlists,mp3,shuffle,repeat,visualizer,spectrum,listen,coding,phoenix,keepers,focus,offline,term player',
    open: open,
    close: close,
    _model: Model,                                             // exposed for tests
    _state: function () { return P; }
  });
})();
