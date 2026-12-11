/* Node tests for the Crystals widget: data integrity, fuzzy and color search, filters,
 * wizard ranking and contradictions, lookalike notes, collections (merge, stats,
 * import/export) and the procedural swatches.
 * Run: node txt/widgets/crystals/crystals.test.js */
'use strict';
var M = require('./crystals.js');
var RAW = require('./crystals-data.js');
var D = M.build(RAW);

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function ids(res, n) { return res.slice(0, n || 5).map(function (r) { return r.e.id; }); }
function top(q, f) { var r = M.search(D, q, f || null, 'rel'); return r.length ? r[0].e.id : null; }
function enumOk(list, vocab) { var m = {}; vocab.forEach(function (v) { m[v.id] = 1; }); return list.every(function (x) { return m[x]; }); }

// ---------------------------------------------------------------------------
// 1. Data integrity
// ---------------------------------------------------------------------------
ok(D.list.length >= 400, 'at least 400 entries (' + D.list.length + ')');
(function () {
  var seen = {}, names = {};
  var byType = {};
  RAW.entries.forEach(function (r) {
    ok(/^[a-z0-9-]+$/.test(r.id), 'id slug ' + r.id);
    ok(!seen[r.id], 'unique id ' + r.id); seen[r.id] = 1;
    ok(!names[r.n.toLowerCase()], 'unique name ' + r.n); names[r.n.toLowerCase()] = 1;
    ok(typeof r.n === 'string' && r.n.length > 1, r.id + ': name');
    if (r.p) ok(!!seen[r.p] || RAW.entries.some(function (x) { return x.id === r.p; }), r.id + ': parent resolves (' + r.p + ')');
    ok(r.p !== r.id, r.id + ': not its own parent');
    byType[r.t] = (byType[r.t] || 0) + 1;
  });
  ['min', 'var', 'rck', 'org', 'gls', 'syn'].forEach(function (t) { ok(byType[t] >= 5, 'type ' + t + ' well represented (' + byType[t] + ')'); });
  ok(byType.var >= 100, '100+ varieties');
})();
D.list.forEach(function (e) {
  ok(M.MAP.type[e.t], e.id + ': type ' + e.t);
  if (e.t === 'var') ok(!!e.p && !!D.byId[e.p], e.id + ': variety has a parent');
  ok(e.h && e.h[0] >= 1 && e.h[1] <= 10 && e.h[0] <= e.h[1], e.id + ': hardness range sane ' + JSON.stringify(e.h));
  ok(e.sg && e.sg[0] > 0.2 && e.sg[1] < 25 && e.sg[0] <= e.sg[1], e.id + ': SG sane ' + JSON.stringify(e.sg));
  ok(M.MAP.system[e.cs], e.id + ': crystal system ' + e.cs);
  ok(e.c.length && enumOk(e.c, M.COLORS), e.id + ': colors valid');
  ok(e.lu.length && enumOk(e.lu, M.LUSTERS), e.id + ': lusters valid');
  ok(e.tr.length && enumOk(e.tr, M.TRANS), e.id + ': transparency valid');
  ok(enumOk(e.pt, M.PATTERNS), e.id + ': patterns valid ' + e.pt);
  ok(e.hb.length && enumOk(e.hb, M.HABITS), e.id + ': habits valid ' + e.hb);
  ok(e.fm.length && enumOk(e.fm, M.FORMATIONS), e.id + ': formation valid');
  ok(e.cf.every(function (c) { return M.CARE[c]; }), e.id + ': care flags valid');
  ok(e.ch.every(function (c) { return M.MAP.chakra[c]; }), e.id + ': chakras valid');
  ok(e.zo.every(function (z) { return M.ZODIAC[z]; }), e.id + ': zodiac valid');
  ok(e.r >= 1 && e.r <= 5, e.id + ': rarity 1–5');
  ok(e.mg === 0 || e.mg === 1 || e.mg === 2, e.id + ': magnetism code');
  ok(typeof e.raw === 'string' && e.raw.length > 5, e.id + ': raw look');
  ok(typeof e.pol === 'string' && e.pol.length > 5, e.id + ': polished look');
  ok(typeof e.hi === 'string' && e.hi.length > 20, e.id + ': history');
  ok(typeof e.fx === 'string' && e.fx.length > 15, e.id + ': formation text');
  ok(typeof e.loc === 'string' && e.loc.length > 2, e.id + ': localities');
  ok(typeof e.st === 'string' && e.st.length > 2, e.id + ': streak');
  ok(e.lk.every(function (k) { return D.byId[k] && k !== e.id; }), e.id + ': lookalikes resolve ' + e.lk);
  if (e.sw) ok(e.sw.every(function (h) { return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h); }), e.id + ': swatch hex');
});
Object.keys(D.diffs).forEach(function (k) { var p = k.split('|'); ok(D.byId[p[0]] && D.byId[p[1]], 'diff pair resolves ' + k); });
ok(Object.keys(D.diffs).length >= 50, '50+ hand-written lookalike notes');
// spot facts
eq(D.byId.diamond.h[0], 10, 'diamond hardness 10');
eq(D.byId.talc === undefined, true, 'no stray ids');
eq(D.byId.calcite.h[0], 3, 'calcite hardness 3');
eq(D.byId.fluorite.h[0], 4, 'fluorite hardness 4');
eq(D.byId.amethyst.p, 'quartz', 'amethyst → quartz');
eq(D.byId.amethyst.h[0], 7, 'amethyst inherits hardness from quartz');
eq(D.byId.amethyst.f, 'SiO₂', 'amethyst inherits formula');
eq(D.byId['rose-quartz'].cs, 'trg', 'rose quartz inherits crystal system');
eq(D.byId.magnetite.mg, 2, 'magnetite strongly magnetic');
ok(D.byId.malachite.cf.indexOf('tox') >= 0 && D.byId.malachite.cf.indexOf('dus') >= 0, 'malachite dust warning');
ok(D.byId.cinnabar.cf.indexOf('tox') >= 0, 'cinnabar toxic');
ok(/howlite/i.test(D.byId.turquoise.fk), 'turquoise fakes mention dyed howlite');
ok(/glass/i.test(D.byId.opalite.hi + D.byId.opalite.fk), 'opalite is glass');
ok(/heat/i.test(D.byId.citrine.fk + D.byId.citrine.fx), 'citrine heat treatment noted');
ok(D.byId.kunzite.cf.indexOf('sun') >= 0, 'kunzite fades in sun');
ok(D.byId.uraninite.cf.indexOf('rad') >= 0, 'uraninite radioactive');
eq(D.byId.calcite.fizz, 2, 'calcite fizzes');
eq(D.byId.quartz.fizz, 0, 'quartz does not fizz');
ok(D.byId.quartz.kids.indexOf('amethyst') >= 0, 'quartz lists amethyst as child');
ok(D.countries.indexOf('Brazil') >= 0 && D.countries.indexOf('Madagascar') >= 0, 'countries list');
ok(D.byId.labradorite.reg.na && D.byId.labradorite.reg.eu, 'regions from localities');

// ---------------------------------------------------------------------------
// 2. Search
// ---------------------------------------------------------------------------
eq(top('amethist'), 'amethyst', 'typo amethist');
eq(top('amythest'), 'amethyst', 'alias amythest');
eq(top('tigers eye'), 'tigers-eye', 'tigers eye');
eq(top("tiger's eye"), 'tigers-eye', 'tiger’s eye with apostrophe');
eq(top('tigereye'), 'tigers-eye', 'tigereye no space');
eq(top('labrodorite'), 'labradorite', 'labrodorite → labradorite');
eq(top('rodochrosite'), 'rhodochrosite', 'rodochrosite');
eq(top('turqoise'), 'turquoise', 'turqoise');
eq(top('obsidion'), 'obsidian', 'obsidion');
eq(top('lapis'), 'lapis-lazuli', 'lapis');
eq(top('fools gold'), 'pyrite', 'fools gold → pyrite');
eq(top('heliotrope'), 'bloodstone', 'heliotrope alias');
eq(top('moldovite'), 'moldavite', 'moldovite');
eq(top('ROSE QUARTZ'), 'rose-quartz', 'case-insensitive');
eq(top('paraiba'), 'paraiba-tourmaline', 'paraiba without accent');
eq(top('haüyne'), 'hauyne', 'diacritics');
(function () {
  var blue = M.search(D, 'blue', null, 'rel');
  ok(blue.length > 30, 'color word "blue" returns many');
  ok(blue.slice(0, 25).every(function (r) { return r.e.c.indexOf('blu') >= 0 || /blue/.test(r.e.sn); }), 'top "blue" results are blue');
  var gs = M.search(D, 'green stone', null, 'rel');
  ok(gs.length > 10 && gs.slice(0, 10).every(function (r) { return r.e.c.indexOf('grn') >= 0; }), '"green stone" → green stones');
  var pq = M.search(D, 'pink quartz', null, 'rel');
  eq(pq[0].e.id, 'rose-quartz', 'pink quartz → rose quartz');
  var br = M.search(D, 'brazil', null, 'rel');
  ok(br.length > 20 && br.every(function (r) { return /brazil/i.test(r.e.loc + r.e.a); }), 'locality search "brazil"');
  ok(M.search(D, 'xqzv', null, 'rel').length === 0, 'nonsense finds nothing');
  ok(M.search(D, 'heart chakra', null, 'rel').slice(0, 10).every(function (r) { return r.e.ch.indexOf('H') >= 0 || /heart/.test(r.e.sn + r.e.weak); }), 'heart chakra search');
})();
// filters
(function () {
  var r = M.search(D, '', { colors: ['pur'], hMin: 6 }, 'az');
  ok(r.length > 5 && r.every(function (x) { return x.e.c.indexOf('pur') >= 0 && x.e.h[1] >= 6; }), 'color + hardness filter');
  ok(ids(r, 400).indexOf('amethyst') >= 0 && ids(r, 400).indexOf('fluorite') < 0, 'purple & ≥6 has amethyst, not fluorite');
  var rr = M.search(D, '', { rarity: [5] }, 'az');
  ok(rr.length >= 15 && rr.every(function (x) { return x.e.r === 5; }), 'rarity filter');
  ok(M.search(D, '', { types: ['org'] }, 'az').every(function (x) { return x.e.t === 'org'; }), 'type filter');
  ok(M.search(D, '', { chakras: ['T'] }, 'az').every(function (x) { return x.e.ch.indexOf('T') >= 0; }), 'chakra filter');
  ok(M.search(D, '', { country: 'Madagascar' }, 'az').length > 20, 'country filter');
  ok(M.search(D, '', { effects: ['lab'] }, 'az').some(function (x) { return x.e.id === 'labradorite'; }), 'effect filter');
  var hard = M.search(D, '', null, 'hard');
  eq(hard[0].e.id, 'diamond', 'hardest first is diamond');
  var rare = M.search(D, '', null, 'rare');
  eq(rare[0].e.r, 5, 'rarest first');
})();

// ---------------------------------------------------------------------------
// 3. Identification wizard
// ---------------------------------------------------------------------------
function idTop(A) { return M.identify(D, A, { limit: 10 }); }
(function () {
  var R = idTop({ form: 'raw', color: ['pur'], tr: 't', lu: 'vit', pat: ['sol'], shape: 'hex', hard: 'd', heft: 'normal', mag: 'no', fizz: 'no' });
  eq(R.ranked[0].e.id, 'amethyst', 'amethyst description → amethyst #1');
  ok(R.ranked[0].p >= 0.6, 'amethyst confidence high (' + Math.round(R.ranked[0].p * 100) + '%)');
  ok(R.ranked[0].why.some(function (w) { return w.v > 0 && /Hardness/.test(w.t); }), 'reasons mention hardness');

  var C = idTop({ form: 'raw', color: ['wht', 'clr'], tr: 'tl', lu: 'vit', shape: 'rho', hard: 'd' });
  var calc = C.ranked.filter(function (r) { return r.e.id === 'calcite'; })[0];
  ok(!calc, 'scratches glass: calcite not in top 10');
  var full = M.identify(D, { hard: 'd' }, { limit: 500 });
  var c2 = full.ranked.filter(function (r) { return r.e.id === 'calcite'; })[0];
  ok(c2 && c2.hard > 0 && c2.p < 0.005, 'scratches glass flags calcite as contradicted');
  var calcOk = idTop({ form: 'raw', color: ['wht', 'clr'], tr: 'tl', lu: 'vit', shape: 'rho', hard: 'b', fizz: 'yes' });
  ok(ids(calcOk.ranked, 3).indexOf('calcite') >= 0 || ids(calcOk.ranked, 3).indexOf('optical-calcite') >= 0, 'coin-soft fizzy rhomb → calcite in top 3 (' + ids(calcOk.ranked, 3) + ')');

  var Mg = idTop({ color: ['blk'], tr: 'o', lu: 'met', mag: 'strong' });
  eq(Mg.ranked[0].e.id, 'magnetite', 'magnetic black metallic → magnetite (' + ids(Mg.ranked, 4) + ')');
  var hm = idTop({ color: ['slv', 'gry'], tr: 'o', lu: 'met', mag: 'no', streak: 'red' });
  eq(hm.ranked[0].e.id, 'hematite', 'red streak, metallic, non-magnetic → hematite (' + ids(hm.ranked, 4) + ')');
  var py = idTop({ form: 'raw', color: ['gld'], lu: 'met', shape: 'cub', hard: 'd', streak: 'blk' });
  eq(py.ranked[0].e.id, 'pyrite', 'brassy metallic cubes → pyrite (' + ids(py.ranked, 4) + ')');
  var go = idTop({ form: 'raw', color: ['gld'], lu: 'met', shape: 'nug', hard: 'b', heft: 'vheavy', streak: 'yel' });
  eq(go.ranked[0].e.id, 'gold', 'soft very heavy yellow nugget → gold (' + ids(go.ranked, 4) + ')');
  var lab = idTop({ form: 'tumbled', color: ['gry', 'blu'], tr: 'o', pat: ['lab'] });
  eq(lab.ranked[0].e.id, 'labradorite', 'gray with blue flash → labradorite (' + ids(lab.ranked, 4) + ')');
  var op = idTop({ form: 'tumbled', color: ['wht'], pat: ['poc'], heft: 'light' });
  eq(op.ranked[0].e.id, 'opal', 'white play-of-color → opal (' + ids(op.ranked, 4) + ')');
  var rq = idTop({ form: 'tumbled', color: ['pnk'], tr: 'tl', lu: 'vit', pat: ['sol'], hard: 'd' });
  eq(rq.ranked[0].e.id, 'rose-quartz', 'pink translucent hard → rose quartz (' + ids(rq.ranked, 4) + ')');
  var tg = idTop({ form: 'tumbled', color: ['gld', 'brn'], tr: 'o', lu: 'sil', pat: ['chat'] });
  eq(tg.ranked[0].e.id, 'tigers-eye', 'golden silky shimmer → tiger’s eye (' + ids(tg.ranked, 4) + ')');
  var ob = idTop({ form: 'raw', color: ['blk'], tr: 'tl', lu: 'vit', pat: ['sol'], shape: 'msv', hard: 'c', heft: 'normal' });
  eq(ob.ranked[0].e.id, 'obsidian', 'black glassy, knife-scratchable → obsidian (' + ids(ob.ranked, 4) + ')');
  var am = idTop({ form: 'tumbled', color: ['yel', 'org'], tr: 't', lu: 'res', heft: 'vlight', hard: 'a' });
  ok(ids(am.ranked, 2).indexOf('amber') >= 0 && am.ranked[0].e.id !== 'sulfur', 'feather-light resinous honey → amber in top 2 (' + ids(am.ranked, 4) + ')');

  // weak evidence favors common stones: just "purple" → a common one leads
  var weak = idTop({ color: ['pur'] });
  ok(weak.ranked[0].e.r <= 2, 'weak evidence → common stone first (' + weak.ranked[0].e.id + ')');
  ok(weak.ranked[0].p < 0.5, 'weak evidence → low confidence (' + Math.round(weak.ranked[0].p * 100) + '%)');
  // probabilities are a distribution
  var all = M.identify(D, { color: ['grn'], tr: 'o' }, { limit: 1000 });
  var sum = all.ranked.reduce(function (s, r) { return s + r.p; }, 0);
  ok(Math.abs(sum - 1) < 1e-6, 'confidences sum to 1');
  ok(all.candidates < all.total && all.candidates > 10, 'candidate count narrows');
  eq(M.identify(D, {}).answered, 0, 'no answers counted');
  // hidden trade-name varieties are not candidates
  ok(!M.identify(D, {}, { limit: 1000 }).ranked.some(function (r) { return r.e.nw; }), 'nw entries excluded');
  ok(!M.identify(D, {}, { limit: 1000 }).ranked.some(function (r) { return r.e.id === 'garnet'; }), 'groups with species excluded');
  // contradiction severity
  var s1 = M.scoreEntry(D, D.byId.quartz, { hard: 'a' });
  ok(s1.hard === 1 && s1.s < 0, 'fingernail-soft contradicts quartz');
  var s2 = M.scoreEntry(D, D.byId.gypsum, { hard: 'a' });
  ok(s2.hard === 0 && s2.why[0].v > 0, 'fingernail-soft fits gypsum');
})();

// distinguishing notes
(function () {
  var t = M.distinguish(D, D.byId['rose-quartz'], D.byId.rhodochrosite);
  ok(/knife|scratch/i.test(t[0]), 'rose quartz vs rhodochrosite hand note');
  var auto = M.distinguish(D, D.byId.galena, D.byId.sphalerite);
  ok(auto.some(function (x) { return /Weight|Streak/.test(x); }), 'auto distinguish galena/sphalerite: ' + auto.join(' | '));
  var mg = M.distinguish(D, D.byId.magnetite, D.byId.hematite);
  ok(mg.some(function (x) { return /magnet/i.test(x); }), 'magnetite/hematite mention magnet');
  var inh = M.distinguish(D, D.byId['clear-quartz'], D.byId.glass);
  ok(inh.length >= 1 && /bubbles/.test(inh.join(' ')), 'clear quartz vs glass note');
})();

// ---------------------------------------------------------------------------
// 4. Collections
// ---------------------------------------------------------------------------
(function () {
  var c = M.normalizeColl(null);
  eq(c.cols.length, 2, 'default collections');
  eq(c.cols[1].kind, 'wish', 'default wishlist');
  c.items.push({ id: 'a', c: 'main', s: 'amethyst', fm: 'cluster', pr: 25, t: 10 });
  c.items.push({ id: 'b', c: 'main', s: 'painite', pr: 400.5, t: 11 });
  c.items.push({ id: 'w', c: 'wish', s: 'opal', t: 12 });
  c.items.push({ id: 'z', c: 'nope', s: 'quartz', t: 13 });
  c = M.normalizeColl(c);
  eq(c.items.filter(function (i) { return i.id === 'z'; })[0].c, 'main', 'orphan item moves to main');
  var st = M.collStats(D, c, 'main');
  eq(st.count, 3, 'stats count');
  eq(st.species, 3, 'stats species');
  eq(st.value, 425.5, 'stats total value');
  eq(st.rarest.id, 'painite', 'rarest owned');
  ok(st.byColor.pur >= 1 && st.byChakra.C >= 1, 'stats by color and chakra');
  var own = M.ownedMap(c, 'own'), wish = M.ownedMap(c, 'wish');
  ok(own.amethyst && !own.opal && wish.opal, 'owned vs wishlist maps');
  // merge: newest wins, tombstones delete
  var a = JSON.parse(JSON.stringify(c)), b = JSON.parse(JSON.stringify(c));
  a.items[0].nk = 'Old'; a.items[0].t = 20;
  b.items[0].nk = 'New'; b.items[0].t = 30;
  b.del.b = 50;
  b.items.push({ id: 'n', c: 'main', s: 'ruby', t: 40 });
  var m = M.mergeColl(a, b);
  eq(m.items.filter(function (i) { return i.id === 'a'; })[0].nk, 'New', 'merge keeps newest edit');
  ok(!m.items.some(function (i) { return i.id === 'b'; }), 'merge applies deletion');
  ok(m.items.some(function (i) { return i.id === 'n'; }), 'merge keeps additions');
  ok(M.sameColl(M.mergeColl(m, m), m), 'merge idempotent');
  ok(M.sameColl(M.mergeColl(a, b), M.mergeColl(b, a)), 'merge commutative');
  // export / import
  var ex = M.exportColl(m);
  eq(ex.app, 'cade-crystals', 'export tag');
  var im = M.importColl(M.normalizeColl(null), JSON.stringify(ex));
  eq(im.items.length, m.items.length, 'import round trip');
  var threw = false; try { M.importColl(m, '{"foo":1}'); } catch (e) { threw = true; }
  ok(threw, 'import rejects foreign JSON');
  // garbage tolerance
  var g = M.normalizeColl({ cols: 'x', items: [null, { id: 5 }, { id: 'q', s: 'quartz', pr: 'abc', dt: 'yesterday' }] });
  eq(g.items.length, 1, 'normalize drops junk');
  eq(g.items[0].pr, null, 'bad price → null'); eq(g.items[0].dt, '', 'bad date → empty');
})();

// ---------------------------------------------------------------------------
// 5. Swatches
// ---------------------------------------------------------------------------
(function () {
  var shapes = {}, pats = {};
  D.list.forEach(function (e) {
    var p = M.swatchParams(e);
    shapes[p.shape] = 1; pats[p.pattern] = 1;
    ok(p.pal.length === 3 && p.pal.every(function (h) { return /^#[0-9a-f]{3,6}$/i.test(h); }), e.id + ': palette');
  });
  ok(Object.keys(shapes).length >= 10, 'many raw shapes used (' + Object.keys(shapes).join(',') + ')');
  ok(Object.keys(pats).length >= 14, 'many patterns used (' + Object.keys(pats).join(',') + ')');
  eq(M.swatchParams(D.byId.pyrite).shape, 'cube', 'pyrite raw = cubes');
  eq(M.swatchParams(D.byId.pyrite).metal, true, 'pyrite metallic');
  eq(M.swatchParams(D.byId.amethyst).shape, 'geode', 'amethyst variety raw = geode');
  eq(M.swatchParams(D.byId.opal).pattern, 'poc', 'opal play-of-color');
  eq(M.swatchParams(D.byId.labradorite).pattern, 'lab', 'labradorite flash');
  eq(M.swatchParams(D.byId.sapphire).facet, true, 'transparent gem faceted when polished');
  var a1 = M.svgPolished(M.swatchParams(D.byId.agate), 64), a2 = M.svgPolished(M.swatchParams(D.byId.agate), 64);
  ok(/^<svg[\s\S]*<\/svg>$/.test(a1) && a1.length > 300, 'polished svg');
  eq(a1.replace(/id="[a-z0-9]+p\d+"|#[a-z0-9]+p\d+|url\(#[a-z0-9]+p\d+\)/g, ''), a2.replace(/id="[a-z0-9]+p\d+"|#[a-z0-9]+p\d+|url\(#[a-z0-9]+p\d+\)/g, ''), 'swatch deterministic');
  ok(!/NaN|undefined/.test(D.list.map(function (e) { var s = M.swatchParams(e); return M.svgRaw(s, 40) + M.svgPolished(s, 40); }).join('')), 'no NaN/undefined in any svg');
})();

// ---------------------------------------------------------------------------
// 6. Helpers
// ---------------------------------------------------------------------------
eq(M.norm("Tiger’s Eye!"), 'tigers eye', 'norm');
eq(M.lev('amethist', 'amethyst', 2), 1, 'lev 1');
eq(M.lev('ab', 'ba', 2), 1, 'lev transposition');
eq(M.fmtRange([5.5, 6]), '5.5–6', 'fmtRange');

console.log((fails ? 'FAILED ' + fails + ' of ' : 'OK — ') + checks + ' checks');
process.exit(fails ? 1 : 0);
