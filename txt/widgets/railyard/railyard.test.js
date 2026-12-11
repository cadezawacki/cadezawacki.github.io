// Rail Yard tests: node txt/widgets/railyard/railyard.test.js
// Not loaded by the app. Exits non-zero on any failure.
'use strict';
var E = require('./railyard.js');
var D = require('./railyard-levels.js');

var checks = 0, failures = [];
function ok(cond, msg) { checks++; if (!cond) failures.push(msg); }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function lv(o) { var L = E.parseLevel(o); if (L.err) throw new Error(L.err + ' in ' + JSON.stringify(o.rows)); return L; }
function sim(o, frames) { var L = lv(o); return E.simulate(L, L.ref, { frames: !!frames }); }
function res(o) { return sim(o).res; }
var T = E.T, S1 = E.STRAIGHT, CU = E.CURVE, CR = E.CROSS, PT = E.POINTS, SG = E.SIGNAL;
var N = 0, EA = 1, SO = 2, WE = 3;
var ALL = { x: true, p: true, s: true }, NONE = { x: false, p: false, s: false };

// ---------- tiles and connectivity ----------
(function () {
  eq(E.tileMask(T(S1, 0)), 5, 'vertical straight joins N and S');
  eq(E.tileMask(T(S1, 1)), 10, 'horizontal straight joins E and W');
  eq(E.tileMask(T(CU, 0)), 3, 'curve 0 joins N and E');
  eq(E.tileMask(T(CU, 3)), 9, 'curve 3 joins W and N');
  eq(E.tileMask(T(CR, 0)), 15, 'crossing joins all four');
  eq(E.tileMask(T(SG, 1)), 10, 'a signal is a straight');
  eq(E.exitOf(T(S1, 1), WE, 0), EA, 'straight: in west, out east');
  eq(E.exitOf(T(S1, 1), N, 0), -1, 'straight: no way in from the side');
  eq(E.exitOf(T(CU, 0), N, 0), EA, 'curve: in north, out east');
  eq(E.exitOf(T(CU, 0), EA, 0), N, 'curve: in east, out north');
  eq(E.exitOf(T(CR, 0), N, 0), SO, 'crossing goes straight over');
  eq(E.exitOf(T(CR, 0), EA, 0), WE, 'crossing goes straight over (other line)');
  // points: stem W, curve S ('W'); the stem state decides
  var P = E.TCH.W;
  eq(E.ptsStem(P & 7), WE, 'W points: stem west');
  eq(E.ptsCurve(P & 7), SO, 'W points: curve south');
  eq(E.exitOf(P, WE, 0), EA, 'facing points, state 0: straight on');
  eq(E.exitOf(P, WE, 1), SO, 'facing points, state 1: round the curve');
  eq(E.exitOf(P, EA, 1), WE, 'trailing from the straight: out the stem');
  eq(E.exitOf(P, SO, 0), WE, 'trailing from the curve: out the stem');
  eq(E.exitOf(P, N, 0), -1, 'points: no fourth way in');
  ok(E.isFacing(P, WE) && !E.isFacing(P, EA) && !E.isFacing(P, SO), 'only the stem is facing');
  eq(E.ptsCurve(E.TCH.w & 7), N, 'w points: curve north');
  // every tile char round-trips and is valid
  Object.keys(E.TCH).forEach(function (c) {
    var t = E.TCH[c];
    ok(E.validTile(t), 'valid tile ' + c);
    eq(E.CHT[t], c, 'tile char round trip ' + c);
    // a train that goes in and out can come back the other way
    for (var e = 0; e < 4; e++) for (var st = 0; st < 2; st++) {
      var x = E.exitOf(t, e, st);
      if (x >= 0) ok(E.hasRoute(t, x, e), 'route back through ' + c);
    }
  });
  ok(!E.validTile(T(S1, 2)) && !E.validTile(T(CR, 1)) && !E.validTile(0), 'invalid tiles rejected');

  // drawing: segments, merges, cycling, taps
  eq(E.segTile(WE, EA), T(S1, 1), 'segment W–E is a straight');
  eq(E.segTile(N, EA), T(CU, 0), 'segment N–E is curve 0');
  eq(E.segTile(WE, N), T(CU, 3), 'segment W–N is curve 3');
  eq(E.mergeTile(T(S1, 1), N, SO, ALL), T(CR, 0), 'straight over a straight makes a crossing');
  eq(E.mergeTile(T(S1, 1), N, SO, NONE), T(S1, 0), 'without crossings the new straight replaces');
  eq(E.mergeTile(T(S1, 1), WE, SO, ALL), E.TCH.W, 'a branch off a straight makes points');
  eq(E.mergeTile(T(S1, 1), WE, SO, { x: true }), T(CU, 2), 'without points the curve replaces');
  eq(E.mergeTile(T(S1, 1), EA, WE, ALL), T(S1, 1), 'drawing an existing route keeps the tile');
  eq(E.mergeTile(0, N, EA, ALL), T(CU, 0), 'drawing on empty ground lays the segment');
  var t = T(CU, 0), seen = {};
  for (var i = 0; i < 4; i++) { seen[t] = 1; t = E.cycleTile(t); }
  eq(t, T(CU, 0), 'curves cycle through four turns');
  eq(Object.keys(seen).length, 4, 'four different curves');
  t = E.TCH.N; seen = {};
  for (i = 0; i < 8; i++) { seen[t] = 1; t = E.cycleTile(t); }
  eq(Object.keys(seen).length, 8, 'points cycle through all eight');
  eq(t, E.TCH.N, 'points cycle back');
  eq(E.cycleTile(T(S1, 0)), T(S1, 1), 'straights flip');
  eq(E.cycleTile(T(CR, 0)), T(CR, 0), 'a crossing has one shape');
  eq(E.autoTile((1 << WE) | (1 << EA), ALL), T(S1, 1), 'tap between west and east: straight');
  eq(E.autoTile((1 << WE) | (1 << SO), ALL), T(CU, 2), 'tap between west and south: curve');
  eq(E.autoTile((1 << WE) | (1 << EA) | (1 << SO), ALL) >> 3, PT, 'tap with three neighbors: points');
  eq(E.autoTile(15, ALL), T(CR, 0), 'tap with four neighbors: crossing');
  eq(E.autoTile(15, NONE) >> 3, S1, 'no crossing when not allowed');
  eq(E.autoTile(0, ALL, SG) >> 3, SG, 'signal tool lays a signal');
})();

// ---------- simulation ----------
(function () {
  var r = sim({ rows: ['>0 -* -* -* @b'], sched: ['b'] }, true);
  ok(r.ok, 'a straight line delivers');
  eq(r.res.t, 4, 'one square per tick (spawn at tick 0)');
  eq(r.frames.length, 5, 'one frame per tick');
  eq(r.frames[1].trains[0].k, 1, 'tick 1: first square');
  eq(r.done, 1, 'one delivered');
  // movement through curves, timing
  r = sim({ rows: ['>0 -* 7* ..', '#. .. |* ..', '.. .. L* @b'], sched: ['b.b'] });
  ok(r.ok, 'bends deliver');
  eq(r.res.t, 7, 'second train two ticks later');

  // failures
  var x = res({ rows: ['>0 -* -* -* -* <1', '.. .. .. .. .. @b'], sched: ['b', 'b'] });
  eq(x.kind, 'headon', 'trains swapping squares meet head-on');
  eq(x.fails[0].at, 'edge', 'head-on happens between squares');
  eq(x.t, 3, 'head-on tick');
  x = res({ rows: ['>0 -* -* -* <1', '.. .. .. .. @b'], sched: ['b', 'b'] });
  eq(x.kind, 'crash', 'two trains onto one square crash');
  eq(x.fails[0].k, 2, 'crash square');
  var cross = ['.. .. v1 .. ..', '>0 -* +* -* @b', '.. .. |* .. ..', '.. .. @b .. ..'];
  x = res({ rows: cross, sched: ['b', '.b'] });
  eq(x.kind + '/' + x.fails[0].why, 'crash/crossing', 'same tick on a crossing collides');
  ok(res({ rows: cross, sched: ['b', 'b'] }).ok, 'a tick apart on a crossing is fine');
  x = res({ rows: ['>0 -* -* .. @b'], sched: ['b'] });
  eq(x.kind + '/' + x.fails[0].why, 'derail/end', 'off the end of the track');
  x = res({ rows: ['>0 -* -* -*', '.. .. .. @b'], sched: ['b'] });
  eq(x.kind + '/' + x.fails[0].why, 'derail/edge', 'off the edge of the yard');
  x = res({ rows: ['>0 -* -* #. @b'], sched: ['b'] });
  eq(x.kind + '/' + x.fails[0].why, 'derail/rock', 'into the scenery');
  x = res({ rows: ['>0 -* |* -* @b'], sched: ['b'] });
  eq(x.kind + '/' + x.fails[0].why, 'derail/gap', 'into track that doesn’t join');
  x = res({ rows: ['>0 -* -* <1', '.. .. .. @b'], sched: ['b', '....'] });
  eq(x.kind + '/' + x.fails[0].why, 'derail/tunnel', 'into a tunnel');
  x = res({ rows: ['>0 -* -* @g', '.. .. .. @b'], sched: ['b'] });
  eq(x.kind, 'wrong', 'wrong station fails');
  eq(x.fails[0].sc, 1, 'wrong station color reported');
  x = res({ rows: ['>0 -* -* @b', '.. .. .. @b'], sched: ['b'] });
  eq(x.kind, 'unserved', 'a station that never gets a train fails');
  x = res({ rows: ['.. .. @b', '>0 e* 7*', '.. L* J*'], sched: ['b'] });
  eq(x.kind, 'loop', 'going round forever is caught');

  // points: facing trains alternate, trailing trains don't flip them
  var pts = ['>0 W* -* @b', '.. L* -* @g'];
  r = sim({ rows: pts, sched: ['b.g.b'] });
  ok(r.ok, 'facing points: straight, curve, straight');
  eq(r.world.pts[1], 1, 'three facing trains leave the points set to curve');
  eq(res({ rows: pts, sched: ['g.b'] }).kind, 'wrong', 'the first train always goes straight');
  r = sim({ rows: ['>0 -* e* -* @b', '.. .. |* .. ..', '.. .. ^1 .. ..'], sched: ['b...b', '..b'] });
  ok(r.ok, 'trailing points merge two lines');
  eq(r.world.pts[2], 0, 'trailing trains don’t flip the points');
  ok(sim({ rows: ['>0 -. W. -* @b', '.. .. L* -* @g'], sched: ['b.g'] }).ok, 'locked points work too');

  // paint sheds
  ok(res({ rows: ['>0 -* -r -* @r'], sched: ['b'] }).ok, 'a shed repaints the train');
  eq(res({ rows: ['>0 -* -* -* @r'], sched: ['b'] }).kind, 'wrong', 'unpainted train is the wrong color');
  ok(res({ rows: ['.. .. v1 .. ..', '>0 -* +r -* @r', '.. .. |* .. ..', '.. .. @r .. ..'], sched: ['b', 'g'] }).ok, 'a crossing shed paints both lines');
  r = sim({ rows: ['>0 -* -r -* @r'], sched: ['b'] }, true);
  ok(r.frames.some(function (f) { return f.fx && f.fx.paint.length; }), 'painting shows in the frames');

  // platforms (dwell) and signals
  x = res({ rows: ['>0 -* -* -* @b'], sched: ['b.b'], dwell: 3 });
  eq(x.kind + '/' + x.fails[0].why, 'crash/platform', 'arriving while the platform is busy');
  ok(res({ rows: ['>0 -* -* -* @b'], sched: ['b...b'], dwell: 3 }).ok, 'arriving after the platform clears');
  r = sim({ rows: ['>0 -* =* -* @b'], sched: ['b.b'], dwell: 3 }, true);
  ok(r.ok, 'a signal holds the train until the platform clears');
  eq(r.res.t, 9, 'held train arrives later');
  ok(r.frames.some(function (f) { return f.fx && f.fx.hold.length; }), 'holding shows in the frames');
  x = res({ rows: ['>0 -* -* =* -* @b'], sched: ['b.b.b'], dwell: 6 });
  eq(x.kind + '/' + x.fails[0].why, 'crash/waiting', 'running into a train waiting at a signal');
  x = res({ rows: ['>0 =* -* -* =* <1', '.. .. .. .. .. @b'], sched: ['b', 'b'] });
  eq(x.kind, 'gridlock', 'everyone waiting at red is gridlock');
  ok(res({ rows: ['>0 -* =* -* -* @b'], sched: ['bb'], dwell: 4 }).ok, 'back-to-back trains queue at a signal');

  // determinism
  var big = { rows: ['.. .. v1 .. .. .. ..', '>0 -* +* -* W* -* @b', '.. .. |* .. L* -* @g', '.. .. @b .. .. .. ..'], sched: ['b.g.b.g', 'b..b'] };
  var a1 = sim(big, true), a2 = sim(big, true);
  eq(JSON.stringify(a1.frames), JSON.stringify(a2.frames), 'same track, same run (frames)');
  eq(JSON.stringify(a1.res), JSON.stringify(a2.res), 'same track, same run (result)');
  var L = lv(big), w1 = E.start(E.newWorld(L, L.ref)), w2 = E.cloneWorld(w1);
  for (var g = 0; g < 40 && !w1.res; g++) { E.phase(w1); E.phase(w2); }
  eq(JSON.stringify(w1.res), JSON.stringify(w2.res), 'a cloned world runs the same');
})();

// ---------- level text, track strings, checks ----------
(function () {
  var src = { name: 'Test | yard', rows: ['>0 -* W. -* @b', '.. #h L* -* @g', '^1 #t |r .. ..'], sched: ['b.g', '..t'], budget: 9, par: 6, allow: 'xp', bonus: 'fast:9', dwell: 2 };
  var L = lv(src);
  eq(L.w + 'x' + L.h, '5x3', 'level size');
  eq(L.portals.length + '/' + L.stations.length, '2/2', 'tunnels and stations found');
  eq(L.kind[6], E.HOUSE, 'house');
  eq(L.kind[11], E.TREE, 'tree');
  eq(L.color[12], 2, 'shed color');
  eq(E.countPieces(L.ref), 4, 'reference pieces');
  ok(L.allow.x && L.allow.p && !L.allow.s, 'allowed pieces');
  eq(E.bonusStr(L.bonus), 'fast:9', 'bonus round trip');
  eq(L.dwell, 2, 'dwell');
  var back = E.levelSrc(L, L.ref);
  eq(JSON.stringify(E.levelRows(lv(back), lv(back).ref)), JSON.stringify(E.levelRows(L, L.ref)), 'level → source → level');
  ok(!!E.parseLevel({ rows: ['>0 Q* @b'] }).err, 'unknown piece rejected');
  ok(!!E.parseLevel({ rows: [] }).err, 'empty yard rejected');
  ok(!!E.parseLevel({ rows: ['@x'] }).err, 'station needs a color');
  var wide = ''; for (var i = 0; i < 15; i++) wide += '..';
  ok(!!E.parseLevel({ rows: [wide] }).err, 'too wide rejected');
  eq(E.checkLevel(lv({ rows: ['.. @b'] })), 'Add a tunnel.', 'needs a tunnel');
  eq(E.checkLevel(lv({ rows: ['>0 @b'], sched: [''] })).indexOf('Give a tunnel'), 0, 'needs trains');
  eq(E.checkLevel(lv({ rows: ['>0 ..'], sched: ['b'] })), 'Add a station.', 'needs a station');
  eq(E.checkLevel(lv({ rows: ['>0 @g'], sched: ['b'] })).indexOf('No Blue'), 0, 'needs a station per color');
  eq(E.checkLevel(lv({ rows: ['>0 -r @g'], sched: ['b'] })), '', 'a shed can make any color');
  var tr = E.trackStr(L, L.ref);
  eq(E.trackStr(L, E.trackFrom(L, tr)), tr, 'track string round trip');
  var dirty = L.ref.slice(); dirty[0] = E.T(S1, 1); dirty[6] = E.T(S1, 1); dirty[13] = E.T(SG, 1); dirty[14] = 255;
  var clean = E.cleanTrack(L, dirty);
  ok(!clean[0] && !clean[6] && !clean[13] && !clean[14], 'track only on open ground, allowed pieces, valid tiles');
  eq(E.countPieces(clean), 4, 'clean track keeps the rest');
  eq(E.parseSched('b..g').length, 2, 'schedule parse');
  eq(E.schedStr(E.parseSched('.b..g')), '.b..g', 'schedule round trip');
})();

// ---------- solver ----------
(function () {
  var L = lv({ rows: ['>0 .. .. 7.', '#. #. #. ..', '.. .. @b ..'], sched: ['b'] });
  var m = E.minPieces(L, { max: 10, nodes: 50000 });
  ok(m.ok, 'solver finds a route');
  eq(m.pieces, 4, 'solver finds the fewest pieces');
  ok(E.simulate(L, m.track, { frames: false }).ok, 'solver’s track runs');
  ok(!E.solve(L, { max: 3, nodes: 50000 }).ok, 'no route with too few pieces');
  // points needed: two colors from one tunnel
  var L2 = lv({ rows: ['>0 .. .. @b', '.. .. .. ..', '.. .. .. @g'], sched: ['b.g'], allow: 'p' });
  var m2 = E.minPieces(L2, { max: 10, nodes: 200000 });
  ok(m2.ok && E.countKind(m2.track, PT) === 1, 'solver uses points to split');
  ok(!E.solve(lv({ rows: ['>0 .. .. @b', '.. .. .. ..', '.. .. .. @g'], sched: ['b.g'], allow: '' }), { max: 12, nodes: 200000 }).ok, 'no split without points');
})();

// ---------- stars ----------
(function () {
  var L = lv({ rows: ['>0 -* -* -* @b', '.. .. .. .. ..'], sched: ['b'], par: 3, budget: 5, bonus: 'fast:4' });
  var r = E.simulate(L, L.ref, { frames: false }).res;
  eq(E.starsFor(L, L.ref, r), 7, 'par and bonus: three stars');
  var L2 = lv({ rows: ['>0 -* -* 7* ..', '.. .. .. L* @b'], sched: ['b'], par: 3, budget: 6, bonus: 'fast:4' });
  var r2 = E.simulate(L2, L2.ref, { frames: false }).res;
  ok(r2.ok, 'longer route works');
  eq(E.starsFor(L2, L2.ref, r2), 1, 'over par and too slow: one star');
  var L3 = lv({ rows: ['>0 -* -* 7* ..', '.. .. .. L* @b'], sched: ['b'], par: 4, budget: 6, bonus: 'nocross' });
  eq(E.starsFor(L3, L3.ref, r2), 7, 'at par, no crossings: three stars');
  var L4 = lv({ rows: ['>0 -* -* 7* ..', '.. .. .. L* @b'], sched: ['b'], par: 4, budget: 6, bonus: 'max:3' });
  eq(E.starsFor(L4, L4.ref, r2), 3, 'max bonus missed: two stars');
  eq(E.starsFor(L, L.ref, { ok: false }), 0, 'failed run: no stars');
  eq(E.starCount(5), 2, 'star count');
  eq(E.bonusLabel(E.parseBonus('nosignal')), 'No signals', 'bonus label');
  ok(E.parseBonus('fast') === null && E.parseBonus('slow:3') === null, 'bad bonus rejected');
})();

// ---------- share codes ----------
(function () {
  var src = { name: 'Gare du Test ’25', rows: ['>0 -* W. -* @b', '.. #h L* -* @g'], sched: ['b.g'], budget: 7, par: 4, allow: 'xp', bonus: 'nocross', dwell: 1 };
  var code = E.encodeCode(src);
  ok(/^RY-[A-Za-z0-9_-]+$/.test(code), 'code is URL-safe text');
  var back = E.decodeCode('  here: ' + code + ' \n');
  ok(!back.err, 'code decodes (with surrounding text)');
  eq(back.name, src.name, 'name survives (curly quote too)');
  eq(back.rows.join('/'), src.rows.map(function (r) { return r.replace(/\s+/g, ''); }).join('/'), 'rows survive');
  eq(back.sched.join(','), 'b.g', 'timetable survives');
  eq(back.budget + '/' + back.par + '/' + back.allow + '/' + back.bonus + '/' + back.dwell, '7/4/xp/nocross/1', 'settings survive');
  var L1 = lv(src), L2 = lv(back);
  eq(JSON.stringify(E.levelRows(L2, L2.ref)), JSON.stringify(E.levelRows(L1, L1.ref)), 'decoded level is the same yard');
  var bad = code.slice(0, 10) + (code.charAt(10) === 'A' ? 'B' : 'A') + code.slice(11);
  ok(!!E.decodeCode(bad).err, 'a damaged code is caught');
  ok(!!E.decodeCode('hello').err, 'not a code');
  ok(!!E.decodeCode('RY-' + 'A'.repeat(12)).err, 'garbage code');
  eq(E.textToSrc(E.srcToText(src)).name, src.name, 'text form round trip');
  ok(!!E.textToSrc('nope').err, 'text form needs its header');
  eq(E.cleanName('  a|b\n c  '), 'a b c', 'names are cleaned');
})();

// ---------- progress data: normalize, merge, record ----------
(function () {
  var z = E.normalizeData(null);
  eq(JSON.stringify(z), '{"v":1,"best":{},"custom":[],"gone":{}}', 'empty data');
  var junk = E.normalizeData({ best: { a1: { s: 9, n: 3 }, a2: { s: 3, n: -1 }, 'bad key!': { s: 1, n: 1 }, a3: { s: 2, n: 5 } }, custom: [{ id: 'x', code: 'nope' }, 5, { id: 'ok', code: 'RY1\nn=a' }], gone: { q: 'x' } });
  ok(!junk.best.a1 && !junk.best.a2 && !junk.best['bad key!'], 'bad records dropped');
  eq(junk.best.a3.s, 3, 'solved bit always set');
  eq(junk.custom.length, 1, 'bad custom levels dropped');
  var A = { best: { a1: { s: 3, n: 5, t: 100 }, a2: { s: 1, n: 9, t: 50 } }, custom: [{ id: 'm1', code: 'RY1\nn=old', u: 10 }], gone: {} };
  var B = { best: { a1: { s: 5, n: 7, t: 90 }, a3: { s: 7, n: 4, t: 70 } }, custom: [{ id: 'm1', code: 'RY1\nn=new', u: 20 }, { id: 'm2', code: 'RY1\nn=two', u: 15 }], gone: { m2: 16 } };
  var M = E.mergeData(A, B);
  eq(M.best.a1.s, 7, 'stars merge by union');
  eq(M.best.a1.n, 5, 'fewest pieces kept');
  eq(M.best.a1.t, 90, 'first solve time kept');
  ok(!!M.best.a2 && !!M.best.a3, 'levels from both sides kept');
  eq(M.custom.length, 1, 'deleted custom level stays deleted');
  eq(M.custom[0].code, 'RY1\nn=new', 'newest custom level wins');
  ok(E.sameData(M, E.mergeData(B, A)), 'merge is order-free');
  ok(E.sameData(M, E.mergeData(M, M)), 'merge is idempotent');
  ok(E.sameData(M, E.mergeData(M, A)), 'merging old data changes nothing');
  var C = { custom: [{ id: 'm2', code: 'RY1\nn=again', u: 30 }] };
  eq(E.mergeData(M, C).custom.length, 2, 'a custom level saved after its deletion comes back');
  var many = [];
  for (var i = 0; i < E.MAX_CUSTOM + 5; i++) many.push({ id: 'k' + i, code: 'RY1\nn=' + i, u: i });
  var capped = E.normalizeData({ custom: many });
  eq(capped.custom.length, E.MAX_CUSTOM, 'custom levels are capped');
  eq(capped.custom[capped.custom.length - 1].id, 'k' + (E.MAX_CUSTOM + 4), 'the newest custom levels are kept');
  var d = E.normalizeData(null);
  var w1 = E.recordWin(d, 'a1', 3, 8, 1000);
  ok(w1.first && w1.improved, 'first win');
  var w2 = E.recordWin(d, 'a1', 5, 9, 2000);
  ok(!w2.first && w2.improved, 'new star is an improvement');
  eq(d.best.a1.s + '/' + d.best.a1.n + '/' + d.best.a1.t, '7/8/1000', 'best of both kept');
  ok(!E.recordWin(d, 'a1', 1, 10, 3000).improved, 'a worse win changes nothing');
})();

// ---------- every shipped level ----------
(function () {
  var CAP = +(process.env.RY_NODES || 60000);
  var ids = {}, names = {}, chapterIds = D.chapters.map(function (c) { return c.id; }), proven = 0, unproven = [];
  ok(D.levels.length >= 40, 'at least 40 levels (' + D.levels.length + ')');
  D.chapters.forEach(function (ch) {
    ok(ch.name && ch.blurb, 'chapter ' + ch.id + ' named');
    ok(D.levels.filter(function (l) { return l.id.charAt(0) === ch.id; }).length >= 6, 'chapter ' + ch.id + ' has levels');
  });
  D.levels.forEach(function (l) {
    var tag = 'level ' + l.id + ' ';
    ok(!ids[l.id], tag + 'unique id'); ids[l.id] = 1;
    ok(!names[l.name], tag + 'unique name'); names[l.name] = 1;
    ok(chapterIds.indexOf(l.id.charAt(0)) >= 0, tag + 'in a chapter');
    ok(typeof l.tip === 'string' && l.tip.length > 0 && l.tip.indexOf("'") < 0, tag + 'has a tip with curly quotes');
    var L = E.parseLevel(l);
    if (L.err) { ok(false, tag + L.err); return; }
    eq(E.checkLevel(L), '', tag + 'is complete');
    var ref = L.ref, n = E.countPieces(ref);
    eq(n, l.par, tag + 'reference uses par pieces');
    ok(l.par <= l.budget, tag + 'par within budget');
    eq(E.countPieces(E.cleanTrack(L, ref)), n, tag + 'reference uses only allowed pieces on open ground');
    var r = E.simulate(L, ref, { frames: false });
    ok(r.ok, tag + 'reference solves it ' + JSON.stringify(r.res));
    var bitsv = E.starsFor(L, ref, r.res);
    ok((bitsv & 3) === 3, tag + 'reference earns the par star');
    if (l.alt) {
      var La = E.parseLevel(Object.assign({}, l, { rows: l.alt }));
      var ra = E.simulate(La, La.ref, { frames: false });
      ok(ra.ok, tag + 'bonus solution solves it');
      ok(E.countPieces(La.ref) <= l.budget, tag + 'bonus solution within budget');
      ok(E.bonusMet(L, La.ref, ra.res), tag + 'bonus solution meets the bonus');
      eq(E.countPieces(E.cleanTrack(L, La.ref)), E.countPieces(La.ref), tag + 'bonus solution uses allowed pieces');
    } else ok(bitsv === 7, tag + 'reference earns all three stars');
    // the played level never shows the reference
    var P = E.parseLevel(l); P.ref = new Uint8Array(P.n);
    ok(!E.simulate(P, P.ref, { frames: false }).ok, tag + 'not solved by an empty yard');
    // par is the fewest pieces (proved when the search fits in its node cap)
    var s = E.solve(L, { max: l.par - 1, nodes: CAP });
    ok(!s.ok, tag + 'no solution with fewer than par pieces' + (s.ok ? ': ' + E.trackStr(L, s.track) : ''));
    if (!s.ok && !s.aborted) proven++; else if (!s.ok) unproven.push(l.id);
  });
  console.log('railyard: ' + D.levels.length + ' levels; par proved minimal for ' + proven + (unproven.length ? ' (search capped: ' + unproven.join(' ') + ')' : ''));
})();

if (failures.length) {
  failures.forEach(function (f) { console.error('FAIL ' + f); });
  console.error('railyard: ' + failures.length + ' of ' + checks + ' checks failed');
  process.exit(1);
}
console.log('railyard: ok — ' + checks + ' checks');
