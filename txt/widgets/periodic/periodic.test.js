/* Node tests for the Periodic Table widget: data validation and internal
 * consistency, spot checks of known values, phase-at-temperature logic, unit
 * conversions, search, exports, the quiz generator and grading, mastery
 * scheduling and the synced-progress merge.
 * Run: node txt/widgets/periodic/periodic.test.js */
'use strict';
var M = require('./periodic.js');
var RAW = require('./periodic-data.js');
var DATA = M.build(RAW);
var els = DATA.els, Z = DATA.byZ;

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function near(a, b, tol, msg) { ok(typeof a === 'number' && Math.abs(a - b) <= tol, msg + ' (got ' + a + ', want ' + b + ')'); }
function bySym(s) { return DATA.bySym[s.toLowerCase()]; }

// ---------------------------------------------------------------------------
// 1. Shape of the data
// ---------------------------------------------------------------------------
eq(RAW.rows.length, 118, '118 rows');
RAW.rows.forEach(function (r, i) { eq(r.length, RAW.cols.length, 'row ' + (i + 1) + ' has every column'); });
els.forEach(function (e, i) { eq(e.z, i + 1, 'atomic numbers in order'); });
(function () {
  var syms = {}, names = {}, pos = {};
  els.forEach(function (e) {
    ok(/^[A-Z][a-z]?$/.test(e.s), e.z + ': symbol format ' + e.s);
    ok(!syms[e.s], 'symbol unique: ' + e.s); syms[e.s] = 1;
    ok(!names[e.n], 'name unique: ' + e.n); names[e.n] = 1;
    var k = e.x + ',' + e.y;
    ok(!pos[k], 'grid position unique: ' + e.s + ' ' + k); pos[k] = 1;
    ok(e.x >= 1 && e.x <= 18 && ((e.y >= 1 && e.y <= 7) || e.y === 9 || e.y === 10), e.s + ': position in range');
    ok(M.CAT[e.c], e.s + ': known category ' + e.c);
    ok(e.ph === null || /^[slg]$/.test(e.ph), e.s + ': phase code');
    ok(typeof e.disc === 'string' && e.disc.length > 2, e.s + ': discoverer');
    ok(typeof e.orig === 'string' && e.orig.length > 3, e.s + ': name origin');
    ok(typeof e.use === 'string' && /[.!]$/.test(e.use) && e.use.length > 30 && e.use.length < 160, e.s + ': one-sentence use');
    ok(e.yr === null || (e.yr >= 1600 && e.yr <= 2026), e.s + ': discovery year');
    ok(e.ox === null || e.ox.split(' ').every(function (t) { return /^(0|[+-][1-9])$/.test(t); }), e.s + ': oxidation states ' + e.ox);
  });
})();
// American spelling in names and text.
els.forEach(function (e) {
  var text = [e.n, e.disc, e.orig, e.use, e.note].join(' ');
  ok(!/aluminium|sulphur|caesium|colour|grey|favourite|behaviour/i.test(text), e.s + ': American spelling');
});

// ---------------------------------------------------------------------------
// 2. Positions, groups, periods, blocks, configurations
// ---------------------------------------------------------------------------
function periodOf(z) { return z <= 2 ? 1 : z <= 10 ? 2 : z <= 18 ? 3 : z <= 36 ? 4 : z <= 54 ? 5 : z <= 86 ? 6 : 7; }
var NOBLE = [2, 10, 18, 36, 54, 86, 118];
els.forEach(function (e) {
  eq(e.p, periodOf(e.z), e.s + ': period from Z');
  var fRow = (e.z >= 57 && e.z <= 71) || (e.z >= 89 && e.z <= 103);
  if (fRow) {
    eq(e.g, null, e.s + ': f row has no group');
    eq(e.b, 'f', e.s + ': f row is f-block');
    eq(e.y, e.p === 6 ? 9 : 10, e.s + ': f row position');
    eq(e.c, e.p === 6 ? 'ln' : 'an', e.s + ': lanthanide / actinide');
  } else {
    eq(e.x, e.g, e.s + ': column = group');
    eq(e.y, e.p, e.s + ': row = period');
    var expBlock = e.z === 2 || e.g <= 2 ? 's' : e.g >= 13 ? 'p' : 'd';
    eq(e.b, expBlock, e.s + ': block from group');
  }
  // Noble gases close each period.
  if (NOBLE.indexOf(e.z) >= 0) eq(e.g, 18, e.s + ': noble gas in group 18');
  // The configuration holds exactly Z electrons.
  eq(M.electrons(e.ec), e.z, e.s + ': configuration electron count');
  // Core is the previous period's noble gas.
  var core = /^\[(\w+)\]/.exec(e.ec);
  if (e.z <= 2) ok(!core, e.s + ': no core in period 1');
  else eq(core && bySym(core[1]) && bySym(core[1]).z, NOBLE[e.p - 2], e.s + ': core is previous noble gas');
  // Highest shell = period (palladium's 5s is empty).
  var maxN = e.shells.length;
  if (e.z === 46) eq(maxN, 4, 'Pd: [Kr] 4d10 has no 5s electron');
  else eq(maxN, e.p, e.s + ': outermost shell = period');
  // Blocks match configurations.
  var terms = M.expandConfig(e.ec), has = function (n, l) { return terms.some(function (t) { return t.n === n && t.l === l && t.e > 0; }); };
  var cnt = function (n, l) { return terms.filter(function (t) { return t.n === n && t.l === l; }).reduce(function (a, t) { return a + t.e; }, 0); };
  if (e.b === 's') {
    ok(has(e.p, 's') && !has(e.p, 'p'), e.s + ': s-block fills ns');
    if (e.z !== 2) eq(cnt(e.p, 's'), e.g, e.s + ': ns electrons = group');
  } else if (e.b === 'p') {
    ok(has(e.p, 'p'), e.s + ': p-block has np');
    eq(cnt(e.p, 'p'), e.g - 12, e.s + ': np electrons = group − 12');
    eq(cnt(e.p, 's'), 2, e.s + ': p-block ns2');
  } else if (e.b === 'd') {
    ok(has(e.p - 1, 'd'), e.s + ': d-block has (n−1)d');
    eq(cnt(e.p - 1, 'd') + cnt(e.p, 's'), e.g, e.s + ': (n−1)d + ns electrons = group');
  } else if (e.b === 'f') {
    ok(has(e.p - 2, 'f') || ['La', 'Ac', 'Th'].indexOf(e.s) >= 0, e.s + ': f-block has (n−2)f (La, Ac, Th excepted)');
  }
  // Categories follow position.
  if (e.g === 1 && e.z > 1) eq(e.c, 'am', e.s + ': group 1 = alkali metal');
  if (e.g === 2) eq(e.c, 'ae', e.s + ': group 2 = alkaline earth');
  if (e.g === 18 && e.z <= 86) eq(e.c, 'ng', e.s + ': noble gas');
  if (e.b === 'd' && e.z <= 108) eq(e.c, 'tm', e.s + ': d-block = transition metal');
  eq(e.c === 'uk', e.z >= 109, e.s + ': unknown properties only for 109–118');
  // Predicted configurations are flagged.
  eq(!!e.est.ec, e.z >= 104, e.s + ': predicted configuration flag');
});
eq(els.filter(function (e) { return e.c === 'md'; }).map(function (e) { return e.s; }).join(' '), 'B Si Ge As Sb Te At', 'metalloids');
eq(els.filter(function (e) { return e.c === 'nm'; }).length, 11, 'reactive nonmetals');
eq(els.filter(function (e) { return e.c === 'ln'; }).length, 15, '15 lanthanides');
eq(els.filter(function (e) { return e.c === 'an'; }).length, 15, '15 actinides');
// Shells for the Bohr diagram.
eq(Z[26].shells.join(','), '2,8,14,2', 'Fe shells');
eq(Z[79].shells.join(','), '2,8,18,32,18,1', 'Au shells');
eq(Z[1].shells.join(','), '1', 'H shells');
eq(Z[118].shells.join(','), '2,8,18,32,32,18,8', 'Og shells');
eq(M.prettyConfig('[Ar] 3d6 4s2'), '[Ar] 3d⁶ 4s²', 'superscript configuration');

// ---------------------------------------------------------------------------
// 3. Atomic weights
// ---------------------------------------------------------------------------
var DECREASE_OK = { 'Ar-K': 1, 'Co-Ni': 1, 'Te-I': 1, 'Th-Pa': 1, 'U-Np': 1, 'Pu-Am': 1, 'Bh-Hs': 1 };
for (var i = 1; i < els.length; i++) {
  var a = els[i - 1], b = els[i];
  if (b.wn < a.wn) ok(DECREASE_OK[a.s + '-' + b.s], 'weight decreases only at known pairs: ' + a.s + ' ' + a.w + ' > ' + b.s + ' ' + b.w);
  else ok(b.wn >= a.wn, 'weights non-decreasing ' + a.s + '→' + b.s);
}
Object.keys(DECREASE_OK).forEach(function (k) {
  var s = k.split('-');
  ok(bySym(s[0]).wn > bySym(s[1]).wn, 'known inversion ' + k + ' really decreases');
});
els.forEach(function (e) {
  ok(isFinite(e.wn) && e.wn > e.z, e.s + ': weight > Z');
  ok(e.wn < 2.6 * e.z + 2, e.s + ': weight plausible for Z');
  if (e.mass) ok(/^\[\d{2,3}\]$/.test(e.w) && e.wn === Math.round(e.wn), e.s + ': mass number in brackets');
});
// Elements with standard weights vs. mass numbers.
var massOnly = els.filter(function (e) { return e.mass; }).map(function (e) { return e.s; });
ok(massOnly.indexOf('Tc') >= 0 && massOnly.indexOf('Pm') >= 0 && massOnly.indexOf('Th') < 0 && massOnly.indexOf('U') < 0 && massOnly.indexOf('Pa') < 0, 'Tc, Pm bracketed; Th, Pa, U have standard weights');
eq(els.filter(function (e) { return !e.mass; }).length, 84, '84 elements with standard atomic weights');
near(Z[1].wn, 1.008, 1e-9, 'H 1.008');
near(Z[6].wn, 12.011, 1e-9, 'C 12.011');
near(Z[8].wn, 15.999, 1e-9, 'O 15.999');
near(Z[17].wn, 35.45, 1e-9, 'Cl 35.45');
near(Z[26].wn, 55.845, 1e-9, 'Fe 55.845');
near(Z[29].wn, 63.546, 1e-9, 'Cu 63.546');
near(Z[79].wn, 196.97, 1e-9, 'Au 196.97');
near(Z[82].wn, 207.2, 1e-9, 'Pb 207.2');
near(Z[92].wn, 238.03, 1e-9, 'U 238.03');
eq(Z[43].w, '[97]', 'Tc [97]');
eq(Z[118].w, '[294]', 'Og [294]');

// ---------------------------------------------------------------------------
// 4. Property ranges and spot checks
// ---------------------------------------------------------------------------
els.forEach(function (e) {
  if (e.mp != null && e.bp != null) ok(e.mp < e.bp, e.s + ': melts before it boils');
  if (e.mp != null) ok(e.mp > 10 && e.mp < 4000, e.s + ': melting point range');
  if (e.bp != null) ok(e.bp > 4 && e.bp < 6500, e.s + ': boiling point range');
  if (e.d != null) ok(e.d > 0 && e.d < 23, e.s + ': density range');
  if (e.en != null) ok(e.en >= 0.7 && e.en <= 4, e.s + ': electronegativity range');
  if (e.ie != null) ok(e.ie > 370 && e.ie < 2400, e.s + ': ionization energy range');
  if (e.ea != null) ok(e.ea > 0 && e.ea < 360, e.s + ': electron affinity range');
  if (e.ar != null) ok(e.ar >= 25 && e.ar <= 270, e.s + ': empirical radius range');
  if (e.cr != null) ok(e.cr >= 28 && e.cr <= 270, e.s + ': covalent radius range');
  if (e.ab != null) ok(e.ab > 0 && e.ab < 5e5, e.s + ': crustal abundance range');
  if (e.eaUnbound) eq(e.ea, null, e.s + ': unbound anion has no electron affinity');
  Object.keys(e.est).forEach(function (k) {
    ok(k === 'ec' || k === 'ph' ? e[k] != null : M.val(e, k) != null, e.s + ': estimate flag on a value (' + k + ')');
  });
  if (e.z >= 104) ['en', 'ie', 'ea', 'ar', 'cr', 'd', 'mp', 'bp', 'ab', 'ph'].forEach(function (k) {
    eq(e[k], null, e.s + ': superheavy ' + k + ' unknown');
  });
});
near(Z[80].mp, 234.32, 0.01, 'Hg melting point 234.32 K');
near(Z[26].mp, 1811, 0.5, 'Fe melting point');
near(Z[74].mp, 3695, 0.5, 'W melting point');
near(Z[79].mp, 1337.33, 0.01, 'Au melting point');
near(Z[31].mp, 302.91, 0.01, 'Ga melting point');
near(Z[1].bp, 20.27, 0.01, 'H boiling point');
near(Z[2].bp, 4.22, 0.01, 'He boiling point');
near(Z[7].bp, 77.36, 0.01, 'N boiling point');
near(Z[8].ie, 1313.9, 0.1, 'O ionization energy');
near(Z[1].ie, 1312.0, 0.1, 'H ionization energy');
near(Z[11].ie, 495.8, 0.1, 'Na ionization energy');
near(Z[9].en, 3.98, 1e-9, 'F electronegativity');
near(Z[55].en, 0.79, 1e-9, 'Cs electronegativity');
near(Z[17].ea, 348.575, 0.01, 'Cl electron affinity');
near(Z[26].d, 7.874, 1e-9, 'Fe density');
near(Z[79].d, 19.3, 1e-9, 'Au density');
function argmax(k, sign) {
  var best = null;
  els.forEach(function (e) { var v = M.val(e, k); if (v != null && !e.est[k] && (!best || sign * v > sign * M.val(best, k))) best = e; });
  return best && best.s;
}
eq(argmax('en', 1), 'F', 'most electronegative: F');
eq(argmax('ie', 1), 'He', 'highest ionization energy: He');
eq(argmax('ie', -1), 'Cs', 'lowest ionization energy: Cs');
eq(argmax('ea', 1), 'Cl', 'largest electron affinity: Cl');
eq(argmax('d', 1), 'Os', 'densest: Os');
eq(argmax('d', -1), 'H', 'least dense: H');
eq(argmax('mp', 1), 'W', 'highest melting point: W');
eq(argmax('bp', -1), 'He', 'lowest boiling point: He');
eq(argmax('ab', 1), 'O', 'most abundant in the crust: O');
eq(argmax('ar', 1), 'Cs', 'largest empirical radius: Cs');
eq(argmax('cr', -1), 'He', 'smallest covalent radius: He');
eq(els.filter(function (e) { return e.ph === 'g'; }).map(function (e) { return e.s; }).join(' '), 'H He N O F Ne Cl Ar Kr Xe Rn', 'gases at STP');
eq(els.filter(function (e) { return e.ph === 'l'; }).map(function (e) { return e.s; }).join(' '), 'Br Hg', 'liquids at STP');
// Phase at STP agrees with the melting / boiling points.
els.forEach(function (e) { if (e.ph) eq(M.phaseAt(e, 273.15), e.ph, e.s + ': phase at STP matches mp/bp'); });
// Trends that every student learns hold in the data.
ok(Z[3].ar < Z[11].ar && Z[11].ar < Z[19].ar && Z[19].ar < Z[37].ar && Z[37].ar < Z[55].ar, 'radius grows down group 1');
ok(Z[11].ar > Z[12].ar && Z[12].ar > Z[13].ar && Z[13].ar > Z[14].ar, 'radius shrinks across period 3');
ok(Z[9].en > Z[17].en && Z[17].en > Z[35].en && Z[35].en > Z[53].en, 'EN falls down group 17');
ok(Z[2].ie > Z[10].ie && Z[10].ie > Z[18].ie && Z[18].ie > Z[36].ie && Z[36].ie > Z[54].ie && Z[54].ie > Z[86].ie, 'IE falls down group 18');
ok(Z[4].ie > Z[5].ie && Z[7].ie > Z[8].ie, 'IE exceptions Be > B and N > O are present');

// ---------------------------------------------------------------------------
// 5. Units and phase logic
// ---------------------------------------------------------------------------
near(M.fromK(0, 'C'), -273.15, 1e-9, '0 K in °C');
near(M.fromK(273.15, 'F'), 32, 1e-9, '273.15 K in °F');
near(M.fromK(373.15, 'C'), 100, 1e-9, '373.15 K in °C');
near(M.fromK(373.15, 'F'), 212, 1e-9, '373.15 K in °F');
near(M.toK(-40, 'F'), M.toK(-40, 'C'), 1e-9, '−40 °F = −40 °C');
near(M.toK(98.6, 'F'), 310.15, 1e-9, 'body temperature');
[0, 13.99, 234.32, 1811, 6203].forEach(function (k) {
  ['K', 'C', 'F'].forEach(function (u) { near(M.toK(M.fromK(k, u), u), k, 1e-9, 'round trip ' + k + ' ' + u); });
});
eq(M.fmtTemp(1811, 'K'), '1811 K', 'fmtTemp K');
eq(M.fmtTemp(1811, 'C'), '1537.85 °C', 'fmtTemp °C');
eq(M.fmtTemp(234.32, 'F'), '−37.89 °F', 'fmtTemp °F');
eq(M.fmtTemp(null, 'K'), '–', 'fmtTemp missing');
eq(M.sliderToK(0), 0, 'slider 0'); eq(M.sliderToK(1000), M.T_MAX, 'slider max');
[0, 1, 77, 273.15, 1811, 6000].forEach(function (k) { near(M.sliderToK(M.kToSlider(k)), k, Math.max(1, k * 0.01) + 13, 'slider round trip ' + k); });
ok(M.sliderToK(200) < 300, 'cold end of the slider gets room');
eq(M.phaseAt(Z[26], 300), 's', 'Fe solid at 300 K');
eq(M.phaseAt(Z[26], 2000), 'l', 'Fe liquid at 2000 K');
eq(M.phaseAt(Z[26], 3200), 'g', 'Fe gas at 3200 K');
eq(M.phaseAt(Z[26], 1811), 'l', 'at the melting point it counts as liquid');
eq(M.phaseAt(Z[80], 298.15), 'l', 'Hg liquid at room temperature');
eq(M.phaseAt(Z[80], 200), 's', 'Hg solid at 200 K');
eq(M.phaseAt(Z[2], 1), 'l', 'He liquid at 1 K (never solid at 1 atm)');
eq(M.phaseAt(Z[2], 5), 'g', 'He gas at 5 K');
eq(M.phaseAt(Z[33], 800), 's', 'As solid below sublimation');
eq(M.phaseAt(Z[33], 900), 'g', 'As sublimes');
eq(M.phaseAt(Z[6], 4000), 'g', 'C sublimes');
eq(M.phaseAt(Z[31], 310), 'l', 'Ga melts in the hand');
eq(M.phaseAt(Z[100], 1000), 's', 'Fm solid below its estimated melting point');
eq(M.phaseAt(Z[100], 2000), null, 'Fm above its melting point: unknown');
eq(M.phaseAt(Z[104], 300), null, 'Rf unknown');
eq(M.phaseAt(Z[1], NaN), null, 'bad temperature');
eq(els.filter(function (e) { return M.phaseAt(e, 298.15) === 'l'; }).map(function (e) { return e.s; }).join(' '), 'Br Hg', 'liquids at 25 °C');
eq(els.filter(function (e) { return M.phaseAt(e, 0) === 'l'; }).map(function (e) { return e.s; }).join(' '), 'He', 'only helium is liquid at 0 K');

// ---------------------------------------------------------------------------
// 6. Formatting, heatmap scale
// ---------------------------------------------------------------------------
eq(M.displayText(Z[1], 'd'), '0.08988 g/L', 'gas density in g/L');
eq(M.displayText(Z[26], 'd'), '7.874 g/cm³', 'solid density');
eq(M.displayText(Z[8], 'ab'), '461,000 mg/kg', 'abundance large');
eq(M.displayText(Z[84], 'ab'), '2×10⁻¹⁰ mg/kg', 'abundance tiny');
eq(M.displayText(Z[7], 'ea'), '< 0 (unbound)', 'unbound anion');
eq(M.displayText(Z[6], 'mp'), 'sublimes at 3915 K', 'carbon sublimes');
eq(M.displayText(Z[85], 'mp'), '≈ 575 K', 'estimate marked');
eq(M.displayText(Z[110], 'en'), '–', 'unknown is a dash');
eq(M.displayText(Z[26], 'mp', 'F'), '2800.13 °F', 'temperature in °F');
eq(M.display(Z[43], 'w').unit, 'mass number', 'bracketed weight is a mass number');
eq(M.discovered(Z[26]), 'Antiquity', 'ancient discovery');
eq(M.prettyOx('-2 +4 +6'), '−2, +4, +6', 'oxidation states');
eq(M.fmtNum(12345.6, 1), '12,345.6', 'grouping ≥ 10000');
eq(M.fmtNum(1811, 0), '1811', 'no grouping below 10000');
var sc = M.scale(els, 'en');
near(sc.min, 0.79, 1e-9, 'EN scale min'); near(sc.max, 3.98, 1e-9, 'EN scale max');
eq(sc.t(Z[9]), 1, 'F at the top'); eq(sc.t(Z[2]), null, 'He missing');
eq(sc.minEl.s, 'Cs', 'EN min element (first of the tie)');
var sab = M.scale(els, 'ab');
ok(sab.log && sab.t(Z[8]) === 1 && sab.t(Z[86]) === 0 && sab.t(Z[26]) > 0.8, 'abundance scale is logarithmic');
M.PROPS.forEach(function (p) {
  var s = M.scale(els, p.k), n = 0;
  els.forEach(function (e) { var t = s.t(e); if (t != null) { n++; ok(t >= 0 && t <= 1, p.k + ' t in range'); } });
  ok(n >= 60, p.k + ': at least 60 elements on the heatmap (' + n + ')');
});

// ---------------------------------------------------------------------------
// 7. Search
// ---------------------------------------------------------------------------
function top(q) { var r = M.search(q, els, 5); return r.length ? r[0].e.s : null; }
eq(top('fe'), 'Fe', 'symbol'); eq(top('Fe'), 'Fe', 'symbol case');
eq(top('iron'), 'Fe', 'name'); eq(top('IRON '), 'Fe', 'name case/space');
eq(top('26'), 'Fe', 'number');
eq(top('irn'), 'Fe', 'fuzzy typo');
eq(top('potasium'), 'K', 'fuzzy missing letter');
eq(top('aluminium'), 'Al', 'British spelling');
eq(top('wolfram'), 'W', 'alias');
eq(top('tung'), 'W', 'prefix');
eq(top('xe'), 'Xe', 'Xe');
eq(top('nobel'), 'No', 'nobelium by typo');
ok(M.search('ium', els).length > 20, 'contains query');
eq(M.search('', els).length, 0, 'empty query');
eq(M.search('zzzzqq', els).length, 0, 'no match');
eq(top('roentgen'), 'Rg', 'roentgenium prefix');
ok(M.search('1', els, 20).every(function (r) { return String(r.e.z).indexOf('1') === 0; }), 'number prefix');
eq(M.matchAnswer('na', els).s, 'Na', 'typed symbol');
eq(M.matchAnswer(' Sodium ', els).s, 'Na', 'typed name');
eq(M.matchAnswer('sulphur', els).s, 'S', 'typed alias');
eq(M.matchAnswer('potasium', els).s, 'K', 'typed one typo');
eq(M.matchAnswer('xx', els), null, 'typed nonsense');
eq(M.matchAnswer('', els), null, 'typed nothing');
eq(M.matchAnswer('in', els).s, 'In', 'two-letter symbol that is a word');

// ---------------------------------------------------------------------------
// 8. Exports
// ---------------------------------------------------------------------------
var md = M.markdown(Z[26], 'K');
var mdLines = md.trim().split('\n');
ok(mdLines.every(function (l) { return /^\|.*\|$/.test(l); }), 'markdown lines are table rows');
eq(mdLines[1], '|---|---|', 'markdown separator');
ok(md.indexOf('| Atomic weight | 55.845 |') >= 0 && md.indexOf('1811 K') >= 0 && md.indexOf('[Ar] 3d⁶ 4s²') >= 0, 'markdown values');
ok(mdLines.every(function (l) { return l.split('|').length === 4; }), 'two cells per markdown row');
ok(M.markdown(Z[1]).indexOf('|---|') > 0, 'markdown for H');
var cmp = M.compareMarkdown([Z[26], Z[79], Z[1]], 'C');
var cmpLines = cmp.trim().split('\n');
ok(cmpLines.every(function (l) { return l.split('|').length === 6; }), 'compare: three element columns');
ok(cmp.indexOf('1537.85 °C') >= 0, 'compare uses the chosen temperature unit');
var card = M.asciiCard(Z[26]);
ok(/^```\n/.test(card) && /\n```\n$/.test(card), 'ascii card is fenced');
var cardLines = card.split('\n').slice(1, 6);
ok(cardLines.every(function (l) { return l.indexOf('+') === 0 || l.indexOf('|') === 0; }), 'ascii card tile');
ok(cardLines.every(function (l) { return /[+|]$/.test(l.slice(0, 12)) && l.length >= 12; }), 'ascii tile is 12 wide');
ok(cardLines[2].indexOf('Fe') > 0 && card.indexOf('55.845') > 0 && card.indexOf('Iron') > 0, 'ascii card content');
ok(M.asciiCard(Z[118]).indexOf('(predicted)') > 0, 'ascii card flags predicted configuration');

// ---------------------------------------------------------------------------
// 9. Quiz generator and grading
// ---------------------------------------------------------------------------
function ctxFor(mode, pool, seed, prog) {
  return { els: els, byZ: Z, rand: M.rng(seed), prog: prog || M.emptyProgress(), day: 20000, pool: M.poolZs(pool), recent: [] };
}
['sym', 'num', 'cat', 'find', 'trend'].forEach(function (mode) {
  ['20', '36', 'all'].forEach(function (pool) {
    for (var s = 1; s <= 60; s++) {
      var q = M.makeQuestion(mode, ctxFor(mode, pool, s * 7919 + mode.length));
      ok(!!q, mode + '/' + pool + ': question made');
      if (!q) continue;
      ok(q.ask && q.ask.length > 5, mode + ': has a prompt');
      if (q.kind === 'mc') {
        var ids = q.options.map(function (o) { return o.id; }), labels = q.options.map(function (o) { return o.label; });
        eq(q.options.length, mode === 'trend' ? 2 : 4, mode + ': option count');
        ok(ids.indexOf(q.answer) >= 0, mode + ': answer among options');
        eq(ids.filter(function (x, i) { return ids.indexOf(x) === i; }).length, ids.length, mode + ': option ids unique');
        eq(labels.filter(function (x, i) { return labels.indexOf(x) === i; }).length, labels.length, mode + ': option labels unique');
        ok(M.grade(q, q.answer).ok, mode + ': right answer grades ok');
        var wrong = ids.filter(function (x) { return x !== q.answer; })[0];
        ok(!M.grade(q, wrong).ok, mode + ': wrong answer grades wrong');
      } else {
        eq(q.kind, 'tap', 'find is a tap question');
        ok(M.grade(q, q.answer).ok && !M.grade(q, String(+q.answer + 1)).ok, 'tap grading');
      }
      if (mode !== 'trend') ok(M.poolZs(pool).indexOf(q.z) >= 0, mode + ': element from the pool');
      if (mode === 'trend') {
        var A = Z[q.pair[0]], B = Z[q.pair[1]], k = q.prop;
        var win = M.val(A, k) > M.val(B, k) ? A : B;
        eq(q.answer, String(win.z), 'trend answer is the larger value');
        ok(A.g === B.g || A.p === B.p, 'trend pair shares a group or period');
        ok(!A.est[k] && !B.est[k] && A.z <= 86 && B.z <= 86, 'trend pair uses measured main-group values');
        ok(q.explain.indexOf(A.n) >= 0 && q.explain.indexOf(B.n) >= 0, 'trend explanation names both');
      }
      if (mode === 'cat') ok(!!M.CAT[q.answer], 'category answer is a category');
      if (mode === 'num' && q.dir === 'el2num') ok(q.options.every(function (o) { return +o.label >= 1 && +o.label <= 118; }), 'numbers in range');
    }
  });
});
ok(M.grade(null, '1').ok === false, 'grading without a question');
// Same seed → same question.
eq(JSON.stringify(M.makeQuestion('sym', ctxFor('sym', 'all', 42))), JSON.stringify(M.makeQuestion('sym', ctxFor('sym', 'all', 42))), 'deterministic with a seed');

// ---------------------------------------------------------------------------
// 10. Mastery, scheduling, persistence
// ---------------------------------------------------------------------------
var p = M.emptyProgress(), day = 20000;
M.record(p, 26, true, day, 100);
eq(p.m[26].join(','), '1,' + (day + 1) + ',1,0,100', 'first right answer: box 1, due tomorrow');
M.record(p, 26, true, day, 101);
eq(p.m[26][0], 1, 'a right answer before it is due does not promote'); eq(p.m[26][2], 2, 'but it is counted');
M.record(p, 26, true, day + 1, 102);
eq(p.m[26][0], 2, 'box 2 when due'); eq(p.m[26][1], day + 3, 'due in 2 days');
var lastDue = day;
for (var r2 = 0; r2 < 10; r2++) { lastDue = p.m[26][1]; M.record(p, 26, true, lastDue, 103 + r2); }
eq(p.m[26][0], 6, 'box capped at 6'); eq(p.m[26][1], lastDue + 32, 'longest interval');
M.record(p, 26, false, day, 200);
eq(p.m[26][0], 1, 'a miss from a high box drops to box 1'); eq(p.m[26][1], day, 'and is due now'); eq(p.m[26][3], 1, 'miss counted');
M.record(p, 8, false, day, 201);
eq(p.m[8][0], 0, 'a miss on a new element: box 0');
eq(M.box(p, 99), -1, 'never asked');
eq(M.masteredCount(p), 0, 'nothing mastered yet');
for (var r3 = 0; r3 < 4; r3++) M.record(p, 1, true, day, 300 + r3);
eq(M.masteredCount(p), 0, 'four right answers in one sitting do not master an element');
for (var r4 = 0, d4 = day; r4 < 3; r4++) { d4 = Math.max(d4, p.m[1][1]); M.record(p, 1, true, d4, 310 + r4); }
eq(M.box(p, 1), 4, 'reviews on their due days climb the boxes');
eq(M.masteredCount(p), 1, 'box 4 counts as mastered');
// Weights: due & weak > new > not yet due & strong.
var wDue = M.weight(p, 8, day), wNew = M.weight(p, 50, day), wStrong = M.weight(p, 1, day);
ok(wDue > wNew && wNew > wStrong, 'weights: weak & due > new > strong (' + wDue.toFixed(2) + ', ' + wNew + ', ' + wStrong.toFixed(2) + ')');
ok(M.weight(p, 1, day + 30) > wStrong, 'an element becomes due again');
// Picking: weak elements come up more often; recent ones are skipped.
(function () {
  var r = M.rng(7), counts = {}, pool = [1, 8, 50, 51, 52];
  for (var n = 0; n < 4000; n++) { var z = M.pickZ(pool, p, day, r, []); counts[z] = (counts[z] || 0) + 1; }
  ok(counts[8] > counts[50] && counts[50] > counts[1], 'weighted picks follow weights ' + JSON.stringify(counts));
  for (var n2 = 0; n2 < 200; n2++) ok([8, 50].indexOf(M.pickZ(pool, p, day, r, [8, 50])) < 0, 'recent picks skipped');
  eq(M.pickZ([5], p, day, r, [5]), 5, 'a one-element pool still picks');
  eq(M.pickZ([], p, day, r, []), null, 'empty pool');
})();
// Day streak.
var p2 = M.emptyProgress();
M.record(p2, 1, true, 100, 1); eq(M.dayStreak(p2, 100), 1, 'day streak starts');
M.record(p2, 1, true, 100, 2); eq(p2.ds[1], 1, 'same day does not add');
M.record(p2, 1, true, 101, 3); eq(M.dayStreak(p2, 101), 2, 'next day adds');
eq(M.dayStreak(p2, 102), 2, 'still alive the next day'); eq(M.dayStreak(p2, 103), 0, 'broken after a missed day');
M.record(p2, 1, true, 105, 4); eq(p2.ds.join(','), '105,1', 'restarts after a gap');
// Tallies and bests.
M.tally(p2, 'sym', true, 3, 5); M.tally(p2, 'sym', false, 0, 6);
eq(p2.s.sym.join(','), '2,1', 'answered / correct'); eq(p2.b.sym, 3, 'best streak');
M.tally(p2, 'sym', true, 2, 7); eq(p2.b.sym, 3, 'best streak keeps the max');
eq(M.totals(p2).answered, 3, 'totals');
ok(M.recordChallenge(p2, 'noble', 5, 40, 8), 'first challenge result is best');
ok(!M.recordChallenge(p2, 'noble', 4, 10, 9), 'fewer found is not better');
ok(M.recordChallenge(p2, 'noble', 5, 30, 10), 'same found, faster is better');
eq(p2.ch.noble.join(','), '5,30', 'challenge best stored');
// Serialize / normalize round trip.
var ser = M.serialize(p2);
ok(M.same(M.normalize(JSON.parse(JSON.stringify(ser))), p2), 'round trip through JSON');
var junk = M.normalize({ v: 1, m: { 0: [1, 2, 3, 4, 5], 119: [1], 3.5: [1], 7: 'x', 8: [9, -5, 'a', 2, 1e12] }, b: { sym: 'x', bogus: 5 }, s: { sym: [5, 9] }, ch: { noble: [500, -1], zz: [1, 1] }, ds: 'x' });
eq(Object.keys(junk.m).join(','), '8', 'normalize drops bad element entries');
eq(junk.m[8].join(','), '6,0,0,2,4000000000', 'normalize clamps');
ok(!('bogus' in junk.b) && junk.b.sym === 0, 'normalize bests');
eq(junk.s.sym.join(','), '5,5', 'correct ≤ answered');
eq(junk.ch.noble.join(','), '118,0', 'challenge clamped'); ok(!('zz' in junk.ch), 'unknown challenge dropped');
eq(M.normalize(null).v, 1, 'normalize null'); eq(M.normalize({ v: 2, m: { 1: [1, 1, 1, 1, 1] } }).m[1], undefined, 'other versions ignored');
// Merge: newest per element, maxima elsewhere, symmetric where it matters.
var A = M.emptyProgress(), B = M.emptyProgress();
M.record(A, 1, true, 10, 100); M.record(A, 2, true, 10, 300);
M.record(B, 1, false, 10, 200); M.record(B, 3, true, 10, 150);
M.tally(A, 'sym', true, 5, 300); M.tally(B, 'sym', true, 2, 200); M.tally(B, 'sym', true, 2, 201);
M.recordChallenge(A, 'noble', 6, 50); M.recordChallenge(B, 'noble', 6, 45);
var AB = M.merge(A, B), BA = M.merge(B, A);
eq(AB.m[1][4], 200, 'merge: newer element edit wins'); eq(AB.m[1][3], 1, 'merge: newer element data');
ok(AB.m[2] && AB.m[3], 'merge: union of elements');
eq(AB.b.sym, 5, 'merge: best streak max'); eq(AB.s.sym[0], 2, 'merge: larger tally');
eq(AB.ch.noble.join(','), '6,45', 'merge: better challenge');
ok(M.same(AB, BA), 'merge is symmetric');
ok(M.same(M.merge(AB, AB), AB), 'merge is idempotent');
ok(M.same(M.merge(AB, M.emptyProgress()), AB), 'merging an empty copy changes nothing');

// ---------------------------------------------------------------------------
// 11. Timed fill-ins
// ---------------------------------------------------------------------------
function chal(id) { return M.challengeZs(id, els).map(function (z) { return Z[z].s; }).join(' '); }
eq(chal('noble'), 'He Ne Ar Kr Xe Rn Og', 'noble gases (group 18)');
eq(chal('alkali'), 'Li Na K Rb Cs Fr', 'alkali metals');
eq(chal('alkearth'), 'Be Mg Ca Sr Ba Ra', 'alkaline earth metals');
eq(chal('halogen'), 'F Cl Br I At Ts', 'halogens');
eq(chal('one'), 'H B C N O F P S K V Y I W U', 'one-letter symbols');
eq(chal('gas'), 'H He N O F Ne Cl Ar Kr Xe Rn', 'gases at 25 °C');
eq(chal('latin'), 'Na K Fe Cu Ag Sn Sb W Au Hg Pb', 'symbols from old names');
eq(M.challengeZs('p2', els).length, 8, 'period 2');
eq(M.challengeZs('first20', els).length, 20, 'first 20');
eq(M.challengeZs('lanth', els).length, 15, 'lanthanides');
eq(M.challengeZs('nope', els).length, 0, 'unknown challenge');
eq(M.fillEntry('noble', 'neon', [], els).state, 'new', 'fill: new');
eq(M.fillEntry('noble', 'Ne', [10], els).state, 'dup', 'fill: duplicate');
eq(M.fillEntry('noble', 'iron', [], els).state, 'wrong', 'fill: not in the set');
eq(M.fillEntry('noble', 'blorp', [], els).state, 'none', 'fill: not an element');
eq(M.fillEntry('noble', 'kripton', [], els).z, 36, 'fill: forgiving typo');
M.CHALLENGES.forEach(function (c) { ok(c.secs >= 30 && M.challengeZs(c.id, els).length >= 6, c.id + ': sensible challenge'); });

// ---------------------------------------------------------------------------
console.log('periodic: ' + (fails ? fails + ' FAILED of ' : 'ok — ') + checks + ' checks');
process.exit(fails ? 1 : 0);
