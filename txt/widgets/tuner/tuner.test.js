/* Tuner & Metronome without a page — run with: node txt/widgets/tuner/tuner.test.js
 * Made-up tones (with harmonics, without their fundamental, in noise, dying away, a few cents off) must be read
 * to under a cent when clean and never an octave off on guitar and bass strings; silence and noise give nothing.
 * Then notes, tunings, the choice of string, the beat clock (exact, ramps), tap tempo, kept settings. */
'use strict';
const assert = require('assert');
const M = require('./tuner.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };

// a tone: harmonics [amplitude of 1st, 2nd …], phase at random, optional decay (per second), noise, and a dc offset
function tone(f, o) {
  o = Object.assign({ sr: 48000, n: 8192, h: [1, 0.6, 0.4, 0.25, 0.15, 0.1], amp: 0.3, decay: 0, noise: 0, seed: 'x', dc: 0 }, o);
  const r = K.rng(o.seed + f), b = new Float32Array(o.n), ph = o.h.map(() => r() * 6.283);
  for (let i = 0; i < o.n; i++) {
    const t = i / o.sr; let s = 0;
    for (let k = 0; k < o.h.length; k++) if (o.h[k] && (k + 1) * f < o.sr / 2) s += o.h[k] * Math.sin(6.283185307179586 * (k + 1) * f * t + ph[k]);
    b[i] = o.amp * s * Math.exp(-o.decay * t) + o.noise * (r() * 2 - 1) + o.dc;
  }
  return b;
}
const err = (f, o) => { const r = M.detect(tone(f, o), (o && o.sr) || 48000); return r ? M.cents(r.f, f) : null; };

test('clean tones, 27 to 1500 Hz, at 44.1 and 48 kHz: under a cent', () => {
  let worst = 0;
  for (const sr of [44100, 48000]) for (let midi = 22; midi <= 90; midi += 1) {
    const f = M.freq(midi) * Math.pow(2, ((midi * 7) % 9 - 4) / 1200 * 10);       // a few cents off the note
    if (f < 27.5 || f > 1500) continue;
    const e = err(f, { sr, h: [1, 0.5, 0.3, 0.2] }); assert(e != null && Math.abs(e) < 1, M.label(midi) + ' at ' + sr + ': ' + e); worst = Math.max(worst, Math.abs(e));
  }
  assert(worst < 0.5, 'worst ' + worst.toFixed(3) + ' cents');
});
test('pure sines and bright tones', () => {
  for (const f of [41.2, 110, 261.63, 440, 987.77, 1318.5]) { assert(Math.abs(err(f, { h: [1] })) < 1, 'sine ' + f); assert(Math.abs(err(f, { h: [1, 1, 1, 1, 1, 1, 1, 1] })) < 1, 'bright ' + f); }
});
test('guitar and bass strings: weak fundamentals, strong second harmonics, never an octave off', () => {
  const all = [].concat(...M.TUNINGS.filter(t => /guitar|dropd|dadgad|halfdown|openg|bass4|bass5|banjo|cello/.test(t[0])).map(t => t[3]));
  const shapes = [[1, 0.8, 0.5, 0.3, 0.2], [0.3, 1, 0.6, 0.4, 0.3, 0.2], [0.15, 1, 0.8, 0.5, 0.3], [0.5, 0.2, 1, 0.3, 0.6, 0.2], [0.2, 1, 0.1, 0.7, 0.1, 0.4]];
  let tried = 0;
  for (const midi of new Set(all)) for (let s = 0; s < shapes.length; s++) for (const det of [-30, -7, 0, 12, 40]) {
    const f = M.freq(midi) * Math.pow(2, det / 1200), e = err(f, { h: shapes[s], seed: 's' + s + det });
    assert(e != null && Math.abs(e) < 5, M.label(midi) + ' shape ' + s + ' detuned ' + det + ': ' + (e == null ? 'nothing' : e.toFixed(1)));
    tried++;
  }
  assert(tried > 400);
});
test('violin, viola, ukulele and mandolin to the 12th fret: never a twelfth or an octave off (the open E read as A3 before)', () => {
  const all = [].concat(...M.TUNINGS.filter(t => /ukulele|violin|viola|mandolin/.test(t[0])).map(t => t[3]));
  const shapes = [[1, 0.8, 0.5, 0.3, 0.2], [0.3, 1, 0.6, 0.4, 0.3, 0.2], [0.5, 0.2, 1, 0.3, 0.6, 0.2], [1, 0.5, 0.33, 0.25, 0.2, 0.17, 0.14, 0.12]];
  for (const sr of [44100, 48000]) for (const base of all) for (let fret = 0; fret <= 12; fret += 4) shapes.forEach((h, si) => {
    const f = M.freq(base + fret), e = err(f, { sr, h, seed: 'v' + si }); assert(e != null && Math.abs(e) < 10, M.label(base + fret) + ' shape ' + si + ' at ' + sr + ': ' + e);
  });
});
test('a missing fundamental is still heard as its note', () => {
  for (const f of [55, 82.41, 110, 146.83, 196]) { const e = err(f, { h: [0, 1, 0.8, 0.6, 0.4, 0.3] }); assert(e != null && Math.abs(e) < 2, f + ': ' + e); }
});
test('in noise, dying away, with a dc offset', () => {
  for (const f of [41.2, 82.41, 196, 440, 659.26]) {
    assert(Math.abs(err(f, { noise: 0.05 })) < 3, 'noise ' + f + ': ' + err(f, { noise: 0.05 }));
    assert(Math.abs(err(f, { decay: 3 })) < 1.5, 'decay ' + f + ': ' + err(f, { decay: 3 }));
    assert(Math.abs(err(f, { dc: 0.2 })) < 1, 'dc ' + f);
  }
});
test('silence and noise: nothing', () => {
  assert.equal(M.detect(new Float32Array(8192), 48000), null);
  assert.equal(M.detect(tone(440, { amp: 0.002 }), 48000), null, 'too quiet');
  const r = K.rng('noise'), b = new Float32Array(8192).map(() => (r() * 2 - 1) * 0.3); assert.equal(M.detect(b, 48000), null, 'white noise');
});
test('fast enough for 20 readings a second', () => {
  const b = tone(41.2), t = Date.now(); for (let i = 0; i < 40; i++) M.detect(b, 48000); const ms = (Date.now() - t) / 40;
  assert(ms < 12, ms.toFixed(1) + ' ms a reading'); console.log('     ' + ms.toFixed(1) + ' ms a reading');
});
test('the median keeps it calm and starts over on a new note', () => {
  const c = M.Calm(5); [440, 441, 470, 439, 440.5].forEach(f => c.add(f)); assert(Math.abs(c.add(440) - 440) < 0.6);
  assert(Math.abs(c.add(523.25) - 523.25) < 1e-6, 'a new note at once'); assert.equal(c.add(null), null); assert.equal(c.n, 0);
});

test('notes, names and cents', () => {
  assert.equal(M.label(69), 'A4'); assert.equal(M.label(40), 'E2'); assert.equal(M.label(61), 'C♯4'); assert.equal(M.label(23), 'B0');
  let x = M.nearest(440); assert.deepEqual([x.name, x.oct, Math.round(x.cents)], ['A', 4, 0]);
  x = M.nearest(452); assert.equal(x.name, 'A'); assert(Math.abs(x.cents - 46.6) < 0.1);
  x = M.nearest(432, 432); assert(x.name === 'A' && Math.abs(x.cents) < 1e-9);
  assert(Math.abs(M.freq(40) - 82.4069) < 1e-3); assert(Math.abs(M.cents(880, 440) - 1200) < 1e-9);
});
test('the string: nearest, but not flickering between two', () => {
  const g = M.tuning('guitar')[3];
  assert.equal(M.pickString(82, g, 440, -1), 0); assert.equal(M.pickString(250, g, 440, -1), 4); assert.equal(M.pickString(325, g, 440, -1), 5);
  assert.equal(M.pickString(160, g, 440, -1), 2); assert.equal(M.pickString(129, g, 440, 1), 1, 'stays with A until D is clearly nearer'); assert.equal(M.pickString(129, g, 440, -1), 2);
  assert.equal(M.pickString(140, g, 440, 1), 2); assert.equal(M.pickString(100, [], 440, -1), -1);
  assert.equal(M.tuning('nope')[0], 'guitar'); assert(M.TUNINGS.every(t => t[3].every(m => M.freq(m) > 27 && M.freq(m) < 1500)));
});

test('the clock: exact over an hour, bars of beats of subdivisions', () => {
  const cfg = { bpm: 120, beats: 3, sub: 2 }; let c = M.first(10, cfg), k = 0;
  while (c.t < 10 + 3600) { const want = 10 + k * 0.25; assert(Math.abs(c.t - want) < 1e-9, k + ': ' + c.t); c = M.next(c, cfg); k++; }
  c = M.first(0, cfg); const seen = []; for (let i = 0; i < 8; i++) { seen.push(c.beat + '.' + c.sub); c = M.next(c, cfg); }
  assert.deepEqual(seen, ['0.0', '0.1', '1.0', '1.1', '2.0', '2.1', '0.0', '0.1']);
});
test('speeding up: 5 more every 4 bars, up to the top', () => {
  const cfg = { bpm: 100, beats: 4, sub: 1, ramp: { by: 5, every: 4, to: 120 } }; let c = M.first(0, cfg), t = 0;
  const at = {}; for (let i = 0; i < 4 * 40; i++) { at[c.bar] = c.bpm; const was = c; c = M.next(c, cfg); assert(Math.abs(c.t - was.t - 60 / was.bpm) < 1e-9 || c.beat === 0, 'step'); t = c.t; }
  assert.equal(at[0], 100); assert.equal(at[3], 100); assert.equal(at[4], 105); assert.equal(at[8], 110); assert.equal(at[16], 120); assert.equal(at[39], 120);
  const plain = { bpm: 90, beats: 4, sub: 1 }; c = M.next(M.first(0, { bpm: 60, beats: 4, sub: 1 }), plain); assert.equal(c.bpm, 60, 'a new tempo waits for the bar…');
});
test('a new tempo now: the place in the bar stays, the next clicks follow it', () => {
  const cfg = { bpm: 60, beats: 4, sub: 1 }; let c = M.first(0, cfg); c = M.next(c, cfg); c = M.next(c, cfg);
  const r = M.retime(c, Object.assign({}, cfg, { bpm: 120 })); assert.equal(r.t, c.t); assert.equal(r.bpm, 120);
  const nx = M.next(r, Object.assign({}, cfg, { bpm: 120 })); assert(Math.abs(nx.t - c.t - 0.5) < 1e-9); assert.equal(nx.beat, 3);
});
test('accents: strong, normal, silent; subdivisions quieter', () => {
  const acc = [2, 1, 0, 1];
  assert.equal(M.level({ beat: 0, sub: 0 }, acc), 2); assert.equal(M.level({ beat: 2, sub: 0 }, acc), 0); assert.equal(M.level({ beat: 1, sub: 1 }, acc), 0.5); assert.equal(M.level({ beat: 2, sub: 1 }, acc), 0); assert.equal(M.level({ beat: 7, sub: 0 }, acc), 1);
});
test('tap tempo and names of tempi', () => {
  assert.equal(M.tapped([0]), null); assert.equal(M.tapped([0, 0.5]), 120); assert.equal(M.tapped([0, 0.5, 1.0, 1.52, 2.0]), 120);
  assert.equal(M.tapped([0, 0.5, 1, 5, 5.6, 6.2]), 100, 'a long pause starts over'); assert.equal(M.tapped([0, 0.05, 0.1]), 300); assert.equal(M.tapped([0, 2.1]), 30);
  assert.equal(M.tempoName(100), 'Andante'); assert.equal(M.tempoName(30), 'Grave'); assert.equal(M.tempoName(130), 'Allegro'); assert.equal(M.tempoName(300), 'Prestissimo');
});
test('kept settings: anything gives something sound', () => {
  const d = M.clean({}); assert.deepEqual(d, { tun: 'guitar', a4: 440, bpm: 100, beats: 4, sub: 1, acc: [2, 1, 1, 1], rampBy: 5, rampEvery: 4, ramp: 0, tab: 'tuner' });
  const c = M.clean({ tun: 'x', a4: 500, bpm: 'fast', beats: 3.4, sub: 9, acc: [0, 'a', 2, 1, 1], ramp: 1, tab: 'metro' });
  assert.deepEqual([c.tun, c.a4, c.bpm, c.beats, c.sub, c.acc.join(''), c.ramp, c.tab], ['guitar', 466, 100, 3, 4, '012', 1, 'metro']);
});

console.log(n + ' right');
