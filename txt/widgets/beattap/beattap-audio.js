/* Beat Tap — audio: synthesized instruments, a small mixer and a lookahead
 * scheduler. Everything is made with Web Audio nodes; there are no samples.
 *
 * Drum voices follow the usual analog-machine recipes (a pitch-swept sine
 * kick, a tone + noise snare, six detuned squares for metal) — the same
 * approach as Cade.txt's Beat Maker, rewritten here with kits per style.
 * Melodic voices: bass (saw, pulse, sub, pluck, reese), chords (pad, electric
 * piano, stab, arp, strings, clav) and leads (saw, square, bell, pluck, flute).
 *
 * Mix: four buses (drums, bass, chords, lead) → glue compressor → limiter →
 * master volume → speakers, with a dotted-8th echo sent from the lead.
 *
 * Scheduler: events from buildSong() are queued on the AudioContext clock a
 * quarter second ahead, along a timeline of segments (whole song, a practice
 * section, or that section looped), at the practice rate. Durations stretch
 * with the rate; pitch does not change.
 *
 * window.__BeatTapAudio = { Mixer, Scheduler, click, lowerBound }.
 */
(function (root) {
  'use strict';

  var KITS = {
    analog: { kf0: 155, kf1: 46, kpd: 0.085, kd: 0.42, kv: 1.1, kc: 0.22, st: 190, std: 0.1, sn: 0.95, snd: 0.16, shp: 1400, cld: 0.15, hd: 0.045, ohd: 0.28, hhp: 7400, hv: 0.55, tf: 130, td: 0.28, lp: 0 },
    tight:  { kf0: 175, kf1: 52, kpd: 0.06, kd: 0.3, kv: 1.15, kc: 0.35, st: 230, std: 0.08, sn: 1.1, snd: 0.12, shp: 1900, cld: 0.12, hd: 0.035, ohd: 0.22, hhp: 8200, hv: 0.5, tf: 150, td: 0.22, lp: 0 },
    dusty:  { kf0: 120, kf1: 48, kpd: 0.08, kd: 0.36, kv: 1.15, kc: 0.12, st: 180, std: 0.09, sn: 0.85, snd: 0.18, shp: 900, cld: 0.16, hd: 0.05, ohd: 0.3, hhp: 6000, hv: 0.42, tf: 110, td: 0.3, lp: 3800 },
    brush:  { kf0: 110, kf1: 50, kpd: 0.07, kd: 0.32, kv: 0.85, kc: 0.06, st: 200, std: 0.06, sn: 0.55, snd: 0.24, shp: 1600, cld: 0.14, hd: 0.06, ohd: 0.3, hhp: 6800, hv: 0.36, tf: 120, td: 0.3, lp: 5200 },
    chip:   { kf0: 220, kf1: 55, kpd: 0.07, kd: 0.16, kv: 0.7, kc: 0, st: 300, std: 0.05, sn: 0.8, snd: 0.09, shp: 1800, cld: 0.1, hd: 0.025, ohd: 0.12, hhp: 9000, hv: 0.4, tf: 180, td: 0.14, lp: 0, chip: 1 }
  };

  // ---- per-context resources: noise and "metal" buffers ----
  function resources(ac) {
    if (ac.__btRes) return ac.__btRes;
    var sr = ac.sampleRate, i, k;
    var nb = ac.createBuffer(1, sr, sr), nd = nb.getChannelData(0), seed = 12345;
    for (i = 0; i < nd.length; i++) { seed = (seed * 1103515245 + 12345) >>> 0; nd[i] = (seed / 4294967296) * 2 - 1; }
    var ml = Math.floor(sr * 0.6), mb = ac.createBuffer(1, ml, sr), md = mb.getChannelData(0);
    var F = [205.3, 304.4, 369.6, 522.7, 540, 800], ph = [0.1, 0.4, 0.7, 0.2, 0.5, 0.9];
    for (i = 0; i < ml; i++) {
      var s = 0;
      for (k = 0; k < 6; k++) { ph[k] += F[k] / sr; if (ph[k] >= 1) ph[k] -= 1; s += ph[k] < 0.5 ? 1 : -1; }
      md[i] = s / 6;
    }
    ac.__btRes = { noise: nb, metal: mb };
    return ac.__btRes;
  }

  // ---- node helpers ----
  function gn(ac, v) { var g = ac.createGain(); g.gain.value = v == null ? 1 : v; return g; }
  function bq(ac, type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
  function osc(ac, type, f) { var o = ac.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function perc(p, t, peak, a, d) {
    p.setValueAtTime(0.0001, t);
    p.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    p.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  // attack → decay to sustain → hold until t+len → release. Returns the stop time.
  function gate(p, t, len, peak, a, dcy, sus, rel) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.setTargetAtTime(peak * sus, t + a, dcy);
    var off = t + Math.max(a + 0.005, len);
    p.setTargetAtTime(0, off, rel / 4);
    return off + rel;
  }
  function wire(a) { for (var i = 0; i < a.length - 1; i++) a[i].connect(a[i + 1]); }
  function start(srcs, t, end) { for (var i = 0; i < srcs.length; i++) { srcs[i].start(t); srcs[i].stop(end); } }
  // Disconnect a voice's nodes when its last source ends.
  function done(src, nodes) {
    src.onended = function () {
      src.onended = null;
      for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} }
    };
  }
  function noiseSrc(ac, R, t, dur) {
    var s = ac.createBufferSource();
    s.buffer = R.noise;
    if (dur > 0.9) { s.loop = true; s.start(t, Math.random() * 0.5); } else s.start(t, Math.random() * (1 - dur));
    s.stop(t + dur);
    return s;
  }

  // ===========================================================================
  // Drums: 0 kick, 1 snare, 2 clap, 3 hat, 4 open hat, 5 rim, 6 shaker, 7 tom, 8 crash
  // ===========================================================================
  function vKick(ac, R, out, t, g, K) {
    var o = osc(ac, K.chip ? 'square' : 'sine', K.kf0), a = gn(ac, 0), nodes = [o, a];
    o.frequency.setValueAtTime(K.kf0, t);
    o.frequency.exponentialRampToValueAtTime(K.kf1, t + K.kpd);
    perc(a.gain, t, g * K.kv * (K.chip ? 0.35 : 1), 0.002, K.kd);
    wire([o, a, out]);
    start([o], t, t + K.kd + 0.05);
    if (K.kc > 0) {
      var n = noiseSrc(ac, R, t, 0.02), f = bq(ac, 'highpass', 2600, 0.7), c = gn(ac, 0);
      perc(c.gain, t, g * K.kc, 0.0005, 0.012);
      wire([n, f, c, out]);
      nodes.push(n, f, c);
    }
    done(o, nodes);
  }
  function vSnare(ac, R, out, t, g, K) {
    var nodes = [];
    if (!K.chip) {
      var o = osc(ac, 'triangle', K.st), og = gn(ac, 0);
      o.frequency.setValueAtTime(K.st * 1.5, t);
      o.frequency.exponentialRampToValueAtTime(K.st, t + 0.03);
      perc(og.gain, t, g * 0.45, 0.001, K.std);
      wire([o, og, out]);
      start([o], t, t + K.std + 0.05);
      nodes.push(o, og);
    }
    var n = noiseSrc(ac, R, t, K.snd + 0.05), hp = bq(ac, 'highpass', K.shp, 0.7), lp = bq(ac, 'lowpass', K.lp || 11000, 0.7), ng = gn(ac, 0);
    perc(ng.gain, t, g * K.sn * 0.6, 0.001, K.snd);
    wire([n, hp, lp, ng, out]);
    nodes.push(n, hp, lp, ng);
    done(n, nodes);
  }
  function vClap(ac, R, out, t, g, K) {
    var n = noiseSrc(ac, R, t, 0.05 + K.cld), bp = bq(ac, 'bandpass', 1200, 1.1), a = gn(ac, 0), p = a.gain;
    for (var i = 0; i < 3; i++) {
      var ti = t + i * 0.01;
      p.setValueAtTime(g * 2.4, ti);
      p.exponentialRampToValueAtTime(g * 0.25, ti + 0.009);
    }
    p.setValueAtTime(g * 2, t + 0.03);
    p.exponentialRampToValueAtTime(0.0001, t + 0.03 + K.cld);
    wire([n, bp, a, out]);
    done(n, [n, bp, a]);
  }
  function vHat(ac, R, out, t, g, K, open) {
    var d = open ? K.ohd : K.hd, src, nodes;
    var hp = bq(ac, 'highpass', K.hhp, 0.8), a = gn(ac, 0);
    if (K.chip) {
      src = noiseSrc(ac, R, t, d + 0.02);
      nodes = [src, hp, a];
      src.connect(hp);
    } else {
      var m = ac.createBufferSource(), mg = gn(ac, 0.6), n = noiseSrc(ac, R, t, d + 0.05), ng = gn(ac, 0.5);
      m.buffer = R.metal; m.start(t, Math.random() * 0.2); m.stop(t + d + 0.05);
      m.connect(mg); n.connect(ng); mg.connect(hp); ng.connect(hp);
      src = n; nodes = [m, mg, n, ng, hp, a];
    }
    perc(a.gain, t, g * K.hv * (open ? 0.8 : 1), 0.0008, d);
    hp.connect(a); a.connect(out);
    done(src, nodes);
  }
  function vRim(ac, R, out, t, g, K) {
    var o = osc(ac, 'triangle', K.chip ? 1200 : 1700), o2 = osc(ac, 'square', 480), g2 = gn(ac, 0.2), hp = bq(ac, 'highpass', 400, 0.7), a = gn(ac, 0);
    perc(a.gain, t, g * 0.5, 0.0005, 0.03);
    o.connect(hp); o2.connect(g2); g2.connect(hp); wire([hp, a, out]);
    start([o, o2], t, t + 0.06);
    done(o, [o, o2, g2, hp, a]);
  }
  function vShaker(ac, R, out, t, g) {
    var n = noiseSrc(ac, R, t, 0.08), bp = bq(ac, 'bandpass', 6500, 1.2), a = gn(ac, 0), p = a.gain;
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(g * 0.5, t + 0.012);
    p.exponentialRampToValueAtTime(0.0001, t + 0.07);
    wire([n, bp, a, out]);
    done(n, [n, bp, a]);
  }
  function vTom(ac, R, out, t, g, K) {
    var o = osc(ac, K.chip ? 'square' : 'sine', K.tf), a = gn(ac, 0);
    o.frequency.setValueAtTime(K.tf * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(K.tf * 0.8, t + K.td);
    perc(a.gain, t, g * (K.chip ? 0.35 : 0.9), 0.002, K.td);
    wire([o, a, out]);
    start([o], t, t + K.td + 0.05);
    done(o, [o, a]);
  }
  function vCrash(ac, R, out, t, g, K) {
    var dur = K.chip ? 0.5 : 1.8, n = noiseSrc(ac, R, t, dur), hp = bq(ac, 'highpass', 5000, 0.6), a = gn(ac, 0), nodes = [n, hp, a];
    if (!K.chip) {
      var m = ac.createBufferSource(), mg = gn(ac, 0.45);
      m.buffer = R.metal; m.loop = true; m.playbackRate.value = 1.4; m.start(t); m.stop(t + dur);
      m.connect(mg); mg.connect(hp); nodes.push(m, mg);
    }
    perc(a.gain, t, g * 0.32, 0.002, dur * 0.9);
    n.connect(hp); wire([hp, a, out]);
    done(n, nodes);
  }

  // ===========================================================================
  // Bass
  // ===========================================================================
  function vBass(ac, out, t, len, g, m, type) {
    var f = hz(m), a = gn(ac, 0), nodes = [a], srcs = [], end;
    if (type === 'pulse') {
      var p = osc(ac, 'square', f * 2), lp = bq(ac, 'lowpass', 3500, 0.7);
      end = gate(a.gain, t, len * 0.85, g * 0.16, 0.003, 0.1, 0.8, 0.03);
      wire([p, lp, a]); srcs.push(p); nodes.push(p, lp);
    } else if (type === 'sub') {
      var s1 = osc(ac, 'sine', f), s2 = osc(ac, 'triangle', f * 2), s2g = gn(ac, 0.18);
      end = gate(a.gain, t, len * 0.9, g * 0.55, 0.006, 0.4, 0.8, 0.08);
      s1.connect(a); s2.connect(s2g); s2g.connect(a); srcs.push(s1, s2); nodes.push(s1, s2, s2g);
    } else if (type === 'pluck') {
      var pl = osc(ac, 'sawtooth', f), lp2 = bq(ac, 'lowpass', 2400, 4);
      lp2.frequency.setValueAtTime(2600, t);
      lp2.frequency.exponentialRampToValueAtTime(Math.max(140, f * 2), t + 0.16);
      end = gate(a.gain, t, Math.min(len * 0.8, 0.35), g * 0.34, 0.003, 0.12, 0.5, 0.05);
      wire([pl, lp2, a]); srcs.push(pl); nodes.push(pl, lp2);
    } else if (type === 'reese') {
      var r1 = osc(ac, 'sawtooth', f), r2 = osc(ac, 'sawtooth', f), lp3 = bq(ac, 'lowpass', 520, 1.2);
      r1.detune.value = -14; r2.detune.value = 14;
      end = gate(a.gain, t, len * 0.95, g * 0.3, 0.01, 0.3, 0.85, 0.1);
      r1.connect(lp3); r2.connect(lp3); lp3.connect(a); srcs.push(r1, r2); nodes.push(r1, r2, lp3);
    } else {                                    // saw
      var w1 = osc(ac, 'sawtooth', f), w2 = osc(ac, 'sawtooth', f), lp4 = bq(ac, 'lowpass', 900, 2);
      w1.detune.value = -7; w2.detune.value = 7;
      lp4.frequency.setValueAtTime(2200, t);
      lp4.frequency.exponentialRampToValueAtTime(700, t + 0.12);
      end = gate(a.gain, t, len * 0.85, g * 0.26, 0.004, 0.15, 0.7, 0.05);
      w1.connect(lp4); w2.connect(lp4); lp4.connect(a); srcs.push(w1, w2); nodes.push(w1, w2, lp4);
    }
    a.connect(out);
    start(srcs, t, end);
    done(srcs[0], nodes);
  }

  // ===========================================================================
  // Chords (notes = array of midi)
  // ===========================================================================
  function vChord(ac, out, t, len, g, notes, type) {
    var a = gn(ac, 0), nodes = [a], srcs = [], end, i, n = notes.length, lvl = g / Math.sqrt(n);
    if (type === 'epiano') {
      end = gate(a.gain, t, Math.min(len, 3), lvl * 0.3, 0.004, Math.max(0.25, len * 0.5), 0.35, 0.25);
      for (i = 0; i < n; i++) {
        var f = hz(notes[i]), c = osc(ac, 'sine', f), m = osc(ac, 'sine', f), mg = gn(ac, 0);
        mg.gain.setValueAtTime(f * 1.4, t);
        mg.gain.exponentialRampToValueAtTime(f * 0.12, t + 0.7);
        m.connect(mg); mg.connect(c.frequency); c.connect(a);
        srcs.push(c, m); nodes.push(c, m, mg);
      }
    } else if (type === 'stab' || type === 'clav') {
      var lp = bq(ac, type === 'clav' ? 'bandpass' : 'lowpass', type === 'clav' ? 1600 : 900, type === 'clav' ? 1.4 : 2);
      if (type === 'stab') { lp.frequency.setValueAtTime(3800, t); lp.frequency.exponentialRampToValueAtTime(800, t + 0.2); }
      end = gate(a.gain, t, Math.min(len * 0.8, type === 'clav' ? 0.12 : 0.28), lvl * (type === 'clav' ? 0.5 : 0.3), 0.003, 0.08, 0.5, 0.06);
      for (i = 0; i < n; i++) {
        var so = osc(ac, type === 'clav' ? 'square' : 'sawtooth', hz(notes[i]));
        so.connect(lp); srcs.push(so); nodes.push(so);
      }
      lp.connect(a); nodes.push(lp);
    } else if (type === 'arp') {
      var ap = osc(ac, 'square', hz(notes[0])), alp = bq(ac, 'lowpass', 4200, 0.7);
      end = gate(a.gain, t, Math.min(len * 0.7, 0.12), g * 0.08, 0.002, 0.05, 0.6, 0.03);
      wire([ap, alp, a]); srcs.push(ap); nodes.push(ap, alp);
    } else {                                    // pad / strings
      var str = type === 'strings', plp = bq(ac, 'lowpass', str ? 2600 : 1500, 0.8);
      end = gate(a.gain, t, len, lvl * (str ? 0.2 : 0.22), str ? 0.14 : 0.22, 0.6, 0.85, str ? 0.45 : 0.6);
      for (i = 0; i < n; i++) {
        var p1 = osc(ac, 'sawtooth', hz(notes[i])), p2 = osc(ac, 'sawtooth', hz(notes[i]));
        p1.detune.value = -9; p2.detune.value = 9;
        p1.connect(plp); p2.connect(plp); srcs.push(p1, p2); nodes.push(p1, p2);
      }
      plp.connect(a); nodes.push(plp);
    }
    a.connect(out);
    start(srcs, t, end);
    done(srcs[0], nodes);
  }

  // ===========================================================================
  // Lead
  // ===========================================================================
  function vLead(ac, R, out, send, t, len, g, m, type) {
    var f = hz(m), a = gn(ac, 0), nodes = [a], srcs = [], end;
    if (type === 'bell') {
      var c = osc(ac, 'sine', f), mo = osc(ac, 'sine', f * 3.5), mg = gn(ac, 0);
      mg.gain.setValueAtTime(f * 2.2, t);
      mg.gain.exponentialRampToValueAtTime(f * 0.1, t + 1);
      perc(a.gain, t, g * 0.24, 0.002, Math.max(0.5, Math.min(1.4, len + 0.4)));
      end = t + Math.max(0.55, Math.min(1.45, len + 0.45));
      mo.connect(mg); mg.connect(c.frequency); c.connect(a);
      srcs.push(c, mo); nodes.push(c, mo, mg);
    } else if (type === 'pluck') {
      var pk = osc(ac, 'triangle', f), pk2 = osc(ac, 'sawtooth', f), pg = gn(ac, 0.3), plp = bq(ac, 'lowpass', 3000, 1);
      plp.frequency.setValueAtTime(4200, t);
      plp.frequency.exponentialRampToValueAtTime(Math.max(600, f * 1.5), t + 0.25);
      perc(a.gain, t, g * 0.26, 0.003, Math.min(0.5, Math.max(0.18, len)));
      end = t + Math.min(0.55, Math.max(0.22, len + 0.05));
      pk.connect(plp); pk2.connect(pg); pg.connect(plp); plp.connect(a);
      srcs.push(pk, pk2); nodes.push(pk, pk2, pg, plp);
    } else {
      // saw / square / flute: sustained, with a little delayed vibrato
      var lfo = osc(ac, 'sine', 5.4), lg = gn(ac, 0);
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(type === 'flute' ? 14 : 9, t + Math.min(0.45, len * 0.6 + 0.05));
      lfo.connect(lg); srcs.push(lfo); nodes.push(lfo, lg);
      var lp = bq(ac, 'lowpass', type === 'saw' ? 3200 : type === 'square' ? 4200 : 2400, 0.9);
      if (type === 'flute') {
        var fl = osc(ac, 'sine', f), fl2 = osc(ac, 'triangle', f * 2), f2g = gn(ac, 0.12);
        lg.connect(fl.detune); fl.connect(lp); fl2.connect(f2g); f2g.connect(lp);
        var br = noiseSrc(ac, R, t, Math.min(0.9, len + 0.1)), bbp = bq(ac, 'bandpass', f * 2, 2), bg = gn(ac, 0);
        perc(bg.gain, t, g * 0.05, 0.03, 0.2);
        br.connect(bbp); bbp.connect(bg); bg.connect(a);
        end = gate(a.gain, t, len * 0.95, g * 0.28, 0.04, 0.3, 0.85, 0.12);
        srcs.push(fl, fl2); nodes.push(fl, fl2, f2g, br, bbp, bg);
      } else {
        var o1 = osc(ac, type === 'square' ? 'square' : 'sawtooth', f), o2 = osc(ac, type === 'square' ? 'square' : 'sawtooth', f);
        o1.detune.value = -6; o2.detune.value = 6;
        lg.connect(o1.detune); lg.connect(o2.detune);
        o1.connect(lp); o2.connect(lp);
        end = gate(a.gain, t, len * 0.92, g * (type === 'square' ? 0.11 : 0.13), 0.008, 0.2, 0.8, 0.08);
        srcs.push(o1, o2); nodes.push(o1, o2);
      }
      lp.connect(a); nodes.push(lp);
    }
    a.connect(out);
    if (send) a.connect(send);
    start(srcs, t, end);
    done(srcs[srcs.length - 1], nodes);
  }

  // ===========================================================================
  // Mixer
  // ===========================================================================
  // inst = { kit, bass, chords, lead, mix: [drums, bass, chords, lead] }; bpm for the echo
  function Mixer(ac, inst, vol, bpm, rate) {
    this.ac = ac; this.inst = inst; this.R = resources(ac); this.K = KITS[inst.kit] || KITS.analog; this.dead = false;
    this.trim = Math.pow(10, (inst.trim || 0) / 20);
    this.out = gn(ac, vol * this.trim);
    var comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.2;
    var lim = ac.createDynamicsCompressor();
    lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    this.sum = gn(ac, 0.9);
    wire([this.sum, comp, lim, this.out, ac.destination]);
    this.nodes = [this.sum, comp, lim, this.out];
    var mix = inst.mix || [0.85, 0.65, 0.35, 0.4];
    this.bus = [];
    for (var i = 0; i < 4; i++) {
      var b = gn(ac, mix[i]);
      if (i === 0 && this.K.lp) { var dl = bq(ac, 'lowpass', this.K.lp, 0.6); b.connect(dl); dl.connect(this.sum); this.nodes.push(dl); }
      else b.connect(this.sum);
      this.bus.push(b); this.nodes.push(b);
    }
    // echo on the lead (dotted 8th)
    var beat = 60 / (bpm || 120) / (rate || 1);
    this.send = gn(ac, 0.22);
    var dly = ac.createDelay(2), fb = gn(ac, 0.3), dlp = bq(ac, 'lowpass', 2600, 0.7), wet = gn(ac, 0.8);
    dly.delayTime.value = Math.min(1.9, beat * 0.75);
    wire([this.send, dly, dlp, fb, dly]); dlp.connect(wet); wet.connect(this.sum);
    this.nodes.push(this.send, dly, fb, dlp, wet);
  }
  Mixer.prototype.play = function (e, when, scale) {
    if (this.dead) return;
    var ac = this.ac, len = e.d * (scale || 1), v = e.v, inst = this.inst;
    switch (e.tr) {
      case 0:
        var K = this.K, out = this.bus[0];
        switch (e.k) {
          case 0: vKick(ac, this.R, out, when, v, K); break;
          case 1: vSnare(ac, this.R, out, when, v, K); break;
          case 2: vClap(ac, this.R, out, when, v, K); break;
          case 3: vHat(ac, this.R, out, when, v, K, false); break;
          case 4: vHat(ac, this.R, out, when, v, K, true); break;
          case 5: vRim(ac, this.R, out, when, v, K); break;
          case 6: vShaker(ac, this.R, out, when, v); break;
          case 7: vTom(ac, this.R, out, when, v, K); break;
          case 8: vCrash(ac, this.R, out, when, v, K); break;
        }
        break;
      case 1: vBass(ac, this.bus[1], when, len, v, e.m, inst.bass); break;
      case 2: vChord(ac, this.bus[2], when, len, v, e.n, inst.chords); break;
      case 3: vLead(ac, this.R, this.bus[3], this.send, when, len, v, e.m, inst.lead); break;
    }
  };
  Mixer.prototype.setVolume = function (v) {
    if (this.dead) return;
    this.out.gain.setTargetAtTime(v * this.trim, this.ac.currentTime, 0.02);
  };
  // Silence everything already queued: fade out, then disconnect the graph.
  Mixer.prototype.kill = function (fade) {
    if (this.dead) return;
    this.dead = true;
    var ac = this.ac, now = ac.currentTime, f = fade || 0.03, nodes = this.nodes;
    try { this.out.gain.cancelScheduledValues(now); this.out.gain.setValueAtTime(this.out.gain.value, now); this.out.gain.linearRampToValueAtTime(0, now + f); } catch (e) {}
    setTimeout(function () { for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} } }, f * 1000 + 80);
  };

  // A metronome click (calibration).
  function click(ac, out, t, accent) {
    var o = osc(ac, 'sine', accent ? 1760 : 1320), a = gn(ac, 0);
    perc(a.gain, t, accent ? 0.5 : 0.36, 0.001, 0.045);
    wire([o, a, out]);
    o.start(t); o.stop(t + 0.07);
    done(o, [o, a]);
  }

  // ===========================================================================
  // Lookahead scheduler
  // ===========================================================================
  function lowerBound(ev, t) {
    var lo = 0, hi = ev.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (ev[mid].t < t) lo = mid + 1; else hi = mid; }
    return lo;
  }
  // tl: timeline (segments in song seconds + their virtual start); ctx0: the
  // context time of virtual time 0; vFrom: where to start (resume after pause).
  function Scheduler(ac, mixer, song, tl, ctx0, vFrom) {
    this.ac = ac; this.mx = mixer; this.ev = song.ev; this.tl = tl; this.ctx0 = ctx0; this.done = false; this.k = 0;
    var v = vFrom || 0, segs = tl.segs;
    while (this.k < segs.length - 1 && v >= segs[this.k].v0 + (segs[this.k].s1 - segs[this.k].s0)) this.k++;
    var sg = segs[this.k];
    this.i = lowerBound(this.ev, sg.s0 + Math.max(0, v - sg.v0) - 1e-6);
  }
  Scheduler.prototype.tick = function (ahead) {
    if (this.done || this.mx.dead) return;
    var ac = this.ac, now = ac.currentTime, until = now + (ahead || 0.25), segs = this.tl.segs, rate = this.tl.rate, ev = this.ev;
    while (true) {
      var sg = segs[this.k];
      if (this.i >= ev.length || ev[this.i].t >= sg.s1 - 1e-6) {
        if (++this.k >= segs.length) { this.done = true; return; }
        this.i = lowerBound(ev, segs[this.k].s0 - 1e-6);
        continue;
      }
      var e = ev[this.i], when = this.ctx0 + (sg.v0 + e.t - sg.s0) / rate;
      if (when > until) return;
      if (when >= now - 0.015) this.mx.play(e, Math.max(when, now), 1 / rate);
      this.i++;
    }
  };

  var A = { KITS: KITS, Mixer: Mixer, Scheduler: Scheduler, click: click, lowerBound: lowerBound, hz: hz };
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
  if (root) root.__BeatTapAudio = A;
})(typeof window !== 'undefined' ? window : null);
