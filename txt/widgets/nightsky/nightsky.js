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
      if (y >= 1900 && y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * t * t * t * t; }
      if (y >= 1860 && y < 1900) {
        t = y - 1860;
        return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * Math.pow(t, 3) - 0.0004473624 * Math.pow(t, 4) + Math.pow(t, 5) / 233174;
      }
      if (y >= 1800 && y < 1860) {
        t = y - 1800;
        return 13.72 - 0.332447 * t + 0.0068612 * t * t + 0.0041116 * Math.pow(t, 3) - 0.00037436 * Math.pow(t, 4) +
          0.0000121272 * Math.pow(t, 5) - 0.0000001699 * Math.pow(t, 6) + 0.000000000875 * Math.pow(t, 7);
      }
      if (y >= 1700 && y < 1800) { t = y - 1700; return 8.83 + 0.1603 * t - 0.0059285 * t * t + 0.00013336 * Math.pow(t, 3) - Math.pow(t, 4) / 1174000; }
      if (y >= 1600 && y < 1700) { t = y - 1600; return 120 - 0.9808 * t - 0.01532 * t * t + Math.pow(t, 3) / 7129; }
      if (y >= 500 && y < 1600) {
        u = (y - 1000) / 100;
        return 1574.2 - 556.01 * u + 71.23472 * u * u + 0.319781 * Math.pow(u, 3) - 0.8503463 * Math.pow(u, 4) - 0.005050998 * Math.pow(u, 5) + 0.0083572073 * Math.pow(u, 6);
      }
      if (y >= -500 && y < 500) {
        u = y / 100;
        return 10583.6 - 1014.41 * u + 33.78311 * u * u - 5.952053 * Math.pow(u, 3) - 0.1798452 * Math.pow(u, 4) + 0.022174192 * Math.pow(u, 5) + 0.0090316521 * Math.pow(u, 6);
      }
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
      var t1 = guess - tzOffset(guess, tz) * MIN, t2 = guess - tzOffset(t1, tz) * MIN;
      var at = function (t) { var w = wallParts(t, tz); return w.h === h && w.mi === mi; };
      if (at(t2)) return t2;
      if (at(t1)) return t1;
      return Math.max(t1, t2);   // the clock skips this time (spring forward): the moment just after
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
          mag: +d[5] < 50 ? +d[5] : null, ly: +d[6] || 0, desc: String(d[7] || ''), v: vec(+d[3], +d[4]) });   // 99 = no magnitude (dark nebula)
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
      var f = Math.pow(10, dp || 0), v = ((x < 0 ? -1 : 1) * round(abs(x) * f) / f).toFixed(dp || 0);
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

  // =========================================================================
  // UI
  // =========================================================================
  var Cade = window.Cade, M = Model, PI = Math.PI;
  Cade.loadCSS('nightsky.css');
  var DATA_URL = Cade.asset('nightsky-data.js');
  function esc(s) {
    s = String(s == null ? '' : s);
    return Cade.escapeHtml ? Cade.escapeHtml(s) : s.replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }
  var PANEL_ID = 'nightsky-panel', PREF_KEY = 'cade-nightsky', GEO_KEY = 'cade-geo-location';
  var HOUR = M.HOUR, MIN = M.MIN, RAD = M.RAD, clamp = M.clamp;
  var LAYERS = [
    ['lines', 'Constellation lines', true],
    ['names', 'Constellation names', true],
    ['starNames', 'Star names', true],
    ['faint', 'Fainter stars', true, 'Down to magnitude 5 — what a dark country sky shows'],
    ['dso', 'Clusters, nebulae & galaxies', true],
    ['milky', 'Milky Way', true],
    ['ecl', 'Ecliptic', true, 'The Sun’s yearly path; the Moon and planets stay near it'],
    ['grid', 'Altitude & azimuth grid', false],
  ];
  var FACINGS = [180, 270, 0, 90];
  var FACE_NAME = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  var PLAY_RATE = HOUR / 1000;   // one hour of sky per second
  var DESC = {
    sun: 'Our star, about 150 million km away. Never look at it directly, and never through binoculars or a telescope.',
    moon: 'Earth’s only natural satellite. It keeps the same face toward us, and its phase follows the angle between it and the Sun.',
    mercury: 'The smallest planet and the closest to the Sun, so it is only ever seen low in twilight, soon after sunset or before sunrise.',
    venus: 'Wrapped in bright white clouds — the brightest point of light in the sky, the “evening star” or “morning star.”',
    mars: 'The red planet. Its brightness swings widely as Earth overtakes it about every 26 months.',
    jupiter: 'The largest planet. Steady binoculars show up to four of its moons lined up beside it.',
    saturn: 'The ringed planet. A small telescope shows the rings and its biggest moon, Titan.',
    uranus: 'An ice giant tipped on its side, right at the edge of naked-eye visibility under very dark skies.',
    neptune: 'The outermost planet — always too faint for the eye; binoculars show a dim blue-gray star.',
  };
  var PHASE_EMOJI = {
    'New Moon': '🌑', 'Waxing Crescent': '🌒', 'First Quarter': '🌓', 'Waxing Gibbous': '🌔',
    'Full Moon': '🌕', 'Waning Gibbous': '🌖', 'Last Quarter': '🌗', 'Waning Crescent': '🌘',
  };
  var SVG = {
    red: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2.6" fill="currentColor"/></svg>',
    layers: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M8 2.2 14.2 5.4 8 8.6 1.8 5.4Z"/><path d="M1.8 8.2 8 11.4 14.2 8.2"/><path d="M1.8 10.9 8 14.1 14.2 10.9"/></svg>',
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.8v10.4L13 8z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="3" width="3.2" height="10" rx="0.8" fill="currentColor"/><rect x="9.3" y="3" width="3.2" height="10" rx="0.8" fill="currentColor"/></svg>',
  };

  // ---- data (lazy) ------------------------------------------------------------------------
  var DATA = null, dataP = null, MWB = null;
  function loadData() {
    if (DATA) return Promise.resolve(DATA);
    if (!dataP) {
      dataP = new Promise(function (resolve, reject) {
        if (window.__nightskyData) { resolve(window.__nightskyData); return; }
        var s = document.createElement('script');
        s.src = DATA_URL; s.async = true;
        s.onload = function () { if (window.__nightskyData) resolve(window.__nightskyData); else reject(new Error('The star catalog didn’t load.')); };
        s.onerror = function () { s.remove(); reject(new Error('Couldn’t load the star catalog' + (navigator.onLine === false ? ' (you’re offline)' : '') + '.')); };
        document.head.appendChild(s);
      }).then(function (raw) {
        var d = M.parseData(raw);
        d.index = {};
        d.stars.forEach(function (s, i) {
          d.index[s.hr] = i;
          // the eye sees little color in faint stars: fade their tint toward white
          var c = M.bvColor(s.bv), w = clamp((s.mag - 1.5) / 3, 0, 0.55);
          s.rgb = [0, 1, 2].map(function (j) { return Math.round(c[j] + (245 - c[j]) * w); });
        });
        d.order = d.stars.map(function (s, i) { return i; }).sort(function (a, b) { return d.stars[b].mag - d.stars[a].mag; });
        d.figIdx = d.figures.map(function (fg) { return fg.lines.map(function (pl) { return pl.map(function (hr) { return d.index[hr]; }); }); });
        DATA = d;
        return d;
      }, function (e) { dataP = null; throw e; });
    }
    return dataP;
  }
  // The Milky Way as stacked soft bands (wide to narrow), plus the bulge toward Sagittarius.
  function mwBands() {
    if (MWB) return MWB;
    var mk = function (l0, l1, w, a) {
      var lo = [], hi = [];
      for (var l = l0; l <= l1; l += 4) { lo.push(M.galToEq(l, -w)); hi.push(M.galToEq(l, w)); }
      return { lo: lo, hi: hi, a: a };
    };
    MWB = [mk(0, 360, 20, 0.02), mk(0, 360, 13, 0.028), mk(0, 360, 7.5, 0.034), mk(0, 360, 3.5, 0.03), mk(-52, 52, 11, 0.03), mk(-36, 36, 6, 0.035)];
    return MWB;
  }

  // ---- prefs & place ------------------------------------------------------------------------
  function deviceTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } }
  function readJSON(k) { try { return JSON.parse(Cade.store.get(k) || 'null'); } catch (e) { return null; } }
  function loadPrefs() {
    var p = readJSON(PREF_KEY) || {}, pl = p.layers || {}, layers = {};
    LAYERS.forEach(function (l) { layers[l[0]] = typeof pl[l[0]] === 'boolean' ? pl[l[0]] : l[2]; });
    return { loc: M.normLoc(p.loc), layers: layers, red: p.red === true, facing: FACINGS.indexOf(p.facing) >= 0 ? p.facing : null };
  }
  function savePrefs() {
    if (!S) return;
    try { Cade.store.set(PREF_KEY, JSON.stringify({ loc: S.ownLoc, layers: S.layers, red: S.red, facing: S.facingAuto ? null : S.facing })); } catch (e) {}
  }
  function sharedLoc() {
    var g = readJSON(GEO_KEY);
    if (!g) return null;
    return M.normLoc({ name: g.name, region: [g.admin, g.country].filter(Boolean).join(', '), lat: g.lat, lon: g.lon, tz: g.tz, source: 'shared' });
  }
  function guessLoc() {
    var tz = deviceTz(), c = null, i;
    for (i = 0; i < M.CITIES.length; i++) if (M.CITIES[i][4] === tz) { c = M.CITIES[i]; break; }
    if (!c) for (i = 0; i < M.CITIES.length; i++) if (M.CITIES[i][0] === 'London') { c = M.CITIES[i]; break; }
    return { name: c[0], region: c[1], lat: c[2], lon: c[3], tz: c[4], source: 'guess' };
  }
  function tzOf(loc) { return loc.tz && M.validTz(loc.tz) ? loc.tz : M.zoneForLon(loc.lon, deviceTz()); }
  function nearestCity(lat, lon) {
    var best = null;
    M.CITIES.forEach(function (c) {
      var d = M.sep(M.vec(lon, lat), M.vec(c[3], c[2])) * 111.2;
      if (!best || d < best.d) best = { c: c, d: d };
    });
    return best;
  }
  function fmtLatLon(lat, lon) {
    return Math.abs(lat).toFixed(2) + '° ' + (lat < 0 ? 'S' : 'N') + ', ' + Math.abs(lon).toFixed(2) + '° ' + (lon < 0 ? 'W' : 'E');
  }

  // ---- formatting ---------------------------------------------------------------------------
  var fmtCache = {};
  function fmt(ms, tz, key, o) {
    var k = tz + '|' + key, f = fmtCache[k];
    if (!f) {
      try { f = new Intl.DateTimeFormat(undefined, Object.assign({ timeZone: tz }, o)); } catch (e) { f = new Intl.DateTimeFormat(undefined, o); }
      fmtCache[k] = f;
    }
    return f.format(new Date(ms));
  }
  function hm(ms, tz) { return ms == null ? '—' : fmt(ms, tz, 'hm', { hour: 'numeric', minute: '2-digit' }); }
  function md(ms, tz) { return fmt(ms, tz, 'md', { month: 'short', day: 'numeric' }); }
  function sameDay(a, b, tz) { var x = M.wallParts(a, tz), y = M.wallParts(b, tz); return x.y === y.y && x.m === y.m && x.d === y.d; }
  // "9:38 PM", or "Wed 9:38 PM" when it falls on another day than ref.
  function hmd(ms, tz, ref) {
    if (ms == null) return '—';
    return (sameDay(ms, ref, tz) ? '' : fmt(ms, tz, 'wk', { weekday: 'short' }) + ' ') + hm(ms, tz);
  }
  function tzName(ms, tz) {
    try {
      var f = fmtCache[tz + '|tzn'] || (fmtCache[tz + '|tzn'] = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }));
      var p = f.formatToParts(new Date(ms)).filter(function (x) { return x.type === 'timeZoneName'; })[0];
      return p ? p.value : tz;
    } catch (e) { return tz; }
  }
  function dur(ms) { var m = Math.round(ms / MIN), h = Math.floor(m / 60); return h + 'h ' + (m % 60 < 10 ? '0' : '') + (m % 60) + 'm'; }
  function pct(x) { var v = Math.round(x * 100); return (v === 0 && x > 0 ? '<1' : v === 100 && x < 1 ? '>99' : v) + '%'; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function prettyId(id) { return String(id).replace(/^(NGC|IC|Cr)(\d)/, '$1 $2'); }
  function azText(az) { return Math.round(az) % 360 + '° ' + M.compass(az); }

  // ---- state ------------------------------------------------------------------------------
  var S = null;
  function panel() { return document.getElementById(PANEL_ID); }
  function winOf() { return (S && S.p.ownerDocument && S.p.ownerDocument.defaultView) || window; }
  function isPhone() { return S.mode === 'phone'; }
  function baseR() { return Math.max(40, Math.min(S.W, S.H) / 2 - 20); }

  function requestDraw() {
    if (!S || S.drawReq) return;
    var st = S;
    S.drawReq = winOf().requestAnimationFrame(function () { if (S === st) { S.drawReq = 0; draw(); } });
  }
  function colors() {
    if (S.colors && Date.now() - S.colorsAt < 2000) return S.colors;
    var cs = winOf().getComputedStyle(S.p), g = function (n, d) { return cs.getPropertyValue(n).trim() || d; };
    S.colors = {
      text: g('--text', '#222'), muted: g('--text-muted', '#666'), faint: g('--text-faint', '#999'),
      border: g('--border', '#ddd'), accent: g('--accent', '#5a8'), font: cs.fontFamily || 'system-ui, sans-serif',
    };
    S.colorsAt = Date.now();
    return S.colors;
  }
  function sizeCanvas() {
    var cv = S.cv, w = S.stage.clientWidth, h = S.stage.clientHeight;
    var dpr = Math.min(3, winOf().devicePixelRatio || 1);
    if (!w || !h) return;   // hidden (Tonight tab, minimized): keep the last real size
    if (w === S.W && h === S.H && dpr === S.dpr) return;
    S.W = w; S.H = h; S.dpr = dpr;
    cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
    clampPan();
  }
  function clampPan() {
    var m = baseR() * S.zoom;
    S.panX = clamp(S.panX, -m, m); S.panY = clamp(S.panY, -m, m);
  }
  function curView() {
    var W = S.W, H = S.H;
    if (isPhone() && S.dv) {
      return M.view({ fwd: S.dv.fwd, up: S.dv.up, k: Math.min(W, H) / 2 / (2 * Math.tan(20 * RAD)) * S.pzoom, cx: W / 2, cy: H / 2 });
    }
    var a = S.facing * RAD;
    return M.view({ fwd: [0, 0, 1], up: [-Math.sin(a), -Math.cos(a), 0], k: baseR() / 2 * S.zoom, cx: W / 2 + S.panX, cy: H / 2 + S.panY });
  }

  // ---- drawing ------------------------------------------------------------------------------
  var SKY = [[-18, [4, 7, 19]], [-12, [9, 15, 38]], [-6, [22, 34, 74]], [-2, [48, 66, 118]], [3, [82, 120, 182]], [15, [100, 146, 210]]];
  function lerpStops(stops, x) {
    if (x <= stops[0][0]) return stops[0][1];
    for (var i = 1; i < stops.length; i++) {
      if (x <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i], t = (x - a[0]) / (b[0] - a[0]);
        return [0, 1, 2].map(function (j) { return Math.round(a[1][j] + (b[1][j] - a[1][j]) * t); });
      }
    }
    return stops[stops.length - 1][1];
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : Math.round(a * 1000) / 1000) + ')'; }
  function far(p) { return !p || p[0] < -2e4 || p[0] > 2e4 || p[1] < -2e4 || p[1] > 2e4; }
  function strokePath(ctx, V, hs, maxJump) {
    ctx.beginPath();
    var pen = false, last = null;
    for (var i = 0; i < hs.length; i++) {
      var p = V.project(hs[i]);
      if (far(p)) { pen = false; continue; }
      if (pen && Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) > maxJump) pen = false;
      if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      pen = true; last = p;
    }
    ctx.stroke();
  }
  function mulH(Mx, v) { return [Mx[0] * v[0] + Mx[1] * v[1] + Mx[2] * v[2], Mx[3] * v[0] + Mx[4] * v[1] + Mx[5] * v[2], Mx[6] * v[0] + Mx[7] * v[1] + Mx[8] * v[2]]; }

  function drawMoon(ctx, x, y, r, frac, angle, red) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * PI);
    ctx.fillStyle = 'rgba(52,56,72,0.95)'; ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r, -PI / 2, PI / 2, false);
    ctx.ellipse(0, 0, Math.max(0.01, r * Math.abs(1 - 2 * frac)), r, 0, PI / 2, -PI / 2, frac < 0.5);
    ctx.closePath();
    ctx.fillStyle = '#f4efdf'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * PI);
    ctx.strokeStyle = 'rgba(240,235,220,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  function drawDso(ctx, d, x, y, a) {
    ctx.strokeStyle = 'rgba(150,215,195,' + a + ')'; ctx.lineWidth = 1;
    ctx.beginPath();
    var k = d.kind.toLowerCase();
    if (/galaxy|cloud/.test(k) && !/star cloud/.test(k)) { ctx.ellipse(x, y, 6, 3, -0.5, 0, 2 * PI); ctx.stroke(); }
    else if (/globular/.test(k)) {
      ctx.arc(x, y, 4.2, 0, 2 * PI); ctx.moveTo(x - 4.2, y); ctx.lineTo(x + 4.2, y); ctx.moveTo(x, y - 4.2); ctx.lineTo(x, y + 4.2); ctx.stroke();
    } else if (/nebula/.test(k)) {
      if (/dark/.test(k)) { ctx.setLineDash([1.5, 2]); ctx.arc(x, y, 5, 0, 2 * PI); ctx.stroke(); ctx.setLineDash([]); }
      else if (/planetary/.test(k)) { ctx.arc(x, y, 3.2, 0, 2 * PI); ctx.moveTo(x + 5.5, y); ctx.lineTo(x + 3.2, y); ctx.moveTo(x - 5.5, y); ctx.lineTo(x - 3.2, y); ctx.stroke(); }
      else { ctx.rect(x - 4, y - 4, 8, 8); ctx.stroke(); }
    } else { ctx.setLineDash([2, 2]); ctx.arc(x, y, 5, 0, 2 * PI); ctx.stroke(); ctx.setLineDash([]); }
  }

  function draw() {
    if (!S || !S.cv.isConnected) return;
    sizeCanvas();
    var W = S.W, H = S.H;
    if (W < 20 || H < 20) return;
    var ctx = S.ctx, C = colors(), phone = isPhone(), red = S.red, D = S.data;
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    if (red) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    var f = M.frame(S.t, S.loc.lat, S.loc.lon), V = curView();
    S.V = V;
    var sun = M.placeOf(M.SUN, f), moon = M.placeOf(M.MOON, f);
    var night = clamp(-sun.alt / 12, 0, 1), dimA = 0.3 + 0.7 * night;
    var R = 2 * V.k, zoomEff = V.k / (baseR() / 2), font = C.font;
    var maxJump = (W + H) * 1.5;
    var hits = [], labels = [];
    var vis = function (h) { return phone || h[2] > -0.01; };
    var onScreen = function (p, m) { return p[0] > -m && p[0] < W + m && p[1] > -m && p[1] < H + m; };

    ctx.save();
    if (!phone) { ctx.beginPath(); ctx.arc(V.cx, V.cy, R, 0, 2 * PI); ctx.clip(); }
    ctx.fillStyle = rgba(lerpStops(SKY, sun.alt)); ctx.fillRect(0, 0, W, H);
    // glow toward the Sun: twilight orange, or a pale daytime bloom
    if (sun.alt > -18) {
      var gp = V.project(M.horVec(Math.max(0, sun.alt), sun.az));
      if (gp && !far(gp)) {
        var ga = sun.alt < 0 ? 0.42 * (1 + sun.alt / 18) : 0.2, gc = sun.alt < 0 ? [255, 150, 90] : [255, 238, 200];
        var g = ctx.createRadialGradient(gp[0], gp[1], 0, gp[0], gp[1], phone ? Math.max(W, H) : R * 1.15);
        g.addColorStop(0, rgba(gc, ga)); g.addColorStop(0.45, rgba(gc, ga * 0.35)); g.addColorStop(1, rgba(gc, 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
    }
    // Milky Way
    if (S.layers.milky && night > 0.35) {
      var ma = (night - 0.35) / 0.65;
      ctx.fillStyle = 'rgb(190,205,255)';
      mwBands().forEach(function (b) {
        var L = b.lo.map(function (v) { return V.project(mulH(f.M, v)); }), U = b.hi.map(function (v) { return V.project(mulH(f.M, v)); });
        ctx.globalAlpha = b.a * ma;
        ctx.beginPath();
        for (var i = 0; i + 1 < L.length; i++) {
          var a = L[i], c = L[i + 1], d = U[i + 1], e = U[i];
          if (far(a) || far(c) || far(d) || far(e)) continue;
          if (Math.abs(a[0] - d[0]) + Math.abs(a[1] - d[1]) > maxJump) continue;
          ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath();
        }
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    // alt-az grid
    if (S.layers.grid) {
      ctx.strokeStyle = 'rgba(150,170,225,' + (0.16 + 0.1 * night) + ')'; ctx.lineWidth = 1;
      var alt, az, pts;
      for (alt = phone ? -60 : 15; alt <= 75; alt += 15) {
        if (alt === 0) continue;
        pts = []; for (az = 0; az <= 360; az += 4) pts.push(M.horVec(alt, az));
        strokePath(ctx, V, pts, maxJump);
      }
      for (az = 0; az < 360; az += 30) {
        pts = []; for (alt = phone ? -88 : 0; alt <= 88; alt += 4) pts.push(M.horVec(alt, az));
        strokePath(ctx, V, pts, maxJump);
      }
    }
    // ecliptic
    if (S.layers.ecl) {
      var ep = [];
      for (var el = 0; el <= 360; el += 3) { var q = M.eclToEq(el, 0, f.eps); ep.push(mulH(f.H, M.vec(q.ra, q.dec))); }
      ctx.setLineDash([5, 5]); ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(236,190,120,' + (0.25 + 0.25 * night) + ')';
      strokePath(ctx, V, ep, maxJump);
      ctx.setLineDash([]);
    }

    var selFig = S.sel && S.sel.type === 'con' ? S.sel : null;
    if (D) {
      var st = D.stars, n = st.length, i, j;
      if (!S.px || S.px.length !== n) { S.px = new Float32Array(n); S.py = new Float32Array(n); S.pz = new Float32Array(n); }
      var px = S.px, py = S.py, pz = S.pz, Mm = f.M, r = V.r, u = V.u, fw = V.f, k2 = 2 * V.k, cx = V.cx, cy = V.cy;
      for (i = 0; i < n; i++) {
        var v = st[i].v;
        var hx = Mm[0] * v[0] + Mm[1] * v[1] + Mm[2] * v[2], hy = Mm[3] * v[0] + Mm[4] * v[1] + Mm[5] * v[2], hz = Mm[6] * v[0] + Mm[7] * v[1] + Mm[8] * v[2];
        var Z = hx * fw[0] + hy * fw[1] + hz * fw[2];
        if (Z < -0.9) { px[i] = NaN; continue; }
        var s = k2 / (1 + Z);
        px[i] = cx + (hx * r[0] + hy * r[1] + hz * r[2]) * s;
        py[i] = cy - (hx * u[0] + hy * u[1] + hz * u[2]) * s;
        pz[i] = hz;
      }
      var seg = function (a, b) {
        if (a == null || b == null) return;
        var xa = px[a], xb = px[b];
        if (xa !== xa || xb !== xb) return;
        if (!phone && pz[a] < -0.12 && pz[b] < -0.12) return;
        if (Math.abs(xa - xb) + Math.abs(py[a] - py[b]) > maxJump) return;
        ctx.moveTo(xa, py[a]); ctx.lineTo(xb, py[b]);
      };
      // constellation figures
      if (S.layers.lines) {
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(128,160,232,' + (0.48 * dimA) + ')';
        ctx.beginPath();
        D.figIdx.forEach(function (fig, fi) {
          if (selFig && D.figures[fi] === selFig) return;
          fig.forEach(function (pl) { for (var q = 1; q < pl.length; q++) seg(pl[q - 1], pl[q]); });
        });
        ctx.stroke();
      }
      if (selFig) {
        var sfi = D.figures.indexOf(selFig);
        if (sfi >= 0) {
          ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(178,206,255,0.95)';
          ctx.beginPath();
          D.figIdx[sfi].forEach(function (pl) { for (var q = 1; q < pl.length; q++) seg(pl[q - 1], pl[q]); });
          ctx.stroke();
        }
      }
      if (S.layers.names || selFig) {
        D.figures.forEach(function (fg) {
          if (!S.layers.names && fg !== selFig) return;
          var h = mulH(f.M, fg.label);
          if (!phone && h[2] < 0.04) return;
          var p = V.project(h);
          if (!p || !onScreen(p, 0)) return;
          labels.push({ text: fg.name.toUpperCase(), x: p[0], y: p[1], r: 0, center: true, spaced: true, size: 9, weight: 600,
            color: fg === selFig ? 'rgba(200,220,255,0.98)' : 'rgba(158,184,245,' + (0.32 + 0.4 * night) + ')', pri: fg === selFig ? 1 : 60, o: fg });
        });
      }
      // stars
      var lim = Math.min(S.layers.faint ? 5.0 : 3.6, 1.3 + 3.9 * night);
      var nameLim = 1.6 + 1.5 * Math.log(Math.max(1, zoomEff)) / Math.LN2;
      for (var oi = 0; oi < D.order.length; oi++) {
        i = D.order[oi];
        var sr = st[i];
        if (sr.mag > lim) continue;
        var x = px[i];
        if (x !== x || (!phone && pz[i] < -0.005)) continue;
        var y = py[i];
        if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
        var rad = M.starRadius(sr.mag, zoomEff), c = sr.rgb;
        var al = dimA * clamp((lim - sr.mag) / 0.8 + 0.3, 0.3, 1);
        if (sr.mag < 1.5 && night > 0.4) {
          var gg = ctx.createRadialGradient(x, y, 0, x, y, rad * 3.4);
          gg.addColorStop(0, rgba(c, 0.32 * al)); gg.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, rad * 3.4, 0, 2 * PI); ctx.fill();
        }
        ctx.fillStyle = rgba(c, al);
        ctx.beginPath(); ctx.arc(x, y, rad, 0, 2 * PI); ctx.fill();
        hits.push({ x: x, y: y, r: rad, o: sr, w: sr.mag });
        if (S.layers.starNames && sr.name && sr.mag < nameLim) {
          labels.push({ text: sr.name, x: x, y: y, r: rad, size: 10, weight: 400, color: 'rgba(222,228,246,' + (0.45 + 0.4 * night) + ')', pri: 20 + sr.mag, o: sr });
        }
      }
      // deep-sky objects
      if (S.layers.dso) {
        D.dsos.forEach(function (d) {
          var h = mulH(f.M, d.v);
          if (!vis(h)) return;
          var p = V.project(h);
          if (!p || !onScreen(p, 8)) return;
          var a = (0.35 + 0.45 * night);
          drawDso(ctx, d, p[0], p[1], a);
          var dm = d.mag == null ? 6 : d.mag;
          hits.push({ x: p[0], y: p[1], r: 5, o: d, w: dm + 1.5 });
          var txt = zoomEff >= 2.5 || !/^M\d+$/.test(d.id) ? d.name : d.id;
          if (zoomEff < 2.5 && !/^M\d+$/.test(d.id) && txt.length > 14) txt = prettyId(d.id);
          labels.push({ text: txt, x: p[0], y: p[1], r: 5, size: 9.5, weight: 400, color: 'rgba(150,215,195,' + a + ')', pri: 70 + dm, o: d });
        });
      }
    }

    // planets, Moon, Sun
    M.PLANETS.forEach(function (id) {
      var body = { type: 'planet', id: id }, o = M.placeOf(body, f);
      if (!vis(o.h)) return;
      var p = V.project(o.h);
      if (!p || !onScreen(p, 12)) return;
      var info = M.PLANET_INFO[id], rad = clamp(M.starRadius(o.mag, zoomEff) * 0.95 + 0.8, 2.4, 7);
      if (id === 'saturn') {
        ctx.strokeStyle = 'rgba(240,212,138,0.85)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], rad * 2, rad * 0.75, -0.35, 0, 2 * PI); ctx.stroke();
      }
      ctx.fillStyle = info.color;
      ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 2 * PI); ctx.fill();
      hits.push({ x: p[0], y: p[1], r: rad, o: body, w: o.mag - 4 });
      labels.push({ text: info.name, x: p[0], y: p[1], r: id === 'saturn' ? rad * 2 : rad, size: 10.5, weight: 600, color: info.color, pri: 5, o: body });
    });
    if (vis(moon.h)) {
      var mp = V.project(moon.h);
      if (mp && onScreen(mp, 30)) {
        var mr = clamp(6.5 * Math.pow(zoomEff, 0.5), 6.5, 22);
        var sv = sun.h, mv = moon.h, dd = M.dot(sv, mv);
        var tan = M.unit([sv[0] - dd * mv[0], sv[1] - dd * mv[1], sv[2] - dd * mv[2]]);
        var q2 = V.project(M.unit([mv[0] + 0.01 * tan[0], mv[1] + 0.01 * tan[1], mv[2] + 0.01 * tan[2]]));
        var ang = q2 ? Math.atan2(q2[1] - mp[1], q2[0] - mp[0]) : 0;
        drawMoon(ctx, mp[0], mp[1], mr, moon.phase.fraction, ang, red);
        hits.push({ x: mp[0], y: mp[1], r: mr, o: M.MOON, w: -20 });
        labels.push({ text: 'Moon', x: mp[0], y: mp[1], r: mr, size: 10.5, weight: 600, color: '#efe9d6', pri: 3, o: M.MOON });
      }
    }
    if (vis(sun.h)) {
      var sp = V.project(sun.h);
      if (sp && onScreen(sp, 40)) {
        var srr = clamp(7 * Math.pow(zoomEff, 0.35), 7, 16);
        var sg = ctx.createRadialGradient(sp[0], sp[1], srr * 0.6, sp[0], sp[1], srr * 4);
        sg.addColorStop(0, 'rgba(255,214,110,0.55)'); sg.addColorStop(1, 'rgba(255,214,110,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sp[0], sp[1], srr * 4, 0, 2 * PI); ctx.fill();
        ctx.fillStyle = '#ffd56b'; ctx.beginPath(); ctx.arc(sp[0], sp[1], srr, 0, 2 * PI); ctx.fill();
        hits.push({ x: sp[0], y: sp[1], r: srr, o: M.SUN, w: -20 });
        labels.push({ text: 'Sun', x: sp[0], y: sp[1], r: srr, size: 10.5, weight: 600, color: '#ffd98a', pri: 2, o: M.SUN });
      }
    }
    // selection ring
    var selP = selectionPoint(f, V);
    if (selP) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(selP[0], selP[1], selP[2] + 6, 0, 2 * PI); ctx.stroke();
    }
    // phone mode: the ground, the horizon and its compass points
    if (phone) drawGround(ctx, V, W, H, labels, night);
    ctx.restore();

    // all-sky chart: horizon ring and compass points around it
    var reserved = [];
    if (!phone) {
      ctx.strokeStyle = C.faint; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(V.cx, V.cy, R, 0, 2 * PI); ctx.stroke();
      for (var a8 = 0; a8 < 360; a8 += 45) {
        var hp = V.project(M.horVec(0, a8));
        if (!hp) continue;
        var dx = hp[0] - V.cx, dy = hp[1] - V.cy, dl = Math.sqrt(dx * dx + dy * dy) || 1, main = a8 % 90 === 0;
        var lx = hp[0] + dx / dl * (main ? 10 : 9), ly = hp[1] + dy / dl * (main ? 10 : 9);
        if (!onScreen([lx, ly], -4)) continue;
        var t8 = M.compass(a8, true);
        ctx.font = (main ? '700 11px ' : '500 9px ') + font;
        ctx.fillStyle = main ? (a8 === 0 ? C.accent : C.muted) : C.faint;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(t8, lx, ly);
        reserved.push([lx - 8, ly - 7, 16, 14]);
      }
    }
    placeLabels(ctx, labels, reserved, V, phone, R, font, W, H);

    if (red) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#ff2b1d'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    S.hits = hits;
    if (phone && S.el.btext) {
      var fa = M.altAzOf(V.f);
      S.el.btext.textContent = 'Facing ' + M.compass(fa.az) + ' · ' + Math.round(fa.alt) + '° ' + (fa.alt >= 0 ? 'up' : 'down');
    }
  }

  function selectionPoint(f, V) {
    var o = S.sel;
    if (!o || o.type === 'con') return null;
    if (o.type === 'star' && S.data && S.data.index[o.hr] != null) {
      var i = S.data.index[o.hr];
      if (S.px[i] !== S.px[i] || (!isPhone() && S.pz[i] < -0.005)) return null;
      return [S.px[i], S.py[i], M.starRadius(o.mag, V.k / (baseR() / 2))];
    }
    var pl = M.placeOf(o, f);
    if (!isPhone() && pl.alt < -0.5) return null;
    var p = V.project(pl.h);
    if (!p) return null;
    return [p[0], p[1], o.type === 'moon' ? 9 : o.type === 'sun' ? 8 : 4];
  }

  function drawGround(ctx, V, W, H, labels, night) {
    var fa = M.altAzOf(V.f), fz = V.f[2];
    var A = V.project(M.horVec(0, fa.az)), B = V.project(M.horVec(0, fa.az + 90)), Cc = V.project(M.horVec(0, fa.az - 90));
    var ground = 'rgba(14,18,14,0.74)', line = 'rgba(190,205,180,0.55)';
    ctx.beginPath();
    var cx = null, cy, rr;
    if (A && B && Cc) {
      var ax = A[0], ay = A[1], bx = B[0], by = B[1], qx = Cc[0], qy = Cc[1];
      var d = 2 * (ax * (by - qy) + bx * (qy - ay) + qx * (ay - by));
      if (Math.abs(d) > 1e-6) {
        cx = ((ax * ax + ay * ay) * (by - qy) + (bx * bx + by * by) * (qy - ay) + (qx * qx + qy * qy) * (ay - by)) / d;
        cy = ((ax * ax + ay * ay) * (qx - bx) + (bx * bx + by * by) * (ax - qx) + (qx * qx + qy * qy) * (bx - ax)) / d;
        rr = Math.sqrt((ax - cx) * (ax - cx) + (ay - cy) * (ay - cy));
        if (rr > 5e4) cx = null;
      }
    }
    if (cx != null) {
      if (fz < 0) ctx.arc(cx, cy, rr, 0, 2 * PI);
      else { ctx.rect(0, 0, W, H); ctx.arc(cx, cy, rr, 0, 2 * PI, true); }
      ctx.fillStyle = ground; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 2 * PI);
    } else if (B && Cc) {
      var G = V.project(M.horVec(-10, fa.az)) || [W / 2, H];
      var lx = Cc[0] - B[0], ly = Cc[1] - B[1], ll = Math.sqrt(lx * lx + ly * ly) || 1;
      lx /= ll; ly /= ll;
      var nx = -ly, ny = lx;
      if ((G[0] - B[0]) * nx + (G[1] - B[1]) * ny < 0) { nx = -nx; ny = -ny; }
      var E = 1e4;
      ctx.moveTo(B[0] - lx * E, B[1] - ly * E); ctx.lineTo(B[0] + lx * E, B[1] + ly * E);
      ctx.lineTo(B[0] + lx * E + nx * E, B[1] + ly * E + ny * E); ctx.lineTo(B[0] - lx * E + nx * E, B[1] - ly * E + ny * E); ctx.closePath();
      ctx.fillStyle = ground; ctx.fill();
      ctx.beginPath(); ctx.moveTo(B[0] - lx * E, B[1] - ly * E); ctx.lineTo(B[0] + lx * E, B[1] + ly * E);
    }
    ctx.strokeStyle = line; ctx.lineWidth = 1.2; ctx.stroke();
    for (var az = 0; az < 360; az += 45) {
      var p = V.project(M.horVec(-3, az));
      if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
      labels.push({ text: M.compass(az, true), x: p[0], y: p[1], r: 0, center: true, size: az % 90 ? 10 : 12, weight: 700,
        color: az === 0 ? 'rgba(255,170,150,0.95)' : 'rgba(220,228,210,0.9)', pri: 0, fixed: true });
    }
  }

  var widthCache = {};
  function placeLabels(ctx, labels, placed, V, phone, R, font, W, H) {
    labels.sort(function (a, b) { return a.pri - b.pri; });
    var lblHits = [];
    var hitsAny = function (x, y, w, h) {
      if (x < 1 || y < 1 || x + w > W - 1 || y + h > H - 1) return true;
      if (!phone) {
        var cs = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
        for (var c = 0; c < 4; c++) { var dx = cs[c][0] - V.cx, dy = cs[c][1] - V.cy; if (dx * dx + dy * dy > (R - 2) * (R - 2)) return true; }
      }
      for (var i = 0; i < placed.length; i++) {
        var p = placed[i];
        if (x < p[0] + p[2] && x + w > p[0] && y < p[1] + p[3] && y + h > p[1]) return true;
      }
      return false;
    };
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    var hasLS = 'letterSpacing' in ctx;
    labels.forEach(function (L) {
      var f = L.weight + ' ' + L.size + 'px ' + font, key = f + (L.spaced ? '|s|' : '|') + L.text;
      ctx.font = f;
      if (hasLS) ctx.letterSpacing = L.spaced ? '0.9px' : '0px';
      var w = widthCache[key] || (widthCache[key] = ctx.measureText(L.text).width);
      var h = L.size + 2, gap = 3, cands;
      if (L.center) cands = [[L.x - w / 2, L.y - h / 2]];
      else cands = [[L.x + L.r + gap, L.y - h / 2], [L.x - L.r - gap - w, L.y - h / 2], [L.x - w / 2, L.y - L.r - gap - h], [L.x - w / 2, L.y + L.r + gap]];
      for (var c = 0; c < cands.length; c++) {
        var x = cands[c][0], y = cands[c][1];
        if (!L.fixed && hitsAny(x, y, w, h)) continue;
        placed.push([x - 1, y - 1, w + 2, h + 2]);
        ctx.fillStyle = L.color;
        ctx.fillText(L.text, x, y + h - 3);
        if (L.o && L.o.type === 'con') lblHits.push({ x: x - 4, y: y - 4, w: w + 8, h: h + 8, o: L.o });
        break;
      }
    });
    if (hasLS) ctx.letterSpacing = '0px';
    S.lblHits = lblHits;
  }

  // ---- hit testing & selection ------------------------------------------------------------
  // The object under a tap: the nearest (brightness-weighted) dot within reach; a constellation's
  // name wins unless the tap is right on a dot.
  function hitTest(x, y, touch) {
    var slop = touch ? 20 : 11, best = null, bestScore = 1e9, bestGap = 1e9;
    (S.hits || []).forEach(function (h) {
      var dx = h.x - x, dy = h.y - y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > h.r + slop) return;
      var sc = d - h.r * 0.5 + h.w * 2.2;
      if (sc < bestScore) { bestScore = sc; best = h.o; bestGap = d - h.r; }
    });
    var lh = S.lblHits || [];
    for (var i = 0; i < lh.length; i++) {
      var b = lh[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h && (!best || bestGap > 3)) return b.o;
    }
    return best;
  }
  function sameObj(a, b) { return !!a && !!b && a.type === b.type && a.id === b.id; }
  function select(o, opts) {
    // closing the card puts back a nudge the chart made for it (unless the view was moved since)
    var n = S.nudge;
    S.nudge = null;
    if (n && S.panY === n.to && S.panX === n.x && S.zoom === n.zoom) S.panY = n.from;
    S.sel = o || null;
    S.passKey = '';
    closeSheet();
    renderInfo(true);
    if (o && !(opts && opts.noNudge)) ensureVisible(o);
    requestDraw();
  }
  function visibleH() {
    var info = S.stage.querySelector('.ns-info');
    return S.H - (info ? info.offsetHeight : 0);
  }
  function screenPos(o) {
    var f = M.frame(S.t, S.loc.lat, S.loc.lon), V = curView();
    var body = o.type === 'con' ? { type: 'star', v: o.label } : o;
    var pl = M.placeOf(body, f);
    return { p: V.project(pl.h), alt: pl.alt, V: V };
  }
  // Pan so a just-selected object isn't hidden under the info card.
  function ensureVisible(o) {
    if (isPhone()) return;
    sizeCanvas();
    var sp = screenPos(o);
    if (!sp.p || sp.alt < 0) return;
    var vh = visibleH(), y = sp.p[1];
    if (y > vh - 24) {
      var before = S.panY;
      S.panY -= y - vh * 0.55; clampPan();
      S.nudge = { from: before, to: S.panY, x: S.panX, zoom: S.zoom };
    }
  }
  function centerOn(o) {
    if (isPhone() || !o) return;
    sizeCanvas();
    var oldX = S.panX, oldY = S.panY;
    S.zoom = Math.max(S.zoom, o.type === 'con' ? 1.8 : 2.4);
    S.panX = 0; S.panY = 0;
    var sp = screenPos(o);
    if (!sp.p) { S.panX = oldX; S.panY = oldY; return; }
    S.panX = S.W / 2 - sp.p[0];
    S.panY = visibleH() / 2 - sp.p[1];
    clampPan();
    requestDraw();
  }
  function zoomAt(z, px, py) {
    if (isPhone()) { S.pzoom = clamp(z, 0.5, 6); requestDraw(); return; }
    z = clamp(z, 1, 14);
    var cx = S.W / 2 + S.panX, cy = S.H / 2 + S.panY, k = z / S.zoom;
    S.panX = px - (px - cx) * k - S.W / 2;
    S.panY = py - (py - cy) * k - S.H / 2;
    S.zoom = z;
    clampPan();
    requestDraw();
  }
  function zoomBy(m) {
    sizeCanvas();
    if (isPhone()) zoomAt(S.pzoom * m);
    else zoomAt(S.zoom * m, S.W / 2, visibleH() / 2);
  }
  function resetView() {
    S.zoom = 1; S.panX = 0; S.panY = 0; S.pzoom = 1;
    requestDraw();
  }

  // ---- info card --------------------------------------------------------------------------
  function cell(label, value, sub, cls) {
    return '<div class="ns-cell' + (cls ? ' ' + cls : '') + '"><div class="ns-ml">' + esc(label) + '</div><div class="ns-cval">' + value + '</div>' +
      (sub ? '<div class="ns-csub">' + sub + '</div>' : '') + '</div>';
  }
  function conOf(raJ, decJ) {
    if (!S.data) return '';
    var a = M.constellationAt(S.data.bounds, raJ, decJ), c = S.data.cons[a];
    return c ? c.name : a;
  }
  function passOf(body) {
    var key = [body.type, body.id, Math.round(S.t / (5 * MIN)), S.loc.lat, S.loc.lon].join('|');
    if (S.passKey !== key) { S.passKey = key; S.passVal = M.pass(body, S.t, S.loc.lat, S.loc.lon); }
    return S.passVal;
  }
  function infoContent(o) {
    var f = M.frame(S.t, S.loc.lat, S.loc.lon), tz = S.tz;
    var body = o.type === 'con' ? { type: 'star', id: 'con-' + o.id, v: o.label } : o;
    var pl = M.placeOf(body, f), j, title, sub, desc = '', cells = [], extra = '';
    var altCell = cell('Altitude', M.fmtDeg(pl.alt, 1), pl.alt < 0 ? 'below the horizon' : '');
    var azCell = cell('Azimuth', azText(pl.az));
    if (o.type === 'sun') {
      j = M.toJ2000(pl.ra, pl.dec, S.t);
      title = 'Sun'; sub = 'Our star' + (S.data ? ' · in ' + conOf(j.ra, j.dec) : '');
      cells.push(cell('Magnitude', M.fmtMag(pl.mag)), altCell, azCell, cell('Distance', pl.dist.toFixed(4) + ' AU', esc(M.fmtAU(pl.dist).split(' · ')[1])));
      desc = DESC.sun;
    } else if (o.type === 'moon') {
      j = M.toJ2000(pl.ra, pl.dec, S.t);
      var mi = M.moonInfo(S.t);
      title = 'Moon'; sub = pl.phase.name + (S.data ? ' · in ' + conOf(j.ra, j.dec) : '');
      cells.push(cell('Lit', pct(pl.phase.fraction), (mi.age).toFixed(1) + ' days old'), altCell, azCell,
        cell('Distance', M.grp(Math.round(pl.dist / 10) * 10) + ' km'), cell('Size', (pl.diam / 60).toFixed(1) + '′'),
        cell('Magnitude', M.fmtMag(pl.mag)));
      extra = '<div class="ns-mini">Next full moon <b>' + esc(md(mi.nextFull, tz)) + '</b> · next new moon <b>' + esc(md(mi.nextNew, tz)) + '</b></div>';
      desc = DESC.moon;
    } else if (o.type === 'planet') {
      title = M.PLANET_INFO[o.id].name; sub = 'Planet' + (S.data ? ' · in ' + conOf(pl.raJ, pl.decJ) : '');
      cells.push(cell('Magnitude', M.fmtMag(pl.mag)), altCell, azCell,
        cell('Distance', pl.dist.toFixed(pl.dist < 10 ? 2 : 1) + ' AU', esc(M.fmtAU(pl.dist).split(' · ')[1])),
        cell('Lit', pct(pl.fraction)), cell('Size', pl.diam.toFixed(pl.diam < 10 ? 1 : 0) + '″', Math.round(pl.elong) + '° from the Sun'));
      desc = DESC[o.id];
    } else if (o.type === 'star') {
      var kind = M.starKind(o.sp), cn = S.data && S.data.cons[o.con] ? S.data.cons[o.con].name : o.con;
      title = o.name || o.des || 'HR ' + o.hr;
      sub = [o.name && o.des ? o.des : '', kind.text, cn ? 'in ' + cn : ''].filter(Boolean).join(' · ');
      cells.push(cell('Magnitude', M.fmtMag(o.mag)), altCell, azCell);
      if (o.ly) cells.push(cell('Distance', esc(M.fmtLy(o.ly))));
      cells.push(cell('Right ascension', esc(M.fmtRA(pl.ra)), 'of date'), cell('Declination', esc(M.fmtDec(pl.dec))));
      desc = o.desc || '';
    } else if (o.type === 'dso') {
      title = o.name; sub = [o.name !== o.id ? prettyId(o.id) : '', o.kind, S.data ? 'in ' + conOf(o.raJ, o.decJ) : ''].filter(Boolean).join(' · ');
      cells.push(o.mag == null ? cell('Magnitude', '—', 'seen in silhouette') : cell('Magnitude', M.fmtMag(o.mag)), altCell, azCell);
      if (o.ly) cells.push(cell('Distance', esc(M.fmtLy(o.ly))));
      desc = o.desc || '';
    } else if (o.type === 'con') {
      var figStars = {}, bright = null;
      o.lines.forEach(function (pl2) { pl2.forEach(function (hr) { figStars[hr] = 1; }); });
      Object.keys(figStars).forEach(function (hr) { var s = S.data.stars[S.data.index[hr]]; if (s && (!bright || s.mag < bright.mag)) bright = s; });
      title = o.name; sub = 'Constellation · ' + o.con;
      cells.push(altCell, azCell, cell('Stars in figure', String(Object.keys(figStars).length)));
      if (bright) cells.push(cell('Brightest', esc(bright.name || bright.des), 'mag ' + M.fmtMag(bright.mag)));
      desc = o.meaning ? cap(o.meaning) + '.' : '';
    }
    // rise / transit / set
    var ps = passOf(body), times;
    var riseL = o.type === 'sun' ? 'Sunrise' : o.type === 'moon' ? 'Moonrise' : 'Rises';
    var setL = o.type === 'sun' ? 'Sunset' : o.type === 'moon' ? 'Moonset' : 'Sets';
    var hi = ps.transit != null ? cell('Highest', esc(hmd(ps.transit, tz, S.t)), ps.transitAlt >= 0 ? esc(M.fmtDeg(ps.transitAlt, 0) + ' up') : 'still below the horizon') : cell('Highest', '—');
    if (ps.always === 'up') times = cell('Rises & sets', 'Never sets', 'circumpolar here', 'wide') + hi;
    else if (ps.always === 'down') times = cell('Rises & sets', 'Never rises', 'stays below the horizon here', 'wide') + hi;
    else times = cell(riseL, esc(hmd(ps.rise, tz, S.t))) + hi + cell(setL, esc(hmd(ps.set, tz, S.t)));
    return {
      title: title, sub: sub,
      body: '<div class="ns-cells">' + cells.join('') + '</div><div class="ns-cells ns-times">' + times + '</div>' + extra +
        (desc ? '<p class="ns-desc">' + esc(desc) + '</p>' : ''),
    };
  }
  function renderInfo(force) {
    if (!S) return;
    var sh = S.stage.querySelector('.ns-info');
    if (!S.sel) { if (sh) sh.remove(); return; }
    if (!force && Date.now() - (S.infoAt || 0) < 450) {
      if (!S.infoT) S.infoT = setTimeout(function () { if (S) { S.infoT = 0; renderInfo(true); } }, 460);
      return;
    }
    S.infoAt = Date.now();
    var c;
    try { c = infoContent(S.sel); } catch (e) { c = { title: 'Details', sub: '', body: '<p class="ns-desc">' + esc(e.message) + '</p>' }; }
    if (!sh) {
      sh = document.createElement('div');
      sh.className = 'ns-info';
      sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Object details');
      sh.innerHTML = '<div class="ns-info-h"><div class="ns-info-tt"><div class="ns-info-name"></div><div class="ns-info-sub"></div></div>' +
        '<button type="button" class="ns-chip ns-center" title="Center it on the chart">◎ Center</button>' +
        '<button type="button" class="ns-x ns-info-x" aria-label="Close details" title="Close (Esc)">✕</button></div><div class="ns-info-b"></div>';
      S.stage.appendChild(sh);
      winOf().requestAnimationFrame(function () { sh.classList.add('in'); });
    }
    sh.querySelector('.ns-info-name').textContent = c.title;
    sh.querySelector('.ns-info-sub').textContent = c.sub;
    var b = sh.querySelector('.ns-info-b'), top = b.scrollTop;
    b.innerHTML = c.body;
    b.scrollTop = top;
  }

  // ---- time --------------------------------------------------------------------------------
  function trackColor(alt) {
    return lerpStops([[-18, [22, 24, 62]], [-12, [36, 44, 108]], [-6, [62, 78, 160]], [0, [110, 136, 206]], [6, [156, 196, 238]]], alt);
  }
  function ensureWin() {
    var t = S.t, w = S.win;
    if (w && t >= w.start && t < w.end && w.tz === S.tz && w.lat === S.loc.lat && w.lon === S.loc.lon && w.red === S.red) return;
    var start = M.nightStart(t, S.tz), end = M.nightStart(start + 36 * HOUR, S.tz);
    if (end <= start + 20 * HOUR) end = start + 24 * HOUR;
    w = S.win = { start: start, end: end, tz: S.tz, lat: S.loc.lat, lon: S.loc.lon, red: S.red };
    var len = end - start, fn = M.altFn(M.SUN, S.loc.lat, S.loc.lon), stops = [];
    for (var i = 0; i <= 48; i++) {
      var c = trackColor(fn(start + len * i / 48));
      if (S.red) { var l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; c = [Math.round(l), Math.round(l * 0.18), Math.round(l * 0.12)]; }
      stops.push(rgba(c) + ' ' + (i / 48 * 100).toFixed(1) + '%');
    }
    S.el.range.max = String(Math.round(len / MIN) - 1);
    S.el.range.style.setProperty('--ns-track', 'linear-gradient(90deg,' + stops.join(',') + ')');
    var ticks = '';
    for (var k = 0; k <= 4; k++) {
      var tt = start + k * 6 * HOUR, lbl = k % 2 === 0 ? (k === 2 ? 'Midnight' : 'Noon') : fmt(tt, S.tz, 'h', { hour: 'numeric' });
      ticks += '<span style="left:' + (k * 6 * HOUR / len * 100).toFixed(2) + '%">' + esc(lbl) + '</span>';
    }
    S.el.ticks.innerHTML = ticks;
  }
  function updateTime() {
    var t = S.t, tz = S.tz;
    ensureWin();
    var thisYear = M.wallParts(Date.now(), tz).y === M.wallParts(t, tz).y;
    S.el.wday.textContent = fmt(t, tz, thisYear ? 'wmd' : 'wmdy', thisYear ? { weekday: 'short', month: 'short', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    S.el.wtime.textContent = hm(t, tz);
    S.el.wtz.textContent = tzName(t, tz);
    S.el.range.value = String(Math.round((t - S.win.start) / MIN));
    S.el.now.classList.toggle('live', S.live);
    S.el.now.innerHTML = S.live ? '<span class="ns-dot" aria-hidden="true"></span>Live' : 'Now';
    S.el.now.title = S.live ? 'Showing the sky right now' : 'Back to now (N)';
    S.el.play.innerHTML = S.playing ? SVG.pause : SVG.play;
    S.el.play.setAttribute('aria-label', S.playing ? 'Pause' : 'Play — one hour per second');
    S.el.play.classList.toggle('on', S.playing);
    S.cv.setAttribute('aria-label', 'Sky chart for ' + S.loc.name + ', ' + S.el.wday.textContent + ' ' + S.el.wtime.textContent +
      '. Arrow keys change the time, plus and minus zoom.');
  }
  function setTime(t, live) {
    S.t = t; S.live = !!live;
    updateTime();
    requestDraw();
    if (S.sel) renderInfo(!S.playing);
    if (S.tab === 'tonight') renderTonight();
  }
  function step(min) { stopPlay(); setTime(S.t + min * MIN, false); }
  function stepDay(dir) {
    stopPlay();
    var w = M.wallParts(S.t, S.tz), d = new Date(Date.UTC(w.y, w.m - 1, w.d + dir));
    setTime(M.zonedTime(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), w.h, w.mi, S.tz) + w.s * 1000, false);
  }
  function goNow() { stopPlay(); setTime(Date.now(), true); }
  function togglePlay() { if (S.playing) stopPlay(); else startPlay(); }
  function startPlay() {
    if (S.playing) return;
    S.playing = true; S.live = false; S.lastTs = 0;
    var st = S, w = winOf();
    var tick = function (ts) {
      if (S !== st || !S.playing) return;
      S.raf = w.requestAnimationFrame(tick);
      if (Cade.isMinimized && Cade.isMinimized(S.p)) { S.lastTs = 0; return; }
      var dt = S.lastTs ? Math.min(80, ts - S.lastTs) : 16;
      S.lastTs = ts;
      S.t += dt * PLAY_RATE;
      updateTime();
      draw();
      if (S.sel) renderInfo(false);
    };
    S.raf = w.requestAnimationFrame(tick);
    updateTime();
  }
  function stopPlay() {
    if (!S || !S.playing) return;
    S.playing = false;
    if (S.raf) { winOf().cancelAnimationFrame(S.raf); S.raf = 0; }
    updateTime();
    if (S.sel) renderInfo(true);
    if (S.tab === 'tonight') renderTonight();
  }

  // ---- place --------------------------------------------------------------------------------
  function updatePlace() {
    var l = S.loc;
    S.el.pname.textContent = l.name;
    S.el.psub.textContent = l.source === 'guess' ? 'Approximate — tap to set your location' : [l.region, fmtLatLon(l.lat, l.lon)].filter(Boolean).join(' · ');
    S.el.place.classList.toggle('guess', l.source === 'guess');
  }
  // until the user turns the chart, face the equator: south from the north, north from the south
  function autoFacing() {
    if (S.facingAuto) { var f = S.loc.lat < 0 ? 0 : 180; if (f !== S.facing) { S.facing = f; S.panX = 0; S.panY = 0; } }
    S.el.facing.textContent = 'Facing ' + FACE_NAME[S.facing];
  }
  function applyLoc(loc) {
    var w = M.wallParts(S.t, S.tz);
    S.loc = loc; S.tz = tzOf(loc);
    S.win = null; S.tnKey = ''; S.passKey = '';
    autoFacing();
    updatePlace();
    // live stays live; otherwise keep the same local clock time in the new place
    setTime(S.live ? Date.now() : M.zonedTime(w.y, w.m, w.d, w.h, w.mi, S.tz) + w.s * 1000, S.live);
  }
  function setOwnLoc(loc) {
    if (!loc) return;
    S.ownLoc = loc; savePrefs();
    closeSheet();
    applyLoc(loc);
    Cade.showToast('Showing the sky over ' + loc.name, 'success', 1400);
  }

  // ---- sheets -------------------------------------------------------------------------------
  function openSheet(title, html, cls) {
    closeSheet();
    var sh = document.createElement('div');
    sh.className = 'ns-sheet ' + (cls || '');
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', title);
    sh.innerHTML = '<div class="ns-sheet-h"><span>' + esc(title) + '</span><button type="button" class="ns-x ns-sheet-x" aria-label="Close" title="Close (Esc)">✕</button></div><div class="ns-sheet-b">' + html + '</div>';
    S.root.appendChild(sh);
    winOf().requestAnimationFrame(function () { sh.classList.add('in'); });
    return sh;
  }
  function closeSheet() {
    if (!S) return false;
    var sh = S.root.querySelector('.ns-sheet');
    if (!sh) return false;
    sh.remove();
    return true;
  }
  function coarse() { var w = winOf(); return !!(w.matchMedia && w.matchMedia('(pointer: coarse)').matches); }

  function openPlace() {
    var sh0 = sharedLoc(), cur = S.loc;
    var html =
      '<button type="button" class="ns-btn primary ns-geo"><span aria-hidden="true">⌖</span> Use my location</button>' +
      '<div class="ns-msg ns-geo-msg" hidden></div>' +
      '<label class="ns-ml ns-flabel" for="ns-q">Search places</label>' +
      '<input id="ns-q" class="ns-in ns-q" type="search" placeholder="City or observatory" autocomplete="off" spellcheck="false" enterkeyhint="search">' +
      '<div class="ns-results"></div>' +
      '<label class="ns-ml ns-flabel" for="ns-ll">Latitude, longitude</label>' +
      '<div class="ns-llrow"><input id="ns-ll" class="ns-in ns-ll" type="text" inputmode="text" placeholder="51.51, −0.13  or  40°42′N 74°00′W" autocomplete="off" spellcheck="false" enterkeyhint="done">' +
      '<button type="button" class="ns-btn ns-llgo">Set</button></div>' +
      '<div class="ns-msg ns-err ns-llerr" hidden></div>' +
      (sh0 && S.ownLoc ? '<button type="button" class="ns-row ns-useshared"><span class="ns-ml">Shared with Weather · Sun &amp; Moon</span><span class="ns-row-v">' + esc(sh0.name) + '</span></button>' : '') +
      '<div class="ns-cur"><span class="ns-ml">Showing</span><span>' + esc(cur.name) + ' · ' + esc(fmtLatLon(cur.lat, cur.lon)) + ' · ' + esc(S.tz) + '</span></div>' +
      '<p class="ns-note">Your location stays on this device. Everything is calculated here, offline.</p>';
    var sh = openSheet('Location', html, 'ns-place-sheet');
    var q = sh.querySelector('.ns-q'), res = sh.querySelector('.ns-results'), ll = sh.querySelector('.ns-ll');
    S.results = [];
    var show = function () {
      S.results = M.searchCities(q.value, 8);
      res.innerHTML = S.results.map(function (c, i) {
        return '<button type="button" class="ns-row ns-res" data-i="' + i + '"><span class="ns-row-t">' + esc(c.name) + '</span><span class="ns-row-s">' + esc(c.region) + ' · ' + esc(fmtLatLon(c.lat, c.lon)) + '</span></button>';
      }).join('') + (q.value.trim() && !S.results.length ? '<div class="ns-msg">No built-in place matches. Enter its latitude and longitude below.</div>' : '');
    };
    q.addEventListener('input', show);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && S.results[0]) { e.preventDefault(); setOwnLoc(M.normLoc(S.results[0])); } });
    ll.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); setLatLon(); } });
    if (!coarse()) q.focus();
  }
  function setLatLon() {
    var sh = S.root.querySelector('.ns-sheet'); if (!sh) return;
    var v = sh.querySelector('.ns-ll').value, err = sh.querySelector('.ns-llerr'), r = M.parseLatLon(v);
    if (!r) {
      err.hidden = false;
      err.textContent = v.trim() ? 'That doesn’t look like a latitude and longitude. Try “51.5, −0.13”.' : 'Enter a latitude and longitude.';
      return;
    }
    var near = nearestCity(r.lat, r.lon), close = near && near.d < 40;
    setOwnLoc(M.normLoc({ name: close ? 'Near ' + near.c[0] : fmtLatLon(r.lat, r.lon), region: close ? near.c[1] : '', lat: r.lat, lon: r.lon,
      tz: close ? near.c[4] : M.zoneForLon(r.lon, deviceTz()), source: 'manual' }));
  }
  function useGeo() {
    var sh = S.root.querySelector('.ns-sheet'), msg = sh && sh.querySelector('.ns-geo-msg'), st = S;
    var say = function (t, err) { if (msg && msg.isConnected) { msg.hidden = false; msg.textContent = t; msg.classList.toggle('ns-err', !!err); } };
    if (!navigator.geolocation) { say('Location isn’t available in this browser.', true); return; }
    say('Asking for your location…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (S !== st) return;
      var lat = pos.coords.latitude, lon = pos.coords.longitude, near = nearestCity(lat, lon), close = near && near.d < 60;
      setOwnLoc(M.normLoc({ name: close ? 'Near ' + near.c[0] : 'My location', region: close ? near.c[1] : '', lat: lat, lon: lon,
        tz: close ? near.c[4] : M.zoneForLon(lon, deviceTz()), source: 'gps' }));
    }, function (e) {
      if (S !== st) return;
      say(e && e.code === 1 ? 'Location access was declined. Search for a place or enter coordinates instead.' : 'Couldn’t get your location. Search for a place instead.', true);
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60000 });
  }
  function openLayers() {
    var html = '<div class="ns-tgls">' + LAYERS.map(function (l) {
      return '<label class="ns-tgl"><input type="checkbox" data-layer="' + l[0] + '"' + (S.layers[l[0]] ? ' checked' : '') + '>' +
        '<span class="ns-tgl-t">' + esc(l[1]) + (l[3] ? '<span class="ns-tgl-s">' + esc(l[3]) + '</span>' : '') + '</span><span class="ns-sw" aria-hidden="true"></span></label>';
    }).join('') +
      '<div class="ns-sep"></div>' +
      '<label class="ns-tgl"><input type="checkbox" class="ns-redtgl"' + (S.red ? ' checked' : '') + '><span class="ns-tgl-t">Night mode<span class="ns-tgl-s">Red on black, to keep your eyes dark-adapted outdoors</span></span><span class="ns-sw" aria-hidden="true"></span></label>' +
      '</div>';
    var sh = openSheet('Show on the chart', html, 'ns-layers-sheet');
    sh.addEventListener('change', function (e) {
      var t = e.target;
      if (t.dataset.layer) { S.layers[t.dataset.layer] = t.checked; savePrefs(); requestDraw(); }
      else if (t.classList.contains('ns-redtgl')) setRed(t.checked);
    });
  }
  function setRed(on) {
    S.red = !!on; savePrefs();
    S.p.classList.toggle('ns-red', S.red);
    var b = S.p.querySelector('.ns-hred');
    if (b) b.setAttribute('aria-pressed', String(S.red));
    S.colors = null;
    updateTime();
    requestDraw();
  }

  // ---- tonight --------------------------------------------------------------------------------
  function moonSVG(frac, waxing, size, south) {
    var r = size / 2 - 1, ex = Math.max(0.01, r * Math.abs(1 - 2 * frac)), lit;
    var right = south ? !waxing : waxing;
    if (right) lit = 'M0,' + (-r) + 'A' + r + ',' + r + ' 0 0 1 0,' + r + 'A' + ex + ',' + r + ' 0 0 ' + (frac < 0.5 ? 0 : 1) + ' 0,' + (-r) + 'Z';
    else lit = 'M0,' + (-r) + 'A' + r + ',' + r + ' 0 0 0 0,' + r + 'A' + ex + ',' + r + ' 0 0 ' + (frac < 0.5 ? 1 : 0) + ' 0,' + (-r) + 'Z';
    return '<svg class="ns-moonsvg" viewBox="' + (-size / 2) + ' ' + (-size / 2) + ' ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<circle r="' + r + '" class="ns-mdark"/><path d="' + lit + '" class="ns-mlit"/><circle r="' + r + '" class="ns-mrim"/></svg>';
  }
  function tonightKey() { return [M.nightStart(S.t, S.tz), S.loc.lat, S.loc.lon, S.tz, !!S.data].join('|'); }
  function renderTonight() {
    var host = S.p.querySelector('.ns-tn'), key = tonightKey();
    if (S.tnKey === key) return;
    if (S.playing) return;
    S.tnKey = key;
    if (!S.tn || S.tnBase !== key.split('|').slice(0, 4).join('|')) host.innerHTML = '<div class="ns-loading">Working out the night…</div>';
    clearTimeout(S.tnT);
    var st = S;
    S.tnT = setTimeout(function () {
      if (S !== st) return;
      try {
        S.tn = M.tonight(S.t, S.loc.lat, S.loc.lon, S.tz);
        S.tnBase = key.split('|').slice(0, 4).join('|');
        var sc = S.p.querySelector('.ns-scroll'), top = sc.scrollTop;
        host.innerHTML = tonightHTML(S.tn);
        S.el.foot.textContent = 'Times in ' + tzName(S.tn.start + 12 * HOUR, S.tz);
        sc.scrollTop = top;
        S.p.querySelector('.ns-insert').disabled = false;
      } catch (e) {
        host.innerHTML = '<div class="ns-loading">Couldn’t work out the night: ' + esc(e.message) + '</div>';
      }
    }, 20);
  }
  function overheadRef(T) {
    var ref = T.dark ? T.dark.start + HOUR : T.night ? T.night.start + HOUR : T.mid;
    if (T.dark && ref > T.dark.end) ref = (T.dark.start + T.dark.end) / 2;
    return Math.round(ref / (30 * MIN)) * 30 * MIN;
  }
  function planetWindow(p, T) {
    var body = { type: 'planet', id: p.id }, minAlt = p.faint ? 15 : 5, tz = S.tz;
    var upAt = function (t) { return M.placeOf(body, M.frame(t, S.loc.lat, S.loc.lon)).alt > minAlt + 1; };
    var a = upAt(p.start + 60000) ? 'dusk' : hm(p.start, tz), b = upAt(p.end - 60000) ? 'dawn' : hm(p.end, tz);
    return { a: a, b: b, text: a === 'dusk' && b === 'dawn' ? 'All night' : a === 'dusk' ? 'Dusk – ' + b : b === 'dawn' ? a + ' – dawn' : a + ' – ' + b };
  }
  function tonightHTML(T) {
    var tz = S.tz, now = Date.now(), h = '', mi = T.moon.info;
    var isTonight = now >= T.start && now < T.end - 30 * MIN;
    var dateLbl = fmt(T.start, tz, 'wmd', { weekday: 'short', month: 'short', day: 'numeric' });
    // darkness
    var hero, note = '';
    if (T.polar === 'day') {
      hero = '<div class="ns-big">The Sun doesn’t set</div>';
      note = 'Midnight sun: the sky never gets dark tonight' + (T.minSun > -0.8333 ? ' (lowest ' + M.fmtDeg(T.minSun, 0) + ')' : '') + '.';
    } else if (T.polar === 'night') {
      hero = '<div class="ns-big">Polar night</div>';
      note = 'The Sun stays below the horizon all day (highest ' + M.fmtDeg(T.maxSun, 0) + ').';
    } else {
      var dk = T.dark;
      hero = '<div class="ns-hero">' +
        '<div class="ns-ev"><div class="ns-ml">Sunset</div><div class="ns-evv">' + esc(hm(T.sunset, tz)) + '</div></div>' +
        '<div class="ns-ev mid"><div class="ns-ml">' + (T.darkKind === 'astronomical' ? 'Fully dark' : 'Darkest') + '</div><div class="ns-evv">' +
          (dk ? esc(hm(dk.start, tz)) + '<span class="ns-dash">–</span>' + esc(hm(dk.end, tz)) : '—') + '</div></div>' +
        '<div class="ns-ev end"><div class="ns-ml">Sunrise</div><div class="ns-evv">' + esc(hm(T.sunrise, tz)) + '</div></div></div>';
      if (!T.darkKind) note = 'Twilight lasts all night — the sky never gets truly dark.';
      else if (T.darkKind !== 'astronomical') note = 'The Sun only gets ' + M.fmtDeg(-T.minSun, 0).replace('−', '') + ' below the horizon, so the sky never gets fully dark.';
    }
    var best = '';
    if (T.best) {
      best = '<div class="ns-best"><span class="ns-tag good">Best viewing</span><b>' + esc(hm(T.best.start, tz)) + ' – ' + esc(hm(T.best.end, tz)) + '</b>' +
        '<span class="ns-muted">· ' + (T.best.moonless ? 'dark with the Moon down' : mi.fraction < 0.03 ? 'new moon, no moonlight' : 'only a thin crescent Moon') + ', ' + dur(T.best.end - T.best.start) + '</span></div>';
    } else if (T.dark) {
      best = '<div class="ns-best"><span class="ns-tag warn">Moonlit</span><span class="ns-muted">The Moon is up through the dark hours tonight.</span></div>';
    }
    h += '<section class="ns-card"><div class="ns-h"><span>' + (isTonight ? 'Tonight' : 'Night of') + '</span><span class="ns-h-r">' + esc(dateLbl) + ' · ' + esc(S.loc.name) + '</span></div>' +
      hero + (note ? '<div class="ns-note">' + esc(note) + '</div>' : '') + best + '</section>';
    // moon
    var mev = [['Rises', T.moon.rise], ['Sets', T.moon.set]].filter(function (x) { return x[1] != null; }).sort(function (a, b) { return a[1] - b[1]; });
    var mevTxt = mev.length ? mev.map(function (x, i) { return (i ? x[0].toLowerCase() : x[0]) + ' <b>' + esc(hmd(x[1], tz, T.start)) + '</b>'; }).join(' · ')
      : (T.moon.up.length ? 'Up all night' : 'Down all night');
    h += '<section class="ns-card"><div class="ns-h"><span>Moon</span><span class="ns-h-r">' + esc(Math.round(mi.age * 10) / 10 + ' days old') + '</span></div>' +
      '<button type="button" class="ns-moonrow" data-show="moon">' + moonSVG(mi.fraction, mi.waxing, 64, S.loc.lat < 0) +
      '<span class="ns-moontxt"><span class="ns-phase">' + esc(mi.name) + '</span><span class="ns-muted"><b>' + pct(mi.fraction) + '</b> lit</span>' +
      '<span class="ns-muted">' + mevTxt + '</span></span></button>' +
      '<div class="ns-mini">Full moon <b>' + esc(md(mi.nextFull, tz)) + '</b> · new moon <b>' + esc(md(mi.nextNew, tz)) + '</b> · first quarter <b>' + esc(md(mi.nextFirst, tz)) +
      '</b> · last quarter <b>' + esc(md(mi.nextLast, tz)) + '</b></div></section>';
    // planets
    var rows = T.planets.map(function (p) {
      var info = M.PLANET_INFO[p.id], right, subl;
      if (p.visible) {
        var w = planetWindow(p, T);
        right = '<span class="ns-pwin">' + esc(w.text) + '</span>';
        subl = 'Best ' + hm(p.peak.t, tz) + ', ' + Math.round(p.peak.alt) + '° up in the ' + M.compass(p.az, true) + ' · mag ' + M.fmtMag(p.mag) + (p.faint ? ' · binoculars' : '');
      } else {
        right = '<span class="ns-pwin off">Not visible</span>';
        subl = T.minSun > (p.faint ? -15 : -6) ? 'The sky doesn’t get dark enough tonight'
          : p.elong < (p.id === 'mercury' ? 18 : 15) ? 'Lost in the Sun’s glare (' + Math.round(p.elong) + '° from the Sun)' : 'Below the horizon or too low after dark';
      }
      return '<button type="button" class="ns-prow' + (p.visible ? '' : ' off') + '" data-planet="' + p.id + '"><span class="ns-pdot" style="background:' + info.color + '"></span>' +
        '<span class="ns-pmain"><span class="ns-plname">' + esc(info.name) + '</span><span class="ns-plsub">' + esc(subl) + '</span></span>' + right + '</button>';
    }).join('');
    var nVis = T.planets.filter(function (p) { return p.visible; }).length;
    h += '<section class="ns-card"><div class="ns-h"><span>Planets</span><span class="ns-h-r">' + (nVis ? nVis + ' visible' : 'none visible') + '</span></div><div class="ns-plist">' + rows + '</div></section>';
    // high in the sky
    if (T.night && S.data) {
      var ref = overheadRef(T), f = M.frame(ref, S.loc.lat, S.loc.lon);
      var cons = S.data.figures.map(function (fg) { return { o: fg, alt: M.altAzOf(mulH(f.M, fg.label)).alt }; })
        .filter(function (x) { return x.alt > 40; }).sort(function (a, b) { return b.alt - a.alt; }).slice(0, 10);
      var stars = S.data.stars.filter(function (s) { return s.name && s.mag < 1.6; })
        .map(function (s) { var a = M.altAzOf(mulH(f.M, s.v)); return { o: s, alt: a.alt, az: a.az }; })
        .filter(function (x) { return x.alt > 15; }).sort(function (a, b) { return a.o.mag - b.o.mag; }).slice(0, 8);
      h += '<section class="ns-card"><div class="ns-h"><span>Up at ' + esc(hm(ref, tz)) + '</span><span class="ns-h-r">tap to find</span></div>' +
        (cons.length ? '<div class="ns-ml ns-sub">High overhead</div><div class="ns-chips">' + cons.map(function (x) {
          return '<button type="button" class="ns-chipo" data-con="' + x.o.id + '" data-t="' + ref + '">' + esc(x.o.name) + '</button>';
        }).join('') + '</div>' : '') +
        (stars.length ? '<div class="ns-ml ns-sub">Bright stars</div><div class="ns-chips">' + stars.map(function (x) {
          return '<button type="button" class="ns-chipo" data-hr="' + x.o.hr + '" data-t="' + ref + '">' + esc(x.o.name) + '<span class="ns-chip-s">' + M.compass(x.az, true) + '</span></button>';
        }).join('') + '</div>' : '') + '</section>';
    } else if (T.night && !S.data) {
      h += '<section class="ns-card"><div class="ns-loading">Loading the star catalog…</div></section>';
    }
    // twilight
    var tw = function (lbl, sw, pr) {
      return '<tr><td><span class="ns-sw2 ' + sw + '"></span>' + esc(lbl) + '</td><td>' + esc(hm(pr.pm, tz)) + '</td><td>' + esc(hm(pr.am, tz)) + '</td></tr>';
    };
    if (T.polar !== 'day' || T.civil.pm != null) {
      h += '<section class="ns-card"><div class="ns-h"><span>Twilight</span><span class="ns-h-r">' + (T.night ? 'night ' + dur(T.night.end - T.night.start) : '') + '</span></div>' +
        '<table class="ns-tw"><thead><tr><th></th><th>Evening</th><th>Morning</th></tr></thead><tbody>' +
        '<tr><td><span class="ns-sw2 s0"></span>Sun sets / rises</td><td>' + esc(hm(T.sunset, tz)) + '</td><td>' + esc(hm(T.sunrise, tz)) + '</td></tr>' +
        tw('Civil (−6°)', 's1', T.civil) + tw('Nautical (−12°)', 's2', T.nautical) + tw('Astronomical (−18°)', 's3', T.astro) +
        '</tbody></table><div class="ns-note">Evening times are when each stage of twilight ends; morning times are when it begins.</div></section>';
    }
    return h;
  }
  function summary() {
    var T = S.tn; if (!T) return '';
    var tz = S.tz, mi = T.moon.info, bits = [];
    var head = '🌌 Night sky · ' + S.loc.name + ' · ' + fmt(T.start, tz, 'wmd', { weekday: 'short', month: 'short', day: 'numeric' }) + ' — ';
    if (T.polar === 'day') bits.push('no darkness (midnight sun)');
    else if (T.polar === 'night') bits.push('polar night');
    else {
      bits.push('sunset ' + hm(T.sunset, tz));
      if (T.dark) bits.push((T.darkKind === 'astronomical' ? 'dark ' : 'darkest ') + hm(T.dark.start, tz) + '–' + hm(T.dark.end, tz));
      if (T.best && T.best.moonless) bits.push('moonless ' + hm(T.best.start, tz) + '–' + hm(T.best.end, tz));
    }
    var out = head + bits.join(', ');
    out += ' · ' + (PHASE_EMOJI[mi.name] || '🌙') + ' ' + mi.name + ' ' + pct(mi.fraction);
    var vis = T.planets.filter(function (p) { return p.visible; }).map(function (p) {
      var w = planetWindow(p, T);
      return M.PLANET_INFO[p.id].name + (w.text === 'All night' ? ' all night' : w.a === 'dusk' ? ' until ' + w.b : w.b === 'dawn' ? ' from ' + w.a : ' ' + w.a + '–' + w.b);
    });
    out += ' · ' + (vis.length ? vis.join(', ') : 'no bright planets');
    return out;
  }
  function insert(text) {
    var ed = Cade.editor;
    if (!ed || !text) return;
    if (ed.state.readOnly) { Cade.showToast('Read-only mode — editing is locked', 'error', 2000); return; }
    ed.dispatch(ed.state.replaceSelection(text), { userEvent: 'input', scrollIntoView: true });
    Cade.showToast('Inserted tonight’s sky summary', 'success', 1200);
  }

  // ---- tabs ---------------------------------------------------------------------------------
  function setTab(tab) {
    S.tab = tab;
    S.p.querySelectorAll('.ns-tab').forEach(function (b) { var on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    S.p.querySelector('.ns-skyview').hidden = tab !== 'sky';
    S.p.querySelector('.ns-tonightview').hidden = tab !== 'tonight';
    if (tab === 'tonight') { stopPlay(); if (isPhone()) stopPhone(); renderTonight(); }
    else requestDraw();
  }
  // Show something from the Tonight list on the chart.
  function showOn(o, t) {
    setTab('sky');
    if (t != null) setTime(t, false);
    resetView();
    select(o);
  }

  // ---- point your phone -----------------------------------------------------------------------
  function canPoint() {
    var w = window;
    return 'DeviceOrientationEvent' in w && (('ontouchstart' in w) || (navigator.maxTouchPoints || 0) > 0);
  }
  function startPhone() {
    var DOE = window.DeviceOrientationEvent, st = S;
    if (!DOE) { Cade.showToast('This device has no motion sensor', 'error', 2000); return; }
    var go = function () {
      if (S !== st) return;
      S.mode = 'phone'; S.pzoom = 1; S.dv = null; S.devGot = false; S.absSeen = false; S.hdgOff = null;
      var onAbs = function (e) { orient(e, true); }, onRel = function (e) { orient(e, false); };
      window.addEventListener('deviceorientationabsolute', onAbs);
      window.addEventListener('deviceorientation', onRel);
      S.phoneOff = function () { window.removeEventListener('deviceorientationabsolute', onAbs); window.removeEventListener('deviceorientation', onRel); };
      clearTimeout(S.devTimer);
      S.devTimer = setTimeout(function () {
        if (S === st && isPhone() && !S.devGot) { stopPhone(); Cade.showToast('No motion sensor readings — pointing isn’t available here', 'error', 2600); }
      }, 2500);
      select(null);
      S.p.classList.add('ns-phone');
      S.el.banner.hidden = false; S.el.btext.textContent = 'Hold your phone up to the sky';
      requestDraw();
    };
    if (typeof DOE.requestPermission === 'function') {
      // iOS asks the user; other browsers may answer 'prompt' and simply start sending readings
      DOE.requestPermission().then(function (r) {
        if (r === 'denied') Cade.showToast('Motion access was declined', 'error', 2200); else go();
      }, function () { go(); });
    } else go();
  }
  function orient(e, absolute) {
    if (!S || !isPhone() || e.alpha == null || e.beta == null || e.gamma == null) return;
    if (absolute) S.absSeen = true;
    else if (S.absSeen) return;
    var alpha = e.alpha;
    if (!absolute && !e.absolute) {
      var hd = e.webkitCompassHeading;
      if (typeof hd === 'number' && isFinite(hd)) {
        var off = M.n180((360 - hd) - e.alpha);
        S.hdgOff = S.hdgOff == null ? off : S.hdgOff + M.n180(off - S.hdgOff) * 0.1;
        alpha = e.alpha + S.hdgOff;
      }
    }
    var so = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
    var d = M.deviceView(alpha, e.beta, e.gamma, so);
    if (!S.dv) S.dv = d;
    else {
      var k = 0.3, mix = function (a, b) { return M.unit([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); };
      S.dv = { fwd: mix(S.dv.fwd, d.fwd), up: mix(S.dv.up, d.up) };
    }
    S.devGot = true;
    requestDraw();
  }
  function stopPhone() {
    if (!S || !isPhone()) return false;
    if (S.phoneOff) { S.phoneOff(); S.phoneOff = null; }
    clearTimeout(S.devTimer);
    S.mode = 'sky'; S.dv = null;
    S.p.classList.remove('ns-phone');
    S.el.banner.hidden = true;
    requestDraw();
    return true;
  }

  // ---- open / close -------------------------------------------------------------------------
  function close() {
    var p = panel();
    if (p) { p.remove(); if (p._onClose) p._onClose(); }
  }
  function escape() {
    if (closeSheet()) return;
    if (S.sel) { select(null); return; }
    if (stopPhone()) return;
    close();
  }

  function open() {
    if (Cade.closeAllMenus) Cade.closeAllMenus();
    if (panel()) { close(); return; }
    var p = Cade.mkPanel(PANEL_ID, '🌌 Night Sky',
      '<div class="ns-root">' +
        '<div class="ns-top">' +
          '<button class="ns-place" type="button" title="Change location"><span class="ns-pin" aria-hidden="true">⌖</span>' +
            '<span class="ns-ptxt"><span class="ns-pname">…</span><span class="ns-psub"></span></span><span class="ns-caret" aria-hidden="true">▾</span></button>' +
          '<div class="ns-seg" role="tablist" aria-label="View">' +
            '<button type="button" role="tab" class="ns-tab on" data-tab="sky" aria-selected="true">Sky</button>' +
            '<button type="button" role="tab" class="ns-tab" data-tab="tonight" aria-selected="false">Tonight</button>' +
          '</div>' +
        '</div>' +
        '<div class="ns-view ns-skyview">' +
          '<div class="ns-stage">' +
            '<canvas class="ns-cv" tabindex="0" role="img" aria-label="Sky chart"></canvas>' +
            '<div class="ns-ov ns-ov-tl"><button type="button" class="ns-fab ns-facing" title="Turn the chart: the direction you face goes at the bottom (F)">Facing S</button>' +
              '<button type="button" class="ns-fab ns-point" hidden title="Hold your phone up and see what’s there">Point phone</button></div>' +
            '<div class="ns-ov ns-ov-tr"><button type="button" class="ns-fab ns-zin" title="Zoom in (+)" aria-label="Zoom in">+</button>' +
              '<button type="button" class="ns-fab ns-zout" title="Zoom out (−)" aria-label="Zoom out">−</button>' +
              '<button type="button" class="ns-fab ns-reset" title="Whole sky (0)" aria-label="Show the whole sky">⤢</button></div>' +
            '<div class="ns-banner" hidden><span class="ns-btext"></span><button type="button" class="ns-chip ns-pexit">Done</button></div>' +
            '<div class="ns-status" hidden></div>' +
          '</div>' +
          '<div class="ns-time">' +
            '<div class="ns-trow"><div class="ns-when"><span class="ns-ml ns-wday"></span><span class="ns-wline"><span class="ns-wtime"></span><span class="ns-wtz"></span></span></div>' +
              '<button type="button" class="ns-chip ns-now">Now</button></div>' +
            '<div class="ns-slider"><input class="ns-range" type="range" min="0" max="1439" step="1" value="0" aria-label="Time through the night"><div class="ns-ticks" aria-hidden="true"></div></div>' +
            '<div class="ns-steps">' +
              '<button type="button" class="ns-ibtn" data-step="-1440" title="Back a day (Shift+←)">−1d</button>' +
              '<button type="button" class="ns-ibtn" data-step="-60" title="Back an hour (←)">−1h</button>' +
              '<button type="button" class="ns-ibtn ns-play" title="Play / pause (Space)" aria-label="Play">' + SVG.play + '</button>' +
              '<button type="button" class="ns-ibtn" data-step="60" title="Forward an hour (→)">+1h</button>' +
              '<button type="button" class="ns-ibtn" data-step="1440" title="Forward a day (Shift+→)">+1d</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="ns-view ns-tonightview" hidden>' +
          '<div class="ns-scroll"><div class="ns-tn"></div></div>' +
          '<div class="ns-foot"><button type="button" class="ns-btn primary ns-insert" title="Insert a one-line summary of tonight at the cursor" disabled>↵ Insert summary</button><span class="ns-foot-n"></span></div>' +
        '</div>' +
      '</div>');
    var prefs = loadPrefs();
    var q = function (s) { return p.querySelector(s); };
    S = {
      p: p, root: q('.ns-root'), stage: q('.ns-stage'), cv: q('.ns-cv'), ctx: q('.ns-cv').getContext('2d'),
      el: { place: q('.ns-place'), pname: q('.ns-pname'), psub: q('.ns-psub'), wday: q('.ns-wday'), wtime: q('.ns-wtime'), wtz: q('.ns-wtz'),
        now: q('.ns-now'), range: q('.ns-range'), ticks: q('.ns-ticks'), play: q('.ns-play'), banner: q('.ns-banner'), btext: q('.ns-btext'),
        status: q('.ns-status'), facing: q('.ns-facing'), foot: q('.ns-foot-n') },
      ownLoc: prefs.loc, loc: null, tz: 'UTC', layers: prefs.layers, red: prefs.red, facing: prefs.facing, facingAuto: prefs.facing == null,
      t: Date.now(), live: true, playing: false, tab: 'sky', data: DATA, sel: null,
      mode: 'sky', zoom: 1, panX: 0, panY: 0, pzoom: 1, dv: null,
      W: 0, H: 0, dpr: 1, hits: [], lblHits: [], ptrs: {}, drag: null, pinch: null,
    };
    var st = S;
    S.loc = S.ownLoc || sharedLoc() || guessLoc();
    S.tz = tzOf(S.loc);
    p.classList.toggle('ns-red', S.red);
    autoFacing();
    if (canPoint()) q('.ns-point').hidden = false;

    // header tools: night mode and layers
    var head = p.querySelector('.cade-panel-head');
    if (head) {
      var tools = document.createElement('span');
      tools.className = 'ns-htools';
      tools.innerHTML = '<button type="button" class="ns-hbtn ns-hred" title="Night mode — red on black" aria-label="Night mode" aria-pressed="' + S.red + '">' + SVG.red + '</button>' +
        '<button type="button" class="ns-hbtn ns-hlayers" title="What to show" aria-label="Layers">' + SVG.layers + '</button>';
      tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      head.insertBefore(tools, p.querySelector('.cade-panel-popbtn') || p.querySelector('.cade-panel-minbtn'));
    }

    p.addEventListener('click', function (e) {
      if (S !== st) return;
      var t = e.target.closest ? e.target.closest('button') : null;
      if (!t || !p.contains(t)) return;
      var cl = t.classList;
      if (cl.contains('ns-place')) openPlace();
      else if (t.dataset.tab) setTab(t.dataset.tab);
      else if (t.dataset.step) { var sv = +t.dataset.step; if (Math.abs(sv) === 1440) stepDay(sv > 0 ? 1 : -1); else step(sv); }
      else if (cl.contains('ns-play')) togglePlay();
      else if (cl.contains('ns-now')) goNow();
      else if (cl.contains('ns-zin')) zoomBy(1.5);
      else if (cl.contains('ns-zout')) zoomBy(1 / 1.5);
      else if (cl.contains('ns-reset')) resetView();
      else if (cl.contains('ns-facing')) cycleFacing();
      else if (cl.contains('ns-point')) startPhone();
      else if (cl.contains('ns-pexit')) stopPhone();
      else if (cl.contains('ns-hred')) setRed(!S.red);
      else if (cl.contains('ns-hlayers')) { if (p.querySelector('.ns-layers-sheet')) closeSheet(); else openLayers(); }
      else if (cl.contains('ns-info-x')) select(null);
      else if (cl.contains('ns-center')) centerOn(S.sel);
      else if (cl.contains('ns-sheet-x')) closeSheet();
      else if (cl.contains('ns-geo')) useGeo();
      else if (cl.contains('ns-res')) setOwnLoc(M.normLoc(S.results[+t.dataset.i]));
      else if (cl.contains('ns-llgo')) setLatLon();
      else if (cl.contains('ns-useshared')) { S.ownLoc = null; savePrefs(); closeSheet(); applyLoc(sharedLoc() || guessLoc()); }
      else if (cl.contains('ns-insert')) insert(summary());
      else if (cl.contains('ns-retry')) startData();
      else if (t.dataset.planet) {
        var pp = S.tn && S.tn.planets.filter(function (x) { return x.id === t.dataset.planet; })[0];
        showOn({ type: 'planet', id: t.dataset.planet }, pp && pp.visible ? Math.round(pp.peak.t / (5 * MIN)) * 5 * MIN : null);
      } else if (t.dataset.show === 'moon') {
        var T = S.tn, mt = null;
        if (T && T.moon.up.length && T.night) { var iv = T.moon.up[0]; mt = Math.round((iv.start + iv.end) / 2 / (5 * MIN)) * 5 * MIN; }
        showOn(M.MOON, mt);
      } else if (t.dataset.con && S.data) {
        var fg = S.data.figures.filter(function (x) { return x.id === t.dataset.con; })[0];
        if (fg) showOn(fg, +t.dataset.t);
      } else if (t.dataset.hr && S.data) {
        var s = S.data.stars[S.data.index[+t.dataset.hr]];
        if (s) showOn(s, +t.dataset.t);
      }
    });
    function cycleFacing() {
      S.facing = FACINGS[(FACINGS.indexOf(S.facing) + 1) % 4];
      S.facingAuto = false;
      S.el.facing.textContent = 'Facing ' + FACE_NAME[S.facing];
      S.panX = 0; S.panY = 0;
      savePrefs(); requestDraw();
    }

    // time slider
    S.el.range.addEventListener('input', function () {
      if (S !== st) return;
      stopPlay();
      S.t = S.win.start + (+S.el.range.value) * MIN;
      S.live = false;
      updateTime(); requestDraw();
      if (S.sel) renderInfo(false);
    });
    S.el.range.addEventListener('change', function () { if (S === st && S.sel) renderInfo(true); });

    // canvas: drag to pan, pinch / wheel / double-click to zoom, tap to identify
    var cv = S.cv;
    var rel = function (e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    var count = function () { return Object.keys(S.ptrs).length; };
    cv.addEventListener('pointerdown', function (e) {
      if (S !== st || (e.pointerType === 'mouse' && e.button !== 0)) return;
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      var pt = rel(e);
      S.ptrs[e.pointerId] = pt;
      if (count() === 1) S.drag = { x0: pt.x, y0: pt.y, panX: S.panX, panY: S.panY, moved: false, touch: e.pointerType !== 'mouse' };
      else if (count() === 2) {
        var ks = Object.keys(S.ptrs), a = S.ptrs[ks[0]], b = S.ptrs[ks[1]];
        S.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        if (S.drag) S.drag.moved = true;
      }
    });
    cv.addEventListener('pointermove', function (e) {
      if (S !== st) return;
      var pt = rel(e);
      if (!S.ptrs[e.pointerId]) {
        if (e.pointerType === 'mouse') cv.style.cursor = hitTest(pt.x, pt.y, false) ? 'pointer' : (isPhone() ? 'default' : 'grab');
        return;
      }
      S.ptrs[e.pointerId] = pt;
      if (S.pinch && count() >= 2) {
        var ks = Object.keys(S.ptrs), a = S.ptrs[ks[0]], b = S.ptrs[ks[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (!isPhone()) { S.panX += mx - S.pinch.mx; S.panY += my - S.pinch.my; }
        zoomAt((isPhone() ? S.pzoom : S.zoom) * d / S.pinch.d, mx, my);
        S.pinch = { d: d, mx: mx, my: my };
        return;
      }
      var g = S.drag;
      if (!g) return;
      var dx = pt.x - g.x0, dy = pt.y - g.y0;
      if (!g.moved && Math.abs(dx) + Math.abs(dy) > (g.touch ? 10 : 5)) g.moved = true;
      if (g.moved && !isPhone()) {
        S.panX = g.panX + dx; S.panY = g.panY + dy; clampPan();
        cv.style.cursor = 'grabbing';
        requestDraw();
      }
    });
    var up = function (e) {
      if (S !== st || !S.ptrs[e.pointerId]) return;
      var pt = rel(e), g = S.drag;
      delete S.ptrs[e.pointerId];
      if (count() === 0) {
        if (g && !g.moved && e.type === 'pointerup') {
          var o = hitTest(pt.x, pt.y, g.touch);
          if (o) select(sameObj(o, S.sel) ? null : o);
          else if (S.sel) select(null);
        }
        S.drag = null; S.pinch = null;
        if (e.pointerType === 'mouse') cv.style.cursor = isPhone() ? 'default' : 'grab';
      } else if (count() === 1) {
        var k = Object.keys(S.ptrs)[0], r = S.ptrs[k];
        S.pinch = null;
        S.drag = { x0: r.x, y0: r.y, panX: S.panX, panY: S.panY, moved: true, touch: true };
      }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', function (e) {
      if (S !== st) return;
      e.preventDefault();
      var pt = rel(e), dy = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 300 : 1);
      zoomAt((isPhone() ? S.pzoom : S.zoom) * Math.exp(-dy * 0.0016), pt.x, pt.y);
    }, { passive: false });
    cv.addEventListener('dblclick', function (e) {
      if (S !== st) return;
      var pt = rel(e);
      zoomAt((isPhone() ? S.pzoom : S.zoom) * (e.shiftKey ? 1 / 2 : 2), pt.x, pt.y);
    });

    // keys: Escape → sheet / details / pointing / panel; arrows step time; + − 0 zoom; Space plays
    p.addEventListener('keydown', function (e) {
      if (S !== st) return;
      var tg = e.target, tag = tg && tg.tagName;
      var inField = tag === 'TEXTAREA' || (tg && tg.isContentEditable) || (tag === 'INPUT' && tg.type !== 'checkbox' && tg.type !== 'range');
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); escape(); return; }
      if (!inField && !e.ctrlKey && !e.metaKey && !e.altKey && !p.querySelector('.ns-sheet')) {
        var k = e.key, onBtn = tag === 'BUTTON', onRange = tag === 'INPUT' && tg.type === 'range', done = true;
        if ((k === 'ArrowLeft' || k === 'ArrowRight') && !onRange && S.tab === 'sky') { if (e.shiftKey) stepDay(k === 'ArrowRight' ? 1 : -1); else step(k === 'ArrowRight' ? 60 : -60); }
        else if ((k === '+' || k === '=') && S.tab === 'sky') zoomBy(1.5);
        else if ((k === '-' || k === '_') && S.tab === 'sky') zoomBy(1 / 1.5);
        else if (k === '0' && S.tab === 'sky') resetView();
        else if (k === ' ' && !onBtn && S.tab === 'sky') togglePlay();
        else if (k === 'n' || k === 'N') goNow();
        else if ((k === 'f' || k === 'F') && S.tab === 'sky' && !isPhone()) cycleFacing();
        else done = false;
        if (done) e.preventDefault();
      }
      if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    });

    // the world around it
    var onGeo = function () {
      if (S !== st || S.ownLoc) return;
      var l = sharedLoc();
      if (l && (l.lat !== S.loc.lat || l.lon !== S.loc.lon)) applyLoc(l);
    };
    window.addEventListener('cade-geo-change', onGeo);
    var onVis = function () {
      if (S !== st || document.visibilityState !== 'visible') return;
      if (S.live) setTime(Date.now(), true); else requestDraw();
    };
    document.addEventListener('visibilitychange', onVis);
    p.addEventListener('cade-panel-minimize', function () { if (S === st) stopPlay(); });
    p.addEventListener('cade-panel-restore', function () { if (S === st) { if (S.live) setTime(Date.now(), true); else requestDraw(); } });
    var RO = window.ResizeObserver ? new ResizeObserver(function () { if (S === st) requestDraw(); }) : null;
    if (RO) RO.observe(S.stage);
    var reobserve = function () { if (S !== st) return; if (RO) { RO.disconnect(); RO.observe(S.stage); } S.colors = null; requestDraw(); };
    p.addEventListener('cade-panel-popout', reobserve);
    p.addEventListener('cade-panel-popin', reobserve);
    var MO = window.MutationObserver ? new MutationObserver(function () { if (S === st) { S.colors = null; requestDraw(); } }) : null;
    if (MO) MO.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    var onWinResize = function () { if (S === st) requestDraw(); };
    window.addEventListener('resize', onWinResize);
    var live = setInterval(function () {
      if (S !== st || !S.live || S.playing || document.visibilityState === 'hidden' || (Cade.isMinimized && Cade.isMinimized(p))) return;
      setTime(Date.now(), true);
    }, 20000);

    p._onClose = function () {
      clearInterval(live);
      clearTimeout(st.infoT); clearTimeout(st.tnT); clearTimeout(st.devTimer);
      var w = (p.ownerDocument && p.ownerDocument.defaultView) || window;
      if (st.raf) w.cancelAnimationFrame(st.raf);
      if (st.drawReq) w.cancelAnimationFrame(st.drawReq);
      st.playing = false;
      if (st.phoneOff) { st.phoneOff(); st.phoneOff = null; }
      window.removeEventListener('cade-geo-change', onGeo);
      window.removeEventListener('resize', onWinResize);
      document.removeEventListener('visibilitychange', onVis);
      if (RO) RO.disconnect();
      if (MO) MO.disconnect();
      if (S === st) S = null;
    };

    updatePlace();
    updateTime();
    requestDraw();
    startData();
  }
  function startData() {
    if (!S) return;
    var st = S, el = S.el.status;
    if (DATA) { S.data = DATA; return; }
    el.hidden = false; el.className = 'ns-status'; el.textContent = 'Loading stars…';
    loadData().then(function (d) {
      if (S !== st) return;
      S.data = d; el.hidden = true;
      requestDraw();
      if (S.tab === 'tonight') { S.tnKey = ''; renderTonight(); }
    }, function (e) {
      if (S !== st) return;
      el.hidden = false; el.className = 'ns-status err';
      el.innerHTML = esc(e.message) + ' <button type="button" class="ns-chip ns-retry">Retry</button>';
    });
  }

  Cade.registerWidget({
    name: 'Night Sky',
    description: 'Sky chart for any place and time: stars, constellations, planets & the Moon — what’s up tonight, offline',
    icon: '🌌',
    tags: 'night sky,stars,constellations,planets,moon,astronomy,stargazing,sky chart,planisphere,tonight,twilight,milky way,red light',
    open: open,
    _test: {
      state: function () { return S; },
      model: M,
      select: function (o) { if (S) select(o); },
      hitTest: function (x, y) { return S ? hitTest(x, y, false) : null; },
      summary: function () { return S ? summary() : ''; },
      setTime: function (t) { if (S) { stopPlay(); setTime(t, false); } },
      draw: function () { if (S) draw(); },
    },
  });
})();
