/* Night Sky — an offline sky chart: what's overhead tonight, for any place and time.
 *
 * A round all-sky chart (alt-az, stereographic, zenith in the middle, north up and
 * east on the LEFT, as when you hold a chart over your head) with bright stars,
 * constellation figures, the Sun, the Moon (with its phase), the planets Mercury to
 * Neptune and a few bright deep-sky objects. A time slider, ±1 h / ±1 day steps and
 * play; pan / zoom; "point your phone" (DeviceOrientation); tap anything for details;
 * a Tonight list (twilight, moon, planets, the darkest window); night (red) mode.
 *
 * Everything is computed on this device — no network at all (geolocation only when
 * asked). Accuracy targets (checked in nightsky.test.js and against high-precision
 * ephemerides while building): Sun ~0.01°, Moon ~0.05°, planets a few arcminutes
 * (well under a degree) for 1800–2100, rise / set within ~1–2 minutes.
 *
 * Sources (all public-domain or permissive; every formula is re-implemented here):
 *  - Planets: E. M. Standish, "Keplerian Elements for Approximate Positions of the
 *    Major Planets" (JPL Solar System Dynamics) — Table 1 (1800–2050) and Tables 2a/2b
 *    (3000 BC–3000 AD) for other years. US-government work, public domain.
 *  - Sun, Moon, precession, sidereal time, alt-az, rise / set altitudes, planetary
 *    magnitudes: the standard published algorithms (IAU 1976 precession, IAU 1982
 *    GMST, the low-precision solar theory and the main ELP terms as tabulated by
 *    J. Meeus, "Astronomical Algorithms"); ΔT from the Espenak & Meeus polynomials
 *    (NASA, public domain).
 *  - Stars: the Yale Bright Star Catalogue, 5th revised ed. (Hoffleit & Warren 1991,
 *    NASA ADC / CDS V/50, public domain) — see nightsky-data.js.
 *  - Constellation boundaries: N. G. Roman (1987), PASP 99, 695 (CDS VI/42) — see
 *    nightsky-data.js for the table's provenance and its MIT notice.
 *  - Constellation figures, star / object descriptions and the city list are written
 *    for this widget.
 *
 * Location: Cade.store 'cade-nightsky' (device-only prefs incl. the place); when none
 * is saved yet it starts from the place the Weather / Sun & Moon widgets share
 * (Cade.store 'cade-geo-location', read-only here).
 *
 * The Model below is DOM-free and unit-tested by nightsky.test.js (node). The star
 * data (nightsky-data.js) is loaded on first open. */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var PI = Math.PI, RAD = PI / 180, DEG = 180 / PI;
    var sin = Math.sin, cos = Math.cos, asin = Math.asin, acos = Math.acos, atan2 = Math.atan2,
      sqrt = Math.sqrt, abs = Math.abs, floor = Math.floor, round = Math.round, tan = Math.tan;
    var DAY = 864e5, HOUR = 36e5, MIN = 6e4;
    var J1970 = 2440587.5, J2000 = 2451545.0;
    var AU_KM = 149597870.7, EARTH_R = 6378.14, LT_DAYS_PER_AU = 0.0057755183, KM_PER_LY = 9.4607e12;
    var SYNODIC = 29.530588853;

    function n360(x) { x %= 360; return x < 0 ? x + 360 : x; }
    function n180(x) { x = n360(x); return x > 180 ? x - 360 : x; }
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function p2(n) { return (n < 10 ? '0' : '') + n; }

    // ---- vectors / matrices (row-major 3×3 as flat arrays) -------------------------------------
    function vec(raDeg, decDeg) {
      var a = raDeg * RAD, d = decDeg * RAD, cd = cos(d);
      return [cd * cos(a), cd * sin(a), sin(d)];
    }
    function len(v) { return sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
    function unit(v) { var l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function sph(v) {
      var r = len(v);
      return { ra: n360(atan2(v[1], v[0]) * DEG), dec: asin(clamp(v[2] / (r || 1), -1, 1)) * DEG, r: r };
    }
    function mulMV(m, v) {
      return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    }
    function mulMM(a, b) {
      var o = new Array(9);
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
      return o;
    }
    function transpose(m) { return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; }
    // Angle between two directions, degrees.
    function sep(a, b) {
      var c = cross(a, b);
      return atan2(len(c), dot(a, b)) * DEG;
    }
    function sepRaDec(ra1, de1, ra2, de2) { return sep(vec(ra1, de1), vec(ra2, de2)); }

    // ---- time ----------------------------------------------------------------------------------
    function jdUT(ms) { return ms / DAY + J1970; }
    function msOfJd(jd) { return (jd - J1970) * DAY; }
    function yearOf(ms) { return 1970 + ms / (365.2425 * DAY); }
    // TT − UT in seconds (Espenak & Meeus polynomials, NASA eclipse pages).
    function deltaT(y) {
      var t, u;
      if (y >= 2005 && y < 2050) { t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
      if (y >= 1986 && y < 2005) {
        t = y - 2000;
        return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * t * t * t * t + 0.00002373599 * t * t * t * t * t;
      }
      if (y >= 2050 && y < 2150) { u = (y - 1820) / 100; return -20 + 32 * u * u - 0.5628 * (2150 - y); }
      if (y >= 1961 && y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
      if (y >= 1941 && y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
      if (y >= 1920 && y < 1941) { t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
      u = (y - 1820) / 100;
      return -20 + 32 * u * u;
    }
    function jdTT(ms) { return jdUT(ms) + deltaT(yearOf(ms)) / 86400; }
    function cent(jd) { return (jd - J2000) / 36525; }
    // Greenwich mean sidereal time (IAU 1982), degrees, for a UT Julian date.
    function gmst(jd) {
      var d = jd - J2000, T = d / 36525;
      return n360(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T * T * T / 38710000);
    }
    function lst(ms, lonDeg) { return n360(gmst(jdUT(ms)) + lonDeg); }

    // ---- frames --------------------------------------------------------------------------------
    // Precession (IAU 1976, Lieske): J2000 mean equator → mean equator of J2000 + T centuries.
    function precMatrix(T) {
      var as = RAD / 3600, T2 = T * T, T3 = T2 * T;
      var ze = (2306.2181 * T + 0.30188 * T2 + 0.017998 * T3) * as;
      var z = (2306.2181 * T + 1.09468 * T2 + 0.018203 * T3) * as;
      var th = (2004.3109 * T - 0.42665 * T2 - 0.041833 * T3) * as;
      var cze = cos(ze), sze = sin(ze), cz = cos(z), sz = sin(z), ct = cos(th), st = sin(th);
      return [
        cze * ct * cz - sze * sz, -sze * ct * cz - cze * sz, -st * cz,
        cze * ct * sz + sze * cz, -sze * ct * sz + cze * cz, -st * sz,
        cze * st, -sze * st, ct,
      ];
    }
    // Mean obliquity of the ecliptic, degrees.
    function obliquity(T) { return 23.4392911 - 0.0130042 * T - 1.64e-7 * T * T + 5.036e-7 * T * T * T; }
    function eclToEq(lonDeg, latDeg, epsDeg) {
      var l = lonDeg * RAD, b = latDeg * RAD, e = epsDeg * RAD;
      var v = [cos(b) * cos(l), cos(e) * cos(b) * sin(l) - sin(e) * sin(b), sin(e) * cos(b) * sin(l) + cos(e) * sin(b)];
      var s = sph(v);
      return { ra: s.ra, dec: s.dec };
    }
    function eqToEcl(raDeg, decDeg, epsDeg) {
      var v = vec(raDeg, decDeg), e = epsDeg * RAD;
      var w = [v[0], cos(e) * v[1] + sin(e) * v[2], -sin(e) * v[1] + cos(e) * v[2]];
      var s = sph(w);
      return { lon: s.ra, lat: s.dec };
    }
    // Equatorial-of-date unit vector → horizon (x east, y north, z up), as a matrix.
    function horMatrix(lstDeg, latDeg) {
      var L = lstDeg * RAD, f = latDeg * RAD, sL = sin(L), cL = cos(L), sf = sin(f), cf = cos(f);
      return [-sL, cL, 0, -sf * cL, -sf * sL, cf, cf * cL, cf * sL, sf];
    }
    function horVec(altDeg, azDeg) {
      var a = altDeg * RAD, z = azDeg * RAD, ca = cos(a);
      return [ca * sin(z), ca * cos(z), sin(a)];
    }
    function altAzOf(h) {
      var l = len(h) || 1;
      return { alt: asin(clamp(h[2] / l, -1, 1)) * DEG, az: n360(atan2(h[0], h[1]) * DEG) };
    }
    function eqToHor(raDeg, decDeg, latDeg, lstDeg) { return altAzOf(mulMV(horMatrix(lstDeg, latDeg), vec(raDeg, decDeg))); }
    function horToEq(altDeg, azDeg, latDeg, lstDeg) {
      var s = sph(mulMV(transpose(horMatrix(lstDeg, latDeg)), horVec(altDeg, azDeg)));
      return { ra: s.ra, dec: s.dec };
    }
    // Everything needed to place things in the sky at one instant and place.
    function frame(ms, lat, lon) {
      var jde = jdTT(ms), T = cent(jde), l = lst(ms, lon);
      var H = horMatrix(l, lat), P = precMatrix(T);
      return { ms: ms, jd: jdUT(ms), jde: jde, T: T, lat: lat, lon: lon, lst: l, H: H, P: P, M: mulMM(H, P), eps: obliquity(T) };
    }
    // J2000 RA/Dec → equator of date (precession only).
    function precess(raDeg, decDeg, ms) {
      var s = sph(mulMV(precMatrix(cent(jdTT(ms))), vec(raDeg, decDeg)));
      return { ra: s.ra, dec: s.dec };
    }
    function toJ2000(raDeg, decDeg, ms) {
      var s = sph(mulMV(transpose(precMatrix(cent(jdTT(ms)))), vec(raDeg, decDeg)));
      return { ra: s.ra, dec: s.dec };
    }

    // ---- the Sun -------------------------------------------------------------------------------
    // Apparent geocentric position of date (low-precision solar theory, ~0.01°).
    function sunCoords(jde) {
      var T = cent(jde);
      var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
      var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T, Mr = M * RAD;
      var e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
      var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(Mr) + (0.019993 - 0.000101 * T) * sin(2 * Mr) + 0.000289 * sin(3 * Mr);
      var v = (M + C) * RAD;
      var R = 1.000001018 * (1 - e * e) / (1 + e * cos(v));
      var om = (125.04 - 1934.136 * T) * RAD;
      var lam = L0 + C - 0.00569 - 0.00478 * sin(om);
      var q = eclToEq(lam, 0, obliquity(T) + 0.00256 * cos(om));
      return { ra: q.ra, dec: q.dec, lon: n360(lam), dist: R };
    }

    // ---- the Moon ------------------------------------------------------------------------------
    // Main periodic terms of the lunar theory: [D, M, M', F, Σl (1e-6°), Σr (1e-3 km)].
    var MOON_LR = [
      [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
      [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
      [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
      [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
      [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
      [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
      [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
      [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
      [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
      [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
      [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
      [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
      [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
      [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
      [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
      [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
      [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
      [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
      [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0], [0, 2, 1, 0, -323, 1165],
      [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
    ];
    // [D, M, M', F, Σb (1e-6°)]
    var MOON_B = [
      [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
      [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
      [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
      [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
      [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
      [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
      [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
      [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
    ];
    // Geocentric ecliptic longitude / latitude (mean equinox of date) and distance (km).
    function moonCoords(jde) {
      var T = cent(jde), T2 = T * T, T3 = T2 * T, T4 = T3 * T;
      var Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
      var D = (297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000) * RAD;
      var M = (357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000) * RAD;
      var Mp = (134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000) * RAD;
      var F = (93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000) * RAD;
      var A1 = (119.75 + 131.849 * T) * RAD, A2 = (53.09 + 479264.290 * T) * RAD, A3 = (313.45 + 481266.484 * T) * RAD;
      var E = 1 - 0.002516 * T - 0.0000074 * T2, E2 = E * E;
      var sl = 0, sr = 0, sb = 0, i, t, arg, k;
      for (i = 0; i < MOON_LR.length; i++) {
        t = MOON_LR[i];
        arg = t[0] * D + t[1] * M + t[2] * Mp + t[3] * F;
        k = t[1] === 0 ? 1 : (t[1] === 1 || t[1] === -1) ? E : E2;
        sl += t[4] * k * sin(arg);
        sr += t[5] * k * cos(arg);
      }
      for (i = 0; i < MOON_B.length; i++) {
        t = MOON_B[i];
        arg = t[0] * D + t[1] * M + t[2] * Mp + t[3] * F;
        k = t[1] === 0 ? 1 : (t[1] === 1 || t[1] === -1) ? E : E2;
        sb += t[4] * k * sin(arg);
      }
      var LpR = Lp * RAD;
      sl += 3958 * sin(A1) + 1962 * sin(LpR - F) + 318 * sin(A2);
      sb += -2235 * sin(LpR) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(LpR - Mp) - 115 * sin(LpR + Mp);
      var lon = n360(Lp + sl / 1e6), lat = sb / 1e6, dist = 385000.56 + sr / 1000;
      var q = eclToEq(lon, lat, obliquity(T));
      return { lon: lon, lat: lat, dist: dist, ra: q.ra, dec: q.dec };
    }
    var PHASES = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
    // Phase name from the Moon − Sun longitude difference (0 new, 90 first quarter, 180 full).
    function phaseName(angle) {
      var a = n360(angle);
      if (a < 7 || a >= 353) return PHASES[0];
      if (a < 83) return PHASES[1];
      if (a < 97) return PHASES[2];
      if (a < 173) return PHASES[3];
      if (a < 187) return PHASES[4];
      if (a < 263) return PHASES[5];
      if (a < 277) return PHASES[6];
      return PHASES[7];
    }
    function moonPhaseAt(jde) {
      var s = sunCoords(jde), m = moonCoords(jde);
      var angle = n360(m.lon - s.lon);
      var cpsi = cos(m.lat * RAD) * cos((m.lon - s.lon) * RAD), psi = acos(clamp(cpsi, -1, 1));
      var R = s.dist * AU_KM, i = atan2(R * sin(psi), m.dist - R * cpsi);
      return { fraction: (1 + cos(i)) / 2, angle: angle, phaseAngle: i * DEG, elong: psi * DEG, waxing: angle < 180, name: phaseName(angle), dist: m.dist };
    }
    // The next instant (after ms) when the Moon − Sun longitude equals target (0/90/180/270).
    function nextPhase(ms, target, dir) {
      dir = dir || 1;
      function f(t) { return n180(moonPhaseAt(jdTT(t)).angle - target); }
      var step = dir * DAY, t0 = ms, f0 = f(t0);
      for (var i = 0; i < 40; i++) {
        var t1 = t0 + step, f1 = f(t1);
        // a genuine crossing: sign change with no wrap (|jump| < 180)
        if ((dir > 0 ? (f0 < 0 && f1 >= 0) : (f0 >= 0 && f1 < 0)) && abs(f1 - f0) < 90) {
          var lo = Math.min(t0, t1), hi = Math.max(t0, t1), flo = f(lo);
          for (var j = 0; j < 40 && hi - lo > 1000; j++) {
            var mid = (lo + hi) / 2, fm = f(mid);
            if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else hi = mid;
          }
          return (lo + hi) / 2;
        }
        t0 = t1; f0 = f1;
      }
      return NaN;
    }
    function moonInfo(ms) {
      var ph = moonPhaseAt(jdTT(ms));
      var prevNew = nextPhase(ms, 0, -1);
      ph.age = (ms - prevNew) / DAY;
      ph.prevNew = prevNew;
      ph.nextNew = nextPhase(ms, 0);
      ph.nextFirst = nextPhase(ms, 90);
      ph.nextFull = nextPhase(ms, 180);
      ph.nextLast = nextPhase(ms, 270);
      return ph;
    }

    // ---- the planets ---------------------------------------------------------------------------
    // Standish's approximate Keplerian elements (J2000 ecliptic and equinox):
    // [a (AU), e, I (°), L (°), ϖ (°), Ω (°)] followed by their rates per Julian century.
    var EL1 = { // valid 1800–2050
      mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
      venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
      earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
      mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
      jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
      saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
      uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
      neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
    };
    var EL2 = { // valid 3000 BC – 3000 AD (with EXTRA below)
      mercury: [0.38709843, 0.20563661, 7.00559432, 252.25166724, 77.45771895, 48.33961819, 0.00000000, 0.00002123, -0.00590158, 149472.67486623, 0.15940013, -0.12214182],
      venus: [0.72332102, 0.00676399, 3.39777545, 181.97970850, 131.76755713, 76.67261496, -0.00000026, -0.00005107, 0.00043494, 58517.81560260, 0.05679648, -0.27274174],
      earth: [1.00000018, 0.01673163, -0.00054346, 100.46691572, 102.93005885, -5.11260389, -0.00000003, -0.00003661, -0.01337178, 35999.37306329, 0.31795260, -0.24123856],
      mars: [1.52371243, 0.09336511, 1.85181869, -4.56813164, -23.91744784, 49.71320984, 0.00000097, 0.00009149, -0.00724757, 19140.29934243, 0.45223625, -0.26852431],
      jupiter: [5.20248019, 0.04853590, 1.29861416, 34.33479152, 14.27495244, 100.29282654, -0.00002864, 0.00018026, -0.00322699, 3034.90371757, 0.18199196, 0.13024619],
      saturn: [9.54149883, 0.05550825, 2.49424102, 50.07571329, 92.86136063, 113.63998702, -0.00003065, -0.00032044, 0.00451969, 1222.11494724, 0.54179478, -0.25015002],
      uranus: [19.18797948, 0.04685740, 0.77298127, 314.20276625, 172.43404441, 73.96250215, -0.00020455, -0.00001550, -0.00180155, 428.49512595, 0.09266985, 0.05739699],
      neptune: [30.06952752, 0.00895439, 1.77005520, 304.22289287, 46.68158724, 131.78635853, 0.00006447, 0.00000818, 0.00022400, 218.46515314, 0.01009938, -0.00606302],
    };
    // Extra mean-anomaly terms for Table 2: M += b·T² + c·cos(f·T) + s·sin(f·T).
    var EXTRA = {
      jupiter: [-0.00012452, 0.06064060, -0.35635438, 38.35125000],
      saturn: [0.00025899, -0.13434469, 0.87320147, 38.35125000],
      uranus: [0.00058331, -0.97731848, 0.17689245, 7.67025000],
      neptune: [-0.00041348, 0.68346318, -0.10162547, 7.67025000],
    };
    var PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
    var PLANET_INFO = {
      mercury: { name: 'Mercury', radius: 2439.7, color: '#c9c2b8' },
      venus: { name: 'Venus', radius: 6051.8, color: '#fff3d0' },
      mars: { name: 'Mars', radius: 3396.2, color: '#ff8a5c' },
      jupiter: { name: 'Jupiter', radius: 71492, color: '#f3dcb4' },
      saturn: { name: 'Saturn', radius: 60268, color: '#f0d48a' },
      uranus: { name: 'Uranus', radius: 25559, color: '#a8e6ec' },
      neptune: { name: 'Neptune', radius: 24764, color: '#8fb0ff' },
    };
    function kepler(Mdeg, e) {
      var es = e * DEG, E = Mdeg + es * sin(Mdeg * RAD);
      for (var i = 0; i < 40; i++) {
        var dE = (Mdeg - (E - es * sin(E * RAD))) / (1 - e * cos(E * RAD));
        E += dE;
        if (abs(dE) < 1e-9) break;
      }
      return E;
    }
    // Heliocentric position, J2000 ecliptic, AU, at T centuries (TT) from J2000.
    function helio(name, T) {
      var useT1 = T >= -2 && T <= 0.5;
      var el = (useT1 ? EL1 : EL2)[name];
      var a = el[0] + el[6] * T, e = el[1] + el[7] * T, I = (el[2] + el[8] * T) * RAD, L = el[3] + el[9] * T;
      var w = el[4] + el[10] * T, O = el[5] + el[11] * T;
      var M = L - w;
      var x = !useT1 && EXTRA[name];
      if (x) M += x[0] * T * T + x[1] * cos(x[3] * T * RAD) + x[2] * sin(x[3] * T * RAD);
      var E = kepler(n180(M), e) * RAD, om = (w - O) * RAD, Or = O * RAD;
      var xp = a * (cos(E) - e), yp = a * sqrt(1 - e * e) * sin(E);
      var co = cos(om), so = sin(om), cO = cos(Or), sO = sin(Or), cI = cos(I), sI = sin(I);
      return [
        (co * cO - so * sO * cI) * xp + (-so * cO - co * sO * cI) * yp,
        (co * sO + so * cO * cI) * xp + (-so * sO + co * cO * cI) * yp,
        (so * sI) * xp + (co * sI) * yp,
      ];
    }
    var EPS0 = 23.4392911 * RAD, CE0 = cos(EPS0), SE0 = sin(EPS0);
    function eclJ2000ToEq(v) { return [v[0], CE0 * v[1] - SE0 * v[2], SE0 * v[1] + CE0 * v[2]]; }
    var SATURN_POLE = null;
    // Geocentric planet: J2000 equatorial unit vector (light-time corrected), distances, brightness.
    function planetCoords(name, jde) {
      var T = cent(jde), E = helio('earth', T), P, g, d = 0, tau = 0;
      for (var i = 0; i < 3; i++) {
        P = helio(name, cent(jde - tau));
        g = [P[0] - E[0], P[1] - E[1], P[2] - E[2]];
        d = len(g);
        tau = d * LT_DAYS_PER_AU;
      }
      var r = len(P), R = len(E);
      var ci = clamp((r * r + d * d - R * R) / (2 * r * d), -1, 1), i = acos(ci) * DEG;
      var gq = unit(eclJ2000ToEq(g)), sunq = unit(eclJ2000ToEq([-E[0], -E[1], -E[2]]));
      var lr = 5 * Math.log(r * d) / Math.LN10, mag;
      switch (name) {
        case 'mercury': mag = -0.42 + lr + 0.0380 * i - 0.000273 * i * i + 0.000002 * i * i * i; break;
        case 'venus': mag = -4.40 + lr + 0.0009 * i + 0.000239 * i * i - 0.00000065 * i * i * i; break;
        case 'mars': mag = -1.52 + lr + 0.016 * i; break;
        case 'jupiter': mag = -9.40 + lr + 0.005 * i; break;
        case 'saturn':
          if (!SATURN_POLE) SATURN_POLE = vec(40.589, 83.537);
          var sB = abs(dot(SATURN_POLE, gq));
          mag = -8.88 + lr + 0.044 * i - 2.60 * sB + 1.25 * sB * sB; break;
        case 'uranus': mag = -7.19 + lr; break;
        default: mag = -6.87 + lr;
      }
      var s = sph(gq);
      return {
        v: gq, raJ: s.ra, decJ: s.dec, dist: d, r: r, R: R, phaseAngle: i, fraction: (1 + ci) / 2, mag: mag,
        elong: sep(gq, sunq), diam: 2 * Math.atan(PLANET_INFO[name].radius / (d * AU_KM)) * DEG * 3600,
      };
    }

    // ---- objects in the sky --------------------------------------------------------------------
    // A body is { type: 'sun' | 'moon' | 'planet' | 'star' | 'dso', id, raJ?, decJ? (J2000) }.
    // Its place at a frame: horizon vector h (topocentric for the Moon), RA/Dec of date.
    function placeOf(body, f) {
      var o, h, q;
      if (body.type === 'sun') {
        q = sunCoords(f.jde);
        h = mulMV(f.H, vec(q.ra, q.dec));
        o = { ra: q.ra, dec: q.dec, dist: q.dist, mag: -26.74, lon: q.lon };
      } else if (body.type === 'moon') {
        q = moonCoords(f.jde);
        var hg = mulMV(f.H, vec(q.ra, q.dec)), D = q.dist / EARTH_R;
        h = unit([hg[0] * D, hg[1] * D, hg[2] * D - 1]);   // topocentric: the observer sits ~1 Earth radius up
        var ph = moonPhaseAt(f.jde);
        o = { ra: q.ra, dec: q.dec, dist: q.dist, lon: q.lon, lat: q.lat, phase: ph,
          mag: -12.73 + 0.026 * abs(ph.phaseAngle) + 4e-9 * Math.pow(ph.phaseAngle, 4),
          diam: 2 * Math.atan(1737.4 / q.dist) * DEG * 3600 };
      } else if (body.type === 'planet') {
        var p = planetCoords(body.id, f.jde);
        h = mulMV(f.M, p.v);
        q = sph(mulMV(f.P, p.v));
        o = { ra: q.ra, dec: q.dec, raJ: p.raJ, decJ: p.decJ, dist: p.dist, r: p.r, mag: p.mag, fraction: p.fraction,
          phaseAngle: p.phaseAngle, elong: p.elong, diam: p.diam };
      } else {
        var v = body.v || vec(body.raJ, body.decJ);
        h = mulMV(f.M, v);
        q = sph(mulMV(f.P, v));
        o = { ra: q.ra, dec: q.dec };
      }
      var aa = altAzOf(h);
      o.h = h; o.alt = aa.alt; o.az = aa.az;
      return o;
    }
    // Standard altitude of the CENTRE at rise / set (refraction + semidiameter).
    function riseAlt(body) {
      return body.type === 'sun' ? -0.8333 : body.type === 'moon' ? -0.83 : -0.5667;
    }
    // A fast altitude-vs-time function for event searches.
    function altFn(body, lat, lon) {
      if (body.type === 'star' || body.type === 'dso') {
        var v = body.v || vec(body.raJ, body.decJ), cache = {};
        return function (ms) {
          var key = floor(ms / (30 * DAY)), P = cache[key] || (cache[key] = precMatrix(cent(jdTT(ms))));
          return altAzOf(mulMV(horMatrix(lst(ms, lon), lat), mulMV(P, v))).alt;
        };
      }
      return function (ms) { return placeOf(body, frame(ms, lat, lon)).alt; };
    }
    // Times in [t0, t1] where fn crosses h0 → [{ t, kind: 'rise' | 'set' }].
    function crossings(fn, t0, t1, h0, step) {
      var out = [], ta = t0, fa = fn(t0) - h0, t = t0;
      while (t < t1) {
        t = Math.min(t1, t + step);
        var fb = fn(t) - h0;
        if ((fa < 0) !== (fb < 0)) {
          var lo = ta, hi = t, flo = fa;
          for (var i = 0; i < 30 && hi - lo > 400; i++) {
            var mid = (lo + hi) / 2, fm = fn(mid) - h0;
            if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else hi = mid;
          }
          out.push({ t: (lo + hi) / 2, kind: fa < 0 ? 'rise' : 'set' });
        }
        ta = t; fa = fb;
      }
      return out;
    }
    // Local maxima (upper transits) of fn in [t0, t1] → [{ t, alt }].
    function maxima(fn, t0, t1, step) {
      var out = [], n = Math.max(2, Math.ceil((t1 - t0) / step)), ts = [], vs = [], i;
      for (i = 0; i <= n; i++) { ts.push(t0 + (t1 - t0) * i / n); vs.push(fn(ts[i])); }
      for (i = 1; i < n; i++) {
        if (vs[i] >= vs[i - 1] && vs[i] > vs[i + 1]) {
          var a = ts[i - 1], b = ts[i + 1], g = 0.381966;
          var c = a + g * (b - a), d = b - g * (b - a), fc = fn(c), fd = fn(d);
          for (var k = 0; k < 40 && b - a > 1000; k++) {
            if (fc > fd) { b = d; d = c; fd = fc; c = a + g * (b - a); fc = fn(c); }
            else { a = c; c = d; fc = fd; d = b - g * (b - a); fd = fn(d); }
          }
          var tm = (a + b) / 2;
          out.push({ t: tm, alt: fn(tm) });
        }
      }
      return out;
    }
    // This pass of a body around time t: { up, rise, set, transit, transitAlt, always: 'up'|'down'|null }.
    // Up now → the rise before t and the set after it; down → the next rise and the set after that.
    function pass(body, t, lat, lon) {
      var fn = altFn(body, lat, lon), h0 = riseAlt(body);
      var step = body.type === 'moon' ? 10 * MIN : 15 * MIN;
      var t0 = t - 26 * HOUR, t1 = t + 50 * HOUR;
      var ev = crossings(fn, t0, t1, h0, step), mx = maxima(fn, t0, t1, step);
      var up = fn(t) > h0, res = { up: up, rise: null, set: null, transit: null, transitAlt: null, always: null };
      var i;
      if (!ev.length) {
        res.always = up ? 'up' : 'down';
      } else if (up) {
        for (i = ev.length - 1; i >= 0; i--) if (ev[i].t <= t && ev[i].kind === 'rise') { res.rise = ev[i].t; break; }
        for (i = 0; i < ev.length; i++) if (ev[i].t > t && ev[i].kind === 'set') { res.set = ev[i].t; break; }
      } else {
        for (i = 0; i < ev.length; i++) if (ev[i].t > t && ev[i].kind === 'rise') { res.rise = ev[i].t; break; }
        if (res.rise != null) for (i = 0; i < ev.length; i++) if (ev[i].t > res.rise && ev[i].kind === 'set') { res.set = ev[i].t; break; }
      }
      // transit: the highest point of this pass (or the nearest one to t when it never sets / rises)
      var lo = res.rise != null ? res.rise : (res.always ? t - 12.5 * HOUR : t0);
      var hi = res.set != null ? res.set : (res.always ? t + 12.5 * HOUR : t1);
      var best = null;
      for (i = 0; i < mx.length; i++) {
        if (mx[i].t < lo || mx[i].t > hi) continue;
        if (!best || abs(mx[i].t - t) < abs(best.t - t)) best = mx[i];
      }
      if (best) { res.transit = best.t; res.transitAlt = best.alt; }
      return res;
    }

    // ---- time zones ----------------------------------------------------------------------------
    var tzFmtCache = {};
    function validTz(tz) {
      if (!tz || typeof tz !== 'string') return false;
      try { new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(0); return true; } catch (e) { return false; }
    }
    function wallParts(ms, tz) {
      var f = tzFmtCache[tz];
      if (!f) {
        f = tzFmtCache[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
      }
      var o = {};
      f.formatToParts(new Date(ms)).forEach(function (p) { if (p.type !== 'literal') o[p.type] = +p.value; });
      if (o.hour === 24) o.hour = 0;
      return { y: o.year, m: o.month, d: o.day, h: o.hour, mi: o.minute, s: o.second };
    }
    // Offset of tz from UTC at instant ms, minutes (east positive).
    function tzOffset(ms, tz) {
      var w = wallParts(ms, tz);
      return round((Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s) - floor(ms / 1000) * 1000) / MIN);
    }
    // A wall-clock time in tz → UTC ms (gaps resolve forward, overlaps to the first).
    function zonedTime(y, m, d, h, mi, tz) {
      var guess = Date.UTC(y, m - 1, d, h, mi);
      var t = guess - tzOffset(guess, tz) * MIN;
      var t2 = guess - tzOffset(t, tz) * MIN;
      return t2;
    }
    // Local noon on the evening's date that "tonight" belongs to (before noon → last night).
    function nightStart(ms, tz) {
      var w = wallParts(ms - 12 * HOUR, tz);
      return zonedTime(w.y, w.m, w.d, 12, 0, tz);
    }

    // ---- tonight -------------------------------------------------------------------------------
    var SUN = { type: 'sun', id: 'sun' }, MOON = { type: 'moon', id: 'moon' };
    // Intervals where pred(t) holds, sampled every step in [t0, t1] (edges refined by bisection).
    function intervals(pred, t0, t1, step) {
      var out = [], cur = null, prevT = t0, prev = pred(t0);
      if (prev) cur = { start: t0 };
      for (var t = t0 + step; ; t += step) {
        if (t > t1) t = t1;
        var v = pred(t);
        if (v !== prev) {
          var lo = prevT, hi = t;
          for (var i = 0; i < 20 && hi - lo > 15000; i++) { var mid = (lo + hi) / 2; if (pred(mid) === prev) lo = mid; else hi = mid; }
          var edge = (lo + hi) / 2;
          if (v) cur = { start: edge }; else if (cur) { cur.end = edge; out.push(cur); cur = null; }
        }
        prev = v; prevT = t;
        if (t >= t1) break;
      }
      if (cur) { cur.end = t1; out.push(cur); }
      return out;
    }
    function firstOf(ev, kind) { for (var i = 0; i < ev.length; i++) if (ev[i].kind === kind) return ev[i].t; return null; }
    function lastOf(ev, kind) { for (var i = ev.length - 1; i >= 0; i--) if (ev[i].kind === kind) return ev[i].t; return null; }
    // What the night of `ms` holds at a place: twilight, darkness, the Moon, the planets.
    function tonight(ms, lat, lon, tz) {
      var t0 = nightStart(ms, tz), t1 = t0 + 24 * HOUR + 30 * MIN;
      var sunFn = altFn(SUN, lat, lon), moonFn = altFn(MOON, lat, lon);
      // sample the Sun once, every 5 min, and reuse it
      var sunCache = {};
      var sAlt = function (t) { var k = round(t / 1000); return sunCache[k] != null ? sunCache[k] : (sunCache[k] = sunFn(t)); };
      var step = 10 * MIN;
      function pair(h0) {
        var ev = crossings(sAlt, t0, t1, h0, step);
        return { pm: firstOf(ev, 'set'), am: lastOf(ev, 'rise') };
      }
      var sun = pair(-0.8333), civil = pair(-6), naut = pair(-12), astro = pair(-18);
      // order fix: the evening crossing must come before the morning one
      [sun, civil, naut, astro].forEach(function (p) { if (p.pm != null && p.am != null && p.am < p.pm) p.am = null; });
      var minSun = 90, maxSun = -90;
      for (var t = t0; t <= t1; t += 20 * MIN) { var a = sAlt(t); if (a < minSun) minSun = a; if (a > maxSun) maxSun = a; }
      var dark = null, darkKind = null;
      if (minSun < -18) { dark = intervals(function (t) { return sAlt(t) < -18; }, t0, t1, step)[0] || null; darkKind = 'astronomical'; }
      else if (minSun < -12) { dark = intervals(function (t) { return sAlt(t) < -12; }, t0, t1, step)[0] || null; darkKind = 'nautical'; }
      else if (minSun < -6) { dark = intervals(function (t) { return sAlt(t) < -6; }, t0, t1, step)[0] || null; darkKind = 'civil'; }
      var night = intervals(function (t) { return sAlt(t) < -0.8333; }, t0, t1, step)[0] || null;
      var mid = night ? (night.start + night.end) / 2 : t0 + 12 * HOUR;
      // the Moon
      var moonEv = crossings(moonFn, t0 - 6 * HOUR, t1 + 6 * HOUR, -0.83, step);
      var mi = moonInfo(mid);
      var moonUp = night ? intervals(function (t) { return moonFn(t) > -0.83; }, night.start, night.end, step) : [];
      // darkest window: dark and moonless (a thin moon hardly matters)
      var best = null;
      if (dark) {
        if (mi.fraction < 0.15) best = { start: dark.start, end: dark.end, moonless: false };
        else {
          var w = intervals(function (t) { return sAlt(t) < (darkKind === 'astronomical' ? -18 : darkKind === 'nautical' ? -12 : -6) && moonFn(t) < -0.83; }, dark.start, dark.end, 5 * MIN);
          w.forEach(function (iv) { if (!best || iv.end - iv.start > best.end - best.start) best = iv; });
          if (best) best.moonless = true;
        }
      }
      // planets: up (≥ 5°, Uranus / Neptune ≥ 15°) while the sky is dark enough (Sun < −6°, or < −15° for the faint ones)
      var planets = PLANETS.map(function (id) {
        var body = { type: 'planet', id: id }, faint = id === 'uranus' || id === 'neptune';
        var minAlt = faint ? 15 : 5, sunMax = faint ? -15 : -6;
        var pf = altFn(body, lat, lon), pc = {};
        var pAlt = function (t) { var k = round(t / 1000); return pc[k] != null ? pc[k] : (pc[k] = pf(t)); };
        var ivs = night ? intervals(function (t) { return sAlt(t) < sunMax && pAlt(t) > minAlt; }, night.start, night.end, step) : [];
        var vis = null;
        ivs.forEach(function (iv) { if (!vis || iv.end - iv.start > vis.end - vis.start) vis = iv; });
        var peak = null;
        if (vis) {
          for (var tt = vis.start; tt <= vis.end; tt += 5 * MIN) { var al = pAlt(tt); if (!peak || al > peak.alt) peak = { t: tt, alt: al }; }
          var ae = pAlt(vis.end); if (ae > peak.alt) peak = { t: vis.end, alt: ae };
        }
        var at = peak ? peak.t : mid, pl = placeOf(body, frame(at, lat, lon));
        return { id: id, name: PLANET_INFO[id].name, visible: !!vis && vis.end - vis.start >= 10 * MIN, start: vis && vis.start, end: vis && vis.end,
          peak: peak, mag: pl.mag, az: pl.az, elong: pl.elong, raJ: pl.raJ, decJ: pl.decJ, faint: faint };
      });
      planets.sort(function (a, b) { return (b.visible - a.visible) || (a.mag - b.mag); });
      return {
        start: t0, end: t1, sunset: sun.pm, sunrise: sun.am, civil: civil, nautical: naut, astro: astro,
        dark: dark, darkKind: darkKind, night: night, mid: mid, minSun: minSun, maxSun: maxSun,
        polar: minSun > -0.8333 ? 'day' : maxSun < -0.8333 ? 'night' : null,
        moon: { info: mi, rise: firstOf(moonEv.filter(function (e) { return e.t >= t0 && e.t <= t1; }), 'rise'),
          set: firstOf(moonEv.filter(function (e) { return e.t >= t0 && e.t <= t1; }), 'set'), up: moonUp },
        best: best, planets: planets,
      };
    }

    // ---- projection ----------------------------------------------------------------------------
    // Stereographic projection centered on fwd (horizon frame), with `up` toward the screen top.
    // k = half the radius at which the point 90° from the center lands (all-sky: R / 2).
    function view(o) {
      var f = unit(o.fwd), u0 = o.up, d = dot(u0, f);
      var u = unit([u0[0] - d * f[0], u0[1] - d * f[1], u0[2] - d * f[2]]);
      var r = cross(f, u);
      var k = o.k, cx = o.cx, cy = o.cy;
      return {
        f: f, u: u, r: r, k: k, cx: cx, cy: cy,
        // → [x, y, z] (z = cos of the angle from the center) or null near the antipode
        project: function (h) {
          var X = h[0] * r[0] + h[1] * r[1] + h[2] * r[2], Y = h[0] * u[0] + h[1] * u[1] + h[2] * u[2], Z = h[0] * f[0] + h[1] * f[1] + h[2] * f[2];
          if (Z < -0.96) return null;
          var s = 2 * k / (1 + Z);
          return [cx + X * s, cy - Y * s, Z];
        },
        unproject: function (px, py) {
          var a = (px - cx) / (2 * k), b = (cy - py) / (2 * k), q = a * a + b * b;
          var Z = (1 - q) / (1 + q), X = 2 * a / (1 + q), Y = 2 * b / (1 + q);
          return [X * r[0] + Y * u[0] + Z * f[0], X * r[1] + Y * u[1] + Z * f[1], X * r[2] + Y * u[2] + Z * f[2]];
        },
      };
    }
    // Device orientation (W3C alpha/beta/gamma, alpha = compass-referenced) → where the back
    // camera points and which way is up on screen, both in the horizon frame.
    function deviceView(alpha, beta, gamma, screenAngle) {
      var a = alpha * RAD, b = beta * RAD, g = gamma * RAD;
      var ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cg = cos(g), sg = sin(g);
      // R = Rz(a)·Rx(b)·Ry(g) maps device axes to (east, north, up)
      var R = [
        ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg,
        sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg,
        -cb * sg, sb, cb * cg,
      ];
      var th = (screenAngle || 0) * RAD;
      var fwd = mulMV(R, [0, 0, -1]), up = mulMV(R, [sin(th), cos(th), 0]);
      return { fwd: fwd, up: up };
    }

    // ---- star data -----------------------------------------------------------------------------
    var GREEK = {
      Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ',
      Iot: 'ι', Kap: 'κ', Lam: 'λ', Mu: 'μ', Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π',
      Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ', Psi: 'ψ', Ome: 'ω',
    };
    var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    // "α CMa", "α² Lib", "33 Psc" from the Bayer abbreviation (+ superscript digit) / Flamsteed number.
    function designation(bayer, fl, con) {
      var m = /^([A-Z][a-z]{1,2})(\d?)$/.exec(bayer || '');
      if (m && GREEK[m[1]]) return GREEK[m[1]] + (m[2] ? SUP.charAt(+m[2]) : '') + ' ' + con;
      if (fl) return fl + ' ' + con;
      return '';
    }
    // Packed star records: "hr,ra,dec,mag,bv,sp,fl,bayer,con" per line; ra / dec in 0.001°,
    // mag and B−V in 0.01 (B−V may be empty).
    function parseStars(text) {
      var lines = String(text || '').split('\n'), out = [];
      for (var i = 0; i < lines.length; i++) {
        var L = lines[i];
        if (!L || L.charAt(0) === '#') continue;
        var p = L.split(',');
        if (p.length < 9) continue;
        var hr = +p[0], ra = +p[1] / 1000, dec = +p[2] / 1000, mag = +p[3] / 100;
        if (!(hr > 0) || !isFinite(ra) || !isFinite(dec) || !isFinite(mag) || ra < 0 || ra >= 360 || dec < -90 || dec > 90) continue;
        out.push({
          hr: hr, raJ: ra, decJ: dec, mag: mag, bv: p[4] === '' ? null : +p[4] / 100, sp: p[5],
          fl: p[6] ? +p[6] : 0, bayer: p[7], con: p[8], des: designation(p[7], p[6], p[8]),
        });
      }
      return out;
    }
    // Packed boundaries: "Con,raLo,raHi,decLo;" in 1/24-degree units (B1875), in search order.
    function parseBounds(text) {
      var out = [], recs = String(text || '').split(';');
      for (var i = 0; i < recs.length; i++) {
        var p = recs[i].split(',');
        if (p.length !== 4) continue;
        out.push([p[0].trim(), +p[1] / 24, +p[2] / 24, +p[3] / 24]);
      }
      return out;
    }
    var P1875 = null;
    // Which constellation contains a J2000 position (Roman's method: precess to B1875, scan).
    function constellationAt(bounds, raJ, decJ) {
      if (!P1875) P1875 = precMatrix((2405889.258550475 - J2000) / 36525);
      var s = sph(mulMV(P1875, vec(raJ, decJ)));
      for (var i = 0; i < bounds.length; i++) {
        var b = bounds[i];
        if (b[3] <= s.dec && b[1] <= s.ra && s.ra < b[2]) return b[0];
      }
      return '';
    }
    // The whole data file → ready-to-draw lists. Bad rows are skipped, never fatal.
    function parseData(D) {
      D = D || {};
      var stars = parseStars(D.stars), byHr = {}, i;
      for (i = 0; i < stars.length; i++) {
        var s = stars[i], n = D.names && D.names[s.hr];
        s.type = 'star'; s.id = 'HR' + s.hr; s.v = vec(s.raJ, s.decJ);
        if (n) { s.name = n[0] || ''; s.desc = n[1] || ''; s.ly = +n[2] || 0; }
        byHr[s.hr] = s;
      }
      var cons = {};
      String(D.con || '').split(';').forEach(function (r) {
        var p = r.split('|');
        if (p.length >= 2 && /^[A-Z][A-Za-z]{2}$/.test(p[0])) cons[p[0]] = { abbr: p[0], name: p[1], meaning: p[2] || '' };
      });
      var figures = [];
      Object.keys(D.lines || {}).forEach(function (con) {
        var pls = [], seen = {}, sum = [0, 0, 0], best = null, bestN = 0;
        (D.lines[con] || []).forEach(function (pl) {
          var ok = (pl || []).filter(function (hr) { return byHr[hr]; });
          if (ok.length < 2) return;
          pls.push(ok);
          var ps = [0, 0, 0];
          ok.forEach(function (hr) {
            var v = byHr[hr].v;
            ps[0] += v[0]; ps[1] += v[1]; ps[2] += v[2];
            if (!seen[hr]) { seen[hr] = 1; sum[0] += v[0]; sum[1] += v[1]; sum[2] += v[2]; }
          });
          if (ok.length > bestN) { bestN = ok.length; best = ps; }
        });
        if (!pls.length) return;
        var c = unit(sum), near = 180;
        Object.keys(seen).forEach(function (hr) { near = Math.min(near, sep(c, byHr[hr].v)); });
        // a figure in two pieces (Serpens): label the bigger piece instead of the gap between them
        if (near > 12 && best) c = unit(best);
        var info = cons[con] || { abbr: con, name: con, meaning: '' };
        figures.push({ type: 'con', id: con, con: con, name: info.name, meaning: info.meaning, lines: pls, label: c });
      });
      var dsos = [];
      (D.dso || []).forEach(function (d) {
        if (!d || !isFinite(d[3]) || !isFinite(d[4])) return;
        dsos.push({ type: 'dso', id: String(d[0]), name: String(d[1]), kind: String(d[2]), raJ: +d[3], decJ: +d[4],
          mag: +d[5], ly: +d[6] || 0, desc: String(d[7] || ''), v: vec(+d[3], +d[4]) });
      });
      return { stars: stars, byHr: byHr, cons: cons, figures: figures, dsos: dsos, bounds: parseBounds(D.bounds) };
    }
    var SP_COLOR = { O: 'blue', B: 'blue-white', A: 'white', F: 'yellow-white', G: 'yellow', K: 'orange', M: 'red', C: 'deep red carbon', S: 'red', N: 'deep red carbon' };
    var SP_LUM = { Ia0: 'hypergiant', Ia: 'supergiant', Iab: 'supergiant', Ib: 'supergiant', I: 'supergiant', II: 'bright giant', III: 'giant', IV: 'subgiant', V: 'main-sequence star', VI: 'subdwarf' };
    // "K0III" → { color: 'orange', kind: 'giant', text: 'Orange giant (K0 III)' }
    function starKind(sp) {
      var m = /^([OBAFGKMCSN])(\d(?:\.\d)?)?(Ia0|Iab|Ia|Ib|III|II|IV|VI|V|I)?$/.exec(sp || '');
      if (!m) return { color: '', kind: 'star', text: 'Star' };
      var color = SP_COLOR[m[1]], kind = m[3] ? SP_LUM[m[3]] : 'star';
      if (kind !== 'star' && !/star$/.test(kind)) kind += ' star';
      var cls = m[1] + (m[2] || '') + (m[3] ? ' ' + m[3] : '');
      return { color: color, kind: kind, text: color.charAt(0).toUpperCase() + color.slice(1) + ' ' + kind + ' (' + cls + ')' };
    }
    // Equatorial (J2000) direction of galactic longitude / latitude (degrees).
    var GAL = [-0.0548755604, -0.8734370902, -0.4838350155, 0.4941094279, -0.4448296300, 0.7469822445, -0.8676661490, -0.1980763734, 0.4559837762];
    function galToEq(l, b) { return mulMV(transpose(GAL), vec(l, b)); }

    // B−V color index → an RGB tint (blue-white … orange-red), gently desaturated.
    var BV_STOPS = [[-0.4, [155, 178, 255]], [0.0, [202, 216, 255]], [0.3, [245, 245, 255]], [0.6, [255, 244, 228]],
      [0.9, [255, 228, 190]], [1.2, [255, 210, 160]], [1.6, [255, 186, 120]], [2.0, [255, 160, 90]]];
    function bvColor(bv) {
      if (bv == null || !isFinite(bv)) return [240, 240, 240];
      var x = clamp(bv, -0.4, 2.0);
      for (var i = 1; i < BV_STOPS.length; i++) {
        if (x <= BV_STOPS[i][0]) {
          var a = BV_STOPS[i - 1], b = BV_STOPS[i], t = (x - a[0]) / (b[0] - a[0]);
          return [round(a[1][0] + (b[1][0] - a[1][0]) * t), round(a[1][1] + (b[1][1] - a[1][1]) * t), round(a[1][2] + (b[1][2] - a[1][2]) * t)];
        }
      }
      return BV_STOPS[BV_STOPS.length - 1][1].slice();
    }
    // Dot radius (px) for a magnitude; zoom makes everything a little bigger.
    function starRadius(mag, zoom) {
      var r = Math.max(0.55, 3.3 - 0.55 * mag);
      return r * Math.pow(zoom || 1, 0.35);
    }

    // ---- locations -----------------------------------------------------------------------------
    // "40.71, -74.01", "40.71 -74.01", "40°42′46″N 74°0′22″W", "33.9 S 151.2 E" → { lat, lon } | null.
    function parseLatLon(s) {
      s = String(s || '').trim().replace(/[′’']/g, "'").replace(/[″”"]/g, '"').replace(/−/g, '-');
      if (!s) return null;
      var re = /([+-]?\d+(?:\.\d+)?)\s*(?:°|d|\s)?\s*(?:(\d+(?:\.\d+)?)\s*'\s*)?(?:(\d+(?:\.\d+)?)\s*"\s*)?\s*([NSEWnsew])?/g;
      var parts = [], m;
      while ((m = re.exec(s)) && parts.length < 3) {
        if (m[0] === '') { re.lastIndex++; continue; }
        var v = abs(+m[1]) + (m[2] ? +m[2] / 60 : 0) + (m[3] ? +m[3] / 3600 : 0);
        if (m[1].charAt(0) === '-') v = -v;
        var h = m[4] ? m[4].toUpperCase() : '';
        if (h === 'S' || h === 'W') v = -abs(v);
        parts.push({ v: v, h: h });
      }
      if (parts.length !== 2) return null;
      var a = parts[0], b = parts[1], lat, lon;
      if ((a.h === 'E' || a.h === 'W') && (b.h === 'N' || b.h === 'S' || !b.h)) { lat = b.v; lon = a.v; }
      else { lat = a.v; lon = b.v; }
      if (!isFinite(lat) || !isFinite(lon) || abs(lat) > 90 || abs(lon) > 180) return null;
      return { lat: round(lat * 1e4) / 1e4, lon: round(lon * 1e4) / 1e4 };
    }
    // [name, region, lat, lon, IANA zone]
    var CITIES = [
      ['New York', 'USA', 40.7128, -74.006, 'America/New_York'], ['Los Angeles', 'USA', 34.0522, -118.2437, 'America/Los_Angeles'],
      ['Chicago', 'USA', 41.8781, -87.6298, 'America/Chicago'], ['Houston', 'USA', 29.7604, -95.3698, 'America/Chicago'],
      ['Phoenix', 'USA', 33.4484, -112.074, 'America/Phoenix'], ['Philadelphia', 'USA', 39.9526, -75.1652, 'America/New_York'],
      ['San Diego', 'USA', 32.7157, -117.1611, 'America/Los_Angeles'], ['Dallas', 'USA', 32.7767, -96.797, 'America/Chicago'],
      ['San Francisco', 'USA', 37.7749, -122.4194, 'America/Los_Angeles'], ['Seattle', 'USA', 47.6062, -122.3321, 'America/Los_Angeles'],
      ['Denver', 'USA', 39.7392, -104.9903, 'America/Denver'], ['Boston', 'USA', 42.3601, -71.0589, 'America/New_York'],
      ['Washington, D.C.', 'USA', 38.9072, -77.0369, 'America/New_York'], ['Atlanta', 'USA', 33.749, -84.388, 'America/New_York'],
      ['Miami', 'USA', 25.7617, -80.1918, 'America/New_York'], ['Minneapolis', 'USA', 44.9778, -93.265, 'America/Chicago'],
      ['Detroit', 'USA', 42.3314, -83.0458, 'America/Detroit'], ['Salt Lake City', 'USA', 40.7608, -111.891, 'America/Denver'],
      ['Las Vegas', 'USA', 36.1699, -115.1398, 'America/Los_Angeles'], ['Portland', 'USA', 45.5152, -122.6784, 'America/Los_Angeles'],
      ['Austin', 'USA', 30.2672, -97.7431, 'America/Chicago'], ['Nashville', 'USA', 36.1627, -86.7816, 'America/Chicago'],
      ['New Orleans', 'USA', 29.9511, -90.0715, 'America/Chicago'], ['Flagstaff', 'USA', 35.1983, -111.6513, 'America/Phoenix'],
      ['Anchorage', 'USA', 61.2181, -149.9003, 'America/Anchorage'], ['Fairbanks', 'USA', 64.8378, -147.7164, 'America/Anchorage'],
      ['Honolulu', 'USA', 21.3069, -157.8583, 'Pacific/Honolulu'], ['Mauna Kea', 'Hawaii, USA', 19.8207, -155.4681, 'Pacific/Honolulu'],
      ['Toronto', 'Canada', 43.6532, -79.3832, 'America/Toronto'], ['Montreal', 'Canada', 45.5017, -73.5673, 'America/Toronto'],
      ['Ottawa', 'Canada', 45.4215, -75.6972, 'America/Toronto'], ['Vancouver', 'Canada', 49.2827, -123.1207, 'America/Vancouver'],
      ['Calgary', 'Canada', 51.0447, -114.0719, 'America/Edmonton'], ['Halifax', 'Canada', 44.6488, -63.5752, 'America/Halifax'],
      ['Mexico City', 'Mexico', 19.4326, -99.1332, 'America/Mexico_City'], ['Guadalajara', 'Mexico', 20.6597, -103.3496, 'America/Mexico_City'],
      ['Havana', 'Cuba', 23.1136, -82.3666, 'America/Havana'], ['Bogotá', 'Colombia', 4.711, -74.0721, 'America/Bogota'],
      ['Quito', 'Ecuador', -0.1807, -78.4678, 'America/Guayaquil'], ['Lima', 'Peru', -12.0464, -77.0428, 'America/Lima'],
      ['Santiago', 'Chile', -33.4489, -70.6693, 'America/Santiago'], ['San Pedro de Atacama', 'Chile', -22.9087, -68.1997, 'America/Santiago'],
      ['Buenos Aires', 'Argentina', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires'], ['Ushuaia', 'Argentina', -54.8019, -68.303, 'America/Argentina/Ushuaia'],
      ['Montevideo', 'Uruguay', -34.9011, -56.1645, 'America/Montevideo'], ['São Paulo', 'Brazil', -23.5505, -46.6333, 'America/Sao_Paulo'],
      ['Rio de Janeiro', 'Brazil', -22.9068, -43.1729, 'America/Sao_Paulo'], ['Caracas', 'Venezuela', 10.4806, -66.9036, 'America/Caracas'],
      ['London', 'United Kingdom', 51.5074, -0.1278, 'Europe/London'], ['Edinburgh', 'United Kingdom', 55.9533, -3.1883, 'Europe/London'],
      ['Dublin', 'Ireland', 53.3498, -6.2603, 'Europe/Dublin'], ['Paris', 'France', 48.8566, 2.3522, 'Europe/Paris'],
      ['Madrid', 'Spain', 40.4168, -3.7038, 'Europe/Madrid'], ['Barcelona', 'Spain', 41.3874, 2.1686, 'Europe/Madrid'],
      ['La Palma', 'Canary Islands, Spain', 28.7606, -17.8816, 'Atlantic/Canary'], ['Lisbon', 'Portugal', 38.7223, -9.1393, 'Europe/Lisbon'],
      ['Berlin', 'Germany', 52.52, 13.405, 'Europe/Berlin'], ['Munich', 'Germany', 48.1351, 11.582, 'Europe/Berlin'],
      ['Amsterdam', 'Netherlands', 52.3676, 4.9041, 'Europe/Amsterdam'], ['Brussels', 'Belgium', 50.8503, 4.3517, 'Europe/Brussels'],
      ['Zurich', 'Switzerland', 47.3769, 8.5417, 'Europe/Zurich'], ['Vienna', 'Austria', 48.2082, 16.3738, 'Europe/Vienna'],
      ['Rome', 'Italy', 41.9028, 12.4964, 'Europe/Rome'], ['Milan', 'Italy', 45.4642, 9.19, 'Europe/Rome'],
      ['Athens', 'Greece', 37.9838, 23.7275, 'Europe/Athens'], ['Istanbul', 'Türkiye', 41.0082, 28.9784, 'Europe/Istanbul'],
      ['Stockholm', 'Sweden', 59.3293, 18.0686, 'Europe/Stockholm'], ['Oslo', 'Norway', 59.9139, 10.7522, 'Europe/Oslo'],
      ['Tromsø', 'Norway', 69.6492, 18.9553, 'Europe/Oslo'], ['Longyearbyen', 'Svalbard', 78.2232, 15.6267, 'Arctic/Longyearbyen'],
      ['Copenhagen', 'Denmark', 55.6761, 12.5683, 'Europe/Copenhagen'], ['Helsinki', 'Finland', 60.1699, 24.9384, 'Europe/Helsinki'],
      ['Reykjavík', 'Iceland', 64.1466, -21.9426, 'Atlantic/Reykjavik'], ['Warsaw', 'Poland', 52.2297, 21.0122, 'Europe/Warsaw'],
      ['Prague', 'Czechia', 50.0755, 14.4378, 'Europe/Prague'], ['Budapest', 'Hungary', 47.4979, 19.0402, 'Europe/Budapest'],
      ['Kyiv', 'Ukraine', 50.4501, 30.5234, 'Europe/Kyiv'], ['Moscow', 'Russia', 55.7558, 37.6173, 'Europe/Moscow'],
      ['Cairo', 'Egypt', 30.0444, 31.2357, 'Africa/Cairo'], ['Casablanca', 'Morocco', 33.5731, -7.5898, 'Africa/Casablanca'],
      ['Lagos', 'Nigeria', 6.5244, 3.3792, 'Africa/Lagos'], ['Accra', 'Ghana', 5.6037, -0.187, 'Africa/Accra'],
      ['Addis Ababa', 'Ethiopia', 9.03, 38.74, 'Africa/Addis_Ababa'], ['Nairobi', 'Kenya', -1.2921, 36.8219, 'Africa/Nairobi'],
      ['Johannesburg', 'South Africa', -26.2041, 28.0473, 'Africa/Johannesburg'], ['Cape Town', 'South Africa', -33.9249, 18.4241, 'Africa/Johannesburg'],
      ['Dubai', 'United Arab Emirates', 25.2048, 55.2708, 'Asia/Dubai'], ['Riyadh', 'Saudi Arabia', 24.7136, 46.6753, 'Asia/Riyadh'],
      ['Tehran', 'Iran', 35.6892, 51.389, 'Asia/Tehran'], ['Jerusalem', 'Israel', 31.7683, 35.2137, 'Asia/Jerusalem'],
      ['Tel Aviv', 'Israel', 32.0853, 34.7818, 'Asia/Jerusalem'], ['Karachi', 'Pakistan', 24.8607, 67.0011, 'Asia/Karachi'],
      ['Delhi', 'India', 28.7041, 77.1025, 'Asia/Kolkata'], ['Mumbai', 'India', 19.076, 72.8777, 'Asia/Kolkata'],
      ['Bengaluru', 'India', 12.9716, 77.5946, 'Asia/Kolkata'], ['Kolkata', 'India', 22.5726, 88.3639, 'Asia/Kolkata'],
      ['Kathmandu', 'Nepal', 27.7172, 85.324, 'Asia/Kathmandu'], ['Dhaka', 'Bangladesh', 23.8103, 90.4125, 'Asia/Dhaka'],
      ['Bangkok', 'Thailand', 13.7563, 100.5018, 'Asia/Bangkok'], ['Hanoi', 'Vietnam', 21.0278, 105.8342, 'Asia/Bangkok'],
      ['Ho Chi Minh City', 'Vietnam', 10.8231, 106.6297, 'Asia/Ho_Chi_Minh'], ['Singapore', 'Singapore', 1.3521, 103.8198, 'Asia/Singapore'],
      ['Kuala Lumpur', 'Malaysia', 3.139, 101.6869, 'Asia/Kuala_Lumpur'], ['Jakarta', 'Indonesia', -6.2088, 106.8456, 'Asia/Jakarta'],
      ['Manila', 'Philippines', 14.5995, 120.9842, 'Asia/Manila'], ['Hong Kong', 'China', 22.3193, 114.1694, 'Asia/Hong_Kong'],
      ['Beijing', 'China', 39.9042, 116.4074, 'Asia/Shanghai'], ['Shanghai', 'China', 31.2304, 121.4737, 'Asia/Shanghai'],
      ['Taipei', 'Taiwan', 25.033, 121.5654, 'Asia/Taipei'], ['Seoul', 'South Korea', 37.5665, 126.978, 'Asia/Seoul'],
      ['Tokyo', 'Japan', 35.6762, 139.6503, 'Asia/Tokyo'], ['Osaka', 'Japan', 34.6937, 135.5023, 'Asia/Tokyo'],
      ['Ulaanbaatar', 'Mongolia', 47.8864, 106.9057, 'Asia/Ulaanbaatar'], ['Sydney', 'Australia', -33.8688, 151.2093, 'Australia/Sydney'],
      ['Melbourne', 'Australia', -37.8136, 144.9631, 'Australia/Melbourne'], ['Brisbane', 'Australia', -27.4698, 153.0251, 'Australia/Brisbane'],
      ['Perth', 'Australia', -31.9505, 115.8605, 'Australia/Perth'], ['Adelaide', 'Australia', -34.9285, 138.6007, 'Australia/Adelaide'],
      ['Darwin', 'Australia', -12.4634, 130.8456, 'Australia/Darwin'], ['Alice Springs', 'Australia', -23.698, 133.8807, 'Australia/Darwin'],
      ['Auckland', 'New Zealand', -36.8485, 174.7633, 'Pacific/Auckland'], ['Wellington', 'New Zealand', -41.2865, 174.7762, 'Pacific/Auckland'],
      ['Christchurch', 'New Zealand', -43.5321, 172.6362, 'Pacific/Auckland'], ['Suva', 'Fiji', -18.1416, 178.4419, 'Pacific/Fiji'],
    ];
    function fold(s) {
      s = String(s || '').toLowerCase();
      return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s;
    }
    // Built-in places matching a query: name prefix first, then word starts, then anywhere.
    function searchCities(q, max) {
      q = fold(q).trim();
      max = max || 8;
      if (!q) return [];
      var scored = [];
      CITIES.forEach(function (c, i) {
        var n = fold(c[0]), r = fold(c[1]), s = -1;
        if (n.indexOf(q) === 0) s = 0;
        else if ((' ' + n).indexOf(' ' + q) >= 0) s = 1;
        else if (n.indexOf(q) >= 0) s = 2;
        else if (r.indexOf(q) === 0 || (' ' + r).indexOf(' ' + q) >= 0) s = 3;
        if (s >= 0) scored.push({ s: s, i: i });
      });
      scored.sort(function (a, b) { return a.s - b.s || a.i - b.i; });
      return scored.slice(0, max).map(function (x) {
        var c = CITIES[x.i];
        return { name: c[0], region: c[1], lat: c[2], lon: c[3], tz: c[4], source: 'city' };
      });
    }
    // A zone for a bare coordinate: the device's own if it fits the longitude, else Etc/GMT±n.
    function zoneForLon(lon, deviceTz, now) {
      var dev = deviceTz && validTz(deviceTz) ? deviceTz : 'UTC';
      var off = tzOffset(now || Date.now(), dev), solar = lon / 15 * 60;
      if (abs(off - solar) <= 150) return dev;
      var h = round(lon / 15);
      if (h === 0) return 'UTC';
      var z = 'Etc/GMT' + (h > 0 ? '-' : '+') + abs(h);   // POSIX sign: Etc/GMT-5 is UTC+5
      return validTz(z) ? z : dev;
    }
    function normLoc(o) {
      if (!o || typeof o !== 'object') return null;
      var lat = +o.lat, lon = +o.lon;
      if (!isFinite(lat) || !isFinite(lon) || abs(lat) > 90 || abs(lon) > 180) return null;
      return {
        name: String(o.name || (lat.toFixed(2) + ', ' + lon.toFixed(2))).slice(0, 80),
        region: String(o.region || o.admin || o.country || '').slice(0, 60),
        lat: round(lat * 1e4) / 1e4, lon: round(lon * 1e4) / 1e4,
        tz: validTz(o.tz) ? o.tz : '', source: String(o.source || 'manual').slice(0, 12),
      };
    }

    // ---- formatting ----------------------------------------------------------------------------
    var COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    var COMPASS_WORD = { N: 'north', NE: 'northeast', E: 'east', SE: 'southeast', S: 'south', SW: 'southwest', W: 'west', NW: 'northwest' };
    function compass(az, eight) {
      if (eight) return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][round(n360(az) / 45) % 8];
      return COMPASS[round(n360(az) / 22.5) % 16];
    }
    function sexa(x, unitDiv) {
      var neg = x < 0, a = abs(x), d = floor(a), m = floor((a - d) * 60), s = round(((a - d) * 60 - m) * 60);
      if (s === 60) { s = 0; m++; }
      if (m === 60) { m = 0; d++; }
      return { neg: neg, d: d, m: m, s: s };
    }
    function fmtRA(raDeg) { var t = sexa(n360(raDeg) / 15); if (t.d === 24) t.d = 0; return t.d + 'h ' + p2(t.m) + 'm ' + p2(t.s) + 's'; }
    function fmtDec(dec) { var t = sexa(dec); return (t.neg ? '−' : '+') + t.d + '° ' + p2(t.m) + '′ ' + p2(t.s) + '″'; }
    function fmtDeg(x, dp) {
      var v = (round(x * Math.pow(10, dp || 0)) / Math.pow(10, dp || 0)).toFixed(dp || 0);
      if (/^-0(\.0+)?$/.test(v)) v = v.slice(1);
      return (v.charAt(0) === '-' ? '−' + v.slice(1) : v) + '°';
    }
    function fmtMag(m) { var v = m.toFixed(1); if (v === '-0.0') v = '0.0'; return v.charAt(0) === '-' ? '−' + v.slice(1) : v; }
    function grp(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
    function fmtLy(ly) {
      if (ly >= 1e6) return (ly / 1e6).toFixed(ly >= 1e7 ? 0 : 1).replace(/\.0$/, '') + ' million light-years';
      return grp(ly >= 100 ? round(ly / 10) * 10 : ly >= 10 ? round(ly) : round(ly * 10) / 10) + ' light-years';
    }
    function fmtAU(au) {
      var lm = au * AU_KM / 299792.458 / 60;
      var lt = lm < 120 ? round(lm * 10) / 10 + ' light-minutes' : (round(lm / 6) / 10) + ' light-hours';
      return (au < 10 ? au.toFixed(2) : au.toFixed(1)) + ' AU · ' + lt;
    }

    return {
      // constants & tiny helpers
      RAD: RAD, DEG: DEG, DAY: DAY, HOUR: HOUR, MIN: MIN, AU_KM: AU_KM, KM_PER_LY: KM_PER_LY, SYNODIC: SYNODIC,
      n360: n360, n180: n180, clamp: clamp,
      vec: vec, sph: sph, unit: unit, dot: dot, cross: cross, len: len, mulMV: mulMV, mulMM: mulMM, transpose: transpose, sep: sep, sepRaDec: sepRaDec,
      // time
      jdUT: jdUT, jdTT: jdTT, msOfJd: msOfJd, deltaT: deltaT, gmst: gmst, lst: lst, cent: cent,
      // frames
      precMatrix: precMatrix, obliquity: obliquity, eclToEq: eclToEq, eqToEcl: eqToEcl, horMatrix: horMatrix, horVec: horVec,
      altAzOf: altAzOf, eqToHor: eqToHor, horToEq: horToEq, frame: frame, precess: precess, toJ2000: toJ2000,
      // bodies
      sunCoords: sunCoords, moonCoords: moonCoords, moonPhaseAt: moonPhaseAt, phaseName: phaseName, nextPhase: nextPhase, moonInfo: moonInfo,
      PLANETS: PLANETS, PLANET_INFO: PLANET_INFO, helio: helio, kepler: kepler, planetCoords: planetCoords,
      SUN: SUN, MOON: MOON, placeOf: placeOf, riseAlt: riseAlt, altFn: altFn, crossings: crossings, maxima: maxima, pass: pass,
      // time zones & tonight
      validTz: validTz, wallParts: wallParts, tzOffset: tzOffset, zonedTime: zonedTime, nightStart: nightStart, intervals: intervals, tonight: tonight,
      // projection
      view: view, deviceView: deviceView,
      // data
      GREEK: GREEK, designation: designation, parseStars: parseStars, parseBounds: parseBounds, constellationAt: constellationAt,
      parseData: parseData, starKind: starKind, galToEq: galToEq, bvColor: bvColor, starRadius: starRadius,
      // places
      CITIES: CITIES, searchCities: searchCities, parseLatLon: parseLatLon, zoneForLon: zoneForLon, normLoc: normLoc, fold: fold,
      // formatting
      compass: compass, COMPASS_WORD: COMPASS_WORD, fmtRA: fmtRA, fmtDec: fmtDec, fmtDeg: fmtDeg, fmtMag: fmtMag, fmtLy: fmtLy, fmtAU: fmtAU, grp: grp,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // UI follows.
})();
