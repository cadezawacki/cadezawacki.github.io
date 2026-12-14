/* The Keepers — a narrator and character voices.
 *
 * Reads the story aloud as it arrives: one voice for the narration, and a
 * voice of their own for each person in the story. Your partner is never
 * voiced. Two engines:
 *
 *   HD      Supertonic, a neural engine that runs on this device (in a worker:
 *           ../tts/tts-st-worker.js). Ten voices, five men and five women,
 *           from one download (~254 MB, once; kept in Read Aloud's own cache
 *           bucket, then it works offline). Played through Web Audio. A big
 *           cast shares the ten, told apart by pitch.
 *   device  the browser's speechSynthesis: no download; the cast is told apart
 *           by the voices the device has, and by pitch.
 *
 * HD is used when it's chosen and loaded; until then, the device's voices.
 *
 *   var V = __KeepersVoice.create({ workerUrl, onChange(), onSpeaking(bool), onError(msg) });
 *   V.set({ narr: bool, chars: bool, engine: 'hd'|'device', narrator: 'm1' })
 *   V.story(storyId, [npcId, …])      who is in this story (casts the voices)
 *   V.say(who, text)                  who: null for the narrator, or an npc id
 *   V.stop()                          drop everything being said or waiting
 *   V.unlock()                        call inside a tap (browsers ask for one)
 *   V.download() · V.hd() → { supported, cached, state: 'idle'|'loading'|'ready'|'error', loaded, total, error }
 *   V.destroy()
 *
 * UMD: window.__KeepersVoice in the page, module.exports in node (pure parts). */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- the HD voices (pinned)
  var HD_CACHE = 'cade-tts-hd-v1';   // Read Aloud's bucket (tts-st-worker.js)
  var ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
  var MODEL = 'https://huggingface.co/onnx-community/Supertonic-TTS-ONNX/resolve/cff123c84b0655d9d647641f1b532c3cbb8f7faa/';
  // The voices: [name, pitch in Hz], measured from the voices themselves.
  var SPEAKERS = [['M2', 98], ['M3', 105], ['M5', 112], ['M4', 125], ['M1', 140], ['F5', 166], ['F1', 182], ['F3', 184], ['F4', 212], ['F2', 223]];
  var FILES = {
    ort: ORT + 'ort.wasm.min.mjs', glue: ORT + 'ort-wasm-simd-threaded.mjs', wasm: ORT + 'ort-wasm-simd-threaded.wasm',
    enc: MODEL + 'onnx/text_encoder.onnx', encData: MODEL + 'onnx/text_encoder.onnx_data',
    den: MODEL + 'onnx/latent_denoiser.onnx', denData: MODEL + 'onnx/latent_denoiser.onnx_data',
    dec: MODEL + 'onnx/voice_decoder.onnx', decData: MODEL + 'onnx/voice_decoder.onnx_data',
    voices: {}
  };
  SPEAKERS.forEach(function (s) { FILES.voices[s[0]] = MODEL + 'voices/' + s[0] + '.bin'; });
  var SIZES = { ort: 48259, glue: 20856, wasm: 11210254, enc: 433169, encData: 28426752, den: 398102, denData: 132098880, dec: 59921, decData: 101353472 };
  var DOWNLOAD_MB = 254;  // what it costs on the wire
  var STEPS = 3, SPEED = 1.05;   // the engine's own settings: clear, and quick to make

  var NARRATORS = [
    { id: 'm1', voice: 'M1', label: 'Man', g: 'm' }, { id: 'm2', voice: 'M2', label: 'Man, deeper', g: 'm' },
    { id: 'f1', voice: 'F1', label: 'Woman', g: 'f' }, { id: 'f2', voice: 'F5', label: 'Woman, lower', g: 'f' }
  ];
  function narrator(id) { for (var i = 0; i < NARRATORS.length; i++) if (NARRATORS[i].id === id) return NARRATORS[i]; return NARRATORS[0]; }

  // Who everyone is: m/f + o(ld), a(dult), y(oung), c(hild); x: no voice.
  var CAST = {
    ambry: { beatrix: 'fo', ansel: 'mo', ida: 'fa', margit: 'fy', odile: 'fa', wren: 'fc', jonas: 'ma', bram: 'ma', maud: 'fo', pell: 'ma', clementine: 'fa', otto: 'ma', hester: 'fa', silas: 'mo', nell: 'fa', fitz: 'my', lark: 'my', tamsin: 'fy' },
    linden: { konrad: 'ma', feliks: 'mo', dorota: 'fo', ines: 'fy', rosa: 'fa', sasha: 'my', kasia: 'fo', emil: 'mo', pavel: 'ma', mila: 'fy', teodor: 'ma' },
    aurelia: { viktor: 'mo', ilse: 'fy', arvid: 'mo', anton: 'my', linnea: 'fa', casimir: 'ma', moritz: 'my', greta: 'fo', ruth: 'fo', lotte: 'fy', hugo: 'ma' },
    vigil: { dorcas: 'fa', mallory: 'ma', ashdown: 'mo', honora: 'fo', tobit: 'mo', tansy: 'fc' },
    deadair: { desmond: 'ma', hollis: 'ma', teddy: 'my', winnie: 'fo', vivian: 'fa', pruitt: 'ma' },
    beacon: { hallam: 'mo', jory: 'ma', rook: 'fa', beck: 'mo', dilys: 'fa', amos: 'mo' },
    numbers: { halvard: 'ma', tova: 'fc', dagny: 'fo', eskil: 'mo', edda: 'fa', rune: 'ma' },
    practice: { mabel: 'fo', gus: 'ma', biscuit: 'x' }
  };
  // What each kind sounds like: the pitch to look for, and the device voice's pitch.
  var KIND = {
    mo: { hz: 96, dp: 0.7 }, ma: { hz: 112, dp: 0.85 }, my: { hz: 136, dp: 1.05 },
    fo: { hz: 168, dp: 0.85 }, fa: { hz: 190, dp: 1.05 }, fy: { hz: 218, dp: 1.2 }, fc: { hz: 246, dp: 1.5 }
  };
  // A voice played a little slower or faster is lower or higher: that is how
  // ten voices make a village. (The engine is asked to speak faster or slower
  // to match, so the pace stays the same.)
  var SHIFTS = [1, 0.94, 1.06, 0.89, 1.11];
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // A voice for everyone in the story: the nearest in pitch to what they are,
  // a voice of their own while there are enough to go round, and after that
  // one shared at a different pitch. Never the narrator's as the narrator
  // sounds. Pure and steady: the same story always gets the same voices.
  // → { npcId: { voice, up, kind, dp } | null }
  function cast(storyId, npcIds, narrVoice) {
    var table = CAST[storyId] || {}, used = {}, count = {}, out = {};
    if (narrVoice) { used[narrVoice + '@1'] = 1; count[narrVoice] = 2; }
    (npcIds || []).forEach(function (id) {
      var k = table[id];
      if (k === 'x') { out[id] = null; return; }
      if (!KIND[k]) k = ['ma', 'fa', 'mo', 'fo', 'my', 'fy'][hash(storyId + ':' + id) % 6];
      var want = KIND[k], best = null, bc = Infinity, sex = k.charAt(0).toUpperCase();
      SPEAKERS.forEach(function (s) {
        if (s[0].charAt(0) !== sex) return;
        SHIFTS.forEach(function (r, ri) {
          if (used[s[0] + '@' + r]) return;
          var c = Math.abs(s[1] * r - want.hz) + ri * 5 + (count[s[0]] || 0) * 60;
          if (c < bc) { bc = c; best = [s[0], r]; }
        });
      });
      if (!best) best = [SPEAKERS[sex === 'M' ? 2 : 7][0], 1];
      used[best[0] + '@' + best[1]] = 1;
      count[best[0]] = (count[best[0]] || 0) + 1;
      out[id] = { voice: best[0], up: best[1], kind: k, dp: want.dp };
    });
    return out;
  }

  // ---------------------------------------------------------------- the words
  // What's written, as it should be said: no emphasis marks, no layout.
  function clean(t) {
    return String(t == null ? '' : t)
      .replace(/\*([^*\n]+)\*/g, '$1').replace(/[*_#]+/g, ' ')
      .replace(/\s*\n+\s*/g, '. ').replace(/([.!?…:;,]["”’']?)\s*\.\s/g, '$1 ')
      .replace(/\s+/g, ' ').trim();
  }
  // Sentences, and long ones at a clause: short pieces start sooner.
  function split(t, max) {
    max = max || 220;
    var out = [], parts = clean(t).match(/[^.!?…]+(?:[.!?…]+["”’')\]]*|$)/g) || [];
    parts.forEach(function (p) {
      p = p.trim();
      if (!/[A-Za-z0-9À-ɏ]/.test(p)) return;
      while (p.length > max) {
        var cut = -1, re = /[,;:—–]\s/g, m;
        while ((m = re.exec(p)) && m.index < max) cut = m.index + 1;
        if (cut < 40) cut = p.lastIndexOf(' ', max);
        if (cut < 1) cut = max;
        out.push(p.slice(0, cut).trim());
        p = p.slice(cut).trim();
      }
      if (p) out.push(p);
    });
    // a very short piece rides with the one before it ("Yes." "Dear.")
    for (var i = out.length - 1; i > 0; i--) {
      if (out[i].length < 12 && out[i - 1].length + out[i].length < max) { out[i - 1] += ' ' + out[i]; out.splice(i, 1); }
    }
    return out;
  }
  // One level for every voice.
  function level(pcm) {
    var n = pcm.length, sum = 0, peak = 0, i, v;
    if (!n) return pcm;
    for (i = 0; i < n; i++) { v = pcm[i]; sum += v * v; if (v < 0) v = -v; if (v > peak) peak = v; }
    var rms = Math.sqrt(sum / n);
    if (rms < 1e-4) return pcm;
    var g = Math.min(0.085 / rms, 0.97 / peak, 6);
    for (i = 0; i < n; i++) pcm[i] *= g;
    return pcm;
  }

  // ---------------------------------------------------------------- the player
  function create(opts) {
    opts = opts || {};
    var win = root, P = { narr: false, chars: false, engine: 'hd', narrator: 'm1' };
    var storyId = '', people = {}, npcIds = [];
    var gen = 0, seq = 0, queue = [], speaking = false, dead = false;
    var hd = { worker: null, state: 'idle', loaded: 0, total: 0, error: '', cached: false, stall: 0 };
    var ac = null, gainNode = null, nextT = 0, live = [], lastWho;

    function changed() { if (opts.onChange) { try { opts.onChange(); } catch (e) { /* ignore */ } } }
    function setSpeaking(on) {
      if (speaking === on) return;
      speaking = on;
      if (opts.onSpeaking) { try { opts.onSpeaking(on); } catch (e) { /* ignore */ } }
    }
    function on() { return P.narr || P.chars; }
    function supported() {
      return !!win && typeof win.WebAssembly === 'object' && typeof win.Worker === 'function' && typeof win.BigInt64Array === 'function' &&
        !!(win.AudioContext || win.webkitAudioContext) && !!win.caches && win.isSecureContext !== false;
    }
    function recast() { people = cast(storyId, npcIds, narrator(P.narrator).voice); }

    // ---- HD: the worker
    function checkCached() {
      if (!win || !win.caches) return;
      win.caches.has(HD_CACHE).then(function (has) {
        if (!has) return false;
        return win.caches.open(HD_CACHE).then(function (c) { return c.match(FILES.decData); }).then(function (r) { return !!r; });
      }).then(function (ok) {
        if (dead) return;
        hd.cached = !!ok; changed();
        if (ok && on() && P.engine === 'hd') load();   // it's here already: just start it
      }, function () { /* ignore */ });
    }
    function watch() {
      clearTimeout(hd.stall);
      if (hd.state !== 'loading') return;
      var w = hd.worker;
      hd.stall = setTimeout(function () { if (hd.worker === w && hd.state === 'loading') fail('it stopped responding while starting up'); }, 90000);
    }
    function fail(msg) {
      clearTimeout(hd.stall);
      if (hd.worker) { try { hd.worker.terminate(); } catch (e) { /* ignore */ } }
      hd.worker = null; hd.state = 'error'; hd.error = msg || 'failed to load';
      // whatever was waiting on it is said by the device instead
      queue.forEach(function (u) { if (u.hd && !u.buf) u.hd = false; });
      changed(); pump();
      if (opts.onError) { try { opts.onError(hd.error); } catch (e) { /* ignore */ } }
    }
    function load() {
      if (dead || hd.worker || !supported()) return;
      var w;
      try { w = new win.Worker(opts.workerUrl, { type: 'module' }); } catch (e) { fail('this browser can’t run it'); return; }
      hd.worker = w; hd.state = 'loading'; hd.loaded = 0; hd.total = 0; hd.error = '';
      w.onmessage = function (e) {
        if (w !== hd.worker) return;
        var m = e.data || {};
        watch();
        if (m.type === 'progress') { hd.loaded = m.loaded; hd.total = m.total; changed(); }
        else if (m.type === 'ready') { hd.state = 'ready'; hd.cached = true; clearTimeout(hd.stall); changed(); }
        else if (m.type === 'error') fail(m.message);
        else if (m.type === 'audio') got(m.id, m.pcm, m.sampleRate);
        else if (m.type === 'synth-error') got(m.id, null, 0);
      };
      w.onerror = function (e) { if (w !== hd.worker) return; try { e.preventDefault(); } catch (x) { /* ignore */ } fail((e && e.message) || 'it failed to start'); };
      w.postMessage({ type: 'init', files: FILES, sizes: SIZES });
      watch(); changed();
    }

    // ---- Web Audio
    function audio() {
      if (ac) return ac;
      var C = win.AudioContext || win.webkitAudioContext;
      if (!C) return null;
      try { ac = new C(); gainNode = ac.createGain(); gainNode.gain.value = 1; gainNode.connect(ac.destination); } catch (e) { ac = null; }
      return ac;
    }
    function unlock() {
      if (!on()) return;
      var a = P.engine === 'hd' && supported() ? audio() : null;
      if (a && a.state === 'suspended') { try { a.resume(); } catch (e) { /* ignore */ } }
    }

    // ---- the line of things to say
    // u: { id, gen, who, text, hd, voice, up, dp, g, buf, sent, done }
    function got(id, pcm, rate) {
      for (var i = 0; i < queue.length; i++) {
        var u = queue[i];
        if (u.id !== id) continue;
        if (!pcm || !pcm.length) { queue.splice(i, 1); break; }
        u.buf = level(pcm); u.rate = rate || 44100;
        break;
      }
      pump();
    }
    function pump() {
      if (dead) return;
      // hand HD lines to the worker as they come (it works through them in order)
      if (hd.state === 'ready') {
        queue.forEach(function (u) {
          if (!u.hd || u.sent) return;
          u.sent = true;
          hd.worker.postMessage({ type: 'synth', id: u.id, text: u.text, voice: u.voice, steps: STEPS, speed: SPEED / (u.up || 1) });
        });
      }
      // play what's at the front
      while (queue.length) {
        var u = queue[0];
        if (u.playing) break;
        if (u.hd) {
          if (!u.buf) break;
          if (!playHd(u)) { u.hd = false; continue; }
        } else if (!playDevice(u)) { queue.shift(); continue; }
        break;
      }
      setSpeaking(queue.length > 0);
    }
    function done(u) {
      if (u.gen !== gen) return;
      var i = queue.indexOf(u);
      if (i >= 0) queue.splice(i, 1);
      pump();
    }
    function playHd(u) {
      var a = audio();
      if (!a) return false;
      if (a.state === 'suspended') { try { a.resume(); } catch (e) { /* ignore */ } }
      var buf, src;
      try {
        buf = a.createBuffer(1, u.buf.length, u.rate);
        buf.getChannelData(0).set(u.buf);
        src = a.createBufferSource();
        src.buffer = buf; src.playbackRate.value = u.up || 1; src.connect(gainNode);
      } catch (e) { return false; }
      // a breath between sentences, a longer one when the speaker changes
      var t = Math.max(a.currentTime + 0.03, nextT + (lastWho === u.who ? 0.14 : 0.34));
      lastWho = u.who;
      nextT = t + buf.duration / (u.up || 1);
      u.playing = true; u.buf = null;
      src.onended = function () { var i = live.indexOf(src); if (i >= 0) live.splice(i, 1); done(u); };
      live.push(src);
      try { src.start(t); } catch (e) { return false; }
      return true;
    }
    // The device's own voices: the best English one for the narrator, and for
    // the cast the others in turn, a man's or a woman's where the name says so.
    var VOX = null;
    var FEM = /female|woman|samantha|karen|moira|tessa|victoria|zira|hazel|susan|aria|jenny|sonia|libby|fiona|serena|kate|allison|ava|emma|amy|joanna|salli|nicky|martha|catherine/i;
    var MAL = /\bmale\b|\bman\b|daniel|alex\b|fred|aaron|arthur|david|mark\b|george|guy\b|ryan|oliver|thomas|tom\b|gordon|lee\b|rishi|james|brian|eric|roger|christopher/i;
    function voices() {
      var ss = win && win.speechSynthesis; if (!ss) return null;
      var vs = []; try { vs = ss.getVoices() || []; } catch (e) { vs = []; }
      if (!vs.length) return null;
      if (VOX && VOX.n === vs.length) return VOX;
      var en = vs.filter(function (v) { return /^en([-_]|$)/i.test(v.lang || ''); });
      if (!en.length) en = vs.slice();
      var score = function (v) { var n = v.name || ''; return (/natural|neural|premium|enhanced|siri/i.test(n) ? 4 : 0) + (/google|online/i.test(n) ? 2 : 0) + (v.localService ? 1 : 0) + (/en[-_]GB/i.test(v.lang || '') ? 1 : 0) - (/novelty|whisper|bells|bubbles|zarvox|trinoids|organ|cellos|boing|jester|wobble|albert|bad news|good news|bahh|deranged|hysterical|superstar/i.test(n) ? 20 : 0); };
      en.sort(function (a, b) { return score(b) - score(a); });
      en = en.filter(function (v) { return score(v) > -10; });
      VOX = { n: vs.length, all: en, m: en.filter(function (v) { return MAL.test(v.name) && !FEM.test(v.name); }), f: en.filter(function (v) { return FEM.test(v.name); }) };
      return VOX;
    }
    function playDevice(u) {
      var ss = win && win.speechSynthesis;
      if (!ss || typeof win.SpeechSynthesisUtterance !== 'function') return false;
      var x = new win.SpeechSynthesisUtterance(u.text), V = voices(), v = null, pitch = u.dp || 1;
      if (V) {
        var pool = V[u.g] && V[u.g].length ? V[u.g] : null;
        if (u.who == null) v = pool ? pool[0] : V.all[0];
        else if (pool) v = pool[(pool.length > 1 ? 1 : 0) + hash(storyId + ':' + u.who) % Math.max(1, pool.length - 1)] || pool[0];
        else { v = V.all[0]; pitch *= u.g === 'm' ? 0.8 : 1.15; }
      }
      if (v) { x.voice = v; x.lang = v.lang; } else x.lang = 'en-GB';
      x.pitch = Math.max(0.3, Math.min(2, pitch)); x.rate = 1;
      u.playing = true;
      var fin = false, end = function () { if (fin) return; fin = true; clearTimeout(guard); done(u); };
      // some browsers lose the end of an utterance: never wait on it for ever
      var guard = setTimeout(end, 4000 + u.text.length * 110);
      x.onend = end; x.onerror = end;
      try { ss.speak(x); } catch (e) { clearTimeout(guard); u.playing = false; return false; }
      return true;
    }

    function say(who, text) {
      if (dead) return;
      var isNarr = who == null;
      if (isNarr ? !P.narr : !P.chars) return;
      var n = narrator(P.narrator), p = isNarr ? { voice: n.voice, up: 1, dp: 1, kind: n.g + 'a' } : people[who];
      if (!isNarr && p === undefined) { npcIds.push(who); recast(); p = people[who]; }
      if (!p) return;
      // HD when it's running, or about to be (starting from this device's copy takes a moment;
      // a first download takes a good while, and the device's voices fill in meanwhile)
      var useHd = P.engine === 'hd' && supported() && (hd.state === 'ready' || (hd.state === 'loading' && hd.cached));
      split(text).forEach(function (s) {
        queue.push({ id: 'k' + (++seq), gen: gen, who: isNarr ? null : who, text: s, hd: useHd, voice: p.voice, up: p.up || 1, dp: p.dp || 1, g: p.kind.charAt(0) });
      });
      pump();
    }
    function stop() {
      gen++;
      queue = [];
      if (hd.worker && hd.state === 'ready') { try { hd.worker.postMessage({ type: 'cancel' }); } catch (e) { /* ignore */ } }
      live.forEach(function (s) { s.onended = null; try { s.stop(); } catch (e) { /* ignore */ } });
      live = []; nextT = 0; lastWho = undefined;
      try { if (win && win.speechSynthesis) win.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
      setSpeaking(false);
    }

    checkCached();
    return {
      set: function (o) {
        var was = on(), eng = P.engine, nar = P.narrator;
        ['narr', 'chars'].forEach(function (k) { if (o[k] != null) P[k] = !!o[k]; });
        if (o.engine) P.engine = o.engine === 'device' ? 'device' : 'hd';
        if (o.narrator) P.narrator = narrator(o.narrator).id;
        if (nar !== P.narrator) recast();
        if (!on() || eng !== P.engine || (!P.narr && queue.some(function (u) { return u.who == null; })) || (!P.chars && queue.some(function (u) { return u.who != null; }))) stop();
        if (on() && P.engine === 'hd' && hd.cached && hd.state === 'idle') load();
        if (was !== on()) changed();
      },
      story: function (id, ids) { stop(); storyId = String(id || ''); npcIds = (ids || []).slice(); recast(); },
      say: say, stop: stop, unlock: unlock,
      on: on,
      download: function () { if (hd.state === 'idle' || hd.state === 'error') load(); },
      hd: function () { return { supported: supported(), cached: hd.cached, state: hd.state, loaded: hd.loaded, total: hd.total, error: hd.error, mb: DOWNLOAD_MB }; },
      preview: function (text) { stop(); say(null, text); },
      destroy: function () {
        stop(); dead = true;
        clearTimeout(hd.stall);
        if (hd.worker) { try { hd.worker.terminate(); } catch (e) { /* ignore */ } hd.worker = null; }
        if (ac) { try { ac.close(); } catch (e) { /* ignore */ } ac = null; }
      }
    };
  }

  var api = { create: create, cast: cast, FILES: FILES, clean: clean, split: split, level: level, NARRATORS: NARRATORS, CAST: CAST, SPEAKERS: SPEAKERS, KIND: KIND };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersVoice = api;
})(typeof window !== 'undefined' ? window : null);
