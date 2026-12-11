/* Node tests for the Crystals widget (data schema v2): data integrity, fuzzy search and
 * filters, the Quick and Lab identification wizards (Bayesian ranking, adaptive question
 * order, family grouping, safety), detail helpers (flags, energy, depth, timeline),
 * collections (merge, stats, import/export) and the fallback SVG swatches.
 * Run: node txt/widgets/crystals/crystals.test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var M = require('./crystals.js');
var RAW = require('./crystals-data.js');
var D = M.build(RAW);

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function ids(res, n) { return res.slice(0, n || 5).map(function (r) { return r.e.id; }); }
function top(q, f) { var r = M.search(D, q, f || null, 'rel'); return r.length ? r[0].e.id : null; }
function enumOk(list, vocab) { var m = {}; vocab.forEach(function (v) { m[v.id] = 1; }); return list.every(function (x) { return m[x]; }); }
function arr(v) { return Array.isArray(v) ? v : String(v == null ? '' : v).split(/[\s,]+/).filter(Boolean); }
function lineage(id) { var out = [], e = D.byId[id]; while (e && out.indexOf(e.id) < 0) { out.push(e.id); e = e.p && D.byId[e.p]; } return out; }

// ---------------------------------------------------------------------------
// 0. The generated data file loads like the browser loads it
// ---------------------------------------------------------------------------
(function () {
  var src = fs.readFileSync(path.join(__dirname, 'crystals-data.js'), 'utf8');
  ok(/schema v2/.test(src.slice(0, 400)), 'data header names schema v2');
  var sb = { window: {} }; sb.self = sb.window;
  vm.runInNewContext(src, sb.window, { filename: 'crystals-data.js' });
  var W = sb.window.__cadeCrystalsData;
  ok(W && W.v === 2 && W.entries.length === RAW.entries.length, 'browser global __cadeCrystalsData (v2, same entries)');
  eq(RAW.v, 2, 'module export is v2');
  var D2 = M.build(W); ok(D2.list.length === D.list.length, 'browser copy builds');
})();

// ---------------------------------------------------------------------------
// 1. Data integrity (schema v2)
// ---------------------------------------------------------------------------
ok(D.list.length >= 550, 'at least 550 entries (' + D.list.length + ')');
var RS_RANGE = { 1: [0, 20], 2: [21, 40], 3: [41, 60], 4: [61, 80], 5: [81, 100] };
(function () {
  var seen = {}, names = {}, byType = {}, complete = 0, eligible = 0;
  var all = {}; RAW.entries.forEach(function (r) { all[r.id] = r; });
  RAW.entries.forEach(function (r) {
    ok(/^[a-z0-9-]+$/.test(r.id), 'id slug ' + r.id);
    ok(!seen[r.id], 'unique id ' + r.id); seen[r.id] = 1;
    ok(!names[r.n.toLowerCase()], 'unique name ' + r.n); names[r.n.toLowerCase()] = 1;
    if (r.p) ok(!!all[r.p], r.id + ': parent resolves (' + r.p + ')');
    ok(r.p !== r.id, r.id + ': not its own parent');
    byType[r.t] = (byType[r.t] || 0) + 1;
    if (r.rs != null) {
      ok(r.rs === Math.round(r.rs) && r.rs >= 0 && r.rs <= 100, r.id + ': rs 0–100');
      if (r.r) ok(r.rs >= RS_RANGE[r.r][0] && r.rs <= RS_RANGE[r.r][1], r.id + ': rs ' + r.rs + ' agrees with r ' + r.r);
    }
    if (r.sh != null) ok(r.sh >= 0 && r.sh <= 100, r.id + ': sh 0–100');
    if (r.v != null) ok([1, 2, 3, 4, 5].indexOf(r.v) >= 0, r.id + ': value tier 1–5');
    if (r.vp != null) ok(typeof r.vp === 'string' && r.vp.length > 3, r.id + ': vp text');
    if (Array.isArray(r.hi)) ok(r.hi.length >= 1 && r.hi.length <= 6 && r.hi.every(function (h) { return typeof h === 'string' && h.length > 8; }), r.id + ': history bullets');
    if (r.en) ok(r.en.length === 2 && r.en.every(function (x) { return x >= -2 && x <= 2; }), r.id + ': energy in [-2, 2]');
    if (r.dp) ok(r.dp.length === 2 && r.dp[0] <= r.dp[1] && r.dp[0] >= -1 && r.dp[1] <= 3000, r.id + ': depth range ' + JSON.stringify(r.dp));
    if (r.tc) ok(r.tc.length === 2 && r.tc[0] <= r.tc[1] && r.tc[1] <= 10000, r.id + ': temperature range ' + JSON.stringify(r.tc));
    if (r.fs) ok(Array.isArray(r.fs) && r.fs.length >= 2 && r.fs.length <= 6, r.id + ': formation steps');
    if (Array.isArray(r.loc)) ok(r.loc.every(function (l) { return Array.isArray(l) && (l[0] === '**' || !!M.ISO[l[0]]); }), r.id + ': loc ISO codes ' + JSON.stringify(r.loc.map(function (l) { return l[0]; })));
    if (r.sw) ok(arr(r.sw).every(function (h) { return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(h); }), r.id + ': swatch hex');
    if (r.mj) ok(Array.isArray(r.mj) && r.mj.length >= 1 && r.mj.length <= 6, r.id + ': major associations');
    if (!r.nw) {
      eligible++;
      var e = D.byId[r.id];
      if (r.rs != null && r.sh != null && r.v != null && r.vp && Array.isArray(r.hi) && e.locs.length && e.fos.length) complete++;
    }
  });
  ['min', 'var', 'rck', 'org', 'gls', 'syn'].forEach(function (t) { ok(byType[t] >= 5, 'type ' + t + ' well represented (' + byType[t] + ')'); });
  ok(complete / eligible >= 0.95, 'v2 fields complete for 95%+ of wizard entries (' + complete + '/' + eligible + ')');
})();
D.list.forEach(function (e) {
  ok(M.MAP.type[e.t], e.id + ': type ' + e.t);
  if (e.t === 'var') ok(!!e.p && !!D.byId[e.p], e.id + ': variety has a parent');
  ok(e.h && e.h[0] >= 1 && e.h[1] <= 10 && e.h[0] <= e.h[1], e.id + ': hardness range sane ' + JSON.stringify(e.h));
  ok(e.sg && e.sg[0] > 0.2 && e.sg[1] < 25 && e.sg[0] <= e.sg[1], e.id + ': SG sane ' + JSON.stringify(e.sg));
  ok(e.c.length && enumOk(e.c, M.COLORS), e.id + ': colors valid');
  ok(e.lu.length && enumOk(e.lu, M.LUSTERS), e.id + ': lusters valid');
  ok(e.tr.length && enumOk(e.tr, M.TRANS), e.id + ': transparency valid');
  ok(enumOk(e.pt, M.PATTERNS), e.id + ': patterns valid ' + e.pt);
  ok(e.ch.every(function (c) { return M.MAP.chakra[c]; }), e.id + ': chakras valid');
  ok(e.zo.every(function (z) { return M.ZODIAC[z]; }), e.id + ': zodiac valid');
  ok(e.r >= 1 && e.r <= 5, e.id + ': rarity 1–5');
  ok(e.rsc >= 0 && e.rsc <= 100, e.id + ': rarity score 0–100');
  ok(e.v >= 1 && e.v <= 5, e.id + ': value tier');
  ok(e.mg === 0 || e.mg === 1 || e.mg === 2, e.id + ': magnetism code');
  ok(e.lk.every(function (k) { return D.byId[k] && k !== e.id; }), e.id + ': lookalikes resolve ' + e.lk);
  ok(e.hist.every(function (h) { return typeof h === 'string' && h.length > 3; }), e.id + ': history bullets');
  ok(e.locs.every(function (l) { return l[0] === '' || l[0] === '**' || M.ISO[l[0]]; }), e.id + ': locality codes');
  ok(e.fos.every(function (f) { return M.MAP.fo[f]; }), e.id + ': forms sold valid ' + e.fos);
  if (!e.nw) ok(e.fos.length > 0, e.id + ': has forms sold (inherited or derived)');
});
Object.keys(D.diffs).forEach(function (k) { var p = k.split('|'); ok(D.byId[p[0]] && D.byId[p[1]], 'diff pair resolves ' + k); });
ok(Object.keys(D.diffs).length >= 150, '150+ hand-written lookalike notes (' + Object.keys(D.diffs).length + ')');
// spot facts
eq(D.byId.diamond.h[0], 10, 'diamond hardness 10');
eq(D.byId.calcite.h[0], 3, 'calcite hardness 3');
eq(D.byId.fluorite.h[0], 4, 'fluorite hardness 4');
eq(D.byId.amethyst.p, 'quartz', 'amethyst → quartz');
eq(D.byId.amethyst.h[0], 7, 'amethyst inherits hardness from quartz');
eq(D.byId['red-jasper'].p, 'jasper', 'red jasper → jasper');
eq(D.byId.magnetite.mg, 2, 'magnetite strongly magnetic');
ok(D.byId.malachite.cf.indexOf('tox') >= 0, 'malachite dust warning');
ok(/howlite/i.test(D.byId.turquoise.fk), 'turquoise fakes mention dyed howlite');
ok(/heat/i.test(D.byId.citrine.fk + D.byId.citrine.fx), 'citrine heat treatment noted');
ok(D.byId.uraninite.cf.indexOf('rad') >= 0, 'uraninite radioactive');
eq(D.byId.calcite.fizz, 2, 'calcite fizzes strongly');
eq(D.byId.quartz.fizz, 0, 'quartz does not fizz');
ok(D.byId.quartz.kids.indexOf('amethyst') >= 0, 'quartz lists amethyst as child');
ok(D.byId.diamond.v >= 4 && D.byId['clear-quartz'].v <= 2, 'value tiers: diamond high, clear quartz low');
ok(D.byId.painite.rsc > 90 && D.byId['clear-quartz'].rsc < 15, 'rarity scores: painite rare, clear quartz common');
ok(D.byId.labradorite.reg.na && D.byId.labradorite.isos.FI, 'labradorite: Canada region and Finland');
ok(D.countries.some(function (c) { return c.code === 'BR' && c.name === 'Brazil' && c.n > 50; }), 'country list with counts');
ok(D.byId.amethyst.maj.length >= 2 && D.byId.amethyst.min.length >= 1, 'amethyst major/minor associations');

// flags and localities
eq(M.flag('BR'), '🇧🇷', 'flag BR → Brazilian flag');
eq(M.flag('**'), '🌍', 'flag ** → globe');
eq(M.countryName('MG'), 'Madagascar', 'country name MG');
eq(M.isoOfName('USA'), 'US', 'ISO of USA');
eq(M.isoOfName('Democratic Republic of the Congo'), 'CD', 'ISO of DR Congo');
(function () {
  var L = M.parseLoc('Brazil (Minas Gerais, Bahia), Madagascar; USA (Arkansas), worldwide');
  eq(L.length, 4, 'v1 locality string parsed into 4 places');
  eq(L[0][0] + '|' + L[0][1], 'BR|Minas Gerais, Bahia', 'v1 locality keeps area');
  eq(L[3][0], '**', 'worldwide → **');
  eq(M.parseLoc([['ZM', 'Kalomo']])[0][2], 'Zambia', 'v2 locality pair resolved');
})();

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
eq(top('lapis'), 'lapis-lazuli', 'lapis → the real lapis, not a trade name');
eq(top('fools gold'), 'pyrite', 'fools gold → pyrite');
eq(top('heliotrope'), 'bloodstone', 'heliotrope alias');
eq(top('moldovite'), 'moldavite', 'moldovite');
eq(top('ROSE QUARTZ'), 'rose-quartz', 'case-insensitive');
eq(top('paraiba'), 'paraiba-tourmaline', 'paraiba without accent');
eq(top('haüyne'), 'hauyne', 'diacritics');
(function () {
  var blue = M.search(D, 'blue', null, 'rel');
  ok(blue.length > 30, 'color word "blue" returns many');
  ok(blue.slice(0, 20).every(function (r) { return r.e.c.indexOf('blu') >= 0 || /blue/.test(r.e.sn); }), 'top "blue" results are blue');
  var pq = M.search(D, 'pink quartz', null, 'rel');
  eq(pq[0].e.id, 'rose-quartz', 'pink quartz → rose quartz');
  var br = M.search(D, 'madagascar', null, 'rel');
  ok(br.length > 20 && br.slice(0, 20).every(function (r) { return r.e.isos.MG || /madagascar/.test(r.e.sn + ' ' + r.e.keys.join(' ')); }), 'country-name search "madagascar"');
  var za = M.search(D, 'zambia', null, 'rel').slice(0, 6).map(function (r) { return r.e.id; });
  ok(za.indexOf('emerald') >= 0 || za.indexOf('malachite') >= 0, 'locality search "zambia" (' + za + ')');
  ok(M.search(D, 'xqzv', null, 'rel').length === 0, 'nonsense finds nothing');
  var hc = M.search(D, 'heart chakra', null, 'rel');
  ok(hc.length > 20 && hc.slice(0, 10).every(function (r) { return r.e.ch.indexOf('H') >= 0; }), 'heart chakra search');
  ok(ids(hc, 10).indexOf('rose-quartz') >= 0, 'heart chakra → rose quartz near top');
  var pr = M.search(D, 'protection', null, 'rel');
  ok(pr.slice(0, 10).every(function (r) { return /protect/.test(norm2(r.e.maj.concat(r.e.min).join(' ') + ' ' + r.e.weak)); }), 'major association search "protection"');
  // trade / fraud names from fk are searchable
  var fake = D.list.filter(function (e) { return e.trade.length; });
  ok(fake.length > 20, 'many entries have quoted trade names (' + fake.length + ')');
  var hit = 0; fake.slice(0, 40).forEach(function (e) { if (ids(M.search(D, e.trade[0], null, 'rel'), 8).indexOf(e.id) >= 0) hit++; });
  ok(hit >= 30, 'trade names find their entry (' + hit + '/40)');
})();
function norm2(s) { return M.norm(s); }
// filters
(function () {
  var r = M.search(D, '', { colors: ['pur'], hMin: 6 }, 'az');
  ok(r.length > 5 && r.every(function (x) { return x.e.c.indexOf('pur') >= 0 && x.e.h[1] >= 6; }), 'color + hardness filter');
  ok(ids(r, 600).indexOf('amethyst') >= 0 && ids(r, 600).indexOf('fluorite') < 0, 'purple & ≥6 has amethyst, not fluorite');
  var rr = M.search(D, '', { rarity: [5] }, 'az');
  ok(rr.length >= 15 && rr.every(function (x) { return x.e.r === 5; }), 'rarity filter');
  var vv = M.search(D, '', { value: [5] }, 'az');
  ok(vv.length >= 10 && vv.every(function (x) { return x.e.v === 5; }), 'value tier filter');
  ok(ids(vv, 600).indexOf('diamond') >= 0 || D.byId.diamond.v !== 5, 'value $$$$$ includes diamond');
  var rs = M.search(D, '', { rsMin: 40, rsMax: 60 }, 'az');
  ok(rs.length > 10 && rs.every(function (x) { return x.e.rsc >= 40 && x.e.rsc <= 60; }), 'rarity score range filter');
  ok(M.search(D, '', { types: ['org'] }, 'az').every(function (x) { return x.e.t === 'org'; }), 'type filter');
  ok(M.search(D, '', { chakras: ['T'] }, 'az').every(function (x) { return x.e.ch.indexOf('T') >= 0; }), 'chakra filter');
  var mg = M.search(D, '', { country: 'MG' }, 'az');
  ok(mg.length > 20 && mg.every(function (x) { return x.e.isos.MG; }), 'country filter by ISO code');
  ok(M.search(D, '', { effects: ['lab'] }, 'az').some(function (x) { return x.e.id === 'labradorite'; }), 'effect filter');
  eq(M.search(D, '', null, 'hard')[0].e.h[0], 10, 'hardest first has hardness 10');
  var rare = M.search(D, '', null, 'rare'); ok(rare[0].e.rsc >= rare[5].e.rsc && rare[0].e.rsc >= 95, 'rarest first by score');
  eq(M.search(D, '', null, 'value')[0].e.v, 5, 'most valuable first');
})();

// ---------------------------------------------------------------------------
// 3. Identification wizards
// ---------------------------------------------------------------------------
function idf(A, mode) { return M.identify(D, A, { limit: 12, mode: mode || 'quick' }); }
function rankOf(R, id) { for (var i = 0; i < R.ranked.length; i++) if (R.ranked[i].e.id === id) return i; return 99; }
(function () {
  // Red Jasper, a specific variety, outranks the generic parent Jasper when color matches
  var rj = idf({ form: 'tum', color: 'brick', src: 'shop', tr: 5, dist: 'sol', lu: 'vit' });
  eq(rj.ranked[0].e.id, 'red-jasper', 'brick-red opaque tumble → Red Jasper #1 (' + ids(rj.ranked, 4) + ')');
  ok(rankOf(rj, 'red-jasper') < rankOf(rj, 'jasper'), 'Red Jasper above generic Jasper');
  eq(rj.leader.e.id, 'red-jasper', 'leader is the specific variety, not the generic family');
  eq(rj.families[0].key, 'jasper', 'results grouped: jasper family first');
  ok(rj.families[0].members[0].e.id === 'red-jasper' && rj.families[0].p > 0.25, 'jasper family led by red jasper (' + Math.round(rj.families[0].p * 100) + '%)');

  var am = idf({ form: 'pt', color: 'purple', src: 'shop', tr: 70, lu: 'vit', shape: 'hex', heft: 47 });
  ok(ids(am.ranked, 2).indexOf('amethyst') >= 0, 'purple hexagonal point → amethyst top 2 (' + ids(am.ranked, 4) + ')');
  var rq = idf({ form: 'tum', color: 'ppink', src: 'shop', tr: 50, lu: 'vit', dist: 'sol', grain: 'none' });
  ok(ids(rq.ranked, 2).indexOf('rose-quartz') >= 0, 'pale pink translucent → rose quartz top 2 (' + ids(rq.ranked, 4) + ')');
  var te = idf({ form: 'tum', color: 'gold', src: 'shop', tr: 0, lu: 'sil', fx: ['chat'], color2: ['brn'] });
  eq(te.ranked[0].e.id, 'tigers-eye', 'golden silky shimmer → tiger’s eye (' + ids(te.ranked, 4) + ')');
  ok(te.ranked[0].p > 0.6, 'tiger’s eye confident (' + Math.round(te.ranked[0].p * 100) + '%)');
  var lb = idf({ form: 'tum', color: 'dgray', src: 'shop', tr: 5, fx: ['lab'], color2: ['blu'] });
  ok(ids(lb.ranked, 2).indexOf('labradorite') >= 0, 'gray with blue flash → labradorite top 2 (' + ids(lb.ranked, 4) + ')');
  var sn = idf({ form: 'tum', color: 'black', src: 'shop', tr: 5, dist: 'spk', color2: ['wht'], lu: 'vit', grain: 'none' });
  ok(ids(sn.ranked, 2).indexOf('snowflake-obsidian') >= 0, 'glassy black with white flakes → snowflake obsidian top 2 (' + ids(sn.ranked, 4) + ')');
  var mal = idf({ form: 'tum', color: 'green', src: 'shop', tr: 0, dist: 'bnd', heft: 65 });
  eq(mal.ranked[0].e.id, 'malachite', 'banded green heavy → malachite (' + ids(mal.ranked, 4) + ')');
  var py = idf({ form: 'rw', color: 'gold', src: 'shop', lu: 'met', shape: 'cub', heft: 78, mag: 'none' });
  eq(py.ranked[0].e.id, 'pyrite', 'brassy metallic heavy cubes, not magnetic → pyrite (' + ids(py.ranked, 4) + ')');
  ok(py.ranked[0].p > 0.7, 'pyrite confident');
  var mgt = idf({ form: 'rw', color: 'black', src: 'shop', lu: 'met', magS: 'strong', streak: 'blk' }, 'lab');
  ok(lineage(mgt.ranked[0].e.id).indexOf('magnetite') >= 0, 'Lab: strong magnet + black streak → magnetite (' + ids(mgt.ranked, 4) + ')');
  ok(rankOf(mgt, 'hematite') > 3, 'Lab: hematite not near the top for black streak + strong magnet');
  var cal = idf({ form: 'rw', color: 'white', src: 'shop', tr: 60, lu: 'vit', fizz: 'strong', hard: 'c', shape: 'rho', dbl: 'yes' }, 'lab');
  ok(lineage(cal.leader.e.id).indexOf('calcite') >= 0 || cal.leader.e.id === 'calcite', 'Lab: fizzes + knife-scratched rhomb → calcite family (' + cal.leader.e.id + ': ' + ids(cal.ranked, 4) + ')');
  ok(cal.ranked.slice(0, 3).every(function (r) { return r.e.fizz > 0; }), 'Lab: top fizz-answer candidates all fizz');
  var qz = idf({ form: 'rw', color: 'clear', src: 'shop', tr: 90, lu: 'vit', fizz: 'none', hard: 'd', shape: 'hex' }, 'lab');
  ok(lineage(qz.ranked[0].e.id).indexOf('quartz') >= 0, 'Lab: no fizz, scratches glass, hexagonal → quartz (' + ids(qz.ranked, 4) + ')');
  ok(rankOf(qz, 'calcite') > 10, 'Lab: calcite drops when it does not fizz and scratches glass');

  // contradictions penalize but never zero out
  var full = M.identify(D, { hard: 'e', fizz: 'none' }, { limit: 2000, mode: 'lab' });
  var c2 = full.ranked.filter(function (r) { return r.e.id === 'calcite'; })[0];
  ok(c2 && c2.p > 0 && c2.p < 0.002 && c2.hard > 0, 'contradicted calcite is unlikely but not impossible');
  // weak evidence favors common stones; probabilities are a distribution
  var weak = idf({ color: 'purple' });
  ok(weak.ranked[0].e.rsc <= 40 && weak.ranked[0].p < 0.5, 'weak evidence → common stone, low confidence (' + weak.ranked[0].e.id + ')');
  var all = M.identify(D, { color: 'green', tr: 0 }, { limit: 2000 });
  ok(Math.abs(all.ranked.reduce(function (s, r) { return s + r.p; }, 0) - 1) < 1e-6, 'confidences sum to 1');
  ok(!all.ranked.some(function (r) { return r.e.nw; }), 'hidden trade-name entries excluded');
  eq(M.identify(D, {}).answered, 0, 'no answers counted');
  ok(rj.ranked[0].why.length >= 3 && rj.ranked[0].why.some(function (w) { return w.v > 0; }), 'results explain why');
  var dj = M.distinguish(D, D.byId['red-jasper'], D.byId.carnelian);
  ok(dj.length >= 1, 'how to tell red jasper from carnelian');
})();

// adaptive question flow: simulate a user answering truthfully
function answerFor(q, e, A) {
  if (q.id === 'src') return 'shop';
  if (q.id === 'form') return e.foSet.tum ? 'tum' : 'rw';
  var mode = A.form === 'tum' ? 'p' : 'r';
  if (q.kind === 'multi') { var best = null, bv = -1; q.opts.forEach(function (o) { var v = q.raw(e, o.id, mode, D, A); if (v > bv) { bv = v; best = o.id; } }); return [best]; }
  var bi = 0, b2 = -1; q.outs.forEach(function (o, i) { var v = q.raw(e, o, mode, D, A); if (v > b2) { b2 = v; bi = i; } });
  return q.outs[bi];
}
function simulate(id, mode) {
  var e = D.byId[id], A = {}, seq = [];
  for (var i = 0; i < 25; i++) { var n = M.nextQuestion(D, A, mode, {}); if (!n) break; seq.push(n.q.id); A[n.q.id] = answerFor(n.q, e, A); }
  return { A: A, seq: seq, R: M.identify(D, A, { limit: 5, mode: mode }) };
}
(function () {
  var STONES = ['red-jasper', 'amethyst', 'rose-quartz', 'tigers-eye', 'labradorite', 'snowflake-obsidian', 'malachite', 'pyrite',
    'turquoise', 'moss-agate', 'carnelian', 'citrine', 'sodalite', 'lapis-lazuli', 'fluorite', 'howlite', 'hematite', 'obsidian', 'amber', 'selenite'];
  var forbidden = M.LAB_ONLY.concat(Object.keys(M.DESTRUCTIVE)), hits = { quick: 0, lab: 0 }, top2 = { quick: 0, lab: 0 }, lens = { quick: 0, lab: 0 };
  STONES.forEach(function (id) {
    ['quick', 'lab'].forEach(function (mode) {
      var s = simulate(id, mode);
      if (s.R.ranked[0].e.id === id) hits[mode]++;
      if (ids(s.R.ranked, 2).indexOf(id) >= 0) top2[mode]++;
      lens[mode] += s.seq.length;
      eq(s.seq[0], 'form', mode + ' ' + id + ': first question is the form');
      eq(s.seq[1], 'color', mode + ' ' + id + ': second question is the color');
      ok(s.seq.length <= 16, mode + ' ' + id + ': stops early (' + s.seq.length + ' questions)');
      ok(new Set(s.seq).size === s.seq.length, mode + ' ' + id + ': never repeats a question');
      if (mode === 'quick') ok(s.seq.every(function (q) { return forbidden.indexOf(q) < 0; }), 'quick ' + id + ': no scratch/streak/acid/lab-only questions (' + s.seq + ')');
      if (s.A.form === 'tum') ok(s.seq.indexOf('shape') < 0 && s.seq.indexOf('cleave') < 0, mode + ' ' + id + ': no crystal-shape questions for a tumbled stone');
      ok(s.seq.indexOf('taste') < 0, 'never a taste test');
    });
  });
  ok(hits.quick >= 18, 'Quick ID ranks the true stone #1 for 18+ of 20 (' + hits.quick + ')');
  ok(hits.lab >= 18, 'Lab ID ranks the true stone #1 for 18+ of 20 (' + hits.lab + ')');
  ok(top2.quick === 20 && top2.lab === 20, 'true stone always in the top 2 (' + top2.quick + ', ' + top2.lab + ')');
  ok(lens.lab / 20 <= lens.quick / 20 + 3, 'Lab ID is not much longer than Quick ID');
  // pyrite is decided quickly
  ok(simulate('pyrite', 'quick').seq.length <= 7, 'pyrite identified within 7 questions');
  // no Lab-only or destructive question is even offered in Quick mode
  M.QUESTIONS.forEach(function (q) { if (forbidden.indexOf(q.id) >= 0) ok(!/quick/.test(q.modes), q.id + ' is Lab only'); });
  ok(!M.QUESTIONS.some(function (q) { return /taste|lick/i.test(q.id + ' ' + q.text); }), 'no taste test question');
  ok(M.Q.uv && /quick/.test(M.Q.uv.modes) && M.Q.uv.optional !== false, 'UV is offered (optional) in Quick ID');
  // skipping works: a skipped question is not asked again
  var n1 = M.nextQuestion(D, { form: 'tum', color: 'green', src: 'shop' }, 'quick', {});
  var n2 = M.nextQuestion(D, { form: 'tum', color: 'green', src: 'shop' }, 'quick', (function () { var s = {}; s[n1.q.id] = 1; return s; })());
  ok(n1 && n2 && n1.q.id !== n2.q.id, 'skipped question is not asked again');
})();
// helpers for sliders and the detail view
(function () {
  ok(Math.abs(M.heftOfSg(M.sgOfHeft(42)) - 42) < 1e-6, 'heft ↔ SG round trip');
  ok(M.sgOfHeft(0) < 1.2 && M.sgOfHeft(100) > 7, 'heft slider spans feather-light to very heavy');
  ok(M.tierOfPrice(2) < 2 && M.tierOfPrice(3000) > 4, 'price → value tier');
  var en = M.energy(D.byId.amethyst); ok(en.x >= -2 && en.x <= 2 && en.y >= -2 && en.y <= 2 && typeof M.quadrantLabel(en) === 'string', 'energy point and quadrant');
  var di = M.depthInfo(D.byId.amethyst); ok(di.dp[0] <= di.dp[1] && di.tc[0] <= di.tc[1], 'depth info');
  ok(M.steps(D.byId.amethyst).length >= 2 && M.steps(D.byId.amethyst)[0].k, 'formation timeline steps');
  ok(/million years/.test(M.fmtAge([130, 135])), 'age formatting');
  eq(M.valueText(3), '$$$', 'value text');
  eq(M.rarityOf(85), 5, 'rarity group of score 85');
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
  eq(st.rarest.id, 'painite', 'rarest owned (by rarity score)');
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
