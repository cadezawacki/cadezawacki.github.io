/* Night Sky — model tests. Run: node txt/widgets/nightsky/nightsky.test.js
 *
 * Reference values: worked examples from J. Meeus, "Astronomical Algorithms" (2nd ed.), the
 * standard J2000 sidereal-time and galactic-pole constants, and planet / rise-set / moon-phase
 * values computed independently with a high-precision ephemeris library (VSOP87 / NOVAS-class)
 * while building this widget (recorded here as plain numbers, so nothing extra is needed). */
'use strict';
var M = require('./nightsky.js');
var D = require('./nightsky-data.js');

var n = 0, failed = 0;
function check(name, ok, detail) {
  n++;
  if (!ok) { failed++; console.error('FAIL ' + name + (detail !== undefined ? ' — ' + detail : '')); }
}
function near(name, got, want, tol) {
  check(name, typeof got === 'number' && isFinite(got) && Math.abs(got - want) <= tol, 'got ' + got + ', want ' + want + ' ±' + tol);
}
function angNear(name, got, want, tol) { near(name, Math.abs(M.n180(got - want)), 0, tol); }
function eq(name, got, want) { check(name, got === want, 'got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }
var HOUR = M.HOUR, MIN = M.MIN, DAY = M.DAY;
function hms(h, m, s) { return (h + m / 60 + s / 3600) * 15; }
function dms(d, m, s) { var sg = d < 0 || Object.is(d, -0) ? -1 : 1; return sg * (Math.abs(d) + m / 60 + s / 3600); }
// UT milliseconds for a Julian Ephemeris Day (TT) — inverts jdTT via the model's own ΔT.
function msOfJde(jde) { var ms = M.msOfJd(jde); for (var i = 0; i < 3; i++) ms -= (M.jdTT(ms) - jde) * DAY; return ms; }

// ---- time ------------------------------------------------------------------------------------
near('JD: Meeus 7.a, 1957 Oct 4.81', M.jdUT(Date.UTC(1957, 9, 4) + 0.81 * DAY), 2436116.31, 1e-6);
near('JD: J2000.0', M.jdUT(Date.UTC(2000, 0, 1, 12)), 2451545.0, 1e-9);
near('JD: Unix epoch', M.jdUT(0), 2440587.5, 1e-9);
near('msOfJd round trip', M.msOfJd(M.jdUT(1765195200000)), 1765195200000, 1);
near('ΔT 2000 ≈ 64 s', M.deltaT(2000), 63.9, 1.0);
near('ΔT 1900 ≈ −2.8 s', M.deltaT(1900), -2.8, 1.0);
check('ΔT 2026 plausible (65–80 s)', M.deltaT(2026) > 65 && M.deltaT(2026) < 80, M.deltaT(2026));
near('ΔT 1820 ≈ 12 s', M.deltaT(1820), 12, 1.5);
near('ΔT 1700 ≈ 9 s', M.deltaT(1700), 8.8, 1);
near('ΔT 1000 ≈ 1574 s', M.deltaT(1000), 1574, 2);
check('ΔT continuous at the 1900 seam', Math.abs(M.deltaT(1899.999) - M.deltaT(1900)) < 0.2);
near('JDE − JD = ΔT', (M.jdTT(Date.UTC(2000, 0, 1)) - M.jdUT(Date.UTC(2000, 0, 1))) * 86400, M.deltaT(2000), 0.5);
near('GMST at J2000.0', M.gmst(2451545.0), 280.46061837, 1e-6);
near('GMST: Meeus 12.a (1987 Apr 10 0h UT)', M.gmst(M.jdUT(Date.UTC(1987, 3, 10))), hms(13, 10, 46.3668), 1e-5);
near('GMST: Meeus 12.b (1987 Apr 10 19:21 UT)', M.gmst(M.jdUT(Date.UTC(1987, 3, 10, 19, 21))), 128.7378734, 1e-5);
near('LST = GMST + east longitude', M.lst(Date.UTC(1987, 3, 10, 19, 21), -77.0656), M.n360(128.7378734 - 77.0656), 1e-5);
near('sidereal day is 23h56m04s', (function () {
  var t0 = Date.UTC(2026, 0, 1), a = M.lst(t0, 0);
  return M.n180(M.lst(t0 + 86164091, 0) - a);
})(), 0, 1e-3);

// ---- coordinates ---------------------------------------------------------------------------------
(function () {
  // Meeus 13.b: Venus from the U.S. Naval Observatory, 1987 Apr 10 19:21 UT
  var ra = hms(23, 9, 16.641), dec = dms(-6, 43, 11.61), lat = dms(38, 55, 17), lon = -dms(77, 3, 56);
  var t = Date.UTC(1987, 3, 10, 19, 21);
  var h = M.eqToHor(ra, dec, lat, M.lst(t, lon));
  near('RA/Dec → alt: Meeus 13.b', h.alt, 15.1249, 0.004);
  near('RA/Dec → az: Meeus 13.b (from north)', h.az, 68.0337 + 180, 0.004);
  var back = M.horToEq(h.alt, h.az, lat, M.lst(t, lon));
  angNear('alt/az → RA round trip', back.ra, ra, 1e-9);
  near('alt/az → Dec round trip', back.dec, dec, 1e-9);
})();
(function () {
  // zenith, the pole and the meridian
  var lat = 51.5, l = 123.4;
  var z = M.eqToHor(l, lat, lat, l);
  near('object at Dec = lat on the meridian is at the zenith', z.alt, 90, 1e-9);
  var p = M.eqToHor(0, 90, lat, l);
  near('celestial pole altitude = latitude', p.alt, lat, 1e-9);
  near('celestial pole azimuth = north', Math.abs(M.n180(p.az)), 0, 1e-6);
  var s = M.eqToHor(l, 0, lat, l);
  near('equator on the meridian: alt = 90 − lat', s.alt, 90 - lat, 1e-9);
  near('equator on the meridian: due south', s.az, 180, 1e-9);
  var e = M.eqToHor(l + 90, 0, lat, l), w = M.eqToHor(l - 90, 0, lat, l);
  near('equator 6h before the meridian: on the horizon', e.alt, 0, 1e-9);
  near('… due east (rising)', e.az, 90, 1e-9);
  near('equator 6h past the meridian: due west (setting)', w.az, 270, 1e-9);
  var hv = M.horVec(30, 120), aa = M.altAzOf(hv);
  near('horVec/altAzOf round trip alt', aa.alt, 30, 1e-12);
  near('horVec/altAzOf round trip az', aa.az, 120, 1e-12);
  near('separation of two points 90° apart', M.sepRaDec(0, 0, 90, 0), 90, 1e-9);
  near('separation across the pole', M.sepRaDec(0, 80, 180, 80), 20, 1e-9);
})();
(function () {
  // Meeus 21.b: θ Persei, J2000.0 → 2028 Nov 13.19 TD, with proper motion
  var years = (2462088.69 - 2451545.0) / 365.25;
  var ra0 = hms(2, 44, 11.986) + 0.03425 * years * 15 / 3600, dec0 = dms(49, 13, 42.48) - 0.0895 * years / 3600;
  var p = M.precess(ra0, dec0, msOfJde(2462088.69));
  near('precession: Meeus 21.b RA', p.ra, hms(2, 46, 11.331), 0.0002);
  near('precession: Meeus 21.b Dec', p.dec, dms(49, 20, 54.54), 0.0002);
  var b = M.toJ2000(p.ra, p.dec, msOfJde(2462088.69));
  near('precession round trip RA', b.ra, ra0, 1e-9);
  near('precession round trip Dec', b.dec, dec0, 1e-9);
  near('obliquity J2000', M.obliquity(0), 23.4392911, 1e-6);
  var q = M.eclToEq(90, 0, 23.4392911);
  near('ecliptic 90° → RA 6h', q.ra, 90, 1e-9);
  near('ecliptic 90° → Dec = obliquity', q.dec, 23.4392911, 1e-9);
  var r = M.eqToEcl(q.ra, q.dec, 23.4392911);
  near('eqToEcl round trip', r.lon, 90, 1e-9);
  var gc = M.sph(M.galToEq(0, 0)), gp = M.sph(M.galToEq(0, 90));
  near('galactic center RA', gc.ra, 266.405, 0.01);
  near('galactic center Dec', gc.dec, -28.936, 0.01);
  near('north galactic pole RA', gp.ra, 192.859, 0.01);
  near('north galactic pole Dec', gp.dec, 27.128, 0.01);
})();

// ---- Sun & Moon ----------------------------------------------------------------------------------
(function () {
  var s = M.sunCoords(2448908.5);   // Meeus 25.a, 1992 Oct 13.0 TD
  near('Sun RA: Meeus 25.a', s.ra, hms(13, 13, 31.4), 0.005);
  near('Sun Dec: Meeus 25.a', s.dec, dms(-7, 47, 6), 0.005);
  near('Sun distance: Meeus 25.a', s.dist, 0.99766, 2e-5);
  var m = M.moonCoords(2448724.5);  // Meeus 47.a, 1992 Apr 12 0h TD
  near('Moon longitude: Meeus 47.a', m.lon, 133.162655, 0.003);
  near('Moon latitude: Meeus 47.a', m.lat, -3.229126, 0.003);
  near('Moon distance: Meeus 47.a', m.dist, 368409.7, 15);
  near('Moon illuminated fraction: Meeus 48.a', M.moonPhaseAt(2448724.5).fraction, 0.6786, 0.0015);
  // Meeus 49.a: new moon 1977 Feb 18 3:37:42 TD
  var nm = M.nextPhase(Date.UTC(1977, 1, 10), 0, 1), want = msOfJde(M.jdUT(Date.UTC(1977, 1, 18, 3, 37, 42)));
  near('new moon: Meeus 49.a (minutes)', (nm - want) / MIN, 0, 2);
  // December 2026 phases (independent ephemeris)
  var t0 = Date.UTC(2026, 11, 1);
  near('new moon 2026-12-09 (min)', (M.nextPhase(t0, 0, 1) - Date.parse('2026-12-09T00:52:31Z')) / MIN, 0, 3);
  near('first quarter 2026-12-17 (min)', (M.nextPhase(t0, 90, 1) - Date.parse('2026-12-17T05:43:15Z')) / MIN, 0, 3);
  near('full moon 2026-12-24 (min)', (M.nextPhase(t0, 180, 1) - Date.parse('2026-12-24T01:28:45Z')) / MIN, 0, 3);
  near('last quarter 2026-12-01 (min)', (M.nextPhase(t0, 270, 1) - Date.parse('2026-12-01T06:09:15Z')) / MIN, 0, 3);
  near('previous full moon search', (M.nextPhase(Date.UTC(2026, 11, 30), 180, -1) - Date.parse('2026-12-24T01:28:45Z')) / MIN, 0, 3);
  var mi = M.moonInfo(Date.parse('2026-12-20T12:00:00Z'));
  eq('phase name between first quarter and full', mi.name, 'Waxing Gibbous');
  check('waxing flag', mi.waxing === true);
  check('next full after the date', mi.nextFull > Date.parse('2026-12-20T12:00:00Z') && mi.nextFull < Date.parse('2026-12-25T00:00:00Z'));
  near('age ≈ days since new moon', mi.age, (Date.parse('2026-12-20T12:00:00Z') - Date.parse('2026-12-09T00:52:31Z')) / DAY, 0.05);
  near('full moon is ~100% lit', M.moonPhaseAt(M.jdTT(Date.parse('2026-12-24T01:28:45Z'))).fraction, 1, 0.003);
  near('new moon is ~0% lit', M.moonPhaseAt(M.jdTT(Date.parse('2026-12-09T00:52:31Z'))).fraction, 0, 0.003);
  near('first quarter is ~50% lit', M.moonPhaseAt(M.jdTT(Date.parse('2026-12-17T05:43:15Z'))).fraction, 0.5, 0.01);
  eq('phase names', [0, 45, 90, 135, 180, 225, 270, 315, 359].map(M.phaseName).join('|'),
    'New Moon|Waxing Crescent|First Quarter|Waxing Gibbous|Full Moon|Waning Gibbous|Last Quarter|Waning Crescent|New Moon');
})();

// ---- planets vs an independent ephemeris (J2000 RA/Dec, light-time corrected) ------------------------
var PLANET_REF = [
  ['2000-01-01T00:00:00Z', 'mercury', 271.2307, -24.3805, 1.41308], ['2000-01-01T00:00:00Z', 'venus', 239.2801, -18.3168, 1.13433],
  ['2000-01-01T00:00:00Z', 'mars', 330.1537, -13.3205, 1.84695], ['2000-01-01T00:00:00Z', 'jupiter', 23.8524, 8.5882, 4.61352],
  ['2000-01-01T00:00:00Z', 'saturn', 38.7771, 12.6174, 8.64541], ['2000-01-01T00:00:00Z', 'uranus', 317.4561, -17.0285, 20.72221],
  ['2000-01-01T00:00:00Z', 'neptune', 305.4263, -19.2138, 31.02097],
  ['2026-12-08T21:00:00Z', 'mercury', 241.5508, -20.2428, 1.33348], ['2026-12-08T21:00:00Z', 'venus', 211.3293, -10.2166, 0.48128],
  ['2026-12-08T21:00:00Z', 'mars', 157.103, 12.2971, 1.10867], ['2026-12-08T21:00:00Z', 'jupiter', 149.1331, 13.4262, 4.91403],
  ['2026-12-08T21:00:00Z', 'saturn', 7.9427, 0.6498, 9.01383], ['2026-12-08T21:00:00Z', 'uranus', 60.7269, 20.5658, 18.46999],
  ['2026-12-08T21:00:00Z', 'neptune', 1.6915, -0.7829, 29.60975],
  ['2040-06-15T06:00:00Z', 'mercury', 99.4588, 21.5399, 0.59656], ['2040-06-15T06:00:00Z', 'venus', 88.1674, 23.8528, 1.72886],
  ['2040-06-15T06:00:00Z', 'mars', 145.8897, 15.0288, 1.9349], ['2040-06-15T06:00:00Z', 'jupiter', 173.6018, 4.1891, 5.38228],
  ['2040-06-15T06:00:00Z', 'saturn', 185.3357, 0.4018, 9.35686], ['2040-06-15T06:00:00Z', 'uranus', 123.1082, 20.5307, 19.37313],
  ['2040-06-15T06:00:00Z', 'neptune', 32.8689, 11.4247, 30.45776],
];
var worst = 0;
PLANET_REF.forEach(function (r) {
  var p = M.planetCoords(r[1], M.jdTT(Date.parse(r[0])));
  var s = M.sepRaDec(p.raJ, p.decJ, r[2], r[3]);
  worst = Math.max(worst, s);
  near(r[1] + ' position ' + r[0].slice(0, 10) + ' (deg off)', s, 0, 0.25);
  near(r[1] + ' distance ' + r[0].slice(0, 10) + ' (AU, relative)', p.dist / r[4], 1, 0.005);
});
check('planet positions: worst error under 0.25°', worst < 0.25, worst);
(function () {
  var jde = M.jdTT(Date.parse('2026-12-08T21:00:00Z'));
  var v = M.planetCoords('venus', jde), j = M.planetCoords('jupiter', jde), s = M.planetCoords('saturn', jde);
  check('Venus brighter than −3.5 near inferior conjunction’s end', v.mag < -3.5, v.mag);
  near('Jupiter magnitude ≈ −2.3', j.mag, -2.3, 0.25);
  near('Saturn magnitude ≈ 0.7', s.mag, 0.7, 0.35);
  check('superior planet almost fully lit', j.fraction > 0.98 && s.fraction > 0.99);
  near('Jupiter apparent size ≈ 40″', j.diam, 40, 1.5);
  near('helio radius of Jupiter ≈ 5 AU', j.r, 5.2, 0.3);
  var k = M.kepler(30, 0.5), E = k * M.RAD;
  near('Kepler’s equation solved', E - 0.5 * Math.sin(E), 30 * M.RAD, 1e-10);
})();

// ---- rise / transit / set ----------------------------------------------------------------------
var RS_REF = [
  ['London', 51.5074, -0.1278, 'sun', '2026-12-08T07:52:39Z', '2026-12-08T15:51:53Z'],
  ['London', 51.5074, -0.1278, 'moon', '2026-12-08T07:51:39Z', '2026-12-08T14:50:13Z'],
  ['London', 51.5074, -0.1278, 'jupiter', '2026-12-08T21:34:49Z', '2026-12-08T12:02:31Z'],
  ['Sydney', -33.8688, 151.2093, 'sun', '2026-12-08T18:37:09Z', '2026-12-08T08:56:52Z'],
  ['Sydney', -33.8688, 151.2093, 'moon', '2026-12-08T18:11:37Z', '2026-12-08T08:29:18Z'],
  ['Sydney', -33.8688, 151.2093, 'jupiter', '2026-12-08T13:17:34Z', '2026-12-08T00:12:20Z'],
  ['Denver', 39.7392, -104.9903, 'sun', '2026-12-08T14:08:30Z', '2026-12-08T23:35:16Z'],
  ['Denver', 39.7392, -104.9903, 'moon', '2026-12-08T14:08:14Z', '2026-12-08T23:04:05Z'],
  ['Denver', 39.7392, -104.9903, 'jupiter', '2026-12-08T05:01:36Z', '2026-12-08T18:36:15Z'],
];
RS_REF.forEach(function (r) {
  var body = r[3] === 'sun' ? M.SUN : r[3] === 'moon' ? M.MOON : { type: 'planet', id: r[3] };
  var t0 = Date.UTC(2026, 11, 8), ev = M.crossings(M.altFn(body, r[1], r[2]), t0, t0 + 2 * DAY, M.riseAlt(body), 10 * MIN);
  var rise = ev.filter(function (e) { return e.kind === 'rise'; })[0], set = ev.filter(function (e) { return e.kind === 'set'; })[0];
  var tol = r[3] === 'moon' ? 4 : 2;
  near(r[0] + ' ' + r[3] + 'rise (min)', rise ? (rise.t - Date.parse(r[4])) / MIN : NaN, 0, tol);
  near(r[0] + ' ' + r[3] + 'set (min)', set ? (set.t - Date.parse(r[5])) / MIN : NaN, 0, tol);
});
(function () {
  var t = Date.parse('2026-12-08T21:00:00Z');
  var pj = M.pass({ type: 'planet', id: 'jupiter' }, t, 51.5074, -0.1278);
  check('Jupiter below the horizon at 9 PM London', pj.up === false);
  check('pass: rise < transit < set', pj.rise < pj.transit && pj.transit < pj.set, JSON.stringify(pj));
  near('Jupiter transit altitude ≈ 90 − lat + dec', pj.transitAlt, 90 - 51.5074 + 13.2, 0.6);
  var ps = M.pass(M.SUN, Date.parse('2026-12-08T12:00:00Z'), 51.5074, -0.1278);
  check('Sun up at noon in London', ps.up === true);
  near('solar noon in London ≈ 11:53 UT', (ps.transit - Date.parse('2026-12-08T11:52:00Z')) / MIN, 0, 3);
  var polaris = { type: 'star', raJ: 37.954, decJ: 89.264 }, acen = { type: 'star', raJ: 219.902, decJ: -60.834 };
  eq('Polaris is circumpolar from London', M.pass(polaris, t, 51.5, 0).always, 'up');
  eq('α Centauri never rises from London', M.pass(acen, t, 51.5, 0).always, 'down');
  eq('α Centauri is circumpolar from Ushuaia', M.pass(acen, t, -54.8, -68.3).always, 'up');
  // crossings / maxima / intervals on a toy curve
  var f = function (ms) { return Math.sin(ms / HOUR * Math.PI / 6) * 10; };   // period 12 h
  var cr = M.crossings(f, 1, 24 * HOUR, 0, 20 * MIN);
  eq('toy crossings count', cr.length, 3);
  near('toy crossing at 6 h', cr[0].t / HOUR, 6, 0.01);
  eq('toy crossing kinds', cr.map(function (c) { return c.kind; }).join(','), 'set,rise,set');
  var mx = M.maxima(f, 0, 24 * HOUR, 20 * MIN);
  near('toy maxima at 3 h', mx[0].t / HOUR, 3, 0.01);
  near('toy maximum value', mx[0].alt, 10, 1e-4);
  var iv = M.intervals(function (ms) { return f(ms) > 5; }, 0, 24 * HOUR, 15 * MIN);
  eq('toy intervals count', iv.length, 2);
  near('toy interval start at 1 h', iv[0].start / HOUR, 1, 0.01);
  near('toy interval end at 5 h', iv[0].end / HOUR, 5, 0.01);
  eq('rise altitudes', [M.riseAlt(M.SUN), M.riseAlt(M.MOON), M.riseAlt({ type: 'star' })].join(','), '-0.8333,-0.83,-0.5667');
})();

// ---- time zones & tonight ----------------------------------------------------------------------
(function () {
  eq('valid zone', M.validTz('Europe/London'), true);
  eq('invalid zone', M.validTz('Mars/Olympus'), false);
  eq('empty zone', M.validTz(''), false);
  eq('New York offset in July', M.tzOffset(Date.UTC(2026, 6, 1), 'America/New_York'), -240);
  eq('New York offset in January', M.tzOffset(Date.UTC(2026, 0, 1), 'America/New_York'), -300);
  eq('Kathmandu offset', M.tzOffset(Date.UTC(2026, 0, 1), 'Asia/Kathmandu'), 345);
  eq('zonedTime: 9 PM in London, December', M.zonedTime(2026, 12, 8, 21, 0, 'Europe/London'), Date.UTC(2026, 11, 8, 21));
  eq('zonedTime: 9 PM in Sydney (DST)', M.zonedTime(2026, 12, 8, 21, 0, 'Australia/Sydney'), Date.UTC(2026, 11, 8, 10));
  var gap = M.zonedTime(2026, 3, 8, 2, 30, 'America/New_York'), w = M.wallParts(gap, 'America/New_York');
  eq('zonedTime: DST gap resolves to 3:30', w.h + ':' + w.mi, '3:30');
  eq('zonedTime: repeated hour picks the first (EDT)', M.zonedTime(2026, 11, 1, 1, 30, 'America/New_York'), Date.UTC(2026, 10, 1, 5, 30));
  var wp = M.wallParts(Date.UTC(2026, 11, 8, 23, 59), 'Asia/Tokyo');
  eq('wallParts', [wp.y, wp.m, wp.d, wp.h, wp.mi].join('-'), '2026-12-9-8-59');
  eq('nightStart after midnight = previous noon', M.nightStart(Date.UTC(2026, 11, 9, 3), 'Europe/London'), Date.UTC(2026, 11, 8, 12));
  eq('nightStart in the evening = today’s noon', M.nightStart(Date.UTC(2026, 11, 8, 21), 'Europe/London'), Date.UTC(2026, 11, 8, 12));
  eq('nightStart in the morning = yesterday’s noon', M.nightStart(Date.UTC(2026, 11, 8, 11), 'Europe/London'), Date.UTC(2026, 11, 7, 12));
  eq('zoneForLon keeps a fitting device zone', M.zoneForLon(-0.1, 'Europe/London', Date.UTC(2026, 0, 1)), 'Europe/London');
  eq('zoneForLon falls back to Etc/GMT−n far away', M.zoneForLon(139.7, 'Europe/London', Date.UTC(2026, 0, 1)), 'Etc/GMT-9');
  eq('zoneForLon near Greenwich → UTC', M.zoneForLon(2, 'America/New_York', Date.UTC(2026, 0, 1)), 'UTC');
})();
(function () {
  var T = M.tonight(Date.parse('2026-12-08T21:00:00Z'), 51.5074, -0.1278, 'Europe/London');
  near('tonight: London sunset (min)', (T.sunset - Date.parse('2026-12-08T15:51:53Z')) / MIN, 0, 2);
  near('tonight: London sunrise (min)', (T.sunrise - Date.parse('2026-12-09T07:53:30Z')) / MIN, 0, 3);
  eq('tonight: London gets astronomical darkness', T.darkKind, 'astronomical');
  check('tonight: twilight order', T.sunset < T.civil.pm && T.civil.pm < T.nautical.pm && T.nautical.pm < T.astro.pm &&
    T.astro.am < T.nautical.am && T.nautical.am < T.civil.am && T.civil.am < T.sunrise);
  check('tonight: dark window is the astronomical one', Math.abs(T.dark.start - T.astro.pm) < 2 * MIN && Math.abs(T.dark.end - T.astro.am) < 2 * MIN);
  check('tonight: near new moon the whole dark window is good', T.best && T.best.start === T.dark.start && T.best.end === T.dark.end);
  eq('tonight: moon phase', T.moon.info.name, 'New Moon');
  eq('tonight: seven planets listed', T.planets.length, 7);
  var vis = T.planets.filter(function (p) { return p.visible; }).map(function (p) { return p.id; });
  check('tonight: Jupiter, Saturn, Mars, Venus visible', ['jupiter', 'saturn', 'mars', 'venus'].every(function (id) { return vis.indexOf(id) >= 0; }), vis.join(','));
  check('tonight: Mercury too close to the Sun', vis.indexOf('mercury') < 0);
  check('tonight: visible planets listed first', T.planets.slice(0, vis.length).every(function (p) { return p.visible; }));
  var jup = T.planets.filter(function (p) { return p.id === 'jupiter'; })[0];
  check('tonight: Jupiter peaks before dawn, high in the south', jup.peak.alt > 45 && Math.abs(jup.az - 180) < 30, JSON.stringify(jup.peak) + ' az ' + jup.az);
  var full = M.tonight(Date.parse('2026-12-24T21:00:00Z'), 51.5074, -0.1278, 'Europe/London');
  check('tonight: full moon night has no moonless window', !full.best, JSON.stringify(full.best));
  check('tonight: full moon is up most of the night', full.moon.up.length > 0);
  var polarN = M.tonight(Date.parse('2026-12-21T21:00:00Z'), 69.6492, 18.9553, 'Europe/Oslo');
  eq('tonight: Tromsø in December is polar night', polarN.polar, 'night');
  var polarD = M.tonight(Date.parse('2026-06-21T21:00:00Z'), 78.2232, 15.6267, 'Arctic/Longyearbyen');
  eq('tonight: Svalbard in June is midnight sun', polarD.polar, 'day');
  check('tonight: midnight sun has no dark window', polarD.dark === null && polarD.night === null);
  var white = M.tonight(Date.parse('2026-06-21T21:00:00Z'), 59.3293, 18.0686, 'Europe/Stockholm');
  check('tonight: Stockholm midsummer never gets astronomically dark', white.darkKind !== 'astronomical' && white.polar === null, white.darkKind);
  var syd = M.tonight(Date.parse('2026-12-08T10:00:00Z'), -33.8688, 151.2093, 'Australia/Sydney');
  near('tonight: Sydney sunset (min)', (syd.sunset - Date.parse('2026-12-08T08:56:52Z')) / MIN, 0, 2);
})();

// ---- projection ----------------------------------------------------------------------------------
(function () {
  var R = 200, V = M.view({ fwd: [0, 0, 1], up: [0, 1, 0], k: R / 2, cx: 300, cy: 250 });
  var z = V.project([0, 0, 1]);
  near('zenith at the center x', z[0], 300, 1e-9);
  near('zenith at the center y', z[1], 250, 1e-9);
  var hN = V.project(M.horVec(0, 0)), hE = V.project(M.horVec(0, 90)), hS = V.project(M.horVec(0, 180));
  near('horizon lands on the rim', Math.hypot(hN[0] - 300, hN[1] - 250), R, 1e-9);
  check('north is up', hN[1] < 250 && Math.abs(hN[0] - 300) < 1e-9);
  check('east is on the left (chart held overhead)', hE[0] < 300 && Math.abs(hE[1] - 250) < 1e-9);
  check('south is down', hS[1] > 250);
  near('altitude 45° at R·tan(22.5°)', Math.hypot(V.project(M.horVec(45, 33))[0] - 300, V.project(M.horVec(45, 33))[1] - 250), R * Math.tan(22.5 * M.RAD), 1e-9);
  // round trip on many points, in a tilted view too
  var W = M.view({ fwd: M.horVec(20, 135), up: [0, 0, 1], k: 321, cx: 10, cy: 20 }), maxErr = 0;
  for (var i = 0; i < 200; i++) {
    var h = M.horVec(-60 + (i * 37) % 150, (i * 53) % 360), p = W.project(h);
    if (!p) continue;
    var b = W.unproject(p[0], p[1]);
    maxErr = Math.max(maxErr, M.sep(h, b));
  }
  near('project/unproject round trip (deg)', maxErr, 0, 1e-9);
  check('the point behind the view is not drawn', W.project(M.horVec(-20, 315)) === null);
  // stereographic is conformal: a small circle stays a circle
  var c0 = W.project(M.horVec(30, 100)), rs = [];
  for (var a = 0; a < 360; a += 45) {
    var q = M.unit([0, 0, 0].map(function (_, j) { return M.horVec(30, 100)[j]; }));
    var pt = W.project(M.horVec(30 + 0.5 * Math.sin(a * M.RAD), 100 + 0.5 * Math.cos(a * M.RAD) / Math.cos(30 * M.RAD)));
    rs.push(Math.hypot(pt[0] - c0[0], pt[1] - c0[1]));
  }
  near('conformal: small circle stays round', (Math.max.apply(null, rs) - Math.min.apply(null, rs)) / rs[0], 0, 0.02);
  // device orientation
  var d = M.deviceView(0, 90, 0, 0);
  near('upright phone, alpha 0: camera looks north', M.sep(d.fwd, [0, 1, 0]), 0, 1e-9);
  near('upright phone: screen top is up', M.sep(d.up, [0, 0, 1]), 0, 1e-9);
  var flat = M.deviceView(0, 0, 0, 0);
  near('flat phone: camera looks down', M.sep(flat.fwd, [0, 0, -1]), 0, 1e-9);
  var west = M.deviceView(90, 90, 0, 0);
  near('alpha 90 (turned left): camera looks west', M.sep(west.fwd, [-1, 0, 0]), 0, 1e-9);
  var up30 = M.deviceView(180, 120, 0, 0), aa = M.altAzOf(up30.fwd);
  near('tilted back 30°: looks 30° up', aa.alt, 30, 1e-9);
  near('… toward the south', aa.az, 180, 1e-9);
  var land = M.deviceView(0, 90, 0, 90);
  near('landscape keeps the camera direction', M.sep(land.fwd, [0, 1, 0]), 0, 1e-9);
  near('landscape: screen up is now horizontal', land.up[2], 0, 1e-9);
})();

// ---- data parsing --------------------------------------------------------------------------------
(function () {
  var st = M.parseStars('# comment\n2491,101287,-16716,-146,0,A1V,9,Alp,CMa\nbad,line\n424,37954,89264,202,60,F7Ib-IIv,1,Alp,UMi\n' +
    '9999,400000,0,100,,A0,,,And\n5,1000,95000,100,,A0,,,And\n8,1000,1000,abc,,A0,,,And\n5984,240000,-10000,500,,K0,,Alp2,Lib\n33,1700,-5000,420,,K0III,33,,Psc\n');
  eq('parseStars: bad rows skipped', st.length, 4);
  eq('parseStars: Sirius fields', [st[0].hr, st[0].raJ, st[0].decJ, st[0].mag, st[0].bv, st[0].sp].join('|'), '2491|101.287|-16.716|-1.46|0|A1V');
  eq('parseStars: empty B−V is null', st[2].bv, null);
  eq('designation: Greek', st[0].des, 'α CMa');
  eq('designation: Greek with index', st[2].des, 'α² Lib');
  eq('designation: Flamsteed', st[3].des, '33 Psc');
  eq('designation: none', M.designation('', 0, 'And'), '');
  var b = M.parseBounds('UMi,0,8640,2112;Bad,1,2;And,0,100,-24;');
  eq('parseBounds', JSON.stringify(b), JSON.stringify([['UMi', 0, 360, 88], ['And', 0, 100 / 24, -1]]));
})();
(function () {
  var data = M.parseData(D);
  check('data: ≥ 1600 stars', data.stars.length >= 1600, data.stars.length);
  check('data: every star with V ≤ 5.0 from the catalog', data.stars.filter(function (s) { return s.mag <= 5.0; }).length >= 1550);
  eq('data: 88 constellations', Object.keys(data.cons).length, 88);
  check('data: ≥ 55 figures', data.figures.length >= 55, data.figures.length);
  check('data: ≥ 20 deep-sky objects', data.dsos.length >= 20, data.dsos.length);
  check('data: boundaries parsed', data.bounds.length > 300, data.bounds.length);
  var sirius = data.stars.filter(function (s) { return s.name === 'Sirius'; })[0];
  check('data: Sirius named and described', sirius && sirius.hr === 2491 && sirius.desc.length > 20 && sirius.ly > 8 && sirius.ly < 9);
  check('data: brightest star is Sirius', data.stars.reduce(function (a, s) { return s.mag < a.mag ? s : a; }).name === 'Sirius');
  var allIn = true, figStars = 0, agree = 0;
  data.figures.forEach(function (f) {
    f.lines.forEach(function (pl) { pl.forEach(function (hr) { if (!data.byHr[hr]) allIn = false; }); });
    var seen = {};
    f.lines.forEach(function (pl) { pl.forEach(function (hr) { seen[hr] = 1; }); });
    Object.keys(seen).forEach(function (hr) { figStars++; if (data.byHr[hr].con === f.con) agree++; });
    check('figure ' + f.con + ' has a name and a label point', !!f.name && Math.abs(M.len(f.label) - 1) < 1e-9);
  });
  check('data: every figure star exists', allIn);
  check('data: figure stars belong to their constellation (≥ 95 %)', agree / figStars >= 0.95, agree + '/' + figStars);
  var named = data.stars.filter(function (s) { return s.name; });
  check('data: ≥ 150 named stars', named.length >= 150, named.length);
  check('data: every named star has a description', named.every(function (s) { return s.desc && /[.!?]$/.test(s.desc); }));
  check('data: no straight quotes or model names in text', named.concat(data.dsos).every(function (s) { return !/["']/.test(s.desc) && !/\b(GPT|Claude|Gemini)\b/.test(s.desc); }));
  data.dsos.forEach(function (d) { check('dso ' + d.id + ' sane', d.name && d.kind && d.desc && d.raJ >= 0 && d.raJ < 360 && Math.abs(d.decJ) <= 90 && (d.mag === null || d.mag < 10)); });
  eq('dso: a dark nebula has no magnitude', data.dsos.filter(function (d) { return d.id === 'Coalsack'; })[0].mag, null);
  // boundaries: known stars land in their constellation
  var look = function (ra, dec) { return M.constellationAt(data.bounds, ra, dec); };
  eq('boundary: Sirius in Canis Major', look(101.287, -16.716), 'CMa');
  eq('boundary: Polaris in Ursa Minor', look(37.954, 89.264), 'UMi');
  eq('boundary: Vega in Lyra', look(279.234, 38.784), 'Lyr');
  eq('boundary: Betelgeuse in Orion', look(88.793, 7.407), 'Ori');
  eq('boundary: south celestial pole in Octans', look(0, -89.9), 'Oct');
  eq('boundary: M31 in Andromeda', look(10.6846, 41.2692), 'And');
  eq('boundary: galactic center in Sagittarius', look(266.405, -28.936), 'Sgr');
  var mism = 0, bright = data.stars.filter(function (s) { return s.mag < 4.5; });
  bright.forEach(function (s) { if (look(s.raJ, s.decJ) !== s.con) mism++; });
  eq('boundary: catalog constellation matches for every star brighter than 4.5', mism, 0);
  check('data: tolerant of junk', M.parseData({ stars: 'x', con: 'no', lines: { Ori: [[1, 2]] }, dso: [null, ['M1', 'x', 'y', 'bad']] }).stars.length === 0);
  check('data: tolerant of nothing', M.parseData(null).figures.length === 0);
})();

// ---- star look, places, formatting -------------------------------------------------------------
(function () {
  eq('starKind: giant', M.starKind('K0III').text, 'Orange giant star (K0 III)');
  eq('starKind: dwarf', M.starKind('G2V').text, 'Yellow main-sequence star (G2 V)');
  eq('starKind: supergiant', M.starKind('M1Iab').text, 'Red supergiant star (M1 Iab)');
  eq('starKind: unknown', M.starKind('pec').text, 'Star');
  var blue = M.bvColor(-0.3), red = M.bvColor(1.8), white = M.bvColor(null);
  check('bvColor: blue stars are bluer', blue[2] > blue[0]);
  check('bvColor: red stars are redder', red[0] > red[2]);
  eq('bvColor: unknown is near-white', white.join(','), '240,240,240');
  check('bvColor: clamps', M.bvColor(9).join() === M.bvColor(2).join() && M.bvColor(-9).join() === M.bvColor(-0.4).join());
  check('starRadius: brighter is bigger', M.starRadius(-1, 1) > M.starRadius(2, 1) && M.starRadius(2, 1) > M.starRadius(5, 1));
  check('starRadius: zoom grows dots', M.starRadius(3, 4) > M.starRadius(3, 1));
  check('starRadius: never vanishes', M.starRadius(9, 1) >= 0.55);

  var ll = M.parseLatLon;
  eq('parseLatLon: decimal', JSON.stringify(ll('40.7128, -74.006')), '{"lat":40.7128,"lon":-74.006}');
  eq('parseLatLon: spaces', JSON.stringify(ll('51.5 -0.13')), '{"lat":51.5,"lon":-0.13}');
  eq('parseLatLon: Unicode minus', JSON.stringify(ll('−33.86, 151.21')), '{"lat":-33.86,"lon":151.21}');
  eq('parseLatLon: hemispheres', JSON.stringify(ll('33.9 S 151.2 E')), '{"lat":-33.9,"lon":151.2}');
  eq('parseLatLon: DMS', JSON.stringify(ll('40°42′46″N 74°0′22″W')), '{"lat":40.7128,"lon":-74.0061}');
  eq('parseLatLon: E/N order swapped', JSON.stringify(ll('74°W, 40°N')), '{"lat":40,"lon":-74}');
  eq('parseLatLon: out of range', ll('95, 10'), null);
  eq('parseLatLon: one number', ll('42'), null);
  eq('parseLatLon: words', ll('London'), null);
  eq('parseLatLon: empty', ll(''), null);

  eq('searchCities: prefix', M.searchCities('tok')[0].name, 'Tokyo');
  eq('searchCities: accents folded', M.searchCities('sao')[0].name, 'São Paulo');
  eq('searchCities: word start', M.searchCities('york')[0].name, 'New York');
  eq('searchCities: by country', M.searchCities('japan').length, 2);
  eq('searchCities: empty', M.searchCities('  ').length, 0);
  check('searchCities: max respected', M.searchCities('a', 5).length === 5);
  check('cities: every zone valid', M.CITIES.every(function (c) { return M.validTz(c[4]) && Math.abs(c[2]) <= 90 && Math.abs(c[3]) <= 180; }));
  var nl = M.normLoc({ name: 'X', lat: '12.345678', lon: -45, tz: 'Bogus/Zone', admin: 'A' });
  eq('normLoc: rounds and drops a bad zone', JSON.stringify(nl), JSON.stringify({ name: 'X', region: 'A', lat: 12.3457, lon: -45, tz: '', source: 'manual' }));
  eq('normLoc: rejects junk', M.normLoc({ lat: 100, lon: 0 }), null);
  eq('normLoc: rejects null', M.normLoc(null), null);
  eq('normLoc: default name', M.normLoc({ lat: 1, lon: 2 }).name, '1.00, 2.00');
  var rt = M.normLoc(JSON.parse(JSON.stringify(M.normLoc({ name: 'Tromsø', region: 'Norway', lat: 69.6492, lon: 18.9553, tz: 'Europe/Oslo', source: 'city' }))));
  eq('normLoc: survives a JSON round trip (stored prefs)', rt.name + '|' + rt.tz + '|' + rt.lat, 'Tromsø|Europe/Oslo|69.6492');

  eq('compass 16', M.compass(200), 'SSW');
  eq('compass 8', M.compass(200, true), 'S');
  eq('compass wraps', M.compass(359), 'N');
  eq('fmtRA', M.fmtRA(101.287), '6h 45m 09s');
  eq('fmtRA rounding to 24h', M.fmtRA(359.99999), '0h 00m 00s');
  eq('fmtDec negative', M.fmtDec(-16.716), '−16° 42′ 58″');
  eq('fmtDec positive', M.fmtDec(38.7837), '+38° 47′ 01″');
  eq('fmtDeg no negative zero', M.fmtDeg(-0.04, 1), '0.0°');
  eq('fmtDeg minus sign, symmetric rounding', M.fmtDeg(-12.25, 1), '−12.3°');
eq('fmtDeg positive', M.fmtDeg(12.25, 1), '12.3°');
  eq('fmtMag', M.fmtMag(-1.46), '−1.5');
  eq('fmtMag zero', M.fmtMag(-0.01), '0.0');
  eq('fmtLy small', M.fmtLy(8.6), '8.6 light-years');
  eq('fmtLy hundreds', M.fmtLy(642), '640 light-years');
  eq('fmtLy millions', M.fmtLy(2500000), '2.5 million light-years');
  eq('fmtAU', M.fmtAU(4.914), '4.91 AU · 40.9 light-minutes');
  eq('fmtAU far', M.fmtAU(29.61), '29.6 AU · 4.1 light-hours');
  eq('grp', M.grp(1234567), '1,234,567');
})();

if (failed) { console.error('nightsky: FAILED — ' + failed + ' of ' + n + ' checks'); process.exit(1); }
console.log('nightsky: ok — ' + n + ' checks');
