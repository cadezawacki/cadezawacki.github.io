/* Compass — the true direction, the way back to the car, the sun.
 * A big dial that turns smoothly (and the short way round), held flat or upright. True north from a small
 * model of the earth's field; spots saved and found again with an arrow and a distance; sunrise and sunset
 * on the rim. Rules without a page: node txt/widgets/compass/compass.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const n360 = a => ((a % 360) + 360) % 360, n180 = a => n360(a + 180) - 180;

  // =========================================================================
  // Heading from the phone's turn: flat, upright, and everything between
  // =========================================================================
  // alpha, beta, gamma (W3C, degrees) and the screen's turn → where the top of the screen (flat) or the back camera
  // (upright) points, clockwise from north; and how flat the phone lies (1 flat, 0 upright)
  function heading(alpha, beta, gamma, screen) {
    const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    // R = Rz(a)·Rx(b)·Ry(g): the phone's axes in (east, north, up)
    const R = [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg, sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg, -cb * sg, sb, cb * cg];
    const th = (screen || 0) * RAD, ux = Math.sin(th), uy = Math.cos(th);            // the top of the screen, in the phone's own axes
    const top = [R[0] * ux + R[1] * uy, R[3] * ux + R[4] * uy], back = [-R[2], -R[5]];   // their east and north parts
    // flat: the top of the screen points ahead; upright: the back does. In between both count, each by how much that
    // way of holding it is meant (a plain sum let a 10° wobble sideways turn the heading by 10°: the other's part grows with it)
    const flat = Math.abs(R[8]), wt = R[8] * R[8], e = top[0] * wt + back[0] * (1 - wt), n = top[1] * wt + back[1] * (1 - wt);
    if (Math.hypot(e, n) < 1e-6) return { h: null, flat };
    return { h: n360(Math.atan2(e, n) * DEG), flat };
  }
  // iOS: webkitCompassHeading is right but jumps when the phone is upright; alpha is smooth but not tied to north.
  // The gap between the two is followed slowly and alpha carries the heading.
  function iosAlpha(state, alpha, compass) {
    if (typeof compass !== 'number' || !isFinite(compass)) return alpha + (state.off || 0);
    const off = n180((360 - compass) - alpha);
    state.off = state.off == null ? off : state.off + n180(off - state.off) * 0.08;
    return alpha + state.off;
  }
  // A dial with weight: critically damped, the short way round, no jump from 359° to 0°.
  // s = { a, v }; w how quick (rad/s); returns s moved by dt seconds toward target
  function damp(s, target, dt, w) {
    if (s.a == null || !isFinite(s.a)) { s.a = target; s.v = 0; return s; }
    dt = Math.min(dt, 0.1); w = w || 9;
    for (let t = dt; t > 1e-6; t -= 0.016) {
      const h = Math.min(0.016, t), d = n180(target - s.a), acc = w * w * d - 2 * w * s.v;
      s.v += acc * h; s.a = n360(s.a + s.v * h);
    }
    return s;
  }
  const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], WORDS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
  const point = h => POINTS[Math.round(n360(h) / 45) % 8], pointWord = h => WORDS[Math.round(n360(h) / 45) % 8];

  // =========================================================================
  // On the earth: bearing, distance
  // =========================================================================
  const R_EARTH = 6371008.8;
  function bearing(a, b) {
    const f1 = a.lat * RAD, f2 = b.lat * RAD, dl = (b.lon - a.lon) * RAD;
    return n360(Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) * DEG);
  }
  function distance(a, b) {
    const f1 = a.lat * RAD, f2 = b.lat * RAD, df = f2 - f1, dl = (b.lon - a.lon) * RAD;
    const x = Math.sin(df / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
    return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  // feet and miles where people use them (US, Liberia, Myanmar; the UK for miles), else meters and kilometers
  const imperial = lang => /-(US|LR|MM|GB)\b/i.test(lang || '');
  function distText(m, imp) {
    if (imp) {
      const ft = m / 0.3048, mi = m / 1609.344;
      if (mi < 0.1) return (ft < 100 ? Math.round(ft / 5) * 5 : Math.round(ft / 10) * 10) + ' ft';
      return (mi < 10 ? mi.toFixed(1) : Math.round(mi).toLocaleString('en-US')) + ' mi';
    }
    if (m < 1000) return (m < 100 ? Math.round(m) : Math.round(m / 5) * 5) + ' m';
    return (m < 10000 ? (m / 1000).toFixed(1) : Math.round(m / 1000).toLocaleString('en-US')) + ' km';
  }
  function coordText(p) {
    const f = (v, pos, neg) => Math.abs(v).toFixed(5) + '° ' + (v >= 0 ? pos : neg);
    return f(p.lat, 'N', 'S') + ', ' + f(p.lon, 'E', 'W');
  }
  // "Open in Maps": Apple's on Apple devices, Google's elsewhere
  function mapsUrl(p, apple) {
    const q = p.lat.toFixed(6) + ',' + p.lon.toFixed(6);
    return apple ? 'https://maps.apple.com/?q=' + encodeURIComponent(p.name || 'Saved spot') + '&ll=' + q : 'https://www.google.com/maps/search/?api=1&query=' + q;
  }

  // =========================================================================
  // True north: the earth's field (World Magnetic Model 2025, to degree 8)
  // =========================================================================
  // n, m, g, h, g per year, h per year (nT), epoch 2025.0; good to about a degree in most places until 2030
  const WMM = [
    [1, 0, -29351.8, 0, 12.0, 0], [1, 1, -1410.8, 4545.4, 9.7, -21.5],
    [2, 0, -2556.6, 0, -11.6, 0], [2, 1, 2951.1, -3133.6, -5.2, -27.7], [2, 2, 1649.3, -815.1, -8.0, -12.1],
    [3, 0, 1361.0, 0, -1.3, 0], [3, 1, -2404.1, -56.6, -4.2, 4.0], [3, 2, 1243.8, 237.5, 0.4, -0.3], [3, 3, 453.6, -549.5, -15.6, -4.1],
    [4, 0, 895.0, 0, -1.6, 0], [4, 1, 799.5, 278.6, -2.4, -1.1], [4, 2, 55.7, -133.9, -6.0, 4.1], [4, 3, -281.1, 212.0, 5.6, 1.6], [4, 4, 12.1, -375.6, -7.0, -4.4],
    [5, 0, -233.2, 0, 0.6, 0], [5, 1, 368.9, 45.4, 1.4, -0.5], [5, 2, 187.2, 220.2, 0.0, 2.2], [5, 3, -138.7, -122.9, 0.6, 0.4], [5, 4, -142.0, 43.0, 2.2, 1.7], [5, 5, 20.9, 106.1, 0.9, 1.9],
    [6, 0, 64.4, 0, -0.2, 0], [6, 1, 63.8, -18.4, -0.4, 0.3], [6, 2, 76.9, 16.8, 0.9, -1.6], [6, 3, -115.7, 48.8, 1.2, -0.4], [6, 4, -40.9, -59.8, -0.9, 0.9], [6, 5, 14.9, 10.9, 0.3, 0.7], [6, 6, -60.7, 72.7, 0.9, 0.9],
    [7, 0, 79.5, 0, 0, 0], [7, 1, -77.0, -48.9, -0.1, 0.6], [7, 2, -8.8, -14.4, -0.1, 0.5], [7, 3, 59.3, -1.0, 0.5, -0.8], [7, 4, 15.8, 23.4, -0.1, 0], [7, 5, 2.5, -7.4, -0.8, -1.0], [7, 6, -11.1, -25.1, -0.8, 0.6], [7, 7, 14.2, -2.3, 0.8, -0.2],
    [8, 0, 23.2, 0, -0.1, 0], [8, 1, 10.8, 7.1, 0.2, -0.2], [8, 2, -17.5, -12.6, 0, 0.5], [8, 3, 2.0, 11.4, 0.5, -0.4], [8, 4, -21.7, -9.7, -0.1, 0.4], [8, 5, 16.9, 12.7, 0.3, -0.5], [8, 6, 15.0, 0.7, 0.2, -0.6], [8, 7, -16.8, -5.2, 0, 0.3], [8, 8, 0.9, 3.9, 0.2, 0.2]
  ];
  // the magnetic declination (degrees, east positive) at a place and a time (decimal year)
  function declination(lat, lon, year, altKm) {
    const N = 8, dt = Math.max(-5, Math.min(10, (year || 2025) - 2025)), a = 6371.2, A = 6378.137, f = 1 / 298.257223563, e2 = f * (2 - f);
    // geodetic → geocentric
    const phi = lat * RAD, Rn = A / Math.sqrt(1 - e2 * Math.sin(phi) ** 2), h = altKm || 0;
    const p = (Rn + h) * Math.cos(phi), z = (Rn * (1 - e2) + h) * Math.sin(phi), r = Math.hypot(p, z), psi = Math.asin(z / r);
    const g = [], hh = []; for (let n = 0; n <= N; n++) { g.push(new Array(n + 1).fill(0)); hh.push(new Array(n + 1).fill(0)); }
    WMM.forEach(([n, m, G, H, gd, hd]) => { g[n][m] = G + gd * dt; hh[n][m] = H + hd * dt; });
    // Schmidt semi-normalized Legendre functions of sin(psi), and their derivatives in psi
    const t = Math.sin(psi), u = Math.cos(psi), P = [], dP = [];
    for (let n = 0; n <= N; n++) { P.push(new Array(n + 2).fill(0)); dP.push(new Array(n + 2).fill(0)); }
    P[0][0] = 1;
    for (let n = 1; n <= N; n++) for (let m = 0; m <= n; m++) {
      if (n === m) { const k = n === 1 ? 1 : Math.sqrt(1 - 1 / (2 * n)); P[n][n] = k * u * P[n - 1][n - 1]; dP[n][n] = k * (u * dP[n - 1][n - 1] - t * P[n - 1][n - 1]); }
      else {
        const k = Math.sqrt(n * n - m * m), c1 = (2 * n - 1) / k, c2 = n > 1 ? Math.sqrt((n - 1) ** 2 - m * m) / k : 0;
        P[n][m] = c1 * t * P[n - 1][m] - (n > 1 ? c2 * P[n - 2][m] : 0);
        dP[n][m] = c1 * (t * dP[n - 1][m] + u * P[n - 1][m]) - (n > 1 ? c2 * dP[n - 2][m] : 0);
      }
    }
    const lam = lon * RAD; let X = 0, Y = 0, Z = 0;
    for (let n = 1; n <= N; n++) {
      const k = Math.pow(a / r, n + 2);
      for (let m = 0; m <= n; m++) {
        const cm = Math.cos(m * lam), sm = Math.sin(m * lam), gh = g[n][m] * cm + hh[n][m] * sm;
        X -= k * gh * dP[n][m];                                    // north (geocentric)
        if (u > 1e-10) Y += k * m * (g[n][m] * sm - hh[n][m] * cm) * P[n][m] / u;
        Z -= (n + 1) * k * gh * P[n][m];
      }
    }
    // back to the geodetic frame (only X and Z change; Y does not, so D needs only X)
    const d = psi - phi, Xg = X * Math.cos(d) - Z * Math.sin(d);
    return Math.atan2(Y, Xg) * DEG;
  }
  const yearOf = ms => 1970 + ms / (365.2425 * 864e5);

  // =========================================================================
  // The sun: where it is, when it rises and sets
  // =========================================================================
  function sunAt(ms, lat, lon) {
    const d = ms / 864e5 + 2440587.5 - 2451545.0;                       // days since J2000
    const L = n360(280.460 + 0.9856474 * d), g = n360(357.528 + 0.9856003 * d) * RAD;
    const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, eps = (23.439 - 0.0000004 * d) * RAD;
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    const gmst = n360(280.46061837 + 360.98564736629 * d), H = (gmst + lon) * RAD - ra, f = lat * RAD;
    const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.cos(f) * Math.sin(dec) - Math.sin(f) * Math.cos(dec) * Math.cos(H));
    return { az: n360(az * DEG), alt: alt * DEG, dec: dec * DEG };
  }
  // sunrise and sunset around a moment (the local day of `ms` at that longitude): times and directions; null when it does not
  function sunDay(ms, lat, lon) {
    const noon0 = Math.floor(ms / 864e5 + lon / 360) * 864e5 + 432e5 - lon / 360 * 864e5;   // noon of the local day by the sun's clock
    const noon = solarNoon(noon0, lon);
    const one = sign => {
      let t = noon + sign * 6 * 36e5;
      for (let k = 0; k < 8; k++) {
        const s = sunAt(t, lat, lon), f = lat * RAD, dec = s.dec * RAD, cosH = (Math.sin(-0.833 * RAD) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec));
        if (cosH < -1 || cosH > 1) return null;
        t = noon + sign * Math.acos(cosH) * DEG / 15 * 36e5;
      }
      return { t: Math.round(t), az: sunAt(t, lat, lon).az };
    };
    const rise = one(-1), set = one(1), up = sunAt(noon, lat, lon).alt > -0.833;
    return { noon: Math.round(noon), rise, set, polar: !rise && !set ? (up ? 'day' : 'night') : '' };
  }
  function eqTime(ms) { const d = ms / 864e5 + 2440587.5 - 2451545.0, g = n360(357.528 + 0.9856003 * d) * RAD, L = n360(280.460 + 0.9856474 * d) * RAD; return 4 * (-1.915 * Math.sin(g) - 0.020 * Math.sin(2 * g) + 2.466 * Math.sin(2 * L) - 0.053 * Math.sin(4 * L)); }
  function solarNoon(near, lon) { let t = near; for (let k = 0; k < 3; k++) { const day = Math.floor(t / 864e5) * 864e5; t = day + 432e5 - lon * 4 * 6e4 - eqTime(t) * 6e4; if (Math.abs(t - near) > 432e5) t += t < near ? 864e5 : -864e5; } return t; }

  // =========================================================================
  // Saved spots (on all devices)
  // =========================================================================
  const okLat = v => typeof v === 'number' && isFinite(v) && v >= -90 && v <= 90, okLon = v => typeof v === 'number' && isFinite(v) && v >= -180 && v <= 180;
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const places = (Array.isArray(raw.places) ? raw.places : []).filter(p => p && typeof p.id === 'string' && p.id && okLat(+p.lat) && okLon(+p.lon)).slice(0, 200).map(p => ({
      id: p.id.slice(0, 40), u: +p.u || 0, t: +p.t || 0, name: String(p.name || '').trim().slice(0, 60) || 'Saved spot', lat: +p.lat, lon: +p.lon, acc: Math.max(0, Math.min(1e5, +p.acc || 0)) }));
    const gone = {}; Object.keys(raw.gone && typeof raw.gone === 'object' ? raw.gone : {}).forEach(id => { const t = +raw.gone[id]; if (t > 0) gone[id] = t; });
    const seen = new Set();
    return { places: places.filter(p => !seen.has(p.id) && seen.add(p.id)), gone, target: typeof raw.target === 'string' ? raw.target.slice(0, 40) : '' };
  }
  function merge(a, b) { const m = K.mergeRows(a.places, b.places, a.gone, b.gone); return { places: m.rows, gone: m.gone, target: b.target || a.target }; }
  // "Parked car 4:12 PM"
  function spotName(d, first) { return (first ? 'Parked car' : 'Spot') + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }

  const Model = { n360, n180, heading, iosAlpha, damp, point, pointWord, bearing, distance, imperial, distText, coordText, mapsUrl, declination, yearOf, sunAt, sunDay, clean, merge, spotName, WMM };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('compass.css');
  const ID = 'compass', APPLE = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
  const IMP = imperial(navigator.language);
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 45 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };
  const clock = t => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  function open() {
    const F = K.panel({
      id: ID, title: '🧲 Compass', size: [400, 680], cls: 'cp',
      more: () => [
        { label: 'Saved spots', icon: 'pin', off: !D.state.places.length, run: spotsSheet },
        { label: 'Copy my coordinates', icon: 'copy', off: !fix, run: () => K.copy(fix.lat.toFixed(6) + ', ' + fix.lon.toFixed(6), 'Coordinates copied') },
        { label: north === 'true' ? 'Show magnetic north' : 'Show true north', icon: 'compass', run: () => { P.set('north', north = north === 'true' ? 'mag' : 'true'); draw(true); foot(); } }],
      help: `<p>Hold the phone flat, or upright with the camera ahead: the number on top is where it points.</p>
        <p><b>T</b> means true north, from a model of the earth's field where you are; <b>M</b> magnetic north. Keep the phone away from magnets and metal.</p>
        <p>Tap the dial to hold a direction; it shows how far you are off it.</p>
        <p><b>Save this spot</b> keeps where you are, like your parked car. The arrow and the distance lead you back.</p>
        <p>The sun stands on the rim; sunrise and sunset are below the dial.</p>
        <p><kbd>L</kbd> hold a direction &nbsp; <kbd>S</kbd> save this spot</p>`,
      helpTitle: 'How it works', keys,
      // minimized, hidden or under a sheet: no sensor and no GPS (it would run on, the battery with it); back as they were
      pause: () => { held = { sensors: !!offSensors, watch: watch != null }; stopSensors(); if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; } },
      resume: () => { const h = held; held = null; if (!h) return; if (h.sensors) { const was = sensor; startSensors(false); if (was === 'on') { sensor = 'on'; foot(); } } if (h.watch) locate(); },
      close: () => { stopSensors(); if (watch != null) navigator.geolocation.clearWatch(watch); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => { draw(true); foot(); });
    const P = K.prefs(ID, { lock: null, north: 'true' });
    let north = P.north, lock = typeof P.lock === 'number' ? P.lock : null;
    let held = null, fix = null, watch = null, sensor = 'off', raw = null, last = 0, offSensors = null, sun = null, lastText = '';
    const ios = {}, dial = { a: null, v: 0 };

    F.root.innerHTML = `
      <div class="cp-read"><span class="cp-deg"><b class="cp-num">—</b><span class="cp-unit">°</span></span><span class="cp-pt"></span><span class="cp-ref"></span></div>
      <div class="cp-off" aria-live="polite"></div>
      <button class="cp-dial" aria-label="Compass dial"><canvas></canvas></button>
      <div class="cp-sun ck-v"></div>
      <div class="cp-foot"></div>`;
    const C = F.canvas(F.q('.cp-dial canvas'));

    // ---- the sensors: from a tap on iPhone, at once elsewhere ----
    const screenAngle = () => (screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : window.orientation || 0);
    function onOrient(e, absolute) {
      if (e.alpha == null || e.beta == null) return;
      let alpha = e.alpha;
      if (!absolute) {
        if (typeof e.webkitCompassHeading !== 'number' && !e.absolute) return;   // not tied to north: no use
        if (typeof e.webkitCompassHeading === 'number') alpha = iosAlpha(ios, e.alpha, e.webkitCompassHeading);
      }
      const r = heading(alpha, e.beta, e.gamma || 0, screenAngle());
      if (r.h == null) return;
      raw = r.h; last = Date.now();
      if (sensor !== 'on') { sensor = 'on'; foot(); if (lock == null) F.coach('Tap the dial to hold a direction', 'lock'); }
      L.start();
    }
    function startSensors(fromTap) {
      if (offSensors) return;
      const abs = 'ondeviceorientationabsolute' in window, ev = abs ? 'deviceorientationabsolute' : 'deviceorientation', h = e => onOrient(e, abs);
      window.addEventListener(ev, h);
      offSensors = () => window.removeEventListener(ev, h);
      sensor = 'wait';
      F.later(() => { if (sensor === 'wait') { sensor = fromTap ? 'none' : 'quiet'; if (fromTap) stopSensors(); foot(); } }, 2500);
      foot();
    }
    function stopSensors() { if (offSensors) { offSensors(); offSensors = null; } }
    function turnOn() {
      K.motion().then(r => {
        if (r === 'denied') { sensor = 'denied'; foot(); return; }
        if (r === 'none') { sensor = 'none'; foot(); return; }
        stopSensors(); startSensors(true);
      });
    }

    // ---- where we are ----
    const waiters = [];
    function locate(then) {
      if (then) { if (fix && Date.now() - fix.t < 10000) then(fix); else waiters.push(then); }
      if (!navigator.geolocation) { F.flash('No location on this device'); return; }
      if (watch != null) return;
      watch = navigator.geolocation.watchPosition(p => {
        fix = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 0, t: Date.now() };
        sunNow(); draw(true); foot(); waiters.splice(0).forEach(f => f(fix));
      }, e => {
        if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; waiters.length = 0;
        F.flash(e && e.code === 1 ? 'Location is blocked for this site' : 'Could not find where you are'); foot();
      }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    }
    // where the sun and the field are reckoned from: here, or the place the weather widgets know
    function place() {
      if (fix) return fix;
      try { const g = JSON.parse(Cade.store.get('cade-geo-location') || 'null'); if (g && isFinite(g.lat) && isFinite(g.lon)) return { lat: +g.lat, lon: +g.lon }; } catch (e) { /* none */ }
      return null;
    }
    function sunNow() {
      const p = place(), el = F.q('.cp-sun'); if (!p) { sun = null; el.textContent = ''; return; }
      const now = Date.now(), day = sunDay(now, p.lat, p.lon), at = sunAt(now, p.lat, p.lon);
      sun = { az: at.az, alt: at.alt, rise: day.rise, set: day.set };
      el.innerHTML = day.polar ? (day.polar === 'day' ? 'The sun does not set today' : 'The sun does not rise today')
        : `${day.rise ? `<span>Sunrise <b>${clock(day.rise.t)}</b> <i>${Math.round(day.rise.az)}°</i></span>` : ''}${day.set ? `<span>Sunset <b>${clock(day.set.t)}</b> <i>${Math.round(day.set.az)}°</i></span>` : ''}`;
    }
    const decl = () => { const p = place(); return p ? declination(p.lat, p.lon, yearOf(Date.now())) : null; };
    const isTrue = () => north === 'true' && decl() != null;
    const toShown = az => az - (isTrue() ? 0 : decl() || 0);              // a true direction in the dial's own north
    const shown = () => (raw == null || sensor !== 'on' ? null : n360(raw + (isTrue() ? decl() : 0)));
    const target = () => D.state.places.find(p => p.id === D.state.target);

    // ---- the dial ----
    const L = F.loop(dt => {
      const h = shown();
      if (h == null) { dial.a = 0; dial.v = 0; L.stop(); draw(); return; }
      if (K.still()) { dial.a = h; dial.v = 0; } else damp(dial, h, dt, 8);
      draw();
      if (Math.abs(n180(h - dial.a)) < 0.05 && Math.abs(dial.v) < 0.05 && Date.now() - last > 1000) L.stop();
    }, false);
    function draw(force) {
      const box = F.q('.cp-dial'), S = Math.max(120, Math.floor(Math.min(box.clientWidth, box.clientHeight)));
      if (force || C.w !== S) C.size(S, S);
      const g = C.g, c = K.colors(), R = S / 2, h = shown(), ink = c.text || '#222', soft = c.muted || ink, accent = c.accent || '#0a8', red = c.error || '#d33', amber = (c.amber && c.amber.fg) || '#e9a23b', font = c.font || 'system-ui, sans-serif';
      g.clearRect(0, 0, S, S); g.save(); g.translate(R, R);
      g.fillStyle = accent; g.beginPath(); g.moveTo(0, -R + 1); g.lineTo(-9, -R + 15); g.lineTo(9, -R + 15); g.closePath(); g.fill();   // the fixed mark on top
      g.rotate(-(dial.a || 0) * RAD);
      const r0 = R - 20; g.lineCap = 'round';
      for (let d = 0; d < 360; d += 5) {
        const big = d % 30 === 0, a = d * RAD, len = d % 90 === 0 ? 16 : big ? 12 : 6;
        g.strokeStyle = d === 0 ? red : big ? ink : soft; g.globalAlpha = big ? 1 : 0.55; g.lineWidth = big ? 2.2 : 1.2;
        g.beginPath(); g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); g.lineTo(Math.sin(a) * (r0 - len), -Math.cos(a) * (r0 - len)); g.stroke();
      }
      g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let d = 0; d < 360; d += 30) {
        const a = d * RAD, card = d % 90 === 0, rr = r0 - (card ? R * 0.2 : R * 0.15);
        g.save(); g.translate(Math.sin(a) * rr, -Math.cos(a) * rr); g.rotate(a);
        g.fillStyle = d === 0 ? red : card ? ink : soft;
        g.font = (card ? '700 ' + Math.round(R * 0.15) : '500 ' + Math.round(R * 0.075)) + 'px ' + font;
        g.fillText(card ? 'NESW'[d / 90] : String(d), 0, 0); g.restore();
      }
      const rim = (az, fn) => { const a = az * RAD; g.save(); g.translate(Math.sin(a) * (R - 8), -Math.cos(a) * (R - 8)); g.rotate(a); fn(); g.restore(); };
      if (sun) {
        [sun.rise, sun.set].forEach(x => x && rim(toShown(x.az), () => { g.strokeStyle = amber; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 5); g.stroke(); }));
        rim(toShown(sun.az), () => { g.beginPath(); g.arc(0, 0, 7, 0, 7); g.lineWidth = 2.5; g.strokeStyle = amber; if (sun.alt > -0.8) { g.fillStyle = amber; g.fill(); } else g.stroke(); });
      }
      if (lock != null) rim(lock, () => { g.fillStyle = accent; g.beginPath(); g.moveTo(0, 9); g.lineTo(-9, -7); g.lineTo(9, -7); g.closePath(); g.fill(); });
      const t = target();
      if (t && fix && distance(fix, t) > 2) {
        g.save(); g.rotate(toShown(bearing(fix, t)) * RAD); g.strokeStyle = accent; g.fillStyle = accent; g.lineWidth = 5;
        g.beginPath(); g.moveTo(0, -R * 0.18); g.lineTo(0, -r0 * 0.58); g.stroke();
        g.beginPath(); g.moveTo(0, -r0 * 0.68); g.lineTo(-12, -r0 * 0.55); g.lineTo(12, -r0 * 0.55); g.closePath(); g.fill(); g.restore();
      }
      g.restore();
      const txt = h == null ? '' : String(Math.round(h) % 360);
      if (txt === lastText && !force) return;
      lastText = txt;
      F.q('.cp-num').textContent = h == null ? '—' : txt;
      F.q('.cp-pt').textContent = h == null ? '' : point(h);
      const ref = F.q('.cp-ref'), word = isTrue() ? 'True north' : 'Magnetic north'; ref.textContent = h == null ? '' : isTrue() ? 'T' : 'M'; ref.title = word; ref.setAttribute('aria-label', word);
      box.setAttribute('aria-label', (h == null ? 'Compass dial, north up' : 'Heading ' + txt + ' degrees ' + pointWord(h)) + (lock != null ? ', holding ' + lock + ' degrees' : '') + '. Tap to ' + (lock != null ? 'let go' : 'hold this direction'));
      const off = F.q('.cp-off');
      if (lock != null && h != null) { const d = Math.round(n180(lock - h)); off.textContent = Math.abs(d) <= 2 ? 'On course, ' + lock + '°' : Math.abs(d) + '° ' + (d > 0 ? 'right' : 'left') + ' to ' + lock + '°'; off.classList.toggle('on', Math.abs(d) <= 2); }
      else { off.textContent = lock != null ? 'Holding ' + lock + '°' : ''; off.classList.remove('on'); }
    }
    F.q('.cp-dial').addEventListener('click', toggleLock);
    function toggleLock() {
      const h = shown();
      if (lock != null) { lock = null; F.say('Let go'); }
      else if (h != null) { lock = Math.round(h) % 360; F.say('Holding ' + lock + ' degrees'); F.coach.done(); }
      else { F.flash(sensor === 'none' ? 'No compass on this device' : 'Turn on the compass first'); return; }
      P.set('lock', lock); draw(true);
    }

    // ---- the bottom: turn on, the spot, save ----
    let saving = false;
    function foot() {
      const f = F.q('.cp-foot'), t = target(), parts = [];
      if (sensor === 'denied') parts.push(`<p class="cp-note">Motion access was declined, so the dial cannot follow the phone.</p><button class="ck-b soft full" data-do="on">${K.icon('refresh')}<span>Try again</span></button>`);
      else if (sensor === 'none') parts.push('<p class="cp-note">No compass on this device: the dial shows north up.</p>');
      else if ((sensor === 'off' || sensor === 'quiet' || (sensor === 'wait' && K.asksMotion())) && K.coarse()) parts.push(`<button class="ck-b soft full" data-do="on">${K.icon('compass')}<span>Turn on compass</span></button>`);
      if (t) {
        const b = fix ? Math.round(n360(toShown(bearing(fix, t)))) : null, dist = fix ? distText(distance(fix, t), IMP) : '';
        parts.push(`<button class="cp-spot" data-do="spot" aria-label="${K.esc(t.name)}${fix ? ', ' + dist + ' ' + pointWord(b) : ''}">${K.icon('car')}<span class="cp-spot-n"><b>${K.esc(t.name)}</b><span class="ck-v">${fix ? `<b>${dist}</b> · ${b}° ${point(b)} · fix ${ago(fix.t)}` : 'Tap to find the way'}</span></span>${K.icon('next')}</button>`);
      }
      parts.push(`<button class="ck-b go full" data-do="save" ${saving ? 'disabled' : ''}>${K.icon('pin')}<span>${saving ? 'Finding where you are…' : 'Save this spot'}</span></button>`);
      f.innerHTML = parts.join('');
      f.querySelectorAll('[data-do="on"]').forEach(b => b.addEventListener('click', turnOn));
      const sp = f.querySelector('[data-do="spot"]'); if (sp) sp.addEventListener('click', () => { if (!fix) locate(); spotSheet(t); });
      f.querySelector('[data-do="save"]').addEventListener('click', save);
    }
    function save() {
      if (saving) return; saving = true; foot();
      let best = null, done = false;
      const keep = p => {
        if (done) return; done = true; saving = false;
        const first = !D.state.places.some(x => /^Parked car/.test(x.name)), s = { id: K.uid(), u: Date.now(), t: Date.now(), name: spotName(new Date(), first), lat: p.lat, lon: p.lon, acc: Math.round(p.acc) };
        D.state.places.unshift(s); D.state.target = s.id; D.save(); foot(); draw(true);
        F.snack(s.name + ' saved' + (p.acc > 50 ? ', to about ' + distText(p.acc, IMP) : ''), 'Undo', () => { D.state.places = D.state.places.filter(x => x.id !== s.id); D.state.gone[s.id] = Date.now(); if (D.state.target === s.id) D.state.target = ''; D.save(); foot(); draw(true); });
      };
      // a good fix at once, else the best one within eight seconds
      const take = p => { if (!best || p.acc < best.acc) best = p; if (p.acc <= 30) keep(p); else if (!done) locate(take); };
      locate(take);
      F.later(() => { if (!done) { if (best) keep(best); else { saving = false; foot(); } } }, 8000);
    }

    // ---- spots ----
    function spotsSheet() {
      const list = D.state.places;
      const sh = F.sheet({ title: 'Saved spots', html: `<div class="cp-list">${list.map(p => `<button class="cp-row" data-id="${p.id}">${K.icon(p.id === D.state.target ? 'target' : 'pin')}<span class="cp-spot-n"><b>${K.esc(p.name)}</b><span class="ck-v">${fix ? distText(distance(fix, p), IMP) + ' · ' : ''}${new Date(p.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${clock(p.t)}${p.id === D.state.target ? ' · shown' : ''}</span></span>${K.icon('next')}</button>`).join('')}</div>`, buttons: [{ label: 'Done', go: true }] });
      sh.qa('.cp-row').forEach(b => b.addEventListener('click', () => { const p = list.find(x => x.id === b.dataset.id); sh.close(); spotSheet(p); }));
    }
    function spotSheet(p) {
      if (!p) return;
      const sh = F.sheet({ title: p.name, html: `
        <div class="cp-coords"><span class="ck-k">Where</span><span class="cp-c">${coordText(p)}</span><span class="ck-v">${p.acc ? 'To about ' + distText(p.acc, IMP) + ', saved ' : 'Saved '}${ago(p.t)}</span></div>
        <div class="cp-acts">
          <a class="ck-b soft" href="${K.esc(mapsUrl(p, APPLE))}" target="_blank" rel="noopener">${K.icon('route')}<span>Open in Maps</span></a>
          <button class="ck-b soft" data-a="share">${K.icon('share')}<span>Share</span></button>
          <button class="ck-b soft" data-a="copy">${K.icon('copy')}<span>Copy</span></button>
          <button class="ck-b soft" data-a="rename">${K.icon('edit')}<span>Rename</span></button>
        </div>`,
        buttons: [{ label: 'Remove', no: true, run: () => remove(p) }, { label: p.id === D.state.target ? 'Stop showing' : 'Show the way', go: true, run: () => { D.state.target = p.id === D.state.target ? '' : p.id; D.save(); if (D.state.target) locate(); foot(); draw(true); } }] });
      sh.q('[data-a="share"]').addEventListener('click', () => K.share({ title: p.name, text: p.name + ': ' + coordText(p), url: mapsUrl(p, APPLE) }));
      sh.q('[data-a="copy"]').addEventListener('click', () => K.copy(p.lat.toFixed(6) + ', ' + p.lon.toFixed(6), 'Coordinates copied'));
      sh.q('[data-a="rename"]').addEventListener('click', () => { sh.close(); rename(p); });
    }
    function rename(p) {
      const sh = F.sheet({ title: 'Rename', html: `<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in cp-name" maxlength="60" value="${K.esc(p.name)}" enterkeyhint="done"></label>`,
        buttons: [{ label: 'Cancel' }, { label: 'Save', go: true, run: () => { const n = sh.q('.cp-name').value.trim(), now = D.state.places.find(x => x.id === p.id); if (n && now) { now.name = n.slice(0, 60); now.u = Date.now(); D.save(); foot(); } } }] });   // (by its id: the state may be a new one by now)
      const i = sh.q('.cp-name'); F.later(() => { i.focus(); i.select(); }, 60);
      i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sh.go(1); } });
    }
    function remove(p) {
      const was = D.state.target === p.id;
      D.state.places = D.state.places.filter(x => x.id !== p.id); D.state.gone[p.id] = Date.now(); if (was) D.state.target = ''; D.save(); foot(); draw(true);
      F.snack(p.name + ' removed', 'Undo', () => { delete D.state.gone[p.id]; p.u = Date.now(); D.state.places.unshift(p); if (was) D.state.target = p.id; D.save(); foot(); draw(true); });
    }

    function keys(k) {
      if (k === 'l') { toggleLock(); return true; }
      if (k === 's') { save(); return true; }
      return false;
    }
    F.peek = () => ({ sensor, raw, shown: shown(), dial: dial.a, lock, fix, decl: decl(), isTrue: isTrue(), state: D.state, sun, text: F.q('.cp-num').textContent });

    F.on(window, 'resize', () => draw(true));
    if (F.onTheme) F.onTheme(() => draw(true));
    F.every(() => { sunNow(); foot(); draw(true); }, 30000);
    sunNow(); foot(); F.later(() => draw(true), 0);
    // listen at once (where no question is asked the readings simply come); a phone that asks gets "Turn on compass"
    startSensors(false);
    if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(s => { if (s.state === 'granted') locate(); }, () => {});
  }

  Cade.registerWidget({
    name: 'Compass',
    description: 'True north, the way back to your parked car, and where the sun rises and sets',
    icon: '🧲',
    tags: 'compass,north,heading,direction,bearing,parked car,find my car,navigation,hiking,sun,sunrise,sunset,gps',
    open
  });
})();
