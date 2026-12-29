// Night Watch: node txt/widgets/nightwatch/nightwatch.test.js — the rules, every job won by its stored way through the real rules,
// a careless thief caught, the floors of the endless house proven, links old and new, what is kept.
const G = require('./nightwatch.js'), DATA = require('./nightwatch-levels.js');
G.useData(DATA);
let right = 0, wrong = 0;
function ok(c, name) { if (c) { right++; console.log('ok   ' + name); } else { wrong++; console.log('WRONG ' + name); } }
const t0 = Date.now();

// ---- the rooms
DATA.maps.forEach(m => { const M = G.mapOf(m.id); ok(M && M.rows.every(r => r.length === M.w) && M.en && M.ex && M.guard && M.room[M.guard[1] * M.w + M.guard[0]], 'floor ' + m.id + ' is whole: a guard room, a way in, the gold'); });
DATA.rooms.forEach(id => { const M = G.mapOf(id); ok(M.v2 && M.out && M.gems.length >= 3, 'room ' + id + ' (' + M.name + ') has a rope and gems, for rounds sent to friends'); });

// ---- the jobs: each has a way out, never seen, on every light; and a way with every gem (three stars)
ok(DATA.jobs.length === 40 && new Set(DATA.jobs.map(j => j.id)).size === 40, '40 jobs, all different');
DATA.jobs.forEach((j, i) => {
  const W = G.jobWorld(j), inp = G.unpackRun(j.sol), all = G.unpackRun(j.solg || j.sol);
  const wins = [0, 1, 2].every(d => { const R = G.replay(W, d, inp); return R.out && R.out.won && R.mMax === 0; });
  const R3 = G.replay(W, 1, all);
  ok(wins && G.stars(W, R3) === 3, 'job ' + (i + 1) + ' “' + j.name + '”: out in ' + K(j.best) + ' on every light; three stars in ' + K(R3.out ? R3.out.t : 0));
});
// a careless thief (the shortest way, no waiting) is caught from job 6 on
let careless = 0;
DATA.jobs.slice(5).forEach(j => {
  const W = G.jobWorld(j), bare = G.solve(G.jobWorld(Object.assign({}, j, { guards: [], cams: [], lasers: [], sleepers: [], rival: null })), G.PROOF);
  if (bare.ok) { const R = G.replay(W, 1, bare.inp); if (R.out && R.out.won) careless++; }
});
ok(careless === 0, 'a careless thief gets out of none of jobs 6 to 40');
function K(t) { return (t / 10).toFixed(1) + ' s'; }

// ---- the rules
{
  const j = DATA.jobs[2], W = G.jobWorld(j), R = G.replay(W, 1, G.unpackRun(j.sol));
  const F0 = G.frameAt(W, R.lootT + 1, -1, 0), F1 = G.frameAt(W, R.lootT + 1, R.lootT, 0);
  ok(F0.gs[0].a !== F1.gs[0].a && F1.siren, 'the alarm turns the guards round');
  const R2 = G.newRun(W, 1); for (let i = 0; i < 40 && !R2.out; i++) G.stepRun(W, R2, 0, 0);
  ok(!R2.out || R2.out.why !== 21, 'waiting at the way in is allowed');
}
{
  // the eye: at the edge of the light it fills slowly, close up fast, and empties in the dark
  const M = G.parseMap({ id: 't', rows: ['#########', '#.......#', '#.......#', '#X......#', '#E......#', '#########'] });
  const tape = G.makeTape(Array(30).fill(30), Array(30).fill(10), Array(30).fill(32), []);
  const W = G.world({ map: M, v2: true, out: [1, 4], guards: [{ tape }] }), R = G.newRun(W, 1);
  R.x = 10; R.y = 10; R.F = G.frameAt(W, 1, -1, 0);
  ok(G.seen(W, R.F, R.C, 10, 10) === 1 && G.seen(W, R.F, R.C, 24, 10) === 5, 'far in the light is seen, close up is seen more');
}
{
  // running is heard, creaky boards are heard even walking, a sleeper hears farther
  const M = G.parseMap({ id: 't', rows: ['#########', '#.;;;;;.#', '#.......#', '#X......#', '#E......#', '#########'] });
  const tape = G.makeTape(Array(30).fill(30), Array(30).fill(6), Array(30).fill(0), []);
  const W = G.world({ map: M, v2: true, out: [1, 4], guards: [{ tape }], sleepers: [[1, 1]] }), F = G.frameAt(W, 1, -1, 0);
  ok(G.heard(W, F, 22, 6, false) === 15 && !G.heard(W, F, 22, 10, false) && G.heard(W, F, 22, 10, true) === 15, 'creaky boards and running are heard');
  ok(G.heard(W, F, 6, 14, true) === 17, 'a sleeper wakes when you run close');
}

// ---- endless floors and the daily job: made from a seed and proven
{
  let made = 0, tries = 0;
  for (let n = 1; n <= 6; n++) for (let k = 0; k < 8; k++) { tries++; const job = G.genFloor('test' + n + '/' + k, n), W = G.jobWorld(job), s = G.solve(W, G.floorCone(job, G.PROOF)); if (s.ok) { const R = G.replay(W, 1, s.inp, { cone: G.floorCone(job, G.DIFF[1]) }); if (R.out && R.out.won) { made++; break; } } }
  ok(made === 6, 'floors 1 to 6 of the endless house can be made and won (' + tries + ' seeds tried)');
  let day = 0; for (let k = 0; k < 14 && !day; k++) { const job = G.genFloor('day2026-12-29' + (k ? '/' + k : ''), 10, true), W = G.jobWorld(job), s = G.solve(W, G.floorCone(job, G.PROOF)); if (s.ok) day = k + 1; }
  ok(day > 0, 'the daily job of 2026-12-29 is made (seed ' + day + ')');
}

// ---- links: a round of now, sent and played and sent back
{
  const M = G.mapOf('r1'), tape = G.compile(M, { a: 0, steps: [[7, 4], ['w', 20, 16, 8], [3, 6], ['w', 12, 32, 6]] });
  ok(!G.checkTape(M, tape), 'a round walked in the Gallery is a round');
  const code = G.packPatrol({ map: 'r1', name: 'Zoë <b>', bet: '', diff: 1, tape }), P = G.unpackPatrol(code);
  ok(!P.error && P.name === 'Zoë b' && P.tape.L === tape.L, 'a round goes into a link and comes out the same, the name cleaned');
  const W = G.patrolWorld(P), s = G.solve(W, G.PROOF);
  ok(W.v2 && W.gems.length >= 3 && s.ok, 'a friend can steal against it, by today’s rules');
  const rc = G.packResult(code, { name: 'Ödön', inp: s.inp }), r = G.unpackResult(rc);
  ok(!r.error && r.won && r.name === 'Ödön' && r.t === s.t, 'the result goes back and plays the same');
  ok(G.unpackPatrol(code.slice(0, -5)).error && G.unpackResult(rc.slice(0, -3)).error && G.unpackPatrol('x').error && G.unpackPatrol(code.replace('r1', 'zz')).error, 'cut, damaged and unknown links are refused');
  const walked = G.makeTape([10, 11, 12], [10, 10, 10], [0, 0, 0], []);
  ok(G.checkTape(M, walked) === 'short', 'a round of a moment is no round');
}
// ---- a link sent with the first version still opens and plays exactly as it did then
{
  const code = '1.gil2.Wm_DqyBi.TG9zZXIgYnV5cyB0aGUgcGl6emE.1.AKAuAb9yKvFvHvdzbvKvdvbvFvMvdvbvFz-CPzR9ujv-9-8JvR96-Ad7b9uKvivTvnvlvTzRvjvgvTvRzevjvlvivU3.6-';
  const rc = code + '~w5Zkw7Zu.LbGbLbHjRjNbSbNZ.0r';
  const P = G.unpackPatrol(code), r = G.unpackResult(rc);
  ok(!P.error && P.name === 'Zoë b' && P.bet === 'Loser buys the pizza' && !G.patrolWorld(P).v2, 'an old round opens, by its old rules');
  ok(!r.error && r.won && r.t === 46 && r.name === 'Ödön', 'an old result plays the same: out in 4.6 s');
}

// ---- what is kept
{
  const c = G.clean({});
  ok(c.jobs && !Object.keys(c.jobs).length && c.deep.f === 0 && Array.isArray(c.pv), 'nothing kept → a fresh start');
  [null, 7, 'x', [], { jobs: 5, pv: 'no', tries: {}, daily: [], deep: 'deep' }, { jobs: { j1: null, j2: 'x', j3: { s: 9, t: -4, n: 'many' } } }].forEach((raw, i) => {
    let c2; try { c2 = G.clean(raw); } catch (e) { c2 = null; }
    ok(c2 && c2.jobs && c2.deep && Array.isArray(c2.tries), 'broken kept data ' + i + ' is made sound');
  });
  const c3 = G.clean({ jobs: { j3: { s: 9, t: -4, n: 2 } } });
  ok(c3.jobs.j3.s === 3 && c3.jobs.j3.t === 0, 'stars and times are kept in bounds');
  // the first version's data: its jobs are gone, how many were won opens as many new ones, friends' rounds stay
  const v1 = { jobs: { g1: { m: 7, t: 60, n: 2, w: 1 }, g2: { m: 1, t: 90, n: 1, w: 1 }, m4: { m: 0, t: 0, n: 3, w: 0 } }, read: { g1a: 1 }, end: 'roz', pv: [{ id: 'abc', code: '1.gil1.x', mine: 1, made: 5, res: [] }], daily: { '2026-12-28': 140 } };
  const c4 = G.clean(v1);
  ok(!c4.jobs.g1 && c4.open === 2 && G.reach(c4) === 5 && c4.pv.length === 1 && c4.daily['2026-12-28'] === 140 && !c4.read && !c4.end, 'the first version’s progress: 2 jobs won open 2 new ones; rounds and dailies stay; story gone');
  ok(G.clean({ jobs: { j99: { s: 3 } } }).jobs.j99 === undefined, 'jobs that no longer exist fall away');
  const a = { jobs: { j1: { s: 1, t: 50, n: 3 } }, deep: { f: 4, g: 80 } }, b = { jobs: { j1: { s: 3, t: 70, n: 1 }, j2: { s: 2, t: 40, n: 1 } }, deep: { f: 2, g: 120 } };
  const ab = G.merge(a, b), ba = G.merge(b, a);
  ok(JSON.stringify(ab) === JSON.stringify(ba) && ab.jobs.j1.s === 3 && ab.jobs.j1.t === 50 && ab.deep.f === 4 && ab.deep.g === 120, 'two devices merge to the better of both, either way round');
  ok(G.reach(G.clean({})) === 3 && G.reach(G.clean({ jobs: { j5: { s: 1 } } })) === 8, 'jobs open three past the last one won');
}

console.log((Date.now() - t0) + ' ms');
console.log(right + ' right' + (wrong ? ', ' + wrong + ' WRONG' : ''));
if (wrong) process.exitCode = 1;
