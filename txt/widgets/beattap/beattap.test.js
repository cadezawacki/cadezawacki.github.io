/* Unit tests for Beat Tap's pure engine (songs, charts, judging, latency, bests).
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/beattap/beattap.test.js */
'use strict';
var assert = require('assert');
var E = require('./beattap-engine.js');

var checks = 0, failed = 0;
function ok(cond, msg) { checks++; assert.ok(cond, msg); }
function eq(a, b, msg) { checks++; assert.strictEqual(a, b, msg); }
function deq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function near(a, b, tol, msg) { checks++; assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' (' + a + ' vs ' + b + ')'); }
function test(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

var songs = {}, charts = {};
function song(id) { return songs[id] || (songs[id] = E.buildSong(E.songDef(id))); }
function chart(id, d) { var k = id + ':' + d; return charts[k] || (charts[k] = E.buildChart(song(id), d)); }
var IDS = E.SONGS.map(function (s) { return s.id; });

// ---- catalog ------------------------------------------------------------------------------
test('catalog: 8–12 songs, unique ids and seeds, every style used once', function () {
  ok(E.SONGS.length >= 8 && E.SONGS.length <= 12, 'song count');
  var ids = {}, seeds = {}, styles = {};
  E.SONGS.forEach(function (d) {
    ok(/^[a-z0-9-]{1,40}$/.test(d.id), 'id format ' + d.id);
    ok(!ids[d.id], 'dup id'); ids[d.id] = 1;
    ok(!seeds[d.seed], 'dup seed'); seeds[d.seed] = 1;
    ok(E.STYLES[d.style], 'style exists ' + d.style);
    styles[d.style] = (styles[d.style] || 0) + 1;
    ok(d.bpm >= 60 && d.bpm <= 200, 'bpm range');
    ok(typeof d.name === 'string' && d.name.length > 2, 'name');
  });
  ok(Object.keys(styles).length >= 8, 'distinct styles');
  var bpms = E.SONGS.map(function (d) { return d.bpm; });
  ok(Math.max.apply(null, bpms) - Math.min.apply(null, bpms) >= 60, 'tempos spread out');
});

// ---- song generator ------------------------------------------------------------------------
test('songs: deterministic for a seed', function () {
  IDS.forEach(function (id) {
    var a = E.buildSong(E.songDef(id)), b = E.buildSong(E.songDef(id));
    eq(JSON.stringify(a), JSON.stringify(b), 'same output ' + id);
  });
  var d = E.songDef(IDS[0]), other = JSON.parse(JSON.stringify(d));
  other.seed = d.seed + 1;
  ok(JSON.stringify(E.buildSong(other).lead) !== JSON.stringify(song(IDS[0]).lead), 'a different seed changes the lead');
});

test('songs: sections in form order, contiguous, 1.5–3 minutes', function () {
  IDS.forEach(function (id) {
    var s = song(id), names = s.sections.map(function (x) { return x.name; });
    deq(names, E.FORM.map(function (f) { return f[0]; }), 'form ' + id);
    ['intro', 'verse', 'chorus', 'bridge', 'outro'].forEach(function (n) { ok(names.indexOf(n) >= 0, n + ' in ' + id); });
    var bar = 0;
    s.sections.forEach(function (x, i) {
      eq(x.bar0, bar, 'contiguous bars ' + id + ' ' + i);
      ok(x.bars > 0 && x.bars % 4 === 0, 'bars in 4s');
      eq(x.s0, x.bar0 * s.barSteps, 's0');
      eq(x.s1, (x.bar0 + x.bars) * s.barSteps, 's1');
      if (i) near(x.t0, s.sections[i - 1].t1, 1e-9, 'sections abut');
      bar += x.bars;
    });
    eq(bar, s.totalBars, 'total bars');
    ok(s.dur >= E.MIN_SEC && s.dur <= E.MAX_SEC, id + ' duration ' + s.dur);
    eq(s.sections[2].label, 'Chorus 1', 'labels number repeats');
    eq(s.sections[0].label, 'Intro', 'single sections unnumbered');
  });
});

test('songs: tempo math (beats, bars, steps, swing)', function () {
  IDS.forEach(function (id) {
    var s = song(id), d = E.songDef(id), meter = E.STYLES[d.style].meter;
    near(s.beatSec, 60 / d.bpm, 1e-12, 'beatSec');
    near(s.stepSec, s.beatSec / 4, 1e-12, 'stepSec');
    near(s.barSec, meter * 60 / d.bpm, 1e-12, 'barSec');
    eq(s.barSteps, meter * 4, 'barSteps');
    eq(s.totalSteps, s.totalBars * s.barSteps, 'totalSteps');
    near(s.end, s.totalBars * s.barSec, 1e-9, 'end = bars × barSec');
    near(E.barTime(s, 3), 3 * s.barSec, 1e-9, 'barTime');
    near(E.beatTime(s, 5), 5 * s.beatSec, 1e-9, 'beatTime (downbeats are not swung)');
    near(E.stepAt(s, 1), s.stepSec * (1 + s.swing), 1e-12, 'odd steps carry swing');
    near(E.stepAt(s, 2), 2 * s.stepSec, 1e-12, 'even steps straight');
    eq(E.sectionAt(s, s.sections[3].t0 + 0.001), 3, 'sectionAt');
    eq(E.sectionAt(s, 0), 0, 'sectionAt start');
  });
  near(E.stepTime(3, 0.1, 0.25), 0.325, 1e-12, 'stepTime with swing');
  near(E.stepTime(4, 0.1, 0.25), 0.4, 1e-12, 'stepTime even');
  var w = song('carousel-at-dusk');
  eq(w.meter, 3, 'waltz meter'); eq(w.barSteps, 12, 'waltz bar = 12 steps');
  near(w.barSec, 3 * 60 / 144, 1e-12, 'waltz bar length');
});

test('songs: all four parts present, events sorted and inside the song', function () {
  IDS.forEach(function (id) {
    var s = song(id);
    ok(s.drums.length > 100 && s.bass.length > 50 && s.chords.length > 20 && s.lead.length > 60, 'parts ' + id);
    ok(s.drums.some(function (e) { return e.k === 0; }) && s.drums.some(function (e) { return e.k === 1 || e.k === 2; }), 'kick and snare/clap');
    var tr = [0, 0, 0, 0];
    for (var i = 0; i < s.ev.length; i++) {
      var e = s.ev[i];
      tr[e.tr]++;
      if (i) ok(e.t >= s.ev[i - 1].t - 1e-12, 'sorted');
      ok(e.t >= 0 && e.t < s.end, 'starts inside');
      ok(e.d >= 0 && e.t + e.d <= s.end + 1e-6, 'ends inside ' + id + ' ' + i);
      ok(e.v > 0 && e.v <= 1.2, 'velocity');
    }
    deq(tr, [s.drums.length, s.bass.length, s.chords.length, s.lead.length], 'merged list holds every part');
    s.lead.forEach(function (n) { ok(n.m >= 48 && n.m <= 96, 'lead range'); });
    s.bass.forEach(function (n) { ok(n.m >= 24 && n.m <= 60, 'bass range'); });
    s.chords.forEach(function (c) { ok(Array.isArray(c.n) && c.n.length >= 1, 'chord notes'); });
    // the last lead note is the tonic held into the final bar
    var last = s.lead[s.lead.length - 1];
    eq(last.s, (s.totalBars - 1) * s.barSteps, 'final lead note on the last downbeat');
    eq(s.barChord[s.totalBars - 1], 0, 'ends on the tonic chord');
    ok(s.changes.length >= s.sections.length, 'chord changes listed');
  });
});

test('songs: meta matches the built song', function () {
  IDS.forEach(function (id) {
    var m = E.songMeta(E.songDef(id)), s = song(id);
    eq(m.bars, s.totalBars, 'bars'); near(m.dur, s.dur, 1e-9, 'dur'); eq(m.key, s.key, 'key'); eq(m.sections.length, s.sections.length, 'sections');
  });
});

// ---- charts --------------------------------------------------------------------------------
test('charts: every song × difficulty passes validation', function () {
  IDS.forEach(function (id) {
    E.DIFFS.forEach(function (d) {
      var c = chart(id, d), p = E.validateChart(c, song(id));
      deq(p, [], id + ' ' + d + ': ' + p.slice(0, 3).join('; '));
      ok(c.notes.length > 40, 'has notes');
      eq(c.lanes, d === 'easy' ? 3 : 4, 'lane count');
    });
  });
});

test('charts: deterministic', function () {
  ['neon-tidepool', 'glass-rapids', 'window-seat'].forEach(function (id) {
    E.DIFFS.forEach(function (d) {
      var a = E.buildChart(E.buildSong(E.songDef(id)), d), b = E.buildChart(song(id), d);
      eq(JSON.stringify(a.notes), JSON.stringify(b.notes), id + ' ' + d);
    });
  });
});

test('charts: difficulty ordering and features', function () {
  IDS.forEach(function (id) {
    var s = song(id), st = E.DIFFS.map(function (d) { return chart(id, d).stats; });
    for (var i = 1; i < 4; i++) {
      ok(st[i].notes > st[i - 1].notes, id + ' more notes on ' + E.DIFFS[i]);
      ok(st[i].rating > st[i - 1].rating, id + ' higher rating on ' + E.DIFFS[i]);
    }
    var easy = chart(id, 'easy').notes;
    easy.forEach(function (n) { eq(n.s % 4, 0, 'easy on quarter notes'); ok(n.lane < 3, 'easy lanes'); });
    chart(id, 'normal').notes.forEach(function (n) { eq(n.s % 2, 0, 'normal on 8ths'); });
    eq(st[0].chords + st[1].chords, 0, 'no chords on easy/normal');
    var ex = chart(id, 'expert');
    ok(ex.stats.holds > 0 && ex.stats.chords > 0, 'expert has holds and chords');
    // 16ths where they fit the minimum gap (not at drum & bass tempo)
    if (s.stepSec >= E.DIFF.expert.minGap) ok(ex.notes.some(function (n) { return n.s % 2 === 1; }), id + ' expert uses 16ths');
    ok(ex.notes.filter(function (n) { return n.s % 4 === 2; }).length > 50, 'expert uses offbeat 8ths');
    var lanesUsed = [0, 0, 0, 0];
    ex.notes.forEach(function (n) { lanesUsed[n.lane]++; });
    lanesUsed.forEach(function (c) { ok(c > ex.notes.length * 0.1, 'expert lanes balanced'); });
    ok(E.dotsFor('easy', st[0].rating) >= 1 && E.dotsFor('expert', st[3].rating) <= 5, 'dots in range');
    ok(ex.notes[ex.notes.length - 1].end <= s.end, 'last note inside the song');
  });
});

test('charts: holds are valid and never overlap', function () {
  IDS.forEach(function (id) {
    E.DIFFS.forEach(function (d) {
      var c = chart(id, d), lastHoldEnd = -1;
      c.notes.forEach(function (n) {
        if (!n.hold) { eq(n.end, n.t, 'taps have no length'); return; }
        ok(n.end > n.t, 'hold has length');
        ok(n.t >= lastHoldEnd, 'one hold at a time');
        lastHoldEnd = n.end;
      });
    });
  });
});

test('charts: validator flags broken charts', function () {
  var id = 'neon-tidepool', s = song(id);
  function broken(d, fn) { var c = JSON.parse(JSON.stringify(chart(id, d))); fn(c.notes, c); return E.validateChart(c, s); }
  ok(broken('normal', function (n) { n[5].lane = 7; }).length > 0, 'bad lane');
  ok(broken('normal', function (n) { var a = n[3]; n[3] = n[4]; n[4] = a; }).length > 0, 'unsorted');
  ok(broken('easy', function (n) { n[6].s += 1; }).length > 0, 'off grid');
  ok(broken('normal', function (n) { n[8].lane = n[7].lane; n[8].t = n[7].t + 0.05; n[8].end = n[8].t; }).length > 0, 'jack / gap');
  ok(broken('normal', function (n) { n.splice(10, 0, { t: n[10].t, end: n[10].t, lane: (n[10].lane + 1) % 4, s: n[10].s, sec: n[10].sec, hold: 0 }); }).length > 0, 'chord on normal');
  ok(broken('expert', function (n) {
    var i = n.findIndex(function (x) { return x.hold; });
    n[i].end = n[i].t + 30;
  }).length > 0, 'over-long hold');
  ok(broken('expert', function (n) { for (var i = 0; i < 60; i++) n.push({ t: 50 + i * 0.01, end: 50 + i * 0.01, lane: i % 4, s: 0, sec: 0, hold: 0 }); n.sort(function (a, b) { return a.t - b.t; }); }).length > 0, 'density');
});

// ---- timeline (practice) ---------------------------------------------------------------------
test('timeline: whole song, start-from and section loops', function () {
  var s = song('copper-kites'), c = chart('copper-kites', 'hard');
  var tl = E.timeline(s, {});
  eq(tl.segs.length, 1); near(tl.endV, s.end, 1e-9, 'endV');
  var pn = E.playNotes(c, tl);
  eq(pn.length, c.notes.length, 'every note laid out');
  pn.forEach(function (n, i) { eq(n.t, c.notes[i].t, 'identity'); });
  var sec = 3, from = E.timeline(s, { from: sec, rate: 0.75 });
  eq(from.rate, 0.75);
  near(from.endV, s.end - s.sections[sec].t0, 1e-9, 'start from section');
  E.playNotes(c, from).forEach(function (n) { ok(n.t >= 0, 'shifted to zero'); });
  var lp = E.timeline(s, { from: 5, loop: true, maxLoops: 3 }), L = s.sections[5].t1 - s.sections[5].t0;
  eq(lp.segs.length, 3); ok(lp.loop);
  near(lp.endV, 3 * L, 1e-9, 'three loops');
  var ln = E.playNotes(c, lp), inSec = c.notes.filter(function (n) { return n.t >= s.sections[5].t0 && n.t < s.sections[5].t1; }).length;
  eq(ln.length, 3 * inSec, 'notes repeat each loop');
  for (var i = 1; i < ln.length; i++) ok(ln[i].t >= ln[i - 1].t, 'loop notes sorted');
  ln.forEach(function (n) { if (n.hold) ok(n.end <= Math.ceil((n.t + 1e-9) / L) * L, 'holds clipped to their loop'); });
});

// ---- judging -------------------------------------------------------------------------------
test('judging: windows', function () {
  eq(E.judgeErr(0), 0); eq(E.judgeErr(40), 0); eq(E.judgeErr(-40), 0);
  eq(E.judgeErr(40.5), 1); eq(E.judgeErr(-80), 1);
  eq(E.judgeErr(80.1), 2); eq(E.judgeErr(120), 2); eq(E.judgeErr(-120), 2);
  eq(E.judgeErr(121), -1); eq(E.judgeErr(-500), -1);
  deq(E.WINDOWS, [40, 80, 120]);
});

test('judging: multiplier and grades', function () {
  eq(E.multiplier(0), 1); eq(E.multiplier(9), 1); eq(E.multiplier(10), 2); eq(E.multiplier(19), 2);
  eq(E.multiplier(20), 3); eq(E.multiplier(29), 3); eq(E.multiplier(30), 4); eq(E.multiplier(500), 4);
  eq(E.gradeFor(100, false, true), 'SS'); eq(E.gradeFor(100, false, false), 'S');
  eq(E.gradeFor(95, false, false), 'S'); eq(E.gradeFor(94.99, false, false), 'A');
  eq(E.gradeFor(90, false, false), 'A'); eq(E.gradeFor(80, false, false), 'B');
  eq(E.gradeFor(70, false, false), 'C'); eq(E.gradeFor(69.9, false, false), 'D');
  eq(E.gradeFor(99, true, false), 'F'); eq(E.gradeRank(99, true, true), 0);
});

function mk(list) { return list.map(function (x) { return { t: x[0], end: x[1] == null ? x[0] : x[1], lane: x[2] || 0, hold: x[1] != null ? 1 : 0 }; }); }

test('play: a perfect run is all Perfect, full combo, SS', function () {
  var c = chart('glass-rapids', 'expert'), notes = E.playNotes(c, E.timeline(song('glass-rapids'), {}));
  var p = new E.Play(notes, 4, {}), seen = [0, 0, 0, 0];
  p.onJudge = function (k) { seen[k]++; };
  // walk the clock, pressing each note on time and releasing holds at their ends
  var ev = [];
  notes.forEach(function (n) { ev.push({ t: n.t, lane: n.lane, d: 1 }); ev.push({ t: n.hold ? n.end : n.t + 0.03, lane: n.lane, d: 0 }); });
  ev.sort(function (a, b) { return a.t - b.t || a.d - b.d; });
  ev.forEach(function (e) {
    p.update(e.t);
    if (e.d) eq(p.press(e.lane, e.t), 0, 'perfect press');
    else p.release(e.lane, e.t);
  });
  p.update(1e6);
  var r = p.result();
  eq(r.counts[0], notes.length, 'all perfect');
  eq(r.counts[3] + r.tailMiss, 0, 'no misses');
  eq(r.tailOk, notes.filter(function (n) { return n.hold; }).length, 'all holds kept');
  ok(r.fc && r.allPerfect && !r.failed, 'fc');
  eq(r.grade, 'SS'); eq(r.acc, 100); eq(r.maxCombo, r.total, 'max combo = judgments');
  eq(seen[0], r.total, 'callback for each');
  ok(p.done(), 'done');
});

test('play: early/late hits, misses, combo and score', function () {
  var notes = mk([[1, null, 0], [2, null, 1], [3, null, 2], [4, null, 3], [5, null, 0], [6, null, 1]]);
  var p = new E.Play(notes, 4, {});
  eq(p.press(0, 1.03), 0, '+30 ms perfect');
  eq(p.press(1, 1.94), 1, '-60 ms great');
  eq(p.press(2, 3.11), 2, '+110 ms good');
  eq(p.combo, 3); eq(p.score, 300 + 200 + 100, 'score at ×1');
  eq(p.press(3, 3.5), -1, 'far too early: ignored');
  eq(p.st[3], 0, 'note still waiting');
  p.update(4.2);
  eq(p.counts[3], 1, 'passed note missed'); eq(p.combo, 0, 'miss resets combo');
  eq(p.press(0, 5), 0); eq(p.press(1, 6.0), 0);
  p.update(10);
  var r = p.result();
  deq(r.counts, [3, 1, 1, 1]); eq(r.maxCombo, 3); ok(!r.fc, 'not fc');
  eq(r.early, 1); eq(r.late, 1, 'early/late counted for non-perfect hits');
  near(r.acc, (3 + 0.7 + 0.4) / 6 * 100, 0.01, 'accuracy');
  eq(r.grade, 'D', 'grade from accuracy (68.3%)');
  deq(r.errs.map(Math.round), [30, -60, 110, 0, 0], 'errors kept for the histogram');
  eq(p.press(0, 20), -1, 'nothing left in lane');
});

test('play: multiplier steps up the score', function () {
  var list = []; for (var i = 0; i < 31; i++) list.push([1 + i * 0.5, null, i % 4]);
  var p = new E.Play(mk(list), 4, {});
  list.forEach(function (x) { p.press(x[2], x[0]); });
  eq(p.score, 300 * (9 * 1 + 10 * 2 + 10 * 3 + 2 * 4), 'score with multipliers');
});

test('play: holds — kept, early release, pause settle', function () {
  var p = new E.Play(mk([[1, 3, 0], [4, 6, 1], [7, 9, 2]]), 4, {});
  eq(p.press(0, 1), 0); p.update(2); eq(p.holding[0], 0, 'holding');
  p.update(3.01); eq(p.tailOk, 1, 'tail completes on its own at the end'); eq(p.holding[0], -1);
  eq(p.release(0, 3.05), -1, 'release after completion is a no-op');
  eq(p.press(1, 4.01), 0);
  eq(p.release(1, 5.0), 3, 'early release misses the tail'); eq(p.tailMiss, 1); eq(p.combo, 0, 'tail miss breaks combo');
  eq(p.press(2, 7), 0);
  eq(p.release(2, 9 - 0.1), 0, 'release within tolerance of the end is fine');
  var q = new E.Play(mk([[1, 5, 0]]), 4, {});
  q.press(0, 1); q.settleHolds(); eq(q.tailOk, 1, 'pause forgives a hold'); ok(q.done());
  var m = new E.Play(mk([[1, 3, 0]]), 4, {});
  m.update(2); eq(m.counts[3], 1); eq(m.tailMiss, 1, 'a missed hold misses head and tail'); ok(m.done());
});

test('play: health, failing and no-fail', function () {
  var list = []; for (var i = 0; i < 40; i++) list.push([1 + i, null, i % 4]);
  var p = new E.Play(mk(list), 4, {});
  eq(p.health, E.HEALTH_START);
  p.update(100);
  ok(p.failed, 'misses drain health to a fail'); eq(p.health, 0);
  var r = p.result(); eq(r.grade, 'F'); ok(!r.fc);
  var q = new E.Play(mk(list), 4, { noFail: true });
  q.update(100); ok(!q.failed, 'no-fail never fails'); eq(q.health, 0, 'meter still drops');
  var h = new E.Play(mk(list), 4, {});
  h.press(0, 1); ok(h.health > E.HEALTH_START, 'hits refill health');
});

test('play: practice rate scales windows in real time', function () {
  var p = new E.Play(mk([[1, null, 0], [2, null, 1]]), 4, { rate: 0.5 });
  // virtual 20 ms late at half speed = 40 ms real: still Perfect
  eq(p.press(0, 1.019), 0);
  // virtual 30 ms late = 60 ms real: Great
  eq(p.press(1, 2.03), 1);
  near(p.result().errs[1], 60, 1e-6, 'errors reported in real ms');
});

test('histogram: bins, mean and spread', function () {
  var h = E.histogram([-115, -5, 0, 5, 119, 300], 10);
  eq(h.bins.length, 24); eq(h.lo, -120);
  eq(h.bins[0], 1, 'lowest bin'); eq(h.bins[11], 1, '-5'); eq(h.bins[12], 2, '0 and 5'); eq(h.bins[23], 2, 'top bin incl. clamped');
  eq(h.bins.reduce(function (a, b) { return a + b; }, 0), 6);
  var g = E.histogram([10, 10, 10], 10); eq(g.mean, 10); eq(g.sd, 0);
  eq(E.histogram([], 10).mean, 0);
});

// ---- latency -------------------------------------------------------------------------------
test('latency: offsets map taps and drawing to song time', function () {
  // a note at virtual 2 s, song started at ctx 10 s: a player who taps 30 ms late
  // with audio offset +30 ms lands exactly on it
  near(E.tapV(12.03, 10, 1, 30), 2, 1e-9, 'audio offset removed from taps');
  near(E.tapV(12, 10, 1, 0), 2, 1e-9, 'zero offset');
  near(E.tapV(12.03, 10, 1, -30), 2.06, 1e-9, 'negative offset');
  near(E.tapV(14, 10, 0.5, 0), 2, 1e-9, 'rate scales virtual time');
  near(E.viewV(12, 10, 1, 50), 2.05, 1e-9, 'visual offset draws ahead');
  near(E.viewV(12, 10, 1, -50), 1.95, 1e-9, 'and behind');
  var notes = mk([[2, null, 0]]), p = new E.Play(notes, 4, {});
  eq(p.press(0, E.tapV(12.075, 10, 1, 60)), 0, 'a late tap judged Perfect once the offset is applied');
  var q = new E.Play(mk([[2, null, 0]]), 4, {});
  eq(q.press(0, E.tapV(12.075, 10, 1, 0)), 1, 'without the offset it is only Great');
});

test('latency: calibration from taps', function () {
  var P = 0.6, clicks = [], taps = [];
  for (var i = 0; i < 16; i++) clicks.push(1 + i * P);
  var jitter = [3, -4, 6, -2, 0, 5, -6, 2, 1, -3, 4, -1, 0, 2, -5, 3];
  clicks.forEach(function (c, i) { taps.push(c + (45 + jitter[i]) / 1000); });
  var r = E.calibrate(clicks, taps, P);
  ok(r, 'result');
  near(r.offsetMs, 45, 2, 'offset'); ok(r.spreadMs < 6, 'tight spread'); eq(r.n, 16);
  var early = E.calibrate(clicks, clicks.map(function (c) { return c - 0.02; }), P);
  eq(early.offsetMs, -20, 'early tapper');
  var wild = taps.slice(); wild[3] += 0.2; wild[9] -= 0.15;
  var rw = E.calibrate(clicks, wild, P);
  near(rw.offsetMs, 45, 3, 'outliers rejected'); ok(rw.n < 16, 'outliers dropped');
  eq(E.calibrate(clicks, taps.slice(0, 3), P), null, 'too few taps');
  eq(E.calibrate([], taps, P), null, 'no clicks');
});

// ---- settings ------------------------------------------------------------------------------
test('settings: normalize and clamp', function () {
  var d = E.normSettings(null);
  eq(d.speed, 5); eq(d.audioMs, 0); eq(d.visualMs, 0); eq(d.vol, 80); eq(d.noFail, false); eq(d.pulse, true);
  eq(d.diff, 'normal'); eq(d.song, E.SONGS[0].id);
  deq(d.keys4, [['KeyD'], ['KeyF'], ['KeyJ'], ['KeyK']]);
  deq(d.keys3, [['KeyS'], ['KeyD', 'KeyK'], ['KeyL']]);
  deq(d.practice, { rate: 0.75, sec: -1, loop: true });
  var s = E.normSettings({ speed: 99, audioMs: -999, visualMs: 12.4, vol: 'x', diff: 'nope', song: 'missing', practice: { rate: 0.3, sec: 99 }, keys4: [['KeyA', 'KeyA', 'KeyB'], 'KeyC', ['<bad>'], ['KeyA']] });
  eq(s.speed, 10); eq(s.audioMs, -300); eq(s.visualMs, 12); eq(s.vol, 80); eq(s.diff, 'normal'); eq(s.song, E.SONGS[0].id);
  eq(s.practice.rate, 0.75); eq(s.practice.sec, 15);
  deq(s.keys4, [['KeyA', 'KeyB'], ['KeyC'], ['KeyJ'], ['KeyK']], 'keys deduped, bad codes replaced');
  eq(JSON.stringify(E.normSettings(E.normSettings(s))), JSON.stringify(E.normSettings(s)), 'idempotent');
  ok(E.approachSec(1) > E.approachSec(10), 'higher speed, less time'); eq(E.approachSec(5), 1.8);
});

// ---- bests and the merge -------------------------------------------------------------------
test('bests: record a run', function () {
  var k = E.bestKey('neon-tidepool', 'hard');
  eq(k, 'neon-tidepool:hard');
  var r1 = E.recordBest({}, k, { score: 5000, acc: 91.234, rank: 4, fc: false, maxCombo: 40, failed: false }, 1800000000);
  ok(r1.isNew); eq(r1.prev, null);
  deq(r1.bests[k], { s: 5000, a: 9123, g: 4, fc: 0, c: 40, n: 1, t: 1800000000 });
  var r2 = E.recordBest(r1.bests, k, { score: 4000, acc: 96, rank: 5, fc: true, maxCombo: 30, failed: false }, 1800000100);
  ok(!r2.isNew, 'lower score is not a new best');
  deq(r2.bests[k], { s: 5000, a: 9600, g: 5, fc: 1, c: 40, n: 2, t: 1800000100 }, 'each field keeps its best');
  var r3 = E.recordBest(r2.bests, k, { score: 9000, acc: 99, rank: 0, fc: false, maxCombo: 99, failed: true }, 1800000200);
  ok(!r3.isNew, 'failed run is never a best');
  eq(r3.bests[k].s, 5000); eq(r3.bests[k].n, 3, 'but counts as a play');
  eq(E.recordBest({}, k, { score: 1, acc: 1, rank: 1, failed: false, maxCombo: 1 }, 2200000000).bests[k].t, 2200000000, 'timestamps past 2038');
});

test('bests: merge is a field-wise max, commutative, idempotent, ignores garbage', function () {
  var a = { 'neon-tidepool:hard': { s: 5000, a: 9000, g: 4, fc: 0, c: 40, n: 3, t: 100 }, 'window-seat:easy': { s: 100, a: 5000, g: 1, fc: 0, c: 5, n: 1, t: 50 } };
  var b = { 'neon-tidepool:hard': { s: 4000, a: 9500, g: 5, fc: 1, c: 20, n: 7, t: 90 }, 'glass-rapids:expert': { s: 1, a: 2, g: 1, fc: 0, c: 1, n: 1, t: 1 } };
  var m = E.mergeBests(a, b);
  deq(m['neon-tidepool:hard'], { s: 5000, a: 9500, g: 5, fc: 1, c: 40, n: 7, t: 100 });
  ok(m['window-seat:easy'] && m['glass-rapids:expert'], 'union of keys');
  ok(E.sameBests(m, E.mergeBests(b, a)), 'commutative');
  ok(E.sameBests(m, E.mergeBests(m, m)), 'idempotent');
  ok(E.sameBests(E.mergeBests(E.mergeBests(a, b), a), m), 'absorbing');
  var g = E.mergeBests({ 'bad key': { s: 9 }, 'x:legendary': { s: 9 }, 'ok-song:easy': { s: -5, a: 99999, g: 'x', fc: 'yes' } }, 'junk');
  deq(Object.keys(g), ['ok-song:easy'], 'bad keys dropped');
  deq(g['ok-song:easy'], { s: 0, a: 10000, g: 0, fc: 1, c: 0, n: 0, t: 0 }, 'values clamped');
  deq(E.mergeBests(null, undefined), {});
  deq(E.mergeBests([1, 2], {}), {});
  ok(!E.sameBests(a, b));
});

test('misc: time format and difficulty dots', function () {
  eq(E.fmtTime(0), '0:00'); eq(E.fmtTime(59.6), '1:00'); eq(E.fmtTime(125), '2:05');
  eq(E.dotsFor('easy', 0), 1); eq(E.dotsFor('expert', 99), 5);
  ok(E.dotsFor('hard', 3.6) >= 2 && E.dotsFor('hard', 3.6) <= 4, 'middle of the range');
});

if (failed) { console.error('beattap: ' + failed + ' test(s) failed, ' + checks + ' checks run'); process.exitCode = 1; }
else console.log('beattap: ok — ' + checks + ' checks');
