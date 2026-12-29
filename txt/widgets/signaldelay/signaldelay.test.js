/* Signal Delay without a page — run with: node txt/widgets/signaldelay/signaldelay.test.js
 * The rover's rules, the link with its delay (orders out, pictures back, storm, relay, abort, programs), every one of the
 * 64 sites won by the solver's shortest way sent through the real link at normal and hard delay, the site maker, the old
 * rover's line, what the cameras see, the story's references, and what two devices keep when they meet. */
'use strict';
const assert = require('assert');
const R = require('./signaldelay.js');
const SITES = require('./signaldelay-sites.js');
const STORY = require('./signaldelay-story.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const site = (map, more) => R.parse(Object.assign({ id: 't', map, d: 1, D: 3 }, more || {}));
const at = (s, r) => [r.x, r.y];
const run = (s, orders) => { let r = R.rover(s); for (const o of orders) r = R.stepWith(s, r, o); return r; };

test('drive, turn, bump into rock, back up', () => {
  const s = site('@..#.G');
  let r = run(s, 'FF'); assert.deepEqual(at(s, r), [2, 0]);
  r = run(s, 'FFF'); assert.deepEqual(at(s, r), [2, 0]);                                   // the rock stops it
  r = run(s, 'FFB'); assert.deepEqual(at(s, r), [1, 0]); assert.equal(r.d, 1);
  r = run(s, 'R'); assert.equal(r.d, 2); r = run(s, 'L'); assert.equal(r.d, 0);
  assert.equal(run(s, 'FFB').used, R.COST.F * 2 + R.COST.B);
});

test('dust slides on, slopes only go down, thin ice breaks behind, crevasses end it', () => {
  let s = site('@~~~.#');
  assert.deepEqual(at(s, run(s, 'F')), [4, 0]);                                            // slides until the ground holds
  s = site('@~~~#');
  assert.deepEqual(at(s, run(s, 'F')), [3, 0]);                                            // or a rock stops it
  s = site('@<..');
  assert.deepEqual(at(s, run(s, 'F')), [0, 0]);                                            // up a slope: slides straight back
  s = site('@>..');
  assert.deepEqual(at(s, run(s, 'F')), [2, 0]);
  s = site('@i..');
  let r = run(s, 'FF'); assert.equal(R.tile(s, r, 1), 'X'); r = run(s, 'FFBB'); assert.equal(r.lost, 'fell');
  s = site('@X..'); assert.equal(run(s, 'F').lost, 'fell');
  s = site('@><.'); r = run(s, 'F'); assert(!r.lost && r.t === 1);                          // two facing slopes don't slide forever
});

test('samples, cores, repair, the sled, the track', () => {
  let s = site('@*G'); let r = run(s, 'FA'); assert.equal(r.got, 1);
  s = site('@x.G'); r = run(s, 'FD'); assert.equal(r.got, 1); assert.equal(r.used, R.COST.F + R.COST.D);
  s = site('@pP.|....|...G', { d: 1 }); r = run(s, 'FAA'); assert.equal(r.got, 1); r = run(s, 'FA'); assert.equal(r.fix, 0);
  s = site('T@..G'); r = run(s, 'A'); assert(r.sled >= 0); r = run(s, 'AF'); assert.deepEqual(at(s, r), [2, 0]); assert.equal(r.sled, 1);
  assert.deepEqual(at(s, run(s, 'AFB')), [2, 0]);                                           // no reversing with a sled
  s = site('@:::G'); r = run(s, 'FFFF'); assert(r.won);
});

test('devils push, vents erupt, shade costs, night and power end it', () => {
  let s = site('@....|.....', { devils: [[0, '2,0 2,1']] });
  assert.equal(R.devilAt(s.devils[0], 0), 2); assert.equal(R.devilAt(s.devils[0], 1), 7);
  s = site('@.V..G', { vents: [[2, 0, 3, 1]] });
  let r = run(s, 'FF'); assert.equal(r.lost, 'vent');                                       // there when it goes
  r = run(s, 'HFFFF'); assert(!r.lost);
  s = site('@...G', { shade: [1, 2] }); r = run(s, 'FFFF'); assert.equal(r.used, 4 + 2); assert(r.won);
  s = site('@...G', { night: 3 }); assert.equal(run(s, 'FFFF').lost, 'night');
  s = site('@...G'); s.budget = 2; assert.equal(run(s, 'FFF').lost, 'power');
});

test('the link: three turns out, three turns back', () => {
  const s = site('@....G'), L = R.link(s, 3);
  R.send(L, 'F'); for (let i = 0; i < 6; i++) R.send(L, 'H');
  const moved = L.hist.findIndex(r => r.x === 1);
  assert.equal(moved, 3);                                                                   // sent at clock 0, done at clock 3
  assert.equal(R.arrives(L, moved), 6);                                                     // seen at clock 6
  assert.equal(R.newest(L, 5), 2); assert.equal(R.newest(L, 6), 3);
  const L4 = R.link(s, 4); R.send(L4, 'F'); for (let i = 0; i < 6; i++) R.send(L4, 'H');
  assert.equal(L4.hist.findIndex(r => r.x === 1), 4); assert.equal(R.tauOf(L4, 4), 3);      // every delay starts the site at the same turn
});

test('storms tear out packets and pictures, the relay brings pictures fast', () => {
  const s = site('@....G', { storm: [3, 200, 2, 1] }), L = R.link(s, 3);
  R.send(L, 'F'); R.send(L, 'F'); for (let i = 0; i < 6; i++) R.send(L, 'H');
  assert.equal(L.hist[L.c].x, 1);                                                           // one of the two went out on a torn turn
  assert(L.hist.some(r => r.ev && r.ev.some(e => e.k === 'lostup')));
  assert(R.frameLost(L, 3) && !R.frameLost(L, 4));
  const s2 = site('@....G', { relay: [[4, 9]] }), L2 = R.link(s2, 3);
  for (let i = 0; i < 8; i++) R.send(L2, 'H');
  assert.equal(R.arrives(L2, 5), 6); assert.equal(R.arrives(L2, 2), 5);
});

test('abort clears what waits, programs stop by their rule', () => {
  const s = site('@...........G'), L = R.link(s, 3);
  R.send(L, 'G8n'); R.send(L, 'F'); R.send(L, 'X'); for (let i = 0; i < 9; i++) R.send(L, 'H');
  assert.equal(L.hist[L.c].x, 2);                                                           // the program ran two cells; the F behind it was cleared
  const s2 = site('@...#..G'); let r = run(s2, ['G8b', 'H', 'H', 'H', 'H', 'H', 'H']);
  const L2 = R.link(s2, 3); R.send(L2, 'G8b'); for (let i = 0; i < 9; i++) R.send(L2, 'H');
  assert.equal(L2.hist[L2.c].x, 3); assert(L2.hist.some(q => q.ev && q.ev.some(e => e.k === 'halt')));
  const s3 = site('@..~...G'), L3 = R.link(s3, 3); R.send(L3, 'G8f'); for (let i = 0; i < 9; i++) R.send(L3, 'H');
  assert.equal(L3.hist[L3.c].x, 2);                                                         // stops before ground that isn't flat
  void r;
});

test('the cameras: far cone, ground ring, rocks hide, shade needs the lamp', () => {
  const s = site('.........|.........|....#....|.........|....@....', { d: 0 });
  const r = R.rover(s), far = R.sight(s, r, false);
  assert(far.indexOf(2 * 9 + 4) >= 0); assert(far.indexOf(0 * 9 + 4) < 0);                 // behind the rock
  r.cam = 1; const near = R.sight(s, r, false); assert(near.indexOf(4 * 9 + 2) >= 0);
  const s2 = site('.....|.....|.....|..@..', { d: 0, shade: [2, 7] }), r2 = R.rover(s2);
  assert(R.sight(s2, r2, false).indexOf(7) < 0); r2.lamp = 1; assert(R.sight(s2, r2, false).indexOf(7) >= 0);
});

test('64 sites in 8 parts, every one well formed', () => {
  assert.equal(SITES.length, 64);
  for (let p = 1; p <= 8; p++) assert.equal(SITES.filter(x => x.part === p).length, 8);
  const ids = new Set(); SITES.forEach((x, i) => {
    assert(!ids.has(x.id)); ids.add(x.id); assert.equal(x.n, i + 1); assert(x.name && x.par && x.sol, x.id);
    const s = R.parse(x); assert(s.w >= 6 && s.h >= 6 && s.w * s.h <= 400, x.id); assert(s.goal >= 0 || s.track.length || s.items.length, x.id);
  });
});

test('every site is won by its shortest way through the real link, at normal and hard delay', () => {
  const t0 = Date.now();
  SITES.forEach(x => {
    const s = R.parse(x);
    for (const D of [x.D || 3, (x.D || 3) + 1]) { const L = R.play(s, R.sendsOf(x.sol), D); assert(L.hist[L.c].won, x.id + ' at delay ' + D + ': ' + L.hist[L.c].lost); }
  });
  assert(Date.now() - t0 < 8000);
});

test('the solver finds every par, and nothing shorter exists', () => {
  SITES.forEach(x => { const s = R.parse(x), q = R.solve(s); assert(q, x.id); assert.equal(q.t, x.par[0], x.id); assert(x.par[1] <= q.p, x.id); });
});

test('the shortest way fits the power of the hardest setting, and beats the night', () => {
  SITES.forEach(x => {
    const s = R.parse(x); s.budget = R.battery(s, 1.12, 2);                                // Hard, as the page reckons it
    const L = R.play(s, R.sendsOf(x.sol), (x.D || 3) + 1); assert(L.hist[L.c].won, x.id + ' ' + L.hist[L.c].lost);
    if (s.night) assert(s.night > x.par[0] + 2, x.id + ' night');
  });
});

test('the old rover runs the shortest way three turns ahead, never through rock', () => {
  SITES.filter(x => x.seven).forEach(x => {
    const s = R.parse(x); let r = R.rover(s); r = R.stepWith(s, r, null); r = R.stepWith(s, r, null);
    for (const o of x.sol) { r = R.stepWith(s, r, o); if (r.t >= 3) assert.equal(R.sevenAt(s, r.t - 3), r.y * s.w + r.x, x.id); }
    s.seven.forEach(c => { if (c >= 0) assert(!R.isSolid(s.g[c]), x.id); });
    assert.equal(s.seven[s.seven.length - 1], -1);
    for (let t = 0; t < s.seven.length; t++) assert(R.sevenDir(s, t) >= 0 && R.sevenDir(s, t) < 4);
  });
  assert(SITES.filter(x => x.seven).length >= 16);
});

test('the site maker: the same seed makes the same site, every recipe makes winnable sites', () => {
  const a = R.make(R.recipe(3, 2), 'test:1'), b = R.make(R.recipe(3, 2), 'test:1');
  assert.deepEqual(a, b);
  for (let p = 1; p <= 8; p++) { const raw = R.pick(R.recipe(p, 1), 'test:' + p, 3, p); if (!raw) continue; const L = R.play(R.parse(raw), R.sendsOf(raw.sol), raw.D || 3); assert(L.hist[L.c].won, 'recipe ' + p); }
});

test('the story: every reference exists, every text is short, choices and endings line up', () => {
  const ids = new Set(), by = new Set(SITES.map(x => x.id));
  let words = 0;
  STORY.beats.forEach(b => {
    assert(!ids.has(b.id), 'twice: ' + b.id); ids.add(b.id); assert(/^[a-z0-9-]{1,32}$/.test(b.id));
    assert(by.has(b.site), b.id + ' site'); assert(STORY.cast[b.who], b.id + ' who ' + b.who);
    assert(/^(in|out|see7|t\d+|end:(filed|abort|glass|step38))$/.test(b.at), b.id + ' at ' + b.at);
    if (b.at === 'see7') assert(SITES.find(x => x.id === b.site).seven, b.id + ' needs the old rover');
    const w = b.text.split(/\s+/).length; words += w; assert(w <= 62, b.id + ' has ' + w + ' words');
    if (b.choice) assert(STORY.choices[b.choice], b.id);
    if (b.if) Object.keys(b.if).forEach(k => { assert(STORY.choices[k], b.id + ' if ' + k); String(b.if[k]).split('|').forEach(v => assert(v === '-' || v === '*' || STORY.choices[k].opts.some(o => o[0] === v), b.id + ' value ' + v)); });
    if (b.pic) { const s = R.parse(SITES.find(x => x.id === b.site)); assert(b.pic.length === 6 && R.inside(s, b.pic[0], b.pic[1]), b.id + ' picture'); }
  });
  STORY.proofs.forEach(q => { assert(ids.has(q.after), q.id); assert(q.a >= 0 && q.a < q.opts.length); assert.equal(new Set(q.opts).size, q.opts.length, q.id + ' options differ'); });
  ['filed', 'abort', 'glass', 'step38'].forEach(e => { assert(STORY.endings[e]); assert(STORY.beats.some(b => b.at === 'end:' + e)); });
  assert(ids.has('c3') && STORY.choices.final.opts.length === 4);
  for (let p = 1; p <= 8; p++) assert(STORY.beats.filter(b => b.part === p).length >= 10, 'part ' + p);
  const all = JSON.stringify(STORY);
  ['Elara', 'Thorne', 'Blackwood', 'Raven', 'Evergreen', 'Whispering', 'colour', 'favour'].forEach(w => assert(all.indexOf(w) < 0, w));
  assert(words > 4000);
});

test('two devices: the best of both, whoever is first; nonsense is thrown out', () => {
  const a = R.clean({ at: 9, st: { '1-1': [30, 20, 2], 'bad id!': [1, 1, 3] }, pf: { p1: 1 }, ch: { c1: 'keep' }, pics: [['1-1', 1, 2, 0, 0, 5, 2], ['x', 1]], d: { '2026-12-28': 30, nope: 3 } });
  const b = R.clean({ at: 7, st: { '1-1': [28, 22, 3], '1-2': [40, 30, 1] }, pf: { p2: 1 }, ch: { c1: 'report' }, pics: [['1-2', 1, 1, 1, 0, 9, 0]], d: { '2026-12-28': 25 } });
  const m = R.merge(a, b);
  assert.deepEqual(m, R.merge(b, a)); assert.deepEqual(m, R.merge(m, a));
  assert.equal(m.at, 9); assert.deepEqual(m.st['1-1'], [28, 20, 3]); assert.equal(m.pics.length, 2); assert.equal(m.d['2026-12-28'], 25);
  assert.deepEqual(Object.keys(m.pf).sort(), ['p1', 'p2']);
  [null, 7, 'x', [], { at: 'lots', st: 5, pics: 'no', ch: { c1: 5 } }].forEach(x => { const c = R.clean(x); assert.equal(c.at, 1); assert.deepEqual(c.st, {}); });
  assert(JSON.stringify(R.clean(Object.assign({}, m, { pics: Array(400).fill(['1-1', 1, 2, 0, 0, 5, 2]) }))).length < 190000);
});

console.log(n + ' right');
