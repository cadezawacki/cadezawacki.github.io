// Night Watch: node txt/widgets/nightwatch/nightwatch.test.js — the rules, every job proven by a search through space and time, the links, what is kept, the story.
const G = require('./nightwatch.js'), DATA = require('./nightwatch-jobs.js'), STORY = require('./nightwatch-story.js');
G.useData(DATA);
let right = 0, wrong = 0;
function ok(c, name) { if (c) { right++; console.log('ok   ' + name); } else { wrong++; console.log('WRONG ' + name); } }
const t0 = Date.now();

// ---- the floors
DATA.maps.forEach(m => {
  const M = G.mapOf(m.id);
  const fine = M && M.rows.every(r => r.length === M.w) && M.guard && M.en && M.ex && M.room[M.guard[1] * M.w + M.guard[0]];
  ok(fine, 'map ' + m.id + ' (' + m.name + ') is whole, with a guard room, a way in and an exhibit');
});
ok(DATA.maps.length === 12 && new Set(DATA.maps.map(m => m.house)).size === 6, '12 floors in 6 houses');

// ---- the campaign: every heist has a way through for the thief, on every light, played through the real rules
const heists = DATA.jobs.filter(j => j.kind === 'heist'), guards = DATA.jobs.filter(j => j.kind === 'guard');
ok(DATA.jobs.length >= 50 && new Set(DATA.jobs.map(j => j.h)).size === 6, DATA.jobs.length + ' jobs in 6 houses');
ok(new Set(DATA.jobs.map(j => j.id)).size === DATA.jobs.length, 'job ids are all different');
heists.forEach(j => {
  const W = G.jobWorld(j), s = G.solve(W, G.PROOF);
  const wins = s.ok && [0, 1, 2].every(d => { const R = G.replay(W, d, s.inp); return R.out && R.out.won; });
  ok(wins && j.par > j.best, 'heist ' + j.id + ' “' + j.name + '”: a way out in ' + (s.ok ? s.t : '–') + ' ticks, won on Relaxed, Normal and Hard');
});
// ---- the guard jobs: a round that can be walked (the stored one) keeps the computer thief out on every light
guards.forEach(j => {
  const M = G.mapOf(j.map), tape = G.compile(M, j.ref), room = G.roomOf(M, j);
  const filed = tape && !G.checkTape(M, tape, room);
  const W = filed && G.jobWorld(j, tape);
  const shut = filed && !G.solve(W, G.GPROOF).ok && [0, 1, 2].every(d => !G.solve(W, G.guardCone(d)).ok);
  const tools = (j.ref.steps || []).every(s => !Array.isArray(s) || typeof s[0] === 'number' || s[0] === 'w' || (j.tools || '').includes(s[0]));
  const open = G.solve(G.jobWorld(j), G.GPROOF).ok;      // without the player's round, the thief walks in: the job is a real one
  ok(filed && shut && tools && open && tape.L <= G.MAXTAPE, 'guard job ' + j.id + ' “' + j.name + '”: a round of ' + (tape ? tape.L : '–') + ' ticks with its own tools keeps the thief out');
});
guards.forEach(j => {
  const M = G.mapOf(j.map), keys = G.keysOf(j), desk = j.desk || M.guard, room = G.roomOf(M, j);
  const passes = keys.length === 2 && !G.keysMissed(M, keys, G.compile(M, j.ref)).length && keys.every(([x, y]) => M.walk[y * M.w + x] && !room[y * M.w + x]);
  const lazy = G.compile(M, { at: desk, a: 0, steps: keys.concat([desk]) }), easy = lazy && !G.solve(G.jobWorld(j, lazy), G.guardCone(0)).ok;
  ok(passes, 'guard job ' + j.id + ': its round turns the key at both brass clocks' + (easy ? ' (a plain walk past them is enough here)' : ', and a plain walk past them is not enough'));
});
// ---- the nights of the daily
const dailyOk = DATA.daily.length >= 30 && DATA.daily.every(j => { const W = G.jobWorld(j), s = G.solve(W, G.PROOF); return s.ok && G.replay(W, 2, s.inp).out.won; });
ok(dailyOk, DATA.daily.length + ' daily nights, each with a way out');

// ---- tapes survive a link exactly
let same = true;
DATA.jobs.concat(DATA.daily).forEach(j => { const M = G.mapOf(j.map); (j.guards || []).forEach(g => { const T = G.compile(M, g.s), U = G.unpackTape(M, G.packTape(T), false); same = same && U && U.L === T.L && ['x', 'y', 'a'].every(k => T[k].every((v, i) => v === U[k][i])) && JSON.stringify(U.doorT) === JSON.stringify(T.doorT) && JSON.stringify(U.lampT) === JSON.stringify(T.lampT) && JSON.stringify(U.alarm) === JSON.stringify(T.alarm); }); });
ok(same, 'every guard’s tape packs and unpacks to the same steps, doors, lamp and mat');
const g8 = DATA.jobs.find(j => j.id === 'g8'), M8 = G.mapOf(g8.map), T8 = G.compile(M8, { at: M8.guard, a: 0, steps: [[18, 3], ['d', 2], [11, 4], ['a'], ['l'], [3, 3], ['d', 0], [13, 2]] });
const P = { map: 'gil2', name: 'Zoë <b>&"', bet: 'Loser buys the 🍕 pizza', diff: 2, tape: T8 };
const code = G.packPatrol(P), back = G.unpackPatrol(code);
ok(code.length < 1500 && /^[A-Za-z0-9._~-]+$/.test(code), 'a patrol link is short (' + code.length + ' characters) and safe in an address');
ok(!back.error && back.name === 'Zoë b&"' && back.bet === 'Loser buys the 🍕 pizza' && back.diff === 2 && back.tape.L === T8.L && back.tape.x.every((v, i) => v === T8.x[i]) && back.tape.a.every((v, i) => v === T8.a[i]) && back.tape.alarm.t === T8.alarm.t && back.tape.lampT.join() === T8.lampT.join() && T8.lampT.length === 1, 'a patrol link comes back the same, names cleaned');
const W8 = G.patrolWorld(back), s8 = G.solve(W8, G.DIFF[2]), inp = s8.ok ? s8.inp : G.bare(W8).inp, R8 = G.replay(W8, 2, inp);
const rc = G.packResult(code, { name: 'Ödön', inp: R8.inp }), rb = G.unpackResult(rc);
ok(!rb.error && rb.name === 'Ödön' && rb.inp.join() === R8.inp.join() && rb.t === (R8.out ? R8.out.t : R8.t) && rb.won === !!(R8.out && R8.out.won), 'a result link replays the same run (' + rc.length + ' characters)');
ok(G.unpackRun(G.packRun(R8.inp)).join() === R8.inp.join(), 'runs pack and unpack');
// broken links are refused politely
const bad = [code.slice(0, -5), code.replace(/\.(.)/, (m, c) => '.' + (c === 'A' ? 'B' : 'A')), '2' + code.slice(1), code.replace('gil2', 'zzz9'), 'x'.repeat(3000), '', null, 42, '1.gil1.a.b.1.!!!!.zz', code + '~', code + '~abc.def.gh', rc.slice(0, -3) + 'AAA'];
const refused = bad.map(s => (String(s).includes('~') ? G.unpackResult(s) : G.unpackPatrol(s)));
ok(refused.every(r => r && typeof r.error === 'string' && r.error.length > 10 && r.error.length < 90), 'broken, cut and changed links are refused with a sentence');
let garbled = 0;
for (let i = 0; i < 300; i++) { const r = require('../../core/widget-kit.js').rng('nw' + i), s = code.split(''), k = r.int(0, s.length - 1); s[k] = 'ABCxyz019_-'[r.int(0, 10)]; try { const u = G.unpackPatrol(s.join('')); if (u.error || (u.tape && !G.checkTape(G.mapOf(u.map), u.tape))) garbled++; } catch (e) { /* a throw is a failure */ } }
ok(garbled === 300, 'a link with one wrong letter never crashes: 300 tried');

// ---- what is kept
const c0 = G.clean({});
ok(c0 && typeof c0.jobs === 'object' && Array.isArray(c0.pv) && Array.isArray(c0.tries), 'nothing kept → a fresh start');
const junk = [null, 5, 'x', [], { jobs: 'x', pv: 'y', tries: 3, read: [], daily: null }, { jobs: { g1: { m: 'a', t: -4, n: {} }, zz: 1 }, pv: [{ id: 1 }, null, { id: 'a', code: 5, res: 'q' }], tries: [null, { id: 'x', at: 'y' }] }];
ok(junk.every(j => { try { const c = G.clean(j); return c && typeof c.jobs === 'object' && JSON.stringify(G.clean(c)) === JSON.stringify(c); } catch (e) { return false; } }), 'broken kept data does not crash and cleans once');
const A = G.clean({ jobs: { g1: { m: 1, t: 60, n: 2, w: 1 } }, read: { g1a: 1 }, pv: [{ id: 'p1', code: code, mine: 1, made: 5, res: [{ who: 'Ann', won: 1, t: 90, why: 0, run: 'A', at: 7 }] }], tries: [{ id: 'p2', guard: 'Bo', won: 0, t: 30, at: 3 }], daily: { '2026-12-28': 120 } });
const Bk = G.clean({ jobs: { g1: { m: 6, t: 55, n: 1, w: 1 }, g2: { m: 0, t: 0, n: 3, w: 0 } }, read: { g1b: 1 }, pv: [{ id: 'p1', code: code, mine: 0, made: 9, res: [{ who: 'Cy', won: 0, t: 40, why: 1, run: 'B', at: 8 }] }], tries: [], daily: { '2026-12-28': 100, '2026-12-29': 140 } });
const ab = G.merge(A, Bk), ba = G.merge(Bk, A);
ok(JSON.stringify(ab) === JSON.stringify(ba), 'two devices merge the same either way');
ok(ab.jobs.g1.m === 7 && ab.jobs.g1.t === 55 && ab.jobs.g2 && ab.read.g1a && ab.read.g1b && ab.pv[0].res.length === 2 && ab.daily['2026-12-28'] === 100, 'merging keeps the best of both');
const big = { jobs: {}, read: {}, pv: [], tries: [], daily: {} };
DATA.jobs.forEach(j => { big.jobs[j.id] = { m: 7, t: 999, n: 99, w: 1 }; big.read[j.id + 'a'] = big.read[j.id + 'b'] = 1; });
for (let i = 0; i < 30; i++) big.pv.push({ id: 'p' + i, code, mine: 1, made: i, res: Array.from({ length: 20 }, (x, k) => ({ who: 'Somebody ' + k, won: 1, t: 500, why: 0, run: G.packRun(R8.inp), at: k })) });
for (let i = 0; i < 90; i++) big.tries.push({ id: 'p' + i, guard: 'Someone', won: 1, t: 400, at: i });
for (let i = 0; i < 800; i++) big.daily['2026-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(1 + (i % 28)).padStart(2, '0') + (i > 335 ? 'x' : '')] = 100;
ok(JSON.stringify(G.clean(big)).length < 190000, 'kept data stays small when full (' + JSON.stringify(G.clean(big)).length + ' bytes)');

// ---- the story
const people = STORY.people, words = s => s.split(/\s+/).length;
const lines = []; Object.keys(STORY.beats).forEach(k => { const b = STORY.beats[k]; (b.pre || []).concat(b.post || []).forEach(l => lines.push(l)); });
Object.values(STORY.endings).forEach(e => e.lines.forEach(l => lines.push(l))); STORY.gap.forEach(l => lines.push(l));
ok(DATA.jobs.every(j => STORY.beats[j.id] && STORY.beats[j.id].pre && STORY.beats[j.id].post), 'every job has a letter before and after');
ok(Object.keys(STORY.beats).every(k => DATA.jobs.some(j => j.id === k)), 'every letter belongs to a job');
ok(lines.every(l => people[l[0]] && typeof l[1] === 'string' && l[1].length > 0), 'every line is spoken by someone who exists (' + lines.length + ' lines)');
ok(lines.every(l => words(l[1]) <= 60), 'no line is longer than 60 words (longest ' + Math.max(...lines.map(l => words(l[1]))) + ')');
const all = JSON.stringify(STORY);
ok(!/Elara|Thorne|Blackwood|Raven|Evergreen|Whispering|tapestry|testament to|delve/i.test(all), 'no stock names or phrases');
ok(heists.every(j => STORY.beats[j.id].take), 'every heist says what was taken');
ok(STORY.houses.length === 6 && Object.keys(STORY.endings).length === 3, 'six houses, three endings');
console.log('story: ' + lines.reduce((a, l) => a + words(l[1]), 0) + ' words');

ok(Date.now() - t0 < 30000, 'all of it in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
process.exitCode = wrong ? 1 : 0;
