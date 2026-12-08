/* Stats Lab engine — the DOM-free half of the Stats Lab widget: parsing of
 * pasted data, descriptive statistics, distribution functions, hypothesis
 * tests, chart geometry and Markdown / TSV output. Loaded on demand by
 * statslab.js (sets window.__StatsLabEngine) and required by
 * statslab.test.js under node (module.exports).
 *
 * Numerics
 * - log-gamma: Lanczos (g = 7, n = 9) plus Stirling-series corrections for
 *   large arguments (the R / TOMS 708 "lgammacor" approach) so that the beta
 *   and gamma normalizers stay accurate for large degrees of freedom.
 * - Regularized incomplete gamma P(a, x), Q(a, x): series for x < a + 1,
 *   Lentz continued fraction otherwise (both tails computed directly).
 * - Regularized incomplete beta I_x(a, b): Lentz continued fraction with the
 *   symmetry swap; callers pass x and y = 1 − x separately so that neither
 *   tail loses precision.
 * - Normal: Φ via erfc(x) = Q(½, x²); Φ⁻¹ by Acklam's rational guess and
 *   Halley refinement against Φ (full double precision).
 * - t, F, χ² quantiles: safeguarded Halley iteration on the incomplete
 *   beta / gamma (bracketed, falls back to bisection), solved in whichever
 *   tail keeps precision.
 * - Shapiro–Wilk: Royston (1992, 1995) as in AS R94 (n = 3 … 5000).
 *   D'Agostino–Pearson K²: D'Agostino (1970) skewness and Anscombe & Glynn
 *   (1983) kurtosis z-scores.
 * - Quantiles: the nine Hyndman & Fan (1996) definitions (R's types 1–9)
 *   plus Tukey's hinges and the "halves exclude the median" textbook
 *   method (Moore & McCabe, TI calculators).
 *
 * Reference checks live in statslab.test.js (values computed independently
 * with 50-digit arithmetic and standard statistics software).
 */
(function (root) {
  'use strict';

  var E = {};
  var LN_SQRT_2PI = 0.91893853320467274178;   // ln √(2π)
  var SQRT_2PI = 2.5066282746310002;
  var LN_PI = 1.1447298858494002;
  var FPMIN = 1e-300;
  var hasOwn = Object.prototype.hasOwnProperty;

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function asc(a, b) { return a - b; }
  var log1p = Math.log1p || function (x) { var u = 1 + x; return u === 1 ? x : Math.log(u) * x / (u - 1); };

  // =====================================================================
  // Special functions
  // =====================================================================
  var LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

  // Stirling-series remainder: lgamma(a) − [(a − ½) ln a − a + ln √(2π)], a ≥ 15.
  function lgammacor(a) {
    var a2 = 1 / (a * a);
    return (1 / 12 - a2 * (1 / 360 - a2 * (1 / 1260 - a2 * (1 / 1680 - a2 * (1 / 1188 - a2 * 691 / 360360))))) / a;
  }
  function lgamma(x) {
    if (!(x > 0) && x === Math.floor(x)) return Infinity;
    if (x < 0.5) return LN_PI - Math.log(Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    if (x >= 15) return (x - 0.5) * Math.log(x) - x + LN_SQRT_2PI + lgammacor(x);
    x -= 1;
    var a = LANCZOS[0], t = x + 7.5;
    for (var i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
    return LN_SQRT_2PI + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function stirlerr(a) {   // lgamma(a) − [(a − ½) ln a − a + ln √(2π)]
    return a >= 15 ? lgammacor(a) : lgamma(a) - ((a - 0.5) * Math.log(a) - a + LN_SQRT_2PI);
  }
  // ln B(a, b), accurate when one or both arguments are large (as R's lbeta).
  function lbeta(a, b) {
    var p = Math.min(a, b), q = Math.max(a, b);
    if (q < 15) return lgamma(p) + lgamma(q) - lgamma(p + q);
    if (p >= 15) {
      var corr = lgammacor(p) + lgammacor(q) - lgammacor(p + q);
      return -0.5 * Math.log(q) + LN_SQRT_2PI + corr + (p - 0.5) * Math.log(p / (p + q)) + q * log1p(-p / (p + q));
    }
    var c2 = lgammacor(q) - lgammacor(p + q);
    return lgamma(p) + c2 + p - p * Math.log(p + q) + (q - 0.5) * log1p(-p / (p + q));
  }
  // ln(1 + t) − t without cancellation for small t.
  function log1pmx(t) {
    if (Math.abs(t) > 0.3) return log1p(t) - t;
    var s = 0, term = t, k = 2;
    // −t²/2 + t³/3 − t⁴/4 …
    term = -t * t;
    for (; k < 200; k++) {
      var d = term / k;
      s += d;
      if (Math.abs(d) < 1e-17 * Math.abs(s)) break;
      term *= -t;
    }
    return s;
  }
  // x^a e^(−x) / Γ(a), the common factor of both incomplete-gamma tails.
  function gammaFront(a, x) {
    if (x <= 0) return 0;
    if (a >= 15) {
      var t = (x - a) / a;
      return Math.exp(a * log1pmx(t) + 0.5 * Math.log(a) - LN_SQRT_2PI - lgammacor(a));
    }
    return Math.exp(-x + a * Math.log(x) - lgamma(a));
  }
  function gammaSeries(a, x) {          // Σ x^n / (a(a+1)…(a+n)), so P = front · sum
    var ap = a, sum = 1 / a, del = sum;
    for (var n = 0; n < 200000; n++) {
      ap += 1; del *= x / ap; sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-17) break;
    }
    return sum;
  }
  function gammaCF(a, x) {              // Lentz: Q = front · cf
    var b = x + 1 - a, c = 1 / FPMIN, d = 1 / b, h = d;
    for (var i = 1; i < 200000; i++) {
      var an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = b + an / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-16) break;
    }
    return h;
  }
  // Regularized incomplete gamma: returns [P(a, x), Q(a, x)].
  function gammaPQ(a, x) {
    if (!(a > 0) || isNaN(x)) return [NaN, NaN];
    if (x <= 0) return [0, 1];
    if (x === Infinity) return [1, 0];
    var f = gammaFront(a, x);
    if (x < a + 1) { var p = f * gammaSeries(a, x); return [p, 1 - p]; }
    var q = f * gammaCF(a, x);
    return [1 - q, q];
  }
  function betaCF(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    var h = d;
    for (var m = 1; m < 200000; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-16) break;
    }
    return h;
  }
  // Regularized incomplete beta with y = 1 − x given separately: [I_x(a,b), 1 − I_x(a,b)].
  function ibeta(a, b, x, y) {
    if (y === undefined) y = 1 - x;
    if (!(a > 0 && b > 0) || isNaN(x) || isNaN(y)) return [NaN, NaN];
    if (x <= 0) return [0, 1];
    if (y <= 0) return [1, 0];
    var lx = x < 0.5 ? Math.log(x) : log1p(-y), ly = y < 0.5 ? Math.log(y) : log1p(-x);
    var bt = Math.exp(a * lx + b * ly - lbeta(a, b));
    if (x < (a + 1) / (a + b + 2)) { var lo = bt * betaCF(a, b, x) / a; return [lo, 1 - lo]; }
    var up = bt * betaCF(b, a, y) / b;
    return [1 - up, up];
  }
  E.lgamma = lgamma;
  E.lbeta = lbeta;
  E.gammaP = function (a, x) { return gammaPQ(a, x)[0]; };
  E.gammaQ = function (a, x) { return gammaPQ(a, x)[1]; };
  E.betaI = function (x, a, b) { return ibeta(a, b, x, 1 - x)[0]; };
  E.erfc = function (x) {
    if (isNaN(x)) return NaN;
    if (x >= 0) return gammaPQ(0.5, x * x)[1];
    return 1 + gammaPQ(0.5, x * x)[0];
  };
  E.erf = function (x) {
    if (isNaN(x)) return NaN;
    var p = gammaPQ(0.5, x * x)[0];
    return x < 0 ? -p : p;
  };

  // Safeguarded Halley iteration on a monotone function on (lo, hi).
  // f(z) → [value − target (increasing in z), f'(z), f''(z)/f'(z)].
  function solve(f, z, lo, hi) {
    var last = NaN;
    for (var it = 0; it < 400; it++) {
      var r = f(z), v = r[0];
      if (v === 0 || isNaN(v)) return z;
      if (v < 0) lo = z; else hi = z;
      var zn = NaN;
      if (r[1] > 0 && isFinite(r[1])) {
        var u = v / r[1], corr = 0.5 * u * r[2];
        if (!isFinite(corr)) corr = 0;
        if (corr > 0.5) corr = 0.5; else if (corr < -0.5) corr = -0.5; // keep Halley tame
        zn = z - u / (1 - corr);
      }
      if (!(zn > lo && zn < hi)) {
        if (hi === Infinity) zn = Math.max(z * 4, z + 1);
        else if (lo <= 0) zn = Math.min(z, hi) / 16;
        else if (hi / lo > 1e3) zn = Math.sqrt(lo * hi);
        else zn = 0.5 * (lo + hi);
        if (!(zn > lo && zn < hi)) zn = 0.5 * (lo + hi);
      }
      if (Math.abs(zn - z) <= 4e-16 * Math.abs(zn) || zn === last) return zn;
      last = z; z = zn;
    }
    return z;
  }
  // Initial guess for the inverse incomplete beta (Numerical Recipes, 3rd ed.).
  function ibetaGuess(p, a, b) {
    var x, t, u, w;
    if (a >= 1 && b >= 1) {
      var pp = p < 0.5 ? p : 1 - p;
      t = Math.sqrt(-2 * Math.log(pp));
      x = (2.30753 + t * 0.27061) / (1 + t * (0.99229 + t * 0.04481)) - t;
      if (p < 0.5) x = -x;
      var al = (x * x - 3) / 6, h = 2 / (1 / (2 * a - 1) + 1 / (2 * b - 1));
      w = (x * Math.sqrt(al + h) / h) - (1 / (2 * b - 1) - 1 / (2 * a - 1)) * (al + 5 / 6 - 2 / (3 * h));
      x = a / (a + b * Math.exp(2 * w));
    } else {
      var lna = Math.log(a / (a + b)), lnb = Math.log(b / (a + b));
      t = Math.exp(a * lna) / a; u = Math.exp(b * lnb) / b; w = t + u;
      if (p < t / w) x = Math.pow(a * w * p, 1 / a);
      else x = 1 - Math.pow(b * w * (1 - p), 1 / b);
    }
    if (!(x > 0 && x < 1)) x = 0.5;
    return x;
  }
  // Solve I_x(a, b) = p (q = 1 − p): returns { x, y = 1 − x }, both precise.
  // Iterates in x or in y = 1 − x (whichever is smaller) and on whichever
  // tail probability is smaller, so neither loses relative precision.
  function invIbeta(p, q, a, b) {
    if (!(p > 0)) return { x: 0, y: 1 };
    if (!(q > 0)) return { x: 1, y: 0 };
    var x0 = ibetaGuess(p, a, b);
    function run(useY, z0) {
      var A = useY ? b : a, B = useY ? a : b, tLo = useY ? q : p, tHi = useY ? p : q, lb = lbeta(A, B), lowSide = tLo <= tHi;
      return solve(function (z) {
        var y = 1 - z, I = ibeta(A, B, z, y);
        return [lowSide ? I[0] - tLo : tHi - I[1], Math.exp((A - 1) * Math.log(z) + (B - 1) * log1p(-z) - lb), (A - 1) / z - (B - 1) / y];
      }, Math.min(Math.max(z0, 1e-300), 0.999999), 0, 1);
    }
    var useY = x0 > 0.5, z = run(useY, useY ? 1 - x0 : x0);
    if (z > 0.75) { useY = !useY; z = run(useY, 1 - z); }
    return useY ? { x: 1 - z, y: z } : { x: z, y: 1 - z };
  }
  // Solve P(a, x) = p (q = 1 − p).
  function invGamma(p, q, a) {
    if (!(p > 0)) return 0;
    if (!(q > 0)) return Infinity;
    var x, t, gln = lgamma(a);
    if (a > 1) {
      var pp = p < 0.5 ? p : q;
      t = Math.sqrt(-2 * Math.log(pp));
      x = (2.30753 + t * 0.27061) / (1 + t * (0.99229 + t * 0.04481)) - t;
      if (p < 0.5) x = -x;
      x = Math.max(1e-3, a * Math.pow(1 - 1 / (9 * a) - x / (3 * Math.sqrt(a)), 3));
    } else {
      t = 1 - a * (0.253 + a * 0.12);
      if (p < t) x = Math.pow(p / t, 1 / a);
      else x = 1 - Math.log(1 - (p - t) / (1 - t));
    }
    if (!(x > 0) || !isFinite(x)) x = a;
    var useQ = p > 0.5;
    return solve(function (z) {
      var pq = gammaPQ(a, z), dens = Math.exp(-z + (a - 1) * Math.log(z) - gln);
      // both forms are increasing in z: P − p, or q − Q
      return [useQ ? q - pq[1] : pq[0] - p, dens, (a - 1) / z - 1];
    }, x, 0, Infinity);
  }
  E.invBetaI = function (p, a, b) { return invIbeta(p, 1 - p, a, b).x; };
  E.invGammaP = function (p, a) { return invGamma(p, 1 - p, a); };

  // =====================================================================
  // Distributions
  // =====================================================================
  // Acklam's rational approximation (relative error < 1.2e-9), lower half.
  var ACK_A = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  var ACK_B = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  var ACK_C = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  var ACK_D = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  function acklamLower(q) {
    var r, s;
    if (q < 0.02425) {
      r = Math.sqrt(-2 * Math.log(q));
      return (((((ACK_C[0] * r + ACK_C[1]) * r + ACK_C[2]) * r + ACK_C[3]) * r + ACK_C[4]) * r + ACK_C[5]) /
        ((((ACK_D[0] * r + ACK_D[1]) * r + ACK_D[2]) * r + ACK_D[3]) * r + 1);
    }
    r = q - 0.5; s = r * r;
    return (((((ACK_A[0] * s + ACK_A[1]) * s + ACK_A[2]) * s + ACK_A[3]) * s + ACK_A[4]) * s + ACK_A[5]) * r /
      (((((ACK_B[0] * s + ACK_B[1]) * s + ACK_B[2]) * s + ACK_B[3]) * s + ACK_B[4]) * s + 1);
  }
  function pnorm(z) {           // Φ(z)
    if (isNaN(z)) return NaN;
    if (z === Infinity) return 1;
    if (z === -Infinity) return 0;
    var pq = gammaPQ(0.5, z * z / 2);
    return z < 0 ? 0.5 * pq[1] : 0.5 + 0.5 * pq[0];
  }
  function qnorm(p) {
    if (isNaN(p) || p < 0 || p > 1) return NaN;
    if (p === 0) return -Infinity;
    if (p === 1) return Infinity;
    if (p === 0.5) return 0;
    var lowerTail = p < 0.5, q = lowerTail ? p : 1 - p;
    var x = acklamLower(q);
    for (var i = 0; i < 3; i++) {
      var e = pnorm(x) - q;
      if (e === 0) break;
      var u = e * SQRT_2PI * Math.exp(x * x / 2);
      x = x - u / (1 + x * u / 2);
    }
    return lowerTail ? x : -x;
  }
  var normal = {
    pdf: function (z) { return Math.exp(-0.5 * z * z) / SQRT_2PI; },
    cdf: pnorm,
    sf: function (z) { return pnorm(-z); },
    quantile: qnorm,
  };

  function tTail(t, df) {       // P(T > |t|)
    var t2 = t * t;
    if (t2 === Infinity) return 0;
    return 0.5 * ibeta(df / 2, 0.5, df / (df + t2), t2 / (df + t2))[0];
  }
  var tdist = {
    pdf: function (t, df) {
      if (!isFinite(df) || df > 1e12) return normal.pdf(t);
      return Math.exp(-(df + 1) / 2 * log1p(t * t / df) - 0.5 * Math.log(df) - lbeta(df / 2, 0.5));
    },
    cdf: function (t, df) {
      if (isNaN(t) || !(df > 0)) return NaN;
      if (!isFinite(df) || df > 1e12) return pnorm(t);
      var tail = tTail(t, df);
      return t > 0 ? 1 - tail : tail;
    },
    sf: function (t, df) { return tdist.cdf(-t, df); },
    twoSided: function (t, df) {
      if (isNaN(t) || !(df > 0)) return NaN;
      if (!isFinite(df) || df > 1e12) return 2 * pnorm(-Math.abs(t));
      return Math.min(1, 2 * tTail(t, df));
    },
    quantile: function (p, df) {
      if (isNaN(p) || p < 0 || p > 1 || !(df > 0)) return NaN;
      if (p === 0) return -Infinity;
      if (p === 1) return Infinity;
      if (p === 0.5) return 0;
      if (!isFinite(df) || df > 1e12) return qnorm(p);
      var lowerTail = p < 0.5, q = lowerTail ? p : 1 - p, s;
      if (df === 1) s = 1 / Math.tan(Math.PI * q);
      else if (df === 2) s = (1 - 2 * q) / Math.sqrt(2 * q * (1 - q));
      else {
        var r = invIbeta(2 * q, 1 - 2 * q, df / 2, 0.5);
        s = Math.sqrt(df * r.y / r.x);
        if (r.x === 0) s = Infinity;
      }
      return lowerTail ? -s : s;
    },
  };

  var chisq = {
    pdf: function (x, k) {
      if (x < 0) return 0;
      if (x === 0) return k === 2 ? 0.5 : k < 2 ? Infinity : 0;
      var a = k / 2;
      return Math.exp((a - 1) * Math.log(x / 2) - x / 2 - lgamma(a)) / 2;
    },
    cdf: function (x, k) { return x <= 0 ? 0 : gammaPQ(k / 2, x / 2)[0]; },
    sf: function (x, k) { return x <= 0 ? 1 : gammaPQ(k / 2, x / 2)[1]; },
    quantile: function (p, k) {
      if (isNaN(p) || p < 0 || p > 1 || !(k > 0)) return NaN;
      return 2 * invGamma(p, 1 - p, k / 2);
    },
  };

  var fdist = {
    pdf: function (x, d1, d2) {
      if (x < 0) return 0;
      if (x === 0) return d1 === 2 ? 1 : d1 < 2 ? Infinity : 0;
      return Math.exp(0.5 * d1 * Math.log(d1 * x / (d1 * x + d2)) + 0.5 * d2 * Math.log(d2 / (d1 * x + d2)) - Math.log(x) - lbeta(d1 / 2, d2 / 2));
    },
    cdf: function (x, d1, d2) {
      if (x <= 0) return 0;
      var u = d1 * x, den = u + d2;
      return ibeta(d1 / 2, d2 / 2, u / den, d2 / den)[0];
    },
    sf: function (x, d1, d2) {
      if (x <= 0) return 1;
      var u = d1 * x, den = u + d2;
      return ibeta(d1 / 2, d2 / 2, u / den, d2 / den)[1];
    },
    quantile: function (p, d1, d2) {
      if (isNaN(p) || p < 0 || p > 1 || !(d1 > 0 && d2 > 0)) return NaN;
      if (p === 0) return 0;
      if (p === 1) return Infinity;
      var r = invIbeta(p, 1 - p, d1 / 2, d2 / 2);
      return d2 * r.x / (d1 * r.y);
    },
  };
  E.normal = normal;
  E.t = tdist;
  E.chisq = chisq;
  E.f = fdist;

  // =====================================================================
  // Basic summaries
  // =====================================================================
  function finite(arr) {
    var out = [];
    for (var i = 0; i < arr.length; i++) if (isNum(arr[i])) out.push(arr[i]);
    return out;
  }
  function sum(a) {             // Neumaier-compensated sum
    var s = 0, c = 0;
    for (var i = 0; i < a.length; i++) {
      var v = a[i], t = s + v;
      if (Math.abs(s) >= Math.abs(v)) c += (s - t) + v; else c += (v - t) + s;
      s = t;
    }
    return s + c;
  }
  function mean(a) {
    var n = a.length;
    if (!n) return NaN;
    var m = sum(a) / n, r = 0;
    for (var i = 0; i < n; i++) r += a[i] - m;
    return m + r / n;
  }
  function variance(a, m) {     // sample variance (n − 1), corrected two-pass
    var n = a.length;
    if (n < 2) return NaN;
    if (m === undefined) m = mean(a);
    var s2 = 0, s1 = 0;
    for (var i = 0; i < n; i++) { var d = a[i] - m; s1 += d; s2 += d * d; }
    return Math.max(0, (s2 - s1 * s1 / n) / (n - 1));
  }
  function sd(a, m) { return Math.sqrt(variance(a, m)); }
  E.finite = finite;
  E.sum = sum;
  E.mean = mean;
  E.variance = variance;
  E.sd = sd;

  // ---- quantiles ---------------------------------------------------------
  var QUANTILE_METHODS = [
    { id: 7, short: 'R-7', label: 'Linear (R-7 · Excel INC · NumPy)', desc: 'Linear interpolation, p(n − 1) + 1. Default in R, Excel QUARTILE.INC, NumPy and Google Sheets.' },
    { id: 6, short: 'R-6', label: 'Exclusive (R-6 · Excel EXC · Minitab · SPSS)', desc: 'Linear interpolation at p(n + 1). Excel QUARTILE.EXC, Minitab, SPSS.' },
    { id: 8, short: 'R-8', label: 'Median-unbiased (R-8)', desc: 'p(n + ⅓) + ⅓; approximately median-unbiased whatever the distribution (Hyndman & Fan’s recommendation).' },
    { id: 5, short: 'R-5', label: 'Midpoint (R-5 · Hazen)', desc: 'Piecewise linear with the k-th value at (k − ½)/n.' },
    { id: 'tukey', short: 'Tukey', label: 'Tukey’s hinges', desc: 'Medians of the lower and upper halves, each including the median when n is odd (as in boxplot.stats).' },
    { id: 'mm', short: 'TI', label: 'Halves without median (TI · Moore & McCabe)', desc: 'Medians of the lower and upper halves, excluding the median when n is odd (TI calculators, many intro textbooks).' },
    { id: 1, short: 'R-1', label: 'Nearest rank (R-1 · inverse CDF)', desc: 'The smallest value with at least p of the data at or below it; no interpolation.' },
    { id: 2, short: 'R-2', label: 'Averaged inverse CDF (R-2 · SAS 5)', desc: 'Like R-1 but averages at discontinuities.' },
    { id: 3, short: 'R-3', label: 'Nearest even rank (R-3 · SAS 2)', desc: 'Nearest order statistic, ties to the even one.' },
    { id: 4, short: 'R-4', label: 'Linear on the CDF (R-4 · SAS 1)', desc: 'Linear interpolation of the empirical CDF, np.' },
    { id: 9, short: 'R-9', label: 'Normal-unbiased (R-9)', desc: 'p(n + ¼) + ⅜; approximately unbiased for normal data.' },
  ];
  E.QUANTILE_METHODS = QUANTILE_METHODS;
  function quantileMethod(id) {
    for (var i = 0; i < QUANTILE_METHODS.length; i++) if (String(QUANTILE_METHODS[i].id) === String(id)) return QUANTILE_METHODS[i];
    return QUANTILE_METHODS[0];
  }
  E.quantileMethod = quantileMethod;
  function medianSorted(s, lo, hi) {   // median of s[lo..hi)
    var n = hi - lo;
    if (n <= 0) return NaN;
    var m = lo + (n >> 1);
    return n % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  // Quantile of SORTED data, Hyndman & Fan type 1–9 (a port of R's quantile.default).
  function quantileSorted(s, p, type) {
    var n = s.length;
    if (!n || isNaN(p)) return NaN;
    if (type === 'tukey' || type === 'mm') {
      if (p === 0.5) return medianSorted(s, 0, n);
      if (p === 0) return s[0];
      if (p === 1) return s[n - 1];
      if (p !== 0.25 && p !== 0.75) return quantileSorted(s, p, 7);
      var half = n >> 1, odd = n % 2 === 1;
      var inc = type === 'tukey' && odd ? 1 : 0;
      if (n === 1) return s[0];
      return p === 0.25 ? medianSorted(s, 0, half + inc) : medianSorted(s, n - half - inc, n);
    }
    type = +type || 7;
    var fuzz = 4 * 2.220446049250313e-16, j, h, nppm;
    if (type <= 3) {
      nppm = type === 3 ? n * p - 0.5 : n * p;
      j = Math.floor(nppm + fuzz);
      if (type === 1) h = nppm > j ? 1 : 0;
      else if (type === 2) h = ((nppm > j ? 1 : 0) + 1) / 2;
      else h = (nppm !== j || j % 2 === 1) ? 1 : 0;
    } else {
      var ab = { 4: [0, 1], 5: [0.5, 0.5], 6: [0, 0], 7: [1, 1], 8: [1 / 3, 1 / 3], 9: [3 / 8, 3 / 8] }[type] || [1, 1];
      var a = ab[0], b = ab[1];
      nppm = a + p * (n + 1 - a - b);
      j = Math.floor(nppm + fuzz);
      h = nppm - j;
      if (Math.abs(h) < fuzz) h = 0;
    }
    // x padded as x[1], x[1], x..., x[n], x[n]: index j + 2 (1-based) = s[j - 1] clamped
    function at(k) { return s[Math.max(0, Math.min(n - 1, k - 1))]; }
    var lo = at(j), hi = at(j + 1);
    if (h === 0) return lo;
    if (h === 1) return hi;
    return (1 - h) * lo + h * hi;
  }
  E.quantileSorted = quantileSorted;
  E.quantile = function (values, p, type) { return quantileSorted(finite(values).sort(asc), p, type); };
  E.median = function (values) { var s = finite(values).sort(asc); return medianSorted(s, 0, s.length); };

  // Decimal places used in the data (to round summaries sensibly).
  function decimalsOf(raw) {
    var m = 0;
    for (var i = 0; i < raw.length && i < 5000; i++) {
      var s = raw[i];
      if (typeof s !== 'string') continue;
      var mm = /[.,](\d+)(?:e|$|%|\s)/i.exec(s.replace(/[\s '$€£¥₹)]+$/g, '').replace(/,(?=\d{3}(?:\D|$))/g, ''));
      if (mm && mm[1].length > m) m = mm[1].length;
    }
    return Math.min(m, 8);
  }
  E.decimalsOf = decimalsOf;

  function modes(sorted) {
    var best = 1, out = [], run = 1;
    for (var i = 1; i <= sorted.length; i++) {
      if (i < sorted.length && sorted[i] === sorted[i - 1]) { run++; continue; }
      if (run > best) { best = run; out = [sorted[i - 1]]; }
      else if (run === best && best > 1) out.push(sorted[i - 1]);
      run = 1;
    }
    return { values: best > 1 ? out : [], count: best > 1 ? best : 0 };
  }

  // Descriptive statistics of one numeric sample (NaN = missing).
  E.describe = function (values, opts) {
    opts = opts || {};
    var qtype = opts.qtype == null ? 7 : opts.qtype, conf = opts.conf || 0.95;
    var x = finite(values), n = x.length, missing = values.length - n;
    var r = { n: n, missing: missing };
    if (!n) return r;
    var s = x.slice().sort(asc), m = mean(x);
    r.sum = sum(x);
    r.mean = m;
    r.median = medianSorted(s, 0, n);
    var md = modes(s);
    r.modes = md.values; r.modeCount = md.count;
    r.min = s[0]; r.max = s[n - 1]; r.range = s[n - 1] - s[0];
    r.q1 = quantileSorted(s, 0.25, qtype);
    r.q3 = quantileSorted(s, 0.75, qtype);
    r.iqr = r.q3 - r.q1;
    if (n >= 2) {
      var v = variance(x, m);
      r.variance = v; r.sd = Math.sqrt(v); r.se = r.sd / Math.sqrt(n);
      r.cv = m > 0 && r.min >= 0 ? r.sd / m : NaN;   // only meaningful for non-negative (ratio-scale) data
      var tc = tdist.quantile(1 - (1 - conf) / 2, n - 1);
      r.ciLo = m - tc * r.se; r.ciHi = m + tc * r.se; r.conf = conf;
      var m2 = 0, m3 = 0, m4 = 0;
      for (var i = 0; i < n; i++) { var d = x[i] - m, d2 = d * d; m2 += d2; m3 += d2 * d; m4 += d2 * d2; }
      m2 /= n; m3 /= n; m4 /= n;
      if (m2 > 0) {
        r.g1 = m3 / Math.pow(m2, 1.5);
        r.g2 = m4 / (m2 * m2) - 3;
        if (n >= 3) r.skew = r.g1 * Math.sqrt(n * (n - 1)) / (n - 2);
        if (n >= 4) r.kurt = ((n + 1) * r.g2 + 6) * (n - 1) / ((n - 2) * (n - 3));
        if (n >= 3) r.seSkew = Math.sqrt(6 * n * (n - 1) / ((n - 2) * (n + 1) * (n + 3)));
        if (n >= 4) r.seKurt = 2 * r.seSkew * Math.sqrt((n * n - 1) / ((n - 3) * (n + 5)));
      }
    }
    return r;
  };

  // Frequency table of a categorical sample (null / '' = missing).
  E.frequencies = function (values, order) {
    var counts = {}, keys = [], missing = 0, n = 0;
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (v == null || v === '') { missing++; continue; }
      v = String(v);
      if (!hasOwn.call(counts, v)) { counts[v] = 0; keys.push(v); }
      counts[v]++; n++;
    }
    if (order !== 'first') {
      keys.sort(function (a, b) { return counts[b] - counts[a] || naturalCompare(a, b); });
    }
    var cum = 0;
    var rows = keys.map(function (k) {
      cum += counts[k];
      return { value: k, count: counts[k], pct: n ? counts[k] / n : 0, cum: n ? cum / n : 0 };
    });
    return { rows: rows, n: n, missing: missing, distinct: keys.length };
  };
  function naturalCompare(a, b) {
    var na = parseFloat(a), nb = parseFloat(b);
    if (isNum(na) && isNum(nb) && na !== nb) return na - nb;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  E.naturalCompare = naturalCompare;

  // Average ranks (ties share the mean rank).
  function ranks(x) {
    var n = x.length, idx = new Array(n), r = new Array(n), i;
    for (i = 0; i < n; i++) idx[i] = i;
    idx.sort(function (a, b) { return x[a] - x[b]; });
    for (i = 0; i < n;) {
      var j = i;
      while (j + 1 < n && x[idx[j + 1]] === x[idx[i]]) j++;
      var rk = (i + j) / 2 + 1;
      for (var k = i; k <= j; k++) r[idx[k]] = rk;
      i = j + 1;
    }
    return r;
  }
  E.ranks = ranks;

  // Complete pairs of two columns.
  function pairs(x, y) {
    var a = [], b = [];
    for (var i = 0; i < Math.min(x.length, y.length); i++) if (isNum(x[i]) && isNum(y[i])) { a.push(x[i]); b.push(y[i]); }
    return [a, b];
  }
  E.pairs = pairs;

  // =====================================================================
  // Effect-size labels and helpers
  // =====================================================================
  function dLabel(d) { d = Math.abs(d); return d < 0.2 ? 'negligible' : d < 0.5 ? 'small' : d < 0.8 ? 'medium' : 'large'; }
  function rLabel(r) { r = Math.abs(r); return r < 0.1 ? 'negligible' : r < 0.3 ? 'weak' : r < 0.5 ? 'moderate' : 'strong'; }
  function etaLabel(e) { return e < 0.01 ? 'negligible' : e < 0.06 ? 'small' : e < 0.14 ? 'medium' : 'large'; }
  function vLabel(v, dfStar) {
    var s = Math.sqrt(Math.max(1, dfStar));
    v *= s;
    return v < 0.1 ? 'negligible' : v < 0.3 ? 'small' : v < 0.5 ? 'medium' : 'large';
  }
  E.dLabel = dLabel; E.rLabel = rLabel; E.etaLabel = etaLabel; E.vLabel = vLabel;

  function pFromT(t, df, alt) {
    if (alt === 'less') return tdist.cdf(t, df);
    if (alt === 'greater') return tdist.sf(t, df);
    return tdist.twoSided(t, df);
  }
  function ciFromT(est, se, df, conf, alt) {
    var a = 1 - conf;
    if (alt === 'less') return [-Infinity, est + tdist.quantile(conf, df) * se];
    if (alt === 'greater') return [est - tdist.quantile(conf, df) * se, Infinity];
    var tc = tdist.quantile(1 - a / 2, df);
    return [est - tc * se, est + tc * se];
  }

  // =====================================================================
  // Normality
  // =====================================================================
  function poly(c, x) { var r = 0; for (var i = c.length - 1; i >= 0; i--) r = r * x + c[i]; return r; }
  var SW_C1 = [0, 0.221157, -0.147981, -2.071190, 4.434685, -2.706056];
  var SW_C2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
  var SW_C3 = [0.544, -0.39978, 0.025054, -6.714e-4];
  var SW_C4 = [1.3822, -0.77857, 0.062767, -0.0020322];
  var SW_C5 = [-1.5861, -0.31082, -0.083751, 0.0038915];
  var SW_C6 = [-0.4803, -0.082676, 0.0030302];
  var SW_G = [-2.273, 0.459];
  E.shapiroWilk = function (values) {
    var x = finite(values).sort(asc), n = x.length;
    if (n < 3) return { error: 'Needs at least 3 values', n: n };
    var range = x[n - 1] - x[0];
    if (!(range > 0) || range < 1e-12 * Math.max(Math.abs(x[0]), Math.abs(x[n - 1]))) return { error: 'All values are equal', n: n };
    var nn2 = n >> 1, a = new Array(nn2 + 1), i;
    if (n === 3) a[1] = Math.SQRT1_2;
    else {
      var an25 = n + 0.25, m = new Array(nn2 + 1), summ2 = 0;
      for (i = 1; i <= nn2; i++) { m[i] = qnorm((i - 0.375) / an25); summ2 += m[i] * m[i]; }
      summ2 *= 2;
      var ssumm2 = Math.sqrt(summ2), rsn = 1 / Math.sqrt(n), a1 = poly(SW_C1, rsn) - m[1] / ssumm2, i1, fac;
      if (n > 5) {
        i1 = 3;
        var a2 = -m[2] / ssumm2 + poly(SW_C2, rsn);
        fac = Math.sqrt((summ2 - 2 * m[1] * m[1] - 2 * m[2] * m[2]) / (1 - 2 * a1 * a1 - 2 * a2 * a2));
        a[2] = a2;
      } else {
        i1 = 2;
        fac = Math.sqrt((summ2 - 2 * m[1] * m[1]) / (1 - 2 * a1 * a1));
      }
      a[1] = a1;
      for (i = i1; i <= nn2; i++) a[i] = -m[i] / fac;
    }
    // W as the squared correlation of the (scaled) data with the coefficients.
    var xs = new Array(n), mx = 0;
    for (i = 0; i < n; i++) { xs[i] = x[i] / range; mx += xs[i]; }
    mx /= n;
    var ssa = 0, ssx = 0, sax = 0;
    for (i = 0; i < n; i++) {
      var j = n - 1 - i, ai = i === j ? 0 : (i < j ? -a[i + 1] : a[j + 1]), xd = xs[i] - mx;
      ssa += ai * ai; ssx += xd * xd; sax += ai * xd;
    }
    var ssassx = Math.sqrt(ssa * ssx), w1 = (ssassx - sax) * (ssassx + sax) / (ssa * ssx), w = 1 - w1, pw;
    if (n === 3) {
      pw = 1.90985931710274 * (Math.asin(Math.sqrt(w)) - 1.04719755119660);
      pw = Math.max(0, Math.min(1, pw));
    } else {
      var y = Math.log(w1), lxx = Math.log(n), mu, sg;
      if (n <= 11) {
        var gm = poly(SW_G, n);
        if (y >= gm) return { w: w, p: 1e-99, n: n, note: n > 5000 ? 'n > 5000' : '' };
        y = -Math.log(gm - y);
        mu = poly(SW_C3, n); sg = Math.exp(poly(SW_C4, n));
      } else {
        mu = poly(SW_C5, lxx); sg = Math.exp(poly(SW_C6, lxx));
      }
      pw = pnorm(-(y - mu) / sg);
    }
    return { w: w, p: pw, n: n, note: n > 5000 ? 'p-value approximation is only validated up to n = 5000' : '' };
  };
  E.dagostinoPearson = function (values) {
    var x = finite(values), n = x.length;
    if (n < 8) return { error: 'Needs at least 8 values', n: n };
    var m = mean(x), m2 = 0, m3 = 0, m4 = 0, i;
    for (i = 0; i < n; i++) { var d = x[i] - m, d2 = d * d; m2 += d2; m3 += d2 * d; m4 += d2 * d2; }
    m2 /= n; m3 /= n; m4 /= n;
    if (!(m2 > 0)) return { error: 'All values are equal', n: n };
    var b1 = m3 / Math.pow(m2, 1.5), b2 = m4 / (m2 * m2);
    // skewness z (D'Agostino 1970)
    var Y = b1 * Math.sqrt((n + 1) * (n + 3) / (6 * (n - 2)));
    var beta2 = 3 * (n * n + 27 * n - 70) * (n + 1) * (n + 3) / ((n - 2) * (n + 5) * (n + 7) * (n + 9));
    var W2 = -1 + Math.sqrt(2 * (beta2 - 1)), delta = 1 / Math.sqrt(0.5 * Math.log(W2)), alpha = Math.sqrt(2 / (W2 - 1));
    var ya = Y / alpha, zs = delta * Math.log(ya + Math.sqrt(ya * ya + 1));
    // kurtosis z (Anscombe & Glynn 1983)
    var eb2 = 3 * (n - 1) / (n + 1), vb2 = 24 * n * (n - 2) * (n - 3) / ((n + 1) * (n + 1) * (n + 3) * (n + 5));
    var xk = (b2 - eb2) / Math.sqrt(vb2);
    var sb1 = 6 * (n * n - 5 * n + 2) / ((n + 7) * (n + 9)) * Math.sqrt(6 * (n + 3) * (n + 5) / (n * (n - 2) * (n - 3)));
    var A = 6 + 8 / sb1 * (2 / sb1 + Math.sqrt(1 + 4 / (sb1 * sb1)));
    var term = (1 - 2 / A) / (1 + xk * Math.sqrt(2 / (A - 4)));
    var cube = term < 0 ? -Math.pow(-term, 1 / 3) : Math.pow(term, 1 / 3);
    var zk = ((1 - 2 / (9 * A)) - cube) / Math.sqrt(2 / (9 * A));
    var k2 = zs * zs + zk * zk;
    return { k2: k2, p: chisq.sf(k2, 2), zSkew: zs, zKurt: zk, pSkew: 2 * pnorm(-Math.abs(zs)), pKurt: 2 * pnorm(-Math.abs(zk)), n: n,
      note: n < 20 ? 'the kurtosis part is unreliable below n = 20' : '' };
  };

  // =====================================================================
  // Correlation and regression
  // =====================================================================
  function moments2(a, b) {
    var n = a.length, ma = mean(a), mb = mean(b), sxx = 0, syy = 0, sxy = 0;
    for (var i = 0; i < n; i++) { var dx = a[i] - ma, dy = b[i] - mb; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    return { n: n, mx: ma, my: mb, sxx: sxx, syy: syy, sxy: sxy };
  }
  function corrFromXY(a, b, conf) {
    var M = moments2(a, b), n = M.n;
    var r = M.sxy / Math.sqrt(M.sxx * M.syy);
    if (!isFinite(r)) return { n: n, r: NaN, error: 'A variable has no variation' };
    r = Math.max(-1, Math.min(1, r));
    var df = n - 2, t = Math.abs(r) === 1 ? (r > 0 ? Infinity : -Infinity) : r * Math.sqrt(df / (1 - r * r));
    var p = df > 0 ? (Math.abs(r) === 1 ? 0 : tdist.twoSided(t, df)) : NaN;
    var out = { n: n, r: r, t: t, df: df, p: p };
    if (n > 3 && Math.abs(r) < 1) {
      var z = 0.5 * Math.log((1 + r) / (1 - r)), zc = qnorm(1 - (1 - (conf || 0.95)) / 2) / Math.sqrt(n - 3);
      out.ci = [Math.tanh(z - zc), Math.tanh(z + zc)];
    }
    return out;
  }
  E.pearson = function (x, y, conf) {
    var pr = pairs(x, y);
    if (pr[0].length < 3) return { n: pr[0].length, error: 'Needs at least 3 complete pairs' };
    var r = corrFromXY(pr[0], pr[1], conf);
    r.method = 'pearson';
    return r;
  };
  E.spearman = function (x, y) {
    var pr = pairs(x, y);
    if (pr[0].length < 3) return { n: pr[0].length, error: 'Needs at least 3 complete pairs' };
    var r = corrFromXY(ranks(pr[0]), ranks(pr[1]));
    delete r.ci;
    r.method = 'spearman';
    r.rho = r.r;
    return r;
  };
  E.corrMatrix = function (cols, method) {
    var k = cols.length, m = [];
    for (var i = 0; i < k; i++) {
      m.push([]);
      for (var j = 0; j < k; j++) {
        if (i === j) { m[i].push({ r: 1, p: 0, n: finite(cols[i]).length }); continue; }
        if (j < i) { m[i].push(m[j][i]); continue; }
        m[i].push(method === 'spearman' ? E.spearman(cols[i], cols[j]) : E.pearson(cols[i], cols[j]));
      }
    }
    return m;
  };

  E.linreg = function (x, y, conf) {
    conf = conf || 0.95;
    var pr = pairs(x, y), xs = pr[0], ys = pr[1], n = xs.length;
    if (n < 3) return { n: n, error: 'Needs at least 3 complete pairs' };
    var M = moments2(xs, ys);
    if (!(M.sxx > 0)) return { n: n, error: 'X has no variation' };
    var b1 = M.sxy / M.sxx, b0 = M.my - b1 * M.mx, fitted = new Array(n), resid = new Array(n), sse = 0;
    for (var i = 0; i < n; i++) { fitted[i] = b0 + b1 * xs[i]; resid[i] = ys[i] - fitted[i]; sse += resid[i] * resid[i]; }
    var df = n - 2, sst = M.syy, ssr = Math.max(0, sst - sse), mse = sse / df, s = Math.sqrt(mse);
    var seB1 = s / Math.sqrt(M.sxx), seB0 = s * Math.sqrt(1 / n + M.mx * M.mx / M.sxx);
    var tB1 = b1 / seB1, tB0 = b0 / seB0;
    var tc = tdist.quantile(1 - (1 - conf) / 2, df);
    var r2 = sst > 0 ? Math.max(0, Math.min(1, 1 - sse / sst)) : NaN;
    var F = sse > 0 ? ssr / mse : Infinity;
    var out = {
      n: n, df: df, b0: b0, b1: b1, seB0: seB0, seB1: seB1, tB0: tB0, tB1: tB1,
      pB0: sse > 0 ? tdist.twoSided(tB0, df) : (b0 === 0 ? 1 : 0), pB1: sse > 0 ? tdist.twoSided(tB1, df) : 0,
      ciB0: [b0 - tc * seB0, b0 + tc * seB0], ciB1: [b1 - tc * seB1, b1 + tc * seB1],
      r2: r2, adjR2: 1 - (1 - r2) * (n - 1) / df, r: (b1 >= 0 ? 1 : -1) * Math.sqrt(r2), s: s,
      sse: sse, ssr: ssr, sst: sst, F: F, pF: sse > 0 ? fdist.sf(F, 1, df) : 0,
      x: xs, y: ys, fitted: fitted, resid: resid, mx: M.mx, my: M.my, sxx: M.sxx, conf: conf, tc: tc,
    };
    // Breusch–Pagan (Koenker's studentized form): n·R² of e² regressed on x.
    var e2 = resid.map(function (e) { return e * e; }), M2 = moments2(xs, e2);
    if (M2.syy > 0) {
      var r2bp = M2.sxy * M2.sxy / (M2.sxx * M2.syy), lm = n * r2bp;
      out.bp = { lm: lm, df: 1, p: chisq.sf(lm, 1) };
    }
    return out;
  };
  // Prediction at x0: fitted value, CI of the mean response and prediction interval.
  E.predict = function (fit, x0) {
    var yhat = fit.b0 + fit.b1 * x0, d = x0 - fit.mx;
    var seM = fit.s * Math.sqrt(1 / fit.n + d * d / fit.sxx), seP = fit.s * Math.sqrt(1 + 1 / fit.n + d * d / fit.sxx);
    return { x: x0, y: yhat, ci: [yhat - fit.tc * seM, yhat + fit.tc * seM], pi: [yhat - fit.tc * seP, yhat + fit.tc * seP], seMean: seM, sePred: seP };
  };

  // =====================================================================
  // t-tests
  // =====================================================================
  E.tOneSample = function (values, mu0, alt, conf) {
    conf = conf || 0.95; mu0 = +mu0 || 0; alt = alt || 'two-sided';
    var x = finite(values), n = x.length;
    if (n < 2) return { n: n, error: 'Needs at least 2 values' };
    var m = mean(x), s = sd(x, m), se = s / Math.sqrt(n), df = n - 1;
    if (!(s > 0)) return { n: n, error: 'All values are equal' };
    var t = (m - mu0) / se;
    return { n: n, mean: m, sd: s, se: se, mu0: mu0, t: t, df: df, p: pFromT(t, df, alt), alt: alt, conf: conf,
      ci: ciFromT(m, se, df, conf, alt), d: (m - mu0) / s };
  };
  E.tTwoSample = function (a, b, alt, conf, equalVar) {
    conf = conf || 0.95; alt = alt || 'two-sided';
    var x = finite(a), y = finite(b), n1 = x.length, n2 = y.length;
    if (n1 < 2 || n2 < 2) return { n1: n1, n2: n2, error: 'Each group needs at least 2 values' };
    var m1 = mean(x), m2 = mean(y), v1 = variance(x, m1), v2 = variance(y, m2), diff = m1 - m2, se, df;
    var sp = Math.sqrt(((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2));
    if (equalVar) { df = n1 + n2 - 2; se = sp * Math.sqrt(1 / n1 + 1 / n2); }
    else {
      var q1 = v1 / n1, q2 = v2 / n2;
      se = Math.sqrt(q1 + q2);
      df = (q1 + q2) * (q1 + q2) / (q1 * q1 / (n1 - 1) + q2 * q2 / (n2 - 1));
    }
    if (!(se > 0)) return { n1: n1, n2: n2, error: 'Both groups have no variation' };
    var t = diff / se, d = sp > 0 ? diff / sp : NaN;
    return { n1: n1, n2: n2, mean1: m1, mean2: m2, sd1: Math.sqrt(v1), sd2: Math.sqrt(v2), diff: diff, se: se, t: t, df: df,
      p: pFromT(t, df, alt), alt: alt, conf: conf, ci: ciFromT(diff, se, df, conf, alt), equalVar: !!equalVar,
      sp: sp, d: d, g: d * (1 - 3 / (4 * (n1 + n2) - 9)) };
  };
  E.tPaired = function (a, b, alt, conf) {
    conf = conf || 0.95; alt = alt || 'two-sided';
    var pr = pairs(a, b), n = pr[0].length;
    if (n < 2) return { n: n, error: 'Needs at least 2 complete pairs' };
    var dd = pr[0].map(function (v, i) { return v - pr[1][i]; });
    var m = mean(dd), s = sd(dd, m), se = s / Math.sqrt(n), df = n - 1;
    if (!(s > 0)) return { n: n, error: 'The differences have no variation' };
    var t = m / se;
    return { n: n, meanDiff: m, sdDiff: s, se: se, t: t, df: df, p: pFromT(t, df, alt), alt: alt, conf: conf,
      ci: ciFromT(m, se, df, conf, alt), d: m / s, diffs: dd, mean1: mean(pr[0]), mean2: mean(pr[1]) };
  };

  // =====================================================================
  // ANOVA (+ Brown–Forsythe/Levene and Welch's F)
  // =====================================================================
  function onewayCore(groups) {
    var k = groups.length, N = 0, all = 0, ssb = 0, ssw = 0, i, j;
    var stats = groups.map(function (g) {
      var m = mean(g), v = g.length > 1 ? variance(g, m) : NaN;
      N += g.length; all += sum(g);
      return { n: g.length, mean: m, variance: v, sd: Math.sqrt(v) };
    });
    var gm = all / N;
    for (i = 0; i < k; i++) {
      ssb += stats[i].n * (stats[i].mean - gm) * (stats[i].mean - gm);
      for (j = 0; j < groups[i].length; j++) { var d = groups[i][j] - stats[i].mean; ssw += d * d; }
    }
    var dfb = k - 1, dfw = N - k, msb = ssb / dfb, msw = ssw / dfw, F = msb / msw;
    return { k: k, N: N, grand: gm, ssb: ssb, ssw: ssw, sst: ssb + ssw, dfb: dfb, dfw: dfw, msb: msb, msw: msw, F: F,
      p: msw > 0 ? fdist.sf(F, dfb, dfw) : (ssb > 0 ? 0 : NaN), stats: stats };
  }
  E.anova = function (groupsIn, names) {
    var groups = groupsIn.map(finite), keep = [], keepNames = [];
    groups.forEach(function (g, i) { if (g.length) { keep.push(g); keepNames.push(names ? names[i] : 'Group ' + (i + 1)); } });
    if (keep.length < 2) return { error: 'Needs at least 2 groups with data' };
    var N = keep.reduce(function (s, g) { return s + g.length; }, 0);
    if (N - keep.length < 1) return { error: 'Needs more values than groups' };
    var r = onewayCore(keep);
    r.names = keepNames;
    r.eta2 = r.sst > 0 ? r.ssb / r.sst : NaN;
    r.omega2 = r.sst > 0 ? Math.max(0, (r.ssb - r.dfb * r.msw) / (r.sst + r.msw)) : NaN;
    // Brown–Forsythe (Levene with medians): ANOVA on |x − median|.
    var dev = keep.map(function (g) { var md = E.median(g); return g.map(function (v) { return Math.abs(v - md); }); });
    var lv = onewayCore(dev);
    if (isFinite(lv.F)) r.levene = { F: lv.F, df1: lv.dfb, df2: lv.dfw, p: lv.p };
    // Welch's heteroscedastic F.
    if (keep.every(function (g, i) { return g.length > 1 && r.stats[i].variance > 0; })) {
      var k = keep.length, W = 0, mw = 0, A = 0, tmp = 0;
      var w = r.stats.map(function (s) { return s.n / s.variance; });
      w.forEach(function (wi, i) { W += wi; mw += wi * r.stats[i].mean; });
      mw /= W;
      w.forEach(function (wi, i) {
        A += wi * (r.stats[i].mean - mw) * (r.stats[i].mean - mw);
        tmp += (1 - wi / W) * (1 - wi / W) / (r.stats[i].n - 1);
      });
      A /= (k - 1);
      var B = 1 + 2 * (k - 2) / (k * k - 1) * tmp, Fw = A / B, df2 = (k * k - 1) / (3 * tmp);
      r.welch = { F: Fw, df1: k - 1, df2: df2, p: fdist.sf(Fw, k - 1, df2) };
    }
    return r;
  };

  // =====================================================================
  // Chi-square test of independence (+ Yates and Fisher's exact for 2×2)
  // =====================================================================
  function lchoose(n, k) { return lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1); }
  E.fisherExact = function (t) {   // t = [[a, b], [c, d]], two-sided
    var a = t[0][0], b = t[0][1], c = t[1][0], d = t[1][1];
    var r1 = a + b, c1 = a + c, n = a + b + c + d, lo = Math.max(0, r1 + c1 - n), hi = Math.min(r1, c1);
    var lden = lchoose(n, c1), probs = [], pObs = 0, i;
    for (i = lo; i <= hi; i++) {
      var lp = lchoose(r1, i) + lchoose(n - r1, c1 - i) - lden;
      probs.push(Math.exp(lp));
      if (i === a) pObs = probs[probs.length - 1];
    }
    var p = 0, tol = pObs * (1 + 1e-7);
    for (i = 0; i < probs.length; i++) if (probs[i] <= tol) p += probs[i];
    var or = (b * c) > 0 ? (a * d) / (b * c) : (a * d > 0 ? Infinity : NaN);
    return { p: Math.min(1, p), oddsRatio: or };
  };
  E.chiSquare = function (obs, rowNames, colNames) {
    var R = obs.length, C = R ? obs[0].length : 0, i, j, rows = [], cols = [], notes = [];
    // drop empty rows / columns
    var rs = obs.map(function (r) { return r.reduce(function (s, v) { return s + (+v || 0); }, 0); });
    var cs = []; for (j = 0; j < C; j++) { var s0 = 0; for (i = 0; i < R; i++) s0 += +obs[i][j] || 0; cs.push(s0); }
    for (i = 0; i < R; i++) if (rs[i] > 0) rows.push(i); else notes.push('Dropped empty row “' + (rowNames ? rowNames[i] : i + 1) + '”');
    for (j = 0; j < C; j++) if (cs[j] > 0) cols.push(j); else notes.push('Dropped empty column “' + (colNames ? colNames[j] : j + 1) + '”');
    if (rows.length < 2 || cols.length < 2) return { error: 'Needs at least 2 rows and 2 columns with counts', notes: notes };
    for (i = 0; i < R; i++) for (j = 0; j < C; j++) {
      var v = obs[i][j];
      if (!(v >= 0) || !isFinite(v)) return { error: 'Counts must be non-negative numbers' };
    }
    var O = rows.map(function (ri) { return cols.map(function (cj) { return +obs[ri][cj] || 0; }); });
    var rN = rows.map(function (ri) { return rowNames ? rowNames[ri] : 'Row ' + (ri + 1); });
    var cN = cols.map(function (cj) { return colNames ? colNames[cj] : 'Col ' + (cj + 1); });
    var r = O.length, c = O[0].length, rt = O.map(function (row) { return sum(row); }), ct = [], N = 0;
    for (j = 0; j < c; j++) { var s = 0; for (i = 0; i < r; i++) s += O[i][j]; ct.push(s); N += s; }
    var Ex = [], chi2 = 0, low = 0, minE = Infinity, yates = 0;
    for (i = 0; i < r; i++) {
      Ex.push([]);
      for (j = 0; j < c; j++) {
        var e = rt[i] * ct[j] / N, dlt = O[i][j] - e;
        Ex[i].push(e); chi2 += dlt * dlt / e;
        if (e < 5) low++;
        if (e < minE) minE = e;
        var yc = Math.max(0, Math.abs(dlt) - Math.min(0.5, Math.abs(dlt)));
        yates += yc * yc / e;
      }
    }
    var df = (r - 1) * (c - 1), dfStar = Math.min(r, c) - 1;
    var out = { observed: O, expected: Ex, rows: rN, cols: cN, rowTotals: rt, colTotals: ct, N: N, chi2: chi2, df: df,
      p: chisq.sf(chi2, df), cramersV: Math.sqrt(chi2 / (N * dfStar)), dfStar: dfStar, minExpected: minE, lowCells: low,
      cells: r * c, notes: notes };
    if (r === 2 && c === 2) {
      out.yates = { chi2: yates, p: chisq.sf(yates, 1) };
      out.fisher = E.fisherExact(O);
    }
    return out;
  };
  E.crosstab = function (a, b) {
    var rk = [], ck = [], ri = {}, ci = {}, cells = {}, i, n = Math.min(a.length, b.length), dropped = 0;
    for (i = 0; i < n; i++) {
      var x = a[i], y = b[i];
      if (x == null || x === '' || y == null || y === '') { dropped++; continue; }
      x = String(x); y = String(y);
      if (!hasOwn.call(ri, x)) { ri[x] = rk.length; rk.push(x); }
      if (!hasOwn.call(ci, y)) { ci[y] = ck.length; ck.push(y); }
      var key = ri[x] + ',' + ci[y];
      cells[key] = (cells[key] || 0) + 1;
    }
    var rs = rk.slice().sort(naturalCompare), cs = ck.slice().sort(naturalCompare);
    var table = rs.map(function (rv) { return cs.map(function (cv) { return cells[ri[rv] + ',' + ci[cv]] || 0; }); });
    return { table: table, rows: rs, cols: cs, dropped: dropped };
  };

  // =====================================================================
  // Chart geometry
  // =====================================================================
  function niceStep(raw) {
    if (!(raw > 0) || !isFinite(raw)) return 1;
    var e = Math.floor(Math.log10(raw)), f = raw / Math.pow(10, e), nf;
    nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nf * Math.pow(10, e);
  }
  function stepDecimals(step) {
    if (!(step > 0)) return 0;
    var d = 0;
    while (d < 12 && Math.abs(Math.round(step * Math.pow(10, d)) - step * Math.pow(10, d)) > 1e-9 * Math.pow(10, d)) d++;
    return d;
  }
  function roundTo(v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; }
  E.niceTicks = function (lo, hi, count) {
    count = count || 5;
    if (!isFinite(lo) || !isFinite(hi)) return { ticks: [], step: 1, lo: 0, hi: 1, dec: 0 };
    if (lo === hi) { var pad = lo === 0 ? 1 : Math.abs(lo) * 0.1; lo -= pad; hi += pad; }
    if (lo > hi) { var tmp = lo; lo = hi; hi = tmp; }
    var step = niceStep((hi - lo) / Math.max(1, count)), dec = stepDecimals(step);
    var start = Math.floor(lo / step + 1e-9) * step, end = Math.ceil(hi / step - 1e-9) * step, ticks = [];
    for (var v = start, i = 0; v <= end + step * 1e-6 && i < 100; i++, v = start + i * step) ticks.push(roundTo(v, dec));
    return { ticks: ticks, step: step, lo: roundTo(start, dec), hi: roundTo(end, dec), dec: dec };
  };
  // Histogram bins. method: 'fd' (Freedman–Diaconis), 'sturges', 'scott' or a bin count.
  E.histogram = function (values, method) {
    var x = finite(values).sort(asc), n = x.length;
    if (!n) return { edges: [], counts: [], n: 0 };
    var lo = x[0], hi = x[n - 1], range = hi - lo, target, used = method;
    if (typeof method === 'number' && method >= 1) target = Math.round(method);
    else if (method === 'sturges') target = Math.ceil(Math.log2(n)) + 1;
    else if (method === 'scott') {
      var h0 = 3.49 * sd(x) * Math.pow(n, -1 / 3);
      target = h0 > 0 ? Math.ceil(range / h0) : 1;
    } else {
      used = 'fd';
      var iqr = quantileSorted(x, 0.75, 7) - quantileSorted(x, 0.25, 7), h = 2 * iqr * Math.pow(n, -1 / 3);
      if (!(h > 0)) { used = 'sturges'; target = Math.ceil(Math.log2(n)) + 1; }
      else target = Math.ceil(range / h);
    }
    target = Math.max(1, Math.min(200, target || 1));
    if (!(range > 0)) {
      var w0 = lo === 0 ? 1 : niceStep(Math.abs(lo) / 10), dd = stepDecimals(w0), s0 = roundTo(lo - w0 / 2, dd + 1);
      return { edges: [s0, roundTo(s0 + w0, dd + 1)], counts: [n], width: w0, n: n, method: used, target: target, min: lo, max: hi };
    }
    // a "nice" width that gives the bin count closest to the target
    var raw = range / target, e10 = Math.pow(10, Math.floor(Math.log10(raw))), best = null;
    [1, 2, 2.5, 5, 10].forEach(function (f) {
      [e10 / 10, e10, e10 * 10].forEach(function (sc) {
        var w = f * sc, st = Math.floor(lo / w + 1e-9) * w, k = Math.max(1, Math.ceil((hi - st) / w - 1e-9));
        if (st + k * w <= hi + w * 1e-9) k++;   // max lands on the last edge: make it inside
        var cost = Math.abs(k - target) + (w < raw ? 0.001 : 0);
        if (!best || cost < best.cost) best = { w: w, st: st, k: k, cost: cost };
      });
    });
    var wd = best.w, dec = stepDecimals(wd), edges = [], counts = [], i;
    for (i = 0; i <= best.k; i++) edges.push(roundTo(best.st + i * wd, dec));
    for (i = 0; i < best.k; i++) counts.push(0);
    for (i = 0; i < n; i++) {
      var b = Math.floor((x[i] - edges[0]) / wd + 1e-9);
      if (b >= best.k) b = best.k - 1;
      if (b < 0) b = 0;
      while (b > 0 && x[i] < edges[b]) b--;
      while (b < best.k - 1 && x[i] >= edges[b + 1]) b++;
      counts[b]++;
    }
    return { edges: edges, counts: counts, width: wd, n: n, method: used, target: target, min: lo, max: hi, dec: dec };
  };
  E.boxStats = function (values, qtype) {
    var x = finite(values).sort(asc), n = x.length;
    if (!n) return { n: 0 };
    var q1 = quantileSorted(x, 0.25, qtype), q3 = quantileSorted(x, 0.75, qtype), iqr = q3 - q1;
    var lf = q1 - 1.5 * iqr, uf = q3 + 1.5 * iqr, lo = q3, hi = q1, out = [];
    for (var i = 0; i < n; i++) {
      if (x[i] < lf || x[i] > uf) out.push(x[i]);
      else { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
    }
    return { n: n, q1: q1, median: medianSorted(x, 0, n), q3: q3, iqr: iqr, lo: Math.min(lo, q1), hi: Math.max(hi, q3),
      outliers: out, mean: mean(x), min: x[0], max: x[n - 1] };
  };
  // Normal Q–Q points (Blom positions) and the line through the quartiles.
  E.qq = function (values) {
    var x = finite(values).sort(asc), n = x.length, pts = [];
    for (var i = 0; i < n; i++) pts.push([qnorm((i + 1 - 0.375) / (n + 0.25)), x[i]]);
    var z1 = qnorm(0.25), z3 = qnorm(0.75), q1 = quantileSorted(x, 0.25, 7), q3 = quantileSorted(x, 0.75, 7);
    var slope = (q3 - q1) / (z3 - z1);
    return { points: pts, slope: slope, intercept: q1 - slope * z1, n: n };
  };

  // =====================================================================
  // Parsing
  // =====================================================================
  var MISSING = { '': 1, 'na': 1, 'n/a': 1, 'nan': 1, 'null': 1, 'none': 1, 'nil': 1, '-': 1, '–': 1, '—': 1, '.': 1, '?': 1,
    '#n/a': 1, 'missing': 1, '#na': 1, '#value!': 1, '#div/0!': 1, 'undefined': 1 };
  function isMissingToken(s) { return hasOwn.call(MISSING, String(s).trim().toLowerCase()); }
  E.isMissingToken = isMissingToken;
  // In a column of categories, "None" / "Nil" are answers, not gaps.
  function isCatMissing(s) { return isMissingToken(s) && !/^\s*(none|nil)\s*$/i.test(String(s)); }
  E.isCatMissing = isCatMissing;
  function unquote(s) {
    s = s.trim();
    if (s.length >= 2 && ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'"))) s = s.slice(1, -1).trim();
    return s;
  }
  var NUM_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  // One cell → number, NaN (missing) or undefined (not a number).
  function parseNumber(raw, decComma) {
    if (raw == null) return NaN;
    var s = unquote(String(raw));
    if (isMissingToken(s)) return NaN;
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
    s = s.replace(/^[−‒–—﹣－]/, '-').replace(/[eE][−–]/, 'e-');
    s = s.replace(/^([+-]?)\s*(?:[$€£¥₹₩]|USD|EUR|GBP)\s*/i, '$1').replace(/\s*(?:[$€£¥₹₩]|USD|EUR|GBP)$/i, '');
    s = s.replace(/\s*%$/, '');
    if (/^[+-]?\d{1,3}(?:[    ']\d{3})+(?:[.,]\d+)?$/.test(s)) s = s.replace(/[    ']/g, '');
    if (decComma) {
      if (/^[+-]?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(s)) s = s.replace(/\./g, '');
      s = s.replace(',', '.');
    } else if (/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    if (!NUM_RE.test(s)) return undefined;
    var v = Number(s);
    if (!isFinite(v)) return undefined;
    return neg ? -v : v;
  }
  E.parseNumber = parseNumber;

  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  function mkDate(y, mo, d, h, mi, sec) {
    y = +y; mo = +mo; d = +d;
    if (!(y >= 1000 && y <= 9999 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return NaN;
    var t = Date.UTC(y, mo - 1, d, +h || 0, +mi || 0, +sec || 0);
    return new Date(t).getUTCDate() === d ? t : NaN;
  }
  // order: 'mdy' | 'dmy' for ambiguous d/m/y dates.
  function parseDate(raw, order) {
    if (raw == null) return NaN;
    var s = unquote(String(raw)), m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/.exec(s))) {
      var t = mkDate(m[1], m[2], m[3], m[4], m[5], m[6]);
      if (m[7] && m[7] !== 'Z' && isFinite(t)) {
        var oz = /([+-])(\d{2}):?(\d{2})/.exec(m[7]);
        t -= (oz[1] === '-' ? -1 : 1) * (+oz[2] * 60 + +oz[3]) * 60000;
      }
      return t;
    }
    if ((m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s))) return mkDate(m[1], m[2], m[3]);
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return mkDate(m[1], m[2], 1);
    if ((m = /^(\d{1,2})([\/.-])(\d{1,2})\2(\d{4})$/.exec(s))) {
      var dmy = order === 'dmy' || (order !== 'mdy' && m[2] === '.');
      return dmy ? mkDate(m[4], m[3], m[1]) : mkDate(m[4], m[1], m[3]);
    }
    if ((m = /^(\d{1,2})[ -]([A-Za-z]{3,9})\.?[ -,]*(\d{4})$/.exec(s))) {
      var mo = MONTHS[m[2].slice(0, m[2].toLowerCase() === 'sept' ? 4 : 3).toLowerCase()];
      return mo ? mkDate(m[3], mo, m[1]) : NaN;
    }
    if ((m = /^([A-Za-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/.exec(s))) {
      var mo2 = MONTHS[m[1].slice(0, 3).toLowerCase()];
      return mo2 ? mkDate(m[3], mo2, m[2]) : NaN;
    }
    return NaN;
  }
  E.parseDate = parseDate;
  function dateOrder(cells) {
    var dmy = 0, mdy = 0;
    for (var i = 0; i < cells.length; i++) {
      var m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-]\d{4}$/.exec(unquote(String(cells[i] || '')));
      if (!m) continue;
      if (+m[1] > 12) dmy++;
      if (+m[2] > 12) mdy++;
    }
    return dmy > mdy ? 'dmy' : mdy > dmy ? 'mdy' : '';
  }

  // RFC-4180-ish split of text into rows of fields.
  function splitDelimited(text, delim, maxRows) {
    var rows = [], row = [], field = '', i = 0, n = text.length, inQ = false, quoted = false;
    var quoting = delim !== '\t' || text.indexOf('"') >= 0;
    while (i < n) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"' && quoting && field.trim() === '') { inQ = true; quoted = true; field = ''; i++; continue; }
      if (ch === delim) { row.push(quoted ? field : field.trim()); field = ''; quoted = false; i++; continue; }
      if (ch === '\n') {
        row.push(quoted ? field : field.trim()); rows.push(row); row = []; field = ''; quoted = false; i++;
        if (maxRows && rows.length >= maxRows) return rows;
        continue;
      }
      field += ch; i++;
    }
    if (field !== '' || row.length) { row.push(quoted ? field : field.trim()); rows.push(row); }
    return rows;
  }
  E.splitDelimited = splitDelimited;

  var MD_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/;
  function mdCells(line) {
    var s = line.trim();
    if (s[0] === '|') s = s.slice(1);
    if (s[s.length - 1] === '|' && s[s.length - 2] !== '\\') s = s.slice(0, -1);
    var out = [], cur = '';
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
      if (s[i] === '|') { out.push(cur); cur = ''; continue; }
      cur += s[i];
    }
    out.push(cur);
    return out.map(cleanMdCell);
  }
  function cleanMdCell(c) {
    return c.trim().replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/(\*\*|__)(.*?)\1/g, '$2').replace(/`([^`]*)`/g, '$1')
      .replace(/^\*(.*)\*$/, '$1').replace(/<br\s*\/?>/gi, ' ').trim();
  }
  function isMarkdownTable(lines) {
    return lines.length >= 2 && lines[0].indexOf('|') >= 0 && MD_SEP_RE.test(lines[1]) && lines[1].indexOf('-') >= 0;
  }

  function looksNumeric(s) { return parseNumber(s, false) !== undefined && !isMissingToken(s); }
  function looksNumericAny(s) { return !isMissingToken(s) && (parseNumber(s, false) !== undefined || parseNumber(s, true) !== undefined); }

  // Decide whether decimal commas are in use across cells.
  function detectDecComma(cells, delim) {
    var strong = 0, weak = 0, point = 0;
    for (var i = 0; i < cells.length && i < 20000; i++) {
      var s = unquote(String(cells[i] || ''));
      if (/^[+-]?\d+,\d+$/.test(s)) { if (/,\d{3}$/.test(s) && !/^[+-]?0,/.test(s)) weak++; else strong++; }
      else if (/^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(s)) strong++;
      else if (/^[+-]?\d*\.\d+(?:e[+-]?\d+)?$/i.test(s)) { if (!/^[+-]?\d{1,3}\.\d{3}$/.test(s)) point++; }
      else if (/^[+-]?\d{1,3}(?:,\d{3})+\.\d+$/.test(s)) point++;
    }
    if (point > 0 && point >= strong) return false;
    if (strong > 0) return true;
    return weak > 0 && delim === ';';
  }

  function letterName(i) {
    var s = '';
    i++;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function uniqueNames(names) {
    var seen = {};
    return names.map(function (nm, i) {
      nm = String(nm == null ? '' : nm).replace(/\s+/g, ' ').trim().slice(0, 60) || letterName(i);
      var base = nm, k = 2;
      while (hasOwn.call(seen, nm.toLowerCase())) nm = base + ' (' + (k++) + ')';
      seen[nm.toLowerCase()] = 1;
      return nm;
    });
  }

  // Build typed columns from string rows.
  function buildColumns(names, rows, decComma, overrides) {
    var cols = [], ncol = names.length;
    for (var c = 0; c < ncol; c++) {
      var raw = new Array(rows.length);
      for (var r = 0; r < rows.length; r++) raw[r] = rows[r][c] == null ? '' : String(rows[r][c]);
      cols.push(makeColumn(names[c], raw, decComma, overrides && overrides[names[c]]));
    }
    return cols;
  }
  function makeColumn(name, raw, decComma, forced) {
    var n = raw.length, nonMissing = 0, numOk = 0, dateOk = 0, i, nums = new Array(n);
    var order = dateOrder(raw);
    for (i = 0; i < n; i++) {
      var s = raw[i];
      if (isMissingToken(s)) { nums[i] = NaN; continue; }
      nonMissing++;
      var v = parseNumber(s, decComma);
      nums[i] = v;
      if (v !== undefined) numOk++;
      else if (isFinite(parseDate(s, order))) dateOk++;
    }
    var auto;
    if (!nonMissing) auto = 'numeric';
    else if (mostly(numOk, nonMissing) && numOk > 0 && !(dateOk > numOk)) auto = 'numeric';
    else if (mostly(dateOk + numOk, nonMissing) && dateOk > 0 && isDateCol(raw, order)) auto = 'date';
    else auto = 'categorical';
    var type = forced && /^(numeric|categorical|date|ignore)$/.test(forced) ? forced : auto;
    var col = { name: name, raw: raw, type: type, auto: auto, n: n, missing: 0, bad: 0, nonMissing: nonMissing };
    if (type === 'numeric') {
      col.num = new Array(n);
      for (i = 0; i < n; i++) {
        var x = nums[i];
        if (x === undefined) { col.num[i] = NaN; col.bad++; } else col.num[i] = x;
        if (isNaN(col.num[i])) col.missing++;
      }
      col.dec = decimalsOf(raw);
    } else if (type === 'date') {
      col.ms = new Array(n);
      var onlyDate = true;
      for (i = 0; i < n; i++) {
        var t = isMissingToken(raw[i]) ? NaN : parseDate(raw[i], order);
        if (isNaN(t) && !isMissingToken(raw[i])) col.bad++;
        if (isNaN(t)) col.missing++;
        else if (t % 86400000 !== 0) onlyDate = false;
        col.ms[i] = t;
      }
      col.dateOnly = onlyDate;
      col.num = col.ms.map(function (t) { return isNaN(t) ? NaN : t / 86400000; });   // days since 1970
    } else if (type === 'categorical') {
      col.cat = new Array(n);
      for (i = 0; i < n; i++) {
        var cv = unquote(raw[i]);
        if (isCatMissing(cv)) { col.cat[i] = null; col.missing++; } else col.cat[i] = cv;
      }
    } else col.missing = n - nonMissing;
    return col;
  }
  // ≥ 90% readable, or a small column with a single stray cell ("n/k", "bad").
  function mostly(ok, tot) { return tot > 0 && (ok / tot >= 0.9 || (ok >= 4 && tot - ok <= 1)); }
  function isDateCol(raw, order) {
    var ok = 0, tot = 0;
    for (var i = 0; i < raw.length; i++) {
      if (isMissingToken(raw[i])) continue;
      tot++;
      if (isFinite(parseDate(raw[i], order))) ok++;
    }
    return mostly(ok, tot);
  }

  function detectHeader(rows) {
    if (rows.length < 2) return false;
    var first = rows[0], ncol = first.length, textCells = 0, numericBelow = 0, c, r;
    for (c = 0; c < ncol; c++) {
      var h = first[c] == null ? '' : String(first[c]);
      if (h.trim() !== '' && !looksNumericAny(h) && !isFinite(parseDate(h))) textCells++;
    }
    if (!textCells) return false;
    // a column whose first cell is text but whose body is numeric or dates → header
    for (c = 0; c < ncol; c++) {
      var hc = first[c] == null ? '' : String(first[c]);
      if (looksNumericAny(hc) || isMissingToken(hc)) continue;
      var nn = 0, tot = 0;
      for (r = 1; r < rows.length && r < 200; r++) {
        var v = rows[r][c];
        if (v == null || isMissingToken(v)) continue;
        tot++;
        if (looksNumericAny(v) || isFinite(parseDate(v))) nn++;
      }
      if (tot && nn / tot >= 0.8) numericBelow++;
    }
    if (numericBelow) return true;
    // all text: header if its labels don't recur in their columns
    var recur = 0;
    for (c = 0; c < ncol; c++) {
      var lab = String(first[c] == null ? '' : first[c]).trim().toLowerCase();
      for (r = 1; r < rows.length && r < 500; r++) if (String(rows[r][c] == null ? '' : rows[r][c]).trim().toLowerCase() === lab) { recur++; break; }
    }
    return recur === 0 && textCells === ncol;
  }

  function consistency(rows) {
    var counts = {}, best = 0, bestN = 0;
    rows.forEach(function (r) { var k = r.length; counts[k] = (counts[k] || 0) + 1; if (counts[k] > bestN || (counts[k] === bestN && k > best)) { best = k; bestN = counts[k]; } });
    return { cols: best, share: rows.length ? bestN / rows.length : 0 };
  }

  // Tokenize a free-form list of numbers / words.
  function listTokens(text) {
    var body = text.replace(/[\[\](){}]/g, function (ch) { return /[()]/.test(ch) ? ch : ' '; });
    var ws = body.split(/[\s;|\t]+/).filter(Boolean);
    var commaTok = ws.filter(function (t) { return t.indexOf(',') >= 0; });
    var decComma = commaTok.length > 0 && commaTok.every(function (t) { return /^[+-]?(?:[$€£¥]?\d+,\d+%?|\(\d+,\d+\))$/.test(t); }) &&
      !ws.some(function (t) { return /\d\.\d/.test(t); });
    var toks;
    if (decComma) toks = ws;
    else toks = body.split(/[\s,;|\t]+/).filter(Boolean);
    return { tokens: toks, decComma: decComma };
  }

  // Parse pasted text into a dataset.
  // opts: { readAs: 'auto'|'table'|'list', overrides: { colName: type }, names: [..] }
  E.parse = function (text, opts) {
    opts = opts || {};
    var src = String(text == null ? '' : text).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    while (lines.length && !lines[0].trim()) lines.shift();
    var ds = { cols: [], n: 0, mode: 'empty', delim: null, header: false, decComma: false, notes: [] };
    if (!lines.length) return ds;
    var readAs = opts.readAs || 'auto', body = lines.join('\n');
    var tbl = null;
    if (readAs !== 'list') tbl = detectTable(lines, body, readAs === 'table');
    if (tbl) {
      var rows = tbl.rows, header = tbl.header, names;
      if (header) { names = rows[0]; rows = rows.slice(1); }
      var ncol = 0;
      rows.forEach(function (r) { if (r.length > ncol) ncol = r.length; });
      if (header && names.length > ncol) ncol = names.length;
      names = (names || []).slice(0, ncol);
      while (names.length < ncol) names.push('');
      names = uniqueNames(names);
      // trailing empty columns (e.g. "a,b,") are dropped
      var cells = [];
      rows.forEach(function (r) { for (var i = 0; i < r.length; i++) cells.push(r[i]); });
      var dc = detectDecComma(cells, tbl.delim);
      ds.cols = buildColumns(names, rows, dc, opts.overrides);
      ds.cols = ds.cols.filter(function (c, i) { return c.nonMissing > 0 || (header && String((tbl.rows[0] || [])[i] || '').trim()); });
      ds.n = rows.length; ds.mode = 'table'; ds.delim = tbl.delim; ds.header = header; ds.decComma = dc;
      if (tbl.ragged) ds.notes.push(tbl.ragged + ' row' + (tbl.ragged === 1 ? ' has' : 's have') + ' a different number of cells');
      return ds;
    }
    // list of values
    var lt = listTokens(body), toks = lt.tokens, name = 'Values';
    if (!toks.length) return ds;
    var numCount = 0;
    toks.forEach(function (t) { if (looksNumeric(t) || (lt.decComma && parseNumber(t, true) !== undefined)) numCount++; });
    if (numCount >= 2 && !looksNumericAny(toks[0]) && !isMissingToken(toks[0]) && numCount === toks.length - 1 && toks.length >= 3) {
      name = toks[0].replace(/:$/, ''); toks = toks.slice(1);
    }
    var nonMiss = toks.filter(function (t) { return !isMissingToken(t); }).length;
    if (nonMiss && numCount / nonMiss < 0.5) {
      // words: split on line breaks / commas / semicolons, keep spaces inside values
      var hasStrongSep = /[\n,;\t]/.test(body);
      toks = (hasStrongSep ? body.split(/\s*[\n,;\t]+\s*/) : body.split(/\s+/)).map(function (t) { return t.trim(); }).filter(function (t) { return t !== ''; });
      name = 'Values';
    }
    var col = makeColumn(name, toks, lt.decComma, opts.overrides && opts.overrides[name]);
    ds.cols = [col]; ds.n = toks.length; ds.mode = 'list'; ds.decComma = lt.decComma;
    return ds;
  };
  function detectTable(lines, body, force) {
    if (isMarkdownTable(lines)) {
      var mrows = [mdCells(lines[0])];
      for (var i = 2; i < lines.length; i++) { if (!lines[i].trim()) continue; if (lines[i].indexOf('|') < 0) break; mrows.push(mdCells(lines[i])); }
      return { rows: mrows, header: true, delim: 'md' };
    }
    var cands = ['\t', ';', ',', '|'], best = null;
    if (lines.length >= 2 || force) {
      cands.forEach(function (d) {
        if (body.indexOf(d) < 0) return;
        var rows = splitDelimited(body, d).filter(function (r) { return !(r.length === 1 && r[0] === ''); });
        if (rows.length < (force ? 1 : 2)) return;
        var cs = consistency(rows);
        if (cs.cols < 2) return;
        var score = cs.share * 10 + (d === '\t' ? 0.3 : d === ';' ? 0.2 : d === ',' ? 0.1 : 0);
        if (!best || score > best.score) best = { rows: rows, delim: d, score: score, cs: cs };
      });
    }
    if (best && best.cs.share < 0.6 && !force) best = null;
    if (!best && lines.length >= 2) {
      // whitespace-aligned text table: needs a header row of names
      var wrows = lines.filter(function (l) { return l.trim(); }).map(function (l) { return l.trim().split(/\s{2,}|\t/).length > 1 ? l.trim().split(/\s{2,}|\t/) : l.trim().split(/\s+/); });
      var wc = consistency(wrows);
      if (wc.cols >= 2 && wc.share >= 0.8 && ((wrows[0].length === wc.cols && detectHeader(wrows)) || force)) best = { rows: wrows, delim: 'ws', cs: wc };
    }
    if (!best) return null;
    var rows2 = best.rows, header = detectHeader(rows2);
    // a headerless block: a table when there are ≥ 3 rows (x,y pairs…) or a column of text
    if (!header && !force) {
      var allNum = rows2.every(function (r) { return r.every(function (c) { return isMissingToken(c) || looksNumericAny(c); }); });
      if (allNum && rows2.length < 3) return null;
      if (best.delim === ',' && allNum && best.cs.share < 1) return null;
    }
    var ragged = 0;
    rows2.forEach(function (r) { if (r.length !== best.cs.cols) ragged++; });
    return { rows: rows2, header: header, delim: best.delim, ragged: ragged };
  }

  // Re-type one column (for the grid's type picker).
  E.retype = function (col, type, decComma) { return makeColumn(col.name, col.raw, decComma, type); };

  // ---- find data in a note --------------------------------------------------
  // Returns candidates sorted by distance from the cursor line (0-based).
  E.findData = function (doc, cursorLine) {
    var lines = String(doc || '').replace(/\r\n?/g, '\n').split('\n'), out = [], i = 0, L = lines.length;
    cursorLine = cursorLine || 0;
    function dist(a, b) { return cursorLine < a ? a - cursorLine : cursorLine > b ? cursorLine - b : 0; }
    var inFence = false, fenceStart = -1, fenceLang = '';
    for (i = 0; i < L; i++) {
      var ln = lines[i], fm = /^\s*(```|~~~)\s*([\w+-]*)/.exec(ln);
      if (fm) {
        if (!inFence) { inFence = true; fenceStart = i; fenceLang = fm[2].toLowerCase(); }
        else {
          inFence = false;
          var inner = lines.slice(fenceStart + 1, i).join('\n');
          if (/^(csv|tsv|data|txt|text|)$/.test(fenceLang) && inner.trim()) {
            var dsF = E.parse(inner);
            if (dsF.cols.length && dsF.n >= 2 && dsF.cols.some(function (c) { return c.type === 'numeric' || c.type === 'categorical'; }) &&
              (fenceLang || dsF.mode === 'table' || numericShare(dsF) > 0.8)) {
              out.push({ kind: fenceLang === 'tsv' ? 'tsv' : dsF.mode === 'table' ? 'csv' : 'list', from: fenceStart + 1, to: i - 1, text: inner, ds: dsF, dist: dist(fenceStart, i) });
            }
          }
        }
        continue;
      }
      if (inFence) continue;
      if (ln.indexOf('|') >= 0 && i + 1 < L && MD_SEP_RE.test(lines[i + 1]) && lines[i + 1].indexOf('-') >= 0) {
        var j = i + 2;
        while (j < L && lines[j].indexOf('|') >= 0 && lines[j].trim()) j++;
        var txt = lines.slice(i, j).join('\n'), dsM = E.parse(txt);
        if (dsM.cols.length) out.push({ kind: 'markdown', from: i, to: j - 1, text: txt, ds: dsM, dist: dist(i, j - 1) });
        i = j - 1;
        continue;
      }
    }
    // paragraphs of numbers / delimited rows outside tables and fences
    var used = out.map(function (c) { return [c.from - 1, c.to + 1]; });
    function isUsed(k) { return used.some(function (u) { return k >= u[0] && k <= u[1]; }); }
    inFence = false;
    for (i = 0; i < L; i++) {
      if (/^\s*(```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
      if (inFence || isUsed(i) || !lines[i].trim()) continue;
      var s = i;
      while (i + 1 < L && lines[i + 1].trim() && !isUsed(i + 1) && !/^\s*(```|~~~)/.test(lines[i + 1])) i++;
      var para = lines.slice(s, i + 1).join('\n');
      var stripped = para.replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '');
      var dsP = E.parse(stripped);
      if (!dsP.cols.length || dsP.n < 3) continue;
      if (dsP.mode === 'list' && dsP.cols[0].type === 'numeric' && dsP.cols[0].nonMissing >= 3) {
        var toks = listTokens(stripped).tokens.length;
        if (dsP.cols[0].nonMissing / Math.max(1, toks) >= 0.8) out.push({ kind: 'list', from: s, to: i, text: stripped, ds: dsP, dist: dist(s, i) });
      } else if (dsP.mode === 'table' && dsP.delim !== 'ws' && numericShare(dsP) > 0) {
        out.push({ kind: dsP.delim === '\t' ? 'tsv' : 'csv', from: s, to: i, text: para, ds: dsP, dist: dist(s, i) });
      }
    }
    out.sort(function (a, b) { return a.dist - b.dist || a.from - b.from; });
    return out;
  };
  function numericShare(ds) {
    var k = 0;
    ds.cols.forEach(function (c) { if (c.type === 'numeric') k++; });
    return ds.cols.length ? k / ds.cols.length : 0;
  }

  // =====================================================================
  // Formatting
  // =====================================================================
  function trimZeros(s) { return s.indexOf('e') >= 0 ? s : s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); }
  // Fixed decimals, ASCII minus, no grouping. Huge / tiny values in exponent form.
  function fmtFixed(x, dec) {
    if (x == null || isNaN(x)) return '';
    if (x === Infinity) return '∞';
    if (x === -Infinity) return '-∞';
    var ax = Math.abs(x);
    if (ax >= 1e15 || (ax > 0 && ax < Math.pow(10, -Math.max(dec, 0)) / 2 && ax < 1e-4)) return fmtSig(x, 4);
    var s = x.toFixed(Math.max(0, Math.min(12, dec)));
    if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
    return s;
  }
  // Significant digits (trailing zeros trimmed).
  function fmtSig(x, sig) {
    if (x == null || isNaN(x)) return '';
    if (x === Infinity) return '∞';
    if (x === -Infinity) return '-∞';
    if (x === 0) return '0';
    sig = sig || 4;
    var ax = Math.abs(x);
    if (ax >= 1e15 || ax < 1e-4) {
      var e = x.toExponential(Math.max(0, sig - 1)).split('e');
      return trimZeros(e[0]) + 'e' + (e[1][0] === '+' ? e[1].slice(1) : e[1]);
    }
    if (ax >= Math.pow(10, sig)) return String(Math.round(x));
    return trimZeros(x.toPrecision(sig));
  }
  function fmtP(p) {
    if (p == null || isNaN(p)) return '';
    if (p < 1e-16) return '< 1e-16';
    if (p < 0.001) return fmtSig(p, 2);
    if (p > 0.9995) return '1.000';
    return p.toPrecision(3).replace(/^0(?=\.)/, '0');
  }
  function fmtStat(x) {
    if (x == null || isNaN(x)) return '';
    if (!isFinite(x)) return x > 0 ? '∞' : '-∞';
    var ax = Math.abs(x);
    if (ax >= 1e6) return fmtSig(x, 4);
    return fmtFixed(x, ax >= 1000 ? 1 : ax >= 100 ? 2 : 3);
  }
  function fmtDf(df) {
    if (df == null || isNaN(df)) return '';
    return Math.abs(df - Math.round(df)) < 1e-9 ? String(Math.round(df)) : fmtFixed(df, 2);
  }
  function fmtPct(x, dec) { return x == null || isNaN(x) ? '' : fmtFixed(x * 100, dec == null ? 1 : dec) + '%'; }
  // Value in data units: dec = data decimals + 2 (but enough digits for small values).
  function fmtVal(x, dataDec) {
    if (x == null || isNaN(x)) return '';
    var d = Math.min(8, (dataDec || 0) + 2), ax = Math.abs(x);
    if (ax > 0 && ax < 1) { var need = Math.ceil(-Math.log10(ax)) + 2; if (need > d) d = Math.min(10, need); }
    if (ax >= 1e6) d = Math.min(d, 2);
    return fmtFixed(x, d);
  }
  function fmtDate(ms, withTime) {
    if (ms == null || isNaN(ms)) return '';
    var d = new Date(ms), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var s = d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    if (withTime) s += ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes());
    return s;
  }
  E.fmtFixed = fmtFixed; E.fmtSig = fmtSig; E.fmtP = fmtP; E.fmtStat = fmtStat; E.fmtDf = fmtDf; E.fmtPct = fmtPct; E.fmtVal = fmtVal; E.fmtDate = fmtDate;
  function fmtCi(ci, f) {
    if (!ci) return '';
    var lo = ci[0] === -Infinity ? '-∞' : f(ci[0]), hi = ci[1] === Infinity ? '∞' : f(ci[1]);
    return lo + ' to ' + hi;
  }
  E.fmtCi = fmtCi;

  // =====================================================================
  // Report builders (shared by the panel and the Markdown / TSV output)
  // =====================================================================
  var SUMMARY_ROWS = [
    ['n', 'n', 'Number of values'],
    ['missing', 'Missing', 'Empty or NA cells'],
    ['mean', 'Mean', 'Arithmetic mean'],
    ['median', 'Median', 'Middle value'],
    ['mode', 'Mode', 'Most frequent value (only when a value repeats)'],
    ['sd', 'SD', 'Sample standard deviation (n − 1)'],
    ['variance', 'Variance', 'Sample variance (n − 1)'],
    ['se', 'SE', 'Standard error of the mean, SD/√n'],
    ['ci', 'CI', 'Confidence interval of the mean (t)'],
    ['min', 'Min', ''],
    ['q1', 'Q1', 'First quartile'],
    ['q3', 'Q3', 'Third quartile'],
    ['max', 'Max', ''],
    ['range', 'Range', 'Max − min'],
    ['iqr', 'IQR', 'Q3 − Q1'],
    ['skew', 'Skewness', 'Adjusted Fisher–Pearson G1 (as Excel SKEW, SPSS)'],
    ['kurt', 'Kurtosis', 'Excess kurtosis G2 (as Excel KURT, SPSS); 0 for a normal distribution'],
    ['cv', 'CV', 'Coefficient of variation, SD/mean (only for data that can’t be negative)'],
    ['sum', 'Sum', ''],
  ];
  E.SUMMARY_ROWS = SUMMARY_ROWS;
  function summaryCell(d, key, dec, conf) {
    switch (key) {
      case 'n': return String(d.n);
      case 'missing': return String(d.missing);
      case 'mode':
        if (!d.n) return '';
        if (!d.modes || !d.modes.length) return '–';
        return d.modes.slice(0, 3).map(function (v) { return fmtFixed(v, dec); }).join(', ') + (d.modes.length > 3 ? ' …' : '') + ' (×' + d.modeCount + ')';
      case 'variance': return d.variance == null ? '' : fmtSig(d.variance, 5);
      case 'ci': return d.ciLo == null ? '' : fmtVal(d.ciLo, dec) + ' to ' + fmtVal(d.ciHi, dec);
      case 'skew': case 'kurt': return d[key] == null || isNaN(d[key]) ? '' : fmtFixed(d[key], 3);
      case 'cv': return d.cv == null || isNaN(d.cv) ? '' : fmtPct(d.cv, 1);
      case 'sum': return d.sum == null ? '' : fmtFixed(d.sum, dec);
      case 'min': case 'max': return d[key] == null ? '' : fmtFixed(d[key], dec);
      default: return d[key] == null || isNaN(d[key]) ? '' : fmtVal(d[key], dec);
    }
  }
  E.summaryCell = summaryCell;
  // Summary table for numeric columns: { head: [...], rows: [[label, v1, v2...]] }
  E.summaryTable = function (cols, opts) {
    opts = opts || {};
    var conf = opts.conf || 0.95, qtype = opts.qtype == null ? 7 : opts.qtype;
    var ds = cols.map(function (c) { return E.describe(c.num, { qtype: qtype, conf: conf }); });
    var keys = opts.keys || SUMMARY_ROWS.map(function (r) { return r[0]; });
    var rows = [];
    keys.forEach(function (k) {
      var def = SUMMARY_ROWS.filter(function (r) { return r[0] === k; })[0];
      if (!def) return;
      var label = k === 'ci' ? Math.round(conf * 100) + '% CI of mean' : def[1];
      rows.push([label].concat(ds.map(function (d, i) { return summaryCell(d, k, cols[i].dec || 0, conf); })));
    });
    return { head: [''].concat(cols.map(function (c) { return c.name; })), rows: rows, desc: ds, method: quantileMethod(qtype) };
  };

  function escCell(s) { return String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' '); }
  function strWidth(s) { return Array.from ? Array.from(s).length : s.length; }
  // Padded Markdown table. align: array of 'l'|'r'.
  E.mdTable = function (head, rows, align) {
    var all = [head].concat(rows).map(function (r) { return r.map(escCell); });
    var w = head.map(function (_, c) { var m = 3; all.forEach(function (r) { m = Math.max(m, strWidth(r[c] || '')); }); return m; });
    function pad(s, n, right) { var k = n - strWidth(s); var sp = new Array(Math.max(0, k) + 1).join(' '); return right ? sp + s : s + sp; }
    var lines = [];
    all.forEach(function (r, i) {
      lines.push('| ' + r.map(function (cell, c) { return pad(cell || '', w[c], align && align[c] === 'r' && i > 0); }).join(' | ') + ' |');
      if (i === 0) lines.push('|' + w.map(function (n, c) { return align && align[c] === 'r' ? ' ' + new Array(n + 1).join('-') + ':' : ' ' + new Array(n + 1).join('-') + ' '; }).join('|') + '|');
    });
    return lines.join('\n');
  };
  E.tsv = function (head, rows) {
    function clean(s) { return String(s == null ? '' : s).replace(/[\t\n]/g, ' ').replace(/∞/g, 'Inf'); }
    return [head].concat(rows).map(function (r) { return r.map(clean).join('\t'); }).join('\n');
  };
  var BARS = '▁▂▃▄▅▆▇█';
  E.sparkline = function (counts) {
    var max = 0;
    counts.forEach(function (c) { if (c > max) max = c; });
    return counts.map(function (c) { return !c ? ' ' : BARS[Math.max(0, Math.min(7, Math.ceil(c / max * 8) - 1))]; }).join('');
  };

  // =====================================================================
  // Analysis reports: readouts, tables, assumption checks and a one-line
  // plain-English interpretation, rendered by the panel and as Markdown/TSV.
  // =====================================================================
  function pTxt(p) { var s = fmtP(p); return s.charAt(0) === '<' ? 'p ' + s : 'p = ' + s; }
  function altWord(alt, sigf) {
    if (alt === 'greater') return sigf ? 'significantly greater than' : 'not significantly greater than';
    if (alt === 'less') return sigf ? 'significantly less than' : 'not significantly less than';
    return sigf ? 'significantly different from' : 'not significantly different from';
  }
  function pLabel(alt) { return alt === 'greater' || alt === 'less' ? 'p (one-sided)' : 'p (two-sided)'; }
  function confLabel(conf) { return Math.round(conf * 100) + '% CI'; }
  // Normality check for one sample, as an assumption row.
  function normalityCheck(name, values, alpha) {
    var x = finite(values), n = x.length;
    if (n >= 30) {
      var sw0 = n <= 5000 ? E.shapiroWilk(x) : null;
      return { ok: true, text: name + ': n = ' + n + ' ≥ 30, so the test is robust to non-normality' + (sw0 && !sw0.error && sw0.p < alpha ? ' (Shapiro–Wilk ' + pTxt(sw0.p) + ')' : '') };
    }
    var sw = E.shapiroWilk(x);
    if (sw.error) return { ok: null, text: name + ': normality not checked (' + sw.error.toLowerCase() + ')' };
    if (sw.p >= alpha) return { ok: true, text: name + ': no evidence against normality (Shapiro–Wilk W = ' + fmtFixed(sw.w, 3) + ', ' + pTxt(sw.p) + ')' };
    return { ok: false, text: name + ': looks non-normal (Shapiro–Wilk W = ' + fmtFixed(sw.w, 3) + ', ' + pTxt(sw.p) + ') with only n = ' + n + '; treat the p-value with caution or use a rank-based test' };
  }
  E.normalityCheck = normalityCheck;
  function indep(text) { return { ok: null, text: text || 'Observations are independent of each other (a design question, not checked)' }; }
  function dfTxt(df) { return fmtDf(df); }

  var R = {};
  R.oneSample = function (r, o) {
    var name = o.name, a = o.alpha, sg = r.p < a, dec = o.dec || 0;
    return {
      title: 'One-sample t-test', subtitle: name + ' vs μ₀ = ' + fmtSig(r.mu0, 6),
      readouts: [
        { k: 't', v: fmtStat(r.t) }, { k: 'df', v: dfTxt(r.df) }, { k: pLabel(r.alt), v: fmtP(r.p), hot: sg },
        { k: 'Mean', v: fmtVal(r.mean, dec) }, { k: confLabel(r.conf) + ' of mean', v: fmtCi(r.ci, function (v) { return fmtVal(v, dec); }) },
        { k: 'Cohen’s d', v: fmtFixed(r.d, 2), sub: dLabel(r.d) },
      ],
      tables: [{ head: ['', 'n', 'Mean', 'SD', 'SE'], rows: [[name, String(r.n), fmtVal(r.mean, dec), fmtVal(r.sd, dec), fmtVal(r.se, dec)]], align: ['l', 'r', 'r', 'r', 'r'] }],
      checks: [normalityCheck(name, o.values, a), indep()],
      sentence: 'The mean of ' + name + ' (' + fmtVal(r.mean, dec) + ') is ' + altWord(r.alt, sg) + ' ' + fmtSig(r.mu0, 6) +
        ' at α = ' + a + ' (t(' + dfTxt(r.df) + ') = ' + fmtStat(r.t) + ', ' + pTxt(r.p) + '); effect size d = ' + fmtFixed(r.d, 2) + ' (' + dLabel(r.d) + ').',
    };
  };
  R.twoSample = function (r, o) {
    var A = o.nameA, B = o.nameB, a = o.alpha, sg = r.p < a, dec = o.dec || 0, checks = [normalityCheck(A, o.valuesA, a), normalityCheck(B, o.valuesB, a)];
    if (r.equalVar) {
      var lv = E.anova([o.valuesA, o.valuesB]).levene;
      if (lv) checks.push(lv.p >= a ? { ok: true, text: 'Equal variances: no evidence against (Brown–Forsythe ' + pTxt(lv.p) + ')' }
        : { ok: false, text: 'Variances differ (Brown–Forsythe ' + pTxt(lv.p) + '); switch off “equal variances” to use Welch’s test' });
    } else checks.push({ ok: true, text: 'Unequal variances are allowed (Welch’s correction; SDs ' + fmtVal(r.sd1, dec) + ' and ' + fmtVal(r.sd2, dec) + ')' });
    checks.push(indep('The two groups are independent samples (not checked)'));
    var lead;
    if (r.alt === 'two-sided') lead = sg ? A + ' (mean ' + fmtVal(r.mean1, dec) + ') and ' + B + ' (mean ' + fmtVal(r.mean2, dec) + ') differ significantly'
      : 'No significant difference between ' + A + ' (mean ' + fmtVal(r.mean1, dec) + ') and ' + B + ' (mean ' + fmtVal(r.mean2, dec) + ')';
    else lead = A + ' (mean ' + fmtVal(r.mean1, dec) + ') is ' + altWord(r.alt, sg) + ' ' + B + ' (mean ' + fmtVal(r.mean2, dec) + ')';
    return {
      title: r.equalVar ? 'Two-sample t-test (pooled variance)' : 'Welch two-sample t-test', subtitle: A + ' vs ' + B,
      readouts: [
        { k: 't', v: fmtStat(r.t) }, { k: 'df', v: dfTxt(r.df) }, { k: pLabel(r.alt), v: fmtP(r.p), hot: sg },
        { k: 'Mean difference', v: fmtVal(r.diff, dec), sub: A + ' − ' + B }, { k: confLabel(r.conf) + ' of difference', v: fmtCi(r.ci, function (v) { return fmtVal(v, dec); }) },
        { k: 'Cohen’s d', v: fmtFixed(r.d, 2), sub: dLabel(r.d) + ' · Hedges’ g ' + fmtFixed(r.g, 2) },
      ],
      tables: [{ head: ['Group', 'n', 'Mean', 'SD'], rows: [[A, String(r.n1), fmtVal(r.mean1, dec), fmtVal(r.sd1, dec)], [B, String(r.n2), fmtVal(r.mean2, dec), fmtVal(r.sd2, dec)]], align: ['l', 'r', 'r', 'r'] }],
      checks: checks,
      sentence: lead + ' at α = ' + a + ' (t(' + dfTxt(r.df) + ') = ' + fmtStat(r.t) + ', ' + pTxt(r.p) + '); d = ' + fmtFixed(r.d, 2) + ' (' + dLabel(r.d) + ').',
    };
  };
  R.paired = function (r, o) {
    var A = o.nameA, B = o.nameB, a = o.alpha, sg = r.p < a, dec = o.dec || 0, md = r.meanDiff;
    var dir = md > 0 ? 'higher' : md < 0 ? 'lower' : 'different';
    var lead = r.alt === 'two-sided'
      ? 'On average ' + A + ' is ' + fmtVal(Math.abs(md), dec) + ' ' + dir + ' than ' + B + '; the difference is ' + (sg ? 'significant' : 'not significant')
      : 'The mean difference ' + A + ' − ' + B + ' (' + fmtVal(md, dec) + ') is ' + altWord(r.alt, sg) + ' 0';
    var checks = [normalityCheck('Differences', r.diffs, a), indep('Pairs are independent of each other (not checked)')];
    if (o.dropped) checks.unshift({ ok: null, text: o.dropped + ' incomplete pair' + (o.dropped === 1 ? '' : 's') + ' left out' });
    return {
      title: 'Paired t-test', subtitle: A + ' − ' + B,
      readouts: [
        { k: 't', v: fmtStat(r.t) }, { k: 'df', v: dfTxt(r.df) }, { k: pLabel(r.alt), v: fmtP(r.p), hot: sg },
        { k: 'Mean difference', v: fmtVal(md, dec) }, { k: confLabel(r.conf) + ' of difference', v: fmtCi(r.ci, function (v) { return fmtVal(v, dec); }) },
        { k: 'Cohen’s dz', v: fmtFixed(r.d, 2), sub: dLabel(r.d) },
      ],
      tables: [{ head: ['', 'n', 'Mean', 'SD'], rows: [
        [A, String(r.n), fmtVal(r.mean1, dec), fmtVal(sd(pairs(o.valuesA, o.valuesB)[0]), dec)],
        [B, String(r.n), fmtVal(r.mean2, dec), fmtVal(sd(pairs(o.valuesA, o.valuesB)[1]), dec)],
        ['Difference', String(r.n), fmtVal(md, dec), fmtVal(r.sdDiff, dec)]], align: ['l', 'r', 'r', 'r'] }],
      checks: checks,
      sentence: lead + ' at α = ' + a + ' (t(' + dfTxt(r.df) + ') = ' + fmtStat(r.t) + ', ' + pTxt(r.p) + '); dz = ' + fmtFixed(r.d, 2) + ' (' + dLabel(r.d) + ').',
    };
  };
  R.anova = function (r, o) {
    var a = o.alpha, sg = r.p < a, dec = o.dec || 0, checks = [];
    var bad = [], small = [];
    r.names.forEach(function (nm, i) {
      var c = normalityCheck(nm, o.groups[i], a);
      if (c.ok === false) bad.push(nm);
      if (o.groups[i].length < 3) small.push(nm);
    });
    checks.push(bad.length ? { ok: false, text: 'Looks non-normal within ' + bad.join(', ') + ' (Shapiro–Wilk p < ' + a + ', n < 30); ANOVA is fairly robust with similar group sizes' }
      : { ok: small.length ? null : true, text: small.length ? 'Too few values to check normality in ' + small.join(', ') : 'Normality within groups: no evidence against (Shapiro–Wilk, or n ≥ 30)' });
    if (r.levene) {
      var lvOk = r.levene.p >= a;
      checks.push({ ok: lvOk, text: (lvOk ? 'Equal variances: no evidence against' : 'Variances differ between groups') + ' (Brown–Forsythe F(' + r.levene.df1 + ', ' + r.levene.df2 + ') = ' + fmtStat(r.levene.F) + ', ' + pTxt(r.levene.p) + ')' +
        (!lvOk && r.welch ? '; Welch’s F below doesn’t assume equal variances' : '') });
    }
    checks.push(indep());
    var readouts = [
      { k: 'F', v: fmtStat(r.F) }, { k: 'df', v: r.dfb + ', ' + r.dfw }, { k: 'p', v: fmtP(r.p), hot: sg },
      { k: 'η²', v: fmtFixed(r.eta2, 3), sub: etaLabel(r.eta2) }, { k: 'ω²', v: fmtFixed(r.omega2, 3) },
    ];
    if (r.welch) readouts.push({ k: 'Welch’s F', v: fmtStat(r.welch.F), sub: 'df ' + r.welch.df1 + ', ' + fmtDf(r.welch.df2) + ' · ' + pTxt(r.welch.p) });
    var what = o.what || 'values';
    return {
      title: 'One-way ANOVA', subtitle: o.subtitle || r.k + ' groups',
      readouts: readouts,
      tables: [
        { title: 'ANOVA table', head: ['Source', 'SS', 'df', 'MS', 'F', 'p'], align: ['l', 'r', 'r', 'r', 'r', 'r'], rows: [
          ['Between groups', fmtSig(r.ssb, 5), String(r.dfb), fmtSig(r.msb, 5), fmtStat(r.F), fmtP(r.p)],
          ['Within groups', fmtSig(r.ssw, 5), String(r.dfw), fmtSig(r.msw, 5), '', ''],
          ['Total', fmtSig(r.sst, 5), String(r.dfb + r.dfw), '', '', '']] },
        { title: 'Groups', head: ['Group', 'n', 'Mean', 'SD'], align: ['l', 'r', 'r', 'r'], rows: r.names.map(function (nm, i) {
          var st0 = r.stats[i];
          return [nm, String(st0.n), fmtVal(st0.mean, dec), st0.n > 1 ? fmtVal(st0.sd, dec) : ''];
        }) },
      ],
      checks: checks,
      sentence: sg ? 'Mean ' + what + ' differs significantly between the ' + r.k + ' groups at α = ' + a + ' (F(' + r.dfb + ', ' + r.dfw + ') = ' + fmtStat(r.F) + ', ' + pTxt(r.p) +
        '); the grouping explains ' + fmtPct(r.eta2, 0) + ' of the variance (η², ' + etaLabel(r.eta2) + '). Compare pairs of groups to see which differ.'
        : 'No significant difference in mean ' + what + ' between the ' + r.k + ' groups at α = ' + a + ' (F(' + r.dfb + ', ' + r.dfw + ') = ' + fmtStat(r.F) + ', ' + pTxt(r.p) + ').',
    };
  };
  R.chiSquare = function (r, o) {
    var a = o.alpha, sg = r.p < a, rv = o.rowVar || 'Rows', cv = o.colVar || 'Columns';
    var head = [rv + ' \\ ' + cv].concat(r.cols, ['Total']), rows = [];
    r.observed.forEach(function (row, i) {
      rows.push([r.rows[i]].concat(row.map(function (v, j) { return v + ' (' + fmtFixed(r.expected[i][j], 1) + ')'; }), [String(r.rowTotals[i])]));
    });
    rows.push(['Total'].concat(r.colTotals.map(String), [String(r.N)]));
    var lowShare = r.lowCells / r.cells, okE = r.minExpected >= 1 && lowShare <= 0.2;
    var checks = [okE ? { ok: true, text: r.lowCells ? r.lowCells + ' of ' + r.cells + ' cells have expected counts below 5 (≤ 20% is acceptable)' : 'All expected counts are at least 5 (smallest ' + fmtFixed(r.minExpected, 1) + ')' }
      : { ok: false, text: r.lowCells + ' of ' + r.cells + ' cells (' + fmtPct(lowShare, 0) + ') have expected counts below 5' + (r.minExpected < 1 ? ', some below 1' : '') + '; ' +
        (r.fisher ? 'use Fisher’s exact p' : 'merge sparse categories or collect more data') }];
    checks.push(indep('Each observation is counted once, in one cell (not checked)'));
    var readouts = [
      { k: 'χ²', v: fmtStat(r.chi2) }, { k: 'df', v: String(r.df) }, { k: 'p', v: fmtP(r.p), hot: sg },
      { k: 'Cramér’s V', v: fmtFixed(r.cramersV, 3), sub: vLabel(r.cramersV, r.dfStar) }, { k: 'N', v: String(r.N) },
    ];
    if (r.fisher) {
      readouts.push({ k: 'Fisher’s exact p', v: fmtP(r.fisher.p), hot: r.fisher.p < a });
      readouts.push({ k: 'Yates χ²', v: fmtStat(r.yates.chi2), sub: pTxt(r.yates.p) });
    }
    (r.notes || []).forEach(function (n) { checks.unshift({ ok: null, text: n }); });
    var useP = r.fisher && !okE ? r.fisher.p : r.p, sg2 = useP < a;
    var stat = r.fisher && !okE ? 'Fisher’s exact ' + pTxt(r.fisher.p) : 'χ²(' + r.df + ') = ' + fmtStat(r.chi2) + ', ' + pTxt(r.p);
    return {
      title: 'Chi-square test of independence', subtitle: rv + ' × ' + cv,
      readouts: readouts,
      tables: [{ title: 'Observed (expected) counts', head: head, rows: rows, align: head.map(function (_, i) { return i ? 'r' : 'l'; }) }],
      checks: checks,
      sentence: sg2 ? rv + ' and ' + cv + ' are associated at α = ' + a + ' (' + stat + '); Cramér’s V = ' + fmtFixed(r.cramersV, 2) + ' (' + vLabel(r.cramersV, r.dfStar) + ').'
        : 'No evidence of an association between ' + rv + ' and ' + cv + ' at α = ' + a + ' (' + stat + ').',
      sig: sg2,
    };
  };
  R.correlation = function (r, o) {
    var a = o.alpha, sg = r.p < a, X = o.nameX, Y = o.nameY, sp = r.method === 'spearman', sym = sp ? 'ρ' : 'r';
    var dir = r.r > 0 ? 'positive' : 'negative';
    var checks = sp ? [{ ok: null, text: 'Measures a monotonic (not necessarily linear) relationship; no normality needed' },
      { ok: null, text: 'p-value from the t approximation (accurate for n ≥ 10)' }]
      : [{ ok: null, text: 'Measures a linear relationship; check the scatter plot for curves and outliers' },
        normalityCheck(X, o.valuesX, a), normalityCheck(Y, o.valuesY, a)];
    if (o.dropped) checks.unshift({ ok: null, text: o.dropped + ' incomplete pair' + (o.dropped === 1 ? '' : 's') + ' left out' });
    var readouts = [{ k: sym, v: fmtFixed(r.r, 3), sub: rLabel(r.r) }, { k: 'p', v: fmtP(r.p), hot: sg }, { k: 'n', v: String(r.n) }];
    if (!sp && r.ci) readouts.push({ k: confLabel(o.conf || 0.95), v: fmtCi(r.ci, function (v) { return fmtFixed(v, 3); }) });
    if (!sp) readouts.push({ k: 'r²', v: fmtFixed(r.r * r.r, 3) });
    readouts.push({ k: 't', v: fmtStat(r.t), sub: 'df ' + r.df });
    return {
      title: sp ? 'Spearman rank correlation' : 'Pearson correlation', subtitle: X + ' and ' + Y,
      readouts: readouts, tables: [], checks: checks,
      sentence: sg ? X + ' and ' + Y + ' have a ' + rLabel(r.r) + ' ' + dir + ' ' + (sp ? 'rank ' : '') + 'correlation (' + sym + ' = ' + fmtFixed(r.r, 2) + ', ' + pTxt(r.p) + ', n = ' + r.n + ').'
        : 'No significant ' + (sp ? 'rank ' : '') + 'correlation between ' + X + ' and ' + Y + ' at α = ' + a + ' (' + sym + ' = ' + fmtFixed(r.r, 2) + ', ' + pTxt(r.p) + ', n = ' + r.n + ').',
    };
  };
  R.corrMatrix = function (m, names, o) {
    var sym = o.method === 'spearman' ? 'ρ' : 'r';
    function stars(p) { return p < 0.001 ? '***' : p < 0.01 ? '**' : p < 0.05 ? '*' : ''; }
    var rows = names.map(function (nm, i) {
      return [nm].concat(names.map(function (_, j) {
        if (j === i) return '1';
        if (j > i) return '';
        var c = m[i][j];
        return c.error ? '–' : fmtFixed(c.r, 2) + stars(c.p);
      }));
    });
    return {
      title: (o.method === 'spearman' ? 'Spearman' : 'Pearson') + ' correlation matrix', subtitle: names.length + ' numeric columns',
      readouts: [], checks: [{ ok: null, text: 'Pairwise complete observations; * p < 0.05, ** p < 0.01, *** p < 0.001 (not adjusted for multiple comparisons)' }],
      tables: [{ head: [sym].concat(names), rows: rows, align: [''].concat(names.map(function () { return 'r'; })).map(function (x, i) { return i ? 'r' : 'l'; }) }],
      sentence: '',
    };
  };
  R.regression = function (f, o) {
    var a = o.alpha, sg = f.pB1 < a, X = o.nameX, Y = o.nameY, decY = o.decY || 0;
    var unit = o.xDate ? 'Each day' : 'Each 1-unit increase in ' + X;
    var q = E.boxStats(f.resid, 7);
    var checks = [{ ok: null, text: 'Linearity: the residual plot should show no curve' }];
    var sw = E.shapiroWilk(f.resid);
    if (sw.error) checks.push({ ok: null, text: 'Residual normality not checked (' + sw.error.toLowerCase() + ')' });
    else checks.push(sw.p >= a || f.n >= 30 ? { ok: true, text: 'Residuals: ' + (sw.p >= a ? 'no evidence against normality' : 'n ≥ 30, inference is robust') + ' (Shapiro–Wilk ' + pTxt(sw.p) + ')' }
      : { ok: false, text: 'Residuals look non-normal (Shapiro–Wilk ' + pTxt(sw.p) + ', n = ' + f.n + '); p-values and intervals are approximate' });
    if (f.bp) checks.push(f.bp.p >= a ? { ok: true, text: 'Constant spread: no evidence against (Breusch–Pagan ' + pTxt(f.bp.p) + ')' }
      : { ok: false, text: 'Residual spread changes with ' + X + ' (Breusch–Pagan ' + pTxt(f.bp.p) + '); standard errors may be off' });
    checks.push(indep());
    if (o.dropped) checks.unshift({ ok: null, text: o.dropped + ' incomplete pair' + (o.dropped === 1 ? '' : 's') + ' left out' });
    var b1s = fmtSig(f.b1, 4), ci = fmtCi(f.ciB1, function (v) { return fmtSig(v, 4); });
    return {
      title: 'Simple linear regression', subtitle: Y + ' = b₀ + b₁ · ' + X,
      readouts: [
        { k: 'Slope b₁', v: fmtSig(f.b1, 5) }, { k: 'Intercept b₀', v: fmtSig(f.b0, 5) }, { k: 'r²', v: fmtFixed(f.r2, 3), sub: 'adjusted ' + fmtFixed(f.adjR2, 3) },
        { k: 'p (slope)', v: fmtP(f.pB1), hot: sg }, { k: 'Residual SE', v: fmtVal(f.s, decY) }, { k: 'n', v: String(f.n) },
      ],
      tables: [
        { title: 'Coefficients', head: ['Term', 'Estimate', 'SE', 't', 'p', confLabel(f.conf)], align: ['l', 'r', 'r', 'r', 'r', 'r'], rows: [
          ['Intercept', fmtSig(f.b0, 5), fmtSig(f.seB0, 4), fmtStat(f.tB0), fmtP(f.pB0), fmtCi(f.ciB0, function (v) { return fmtSig(v, 4); })],
          [X, fmtSig(f.b1, 5), fmtSig(f.seB1, 4), fmtStat(f.tB1), fmtP(f.pB1), ci]] },
        { title: 'Fit', head: ['r²', 'Adj. r²', 'F', 'df', 'p', 'Residual SE'], align: ['r', 'r', 'r', 'r', 'r', 'r'], rows: [
          [fmtFixed(f.r2, 4), fmtFixed(f.adjR2, 4), fmtStat(f.F), '1, ' + f.df, fmtP(f.pF), fmtVal(f.s, decY)]] },
        { title: 'Residuals', head: ['Min', 'Q1', 'Median', 'Q3', 'Max'], align: ['r', 'r', 'r', 'r', 'r'], rows: [
          [fmtVal(q.min, decY), fmtVal(q.q1, decY), fmtVal(q.median, decY), fmtVal(q.q3, decY), fmtVal(q.max, decY)]] },
      ],
      checks: checks,
      sentence: sg ? unit + ' goes with ' + (f.b1 >= 0 ? 'an increase' : 'a decrease') + ' of ' + fmtSig(Math.abs(f.b1), 4) + ' in ' + Y + ' (' + confLabel(f.conf) + ' ' + ci + ', ' + pTxt(f.pB1) + '); ' +
        X + ' explains ' + fmtPct(f.r2, 0) + ' of the variance in ' + Y + '.'
        : 'No significant linear relationship between ' + X + ' and ' + Y + ' at α = ' + a + ' (slope ' + b1s + ', ' + pTxt(f.pB1) + ', r² = ' + fmtFixed(f.r2, 3) + ').',
    };
  };
  R.normality = function (sw, dp, d, o) {
    var a = o.alpha, name = o.name, readouts = [], checks = [], sentence;
    if (!sw.error) { readouts.push({ k: 'Shapiro–Wilk W', v: fmtFixed(sw.w, 4) }); readouts.push({ k: 'p (Shapiro–Wilk)', v: fmtP(sw.p), hot: sw.p < a }); }
    if (dp && !dp.error) { readouts.push({ k: 'D’Agostino K²', v: fmtStat(dp.k2) }); readouts.push({ k: 'p (K²)', v: fmtP(dp.p), hot: dp.p < a }); }
    if (d.skew != null) readouts.push({ k: 'Skewness', v: fmtFixed(d.skew, 3), sub: d.seSkew ? 'SE ' + fmtFixed(d.seSkew, 3) : '' });
    if (d.kurt != null) readouts.push({ k: 'Excess kurtosis', v: fmtFixed(d.kurt, 3), sub: d.seKurt ? 'SE ' + fmtFixed(d.seKurt, 3) : '' });
    readouts.push({ k: 'n', v: String(d.n) });
    if (sw.note) checks.push({ ok: false, text: 'Shapiro–Wilk: ' + sw.note });
    if (dp && dp.note) checks.push({ ok: null, text: 'D’Agostino–Pearson: ' + dp.note });
    if (dp && dp.error && !sw.error) checks.push({ ok: null, text: 'D’Agostino–Pearson needs n ≥ 8' });
    checks.push({ ok: null, text: 'A non-significant result doesn’t prove normality: small samples have little power, and very large samples flag trivial departures. Look at the Q–Q plot too.' });
    var main = !sw.error ? { p: sw.p, txt: 'Shapiro–Wilk W = ' + fmtFixed(sw.w, 3) + ', ' + pTxt(sw.p) } : dp && !dp.error ? { p: dp.p, txt: 'D’Agostino K² = ' + fmtStat(dp.k2) + ', ' + pTxt(dp.p) } : null;
    if (!main) sentence = 'Not enough distinct values to test normality.';
    else if (main.p < a) {
      var shape = d.skew > 0.5 ? ', with a right (positive) skew' : d.skew < -0.5 ? ', with a left (negative) skew' : d.kurt > 1 ? ', with heavy tails' : d.kurt < -1 ? ', with light tails' : '';
      sentence = name + ' departs significantly from a normal distribution at α = ' + a + ' (' + main.txt + ')' + shape + '.';
    } else sentence = name + ' is consistent with a normal distribution (' + main.txt + ').';
    return { title: 'Normality check', subtitle: name, readouts: readouts, tables: [], checks: checks, sentence: sentence };
  };
  E.reports = R;

  // A report as Markdown (for the note) and as TSV (for spreadsheets).
  E.reportMarkdown = function (rep) {
    var out = ['**' + rep.title + '**' + (rep.subtitle ? ' · ' + rep.subtitle : '')];
    if (rep.readouts && rep.readouts.length) {
      out.push('');
      out.push(E.mdTable(['Measure', 'Value'], rep.readouts.map(function (r) { return [r.k, r.v + (r.sub ? ' (' + r.sub + ')' : '')]; }), ['l', 'r']));
    }
    (rep.tables || []).forEach(function (t) {
      out.push('');
      if (t.title) { out.push('*' + t.title + '*'); out.push(''); }
      out.push(E.mdTable(t.head, t.rows, t.align));
    });
    if (rep.sentence) { out.push(''); out.push('> ' + rep.sentence); }
    if (rep.checks && rep.checks.length) {
      out.push('');
      rep.checks.forEach(function (c) { out.push('- ' + (c.ok === true ? '✓ ' : c.ok === false ? '⚠ ' : '· ') + c.text); });
    }
    return out.join('\n');
  };
  E.reportTsv = function (rep) {
    var blocks = [];
    blocks.push(rep.title + (rep.subtitle ? '\t' + rep.subtitle : ''));
    if (rep.readouts && rep.readouts.length) blocks.push(E.tsv(['Measure', 'Value'], rep.readouts.map(function (r) { return [r.k, r.v]; })));
    (rep.tables || []).forEach(function (t) { blocks.push((t.title ? t.title + '\n' : '') + E.tsv(t.head, t.rows)); });
    if (rep.sentence) blocks.push(rep.sentence);
    return blocks.join('\n\n');
  };

  E.version = 1;
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  if (root) root.__StatsLabEngine = E;
})(typeof window !== 'undefined' ? window : null);
