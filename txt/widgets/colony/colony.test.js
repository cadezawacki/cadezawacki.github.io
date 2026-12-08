/* Headless checks for the Colony engine (map, economy, seasons, people, building, raids, trade,
 * research, events, jobs, offline catch-up, saves). Not loaded by the app (not in the manifest).
 * Run: node txt/widgets/colony/colony.test.js */
'use strict';
var assert = require('assert');

var E = require('./colony.js');
var widget = null, css = [];
global.window = { Cade: { loadCSS: function (p) { css.push(p); }, registerWidget: function (w) { widget = w; }, store: { get: function () { return null; }, set: function () {} } } };
delete require.cache[require.resolve('./colony.js')];
require('./colony.js');
delete global.window;

var passed = 0, checks = 0;
function ok(v, m) { checks++; assert.ok(v, m); }
function eq(a, b, m) { checks++; assert.strictEqual(a, b, m); }
function near(a, b, tol, m) { checks++; assert.ok(Math.abs(a - b) <= tol, (m || '') + ' expected ' + b + ' got ' + a); }
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function clone(s) { return E.normSave(JSON.parse(JSON.stringify(s))); }
// A quiet colony: pinned weather, plain traits, no visitors, no events, everyone well.
function quiet(seed) {
  var s = E.newSave(seed || 1234, 0);
  s._wx = 'clear';
  s.c.forEach(function (c) { c.tr = ['cheerful']; });
  s.nCar = 1e6; s.nRaid = 1e6; s.mor = 50;
  return s;
}
function noEvents(s) { s.pend = []; s.nev = 1; }
// first tile (scanning out from the campfire) where t can go
function spot(s, t) {
  var f = s.b[0], occ = E.occMap(s);
  for (var r = 1; r < 12; r++) for (var y = f.y - r; y <= f.y + r; y++) for (var x = f.x - r; x <= f.x + r; x++) {
    if (Math.max(Math.abs(x - f.x), Math.abs(y - f.y)) !== r) continue;
    if (!E.canPlace(s, t, x, y, occ)) return [x, y];
  }
  return null;
}
// put a finished building of type t somewhere valid (resources topped up)
function build(s, t) {
  s.r.wood = s.r.stone = 500; s.r.tools = 50;
  var p = spot(s, t);
  assert.ok(p, 'a spot for ' + t);
  var r = E.place(s, t, p[0], p[1]);
  assert.ok(r.ok, 'placed ' + t + ' ' + r.err);
  var b = E.bById(s, r.id);
  b.done = 1; b.work = 0;
  E.autoAssign(s, Math.floor(s.d));
  return b;
}
function adults(s) { return s.c.filter(function (c) { return E.isAdult(c, s.d); }); }

test('registers as a widget with its css', function () {
  ok(widget && widget.name === 'Colony' && typeof widget.open === 'function', 'widget');
  eq(css[0], 'colony.css');
  eq(widget._engine.VERSION, E.VERSION);
});

test('data tables are well formed', function () {
  var ids = {};
  E.BUILDINGS.forEach(function (b) {
    ok(!ids[b.id], 'unique ' + b.id); ids[b.id] = 1;
    ok(E.CATS.some(function (c) { return c.id === b.cat; }), b.id + ' cat');
    ok(['none', 'land', 'meadow', 'shore', 'rock'].indexOf(b.place) >= 0, b.id + ' place');
    ok(b.ch && b.ch.length === 1, b.id + ' glyph');
    if (b.job) { ok(E.JOBS[b.job] && E.JOBS[b.job].bld === b.id && b.slots > 0, b.id + ' job'); }
    if (b.tech) ok(E.TECH[b.tech], b.id + ' tech');
    Object.keys(b.cost).forEach(function (k) { ok(E.RES.indexOf(k) >= 0 && b.cost[k] > 0, b.id + ' cost ' + k); });
    if (b.place !== 'none') ok(b.work > 0, b.id + ' work');
  });
  E.TECHS.forEach(function (t) { t.req.forEach(function (q) { ok(E.TECH[q], t.id + ' req ' + q); }); ok(t.cost > 0); });
  Object.keys(E.EVENTS).forEach(function (k) {
    var ev = E.EVENTS[k], s = E.newSave(5, 0);
    ok(ev.title && ev.choices.length >= 2 && ev.w > 0, k);
    var d = ev.def(s);
    ok(ev.choices.some(function (c) { return c.id === d; }), k + ' default is a choice');
    ok(!ev.choices[ev.choices.length - 1].need, k + ' the last choice is always free');
  });
  E.JOB_ORDER.forEach(function (j) { ok(E.JOBS[j], j); });
  Object.keys(E.DEFAULT_PRI).forEach(function (j) { ok(E.JOBS[j] && j !== 'forager'); });
  var g = {};
  E.GOALS.forEach(function (x) { ok(!g[x.id], x.id); g[x.id] = 1; });
  E.CARAVANS.forEach(function (c) { c.want.concat(c.have).forEach(function (q) { ok(E.GOOD[q], c.name + ' ' + q); }); });
});

test('map: deterministic per seed, varied across seeds, a fair start', function () {
  var a = E.genMap(42).t.join(''), again;
  delete require.cache[require.resolve('./colony.js')];
  var E2 = require('./colony.js');
  again = E2.genMap(42);
  eq(again.t.join(''), a, 'same seed, same map (fresh module)');
  eq(again.sx, E.genMap(42).sx); eq(again.sy, E.genMap(42).sy);
  ok(E.genMap(43).t.join('') !== a, 'another seed, another map');
  for (var seed = 1; seed <= 60; seed++) {
    var M = E.genMap(seed * 7919), cnt = [0, 0, 0, 0, 0];
    M.t.forEach(function (t) { cnt[t]++; });
    eq(M.t.length, E.W * E.H);
    ok(cnt.every(function (n) { return n > 0; }), 'every terrain on seed ' + seed);
    eq(E.terrainAt(M, M.sx, M.sy), E.T_MEADOW, 'start on meadow');
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) eq(E.terrainAt(M, M.sx + dx, M.sy + dy), E.T_MEADOW, 'open ground around the start');
    function dist(type) {
      var best = 99;
      for (var y = 0; y < M.h; y++) for (var x = 0; x < M.w; x++) if (M.t[y * M.w + x] === type) best = Math.min(best, Math.max(Math.abs(x - M.sx), Math.abs(y - M.sy)));
      return best;
    }
    ok(dist(E.T_WATER) <= 4 && dist(E.T_FOREST) <= 4 && dist(E.T_STONE) <= 5, 'resources in reach on seed ' + seed);
    // and the first buildings can actually go down
    var s = E.newSave(seed * 7919, 0);
    s.r.wood = s.r.stone = 500;
    ['dock', 'farm', 'lumber', 'quarry', 'house'].forEach(function (t) { ok(spot(s, t), t + ' placeable on seed ' + seed); });
  }
  eq(E.terrainAt(E.genMap(1), -1, 0), -1);
});

test('names: original, deterministic, unique within a colony', function () {
  var a = E.makeName(E.rngOf(1, 2, 3)), b = E.makeName(E.rngOf(1, 2, 3));
  eq(a, b);
  ok(/^[A-Z][a-z]+$/.test(a), a);
  var taken = {}, r = E.rngOf(9, 9, 9);
  for (var i = 0; i < 400; i++) { var n = E.makeName(r, taken); ok(!taken[n], 'unique ' + n); taken[n] = 1; }
  eq(E.placeName(77), E.placeName(77));
  var s = E.newSave(99, 0), seen = {};
  s.c.forEach(function (c) { ok(!seen[c.n]); seen[c.n] = 1; ok(c.tr.length >= 1 && c.tr.every(function (t) { return E.TRAITS[t]; })); });
  eq(s.c.length, 6);
  eq(s.c.filter(function (c) { return !E.isAdult(c, 0); }).length, 1, 'one child to start');
});

test('economy: production, consumption and storage follow the rates', function () {
  var s = quiet(), dock = build(s, 'dock');
  s.r.tools = 0;                                     // no tool bonus
  s.r.food = 50; s.r.wood = 50; s.r.stone = 10;
  E.setAuto(s, false);
  s.c.forEach(function (c) { c.job = 'forager'; c.lock = 0; });
  var ad = adults(s);
  ad[0].job = dock.id; ad[1].job = dock.id;
  var o = E.econ(s, s.d), adj = E.adjOf(s, dock).mul;
  near(o.by[dock.id], 2 * 1.8 * adj, 1e-9, 'two fishers');
  near(o.food, 2 * 1.8 * adj + 3 * 1.1, 1e-9, 'plus three foragers');
  near(o.eat, 5 + 0.5, 1e-9, 'five adults and a child eat');
  near(o.fire, 0.15 * 0 + 0.2, 1e-9, 'only the campfire burns wood (no houses)');
  var f0 = s.r.food, expect = (o.food - o.foodC - o.spoil) * 0.5;
  E.flow(s, 0.5);
  near(s.r.food - f0, expect, 1e-6, 'half a day of food');
  // a full store stops at the cap
  s.r.food = E.capsOf(s).food - 0.1;
  E.flow(s, 0.5);
  ok(s.r.food <= E.capsOf(s).food + 1e-9, 'capped');
  // hunger is counted when the food runs out
  s.r.food = 0; ad.forEach(function (c) { c.job = 'builder'; });
  s.acc.hunger = 0;
  E.flow(s, 0.5);
  ok(s.acc.hunger > 0.45 && s.acc.hunger <= 0.5 + 1e-9, 'half a day without meals ' + s.acc.hunger);
});

test('economy: workshop, firewood, medicine, research, morale and tools', function () {
  var s = quiet(), ws = build(s, 'workshop'), house = build(s, 'house');
  E.setAuto(s, false);
  s.c.forEach(function (c) { c.job = 'forager'; });
  var ad = adults(s);
  ad[0].job = ws.id; ad[1].job = ws.id;
  s.r.wood = 40; s.r.stone = 6; s.r.tools = 1;
  var o = E.econ(s, s.d), t0 = s.r.tools, w0 = s.r.wood, st0 = s.r.stone;
  ok(o.smith > 0);
  E.flow(s, 1);
  var made = s.r.tools - t0 + o.toolsC;
  near(made, Math.min(o.smith, st0), 1e-6, 'tools made');
  near(st0 - s.r.stone, made, 1e-6, 'one stone a tool');
  near(s.r.wood, w0 + o.wood - o.fire - made * 2, 1e-6, 'two wood a tool');
  // no stone, no tools
  s.r.stone = 0; t0 = s.r.tools;
  E.flow(s, 1);
  ok(s.r.tools <= t0 + 1e-9, 'no stone, no tools');
  // firewood: summer needs none for houses, winter the most
  s.d = 15; var summer = E.firewoodOf(s, 15);
  s.d = 35; var winter = E.firewoodOf(s, 35);
  near(summer, 0.2, 1e-9, 'summer: just the campfire');
  ok(winter > 0.2 + 0.8, 'winter heats the house');
  // cold is counted when the woodpile is empty
  s.r.wood = 0; s.acc.cold = 0;
  var oc = E.econ(s, s.d);
  E.flow(s, 0.5);
  near(s.acc.cold, (oc.fire - oc.wood) * 0.5 / oc.fire, 1e-6, 'cold counted');
  ok(s.acc.cold > 0.1);
  // morale and tools scale work
  s.mor = 100; var hi = E.moodMul(s); s.mor = 0; var lo = E.moodMul(s);
  near(hi, 1.3, 1e-9); near(lo, 0.7, 1e-9);
  // research: scholars add points to the chosen technology
  var t = quiet(), school = build(t, 'school');
  E.setAuto(t, false);
  t.c.forEach(function (c) { c.job = 'forager'; });
  adults(t)[0].job = school.id;
  eq(E.pickResearch(t, 'defenses').err, 'locked', 'needs masonry first');
  ok(E.pickResearch(t, 'nets').ok);
  for (var i = 0; i < 40 && !E.tech(t, 'nets'); i++) E.flow(t, 1);
  ok(E.tech(t, 'nets'), 'researched');
  eq(t.tech.cur, null);
  ok(t.tech.pts >= 0);
  t.tech.pts = 100;
  ok(E.pickResearch(t, 'masonry').ok);
  ok(E.tech(t, 'masonry') && Math.abs(t.tech.pts - 70) < 1e-9, 'banked points spent at once');
  eq(E.houseCap(t), 5);
  eq(E.costOf(t, 'granary').stone, Math.ceil(15 * 0.75), 'masonry saves stone');
});

test('seasons: calendar, crops, rot, weather', function () {
  eq(E.seasonOf(0), 0); eq(E.seasonOf(9.99), 0); eq(E.seasonOf(10), 1); eq(E.seasonOf(20), 2); eq(E.seasonOf(30), 3); eq(E.seasonOf(40), 0);
  eq(E.yearOf(39), 1); eq(E.yearOf(40), 2); eq(E.dayOfSeason(13.5), 4);
  eq(E.dateText(41), 'Y2 Spring 2');
  var s = quiet(), farm = build(s, 'farm');
  noEvents(s);
  ok(E.workersAt(s, farm.id).length > 0, 'farmers in spring');
  E.advance(s, 19.5, 0.25);
  noEvents(s);
  ok(farm.crop > 50, 'grown through spring and summer: ' + farm.crop);
  var f0 = s.r.food + 0, h0 = s.st.harvest;
  E.advance(s, 1, 0.25);                       // into autumn: harvest starts
  ok(E.seasonOf(s.d) === 2);
  E.advance(s, 5, 0.25);
  ok(s.st.harvest > h0 + 20, 'harvest came in');
  void f0;
  farm.crop = 30;
  E.advance(s, 30 - s.d + 0.1, 0.25);           // into winter: what's left rots
  eq(E.seasonOf(s.d), 3);
  eq(farm.crop, 0, 'rotted');
  ok(E.workersAt(s, farm.id).length === 0, 'no farmers in winter');
  // weather by season
  var w = quiet(); delete w._wx;
  var snowOff = 0, snowOn = 0;
  for (var d = 0; d < 400; d++) { var x = E.weatherOf(w, d); if (x === 'snow') { if (E.seasonOf(d) === 3) snowOn++; else snowOff++; } }
  eq(snowOff, 0, 'snow only in winter'); ok(snowOn > 20);
  eq(E.weatherOf(w, 17), E.weatherOf(w, 17.9), 'weather holds for the day');
  w.mods.drought = 1e6;
  for (d = 0; d < 80; d++) ok(E.weatherOf(w, d) !== 'rain', 'no rain in a drought');
});

test('population: births, growing up, old age, hunger, cold, illness', function () {
  // births need room, good spirits and food
  var s = quiet(77);
  for (var i = 0; i < 3; i++) build(s, 'house');
  s.r.food = 140;
  var born = 0;
  for (var d = 1; d <= 30; d++) { s.mor = 80; s.r.food = 140; s.c.forEach(function (c) { c.hp = 100; c.sick = 0; }); var n = s.c.length; E.newDay(s, d, null); if (s.c.length > n) born++; }
  ok(born > 0, 'babies when there is room');
  var t = quiet(77);
  t.r.food = 140;
  for (d = 1; d <= 60; d++) { t.mor = 90; t.r.food = 140; E.newDay(t, d, null); }
  eq(t.st.born, 0, 'no births without houses');
  var u = quiet(77);
  for (i = 0; i < 3; i++) build(u, 'house');
  for (d = 1; d <= 60; d++) { u.mor = 40; u.r.food = 140; E.newDay(u, d, null); }
  eq(u.st.born, 0, 'no births when morale is low');
  // growing up: the child comes of age at 14
  var v = quiet(5), kid = v.c.filter(function (c) { return !E.isAdult(c, 0); })[0];
  var at = kid.b + E.ADULT * E.AGE_DAYS;
  ok(!E.isAdult(kid, at - 0.01) && E.isAdult(kid, at), 'adult at 14');
  // old age: an 80-year-old does not last long
  var w = quiet(6), old = w.c[0];
  old.b = -80 * E.AGE_DAYS; old.tr = ['cheerful'];
  for (d = 1; d <= 60 && w.c.indexOf(old) >= 0; d++) E.newDay(w, d, null);
  ok(w.c.indexOf(old) < 0, 'died of old age');
  ok(w.log.some(function (l) { return /old age/.test(l.m); }));
  // hunger hurts, and long hunger kills
  var x = quiet(8);
  x.acc.hunger = 1; E.newDay(x, 1, null);
  ok(x.c.every(function (c) { return c.hp < 100; }), 'a hungry day hurts everyone');
  var rep = E.newRep();
  for (d = 2; d < 12; d++) { x.acc.hunger = 1; E.newDay(x, d, rep); }
  ok(rep.deaths.length > 0 && rep.deaths.every(function (q) { return q.why === 'starvation'; }), 'starvation');
  var days = {};
  x.log.forEach(function (l) { if (/starvation/.test(l.m)) days[l.d] = 1; });
  ok(Object.keys(days).length > 1, 'deaths spread over days, not all at once');
  // fed again, people heal
  var y = quiet(9);
  y.c.forEach(function (c) { c.hp = 50; });
  E.newDay(y, 1, null);
  ok(y.c.every(function (c) { return c.hp === 58; }), 'recovering');
  // homeless in winter suffer; sheltered and warm don't
  var z = quiet(10); z.r.wood = 0;
  E.newDay(z, 35, null);
  ok(z.c.every(function (c) { return c.hp < 100; }), 'homeless in winter');
  var z2 = quiet(10);
  for (i = 0; i < 2; i++) build(z2, 'house');
  z2.r.wood = 50;
  E.newDay(z2, 35, null);
  ok(z2.c.every(function (c) { return c.hp === 100; }), 'housed and warm');
  // illness comes and goes; medicine speeds recovery
  var ill = quiet(11), fell = 0;
  for (d = 1; d <= 200; d++) { ill.c.forEach(function (c) { c.hp = 100; }); fell += E.newRep && 0; var before = ill.c.filter(function (c) { return c.sick > 0; }).length; E.newDay(ill, d, null); if (ill.c.filter(function (c) { return c.sick > 0; }).length > before) fell++; }
  ok(fell > 0, 'people fall ill sometimes');
  var a = quiet(12), b2 = quiet(12);
  a.c[0].sick = 6; b2.c[0].sick = 6;
  a.acc.treat = 1; E.newDay(a, 1, null); E.newDay(b2, 1, null);
  ok(a.c[0].sick < b2.c[0].sick, 'treated recover faster');
  ok(a.c[0].hp > b2.c[0].hp, 'and suffer less');
});

test('building: costs, placement rules, refunds, construction', function () {
  var s = quiet(31), M = E.mapOf(s), f = s.b[0], occ = E.occMap(s);
  eq(E.canPlace(s, 'house', f.x, f.y), 'occupied');
  eq(E.canPlace(s, 'house', -1, 0), 'bounds');
  eq(E.canPlace(s, 'campfire', f.x + 1, f.y), 'kind');
  eq(E.canPlace(s, 'infirmary', f.x + 1, f.y), 'tech');
  // terrain rules, found by scanning the map near the start
  var found = { meadowFarm: 0, forestFarm: 0, dockAway: 0, quarryAway: 0, water: 0, far: 0 };
  s.r.wood = s.r.stone = 500;
  for (var y = 0; y < M.h; y++) for (var x = 0; x < M.w; x++) {
    var t = E.terrainAt(M, x, y), dd = Math.max(Math.abs(x - f.x), Math.abs(y - f.y));
    if (dd > E.REACH) { if (E.canPlace(s, 'house', x, y, occ) === 'far' || t === E.T_STONE || t === E.T_WATER) found.far++; continue; }
    if (t === E.T_FOREST) { eq(E.canPlace(s, 'farm', x, y, occ), 'meadow'); found.forestFarm++; }
    if (t === E.T_WATER || t === E.T_STONE) { eq(E.canPlace(s, 'house', x, y, occ), 'terrain'); found.water++; }
    if (E.TERRAIN[t].land && !E.countAround(M, x, y, E.T_WATER, false) && !(x === f.x && y === f.y)) { eq(E.canPlace(s, 'dock', x, y, occ), 'shore'); found.dockAway++; }
    if (E.TERRAIN[t].land && !E.countAround(M, x, y, E.T_STONE, true) && !(x === f.x && y === f.y)) { eq(E.canPlace(s, 'quarry', x, y, occ), 'rock'); found.quarryAway++; }
  }
  ok(found.forestFarm && found.water && found.dockAway && found.quarryAway && found.far, JSON.stringify(found));
  // costs are paid up front; can't build what you can't afford
  var p = spot(s, 'house');
  s.r.wood = 19;
  eq(E.canPlace(s, 'house', p[0], p[1]), 'cost');
  s.r.wood = 20;
  var r = E.place(s, 'house', p[0], p[1]);
  ok(r.ok); eq(s.r.wood, 0);
  var h = E.bById(s, r.id);
  ok(!h.done && h.work >= 3);
  // cancel before work starts: full refund; demolish: half back
  var back = E.removeB(s, r.id);
  ok(back.ok); eq(back.back.wood, 20); eq(s.r.wood, 20);
  r = E.place(s, 'house', p[0], p[1]);
  var hb = E.bById(s, r.id); hb.done = 1; hb.work = 0;
  back = E.removeB(s, r.id);
  eq(back.back.wood, 10); eq(back.was, 'demolished');
  eq(E.removeB(s, s.b[0].id).err, 'where', 'the campfire stays');
  // one market at most
  s.r.wood = s.r.stone = 500;
  var mp = spot(s, 'market');
  ok(E.place(s, 'market', mp[0], mp[1]).ok);
  var mp2 = spot(s, 'tavern');
  eq(E.canPlace(s, 'market', mp2[0], mp2[1]), 'max');
  // building takes builders and time
  var c = quiet(32);
  noEvents(c);
  c.r.wood = 100;
  var hp2 = spot(c, 'house'), id = E.place(c, 'house', hp2[0], hp2[1]).id;
  ok(c.c.some(function (q) { return q.job === 'builder'; }), 'builders assigned');
  E.advance(c, 0.5, 0.05);
  ok(!E.bById(c, id).done && E.bById(c, id).work < 3, 'in progress');
  E.advance(c, 3, 0.05);
  ok(E.bById(c, id).done, 'finished');
  ok(c.log.some(function (l) { return /House finished/.test(l.m); }));
  eq(E.housing(c), 4);
  // clearing forest gives wood
  var fz = quiet(33), fp = null, Mz = E.mapOf(fz), oz = E.occMap(fz);
  fz.r.wood = fz.r.stone = 500;
  for (y = 0; y < Mz.h && !fp; y++) for (x = 0; x < Mz.w && !fp; x++) if (E.terrainAt(Mz, x, y) === E.T_FOREST && !E.canPlace(fz, 'house', x, y, oz)) fp = [x, y];
  ok(fp, 'a forest spot');
  var fid = E.place(fz, 'house', fp[0], fp[1]).id;
  eq(E.bById(fz, fid).work, 4, 'clearing takes a day more');
  fz.r.wood = 10;
  E.advance(fz, 6, 0.1);
  ok(E.bById(fz, fid).done && fz.log.some(function (l) { return /cleared trees/.test(l.m); }));
  // adjacency: woodcutters by the forest beat woodcutters in a field
  var lj = quiet(34), M2 = E.mapOf(lj), best = 0, worst = 9;
  for (y = 0; y < M2.h; y++) for (x = 0; x < M2.w; x++) {
    if (!E.TERRAIN[E.terrainAt(M2, x, y)].land) continue;
    var m = E.adjOf(lj, { t: 'lumber', x: x, y: y }).mul;
    best = Math.max(best, m); worst = Math.min(worst, m);
  }
  ok(best > 1.3 && worst < 0.5, 'forest matters ' + best + ' ' + worst);
});

test('raids: readable rounds, walls and guards matter, deterministic', function () {
  var weak = quiet(41), strong = quiet(41);
  for (var i = 0; i < 2; i++) build(strong, 'tower');
  for (i = 0; i < 20; i++) build(strong, 'wall');
  E.setPri(strong, 'guard', 3);
  var dfW = E.defense(weak, 0, false), dfS = E.defense(strong, 0, false);
  ok(dfS.fight > dfW.fight * 2 && dfS.walls > 10 && dfS.nG >= 2, JSON.stringify(dfS));
  var a = E.resolveRaid(clone(weak), 0, 14, E.rngOf(1, 2, 3)), b = E.resolveRaid(clone(weak), 0, 14, E.rngOf(1, 2, 3));
  eq(JSON.stringify(a.rounds), JSON.stringify(b.rounds), 'deterministic');
  var w2 = clone(weak); w2.r.food = 100; w2.r.coin = 100;
  var lost = E.resolveRaid(w2, 0, 14, E.rngOf(4, 5, 6));
  ok(!lost.won && lost.rounds.length === 4, 'three rounds then a break-in');
  ok(lost.loot.food > 0 && w2.r.food < 100, 'looted');
  ok(/Round 1: 14 bandits attack/.test(lost.rounds[0]), lost.rounds[0]);
  var s2 = clone(strong), won = E.resolveRaid(s2, 0, 8, E.rngOf(4, 5, 6));
  ok(won.won && won.left <= Math.ceil(8 * 0.45), 'repelled');
  eq(Object.keys(won.loot).length, 0);
  // walls soak the charge: fewer wounds behind walls
  var hurtOpen = 0, hurtWalled = 0;
  for (var k = 0; k < 30; k++) {
    var o1 = quiet(50 + k), o2 = quiet(50 + k);
    for (i = 0; i < 16; i++) build(o2, 'wall');
    hurtOpen += E.resolveRaid(o1, 0, 7, E.rngOf(k, 1, 1)).hurt.length;
    hurtWalled += E.resolveRaid(o2, 0, 7, E.rngOf(k, 1, 1)).hurt.length;
  }
  ok(hurtWalled < hurtOpen, 'walls ' + hurtWalled + ' vs open ' + hurtOpen);
  // the warning and the raid itself through the day loop
  var c = quiet(42); delete c._wx;
  build(c, 'tower');
  c.nRaid = 5; noEvents(c);
  var rep = E.newRep();
  E.newDay(c, 4, rep);
  ok(c.raid && c.raid.warned && rep.warns.length === 1, 'spotted a day early');
  ok(E.rally(c).ok); eq(c.mods.rally, 5);
  E.newDay(c, 5, rep);
  eq(rep.raids.length, 1); eq(c.raid, null); ok(c.nRaid > 5 + 20);
  ok(c.st.won + c.st.lost === 1);
  // no tower: no warning
  var d = quiet(43); d.nRaid = 5;
  var rep2 = E.newRep();
  E.newDay(d, 4, rep2); eq(rep2.warns.length, 0);
  E.newDay(d, 5, rep2); eq(rep2.raids.length, 1);
  // a tiny colony isn't worth the trouble
  var tiny = quiet(44); tiny.c.length = 3; tiny.nRaid = 2;
  var rep3 = E.newRep();
  E.newDay(tiny, 2, rep3);
  eq(rep3.raids.length, 0);
});

test('caravans: fair prices, stock, purse and seasons', function () {
  var s = quiet(61);
  for (var k = 0; k < E.CARAVANS.length; k++) for (var d = 0; d < 40; d += 10) {
    var car = E.makeCaravan(s, d, E.rngOf(k, d, 1));
    car.k = k;
    var P = E.carPrices(s, car, d), L = E.mktPrices(s, d);
    E.GOODS.forEach(function (g) {
      ok(P[g.id].pay > P[g.id].get, 'no arbitrage ' + g.id);
      ok(L[g.id].pay > L[g.id].get, 'market spread ' + g.id);
      ok(P[g.id].get >= L[g.id].get, 'caravans pay at least the market');
    });
  }
  var car2 = E.makeCaravan(s, 5, E.rngOf(1, 1, 1)), base = E.carPrices(s, car2, 5);
  ok(E.carPrices(s, car2, 35).food.get > E.carPrices(s, car2, 25).food.get, 'food dearer in winter than autumn');
  build(s, 'market');
  var mk = E.carPrices(s, car2, 5);
  E.GOODS.forEach(function (g) { ok(mk[g.id].get >= base[g.id].get && mk[g.id].pay <= base[g.id].pay, 'a market helps ' + g.id); });
  s.tech.done.trade = 1; s.charter = 1;
  ok(E.carPrices(s, car2, 5).tools.get > mk.tools.get, 'routes and charter pay more');
  // trading
  var t = quiet(62);
  t.car = E.makeCaravan(t, 5, E.rngOf(2, 2, 2));
  t.r.coin = 0; t.r.food = 30;
  eq(E.trade(t, 'car', 'food', 'buy', 1).err, 'coin');
  var P2 = E.carPrices(t, t.car, 0);
  var r = E.trade(t, 'car', 'food', 'sell', 2);
  ok(r.ok); eq(t.r.food, 10); eq(t.r.coin, P2.food.get * 2);
  eq(E.trade(t, 'car', 'food', 'sell', 2).err, 'have');
  t.car.purse = 0;
  eq(E.trade(t, 'car', 'food', 'sell', 1).err, 'purse');
  t.r.coin = 1000;
  t.car.stock.tools = 1;
  ok(E.trade(t, 'car', 'tools', 'buy', 1).ok);
  eq(E.trade(t, 'car', 'tools', 'buy', 1).err, 'stock');
  t.car.stock.food = 50; t.r.food = E.capsOf(t).food - 5;
  eq(E.trade(t, 'car', 'food', 'buy', 1).err, 'room');
  // a round trip always loses money
  var u = quiet(63); u.car = E.makeCaravan(u, 5, E.rngOf(3, 3, 3)); u.r.coin = 500; u.r.wood = 50;
  var c0 = u.r.coin; E.trade(u, 'car', 'wood', 'buy', 2); E.trade(u, 'car', 'wood', 'sell', 2);
  ok(u.r.coin < c0, 'buy then sell costs you');
  eq(E.trade(u, 'mkt', 'wood', 'sell', 1).err, 'nomarket');
  // rare goods
  u.r.coin = 1000; u.car.rare = { id: 'ironware', price: 36, sold: 0 };
  var t0 = u.r.tools;
  ok(E.buyRare(u).ok); eq(u.r.tools, t0 + 8); eq(E.buyRare(u).err, 'none');
  // arrival, departure and no travel in winter
  var v = quiet(64); noEvents(v); v.nCar = 3;
  var rep = E.newRep();
  E.newDay(v, 3, rep);
  ok(v.car && rep.caravans.length === 1);
  E.newDay(v, 4, rep); ok(v.car);
  E.newDay(v, 5, rep); eq(v.car, null); ok(v.nCar >= 5 + 9 - 3);
  v.nCar = 32;
  E.newDay(v, 32, rep); eq(v.car, null); eq(E.seasonOf(v.nCar), 0, 'postponed to spring');
});

test('events: choices, defaults when away, needs', function () {
  var s = quiet(71);
  s.r.med = 0;
  var made = E.EVENTS.fever.make(s, 3, E.rngOf(1, 1, 1));
  s.pend.push({ id: s.nev++, k: 'fever', d: 3, exp: 5, data: made });
  var id = s.pend[0].id;
  eq(E.answer(s, id, 'medicine').err, 'need', 'no medicine to use');
  eq(E.answer(s, 999, 'wait').err, 'gone');
  var r = E.answer(s, id, 'quarantine');
  ok(r.ok && s.mods.quar > s.d && !s.pend.length);
  // a stranger: welcomed by default when there is room and food
  var t = quiet(72);
  for (var i = 0; i < 2; i++) build(t, 'house');
  t.r.food = 100;
  var data = E.EVENTS.stranger.make(t, 3, E.rngOf(2, 2, 2));
  t.pend.push({ id: t.nev++, k: 'stranger', d: 3, exp: 5, data: data });
  var n = t.c.length, rep = E.newRep();
  E.newDay(t, 4, rep); eq(t.pend.length >= 1, true, 'still waiting');
  t.pend = t.pend.filter(function (e) { return e.k === 'stranger'; });
  E.newDay(t, 5, rep);
  ok(t.pend.every(function (e) { return e.k !== 'stranger'; }), 'expired');
  eq(t.c.length, n + 1, 'joined by default');
  ok(rep.auto.length >= 1 && /joined/.test(rep.auto[0].msg));
  ok(t.log.some(function (l) { return /Decided for you/.test(l.m); }));
  // events show up now and then, deterministically
  var a = quiet(73), b = quiet(73); delete a._wx; delete b._wx;
  for (var d = 1; d < 60; d++) { E.newDay(a, d, null); E.newDay(b, d, null); a.pend.slice().forEach(function (e) { E.answer(a, e.id, E.EVENTS[e.k].choices[1].id); }); b.pend.slice().forEach(function (e) { E.answer(b, e.id, E.EVENTS[e.k].choices[1].id); }); }
  ok(a.nev > 1, 'some events happened');
  eq(JSON.stringify(a.log), JSON.stringify(b.log), 'deterministic');
});

test('jobs: priorities, wants, locks, seasons and manual mode', function () {
  var s = quiet(81), dock = build(s, 'dock'), farm = build(s, 'farm');
  noEvents(s);
  var fish = E.workersAt(s, dock.id).length, farmers = E.workersAt(s, farm.id).length;
  eq(fish, 2); eq(farmers, 2);
  ok(adults(s).length === 5 && s.c.filter(function (c) { return c.job === 'forager'; }).length === 2, 'the rest forage (incl. the child)');
  E.setWant(s, dock.id, 1);
  eq(E.workersAt(s, dock.id).length, 1, 'want 1');
  E.setPri(s, 'fisher', 0);
  eq(E.workersAt(s, dock.id).length, 0, 'priority off');
  E.setPri(s, 'fisher', 3); E.setWant(s, dock.id, 2);
  // a lock keeps someone in place
  var c = s.c.filter(function (q) { return q.job === 'forager' && E.isAdult(q, s.d); })[0];
  ok(E.setJob(s, c.id, 'builder').ok);
  ok(c.lock && c.job === 'builder', 'locked builder');
  E.autoAssign(s, 0);
  eq(c.job, 'builder', 'stays a builder with nothing to build');
  E.setLock(s, c.id, false);
  eq(c.job, 'forager');
  // full building
  var free = s.c.filter(function (q) { return q.job === 'forager' && E.isAdult(q, s.d); })[0];
  eq(E.setJob(s, free.id, dock.id).err, 'full');
  // winter: farmers go elsewhere
  E.autoAssign(s, 35);
  eq(E.workersAt(s, farm.id).length, 0);
  // kids don't work
  var kid = s.c.filter(function (q) { return !E.isAdult(q, s.d); })[0];
  eq(E.setJob(s, kid.id, 'builder').err, 'child');
  // manual mode: nothing moves on its own; wants place idle people
  E.setAuto(s, false);
  E.autoAssign(s, 5);
  var before = JSON.stringify(s.c.map(function (q) { return q.job; }));
  E.autoAssign(s, 6);
  eq(JSON.stringify(s.c.map(function (q) { return q.job; })), before);
  var t = quiet(82), lum = build(t, 'lumber');
  E.setAuto(t, false);
  t.c.forEach(function (q) { q.job = 'forager'; });
  E.setWant(t, lum.id, 0); E.setWant(t, lum.id, 2);
  eq(E.workersAt(t, lum.id).length, 2, 'manual want fills from the idle');
  // a raid warning puts guards on the towers
  var g = quiet(83), tw = build(g, 'tower');
  E.setPri(g, 'guard', 0);
  eq(E.workersAt(g, tw.id).length, 0);
  g.raid = { at: 5, n: 6, warned: 1 };
  E.autoAssign(g, 4);
  eq(E.workersAt(g, tw.id).length, 2);
});

test('offline: capped, paused, coarse steps agree with fine steps', function () {
  var s = quiet(91);
  s.rt = 1000;
  near(E.awayDays(s, 1000 + E.AWAY_MS * 2), 2, 1e-9, 'a day an hour');
  eq(E.awayDays(s, 1000 + E.AWAY_MS * 50), E.MAX_AWAY, 'capped');
  eq(E.awayDays(s, 500), 0, 'clock went back');
  s.paused = true;
  eq(E.awayDays(s, 1000 + E.AWAY_MS * 2), 0, 'paused');
  var rep = E.catchUp(s, 1000 + E.AWAY_MS * 2);
  eq(s.d, 0); eq(s.rt, 1000 + E.AWAY_MS * 2);
  s.paused = false;
  rep = E.catchUp(s, s.rt + E.AWAY_MS * 10);
  near(s.d, 3, 1e-9); ok(rep.clamped);
  // live play follows the speed; a long gap counts as time away
  var l = quiet(92); l.rt = 0;
  E.liveTick(l, 6000); near(l.d, 0.1, 1e-9, '6 s at 1x');
  E.setSpeed(l, 4, 6000);
  E.liveTick(l, 12000); near(l.d, 0.5, 1e-9, '6 s at 4x');
  E.setSpeed(l, 0, 12000); E.liveTick(l, 18000); near(l.d, 0.5, 1e-9, 'paused');
  E.setSpeed(l, 2, 18000); E.liveTick(l, 18000 + E.AWAY_MS); near(l.d, 1.5, 1e-9, 'an hour asleep is a day away');
  // equivalence: a working colony, three days in coarse vs fine steps
  [101, 102, 103].forEach(function (seed) {
    var base = E.newSave(seed, 0);
    ['dock', 'farm', 'lumber', 'house', 'quarry', 'workshop', 'school'].forEach(function (t) { build(base, t); });
    base.r.food = 90; base.r.wood = 60; base.r.stone = 30; base.r.tools = 6;
    E.pickResearch(base, 'nets');
    var hp = E.place(base, 'house', spot(base, 'house')[0], spot(base, 'house')[1]);
    ok(hp.ok);
    E.advance(base, 12.3, 0.05);                       // into summer, mid-day
    var a = clone(base), b = clone(base);
    E.advance(a, 3, 1 / 48);
    E.advance(b, 3, E.COARSE_STEP);
    near(a.d, b.d, 1e-9);
    eq(a.c.length, b.c.length, 'same people');
    eq(JSON.stringify(a.c.map(function (c) { return c.n; })), JSON.stringify(b.c.map(function (c) { return c.n; })));
    eq(JSON.stringify(a.b.map(function (x) { return x.t + x.done; })), JSON.stringify(b.b.map(function (x) { return x.t + x.done; })), 'same buildings done');
    E.RES.forEach(function (k) { near(a.r[k], b.r[k], Math.max(2, Math.abs(a.r[k]) * 0.04), seed + ' ' + k); });
    near(a.mor, b.mor, 2, 'morale');
    a.b.forEach(function (x, i) { if (x.t === 'farm') near(x.crop, b.b[i].crop, Math.max(1, x.crop * 0.03), 'crop'); });
    near(a.tech.pts, b.tech.pts, 0.5, 'research');
    eq(Object.keys(a.tech.done).join(), Object.keys(b.tech.done).join());
    eq(a.log.length, b.log.length, 'same story');
  });
});

test('saves: round trip, determinism after reload, migration, junk', function () {
  var s = E.newSave(111, 5000);
  ['dock', 'farm', 'lumber', 'house'].forEach(function (t) { build(s, t); });
  E.advance(s, 23.7, 0.1);
  var txt = JSON.stringify(s), back = E.normSave(JSON.parse(txt));
  eq(JSON.stringify(back), txt, 'a normalized save survives a round trip unchanged');
  var a = E.normSave(JSON.parse(txt)), b = E.normSave(JSON.parse(txt));
  E.advance(a, 10, 0.25); E.advance(b, 10, 0.25);
  eq(JSON.stringify(a), JSON.stringify(b), 'reloaded saves play the same');
  E.advance(s, 10, 0.25);
  eq(JSON.stringify(s), JSON.stringify(a), 'and the same as never saving');
  // v1 -> v2
  var v1 = JSON.parse(txt);
  v1.v = 1;
  v1.res = v1.r; delete v1.r;
  v1.res.medicine = 4; delete v1.res.med;
  v1.prio = v1.pri; delete v1.pri;
  v1.prio.fisher = 3;
  v1.tech.done = ['nets', 'tools'];
  v1.c.forEach(function (c) { c.age = Math.round(E.ageOf(c, v1.d)); delete c.b; });
  var m = E.normSave(v1);
  eq(m.v, E.VERSION);
  eq(m.r.med, 4); eq(m.r.food, JSON.parse(txt).r.food);
  eq(m.pri.fisher, 3);
  ok(E.tech(m, 'nets') && E.tech(m, 'tools') && !E.tech(m, 'masonry'));
  m.c.forEach(function (c, i) { near(E.ageOf(c, m.d), Math.round(E.ageOf(JSON.parse(txt).c[i], m.d)), 0.01, 'ages carried over'); });
  E.advance(m, 2, 0.25);
  ok(!/NaN|Infinity/.test(JSON.stringify(m)));
  // junk
  eq(E.normSave(null), null); eq(E.normSave('x'), null); eq(E.normSave({ seed: 'a' }), null);
  eq(E.normSave({ seed: 1, d: 0, v: 99 }), null, 'a save from a newer version is left alone');
  var junk = [
    { seed: 5, d: 3, r: { food: 'lots', wood: -5, coin: Infinity }, b: [{ t: 'castle', x: 1, y: 1 }, { t: 'house', x: 999, y: 2 }, { t: 'farm', x: 3, y: 3, crop: 'x', want: 9 }, { t: 'farm', x: 3, y: 3 }],
      c: [{ n: 'Ada', b: 'q', hp: -4, tr: ['wizard'], job: 77 }, { n: 'Ada' }, { n: 5 }], tech: { cur: 'magic', done: { nets: 'yes', bogus: 1 } }, pend: [{ k: 'dragon', id: 1 }, { k: 'bard', id: 'x' }],
      car: { arr: 1, k: 99, stock: { food: -3 } }, raid: { at: 'soon' }, log: [{ d: 1, m: 2 }, { d: 'x', m: 'y' }, { d: 1, m: 'ok' }] },
    { seed: 6, d: 0, b: 'nope', c: null, st: { born: 'many' }, mods: { fest: 'x' } }
  ];
  junk.forEach(function (o) {
    var j = E.normSave(o);
    ok(j, 'loads');
    E.advance(j, 4, 0.25);
    E.autoAssign(j, Math.floor(j.d));
    ok(!/NaN|Infinity/.test(JSON.stringify(j)), 'no NaN in ' + JSON.stringify(j).slice(0, 80));
    eq(j.b.filter(function (b) { return b.t === 'campfire'; }).length, 1, 'one campfire');
  });
  var j0 = E.normSave(junk[0]);
  eq(j0.b.length, 2, 'campfire + the one valid farm');
  eq(j0.c.length, 1); eq(j0.c[0].tr[0], 'diligent'); eq(j0.c[0].job, 'forager');
  eq(j0.tech.cur, null); ok(E.tech(j0, 'nets') && !j0.tech.done.bogus);
  eq(j0.pend.length, 0); eq(j0.car.k, E.CARAVANS.length - 1); eq(j0.raid, null);
  eq(j0.log.length, 1);
  eq(E.normSave(junk[1]).over > 0, true, 'no colonists: the colony is over');
});

test('goals and the chronicle', function () {
  var s = quiet(121);
  build(s, 'house'); build(s, 'house');
  var got = E.checkGoals(s, 1, null);
  ok(got.some(function (g) { return g.id === 'homes'; }));
  eq(E.checkGoals(s, 2, null).length, 0, 'once only');
  ok(s.log.some(function (l) { return /Milestone: A roof overhead/.test(l.m); }));
  for (var i = 0; i < 300; i++) E.logMsg(s, 1, 'x' + i);
  ok(s.log.length <= 160, 'the chronicle keeps the latest entries');
  eq(s.log[s.log.length - 1].m, 'x299');
});

test('work view: the build queue, progress, who, ETA and why sites wait', function () {
  var s = quiet(901); noEvents(s);
  s.r.wood = s.r.stone = 500;
  var p1 = spot(s, 'house'); ok(E.place(s, 'house', p1[0], p1[1]).ok);
  var p2 = spot(s, 'house'); ok(E.place(s, 'house', p2[0], p2[1]).ok);
  var plan = E.sitePlan(s);
  eq(plan.sites.length, 2, 'two sites');
  eq(plan.sites[0].n, 1); eq(plan.sites[1].n, 2);
  eq(plan.sites[0].pct, 0, 'nothing built yet');
  var M = E.mapOf(s), b1 = plan.sites[0].b;
  eq(E.workTotal(s, b1), E.DEF.house.work + (E.terrainAt(M, b1.x, b1.y) === E.T_FOREST ? 1 : 0), 'work includes clearing a forest tile');
  ok(plan.n > 0, 'auto-assign found builders: ' + plan.n);
  ok(plan.sites[0].who.length > 0 && plan.sites[0].who.length <= 3, 'at most three on a site');
  ok(isFinite(plan.sites[0].eta) && plan.sites[0].eta > 0, 'an ETA for the first site');
  ok(plan.sites[1].eta >= plan.sites[0].eta - 1e-9, 'the second is done no sooner than the first');
  if (plan.n <= 3) { eq(plan.sites[1].why, 'queued'); eq(plan.sites[1].behind, plan.sites[0].b, 'queued behind #1'); }
  // the ETA is about right (same builders, same weather)
  var eta = plan.sites[0].eta, id1 = plan.sites[0].b.id;
  var t = clone(s); t.nRaid = 1e6;
  E.advance(t, Math.min(eta * 0.9, 0.95), 0.05);
  ok(!E.bById(t, id1).done || eta > 1, 'not done well before its ETA');
  // progress shows
  var u = clone(s); E.advance(u, 0.5, 0.05);
  var pu = E.sitePlan(u);
  ok(pu.sites[0].pct > 0 && pu.sites[0].pct < 1, 'progress after half a day: ' + pu.sites[0].pct.toFixed(2));
  // why nobody is on a site
  var m = clone(s); E.setAuto(m, false); m.c.forEach(function (c) { c.job = 'forager'; c.lock = 0; });
  eq(E.sitePlan(m).sites[0].why, 'manual', 'manual mode and no builders');
  var r = E.assignBuilder(m);
  ok(r.ok, 'one tap assigns a builder');
  eq(E.sitePlan(m).sites[0].why, '', 'and the site is worked');
  ok(E.sitePlan(m).sites[0].who.length === 1);
  var o = clone(s); E.setPri(o, 'builder', 0);
  eq(E.sitePlan(o).sites[0].why, 'off', 'builder priority off');
  var f = clone(s); f.r.food = 0; E.autoAssign(f, Math.floor(f.d));
  eq(E.sitePlan(f).sites[0].why, 'food', 'builders go foraging when food runs out');
  var k = clone(s); k.c.forEach(function (c) { c.sick = 3; }); E.autoAssign(k, Math.floor(k.d));
  eq(E.sitePlan(k).sites[0].why, 'nohands', 'nobody able to work');
  // repairs show their own progress
  var g = clone(s); var hb = build(g, 'house'); hb.dmg = 1; hb.rep = 1.5; hb.rw = 1.5;
  var gs = E.sitePlan(g).sites.filter(function (x) { return x.b === hb; })[0];
  ok(gs && gs.repair, 'a damaged building is a repair site'); eq(gs.tot, 1.5);
  hb.rep = 0.75; near(E.sitePlan(g).sites.filter(function (x) { return x.b === hb; })[0].pct, 0.5, 1e-9, 'half repaired');
  var gb = clone(g); eq(E.bById(gb, hb.id).rw, 1.5, 'the repair size survives a save');
  ok(JSON.stringify(E.normSave(JSON.parse(JSON.stringify(gb)))) === JSON.stringify(gb), 'and round-trips');
  var h = quiet(909); noEvents(h); var hh = build(h, 'house'); hh.dmg = 1; hh.rep = 0.2; hh.rw = 1.5; E.autoAssign(h, 0);
  eq(E.sitePlan(h).sites[0].why, '', 'someone is repairing it');
  E.advance(h, 1, 0.05);
  ok(!hh.dmg && hh.rw === undefined, 'repaired: the mark is gone');
  // a storm marks the repair size
  var st = quiet(902); noEvents(st); build(st, 'house'); build(st, 'farm');
  var hit = null;
  for (var D = 0; D < 400 && !hit; D++) { st._wx = 'storm'; E.newDay(st, D, E.newRep()); st.b.forEach(function (b) { if (b.dmg && !hit) hit = b; }); }
  ok(hit && hit.rw === 1 && hit.rep === 1, 'storm damage: one builder-day to repair');
});

test('work view: tasks, idle hands and putting them to work', function () {
  var s = quiet(903); noEvents(s);
  var dock = build(s, 'dock'), farm = build(s, 'farm');
  E.setAuto(s, false);
  s.c.forEach(function (c) { c.job = 'forager'; c.lock = 0; });
  var T = E.tasks(s), kinds = {};
  T.forEach(function (t) { kinds[t.k] = (kinds[t.k] || 0) + 1; });
  eq(kinds.child, 1, 'the child'); eq(kinds.forage, 5, 'everyone else forages');
  ok(T.filter(function (t) { return t.k === 'forage'; }).every(function (t) { return t.idle; }), 'foragers are idle while jobs are open');
  // open jobs: the dock and the farm (spring), not a farm in winter
  var open = E.openSlots(s);
  eq(open.length, 4, 'two at the dock, two at the farm');
  var w = clone(s); w.d = 3 * E.SEASON_LEN + 1;
  eq(E.openSlots(w).filter(function (x) { return x.type === 'farmer'; }).length, 0, 'no farm work in winter');
  // one tap
  var who = T.filter(function (t) { return t.k === 'forage'; })[0].c;
  var r = E.putToWork(s, who.id);
  ok(r.ok && (r.job === dock.id || r.job === farm.id), 'put to work at an open job');
  eq(E.tasks(s).filter(function (t) { return t.c.id === who.id; })[0].k, 'work');
  eq(E.putToWork(s, s.c.filter(function (c) { return !E.isAdult(c, s.d); })[0].id).err, 'child');
  var n = E.putAllToWork(s);
  eq(n, 3, 'three more fill the open jobs');
  eq(E.openSlots(s).length, 0, 'no open jobs left');
  ok(E.idlers(s).length === 0, 'foragers are not idle when nothing is open');
  eq(E.putToWork(s, s.c.filter(function (c) { return c.job === 'forager' && E.isAdult(c, s.d); })[0].id).err, 'none', 'nothing open');
  // a builder with nothing to build is idle; a worker at an unbuilt place waits
  var b = s.c.filter(function (c) { return c.job === 'forager' && E.isAdult(c, s.d); })[0];
  b.job = 'builder';
  var tb = E.tasks(s).filter(function (t) { return t.c === b; })[0];
  eq(tb.k, 'idle'); eq(tb.why, 'nosite'); ok(tb.idle);
  s.r.wood = 500; var p = spot(s, 'lumber'); var lid = E.place(s, 'lumber', p[0], p[1]).id;
  var tb2 = E.tasks(s).filter(function (t) { return t.c === b; })[0];
  eq(tb2.k, 'build', 'now building'); eq(tb2.b.id, lid);
  var x = s.c.filter(function (c) { return c.job === dock.id; })[0];
  x.job = lid;
  var tw = E.tasks(s).filter(function (t) { return t.c === x; })[0];
  eq(tw.k, 'wait', 'waiting for the lumber camp'); ok(tw.idle);
  // sick
  x.sick = 2;
  eq(E.tasks(s).filter(function (t) { return t.c === x; })[0].k, 'sick');
  // auto mode: put to work keeps them there
  var a = quiet(904); noEvents(a); build(a, 'dock');
  E.setPri(a, 'fisher', 0);
  var fo = a.c.filter(function (c) { return E.canWork(c, a.d) && c.job === 'forager'; })[0];
  ok(fo, 'a forager while fishing is off');
  ok(E.idlers(a).some(function (t) { return t.c === fo; }), 'flagged idle: the dock has room');
  var ra = E.putToWork(a, fo.id);
  ok(ra.ok, 'put to work'); eq(fo.lock, 1, 'kept there by auto-assign');
  E.autoAssign(a, 1);
  ok(typeof fo.job === 'number', 'still at the dock after a new day');
  // only building sites short of hands: foragers aren't idle (builders come from auto-assign)
  var q = quiet(915); noEvents(q);
  E.setAuto(q, false);
  q.c.forEach(function (c) { c.job = 'forager'; c.lock = 0; });
  q.r.wood = q.r.stone = 500;
  var sp = spot(q, 'house'); ok(E.place(q, 'house', sp[0], sp[1]).ok, 'a house site');
  ok(E.openSlots(q).length > 0 && E.openSlots(q).every(function (x) { return x.type === 'builder'; }), 'only builder slots open');
  eq(E.idlers(q).length, 0, 'foragers are not flagged idle');
  ok(E.tasks(q).some(function (t) { return t.k === 'forage' && !t.idle; }), 'they forage');
});

test('work view: the ledger matches the rates; a next step to start with', function () {
  [905, 906, 907].forEach(function (seed) {
    var s = quiet(seed); noEvents(s);
    ['dock', 'farm', 'lumber', 'quarry', 'workshop', 'tavern', 'house'].forEach(function (t) { build(s, t); });
    s.r.tools = 5;
    [0.5, 12.5, 22.5, 33.5].forEach(function (d) {
      s.d = d;
      var L = E.ledger(s), o = E.econ(s, s.d);
      near(L.food.net, o.food + o.harv - o.foodC - o.spoil, 1e-9, 'food ledger');
      near(L.wood.net, o.wood - o.woodC, 1e-9, 'wood ledger');
      near(L.stone.net, o.stone - o.stoneC, 1e-9, 'stone ledger');
      near(L.tools.net, o.smith - o.toolsC, 1e-9, 'tools ledger');
      near(L.coin.net, o.coin, 1e-9, 'coin ledger');
      ok(L.food.out.some(function (x) { return x[0] === 'Meals'; }), 'meals listed');
    });
  });
  var n = E.newSave(908, 0);
  var st = E.nextStep(n);
  eq(st.t, 'dock', 'start with food'); ok(st.ok, 'affordable'); ok(st.why.length > 3);
  n.r.wood = 500; n.r.stone = 500;
  var p = spot(n, 'dock'); E.place(n, 'dock', p[0], p[1]);
  eq(E.nextStep(n).t, 'house', 'then a roof');
  while (E.nextStep(n).t === 'house') { var q = spot(n, 'house'); ok(E.place(n, 'house', q[0], q[1]).ok); }
  eq(E.nextStep(n).t, 'lumber', 'planned houses count as beds');
  n.over = 5; eq(E.nextStep(n), null, 'nothing once it has fallen');
  // following the suggestions always finds somewhere to put them, and they move on
  [911, 912, 913, 914].forEach(function (seed) {
    var g = E.newSave(seed, 0), seen = {};
    g.d = 20.5;
    for (var k = 0; k < 14; k++) {
      var nx = E.nextStep(g);
      if (!nx) break;
      g.r.wood = g.r.stone = 900; g.r.tools = 50;
      var at = spot(g, nx.t);
      if (!at) {     // spot() only looks near the fire; the suggestion must still fit somewhere
        var occ = E.occMap(g), any = false;
        for (var i = 0; i < E.W * E.H && !any; i++) { var w = E.canPlace(g, nx.t, i % E.W, Math.floor(i / E.W), occ); any = !w; }
        ok(any, seed + ': ' + nx.t + ' fits somewhere');
        break;
      }
      ok(E.place(g, nx.t, at[0], at[1]).ok, seed + ': placed the suggested ' + nx.t);
      seen[nx.t] = (seen[nx.t] || 0) + 1;
    }
    ok(Object.keys(seen).length >= 5, seed + ': suggestions cover the basics (' + Object.keys(seen).join(' ') + ')');
    ok(Object.keys(seen).every(function (t) { return t === 'house' || t === 'farm' || seen[t] === 1; }), seed + ': no repeats but houses and farms');
  });
  // every event choice says what it does
  Object.keys(E.EVENTS).forEach(function (k) { E.EVENTS[k].choices.forEach(function (c) { ok(c.hint && c.hint.length > 3, k + '/' + c.id + ' has a hint'); }); });
});

test('a sensible player survives the first year on any map', function () {
  function bot(s) {
    var n = function (t) { return E.countB(s, t); }, pop = s.c.length, D = Math.floor(s.d);
    function go(t) { var p = spot(s, t); if (p) E.place(s, t, p[0], p[1]); }
    if (E.sitesOf(s) > 2) return;
    if (!n('dock')) return go('dock');
    if (!n('farm')) return go('farm');
    if (!n('lumber')) return go('lumber');
    if (E.housing(s) + (n('house') - E.countB(s, 'house', true)) * 4 < pop + 2) { if (s.r.wood >= 20) go('house'); return; }
    if (n('farm') < 2) return go('farm');
    if (n('dock') < Math.ceil(pop / 8)) return go('dock');
    if (!n('quarry')) return go('quarry');
    if (!n('granary') && D > 12) return go('granary');
    if (!n('well')) return go('well');
    if (!n('tower') && D > 20) return go('tower');
  }
  for (var seed = 1; seed <= 10; seed++) {
    var s = E.newSave(seed * 31, 0);
    for (var d = 0; d < 45; d++) {
      bot(s);
      s.pend.slice().forEach(function (e) { E.answer(s, e.id, E.EVENTS[e.k].def(s)); });
      E.advance(s, 1, E.COARSE_STEP);
    }
    ok(!s.over && s.c.length >= 5, 'seed ' + seed * 31 + ' alive with ' + s.c.length);
    eq(s.st.winters, 1);
    ok(s.goals.winter1 != null);
  }
});

console.log('colony: ' + (process.exitCode ? 'FAILED' : 'ok') + ' — ' + checks + ' checks in ' + passed + ' tests');
