/* Node tests for the Birding widget: data integrity, fuzzy search, regions and
 * seasons, the identification wizard's ranking and confidence, the sightings log
 * (merge, lists, stats), CSV round-trips and the eBird / iNaturalist parsers.
 * Run: node txt/widgets/birding/birding.test.js */
'use strict';
var M = require('./birding.js');
var RAW = require('./birding-data.js');
var D = M.build(RAW);

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function sp(name) { var s = D.byName[M.norm(name)]; if (!s) throw new Error('no species ' + name); return s; }
function top(q) { var r = M.search(D.list, q, 5); return r.length ? r[0].sp.n : null; }

// ---------------------------------------------------------------------------
// 1. Data integrity
// ---------------------------------------------------------------------------
ok(D.list.length >= 600, 'at least 600 species (' + D.list.length + ')');
eq(RAW.cols.length, 16, '16 columns');
(function () {
  var ids = {}, sci = {};
  RAW.rows.forEach(function (r, i) { eq(String(r).split('|').length, 16, 'row ' + i + ' has 16 fields'); });
  D.list.forEach(function (s) {
    ok(!ids[s.id], 'unique id ' + s.id); ids[s.id] = 1;
    ok(!sci[s.ns], 'unique scientific name ' + s.s); sci[s.ns] = 1;
    ok(/^[A-Z][a-z]+ [a-z]+$/.test(s.s), s.n + ': binomial ' + s.s);
    ok(s.n.length > 2 && s.t.length > 15 && s.v.length > 2 && s.d.length > 2, s.n + ': required text fields');
    ok(M.GROUP[s.g], s.n + ': group ' + s.g);
    ok(s.L >= 7 && s.L <= 300, s.n + ': length ' + s.L);
    ok(s.c.length >= 1 && s.c.every(function (c) { return M.COLOR[c]; }), s.n + ': colors');
    ok(s.m.every(function (m) { return M.MARK[m]; }), s.n + ': marks ' + s.m);
    ok(s.b.length && s.b.every(function (b) { return M.BILL[b]; }), s.n + ': bill ' + s.b);
    ok(s.h.length && s.h.every(function (h) { return M.HABITAT[h]; }), s.n + ': habitats ' + s.h);
    ok(s.a.length && s.a.every(function (a) { return M.BEHAVIOR[a]; }), s.n + ': behaviors ' + s.a);
    ok(s.regions.length && s.regions.every(function (r) { return M.REGION[r] && /^[rswmv]$/.test(s.r[r]); }), s.n + ': ranges');
    ok(s.q >= 1 && s.q <= 5, s.n + ': rarity');
    ok(M.IUCN[s.k], s.n + ': IUCN ' + s.k);
    eq(s.l.length, s.lnames.length, s.n + ': every lookalike resolves');
    ok(s.l.indexOf(s.id) < 0, s.n + ': not its own lookalike');
    ok(!/colour|behaviour|favourite|centre|\bgrey\b(?! plover)/i.test([s.t, s.v, s.d].join(' ')), s.n + ': American spelling');
  });
})();
// Coverage
var na = D.list.filter(function (s) { return s.r.ena || s.r.wna || s.r.sw || s.r.nna; }).length;
var eu = D.list.filter(function (s) { return s.r.eur; }).length;
ok(na >= 450, 'North American coverage ' + na);
ok(eu >= 200, 'European coverage ' + eu);
ok(M.GROUPS.every(function (g) { return D.list.some(function (s) { return s.g === g.id; }); }), 'every group has species');
// Spot checks
eq(sp('Northern Cardinal').s, 'Cardinalis cardinalis', 'cardinal binomial');
eq(sp('Northern Cardinal').z, 3, 'cardinal is robin-sized');
eq(sp('Ruby-throated Hummingbird').z, 1, 'hummingbird is tiny');
eq(sp('Canada Goose').z, 6, 'Canada Goose is huge (100 cm)');
eq(sp('California Condor').k, 'CR', 'condor critically endangered');
ok(sp('American Robin').r.ena === 'r' && sp('Snow Bunting').r.ena === 'w', 'seasons parsed');
eq(sp('Northern Cardinal').code, 'noca', 'alpha code');

// ---------------------------------------------------------------------------
// 2. Fuzzy search
// ---------------------------------------------------------------------------
eq(top('Northern Cardinal'), 'Northern Cardinal', 'exact name');
eq(top('nrthern cardnal'), 'Northern Cardinal', 'typos');
eq(top('cardinal'), 'Northern Cardinal', 'partial');
eq(top('Turdus migratorius'), 'American Robin', 'scientific name');
eq(top('turdus migrat'), 'American Robin', 'partial scientific name');
eq(top('NOCA'), 'Northern Cardinal', '4-letter code');
eq(top('bald eagel'), 'Bald Eagle', 'transposition');
eq(top('blujay'), 'Blue Jay', 'run-together words with a typo');
eq(top('red tail'), 'Red-tailed Hawk', 'hyphenated name, partial words');
eq(top('ruby throated'), 'Ruby-throated Hummingbird', 'hyphen-insensitive');
eq(top('peregrin falcon'), 'Peregrine Falcon', 'typo in a prefix');
ok(M.search(D.list, 'chickadee').length >= 4, 'chickadees');
ok(M.search(D.list, 'warbler').length >= 40, 'warblers');
eq(M.search(D.list, 'xqzv').length, 0, 'nonsense finds nothing');
eq(M.search(D.list, '').length, 0, 'empty query → []');
eq(M.editDist('kitten', 'sitting', 5), 3, 'edit distance');
eq(M.editDist('ab', 'ba', 2), 1, 'transposition costs 1');

// ---------------------------------------------------------------------------
// 3. Regions, seasons, catalog filter
// ---------------------------------------------------------------------------
eq(M.regionsAt(40.7, -74.0)[0], 'ena', 'New York → eastern NA');
eq(M.regionsAt(47.6, -122.3)[0], 'wna', 'Seattle → western NA');
eq(M.regionsAt(32.2, -110.9)[0], 'sw', 'Tucson → Southwest');
eq(M.regionsAt(61.2, -149.9)[0], 'nna', 'Anchorage → boreal');
eq(M.regionsAt(51.5, -0.1)[0], 'eur', 'London → Europe');
eq(M.regionsAt(21.3, -157.8)[0], 'haw', 'Honolulu → Hawaii');
eq(M.regionsAt(-33.9, 151.2)[0], 'aus', 'Sydney → Australasia');
eq(M.regionsAt(-1.3, 36.8)[0], 'afr', 'Nairobi → Africa');
eq(M.regionsAt(35.7, 139.7)[0], 'asi', 'Tokyo → Asia');
eq(M.regionsAt(-12, -77)[0], 'sam', 'Lima → South America');
eq(M.seasonFactor('s', 6), 1, 'summer bird in June');
ok(M.seasonFactor('s', 1) < 0.1, 'summer bird in January');
ok(M.seasonFactor('w', 1) === 1 && M.seasonFactor('w', 7) < 0.1, 'winter bird');
(function () {
  var all = M.filterCatalog(D, {});
  eq(all.length, D.list.length, 'no filter → everything');
  var ena = M.filterCatalog(D, { region: 'ena' });
  ok(ena.length > 250 && ena.length < D.list.length, 'region narrows (' + ena.length + ')');
  ok(ena.every(function (s) { return s.r.ena; }), 'region filter exact');
  var red = M.filterCatalog(D, { colors: ['r', 'k'], region: 'ena', group: 'cardinal' });
  ok(red.some(function (s) { return s.n === 'Northern Cardinal'; }) && red.every(function (s) { return s.c.indexOf('r') >= 0; }), 'color + group filter');
  var sizes = M.filterCatalog(D, { size: 1 });
  ok(sizes.length > 10 && sizes.every(function (s) { return s.L <= 12; }), 'size filter');
  var summerInJan = M.filterCatalog(D, { region: 'ena', season: true, month: 1 });
  ok(!summerInJan.some(function (s) { return s.n === 'Scarlet Tanager'; }) && summerInJan.some(function (s) { return s.n === 'Snow Bunting'; }), 'in-season filter');
  var bySize = M.filterCatalog(D, { sort: 'size' });
  ok(bySize[0].L <= bySize[bySize.length - 1].L, 'sort by size');
  var q = M.filterCatalog(D, { q: 'cardinal', sort: 'match' });
  eq(q[0].n, 'Northern Cardinal', 'search keeps match order');
  var seenIds = {}; seenIds[sp('Blue Jay').id] = '2024-01-01';
  eq(M.filterCatalog(D, { seen: 'seen' }, seenIds).length, 1, 'seen filter');
})();

// ---------------------------------------------------------------------------
// 4. Identification wizard
// ---------------------------------------------------------------------------
(function () {
  var cardinal = { region: 'ena', habitat: 'ur', size: 3, colors: ['r', 'k'], marks: ['cr', 'ms'], bill: 'co', behavior: 'fd', month: 1 };
  var r = M.identify(D, cardinal);
  eq(r.ranked[0].sp.n, 'Northern Cardinal', 'cardinal answers → Northern Cardinal #1');
  ok(r.ranked[0].p >= 0.8, 'cardinal confidence high (' + Math.round(r.ranked[0].p * 100) + '%)');
  ok(r.candidates < 40, 'few candidates left (' + r.candidates + ')');
  var sum = r.ranked.reduce(function (a, x) { return a + x.p; }, 0);
  ok(Math.abs(sum - 1) < 1e-9, 'confidences sum to 100%');
  ok(r.ranked[0].reasons.every(function (x) { return x.ok !== false; }), 'cardinal: no contradictions listed');
  ok(r.ranked[0].reasons.some(function (x) { return /crest/i.test(x.text); }), 'reasons mention the crest');
  // Fewer answers → more spread
  var r2 = M.identify(D, { region: 'ena', colors: ['r'] });
  ok(r2.ranked[0].p < 0.5 && r2.candidates > r.candidates, 'vague answers → low confidence, more candidates');
  // Desert: Pyrrhuloxia when the colors say gray with red
  var r3 = M.identify(D, { region: 'sw', size: 3, colors: ['g', 'r'], marks: ['cr', 'ms'], bill: 'co', habitat: 'de' });
  eq(r3.ranked[0].sp.n, 'Pyrrhuloxia', 'gray-and-red crested desert bird → Pyrrhuloxia');
  // Contradictions drop candidates: the cardinal in Europe
  var r4 = M.identify(D, Object.assign({}, cardinal, { region: 'eur' }));
  ok(r4.ranked[0].sp.n !== 'Northern Cardinal', 'out of range → not #1');
  var card4 = r4.ranked.filter(function (x) { return x.sp.n === 'Northern Cardinal'; })[0];
  ok(card4.hard > 0 && card4.reasons.some(function (x) { return x.ok === false && /Not found/.test(x.text); }), 'range contradiction explained');
  // A contradicting color knocks it down
  var r5 = M.identify(D, Object.assign({}, cardinal, { colors: ['u'] }));
  var c5 = r5.ranked.filter(function (x) { return x.sp.n === 'Northern Cardinal'; })[0];
  ok(c5.hard > 0 && c5.p < 0.5, 'a contradicting color makes the cardinal a candidate no more');
  // Season: Scarlet Tanager in January vs June
  var tJan = M.identify(D, { region: 'ena', colors: ['r', 'k'], size: 2, bill: 'co', month: 1 });
  var tJun = M.identify(D, { region: 'ena', colors: ['r', 'k'], size: 2, bill: 'co', month: 6 });
  function pOf(res, n) { return res.ranked.filter(function (x) { return x.sp.n === n; })[0].p; }
  ok(pOf(tJun, 'Scarlet Tanager') > pOf(tJan, 'Scarlet Tanager') * 5, 'season matters');
  // Other classics
  eq(M.identify(D, { region: 'ena', habitat: 'ur', size: 3, colors: ['u', 'w', 'k'], marks: ['cr'], behavior: 'fd' }).ranked[0].sp.n, 'Blue Jay', 'Blue Jay');
  eq(M.identify(D, { region: 'ena', habitat: 'ur', size: 3, colors: ['g', 'o'], behavior: 'gr', bill: 'th' }).ranked[0].sp.n, 'American Robin', 'American Robin');
  eq(M.identify(D, { region: 'eur', habitat: 'ur', size: 2, colors: ['o', 'b'], behavior: 'gr' }).ranked[0].sp.n, 'European Robin', 'European Robin');
  eq(M.identify(D, { region: 'ena', habitat: 'fw', size: 6, colors: ['g', 'b'], marks: ['ll', 'ln'], bill: 'dg', behavior: 'wa' }).ranked[0].sp.n, 'Great Blue Heron', 'Great Blue Heron');
  // Nearby reports boost a species
  var ctx = { nearby: {}, nearbyCount: 1 }; ctx.nearby[sp('Summer Tanager').id] = 1;
  var base = M.identify(D, { region: 'ena', colors: ['r'], size: 3, month: 6 });
  var boosted = M.identify(D, { region: 'ena', colors: ['r'], size: 3, month: 6 }, ctx);
  ok(pOf(boosted, 'Summer Tanager') > pOf(base, 'Summer Tanager'), 'nearby reports boost');
  // Answer normalization
  var na2 = M.normAnswers({ region: 'xx', size: 9, colors: ['r', 'zz'], month: 13 });
  ok(na2.region === null && na2.size === null && na2.colors.join() === 'r' && na2.month === null, 'answers normalized');
  eq(M.answeredCount(cardinal), 8, 'answered count');
  // Lookalike differences
  var d = M.diffTraits(sp('Northern Cardinal'), sp('Summer Tanager'));
  ok(d.some(function (x) { return /crest/.test(x); }), 'diff mentions the crest');
})();

// ---------------------------------------------------------------------------
// 5. Sightings log: lists, stats, merge
// ---------------------------------------------------------------------------
(function () {
  var L = M.emptyLog(), t0 = 1700000000000;
  var trip = M.addTrip(L, { nm: 'Cape May' }, t0);
  M.addSighting(L, { id: 'a', sp: sp('Blue Jay').id, d: '2023-05-01', n: 2, pl: 'Yard' }, t0);
  M.addSighting(L, { id: 'b', sp: sp('Blue Jay').id, d: '2024-02-03', n: 1 }, t0);
  M.addSighting(L, { id: 'c', sp: sp('Northern Cardinal').id, d: '2024-02-03', n: 3, tr: trip.id }, t0);
  M.addSighting(L, { id: 'd', sp: sp('Snowy Owl').id, d: '2024-12-24', n: 1, tr: trip.id, lat: 39.0, lon: -74.9 }, t0);
  ok(M.addSighting(L, { sp: 'x', d: 'bad' }) === null, 'invalid sighting rejected');
  var life = M.speciesList(L, D);
  eq(life.length, 3, 'life list has 3 species');
  var bj = life.filter(function (e) { return e.sp.n === 'Blue Jay'; })[0];
  ok(bj.first === '2023-05-01' && bj.last === '2024-02-03' && bj.count === 3 && bj.n === 2, 'first/last/count');
  var y24 = M.speciesList(L, D, { year: 2024 });
  eq(y24.length, 3, '2024 year list');
  ok(!y24.filter(function (e) { return e.sp.n === 'Blue Jay'; })[0].life, 'Blue Jay in 2024 is not a lifer');
  ok(y24.filter(function (e) { return e.sp.n === 'Snowy Owl'; })[0].life, 'Snowy Owl is a lifer');
  var ts = M.tripStats(L, D, trip.id);
  ok(ts.species === 2 && ts.lifers === 2 && ts.birds === 4 && ts.days === 2, 'trip stats');
  var st = M.stats(L, D, { year: '2024' });
  ok(st.life === 3 && st.year === 3 && st.sightings === 4 && st.birds === 7, 'stats totals');
  eq(st.rarest[0].sp.n, 'Snowy Owl', 'rarest seen');
  eq(st.recent[0].sp.n, 'Snowy Owl', 'most recent lifer');
  eq(st.months[1], 2, 'February: 2 species');
  ok(st.byFamily.length === 3 && st.byFamily.every(function (f) { return f.n === 1 && f.of > 0; }), 'by family');
  eq(M.stats(L, D, { region: 'aus' }).life, 0, 'region-scoped stats (none of these is Australasian)');
  eq(M.years(L).join(), '2024,2023', 'years');
  // delete
  M.removeSighting(L, 'a', t0 + 1);
  eq(M.speciesList(L, D).filter(function (e) { return e.sp.n === 'Blue Jay'; })[0].first, '2024-02-03', 'deleted sighting drops out');
  M.removeTrip(L, trip.id, t0 + 2);
  ok(!M.live(L.t).length && !L.s.some(function (s) { return s.tr; }), 'deleting a trip unlinks its sightings');
  // merge: newest edit wins, tombstones propagate, unions
  var A = M.emptyLog(), B = M.emptyLog();
  M.addSighting(A, { id: 'x', sp: sp('Blue Jay').id, d: '2024-01-01', n: 1 }, 100);
  M.addSighting(B, { id: 'x', sp: sp('Blue Jay').id, d: '2024-01-01', n: 5 }, 200);
  M.addSighting(B, { id: 'y', sp: sp('American Robin').id, d: '2024-01-02', n: 1 }, 150);
  M.addSighting(A, { id: 'z', sp: sp('Mallard').id, d: '2024-01-03', n: 1 }, 100);
  M.removeSighting(A, 'z', 300);
  var C = M.merge(A, B), C2 = M.merge(B, A);
  eq(C.s.filter(function (s) { return s.id === 'x'; })[0].n, 5, 'newest edit wins');
  eq(M.live(C.s).length, 2, 'tombstone respected, union kept');
  ok(M.same(C, C2), 'merge is order-independent');
  ok(M.same(M.normalize(JSON.parse(JSON.stringify(M.serialize(C)))), C), 'serialize round-trip');
  eq(M.normalize({ s: [{ id: 'q', sp: 'blue-jay', d: '2024-1-1' }, 'junk', null], t: 5 }).s.length, 0, 'normalize drops bad rows');
})();

// ---------------------------------------------------------------------------
// 6. CSV
// ---------------------------------------------------------------------------
(function () {
  var L = M.emptyLog();
  M.addTrip(L, { id: 't1', nm: 'Big Day, "Spring"' }, 1);
  M.addSighting(L, { id: 'a', sp: sp('Blue Jay').id, d: '2024-05-01', n: 2, pl: 'Park, north end', no: '=SUM(A1)', tr: 't1' }, 1);
  M.addSighting(L, { id: 'b', sp: sp('Wood Thrush').id, d: '2024-05-02', n: 1, no: 'line one\nline two' }, 1);
  var csv = M.toCSV(L, D);
  ok(/^date,common_name,scientific_name,count/.test(csv), 'CSV header');
  ok(csv.indexOf("'=SUM(A1)") > 0, 'formula injection neutralized');
  var rows = M.parseCSV(csv);
  eq(rows.length, 3, 'CSV parses back (header + 2)');
  eq(rows[1][4], 'Park, north end', 'quoted comma');
  eq(rows[2][8], 'line one\nline two', 'quoted newline');
  var back = M.fromCSV(csv, D);
  eq(back.sightings.length, 2, 'round-trip sightings');
  eq(back.trips[0], 'Big Day, "Spring"', 'round-trip trip name');
  var L2 = M.emptyLog(), r = M.importInto(L2, back);
  eq(r.added, 2, 'import adds');
  eq(M.importInto(L2, M.fromCSV(csv, D)).dup, 2, 'reimport skips duplicates');
  eq(M.speciesList(L2, D, { trip: M.live(L2.t)[0].id }).length, 1, 'imported trip linked');
  // eBird "My Data" style columns + US dates + unknown species
  var eb = 'Common Name,Scientific Name,Count,Location,Date\nNorthern Cardinal,Cardinalis cardinalis,X,Backyard,2023-03-04\nMade-up Bird,Fakus birdus,1,Somewhere,2023-03-04\nBlue Jay,,3,Woods,3/5/2023\n';
  var e2 = M.fromCSV(eb, D);
  eq(e2.sightings.length, 2, 'eBird-style CSV');
  eq(e2.skipped, 1, 'unknown species skipped');
  eq(e2.sightings[1].d, '2023-03-05', 'US date parsed');
  eq(e2.sightings[0].n, 1, '"X" count → 1');
})();

// ---------------------------------------------------------------------------
// 7. Nearby parsers (mocked API responses)
// ---------------------------------------------------------------------------
(function () {
  var p = { lat: 42.4436, lon: -76.5019, radius: 80, days: 45 };
  var u = M.ebirdURL('recent', p);
  ok(u.indexOf('https://api.ebird.org/v2/data/obs/geo/recent?lat=42.44&lng=-76.50') === 0 && /dist=50/.test(u) && /back=30/.test(u), 'eBird URL clamps dist/back');
  ok(/recent\/notable\?.*detail=simple/.test(M.ebirdURL('notable', p)), 'notable URL');
  ok(/ref\/hotspot\/geo\?.*fmt=json/.test(M.ebirdURL('hotspots', p)), 'hotspot URL');
  var iu = M.inatURL('counts', p, Date.UTC(2026, 11, 11));
  ok(/observations\/species_counts\?taxon_id=3&lat=42\.444&lng=-76\.502&radius=50&d1=2026-11-1\d/.test(iu), 'iNat URL ' + iu);
  var ebird = [
    { speciesCode: 'norcar', comName: 'Northern Cardinal', sciName: 'Cardinalis cardinalis', locId: 'L1', locName: 'Stewart Park', obsDt: '2026-12-10 08:14', howMany: 2, lat: 42.46, lng: -76.50, obsValid: true, obsReviewed: false },
    { speciesCode: 'x', comName: 'duck sp.', sciName: 'Anatinae sp.', obsDt: '2026-12-10 08:00' },
    { speciesCode: 'domgoo1', comName: 'Domestic goose sp. (Domestic type)', sciName: 'Anser sp. (Domestic type)' },
    { speciesCode: 'zzz', comName: 'Mystery Bird', sciName: 'Mysterius avis', obsDt: '2026-12-09 10:00' }
  ];
  var items = M.parseEbird(ebird, D, false);
  eq(items.length, 2, 'spuhs and domestics skipped');
  ok(items[0].id === sp('Northern Cardinal').id && items[0].count === 2 && items[0].loc === 'Stewart Park', 'eBird row matched to catalog');
  eq(items[1].id, null, 'unknown species kept unmatched');
  var notable = M.parseEbird([ebird[0], Object.assign({}, ebird[0], { obsDt: '2026-12-11 07:00', locName: 'Elsewhere' })], D, true);
  ok(notable.length === 1 && notable[0].reports === 2 && notable[0].loc === 'Elsewhere', 'notable reports collapse to newest');
  eq(M.parseEbird({ error: 'x' }, D).length, 0, 'non-array eBird response');
  var counts = M.parseInatCounts({ total_results: 3, results: [
    { count: 13, taxon: { rank: 'species', name: 'Turdus migratorius', preferred_common_name: 'American Robin', default_photo: { square_url: 'https://x/s.jpg' } } },
    { count: 2, taxon: { rank: 'species', name: 'Ixoreus naevius', preferred_common_name: 'Varied Thrush' } },
    { count: 1, taxon: { rank: 'genus', name: 'Turdus' } }
  ] }, D);
  eq(counts.length, 2, 'iNat species only');
  eq(counts[0].obs, 13, 'iNat count');
  var obs = M.parseInatObs({ results: [
    { observed_on: '2026-12-10', time_observed_at: '2026-12-10T09:30:00-05:00', place_guess: 'Ithaca, NY', location: '42.46,-76.50', uri: 'https://www.inaturalist.org/observations/1', taxon: { rank: 'species', name: 'Turdus migratorius' } },
    { observed_on: '2026-12-01', place_guess: 'Older', taxon: { rank: 'species', name: 'Turdus migratorius' } }
  ] }, D);
  var comb = M.combineInat(counts, obs, D, 'ena');
  ok(comb[0].date.indexOf('2026-12-10') === 0 && comb[0].loc === 'Ithaca, NY', 'latest obs merged');
  ok(comb[1].notable && !comb[0].notable, 'Varied Thrush in the East is notable');
  var hs = M.parseHotspots([{ locId: 'L1', locName: 'A', lat: 1, lng: 2, numSpeciesAllTime: 100 }, { locId: 'L2', locName: 'B', lat: 1, lng: 2, numSpeciesAllTime: 250, latestObsDt: '2026-12-01 10:00' }, null]);
  ok(hs.length === 2 && hs[0].name === 'B' && hs[0].latest === '2026-12-01', 'hotspots sorted');
  var cache = { at: Date.now(), lat: 42.44, lon: -76.50, items: items };
  var nb = M.nearbyIds(cache, 42.5, -76.5);
  ok(nb && nb.n === 1 && nb.ids[sp('Northern Cardinal').id], 'nearby ids for the wizard');
  eq(M.nearbyIds(cache, 51.5, 0), null, 'far-away cache ignored');
  eq(M.nearbyIds(Object.assign({}, cache, { at: Date.now() - 20 * 864e5 }), 42.5, -76.5), null, 'stale cache ignored');
  ok(Math.abs(M.distKm(40.7128, -74.006, 51.5074, -0.1278) - 5570) < 30, 'haversine');
})();

// ---- Nearby sources: key format, toggles, merging ----
(function () {
  ok(M.validEbirdKey('d43f06a8-00ad-4f7c-ad19-689d5c6f6c18'), 'UUID-style eBird key accepted');
  ok(M.validEbirdKey('jfekjedvescr'), 'classic 12-char eBird key accepted');
  ok(!M.validEbirdKey('not a key!'), 'spaces/punctuation rejected');
  ok(!M.validEbirdKey('ab'), 'too short rejected');
  var s = M.nearbySources(false, true, false); ok(!s.ebird && s.inat, 'no key → iNaturalist only');
  s = M.nearbySources(true, true, false); ok(s.ebird && !s.inat, 'key → eBird by default');
  s = M.nearbySources(true, true, true); ok(s.ebird && s.inat, 'both on');
  s = M.nearbySources(true, false, false); ok(!s.ebird && s.inat, 'both off → iNaturalist pops on');
  var eb = [{ id: 'a', name: 'A', sci: 'Aus bus', date: '2026-01-02 08:00', notable: true }], na = [{ id: 'a', name: 'A', sci: 'Aus bus', obs: 7, date: '2026-01-03 09:00', loc: 'Park' }, { id: null, name: 'B', sci: 'Cus dus', obs: 2 }];
  var m = M.mergeSources(eb, na);
  eq(m.length, 2, 'merged by species');
  ok(m[0].notable && m[0].obs === 7 && m[0].date === '2026-01-03 09:00' && m[0].srcs.join() === 'ebird,inat', 'merged fields');
})();

console.log((fails ? 'FAILED ' + fails + ' of ' : 'OK — ') + checks + ' checks');
if (fails) process.exit(1);
