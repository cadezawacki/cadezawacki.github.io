// node txt/widgets/compass/compass.test.js — headings held flat and upright, the dial across north, the earth's field, the sun.
const M = require('./compass.js');
let right = 0; const t0 = Date.now();
function test(name, fn) { try { fn(); right++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + String(e && e.stack || e).split('\n').slice(0, 3).join('\n     ')); process.exitCode = 1; } }
const ok = (v, what) => { if (!v) throw new Error(what || 'not true'); };
const near = (a, b, tol, what) => ok(Math.abs(M.n180(a - b)) <= tol, (what || '') + ' ' + a + ' vs ' + b);

test('heading held flat: alpha is counterclockwise, the heading clockwise', () => {
  for (const a of [0, 30, 90, 200, 359]) near(M.heading(a, 0, 0, 0).h, 360 - a, 1e-6, 'alpha ' + a);
  ok(M.heading(10, 0, 0, 0).flat > 0.99, 'flat');
});
test('heading held upright, the camera ahead; tilted in between; screen turned sideways', () => {
  for (const a of [0, 45, 120, 300]) { near(M.heading(a, 90, 0, 0).h, 360 - a, 1e-6, 'upright ' + a); near(M.heading(a, 60, 0, 0).h, 360 - a, 1e-6, 'tilted ' + a); near(M.heading(a, 120, 0, 0).h, 360 - a, 1e-6, 'past upright ' + a); }
  ok(M.heading(0, 90, 0, 0).flat < 0.01, 'upright is not flat');
  near(M.heading(0, 0, 0, 90).h, 90, 1e-6, 'flat, screen turned left: its top points east');
  near(M.heading(0, 0, -90, 90).h, 90, 1e-6, 'upright in landscape (gamma −90, alpha 0): the camera faces east'); near(M.heading(90, 0, -90, 90).h, 0, 1e-6, 'and turned a quarter: north');
  // a small wobble of the hand moves the heading only a little, flat or upright
  for (const b of [5, 45, 85]) near(M.heading(40, b, 4, 0).h, M.heading(40, b, 0, 0).h, 8, 'wobble at beta ' + b);
});
test('heading against the W3C DeviceOrientation spec (its compassHeading example; flat: 360 − alpha), with a 10° wobble', () => {
  const d = Math.PI / 180, w3c = (al, be, ga) => { const x = be * d, y = ga * d, z = al * d, Vx = -Math.cos(z) * Math.sin(y) - Math.sin(z) * Math.sin(x) * Math.cos(y), Vy = -Math.sin(z) * Math.sin(y) + Math.cos(z) * Math.sin(x) * Math.cos(y); let h = Math.atan(Vx / Vy); if (Vy < 0) h += Math.PI; else if (Vx < 0) h += 2 * Math.PI; return h / d; };
  const off = (a, b) => Math.abs(M.n180(a - b)); let worst = [0, 0, 0];
  for (let al = 0; al < 360; al += 15) for (const w1 of [-10, 0, 10]) for (const w2 of [-10, 0, 10]) {
    worst[0] = Math.max(worst[0], off(M.heading(al, w1, w2, 0).h, 360 - al));                  // flat, top of the screen
    worst[1] = Math.max(worst[1], off(M.heading(al, 90 + w1, w2, 0).h, w3c(al, 90 + w1, w2)));   // upright, the back camera
    worst[2] = Math.max(worst[2], off(M.heading(al, w1, -90 + w2, 90).h, w3c(al, w1, -90 + w2))); // upright sideways
  }
  ok(worst.every(v => v < 1), 'within 1° of the spec: ' + worst.map(v => v.toFixed(2)));
});
test('iOS: the compass heading sets the offset; alpha carries it smoothly', () => {
  const s = {}; let v; for (let i = 0; i < 200; i++) v = M.iosAlpha(s, 100, 230);
  near(360 - v, 230, 0.5, 'settles on the compass'); near(360 - M.iosAlpha(s, 110, undefined), 220, 0.5, 'without a reading, alpha turns it');
});
test('the dial: critically damped, the short way across north, no overshoot', () => {
  const s = { a: 350, v: 0 }; let min = 400, max = -1, path = [];
  for (let i = 0; i < 120; i++) { M.damp(s, 10, 1 / 60, 9); path.push(s.a); }
  ok(path.every(a => a >= 350 || a <= 10.05), 'never the long way: ' + path.filter(a => a < 350 && a > 10.05).slice(0, 3));
  near(s.a, 10, 0.05, 'arrives');
  const t = { a: 0, v: 0 }; for (let i = 0; i < 200; i++) { M.damp(t, 90, 1 / 60, 9); min = Math.min(min, t.a); max = Math.max(max, t.a); } ok(max <= 90.05, 'no overshoot: ' + max);
  const u = { a: 359.5, v: 0 }; M.damp(u, 0.5, 1 / 60); ok(u.a > 359.5 || u.a < 1, 'crossing 0: ' + u.a);
  const w = { a: null }; M.damp(w, 123, 0.016); ok(w.a === 123, 'starts where it is');
});
test('points of the compass', () => {
  ok(M.point(0) === 'N' && M.point(22) === 'N' && M.point(23) === 'NE' && M.point(359) === 'N' && M.point(180) === 'S' && M.point(292) === 'W' && M.point(293) === 'NW', 'points');
  ok(M.pointWord(135) === 'southeast', 'words');
});
test('bearings and distances on the earth', () => {
  const sf = { lat: 37.7749, lon: -122.4194 }, ny = { lat: 40.7128, lon: -74.0060 }, ld = { lat: 51.5074, lon: -0.1278 }, pa = { lat: 48.8566, lon: 2.3522 };
  ok(Math.abs(M.distance(sf, ny) / 1000 - 4129) < 5, 'SF–NY ' + M.distance(sf, ny) / 1000);
  ok(Math.abs(M.distance(ld, pa) / 1000 - 343.5) < 1.5, 'London–Paris ' + M.distance(ld, pa) / 1000);
  near(M.bearing(sf, ny), 69.9, 0.5, 'SF→NY'); near(M.bearing(ld, pa), 148.1, 0.5, 'London→Paris');
  near(M.bearing({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }), 0, 1e-9, 'north'); near(M.bearing({ lat: 0, lon: 0 }, { lat: 0, lon: -1 }), 270, 1e-9, 'west');
  const car = { lat: 37.7749, lon: -122.4194 }, me = { lat: 37.7749 + 100 / 111195, lon: -122.4194 };   // 100 m north of the car
  ok(Math.abs(M.distance(me, car) - 100) < 0.5, '100 m'); near(M.bearing(me, car), 180, 0.01, 'the car is south');
  ok(M.distance(car, car) === 0, 'here');
});
test('distances in the words of the place', () => {
  ok(M.imperial('en-US') && !M.imperial('en-AU') && !M.imperial('de-DE'), 'which');
  const t = [[12, 1], [80, 1], [300, 1], [1609.344 * 0.42, 1], [1609.344 * 23.4, 1], [12, 0], [455, 0], [1234, 0], [56789, 0]].map(([m, i]) => M.distText(m, !!i));
  ok(JSON.stringify(t) === JSON.stringify(['40 ft', '260 ft', '0.2 mi', '0.4 mi', '23 mi', '12 m', '455 m', '1.2 km', '57 km']), JSON.stringify(t));
  ok(M.coordText({ lat: 37.77493, lon: -122.41942 }) === '37.77493° N, 122.41942° W', M.coordText({ lat: 37.77493, lon: -122.41942 }));
  ok(M.mapsUrl({ lat: 1.5, lon: -2.25, name: 'Car' }, true) === 'https://maps.apple.com/?q=Car&ll=1.500000,-2.250000', 'Apple Maps');
  ok(M.mapsUrl({ lat: 1.5, lon: -2.25 }, false) === 'https://www.google.com/maps/search/?api=1&query=1.500000,-2.250000', 'Google Maps');
});
test('declination: the model against known values (2025–26), within 1.5°', () => {
  const known = [['San Francisco', 37.77, -122.42, 12.9], ['Seattle', 47.61, -122.33, 15.0], ['Denver', 39.74, -104.99, 7.6], ['New York', 40.71, -74.01, -12.6], ['Miami', 25.76, -80.19, -6.6],
    ['London', 51.51, -0.13, 1.0], ['Berlin', 52.52, 13.40, 5.0], ['Tokyo', 35.68, 139.69, -8.0], ['Sydney', -33.87, 151.21, 12.9], ['Cape Town', -33.92, 18.42, -26.0], ['Anchorage', 61.22, -149.90, 14.0], ['Reykjavik', 64.15, -21.94, -10.5], ['Buenos Aires', -34.60, -58.38, -10.0], ['Singapore', 1.35, 103.82, 0.3]];
  const bad = [], got = [];
  for (const [n, la, lo, d] of known) { const v = M.declination(la, lo, 2025.9); got.push(n + ' ' + v.toFixed(1)); if (Math.abs(v - d) > 1.5) bad.push(n + ' ' + v.toFixed(2) + ' (known ' + d + ')'); }
  console.log('     ' + got.join(', '));
  ok(!bad.length, bad.join('; '));
  ok(Math.abs(M.declination(37.77, -122.42, 2030) - M.declination(37.77, -122.42, 2025)) < 1, 'changes slowly with the years');
});
test('the sun: where it stands and when it rises and sets', () => {
  // Greenwich, March equinox 2024 (Mar 20 03:06 UTC): at its noon the sun stands south, 90° − 51.48° high
  const g = M.sunDay(Date.UTC(2024, 2, 20, 12), 51.4779, 0);
  const s = M.sunAt(g.noon, 51.4779, 0); near(s.az, 180, 0.3, 'south at noon'); ok(Math.abs(s.alt - 38.6) < 0.5, 'height ' + s.alt);
  ok(Math.abs(new Date(g.noon).getUTCHours() * 60 + new Date(g.noon).getUTCMinutes() - (12 * 60 + 7)) <= 2, 'noon at 12:07 UTC: ' + new Date(g.noon).toISOString());
  near(g.rise.az, 89.5, 1.5, 'rises east'); near(g.set.az, 270.5, 1.5, 'sets west');
  // San Francisco, June 21 2025: sunrise 5:48, sunset 20:35 PDT; rises at about 58°, sets at about 302°
  const f = M.sunDay(Date.UTC(2025, 5, 21, 19), 37.7749, -122.4194), hm = t => { const d = new Date(t - 7 * 36e5); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  ok(Math.abs(hm(f.rise.t) - (5 * 60 + 48)) <= 3, 'sunrise ' + hm(f.rise.t)); ok(Math.abs(hm(f.set.t) - (20 * 60 + 35)) <= 3, 'sunset ' + hm(f.set.t));
  near(f.rise.az, 58, 1.5, 'sunrise direction'); near(f.set.az, 302, 1.5, 'sunset direction');
  // Sydney, mid-winter noon: north and low
  const y = M.sunDay(Date.UTC(2025, 5, 21, 2), -33.87, 151.21); near(M.sunAt(y.noon, -33.87, 151.21).az, 0, 0.5, 'north at noon in the south');
  // Tromsø in June: no sunset; in December: no sunrise
  ok(M.sunDay(Date.UTC(2025, 5, 21, 12), 69.65, 18.96).polar === 'day', 'midnight sun'); ok(M.sunDay(Date.UTC(2025, 11, 21, 12), 69.65, 18.96).polar === 'night', 'polar night');
});
test('kept spots: nonsense out, merged across devices with deletions kept', () => {
  const c = M.clean({ places: [null, { id: 'a', lat: 37, lon: -122, name: '  Car  ', t: 5, u: 5 }, { id: 'b', lat: 91, lon: 0 }, { id: 'c', lat: '12.5', lon: '3' }, { id: 'a', lat: 1, lon: 1 }, { id: 'd', lat: NaN, lon: 1 }], gone: { x: 3, y: 'no' }, target: 'a' });
  ok(JSON.stringify(c.places.map(p => [p.id, p.name, p.lat])) === JSON.stringify([['a', 'Car', 37], ['c', 'Saved spot', 12.5]]), JSON.stringify(c.places));
  ok(JSON.stringify(c.gone) === '{"x":3}' && c.target === 'a', 'gone and target');
  ok(JSON.stringify(M.clean('junk')) === '{"places":[],"gone":{},"target":""}', 'junk');
  const A = { places: [{ id: 'p', u: 1, t: 1, name: 'Car', lat: 1, lon: 1, acc: 5 }], gone: {}, target: '' }, Bb = { places: [{ id: 'p', u: 3, t: 1, name: 'Car by the gate', lat: 1, lon: 1, acc: 5 }, { id: 'q', u: 2, t: 2, name: 'Tent', lat: 2, lon: 2, acc: 9 }], gone: {}, target: 'q' };
  const m1 = M.merge(A, Bb), m2 = M.merge(Bb, A);
  ok(m1.places.find(p => p.id === 'p').name === 'Car by the gate' && m2.places.find(p => p.id === 'p').name === 'Car by the gate' && m1.places.length === 2, 'the newer name wins, both ways');
  const m3 = M.merge({ places: [], gone: { q: 5 }, target: '' }, Bb); ok(!m3.places.some(p => p.id === 'q'), 'a spot deleted on one device stays deleted');
  ok(/^Parked car \d{1,2}:\d\d [AP]M$/.test(M.spotName(new Date(2026, 0, 2, 16, 12), true)), M.spotName(new Date(2026, 0, 2, 16, 12), true));
});
console.log(right + ' right  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
