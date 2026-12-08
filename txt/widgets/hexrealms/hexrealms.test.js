/* Headless checks for the Mossmarch engine (hex math, paths, combat, cities, fog, map generation,
 * saves, CPU sanity and full CPU-vs-CPU games). Not loaded by the app (not in the manifest).
 * Run: node txt/widgets/hexrealms/hexrealms.test.js            (add --quick to skip the long games) */
'use strict';
var assert = require('assert');
var E = require('./hexrealms-engine.js');

// the widget entry must load in node without a DOM and register nothing
var registered = null;
global.window = { Cade: { loadCSS: function () {}, registerWidget: function (w) { registered = w; }, asset: function (p) { return p; }, baseURL: function () { return ''; } } };
delete require.cache[require.resolve('./hexrealms.js')];
var entry = require('./hexrealms.js');
delete global.window;

var QUICK = process.argv.indexOf('--quick') >= 0;
var passed = 0, checks = 0, failed = 0;
function ok(v, m) { checks++; assert.ok(v, m); }
function eq(a, b, m) { checks++; assert.strictEqual(a, b, (m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
var T = E.T, U = E.U;

// A clean test board: all plains inside an ocean rim, everything known, no units or cities.
function blank(players) {
  var g = E.newGame({ seed: 11, size: 'S', players: players || [{ k: 'human' }, { k: 'cpu', d: 'normal' }] });
  g.units.slice().forEach(function (u) { E.removeUnit(g, u); });
  g.cities = []; g.cityById = {}; g.tc.fill(0); g.cityAt.fill(0);
  var W = g.W, H = g.H;
  for (var i = 0; i < g.geo.N; i++) {
    var r = (i / W) | 0, c = i % W;
    g.ter[i] = (r === 0 || c === 0 || r === H - 1 || c === W - 1) ? T.OCEAN : T.PLAINS;
    g.riv[i] = 0; g.res[i] = 0;
  }
  g.players.forEach(function (P) { P.known.fill(1); P.memo = {}; P.mc.fill(0); P.cap = 0; P.alive = 1; P.gold = 0; P.sc = []; });
  g.turn = 10; g.cur = 0; g.over = null; g.ev = null;
  // a far-off Founders keeps each realm in the game while units die in the tests
  g.players.forEach(function (P, p) { E.spawn(g, p, U.founders.k, at(g, 1 + p, H - 2)); });
  E.updateAllVis(g);
  return g;
}
function at(g, c, r) { return r * g.W + c; }
function put(g, p, type, i) { var u = E.spawn(g, p, U[type].k, i); E.updateAllVis(g); return u; }
function city(g, p, i, pop) {
  var f = E.spawn(g, p, U.founders.k, i), r = E.found(g, f);
  assert.ok(r.city, 'city founded: ' + (r.err || ''));
  if (pop) { r.city.pop = pop; E.chooseWork(g, r.city); }
  E.updateAllVis(g);
  return r.city;
}

// ---------------- hex math ----------------
test('hex neighbors, distance, rings, ranges', function () {
  var geo = E.getGeo(10, 8);
  for (var i = 0; i < geo.N; i++) {
    for (var d = 0; d < 6; d++) {
      var nb = geo.NB[i * 6 + d];
      if (nb < 0) continue;
      eq(E.hdist(geo, i, nb), 1, 'neighbor at distance 1');
      eq(geo.NB[nb * 6 + (d + 3) % 6], i, 'neighbor symmetry');
    }
  }
  var c = 4 * 10 + 5;
  var nbs = []; for (d = 0; d < 6; d++) nbs.push(geo.NB[c * 6 + d]);
  ok(nbs.every(function (x) { return x >= 0; }), 'interior tile has 6 neighbors');
  eq(new Set(nbs).size, 6, 'six distinct neighbors');
  eq(E.hdist(geo, 0, 0), 0);
  eq(E.hdist(geo, 0, 9), 9, 'along a row');
  eq(E.hdist(geo, 0, 7 * 10), 7, 'down the left column (odd-r offset)');
  eq(E.hdist(geo, 3 * 10 + 3, 3 * 10 + 7), 4);
  for (var k = 1; k <= 3; k++) {
    var rg = E.ring(geo, c, k);
    eq(rg.length, 6 * k, 'ring ' + k + ' size');
    ok(rg.every(function (t) { return E.hdist(geo, c, t) === k; }), 'ring ' + k + ' distance');
    var buf = new Int32Array(64);
    eq(E.rangeInto(geo, c, k, buf), 1 + 3 * k * (k + 1), 'range ' + k + ' count');
  }
  eq(E.ring(geo, 0, 1).length, 2, 'corner ring is clipped to the map');
  var ln = E.line(geo, 2 * 10 + 1, 6 * 10 + 7);
  eq(ln[0], 2 * 10 + 1); eq(ln[ln.length - 1], 6 * 10 + 7);
  eq(ln.length, E.hdist(geo, 2 * 10 + 1, 6 * 10 + 7) + 1, 'line visits distance+1 tiles');
  for (k = 1; k < ln.length; k++) eq(E.hdist(geo, ln[k - 1], ln[k]), 1, 'line steps are adjacent');
  var p = [0, 0];
  for (i = 0; i < geo.N; i++) { E.center(geo, i, p); eq(E.pick(geo, p[0], p[1]), i, 'center → pick round-trip'); eq(E.pick(geo, p[0] + 0.4, p[1] - 0.3), i, 'near center picks the same tile'); }
  eq(E.pick(geo, -5, -5), -1, 'off-map pick');
});
test('line of sight', function () {
  var g = blank(), geo = g.geo, a = at(g, 5, 6), b = at(g, 7, 6), mid = at(g, 6, 6);
  ok(E.losClear(geo, g.ter, a, b, 0), 'open plains: clear');
  g.ter[mid] = T.FOREST;
  ok(!E.losClear(geo, g.ter, a, b, 0), 'forest between blocks');
  ok(E.losClear(geo, g.ter, a, b, 1), 'from high ground a forest does not block');
  g.ter[mid] = T.MOUNT;
  ok(!E.losClear(geo, g.ter, a, b, 1), 'mountains block even from hills');
  ok(E.losClear(geo, g.ter, a, mid, 0), 'the blocking tile itself is seen');
});

// ---------------- paths ----------------
test('A*: straight paths, turn markers, multi-turn', function () {
  var g = blank(), u = put(g, 0, 'spear', at(g, 3, 6));
  var path = E.pathArray(g, u, at(g, 9, 6));
  eq(path.length, 6, 'six steps on open plains');
  eq(path.map(function (s) { return s.turn; }).join(','), '0,0,1,1,2,2', 'two moves a turn');
  eq(path[path.length - 1].i, at(g, 9, 6));
  u.mp = 1;
  eq(E.pathArray(g, u, at(g, 9, 6)).map(function (s) { return s.turn; }).join(','), '0,1,1,2,2,3', 'one move left this turn');
  u.mp = 0;
  eq(E.pathArray(g, u, at(g, 5, 6))[0].turn, 1, 'no moves left: the path starts next turn');
  u.mp = 2;
  var steps = E.moveAlong(g, u, at(g, 9, 6));
  eq(steps, 2, 'moves this turn only'); eq(u.i, at(g, 5, 6)); eq(u.goal, at(g, 9, 6), 'keeps the goal');
  u.mp = 2; E.runOrders(g, 0);
  eq(u.i, at(g, 7, 6), 'continues next turn');
  u.mp = 2; E.runOrders(g, 0);
  eq(u.i, at(g, 9, 6)); eq(u.goal, -1, 'goal cleared on arrival');
});
test('A*: terrain costs and impassable mountains', function () {
  var g = blank(), u = put(g, 0, 'spear', at(g, 2, 6)), k;
  for (k = 1; k < g.H - 1; k++) g.ter[at(g, 6, k)] = T.MOUNT;
  eq(E.findPath(g, u, at(g, 10, 6)), -1, 'a full mountain wall: no path');
  g.ter[at(g, 6, 2)] = T.PLAINS;
  var path = E.pathArray(g, u, at(g, 10, 6));
  ok(path, 'a gap: path found');
  ok(path.some(function (s) { return s.i === at(g, 6, 2); }), 'goes through the gap');
  ok(path.every(function (s) { return g.ter[s.i] !== T.MOUNT; }), 'never steps on mountains');
  // forest costs 2: a full-move spear uses both moves to enter it
  var g2 = blank(), v = put(g2, 0, 'spear', at(g2, 4, 6));
  g2.ter[at(g2, 5, 6)] = T.FOREST;
  var p2 = E.pathArray(g2, v, at(g2, 5, 6));
  eq(p2[0].mp, 0, 'forest uses both moves');
  var p3 = E.pathArray(g2, v, at(g2, 3, 6));
  eq(p3[0].mp, 1, 'plains use one');
  // a forest band costs a turn per tile: the path walks around it when that is quicker
  var g3 = blank(), w = put(g3, 0, 'spear', at(g3, 3, 6));
  for (k = 4; k <= 7; k++) g3.ter[at(g3, k, 6)] = T.FOREST;
  var p4 = E.pathArray(g3, w, at(g3, 8, 6));
  ok(p4[p4.length - 1].turn <= 3, 'quicker than four forest turns (' + p4[p4.length - 1].turn + ')');
  var sc = put(g3, 0, 'scout', at(g3, 3, 3)), p5 = E.pathArray(g3, sc, at(g3, 3, 9));
  ok(p5.length === 6 && p5[p5.length - 1].turn === 1, 'Pathfinders pay 1 per tile');
});
test('A*: zones of control', function () {
  var g = blank(), u = put(g, 0, 'spear', at(g, 3, 6));
  for (var c = 1; c < g.W - 1; c++) { g.ter[at(g, c, 5)] = T.MOUNT; g.ter[at(g, c, 7)] = T.MOUNT; }   // a one-tile corridor
  g.ter[at(g, 6, 5)] = T.PLAINS;
  put(g, 1, 'spear', at(g, 6, 5));
  put(g, 0, 'scout', at(g, 6, 3));   // a lookout keeps the enemy in sight
  ok(g.players[0].vis[at(g, 6, 5)], 'the enemy is in sight');
  var path = E.pathArray(g, u, at(g, 9, 6));
  ok(path, 'path exists');
  var firstZoc = -1;
  for (var k = 0; k < path.length; k++) if (E.zocAt(g, path[k].i, 0, g.players[0])) { firstZoc = k; break; }
  ok(firstZoc >= 0, 'the route passes by the enemy');
  eq(path[firstZoc].mp, 0, 'entering an enemy zone ends the move');
  var sc = put(g, 0, 'scout', at(g, 2, 6)), ps = E.pathArray(g, sc, at(g, 9, 6));
  ok(ps.every(function (s, i) { return i === ps.length - 1 || s.mp > 0 || s.turn !== ps[i + 1].turn; }), 'Pathfinders slip through zones');
  var steps = E.moveAlong(g, u, at(g, 9, 6));
  ok(steps >= 1 && u.mp === 0, 'executing stops in the zone');
  ok(E.zocAt(g, u.i, 0, g.players[0]) || u.i !== at(g, 9, 6), 'stopped next to the enemy');
  ok(E.pathArray(g, u, at(g, 6, 5)) === null, 'cannot walk onto an enemy unit');
});
test('A*: friends, unknown tiles and surprises', function () {
  var g = blank(), u = put(g, 0, 'spear', at(g, 3, 6)), f = put(g, 0, 'spear', at(g, 4, 6));
  var p = E.pathArray(g, u, at(g, 5, 6));
  ok(p && p[p.length - 1].i === at(g, 5, 6), 'can pass a friend');
  eq(E.pathArray(g, u, at(g, 4, 6)).length, 1, 'a path onto a friend is found (the move refuses to end there)');
  E.moveAlong(g, u, at(g, 4, 6));
  eq(u.i, at(g, 3, 6), 'never ends on a friend');
  ok(!E.invariants(g).length, E.invariants(g).join('; '));
  // unknown tiles are assumed passable, and checked when stepping
  var g2 = blank(), v = put(g2, 0, 'spear', at(g2, 2, 6));
  g2.players[0].known.fill(0); E.updateVis(g2, 0);
  g2.ter[at(g2, 7, 6)] = T.MOUNT;
  var pa = E.pathArray(g2, v, at(g2, 9, 6));
  ok(pa && pa.some(function (s) { return s.i === at(g2, 7, 6); }), 'unknown mountain looks passable from afar');
  // a hidden enemy stops the walk when it comes into view
  var g3 = blank(), w = put(g3, 0, 'spear', at(g3, 2, 6));
  g3.ter[at(g3, 7, 5)] = T.FOREST; g3.ter[at(g3, 7, 6)] = T.FOREST; g3.ter[at(g3, 7, 7)] = T.FOREST;
  put(g3, 1, 'spear', at(g3, 8, 6));
  E.updateVis(g3, 0);
  ok(!g3.players[0].vis[at(g3, 8, 6)], 'enemy hidden behind the trees');
  w.mp = 9;   // a long stride for the test
  E.moveAlong(g3, w, at(g3, 11, 6));
  ok(w.i !== at(g3, 11, 6), 'did not walk through the enemy');
  ok(g3.why === 'spotted' || g3.why === 'blocked', 'stopped because of the enemy (' + g3.why + ')');
  ok(!E.invariants(g3).length);
});
test('reachable tiles this turn', function () {
  var g = blank(), u = put(g, 0, 'spear', at(g, 6, 6)), r = E.reachable(g, u);
  eq(Object.keys(r).length, 18, 'two moves on plains reach 18 tiles');
  u.mp = 0;
  eq(Object.keys(E.reachable(g, u)).length, 0, 'no moves: nothing');
});

// ---------------- combat ----------------
test('combat math and modifiers', function () {
  var g = blank(), a = put(g, 0, 'spear', at(g, 5, 6)), d = put(g, 1, 'spear', at(g, 6, 6));
  var r = E.preview(g, a, d.i);
  eq(r.dmgD, 30); eq(r.dmgA, 30, 'even fight: 30 each');
  g.ter[d.i] = T.HILLS; r = E.preview(g, a, d.i);
  eq(r.D, 14); eq(r.dmgD, 21); eq(r.dmgA, 42, 'hills +40%');
  g.ter[d.i] = T.FOREST; d.fort = 1; r = E.preview(g, a, d.i);
  eq(r.D, 15, 'forest +25% and fortified +25%'); eq(r.dmgD, 20); eq(r.dmgA, 45);
  ok(r.dMods.length === 2, 'two defense lines in the breakdown');
  g.ter[d.i] = T.PLAINS; d.fort = 0; d.hp = 50; r = E.preview(g, a, d.i);
  eq(r.D, 7.5, 'wounded at half strength … ×0.75'); eq(r.dmgD, 40); eq(r.defHp, 10);
  d.hp = 100;
  put(g, 0, 'spear', at(g, 6, 5)); r = E.preview(g, a, d.i);
  eq(r.A, 11, 'one ally beside the target: +10%');
  var g2 = blank(), sp = put(g2, 0, 'spear', at(g2, 5, 6)), rd = put(g2, 1, 'riders', at(g2, 6, 6));
  r = E.preview(g2, sp, rd.i);
  eq(r.A, 15, 'Spearband +50% against Riders'); eq(r.dmgD, 38); eq(r.dmgA, 24);
  rd.mp = 4; r = E.preview(g2, rd, sp.i);
  eq(r.D, 15, '… also when defending');
  var g3 = blank(), sl = put(g3, 0, 'sling', at(g3, 4, 6)), tg = put(g3, 1, 'spear', at(g3, 6, 6));
  r = E.preview(g3, sl, tg.i);
  eq(r.dmgD, 27); eq(r.dmgA, 0, 'ranged takes nothing back');
  eq(E.preview(g3, put(g3, 0, 'spear', at(g3, 6, 3)), tg.i).err, 'adjacent', 'melee must be next door');
  g3.ter[at(g3, 5, 6)] = T.FOREST;
  eq(E.preview(g3, sl, tg.i).err, 'los', 'no shot through a forest');
});
test('the preview is exactly the result', function () {
  for (var s = 0; s < 40; s++) {
    var g = blank(), types = ['spear', 'riders', 'wardens', 'sling', 'scout', 'thrower'];
    var at1 = types[s % types.length], dt = types[(s * 7 + 3) % types.length];
    var a = put(g, 0, at1, at(g, 5, 6)), d = put(g, 1, dt, at(g, 6, 6));
    a.hp = 30 + (s * 13) % 71; d.hp = 20 + (s * 29) % 81; d.fort = s % 2;
    g.ter[d.i] = [T.PLAINS, T.FOREST, T.HILLS, T.GRASS][s % 4];
    if (s % 5 === 0) put(g, 0, 'spear', at(g, 6, 5));
    var pv = E.preview(g, a, d.i);
    if (pv.err) continue;
    var res = E.attack(g, a, d.i);
    eq(res.dmgD, pv.dmgD); eq(res.dmgA, pv.dmgA);
    eq(d.dead ? 0 : d.hp, pv.defHp, 'defender hp as previewed');
    eq(a.dead ? 0 : a.hp, pv.atkHp, 'attacker hp as previewed');
    eq(!!d.dead, !!pv.defDies); eq(!!a.dead, !!pv.atkDies);
    if (pv.defDies && !pv.atkDies && !E.UNITS[a.t].rs) eq(a.i, at(g, 6, 6), 'melee winner moves in');
    ok(!E.invariants(g).length, E.invariants(g).join('; '));
  }
});
test('cities: defense, ranged limits, capture', function () {
  var g = blank(), c = city(g, 1, at(g, 8, 6)), a = put(g, 0, 'spear', at(g, 7, 6));
  var lines = [];
  eq(E.cityStr(g, c, lines), 8, 'pop 1, no walls: 6 + 2'); eq(lines.length, 2);
  var r = E.preview(g, a, c.i);
  eq(r.kind, 'city'); eq(r.dmgD, 38); eq(r.dmgA, 24);
  c.b.walls = 1; eq(E.cityStr(g, c), 16, 'walls +8');
  var gar = put(g, 1, 'spear', c.i); eq(E.cityStr(g, c), 21, 'garrison adds half its strength');
  E.removeUnit(g, gar); c.b.walls = 0;
  var sl = put(g, 0, 'sling', at(g, 8, 4)); c.hp = 5;
  E.attack(g, sl, c.i);
  eq(c.hp, 1, 'ranged attacks can’t take a city'); eq(c.p, 1);
  var th = put(g, 0, 'thrower', at(g, 10, 6)); c.hp = 100;
  eq(E.preview(g, th, c.i).A, 24, 'Stonethrower +100% against cities');
  var rd = put(g, 0, 'riders', at(g, 8, 7));
  eq(Math.round(E.preview(g, rd, c.i).A * 10) / 10, 9.2, 'Riders −33% against cities, +10% for the Spearband beside the city');
  c.hp = 20; c.pop = 3;
  var pv = E.preview(g, a, c.i);
  ok(pv.capture, 'the preview says it falls');
  E.attack(g, a, c.i);
  eq(c.p, 0, 'captured'); eq(c.pop, 2, 'loses a citizen'); eq(a.i, c.i, 'the captor moves in');
  eq(g.players[0].st.captured, 1); eq(g.players[1].st.fell, 1);
  ok(!E.invariants(g).length, E.invariants(g).join('; '));
});
test('city archers: cities shoot at the end of their turn', function () {
  var g = blank(), c = city(g, 1, at(g, 8, 6)), e = put(g, 0, 'spear', at(g, 9, 6));
  g.cur = 1; E.cityFire(g, 1);
  ok(e.hp < 100, 'adjacent enemy hit (' + e.hp + ')');
  var far = put(g, 0, 'spear', at(g, 10, 6)), hp = far.hp;
  E.cityFire(g, 1);
  eq(far.hp, hp, 'no walls: range 1');
  c.b.walls = 1; E.cityFire(g, 1);
  ok(far.hp < hp || e.dead || e.hp < 100, 'walls: range 2');
});

// ---------------- economy ----------------
test('city yields, growth, starvation and buildings', function () {
  var g = blank(), c = city(g, 0, at(g, 6, 6));
  var grass = at(g, 7, 6);
  g.ter[grass] = T.GRASS; E.chooseWork(g, c);
  eq(c.work.length, 1); eq(c.work[0], grass, 'a hungry pop-1 city works grassland');
  var y = E.cityYield(g, c, true);
  eq(y.f, 4); eq(y.p, 2); eq(y.g, 1); eq(y.surplus, 2); eq(y.need, 11); eq(y.grow, 6);
  var sum = y.lines.f.reduce(function (s, l) { return s + l[1]; }, 0);
  eq(sum, y.surplus, 'the food lines add up to the surplus');
  for (var t = 0; t < 5; t++) E.startTurn(g, 0);
  eq(c.pop, 1, 'not yet');
  E.startTurn(g, 0);
  eq(c.pop, 2, 'grows on turn 6'); eq(c.food, 1, 'keeps the extra');
  c.b.granary = 1; c.b.workshop = 1; c.b.market = 1;
  y = E.cityYield(g, c, true);
  ok(y.lines.f.some(function (l) { return l[0] === 'Granary' && l[1] === 1; }), 'granary +1 food');
  ok(y.lines.p.some(function (l) { return /Workshop/.test(l[0]) && l[1] >= 1; }), 'workshop at least +1');
  ok(y.lines.g.some(function (l) { return /Market/.test(l[0]) && l[1] >= 1; }), 'market at least +1');
  // starving: a desert city with too many mouths shrinks
  var g2 = blank(), d = city(g2, 0, at(g2, 6, 6), 5);
  E.rangeInto(g2.geo, d.i, 2, g2.geo.rbA);
  for (var i = 0; i < g2.geo.N; i++) if (g2.ter[i] === T.PLAINS) g2.ter[i] = T.DESERT;
  E.chooseWork(g2, d);
  ok(E.cityYield(g2, d, true).surplus < 0, 'deficit');
  E.startTurn(g2, 0);
  eq(d.pop, 4, 'starves one'); eq(d.food, 0);
  ok(!E.invariants(g2).length);
});
test('builds, buying, trade goods and upkeep', function () {
  var g = blank(), c = city(g, 0, at(g, 6, 6), 3);
  eq(E.queueAdd(g, c, 'wardens'), 'need', 'Wardens need a workshop');
  eq(E.queueAdd(g, c, 'skiff'), 'coast', 'boats need water');
  eq(E.queueAdd(g, c, 'spear'), '');
  eq(E.queueAdd(g, c, 'walls'), '');
  eq(E.queueAdd(g, c, 'walls'), 'queued');
  E.queueMove(g, c, 1, -1); eq(c.q[0], 'walls', 'reordered');
  E.queueRemove(g, c, 0); eq(c.q.join(), 'spear');
  var y = E.cityYield(g, c, false).p, before = g.units.length;
  var turns = Math.ceil(16 / y);
  for (var t = 0; t < turns; t++) E.startTurn(g, 0);
  eq(g.units.length, before + 1, 'a Spearband after ' + turns + ' turns');
  eq(c.q.length, 0);
  E.queueAdd(g, c, 'walls');
  var cost = E.buyCost(g, c);
  eq(cost, (24 - c.prod) * 3, '3 gold per missing production');
  g.players[0].gold = cost - 1; eq(E.buy(g, c), 'gold');
  g.players[0].gold = cost; eq(E.buy(g, c), ''); eq(g.players[0].gold, 0);
  E.startTurn(g, 0); ok(c.b.walls, 'bought walls stand next turn');
  c.q = ['trade']; c.prod = 5;
  var yt = E.cityYield(g, c, true), g0 = g.players[0].gold;
  eq(yt.trade, Math.floor(yt.p / 2), 'trade goods: half the production as gold');
  E.startTurn(g, 0);
  eq(c.prod, 5, 'production is not stored while trading');
  ok(g.players[0].gold > g0, 'gold came in');
  eq(E.itemCost(g, 0, 'founders'), 24, 'first Founders');
  city(g, 0, at(g, 12, 6)); eq(E.itemCost(g, 0, 'founders'), 32, 'dearer with each city');
  var g2 = blank(); city(g2, 0, at(g2, 6, 6));
  for (var k = 0; k < 3; k++) put(g2, 0, 'spear', at(g2, 3 + k, 3));
  eq(E.upkeep(g2, 0), 0, 'free: 2 + 1 per city');
  put(g2, 0, 'spear', at(g2, 7, 3)); eq(E.upkeep(g2, 0), 1, 'the fourth costs a gold');
});
test('founding rules', function () {
  var g = blank(), c = city(g, 0, at(g, 6, 6));
  eq(E.foundCheck(g, 0, at(g, 8, 6)), 'near', 'too close');
  eq(E.foundCheck(g, 0, at(g, 10, 6)), '', '4 apart is fine');
  eq(E.foundCheck(g, 1, at(g, 7, 6)), 'foreign');
  g.ter[at(g, 12, 6)] = T.MOUNT; eq(E.foundCheck(g, 0, at(g, 12, 6)), 'terrain');
  eq(c.tiles.length, 7, 'a new city claims its ring');
  c.pop = 2; c.food = 50; E.startTurn(g, 0);
  eq(c.pop, 3); eq(c.tiles.length, 19, 'at 3 citizens the borders grow to radius 2');
  eq(g.players[0].cap, c.id, 'the first city is the capital');
});

// ---------------- fog ----------------
test('fog: unexplored, seen before, visible', function () {
  var g = blank(), P = g.players[0];
  P.known.fill(0);
  var u = put(g, 0, 'spear', at(g, 4, 6));
  eq(E.fogAt(g, 0, u.i), 2); eq(E.fogAt(g, 0, at(g, 6, 6)), 2, 'sight 2');
  eq(E.fogAt(g, 0, at(g, 8, 6)), 0, 'unexplored beyond');
  E.moveAlong(g, u, at(g, 8, 6)); u.mp = 2; E.moveAlong(g, u, at(g, 8, 6));
  eq(u.i, at(g, 8, 6));
  eq(E.fogAt(g, 0, at(g, 4, 6)), 1, 'left behind: seen before');
  eq(E.fogAt(g, 0, at(g, 10, 6)), 2);
  g.ter[at(g, 9, 6)] = T.FOREST; E.updateVis(g, 0);
  eq(E.fogAt(g, 0, at(g, 9, 6)), 2, 'the forest itself is visible');
  eq(E.fogAt(g, 0, at(g, 10, 6)), 1, 'but not what is behind it');
  g.ter[u.i] = T.HILLS; E.updateVis(g, 0);
  eq(E.fogAt(g, 0, at(g, 10, 6)), 2, 'from hills you see over trees');
  eq(E.fogAt(g, 0, at(g, 11, 6)), 2, 'and a tile further');
  eq(E.sightOf(g, u), 3);
});
test('fog: remembered cities and no peeking', function () {
  var g = blank(), P = g.players[0], c = city(g, 1, at(g, 12, 6));
  P.known.fill(0); E.updateVis(g, 0);
  ok(!P.memo[c.id], 'unknown city not remembered');
  var s = put(g, 0, 'scout', at(g, 10, 6));
  ok(P.memo[c.id] && P.memo[c.id][2] === 1, 'seen: remembered with its size');
  E.removeUnit(g, s); E.updateVis(g, 0);
  c.pop = 5; E.updateVis(g, 0);
  eq(P.memo[c.id][2], 1, 'out of sight: the old size is what we know');
  eq(E.fogAt(g, 0, c.i), 1);
  // the CPU's threat picture only uses what it can see
  var h = blank(), ac = city(h, 1, at(h, 6, 6), 3);
  h.players[1].known.fill(0);
  h.ter[at(h, 9, 5)] = T.FOREST; h.ter[at(h, 9, 6)] = T.FOREST; h.ter[at(h, 9, 7)] = T.FOREST; h.ter[at(h, 8, 5)] = T.FOREST; h.ter[at(h, 8, 6)] = T.FOREST;
  ['spear', 'spear', 'riders'].forEach(function (t, k) { put(h, 0, t, at(h, 10, 5 + k)); });
  E.updateAllVis(h);
  var hidden = [at(h, 10, 5), at(h, 10, 6), at(h, 10, 7)].filter(function (t) { return h.players[1].vis[t]; }).length;
  eq(hidden, 0, 'the enemy stands out of the CPU’s sight');
  h.cur = 1; h.players[1].ai.mode = 'peace';
  E.runAI(h, 1);
  ok(ac.q[0] !== 'walls', 'no panic about an enemy it can’t see (' + ac.q.join() + ')');
});

// ---------------- map generation ----------------
test('map generation: determinism, mix and fair starts', function () {
  var seeds = QUICK ? [1, 2, 3] : [1, 2, 3, 4, 5, 6, 7, 8, 42, 1234, 99999];
  ['S', 'M', 'L'].forEach(function (size) {
    seeds.forEach(function (seed) {
      var n = 2 + (seed % 3);
      var a = E.genMap(seed, size, n), b = E.genMap(seed, size, n);
      eq(a.ter.join(), b.ter.join(), 'same seed, same terrain');
      eq(a.riv.join(), b.riv.join()); eq(a.res.join(), b.res.join()); eq(a.starts.join(), b.starts.join(), 'same starts');
      eq(a.starts.length, n, 'one start per player');
      var geo = a.geo, land = 0, res = 0, mt = 0;
      for (var i = 0; i < geo.N; i++) { if (a.ter[i] >= T.PLAINS) land++; if (a.res[i]) res++; if (a.ter[i] === T.MOUNT) mt++; }
      ok(land > geo.N * 0.4 && land < geo.N * 0.6, 'about half land (' + land + '/' + geo.N + ')');
      ok(mt > 0, 'some mountains');
      ok(res > 0 && res < geo.N * 0.06, 'resources are sparse (' + res + ')');
      for (i = 0; i < geo.W; i++) ok(a.ter[i] <= T.COAST, 'water along the top edge');
      ok(a.fair >= 0.88, size + ' seed ' + seed + ' fair starts (' + a.fair.toFixed(2) + ')');
      for (var x = 0; x < n; x++) {
        ok(a.ter[a.starts[x]] === T.PLAINS || a.ter[a.starts[x]] === T.GRASS, 'start on open land');
        ok(a.main[a.starts[x]], 'start on the main landmass');
        for (var y = x + 1; y < n; y++) ok(E.hdist(geo, a.starts[x], a.starts[y]) >= a.minD, 'starts are apart');
      }
    });
  });
  ok(E.genMap(1, 'M', 3).ter.join() !== E.genMap(2, 'M', 3).ter.join(), 'different seeds, different maps');
  eq(E.codeSeed(E.seedCode(123456789)), 123456789, 'seed codes round-trip');
  eq(E.seedOf('42'), 42); ok(E.seedOf('meadow') === E.seedOf(' MEADOW '), 'text seeds ignore case and spaces');
});
test('starts are mutually reachable over land', function () {
  [3, 17, 256].forEach(function (seed) {
    var g = E.newGame({ seed: seed, size: 'M', players: [{ k: 'cpu' }, { k: 'cpu' }, { k: 'cpu' }, { k: 'cpu' }] });
    g.players[0].known.fill(1);
    var probe = { id: -1, t: U.spear.k, p: 0, i: g.starts[0], mp: 2, hp: 100 };
    g.units.slice().forEach(function (u) { E.removeUnit(g, u); });
    E.updateAllVis(g);
    for (var k = 1; k < g.starts.length; k++) ok(E.findPath(g, probe, g.starts[k]) > 0, 'seed ' + seed + ': start 0 reaches start ' + k);
  });
});

// ---------------- saves ----------------
test('save / load round-trip and determinism', function () {
  var g = E.newGame({ seed: 77, size: 'S', players: [{ k: 'cpu', d: 'normal' }, { k: 'cpu', d: 'hard' }, { k: 'cpu', d: 'easy' }] });
  for (var r = 0; r < 40 * 3 && !g.over; r++) { E.runAI(g, g.cur); E.endTurn(g); }
  var s1 = E.serialize(g), json = JSON.stringify(s1);
  ok(json.length < 60000, 'a compact save (' + json.length + ' bytes)');
  var h = E.deserialize(JSON.parse(json));
  eq(JSON.stringify(E.serialize(h)), json, 'serialize ∘ deserialize is identity');
  ok(!E.invariants(h).length, E.invariants(h).join('; '));
  for (var p = 0; p < g.players.length; p++) {
    eq(Array.prototype.join.call(h.players[p].vis), Array.prototype.join.call(g.players[p].vis), 'fog rebuilt the same');
  }
  for (r = 0; r < 20 * 3; r++) {
    if (!g.over) { E.runAI(g, g.cur); E.endTurn(g); }
    if (!h.over) { E.runAI(h, h.cur); E.endTurn(h); }
  }
  eq(JSON.stringify(E.serialize(h)), JSON.stringify(E.serialize(g)), 'a loaded game plays on exactly like the original');
  var threw = 0;
  try { E.deserialize({ game: 'other' }); } catch (e) { threw++; }
  try { E.deserialize({ game: 'mossmarch', v: 99 }); } catch (e) { threw++; }
  eq(threw, 2, 'rejects foreign and newer saves');
  eq(E.unrle(E.rle([0, 0, 0, 3, 1, 1]), new Uint8Array(6)), 6);
});

// ---------------- the CPU ----------------
test('AI settles', function () {
  var seeds = QUICK ? [5] : [5, 6, 7, 8];
  var good = 0;
  seeds.forEach(function (seed) {
    var g = E.newGame({ seed: seed, size: 'M', players: [{ k: 'cpu', d: 'normal' }, { k: 'cpu', d: 'normal' }] });
    E.runAI(g, 0);
    eq(E.citiesOf(g, 0).length, 1, 'founds its first city on turn 1');
    E.endTurn(g);
    while (g.turn <= 35 && !g.over) { E.runAI(g, g.cur); E.endTurn(g); }
    var a = E.citiesOf(g, 0).length, b = E.citiesOf(g, 1).length;
    if (a >= 3 && b >= 3) good++;
    ok(a >= 2 && b >= 2, 'seed ' + seed + ': both expanded (' + a + ', ' + b + ')');
  });
  ok(good >= Math.ceil(seeds.length / 2), 'usually three or more cities by turn 35');
});
test('AI defends a threatened city', function () {
  var g = blank(), c = city(g, 1, at(g, 6, 6), 3);
  var guard = put(g, 1, 'spear', at(g, 10, 9));
  put(g, 0, 'spear', at(g, 8, 6)); put(g, 0, 'riders', at(g, 8, 5)); put(g, 0, 'spear', at(g, 7, 8));
  g.cur = 1; E.startTurn(g, 1);
  var d0 = E.hdist(g.geo, guard.i, c.i);
  E.runAI(g, 1);
  var it = E.ITEM[c.q[0]];
  ok(it && ((it.kind === 'u' && !it.d.civ) || c.q[0] === 'walls'), 'builds defense (' + c.q.join() + ')');
  ok(guard.dead || guard.i === c.i || E.hdist(g.geo, guard.i, c.i) < d0 || guard.acted, 'the nearby unit comes back or fights');
  ok(!E.invariants(g).length);
});
test('AI attacks a weak neighbor', function () {
  var g = blank(), home = city(g, 1, at(g, 4, 7), 4), weak = city(g, 0, at(g, 12, 7), 1);
  home.b.workshop = 1;
  ['spear', 'spear', 'riders', 'wardens', 'thrower'].forEach(function (t, k) { put(g, 1, t, at(g, 5 + (k % 2), 5 + k)); });
  put(g, 1, 'spear', home.i);
  var spy = put(g, 1, 'scout', at(g, 10, 7));   // a look at the target, then it goes home
  E.removeUnit(g, spy); E.updateAllVis(g);
  ok(g.players[1].memo[weak.id], 'the CPU has seen the weak city');
  g.turn = 40; g.players[1].gold = 0;
  var fell = false;
  for (var r = 0; r < 20 && !fell; r++) {
    g.cur = 1; E.startTurn(g, 1); E.runAI(g, 1); E.cityFire(g, 1);
    if (weak.p === 1) fell = true;
    g.cur = 0; E.startTurn(g, 0); weak.q = []; E.cityFire(g, 0);
    g.units.forEach(function (u) { if (u.p === 1) u.rest = 1; });
  }
  ok(fell, 'the CPU took the weak city within 20 turns (owner ' + weak.p + ', hp ' + weak.hp + ', mode ' + g.players[1].ai.mode + ')');
  ok(!E.invariants(g).length, E.invariants(g).join('; '));
});
test('hot-seat and victory bookkeeping', function () {
  var g = E.newGame({ seed: 9, size: 'S', players: [{ k: 'human' }, { k: 'human' }, { k: 'cpu', d: 'easy' }] });
  eq(g.cur, 0); E.endTurn(g); eq(g.cur, 1, 'second human next'); E.endTurn(g); eq(g.cur, 2);
  E.runAI(g, 2); E.endTurn(g); eq(g.cur, 0); eq(g.turn, 2, 'a new round');
  eq(g.players[0].sc.length, 1, 'score recorded each round');
  E.forceWin(g, 1, 'conquest');
  ok(g.over && g.over.w === 1 && g.over.why === 'conquest', 'debug win');
  var h = E.newGame({ seed: 9, size: 'S', players: [{ k: 'human' }, { k: 'cpu' }], limit: 3 });
  while (!h.over) { if (h.players[h.cur].k === 'cpu') E.runAI(h, h.cur); E.endTurn(h); }
  eq(h.over.why, 'score', 'turn limit ends on score'); eq(h.over.turn, 3);
  eq(h.players[0].sc.length, 3);
});

// ---------------- full games ----------------
test('CPU-vs-CPU: 3 rivals on M for 150 turns', function () {
  var seeds = QUICK ? [1, 2] : [1, 2, 3, 4, 5, 6];
  var decisive = 0, all = [], maxTurn = 0, steps = 0, maxStep = 0;
  seeds.forEach(function (seed) {
    var g = E.newGame({ seed: seed, size: 'M', players: [{ k: 'cpu', d: 'normal' }, { k: 'cpu', d: 'hard' }, { k: 'cpu', d: 'easy' }], limit: 150 });
    while (!g.over) {
      var t0 = process.hrtime.bigint(), run = E.aiTurn(g, g.cur);
      for (;;) {
        var s0 = process.hrtime.bigint(), more = run.step(), sm = Number(process.hrtime.bigint() - s0) / 1e6;
        steps++; if (sm > maxStep) maxStep = sm;
        if (!more) break;
      }
      var ms = Number(process.hrtime.bigint() - t0) / 1e6;
      all.push(ms); if (ms > maxTurn) maxTurn = ms;
      E.endTurn(g);
      var bad = E.invariants(g);
      if (bad.length) throw new Error('seed ' + seed + ' turn ' + g.turn + ': ' + bad.slice(0, 4).join('; '));
    }
    var caps = g.players.reduce(function (s, P) { return s + P.st.captured; }, 0);
    if (caps > 0 || g.over.why !== 'score') decisive++;
    ok(g.turn <= 150, 'ends by the limit');
    ok(g.players.every(function (P) { return P.sc.length >= g.turn - 1; }), 'score history kept');
  });
  ok(decisive >= Math.ceil(seeds.length * 0.6), 'cities change hands (or someone wins) in most games: ' + decisive + '/' + seeds.length);
  all.sort(function (a, b) { return a - b; });
  var avg = all.reduce(function (s, x) { return s + x; }, 0) / all.length;
  console.log('  AI turn timing over ' + all.length + ' turns: avg ' + avg.toFixed(2) + ' ms, p95 ' + all[Math.floor(all.length * 0.95)].toFixed(1) +
    ' ms, max ' + maxTurn.toFixed(1) + ' ms; longest single step ' + maxStep.toFixed(1) + ' ms (' + steps + ' steps)');
  ok(avg < 60, 'average AI turn stays quick');
  ok(maxStep < 120, 'no single AI step is long enough to jank');
});

test('widget entry', function () {
  eq(registered, null, 'no Cade in node: nothing registered');
  ok(entry === undefined || typeof entry === 'object', 'entry loads headless');
});

console.log('  ' + passed + ' tests passed' + (failed ? ', ' + failed + ' failed' : ''));
console.log('hexrealms: ' + (process.exitCode ? 'FAILED' : 'ok') + ' — ' + checks + ' checks' + (failed ? ' (' + failed + ' tests failed)' : ''));
