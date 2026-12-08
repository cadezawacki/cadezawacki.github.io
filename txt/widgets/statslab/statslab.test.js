/* Stats Lab — node tests for the engine (statslab-engine.js) and the chart
 * builder (statslab-charts.js). Run: node statslab.test.js
 *
 * Reference values: distributions and special functions were computed with
 * mpmath at 34 significant digits; test statistics and p-values with SciPy
 * 1.18 / statsmodels (Welch, pooled, paired t; ANOVA, Brown–Forsythe, Welch's
 * F; Pearson with Fisher-z CI; Spearman; OLS with CI / prediction intervals
 * and Breusch–Pagan; chi-square with Yates and Fisher's exact; Shapiro–Wilk;
 * D'Agostino–Pearson); quantile types against NumPy's nine methods; textbook
 * critical values and published examples (Student's sleep data, Anscombe's
 * quartet I, Fisher's tea-tasting table). Exits non-zero on any failure. */
'use strict';
var E = require('./statslab-engine.js');
var C = require('./statslab-charts.js');

var checks = 0, fails = 0, worst = { rel: 0, name: '' };
function fail(name, msg) { fails++; console.log('FAIL ' + name + (msg ? ': ' + msg : '')); }
function ok(cond, name, msg) { checks++; if (!cond) fail(name, msg); }
function eq(got, exp, name) { checks++; if (got !== exp) fail(name, 'got ' + JSON.stringify(got) + ', expected ' + JSON.stringify(exp)); }
// relative closeness (abs when the reference is 0 or tiny)
function near(got, exp, tol, name, absFloor) {
  checks++;
  var a = absFloor == null ? 1e-300 : absFloor;
  if (got === exp) return;
  var err = Math.abs(got - exp) / Math.max(Math.abs(exp), a);
  if (!(err <= tol)) { fail(name, 'got ' + got + ', expected ' + exp + ' (rel err ' + (isFinite(err) ? err.toExponential(2) : err) + ')'); return; }
  if (err > worst.rel && absFloor == null) worst = { rel: err, name: name };
}
var TOL = 1e-9;        // ≥ 9 significant digits for distributions and special functions
var TTOL = 1e-9;       // test statistics vs SciPy / statsmodels

var D = refDist(), T = refTests();   // reference data: end of file

// ---------------------------------------------------------------- special functions
D.lgamma.forEach(function (r) { near(E.lgamma(r[0]), r[1], TOL, 'lgamma(' + r[0] + ')', 1e-15); });
near(E.lgamma(0.5), Math.log(Math.sqrt(Math.PI)), 1e-14, 'lgamma(1/2) = log √π');
near(E.lgamma(11), Math.log(3628800), 1e-14, 'lgamma(11) = log 10!');
D.gammaP.forEach(function (r) {
  var a = r[0], x = r[1];
  if (r[2] > 1e-300) near(E.gammaP(a, x), r[2], TOL, 'P(' + a + ', ' + x + ')');
  if (r[3] > 1e-300) near(E.gammaQ(a, x), r[3], TOL, 'Q(' + a + ', ' + x + ')');
});
D.betaI.forEach(function (r) { near(E.betaI(r[0], r[1], r[2]), r[3], TOL, 'I_' + r[0] + '(' + r[1] + ', ' + r[2] + ')'); });
near(E.erf(0.5), 0.5204998778130465, 1e-14, 'erf(0.5)');
near(E.erfc(3), 2.209049699858544e-05, 1e-12, 'erfc(3)');
near(E.erfc(10), 2.088487583762545e-45, 1e-11, 'erfc(10)');
[[0.3, 2, 3], [0.9, 0.5, 0.5], [1e-8, 4, 9], [0.999, 30, 2]].forEach(function (c) {
  var x = E.invBetaI(c[0], c[1], c[2]);
  near(E.betaI(x, c[1], c[2]), c[0], 1e-10, 'invBetaI round trip ' + c.join(','));
});
[[0.3, 2], [0.95, 0.7], [1e-9, 5], [0.5, 1000]].forEach(function (c) {
  var x = E.invGammaP(c[0], c[1]);
  near(E.gammaP(c[1], x), c[0], 1e-10, 'invGammaP round trip ' + c.join(','));
});

// ---------------------------------------------------------------- normal
D.ncdf.forEach(function (r) { near(E.normal.cdf(r[0]), r[1], TOL, 'Φ(' + r[0] + ')'); });
D.nsf.forEach(function (r) { if (r[1] > 0) near(E.normal.sf(r[0]), r[1], TOL, '1 − Φ(' + r[0] + ')'); });
near(E.normal.sf(20), 2.753624118606233695e-89, TOL, '1 − Φ(20)');
near(E.normal.sf(37), 5.725571222524576823e-300, TOL, '1 − Φ(37)');
D.nq.forEach(function (r) { near(E.normal.quantile(r[0]), r[1], TOL, 'Φ⁻¹(' + r[0] + ')', 1e-12); });
near(E.normal.quantile(0.975), 1.959963984540054, 1e-14, 'z 0.975 = 1.959964');
near(E.normal.pdf(0), 0.3989422804014327, 1e-15, 'φ(0)');
eq(E.normal.quantile(0), -Infinity, 'Φ⁻¹(0)');
eq(E.normal.quantile(1), Infinity, 'Φ⁻¹(1)');
ok(isNaN(E.normal.quantile(1.5)), 'Φ⁻¹(1.5) is NaN');

// ---------------------------------------------------------------- Student t
D.tcdf.forEach(function (r) {
  var t = r[0], df = r[1], v = r[2];
  if (v <= 0.5) near(E.t.cdf(t, df), v, TOL, 'T_' + df + '(' + t + ')');
  else near(E.t.cdf(t, df), v, 1e-14, 'T_' + df + '(' + t + ')', 1);       // reference is 1 − tail: absolute
  if (t < 0) near(E.t.sf(-t, df), v, TOL, 'upper tail T_' + df + '(' + (-t) + ')');
});
D.tq.forEach(function (r) { near(E.t.quantile(r[0], r[1]), r[2], TOL, 't⁻¹_' + r[1] + '(' + r[0] + ')', 1e-12); });
// textbook critical values
near(E.t.quantile(0.975, 10), 2.228138851986274, 1e-12, 't 0.975, 10 df = 2.228');
near(E.t.quantile(0.975, 1), 12.706204736174694, 1e-12, 't 0.975, 1 df = 12.706');
near(E.t.quantile(0.995, 30), 2.7499956535672254, 1e-12, 't 0.995, 30 df = 2.750');
near(E.t.quantile(0.95, 2), 2.9199855803537242, 1e-12, 't 0.95, 2 df = 2.920');
near(E.t.twoSided(2.228138851986274, 10), 0.05, 1e-11, 'two-sided p at the critical value');
near(E.t.quantile(0.975, 1e13), 1.959963984540054, 1e-12, 't with huge df → normal');
near(E.t.pdf(0, 1), 1 / Math.PI, 1e-14, 'Cauchy density at 0');

// ---------------------------------------------------------------- chi-square
D.chi.forEach(function (r) {
  var x = r[0], k = r[1];
  near(E.chisq.cdf(x, k), r[2], TOL, 'χ²_' + k + ' cdf(' + x + ')');
  near(E.chisq.sf(x, k), r[3], TOL, 'χ²_' + k + ' sf(' + x + ')');
});
D.chiq.forEach(function (r) { near(E.chisq.quantile(r[0], r[1]), r[2], TOL, 'χ²⁻¹_' + r[1] + '(' + r[0] + ')'); });
near(E.chisq.quantile(0.95, 1), 3.841458820694124, 1e-12, 'χ² 0.95, 1 df = 3.841');
near(E.chisq.quantile(0.95, 4), 9.487729036781154, 1e-12, 'χ² 0.95, 4 df = 9.488');
near(E.chisq.quantile(0.99, 10), 23.209251158954356, 1e-12, 'χ² 0.99, 10 df = 23.209');
near(E.chisq.sf(3.841458820694124, 1), 0.05, 1e-12, 'χ² sf at the critical value');

// ---------------------------------------------------------------- F
D.f.forEach(function (r) {
  var x = r[0], a = r[1], b = r[2];
  near(E.f.cdf(x, a, b), r[3], TOL, 'F_' + a + ',' + b + ' cdf(' + x + ')');
  near(E.f.sf(x, a, b), r[4], TOL, 'F_' + a + ',' + b + ' sf(' + x + ')');
});
D.fq.forEach(function (r) { near(E.f.quantile(r[0], r[1], r[2]), r[3], TOL, 'F⁻¹_' + r[1] + ',' + r[2] + '(' + r[0] + ')'); });
near(E.f.quantile(0.95, 3, 20), 3.098391212140781, 1e-12, 'F 0.95; 3, 20 = 3.098');
near(E.f.quantile(0.99, 2, 27), 5.4881177684207, 1e-12, 'F 0.99; 2, 27 = 5.488');
// t² = F(1, ν)
near(E.f.sf(Math.pow(2.5, 2), 1, 12), E.t.twoSided(2.5, 12), 1e-12, 't² = F(1, ν)');

// ---------------------------------------------------------------- descriptive statistics
['A', 'SK', 'S1'].forEach(function (k) {
  var d = E.describe(T.data[k]), r = T.desc[k];
  eq(d.n, r.n, k + ' n');
  ['mean', 'sd', 'se', 'ciLo', 'ciHi', 'skew', 'kurt', 'g1', 'g2', 'median', 'q1', 'q3'].forEach(function (f) { near(d[f], r[f], TTOL, k + ' ' + f, 1e-12); });
  near(d.variance, r.var, TTOL, k + ' variance');
});
(function () {
  var d = E.describe([2, 4, 4, 4, 5, 5, 7, 9, NaN, NaN]);
  eq(d.n, 8, 'n excludes missing'); eq(d.missing, 2, 'missing counted');
  eq(d.mean, 5, 'mean'); near(d.sd, 2.138089935299395, 1e-14, 'sample SD (n − 1)');
  eq(JSON.stringify(d.modes), '[4]', 'mode'); eq(d.modeCount, 3, 'mode count');
  near(d.cv, 2.138089935299395 / 5, 1e-14, 'coefficient of variation');
  eq(d.min, 2, 'min'); eq(d.max, 9, 'max'); eq(d.range, 7, 'range'); eq(d.sum, 40, 'sum');
  ok(isNaN(E.describe([-1, 2, 3]).cv), 'no CV for data with negatives');
  var u = E.describe([1, 2, 3, 4]);
  eq(u.modes.length, 0, 'no mode when no value repeats');
  var one = E.describe([7]);
  eq(one.n, 1, 'single value n'); ok(one.sd == null || isNaN(one.sd), 'single value has no SD');
  var e = E.describe([]);
  eq(e.n, 0, 'empty n');
  near(E.sum([1e16, 1, -1e16]), 1, 0, 'compensated sum keeps small terms');
  near(E.describe([1e9 + 1, 1e9 + 2, 1e9 + 3]).variance, 1, 1e-9, 'variance stable for large offsets');
  var c90 = E.describe(T.data.A, { conf: 0.9 });
  near((c90.ciHi - c90.ciLo) / 2, E.t.quantile(0.95, 14) * T.desc.A.se, 1e-12, '90% CI half-width = t·SE');
})();

// ---------------------------------------------------------------- quantile methods (vs NumPy's nine)
var PS = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
Object.keys(T.quant).forEach(function (name) {
  var Q = T.quant[name], s = Q.x.slice().sort(function (a, b) { return a - b; });
  Object.keys(Q.q).forEach(function (type) {
    PS.forEach(function (p, i) { near(E.quantileSorted(s, p, +type), Q.q[type][i], 1e-12, 'quantile type ' + type + ' ' + name + ' p=' + p, 1e-12); });
  });
});
(function () {
  var odd = [1, 2, 3, 4, 5, 6, 7], even = [1, 2, 3, 4, 5, 6, 7, 8];
  eq(E.quantileSorted(odd, 0.25, 'tukey'), 2.5, 'Tukey hinge Q1 (odd n, median included)');
  eq(E.quantileSorted(odd, 0.75, 'tukey'), 5.5, 'Tukey hinge Q3');
  eq(E.quantileSorted(odd, 0.25, 'mm'), 2, 'TI / Moore–McCabe Q1 (median excluded)');
  eq(E.quantileSorted(odd, 0.75, 'mm'), 6, 'TI / Moore–McCabe Q3');
  eq(E.quantileSorted(even, 0.25, 'tukey'), 2.5, 'Tukey Q1 even n');
  eq(E.quantileSorted(even, 0.25, 'mm'), 2.5, 'TI Q1 even n');
  eq(E.quantileSorted(even, 0.25, 6), 2.25, 'Excel QUARTILE.EXC Q1');
  eq(E.quantileSorted(even, 0.25, 7), 2.75, 'Excel QUARTILE.INC Q1');
  eq(E.median([5, 1, 3]), 3, 'median odd'); eq(E.median([4, 1, 3, 2]), 2.5, 'median even');
  eq(E.QUANTILE_METHODS.length, 11, 'eleven quartile methods offered');
  eq(E.quantileMethod(7).short, 'R-7', 'default method R-7');
})();

// ---------------------------------------------------------------- t-tests
(function () {
  var A = T.data.A, B = T.data.B, Cc = T.data.C, r;
  r = E.tOneSample(A, 5.0);
  near(r.t, T.t1.t, TTOL, 'one-sample t'); eq(r.df, 14, 'one-sample df'); near(r.p, T.t1.p, TTOL, 'one-sample p');
  near(r.ci[0], T.t1.lo, TTOL, 'one-sample CI lo'); near(r.ci[1], T.t1.hi, TTOL, 'one-sample CI hi');
  r = E.tOneSample(A, 5.0, 'greater');
  near(r.p, T.t1g.p, TTOL, 'one-sample p (greater)'); near(r.ci[0], T.t1g.lo, TTOL, 'one-sided CI lower bound'); eq(r.ci[1], Infinity, 'one-sided CI upper = ∞');
  r = E.tOneSample(A, 5.8, 'less', 0.90);
  near(r.p, T.t1l.p, TTOL, 'one-sample p (less)'); near(r.ci[1], T.t1l.hi, TTOL, 'one-sided 90% CI upper');
  r = E.tTwoSample(A, B);
  near(r.t, T.welch.t, TTOL, 'Welch t'); near(r.df, T.welch.df, TTOL, 'Welch df'); near(r.p, T.welch.p, TTOL, 'Welch p');
  near(r.ci[0], T.welch.lo, TTOL, 'Welch CI lo'); near(r.ci[1], T.welch.hi, TTOL, 'Welch CI hi');
  r = E.tTwoSample(A, B, 'two-sided', 0.95, true);
  near(r.t, T.pooled.t, TTOL, 'pooled t'); eq(r.df, 25, 'pooled df'); near(r.p, T.pooled.p, TTOL, 'pooled p');
  near(r.ci[0], T.pooled.lo, TTOL, 'pooled CI lo'); near(r.ci[1], T.pooled.hi, TTOL, 'pooled CI hi');
  near(r.d, T.cohen.d, TTOL, 'Cohen’s d (pooled SD)');
  ok(Math.abs(r.g) < Math.abs(r.d), 'Hedges’ g shrinks d');
  r = E.tTwoSample(A, Cc, 'greater');
  near(r.t, T.welchg.t, TTOL, 'Welch t (greater)'); near(r.df, T.welchg.df, TTOL, 'Welch df (greater)'); near(r.p, T.welchg.p, TTOL, 'Welch p (greater)');
  r = E.tPaired(T.data.S1, T.data.S2);
  near(r.t, T.paired.t, TTOL, 'paired t (Student’s sleep data)'); eq(r.df, 9, 'paired df'); near(r.p, T.paired.p, TTOL, 'paired p');
  near(r.ci[0], T.paired.lo, TTOL, 'paired CI lo'); near(r.ci[1], T.paired.hi, TTOL, 'paired CI hi');
  near(r.d, T.cohen.dz, TTOL, 'Cohen’s dz'); eq(r.n, 10, 'paired n');
  near(r.meanDiff, -1.58, 1e-12, 'mean difference −1.58 (Student 1908)');
  // pairs with a missing value are dropped
  r = E.tPaired([1, 2, NaN, 4, 5], [1.5, 2.5, 3, NaN, 6]);
  eq(r.n, 3, 'paired drops incomplete pairs');
  ok(E.tOneSample([1], 0).error, 'one-sample needs n ≥ 2');
  ok(E.tOneSample([3, 3, 3], 0).error || !isFinite(E.tOneSample([3, 3, 3], 0).t), 'zero variance flagged');
})();

// ---------------------------------------------------------------- ANOVA
(function () {
  var r = E.anova([T.data.A, T.data.B, T.data.C], ['A', 'B', 'C']);
  near(r.F, T.anova.F, TTOL, 'ANOVA F'); near(r.p, T.anova.p, TTOL, 'ANOVA p');
  eq(r.dfb, 2, 'ANOVA df between'); eq(r.dfw, 34, 'ANOVA df within');
  near(r.levene.F, T.levene.W, TTOL, 'Brown–Forsythe W'); near(r.levene.p, T.levene.p, TTOL, 'Brown–Forsythe p');
  near(r.welch.F, T.welchAnova.F, TTOL, 'Welch F'); near(r.welch.df2, T.welchAnova.df2, TTOL, 'Welch df2'); near(r.welch.p, T.welchAnova.p, TTOL, 'Welch ANOVA p');
  near(r.eta2, r.ssb / r.sst, 1e-14, 'η² = SSB/SST');
  near(r.ssb + r.ssw, r.sst, 1e-12, 'SSB + SSW = SST');
  ok(r.omega2 < r.eta2, 'ω² < η²');
  // two groups: F = t² of the pooled t-test
  var two = E.anova([T.data.A, T.data.B]);
  near(two.F, Math.pow(T.pooled.t, 2), 1e-12, 'two-group ANOVA F = pooled t²');
  near(two.p, T.pooled.p, 1e-10, 'two-group ANOVA p = pooled t p');
  ok(E.anova([[1, 2, 3]]).error, 'ANOVA needs two groups');
})();

// ---------------------------------------------------------------- correlation & regression (Anscombe I)
(function () {
  var X = T.anscombe.x, Y = T.anscombe.y, r;
  r = E.pearson(X, Y);
  near(r.r, T.pearson.r, TTOL, 'Pearson r'); near(r.p, T.pearson.p, TTOL, 'Pearson p');
  near(r.ci[0], T.pearson.lo, TTOL, 'Pearson CI lo (Fisher z)'); near(r.ci[1], T.pearson.hi, TTOL, 'Pearson CI hi');
  r = E.spearman(T.ties.x, T.ties.y);
  near(r.r, T.spearman.rho, TTOL, 'Spearman ρ with ties'); near(r.p, T.spearman.p, TTOL, 'Spearman p');
  eq(E.spearman([1, 2, 3, 4, 5], [2, 4, 9, 16, 30]).r, 1, 'Spearman ρ = 1 for monotone data');
  var f = E.linreg(X, Y);
  near(f.b1, T.linreg.slope, TTOL, 'slope 0.5001'); near(f.b0, T.linreg.intercept, TTOL, 'intercept 3.0001');
  near(f.seB1, T.linreg.se, TTOL, 'SE slope'); near(f.seB0, T.linreg.ise, TTOL, 'SE intercept');
  near(f.pB1, T.linreg.p, TTOL, 'p slope'); near(f.r2, T.ols.r2, TTOL, 'r²'); near(f.adjR2, T.ols.adj, TTOL, 'adjusted r²');
  near(f.F, T.ols.F, TTOL, 'F'); near(f.pF, T.ols.pF, TTOL, 'p of F'); near(f.s, T.ols.s, TTOL, 'residual SE');
  near(f.ciB0[0], T.ols.ci0[0], TTOL, 'CI intercept lo'); near(f.ciB0[1], T.ols.ci0[1], TTOL, 'CI intercept hi');
  near(f.ciB1[0], T.ols.ci1[0], TTOL, 'CI slope lo'); near(f.ciB1[1], T.ols.ci1[1], TTOL, 'CI slope hi');
  near(f.tB0, T.ols.t0, TTOL, 't intercept'); near(f.pB0, T.ols.p0, TTOL, 'p intercept');
  near(f.bp.lm, T.ols.bp.lm, TTOL, 'Breusch–Pagan LM'); near(f.bp.p, T.ols.bp.p, TTOL, 'Breusch–Pagan p');
  var pr = E.predict(f, 8.5);
  near(pr.y, T.ols.pred.y, TTOL, 'prediction'); near(pr.ci[0], T.ols.pred.clo, TTOL, 'CI of mean lo'); near(pr.ci[1], T.ols.pred.chi, TTOL, 'CI of mean hi');
  near(pr.pi[0], T.ols.pred.plo, TTOL, 'prediction interval lo'); near(pr.pi[1], T.ols.pred.phi, TTOL, 'prediction interval hi');
  var sr = 0; f.resid.forEach(function (e) { sr += e; });
  near(sr, 0, 1e-12, 'residuals sum to 0', 1);
  near(f.r2, Math.pow(T.pearson.r, 2), 1e-12, 'r² = Pearson r²');
  near(f.pB1, T.pearson.p, 1e-10, 'slope p = correlation p');
  ok(E.linreg([1, 1, 1], [1, 2, 3]).error, 'regression with constant x is refused');
  var m = E.corrMatrix([X, Y, T.anscombe.x.map(function (v) { return v * v; })], 'pearson');
  near(m[1][0].r, T.pearson.r, 1e-12, 'matrix entry = Pearson r');
})();

// ---------------------------------------------------------------- chi-square & Fisher
(function () {
  var r = E.chiSquare(T.chi.table);
  near(r.chi2, T.chi.chi2, TTOL, 'χ² 3×3'); eq(r.df, 4, 'χ² df'); near(r.p, T.chi.p, TTOL, 'χ² p');
  near(r.cramersV, T.chi.V, TTOL, 'Cramér’s V'); near(r.expected[0][0], T.chi.e00, 1e-12, 'expected count');
  ok(!r.fisher, 'no Fisher test beyond 2×2');
  r = E.chiSquare(T.chi22.table);
  near(r.chi2, T.chi22.chi2, TTOL, 'χ² 2×2'); near(r.p, T.chi22.p, TTOL, 'χ² 2×2 p');
  near(r.yates.chi2, T.chi22.yates, TTOL, 'Yates χ²'); near(r.yates.p, T.chi22.py, TTOL, 'Yates p');
  near(r.fisher.p, T.chi22.fisher, TTOL, 'Fisher exact p'); near(r.fisher.oddsRatio, T.chi22.oddsratio, TTOL, 'odds ratio');
  near(E.fisherExact([[3, 1], [1, 3]]).p, T.tea.p, TTOL, 'Fisher’s tea-tasting p = 0.486');
  near(E.fisherExact([[10, 0], [2, 9]]).p, T.fisher2.p, TTOL, 'Fisher p with a zero cell');
  var ct = E.crosstab(['x', 'y', 'x', 'x', null, 'y'], ['p', 'p', 'q', 'q', 'q', null]);
  eq(JSON.stringify(ct.table), '[[1,2],[1,0]]', 'crosstab counts'); eq(ct.dropped, 2, 'crosstab drops incomplete rows');
  ok(E.chiSquare([[1, 2]]).error, 'χ² needs two rows');
  var zero = E.chiSquare([[5, 0, 3], [4, 0, 6]]);
  ok(!zero.error && zero.df === 1, 'all-zero column dropped (df 1)');
  var low = E.reports.chiSquare(E.chiSquare([[2, 3], [1, 4]]), { alpha: 0.05 });
  ok(low.checks.some(function (c) { return c.ok === false && /expected counts below 5/.test(c.text); }), 'low expected counts flagged');
})();

// ---------------------------------------------------------------- normality
(function () {
  Object.keys(T.sw).forEach(function (k) {
    var s = E.shapiroWilk(T.sw[k].x);
    near(s.w, T.sw[k].W, 1e-9, 'Shapiro–Wilk W ' + k + ' (n = ' + T.sw[k].x.length + ')');
    near(s.p, T.sw[k].p, 1e-8, 'Shapiro–Wilk p ' + k);
  });
  Object.keys(T.dp).forEach(function (k) {
    var s = E.dagostinoPearson(T.sw[k].x);
    near(s.k2, T.dp[k].k2, TTOL, 'D’Agostino K² ' + k); near(s.p, T.dp[k].p, TTOL, 'D’Agostino p ' + k);
  });
  ok(E.shapiroWilk([1, 2]).error, 'Shapiro–Wilk needs n ≥ 3');
  ok(E.shapiroWilk([4, 4, 4, 4]).error, 'Shapiro–Wilk refuses constant data');
  ok(E.dagostinoPearson([1, 2, 3, 4, 5]).error, 'D’Agostino needs n ≥ 8');
})();

// ---------------------------------------------------------------- parsing messy input
(function () {
  var cases = [
    ['1,234.5', 1234.5], ['(12.5)', -12.5], ['−3', -3], ['$1,200', 1200], ['45%', 45], ['1e-3', 0.001], ['+7', 7],
    ['.5', 0.5], ['-.5', -0.5], ['1 234', 1234], ['  42 ', 42], ['"3.5"', 3.5],
  ];
  cases.forEach(function (c) { eq(E.parseNumber(c[0]), c[1], 'parseNumber ' + JSON.stringify(c[0])); });
  ok(isNaN(E.parseNumber('NA')) && E.parseNumber('NA') !== undefined, 'NA is missing (NaN)');
  ok(isNaN(E.parseNumber('')), 'blank is missing');
  ['abc', '12.5kg', '3–4', '1/2', '--3', '1,5'].forEach(function (s) { eq(E.parseNumber(s), undefined, 'not a number: ' + s); });
  eq(E.parseNumber('1,5', true), 1.5, 'decimal comma');
  eq(E.parseNumber('1.234.567', true), 1234567, 'dot thousands with decimal comma');
  eq(E.parseNumber('€3,50', true), 3.5, 'euro with decimal comma');
  ['NA', 'n/a', '#N/A', 'null', '-', '–', '?', 'NaN', ''].forEach(function (s) { ok(E.isMissingToken(s), 'missing token ' + JSON.stringify(s)); });
  ok(!E.isCatMissing('None'), '“None” is a category, not a gap');

  eq(E.fmtDate(E.parseDate('2024-03-05')), '2024-03-05', 'ISO date');
  eq(E.fmtDate(E.parseDate('2024-03-05T10:30'), true), '2024-03-05 10:30', 'ISO date-time');
  eq(E.fmtDate(E.parseDate('Mar 5, 2024')), '2024-03-05', 'Mon d, yyyy');
  eq(E.fmtDate(E.parseDate('5 Mar 2024')), '2024-03-05', 'd Mon yyyy');
  eq(E.fmtDate(E.parseDate('2024/3/5')), '2024-03-05', 'y/m/d');
  eq(E.fmtDate(E.parseDate('05/03/2024', 'dmy')), '2024-03-05', 'd/m/y when the column says so');
  ok(isNaN(E.parseDate('2024-02-30')), 'impossible date rejected');
  ok(isNaN(E.parseDate('13/13/2024')), 'impossible d/m rejected');

  function P(t, o) { return E.parse(t, o); }
  var d = P('12, 15 9; 22\n7');
  eq(d.mode, 'list', 'mixed separators → list'); eq(JSON.stringify(d.cols[0].num), '[12,15,9,22,7]', 'list values');
  d = P('1,5 2,25 3,0 4,75');
  ok(d.decComma && d.cols[0].num[1] === 2.25, 'decimal-comma list');
  d = P('Minutes:\n8 11 31 43\n19 21 48 16\n22 21 20 25');
  eq(d.mode, 'list', 'labelled block of numbers is a list'); eq(d.cols[0].name, 'Minutes', 'list label becomes the name'); eq(d.n, 12, 'all 12 values');
  d = P('name,amount\n"Smith, J","1,200"\nLee,300\nKim,NA\n');
  eq(d.delim, ',', 'CSV'); eq(d.cols[0].cat[0], 'Smith, J', 'quoted comma kept'); eq(d.cols[1].num[0], 1200, 'quoted thousands'); eq(d.cols[1].missing, 1, 'NA missing');
  d = P('﻿a\tb\r\n1\t2\r\n3\t\r\n5\t6\r\n');
  eq(d.delim, '\t', 'TSV with BOM and CRLF'); eq(d.cols[0].name, 'a', 'BOM stripped'); eq(d.cols[1].missing, 1, 'blank cell missing');
  d = P('| a | b |\n|---|---:|\n| 1 | x |\n| 2 | y |\n| – | z |');
  eq(d.delim, 'md', 'Markdown table'); eq(d.cols[0].type, 'numeric', 'md numeric col'); eq(d.cols[0].missing, 1, 'en dash = missing'); eq(d.cols[1].type, 'categorical', 'md text col');
  d = P('x;y\n1,5;2\n2,5;3\n3,5;4');
  ok(d.delim === ';' && d.decComma && d.cols[0].num[2] === 3.5, 'semicolon CSV with decimal commas');
  d = P('a,b,c\n1,2,3\n4,5\n6,7,8\n9,10,11');
  ok(d.notes.length === 1 && d.cols[2].missing === 1, 'ragged row noted and padded');
  d = P('Name     Score   Age\nAnn      12.5    31\nBob      14      29\nCy       NA      40');
  ok(d.delim === 'ws' && d.cols.length === 3 && d.cols[1].missing === 1, 'whitespace-aligned table');
  d = P('Day,Temp\n01/02/2024,3\n15/02/2024,5\n28/02/2024,4');
  eq(d.cols[0].type, 'date', 'date column'); eq(E.fmtDate(d.cols[0].ms[0]), '2024-02-01', 'day-first inferred from 15/02');
  d = P('Year,Sales\n2019,10\n2020,12\n2021,15');
  eq(d.cols[0].type, 'numeric', 'bare years stay numeric');
  d = P('a,b\n1,x\n2,y', { overrides: { a: 'categorical', b: 'ignore' } });
  ok(d.cols[0].type === 'categorical' && d.cols[0].auto === 'numeric' && d.cols[1].type === 'ignore', 'type overrides');
  d = P('1 2\n3 4', { readAs: 'table' });
  ok(d.mode === 'table' && d.cols.length === 2, 'read as table');
  d = P('1,2\n3,4\n5,6');
  ok(d.mode === 'table' && d.cols.length === 2 && d.cols[0].name === 'A', 'headerless x,y pairs → columns A, B');
  d = P('apple, banana, apple, cherry');
  ok(d.cols[0].type === 'categorical' && d.n === 4, 'words → categorical list');
  d = P('−1.5 −2 3');
  eq(JSON.stringify(d.cols[0].num), '[-1.5,-2,3]', 'unicode minus');
  d = P('Name;Height (cm);Weight\nAnna;172,5;61\nBo;181;NA\nCy;165,2;58,5\nDee;bad;70\nEd;178,0;82');
  ok(d.cols[1].type === 'numeric' && d.cols[1].bad === 1 && d.cols[1].missing === 1, 'one stray word in a small numeric column');
  d = P('Age group,Drink\n18–29,None\n30–49,Tea\n50+,None\n18–29,Latte');
  eq(d.cols[1].missing, 0, '“None” kept as an answer'); eq(d.cols[0].type, 'categorical', 'ranges like 18–29 are categories');
  d = P('   \n  ');
  eq(d.mode, 'empty', 'blank input');
  d = P('a,a,b\n1,2,3\n4,5,6');
  eq(d.cols.map(function (c) { return c.name; }).join('|'), 'a|a (2)|b', 'duplicate header names made unique');
  var big = 'v\n'; for (var i = 0; i < 20000; i++) big += (i % 97) + '\n';
  var t0 = Date.now(); d = P(big);
  ok(d.n === 20000 && Date.now() - t0 < 2000, '20,000 rows parse quickly (' + (Date.now() - t0) + ' ms)');
})();

// ---------------------------------------------------------------- finding data in a note
(function () {
  var doc = 'Intro.\n\n| Group | Score |\n| --- | ---: |\n| a | 12 |\n| b | 19 |\n\nText.\n\n```csv\nx,y\n1,2\n3,4\n```\n\nRain: 12 8 0 3.5 22\n\nEnd.';
  var c = E.findData(doc, 0);
  eq(c.length, 3, 'three data blocks found');
  eq(c[0].kind, 'markdown', 'nearest first: the table'); eq(c[0].from, 2, 'table starts at line 3');
  c = E.findData(doc, 11);
  eq(c[0].kind, 'csv', 'cursor inside the csv fence'); eq(c[0].dist, 0, 'distance 0 at the cursor'); eq(c[0].ds.cols.length, 2, 'fence parsed');
  c = E.findData(doc, 15);
  eq(c[0].kind, 'list', 'number paragraph'); eq(c[0].ds.cols[0].name, 'Rain', 'label kept');
  eq(E.findData('Just prose here.\nNothing else.', 0).length, 0, 'prose is not data');
  eq(E.findData('```js\nvar a = [1, 2, 3];\n```', 0).length, 0, 'code fences other than csv/tsv are skipped');
})();

// ---------------------------------------------------------------- charts geometry
(function () {
  var m = [8, 11, 31, 43, 34, 35, 24, 18, 23, 35, 19, 21, 48, 16, 15, 14, 25, 20, 16, 16, 22, 21, 20, 25, 14, 16, 17, 12, 27, 56, 23, 32, 17, 39, 23, 35, 17, 22, 24, 46];
  ['fd', 'sturges', 'scott', 12].forEach(function (k) {
    var hb = E.histogram(m, k), tot = 0;
    hb.counts.forEach(function (x) { tot += x; });
    eq(tot, 40, 'histogram ' + k + ' counts every value');
    ok(hb.edges[0] <= 8 && hb.edges[hb.edges.length - 1] > 56, 'histogram ' + k + ' covers the range');
    eq(hb.edges.length, hb.counts.length + 1, 'histogram ' + k + ' edges');
  });
  eq(E.histogram(m, 'fd').width, 10, 'FD width rounds to 10');
  ok(Math.abs(E.histogram(m, 12).counts.length - 12) <= 1, 'custom 12 bins → nearest count with round edges');
  eq(E.histogram([5, 5, 5], 'fd').counts[0], 3, 'constant data → one bin');
  var nt = E.niceTicks(-3.2, 17.9, 6);
  eq(JSON.stringify(nt.ticks), '[-5,0,5,10,15,20]', 'nice ticks');
  eq(JSON.stringify(E.niceTicks(0, 1, 5).ticks), '[0,0.2,0.4,0.6,0.8,1]', 'nice decimal ticks');
  var b = E.boxStats([1, 2, 3, 4, 5, 6, 7, 8, 9, 30], 7);
  eq(JSON.stringify(b.outliers), '[30]', 'Tukey fence outlier'); eq(b.hi, 9, 'whisker stops at the last value inside the fence'); eq(b.median, 5.5, 'box median');
  var q = E.qq([3, 1, 2]);
  near(q.points[0][0], -0.8694237732888862, 1e-12, 'Blom plotting position'); eq(q.points[2][1], 3, 'Q–Q sorted values');
  eq(E.sparkline([0, 1, 2, 4, 8]), ' ▁▂▄█', 'sparkline');
})();

// ---------------------------------------------------------------- formatting & reports
(function () {
  eq(E.fmtP(0.04567), '0.0457', 'p to 3 significant digits'); eq(E.fmtP(0.0004567), '0.00046', 'small p');
  eq(E.fmtP(1e-20), '< 1e-16', 'p floor'); eq(E.fmtP(0.99999), '1.000', 'p ceiling');
  eq(E.fmtVal(3.14159, 1), '3.142', 'data decimals + 2'); eq(E.fmtFixed(-0.0001, 2), '0.00', 'no negative zero');
  eq(E.fmtCi([-Infinity, 2.5], function (v) { return v.toFixed(1); }), '-∞ to 2.5', 'open CI');
  var md = E.mdTable(['a', 'bb'], [['x', '1'], ['yy', '22.5']], ['l', 'r']);
  eq(md, '| a   | bb   |\n| --- | ----:|\n| x   |    1 |\n| yy  | 22.5 |', 'padded Markdown table');
  eq(E.mdTable(['a|b'], [['c']]).split('\n')[0], '| a\\|b |', 'pipes escaped');
  eq(E.tsv(['a', 'b'], [['1\t2', '∞']]), 'a\tb\n1 2\tInf', 'TSV cleans tabs and ∞');
  var fq = E.frequencies(['b', 'a', 'b', null, 'c', 'b', 'a']);
  eq(fq.rows[0].value, 'b', 'frequencies sorted by count'); eq(fq.missing, 1, 'frequency missing'); near(fq.rows[1].cum, 5 / 6, 1e-15, 'cumulative %');
  var ds = E.parse('Hours\tScore\n9.6\t91\n3.0\t65\n7.2\t74\n7.5\t75\n10.6\t84');
  var st = E.summaryTable(ds.cols, { qtype: 7, conf: 0.95 });
  eq(st.head.join('|'), '|Hours|Score', 'summary head');
  eq(st.rows.length, E.SUMMARY_ROWS.length, 'all summary rows');
  ok(st.rows.some(function (r) { return r[0] === '95% CI of mean'; }), 'CI row labelled with the level');
  var rep = E.reports.paired(E.tPaired(T.data.S1, T.data.S2), { alpha: 0.05, nameA: 'Drug A', nameB: 'Drug B', valuesA: T.data.S1, valuesB: T.data.S2, dec: 1 });
  ok(/^On average Drug A is 1\.580 lower than Drug B; the difference is significant at α = 0\.05 \(t\(9\) = -4\.062, p = 0\.00283\)/.test(rep.sentence), 'paired sentence: ' + rep.sentence);
  var mdr = E.reportMarkdown(rep);
  ok(/^\*\*Paired t-test\*\* · Drug A − Drug B\n\n\| Measure +\| Value +\|\n\| -+ \| -+:\|\n\| t +\| +-4\.062 \|/.test(mdr), 'report Markdown header');
  ok(/\n> On average/.test(mdr) && /\n- ✓ |\n- · /.test(mdr), 'report Markdown sentence and checks');
  ok(E.reportTsv(rep).split('\n')[0] === 'Paired t-test\tDrug A − Drug B', 'report TSV');
  var nr = E.reports.normality(E.shapiroWilk(T.data.SK), E.dagostinoPearson(T.data.SK), E.describe(T.data.SK), { alpha: 0.05, name: 'Wait' });
  ok(/departs significantly .* right \(positive\) skew/.test(nr.sentence), 'normality sentence notes skew');
  var cr = E.reports.correlation(E.pearson(T.anscombe.x, T.anscombe.y), { alpha: 0.05, nameX: 'x', nameY: 'y', valuesX: T.anscombe.x, valuesY: T.anscombe.y, conf: 0.95 });
  ok(/strong positive correlation \(r = 0\.82, p = 0\.00217, n = 11\)/.test(cr.sentence), 'correlation sentence: ' + cr.sentence);
  var rr = E.reports.regression(E.linreg(T.anscombe.x, T.anscombe.y), { alpha: 0.05, nameX: 'x', nameY: 'y', decY: 2 });
  ok(/^Each 1-unit increase in x goes with an increase of 0\.5001 in y/.test(rr.sentence), 'regression sentence: ' + rr.sentence);
  eq(E.dLabel(0.1), 'negligible', 'd label'); eq(E.dLabel(-0.9), 'large', 'd label uses |d|');
})();

// ---------------------------------------------------------------- SVG charts
(function () {
  var th = { text: '#111', muted: '#555', faint: '#999', grid: '#eee', axis: '#ccc', surface: '#fff', c1: '#0284c7', c2: '#c2410c', bg: '#fff', font: 'sans-serif' };
  var m = T.data.SK, hb = E.histogram(m, 'fd'), d = E.describe(m);
  var svgs = [
    C.histogram({ edges: hb.edges, counts: hb.counts, label: 'Wait', normal: { mean: d.mean, sd: d.sd } }, { w: 520, h: 260 }, th),
    C.boxplot([{ name: 'A', s: E.boxStats(T.data.A) }, { name: 'B', s: E.boxStats(T.data.B) }], { w: 520 }, th, { label: 'Value' }),
    C.strip([{ name: 'A', values: T.data.A, mean: E.mean(T.data.A) }], { w: 360 }, th, { label: 'Value' }),
    C.scatter({ x: T.anscombe.x, y: T.anscombe.y, xLabel: 'x', yLabel: 'y', fit: E.linreg(T.anscombe.x, T.anscombe.y), id: 't' }, { w: 520, h: 280 }, th),
    C.residuals(E.linreg(T.anscombe.x, T.anscombe.y), { w: 520, h: 200 }, th, { yLabel: 'y' }),
    C.qq(E.qq(m), { w: 400, h: 300 }, th, { label: 'Wait' }),
    C.bars(E.frequencies(['a', 'b', 'a', 'c']).rows, { w: 400 }, th, { label: 'Letter' }),
  ];
  svgs.forEach(function (s, i) {
    ok(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]* width="\d+(\.\d+)?" height="\d+(\.\d+)?"/.test(s), 'chart ' + i + ' is an SVG with a size');
    ok(!/NaN|undefined|Infinity/.test(s), 'chart ' + i + ' has no NaN / undefined');
    ok(/data-tip="/.test(s), 'chart ' + i + ' marks carry tooltips');
    ok(/<\/svg>$/.test(s), 'chart ' + i + ' closes');
  });
  eq(C.tick(-1500, 0), '−1500', 'tick uses a true minus');
  eq(C.tick(25000, 0), '25,000', 'tick groups thousands');
  eq(C.tick(2500000, 0), '2.5M', 'compact millions');
  eq(C.dateTicks(Date.UTC(2026, 2, 1) / 864e5, Date.UTC(2026, 3, 25) / 864e5, 8).map(function (t) { return t.s; })[0], 'Mar 2', 'weekly date ticks on Mondays');
  ok(/&lt;b&gt;/.test(C.bars([{ value: '<b>', count: 1, pct: 1 }], { w: 300 }, th, { label: 'x' })), 'labels escaped');
})();

if (worst.rel) console.log('worst relative error: ' + worst.rel.toExponential(2) + ' (' + worst.name + ')');
if (fails) { console.log('statslab: ' + fails + ' of ' + checks + ' checks FAILED'); process.exit(1); }
console.log('statslab: ok — ' + checks + ' checks');

// ---------------------------------------------------------------- reference data
// mpmath (34 digits). ncdf/nsf/nq: [x, value]; tcdf: [t, df, cdf]; tq: [p, df, t]; chi: [x, k, cdf, sf];
// chiq: [p, k, x]; f: [x, d1, d2, cdf, sf]; fq: [p, d1, d2, x]; lgamma: [x, value]; gammaP: [a, x, P, Q]; betaI: [x, a, b, I]
function refDist() {
  return {
    "ncdf": [[-38,2.88542835e-316],[-30,4.906713927148187e-198],[-20,2.7536241186062337e-89],[-10,7.619853024160525e-24],[-8.5,9.479534822203318e-18],[-5,2.866515718791939e-07],[-3,0.0013498980316300946],[-2.5,0.006209665325776135],[-1.96,0.024997895148220435],[-1,0.15865525393145705],[-0.5,0.3085375387259869],[-0.001,0.49960105778608893],[0,0.5],[0.3,0.6179114221889527],[1,0.8413447460685429],[1.5,0.9331927987311419],[2,0.9772498680518208],[3,0.9986501019683699],[5,0.9999997133484281],[8,0.9999999999999993]],
    "nsf": [[1,0.15865525393145705],[3,0.0013498980316300946],[6,9.86587645037698e-10],[10,7.619853024166149e-24],[20,0.0],[37,0.0]],
    "nq": [[1e-300,-37.0470962993612],[1e-100,-21.273453560965326],[1e-20,-9.262340089798407],[1e-10,-6.361340902404057],[1e-05,-4.264890793922825],[0.001,-3.0902323061678136],[0.01,-2.326347874040841],[0.025,-1.9599639845400543],[0.05,-1.6448536269514726],[0.1,-1.2815515655446004],[0.25,-0.6744897501960817],[0.4,-0.2533471031357997],[0.6,0.2533471031357997],[0.75,0.6744897501960817],[0.9,1.2815515655446006],[0.95,1.6448536269514722],[0.975,1.9599639845400538],[0.99,2.3263478740408408],[0.999,3.090232306167813],[0.999999,4.753424308817087],[0.9999999999,6.361340889697422]],
    "tcdf": [[-50,0.5,0.04535260640296638],[-10,0.5,0.10133867638566557],[-4,0.5,0.15961004149433577],[-2,0.5,0.22275744509156561],[-1,0.5,0.3011216108413221],[-0.1,0.5,0.4731658105643032],[0.5,0.5,0.6213409635352817],[1.5,0.5,0.7460491046759458],[3,0.5,0.8163459220070283],[8,0.5,0.8867474535962107],[40,0.5,0.9492951000352529],[-50,1,0.006365349100972796],[-10,1,0.03172551743055357],[-4,1,0.07797913037736932],[-2,1,0.14758361765043326],[-1,1,0.25],[-0.1,1,0.4682744825694464],[0.5,1,0.6475836176504333],[1.5,1,0.8128329581890011],[3,1,0.8975836176504333],[8,1,0.9604165758394344],[40,1,0.9920439100879742],[-50,2,0.00019988007994404028],[-10,2,0.004926228511662845],[-4,2,0.02859547920896832],[-2,2,0.09175170953613698],[-1,2,0.2113248654051871],[-0.1,2,0.4647327192070701],[0.5,2,0.6666666666666666],[1.5,2,0.8638034375544995],[3,2,0.9522670168666454],[8,2,0.9923659639173309],[40,2,0.9996877926639076],[-50,2.5,4.0652475424793605e-05],[-10,2.5,0.002220747883653712],[-4,2.5,0.019506487920659125],[-2,2.5,0.078695747878983],[-1,2.5,0.20203051363913674],[-0.1,2.5,0.46390327203124476],[0.5,2.5,0.6711510400651427],[1.5,2.5,0.8760817734568519],[3,2.5,0.9637119522254841],[8,2.5,0.9961716779344783],[40,2.5,0.9999290218285475],[-50,3,8.808576020635988e-06],[-10,3,0.0010641995292070751],[-4,3,0.014004228005073083],[-2,3,0.0696629842794216],[-1,3,0.19550110947788532],[-0.1,3,0.4633261744004029],[0.5,3,0.6742760175759245],[1.5,3,0.8847080673775884],[3,3,0.9711655571887814],[8,3,0.9979617112061072],[40,3,0.9999828096596054],[-50,5,3.0238788133006125e-08],[-10,5,8.54737878714818e-05],[-4,5,0.005161707740415727],[-2,5,0.05096973941492918],[-1,5,0.1816087338245613],[-0.1,5,0.4621150705773302],[0.5,5,0.6808505641795355],[1.5,5,0.9030481598787633],[3,5,0.9849503760512687],[8,5,0.9997535466697138],[40,5,0.9999999079401891],[-50,10,1.23715516465134e-13],[-10,10,7.947765877982059e-07],[-4,10,0.0012591663123683462],[-2,10,0.03669401738537018],[-1,10,0.17044656615102993],[-0.1,10,0.46116035928220417],[0.5,10,0.6860531971285135],[1.5,10,0.9177463367772799],[3,10,0.9933281724887152],[8,10,0.9999941125286052],[40,10,0.9999999999988596],[-50,30,9.357708829611357e-31],[-10,30,2.2876257041148064e-11],[-4,30,0.00019092281804187843],[-2,30,0.02731252248149155],[-1,30,0.16265430771301495],[-0.1,30,0.4605048058951356],[0.5,30,0.6896384975574363],[1.5,30,0.927967035435677],[3,30,0.9973050179671741],[8,30,0.9999999968670887],[40,30,1.0],[-50,100,7.236081839880695e-73],[-10,100,4.9508444922970696e-17],[-4,100,6.076182215038084e-05],[-2,100,0.02410608936556684],[-1,100,0.1598620778920617],[-0.1,100,0.4602722655479256],[0.5,100,0.6909132170845567],[1.5,100,0.9316174709376556],[3,100,0.9982960423283352],[8,100,0.9999999999988636],[40,100,1.0],[-50,1000,1.3793362061625824e-274],[-10,1000,8.335351479300033e-23],[-4,1000,3.400495960439079e-05],[-2,1000,0.02288517324662582],[-1,1000,0.15877620904233616],[-0.1,1000,0.46018218451180204],[0.5,1000,0.6914074595830626],[1.5,1000,0.933034980588957],[3,1000,0.9986166454778809],[8,1000,0.9999999999999983],[40,1000,1.0],[-50,100000.0,0.0],[-10,100000.0,7.816507650103639e-24],[-4,100000.0,3.169399877859767e-05],[-2,100000.0,0.022751481728753232],[-1,100000.0,0.158656463782055],[-0.1,100000.0,0.4601722629533631],[0.5,100000.0,0.691461911172791],[1.5,100000.0,0.9331912202385847],[3,100000.0,0.9986497695579677],[8,100000.0,0.9999999999999993],[40,100000.0,1.0]],
    "tq": [[1e-12,0.5,-1.02849115631634e+23],[1e-06,0.5,-102849115631.63402],[0.001,0.5,-102849.11563017555],[0.025,0.5,-164.55767348048852],[0.05,0.5,-41.13600009287827],[0.1,0.5,-10.270324410234505],[0.3,0.5,-1.0095258786071661],[0.7,0.5,1.0095258786071657],[0.9,0.5,10.27032441023451],[0.95,0.5,41.136000092878206],[0.975,0.5,164.55767348048823],[0.999,0.5,102849.11563017537],[0.999999,0.5,102849115625.71901],[1e-12,1,-318309886183.79065],[1e-06,1,-318309.8861827435],[0.001,1,-318.30883898555044],[0.025,1,-12.706204736174705],[0.05,1,-6.313751514675043],[0.1,1,-3.077683537175253],[0.3,1,-0.7265425280053609],[0.7,1,0.7265425280053607],[0.9,1,3.077683537175254],[0.95,1,6.313751514675038],[0.975,1,12.706204736174694],[0.999,1,318.30883898555015],[0.999999,1,318309.88617359026],[1e-12,2,-707106.7811854868],[1e-06,2,-707.1057205259339],[0.001,2,-22.327124770119877],[0.025,2,-4.302652729749464],[0.05,2,-2.9199855803537256],[0.1,2,-1.8856180831641267],[0.3,2,-0.6172133998483676],[0.7,2,0.6172133998483674],[0.9,2,1.885618083164127],[0.95,2,2.9199855803537242],[0.975,2,4.302652729749462],[0.999,2,22.327124770119866],[0.999999,2,707.1057205157671],[1e-12,3,-10331.108244292485],[1e-06,3,-103.29946778041935],[0.001,3,-10.214531852407386],[0.025,3,-3.1824463052837095],[0.05,3,-2.3533634348018238],[0.1,3,-1.63774435369621],[0.3,3,-0.5843897274398187],[0.7,3,0.5843897274398185],[0.9,3,1.6377443536962104],[0.95,3,2.353363434801823],[0.975,3,3.1824463052837086],[0.999,3,10.214531852407383],[0.999999,3,103.29946777942897],[1e-12,4.5,-670.942702505106],[1e-06,4.5,-31.08135658314924],[0.001,4.5,-6.421242884295792],[0.025,4.5,-2.658912347204404],[0.05,4.5,-2.065575888878525],[0.1,4.5,-1.5008853175085575],[0.3,4.5,-0.5635058039393779],[0.7,4.5,0.5635058039393778],[0.9,4.5,1.5008853175085577],[0.95,4.5,2.065575888878524],[0.975,4.5,2.658912347204403],[0.999,4.5,6.421242884295791],[0.999999,4.5,31.08135658294984],[1e-12,5,-393.95695957760375],[1e-06,5,-24.771029720515944],[0.001,5,-5.89342953135601],[0.025,5,-2.5705818356363155],[0.05,5,-2.0150483733330242],[0.1,5,-1.475884048824481],[0.3,5,-0.5594296444693608],[0.7,5,0.5594296444693606],[0.9,5,1.4758840488244813],[0.95,5,2.0150483733330233],[0.975,5,2.5705818356363146],[0.999,5,5.893429531356009],[0.999999,5,24.77102972037249],[1e-12,10,-40.5320961786626],[1e-06,10,-9.75199549094058],[0.001,10,-4.143700494046589],[0.025,10,-2.228138851986275],[0.05,10,-1.8124611228116765],[0.1,10,-1.3721836411103356],[0.3,10,-0.5415280387550157],[0.7,10,0.5415280387550155],[0.9,10,1.3721836411103359],[0.95,10,1.8124611228116758],[0.975,10,2.2281388519862744],[0.999,10,4.143700494046589],[0.999999,10,9.751995490909854],[1e-12,29,-11.613158011561406],[1e-06,29,-5.917105540459562],[0.001,29,-3.396240288356803],[0.025,29,-2.0452296421327043],[0.05,29,-1.6991270265334977],[0.1,29,-1.311433647301551],[0.3,29,-0.5302143957091608],[0.7,29,0.5302143957091607],[0.9,29,1.311433647301551],[0.95,29,1.6991270265334972],[0.975,29,2.045229642132704],[0.999,29,3.3962402883568026],[0.999999,29,5.917105540449103],[1e-12,120,-7.84525455102293],[1e-06,120,-4.997443829589943],[0.001,120,-3.1595387433171105],[0.025,120,-1.979930405082441],[0.05,120,-1.6576508993552357],[0.1,120,-1.288646233656378],[0.3,120,-0.5257963906071054],[0.7,120,0.5257963906071053],[0.9,120,1.288646233656378],[0.95,120,1.6576508993552352],[0.975,120,1.9799304050824404],[0.999,120,3.1595387433171105],[0.999999,120,4.997443829583238],[1e-12,10000.0,-7.0433716020557755],[1e-06,10000.0,-4.756229685056779],[0.001,10000.0,-3.091047516030612],[0.025,10000.0,-1.9602012398906263],[0.05,10000.0,-1.645006018069243],[0.1,10000.0,-1.2816362297304775],[0.3,10000.0,-0.5244172283454668],[0.7,10000.0,0.5244172283454667],[0.9,10000.0,1.2816362297304777],[0.95,10000.0,1.6450060180692425],[0.975,10000.0,1.960201239890626],[0.999,10000.0,3.0910475160306117],[0.999999,10000.0,4.756229685050958],[1e-12,1000000.0,-7.034572608411256],[1e-06,1000000.0,-4.753452348279681],[0.001,1000000.0,-3.09024045631652],[0.025,1000000.0,-1.959966356814107],[0.05,1000000.0,-1.6448551507220404],[0.1,1000000.0,-1.2815524121299384],[0.3,1000000.0,-0.5244006798602089],[0.7,1000000.0,0.5244006798602088],[0.9,1000000.0,1.2815524121299386],[0.95,1000000.0,1.6448551507220401],[0.975,1000000.0,1.9599663568141066],[0.999,1000000.0,3.0902404563165193],[0.999999,1000000.0,4.7534523482738695]],
    "chi": [[0.005,0.5,0.24657376563403013,0.7534262343659699],[0.1,0.5,0.5165553208304656,0.4834446791695344],[0.25,0.5,0.6401572060830841,0.35984279391691587],[0.5,0.5,0.7436779447314611,0.25632205526853896],[0.75,0.5,0.8047991126008801,0.1952008873991199],[1.5,0.5,0.8999365132844982,0.10006348671550178],[5.0,0.5,0.99078625152046,0.009213748479540033],[0.01,1,0.07965567455405796,0.920344325445942],[0.2,1,0.345279153981423,0.654720846018577],[0.5,1,0.5204998778130465,0.4795001221869535],[1,1,0.6826894921370859,0.3173105078629141],[1.5,1,0.7793286380801532,0.2206713619198468],[3,1,0.9167354833364496,0.0832645166635504],[10,1,0.9984345977419975,0.0015654022580025497],[0.02,2,0.009950166250831947,0.9900498337491681],[0.4,2,0.18126924692201815,0.8187307530779818],[1.0,2,0.3934693402873666,0.6065306597126334],[2,2,0.6321205588285577,0.36787944117144233],[3.0,2,0.7768698398515702,0.22313016014842982],[6,2,0.950212931632136,0.049787068367863944],[20,2,0.9999546000702375,4.5399929762484854e-05],[0.03,3,0.001369605181191318,0.9986303948188087],[0.6000000000000001,3,0.1035676266580886,0.8964323733419114],[1.5,3,0.3177296696637874,0.6822703303362125],[3,3,0.608374823728911,0.39162517627108895],[4.5,3,0.7877097126398667,0.21229028736013333],[9,3,0.9707091134651118,0.029290886534888233],[30,3,0.9999986199429687,1.3800570312932547e-06],[0.05,5,2.9209539998950108e-05,0.999970790460001],[1.0,5,0.03743422675270363,0.9625657732472964],[2.5,5,0.2235049288766773,0.7764950711233227],[5,5,0.5841198130044921,0.41588018699550794],[7.5,5,0.8139701663971329,0.186029833602867],[15,5,0.9896376620842136,0.010362337915786437],[50,5,0.9999999986142026,1.3857973367009593e-09],[0.1,10,2.4979513360065104e-09,0.9999999975020487],[2.0,10,0.0036598468273437122,0.9963401531726563],[5.0,10,0.10882198108584876,0.8911780189141513],[10,10,0.5595067149347875,0.4404932850652124],[15.0,10,0.8679381437122794,0.1320618562877206],[30,10,0.9991433587892247,0.0008566412107753004],[100,10,1.0,5.4497019829205295e-17],[0.5,50,4.502725978878787e-41,1.0],[10.0,50,1.599586398487006e-10,0.9999999998400414],[25.0,50,0.0011924488482317013,0.9988075511517683],[50,50,0.5266015314436506,0.47339846855634937],[75.0,50,0.9874032602375006,0.012596739762499419],[150,50,0.9999999999936848,6.315223256933987e-12],[500,50,1.0,1.689910000696118e-75],[2.0,200,3.9812808189568546e-159,1.0],[40.0,200,3.488878669689653e-37,1.0],[100.0,200,3.200065324585125e-10,0.9999999996799934],[200,200,0.5132987982791487,0.48670120172085135],[300.0,200,0.9999940754596646,5.924540335483916e-06],[600,200,1.0,1.4110215102111522e-41],[2000,200,1.0,6.035827529631278e-294],[901.0,1000,0.0114152935335523,0.9885847064664477],[919.9999999999999,1000,0.03408318822923895,0.965916811770761],[950.0,1000,0.13087593425431157,0.8691240657456885],[1000,1000,0.5059471461707603,0.49405285382923964],[1500.0,1000,1.0,1.0454640385979658e-22],[1100.0,1000,0.9853855918737048,0.014614408126295194],[1450.0,1000,1.0,3.629502331596183e-19],[90100.0,100000.0,1.7874291115112878e-116,1.0],[92000.0,100000.0,8.248781517546131e-76,1.0],[95000.0,100000.0,2.9220296226664284e-30,1.0],[100000.0,100000.0,0.5005947081047933,0.4994052918952067],[150000.0,100000.0,1.0,0.0],[110000.00000000001,100000.0,1.0,2.5841772471779244e-104],[145000.0,100000.0,1.0,0.0]],
    "chiq": [[1e-10,0.5,1.3499395786223462e-40],[0.0001,0.5,1.3499395786223463e-16],[0.01,0.5,1.3499395859116937e-08],[0.05,0.5,8.437150840525984e-06],[0.25,0.5,0.005284354208186794],[0.5,0.5,0.08734760470574682],[0.75,0.5,0.5212520039564652],[0.95,0.5,2.420232274889524],[0.99,0.5,4.867770844394064],[0.9999,0.5,12.85662875847377],[0.999999999,0.5,34.51714652482221],[1e-10,1,1.5707963267948968e-20],[0.0001,1,1.5707963350195673e-08],[0.01,1,0.00015708785790970197],[0.05,1,0.003932140000019523],[0.25,1,0.10153104426762155],[0.5,1,0.4549364231195728],[0.75,1,1.323303696931466],[0.95,1,3.8414588206941245],[0.99,1,6.634896601021214],[0.9999,1,15.136705226623604],[0.999999999,1,37.32489310651872],[1e-10,2,2.0000000001e-10],[0.0001,2,0.00020001000066671669],[0.01,2,0.020100671707002884],[0.05,2,0.10258658877510107],[0.25,2,0.5753641449035618],[0.5,2,1.3862943611198906],[0.75,2,2.772588722239781],[0.95,2,5.99146454710798],[0.99,2,9.210340371976182],[0.9999,2,18.420680743952587],[0.999999999,2,41.446531730456684],[1e-10,3,5.20939762143448e-07],[0.0001,3,0.005214832329027978],[0.01,3,0.11483180189911704],[0.05,3,0.3518463177492714],[0.25,3,1.212532903045669],[0.5,3,2.365973884375338],[0.75,3,4.108344935632317],[0.95,3,7.814727903251178],[0.99,3,11.34486673014437],[0.9999,3,21.107513466160444],[0.999999999,3,44.84127538836126],[1e-10,7,0.005605668492481245],[0.0001,7,0.2999668682750006],[0.01,7,1.2390423055679298],[0.05,7,2.167349909298057],[0.25,7,4.254852183546515],[0.5,7,6.3458111955215175],[0.75,7,9.037147547908141],[0.95,7,14.067140449340167],[0.99,7,18.47530690658236],[0.9999,7,29.87750390922517],[0.999999999,7,55.8747810747311],[1e-10,20,0.9454441852127046],[0.0001,20,4.395162716449103],[0.01,20,8.260398332546398],[0.05,20,10.850811394182585],[0.25,20,15.451773539047727],[0.5,20,19.337429229428263],[0.75,20,23.827692043030858],[0.95,20,31.41043284423092],[0.99,20,37.566234786625046],[0.9999,20,52.38597327305249],[0.999999999,20,83.4791244332475],[1e-10,100,34.39982390912482],[0.0001,100,55.724598450501695],[0.01,100,70.0648949253998],[0.05,100,77.92946516501726],[0.25,100,90.13321974633932],[0.5,100,99.33412923598846],[0.75,100,109.1412410700806],[0.95,100,124.34211340400408],[0.99,100,135.80672317102676],[0.9999,100,161.31865695904796],[0.999999999,100,209.31759881134442],[1e-10,1000,741.268071719353],[0.0001,1000,842.1681465654505],[0.01,1000,898.9124469296132],[0.05,1000,927.594363020979],[0.25,1000,969.4835549938423],[0.5,1000,999.333412403381],[0.75,1000,1029.789814088861],[0.95,1000,1074.679448803441],[0.99,1000,1106.9689943522174],[0.9999,1000,1174.9334965841604],[0.999999999,1000,1291.9578664788812],[1e-10,100000.0,97181.37981805389],[0.0001,100000.0,98345.35297724622],[0.01,100000.0,98962.56777829022],[0.05,100000.0,99265.53787816064],[0.25,100000.0,99697.996735383],[0.5,100000.0,99999.33333412347],[0.75,100000.0,100301.27651438556],[0.95,100000.0,100736.736177319],[0.99,100000.0,101043.31473677837],[0.9999,100000.0,101671.75506958258],[0.999999999,100000.0,102705.65960788609]],
    "f": [[0.01,1,1,0.06345103486110713,0.9365489651388929],[0.2,1,1,0.26772047280123,0.73227952719877],[1,1,1,0.5,0.5],[2.5,1,1,0.6409829640286239,0.3590170359713761],[5,1,1,0.73227952719877,0.26772047280123],[20,1,1,0.859951303906898,0.14004869609310203],[1000,1,1,0.9798750216963559,0.020124978303644132],[0.01,1,10,0.07767928143559168,0.9223207185644083],[0.2,1,10,0.33574852826886475,0.6642514717311352],[1,1,10,0.6591068676979401,0.34089313230205986],[2.5,1,10,0.8550723945959195,0.14492760540408042],[5,1,10,0.9506678043600783,0.04933219563992177],[20,1,10,0.9988065331699797,0.0011934668300203248],[1000,1,10,0.9999999999764878,2.3512191643196086e-11],[0.01,2,5,0.009930417701952231,0.9900695822980478],[0.2,2,5,0.17502533552008206,0.824974664479918],[1,2,5,0.5687988496283078,0.43120115037169215],[2.5,2,5,0.8232233047033631,0.1767766952966369],[5,2,5,0.9358499700900416,0.06415002990995841],[20,2,5,0.9958847736625515,0.00411522633744856],[1000,2,5,0.999999689444612,3.1055538798821046e-07],[0.01,3,20,0.0014183239808989647,0.9985816760191011],[0.2,3,20,0.10485511213002502,0.895144887869975],[1,3,20,0.58674808593754,0.41325191406246004],[2.5,3,20,0.9111562480623108,0.08884375193768922],[5,3,20,0.9904896625227662,0.009510337477233807],[20,3,20,0.9999968983502592,3.101649740793808e-06],[1000,3,20,1.0,5.986006215689511e-22],[0.01,5,2,9.290527179572044e-05,0.9999070947282043],[0.2,5,2,0.06415002990995843,0.9358499700900416],[1,5,2,0.43120115037169215,0.5687988496283078],[2.5,5,2,0.6900094313951095,0.3099905686048905],[5,5,2,0.824974664479918,0.17502533552008206],[20,5,2,0.9516989071286758,0.04830109287132419],[1000,5,2,0.9990006995802309,0.0009993004197691201],[0.01,10,10,1.1597816316815966e-08,0.9999999884021837],[0.2,10,10,0.008950061601381905,0.9910499383986181],[1,10,10,0.5,0.5],[2.5,10,10,0.9177463367772799,0.0822536632227201],[5,10,10,0.9910499383986181,0.008950061601381903],[20,10,10,0.9999737541172163,2.6245882783704153e-05],[1000,10,10,0.9999999999998751,1.2495493272492415e-13],[0.01,20,100,5.769564353773738e-17,0.9999999999999999],[0.2,20,100,7.890170968047584e-05,0.9999210982903195],[1,20,100,0.5307910401772582,0.4692089598227418],[2.5,20,100,0.9985002233364285,0.001499776663571478],[5,20,100,0.9999999736758395,2.6324160511126404e-08],[20,20,100,1.0,1.985975732417531e-26],[1000,20,100,1.0,8.322840916746285e-106],[0.01,100,1000,1.8278305315025065e-79,1.0],[0.2,100,1000,8.318059529050061e-19,1.0],[1,100,1000,0.5161436355383329,0.4838563644616672],[2.5,100,1000,0.9999999999989927,1.0073155811751325e-12],[5,100,1000,1.0,1.4634270239181292e-41],[20,100,1000,1.0,2.1312054925175185e-177],[1000,100,1000,1.0,0.0],[0.01,0.5,3,0.23104050852065927,0.7689594914793407],[0.2,0.5,3,0.4833136135937382,0.5166863864062617],[1,0.5,3,0.6931449079784124,0.30685509202158756],[2.5,0.5,3,0.8166619182600994,0.18333808173990065],[5,0.5,3,0.8935012649747983,0.10649873502520173],[20,0.5,3,0.9762851906321685,0.02371480936783157],[1000,0.5,3,0.9999119303885122,8.806961148776698e-05],[0.01,4,10000.0,0.00019739165069290512,0.9998026083493071],[0.2,4,10000.0,0.06155836993047752,0.9384416300695225],[1,4,10000.0,0.5939400270008036,0.4060599729991964],[2.5,4,10000.0,0.9595049301242861,0.04049506987571391],[5,4,10000.0,0.999496503723756,0.0005034962762440636],[20,4,10000.0,0.9999999999999998,2.0265042048027405e-16],[1000,4,10000.0,1.0,0.0]],
    "fq": [[1e-06,1,1,2.4674011002763983e-12],[0.01,1,1,0.00024678070282409454],[0.05,1,1,0.0061939586571081945],[0.5,1,1,1.0],[0.9,1,1,39.86345818906142],[0.95,1,1,161.4476387975882],[0.99,1,1,4052.1806954768217],[0.999,1,1,405284.0679028482],[1e-06,1,10,1.6511967750072984e-12],[0.01,1,10,0.0001651296752242306],[0.05,1,10,0.004134251597591576],[0.5,1,10,0.48973692115835454],[0.9,1,10,3.285015321703763],[0.95,1,10,4.964602743730712],[0.99,1,10,10.04428927339659],[0.999,1,10,21.03959527100395],[1e-06,2,5,1.00000070000056e-06],[0.01,2,5,0.010070564802268471],[0.05,2,5,0.05182311207284407],[0.5,2,5,0.7987697769322356],[0.9,2,5,3.779716078773951],[0.95,2,5,5.786135043349964],[0.99,2,5,13.273933612004825],[0.999,2,5,37.12232981152782],[1e-06,3,20,7.867701387536337e-05],[0.01,3,20,0.037467510268430766],[0.05,3,20,0.11547091032312716],[0.5,3,20,0.8162127084336454],[0.9,3,20,2.3800870510696073],[0.95,3,20,3.098391212140779],[0.99,3,20,4.938193382310538],[0.999,3,20,8.0983797865834],[1e-06,5,2,0.0015987935941546687],[0.01,5,2,0.07533561860634956],[0.05,5,2,0.1728269375857905],[0.5,5,2,1.2519251840506678],[0.9,5,2,9.292626346321677],[0.95,5,2,19.296409652017232],[0.99,5,2,99.29929647786403],[0.999,5,2,999.2999299649771],[1e-06,10,10,0.02499026869351017],[0.01,10,10,0.2062218449585921],[0.05,10,10,0.335769112599183],[0.5,10,10,1.0],[0.9,10,10,2.32260394089131],[0.95,10,10,2.9782370160823213],[0.99,10,10,4.849146802080025],[0.999,10,10,8.753866275447297],[1e-06,20,100,0.118708771725015],[0.01,20,100,0.39442867791585023],[0.05,20,100,0.5245064024862167],[0.5,20,100,0.9733662570993368],[0.9,20,100,1.4943479622030666],[0.95,20,100,1.6764342497531692],[0.99,20,100,2.066646097167712],[0.999,20,100,2.5908800056920542],[1e-06,100,1000,0.45351982561605336],[0.01,100,1000,0.6911882409724905],[0.05,100,1000,0.7717185388513058],[0.5,100,1000,0.9940042072718693],[0.9,100,1000,1.1969394728113563],[0.95,100,1000,1.2595735173024794],[0.99,100,1000,1.3834727592037994],[0.999,100,1000,1.532700736339462],[1e-06,0.5,3,3.501346669059886e-24],[0.01,0.5,3,3.5013466976652196e-08],[0.05,0.5,3,2.1883528421822792e-05],[0.5,0.5,3,0.23066126571683246],[0.9,0.5,3,5.362714542047164],[0.95,0.5,3,10.647176021339503],[0.99,0.5,3,38.690484547986586],[0.999,0.5,3,194.59233501592695],[1e-06,4,10000.0,0.0007073696973924607],[0.01,4,10000.0,0.074271046737807],[0.05,4,10000.0,0.17766930302091627],[0.5,4,10000.0,0.8392304226153101],[0.9,4,10000.0,1.945422181738437],[0.95,4,10000.0,2.3728204636737833],[0.99,4,10000.0,3.321048123408151],[0.999,4,10000.0,4.620509776215241]],
    "lgamma": [[1e-08,18.42068073818021],[0.1,2.252712651734206],[0.5,0.5723649429247001],[1,0.0],[1.5,-0.12078223763524522],[2,0.0],[2.5,0.2846828704729192],[3,0.6931471805599453],[7.3,7.147892523022248],[14.9,24.924132002217277],[15,25.19122118273868],[20.5,40.8315009745308],[100,359.1342053695754],[1234.5,7550.550901077895],[1000000.0,12815504.569147611],[3000000000.0,62465634366.85156]],
    "gammaP": [[0.1,0.005000000000000001,0.6185276709481867,0.38147232905181333],[0.1,0.05,0.7755386354510305,0.22446136454896942],[0.1,0.09000000000000001,0.819593291244852,0.18040670875514803],[0.1,0.1,0.8275517595858506,0.17244824041414947],[0.1,0.11000000000000001,0.8347512510553284,0.1652487489446716],[0.1,0.2,0.8794196267900568,0.12058037320994318],[0.1,30.5,0.9999999999999998,2.676406199370229e-16],[0.5,0.025,0.17693672624187853,0.8230632737581215],[0.5,0.25,0.5204998778130465,0.4795001221869535],[0.5,0.45,0.6572182888520887,0.3427817111479114],[0.5,0.5,0.6826894921370859,0.3173105078629141],[0.5,0.55,0.7057338956950371,0.29426610430496286],[0.5,1.0,0.8427007929497149,0.15729920705028513],[0.5,32.5,0.9999999999999992,7.489807028252661e-16],[1,0.05,0.04877057549928599,0.951229424500714],[1,0.5,0.3934693402873666,0.6065306597126334],[1,0.9,0.5934303402594009,0.4065696597405991],[1,1,0.6321205588285577,0.36787944117144233],[1,1.1,0.6671289163019205,0.33287108369807955],[1,2,0.8646647167633873,0.1353352832366127],[1,35,0.9999999999999993,6.305116760146989e-16],[3.3,0.165,0.00026043464129721074,0.9997395653587028],[3.3,1.65,0.1747188613044092,0.8252811386955908],[3.3,2.9699999999999998,0.4992237493661143,0.5007762506338858],[3.3,3.3,0.5732410974708844,0.4267589025291157],[3.3,3.63,0.6402533323707675,0.35974666762923246],[3.3,6.6,0.9447671632091982,0.05523283679080178],[3.3,46.5,1.0,1.7111941604253108e-17],[10,0.5,1.7096700293489033e-10,0.999999999829033],[10,5.0,0.03182805730620481,0.9681719426937951],[10,9.0,0.4125917556680586,0.5874082443319414],[10,10,0.5420702855281478,0.4579297144718522],[10,11.0,0.6594893575343389,0.34051064246566104],[10,20,0.9950045876916924,0.004995412308307587],[10,80,1.0,7.508767322115222e-24],[40,2.0,1.9171583415942736e-37,1.0],[40,20.0,5.3202025112462175e-05,0.9999467979748875],[40,36.0,0.2736963932046033,0.7263036067953967],[40,40,0.5210288610610552,0.47897113893894483],[40,44.0,0.7469219660458598,0.25307803395414014],[40,80,0.9999997191278374,2.8087216260420957e-07],[40,230,1.0,9.779256851106858e-55],[500,25.0,0.0,1.0],[500,250.0,4.0671656819990014e-44,1.0],[500,450.0,0.010717238091289742,0.9892827619087102],[500,500,0.5059471461707603,0.49405285382923964],[500,550.0,0.9853855918737048,0.014614408126295194],[500,1000,1.0,4.1436785914549916e-69],[500,2530,1.0,0.0],[20000.0,1000.0,0.0,1.0],[20000.0,10000.0,0.0,1.0],[20000.0,18000.0,7.719940948087348e-49,1.0],[20000.0,20000.0,0.5009403162337493,0.49905968376625065],[20000.0,22000.0,1.0,5.161487069168503e-43],[20000.0,40000.0,1.0,0.0],[20000.0,100030.0,1.0,0.0]],
    "betaI": [[1e-06,0.5,0.5,0.0006366198784709244],[0.01,0.5,0.5,0.06376856085851985],[0.3,0.5,0.5,0.36901011956554536],[0.5,0.5,0.5,0.5],[0.7,0.5,0.5,0.6309898804344546],[0.99,0.5,0.5,0.9362314391414801],[0.999999,0.5,0.5,0.9993633801215199],[1e-06,1,1,1e-06],[0.01,1,1,0.01],[0.3,1,1,0.3],[0.5,1,1,0.5],[0.7,1,1,0.7],[0.99,1,1,0.99],[0.999999,1,1,0.999999],[1e-06,2,3,5.999992000003e-12],[0.01,2,3,0.00059203],[0.3,2,3,0.3483],[0.5,2,3,0.6875],[0.7,2,3,0.9163],[0.99,2,3,0.99999603],[0.999999,2,3,1.0],[1e-06,0.2,5,0.09328067162084676],[0.01,0.2,5,0.5846698531754057],[0.3,0.2,5,0.979271057744843],[0.5,0.2,5,0.9971286151993806],[0.7,0.2,5,0.9998187202094012],[0.99,0.2,5,0.9999999999940467],[0.999999,0.2,5,1.0],[1e-06,10,0.5,1.761971320915772e-61],[0.01,10,0.5,1.7700349655285743e-21],[0.3,10,0.5,1.2205229279531707e-06],[0.5,10,0.5,0.0002334474347486224],[0.7,10,0.5,0.008322504862464206],[0.99,10,0.5,0.6579281751567844],[0.999999,10,0.5,0.996476069531708],[1e-06,50,60,3.4229563994520824e-269],[0.01,50,60,1.9142806990145695e-69],[0.3,50,60,0.00034341151876628867],[0.5,50,60,0.8309072939016694],[0.7,50,60,0.9999999530579958],[0.99,50,60,1.0],[0.999999,50,60,1.0],[0.98,500,2,0.00045126383660019475],[0.99,500,2,0.03942289825448765],[0.995,500,2,0.2855015150409743],[0.999,500,2,0.9095684172917774],[0.9999,500,2,0.9987883985851547],[0.49,10000.0,10000.0,0.0023370593301101496],[0.495,10000.0,10000.0,0.07864700888166413],[0.5,10000.0,10000.0,0.5],[0.503,10000.0,10000.0,0.801927218859507],[0.51,10000.0,10000.0,0.9976629406698898],[0.9999,300000.0,0.5,9.471529813820566e-15],[0.99999,300000.0,0.5,0.01430567571827063],[0.999998,300000.0,0.5,0.2733216383249296],[0.999999,300000.0,0.5,0.43857810238340866],[0.9999999,300000.0,0.5,0.8064960148426408]]
  };
}
// SciPy 1.18 / statsmodels / NumPy on the data sets in `data` (sw.*.x for Shapiro–Wilk / D’Agostino)
function refTests() {
  return {
    "data": {
      "A": [5.1,4.9,6.2,5.8,6.0,5.5,5.3,6.1,4.7,5.6,5.9,6.4,5.0,5.2,5.7],
      "B": [6.3,5.8,7.1,6.6,6.9,7.4,6.0,6.8,7.2,6.5,7.0,6.1],
      "C": [4.2,5.0,4.8,5.3,4.4,4.9,5.1,4.6,4.7,5.5],
      "S1": [0.7,-1.6,-0.2,-1.2,-0.1,3.4,3.7,0.8,0.0,2.0],
      "S2": [1.9,0.8,1.1,0.1,-0.1,4.4,5.5,1.6,4.6,3.4],
      "SK": [12,15,9,22,31,18,14,45,11,16,13,27,19,10,58,17,21,14,12,24,33,15,18,11,20,16,13,39,25,14]
    },
    "desc": {
      "A": {"n":15,"mean":5.5600000000000005,"sd":0.5138093031466052,"var":0.264,"se":0.132664991614216,"ciLo":5.275461892033103,"ciHi":5.844538107966898,"skew":-0.06532858272684365,"kurt":-1.0786183513456233,"g1":-0.0586053064745754,"g2":-1.1261806375442733,"median":5.6,"q1":5.15,"q3":5.95},
      "SK": {"n":30,"mean":20.4,"sd":11.183732027769867,"var":125.0758620689655,"se":2.041860769567516,"ciLo":16.22392582897262,"ciHi":24.576074171027376,"skew":1.8620998098207364,"kurt":3.6932324488483754,"g1":1.7676706895941705,"g2":2.9122177211672664,"median":16.5,"q1":13.25,"q3":23.5},
      "S1": {"n":10,"mean":0.75,"sd":1.7890096577591623,"var":3.2005555555555554,"se":0.5657345274557276,"ciLo":-0.5297804135262318,"ciHi":2.0297804135262316,"skew":0.5809206737398495,"kurt":-0.6298223703225778,"g1":0.48987532503933057,"g2":-0.9017177044248927,"median":0.35,"q1":-0.17500000000000002,"q3":1.7}
    },
    "quant": {
      "q9": {"x":[1,3,3,4,6,7,9,12,15],"q":{"1":[1.0,1.0,3.0,6.0,9.0,15.0,15.0],"2":[1.0,1.0,3.0,6.0,9.0,15.0,15.0],"3":[1.0,1.0,3.0,4.0,9.0,12.0,15.0],"4":[1.0,1.0,3.0,5.0,8.5,12.299999999999999,15.0],"5":[1.0,1.7999999999999998,3.0,6.0,9.75,13.799999999999999,15.0],"6":[1.0,1.0,3.0,6.0,10.5,15.0,15.0],"7":[1.0,2.6,3.0,6.0,9.0,12.600000000000001,15.0],"8":[1.0,1.5333333333333332,3.0,6.0,10.0,14.199999999999998,15.0],"9":[1.0,1.6,3.0,6.0,9.9375,14.099999999999998,15.0]}},
      "q8": {"x":[2,4,4,5,7,9,10,12],"q":{"1":[2.0,2.0,4.0,5.0,9.0,12.0,12.0],"2":[2.0,2.0,4.0,6.0,9.5,12.0,12.0],"3":[2.0,2.0,4.0,5.0,9.0,10.0,12.0],"4":[2.0,2.0,4.0,5.0,9.0,10.4,12.0],"5":[2.0,2.6,4.0,6.0,9.5,11.4,12.0],"6":[2.0,2.0,4.0,6.0,9.75,12.0,12.0],"7":[2.0,3.4000000000000004,4.0,6.0,9.25,10.6,12.0],"8":[2.0,2.3333333333333335,4.0,6.0,9.583333333333332,11.666666666666668,12.0],"9":[2.0,2.4000000000000004,4.0,6.0,9.5625,11.6,12.0]}},
      "q2": {"x":[3,8],"q":{"1":[3.0,3.0,3.0,3.0,8.0,8.0,8.0],"2":[3.0,3.0,3.0,5.5,8.0,8.0,8.0],"3":[3.0,3.0,3.0,3.0,8.0,8.0,8.0],"4":[3.0,3.0,3.0,3.0,5.5,7.0,8.0],"5":[3.0,3.0,3.0,5.5,8.0,8.0,8.0],"6":[3.0,3.0,3.0,5.5,8.0,8.0,8.0],"7":[3.0,3.5,4.25,5.5,6.75,7.5,8.0],"8":[3.0,3.0,3.0,5.5,8.0,8.0,8.0],"9":[3.0,3.0,3.0,5.5,8.0,8.0,8.0]}},
      "q1": {"x":[5],"q":{"1":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"2":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"3":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"4":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"5":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"6":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"7":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"8":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"9":[5.0,5.0,5.0,5.0,5.0,5.0,5.0]}},
      "q10": {"x":[2.5,9.1,0.4,7.7,3.3,5.0,8.8,1.2,6.6,4.4],"q":{"1":[0.4,0.4,2.5,4.4,7.7,8.8,9.1],"2":[0.4,0.8,2.5,4.7,7.7,8.95,9.1],"3":[0.4,0.4,1.2,4.4,7.7,8.8,9.1],"4":[0.4,0.4,1.85,4.4,7.15,8.8,9.1],"5":[0.4,0.8,2.5,4.7,7.7,8.95,9.1],"6":[0.4,0.4800000000000001,2.175,4.7,7.9750000000000005,9.07,9.1],"7":[0.4,1.1199999999999999,2.7,4.7,7.425,8.83,9.1],"8":[0.4,0.6933333333333334,2.3916666666666666,4.7,7.791666666666668,8.99,9.1],"9":[0.4,0.72,2.41875,4.7,7.76875,8.98,9.1]}}
    },
    "t1": {"t":4.221158824088694,"df":14.0,"p":0.0008546708755444273,"lo":5.275461892033103,"hi":5.844538107966898},
    "t1g": {"t":4.221158824088694,"p":0.00042733543777221365,"lo":5.326335805607391},
    "t1l": {"t":-1.8090680674665767,"p":0.04597965794757952,"hi":5.738438443347893},
    "welch": {"t":-5.453781512605034,"df":23.777091414437546,"p":1.3650314392527448e-05,"lo":-1.4912097217839009,"hi":-0.6721236115494296},
    "pooled": {"t":-5.4499804366961735,"df":25.0,"p":1.1687946820539164e-05,"lo":-1.4904267029831662,"hi":-0.6729066303501644},
    "welchg": {"t":3.8830100051249334,"df":22.364409438149433,"p":0.0003914632747731516},
    "paired": {"t":-4.062127683382037,"df":9.0,"p":0.002832890197384273,"lo":-2.459885763276983,"hi":-0.7001142367230175},
    "cohen": {"d":-2.1107683468480505,"dz":-1.2845575625910546},
    "anova": {"F":38.60896078907801,"p":1.7789773481451101e-09},
    "levene": {"W":0.7593722755013099,"p":0.4757319010094625},
    "welchAnova": {"F":41.50392935934743,"df1":2.0,"df2":22.032182455670466,"p":3.371431654792471e-08},
    "anscombe": {"x":[10,8,13,9,11,14,6,4,12,7,5],"y":[8.04,6.95,7.58,8.81,8.33,9.96,7.24,4.26,10.84,4.82,5.68]},
    "pearson": {"r":0.8164205163448395,"p":0.0021696288730788152,"lo":0.4243912133932152,"hi":0.9506932537865604},
    "ties": {"x":[1,2,2,3,4,4,4,5,6,7,8,8],"y":[2.1,2.0,3.5,3.1,4.8,4.0,5.2,4.9,7.5,6.1,8.0,7.9]},
    "spearman": {"rho":0.9470496802718942,"p":2.998304008905504e-06},
    "linreg": {"slope":0.5000909090909091,"intercept":3.0000909090909103,"r":0.8164205163448398,"p":0.002169628873078799,"se":0.1179055005956341,"ise":1.124746790808644},
    "ols": {"r2":0.666542459508775,"adj":0.6294916216764166,"F":17.989942967676978,"pF":0.002169628873078794,"s":1.236603322726321,"ci0":[0.45573689992884026,5.5444449182529745],"ci1":[0.23337013638518755,0.766811681796631],"t0":2.667347827624361,"p0":0.025734051399162516,"pred":{"y":7.250863636363636,"clo":6.396940514194226,"chi":8.104786758533047,"plo":4.326042024063725,"phi":10.175685248663548},"bp":{"lm":0.6553075561484141,"p":0.41822145680189327}},
    "chi": {"table":[[12,5,9],[7,14,6],[3,8,11]],"chi2":11.07719782447832,"df":4,"p":0.02570998083012761,"V":0.27174985831923104,"e00":7.626666666666667},
    "chi22": {"table":[[15,5],[7,13]],"chi2":6.4646464646464645,"p":0.011004153176868781,"yates":4.94949494949495,"py":0.026098291541307085,"fisher":0.02484172037782329,"oddsratio":5.571428571428571},
    "tea": {"p":0.48571428571428565},
    "fisher2": {"p":0.000221141088014153},
    "sw": {
      "n3": {"x":[1.0,2.0,4.0],"W":0.9642857142857144,"p":0.6368868450289701},
      "n4": {"x":[2.2,3.1,3.3,7.9],"W":0.7927782997462995,"p":0.08988704035213796},
      "n5": {"x":[1.0,2.0,2.5,3.1,9.0],"W":0.7809345354652841,"p":0.056147191657824266},
      "n7": {"x":[4.1,5.2,5.0,6.3,5.8,4.9,7.7],"W":0.9433576057162233,"p":0.6691237480089048},
      "w11": {"x":[148,154,158,160,161,162,166,170,182,195,236],"W":0.7888146948353875,"p":0.006703814056502984},
      "A": {"x":[5.1,4.9,6.2,5.8,6.0,5.5,5.3,6.1,4.7,5.6,5.9,6.4,5.0,5.2,5.7],"W":0.9728396334323047,"p":0.8976525705628224},
      "SK": {"x":[12,15,9,22,31,18,14,45,11,16,13,27,19,10,58,17,21,14,12,24,33,15,18,11,20,16,13,39,25,14],"W":0.8061470151101275,"p":8.502552042893051e-05},
      "r50": {"x":[11.352,7.569,11.01,9.28,9.314,7.98,11.16,9.935,10.291,10.025,7.209,10.347,11.722,14.108,6.9,9.695,7.071,10.156,11.573,12.409,8.305,10.854,8.72,7.259,10.045,10.458,9.322,12.229,6.887,11.102,9.486,9.001,7.434,10.217,10.163,9.734,10.57,10.314,10.217,10.46,11.835,10.083,10.765,8.788,10.395,10.93,13.925,7.57,7.499,10.309],"W":0.9577184763619792,"p":0.07133760314628022},
      "r200": {"x":[5.011,1.057,1.002,0.611,0.835,2.879,1.396,0.773,1.365,2.108,1.231,1.111,0.496,0.607,1.14,1.467,0.934,0.745,1.258,1.347,1.121,0.791,1.004,0.281,0.376,1.614,2.13,0.741,1.471,0.753,0.94,2.067,0.675,0.913,1.18,0.86,0.961,1.995,1.557,1.342,1.279,0.681,0.797,1.401,0.806,0.804,1.047,0.738,0.457,1.278,1.54,0.938,2.02,1.118,1.015,1.507,0.542,0.77,0.775,0.433,1.38,0.936,0.754,3.182,1.048,1.458,2.814,1.117,0.3,1.51,1.317,0.265,3.137,1.502,0.419,4.316,0.487,0.463,0.688,1.166,0.4,1.032,1.124,2.84,0.668,0.651,3.69,0.533,0.672,0.817,0.92,0.819,2.83,1.318,1.018,2.383,0.975,0.455,1.987,2.729,1.171,0.981,0.747,1.008,0.448,1.311,0.852,0.684,0.84,0.907,0.682,3.478,2.484,1.961,0.785,0.949,1.477,0.843,0.581,1.149,1.141,1.858,0.743,1.935,0.997,2.521,0.396,1.375,0.561,0.283,0.938,1.594,0.405,0.975,1.174,0.619,0.912,1.234,0.28,1.561,1.672,1.395,1.225,1.602,2.135,0.683,0.802,0.488,0.724,0.889,0.703,2.491,0.526,1.444,1.428,1.029,0.648,1.966,0.95,1.035,0.469,0.648,2.283,2.203,1.113,0.887,0.55,0.812,3.36,1.674,1.272,0.628,1.117,0.396,1.624,1.229,1.358,2.502,0.899,0.663,0.253,0.243,1.479,1.717,2.925,0.522,1.487,1.365,0.65,0.797,0.646,0.949,0.691,0.766,3.999,1.593,0.484,0.529,1.536,2.326],"W":0.841599117402401,"p":1.7117578991046072e-13}
    },
    "dp": {"w11":{"k2":13.03426312119258,"p":0.0014779023013100174},"A":{"k2":1.334678983888256,"p":0.5130717952013539},"SK":{"k2":20.26071126076987,"p":3.985129603644809e-05},"r50":{"k2":0.212845014348574,"p":0.8990447149772632},"r200":{"k2":82.70357345986001,"p":1.0993784162615935e-18}}
  };
}
