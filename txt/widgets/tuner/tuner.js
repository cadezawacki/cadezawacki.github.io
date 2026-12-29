/* Tuner & Metronome — a chromatic and instrument tuner on the microphone, and a metronome that keeps time.
 * Pitch: YIN on a quarter-rate copy finds the period (27–1500 Hz, safe from octave errors), then the
 * difference function at the full rate around it gives the period to a fraction of a sample (parabola),
 * so a clean tone is read to well under a cent. A median of the last readings keeps the needle calm.
 * Metronome: clicks are scheduled ahead on the audio clock, a little at a time; the dots follow that clock.
 * Detection, notes, tunings and the beat clock need no page: node txt/widgets/tuner/tuner.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Pitch
  // =========================================================================
  const FMIN = 27, FMAX = 1500;
  // YIN's cumulative mean normalized difference, d'(τ) for τ in [0, tmax], over w samples of x
  function cmnd(x, w, tmax) {
    const d = new Float32Array(tmax + 1), raw = new Float32Array(tmax + 1); let run = 0; d[0] = 1;
    for (let t = 1; t <= tmax; t++) {
      let s = 0; for (let i = 0; i < w; i++) { const v = x[i] - x[i + t]; s += v * v; }
      run += s; raw[t] = s; d[t] = run ? s * t / run : 1;
    }
    d.raw = raw;
    return d;
  }
  // the plain difference at one lag, full rate
  function diff(x, w, t) { let s = 0; for (let i = 0; i < w; i++) { const v = x[i] - x[i + t]; s += v * v; } return s; }
  const vertex = (a, b, c) => { const den = a - 2 * b + c; return den > 0 ? K.clamp(0.5 * (a - c) / den, -0.5, 0.5) : 0; };
  // → { f: Hz, clarity: 0…1, rms } or null when there is no clear pitch (or too little sound)
  function detect(buf, sr, o) {
    o = o || {};
    const n = buf.length, fmin = o.fmin || FMIN, fmax = o.fmax || FMAX;
    let rms = 0; for (let i = 0; i < n; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / n);
    if (rms < (o.gate || 0.004)) return null;
    // a quarter-rate copy (two box filters, then every q-th sample): cheap and good enough to find the period
    const q = Math.max(1, Math.round(sr / 11025)), m = Math.floor(n / q) - 2, y = new Float32Array(m), srq = sr / q;
    for (let j = 0; j < m; j++) { let s = 0; for (let k = 0; k < 2 * q; k++) s += buf[j * q + k] * (k < q ? k + 1 : 2 * q - k); y[j] = s; }
    const tmax = Math.min(Math.floor(srq / fmin) + 2, Math.floor(m / 2)), tmin = Math.max(2, Math.floor(srq / fmax) - 1), w = m - tmax;
    if (w < tmax * 0.6) return null;
    const d = cmnd(y, w, tmax);
    let t = -1;
    let dmin = 1; for (let i = tmin; i < tmax; i++) if (d[i] < dmin) dmin = d[i];
    const thr = Math.min(0.15, dmin + 0.05);                   // the first dip that is nearly as deep as the deepest
    for (let i = tmin; i < tmax; i++) if (d[i] < thr) { while (i + 1 < tmax && d[i + 1] < d[i]) i++; t = i; break; }
    if (t < 0) { let best = tmin; for (let i = tmin; i < tmax; i++) if (d[i] < d[best]) best = i; if (d[best] > 0.35) return null; t = best; }
    const clarity = 1 - d[t];
    // the period at the full rate: the least difference near it, and the parabola through its neighbors
    const near = tc => {
      const lo = Math.max(2, Math.floor(tc * 0.97 - 2 * q)), hi = Math.ceil(tc * 1.03 + 2 * q), W = Math.min(n - hi - 2, Math.max(2048, Math.round(hi * 2.2)));
      if (W < hi * 0.5 || lo >= hi) return null;
      let bi = lo, bv = Infinity; const vals = new Float64Array(hi - lo + 3);
      for (let i = lo - 1; i <= hi + 1; i++) { const v = diff(buf, W, i); vals[i - lo + 1] = v; if (i >= lo && i <= hi && v < bv) { bv = v; bi = i; } }
      const a = vals[bi - lo], b = vals[bi - lo + 1], c = vals[bi - lo + 2], den = a - 2 * b + c;
      return { T: bi + vertex(a, b, c), v: (den > 0 ? b - (a - c) * (a - c) / (8 * den) : b) / W };
    };
    let best = near((t + vertex(d[t - 1], d[t], d[t + 1] === undefined ? d[t] : d[t + 1])) * q);
    if (!best) return null;
    // half the period just as alike (the quarter-rate copy can miss a high note): the note is an octave higher
    // a third of the period just as alike: the quarter-rate copy hit three periods (a strong third harmonic, a high note)
    if (best.T / 3 >= sr / fmax * 0.97) { const h = near(best.T / 3); if (h && Math.abs(h.T * 3 / best.T - 1) < 0.015 && h.v < best.v * 2 + rms * rms * 0.01) best = h; }
    for (let k = 0; k < 2 && best.T / 2 >= sr / fmax * 0.97; k++) { const h = near(best.T / 2); if (h && Math.abs(h.T * 2 / best.T - 1) < 0.015 && h.v < best.v * 2 + rms * rms * 0.01) best = h; else break; }
    // a whole period much more alike than the one found: its odd harmonics were weak, the note is an octave lower
    for (let k = 0; k < 2 && best.v > rms * rms * 0.06; k++) { const two = best.T * 2 < n / 2 - 4 && best.T * 2 / sr < 1 / fmin * 1.03 && near(best.T * 2); if (two && Math.abs(two.T / 2 / best.T - 1) < 0.015 && two.v < best.v * 0.4) best = two; else break; }
    const f = sr / best.T;
    return f >= fmin * 0.97 && f <= fmax * 1.03 ? { f, clarity, rms } : null;
  }
  // the median of the last few readings (in cents, so that it is fair up and down); a jump of a note starts over
  function Calm(size) {
    let list = [];
    return { add(f) { if (!f) { list = []; return null; } const c = 1200 * Math.log2(f); if (list.length && Math.abs(c - list[list.length - 1]) > 80) list = []; list.push(c); if (list.length > (size || 5)) list.shift(); const s = list.slice().sort((a, b) => a - b); return Math.pow(2, s[s.length >> 1] / 1200); }, clear() { list = []; }, get n() { return list.length; } };
  }

  // =========================================================================
  // Notes and instruments
  // =========================================================================
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const freq = (midi, a4) => (a4 || 440) * Math.pow(2, (midi - 69) / 12);
  const cents = (f, g) => 1200 * Math.log2(f / g);
  const noteName = midi => NAMES[((midi % 12) + 12) % 12];
  const octave = midi => Math.floor(midi / 12) - 1;
  const label = midi => noteName(midi) + octave(midi);
  // → { midi, name, oct, cents } of the nearest note
  function nearest(f, a4) { const x = 69 + 12 * Math.log2(f / (a4 || 440)), midi = Math.round(x); return { midi, name: noteName(midi), oct: octave(midi), cents: (x - midi) * 100 }; }
  // [id, instrument, tuning, strings low to high as MIDI]
  const TUNINGS = [
    ['chromatic', 'Chromatic', '', []],
    ['guitar', 'Guitar', 'Standard', [40, 45, 50, 55, 59, 64]], ['dropd', 'Guitar', 'Drop D', [38, 45, 50, 55, 59, 64]], ['dadgad', 'Guitar', 'DADGAD', [38, 45, 50, 55, 57, 62]],
    ['halfdown', 'Guitar', 'Half step down', [39, 44, 49, 54, 58, 63]], ['openg', 'Guitar', 'Open G', [38, 43, 50, 55, 59, 62]], ['twelve', 'Guitar', '12-string', [40, 52, 45, 57, 50, 62, 55, 67, 59, 64]],
    ['bass4', 'Bass', '4 strings', [28, 33, 38, 43]], ['bass5', 'Bass', '5 strings', [23, 28, 33, 38, 43]],
    ['ukulele', 'Ukulele', 'GCEA', [67, 60, 64, 69]], ['violin', 'Violin', 'GDAE', [55, 62, 69, 76]], ['viola', 'Viola', 'CGDA', [48, 55, 62, 69]],
    ['cello', 'Cello', 'CGDA', [36, 43, 50, 57]], ['mandolin', 'Mandolin', 'GDAE', [55, 62, 69, 76]], ['banjo', 'Banjo', 'Open G', [67, 50, 55, 59, 62]]
  ];
  const tuning = id => TUNINGS.find(t => t[0] === id) || TUNINGS[1];
  // the string nearest to f (cents), staying with the one before unless another is clearly nearer
  function pickString(f, strings, a4, was) {
    if (!strings.length) return -1;
    let best = 0, bd = Infinity;
    strings.forEach((m, i) => { const d = Math.abs(cents(f, freq(m, a4))); if (d < bd - 1e-9) { bd = d; best = i; } });
    if (was >= 0 && was < strings.length && strings[was] !== strings[best] && Math.abs(cents(f, freq(strings[was], a4))) < bd + 60) return was;
    return best;
  }

  // =========================================================================
  // The metronome's clock: where each click falls, exactly
  // =========================================================================
  const TEMPI = [[40, 'Grave'], [60, 'Largo'], [66, 'Larghetto'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto'], [999, 'Prestissimo']];
  const tempoName = bpm => (TEMPI.find(t => bpm < t[0]) || TEMPI[TEMPI.length - 1])[1];
  const BPM = [30, 300];
  // c: { t: time of this click (s), bar, beat, sub, bpm, t0: when this bar began }
  // cfg: { bpm, beats, sub, ramp: { by, every, to } | null }
  function first(t, cfg) { return { t, t0: t, bar: 0, beat: 0, sub: 0, bpm: cfg.bpm }; }
  function next(c, cfg) {
    let { bar, beat, sub, bpm, t0 } = c;
    const subs = Math.max(1, cfg.sub | 0), beats = Math.max(1, cfg.beats | 0);
    if (++sub >= subs) { sub = 0; if (++beat >= beats) {
      beat = 0; t0 += beats * 60 / bpm; bar++;
      if (cfg.ramp && cfg.ramp.by && bar % Math.max(1, cfg.ramp.every) === 0) bpm = K.clamp(bpm + cfg.ramp.by, BPM[0], cfg.ramp.to || BPM[1]);
      else if (!cfg.ramp) bpm = cfg.bpm;
    } }
    return { t: t0 + (beat * subs + sub) * 60 / bpm / subs, t0, bar, beat, sub, bpm };
  }
  // a new tempo at once: the same place in the bar, the next clicks at the new spacing
  function retime(c, cfg) { const subs = Math.max(1, cfg.sub | 0), bpm = K.clamp(cfg.bpm, BPM[0], BPM[1]); return Object.assign({}, c, { bpm, t0: c.t - (c.beat * subs + c.sub) * 60 / bpm / subs }); }
  // how loud a click is: 2 strong, 1 normal, 0 silent, 0.5 a subdivision
  const level = (c, accents) => { const a = accents[c.beat] == null ? 1 : accents[c.beat]; return c.sub ? (a ? 0.5 : 0) : a; };
  // tap tempo: the median of the last intervals, once two taps agree; a long pause starts over
  function tapped(times) {
    const t = times.slice(-8), iv = []; for (let i = 1; i < t.length; i++) iv.push(t[i] - t[i - 1]);
    let k = iv.length; while (k > 0 && iv[k - 1] < 2.2) k--; const use = iv.slice(k);
    if (!use.length) return null;
    const s = use.slice().sort((a, b) => a - b), med = s[s.length >> 1];
    return Math.round(K.clamp(60 / med, BPM[0], BPM[1]));
  }

  // What is kept (this device): tuning, A4, the metronome's settings
  function clean(raw) {
    const n = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? K.clamp(Math.round(v), a, b) : d);
    const beats = n(raw.beats, 1, 12, 4);
    const acc = Array.from({ length: beats }, (x, i) => { const v = Array.isArray(raw.acc) ? raw.acc[i] : undefined; return v === 0 || v === 1 || v === 2 ? v : i ? 1 : 2; });
    return { tun: TUNINGS.some(t => t[0] === raw.tun) ? raw.tun : 'guitar', a4: n(raw.a4, 415, 466, 440), bpm: n(raw.bpm, BPM[0], BPM[1], 100), beats, sub: n(raw.sub, 1, 4, 1), acc,
      rampBy: n(raw.rampBy, 1, 20, 5), rampEvery: n(raw.rampEvery, 1, 16, 4), ramp: raw.ramp ? 1 : 0, tab: raw.tab === 'metro' ? 'metro' : 'tuner' };
  }

  const Tuner = { FMIN, FMAX, detect, Calm, NAMES, freq, cents, nearest, label, noteName, octave, TUNINGS, tuning, pickString, tempoName, BPM, first, next, retime, level, tapped, clean };
  if (NODE) { module.exports = Tuner; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('tuner.css');
  const ID = 'tuner', HOLD = 0.5, OK = 4;
  const SUBS = [[1, '1', 'Quarter notes'], [2, '2', 'Eighth notes'], [3, '3', 'Triplets'], [4, '4', 'Sixteenth notes']];
  const fmtHz = f => (f < 100 ? f.toFixed(2) : f.toFixed(1)) + ' Hz';

  function open() {
    const F = K.panel({
      id: ID, title: '🎸 Tuner & Metronome', size: [420, 680],
      html: `
        <div class="ck-seg tabs tu-tabs" role="tablist"><button type="button" role="tab" data-tab="tuner">Tuner</button><button type="button" role="tab" data-tab="metro">Metronome</button></div>
        <div class="tu-page tu-tuner">
          <div class="tu-top"><button class="ck-b sm tu-inst" data-act="inst" aria-label="Instrument"></button><button class="ck-b sm bare tu-a4" data-act="a4" aria-label="Reference pitch"></button></div>
          <div class="ck-stage tu-gauge"><canvas role="img" aria-label="Tuner"></canvas><div class="tu-ask" hidden></div></div>
          <div class="tu-strings" role="group" aria-label="Strings"></div>
          <div class="ck-bar"><button class="ck-tool go tu-listen" data-act="listen">${K.icon('mic')}<span>Listen</span></button></div>
        </div>
        <div class="tu-page tu-metro">
          <div class="tu-tempo">
            <button class="ck-b sq tu-pm" data-pm="-1" aria-label="Slower">${K.icon('minus')}</button>
            <div class="tu-bpm ck-hold" role="spinbutton" aria-label="Beats per minute" tabindex="0"><b data-v="bpm">100</b><span><span data-v="name">Andante</span> · bpm</span></div>
            <button class="ck-b sq tu-pm" data-pm="1" aria-label="Faster">${K.icon('plus')}</button>
          </div>
          <input class="ck-range tu-slider" type="range" min="30" max="300" step="1" aria-label="Tempo">
          <div class="tu-dots" role="group" aria-label="Beats: tap to change the accent"></div>
          <div class="tu-set">
            <div class="tu-line"><span class="ck-k">Beats</span><span data-x="beats"></span></div>
            <div class="tu-line"><span class="ck-k">Clicks per beat</span><span data-x="sub"></span></div>
            <div class="tu-line tu-ramp"><span data-x="ramp"></span><span class="tu-rampset" data-x="rampset"></span></div>
          </div>
          <div class="ck-bar"><button class="ck-tool" data-act="tap">${K.icon('hand')}<span>Tap</span></button><button class="ck-tool go tu-run" data-act="run">${K.icon('play')}<span>Start</span></button></div>
        </div>`,
      more: () => [{ label: 'Reference A4 (' + S.a4 + ' Hz)', icon: 'sliders', run: a4Sheet }, { label: 'Instrument…', icon: 'note', run: instSheet }],
      help: `<p><b>Tuner:</b> tap Listen and play one string. The note shows large; the needle says how many cents it is off. Green with a check means really in tune.</p>
        <p>The nearest string is chosen by itself. Tap a string to tune to it (then it says up or down); touch and hold a string to hear it.</p>
        <p><b>Metronome:</b> − and + (hold to run), drag the number or the slider, or tap the tempo. Tap a beat dot for strong, normal or silent.</p>
        <p>It keeps playing when the panel is minimized. Speed up adds a little every few bars.</p>
        <p><kbd>Space</kbd> listen or start &nbsp; <kbd>←</kbd> <kbd>→</kbd> tempo &nbsp; <kbd>T</kbd> tap</p>`,
      helpTitle: 'How it works',
      layout, keys,
      pause: () => { if (mic) { stopMic(); wasOn = true; } },
      resume: () => { if (wasOn && S.tab === 'tuner' && !F.busy) { wasOn = false; listen(); } },
      save: () => keep(), close: () => { tone(-1); stopMetro(); }
    });
    if (!F) return;
    const P = K.prefs(ID, { s: null });
    const S = clean(P.s || {});
    const keep = () => P.set('s', S);
    const C = F.canvas(F.q('.tu-gauge canvas'));
    let mic = null, an = null, buf = null, wasOn = false, starting = false, calm = Calm(5), heard = null, shownC = 0, target = -1, auto = -1, okSince = 0, tuned = {}, lastSay = 0, quietSince = 0;
    const L = F.loop(step, false);

    // ---- tabs
    function tab(t) {
      S.tab = t; keep();
      F.qa('.tu-tabs button').forEach(b => { b.setAttribute('aria-checked', b.dataset.tab === t); b.setAttribute('aria-selected', b.dataset.tab === t); });
      F.q('.tu-tuner').hidden = t !== 'tuner'; F.q('.tu-metro').hidden = t !== 'metro';
      if (t !== 'tuner' && mic) stopMic();                    // the microphone only while the tuner is in front
      if (t === 'tuner') { drawGauge(); strings(); } else metroView();
    }
    F.on(F.q('.tu-tabs'), 'click', e => { const b = e.target.closest('[data-tab]'); if (b) tab(b.dataset.tab); });

    // =========================================================================
    // Tuner
    // =========================================================================
    const tun = () => tuning(S.tun), strs = () => tun()[3];
    function topRow() {
      const t = tun(); F.q('.tu-inst').innerHTML = `<span>${t[1]}${t[2] ? ' · ' + t[2] : ''}</span>${K.icon('down')}`;
      F.q('.tu-a4').textContent = 'A4 = ' + S.a4 + ' Hz';
    }
    function strings() {
      const box = F.q('.tu-strings'), s = strs(), cur = target >= 0 ? target : auto;
      box.hidden = !s.length;
      box.innerHTML = s.map((m, i) => `<button type="button" class="tu-str${i === cur ? ' on' : ''}${tuned[S.tun + i] ? ' done' : ''}" data-s="${i}" aria-pressed="${i === target}" aria-label="${label(m)}${tuned[S.tun + i] ? ', in tune' : ''}"><b>${noteName(m)}</b><small>${octave(m)}</small>${tuned[S.tun + i] ? K.icon('check') : ''}</button>`).join('')
        + (s.length ? `<button type="button" class="tu-str tu-auto${target < 0 ? ' on' : ''}" data-s="-1" aria-pressed="${target < 0}" aria-label="Choose the string by itself"><b>Auto</b></button>` : '');
      box.style.setProperty('--n', s.length + 1);
    }
    // a tap chooses the string, a hold plays it
    let holdT = 0, held = false;
    F.on(F.q('.tu-strings'), 'pointerdown', e => { const b = e.target.closest('[data-s]'); if (!b || +b.dataset.s < 0) return; held = false; clearTimeout(holdT); holdT = setTimeout(() => { held = true; tone(+b.dataset.s); F.buzz(6); F.coach.done(); }, 380); });
    F.on(F.q('.tu-strings'), 'pointerup pointercancel pointerleave', () => { clearTimeout(holdT); if (held) tone(-1); });
    F.off(() => clearTimeout(holdT));
    F.on(F.q('.tu-strings'), 'click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      if (held) { held = false; return; }
      const i = +b.dataset.s; target = i === target ? -1 : i; okSince = 0; strings(); drawGauge();
      F.say(target < 0 ? 'Strings chosen by themselves' : 'Tuning to ' + label(strs()[target]));
      if (!mic && target >= 0) listen();
    });
    F.on(F.q('.tu-strings'), 'contextmenu', e => e.preventDefault());
    let osc = null;
    function tone(i) {
      const a = K.audio(); if (!a) return;
      if (osc) { const o = osc; osc = null; try { o.g.gain.cancelScheduledValues(a.currentTime); o.g.gain.setTargetAtTime(0.0001, a.currentTime, 0.05); o.o.stop(a.currentTime + 0.4); } catch (e) {} }
      if (i < 0) return;
      try {
        const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), hz = freq(strs()[i], S.a4);
        o.type = 'sawtooth'; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.value = Math.min(6000, hz * 5); f.Q.value = 0.7;
        g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.16, a.currentTime + 0.02);
        o.connect(f); f.connect(g); g.connect(a.destination); o.start(); osc = { o, g };
      } catch (e) {}
    }

    function listen() {
      F.coach.done();
      if (mic || starting) { if (mic) { stopMic(); F.say('Tuner off'); } return; }
      starting = true; ask('');
      F.mic().then(m => {
        starting = false;
        if (S.tab !== 'tuner' || !F.open) { m.end(); return; }
        mic = m; an = m.ac.createAnalyser(); an.fftSize = 8192; m.source.connect(an); buf = new Float32Array(an.fftSize);
        calm.clear(); heard = null; listenBtn(); F.q('.tu-ask').hidden = true; L.start(); F.say('Listening');
      }, e => { starting = false; ask(e.say || 'The microphone didn’t start.'); listenBtn(); });
    }
    function stopMic() { if (mic) { try { an.disconnect(); } catch (e) {} mic.end(); } mic = null; an = null; heard = null; calm.clear(); listenBtn(); drawGauge(); if (!running) L.stop(); }
    F.every(() => {
      if (!mic || !an) return;
      an.getFloatTimeDomainData(buf);
      const r = detect(buf, mic.ac.sampleRate), now = performance.now() / 1000;
      if (r && r.clarity > 0.8) { heard = { f: calm.add(r.f), at: now, rms: r.rms }; quietSince = 0; }
      else if (heard && now - heard.at > 0.6) { heard = null; calm.clear(); okSince = 0; }
    }, 50);
    function listenBtn() { const b = F.q('.tu-listen'); b.innerHTML = K.icon(mic ? 'stop' : 'mic') + '<span>' + (mic ? 'Stop' : starting ? 'Starting…' : 'Listen') + '</span>'; b.setAttribute('aria-pressed', !!mic); F.q('.tu-gauge').classList.toggle('off', !mic); }
    function ask(err) { const a = F.q('.tu-ask'); a.hidden = !err; if (err) a.innerHTML = `${K.icon('mic')}<p>${K.esc(err)}</p><button class="ck-b soft" data-act="listen">Try again</button>`; }

    // what is measured against what: → { name, oct, cents, hz (aimed at), str }
    function reading() {
      if (!heard) return null;
      const s = strs(), f = heard.f;
      if (!s.length) { const n = nearest(f, S.a4); return { name: n.name, oct: n.oct, cents: n.cents, f, str: -1 }; }
      const i = target >= 0 ? target : (auto = pickString(f, s, S.a4, auto)), m = s[i];
      return { name: noteName(m), oct: octave(m), cents: cents(f, freq(m, S.a4)), f, str: i };
    }
    function step(dt) {
      const r = mic && reading(), now = performance.now() / 1000;
      if (r) {
        shownC += (K.clamp(r.cents, -60, 60) - shownC) * (K.still() ? 1 : Math.min(1, dt * 12));
        if (Math.abs(r.cents) <= OK) { if (!okSince) okSince = now; } else okSince = 0;
        const good = okSince && now - okSince >= HOLD;
        if (good && r.str >= 0 && !tuned[S.tun + r.str]) { tuned[S.tun + r.str] = 1; F.buzz(12); strings(); F.say(label(strs()[r.str]) + ' in tune'); }
        if (r.str >= 0 && target < 0) { const b = F.q('.tu-str.on'); if (!b || +b.dataset.s !== r.str) strings(); }
        if (now - lastSay > 2.5) { lastSay = now; F.say(r.name + (r.oct != null ? r.oct : '') + ' ' + (good ? 'in tune' : (r.cents > 0 ? 'plus ' : 'minus ') + Math.abs(Math.round(r.cents)) + ' cents')); }
      } else { okSince = 0; shownC += (0 - shownC) * Math.min(1, dt * 4); }
      drawGauge(r);
      if (!mic && !running && Math.abs(shownC) < 0.05) L.stop();
    }
    // the arc: ±50 cents, ticks every 10, the ±4 zone; the note large under the needle
    function drawGauge(r) {
      if (S.tab !== 'tuner') return;
      const st = F.q('.tu-gauge'), w = st.clientWidth, h = st.clientHeight; if (!w || !h) return;
      C.size(w, h); const g = C.clear(), col = K.colors();
      if (r === undefined) r = mic && reading();
      const R = Math.max(70, Math.min(w / 2 - 30, (h - 96) / 1.0, 230)), cx = w / 2, cy = Math.max(30 + R, (h - R - 96) / 2 + 30 + R), A = 1.05, ang = c => -Math.PI / 2 + (c / 50) * A;
      const now = performance.now() / 1000, good = r && okSince && now - okSince >= HOLD, live = !!r;
      // the zone
      g.lineCap = 'round';
      g.strokeStyle = K.alpha(col.text, 0.07); g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, R, ang(-50), ang(50)); g.stroke();
      g.strokeStyle = K.alpha(col.success, good ? 0.55 : 0.28); g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, R, ang(-OK), ang(OK)); g.stroke();
      // ticks
      for (let c = -50; c <= 50; c += 5) {
        const a = ang(c), big = c % 10 === 0, l = c === 0 ? 18 : big ? 12 : 6;
        g.strokeStyle = K.alpha(col.text, c === 0 ? 0.7 : big ? 0.38 : 0.2); g.lineWidth = c === 0 ? 2.5 : 1.5;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * (R + 10), cy + Math.sin(a) * (R + 10)); g.lineTo(cx + Math.cos(a) * (R + 10 - l), cy + Math.sin(a) * (R + 10 - l)); g.stroke();
        if (big && c && R > 90) { g.fillStyle = col.faint; g.font = '600 10px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((c > 0 ? '+' : '') + c, cx + Math.cos(a) * (R + 22), cy + Math.sin(a) * (R + 22)); }
      }
      // the needle
      const a = ang(K.clamp(shownC, -52, 52));
      g.strokeStyle = !live ? K.alpha(col.text, 0.18) : good ? col.success : col.text; g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62); g.lineTo(cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4)); g.stroke();
      g.beginPath(); g.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 5, 0, 7); g.fill();
      // the note, its octave, cents and what to do
      const big = Math.round(K.clamp(R * 0.5, 40, 112)), ny = cy - R * 0.06;
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if (r) {
        g.fillStyle = good ? col.success : col.text; g.font = '750 ' + big + 'px ' + col.font; const nw = g.measureText(r.name).width;
        g.fillText(r.name, cx - big * 0.08, ny);
        g.font = '650 ' + Math.round(big * 0.34) + 'px ' + col.font; g.fillStyle = col.muted; g.textAlign = 'left'; g.fillText(r.oct, cx - big * 0.08 + nw / 2 + 3, ny);
        g.textAlign = 'center'; g.font = '700 15px ' + col.font; g.fillStyle = good ? col.success : col.text;
        const off = Math.round(r.cents), say = good ? 'In tune' : Math.abs(r.cents) <= OK ? 'Hold it' : target >= 0 || Math.abs(r.cents) > 50 ? (r.cents < 0 ? 'Tune up' : 'Tune down') : (off > 0 ? '+' : '') + off + ' cents';
        if (good) { g.strokeStyle = col.success; g.lineWidth = 3; const tw = g.measureText(say).width, x = cx - tw / 2 - 14, y = ny + 30; g.beginPath(); g.moveTo(x - 6, y - 5); g.lineTo(x - 2, y - 1); g.lineTo(x + 5, y - 9); g.stroke(); }
        g.fillText(say + (good || Math.abs(r.cents) <= OK || say.endsWith('cents') || Math.abs(off) > 50 ? '' : '  ' + (off > 0 ? '+' : '') + off), cx, ny + 34);
        g.font = '500 12px ' + col.font; g.fillStyle = col.muted; g.fillText(fmtHz(r.f), cx, ny + 56);
      } else {
        g.fillStyle = K.alpha(col.text, 0.16); g.font = '750 ' + big + 'px ' + col.font; if (target >= 0) g.fillText(noteName(strs()[target]), cx, ny);
        g.font = '600 13px ' + col.font; g.fillStyle = col.muted; g.fillText(mic ? 'Play a note' : starting ? '' : target >= 0 ? label(strs()[target]) + ' · ' + fmtHz(freq(strs()[target], S.a4)) : 'Tap Listen to tune', cx, ny + 34);
      }
      C.el.setAttribute('aria-label', r ? r.name + r.oct + ', ' + Math.round(r.cents) + ' cents' : 'Tuner');
    }
    function instSheet() {
      let group = '';
      const sh = F.sheet({ title: 'Instrument', html: '<div class="ck-list tu-insts">' + TUNINGS.map(t => { const head = t[1] !== group && t[3].length ? '<span class="ck-k tu-group">' + t[1] + '</span>' : ''; group = t[1]; return head + `<button class="ck-row" data-t="${t[0]}" aria-pressed="${t[0] === S.tun}"><span class="main"><span>${t[2] || t[1]}</span>${t[3].length ? '<span class="sub">' + t[3].map(noteName).join(' ') + '</span>' : '<span class="sub">Any note</span>'}</span>${t[0] === S.tun ? K.icon('check') : ''}</button>`; }).join('') + '</div>' });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; S.tun = b.dataset.t; target = auto = -1; tuned = {}; keep(); topRow(); strings(); drawGauge(); sh.close(); });
      const on = sh.q('[aria-pressed="true"]'); if (on) on.scrollIntoView({ block: 'center' });
    }
    function a4Sheet() {
      const st = K.stepper({ value: S.a4, min: 415, max: 466, step: 1, label: 'A4', show: v => v + ' Hz', onChange: v => { S.a4 = v; keep(); topRow(); } });
      F.sheet({ title: 'Reference pitch', node: K.el('div', { class: 'tu-a4set' }, [K.el('span', {}, 'A4'), st, K.el('button', { class: 'ck-b sm bare', type: 'button', onclick: () => { st.set(440); S.a4 = 440; keep(); topRow(); } }, '440')]), buttons: [{ label: 'Done', go: true }] });
    }

    // =========================================================================
    // Metronome
    // =========================================================================
    let running = false, clock = null, queue = [], lastShown = null, taps = [], pulse = 0, master = null;
    const cfg = () => ({ bpm: S.bpm, beats: S.beats, sub: S.sub, ramp: S.ramp ? { by: S.rampBy, every: S.rampEvery, to: 300 } : null });
    const beatsSt = K.stepper({ value: S.beats, min: 1, max: 12, step: 1, label: 'Beats in a bar', onChange: v => { S.beats = v; S.acc = clean(S).acc; keep(); dots(); } });
    const subSeg = K.seg({ options: SUBS.map(x => [x[0], x[1], null, x[2]]), value: S.sub, label: 'Clicks per beat', onChange: v => { S.sub = v; keep(); if (clock) clock = retime(clock, cfg()); } });
    const rampTg = K.toggle({ label: 'Speed up', value: !!S.ramp, onChange: on => { S.ramp = on ? 1 : 0; keep(); rampView(); } });
    const byIn = K.stepper({ value: S.rampBy, min: 1, max: 20, step: 1, label: 'More each time', show: v => '+' + v, onChange: v => { S.rampBy = v; keep(); rampView(); } });
    const evIn = K.stepper({ value: S.rampEvery, min: 1, max: 16, step: 1, label: 'Every so many bars', show: v => v + (v === 1 ? ' bar' : ' bars'), onChange: v => { S.rampEvery = v; keep(); rampView(); } });
    F.q('[data-x="beats"]').append(beatsSt); F.q('[data-x="sub"]').append(subSeg); F.q('[data-x="ramp"]').append(rampTg); F.q('[data-x="rampset"]').append(byIn, evIn);
    function rampView() { F.q('[data-x="rampset"]').hidden = !S.ramp; }
    function metroView() { tempoView(); dots(); rampView(); runBtn(); }
    function tempoView(b) {
      b = b || (running && lastShown ? lastShown.bpm : S.bpm);
      F.q('[data-v="bpm"]').textContent = Math.round(b); F.q('[data-v="name"]').textContent = tempoName(b);
      F.q('.tu-bpm').setAttribute('aria-valuenow', Math.round(b)); F.q('.tu-slider').value = S.bpm;
    }
    function setBpm(v, quiet) {
      v = K.clamp(Math.round(v), BPM[0], BPM[1]); if (v === S.bpm) return;
      S.bpm = v; keep(); if (clock) clock = retime(clock, cfg()); tempoView(v); if (!quiet) F.say(v + ' beats per minute');
    }
    function dots() {
      const box = F.q('.tu-dots'), n = S.beats;
      box.innerHTML = S.acc.map((a, i) => `<button type="button" class="tu-dot a${a}" data-b="${i}" aria-label="Beat ${i + 1}: ${['silent', 'normal', 'strong'][a]}"><i></i></button>`).join('');
      box.style.setProperty('--n', n);
    }
    F.on(F.q('.tu-dots'), 'click', e => { const b = e.target.closest('[data-b]'); if (!b) return; const i = +b.dataset.b; S.acc[i] = (S.acc[i] + 2) % 3; keep(); dots(); F.buzz(5); });
    F.on(F.q('.tu-slider'), 'input', e => setBpm(+e.target.value, true));
    F.on(F.q('.tu-slider'), 'change', () => F.say(S.bpm + ' beats per minute'));
    // − and +: once a tap, faster and faster while held
    F.qa('.tu-pm').forEach(b => {
      let t = 0; const d = +b.dataset.pm, stop = () => { clearTimeout(t); t = 0; };
      F.on(b, 'pointerdown', e => { if (e.button) return; let ms = 420, n = 0; const again = () => { n++; setBpm(S.bpm + d * (n > 12 ? 5 : 1), true); ms = Math.max(60, ms * 0.8); t = setTimeout(again, ms); }; stop(); t = setTimeout(again, ms); });
      F.on(b, 'pointerup pointerleave pointercancel', stop); F.off(stop);
      F.on(b, 'click', () => setBpm(S.bpm + d));
    });
    // a finger on the number: sideways or up and down, a beat every 6 px
    let from = 0;
    F.off(K.drag(F.q('.tu-bpm'), { down: () => { from = S.bpm; }, move: p => { if (p.moved) setBpm(from + Math.round((p.dx - p.dy) / 6), true); }, up: p => { if (p.moved) F.say(S.bpm + ' beats per minute'); } }));
    function tap() {
      const t = performance.now() / 1000; taps.push(t); taps = taps.slice(-9);
      const b = tapped(taps); if (b) setBpm(b); F.buzz(5);
      const el = F.q('[data-act="tap"]'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    }

    // the scheduler: clicks a little ahead on the audio clock (more while hidden: timers are slow then)
    function click(a, t, lvl) {
      if (!lvl) return;
      const o = a.createOscillator(), g = a.createGain(), f = lvl === 2 ? 1760 : lvl === 1 ? 1320 : 990, peak = lvl === 2 ? 0.9 : lvl === 1 ? 0.55 : 0.28;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06);
    }
    function run() {
      if (running) { stopMetro(); return; }
      const a = K.audio(); if (!a) { F.flash('No sound here'); return; }
      if (!master) { master = a.createGain(); master.gain.value = 0.8; master.connect(a.destination); }
      running = true; clock = first(a.currentTime + 0.08, cfg()); queue = []; lastShown = null;
      sched(); F.awake(true); runBtn(); L.start(); F.say('Started');
    }
    function stopMetro() { if (!running) return; running = false; clock = null; queue = []; lastShown = null; F.awake(false); if (master) { try { master.disconnect(); } catch (e) {} master = null; } if (F.open) { runBtn(); tempoView(); paintBeat(null); } }
    function sched() {
      if (!running) return;
      const a = K.audio(), ahead = document.hidden ? 2.5 : 0.3, c = cfg();
      if (clock.t < a.currentTime - 2) clock = first(a.currentTime + 0.05, Object.assign(c, { bpm: clock.bpm }));      // the clock fell far behind (a sleeping phone): start the bar again
      while (clock.t < a.currentTime + ahead) {
        // a click whose time has passed (the page was busy) is left out: played late it would put the beat off
        if (clock.t >= a.currentTime) {
          const lvl = level(clock, S.acc); click(a, clock.t, lvl); queue.push(Object.assign({ lvl }, clock)); scheduled++;
          if (window.__tunerClicks) window.__tunerClicks.push([clock.t, lvl, clock.beat, clock.sub]);
        }
        clock = next(clock, cfg());
      }
      if (queue.length > 64) queue.splice(0, queue.length - 64);
    }
    let scheduled = 0;
    F.every(sched, 25);
    function paintBeat(q) {
      F.qa('.tu-dot').forEach((d, i) => d.classList.toggle('now', !!q && q.beat === i && !q.sub));
    }
    function stepMetro() {
      if (!running || S.tab !== 'metro') return;
      const a = K.audio(), t = a.currentTime - (a.outputLatency || 0);
      let q = null; while (queue.length && queue[0].t <= t) q = queue.shift();
      if (q) { lastShown = q; if (!q.sub) { paintBeat(q); pulse = q.lvl === 2 ? 1 : q.lvl ? 0.7 : 0; if (S.ramp) tempoView(q.bpm); } }
      pulse *= K.still() ? 0 : 0.86; F.q('.tu-bpm').style.setProperty('--p', pulse.toFixed(3));
    }
    function runBtn() { const b = F.q('.tu-run'); b.innerHTML = K.icon(running ? 'stop' : 'play') + '<span>' + (running ? 'Stop' : 'Start') + '</span>'; b.setAttribute('aria-pressed', running); }
    const tunerStep = step;
    function stepAll(dt) { if (S.tab === 'tuner') tunerStep(dt); stepMetro(); }
    L.stop(); const L2 = F.loop(stepAll, false); L.start = () => L2.start(); L.stop = () => { if (!running && !mic) L2.stop(); };

    // ---- layout, keys
    function layout(w, h) { F.root.classList.toggle('tu-short', h < 600); drawGauge(); }
    function keys(k) {
      if (k === ' ' || k === 'Enter') { if (S.tab === 'tuner') listen(); else run(); return true; }
      if (S.tab === 'metro') {
        if (k === 'ArrowRight' || k === 'ArrowUp' || k === '+' || k === '=') { setBpm(S.bpm + 1); return true; }
        if (k === 'ArrowLeft' || k === 'ArrowDown' || k === '-') { setBpm(S.bpm - 1); return true; }
        if (k === 't') { tap(); return true; }
      } else if (/^[1-9]$/.test(k) && +k <= strs().length) { target = +k - 1 === target ? -1 : +k - 1; strings(); drawGauge(); return true; }
      else if (k === 'a') { target = -1; strings(); drawGauge(); return true; }
      if (k === 'm') { tab(S.tab === 'tuner' ? 'metro' : 'tuner'); return true; }
      return false;
    }
    F.acts({ listen, inst: instSheet, a4: a4Sheet, run, tap });
    F.onTheme(() => drawGauge());
    F.peek = () => ({ tab: S.tab, S, mic: !!mic, tone: !!osc, heard: heard && heard.f, reading: reading(), target, auto, tuned: Object.keys(tuned), running, scheduled, shown: lastShown && { beat: lastShown.beat, bpm: lastShown.bpm } });

    topRow(); listenBtn(); tab(S.tab);
    if (S.tab === 'tuner' && strs().length) { F.coach('Touch and hold a string to hear it'); F.later(() => F.coach.done(), 9000); }
  }

  Cade.registerWidget({
    name: 'Tuner & Metronome',
    description: 'Tune by microphone, chromatic or by string for guitar, bass, ukulele and strings, and a metronome that keeps exact time',
    icon: '🎸',
    tags: 'music,tuner,guitar,ukulele,bass,violin,metronome,tempo,bpm,pitch,chromatic,cello,viola,mandolin,banjo,tap tempo,practice,click,beat',
    open
  });
})();
