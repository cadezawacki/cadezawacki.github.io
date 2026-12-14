/* Read Aloud — "Studio voice" worker: Supertonic neural TTS fully in the browser.
 *
 *   text --characters--> text encoder --> latent denoiser (a few steps) --> voice decoder --> PCM (44.1 kHz)
 *
 * Clearer than the Piper voices (tts-worker.js) and ten speakers from one set
 * of files, at about three times the download. No phonemizer: the model reads
 * characters. Runs on the same pinned onnxruntime-web (wasm) as the Piper
 * worker, from the same Cache Storage bucket, so the runtime is shared and
 * nothing is fetched again once it is stored.
 *
 * Protocol (page <-> worker), the same shape as tts-worker.js:
 *   -> {type:'init', files:{ort,glue,wasm, enc,encData, den,denData, dec,decData, voices:{F1:url,…}}, sizes:{…}}
 *   <- {type:'progress', loaded, total} · {type:'stage', stage:'store'|'engine'|'voice'}
 *   <- {type:'ready', sampleRate, voices:[names]} | {type:'error', message}
 *   -> {type:'synth', id, text, voice:'F1', steps?:1..10 (3), speed?:number (1.05)}
 *   <- {type:'audio', id, pcm:Float32Array (transferred), sampleRate} | {type:'synth-error', id, message}
 *   -> {type:'cancel'}  drop queued (not yet started) synth requests
 */
(function () {
  'use strict';
  var CACHE = 'cade-tts-hd-v1';
  var RATE = 44100, STYLE_DIM = 128, LATENT_DIM = 24, COMPRESS = 6, BASE_CHUNK = 512;

  var ort = null, S = null, styles = {}, voiceUrls = {}, cacheRef = null;
  var initP = null, ready = false;
  var queue = [], busy = false;

  function post(m, transfer) { self.postMessage(m, transfer || []); }
  function errMsg(e) { return (e && (e.message || String(e))) || 'unknown error'; }

  // ---- downloads (Cache Storage backed, with byte progress) -----------------
  var progress = { loaded: {}, sizes: {}, last: 0, any: false };
  function report(key, n) {
    progress.loaded[key] = n;
    progress.any = true;
    var now = Date.now();
    if (now - progress.last < 120) return; // ~8 updates/s is plenty
    progress.last = now;
    flushProgress();
  }
  function flushProgress() {
    var loaded = 0, total = 0;
    for (var k in progress.sizes) {
      total += progress.sizes[k];
      loaded += Math.min(progress.loaded[k] || 0, progress.sizes[k]);
    }
    post({ type: 'progress', loaded: loaded, total: total });
  }

  async function openCache() {
    try { return self.caches ? await self.caches.open(CACHE) : null; } catch (e) { return null; }
  }

  // Bytes for `url`: from our cache when present, else downloaded (streamed,
  // so progress is live) and stored. Content-Length is the COMPRESSED size for
  // brotli'd CDN files, so progress uses the known uncompressed sizes instead.
  async function getBytes(cache, key, url) {
    if (cache) {
      var hit = null;
      try { hit = await cache.match(url); } catch (e) {}
      if (hit) {
        var b = await hit.arrayBuffer();
        progress.loaded[key] = progress.sizes[key] || b.byteLength;
        return b;
      }
    }
    var res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' fetching ' + url.split('/').pop());
    var buf;
    if (res.body && res.body.getReader) {
      // Stream straight into one buffer sized from the known (uncompressed)
      // size, growing only if it's off — no chunk list + final copy, which
      // used to double the voice's ~63 MB at peak (iOS kills greedy workers).
      var reader = res.body.getReader(), got = 0;
      var u8 = new Uint8Array(Math.max(progress.sizes[key] || 0, 65536));
      for (;;) {
        var r = await reader.read();
        if (r.done) break;
        var c = r.value;
        if (got + c.length > u8.length) {
          var bigger = new Uint8Array(Math.max(u8.length * 2, got + c.length));
          bigger.set(u8.subarray(0, got)); u8 = bigger;
        }
        u8.set(c, got);
        got += c.length;
        report(key, got);
      }
      buf = got === u8.length ? u8.buffer : u8.slice(0, got).buffer;
      u8 = null;
    } else {
      buf = await res.arrayBuffer();
    }
    progress.sizes[key] = buf.byteLength; // exact once known
    report(key, buf.byteLength);
    if (cache) toStore.push({ url: url, buf: buf, type: res.headers.get('Content-Type') || 'application/octet-stream' });
    return buf;
  }
  // Downloads are written to Cache Storage one at a time after they all
  // arrive (not in parallel with each other), keeping the peak memory low.
  var toStore = [];
  async function storeAll(cache) {
    var failed = '';
    while (toStore.length) {
      var it = toStore.shift();
      try { await cache.put(it.url, new Response(it.buf, { headers: { 'Content-Type': it.type } })); }
      catch (e) { failed = failed || errMsg(e); }
    }
    // Quota or private mode: it still works now, just not offline later.
    if (failed) post({ type: 'warn', message: 'Could not store HD voice for offline use (' + failed + ')' });
  }

  function blobUrl(buf) { return URL.createObjectURL(new Blob([buf], { type: 'text/javascript' })); }
  // ORT's emscripten glue works out its .wasm address with
  // new URL('ort-wasm-simd-threaded.wasm', import.meta.url) even when the
  // bytes are handed over as wasmBinary. Imported from a blob: URL that is not
  // a valid base, so it throws — outside any promise we can catch, which used
  // to leave HD voice hanging at 100%. The address is never fetched (we supply
  // the bytes), so swap the lookup for a plain object before importing.
  function patchGlue(buf) {
    var src = new TextDecoder().decode(buf);
    var out = src.replace(/new URL\(("[^"]+\.wasm"),\s*import\.meta\.url\)/g, '({href:$1})');
    return out === src ? buf : new TextEncoder().encode(out).buffer;
  }
  async function importFromBytes(buf) {
    var url = blobUrl(buf);
    try { return await import(url); } finally { URL.revokeObjectURL(url); }
  }

  var KEYS = ['ort', 'glue', 'wasm', 'enc', 'encData', 'den', 'denData', 'dec', 'decData'];
  async function init(m) {
    if (typeof WebAssembly !== 'object') throw new Error('WebAssembly is not available');
    var f = m.files, s = m.sizes || {};
    progress.sizes = {};
    var vnames = Object.keys(f.voices || {});
    var keys = KEYS.concat(vnames.map(function (v) { return 'v:' + v; }));
    keys.forEach(function (k) { progress.sizes[k] = s[k] || (k.indexOf('v:') === 0 ? 51712 : 1); });
    var cache = await openCache();
    cacheRef = cache;
    var tick = setInterval(function () { if (progress.any) flushProgress(); }, 400);
    var b = {};
    try {
      // The big files one after another: three at once would hold the whole
      // download in memory twice over on its way into the cache.
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        b[k] = await getBytes(cache, k, k.indexOf('v:') === 0 ? f.voices[k.slice(2)] : f[k]);
        if (cache && toStore.length) await storeAll(cache);
      }
    } finally {
      clearInterval(tick);
    }
    if (progress.any) flushProgress();
    post({ type: 'stage', stage: 'engine' });
    var ns = await importFromBytes(b.ort);
    ort = ns && ns.InferenceSession ? ns : ns.default;
    ort.env.logLevel = 'error';
    ort.env.wasm.numThreads = 1;      // no SharedArrayBuffer without cross-origin isolation
    ort.env.wasm.proxy = false;       // we ARE the worker
    ort.env.wasm.wasmBinary = b.wasm; // wins over any path lookup
    var glueUrl = blobUrl(patchGlue(b.glue));
    ort.env.wasm.wasmPaths = { mjs: glueUrl };
    post({ type: 'stage', stage: 'voice' });
    S = {};
    try {
      var parts = [['enc', 'text_encoder'], ['den', 'latent_denoiser'], ['dec', 'voice_decoder']];
      for (var j = 0; j < parts.length; j++) {
        var key = parts[j][0];
        S[key] = await ort.InferenceSession.create(new Uint8Array(b[key]), {
          executionProviders: ['wasm'], graphOptimizationLevel: 'all',
          externalData: [{ path: parts[j][1] + '.onnx_data', data: new Uint8Array(b[key + 'Data']) }],
        });
        b[key] = null; b[key + 'Data'] = null;   // the session has its own copy now
      }
    } finally {
      URL.revokeObjectURL(glueUrl);
    }
    vnames.forEach(function (v) { styles[v] = new Float32Array(b['v:' + v]); voiceUrls[v] = f.voices[v]; });
    b = null;
    return { sampleRate: RATE, voices: vnames };
  }

  // ---- text -> character ids (the model's own tokenizer: NFKD, then one id per character)
  var VOCAB = (function () {
    var chars = ' !"$%&\'()*+,-.0123456789:;?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz£́', m = {};
    for (var i = 0; i < chars.length; i++) m[chars.charAt(i)] = i;
    return m;
  })();
  var ABBR = { Dr: 'Doctor', Mr: 'Mister', Mrs: 'Missus', Ms: 'Miz', Prof: 'Professor', Jr: 'Junior', Sr: 'Senior', Mt: 'Mount', Gen: 'General', Capt: 'Captain', Lt: 'Lieutenant', Sgt: 'Sergeant' };
  function normalizeText(t) {
    t = String(t)
      .replace(/[‘’ʼ`]/g, "'")
      .replace(/[“”«»]/g, '"')
      .replace(/\s*[–—]\s*/g, ', ')
      .replace(/…/g, '...')
      .replace(/\b(Dr|Mr|Mrs|Ms|Prof|Jr|Sr|Mt|Gen|Capt|Lt|Sgt)\.(?=\s|$)/g, function (m, a) { return ABBR[a]; })
      .replace(/\bSt\.(?=\s+[A-Z])/g, 'Saint')
      .replace(/\bNo\.(?=\s*\d)/g, 'number')
      .replace(/[\[\]{}<>]/g, ' ').replace(/[#@=_~^|\\\/]/g, ' ')
      .normalize('NFKD')
      .replace(/\s+/g, ' ')
      .replace(/ ,/g, ',')
      .trim();
    var out = '';
    for (var i = 0; i < t.length; i++) { var c = t.charAt(i); if (VOCAB[c] !== undefined) out += c; }
    out = out.replace(/\s+/g, ' ').trim();
    // a sentence that just stops is read as cut off: give it its full stop
    if (out && !/[.!?,;:'")]$/.test(out)) out += '.';
    return out;
  }
  function textToIds(t) {
    var ids = new BigInt64Array(t.length);
    for (var i = 0; i < t.length; i++) ids[i] = BigInt(VOCAB[t.charAt(i)]);
    return ids;
  }

  // Standard normal noise (Box-Muller).
  function randn(n) {
    var a = new Float32Array(n);
    for (var i = 0; i < n; i += 2) {
      var u = 1 - Math.random(), v = Math.random(), r = Math.sqrt(-2 * Math.log(u));
      a[i] = r * Math.cos(6.283185307179586 * v);
      if (i + 1 < n) a[i + 1] = r * Math.sin(6.283185307179586 * v);
    }
    return a;
  }
  // A tensor of the type the model asks for (its integer inputs are int64).
  function typed(sess, name, values, dims) {
    var type = 'float32';
    try {
      var names = sess.inputNames || [], meta = sess.inputMetadata || [];
      var i = names.indexOf(name);
      if (i >= 0 && meta[i] && meta[i].type) type = meta[i].type;
    } catch (e) { /* keep the default */ }
    if (type === 'int64') return new ort.Tensor('int64', BigInt64Array.from(values, function (v) { return BigInt(Math.round(v)); }), dims);
    if (type === 'int32') return new ort.Tensor('int32', Int32Array.from(values), dims);
    return new ort.Tensor('float32', Float32Array.from(values), dims);
  }
  function fill(n, v) { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = v; return a; }

  async function synth(m) {
    var text = normalizeText(m.text);
    if (!/[A-Za-z0-9]/.test(text)) return new Float32Array(0);
    var sv = styles[m.voice] || styles[Object.keys(styles)[0]];
    var steps = Math.max(1, Math.min(10, Math.round(m.steps || 3)));
    var speed = m.speed > 0 ? m.speed : 1.05;
    var n = text.length;
    var style = new ort.Tensor('float32', sv, [1, sv.length / STYLE_DIM, STYLE_DIM]);
    var mask = typed(S.enc, 'attention_mask', fill(n, 1), [1, n]);
    var enc = await S.enc.run({ input_ids: new ort.Tensor('int64', textToIds(text), [1, n]), attention_mask: mask, style: style });
    var dur = enc.durations.data, dmax = 0;
    for (var i = 0; i < dur.length; i++) if (dur[i] / speed > dmax) dmax = dur[i] / speed;
    var chunk = BASE_CHUNK * COMPRESS;
    var len = Math.max(1, Math.floor((dmax * RATE + chunk - 1) / chunk));
    var C = LATENT_DIM * COMPRESS;
    var lat = new ort.Tensor('float32', randn(C * len), [1, C, len]);
    var lmask = typed(S.den, 'latent_mask', fill(len, 1), [1, len]);
    var nsteps = typed(S.den, 'num_inference_steps', [steps], [1]);
    var dmask = typed(S.den, 'attention_mask', fill(n, 1), [1, n]);
    for (var st = 0; st < steps; st++) {
      var r = await S.den.run({
        style: style, noisy_latents: lat, latent_mask: lmask, encoder_outputs: enc.last_hidden_state,
        attention_mask: dmask, timestep: typed(S.den, 'timestep', [st], [1]), num_inference_steps: nsteps,
      });
      lat = r.denoised_latents;
    }
    var out = await S.dec.run({ latents: lat });
    var w = out.waveform.data;
    // only as long as the model said the speech is (the rest of the last block is silence or worse)
    var keep = Math.min(w.length, Math.ceil(dmax * RATE));
    return new Float32Array(w.subarray(0, keep));   // own copy -> transferable
  }

  // One inference at a time.
  async function pump() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length) {
        var m = queue.shift();
        try {
          var pcm = await synth(m);
          post({ type: 'audio', id: m.id, pcm: pcm, sampleRate: RATE }, [pcm.buffer]);
        } catch (e) {
          post({ type: 'synth-error', id: m.id, message: errMsg(e) });
        }
      }
    } finally {
      busy = false;
    }
  }

  function initCrashed(msg) {
    if (!initP || ready) return;
    initP = null;
    post({ type: 'error', message: msg || 'Studio voice failed to start' });
  }
  self.addEventListener('error', function (e) { initCrashed(e && e.message); });
  self.addEventListener('unhandledrejection', function (e) { initCrashed(errMsg(e && e.reason)); });

  self.onmessage = function (e) {
    var m = e.data || {};
    if (m.type === 'init') {
      if (!initP) {
        initP = init(m).then(function (info) {
          ready = true;
          post({ type: 'ready', sampleRate: info.sampleRate, voices: info.voices });
        }, function (err) {
          initP = null;
          post({ type: 'error', message: errMsg(err) });
        });
      }
    } else if (m.type === 'synth') {
      queue.push(m);
      if (ready) pump();
      else if (initP) initP.then(function () { if (ready) pump(); });
    } else if (m.type === 'cancel') {
      queue.length = 0;
    }
  };

  // Exposed for tests only (harmless in the browser).
  self.__ttsStTest = { normalizeText: normalizeText };
})();
