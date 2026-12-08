/* Colony — an ASCII settlement sim that keeps going while you're away, for Cade.txt.
 * A seeded map (meadow, forest, rocky outcrops, water, hills) with a campfire,
 * a handful of colonists and some supplies. Place buildings (houses, farms,
 * a fishing dock, woodcutters, quarries, storehouse, granary, workshop, well,
 * market, school, tavern, infirmary, walls and watchtowers); each has a cost,
 * build work for your builders and adjacency bonuses. Colonists have original
 * generated names, traits, health, age (a year every 3 days), and need food,
 * warmth and a roof; morale follows how well they live. Children are born when
 * there is room and spirits are high; people fall ill, grow old and die.
 * Seasons turn every 10 days: farms are sown in spring, grow through summer and
 * are harvested in autumn; winter eats firewood and stores. Daily weather,
 * droughts and storms. Caravans come by with offers and rare goods; bandits
 * raid (walls, towers, guards and the militia fight in three readable rounds);
 * events ask you to choose (and pick a sensible default if you don't). A small
 * tech tree, milestones and a chronicle of everything that happened.
 * Time: 1x is a day a minute while the panel is open; while you're away the
 * colony carries on at a quiet day an hour, capped at 3 days, in coarse steps
 * (the same engine; a test checks coarse and fine steps agree). Pause stops it.
 * The pure engine (top half) has no DOM and is unit-checked in node
 * (colony.test.js). The UI draws the map on a canvas of monospace glyphs; the
 * lists live in a bottom sheet. One versioned save in Cade.store (cade-colony-*);
 * the map is rebuilt from its seed. Offline module, no assets. */
(function () {
  'use strict';

  // ================= engine (pure: no DOM — unit-checked in node) =================
  var VERSION = 2;
  var W = 36, H = 24;
  var SEASON_LEN = 10, YEAR_LEN = 40;
  var AGE_DAYS = 3, ADULT = 14, ELDER = 60;        // a colonist ages a year every AGE_DAYS days
  var LIVE_MS = { 1: 60000, 2: 30000, 4: 15000 };  // real ms per game day at each speed
  var AWAY_MS = 3600000, MAX_AWAY = 3;              // away: a day per real hour, at most 3 days
  var LIVE_STEP = 0.05, COARSE_STEP = 0.25;         // simulation step (days)
  var REACH = 4, MAX_LOG = 160, MAX_POP = 60;

  var T_MEADOW = 0, T_FOREST = 1, T_STONE = 2, T_WATER = 3, T_HILLS = 4;
  var TERRAIN = [
    { id: 'meadow', name: 'Meadow', land: true, info: 'Open grassland. Farms need it.' },
    { id: 'forest', name: 'Forest', land: true, info: 'Woodcutters work best beside it. Building here clears it (+5 wood).' },
    { id: 'stone', name: 'Rocky outcrop', land: false, info: 'Too rough to build on. A quarry beside it cuts stone.' },
    { id: 'water', name: 'Water', land: false, info: 'Fishing docks go on the shore; farms beside water do better.' },
    { id: 'hills', name: 'Hills', land: true, info: 'Good lookout: a watchtower here is 50% stronger.' }
  ];
  var SEASONS = [
    { id: 'spring', name: 'Spring' }, { id: 'summer', name: 'Summer' },
    { id: 'autumn', name: 'Autumn' }, { id: 'winter', name: 'Winter' }
  ];
  var WX = {
    clear: { id: 'clear', name: 'Clear', ch: 'o', farm: 1, fish: 1, out: 1, fire: 1 },
    rain: { id: 'rain', name: 'Rain', ch: '/', farm: 1.25, fish: 1, out: 0.9, fire: 1 },
    storm: { id: 'storm', name: 'Storm', ch: 'Z', farm: 0.85, fish: 0.3, out: 0.7, fire: 1.3 },
    fog: { id: 'fog', name: 'Fog', ch: '=', farm: 1, fish: 0.8, out: 0.95, fire: 1 },
    heat: { id: 'heat', name: 'Heat', ch: '!', farm: 0.75, fish: 0.9, out: 0.85, fire: 1 },
    snow: { id: 'snow', name: 'Snow', ch: '*', farm: 1, fish: 0.8, out: 0.85, fire: 1.25 }
  };
  var WX_TABLE = [
    [['clear', 0.5], ['rain', 0.33], ['fog', 0.1], ['storm', 0.07]],
    [['clear', 0.55], ['heat', 0.2], ['rain', 0.15], ['storm', 0.1]],
    [['clear', 0.4], ['rain', 0.3], ['fog', 0.2], ['storm', 0.1]],
    [['snow', 0.45], ['clear', 0.3], ['fog', 0.1], ['storm', 0.15]]
  ];

  var RES = ['food', 'wood', 'stone', 'tools', 'med', 'coin'];
  var RES_NAME = { food: 'Food', wood: 'Wood', stone: 'Stone', tools: 'Tools', med: 'Medicine', coin: 'Coin' };
  var BASE_CAP = { food: 150, wood: 100, stone: 60, tools: 20, med: 10 };

  // Buildings. cost: paid when placed; work: builder-days; job/slots: who works there;
  // place: 'land' | 'meadow' | 'shore' (next to water) | 'rock' (next to a rocky outcrop).
  var BUILDINGS = [
    { id: 'campfire', name: 'Campfire', ch: '*', col: 'orange', cat: 'home', cost: {}, work: 0, place: 'none', max: 1,
      info: 'The heart of the colony: a warm meal, a stockpile and somewhere to gather.' },
    { id: 'house', name: 'House', ch: 'H', col: 'teal', cat: 'home', cost: { wood: 20 }, work: 3, place: 'land',
      info: 'A roof for 4. Each neighboring house saves 10% firewood.' },
    { id: 'farm', name: 'Farm', ch: '=', col: 'green', cat: 'food', cost: { wood: 12 }, work: 2, job: 'farmer', slots: 2, place: 'meadow',
      info: 'Sown in spring, grows through summer (with greens to eat), harvested in autumn. +20% beside water or a well.' },
    { id: 'dock', name: 'Fishing dock', ch: 'D', col: 'blue', cat: 'food', cost: { wood: 15 }, work: 2, job: 'fisher', slots: 2, place: 'shore',
      info: 'Fish all year (less in winter). +10% for each water tile around it.' },
    { id: 'granary', name: 'Granary', ch: 'G', col: 'amber', cat: 'food', cost: { wood: 25, stone: 15 }, work: 4, place: 'land',
      info: 'Holds 250 more food and halves spoilage.' },
    { id: 'lumber', name: 'Woodcutter', ch: 'L', col: 'orange', cat: 'industry', cost: { wood: 8, stone: 2 }, work: 2, job: 'woodcutter', slots: 2, place: 'land',
      info: 'Fells trees. +12% for each forest tile around it; slow with none.' },
    { id: 'quarry', name: 'Quarry', ch: 'Q', col: 'neutral', cat: 'industry', cost: { wood: 15 }, work: 3, job: 'quarrier', slots: 2, place: 'rock',
      info: 'Must touch a rocky outcrop. +15% for each rock around it.' },
    { id: 'store', name: 'Storehouse', ch: 'S', col: 'amber', cat: 'industry', cost: { wood: 25, stone: 10 }, work: 4, place: 'land',
      info: 'Holds 120 more wood and stone, 30 tools and 20 medicine.' },
    { id: 'workshop', name: 'Workshop', ch: 'W', col: 'orange', cat: 'industry', cost: { wood: 30, stone: 15 }, work: 4, job: 'smith', slots: 2, place: 'land',
      info: 'Makes a tool from 2 wood and 1 stone. Tools make everyone work faster.' },
    { id: 'well', name: 'Well', ch: 'O', col: 'blue', cat: 'civic', cost: { wood: 4, stone: 12 }, work: 2, place: 'land', max: 4,
      info: 'Clean water: less illness and better spirits. Waters the farms beside it.' },
    { id: 'market', name: 'Market', ch: 'M', col: 'purple', cat: 'civic', cost: { wood: 30, stone: 20 }, work: 5, job: 'trader', slots: 1, place: 'land', max: 1,
      info: 'Trade any day at local prices; caravans pay 10% more. The trader earns coin.' },
    { id: 'school', name: 'School', ch: 'E', col: 'purple', cat: 'civic', cost: { wood: 35, stone: 25, tools: 5 }, work: 6, job: 'scholar', slots: 2, place: 'land', max: 2,
      info: 'Scholars research new technology.' },
    { id: 'tavern', name: 'Tavern', ch: 'V', col: 'pink', cat: 'civic', cost: { wood: 30, stone: 10 }, work: 4, job: 'barkeep', slots: 1, place: 'land', max: 1,
      info: 'A staffed tavern lifts morale (+10) for a little food.' },
    { id: 'infirmary', name: 'Infirmary', ch: '+', col: 'pink', cat: 'civic', cost: { wood: 20, stone: 15 }, work: 4, job: 'healer', slots: 1, place: 'land', max: 2, tech: 'medicine',
      info: 'The healer turns herbs into medicine and nurses the sick back faster.' },
    { id: 'wall', name: 'Wall', ch: '#', col: 'neutral', cat: 'defense', cost: { wood: 1, stone: 3 }, work: 0.5, place: 'land',
      info: 'Each segment blunts a raid. Masonry and Defenses make walls stronger.' },
    { id: 'tower', name: 'Watchtower', ch: 'I', col: 'neutral', cat: 'defense', cost: { wood: 20, stone: 15 }, work: 4, job: 'guard', slots: 2, place: 'land', max: 4,
      info: 'Archers and guards; spots raiders a day early. 50% stronger on hills.' }
  ];
  var DEF = {};
  BUILDINGS.forEach(function (b, i) { b.idx = i; DEF[b.id] = b; });
  var CATS = [
    { id: 'home', name: 'Homes' }, { id: 'food', name: 'Food' }, { id: 'industry', name: 'Industry' },
    { id: 'civic', name: 'Civic' }, { id: 'defense', name: 'Defense' }
  ];

  var JOBS = {
    farmer: { name: 'Farmer', bld: 'farm' }, fisher: { name: 'Fisher', bld: 'dock' },
    woodcutter: { name: 'Woodcutter', bld: 'lumber' }, quarrier: { name: 'Quarrier', bld: 'quarry' },
    builder: { name: 'Builder', bld: null }, smith: { name: 'Toolmaker', bld: 'workshop' },
    scholar: { name: 'Scholar', bld: 'school' }, healer: { name: 'Healer', bld: 'infirmary' },
    trader: { name: 'Trader', bld: 'market' }, barkeep: { name: 'Barkeep', bld: 'tavern' },
    guard: { name: 'Guard', bld: 'tower' }, forager: { name: 'Forager', bld: null }
  };
  var JOB_ORDER = ['farmer', 'fisher', 'woodcutter', 'quarrier', 'builder', 'smith', 'scholar', 'healer', 'trader', 'barkeep', 'guard', 'forager'];
  var DEFAULT_PRI = { farmer: 2, fisher: 2, woodcutter: 2, quarrier: 1, builder: 3, smith: 1, scholar: 1, healer: 2, trader: 1, barkeep: 1, guard: 1 };

  var TRAITS = {
    hardy: { name: 'Hardy', good: 1, ill: 0.5, cold: 0.5, info: 'Rarely ill and shrugs off the cold.' },
    frail: { name: 'Frail', good: -1, ill: 1.7, info: 'Catches every fever going.' },
    strong: { name: 'Strong', good: 1, job: { woodcutter: 1.25, quarrier: 1.25, builder: 1.2 }, fight: 1.2, info: 'Faster at felling, quarrying and building.' },
    nimble: { name: 'Nimble', good: 1, job: { fisher: 1.25, forager: 1.25 }, info: 'A quick hand with nets and baskets.' },
    clever: { name: 'Clever', good: 1, job: { scholar: 1.5, smith: 1.2, healer: 1.25, trader: 1.2 }, info: 'Learns fast; good with tools and remedies.' },
    green: { name: 'Green thumb', good: 1, job: { farmer: 1.3 }, info: 'Crops grow better in their care.' },
    cheerful: { name: 'Cheerful', good: 1, mood: 1, info: 'Lifts everyone’s spirits.' },
    gloomy: { name: 'Gloomy', good: -1, mood: -1, info: 'Brings the mood down.' },
    brave: { name: 'Brave', good: 1, fight: 1.5, info: 'Stands firm when bandits come.' },
    timid: { name: 'Timid', good: -1, fight: 0.5, info: 'Not much use in a fight.' },
    diligent: { name: 'Diligent', good: 1, work: 1.15, info: 'Works harder at everything.' },
    lazy: { name: 'Lazy', good: -1, work: 0.85, info: 'Takes long breaks.' },
    eater: { name: 'Big eater', good: -1, eat: 1.3, info: 'Eats a third more.' },
    longlived: { name: 'Long-lived', good: 1, old: 12, info: 'Ages slowly; works and lives longer.' }
  };
  var TRAIT_IDS = Object.keys(TRAITS);

  var TECHS = [
    { id: 'tools', name: 'Better tools', cost: 20, req: [], info: 'Tools give +40% work instead of +20%; the workshop makes 50% more.' },
    { id: 'nets', name: 'Fishing nets', cost: 15, req: [], info: 'Docks catch 30% more fish.' },
    { id: 'rotation', name: 'Crop rotation', cost: 25, req: [], info: 'Farms grow 25% faster and hold a bigger crop.' },
    { id: 'preserve', name: 'Preservation', cost: 25, req: ['rotation'], info: 'Food spoils half as fast; granaries hold 100 more.' },
    { id: 'masonry', name: 'Masonry', cost: 30, req: [], info: 'Buildings need 25% less stone; houses hold 5 and need less firewood; walls +50%.' },
    { id: 'medicine', name: 'Medicine', cost: 30, req: [], info: 'Unlocks the infirmary; 25% less illness.' },
    { id: 'defenses', name: 'Defenses', cost: 35, req: ['masonry'], info: 'Walls, towers and guards +50%; raiders are always spotted a day early.' },
    { id: 'trade', name: 'Trade routes', cost: 30, req: [], info: 'Caravans come more often and pay 10% more.' }
  ];
  var TECH = {};
  TECHS.forEach(function (t) { TECH[t.id] = t; });

  // Trade goods: prices are per lot.
  var GOODS = [
    { id: 'food', name: 'Food', lot: 10, base: 1.0 },
    { id: 'wood', name: 'Wood', lot: 10, base: 1.2 },
    { id: 'stone', name: 'Stone', lot: 5, base: 1.8 },
    { id: 'tools', name: 'Tools', lot: 1, base: 6 },
    { id: 'med', name: 'Medicine', lot: 1, base: 5 }
  ];
  var GOOD = {};
  GOODS.forEach(function (g) { GOOD[g.id] = g; });
  var CARAVANS = [
    { name: 'Salt-road traders', want: ['food', 'tools'], have: ['stone', 'med'] },
    { name: 'River barge folk', want: ['wood', 'stone'], have: ['food', 'tools'] },
    { name: 'Hill peddlers', want: ['food', 'med'], have: ['stone', 'wood'] },
    { name: 'Lowland drovers', want: ['wood', 'tools'], have: ['food', 'med'] },
    { name: 'Tinkers’ wagon', want: ['stone', 'wood'], have: ['tools', 'med'] }
  ];
  var RARES = [
    { id: 'settler', name: 'A seasoned settler', info: 'An experienced adult joins the colony.', price: 45 },
    { id: 'medbox', name: 'Chest of remedies', info: '+6 medicine.', price: 24 },
    { id: 'ironware', name: 'Crate of ironware', info: '+8 tools.', price: 36 },
    { id: 'books', name: 'Scholar’s books', info: '+15 research.', price: 35 },
    { id: 'seedgrain', name: 'Hardy seed grain', info: 'Farms grow 20% faster for the rest of the year.', price: 22 },
    { id: 'charter', name: 'Trade charter', info: 'Caravans pay 10% more from now on.', price: 60 }
  ];
  var RARE = {};
  RARES.forEach(function (r) { RARE[r.id] = r; });

  var FORAGE = [1.1, 1.2, 1.4, 0.35];
  var SPOIL = [0.008, 0.015, 0.01, 0.004];
  var FIREWOOD = [0.15, 0, 0.3, 0.9];
  var ILL = [1, 0.8, 1.3, 2.2];

  // ---- hashing / seeded randomness ----
  function hash2(a, b) {
    var h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x632BE5AB, 0xC2B2AE35);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
    return h >>> 0;
  }
  function rngOf(a, b, c) {
    var x = hash2(hash2(a | 0, b | 0), c | 0) || 1;
    return function () {
      x = (x + 0x6D2B79F5) | 0;
      var t = Math.imul(x ^ (x >>> 15), 1 | x);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(r, arr) { return arr[Math.min(arr.length - 1, Math.floor(r() * arr.length))]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d, lo, hi) { v = +v; if (!isFinite(v)) return d; return clamp(v, lo, hi); }
  function int(v, d, lo, hi) { return Math.floor(num(v, d, lo, hi)); }
  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  function r2(v) { return Math.round(v * 100) / 100; }

  // ---- calendar ----
  function seasonOf(d) { var k = Math.floor(Math.floor(d) / SEASON_LEN) % 4; return k < 0 ? k + 4 : k; }
  function yearOf(d) { return Math.floor(Math.max(0, Math.floor(d)) / YEAR_LEN) + 1; }
  function dayOfSeason(d) { var k = Math.floor(d) % SEASON_LEN; return (k < 0 ? k + SEASON_LEN : k) + 1; }
  function dateText(d) { return 'Y' + yearOf(d) + ' ' + SEASONS[seasonOf(d)].name + ' ' + dayOfSeason(d); }
  function weatherOf(s, D) {
    if (s._wx) return s._wx;                          // tests pin the weather
    D = Math.floor(D);
    var se = seasonOf(D), r = rngOf(s.seed, D, 0x77)(), tab = WX_TABLE[se], id = tab[tab.length - 1][0];
    for (var i = 0; i < tab.length; i++) { if (r < tab[i][1]) { id = tab[i][0]; break; } r -= tab[i][1]; }
    if (s.mods.drought > D && (id === 'rain' || id === 'storm')) id = se === 1 ? 'heat' : 'clear';
    return id;
  }

  // ---- the map (rebuilt from the seed, never saved) ----
  var MAPS = {};
  function genMap(seed) {
    seed = seed >>> 0;
    if (MAPS[seed]) return MAPS[seed];
    var r = rngOf(seed, 0x6D61, 0x70);
    function lattice(step) {
      var gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2, g = [];
      for (var i = 0; i < gw * gh; i++) g.push(r());
      return function (x, y) {
        var fx = x / step, fy = y / step, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        var a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
      };
    }
    var e1 = lattice(7), e2 = lattice(3.2), m1 = lattice(6), m2 = lattice(2.6);
    var N = W * H, el = new Array(N), mo = new Array(N), t = new Array(N), x, y, i;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = y * W + x;
      el[i] = 0.68 * e1(x, y) + 0.32 * e2(x, y);
      mo[i] = 0.7 * m1(x, y) + 0.3 * m2(x, y);
    }
    // rank-based thresholds: steady shares of each terrain whatever the noise did
    function rankAt(arr, q) { var c = arr.slice().sort(function (a, b) { return a - b; }); return c[Math.min(c.length - 1, Math.floor(q * c.length))]; }
    var wLo = rankAt(el, 0.1), sHi = rankAt(el, 0.93), hHi = rankAt(el, 0.82), fHi = rankAt(mo, 0.66);
    for (i = 0; i < N; i++) t[i] = el[i] < wLo ? T_WATER : el[i] > sHi ? T_STONE : el[i] > hHi ? T_HILLS : mo[i] > fHi ? T_FOREST : T_MEADOW;
    // a river most of the time, wandering from one edge to the other
    if (r() < 0.75) {
      var vert = r() < 0.5, len = vert ? H : W, pos = Math.floor((vert ? W : H) * (0.2 + r() * 0.6)), lim = vert ? W : H;
      for (var k = 0; k < len; k++) {
        var cx = vert ? pos : k, cy = vert ? k : pos;
        t[cy * W + cx] = T_WATER;
        if (r() < 0.25) { var wx2 = vert ? Math.min(lim - 1, pos + 1) : k, wy2 = vert ? k : Math.min(lim - 1, pos + 1); t[wy2 * W + wx2] = T_WATER; }
        var rr = r();
        if (rr < 0.28) pos = Math.max(1, pos - 1); else if (rr > 0.72) pos = Math.min(lim - 2, pos + 1);
      }
    }
    function tAt(x2, y2) { return x2 < 0 || y2 < 0 || x2 >= W || y2 >= H ? -1 : t[y2 * W + x2]; }
    function within(x2, y2, rad, type) { return nearest(x2, y2, rad, type) <= rad; }
    function nearest(x2, y2, rad, type) {       // Chebyshev distance to the closest tile of a type (rad + 1 if none)
      for (var k2 = 1; k2 <= rad; k2++) for (var yy = y2 - k2; yy <= y2 + k2; yy++) for (var xx = x2 - k2; xx <= x2 + k2; xx++) {
        if ((Math.abs(xx - x2) === k2 || Math.abs(yy - y2) === k2) && tAt(xx, yy) === type) return k2;
      }
      return rad + 1;
    }
    // the start: an open meadow near the middle with water, wood and stone close by
    var best = -1, bs = -1e9, cx0 = (W - 1) / 2, cy0 = (H - 1) / 2;
    for (y = 5; y < H - 5; y++) for (x = 7; x < W - 7; x++) {
      if (t[y * W + x] !== T_MEADOW) continue;
      var sc = -Math.abs(x - cx0) * 0.5 - Math.abs(y - cy0) * 0.7;
      sc += (9 - nearest(x, y, 8, T_WATER)) * 1.2 + (9 - nearest(x, y, 8, T_FOREST)) + (9 - nearest(x, y, 8, T_STONE));
      for (var yy = y - 2; yy <= y + 2; yy++) for (var xx = x - 2; xx <= x + 2; xx++) if (tAt(xx, yy) === T_MEADOW) sc += 0.3;
      if (sc > bs) { bs = sc; best = y * W + x; }
    }
    var sx = best >= 0 ? best % W : Math.round(cx0), sy = best >= 0 ? Math.floor(best / W) : Math.round(cy0);
    // make sure each resource is close: drop a small patch where one is missing
    function patch(type, rad, size) {
      if (within(sx, sy, rad, type)) return;
      var ang = r() * Math.PI * 2, dist = 3 + Math.floor(r() * 2);
      var px = clamp(Math.round(sx + Math.cos(ang) * dist), 1, W - 2), py = clamp(Math.round(sy + Math.sin(ang) * dist * 0.7), 1, H - 2);
      for (var q = 0; q < size; q++) {
        if (Math.abs(px - sx) > 1 || Math.abs(py - sy) > 1) t[py * W + px] = type;
        var d2 = Math.floor(r() * 4);
        px = clamp(px + (d2 === 0 ? 1 : d2 === 1 ? -1 : 0), 1, W - 2); py = clamp(py + (d2 === 2 ? 1 : d2 === 3 ? -1 : 0), 1, H - 2);
      }
    }
    for (y = sy - 1; y <= sy + 1; y++) for (x = sx - 1; x <= sx + 1; x++) t[y * W + x] = T_MEADOW;
    patch(T_WATER, 4, 7); patch(T_FOREST, 4, 9); patch(T_STONE, 5, 4);
    var M = { seed: seed, w: W, h: H, t: t, sx: sx, sy: sy };
    MAPS[seed] = M;
    return M;
  }
  function mapOf(s) { return genMap(s.seed); }
  function terrainAt(M, x, y) { return x < 0 || y < 0 || x >= M.w || y >= M.h ? -1 : M.t[y * M.w + x]; }
  function countAround(M, x, y, type, eight) {
    var n = 0;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (!eight && dx && dy) continue;
      if (terrainAt(M, x + dx, y + dy) === type) n++;
    }
    return n;
  }

  // ---- names (original, from syllables) ----
  var NAME_A = ['Al', 'Ber', 'Cal', 'Da', 'Ed', 'Fen', 'Ga', 'Hal', 'Isa', 'Jo', 'Ka', 'Le', 'Ma', 'Ne', 'Or', 'Pe', 'Ri', 'Sa', 'Ta', 'Ul',
    'Ve', 'Wil', 'Ya', 'Ze', 'Bri', 'Cor', 'Dru', 'Ela', 'Fio', 'Gwe', 'Ho', 'Ive', 'Kes', 'Lio', 'Mor', 'Nia', 'Os', 'Pim', 'Quin', 'Ros',
    'Sil', 'Tam', 'Ura', 'Vin', 'Wren', 'Ash', 'Bel', 'Cae', 'Dov', 'Emm'];
  var NAME_B = ['na', 'ric', 'len', 'wyn', 'ra', 'den', 'ma', 'lo', 'sa', 'rin', 'ta', 'vel', 'bel', 'dor', 'ny', 'la', 'mon', 'ris', 'sha',
    'ette', 'ver', 'ko', 'mir', 'deth', 'lia', 'ton', 'fry', 'wick', 'ise', 'an'];
  var PLACE_A = ['Ash', 'Bram', 'Cold', 'Elder', 'Fern', 'Glen', 'Hazel', 'Iron', 'Mill', 'Oak', 'Red', 'Stone', 'Thorn', 'Wil', 'Wynd', 'Brook', 'Fox', 'Larch'];
  var PLACE_B = ['ford', 'mere', 'wick', 'stead', 'holm', 'field', 'hollow', 'vale', 'reach', 'haven', 'well', 'combe'];
  function makeName(r, taken) {
    var n = '';
    for (var k = 0; k < 12; k++) {
      var a = pick(r, NAME_A), b = pick(r, NAME_B);
      if (/[aeiou]$/i.test(a) && /^[aeiou]/.test(b)) b = b.slice(1) || b;
      n = a + b;
      if (!taken || !taken[n]) return n;
    }
    var i = 2;
    while (taken[n + ' ' + roman(i)]) i++;
    return n + ' ' + roman(i);
  }
  function roman(i) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][i] || String(i); }
  function placeName(seed) { var r = rngOf(seed, 0x504C, 1); return pick(r, PLACE_A) + pick(r, PLACE_B); }
  function takenNames(s) { var o = {}; s.c.forEach(function (c) { o[c.n] = 1; }); return o; }

  // ---- colonists ----
  function newColonist(s, r, D, age) {
    var tr = [pick(r, TRAIT_IDS)];
    if (r() < 0.3) {
      var t2 = pick(r, TRAIT_IDS);
      if (t2 !== tr[0] && !clash(tr[0], t2)) tr.push(t2);
    }
    var c = { id: s.ncid++, n: makeName(r, takenNames(s)), b: r2(D - age * AGE_DAYS), tr: tr, hp: 100, sick: 0, job: 'forager', lock: 0 };
    return c;
  }
  function clash(a, b) {
    var pairs = [['hardy', 'frail'], ['cheerful', 'gloomy'], ['brave', 'timid'], ['diligent', 'lazy']];
    for (var i = 0; i < pairs.length; i++) if ((pairs[i][0] === a && pairs[i][1] === b) || (pairs[i][0] === b && pairs[i][1] === a)) return true;
    return false;
  }
  function ageOf(c, d) { return (d - c.b) / AGE_DAYS; }
  function traitFx(c) {
    var f = { ill: 1, cold: 1, work: 1, job: {}, fight: 1, mood: 0, eat: 1, old: 0 };
    for (var i = 0; i < c.tr.length; i++) {
      var t = TRAITS[c.tr[i]];
      if (!t) continue;
      if (t.ill) f.ill *= t.ill;
      if (t.cold) f.cold *= t.cold;
      if (t.work) f.work *= t.work;
      if (t.fight) f.fight *= t.fight;
      if (t.mood) f.mood += t.mood;
      if (t.eat) f.eat *= t.eat;
      if (t.old) f.old += t.old;
      if (t.job) for (var k in t.job) f.job[k] = (f.job[k] || 1) * t.job[k];
    }
    return f;
  }
  function isAdult(c, d) { return ageOf(c, d) >= ADULT; }
  function canWork(c, d) { return isAdult(c, d) && !(c.sick > 0) && c.hp > 0; }

  // ---- the save ----
  function newSave(seed, nowMs) {
    seed = (seed >>> 0) || 1;
    var M = genMap(seed), r = rngOf(seed, 0x5EED, 0);
    var s = {
      v: VERSION, seed: seed, name: placeName(seed), t0: nowMs || 0, rt: nowMs || 0, d: 0, paused: false, spd: 1,
      r: { food: 60, wood: 55, stone: 15, tools: 8, med: 2, coin: 25 },
      b: [], nid: 1, c: [], ncid: 1,
      auto: true, pri: copy(DEFAULT_PRI),
      tech: { cur: null, pts: 0, done: {} },
      mor: 60, grief: 0, acc: { hunger: 0, cold: 0, treat: 0 },
      mods: { quar: 0, wolves: 0, fest: 0, fish: 0, drought: 0, seedY: 0, rally: -1 },
      car: null, nCar: 5 + Math.floor(r() * 4), raid: null, nRaid: 34 + Math.floor(r() * 8),
      pend: [], nev: 1, charter: 0,
      goals: {}, st: { born: 0, died: 0, harvest: 0, caravans: 0, traded: 0, won: 0, lost: 0, winters: 0, built: 0, peak: 0, joined: 0 },
      log: [], over: 0
    };
    s.b.push({ id: s.nid++, t: 'campfire', x: M.sx, y: M.sy, done: 1, work: 0, want: 0, crop: 0, dmg: 0, rep: 0 });
    var ages = [24, 31, 19, 37, 28];
    for (var i = 0; i < ages.length; i++) s.c.push(newColonist(s, r, 0, ages[i] + Math.floor(r() * 4)));
    s.c.push(newColonist(s, r, 0, 7));
    s.st.peak = s.c.length;
    logMsg(s, 0, 'Six settlers light a campfire and name the place ' + s.name + '.', 'good');
    autoAssign(s, 0);
    return s;
  }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function logMsg(s, d, m, k) {
    s.log.push({ d: r2(d), m: m, k: k || 'info' });
    if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
  }

  // Older saves: v1 kept research as an array, priorities as `prio`, ages instead of
  // birth days and resources under `res`. Each step lifts a save one version.
  var MIGRATIONS = {
    1: function (o) {
      o = copy(o);
      if (o.res && !o.r) { o.r = o.res; delete o.res; }
      if (o.r && o.r.medicine != null && o.r.med == null) { o.r.med = o.r.medicine; delete o.r.medicine; }
      if (o.prio && !o.pri) { o.pri = o.prio; delete o.prio; }
      if (o.tech && Array.isArray(o.tech.done)) {
        var dn = {};
        o.tech.done.forEach(function (id) { dn[id] = +o.d || 0; });
        o.tech.done = dn;
      }
      if (Array.isArray(o.c)) o.c.forEach(function (c) {
        if (c && c.b == null && c.age != null) { c.b = r2((+o.d || 0) - (+c.age) * AGE_DAYS); delete c.age; }
      });
      o.v = 2;
      return o;
    }
  };
  function migrate(o) {
    var v = int(o.v, 1, 1, VERSION);
    while (v < VERSION && MIGRATIONS[v]) { o = MIGRATIONS[v](o); v = int(o.v, v + 1, 1, VERSION); }
    return o;
  }
  // Defensive load: anything odd falls back to a sane value. Returns null for non-saves.
  function normSave(o) {
    if (!o || typeof o !== 'object' || !isFinite(+o.seed) || !isFinite(+o.d)) return null;
    if (int(o.v, 1, 0, 1e6) > VERSION) return null;            // from a newer build: don't clobber it
    o = migrate(o);
    var seed = (+o.seed >>> 0) || 1, M = genMap(seed);
    var s = newSave(seed, 0);
    s.name = typeof o.name === 'string' && o.name ? o.name.slice(0, 40) : s.name;
    s.t0 = num(o.t0, 0, 0, 1e15); s.rt = num(o.rt, s.t0, 0, 1e15);
    s.d = num(o.d, 0, 0, 1e7); s.paused = !!o.paused; s.spd = LIVE_MS[o.spd] ? +o.spd : 1;
    var R = obj(o.r);
    RES.forEach(function (k) { s.r[k] = num(R[k], 0, 0, 1e9); });
    // buildings: known types inside the map, one per tile, a single campfire
    s.b = []; s.nid = 1;
    var seen = {}, fire = false, B = Array.isArray(o.b) ? o.b : [];
    for (var i = 0; i < B.length && s.b.length < 400; i++) {
      var q = obj(B[i]), d = DEF[q.t], x = int(q.x, -1, -1, W), y = int(q.y, -1, -1, H);
      if (!d || x < 0 || y < 0 || x >= W || y >= H || seen[y * W + x]) continue;
      if (d.id === 'campfire') { if (fire) continue; fire = true; }
      var id = int(q.id, 0, 0, 1e9);
      if (!id || s.b.some(function (b2) { return b2.id === id; })) id = 0;
      var b = { id: id, t: d.id, x: x, y: y, done: q.done ? 1 : 0, work: num(q.work, d.work, 0, 100), want: int(q.want, d.slots || 0, 0, d.slots || 0),
        crop: num(q.crop, 0, 0, 1e4), dmg: q.dmg ? 1 : 0, rep: num(q.rep, q.dmg ? 1 : 0, 0, 10) };
      if (b.done) b.work = 0;
      if (q.paid && typeof q.paid === 'object') { b.paid = {}; for (var pk in d.cost) b.paid[pk] = int(q.paid[pk], d.cost[pk], 0, 1e4); }
      if (!d.job) b.want = 0;
      seen[y * W + x] = 1;
      s.b.push(b);
    }
    s.b.forEach(function (b) { if (b.id) s.nid = Math.max(s.nid, b.id + 1); });
    s.b.forEach(function (b) { if (!b.id) b.id = s.nid++; });
    if (!fire) s.b.unshift({ id: s.nid++, t: 'campfire', x: M.sx, y: M.sy, done: 1, work: 0, want: 0, crop: 0, dmg: 0, rep: 0 });
    s.nid = Math.max(int(o.nid, 1, 1, 1e9), s.nid);
    var bid = {};
    s.b.forEach(function (b) { bid[b.id] = b; });
    // colonists
    s.c = []; s.ncid = 1;
    var C = Array.isArray(o.c) ? o.c : [], names = {};
    for (i = 0; i < C.length && s.c.length < MAX_POP; i++) {
      var p = obj(C[i]);
      if (typeof p.n !== 'string' || !p.n) continue;
      var c = { id: int(p.id, 0, 0, 1e9), n: p.n.slice(0, 24), b: num(p.b, s.d - 25 * AGE_DAYS, -1e6, s.d), tr: [], hp: num(p.hp, 100, 1, 100),
        sick: num(p.sick, 0, 0, 30), job: 'forager', lock: p.lock ? 1 : 0 };
      if (names[c.n]) continue;
      names[c.n] = 1;
      (Array.isArray(p.tr) ? p.tr : []).forEach(function (t) { if (TRAITS[t] && c.tr.indexOf(t) < 0 && c.tr.length < 2) c.tr.push(t); });
      if (!c.tr.length) c.tr.push('diligent');
      if (p.job === 'builder' || p.job === 'forager') c.job = p.job;
      else if (typeof p.job === 'number' && bid[p.job] && DEF[bid[p.job].t].job) c.job = p.job;
      s.c.push(c);
    }
    s.c.forEach(function (c) { if (c.id) s.ncid = Math.max(s.ncid, c.id + 1); });
    var cids = {};
    s.c.forEach(function (c) { if (!c.id || cids[c.id]) c.id = s.ncid++; cids[c.id] = 1; });
    s.ncid = Math.max(int(o.ncid, 1, 1, 1e9), s.ncid);
    s.auto = o.auto !== false;
    var P = obj(o.pri);
    Object.keys(DEFAULT_PRI).forEach(function (k) { s.pri[k] = int(P[k], DEFAULT_PRI[k], 0, 3); });
    var T = obj(o.tech), TD = obj(T.done);
    s.tech = { cur: TECH[T.cur] && !TD[T.cur] ? T.cur : null, pts: num(T.pts, 0, 0, 1e6), done: {} };
    TECHS.forEach(function (t) { if (TD[t.id] != null && TD[t.id] !== false) s.tech.done[t.id] = num(TD[t.id], 0, 0, 1e7); });
    s.mor = num(o.mor, 60, 0, 100); s.grief = num(o.grief, 0, 0, 100);
    var A = obj(o.acc);
    s.acc = { hunger: num(A.hunger, 0, 0, 10), cold: num(A.cold, 0, 0, 10), treat: num(A.treat, 0, 0, 10) };
    var MD = obj(o.mods);
    Object.keys(s.mods).forEach(function (k) { s.mods[k] = num(MD[k], s.mods[k], -1, 1e7); });
    s.car = normCaravan(o.car);
    s.nCar = num(o.nCar, s.d + 6, 0, 1e7);
    var RD = obj(o.raid);
    s.raid = o.raid && isFinite(+RD.at) ? { at: int(RD.at, 0, 0, 1e7), n: int(RD.n, 0, 0, 500), warned: RD.warned ? 1 : 0 } : null;
    s.nRaid = num(o.nRaid, s.d + 30, 0, 1e7);
    s.pend = [];
    (Array.isArray(o.pend) ? o.pend : []).slice(0, 4).forEach(function (e) {
      e = obj(e);
      if (!EVENTS[e.k] || !isFinite(+e.id)) return;
      s.pend.push({ id: int(e.id, 1, 1, 1e9), k: e.k, d: num(e.d, s.d, 0, 1e7), exp: num(e.exp, s.d + 2, 0, 1e7), data: obj(e.data) });
    });
    s.nev = Math.max(int(o.nev, 1, 1, 1e9), s.pend.reduce(function (m, e) { return Math.max(m, e.id + 1); }, 1));
    s.charter = o.charter ? 1 : 0;
    var G = obj(o.goals);
    s.goals = {};
    GOALS.forEach(function (g) { if (G[g.id] != null) s.goals[g.id] = num(G[g.id], 0, 0, 1e7); });
    var ST = obj(o.st);
    Object.keys(s.st).forEach(function (k) { s.st[k] = num(ST[k], 0, 0, 1e9); });
    s.log = [];
    (Array.isArray(o.log) ? o.log : []).slice(-MAX_LOG).forEach(function (e) {
      if (e && typeof e.m === 'string' && isFinite(+e.d)) s.log.push({ d: +e.d, m: e.m.slice(0, 240), k: typeof e.k === 'string' ? e.k.slice(0, 12) : 'info' });
    });
    s.over = num(o.over, 0, 0, 1e7);
    if (!s.c.length && !s.over) s.over = Math.max(1, s.d);
    s.v = VERSION;
    return s;
  }
  function normCaravan(o) {
    if (!o || typeof o !== 'object' || !isFinite(+o.arr)) return null;
    var k = int(o.k, 0, 0, CARAVANS.length - 1), st = obj(o.stock), rare = obj(o.rare);
    var c = { k: k, name: CARAVANS[k].name, arr: int(o.arr, 0, 0, 1e7), dep: int(o.dep, 0, 0, 1e7), stock: {}, purse: num(o.purse, 0, 0, 1e7), rare: null };
    GOODS.forEach(function (g) { c.stock[g.id] = int(st[g.id], 0, 0, 999); });
    if (RARE[rare.id]) c.rare = { id: rare.id, price: int(rare.price, RARE[rare.id].price, 1, 1e6), sold: rare.sold ? 1 : 0 };
    return c;
  }

  // ---- derived state ----
  function tech(s, id) { return s.tech.done[id] != null; }
  function occMap(s) {
    var o = new Array(W * H);
    for (var i = 0; i < s.b.length; i++) o[s.b[i].y * W + s.b[i].x] = s.b[i];
    return o;
  }
  function bAt(s, x, y) { for (var i = 0; i < s.b.length; i++) if (s.b[i].x === x && s.b[i].y === y) return s.b[i]; return null; }
  function bById(s, id) { for (var i = 0; i < s.b.length; i++) if (s.b[i].id === id) return s.b[i]; return null; }
  function countB(s, t, doneOnly) { var n = 0; for (var i = 0; i < s.b.length; i++) if (s.b[i].t === t && (!doneOnly || s.b[i].done)) n++; return n; }
  function working(s, t) { for (var i = 0; i < s.b.length; i++) if (s.b[i].t === t && s.b[i].done && !s.b[i].dmg) return true; return false; }
  function houseCap(s) { return tech(s, 'masonry') ? 5 : 4; }
  function housing(s) {
    var n = 0;
    for (var i = 0; i < s.b.length; i++) { var b = s.b[i]; if (b.t === 'house' && b.done) n += b.dmg ? Math.floor(houseCap(s) / 2) : houseCap(s); }
    return n;
  }
  function capsOf(s) {
    var c = { food: BASE_CAP.food, wood: BASE_CAP.wood, stone: BASE_CAP.stone, tools: BASE_CAP.tools, med: BASE_CAP.med, coin: 1e9 };
    for (var i = 0; i < s.b.length; i++) {
      var b = s.b[i];
      if (!b.done) continue;
      if (b.t === 'store') { c.wood += 120; c.stone += 120; c.tools += 30; c.med += 20; }
      if (b.t === 'granary') c.food += tech(s, 'preserve') ? 350 : 250;
    }
    return c;
  }
  function cropCap(s) { return tech(s, 'rotation') ? 250 : 200; }
  // Adjacency multiplier for a building's output (and why).
  function adjOf(s, b, occ) {
    var M = mapOf(s), n, m = 1, why = '';
    occ = occ || occMap(s);
    function nb(type, eight) {
      var k = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || (!eight && dx && dy)) continue;
        var x = b.x + dx, y = b.y + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        var o = occ[y * W + x];
        if (o && o.t === type && o.done) k++;
      }
      return k;
    }
    if (b.t === 'farm') {
      n = Math.min(2, countAround(M, b.x, b.y, T_WATER, false) + nb('well', false));
      m = 1 + 0.2 * n; why = n ? n + ' water or well beside it' : 'no water beside it';
    } else if (b.t === 'dock') {
      n = Math.min(4, countAround(M, b.x, b.y, T_WATER, true));
      m = 1 + 0.1 * n; why = n + ' water around it';
    } else if (b.t === 'lumber') {
      n = countAround(M, b.x, b.y, T_FOREST, true);
      m = n ? 1 + 0.12 * Math.min(5, n) : 0.4; why = n ? n + ' forest around it' : 'no forest around it';
    } else if (b.t === 'quarry') {
      n = countAround(M, b.x, b.y, T_STONE, true);
      m = n ? 1 + 0.15 * Math.min(4, n - 1) : 0; why = n + ' rock around it';
    } else if (b.t === 'house') {
      n = Math.min(3, nb('house', false));
      m = 1 - 0.1 * n; why = n ? n + ' house' + (n > 1 ? 's' : '') + ' beside it' : 'no neighbors';
    } else if (b.t === 'tower') {
      n = terrainAt(M, b.x, b.y) === T_HILLS ? 1 : 0;
      m = n ? 1.5 : 1; why = n ? 'on the hills' : 'on flat ground';
    }
    return { mul: m, n: n || 0, why: why };
  }

  // Who works where, and how hard (moods, tools, traits, age and health folded in).
  function moodMul(s) { return 0.7 + s.mor * 0.006; }
  function toolMul(s) { return s.r.tools >= 1 ? (tech(s, 'tools') ? 1.4 : 1.2) : 1; }
  function census(s) {
    var d = s.d, idx = {}, cs = { eff: {}, cnt: {}, job: { forager: 0, builder: 0 }, njob: { forager: 0, builder: 0 }, working: 0, sick: 0, kids: 0, adults: 0, eat: 0, idx: idx };
    for (var i = 0; i < s.b.length; i++) idx[s.b[i].id] = s.b[i];
    var mm = moodMul(s), tm = toolMul(s), q = s.mods.quar > d ? 0.8 : 1;
    for (i = 0; i < s.c.length; i++) {
      var c = s.c[i], a = ageOf(c, d), f = traitFx(c);
      cs.eat += (a < ADULT ? 0.5 : 1) * f.eat;
      if (a < ADULT) { cs.kids++; continue; }
      cs.adults++;
      if (c.sick > 0) { cs.sick++; continue; }
      var b = typeof c.job === 'number' ? idx[c.job] : null, type;
      if (b && b.done && !b.dmg && DEF[b.t].job) type = DEF[b.t].job;
      else { b = null; type = c.job === 'builder' ? 'builder' : 'forager'; }
      var e = mm * tm * q * f.work * (f.job[type] || 1) * (a >= ELDER + f.old ? 0.6 : 1) * (c.hp < 40 ? 0.6 : 1);
      cs.working++;
      if (b) { cs.eff[b.id] = (cs.eff[b.id] || 0) + e; cs.cnt[b.id] = (cs.cnt[b.id] || 0) + 1; }
      else { cs.job[type] += e; cs.njob[type]++; }
    }
    return cs;
  }
  function sitesOf(s) { var n = 0; for (var i = 0; i < s.b.length; i++) if (!s.b[i].done || s.b[i].dmg) n++; return n; }
  function firewoodOf(s, D) {
    var se = seasonOf(D), per = FIREWOOD[se], need = 0.2;           // the campfire cooks all year
    if (per > 0) {
      var occ = occMap(s), cap = houseCap(s), left = s.c.length, mas = tech(s, 'masonry') ? 0.8 : 1;
      for (var i = 0; i < s.b.length && left > 0; i++) {
        var b = s.b[i];
        if (b.t !== 'house' || !b.done) continue;
        left -= cap;
        need += per * adjOf(s, b, occ).mul * mas;
      }
    }
    return need * WX[weatherOf(s, D)].fire;
  }
  function spoilRate(s, se) { return SPOIL[se] * (working(s, 'granary') ? 0.5 : 1) * (tech(s, 'preserve') ? 0.5 : 1); }

  // Per-day rates of everything at this moment (used by the step and by the HUD).
  function econ(s, D, cs) {
    cs = cs || census(s);
    D = Math.floor(D);
    var se = seasonOf(D), w = WX[weatherOf(s, D)], occ = occMap(s);
    var o = { food: 0, foodC: 0, wood: 0, woodC: 0, stone: 0, stoneC: 0, tools: 0, toolsC: 0, med: 0, medC: 0, coin: 0, pts: 0,
      build: 0, grow: 0, harv: 0, smith: 0, fire: 0, eat: cs.eat, spoil: 0, by: {}, farms: [], cs: cs, se: se, wx: w.id };
    var drought = s.mods.drought > D ? 0.5 : 1, seed = s.mods.seedY === yearOf(D) ? 1.2 : 1, rot = tech(s, 'rotation') ? 1.25 : 1;
    var nets = tech(s, 'nets') ? 1.3 : 1, run = s.mods.fish > D ? 2 : 1, wolves = s.mods.wolves > D ? 0.5 : 1;
    for (var i = 0; i < s.b.length; i++) {
      var b = s.b[i];
      if (!b.done || b.dmg) continue;
      var e = cs.eff[b.id] || 0, out = 0;
      if (!e) continue;
      var adj = adjOf(s, b, occ).mul;
      switch (b.t) {
        case 'farm':
          if (se < 2) {
            out = e * 4 * adj * w.farm * drought * seed * rot; o.grow += out; o.farms.push([b, out, 0]);
            if (se === 1) o.food += e * 0.6 * adj;         // summer greens straight to the table
          }
          else if (se === 2) { out = e * 12; o.harv += Math.min(out, b.crop); o.farms.push([b, 0, out]); }
          break;
        case 'dock': out = e * (se === 3 ? 0.6 : 1.8) * adj * nets * w.fish * run; o.food += out; break;
        case 'lumber': out = e * 2.2 * adj * w.out * wolves; o.wood += out; break;
        case 'quarry': out = e * 1.4 * adj * w.out; o.stone += out; break;
        case 'workshop': out = e * 0.6 * (tech(s, 'tools') ? 1.5 : 1); o.smith += out; break;
        case 'school': out = e; o.pts += out; break;
        case 'infirmary': out = e * (se === 3 ? 0.1 : 0.35); o.med += out; break;
        case 'market': out = e * 1.2; o.coin += out; break;
        case 'tavern': out = 1.5; o.foodC += 1.5; o.tavern = 1; break;
      }
      o.by[b.id] = out;
    }
    o.food += cs.job.forager * FORAGE[se] * w.out;
    o.wood += cs.job.forager * 0.15 * w.out;
    o.build = cs.job.builder * w.out;
    o.foodC += cs.eat;
    o.spoil = s.r.food * spoilRate(s, se);
    o.fire = firewoodOf(s, D);
    o.woodC += o.fire;
    o.medC = cs.sick * 0.5;
    o.toolsC = s.r.tools > 0 ? cs.working * 0.015 : 0;
    // what the workshop would turn into tools, for the HUD
    o.tools = o.smith; o.woodC += o.smith * 2; o.stoneC += o.smith;
    return o;
  }

  // ---- one step of continuous time (never crosses a day boundary) ----
  function flow(s, dt, rep) {
    if (!(dt > 0)) return;
    var D = Math.floor(s.d + 1e-9), cs = census(s), o = econ(s, D, cs), caps = capsOf(s), R = s.r, i;
    // food: production, meals, the tavern and spoilage; hunger counts the meals missed
    var f = R.food + (o.food - o.foodC - o.spoil) * dt;
    if (f < 0) { if (o.eat > 0) s.acc.hunger += -f / o.eat; f = 0; }
    // farms: growth in spring/summer, harvest in autumn into whatever room is left
    var want = 0, k;
    for (k = 0; k < o.farms.length; k++) {
      var fb = o.farms[k][0];
      if (o.farms[k][1] > 0) fb.crop = Math.min(cropCap(s), fb.crop + o.farms[k][1] * dt);
      if (o.farms[k][2] > 0) want += Math.min(fb.crop, o.farms[k][2] * dt);
    }
    if (want > 0) {
      var take = Math.min(want, Math.max(0, caps.food - f)), sc = take / want;
      for (k = 0; k < o.farms.length; k++) {
        if (!(o.farms[k][2] > 0)) continue;
        var fb2 = o.farms[k][0], h = Math.min(fb2.crop, o.farms[k][2] * dt) * sc;
        fb2.crop = Math.max(0, fb2.crop - h);
      }
      f += take; s.st.harvest += take;
      if (rep) rep.harvest += take;
    }
    R.food = Math.min(f, caps.food);
    // wood: felled and foraged, then firewood; a cold house counts the hours unheated
    var wd = R.wood + o.wood * dt, need = o.fire * dt;
    if (wd < need) { if (o.fire > 0) s.acc.cold += (need - wd) / o.fire; wd = 0; } else wd -= need;
    var st = R.stone + o.stone * dt;
    // the workshop: 2 wood + 1 stone -> 1 tool
    var make = Math.max(0, Math.min(o.smith * dt, wd / 2, st, caps.tools - R.tools));
    wd -= make * 2; st -= make;
    R.wood = Math.min(wd, caps.wood); R.stone = Math.min(st, caps.stone);
    R.tools = clamp(R.tools + make - o.toolsC * dt, 0, caps.tools);
    // medicine: the healer's herbs, then doses for the sick
    var md = R.med + o.med * dt, mneed = o.medC * dt;
    if (mneed > 0) { var use = Math.min(md, mneed); md -= use; s.acc.treat += use / mneed * dt; }
    R.med = clamp(md, 0, caps.med);
    R.coin += o.coin * dt;
    // research
    if (o.pts > 0) { s.tech.pts += o.pts * dt; settleResearch(s, s.d + dt, rep); }
    // building and repairs: at most three builders on one site
    if (o.build > 0) {
      var work = o.build * dt, per = cs.njob.builder ? o.build / cs.njob.builder * 3 * dt : work, fin = [];
      for (i = 0; i < s.b.length && work > 1e-12; i++) {
        var b = s.b[i], tk;
        if (!b.done) {
          tk = Math.min(work, per, b.work); b.work -= tk; work -= tk;
          if (b.work <= 1e-9) fin.push(b);
        } else if (b.dmg) {
          tk = Math.min(work, per, b.rep); b.rep -= tk; work -= tk;
          if (b.rep <= 1e-9) { b.dmg = 0; b.rep = 0; logMsg(s, s.d + dt, DEF[b.t].name + ' repaired.', 'build'); }
        }
      }
      for (i = 0; i < fin.length; i++) finish(s, fin[i], s.d + dt, rep);
      if (fin.length) autoAssign(s, D);
    }
  }
  function finish(s, b, d, rep) {
    var M = mapOf(s), def = DEF[b.t];
    b.done = 1; b.work = 0;
    s.st.built++;
    var extra = '';
    if (terrainAt(M, b.x, b.y) === T_FOREST) { s.r.wood = Math.min(capsOf(s).wood, s.r.wood + 5); extra = ' (cleared trees: +5 wood)'; }
    if (b.t !== 'wall') logMsg(s, d, def.name + ' finished' + extra + '.', 'build');
    if (rep) rep.built.push(def.name);
  }
  function settleResearch(s, d, rep) {
    var cur = s.tech.cur;
    while (cur && TECH[cur] && !tech(s, cur) && s.tech.pts >= TECH[cur].cost) {
      s.tech.pts -= TECH[cur].cost;
      s.tech.done[cur] = r2(d);
      logMsg(s, d, 'Research complete: ' + TECH[cur].name + '. ' + TECH[cur].info, 'tech');
      if (rep) rep.techs.push(TECH[cur].name);
      s.tech.cur = null; cur = null;
    }
  }
  function techOk(s, id) { var t = TECH[id]; return !!t && !tech(s, id) && t.req.every(function (q) { return tech(s, q); }); }

  // ---- the day boundary: health, life and death, seasons, visitors, events ----
  function newRep() {
    return { days: 0, from: 0, births: [], deaths: [], harvest: 0, built: [], techs: [], caravans: [], raids: [], warns: [], events: [], auto: [],
      seasons: [], sick: 0, joined: [], left: [], storms: [], droughts: 0, grown: [], goals: [], rot: 0, over: 0, recovered: 0, fish: 0 };
  }
  function newDay(s, D, rep) {
    var prev = seasonOf(D - 1), se = seasonOf(D), i, c;
    var hungry = Math.min(1, s.acc.hunger), cold = Math.min(1, s.acc.cold), treat = Math.min(1, s.acc.treat);
    var pop = s.c.length, cap = housing(s), unhoused = Math.max(0, pop - cap), winter = prev === 3;
    var healer = working(s, 'infirmary') && anyStaff(s, 'infirmary');
    // 1) health: hunger, cold, sickness
    for (i = 0; i < s.c.length; i++) {
      c = s.c[i];
      var f = traitFx(c), dmg = 0, homeless = i >= s.c.length - unhoused, luck = 0.6 + 0.8 * (hash2(c.id, D) / 4294967296);
      if (hungry > 0.05) dmg += 22 * hungry * luck * (f.cold < 1 ? 0.8 : 1);
      var cf = Math.max(prev === 1 ? 0 : cold, homeless && winter ? (s.r.wood > 0 ? 0.6 : 1) : 0);   // huddled by the campfire
      if (cf > 0.05) dmg += [4, 0, 6, 14][prev] * cf * f.cold * luck;   // a chilly spring night is not a winter one
      if (c.sick > 0) {
        dmg += 1 + 5 * (1 - treat) * (healer ? 0.5 : 1);
        c.sick = Math.max(0, c.sick - (1 + 0.6 * treat + (healer ? 0.5 : 0)));
        if (!c.sick && rep) rep.recovered++;
      }
      if (dmg <= 0) c.hp = Math.min(100, c.hp + 8);
      else c.hp = r2(c.hp - dmg);
    }
    for (i = s.c.length - 1; i >= 0; i--) {
      c = s.c[i];
      if (c.hp > 0) continue;
      var why = hungry > 0.05 && hungry >= cold ? 'starvation' : cold > 0.05 || (winter && unhoused) ? 'the cold' : c.sick > 0 ? 'illness' : 'their wounds';
      die(s, i, D, why, rep);
    }
    // 2) old age
    var ro = rngOf(s.seed, D, 2);
    for (i = s.c.length - 1; i >= 0; i--) {
      c = s.c[i];
      var lim = ELDER + traitFx(c).old, a = ageOf(c, D), roll = ro();
      if (a > lim && roll < Math.min(0.5, 0.0045 * (a - lim))) die(s, i, D, 'old age', rep);
    }
    // 3) illness
    var ri = rngOf(s.seed, D, 3), wells = Math.min(2, countB(s, 'well', true));
    var base = 0.005 * ILL[se] * (cold > 0.25 ? 1.8 : 1) * (hungry > 0.25 ? 1.8 : 1) * Math.pow(0.7, wells) * (tech(s, 'medicine') ? 0.75 : 1) * (unhoused ? 1.3 : 1);
    for (i = 0; i < s.c.length; i++) {
      c = s.c[i];
      var rl = ri();
      if (c.sick > 0) continue;
      if (rl < base * traitFx(c).ill) {
        c.sick = 3 + Math.floor(ri() * 4);
        if (rep) rep.sick++;
        logMsg(s, D, c.n + ' fell ill.', 'bad');
      }
    }
    // 4) births and coming of age
    var rb = rngOf(s.seed, D, 4), couples = 0;
    for (i = 0; i < s.c.length; i++) { var ag = ageOf(s.c[i], D); if (ag >= 18 && ag <= 45 && s.c[i].hp > 50) couples++; }
    couples = Math.floor(couples / 2);
    var br = rb();
    if (s.c.length && s.c.length < Math.min(cap, MAX_POP) && s.mor >= 55 && s.r.food >= s.c.length * 5 && couples > 0 && br < 0.05 * Math.min(3, couples)) {
      var kid = newColonist(s, rb, D, 0);
      s.c.push(kid);
      s.st.born++;
      logMsg(s, D, kid.n + ' was born. Welcome!', 'birth');
      if (rep) rep.births.push(kid.n);
    }
    for (i = 0; i < s.c.length; i++) {
      c = s.c[i];
      if (ageOf(c, D) >= ADULT && ageOf(c, D - 1) < ADULT) {
        logMsg(s, D, c.n + ' came of age and can work now.', 'good');
        if (rep) rep.grown.push(c.n);
      }
    }
    // 5) misery: someone may leave
    var rl2 = rngOf(s.seed, D, 5);
    if (s.mor < 20 && s.c.length > 1 && rl2() < 0.12) {
      var adults = s.c.filter(function (p) { return isAdult(p, D); });
      if (adults.length) {
        var gone = pick(rl2, adults);
        s.c.splice(s.c.indexOf(gone), 1);
        logMsg(s, D, gone.n + ' lost heart and left the colony.', 'bad');
        if (rep) rep.left.push(gone.n);
      }
    }
    // 6) morale drifts toward what life is like
    s.grief *= 0.8;
    s.mor = r2(clamp(s.mor + (moraleTarget(s, D, hungry, cold, unhoused).v - s.mor) * 0.35, 0, 100));
    // 7) seasons
    if (se !== prev) {
      if (rep) rep.seasons.push(SEASONS[se].name);
      if (se === 3) {
        var lost = 0;
        s.b.forEach(function (b) { if (b.t === 'farm') { lost += b.crop; b.crop = 0; } });
        logMsg(s, D, 'Winter sets in.' + (lost >= 1 ? ' ' + Math.round(lost) + ' food was left to rot in the fields.' : ''), 'season');
        if (rep) rep.rot += lost;
      } else if (se === 0) {
        if (D >= YEAR_LEN && s.c.length) { s.st.winters++; logMsg(s, D, 'Spring! The colony came through winter ' + s.st.winters + '. Year ' + yearOf(D) + ' begins.', 'season'); }
      } else if (se === 1) {
        logMsg(s, D, 'Summer. The fields are growing.', 'season');
        if (rngOf(s.seed, D, 6)() < 0.3) {
          s.mods.drought = D + 6;
          logMsg(s, D, 'A drought: no rain for six days, and the crops grow slowly.', 'bad');
          if (rep) rep.droughts++;
        }
      } else if (se === 2) logMsg(s, D, 'Autumn: harvest time.', 'season');
    }
    // 8) today's weather: storms can damage a building; a run of fish in spring
    var wx = weatherOf(s, D), rw = rngOf(s.seed, D, 7);
    if (wx === 'storm' && rw() < 0.3) {
      var cand = s.b.filter(function (b) { return b.done && !b.dmg && b.t !== 'campfire' && b.t !== 'wall'; });
      if (cand.length) {
        var hit = pick(rw, cand);
        hit.dmg = 1; hit.rep = 1;
        logMsg(s, D, 'A storm damaged the ' + DEF[hit.t].name.toLowerCase() + '. Builders will repair it.', 'bad');
        if (rep) rep.storms.push(DEF[hit.t].name);
      }
    }
    if (se === 0 && working(s, 'dock') && rw() < 0.05) {
      s.mods.fish = D + 3;
      logMsg(s, D, 'The fish are running: docks catch twice as much for three days.', 'good');
      if (rep) rep.fish++;
    }
    // 9) visitors and events
    caravanDay(s, D, rep);
    raidDay(s, D, rep);
    eventsDay(s, D, rep);
    // 10) jobs and goals
    autoAssign(s, D);
    s.st.peak = Math.max(s.st.peak, s.c.length);
    checkGoals(s, D, rep);
    s.acc = { hunger: 0, cold: 0, treat: 0 };
    if (!s.c.length && !s.over) {
      s.over = D;
      logMsg(s, D, 'The campfire of ' + s.name + ' has gone cold. No one is left.', 'death');
      if (rep) rep.over = 1;
    }
  }
  function anyStaff(s, t) {
    for (var i = 0; i < s.c.length; i++) {
      var c = s.c[i];
      if (typeof c.job !== 'number' || !canWork(c, s.d)) continue;
      var b = bById(s, c.job);
      if (b && b.t === t && b.done && !b.dmg) return true;
    }
    return false;
  }
  function die(s, i, D, why, rep) {
    var c = s.c[i];
    s.c.splice(i, 1);
    s.st.died++;
    s.grief = Math.min(60, s.grief + 10);
    logMsg(s, D, c.n + ' died of ' + why + ', aged ' + Math.floor(ageOf(c, D)) + '.', 'death');
    if (rep) rep.deaths.push({ n: c.n, why: why });
  }
  function moraleTarget(s, D, hungry, cold, unhoused) {
    var t = 50, parts = [], pop = s.c.length || 1, se = seasonOf(D);
    function add(label, v) { if (Math.abs(v) >= 0.5) parts.push([label, Math.round(v)]); t += v; }
    add('Campfire', 4);
    if (working(s, 'tavern') && anyStaff(s, 'tavern') && s.r.food > 0) add('Tavern', 10);
    add('Wells', 3 * Math.min(2, countB(s, 'well', true)));
    if (working(s, 'market')) add('Market', 3);
    if (s.mods.fest > D) add('Festival', 15);
    var cg = 0;
    s.c.forEach(function (c) { cg += traitFx(c).mood; });
    add('Personalities', cg / pop * 12);
    if (s.r.food >= pop * 8) add('Full stores', 5);
    add('Hunger', -30 * (hungry || 0));
    add('Cold', -15 * (cold || 0));
    add('Homeless', -[8, 8, 14, 24][se] * (unhoused || 0) / pop);
    var sick = 0;
    s.c.forEach(function (c) { if (c.sick > 0) sick++; });
    add('Illness', -Math.min(12, 2 * sick));
    add('Grief', -s.grief);
    return { v: clamp(t, 0, 100), parts: parts };
  }

  // ---- caravans ----
  function seasonDemand(g, se) {
    if (g === 'food') return [1.15, 0.95, 0.85, 1.3][se];
    if (g === 'wood') return [1, 0.9, 1.1, 1.25][se];
    return 1;
  }
  // Coins per lot: `pay` is what you pay them, `get` what they pay you.
  function carPrices(s, car, D) {
    var se = seasonOf(D), def = CARAVANS[car.k], mk = working(s, 'market') ? 1.1 : 1, rt = tech(s, 'trade') ? 1.1 : 1, ch = s.charter ? 1.1 : 1, out = {};
    GOODS.forEach(function (g) {
      var v = g.base * g.lot * seasonDemand(g.id, se);
      var get = Math.max(1, Math.floor(v * 0.72 * (def.want.indexOf(g.id) >= 0 ? 1.3 : 1) * mk * rt * ch));
      var pay = Math.ceil(v * 1.35 * (def.have.indexOf(g.id) >= 0 ? 0.8 : 1) / mk);
      out[g.id] = { get: get, pay: Math.max(get + 1, pay) };
    });
    return out;
  }
  function mktPrices(s, D) {
    var se = seasonOf(D), out = {};
    GOODS.forEach(function (g) {
      var v = g.base * g.lot * seasonDemand(g.id, se), get = Math.max(1, Math.floor(v * 0.5)), pay = Math.ceil(v * 1.6);
      out[g.id] = { get: get, pay: Math.max(get + 1, pay) };
    });
    return out;
  }
  function makeCaravan(s, D, r) {
    var k = Math.floor(r() * CARAVANS.length) % CARAVANS.length, def = CARAVANS[k], y = yearOf(D);
    var car = { k: k, name: def.name, arr: D, dep: D + 2, stock: {}, purse: Math.round(60 + 25 * y + r() * 60), rare: null };
    GOODS.forEach(function (g) { car.stock[g.id] = def.have.indexOf(g.id) >= 0 ? 4 + Math.floor(r() * 5) : 1 + Math.floor(r() * 3); });
    var ra = pick(r, RARES);
    if (ra.id === 'charter' && s.charter) ra = RARE.books;
    car.rare = { id: ra.id, price: Math.round(ra.price * (1 + 0.1 * (y - 1))), sold: 0 };
    return car;
  }
  function caravanDay(s, D, rep) {
    var r = rngOf(s.seed, D, 8);
    if (s.car && D >= s.car.dep) {
      logMsg(s, D, 'The ' + s.car.name.toLowerCase() + ' moved on.', 'trade');
      s.car = null;
      s.nCar = D + 9 + Math.floor(r() * 6) - (tech(s, 'trade') ? 3 : 0);
    }
    if (!s.car && D >= s.nCar) {
      if (seasonOf(D) === 3) {                        // nobody travels in winter
        s.nCar = (Math.floor(D / YEAR_LEN) + 1) * YEAR_LEN + 1 + Math.floor(r() * 3);
        return;
      }
      s.car = makeCaravan(s, D, r);
      s.st.caravans++;
      logMsg(s, D, 'A caravan arrived: ' + s.car.name + ', here for two days.', 'trade');
      if (rep) rep.caravans.push(s.car.name);
    }
  }
  function trade(s, where, gid, dir, lots) {
    var g = GOOD[gid], D = Math.floor(s.d);
    lots = Math.max(1, lots | 0);
    if (!g || (dir !== 'buy' && dir !== 'sell')) return { err: 'bad' };
    var car = where === 'car' ? s.car : null;
    if (where === 'car' && !car) return { err: 'nocaravan' };
    if (where === 'mkt' && !(working(s, 'market') && anyStaff(s, 'market'))) return { err: 'nomarket' };
    var P = (car ? carPrices(s, car, D) : mktPrices(s, D))[gid], caps = capsOf(s);
    if (dir === 'sell') {
      if (s.r[gid] < g.lot * lots - 1e-9) return { err: 'have' };
      if (car && car.purse < P.get * lots) return { err: 'purse' };
      s.r[gid] -= g.lot * lots;
      s.r.coin += P.get * lots;
      if (car) { car.purse -= P.get * lots; car.stock[gid] += lots; }
      s.st.traded++;
      return { ok: true, coin: P.get * lots };
    }
    if (s.r.coin < P.pay * lots) return { err: 'coin' };
    if (car && car.stock[gid] < lots) return { err: 'stock' };
    if (s.r[gid] + g.lot * lots > caps[gid] + 1e-9) return { err: 'room' };
    s.r.coin -= P.pay * lots;
    s.r[gid] += g.lot * lots;
    if (car) { car.purse += P.pay * lots; car.stock[gid] -= lots; }
    s.st.traded++;
    return { ok: true, coin: -P.pay * lots };
  }
  function buyRare(s) {
    var car = s.car, D = Math.floor(s.d);
    if (!car || !car.rare || car.rare.sold) return { err: 'none' };
    if (s.r.coin < car.rare.price) return { err: 'coin' };
    var id = car.rare.id, caps = capsOf(s), msg = '';
    if (id === 'settler') {
      if (s.c.length >= MAX_POP) return { err: 'full' };
      var r = rngOf(s.seed, D, 0x5E7), c = newColonist(s, r, D, 24 + Math.floor(r() * 10));
      if (c.tr.length < 2) { var good = ['strong', 'clever', 'green', 'diligent', 'hardy']; var g2 = pick(r, good); if (c.tr.indexOf(g2) < 0 && !clash(c.tr[0], g2)) c.tr.push(g2); }
      s.c.push(c); s.st.joined++;
      msg = c.n + ' joined from the caravan.';
    } else if (id === 'medbox') { s.r.med = Math.min(caps.med + 6, s.r.med + 6); msg = 'Bought a chest of remedies.'; }
    else if (id === 'ironware') { s.r.tools = Math.min(caps.tools + 8, s.r.tools + 8); msg = 'Bought a crate of ironware.'; }
    else if (id === 'books') { s.tech.pts += 15; settleResearch(s, s.d, null); msg = 'Bought scholar’s books (+15 research).'; }
    else if (id === 'seedgrain') { s.mods.seedY = yearOf(D); msg = 'Bought hardy seed grain: farms grow faster this year.'; }
    else if (id === 'charter') { s.charter = 1; msg = 'Signed a trade charter: caravans pay more from now on.'; }
    s.r.coin -= car.rare.price;
    car.rare.sold = 1;
    s.st.traded++;
    logMsg(s, s.d, msg, 'trade');
    autoAssign(s, D);
    return { ok: true, msg: msg };
  }

  // ---- raids ----
  function bandits(s, D, r) { return 3 + Math.floor(yearOf(D) * 1.5) + Math.floor(s.c.length / 5) + Math.floor(r() * 3); }
  function spotsRaids(s) { return working(s, 'tower') || tech(s, 'defenses'); }
  function defense(s, D, rally) {
    var dm = tech(s, 'defenses') ? 1.5 : 1, mas = tech(s, 'masonry') ? 1.5 : 1, tm = s.r.tools >= 1 ? 1.25 : 1, occ = occMap(s);
    var walls = 0, towers = 0, guards = 0, militia = 0, nG = 0, nM = 0, nW = 0, nT = 0, i;
    for (i = 0; i < s.b.length; i++) {
      var b = s.b[i];
      if (!b.done || b.dmg) continue;
      if (b.t === 'wall') nW++;
      if (b.t === 'tower') { nT++; towers += 3 * adjOf(s, b, occ).mul * dm; }
    }
    walls = Math.min(nW, 48) * mas * dm;
    for (i = 0; i < s.c.length; i++) {
      var c = s.c[i], a = ageOf(c, D);
      if (a < ADULT || a > 72 || c.sick > 0) continue;
      var f = traitFx(c).fight, b2 = typeof c.job === 'number' ? bById(s, c.job) : null;
      if (b2 && b2.t === 'tower' && b2.done && !b2.dmg) { guards += 3 * f * tm * dm * adjOf(s, b2, occ).mul; nG++; }
      else { militia += f * (tm > 1 ? 1.2 : 1) * (rally ? 1.3 : 1); nM++; }
    }
    return { walls: r2(walls), towers: r2(towers), guards: r2(guards), militia: r2(militia), nW: nW, nT: nT, nG: nG, nM: nM, fight: r2(towers + guards + militia) };
  }
  // Three rounds: the defenders down bandits, walls soak the charge, the rest wound defenders.
  // Bandits flee once fewer than 45% are left standing; otherwise they break in and loot.
  function resolveRaid(s, D, n0, r, rep) {
    var df = defense(s, D, s.mods.rally === D), n = n0, power = 1.5 + 0.1 * (yearOf(D) - 1), lines = [], hurt = [], dead = [], won = false;
    var fighters = s.c.filter(function (c) { var a = ageOf(c, D); return a >= ADULT && a <= 72 && !(c.sick > 0); });
    for (var round = 1; round <= 3; round++) {
      var down = Math.min(n, Math.round(df.fight * (0.75 + 0.5 * r()) / 4));
      var atk = n * power * (0.75 + 0.5 * r()) - df.walls * 0.6;
      var nh = atk > 0 ? Math.floor(atk / 5) : 0, names = [];
      for (var k = 0; k < nh && fighters.length; k++) {
        var vi = Math.floor(r() * fighters.length) % fighters.length, v = fighters[vi];
        v.hp = r2(v.hp - (30 + Math.floor(r() * 16)));
        names.push(v.n);
        if (hurt.indexOf(v.n) < 0) hurt.push(v.n);
        if (v.hp <= 0) { fighters.splice(vi, 1); dead.push(v.n); }
      }
      lines.push('Round ' + round + ': ' + n + ' bandit' + (n === 1 ? '' : 's') + ' attack' + (n === 1 ? 's' : '') + '. ' +
        (down ? 'Your defenders bring down ' + down + '.' : 'Your defenders can’t stop them.') +
        (df.walls && atk <= 0 ? ' The walls hold them off.' : '') +
        (names.length ? ' Wounded: ' + tally(names) + '.' : ''));
      n -= down;
      if (n <= Math.ceil(n0 * 0.45)) { won = true; break; }
    }
    var loot = {}, burned = null;
    if (won) lines.push('The last ' + n + ' turn and run. The colony holds!');
    else {
      var frac = 0.15 + 0.25 * n / n0;
      ['food', 'coin', 'tools', 'med'].forEach(function (g) { var l = Math.floor(s.r[g] * frac); if (l > 0) { loot[g] = l; s.r[g] -= l; } });
      if (r() < 0.4) {
        var cand = s.b.filter(function (b) { return b.done && !b.dmg && b.t !== 'campfire'; });
        if (cand.length) { burned = pick(r, cand); burned.dmg = 1; burned.rep = 1.5; }
      }
      var lt = Object.keys(loot).map(function (g) { return loot[g] + ' ' + RES_NAME[g].toLowerCase(); });
      lines.push('The bandits break in' + (lt.length ? ' and carry off ' + lt.join(', ') : '') + '.' + (burned ? ' They set the ' + DEF[burned.t].name.toLowerCase() + ' alight.' : ''));
    }
    // the dead fell in the fight
    for (var j = s.c.length - 1; j >= 0; j--) if (dead.indexOf(s.c[j].n) >= 0) die(s, j, D, 'wounds from the raid', rep);
    return { won: won, n0: n0, left: n, rounds: lines, hurt: hurt, dead: dead, loot: loot, burned: burned ? DEF[burned.t].name : '', df: df };
  }
  function tally(names) {
    var seen = [], cnt = {};
    names.forEach(function (x) { if (!cnt[x]) { cnt[x] = 0; seen.push(x); } cnt[x]++; });
    return seen.map(function (x) { return x + (cnt[x] === 2 ? ' (twice)' : cnt[x] > 2 ? ' (' + cnt[x] + '×)' : ''); }).join(', ');
  }
  function raidDay(s, D, rep) {
    var r = rngOf(s.seed, D, 9);
    if (!s.raid && D >= s.nRaid - 1) s.raid = { at: Math.max(D, s.nRaid), n: 0, warned: 0 };
    if (!s.raid) return;
    if (D === s.raid.at - 1 && !s.raid.warned && spotsRaids(s)) {
      s.raid.n = bandits(s, D, r);
      s.raid.warned = 1;
      logMsg(s, D, 'Lookouts spot ' + s.raid.n + ' bandits on the road. They will attack tomorrow!', 'raid');
      if (rep) rep.warns.push(s.raid.n);
      return;
    }
    if (D < s.raid.at) return;
    var n = s.raid.n || bandits(s, D, r);
    s.raid = null;
    s.nRaid = D + 24 + Math.floor(r() * 16);
    if (s.c.length < 4) { logMsg(s, D, 'Bandits passed by: nothing here worth the trouble.', 'raid'); return; }
    var res = resolveRaid(s, D, n, r, rep);
    if (res.won) s.st.won++; else s.st.lost++;
    logMsg(s, D, (res.won ? 'Raid repelled! ' : 'Raided! ') + res.rounds.join(' '), 'raid');
    if (rep) rep.raids.push(res);
  }
  function rally(s) {
    if (!s.raid || !s.raid.warned || s.mods.rally === s.raid.at) return { err: 'none' };
    if (s.r.food < 10) return { err: 'food' };
    s.r.food -= 10;
    s.mods.rally = s.raid.at;
    logMsg(s, s.d, 'The militia drills for tomorrow’s fight (+30% strength).', 'raid');
    return { ok: true };
  }

  // ---- events with a choice (unanswered ones resolve to a sensible default) ----
  var EVENTS = {
    stranger: {
      title: 'A stranger at the gate', w: 3,
      ok: function (s) { return s.c.length < MAX_POP - 1; },
      make: function (s, D, r) { var c = newColonist(s, r, D, 18 + Math.floor(r() * 20)); return { col: c, sick: r() < 0.15 ? 1 : 0 }; },
      text: function (s, e) {
        var c = e.data.col;
        return c.n + ', ' + Math.floor(ageOf(c, s.d)) + ', ' + c.tr.map(function (t) { return TRAITS[t].name.toLowerCase(); }).join(' and ') + ', asks to join the colony. Another pair of hands, another mouth to feed.';
      },
      choices: [{ id: 'accept', label: 'Welcome them' }, { id: 'refuse', label: 'Send them on' }],
      def: function (s) { return housing(s) > s.c.length && s.r.food >= s.c.length * 4 ? 'accept' : 'refuse'; },
      apply: function (s, e, ch) {
        if (ch === 'refuse') return 'The stranger went on their way.';
        var c = e.data.col;
        c.id = s.ncid++; c.job = 'forager'; c.lock = 0;
        if (takenNames(s)[c.n]) c.n += ' II';
        if (e.data.sick) c.sick = 4;
        s.c.push(c); s.st.joined++;
        return c.n + ' joined the colony' + (e.data.sick ? ', with a fever' : '') + '.';
      }
    },
    fever: {
      title: 'Fever in the colony', w: 2,
      ok: function (s) { return s.c.length >= 4; },
      make: function (s, D, r) {
        var well = s.c.filter(function (c) { return !(c.sick > 0); });
        if (!well.length) return null;
        var c = pick(r, well);
        c.sick = 4;
        return { first: c.n };
      },
      text: function (s, e) { return e.data.first + ' is burning with fever and others are coughing. It could spread.'; },
      choices: [{ id: 'medicine', label: 'Use 3 medicine', need: { med: 3 } }, { id: 'quarantine', label: 'Quarantine (slower work, 3 days)' }, { id: 'wait', label: 'Carry on' }],
      def: function (s) { return s.r.med >= 3 ? 'medicine' : 'quarantine'; },
      apply: function (s, e, ch, r) {
        if (ch === 'medicine') {
          s.r.med -= 3;
          s.c.forEach(function (c) { if (c.sick > 0) c.sick = Math.max(0.5, c.sick - 3); });
          return 'The medicine broke the fever before it spread.';
        }
        if (ch === 'quarantine') { s.mods.quar = Math.floor(s.d) + 3; return 'The sick are kept apart; work is slower for three days.'; }
        var well = s.c.filter(function (c) { return !(c.sick > 0) && isAdult(c, s.d); }), n = Math.min(well.length, 2 + Math.floor(r() * 2)), got = [];
        for (var i = 0; i < n; i++) { var c = well.splice(Math.floor(r() * well.length) % well.length, 1)[0]; c.sick = 3 + Math.floor(r() * 3); got.push(c.n); }
        return got.length ? 'The fever spread to ' + got.join(', ') + '.' : 'The fever passed.';
      }
    },
    festival: {
      title: 'A harvest festival?', w: 3,
      ok: function (s, D) { return seasonOf(D) === 2 && s.r.food >= 40 && s.mods.fest < D - 20 && s.c.length >= 4; },
      make: function () { return {}; },
      text: function (s) { return 'The barns are full and everyone is talking about a feast. It would cost 25 food and lift spirits for 8 days.'; },
      choices: [{ id: 'feast', label: 'Hold the festival', need: { food: 25 } }, { id: 'skip', label: 'Save the food' }],
      def: function (s) { return s.r.food >= s.c.length * 10 + 25 ? 'feast' : 'skip'; },
      apply: function (s, e, ch) {
        if (ch === 'skip') { s.mods.fest = Math.max(s.mods.fest, Math.floor(s.d) - 10); return 'No festival this year; the food stays in store.'; }
        s.r.food -= 25; s.mods.fest = Math.floor(s.d) + 8;
        return 'Music, bonfires and too much pie: the harvest festival lifts every heart.';
      }
    },
    wolves: {
      title: 'Wolves in the woods', w: 2,
      ok: function (s, D) { return working(s, 'lumber') && seasonOf(D) !== 1; },
      make: function () { return {}; },
      text: function () { return 'A pack of wolves has the woodcutters spooked. Hunt them down, or keep clear of the deep woods for a while?'; },
      choices: [{ id: 'hunt', label: 'Hunt them' }, { id: 'avoid', label: 'Keep clear (less wood, 3 days)' }],
      def: function () { return 'avoid'; },
      apply: function (s, e, ch, r) {
        if (ch === 'avoid') { s.mods.wolves = Math.floor(s.d) + 3; return 'The woodcutters keep to the edge of the forest for a few days.'; }
        var df = defense(s, s.d, false), p = Math.min(0.9, 0.45 + df.fight * 0.04);
        if (r() < p) { s.r.food = Math.min(capsOf(s).food, s.r.food + 18); return 'The hunt went well: the wolves are gone and there is meat for the pot (+18 food).'; }
        var ad = s.c.filter(function (c) { return canWork(c, s.d); });
        if (!ad.length) return 'The hunters found nothing.';
        var v = pick(r, ad);
        v.hp = Math.max(1, r2(v.hp - 40));
        s.mods.wolves = Math.floor(s.d) + 2;
        return 'The hunt went badly: ' + v.n + ' was mauled. The wolves are still out there.';
      }
    },
    cart: {
      title: 'An overturned cart', w: 2,
      ok: function () { return true; },
      make: function () { return {}; },
      text: function () { return 'A merchant’s cart lies tipped in the ditch, its owner nowhere to be seen. Timber and a few tools spill out.'; },
      choices: [{ id: 'salvage', label: 'Salvage it' }, { id: 'return', label: 'Find the owner' }],
      def: function () { return 'return'; },
      apply: function (s, e, ch) {
        var caps = capsOf(s);
        if (ch === 'salvage') {
          s.r.wood = Math.min(caps.wood, s.r.wood + 12); s.r.tools = Math.min(caps.tools, s.r.tools + 3); s.mor = clamp(s.mor - 4, 0, 100);
          return 'You salvaged 12 wood and 3 tools. Some grumble it felt like theft.';
        }
        s.r.coin += 15; s.mor = clamp(s.mor + 3, 0, 100);
        return 'The grateful owner paid 15 coin, and the colony feels good about it.';
      }
    },
    bard: {
      title: 'A traveling bard', w: 2,
      ok: function (s) { return s.r.coin >= 10; },
      make: function () { return {}; },
      text: function () { return 'A bard with a battered fiddle offers a night of songs for 10 coin.'; },
      choices: [{ id: 'pay', label: 'Pay 10 coin', need: { coin: 10 } }, { id: 'decline', label: 'Not tonight' }],
      def: function () { return 'decline'; },
      apply: function (s, e, ch) {
        if (ch !== 'pay') return 'The bard wandered on, humming.';
        s.r.coin -= 10; s.mor = clamp(s.mor + 8, 0, 100);
        return 'A night of songs by the campfire. Everyone sleeps smiling.';
      }
    },
    seeds: {
      title: 'Seed for trade', w: 2,
      ok: function (s, D) { return seasonOf(D) === 0 && countB(s, 'farm', true) > 0 && s.mods.seedY !== yearOf(D); },
      make: function () { return {}; },
      text: function () { return 'A neighboring farmer offers a sack of hardy seed grain for 15 wood: farms would grow 20% faster this year.'; },
      choices: [{ id: 'trade', label: 'Trade 15 wood', need: { wood: 15 } }, { id: 'decline', label: 'No, thanks' }],
      def: function () { return 'decline'; },
      apply: function (s, e, ch) {
        if (ch !== 'trade') return 'You kept your wood.';
        s.r.wood -= 15; s.mods.seedY = yearOf(s.d);
        return 'The hardy seed is in the ground. The farms should do well this year.';
      }
    },
    orphan: {
      title: 'A lost child', w: 1,
      ok: function (s) { return s.c.length < MAX_POP - 1; },
      make: function (s, D, r) { return { col: newColonist(s, r, D, 6 + Math.floor(r() * 5)) }; },
      text: function (s, e) { return 'A child called ' + e.data.col.n + ' wandered in from the road, alone and hungry.'; },
      choices: [{ id: 'adopt', label: 'Take them in' }, { id: 'send', label: 'Send to the next village' }],
      def: function () { return 'adopt'; },
      apply: function (s, e, ch) {
        if (ch !== 'adopt') return 'The child was taken to the next village.';
        var c = e.data.col;
        c.id = s.ncid++; c.job = 'forager'; c.lock = 0;
        if (takenNames(s)[c.n]) c.n += ' II';
        s.c.push(c); s.st.joined++;
        return c.n + ' has a new home in ' + s.name + '.';
      }
    }
  };
  var EVENT_IDS = Object.keys(EVENTS);
  function eventsDay(s, D, rep) {
    // unanswered events resolve themselves
    for (var i = s.pend.length - 1; i >= 0; i--) {
      var e = s.pend[i];
      if (e.exp > D) continue;
      var dc = EVENTS[e.k].def(s);
      var res = answer(s, e.id, dc, true);
      if (rep && res.ok) rep.auto.push({ title: EVENTS[e.k].title, msg: res.msg });
    }
    var r = rngOf(s.seed, D, 10);
    if (D < 3 || s.pend.length >= 2 || !s.c.length || r() >= 0.14) return;
    var opts = [], tw = 0;
    EVENT_IDS.forEach(function (k) {
      if (s.pend.some(function (p) { return p.k === k; }) || !EVENTS[k].ok(s, D)) return;
      opts.push(k); tw += EVENTS[k].w;
    });
    if (!opts.length) return;
    var x = r() * tw, k2 = opts[opts.length - 1];
    for (var j = 0; j < opts.length; j++) { x -= EVENTS[opts[j]].w; if (x < 0) { k2 = opts[j]; break; } }
    var data = EVENTS[k2].make(s, D, r);
    if (!data) return;
    var ev = { id: s.nev++, k: k2, d: D, exp: D + 2, data: data };
    s.pend.push(ev);
    logMsg(s, D, EVENTS[k2].title + ': ' + EVENTS[k2].text(s, ev), 'event');
    if (rep) rep.events.push(ev.id);
  }
  function choiceOk(s, ch) {
    if (!ch.need) return true;
    for (var k in ch.need) if (!(s.r[k] >= ch.need[k])) return false;
    return true;
  }
  function answer(s, id, choice, auto) {
    var i = -1;
    for (var j = 0; j < s.pend.length; j++) if (s.pend[j].id === id) i = j;
    if (i < 0) return { err: 'gone' };
    var e = s.pend[i], E = EVENTS[e.k], ch = null;
    E.choices.forEach(function (c) { if (c.id === choice) ch = c; });
    if (!ch) return { err: 'choice' };
    if (!choiceOk(s, ch)) {
      if (!auto) return { err: 'need' };
      ch = E.choices[E.choices.length - 1];             // can't afford the default: the last (free) option
    }
    s.pend.splice(i, 1);
    var msg = E.apply(s, e, ch.id, rngOf(s.seed, e.id, 0xC401));
    logMsg(s, s.d, (auto ? '(Decided for you) ' : '') + msg, 'event');
    autoAssign(s, Math.floor(s.d));
    return { ok: true, msg: msg, choice: ch.id };
  }

  // ---- jobs ----
  function validJob(s, c) {
    if (c.job === 'forager' || c.job === 'builder') return true;
    var b = typeof c.job === 'number' ? bById(s, c.job) : null;
    return !!(b && DEF[b.t].job);
  }
  function jobType(s, c) {
    if (c.job === 'builder' || c.job === 'forager') return c.job;
    var b = typeof c.job === 'number' ? bById(s, c.job) : null;
    return b && DEF[b.t].job ? DEF[b.t].job : 'forager';
  }
  function suit(c, type) { var f = traitFx(c); return (f.job[type] || 1) * f.work; }
  // Fill wanted job slots by priority, keeping people where they are when they still fit.
  function autoAssign(s, D) {
    var i, c, b;
    for (i = 0; i < s.c.length; i++) if (!validJob(s, s.c[i])) { s.c[i].job = 'forager'; s.c[i].lock = 0; }
    if (!s.auto) return;
    var se = seasonOf(D), pool = [], lockedAt = {};
    for (i = 0; i < s.c.length; i++) {
      c = s.c[i];
      if (!isAdult(c, D)) { c.job = 'forager'; continue; }
      if (c.lock) { lockedAt[c.job] = (lockedAt[c.job] || 0) + 1; continue; }
      if (c.sick > 0) { c.job = 'forager'; continue; }   // back to work once they're well
      pool.push(c);
    }
    var eat = 0;
    s.c.forEach(function (p) { eat += (isAdult(p, D) ? 1 : 0.5) * traitFx(p).eat; });
    var foodDays = s.r.food / Math.max(1, eat), slots = [];
    var needWood = s.r.wood < 10 + firewoodOf(s, D) * (se === 2 ? 15 : 6);
    for (i = 0; i < s.b.length; i++) {
      b = s.b[i];
      var d = DEF[b.t];
      if (!d.job || !b.done || b.dmg) continue;
      var p = s.pri[d.job];
      if (d.job === 'farmer') { if (se === 3 || (se === 2 && b.crop < 1)) continue; if (se === 2) p += 1; }
      if ((d.job === 'fisher' || d.job === 'farmer') && foodDays < 6) p += 1;
      if (d.job === 'woodcutter' && needWood) p += 1;
      if (d.job === 'guard' && s.raid && s.raid.warned) p += 2;
      if (d.job === 'healer' && !s.c.some(function (q) { return q.sick > 0; }) && s.r.med >= capsOf(s).med - 1) p -= 1;
      if (d.job === 'trader' && !working(s, 'market')) continue;
      if (p <= 0) continue;
      var n = Math.min(b.want, d.slots) - (lockedAt[b.id] || 0);
      for (var k = 0; k < n; k++) slots.push({ p: p, job: b.id, type: d.job, o: i * 4 + k });
    }
    var sites = sitesOf(s);
    if (sites > 0 && s.pri.builder > 0 && !(foodDays < 2 && s.r.food < 20)) {
      var nb = Math.min(3 * sites, Math.max(1, Math.floor(pool.length * 0.5))) - (lockedAt.builder || 0);
      var bp = s.pri.builder + (housing(s) < s.c.length ? 1 : 0) - (foodDays < 4 ? 2 : 0);
      for (k = 0; k < nb; k++) slots.push({ p: bp, job: 'builder', type: 'builder', o: 9000 + k });
    }
    slots.sort(function (a, b2) { return b2.p - a.p || JOB_ORDER.indexOf(a.type) - JOB_ORDER.indexOf(b2.type) || a.o - b2.o; });
    slots = slots.slice(0, pool.length);
    var free = pool.slice(), got = [];
    for (i = 0; i < slots.length; i++) {
      got.push(null);
      for (k = 0; k < free.length; k++) if (free[k].job === slots[i].job) { got[i] = free[k]; free.splice(k, 1); break; }
    }
    for (i = 0; i < slots.length; i++) {
      if (got[i]) continue;
      var bi = -1, bs = -1;
      for (k = 0; k < free.length; k++) { var sc = suit(free[k], slots[i].type); if (sc > bs + 1e-9) { bs = sc; bi = k; } }
      if (bi < 0) break;
      got[i] = free.splice(bi, 1)[0];
    }
    for (i = 0; i < slots.length; i++) if (got[i]) got[i].job = slots[i].job;
    for (k = 0; k < free.length; k++) free[k].job = 'forager';
  }
  function workersAt(s, id) { return s.c.filter(function (c) { return c.job === id; }); }
  function setJob(s, cid, job) {
    var c = null;
    s.c.forEach(function (p) { if (p.id === cid) c = p; });
    if (!c) return { err: 'who' };
    if (!isAdult(c, s.d)) return { err: 'child' };
    if (job !== 'forager' && job !== 'builder') {
      var b = bById(s, job);
      if (!b || !DEF[b.t].job) return { err: 'where' };
      if (c.job !== job && workersAt(s, job).length >= DEF[b.t].slots) return { err: 'full' };
    }
    c.job = job;
    c.lock = s.auto && job !== 'forager' ? 1 : 0;
    autoAssign(s, Math.floor(s.d));
    return { ok: true };
  }
  function setLock(s, cid, on) { s.c.forEach(function (c) { if (c.id === cid) c.lock = on ? 1 : 0; }); autoAssign(s, Math.floor(s.d)); }
  function setWant(s, id, n) {
    var b = bById(s, id);
    if (!b || !DEF[b.t].job) return { err: 'where' };
    b.want = clamp(n | 0, 0, DEF[b.t].slots);
    if (!s.auto) {
      var here = workersAt(s, id);
      while (here.length > b.want) { here.pop().job = 'forager'; }
      if (here.length < b.want && b.done && !b.dmg) {
        var idle = s.c.filter(function (c) { return c.job === 'forager' && canWork(c, s.d); });
        idle.sort(function (a, b2) { return suit(b2, DEF[b.t].job) - suit(a, DEF[b.t].job); });
        while (here.length < b.want && idle.length) { var c = idle.shift(); c.job = id; here.push(c); }
      }
    }
    autoAssign(s, Math.floor(s.d));
    return { ok: true };
  }
  function setAuto(s, on) { s.auto = !!on; if (on) s.c.forEach(function (c) { c.lock = 0; }); autoAssign(s, Math.floor(s.d)); }
  function setPri(s, job, p) { if (DEFAULT_PRI[job] == null) return false; s.pri[job] = clamp(p | 0, 0, 3); autoAssign(s, Math.floor(s.d)); return true; }

  // ---- building ----
  function costOf(s, t) {
    var d = DEF[t], c = {};
    for (var k in d.cost) c[k] = k === 'stone' && tech(s, 'masonry') ? Math.ceil(d.cost[k] * 0.75) : d.cost[k];
    return c;
  }
  function afford(s, cost) { for (var k in cost) if (!(s.r[k] >= cost[k] - 1e-9)) return false; return true; }
  // '' when (t) can go at (x, y), else the reason.
  function canPlace(s, t, x, y, occ) {
    var d = DEF[t], M = mapOf(s);
    if (!d || d.place === 'none') return 'kind';
    if (x < 0 || y < 0 || x >= W || y >= H) return 'bounds';
    if (d.tech && !tech(s, d.tech)) return 'tech';
    if (d.max && countB(s, t) >= d.max) return 'max';
    occ = occ || occMap(s);
    if (occ[y * W + x]) return 'occupied';
    var ter = terrainAt(M, x, y);
    if (!TERRAIN[ter].land) return 'terrain';
    if (d.place === 'meadow' && ter !== T_MEADOW) return 'meadow';
    if (d.place === 'shore' && !countAround(M, x, y, T_WATER, false)) return 'shore';
    if (d.place === 'rock' && !countAround(M, x, y, T_STONE, true)) return 'rock';
    var near = false;
    for (var i = 0; i < s.b.length && !near; i++) if (Math.max(Math.abs(s.b[i].x - x), Math.abs(s.b[i].y - y)) <= REACH) near = true;
    if (!near) return 'far';
    if (!afford(s, costOf(s, t))) return 'cost';
    return '';
  }
  var WHY = {
    kind: 'That can’t be built.', bounds: 'Off the map.', tech: 'Needs research first.', max: 'You have as many as you can use.',
    occupied: 'Something is already there.', terrain: 'Can’t build on rock or water.', meadow: 'Farms need open meadow.',
    shore: 'Docks go on the shore, right beside water.', rock: 'Quarries must touch a rocky outcrop.',
    far: 'Too far out: build within ' + REACH + ' tiles of the settlement.', cost: 'Not enough materials.'
  };
  function place(s, t, x, y) {
    var why = canPlace(s, t, x, y);
    if (why) return { err: why };
    var d = DEF[t], cost = costOf(s, t), M = mapOf(s);
    for (var k in cost) s.r[k] -= cost[k];
    var b = { id: s.nid++, t: t, x: x, y: y, done: 0, work: d.work + (terrainAt(M, x, y) === T_FOREST ? 1 : 0), want: d.slots || 0, crop: 0, dmg: 0, rep: 0, paid: cost };
    s.b.push(b);
    autoAssign(s, Math.floor(s.d));
    return { ok: true, id: b.id };
  }
  function refundOf(s, b) {
    var d = DEF[b.t], cost = b.paid || costOf(s, b.t), out = {}, full = !b.done && b.work >= d.work - 1e-9;
    for (var k in cost) { var v = full ? cost[k] : Math.floor(cost[k] * 0.5); if (v > 0) out[k] = v; }
    return out;
  }
  function removeB(s, id) {
    var b = bById(s, id);
    if (!b || b.t === 'campfire') return { err: 'where' };
    var back = refundOf(s, b), caps = capsOf(s);
    s.b.splice(s.b.indexOf(b), 1);
    for (var k in back) s.r[k] = Math.min(Math.max(caps[k], s.r[k]), s.r[k] + back[k]);
    s.c.forEach(function (c) { if (c.job === id) { c.job = 'forager'; c.lock = 0; } });
    autoAssign(s, Math.floor(s.d));
    return { ok: true, back: back, was: b.done ? 'demolished' : 'cancelled' };
  }
  function prioritize(s, id) {
    var b = bById(s, id);
    if (!b || (b.done && !b.dmg)) return false;
    s.b.splice(s.b.indexOf(b), 1);
    var at = 0;
    while (at < s.b.length && s.b[at].t === 'campfire') at++;
    s.b.splice(at, 0, b);
    return true;
  }
  function pickResearch(s, id) {
    if (id === null) { s.tech.cur = null; return { ok: true }; }
    if (!techOk(s, id)) return { err: 'locked' };
    s.tech.cur = id;
    settleResearch(s, s.d, null);
    return { ok: true };
  }

  // ---- goals ----
  var GOALS = [
    { id: 'homes', name: 'A roof overhead', info: 'Build 2 houses', test: function (s) { return countB(s, 'house', true) >= 2; } },
    { id: 'harvest', name: 'First harvest', info: 'Bring 100 food in from the fields', test: function (s) { return s.st.harvest >= 100; } },
    { id: 'winter1', name: 'Through the dark', info: 'Survive your first winter', test: function (s) { return s.st.winters >= 1; } },
    { id: 'pop10', name: 'A real village', info: 'Reach 10 colonists', test: function (s) { return s.c.length >= 10; } },
    { id: 'trade', name: 'Open for business', info: 'Trade with a caravan or market', test: function (s) { return s.st.traded >= 1; } },
    { id: 'born', name: 'New blood', info: 'Welcome a newborn', test: function (s) { return s.st.born >= 1; } },
    { id: 'tech', name: 'Lessons learned', info: 'Research a technology', test: function (s) { return Object.keys(s.tech.done).length >= 1; } },
    { id: 'raid', name: 'Hold the line', info: 'Repel a raid', test: function (s) { return s.st.won >= 1; } },
    { id: 'walls', name: 'Stone by stone', info: 'Raise 12 wall segments', test: function (s) { return countB(s, 'wall', true) >= 12; } },
    { id: 'pop20', name: 'Bustling', info: 'Reach 20 colonists', test: function (s) { return s.c.length >= 20; } },
    { id: 'build20', name: 'Master builders', info: 'Finish 20 buildings', test: function (s) { return s.st.built >= 20; } },
    { id: 'winter3', name: 'Old hands', info: 'Survive 3 winters', test: function (s) { return s.st.winters >= 3; } },
    { id: 'alltech', name: 'Age of learning', info: 'Research every technology', test: function (s) { return Object.keys(s.tech.done).length >= TECHS.length; } },
    { id: 'pop30', name: 'Township', info: 'Reach 30 colonists', test: function (s) { return s.c.length >= 30; } },
    { id: 'year5', name: 'Five summers', info: 'Reach year 5', test: function (s) { return yearOf(s.d) >= 5; } }
  ];
  function checkGoals(s, d, rep) {
    var got = [];
    GOALS.forEach(function (g) {
      if (s.goals[g.id] != null || !g.test(s)) return;
      s.goals[g.id] = r2(d);
      got.push(g);
      logMsg(s, d, 'Milestone: ' + g.name + ' (' + g.info.charAt(0).toLowerCase() + g.info.slice(1) + ').', 'good');
      if (rep) rep.goals.push(g.name);
    });
    return got;
  }

  // ---- time ----
  function advance(s, days, step, rep) {
    rep = rep || newRep();
    if (!(days > 0) || s.over) return rep;
    step = step || LIVE_STEP;
    var end = s.d + days, guard = 0;
    while (s.d < end - 1e-9 && !s.over && guard++ < 200000) {
      var nb = Math.floor(s.d + 1e-9) + 1, e = Math.min(end, nb, s.d + step);
      flow(s, e - s.d, rep);
      s.d = e;
      if (s.d >= nb - 1e-9) { s.d = nb; newDay(s, nb, rep); }
    }
    rep.days += days;
    return rep;
  }
  // Live play: game time follows the speed. Gaps (a sleeping laptop) count as time away.
  function liveTick(s, now, rep) {
    rep = rep || newRep();
    if (!isFinite(now)) return rep;
    var el = now - s.rt;
    if (el < 0 || s.paused || s.over) { s.rt = now; return rep; }
    if (el > 15000) return catchUp(s, now, rep);
    s.rt = now;
    return advance(s, el / LIVE_MS[s.spd], LIVE_STEP, rep);
  }
  // Coming back: a quiet day per hour away, at most MAX_AWAY days, in coarse steps.
  function awayDays(s, now) { return s.paused || s.over || !(now > s.rt) ? 0 : Math.min(MAX_AWAY, (now - s.rt) / AWAY_MS); }
  function catchUp(s, now, rep) {
    rep = rep || newRep();
    var days = awayDays(s, now);
    rep.from = s.d;
    rep.clamped = !s.paused && now - s.rt > MAX_AWAY * AWAY_MS;
    s.rt = Math.max(s.rt, now);
    if (days > 0) advance(s, days, COARSE_STEP, rep);
    return rep;
  }
  function setSpeed(s, spd, now) {
    if (now != null) liveTick(s, now);
    if (spd === 0) s.paused = true;
    else if (LIVE_MS[spd]) { s.paused = false; s.spd = spd; }
    if (now != null) s.rt = now;
  }

  var ENGINE = {
    VERSION: VERSION, W: W, H: H, SEASON_LEN: SEASON_LEN, YEAR_LEN: YEAR_LEN, AGE_DAYS: AGE_DAYS, ADULT: ADULT, ELDER: ELDER,
    LIVE_MS: LIVE_MS, AWAY_MS: AWAY_MS, MAX_AWAY: MAX_AWAY, LIVE_STEP: LIVE_STEP, COARSE_STEP: COARSE_STEP, REACH: REACH, MAX_POP: MAX_POP,
    T_MEADOW: T_MEADOW, T_FOREST: T_FOREST, T_STONE: T_STONE, T_WATER: T_WATER, T_HILLS: T_HILLS,
    TERRAIN: TERRAIN, SEASONS: SEASONS, WX: WX, RES: RES, RES_NAME: RES_NAME, BASE_CAP: BASE_CAP, BUILDINGS: BUILDINGS, DEF: DEF, CATS: CATS,
    JOBS: JOBS, JOB_ORDER: JOB_ORDER, DEFAULT_PRI: DEFAULT_PRI, TRAITS: TRAITS, TECHS: TECHS, TECH: TECH, GOODS: GOODS, GOOD: GOOD,
    CARAVANS: CARAVANS, RARES: RARES, RARE: RARE, EVENTS: EVENTS, GOALS: GOALS, WHY: WHY, MIGRATIONS: MIGRATIONS,
    hash2: hash2, rngOf: rngOf, seasonOf: seasonOf, yearOf: yearOf, dayOfSeason: dayOfSeason, dateText: dateText, weatherOf: weatherOf,
    genMap: genMap, mapOf: mapOf, terrainAt: terrainAt, countAround: countAround, makeName: makeName, placeName: placeName,
    newColonist: newColonist, ageOf: ageOf, traitFx: traitFx, isAdult: isAdult, canWork: canWork,
    newSave: newSave, normSave: normSave, migrate: migrate, logMsg: logMsg,
    tech: tech, techOk: techOk, occMap: occMap, bAt: bAt, bById: bById, countB: countB, working: working, anyStaff: anyStaff,
    houseCap: houseCap, housing: housing, capsOf: capsOf, cropCap: cropCap, adjOf: adjOf, census: census, sitesOf: sitesOf,
    firewoodOf: firewoodOf, spoilRate: spoilRate, econ: econ, flow: flow, newDay: newDay, newRep: newRep, moraleTarget: moraleTarget, moodMul: moodMul,
    carPrices: carPrices, mktPrices: mktPrices, makeCaravan: makeCaravan, trade: trade, buyRare: buyRare,
    bandits: bandits, defense: defense, resolveRaid: resolveRaid, spotsRaids: spotsRaids, rally: rally,
    answer: answer, choiceOk: choiceOk, autoAssign: autoAssign, jobType: jobType, workersAt: workersAt, setJob: setJob, setLock: setLock,
    setWant: setWant, setAuto: setAuto, setPri: setPri, costOf: costOf, afford: afford, canPlace: canPlace, place: place,
    refundOf: refundOf, removeB: removeB, prioritize: prioritize, pickResearch: pickResearch, settleResearch: settleResearch,
    checkGoals: checkGoals, advance: advance, liveTick: liveTick, awayDays: awayDays, catchUp: catchUp, setSpeed: setSpeed
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;

  // ================= UI =================
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('colony.css');
  var PANEL_ID = 'colony-panel', NAME = 'Colony';
  var KEY = 'cade-colony-', SAVE_KEY = KEY + 'save', UI_KEY = KEY + 'ui';
  var ZOOMS = [14, 18, 22, 28, 34];
  var S = null;                                   // the live session (one panel at a time)

  function fireOf(s) { for (var i = 0; i < s.b.length; i++) if (s.b[i].t === 'campfire') return s.b[i]; return s.b[0]; }
  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, String(v)); } catch (e) {} }
  function esc(x) { return String(x).replace(/[&<>"']/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }
  function fmt(n) {
    n = Math.round(n);
    var s = String(Math.abs(n)), out = '';
    while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
    return (n < 0 ? '−' : '') + s + out;
  }
  function fmtRate(n) {
    if (Math.abs(n) < 0.05) return '±0';
    var a = Math.abs(n);
    return (n > 0 ? '+' : '−') + (a < 10 ? a.toFixed(1) : String(Math.round(a)));
  }
  function plural(n, w, ws) { return fmt(n) + ' ' + (n === 1 ? w : ws || w + 's'); }
  function shortDate(d) { return 'Y' + yearOf(d) + ' ' + SEASONS[seasonOf(d)].name.slice(0, 3) + ' ' + dayOfSeason(d); }
  function costHtml(s, cost) {
    var o = [];
    for (var k in cost) o.push('<em class="' + (s.r[k] >= cost[k] - 1e-9 ? '' : 'lack') + '">' + cost[k] + ' ' + RES_NAME[k].toLowerCase() + '</em>');
    return o.length ? o.join(' ') : '<em>free</em>';
  }
  function toast(m, type) { try { if (Cade.showToast) Cade.showToast(m, type || 'info', 2600); } catch (e) {} }
  function say(m) { if (S && S.liveEl) S.liveEl.textContent = m; }
  function buzz(ms) { try { if (Cade.haptic) Cade.haptic(ms || 6); } catch (e) {} }
  function svg(path) {
    return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  var IC_HELP = svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 17h.01"/>');
  var IC_PAUSE = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var COLS = ['teal', 'blue', 'green', 'amber', 'orange', 'pink', 'purple', 'neutral'];

  // ---- the save ----
  function loadSave(now) {
    var raw = sget(SAVE_KEY), o = null;
    if (raw) { try { o = JSON.parse(raw); } catch (e) { o = null; } }
    var s = o ? normSave(o) : null;
    if (s) return { s: s, fresh: false };
    var newer = !!(o && +o.v > VERSION);
    return { s: newSave((Math.random() * 4294967295) >>> 0, now), fresh: true, newer: newer };
  }
  function persist() {
    if (!S || S.noSave) return;
    S.dirty = false; S.savedAt = Date.now();
    sset(SAVE_KEY, JSON.stringify(S.s));
  }
  function saveUi() { if (S) sset(UI_KEY, JSON.stringify({ z: S.zi })); }

  // ---- theme ----
  function readTheme() {
    var cs = win().getComputedStyle(S.root);
    function v(n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; }
    var P = {
      bg: v('--surface', '#fff'), bg2: v('--surface-2', '#f5f5f4'), text: v('--text', '#1c1917'), muted: v('--text-muted', '#78716c'),
      faint: v('--text-faint', '#a8a29e'), accent: v('--accent', '#0f9598'), border: v('--border', '#e2e0dc'), error: v('--error', '#dc2626'),
      font: v('--font-mono', 'ui-monospace, monospace')
    };
    COLS.forEach(function (k) { P[k] = { fg: v('--ws-' + k + '-fg', P.muted), bg: v('--ws-' + k + '-bg', 'rgba(127,127,127,0.1)'), bd: v('--ws-' + k + '-bd', P.border) }; });
    S.pal = P;
  }

  // ---- the map canvas ----
  function layout() {
    if (!S) return;
    var w = Math.max(120, Math.floor(S.stage.clientWidth)), h = Math.max(120, Math.floor(S.stage.clientHeight)), dpr = Math.min(2, win().devicePixelRatio || 1);
    if (w === S.W && h === S.H && S.dpr === dpr) return;
    S.dpr = dpr;
    S.cv.width = Math.round(w * dpr); S.cv.height = Math.round(h * dpr);
    S.cv.style.width = w + 'px'; S.cv.style.height = h + 'px';
    S.W = w; S.H = h; S.k = S.cv.width / w;
    insets(); clampView();
  }
  // The open sheet covers the right side (wide) or the bottom (narrow) of the map.
  function insets() {
    S.inR = 0; S.inB = 0;
    if (!S.sheet || S.sheetEl.hidden) return;
    var sr = S.sheetEl.getBoundingClientRect(), st = S.stage.getBoundingClientRect();
    if (sr.left > st.left + 10) S.inR = Math.max(0, Math.min(S.W - 60, st.right - sr.left));
    else S.inB = Math.max(0, Math.min(S.H - 60, st.bottom - sr.top));
  }
  function clampView() {
    var cs = S.cs, vw = (S.W - (S.inR || 0)) / cs, vh = (S.H - (S.inB || 0)) / cs;
    S.vx = vw >= W + 1 ? (W - vw) / 2 : clamp(S.vx, -0.5, W - vw + 0.5);
    S.vy = vh >= H + 1 ? (H - vh) / 2 : clamp(S.vy, -0.5, H - vh + 0.5);
  }
  function centerOn(x, y) { S.vx = x + 0.5 - (S.W - (S.inR || 0)) / S.cs / 2; S.vy = y + 0.5 - (S.H - (S.inB || 0)) / S.cs / 2; clampView(); }
  function setZoom(zi, cx, cy) {
    zi = clamp(zi, 0, ZOOMS.length - 1);
    if (zi === S.zi) return;
    if (cx == null) { cx = S.W / 2; cy = S.H / 2; }
    var mx = S.vx + cx / S.cs, my = S.vy + cy / S.cs;
    S.zi = zi; S.cs = ZOOMS[zi];
    S.vx = mx - cx / S.cs; S.vy = my - cy / S.cs;
    clampView(); saveUi(); requestDraw();
  }
  function ensureVisible(x, y) {
    var vw = (S.W - (S.inR || 0)) / S.cs, vh = (S.H - (S.inB || 0)) / S.cs;
    if (x < S.vx + 0.5) S.vx = x - 0.5; else if (x + 1 > S.vx + vw - 0.5) S.vx = x + 1.5 - vw;
    if (y < S.vy + 0.5) S.vy = y - 0.5; else if (y + 1 > S.vy + vh - 0.5) S.vy = y + 1.5 - vh;
    clampView();
  }
  function requestDraw() { if (S && !S.drawQ) { S.drawQ = win().requestAnimationFrame(function () { if (S) { S.drawQ = 0; draw(); } }); } }
  var GL_MEADOW = [['.', '.', ',', '\'', '.', '"'], ['.', ',', '"', '\'', '.', ','], ['.', ',', '\'', '.', ',', '.'], ['.', '*', '.', '\'', '*', '.']];
  function farmGlyph(b, se) { return se === 0 ? ',' : se === 1 ? (b.crop > 60 ? '"' : ';') : se === 2 ? (b.crop >= 1 ? 'Y' : '=') : '='; }
  function placeValid() {
    var s = S.s, key = S.placing + '|' + s.b.length + '|' + Math.floor(s.r.wood) + '|' + Math.floor(s.r.stone) + '|' + Math.floor(s.r.tools) + '|' + Object.keys(s.tech.done).length;
    if (S.pvKey === key) return S.pv;
    var occ = occMap(s), out = new Array(W * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) out[y * W + x] = canPlace(s, S.placing, x, y, occ);
    S.pvKey = key; S.pv = out;
    return out;
  }
  function rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function draw() {
    if (!S || !S.ctx || !S.pal || !S.W) return;
    var c = S.ctx, s = S.s, P = S.pal, cs = S.cs, M = mapOf(s), D = Math.floor(s.d), se = seasonOf(D), occ = occMap(s), fr = Math.floor(Date.now() / 450);
    var cnt = census(s).cnt, x, y, i;
    c.setTransform(S.k, 0, 0, S.k, 0, 0);
    c.fillStyle = P.bg2; c.fillRect(0, 0, S.W, S.H);
    var x0 = Math.max(0, Math.floor(S.vx)), y0 = Math.max(0, Math.floor(S.vy));
    var x1 = Math.min(W - 1, Math.ceil(S.vx + S.W / cs)), y1 = Math.min(H - 1, Math.ceil(S.vy + S.H / cs));
    c.fillStyle = P.bg;
    c.fillRect((0 - S.vx) * cs, (0 - S.vy) * cs, W * cs, H * cs);
    var fs = Math.round(cs * 0.66);
    c.font = '600 ' + fs + 'px ' + P.font; c.textAlign = 'center'; c.textBaseline = 'middle';
    var pv = S.placing ? placeValid() : null;
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      var px = (x - S.vx) * cs, py = (y - S.vy) * cs, t = M.t[y * W + x], b = occ[y * W + x], h = hash2(x * 977 + y, s.seed), cx = px + cs / 2, cy = py + cs / 2 + 0.5;
      if (b) { drawBuilding(c, b, px, py, cs, se, fr, cnt[b.id] || 0); continue; }
      var g = '.', col = P.green.fg, a = 1;
      if (t === T_WATER) {
        c.fillStyle = P.blue.bg; c.fillRect(px, py, cs, cs);
        g = se === 3 ? (h % 5 ? '=' : '-') : ((h + fr + x) % 7 === 0 ? '-' : '~'); col = P.blue.fg; a = se === 3 ? 0.6 : 0.85;
      } else if (t === T_FOREST) {
        g = h % 4 ? 'T' : 't'; col = se === 2 ? (h % 3 ? P.orange.fg : P.amber.fg) : P.green.fg; a = se === 3 ? 0.55 : 0.95;
      } else if (t === T_STONE) {
        g = '^'; col = P.neutral.fg; a = h % 3 ? 0.9 : 0.65;
      } else if (t === T_HILLS) {
        g = 'n'; col = P.amber.fg; a = se === 3 ? 0.5 : 0.75;
      } else {
        var gl = GL_MEADOW[se]; g = gl[h % gl.length];
        col = se === 3 ? P.faint : se === 2 ? P.amber.fg : (se === 0 && h % 23 === 0 ? P.pink.fg : P.green.fg);
        a = se === 3 ? 0.9 : 0.45;
        if (se === 0 && h % 23 === 0) { g = '*'; a = 0.8; }
      }
      c.globalAlpha = a; c.fillStyle = col; c.fillText(g, cx, cy); c.globalAlpha = 1;
    }
    // placement: where it can go
    if (pv) {
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
        if (pv[y * W + x]) continue;
        var qx = (x - S.vx) * cs, qy = (y - S.vy) * cs;
        c.globalAlpha = 0.16; c.fillStyle = P.accent; c.fillRect(qx + 1, qy + 1, cs - 2, cs - 2);
        c.globalAlpha = 0.55; c.strokeStyle = P.accent; c.lineWidth = 1; c.strokeRect(qx + 1.5, qy + 1.5, cs - 3, cs - 3);
        c.globalAlpha = 1;
      }
      if (S.ghost) {
        var gx = (S.ghost[0] - S.vx) * cs, gy = (S.ghost[1] - S.vy) * cs, d = DEF[S.placing], okG = !pv[S.ghost[1] * W + S.ghost[0]];
        c.fillStyle = okG ? P[d.col].bg : P.bg; c.fillRect(gx + 1, gy + 1, cs - 2, cs - 2);
        c.fillStyle = okG ? P.accent : P.error; c.fillText(d.ch, gx + cs / 2, gy + cs / 2 + 0.5);
        c.strokeStyle = okG ? P.accent : P.error; c.lineWidth = 2; c.setLineDash([3, 2]); c.strokeRect(gx + 1, gy + 1, cs - 2, cs - 2); c.setLineDash([]);
      }
    }
    // visitors: a caravan by the fire, raiders on the road
    var fire = fireOf(s);
    if (s.car && fire) {
      var spotC = freeNear(s, occ, M, fire.x + 2, fire.y + 1);
      if (spotC) { c.fillStyle = P.purple.fg; c.fillText('&', (spotC[0] - S.vx) * cs + cs / 2, (spotC[1] - S.vy) * cs + cs / 2 + 0.5); }
    }
    if (s.raid && s.raid.warned && fire) {
      var fracD = s.d - Math.floor(s.d), n = Math.min(8, s.raid.n || 5), ang0 = (hash2(s.seed, s.raid.at) % 628) / 100;
      c.fillStyle = P.error;
      for (i = 0; i < n; i++) {
        var ang = ang0 + (i - n / 2) * 0.09, rad = 13 - fracD * 7 - (i % 3) * 0.6;
        var rx = fire.x + Math.cos(ang) * rad, ry = fire.y + Math.sin(ang) * rad * 0.75;
        c.fillText(fr % 2 ? 'x' : 'X', (rx - S.vx) * cs + cs / 2, (ry - S.vy) * cs + cs / 2);
      }
    }
    // the cursor / selection
    var sel = S.sel;
    if (sel) {
      var sx = (sel[0] - S.vx) * cs, sy = (sel[1] - S.vy) * cs;
      c.strokeStyle = P.accent; c.lineWidth = 2; rrect(c, sx + 1, sy + 1, cs - 2, cs - 2, 3); c.stroke();
    }
  }
  function freeNear(s, occ, M, x, y) {
    for (var r = 0; r < 5; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var xx = x + dx, yy = y + dy, t = terrainAt(M, xx, yy);
      if (t < 0 || !TERRAIN[t].land || occ[yy * W + xx]) continue;
      return [xx, yy];
    }
    return null;
  }
  function drawBuilding(c, b, px, py, cs, se, fr, workers) {
    var P = S.pal, d = DEF[b.t], col = P[d.col] || P.neutral, cx = px + cs / 2, cy = py + cs / 2 + 0.5;
    var g = b.t === 'farm' ? farmGlyph(b, se) : b.t === 'campfire' ? (S.s.over ? '.' : fr % 2 ? '*' : '+') : d.ch;
    if (!b.done) {
      c.globalAlpha = 0.9; c.strokeStyle = col.bd; c.lineWidth = 1; c.setLineDash([2, 2]);
      rrect(c, px + 1.5, py + 1.5, cs - 3, cs - 3, 3); c.stroke(); c.setLineDash([]);
      c.globalAlpha = 0.45; c.fillStyle = col.fg; c.fillText(d.ch, cx, cy); c.globalAlpha = 1;
      var pr = clamp(1 - b.work / Math.max(0.01, d.work + 1), 0, 1);
      c.fillStyle = P.accent; c.fillRect(px + 3, py + cs - 4, (cs - 6) * pr, 2);
      return;
    }
    c.fillStyle = col.bg; rrect(c, px + 1, py + 1, cs - 2, cs - 2, 3); c.fill();
    c.strokeStyle = col.bd; c.lineWidth = 1; rrect(c, px + 1.5, py + 1.5, cs - 3, cs - 3, 3); c.stroke();
    var pips = d.slots && cs >= 22;          // worker dots under the glyph when there's room
    c.fillStyle = col.fg; c.globalAlpha = b.dmg ? 0.5 : 1;
    c.fillText(g, cx, pips ? cy - cs * 0.1 : cy); c.globalAlpha = 1;
    if (b.dmg) { c.fillStyle = P.error; c.font = '700 ' + Math.round(cs * 0.42) + 'px ' + P.font; c.fillText('!', px + cs - cs * 0.2, py + cs * 0.24); c.font = '600 ' + Math.round(cs * 0.66) + 'px ' + P.font; }
    if (pips) {
      var n = Math.min(workers, d.slots), r = Math.max(1.3, cs * 0.05), gap = r * 3, w0 = cx - (d.slots - 1) * gap / 2;
      for (var i = 0; i < d.slots; i++) {
        c.beginPath(); c.arc(w0 + i * gap, py + cs - r - 3, r, 0, Math.PI * 2);
        c.globalAlpha = i < n ? 1 : 0.3; c.fillStyle = col.fg; c.fill(); c.globalAlpha = 1;
      }
    }
  }

  // ---- HUD, alerts, tabs ----
  function rates(s) {
    var o = econ(s, s.d), R = {};
    R.food = o.food + o.harv - o.foodC - o.spoil;
    R.wood = o.wood - o.woodC; R.stone = o.stone - o.stoneC;
    R.tools = o.smith - o.toolsC; R.med = o.med - o.medC; R.coin = o.coin;
    R.o = o;
    return R;
  }
  function wxShown(s) { return WX[weatherOf(s, Math.floor(s.d))]; }
  function renderHud() {
    var s = S.s, R = rates(s), caps = capsOf(s), h = '';
    ['food', 'wood', 'stone', 'tools', 'med', 'coin'].forEach(function (k) {
      var v = s.r[k], full = k !== 'coin' && v >= caps[k] - 0.5, low = k === 'food' ? v < s.c.length * 3 : k === 'wood' ? v < 10 : false, rt = R[k];
      h += '<span class="cl-r' + (full ? ' full' : '') + (low ? ' low' : '') + '" title="' + esc(RES_NAME[k] + ' ' + fmt(v) + (k !== 'coin' ? ' of ' + fmt(caps[k]) : '') + ', ' + fmtRate(rt) + ' a day') + '">' +
        '<i>' + (k === 'med' ? 'Meds' : RES_NAME[k]) + '</i><b>' + (v >= 1e4 ? (v / 1e3).toFixed(v < 1e5 ? 1 : 0) + 'k' : fmt(Math.floor(v))) + '</b><u class="' + (rt > 0.05 ? 'up' : rt < -0.05 ? 'dn' : '') + '">' + fmtRate(rt) + '</u></span>';
    });
    if (h !== S.resSig) { S.resSig = h; S.resEl.innerHTML = h; }
    var w = wxShown(s), D = Math.floor(s.d), pop = s.c.length, beds = housing(s);
    var date = '<b>' + SEASONS[seasonOf(D)].name + ' ' + dayOfSeason(D) + '</b><i>Y' + yearOf(D) + '</i><span class="cl-wx">' + esc(w.name) + '</span>';
    if (date !== S.dateSig) { S.dateSig = date; S.dateEl.innerHTML = date; S.dateEl.title = dateText(D) + ', ' + w.name.toLowerCase(); }
    var pm = '<i>Pop</i><b>' + pop + '</b><u>/' + beds + '</u>';
    if (pm !== S.popSig) { S.popSig = pm; S.popEl.innerHTML = pm; S.popEl.classList.toggle('warn', pop > beds); }
    var mt = Math.round(s.mor), ms = '<i>Mood</i><b>' + mt + '</b><span class="cl-mbar"><s style="width:' + mt + '%"></s></span>';
    if (ms !== S.moodSig) { S.moodSig = ms; S.moodEl.innerHTML = ms; S.moodEl.classList.toggle('warn', mt < 35); }
    var sp = s.paused ? 0 : s.spd;
    if (S.spdSig !== sp + '|' + !!S.hold) {
      S.spdSig = sp + '|' + !!S.hold;
      S.spdEl.querySelectorAll('button').forEach(function (b) { var on = +b.getAttribute('data-spd') === sp; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      S.root.classList.toggle('cl-paused', !!s.paused);
    }
  }
  function alerts() {
    var s = S.s, out = [], D = Math.floor(s.d), R = S.lastRates || rates(s);
    if (s.over) return [{ k: 'bad', a: 'card-over', t: 'The colony has fallen' }];
    if (s.raid && s.raid.warned) out.push({ k: 'bad', a: 'card-warn', t: 'Bandits attack ' + (s.raid.at - D <= 1 ? 'tomorrow' : 'soon') + '!' });
    s.pend.forEach(function (e) { out.push({ k: 'event', a: 'card-ev', id: e.id, t: '! ' + EVENTS[e.k].title }); });
    var fd = R.food < 0 ? s.r.food / -R.food : Infinity;
    if (s.c.length && fd < 4 && seasonOf(D) !== 2) out.push({ k: 'bad', a: 'sheet-overview', t: s.r.food < 1 ? 'Out of food!' : 'Food runs out in ~' + Math.max(1, Math.round(fd)) + ' day' + (Math.round(fd) === 1 ? '' : 's') });
    var fire = R.o.fire, wd = R.wood < 0 ? s.r.wood / -R.wood : Infinity;
    if (fire > 0.3 && wd < 3) out.push({ k: 'bad', a: 'sheet-overview', t: s.r.wood < 1 ? 'No firewood!' : 'Firewood for ~' + Math.max(1, Math.round(wd)) + ' days' });
    var homeless = s.c.length - housing(s);
    if (homeless > 0) out.push({ k: seasonOf(D) >= 2 ? 'bad' : 'warn', a: 'build-house', t: plural(homeless, 'colonist') + ' without a roof' });
    if (s.car) out.push({ k: 'trade', a: 'sheet-trade', t: 'Caravan in town · ' + (s.car.dep - D <= 1 ? 'leaves tomorrow' : 'for ' + (s.car.dep - D) + ' days') });
    if (!s.tech.cur && working(s, 'school') && TECHS.some(function (t) { return techOk(s, t.id); })) out.push({ k: 'info', a: 'sheet-tech', t: 'Pick something to research' });
    return out.slice(0, 3);
  }
  function renderAlerts() {
    var h = alerts().map(function (x) {
      return '<button type="button" class="cl-al ' + x.k + '" data-a="' + x.a + '"' + (x.id ? ' data-id="' + x.id + '"' : '') + '>' + esc(x.t) + '</button>';
    }).join('');
    if (h !== S.alSig) { S.alSig = h; S.alEl.innerHTML = h; }
  }
  var TABS = [['build', 'Build'], ['people', 'People'], ['jobs', 'Jobs'], ['tech', 'Tech'], ['trade', 'Trade'], ['goals', 'Goals'], ['log', 'Log']];
  function renderTabs() {
    var s = S.s, on = S.sheet ? S.sheet.k : '', h = '', sick = s.c.filter(function (c) { return c.sick > 0; }).length;
    var unread = unreadLog();
    TABS.forEach(function (t) {
      var badge = '';
      if (t[0] === 'people' && sick) badge = '<em class="bad">' + sick + '</em>';
      if (t[0] === 'trade' && s.car) badge = '<em class="dot"></em>';
      if (t[0] === 'tech' && !s.tech.cur && working(s, 'school') && TECHS.some(function (x) { return techOk(s, x.id); })) badge = '<em class="dot"></em>';
      if (t[0] === 'log' && unread) badge = '<em>' + (unread > 99 ? '99+' : unread) + '</em>';
      h += '<button type="button" role="tab" data-a="tab" data-id="' + t[0] + '" class="' + (on === t[0] ? 'on' : '') + '" aria-selected="' + (on === t[0]) + '">' + t[1] + badge + '</button>';
    });
    if (h !== S.tabSig) { S.tabSig = h; S.tabsEl.innerHTML = h; }
  }
  function logKey(e) { return e ? e.d + '|' + e.m : ''; }
  function unreadLog() {
    var L = S.s.log;
    if (!S.seenLog) return 0;
    for (var i = L.length - 1; i >= 0; i--) if (logKey(L[i]) === S.seenLog) return L.length - 1 - i;
    return Math.min(L.length, 99);
  }
  function markLogRead() { var L = S.s.log; S.seenLog = logKey(L[L.length - 1]); }
  function renderTicker() {
    var L = S.s.log, e = L[L.length - 1];
    var h = e ? '<time>' + esc(shortDate(e.d)) + '</time> ' + esc(e.m) : '';
    if (h !== S.tkSig) { S.tkSig = h; S.tkEl.innerHTML = h; S.tkEl.className = 'cl-ticker k-' + (e ? e.k : ''); }
  }

  // ---- the bottom sheet ----
  function openSheet(k, extra) {
    S.sheet = { k: k, x: extra || null };
    S.armed = '';
    S.sheetSig = '';
    if (k === 'log') markLogRead();
    S.sheetEl.hidden = false;
    S.root.classList.add('cl-sheet-on');
    renderSheet(true);
    S.sheetBody.scrollTop = 0;
    insets();
    if (k === 'tile') ensureVisible(extra[0], extra[1]); else clampView();
    requestDraw();
    if (S.kbd) { var f = S.sheetEl.querySelector('.cl-sh-x'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function closeSheet() {
    if (!S.sheet) return;
    S.sheet = null; S.armed = '';
    S.sheetEl.hidden = true; S.sheetBody.innerHTML = ''; S.sheetSig = '';
    S.root.classList.remove('cl-sheet-on');
    insets(); clampView(); requestDraw();
    renderTabs();
    try { S.stage.focus({ preventScroll: true }); } catch (e) {}
  }
  function renderSheet(force) {
    if (!S.sheet) return;
    var a = document.activeElement;
    if (!force && ((a && a.tagName === 'SELECT' && S.sheetEl.contains(a)) || (S.press && Date.now() - S.pressAt < 1500))) return;     // an open job picker, a finger on a button
    var k = S.sheet.k, s = S.s, title = '', body = '';
    if (k === 'build') { title = 'Build'; body = buildHtml(); }
    else if (k === 'tile') { var t = tileHtml(S.sheet.x); title = t.title; body = t.body; }
    else if (k === 'people') { title = 'People · ' + s.c.length; body = peopleHtml(); }
    else if (k === 'jobs') { title = 'Jobs'; body = jobsHtml(); }
    else if (k === 'tech') { title = 'Research'; body = techHtml(); }
    else if (k === 'trade') { title = 'Trade'; body = tradeHtml(); }
    else if (k === 'goals') { title = 'Goals · ' + esc(s.name); body = goalsHtml(); }
    else if (k === 'log') { title = 'Chronicle'; body = logHtml(); markLogRead(); }
    else if (k === 'overview') { title = 'Stores and needs'; body = overviewHtml(); }
    var sig = title + '\u0000' + body;
    if (!force && sig === S.sheetSig) return;
    var keep = S.sheetBody.scrollTop, fk = a && S.sheetEl.contains(a) ? focusKey(a) : null;
    S.sheetSig = sig;
    S.sheetTitle.innerHTML = title;
    S.sheetBody.innerHTML = body;
    S.sheetBody.scrollTop = keep;
    if (fk) { var nb = S.sheetEl.querySelector(fk); if (nb) { try { nb.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function focusKey(el) {
    var a = el.getAttribute('data-a');
    if (!a) return el.classList.contains('cl-sh-x') ? '.cl-sh-x' : null;
    var sel = '[data-a="' + a + '"]';
    ['data-id', 'data-g', 'data-n', 'data-d'].forEach(function (k) { var v = el.getAttribute(k); if (v != null) sel += '[' + k + '="' + v + '"]'; });
    return sel;
  }
  function kv(k, v, cls) { return '<div class="cl-kv' + (cls ? ' ' + cls : '') + '"><i>' + k + '</i><span>' + v + '</span></div>'; }
  function btn(a, label, attrs, cls, disabled) {
    return '<button type="button" class="cl-btn' + (cls ? ' ' + cls : '') + '" data-a="' + a + '"' + (attrs || '') + (disabled ? ' aria-disabled="true"' : '') + '>' + label + '</button>';
  }
  function glyph(t, extra) { var d = DEF[t]; return '<b class="cl-gl c-' + d.col + (extra ? ' ' + extra : '') + '" aria-hidden="true">' + esc(d.ch) + '</b>'; }

  function buildHtml() {
    var s = S.s, h = '<p class="cl-note">Pick a building, then tap a highlighted tile. Costs are paid up front; builders do the rest.</p>';
    CATS.forEach(function (cat) {
      var rows = '';
      BUILDINGS.forEach(function (d) {
        if (d.cat !== cat.id || d.place === 'none') return;
        var cost = costOf(s, d.id), why = '';
        if (d.tech && !tech(s, d.tech)) why = 'Needs ' + TECH[d.tech].name + ' research';
        else if (d.max && countB(s, d.id) >= d.max) why = 'You have ' + (d.max === 1 ? 'one' : 'all ' + d.max);
        else if (!afford(s, cost)) why = 'Not enough materials';
        var n = countB(s, d.id);
        rows += '<button type="button" class="cl-brow' + (why ? ' off' : '') + '" data-a="pick" data-id="' + d.id + '">' + glyph(d.id) +
          '<span class="cl-bn"><b>' + esc(d.name) + (n ? ' <u>×' + n + '</u>' : '') + '</b><span>' + esc(why || d.info) + '</span></span>' +
          '<span class="cl-bc">' + costHtml(s, cost) + '<i>' + (d.work < 1 ? '½' : d.work) + ' day' + (d.work > 1 ? 's' : '') + (d.slots ? ' · ' + d.slots + ' job' + (d.slots > 1 ? 's' : '') : '') + '</i></span></button>';
      });
      h += '<div class="cl-sec"><div class="cl-k">' + cat.name + '</div>' + rows + '</div>';
    });
    return h;
  }
  function workerList(s, b) {
    return workersAt(s, b.id).map(function (c) { return esc(c.n) + (c.lock ? ' (kept)' : ''); }).join(', ') || '<span class="cl-faint">nobody</span>';
  }
  function tileHtml(xy) {
    var s = S.s, M = mapOf(s), x = xy[0], y = xy[1], t = terrainAt(M, x, y), b = bAt(s, x, y), T = TERRAIN[t], h = '', D = Math.floor(s.d);
    if (!b) {
      h += '<p class="cl-note">' + esc(T.info) + '</p>';
      if (T.land) {
        var occ = occMap(s), opts = '';
        BUILDINGS.forEach(function (d) {
          if (d.place === 'none') return;
          var why = canPlace(s, d.id, x, y, occ);
          if (why && why !== 'cost') return;
          opts += '<button type="button" class="cl-chipb' + (why ? ' off' : '') + '" data-a="build-here" data-id="' + d.id + '" title="' + esc(d.name + (why ? ': ' + WHY[why] : '')) + '">' + glyph(d.id) + esc(d.name) + '</button>';
        });
        var far = canPlace(s, 'wall', x, y, occ) === 'far';
        h += '<div class="cl-sec"><div class="cl-k">Build here</div>' + (opts ? '<div class="cl-chips">' + opts + '</div>' : '<p class="cl-note">' + (far ? esc(WHY.far) : 'Nothing fits here.') + '</p>') + '</div>';
      }
      return { title: esc(T.name) + ' <small>' + x + ',' + y + '</small>', body: h };
    }
    var d = DEF[b.t], o = econ(s, D), adj = adjOf(s, b), st;
    if (!b.done) st = 'Being built · ' + Math.round(clamp(1 - b.work / Math.max(0.01, d.work + 1), 0, 1) * 100) + '% (' + b.work.toFixed(1) + ' builder-days left)';
    else if (b.dmg) st = '<span class="cl-bad">Damaged</span> · builders will repair it';
    else st = 'Working';
    h += '<p class="cl-note">' + esc(d.info) + '</p>';
    h += kv('Status', st);
    if (b.done && d.job) {
      var n = workersAt(s, b.id).length;
      h += '<div class="cl-kv"><i>Workers</i><span class="cl-step"><button type="button" class="cl-sb" data-a="want" data-id="' + b.id + '" data-d="-1" aria-label="Fewer workers"' + (b.want <= 0 ? ' aria-disabled="true"' : '') + '>−</button>' +
        '<b>' + n + ' / ' + d.slots + '</b><button type="button" class="cl-sb" data-a="want" data-id="' + b.id + '" data-d="1" aria-label="More workers"' + (b.want >= d.slots ? ' aria-disabled="true"' : '') + '>+</button>' +
        (s.auto && b.want < d.slots ? '<u>wants ' + b.want + '</u>' : '') + '</span></div>';
      h += kv('Who', workerList(s, b));
    }
    if (b.done && !b.dmg) {
      var out = o.by[b.id] || 0, se = seasonOf(D);
      if (b.t === 'farm') {
        h += kv('Crop', Math.round(b.crop) + ' / ' + cropCap(s) + ' in the field');
        h += kv('Season', se === 0 || se === 1 ? 'Growing ' + fmtRate(out) + ' a day' + (se === 1 ? ', plus greens to eat' : '') : se === 2 ? (b.crop >= 1 ? 'Harvesting up to ' + Math.round(out) + ' a day' : 'Harvest is in') : 'Fallow until spring');
      } else if (b.t === 'dock') h += kv('Catch', fmtRate(out) + ' food a day');
      else if (b.t === 'lumber') h += kv('Felling', fmtRate(out) + ' wood a day');
      else if (b.t === 'quarry') h += kv('Cutting', fmtRate(out) + ' stone a day');
      else if (b.t === 'workshop') h += kv('Making', (out ? out.toFixed(1) : '0') + ' tools a day (2 wood + 1 stone each)');
      else if (b.t === 'school') h += kv('Research', fmtRate(out) + ' a day');
      else if (b.t === 'infirmary') h += kv('Medicine', fmtRate(out) + ' a day');
      else if (b.t === 'market') h += kv('Earning', fmtRate(out) + ' coin a day');
      else if (b.t === 'tavern') h += kv('Spirits', anyStaff(s, 'tavern') ? '+10 morale for 1.5 food a day' : 'Closed: no barkeep');
      else if (b.t === 'house') h += kv('Beds', houseCap(s) + ' · firewood ' + Math.round(adj.mul * 100) + '% (' + esc(adj.why) + ')');
      else if (b.t === 'store') h += kv('Holds', '+120 wood and stone, +30 tools, +20 medicine');
      else if (b.t === 'granary') h += kv('Holds', '+' + (tech(s, 'preserve') ? 350 : 250) + ' food, half the spoilage');
      else if (b.t === 'well') h += kv('Water', 'less illness, +3 morale; waters the farms beside it');
      else if (b.t === 'tower') { var df = defense(s, D, false); h += kv('Defense', 'archers ' + (3 * adj.mul).toFixed(1) + ' · all towers and guards ' + (df.towers + df.guards).toFixed(1)); }
      else if (b.t === 'wall') { var dw = defense(s, D, false); h += kv('Walls', countB(s, 'wall', true) + ' segments · ' + dw.walls.toFixed(0) + ' wall strength'); }
      else if (b.t === 'campfire') {
        h += kv('Colony', esc(s.name) + ' · founded ' + shortDate(0));
        h += kv('Stores', 'food ' + capsOf(s).food + ', wood ' + capsOf(s).wood + ', stone ' + capsOf(s).stone);
      }
      if (['farm', 'dock', 'lumber', 'quarry', 'tower'].indexOf(b.t) >= 0) h += kv('Bonus', (adj.mul >= 1 ? '+' : '−') + Math.round(Math.abs(adj.mul - 1) * 100) + '% · ' + esc(adj.why));
    }
    var acts = '';
    if (!b.done || b.dmg) acts += btn('prio', 'Build this next', ' data-id="' + b.id + '"');
    if (b.t !== 'campfire') {
      var back = refundOf(s, b), bt = Object.keys(back).map(function (q) { return back[q] + ' ' + RES_NAME[q].toLowerCase(); }).join(', ');
      var verb = b.done ? 'Demolish' : 'Cancel', armed = S.armed === 'rm' + b.id;
      acts += btn('remove', armed ? 'Tap again: ' + verb.toLowerCase() + (bt ? ' (+' + bt + ')' : '') : verb + (bt ? ' · +' + bt : ''), ' data-id="' + b.id + '"', 'danger' + (armed ? ' armed' : ''));
    }
    if (acts) h += '<div class="cl-acts">' + acts + '</div>';
    return { title: glyph(b.t) + ' ' + esc(d.name) + ' <small>' + x + ',' + y + '</small>', body: h };
  }
  function traitChips(c) {
    return c.tr.map(function (t) { var T = TRAITS[t]; return '<em class="' + (T.good > 0 ? 'good' : 'bad') + '" title="' + esc(T.info) + '">' + esc(T.name) + '</em>'; }).join('');
  }
  function jobLabel(s, c) {
    var t = jobType(s, c);
    if (typeof c.job === 'number') { var b = bById(s, c.job); if (b && !(b.done && !b.dmg)) return JOBS[t].name + ' (waiting)'; }
    return JOBS[t].name;
  }
  function peopleHtml() {
    var s = S.s, D = s.d, kids = 0, sick = 0, elders = 0, h = '';
    s.c.forEach(function (c) { if (!isAdult(c, D)) kids++; if (c.sick > 0) sick++; if (ageOf(c, D) >= ELDER + traitFx(c).old) elders++; });
    h += '<div class="cl-stats">' + kv('Adults', s.c.length - kids) + kv('Children', kids) + kv('Elders', elders) + kv('Ill', sick) + kv('Beds', housing(s)) + '</div>';
    if (s.auto) h += '<p class="cl-note">Jobs are assigned automatically. Pick a job yourself to keep someone there (tap ⌂ to let them go again).</p>';
    var opts = jobOptions(s);
    h += '<div class="cl-plist">';
    s.c.forEach(function (c) {
      var a = Math.floor(ageOf(c, D)), adult = isAdult(c, D), st = [];
      if (c.sick > 0) st.push('<em class="bad">ill ' + Math.ceil(c.sick) + 'd</em>');
      if (!adult) st.push('<em class="kid">child</em>');
      else if (a >= ELDER + traitFx(c).old) st.push('<em>elder</em>');
      if (c.hp < 60) st.push('<em class="bad">weak</em>');
      var sel = '';
      if (adult) {
        sel = '<select data-a="job" data-id="' + c.id + '" aria-label="Job for ' + esc(c.n) + '">';
        opts.forEach(function (op) { sel += '<option value="' + op.v + '"' + (String(c.job) === String(op.v) ? ' selected' : '') + (op.full && String(c.job) !== String(op.v) ? ' disabled' : '') + '>' + esc(op.l) + '</option>'; });
        sel += '</select>';
      } else sel = '<span class="cl-faint">grows up in ' + Math.ceil((ADULT - ageOf(c, D)) * AGE_DAYS) + ' days</span>';
      h += '<div class="cl-prow"><div class="cl-pl"><b>' + esc(c.n) + '</b><i>' + a + '</i>' + traitChips(c) + st.join('') + '</div>' +
        '<div class="cl-pr"><span class="cl-hp" title="Health ' + Math.round(c.hp) + '"><s style="width:' + Math.round(c.hp) + '%" class="' + (c.hp < 40 ? 'bad' : c.hp < 70 ? 'mid' : '') + '"></s></span>' + sel +
        (c.lock && s.auto ? '<button type="button" class="cl-lock" data-a="unlock" data-id="' + c.id + '" title="Kept in this job; tap to let auto-assign move them" aria-label="Release ' + esc(c.n) + ' to auto-assign">⌂</button>' : '') + '</div></div>';
    });
    return h + '</div>';
  }
  function jobOptions(s) {
    var out = [{ v: 'forager', l: 'Forager' }, { v: 'builder', l: 'Builder' }];
    s.b.forEach(function (b) {
      var d = DEF[b.t];
      if (!d.job) return;
      var n = workersAt(s, b.id).length;
      out.push({ v: b.id, l: JOBS[d.job].name + ' · ' + d.name + ' ' + b.x + ',' + b.y + ' (' + n + '/' + d.slots + ')' + (b.done ? '' : ' unbuilt'), full: n >= d.slots });
    });
    return out;
  }
  function jobsHtml() {
    var s = S.s, h = '', counts = {}, slots = {};
    s.c.forEach(function (c) { if (!canWork(c, s.d)) return; var t = jobType(s, c); counts[t] = (counts[t] || 0) + 1; });
    s.b.forEach(function (b) { var d = DEF[b.t]; if (d.job && b.done && !b.dmg) slots[d.job] = (slots[d.job] || 0) + d.slots; });
    h += '<div class="cl-row"><label class="cl-tog"><input type="checkbox" data-a="auto"' + (s.auto ? ' checked' : '') + '><span></span>Auto-assign jobs</label></div>';
    h += '<p class="cl-note">' + (s.auto ? 'Every day colonists fill the open jobs, highest priority first. Food and firewood jump the queue when they run low; guards when raiders are near.' : 'Manual: nobody changes job unless you move them (People) or change a building’s workers.') + '</p>';
    h += '<div class="cl-jobs">';
    JOB_ORDER.forEach(function (j) {
      var n = counts[j] || 0, sl = j === 'builder' ? sitesOf(s) * 3 : slots[j] || 0;
      var right = '';
      if (j === 'forager') right = '<span class="cl-faint">anyone without a job</span>';
      else {
        var p = s.pri[j];
        right = '<span class="cl-seg" role="group" aria-label="' + JOBS[j].name + ' priority">' + ['Off', 'Low', 'Mid', 'High'].map(function (l, i) {
          return '<button type="button" data-a="pri" data-id="' + j + '" data-n="' + i + '" class="' + (p === i ? 'on' : '') + '" aria-pressed="' + (p === i) + '"' + (s.auto ? '' : ' aria-disabled="true"') + '>' + l + '</button>';
        }).join('') + '</span>';
      }
      var bl = JOBS[j].bld, info = j === 'builder' ? (sl ? ' · ' + plural(sitesOf(s), 'site') : ' · nothing to build') : j === 'forager' ? '' : sl || n ? ' / ' + sl : ' · no ' + DEF[bl].name.toLowerCase() + ' yet';
      h += '<div class="cl-job' + (j !== 'builder' && j !== 'forager' && !sl && !n ? ' idle' : '') + '"><span><b>' + JOBS[j].name + '</b><i>' + n + info + '</i></span>' + right + '</div>';
    });
    h += '</div>';
    return h;
  }
  function techHtml() {
    var s = S.s, o = econ(s, s.d), h = '';
    if (!working(s, 'school')) h += '<p class="cl-note">Build a school and staff it: scholars earn research points.</p>';
    h += '<div class="cl-stats">' + kv('Points', s.tech.pts.toFixed(1)) + kv('A day', fmtRate(o.pts)) + kv('Known', Object.keys(s.tech.done).length + ' / ' + TECHS.length) + '</div>';
    TECHS.forEach(function (t) {
      var done = tech(s, t.id), cur = s.tech.cur === t.id, okT = techOk(s, t.id), st;
      if (done) st = '<span class="cl-ok">✓ ' + shortDate(s.tech.done[t.id]) + '</span>';
      else if (cur) st = '<span class="cl-pbar"><s style="width:' + Math.min(100, s.tech.pts / t.cost * 100) + '%"></s></span><i>' + Math.floor(s.tech.pts) + '/' + t.cost + '</i>' + btn('research', 'Stop', ' data-id=""', 'ghost');
      else if (okT) st = btn('research', 'Research · ' + t.cost, ' data-id="' + t.id + '"');
      else st = '<span class="cl-faint">needs ' + t.req.filter(function (q) { return !tech(s, q); }).map(function (q) { return TECH[q].name; }).join(', ') + '</span>';
      h += '<div class="cl-tech' + (done ? ' done' : cur ? ' cur' : '') + '"><div><b>' + esc(t.name) + '</b><span>' + esc(t.info) + '</span></div><div class="cl-ts">' + st + '</div></div>';
    });
    return h;
  }
  function goodsTable(s, where, P, car) {
    var h = '<div class="cl-goods"><div class="cl-gh"><i>Good</i><i>You have</i><i>Sell</i><i>Buy</i></div>';
    GOODS.forEach(function (g) {
      var lot = g.lot, have = s.r[g.id], pr = P[g.id];
      var canSell = have >= lot && (!car || car.purse >= pr.get), canBuy = s.r.coin >= pr.pay && (!car || car.stock[g.id] > 0) && s.r[g.id] + lot <= capsOf(s)[g.id] + 1e-9;
      h += '<div class="cl-gr"><span><b>' + g.name + '</b><u>' + (lot > 1 ? '×' + lot : 'each') + (car ? ' · ' + car.stock[g.id] + ' left' : '') + '</u></span><span class="num">' + fmt(Math.floor(have)) + '</span>' +
        btn('trade', '+' + pr.get + ' coin', ' data-id="' + where + '" data-g="' + g.id + '" data-d="sell"', 'sell', !canSell) +
        btn('trade', '−' + pr.pay + ' coin', ' data-id="' + where + '" data-g="' + g.id + '" data-d="buy"', 'buy', !canBuy) + '</div>';
    });
    return h + '</div>';
  }
  function tradeHtml() {
    var s = S.s, D = Math.floor(s.d), h = '<div class="cl-stats">' + kv('Coin', fmt(Math.floor(s.r.coin))) + '</div>';
    if (s.car) {
      var car = s.car, P = carPrices(s, car, D), def = CARAVANS[car.k];
      h += '<div class="cl-sec"><div class="cl-k">Caravan · ' + esc(car.name) + '</div><p class="cl-note">Here ' + (car.dep - D <= 1 ? 'until tomorrow' : 'for ' + (car.dep - D) + ' more days') + '. They pay well for ' + def.want.map(function (g) { return GOOD[g].name.toLowerCase(); }).join(' and ') +
        ' and sell ' + def.have.map(function (g) { return GOOD[g].name.toLowerCase(); }).join(' and ') + ' cheap. Purse: ' + fmt(car.purse) + ' coin.</p>' + goodsTable(s, 'car', P, car);
      if (car.rare) {
        var ra = RARE[car.rare.id];
        h += '<div class="cl-rare"><div><b>' + esc(ra.name) + '</b><span>' + esc(ra.info) + '</span></div>' + (car.rare.sold ? '<span class="cl-ok">Bought</span>' : btn('rare', 'Buy · ' + car.rare.price + ' coin', '', '', s.r.coin < car.rare.price)) + '</div>';
      }
      h += '</div>';
    } else {
      h += '<p class="cl-note">No caravan in town. Traders come by every couple of weeks, but not in winter. The next is expected around <b>' + shortDate(Math.max(s.nCar, D + 1)) + '</b>.</p>';
    }
    if (working(s, 'market')) {
      h += '<div class="cl-sec"><div class="cl-k">Market · any day</div>';
      h += anyStaff(s, 'market') ? goodsTable(s, 'mkt', mktPrices(s, D), null) : '<p class="cl-note">The market needs a trader at work.</p>';
      h += '</div>';
    } else h += '<p class="cl-note">Build a market to trade any day (at worse prices than a caravan).</p>';
    return h;
  }
  function goalsHtml() {
    var s = S.s, st = s.st, h = '', done = 0;
    GOALS.forEach(function (g) { if (s.goals[g.id] != null) done++; });
    h += '<div class="cl-stats">' + kv('Milestones', done + ' / ' + GOALS.length) + kv('Day', fmt(Math.floor(s.d) + 1)) + kv('Peak', st.peak) + kv('Winters', st.winters) + '</div>';
    h += '<div class="cl-goals">';
    GOALS.forEach(function (g) {
      var got = s.goals[g.id] != null;
      h += '<div class="cl-goal' + (got ? ' got' : '') + '"><b aria-hidden="true">' + (got ? '✓' : '·') + '</b><span><b>' + esc(g.name) + '</b><i>' + esc(g.info) + '</i></span>' + (got ? '<time>' + shortDate(s.goals[g.id]) + '</time>' : '') + '</div>';
    });
    h += '</div><div class="cl-sec"><div class="cl-k">The story so far</div><div class="cl-stats">' +
      kv('Born', st.born) + kv('Joined', st.joined) + kv('Died', st.died) + kv('Harvested', fmt(st.harvest)) + kv('Built', st.built) + kv('Caravans', st.caravans) + kv('Raids held', st.won) + kv('Raids lost', st.lost) + '</div></div>';
    var armed = S.armed === 'new';
    h += '<div class="cl-sec"><div class="cl-k">Colony</div><p class="cl-note">' + esc(s.name) + ', map seed ' + s.seed + '. Founded ' + (s.t0 ? new Date(s.t0).toLocaleDateString() : 'long ago') + '.</p>' +
      '<div class="cl-acts">' + btn('new', armed ? 'Tap again to abandon ' + esc(s.name) : 'Found a new colony…', '', 'danger' + (armed ? ' armed' : '')) + '</div></div>';
    return h;
  }
  function logHtml() {
    var L = S.s.log, h = '<ol class="cl-log">';
    for (var i = L.length - 1; i >= 0; i--) h += '<li class="k-' + esc(L[i].k) + '"><time>' + shortDate(L[i].d) + '</time><span>' + esc(L[i].m) + '</span></li>';
    return h + '</ol>';
  }
  function overviewHtml() {
    var s = S.s, D = Math.floor(s.d), R = rates(s), o = R.o, caps = capsOf(s), h = '';
    h += '<div class="cl-ov">';
    var rows = [
      ['food', o.food + o.harv, o.foodC + o.spoil, 'fish, forage' + (o.harv ? ', harvest' : '') + (seasonOf(D) === 1 ? ', greens' : '') + ' · meals' + (o.tavern ? ', tavern' : '') + ', spoilage'],
      ['wood', o.wood, o.woodC, 'felling, foraging · firewood' + (o.smith ? ', workshop' : '')],
      ['stone', o.stone, o.stoneC, 'quarry' + (o.smith ? ' · workshop' : '')],
      ['tools', o.smith, o.toolsC, 'workshop · wear'],
      ['med', o.med, o.medC, 'healer · the sick'],
      ['coin', o.coin, 0, 'market trader']
    ];
    rows.forEach(function (r) {
      var k = r[0];
      h += '<div class="cl-ovr"><span><b>' + RES_NAME[k] + '</b><u>' + esc(r[3]) + '</u></span><span class="num">' + fmt(Math.floor(s.r[k])) + (k !== 'coin' ? '<i>/' + fmt(caps[k]) + '</i>' : '') + '</span>' +
        '<span class="num up">' + (r[1] >= 0.05 ? '+' + r[1].toFixed(1) : '·') + '</span><span class="num dn">' + (r[2] >= 0.05 ? '−' + r[2].toFixed(1) : '·') + '</span></div>';
    });
    h += '</div>';
    var fd = R.food < 0 ? s.r.food / -R.food : Infinity, wd = R.wood < 0 ? s.r.wood / -R.wood : Infinity;
    h += '<div class="cl-stats">' + kv('Food lasts', isFinite(fd) ? '~' + Math.round(fd) + ' days' : 'growing') + kv('Firewood', o.fire > 0.25 ? (isFinite(wd) ? '~' + Math.round(wd) + ' days' : 'enough') : 'not needed') +
      kv('Beds', housing(s) + ' for ' + s.c.length) + kv('Crops', Math.round(s.b.reduce(function (a, b) { return a + (b.t === 'farm' ? b.crop : 0); }, 0)) + ' in fields') + '</div>';
    var hungry = Math.min(1, s.acc.hunger), cold = Math.min(1, s.acc.cold), mt = moraleTarget(s, D, hungry, cold, Math.max(0, s.c.length - housing(s)));
    h += '<div class="cl-sec"><div class="cl-k">Morale ' + Math.round(s.mor) + ' → ' + Math.round(mt.v) + '</div><div class="cl-parts">' +
      mt.parts.map(function (p) { return '<span class="' + (p[1] > 0 ? 'up' : 'dn') + '">' + esc(p[0]) + ' <b>' + (p[1] > 0 ? '+' : '−') + Math.abs(p[1]) + '</b></span>'; }).join('') + '</div>' +
      '<p class="cl-note">Happy colonists work up to 30% harder; at 55+ families grow, below 20 people start to leave.</p></div>';
    var df = defense(s, D, false);
    h += '<div class="cl-sec"><div class="cl-k">Defense ' + df.fight.toFixed(0) + ' · walls ' + df.walls.toFixed(0) + '</div><p class="cl-note">' +
      plural(df.nM, 'militia', 'militia') + ' (' + df.militia.toFixed(1) + '), ' + plural(df.nG, 'guard') + ' (' + df.guards.toFixed(1) + '), ' + plural(df.nT, 'tower') + ' (' + df.towers.toFixed(1) + '), ' + plural(df.nW, 'wall segment') + '.' +
      (s.raid && s.raid.warned ? ' <b class="cl-bad">' + s.raid.n + ' bandits are coming.</b>' : '') + '</p></div>';
    return h;
  }

  // ---- cards (modal; the colony waits while one is open) ----
  function queueCard(k, d) {
    function same(c) { return c && c.k === k && (k === 'warn' || (k === 'event' && c.d === d)); }
    if (same(S.card) || S.cards.some(same)) return;
    S.cards.push({ k: k, d: d });
    if (!S.card) nextCard();
  }
  function nextCard() {
    if (S.card) return;
    while (S.cards.length) {
      var c = S.cards.shift();
      var html = cardHtml(c);
      if (!html) continue;
      S.card = c;
      S.ovl.innerHTML = '<div class="cl-card" role="dialog" aria-modal="true" aria-label="' + esc(c.k) + '">' + html + '</div>';
      S.ovl.hidden = false;
      S.root.classList.add('cl-dim');
      S.hold = true;
      var b = S.ovl.querySelector('.cl-go');
      if (b && !S.coarse) { try { b.focus({ preventScroll: true }); } catch (e) {} }
      return;
    }
    S.hold = false;
  }
  function hideCard() {
    S.ovl.hidden = true; S.ovl.innerHTML = ''; S.card = null;
    S.root.classList.remove('cl-dim');
    S.hold = false;
    S.s.rt = Date.now();
    nextCard();
    render();
    if (!S.card) { try { S.stage.focus({ preventScroll: true }); } catch (e) {} }
  }
  var ART = [
    '    ^^      T  T     ~~~~',
    '   ^^^^   T  TT T   ~~~~~',
    '  .  H  H   *    =  =  ~~',
    ' ..  H    #####  =  D ~~~'
  ].join('\n');
  function cardHtml(c) {
    var s = S.s, k = c.k, d = c.d, h = '';
    if (k === 'help') {
      return '<div class="cl-title">' + esc(NAME.toUpperCase()) + '</div><pre class="cl-art" aria-hidden="true">' + esc(ART) + '</pre>' +
        (d ? '<p>Six settlers, a campfire and a little food at <b>' + esc(s.name) + '</b>. Help them through the seasons.</p>' : '') +
        '<div class="cl-keys">' +
        '<span><b>Tap the map</b> to look at a tile; <b>Build</b> to place houses, farms, a dock and more on highlighted tiles.</span>' +
        '<span><b>Food, firewood, a roof:</b> farms are sown in spring and harvested in autumn; winter needs stores and wood.</span>' +
        '<span><b>Jobs</b> fill themselves by priority; pick someone’s job in <b>People</b> to keep them there.</span>' +
        '<span><b>Caravans</b> trade, <b>bandits</b> raid (walls, towers and guards help), and events ask you to choose.</span>' +
        '<span><b>While you’re away</b> the colony carries on at a day an hour, up to 3 days. Pause to stop the clock.</span>' +
        '</div><p class="cl-sub">' + (S.coarse ? 'Drag to pan, pinch or −/+ to zoom.' : 'Arrows move the cursor, Enter inspects, B builds, Space pauses, 1/2/4 set the speed.') + '</p>' +
        '<button type="button" class="cl-go" data-a="card-ok">' + (d ? 'Begin' : 'Back to the colony') + '</button>';
    }
    if (k === 'away') {
      var L = awayLines(d.rep);
      return '<div class="cl-title">WHILE YOU WERE GONE</div><p class="cl-sub">' + esc(awayHead(d)) + '</p>' +
        (L.length ? '<ul class="cl-away">' + L.map(function (x) { return '<li class="' + x[0] + '">' + esc(x[1]) + '</li>'; }).join('') + '</ul>' : '<p>All quiet.</p>') +
        '<button type="button" class="cl-go" data-a="card-ok">Back to ' + esc(s.name) + '</button>';
    }
    if (k === 'event') {
      var e = null;
      s.pend.forEach(function (p) { if (p.id === d) e = p; });
      if (!e) return '';
      var E2 = EVENTS[e.k];
      h = '<div class="cl-title">' + esc(E2.title.toUpperCase()) + '</div><p>' + esc(E2.text(s, e)) + '</p><div class="cl-choices">';
      E2.choices.forEach(function (ch, i) {
        var can = choiceOk(s, ch);
        h += '<button type="button" class="cl-go' + (i ? ' alt' : '') + '" data-a="choose" data-id="' + e.id + '" data-n="' + ch.id + '"' + (can ? '' : ' aria-disabled="true"') + '>' + esc(ch.label) + (can ? '' : ' <i>(not enough)</i>') + '</button>';
      });
      return h + '</div><p class="cl-sub">The colony waits while you decide. Later: ' + esc(defLabel(s, e)) + ' after ' + shortDate(e.exp) + '.</p>' +
        '<button type="button" class="cl-lnk" data-a="card-ok">Decide later</button>';
    }
    if (k === 'warn') {
      if (!s.raid || !s.raid.warned) return '';
      var rallied = s.mods.rally === s.raid.at, df = defense(s, s.d, rallied), n0 = s.raid.n, per = df.fight / 4, need = n0 - Math.ceil(n0 * 0.45);
      var odds = per * 2 >= need ? 'Good odds: they should break before long.' : per * 3 >= need ? 'It will be a close fight.' : 'Poor odds: drill the militia, man the towers, raise walls.';
      return '<div class="cl-title cl-bad">RAIDERS SPOTTED</div><p>Lookouts count <b>' + n0 + ' bandits</b> on the road. They will attack tomorrow.</p>' +
        '<div class="cl-stats">' + kv('Bandits', n0) + kv('Defenders', df.nM + df.nG) + kv('Downs/round', '~' + per.toFixed(1)) + kv('Walls', df.walls.toFixed(0)) + '</div>' +
        '<p><b>' + odds + '</b> They flee once ' + need + ' are down.</p>' +
        '<p class="cl-sub">Guards on towers count triple; walls blunt the charge (fewer wounded). Drills give everyone +30%.</p>' +
        (rallied ? '<p class="cl-ok">The militia is drilled and ready.</p>' : '<button type="button" class="cl-go" data-a="rally"' + (s.r.food >= 10 ? '' : ' aria-disabled="true"') + '>Drill the militia · 10 food</button>') +
        '<button type="button" class="cl-go alt" data-a="card-ok">Ready</button>';
    }
    if (k === 'raid') {
      var r = d;
      return '<div class="cl-title ' + (r.won ? 'cl-ok' : 'cl-bad') + '">' + (r.won ? 'RAID REPELLED' : 'RAIDED') + '</div>' +
        '<ol class="cl-rounds">' + r.rounds.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
        (r.dead.length ? '<p class="cl-bad">Fallen: ' + esc(r.dead.join(', ')) + '.</p>' : '') +
        '<button type="button" class="cl-go" data-a="card-ok">' + (r.won ? 'Well fought' : 'Rebuild') + '</button>';
    }
    if (k === 'over') {
      var st = s.st;
      return '<div class="cl-title cl-bad">THE FIRE HAS GONE OUT</div><p>' + esc(s.name) + ' lasted until ' + esc(dateText(s.over)) + '. ' + (st.born ? plural(st.born, 'child was', 'children were') : 'No children were') + ' born there; ' + plural(st.peak, 'colonist') + ' at its busiest.</p>' +
        '<div class="cl-stats">' + kv('Winters', st.winters) + kv('Built', st.built) + kv('Raids held', st.won) + kv('Milestones', Object.keys(s.goals).length) + '</div>' +
        '<button type="button" class="cl-go" data-a="new-yes">Found a new colony</button><button type="button" class="cl-lnk" data-a="card-ok">Look around first</button>';
    }
    return '';
  }
  function defLabel(s, e) {
    var dc = EVENTS[e.k].def(s), lab = '';
    EVENTS[e.k].choices.forEach(function (c) { if (c.id === dc) lab = c.label; });
    return '“' + lab.replace(/ \(.*\)$/, '') + '”';
  }
  function awayHead(d) {
    var days = d.rep.days, txt = days >= 1 ? plural(Math.round(days * 10) / 10 === Math.round(days) ? Math.round(days) : +days.toFixed(1), 'day') + ' passed' : Math.round(days * 24) + ' hours passed';
    return 'You were away ' + fmtAway(d.ms) + '. ' + txt + ' (' + shortDate(d.rep.from) + ' → ' + shortDate(S.s.d) + ')' + (d.rep.clamped ? ', the most the colony runs on its own.' : '.');
  }
  function fmtAway(ms) {
    var m = Math.round(ms / 60000);
    if (m < 60) return plural(m, 'minute');
    var h = Math.round(m / 60);
    if (h < 48) return plural(h, 'hour');
    return plural(Math.round(h / 24), 'day');
  }
  function awayLines(r) {
    var L = [];
    r.seasons.forEach(function (x) { L.push(['', x === 'Winter' ? 'Winter set in.' : x === 'Spring' ? 'Spring came: the colony made it through winter.' : x + ' arrived.']); });
    if (r.harvest >= 1) L.push(['good', 'The harvest came in: +' + Math.round(r.harvest) + ' food.']);
    if (r.rot >= 1) L.push(['bad', Math.round(r.rot) + ' food rotted in the fields.']);
    var built = r.built.filter(function (x) { return x !== 'Wall'; }), walls = r.built.length - built.length;
    if (built.length) L.push(['good', 'Finished: ' + built.join(', ') + '.']);
    if (walls) L.push(['good', plural(walls, 'wall segment') + ' raised.']);
    r.techs.forEach(function (x) { L.push(['good', 'Research done: ' + x + '.']); });
    r.births.forEach(function (x) { L.push(['good', x + ' was born.']); });
    r.grown.forEach(function (x) { L.push(['', x + ' came of age.']); });
    r.deaths.forEach(function (x) { L.push(['bad', x.n + ' died of ' + x.why + '.']); });
    r.left.forEach(function (x) { L.push(['bad', x + ' left the colony.']); });
    if (r.sick) L.push(['bad', plural(r.sick, 'colonist') + ' fell ill.']);
    r.caravans.forEach(function (x) { L.push(['', 'A caravan visited: ' + x + '.']); });
    r.raids.forEach(function (x) { L.push([x.won ? 'good' : 'bad', x.won ? 'Bandits attacked and were driven off.' : 'Bandits broke in and looted the stores.']); });
    r.storms.forEach(function (x) { L.push(['bad', 'A storm damaged the ' + x.toLowerCase() + '.']); });
    if (r.droughts) L.push(['bad', 'A drought slowed the crops.']);
    r.auto.forEach(function (x) { L.push(['', x.title + ': ' + x.msg]); });
    r.goals.forEach(function (x) { L.push(['good', 'Milestone: ' + x + '.']); });
    S.s.pend.forEach(function (e) { if (r.events.indexOf(e.id) >= 0) L.push(['', 'Waiting for you: ' + EVENTS[e.k].title.toLowerCase() + '.']); });
    if (S.s.raid && S.s.raid.warned && r.warns.length) L.push(['bad', 'Bandits are on the road!']);
    return L;
  }

  // ---- the loop ----
  function render() {
    if (!S) return;
    S.lastRates = rates(S.s);
    renderHud(); renderAlerts(); renderTabs(); renderTicker();
    if (S.sheet) renderSheet(false);
    S.placeBar.hidden = !S.placing;
    if (S.placing) renderPlaceBar();
  }
  function react(rep, quiet) {
    if (!rep || !S) return;
    if (rep.days > 0) S.dirty = true;
    rep.warns.forEach(function () { queueCard('warn'); });
    rep.raids.forEach(function (r) { queueCard('raid', r); });
    rep.events.forEach(function (id) { queueCard('event', id); });
    if (rep.over) queueCard('over');
    if (!quiet) {
      if (rep.techs.length) toast('Research complete: ' + rep.techs.join(', '), 'success');
      rep.goals.forEach(function (g) { toast('Milestone: ' + g, 'success'); });
    }
    if (rep.deaths.length) say(rep.deaths.map(function (x) { return x.n + ' died of ' + x.why; }).join('. '));
    else if (rep.births.length) say(rep.births.join(', ') + ' was born');
    if (rep.built.length || rep.techs.length || rep.caravans.length) S.pvKey = '';
  }
  function tick() {
    if (!S) return;
    if (!S.panel.isConnected) { teardown(); return; }   // removed without the core's close
    if (!running()) return;
    var t = Date.now();
    if (S.hold || S.s.over) S.s.rt = t;
    else react(liveTick(S.s, t));
    render();
    draw();
    if (S.dirty && t - S.savedAt > 10000) persist();
  }
  // A popped-out panel lives in another window: timers, frames, keys and visibility follow it there.
  function win() { return (S && S.panel.ownerDocument.defaultView) || window; }
  function running() { return !!S && !S.panel.ownerDocument.hidden && !(Cade.isMinimized && Cade.isMinimized(S.panel)); }
  function startTimer() { if (S && !S.timer) { S.tw = win(); S.timer = S.tw.setInterval(tick, 250); } }
  function stopTimer() { if (S && S.timer) { S.tw.clearInterval(S.timer); S.timer = 0; } }
  function bindWin() {
    unbindWin();
    var w = win(), d = S.panel.ownerDocument;
    S.bound = { w: w, d: d };
    d.addEventListener('visibilitychange', S.onVis);
    d.addEventListener('keydown', S.onKey, true);
    w.addEventListener('pagehide', S.onHide);
    w.addEventListener('resize', S.onResize);
    try { S.ro = new w.ResizeObserver(function () { if (S) S.onResize(); }); S.ro.observe(S.stage); } catch (e) { S.ro = null; }
    stopTimer(); startTimer();
  }
  function unbindWin() {
    var b = S && S.bound;
    if (!b) return;
    b.d.removeEventListener('visibilitychange', S.onVis);
    b.d.removeEventListener('keydown', S.onKey, true);
    b.w.removeEventListener('pagehide', S.onHide);
    b.w.removeEventListener('resize', S.onResize);
    if (S.ro) { S.ro.disconnect(); S.ro = null; }
    S.bound = null;
  }
  // Coming back (open, tab shown, restored): replay the time away and say what happened.
  function welcome(first, opening) {
    var s = S.s, t = Date.now(), ms = t - s.rt;
    var rep = catchUp(s, t);
    var away = !first && rep.days >= 0.25 && ms >= 5 * 60000 && (awayLines(rep).length || rep.days >= 1);
    if (away) queueCard('away', { ms: ms, rep: rep });   // the summary first
    react(rep, away);
    if (opening) {                                        // decisions left for later come back when the colony is reopened
      s.pend.forEach(function (e) { queueCard('event', e.id); });
      if (s.raid && s.raid.warned && s.mods.rally !== s.raid.at) queueCard('warn');
      if (s.over && !rep.over) queueCard('over');
    }
    persist();
  }

  // ---- placement ----
  function startPlacing(t) {
    var d = DEF[t], s = S.s;
    if (d.tech && !tech(s, d.tech)) { toast('The ' + d.name.toLowerCase() + ' needs ' + TECH[d.tech].name + ' research first.'); return; }
    if (d.max && countB(s, t) >= d.max) { toast('You already have ' + (d.max === 1 ? 'one' : d.max) + '.'); return; }
    if (!afford(s, costOf(s, t))) { toast('Not enough materials for a ' + d.name.toLowerCase() + '.'); return; }
    S.placing = t; S.ghost = null; S.pvKey = '';
    closeSheet();
    var pv = placeValid(), any = false;
    for (var i = 0; i < pv.length; i++) if (!pv[i]) { any = true; break; }
    if (!any) { S.placing = null; toast('There’s nowhere to put a ' + d.name.toLowerCase() + ' within reach.'); return; }
    say('Placing ' + d.name + ': tap a highlighted tile.');
    render(); draw();
  }
  function stopPlacing() { S.placing = null; S.ghost = null; S.placeBar.hidden = true; render(); draw(); }
  function renderPlaceBar() {
    var s = S.s, d = DEF[S.placing], g = S.ghost, h;
    if (!g) h = '<span>' + glyph(d.id) + ' <b>' + esc(d.name) + '</b> · ' + costHtml(s, costOf(s, d.id)) + ' · tap a highlighted tile</span>';
    else {
      var why = canPlace(s, d.id, g[0], g[1]), adj = adjOf(s, { t: d.id, x: g[0], y: g[1] }), bonus = '';
      if (['farm', 'dock', 'lumber', 'quarry', 'tower', 'house'].indexOf(d.id) >= 0) bonus = ' · ' + (d.id === 'house' ? 'firewood ' + Math.round(adj.mul * 100) + '%' : (adj.mul >= 1 ? '+' : '−') + Math.round(Math.abs(adj.mul - 1) * 100) + '%') + ' (' + esc(adj.why) + ')';
      h = '<span>' + glyph(d.id) + ' <b>' + esc(d.name) + '</b> at ' + g[0] + ',' + g[1] + (why ? ' · <span class="cl-bad">' + esc(WHY[why]) + '</span>' : bonus) + '</span>' +
        (why ? '' : '<button type="button" class="cl-btn primary" data-a="place-ok">Build</button>');
    }
    h += '<button type="button" class="cl-btn ghost" data-a="place-cancel">Cancel</button>';
    if (h !== S.pbSig) { S.pbSig = h; S.placeBar.innerHTML = h; }
  }
  function plan(t, x, y) {
    var s = S.s, r = place(s, t, x, y);
    if (r.err) { toast(WHY[r.err] || 'Can’t build there.'); return false; }
    buzz(10);
    logMsg(s, s.d, DEF[t].name + ' planned at ' + x + ',' + y + '.', 'build');
    S.dirty = true; S.pvKey = '';
    S.sel = [x, y];
    return true;
  }
  function doPlace(x, y) {
    var t = S.placing;
    if (!plan(t, x, y)) return;
    // walls: keep placing; anything else: done
    if (t === 'wall' && afford(S.s, costOf(S.s, t))) { S.ghost = null; say('Wall placed. Tap another tile, or Cancel.'); render(); draw(); return; }
    stopPlacing();
    persist();
  }

  // ---- input ----
  function tileAt(cx, cy) {
    var r = S.cv.getBoundingClientRect();
    return [Math.floor(S.vx + (cx - r.left) / S.cs), Math.floor(S.vy + (cy - r.top) / S.cs)];
  }
  function tapTile(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (S.placing) {
      var why = canPlace(S.s, S.placing, x, y);
      if (S.ghost && S.ghost[0] === x && S.ghost[1] === y && !why) { doPlace(x, y); return; }
      S.ghost = [x, y];
      if (why) say(WHY[why]);
      render(); draw();
      return;
    }
    S.sel = [x, y];
    openSheet('tile', [x, y]);
    draw();
  }
  function onPointerDown(e) {
    if (!S || e.button > 0) return;
    try { S.stage.focus({ preventScroll: true }); } catch (er) {}
    S.ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
    try { S.cv.setPointerCapture(e.pointerId); } catch (er) {}
    var ids = Object.keys(S.ptrs);
    if (ids.length === 2) {
      var a = S.ptrs[ids[0]], b = S.ptrs[ids[1]];
      S.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zi: S.zi };
      S.drag = null;
    } else if (ids.length === 1) S.drag = { x: e.clientX, y: e.clientY, vx: S.vx, vy: S.vy, moved: false };
  }
  function onPointerMove(e) {
    if (!S || !S.ptrs[e.pointerId]) return;
    var p = S.ptrs[e.pointerId];
    p.x = e.clientX; p.y = e.clientY;
    if (S.pinch) {
      var ids = Object.keys(S.ptrs);
      if (ids.length < 2) return;
      var a = S.ptrs[ids[0]], b = S.ptrs[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), f = d / Math.max(10, S.pinch.d);
      var target = S.pinch.zi + Math.round(Math.log(f) / Math.log(1.3)), r = S.cv.getBoundingClientRect();
      setZoom(target, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    var dr = S.drag;
    if (!dr) return;
    var dx = e.clientX - dr.x, dy = e.clientY - dr.y;
    if (!dr.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
    dr.moved = true;
    S.vx = dr.vx - dx / S.cs; S.vy = dr.vy - dy / S.cs;
    clampView(); requestDraw();
  }
  function onPointerUp(e) {
    if (!S || !S.ptrs[e.pointerId]) return;
    delete S.ptrs[e.pointerId];
    var left = Object.keys(S.ptrs).length;
    if (S.pinch) { if (left < 2) { S.pinch = null; S.drag = null; } return; }
    var dr = S.drag;
    S.drag = null;
    if (dr && !dr.moved && e.type === 'pointerup' && !S.card) { var t = tileAt(e.clientX, e.clientY); tapTile(t[0], t[1]); }
  }
  function onWheel(e) {
    if (!S) return;
    e.preventDefault();
    var r = S.cv.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) { setZoom(S.zi + (e.deltaY < 0 ? 1 : -1), e.clientX - r.left, e.clientY - r.top); return; }
    var k = e.deltaMode === 1 ? 16 : 1;
    S.vx += (e.shiftKey ? e.deltaY : e.deltaX) * k / S.cs; S.vy += (e.shiftKey ? 0 : e.deltaY) * k / S.cs;
    clampView(); requestDraw();
  }
  function moveCursor(dx, dy) {
    var c = S.placing ? (S.ghost || S.sel || [fireOf(S.s).x, fireOf(S.s).y]) : (S.sel || [fireOf(S.s).x, fireOf(S.s).y]);
    var n = [clamp(c[0] + dx, 0, W - 1), clamp(c[1] + dy, 0, H - 1)];
    if (S.placing) S.ghost = n; else S.sel = n;
    ensureVisible(n[0], n[1]);
    var M = mapOf(S.s), b = bAt(S.s, n[0], n[1]);
    say((b ? DEF[b.t].name : TERRAIN[terrainAt(M, n[0], n[1])].name) + ', ' + n[0] + ',' + n[1]);
    if (S.placing) render();
    draw();
  }
  function onKey(e) {
    if (!S || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!S.panel.isConnected) { teardown(); return; }
    if (Cade.isMinimized && Cade.isMinimized(S.panel)) return;
    var t = e.target, inPanel = S.panel.contains(t), doc = S.panel.ownerDocument;
    if (!inPanel && t !== doc.body && t !== doc.documentElement) return;   // typing elsewhere stays there
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && e.key !== 'Escape') return;
    var k = e.key;
    if (k === 'Escape') {
      if (!inPanel && !S.card && !S.sheet && !S.placing) return;
      e.preventDefault(); e.stopPropagation();
      if (S.card) { if (S.card.k !== 'over') hideCard(); }
      else if (S.placing) stopPlacing();
      else if (S.sheet) closeSheet();
      else closePanel();
      return;
    }
    if (!inPanel) return;
    S.kbd = true;
    if (S.card) return;
    var onMap = t === S.stage || t === S.root || t === S.cv;
    if (onMap && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault();
      moveCursor(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0);
      return;
    }
    if (onMap && k === 'Enter') {
      e.preventDefault();
      if (S.placing) {
        var g = S.ghost;
        if (g) tapTile(g[0], g[1]);
        else { g = S.sel || [fireOf(S.s).x, fireOf(S.s).y]; S.ghost = [g[0], g[1]]; render(); draw(); }
        return;
      }
      var c = S.sel || [fireOf(S.s).x, fireOf(S.s).y];
      tapTile(c[0], c[1]);
      return;
    }
    if (t && t.tagName === 'BUTTON' && (k === ' ' || k === 'Enter')) return;
    if (k === ' ' || k === 'p' || k === 'P') { e.preventDefault(); if (!e.repeat) act('spd', null, S.s.paused ? String(S.s.spd) : '0'); return; }
    if (k === '1' || k === '2' || k === '4') { e.preventDefault(); act('spd', null, k); return; }
    if (k === '0') { e.preventDefault(); act('spd', null, '0'); return; }
    if (k === 'b' || k === 'B') { e.preventDefault(); if (S.sheet && S.sheet.k === 'build') closeSheet(); else openSheet('build'); return; }
    if (k === '+' || k === '=') { e.preventDefault(); setZoom(S.zi + 1); return; }
    if (k === '-' || k === '_') { e.preventDefault(); setZoom(S.zi - 1); return; }
  }

  // ---- actions ----
  function act(a, el, v) {
    var s = S.s, id = el ? el.getAttribute('data-id') : null, r;
    if (el && el.getAttribute('aria-disabled') === 'true' && a !== 'tab') {
      if (a === 'trade') toast('Not possible right now.');
      return;
    }
    if (a !== 'remove' && a !== 'new') S.armed = '';
    switch (a) {
      case 'tab':
        if (S.sheet && S.sheet.k === id) closeSheet(); else { if (S.placing) stopPlacing(); openSheet(id); }
        break;
      case 'sheet-x': closeSheet(); break;
      case 'spd':
        if (!S.hold) react(liveTick(s, Date.now()));
        setSpeed(s, +v, Date.now());
        S.dirty = true; say(s.paused ? 'Paused' : 'Speed ' + s.spd + '×'); persist();
        break;
      case 'zoom-in': setZoom(S.zi + 1); break;
      case 'zoom-out': setZoom(S.zi - 1); break;
      case 'home': centerOn(fireOf(s).x, fireOf(s).y); requestDraw(); break;
      case 'overview': if (S.sheet && S.sheet.k === 'overview') closeSheet(); else { if (S.placing) stopPlacing(); openSheet('overview'); } break;
      case 'pick': startPlacing(id); return;
      case 'build-here':
        var sx = S.sheet && S.sheet.x;
        if (!sx) break;
        if (!plan(id, sx[0], sx[1])) break;
        persist();
        openSheet('tile', sx);
        render(); draw();
        return;
      case 'place-ok': if (S.ghost) doPlace(S.ghost[0], S.ghost[1]); return;
      case 'place-cancel': stopPlacing(); return;
      case 'want':
        var b = bById(s, +id);
        if (b) { setWant(s, b.id, b.want + (+el.getAttribute('data-d'))); S.dirty = true; }
        break;
      case 'prio': if (prioritize(s, +id)) { toast('Builders will do this one next.'); S.dirty = true; } break;
      case 'remove':
        if (S.armed !== 'rm' + id) { S.armed = 'rm' + id; break; }
        S.armed = '';
        var bb = bById(s, +id);
        r = removeB(s, +id);
        if (r.ok) { logMsg(s, s.d, DEF[bb.t].name + ' ' + r.was + '.', 'build'); S.dirty = true; S.pvKey = ''; closeSheet(); persist(); }
        break;
      case 'unlock': setLock(s, +id, false); S.dirty = true; break;
      case 'pri': setPri(s, id, +el.getAttribute('data-n')); S.dirty = true; break;
      case 'research':
        r = pickResearch(s, id || null);
        if (r.ok) { S.dirty = true; say(id ? 'Researching ' + TECH[id].name : 'Research stopped'); }
        break;
      case 'trade':
        r = trade(s, id, el.getAttribute('data-g'), el.getAttribute('data-d'), 1);
        if (r.ok) { S.dirty = true; buzz(6); say((r.coin > 0 ? 'Sold for ' : 'Bought for ') + Math.abs(r.coin) + ' coin'); }
        else toast({ coin: 'Not enough coin.', stock: 'They have none left.', purse: 'Their purse is empty.', have: 'You don’t have enough.', room: 'No room in your stores.', nocaravan: 'The caravan has left.', nomarket: 'The market needs a trader.' }[r.err] || 'Can’t trade that.');
        break;
      case 'rare':
        r = buyRare(s);
        if (r.ok) { S.dirty = true; toast(r.msg, 'success'); } else toast(r.err === 'coin' ? 'Not enough coin.' : 'Not available.');
        break;
      case 'new':
        if (S.armed !== 'new') { S.armed = 'new'; break; }
        S.armed = '';
        newColony();
        return;
      case 'new-yes': newColony(); return;
      case 'card-ok': hideCard(); return;
      case 'card-ev': queueCard('event', +id); return;
      case 'card-warn': queueCard('warn'); return;
      case 'card-over': queueCard('over'); return;
      case 'sheet-overview': openSheet('overview'); return;
      case 'sheet-trade': openSheet('trade'); return;
      case 'sheet-tech': openSheet('tech'); return;
      case 'build-house': startPlacing('house'); return;
      case 'choose':
        r = answer(s, +id, el.getAttribute('data-n'));
        if (r.ok) { S.dirty = true; toast(r.msg); hideCard(); persist(); return; }
        if (r.err === 'need') toast('Not enough for that.');
        return;
      case 'rally':
        r = rally(s);
        if (r.ok) { S.dirty = true; hideCard(); toast('The militia drills for tomorrow.'); return; }
        toast(r.err === 'food' ? 'Not enough food.' : 'Nothing to rally for.');
        return;
      case 'help': if (S.card && S.card.k === 'help') hideCard(); else queueCard('help', false); return;
    }
    render(); draw();
  }
  function newColony() {
    var t = Date.now();
    S.s = newSave((Math.random() * 4294967295) >>> 0, t);
    S.sel = null; S.placing = null; S.ghost = null; S.pvKey = ''; S.seenLog = '';
    S.cards = []; if (S.card) { S.card = null; S.ovl.hidden = true; S.ovl.innerHTML = ''; S.root.classList.remove('cl-dim'); }
    closeSheet();
    centerOn(fireOf(S.s).x, fireOf(S.s).y);
    persist();
    queueCard('help', true);
    render(); draw();
  }

  // ---- open / close ----
  function teardown() {
    if (!S) return;
    var s = S;
    try { if (!s.hold) liveTick(s.s, Date.now()); else s.s.rt = Date.now(); if (!s.noSave) sset(SAVE_KEY, JSON.stringify(s.s)); } catch (e) {}
    stopTimer();
    unbindWin();
    if (s.drawQ) { try { win().cancelAnimationFrame(s.drawQ); } catch (e) {} }
    clearTimeout(s.resizeT);
    if (s.themeObs) s.themeObs.disconnect();
    S = null;
    s.cv.width = 0; s.cv.height = 0;
  }
  function closePanel() {
    var p = S ? S.panel : document.getElementById(PANEL_ID), x = p && p.querySelector('.cade-panel-x');
    if (x) { x.click(); if (!S) return; }          // the core's close (also shuts a popped-out window)
    teardown();
    if (p) p.remove();
  }
  function stepSave() { if (!S) return; try { if (!S.hold) react(liveTick(S.s, Date.now())); else S.s.rt = Date.now(); } catch (e) {} persist(); }
  function resync() {
    if (!S) return;
    var raw = sget(SAVE_KEY), o = null;
    if (raw) { try { o = JSON.parse(raw); } catch (e) { o = null; } }
    if (o && +o.seed === S.s.seed && +o.rt > S.s.rt + 1000) { var n = normSave(o); if (n) { S.s = n; S.pvKey = ''; } }   // another tab played on
    welcome(false);
    render(); draw();
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel();
      return;
    }
    var body = '<div class="cl" tabindex="-1">' +
      '<div class="cl-hud"><button type="button" class="cl-res" data-a="overview" aria-label="Stores and needs"></button>' +
      '<div class="cl-bar"><button type="button" class="cl-date" data-a="overview"></button><button type="button" class="cl-pop" data-a="tab" data-id="people"></button>' +
      '<button type="button" class="cl-mood" data-a="overview"></button>' +
      '<span class="cl-spd" role="group" aria-label="Speed"><button type="button" data-a="spd" data-spd="0" aria-label="Pause" title="Pause (Space)">' + IC_PAUSE + '</button>' +
      '<button type="button" data-a="spd" data-spd="1" title="1× · a day a minute">1×</button><button type="button" data-a="spd" data-spd="2" title="2×">2×</button><button type="button" data-a="spd" data-spd="4" title="4×">4×</button></span></div></div>' +
      '<div class="cl-main"><div class="cl-stage" tabindex="0" aria-label="Map. Arrow keys move the cursor, Enter looks at a tile.">' +
      '<canvas class="cl-cv"></canvas><div class="cl-alerts"></div>' +
      '<div class="cl-zoom"><button type="button" data-a="zoom-out" aria-label="Zoom out">−</button><button type="button" data-a="home" aria-label="Back to the campfire" title="Back to the campfire">⌖</button><button type="button" data-a="zoom-in" aria-label="Zoom in">+</button></div>' +
      '<div class="cl-ticker" aria-hidden="true"></div><div class="cl-place" hidden></div><div class="cl-pausedtag" aria-hidden="true">Paused</div></div>' +
      '<div class="cl-sheet" hidden><div class="cl-sh-head"><span class="cl-sh-t"></span><button type="button" class="cl-sh-x" data-a="sheet-x" aria-label="Close">×</button></div><div class="cl-sh-body"></div></div></div>' +
      '<nav class="cl-tabs" role="tablist" aria-label="Colony"></nav>' +
      '<div class="cl-ovl" hidden></div><div class="cl-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, '🏕️ Colony', body);
    var head = p.querySelector('.cade-panel-head'), hb = document.createElement('div');
    hb.className = 'cl-hb';
    hb.innerHTML = '<button type="button" data-a="help" title="How to play" aria-label="How to play">' + IC_HELP + '</button>';
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-popbtn') || p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    var t = Date.now(), ld = loadSave(t), mm = window.matchMedia, ui = {};
    try { ui = JSON.parse(sget(UI_KEY) || '{}') || {}; } catch (e) { ui = {}; }
    var root = p.querySelector('.cl');
    S = {
      panel: p, root: root, stage: root.querySelector('.cl-stage'), cv: root.querySelector('.cl-cv'), resEl: root.querySelector('.cl-res'),
      dateEl: root.querySelector('.cl-date'), popEl: root.querySelector('.cl-pop'), moodEl: root.querySelector('.cl-mood'), spdEl: root.querySelector('.cl-spd'),
      alEl: root.querySelector('.cl-alerts'), tkEl: root.querySelector('.cl-ticker'), placeBar: root.querySelector('.cl-place'), tabsEl: root.querySelector('.cl-tabs'),
      sheetEl: root.querySelector('.cl-sheet'), sheetTitle: root.querySelector('.cl-sh-t'), sheetBody: root.querySelector('.cl-sh-body'),
      ovl: root.querySelector('.cl-ovl'), liveEl: root.querySelector('.cl-live'),
      s: ld.s, noSave: !!ld.newer, dirty: false, savedAt: t, coarse: !!(mm && mm('(pointer: coarse)').matches),
      zi: 2, cs: ZOOMS[2], vx: 0, vy: 0, W: 0, H: 0, k: 1, sel: null, placing: null, ghost: null, sheet: null, cards: [], card: null, hold: false,
      ptrs: {}, drag: null, pinch: null, armed: '', timer: 0, seenLog: ''
    };
    if (ld.newer) toast('This colony was saved by a newer version of the app; playing a fresh one (not saved).', 'error');
    var narrow = window.innerWidth < 600;
    S.zi = ui && ZOOMS[ui.z] ? ui.z : narrow ? 2 : 1;
    S.cs = ZOOMS[S.zi];
    S.ctx = S.cv.getContext('2d');
    p._onClose = teardown;
    var L = S.s.log;
    S.seenLog = logKey(L[L.length - 1]);
    readTheme();
    layout();
    centerOn(fireOf(S.s).x, fireOf(S.s).y);
    if (ld.fresh) { persist(); queueCard('help', true); }
    welcome(ld.fresh, true);
    render(); draw();

    S.onVis = function () {
      if (!S) return;
      if (S.panel.ownerDocument.hidden) stepSave();
      else resync();
    };
    S.onHide = function () { stepSave(); };
    S.onKey = onKey;
    S.onResize = function () {
      if (!S) return;
      clearTimeout(S.resizeT);
      S.resizeT = setTimeout(function () { if (S && running()) { layout(); draw(); } }, 80);
    };
    bindWin();
    p.addEventListener('cade-panel-minimize', function () { if (S && S.panel === p) stepSave(); });
    p.addEventListener('cade-panel-restore', function () {
      if (!S || S.panel !== p) return;
      win().requestAnimationFrame(function () { if (!S || S.panel !== p) return; S.W = 0; layout(); resync(); });
    });
    ['cade-panel-popout', 'cade-panel-popin'].forEach(function (ty) {
      p.addEventListener(ty, function () {
        if (!S || S.panel !== p) return;
        bindWin(); readTheme(); S.W = 0; layout(); draw();
      });
    });
    try {
      S.themeObs = new MutationObserver(function () { if (S) { readTheme(); draw(); } });
      S.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}
    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    hb.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (b && S) act(b.getAttribute('data-a'), b); });
    S.cv.addEventListener('pointerdown', onPointerDown);
    S.cv.addEventListener('pointermove', onPointerMove);
    S.cv.addEventListener('pointerup', onPointerUp);
    S.cv.addEventListener('pointercancel', onPointerUp);
    S.cv.addEventListener('wheel', onWheel, { passive: false });
    S.cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    ['gesturestart', 'gesturechange'].forEach(function (ty) { p.addEventListener(ty, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); });
    root.addEventListener('pointerdown', function (e) { if (S) { S.kbd = false; S.press = S.sheetEl.contains(e.target); S.pressAt = Date.now(); } }, true);
    ['pointerup', 'pointercancel'].forEach(function (ty) {
      root.addEventListener(ty, function () { if (S && S.press) win().setTimeout(function () { if (S) { S.press = false; renderSheet(false); } }, 0); }, true);
    });
    root.addEventListener('click', function (e) {
      if (!S) return;
      S.press = false;                                   // the tap is done: render its result now
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !root.contains(b)) return;
      if (b.hasAttribute('data-spd')) { act('spd', b, b.getAttribute('data-spd')); return; }
      var a = b.getAttribute('data-a');
      if (a) act(a, b);
    });
    root.addEventListener('change', function (e) {
      if (!S) return;
      var el = e.target, a = el.getAttribute('data-a');
      if (a === 'job') {
        var v = el.value, r = setJob(S.s, +el.getAttribute('data-id'), v === 'forager' || v === 'builder' ? v : +v);
        if (r.err) toast(r.err === 'full' ? 'That job is full.' : 'Can’t do that.');
        S.dirty = true; el.blur(); renderSheet(true); render(); draw();
      } else if (a === 'auto') { setAuto(S.s, el.checked); S.dirty = true; renderSheet(true); render(); draw(); }
    });
    win().requestAnimationFrame(function () { if (S && S.panel === p) { S.W = 0; layout(); centerOn(fireOf(S.s).x, fireOf(S.s).y); draw(); } });
    if (!S.coarse) { try { S.stage.focus({ preventScroll: true }); } catch (e) {} }
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Run an ASCII settlement that lives on while you’re away — seasons, jobs, caravans, bandit raids and research',
    icon: '🏕️',
    tags: 'game,sim,idle,colony,settlement,village,city builder,strategy,survival,seasons,farming,trade,caravan,raid,research,ascii',
    open: open,
    _engine: ENGINE   // pure engine, for headless checks (node)
  });
})();
