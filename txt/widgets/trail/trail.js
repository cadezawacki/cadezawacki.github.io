/* Trail — how fast, how far, which way: a speedometer and track recorder for walks, runs, rides and drives.
 * Positions are cleaned (bad accuracy, impossible jumps), smoothed (a small Kalman filter), counted only while
 * moving (a dead band that follows the noise), climbs with hysteresis, gaps when the phone was locked drawn
 * dashed and counted as a straight line. The raw fixes are kept on the device (Cade.idbStore) every few
 * seconds, so a recording survives a closed app; everything shown is computed again from them.
 * The mathematics need no page: node txt/widgets/trail/trail.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Geometry
  // =========================================================================
  const R = 6371008.8, RAD = Math.PI / 180;
  function haversine(a, b, c, d) {
    const p = (c - a) * RAD, q = (d - b) * RAD, s = Math.sin(p / 2) ** 2 + Math.cos(a * RAD) * Math.cos(c * RAD) * Math.sin(q / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  // local meters around an origin (east, north): good to a few cm over tens of km
  // (longitudes the short way round: a way across 180° stays one line)
  const wrap = d => d - 360 * Math.round(d / 360);
  const frame = (lat0, lon0) => ({ x: lon => wrap(lon - lon0) * RAD * R * Math.cos(lat0 * RAD), y: lat => (lat - lat0) * RAD * R, lat: y => lat0 + y / R / RAD, lon: x => wrap(lon0 + x / R / RAD / Math.cos(lat0 * RAD)) });
  const bearing = (dx, dy) => (Math.atan2(dx, dy) / RAD + 360) % 360;

  // What each kind of trip allows: fastest believable speed, how much the true position may wander
  // per second (the filter's process noise), below which speed one stands still.
  const MODES = {
    walk: { name: 'Walk', vmax: 7, q: 1.6, still: 0.35, pace: true },
    run: { name: 'Run', vmax: 12, q: 2.5, still: 0.5, pace: true },
    ride: { name: 'Ride', vmax: 30, q: 5, still: 0.9, pace: false },
    drive: { name: 'Drive', vmax: 75, q: 10, still: 1.4, pace: false }
  };
  // RK: the dead band in standard deviations of the filter; QA: its acceleration noise, from q (tuned on the made-up walks of the test)
  const MAXACC = 40, GAP = 20, PAUSE = 2, GAPKIND = 1, CLIMB = 5, WIN = 20, RK = 8, QA = 0.1;

  // =========================================================================
  // The processor. A fix: { t: ms, lat, lon, alt (m | null), acc (m), spd (m/s | null), k: 2 after a pause }
  // add(fix) → '' when used, else why not. Everything the screen shows comes from here.
  // =========================================================================
  function Proc(mode, opt) {
    const M = MODES[mode] || MODES.walk, raw = !!(opt && opt.raw);
    const P = {
      pts: [],             // { t, x, y, lat, lon, alt, v, d (m so far), k: 0 | 1 after a gap | 2 after a pause, m: moving }
      dist: 0, moving: 0, climb: 0, descent: 0, maxV: 0, v: 0, acc: 0, rejected: 0, last: null, F: null, bear: null,
      add, now: () => P.pts[P.pts.length - 1] || null,
      // with the piece since the last counted place, while moving
      get total() { const p = P.now(); return P.dist + (p && !still && !raw ? Math.hypot(p.x - ax, p.y - ay) : 0); }
    };
    let kx = 0, ky = 0, kvx = 0, kvy = 0, kv = 0, c01 = 0, c11 = 0, lastT = 0, ax = 0, ay = 0, aT = 0, sx = 0, sy = 0, ex = 0, ey = 0, still = true, out = 0, win = [], alt = null, ref = null, odd = [], vRep = null, vk = 0;
    function add(f) {
      if (!f || !isFinite(f.lat) || !isFinite(f.lon) || Math.abs(f.lat) > 90 || Math.abs(f.lon) > 180 || !isFinite(f.t)) return 'bad';
      const acc = isFinite(f.acc) && f.acc > 0 ? f.acc : 10;
      if (!raw && acc > MAXACC) { P.rejected++; return 'accuracy'; }
      if (lastT && f.t <= lastT) return 'time';
      if (!P.F) P.F = frame(f.lat, f.lon);
      const mx = P.F.x(f.lon), my = P.F.y(f.lat), first = !lastT, dt = first ? 0 : (f.t - lastT) / 1000;
      let k = first ? 0 : f.k === PAUSE ? PAUSE : dt > GAP ? GAPKIND : 0;
      if (!first && !raw) {
        // impossible jumps: farther than the fastest speed and both uncertainties allow
        const far = Math.hypot(mx - kx, my - ky), room = M.vmax * Math.max(dt, 1) * (k ? 1.2 : 1.5) + 3 * acc + 3 * Math.sqrt(kv) + 10;
        if (far > room && k !== PAUSE) {
          odd.push({ f, mx, my, acc });
          // three in a row that agree among themselves: it is we who were wrong
          const n = odd.length;
          if (n < 3 || Math.hypot(odd[n - 1].mx - odd[n - 3].mx, odd[n - 1].my - odd[n - 3].my) > M.vmax * (odd[n - 1].f.t - odd[n - 3].f.t) / 1000 + 3 * acc + 20) { if (n >= 3) odd.shift(); P.rejected++; return 'jump'; }
          k = PAUSE;                                        // start again from here, no distance across
        }
      }
      odd = [];
      let x, y;
      if (first || k || raw) { kx = x = mx; ky = y = my; kvx = kvy = 0; kv = acc * acc; c01 = 0; c11 = M.q * M.q; }
      else {
        // a Kalman filter of place and velocity, the same covariance on both axes (so: no lag on a straight way)
        const a2 = M.q * M.q * QA, d2 = dt * dt;
        kx += kvx * dt; ky += kvy * dt;
        const p00 = kv + 2 * dt * c01 + d2 * c11 + a2 * d2 * d2 / 4, p01 = c01 + dt * c11 + a2 * d2 * dt / 2, p11 = c11 + a2 * d2;
        const sR = p00 + acc * acc, g0 = p00 / sR, g1 = p01 / sR, rx = mx - kx, ry = my - ky;
        kx = x = kx + g0 * rx; ky = y = ky + g0 * ry; kvx += g1 * rx; kvy += g1 * ry;
        kv = (1 - g0) * p00; c01 = (1 - g0) * p01; c11 = p11 - g1 * p01;
      }
      const t = f.t, prev = P.now();
      // the phone's own speed (from Doppler) is better than what positions say, when it gives one
      vRep = f.spd != null && isFinite(f.spd) && f.spd >= 0 ? (vRep == null || k ? f.spd : vRep * 0.4 + f.spd * 0.6) : null;
      let moved = false;
      if (k === PAUSE && !still && prev) P.dist += Math.hypot(prev.x - ax, prev.y - ay);      // what was walked up to the pause
      if (first || k === PAUSE) { ax = sx = ex = x; ay = sy = ey = y; aT = t; win = [[t, x, y]]; still = true; out = 0; }
      else if (k === GAPKIND || raw) {
        const d = Math.hypot(x - ax, y - ay);
        P.dist += d; ax = sx = ex = x; ay = sy = ey = y;
        if (raw || d / dt > M.still) P.moving += raw ? dt : Math.min(dt, d / M.still);
        aT = t; moved = d > 0; win = [[t, x, y]]; still = raw ? false : d / dt < M.still; out = 0;
      } else {
        win.push([t, x, y]); while (win.length > 2 && t - win[1][0] >= WIN * 1000) win.shift();
        const w0 = win[0], ws = t - w0[0] > 5000 ? Math.hypot(x - w0[1], y - w0[2]) / ((t - w0[0]) / 1000) : null;
        const em = Math.min(1, dt / 30); ex += (x - ex) * em; ey += (y - ey) * em;
        if (still) {
          // standing: the place follows the slow drift of the fixes; a walk away must be clear and last
          const R0 = Math.max(12, 1.5 * acc + 2 * Math.sqrt(kv));
          out = Math.hypot(x - ex, y - ey) > R0 || (vRep != null && vRep > M.still * 1.5) ? out + 1 : 0;
          if (out >= 3 && !(vRep != null && vRep < M.still * 0.6)) {
            const d = Math.hypot(x - sx, y - sy);
            still = false; out = 0; P.dist += d; P.moving += Math.min((t - aT) / 1000, d / M.still); ax = x; ay = y; aT = t; moved = true;
          }
        } else if ((ws != null && t - w0[0] >= WIN * 1000 * 0.9 && ws < M.still) || (vRep != null && vRep < M.still * 0.5)) {
          still = true; out = 0; sx = ex = ax = x; sy = ey = ay = y; aT = t;
        } else {
          // moving: a dead band around the last counted place, as wide as the noise
          const dd = Math.hypot(x - ax, y - ay), r = Math.max(4, Math.min(30, RK * Math.sqrt(kv) + 0.25 * acc));
          if (dd > r) { P.dist += dd; P.moving += Math.min((t - aT) / 1000, dd / M.still, 30); ax = x; ay = y; aT = t; moved = true; }
        }
      }
      // speed now: the phone's, else the filter's, nothing while standing
      const kvel = Math.hypot(kvx, kvy); vk = k ? 0 : vk + (kvel - vk) * 0.35;
      P.v = raw ? 0 : vRep != null ? (vRep < M.still ? 0 : vRep) : still || vk < M.still ? 0 : vk;
      if (!raw && P.v > P.maxV && P.v <= M.vmax) P.maxV = P.v;
      // height: smoothed, counted only beyond the hysteresis
      if (f.alt != null && isFinite(f.alt) && (f.altAcc == null || f.altAcc < 30)) {
        alt = alt == null || k ? f.alt : raw ? f.alt : alt + (f.alt - alt) * (1 - Math.exp(-dt / 12));
        if (ref == null || (still && !raw)) ref = alt;                    // standing: the height wanders, nothing is climbed
        else if (alt > ref + CLIMB) { P.climb += alt - ref; ref = alt; } else if (alt < ref - CLIMB) { P.descent += ref - alt; ref = alt; }
      }
      if (prev && (moved || k)) { const dx = x - prev.x, dy = y - prev.y; if (Math.hypot(dx, dy) > 1) P.bear = bearing(dx, dy); }
      const lat = P.F.lat(y), lon = P.F.lon(x);
      P.pts.push({ t, x, y, lat, lon, alt: f.alt != null && isFinite(f.alt) ? alt : null, v: P.v, d: P.dist, k, m: moved });
      lastT = t; P.acc = acc; P.last = f;
      return '';
    }
    return P;
  }
  // A whole recording, computed again: { fixes: [[dt ms, lat×1e6, lon×1e6, alt dm | null, acc, spd cm/s | null, kind]], start, mode, imp }
  const unpack = (rec, a) => ({ t: rec.start + a[0], lat: a[1] / 1e6, lon: a[2] / 1e6, alt: a[3] == null ? null : a[3] / 10, acc: a[4], spd: a[5] == null ? null : a[5] / 100, k: a[6] || 0 });
  const pack = (start, f) => [Math.round(f.t - start), Math.round(f.lat * 1e6), Math.round(f.lon * 1e6), f.alt == null || !isFinite(f.alt) ? null : Math.round(f.alt * 10), Math.round(Math.min(999, f.acc || 0)), f.spd == null || !isFinite(f.spd) ? null : Math.round(f.spd * 100), f.k || 0];
  function replay(rec) { const P = Proc(rec.mode, { raw: rec.imp === 1 }); (rec.fixes || []).forEach(a => P.add(unpack(rec, a))); return P; }
  // time spent: from the first fix to the last, without the pauses
  function elapsed(P) { let s = 0; for (let i = 1; i < P.pts.length; i++) if (P.pts[i].k !== PAUSE) s += P.pts[i].t - P.pts[i - 1].t; return s; }

  // A recording as it is kept: whatever came in, something sound.
  function cleanRec(r) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.fixes)) return null;
    const start = +r.start || 0, fixes = r.fixes.filter(a => Array.isArray(a) && a.length >= 5 && a.slice(0, 3).every(v => typeof v === 'number' && isFinite(v)) && Math.abs(a[1]) <= 9e7 && Math.abs(a[2]) <= 18e7)
      .map(a => [a[0], a[1], a[2], typeof a[3] === 'number' && isFinite(a[3]) ? a[3] : null, +a[4] || 0, typeof a[5] === 'number' && isFinite(a[5]) ? a[5] : null, a[6] === 1 || a[6] === 2 ? a[6] : 0]);
    for (let i = 1; i < fixes.length; i++) if (fixes[i][0] <= fixes[i - 1][0]) { if (fixes[i][6] && fixes[i + 1]) fixes[i + 1][6] = fixes[i][6]; fixes.splice(i, 1); i--; }      // a pause stays
    return { id: String(r.id || K.uid()), start, mode: MODES[r.mode] ? r.mode : 'walk', name: String(r.name || '').slice(0, 80), imp: r.imp === 2 ? 2 : r.imp ? 1 : 0, fixes,
      marks: (Array.isArray(r.marks) ? r.marks : []).filter(m => typeof m === 'number' && isFinite(m)).sort((a, b) => a - b), run: r.run ? 1 : 0, on: +r.on || 0, act: +r.act || 0 };
  }
  // The list of tracks of this device: { list: [{ id, u, name, start, mode, dist, moving, time, climb, maxV, thumb, imp }], gone: { id: when } }
  function cleanIndex(raw) {
    const list = (Array.isArray(raw.list) ? raw.list : []).filter(x => x && x.id && typeof x.id === 'string').map(x => ({ id: x.id, u: Math.max(0, +x.u || 0), name: String(x.name || '').slice(0, 80), start: +x.start || 0, mode: MODES[x.mode] ? x.mode : 'walk',
      dist: Math.max(0, +x.dist || 0), moving: Math.max(0, +x.moving || 0), time: Math.max(0, +x.time || 0), climb: Math.max(0, +x.climb || 0), maxV: Math.max(0, +x.maxV || 0), thumb: typeof x.thumb === 'string' ? x.thumb.slice(0, 600) : '', imp: x.imp === 2 ? 2 : x.imp ? 1 : 0 }));
    const seen = {}, gone = {}; Object.keys(raw.gone && typeof raw.gone === 'object' ? raw.gone : {}).forEach(id => { const t = +raw.gone[id]; if (t > 0) gone[id] = t; });
    return { list: list.filter(x => !seen[x.id] && (seen[x.id] = 1)).sort((a, b) => b.start - a.start), gone };
  }
  // two open tabs: the newer edit of a track wins, a deleted one stays deleted, the same whichever is first
  function mergeIndex(a, b) { const m = K.mergeRows(a.list, b.list, a.gone, b.gone); return cleanIndex({ list: m.rows, gone: m.gone }); }
  // what the list shows of a track
  function summary(rec, P) {
    P = P || replay(rec);
    return { id: rec.id, name: rec.name, start: rec.start, mode: rec.mode, dist: Math.round(P.total), moving: Math.round(P.moving), time: Math.round(elapsed(P) / 1000), climb: Math.round(P.climb), maxV: +P.maxV.toFixed(2), thumb: thumb(P.pts), imp: rec.imp };
  }

  // Fewer points, the same line (Douglas–Peucker)
  function simplify(pts, tol) {
    if (pts.length < 3) return pts.slice();
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
      const [a, b] = st.pop(), A = pts[a], B = pts[b], dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1e-9;
      let far = -1, at = -1;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i].x - A.x) * dy - (pts[i].y - A.y) * dx) / L; if (d > far) { far = d; at = i; } }
      if (far > tol) { keep[at] = 1; st.push([a, at], [at, b]); }
    }
    return pts.filter((p, i) => keep[i]);
  }
  // a small picture of the line: "x,y x,y …" in a 0…100 box, north up
  function thumb(pts) {
    if (pts.length < 2) return '';
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    const s = Math.max(x1 - x0, y1 - y0, 1);
    let tol = s / 200, out = simplify(pts, tol);
    while (out.length > 48) { tol *= 1.6; out = simplify(pts, tol); }
    const ox = (s - (x1 - x0)) / 2, oy = (s - (y1 - y0)) / 2;
    return out.map(p => Math.round((p.x - x0 + ox) / s * 100) + ',' + Math.round(100 - (p.y - y0 + oy) / s * 100)).join(' ');
  }

  // How far a place is from a line to follow, and how much of it is left after the nearest point
  function offRoute(line, x, y) {
    let best = Infinity, at = 0, along = 0, run = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
      const k = L2 ? K.clamp(((x - a.x) * dx + (y - a.y) * dy) / L2, 0, 1) : 0, d = Math.hypot(a.x + dx * k - x, a.y + dy * k - y);
      if (d < best) { best = d; at = i; along = run + L * k; }
      run += L;
    }
    return line.length > 1 ? { off: best, left: Math.max(0, run - along), along, total: run, at } : null;
  }

  // =========================================================================
  // GPX, out and in
  // =========================================================================
  const xesc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
  function toGPX(rec, name) {
    const segs = [];
    rec.fixes.forEach((a, i) => { if (!i || a[6] === PAUSE) segs.push([]); segs[segs.length - 1].push(unpack(rec, a)); });
    const pt = f => '<trkpt lat="' + f.lat.toFixed(6) + '" lon="' + f.lon.toFixed(6) + '">' + (f.alt != null ? '<ele>' + f.alt.toFixed(1) + '</ele>' : '') + (rec.imp === 1 ? '' : '<time>' + new Date(f.t).toISOString() + '</time>') + '</trkpt>';
    return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Cade.txt Trail" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>' + xesc(name) + '</name><time>' + new Date(rec.start).toISOString() + '</time></metadata>\n<trk><name>' + xesc(name) + '</name><type>' + rec.mode + '</type>\n'
      + segs.map(s => '<trkseg>\n' + s.map(pt).join('\n') + '\n</trkseg>').join('\n') + '\n</trk>\n</gpx>\n';
  }
  const unx = s => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').trim();
  const attr = (tag, n) => { const m = new RegExp('\\s' + n + '\\s*=\\s*["\']([^"\']*)["\']').exec(tag); return m ? m[1] : null; };
  // → { name, segs: [[{ t | null, lat, lon, alt }]], timed } or null
  function fromGPX(text) {
    text = String(text || '').replace(/<(\/?)[\w.-]+:(?=[\w.-]+[\s/>])/g, '<$1');      // <gpx:trkpt> as <trkpt>
    if (!/<gpx[\s>]/i.test(text)) return null;
    const name = (/<(?:trk|rte|metadata)\b[^>]*>[\s\S]*?<name>([\s\S]*?)<\/name>/i.exec(text) || [])[1];
    const segs = [], read = (body, tag) => { const out = [], re = new RegExp('<' + tag + '\\b([^>]*?)(?:/>|>([\\s\\S]*?)</' + tag + '>)', 'gi'); let m; while ((m = re.exec(body))) { const lat = parseFloat(attr(m[1], 'lat')), lon = parseFloat(attr(m[1], 'lon')); if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue; const inner = m[2] || '', e = /<ele>([^<]*)<\/ele>/i.exec(inner), t = /<time>([^<]*)<\/time>/i.exec(inner), tm = t ? Date.parse(unx(t[1])) : NaN; out.push({ lat, lon, alt: e && isFinite(parseFloat(e[1])) ? parseFloat(e[1]) : null, t: isFinite(tm) ? tm : null }); } return out; };
    let m; const tre = /<trkseg\b[^>]*>([\s\S]*?)<\/trkseg>/gi;
    while ((m = tre.exec(text))) { const s = read(m[1], 'trkpt'); if (s.length) segs.push(s); }
    if (!segs.length) { const rre = /<rte\b[^>]*>([\s\S]*?)<\/rte>/gi; while ((m = rre.exec(text))) { const s = read(m[1], 'rtept'); if (s.length) segs.push(s); } }
    if (!segs.length) { const s = read(text, 'wpt'); if (s.length > 1) segs.push(s); }
    if (!segs.length) return null;
    const all = [].concat(...segs), timed = all.every(p => p.t != null) && all.every((p, i) => !i || p.t >= all[i - 1].t);     // a time twice (where segments meet) is dropped later
    const type = (/<trk\b[^>]*>[\s\S]*?<type>([^<]*)<\/type>/i.exec(text) || [])[1];
    return { name: name ? unx(name).slice(0, 80) : '', segs, timed, mode: type && MODES[unx(type).toLowerCase()] ? unx(type).toLowerCase() : '' };
  }
  // an imported track as a recording: dense and timed, it is cleaned like our own (imp 2); else it is taken as it is (imp 1)
  function fromImport(g, now) {
    const start = g.timed ? g.segs[0][0].t : now, fixes = [], all = [].concat(...g.segs), gaps = all.slice(1).map((p, i) => p.t - all[i].t).sort((a, b) => a - b);
    const dense = g.timed && gaps.length > 4 && gaps[gaps.length >> 1] <= 10000;
    let i = 0;
    g.segs.forEach((s, si) => s.forEach((p, j) => { const t = g.timed ? p.t : start + (i++) * 1000; fixes.push(pack(start, { t, lat: p.lat, lon: p.lon, alt: p.alt, acc: 5, spd: null, k: si && !j ? PAUSE : 0 })); }));
    return cleanRec({ id: K.uid(), start, mode: g.mode && MODES[g.mode] ? g.mode : 'walk', name: g.name, imp: dense ? 2 : 1, fixes });
  }

  // =========================================================================
  // Units
  // =========================================================================
  const IMPERIAL = /-(US|LR|MM|GB)\b/i;
  const unitsFor = lang => (IMPERIAL.test(String(lang || '')) || /^en$/i.test(String(lang || '')) ? 'mi' : 'km');
  function U(units) {
    const mi = units === 'mi', unit = mi ? 1609.344 : 1000;
    return {
      mi, dist: m => { const v = m / unit; return v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'); }, du: mi ? 'mi' : 'km',
      speed: v => (v * (mi ? 2.236936 : 3.6)), su: mi ? 'mph' : 'km/h',
      pace: v => (v > 0.2 ? K.clock(unit / v * 1000) : '–'), pu: mi ? '/mi' : '/km',
      height: m => Math.round(m * (mi ? 3.28084 : 1)).toLocaleString('en-US'), hu: mi ? 'ft' : 'm',
      short: m => (mi ? (m < 304.8 ? Math.round(m * 3.28084) + ' ft' : (m / unit).toFixed(m < 16093 ? 2 : 1) + ' mi') : m < 1000 ? Math.round(m) + ' m' : (m / unit).toFixed(m < 10000 ? 2 : 1) + ' km'),
      // a scale bar: the round length that is closest to px pixels long
      bar(perPx, px) { const one = mi ? 0.3048 : 1, want = perPx * px / one, mags = mi ? [10, 20, 50, 100, 200, 500, 1000, 2640, 5280, 2 * 5280, 5 * 5280, 10 * 5280, 20 * 5280, 50 * 5280] : [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000]; let b = mags[0]; mags.forEach(v => { if (v <= want) b = v; }); const m = b * one; return { m, px: m / perPx, label: mi ? (b < 2640 ? b + ' ft' : b / 5280 + ' mi') : b < 1000 ? b + ' m' : b / 1000 + ' km' }; }
    };
  }

  const Trail = { MODES, MAXACC, GAP, PAUSE, Proc, replay, elapsed, haversine, frame, pack, unpack, cleanRec, cleanIndex, mergeIndex, summary, simplify, thumb, offRoute, toGPX, fromGPX, fromImport, unitsFor, U };
  if (NODE) { module.exports = Trail; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('trail.css');
  const ID = 'trail', REC = 'cade-trail-rec', TRK = id => 'cade-trail-t:' + id, STALE = 6 * 3600e3;
  const RAMP = ['#4c84e6', '#17a3a0', '#a5c33f', '#f0b43c', '#ee6a5b'];          // slow → fast
  const ramp = k => { k = K.clamp(k, 0, 1) * (RAMP.length - 1); const i = Math.min(RAMP.length - 2, Math.floor(k)); return K.mix(RAMP[i], RAMP[i + 1], k - i); };
  const idb = () => Cade.idbStore;
  const when = t => new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const hm = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const dayName = (t, mode) => { const h = new Date(t).getHours(); return (h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21 ? 'Evening' : 'Night') + ' ' + MODES[mode].name.toLowerCase(); };
  const mapsUrl = (lat, lon) => (K.IOS ? 'https://maps.apple.com/?ll=' + lat.toFixed(6) + ',' + lon.toFixed(6) + '&q=' + lat.toFixed(6) + ',' + lon.toFixed(6) : 'https://www.google.com/maps/search/?api=1&query=' + lat.toFixed(6) + ',' + lon.toFixed(6));
  const hms = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? h + ':' + K.pad(m) + ':' + K.pad(s % 60) : m + ':' + K.pad(s % 60); };

  function open() {
    const F = K.panel({
      id: ID, title: '🥾 Trail', size: [420, 700],
      html: `
        <div class="ck-seg tr-modes" role="radiogroup" aria-label="Kind of trip">${Object.keys(MODES).map(m => `<button type="button" role="radio" data-mode="${m}">${MODES[m].name}</button>`).join('')}</div>
        <div class="tr-speed"><span class="ck-k" data-k="speed">Speed</span><div class="tr-big"><b data-v="speed">–</b><span data-v="su"></span></div><span class="tr-state" data-v="state"></span></div>
        <div class="ck-stats tr-stats">
          <div class="ck-stat"><span class="ck-k">Distance</span><b class="ck-v"><span data-v="dist">0.00</span><small data-v="du"></small></b></div>
          <div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v" data-v="time">0:00</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="avg">Avg pace</span><b class="ck-v"><span data-v="avg">–</span><small data-v="au"></small></b></div>
          <div class="ck-stat"><span class="ck-k">Climb</span><b class="ck-v"><span data-v="climb">0</span><small data-v="hu"></small></b></div>
        </div>
        <div class="ck-stage tr-map"><canvas class="ck-hold" role="img" aria-label="Track"></canvas><div class="tr-pill" hidden></div><div class="tr-ask" hidden></div></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="mark" aria-label="Mark a lap">${K.icon('flag')}<span>Lap</span></button>
          <button class="ck-tool go tr-main" data-act="main">${K.icon('play')}<span>Start</span></button>
          <button class="ck-tool" data-act="finish" aria-label="Finish">${K.icon('stop')}<span>Finish</span></button>
        </div>`,
      head: [{ id: 'tracks', icon: 'list', title: 'Tracks', run: () => show(view === 'list' ? 'live' : 'list') }],
      more: () => [
        { label: 'Miles and feet', icon: 'sliders', on: P.units === 'mi', run: () => { P.set('units', P.units === 'mi' ? 'km' : 'mi'); refresh(); } },
        { label: follow ? 'Stop following ' + (follow.name || 'the track') : 'Follow a track…', icon: 'route', off: !follow && !D.state.list.length, run: () => (follow ? setFollow('') : show('list')) },
        { label: 'Open my position in Maps', icon: 'pin', off: !last, run: () => last && window.open(mapsUrl(last.lat, last.lon), '_blank', 'noopener') },
        { label: 'Import a GPX file', icon: 'download', run: importGPX }],
      help: `<p>The speed shows as soon as the position is known. <b>Start</b> records the way; <b>Lap</b> marks a split, <b>Finish</b> keeps the track.</p>
        <p>The line is colored by speed, slow blue to fast red. Dashed means the phone was locked and the way is counted as a straight line.</p>
        <p>Keep the page open while recording: a web page gets no position while the phone is locked. The screen stays on.</p>
        <p>Tracks can be saved as GPX, and a GPX file can be opened to follow its line.</p>
        <p><kbd>Space</kbd> start or pause &nbsp; <kbd>L</kbd> lap &nbsp; <kbd>T</kbd> tracks</p>`,
      helpTitle: 'How it works',
      layout, keys, save: () => store(true),
      back: () => { if (view === 'live') return false; show(view === 'detail' && from === 'list' ? 'list' : 'live'); return true; },
      pause: () => { if (!(rec && rec.run) && watching) { unwatch(); idle = true; } },
      resume: () => { if (idle) { idle = false; watch(); } }
    });
    if (!F) return;
    const P = K.prefs(ID, { units: unitsFor((navigator.languages && navigator.languages[0]) || navigator.language), mode: 'walk', follow: '', asked: 0 });
    const D = F.follow(K.data(ID, { sync: false, clean: cleanIndex, merge: mergeIndex }), () => { if (view === 'list') show('list'); });
    const C = F.canvas(F.q('.tr-map canvas'));
    let view = 'live', from = 'live', rec = null, proc = null, look = Proc(P.mode), last = null, watching = 0, perm = '', idle = false, dirty = false, nextK = 0;
    let follow = null, shown = null, hi = -1, raf = 0, undoRec = null;
    const u = () => U(P.units), mode = () => (rec ? rec.mode : P.mode);

    // ---- the position
    function watch() {
      if (watching || !navigator.geolocation) { if (!navigator.geolocation) problem('This browser can’t tell the position.'); return; }
      perm = perm === 'on' ? 'on' : 'asking'; ask();
      try {
        watching = navigator.geolocation.watchPosition(got, e => {
          if (e.code === 1) { unwatch(); P.set('asked', 0); problem('Location is blocked for this site. Allow it in the browser’s settings, then try again.'); }
          else if (!last) problem(e.code === 3 ? 'No position yet. Outdoors and away from tall buildings it comes faster.' : 'The position isn’t available right now.', true);
        }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }) || -1;
      } catch (e) { problem('The position isn’t available right now.'); }
    }
    function unwatch() { if (watching && watching !== -1) try { navigator.geolocation.clearWatch(watching); } catch (e) {} watching = 0; }
    F.off(unwatch);
    function problem(text, soft) { perm = soft ? perm : 'no'; const a = F.q('.tr-ask'); a.hidden = false; a.innerHTML = `${K.icon('pin')}<p>${K.esc(text)}</p><button class="ck-b soft" data-act="locate">Try again</button>`; F.say(text); }
    function ask() { const a = F.q('.tr-ask'); if (last) { a.hidden = true; return; } a.hidden = false; a.innerHTML = perm === 'asking' ? `<span class="tr-spin" aria-hidden="true"></span><p>Finding your position…</p>` : `${K.icon('pin')}<button class="ck-b soft" data-act="locate">Show my speed</button>`; }
    function got(pos) {
      const c = pos.coords, f = { t: pos.timestamp || Date.now(), lat: c.latitude, lon: c.longitude, alt: c.altitude, altAcc: c.altitudeAccuracy, acc: c.accuracy, spd: c.speed, k: 0 };
      if (!isFinite(f.lat) || !isFinite(f.lon) || (last && f.t <= last.t)) return;
      const firstFix = !last;
      perm = 'on'; P.set('asked', 1); last = f; look.add(f);
      if (firstFix) { F.q('.tr-ask').hidden = true; F.say('Position found'); }
      if (rec && rec.run) {
        f.k = nextK;
        if (!(f.acc > 100)) {
          const a = pack(rec.start, f), r = proc.add(unpack(rec, a));
          if (r === '' || r === 'jump') { rec.fixes.push(a); nextK = 0; dirty = true; }
        }
      }
      refresh();
    }

    // ---- recording
    function newRec() { const t = Date.now(); return cleanRec({ id: K.uid(), start: t, mode: P.mode, name: '', fixes: [], run: 1, on: t, act: 0 }); }
    function main() {
      if (!rec) { rec = newRec(); proc = Proc(rec.mode); nextK = 0; F.buzz(12); F.flash('Recording'); }
      else if (rec.run) { rec.act += Date.now() - rec.on; rec.run = 0; F.buzz(8); F.flash('Paused'); }
      else { rec.run = 1; rec.on = Date.now(); nextK = 2; F.buzz(12); F.flash('Recording'); }
      F.awake(!!(rec && rec.run)); watch(); store(true); refresh();
    }
    function mark() {
      if (!rec || !rec.run) return;
      const t = Date.now() - rec.start; rec.marks.push(t); store(true);
      const n = rec.marks.length, d = proc.total - lapStart(rec.marks.length - 1);
      F.flash('Lap ' + n + ' · ' + u().short(d)); F.buzz(10); refresh();
    }
    // distance at the n-th mark (0: the start)
    function lapStart(n) { if (!n) return 0; const t = rec.start + rec.marks[n - 1], pts = proc.pts; let d = 0; for (const p of pts) { if (p.t > t) break; d = p.d; } return d; }
    function finish() {
      if (!rec) return;
      F.awake(false);
      if (rec.run) { rec.act += Date.now() - rec.on; rec.run = 0; }
      const done = rec, P2 = replay(done);
      rec = null; proc = null; idb().set(REC, null);
      if (P2.pts.length < 2) { refresh(); F.snack('Nothing was recorded', 'Undo', () => { rec = done; proc = replay(rec); store(true); refresh(); }); return; }
      done.name = dayName(done.start, done.mode);
      keep(done, P2).then(() => {
        undoRec = done; show('detail', done.id);
        F.snack('Track saved', 'Undo', () => {                           // back to recording, as if Finish was never tapped
          drop(done.id, true); rec = Object.assign(done, { name: '' }); proc = replay(rec); store(true); show('live'); F.flash('Paused');
        });
      });
    }
    function keep(r, P2) {
      const s = summary(r, P2), list = D.state.list.filter(x => x.id !== r.id);
      s.u = Date.now(); list.push(s); delete D.state.gone[r.id]; D.state.list = cleanIndex({ list }).list; D.save();
      const o = Object.assign({}, r); delete o.run; delete o.on; delete o.act;
      return Promise.resolve(idb().set(TRK(r.id), o)).catch(() => {});
    }
    function drop(id, quiet) { D.state.list = D.state.list.filter(x => x.id !== id); D.state.gone[id] = Date.now(); D.save(); if (!quiet) idb().remove(TRK(id)); if (P.follow === id) setFollow(''); }
    // written to the device every few seconds and when the panel goes away: a closed app goes on from here
    function store(now) { if (!rec || (!dirty && !now)) return; dirty = false; rec.saved = Date.now(); try { idb().set(REC, JSON.parse(JSON.stringify(rec))); } catch (e) {} }
    F.every(() => store(false), 4000);
    F.every(() => { if (rec && rec.run && view === 'live') stats(); }, 1000);

    // ---- a line to follow
    function setFollow(id) {
      P.set('follow', id); follow = null;
      if (!id) { refresh(); return; }
      load(id).then(r => { if (!r || P.follow !== id) return; const Q = replay(r); follow = { id, name: r.name, pts: simplify(Q.pts, 2).map(p => ({ lat: p.lat, lon: p.lon })) }; xy = null; refresh(); });
    }
    const load = id => Promise.resolve(idb().get(TRK(id))).then(cleanRec, () => null);
    let xy = null;                                          // the followed line in the frame of what is drawn now
    function followIn(Fr) { if (!follow) return null; if (!xy || xy.F !== Fr) xy = { F: Fr, pts: follow.pts.map(p => ({ x: Fr.x(p.lon), y: Fr.y(p.lat) })) }; return xy.pts; }

    // ---- numbers
    function refresh() { stats(); draw(); }
    function stats() {
      if (view !== 'live') return;
      const U1 = u(), M = MODES[mode()], src = rec ? proc : null, v = last && Date.now() - last.t < 15000 ? (rec && rec.run ? proc.v : look.v) : null;
      F.root.classList.toggle('tr-pace', M.pace);
      F.qa('[data-mode]').forEach(b => { b.setAttribute('aria-checked', b.dataset.mode === mode()); });
      const sp = F.q('[data-v="speed"]'); sp.textContent = U1.speed(v || 0).toFixed(U1.speed(v || 0) < 100 ? 1 : 0); sp.classList.toggle('tr-none', v == null);      // no fresh position: a quiet zero
      F.q('[data-v="su"]').textContent = U1.su;
      const time = rec ? (rec.act + (rec.run ? Date.now() - rec.on : 0)) / 1000 : 0, d = src ? src.total : 0, mv = src ? src.moving : 0;
      F.q('[data-v="dist"]').textContent = U1.dist(d); F.q('[data-v="du"]').textContent = U1.du;
      F.q('[data-v="time"]').textContent = hms(time);
      F.q('[data-k="avg"]').textContent = M.pace ? 'Avg pace' : 'Avg speed';
      F.q('[data-v="avg"]').textContent = mv > 5 && d > 10 ? (M.pace ? U1.pace(d / mv) : U1.speed(d / mv).toFixed(1)) : '–';
      F.q('[data-v="au"]').textContent = M.pace ? U1.pu : U1.su;
      F.q('[data-v="climb"]').textContent = U1.height(src ? src.climb : 0); F.q('[data-v="hu"]').textContent = U1.hu;
      const st = !rec ? (last ? '±' + U1.short(last.acc).replace(/\.\d+/, '') : '') : rec.run ? 'Recording' : 'Paused';
      const s = F.q('[data-v="state"]'); s.textContent = st; s.className = 'tr-state' + (rec ? rec.run ? ' on' : ' held' : '');
      const mb = F.q('.tr-main'); mb.innerHTML = K.icon(rec && rec.run ? 'pause' : 'play') + '<span>' + (!rec ? 'Start' : rec.run ? 'Pause' : 'Resume') + '</span>';
      mb.setAttribute('aria-label', mb.textContent);
      F.q('[data-act="mark"]').disabled = !(rec && rec.run); F.q('[data-act="finish"]').disabled = !rec;
      const pill = F.q('.tr-pill'), pos = rec && proc.now() ? proc.now() : look.now(), line = pos && followIn((rec ? proc : look).F);
      const o = line && offRoute(line, pos.x, pos.y);
      pill.hidden = !o; if (o) pill.textContent = (o.off < 25 ? 'On the line' : U1.short(o.off) + ' off the line') + ' · ' + U1.short(o.left) + ' left';
    }

    // ---- the picture of a track: north up, as large as it fits
    function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (view === 'live') drawLive(); else if (view === 'detail') drawDetail(); }); }
    function drawLive() {
      const st = F.q('.tr-map'), w = st.clientWidth, h = st.clientHeight; if (!w || !h) return;
      C.size(w, h);
      const src = rec && proc.pts.length ? proc : look, pts = rec ? proc.pts : [], now = src.now();
      map(C.clear(), w, h, { pts, line: now ? followIn(src.F) : null, now, acc: last ? last.acc : 0, bear: src.bear, marks: rec ? rec.marks.map(m => rec.start + m) : [] });
      C.el.setAttribute('aria-label', now ? 'Track' + (pts.length ? ', ' + u().short(src.total) : '') : 'No position yet');
    }
    function map(g, w, h, o) {
      const col = K.colors(), U1 = u(), pts = o.pts, all = pts.concat(o.line || [], o.now ? [o.now] : []);
      g.fillStyle = col.dark ? K.alpha(col.text, 0.025) : K.alpha(col.text, 0.02); K.rr(g, 0, 0, w, h, 10); g.fill();
      if (!all.length) return null;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      all.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
      const pl = 22, pr = 34, pt = 22, pb = 36, iw = w - pl - pr, ih = h - pt - pb;     // room for north, the scale and the colors
      const s = Math.min(iw / Math.max(x1 - x0, 1e-9), ih / Math.max(y1 - y0, 1e-9), Math.min(iw, ih) / 120);       // 120 m at least
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, X = x => pl + iw / 2 + (x - cx) * s, Y = y => pt + ih / 2 - (y - cy) * s;
      // the line to follow, wide and quiet
      if (o.line && o.line.length > 1) { g.strokeStyle = K.alpha(col.text, col.dark ? 0.2 : 0.14); g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); o.line.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke(); }
      // the track: colored by speed, dashed over gaps, nothing across pauses
      const sr = speedRange(pts), lo = sr[0], top = sr[1];
      g.lineCap = g.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i]; if (b.k === PAUSE) continue;
        g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y));
        if (b.k === 1) { g.setLineDash([5, 6]); g.strokeStyle = col.muted; g.lineWidth = 2.5; } else { g.setLineDash([]); g.strokeStyle = ramp(((a.v + b.v) / 2 - lo) / (top - lo)); g.lineWidth = 4.5; }
        g.stroke();
      }
      g.setLineDash([]);
      // laps: small numbered squares where they were marked
      (o.marks || []).forEach((t, n) => { let p = null; for (const q of pts) { if (q.t > t) break; p = q; } if (!p) return; const x = X(p.x), y = Y(p.y); g.fillStyle = col.surface; g.strokeStyle = col.text; g.lineWidth = 1.5; K.rr(g, x - 8, y - 8, 16, 16, 4); g.fill(); g.stroke(); g.fillStyle = col.text; g.font = '700 10px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n + 1, x, y + 0.5); });
      // the start: a ring
      if (pts.length) { const a = pts[0]; g.fillStyle = col.surface; g.strokeStyle = col.text; g.lineWidth = 2.5; g.beginPath(); g.arc(X(a.x), Y(a.y), 6, 0, 7); g.fill(); g.stroke(); }
      // a chosen point (detail)
      if (o.hi) { g.fillStyle = col.text; g.strokeStyle = col.surface; g.lineWidth = 2.5; g.beginPath(); g.arc(X(o.hi.x), Y(o.hi.y), 7, 0, 7); g.fill(); g.stroke(); }
      // now: a dot in a halo as large as the accuracy, with the way it goes
      if (o.now) {
        const x = X(o.now.x), y = Y(o.now.y), r = Math.max(10, o.acc * s);
        g.fillStyle = K.alpha(col.accent, 0.14); g.beginPath(); g.arc(x, y, Math.min(r, Math.max(w, h)), 0, 7); g.fill();
        if (o.bear != null && o.now.v > 0) { const a = o.bear * RAD; g.fillStyle = col.accent; g.beginPath(); g.moveTo(x + Math.sin(a) * 17, y - Math.cos(a) * 17); g.lineTo(x + Math.sin(a + 2.5) * 9, y - Math.cos(a + 2.5) * 9); g.lineTo(x + Math.sin(a - 2.5) * 9, y - Math.cos(a - 2.5) * 9); g.closePath(); g.fill(); }
        g.fillStyle = col.accent; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke();
      }
      // north, a scale bar, the colors of speed
      g.fillStyle = col.muted; g.font = '700 11px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.beginPath(); g.moveTo(w - 16, 10); g.lineTo(w - 11, 22); g.lineTo(w - 16, 19); g.lineTo(w - 21, 22); g.closePath(); g.fill(); g.fillText('N', w - 16, 35);
      const b = U1.bar(1 / s, Math.min(110, w * 0.3)), bx = 12, by = h - 12;
      g.strokeStyle = col.muted; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by - 5); g.lineTo(bx, by); g.lineTo(bx + b.px, by); g.lineTo(bx + b.px, by - 5); g.stroke();
      g.textAlign = 'left'; g.font = '600 11px ' + col.font; g.fillText(b.label, bx + 4, by - 6);
      if (pts.length > 1 && sr[2]) {
        const lw = 54, lx = w - lw - 12, ly = h - 16, gr = g.createLinearGradient(lx, 0, lx + lw, 0); RAMP.forEach((c, i) => gr.addColorStop(i / (RAMP.length - 1), c));
        g.fillStyle = gr; K.rr(g, lx, ly, lw, 5, 2.5); g.fill();
        g.fillStyle = col.muted; g.textAlign = 'right'; g.fillText(U1.speed(top).toFixed(0) + ' ' + U1.su, lx + lw, ly - 4); g.textAlign = 'left'; g.fillText(U1.speed(lo).toFixed(0), lx, ly - 4);
      }
      return { X, Y, s };
    }

    // what the colors of the line span: most of the speeds of this track, never a narrow band
    function speedRange(pts) {
      const v = pts.filter(p => p.v > 0).map(p => p.v).sort((a, b) => a - b); if (v.length < 5) return [0, 1, false];
      const q = k => v[Math.min(v.length - 1, Math.floor(k * v.length))], med = q(0.5), lo = Math.max(0, Math.min(q(0.05), med * 0.5)), hi = Math.max(q(0.95), med * 1.5, lo + 0.5);
      return [lo, hi, true];
    }
    // the distance of each point, spread over time between the places where it was counted (charts without steps)
    function along(pts) {
      const out = new Float64Array(pts.length); let a = 0;
      for (let i = 1; i <= pts.length; i++) {
        if (i < pts.length && pts[i].d === pts[a].d && pts[i].k !== PAUSE) continue;
        const b = Math.min(i, pts.length - 1), d0 = a ? pts[a].d : 0, d1 = i < pts.length ? pts[b].d : pts[pts.length - 1].d, t0 = pts[a].t, t1 = pts[b].t;
        for (let j = a; j < b || (j === b && i === pts.length); j++) out[j] = t1 > t0 ? d0 + (d1 - d0) * (pts[j].t - t0) / (t1 - t0) : d1;
        a = b;
      }
      return out;
    }

    // ---- pages over the live view: the tracks and one track
    function show(name, id) {
      if (name !== view) { from = view; if (name !== 'detail') shown = null; }
      view = name; hi = -1;
      F.qa('.tr-page').forEach(n => n.remove());
      F.root.classList.toggle('tr-away', name !== 'live');
      F.head.tracks.setAttribute('aria-pressed', name === 'list');
      if (!F.touch) try { F.root.focus({ preventScroll: true }); } catch (e) {}           // keys go on working
      if (name === 'live') { refresh(); return; }
      const page = K.el('div', { class: 'tr-page' }); F.root.prepend(page);
      if (name === 'list') listPage(page); else detailPage(page, id || (shown && shown.id));
    }
    function listPage(page) {
      const U1 = u(), list = D.state.list, wk = Date.now() - 7 * 864e5, week = list.filter(x => x.start >= wk);
      page.innerHTML = `
        <div class="tr-head"><button class="ck-b bare sq" data-do="back" aria-label="Back">${K.icon('prev')}</button><b class="ck-h">Tracks</b><button class="ck-b sm" data-do="import">${K.icon('download')}GPX</button></div>
        ${list.length ? `<div class="ck-stats"><div class="ck-stat"><span class="ck-k">Last 7 days</span><b class="ck-v">${U1.dist(week.reduce((s, x) => s + x.dist, 0))} <small>${U1.du}</small></b></div><div class="ck-stat"><span class="ck-k">Tracks</span><b class="ck-v">${week.length}</b></div><div class="ck-stat"><span class="ck-k">Moving</span><b class="ck-v">${hms(week.reduce((s, x) => s + x.moving, 0))}</b></div></div>` : ''}
        <div class="ck-scroll">${list.length ? '<div class="ck-list">' + list.map(x => `<button class="ck-row" data-id="${K.esc(x.id)}"><svg class="tr-thumb" viewBox="-8 -8 116 116" aria-hidden="true"><polyline points="${K.esc(x.thumb)}"/></svg><span class="main"><span class="ck-cut tr-name">${K.esc(x.name || dayName(x.start, x.mode))}${P.follow === x.id ? ' <i class="tr-tag">following</i>' : ''}</span><span class="sub">${when(x.start)} · ${U1.dist(x.dist)} ${U1.du}${x.imp === 1 ? '' : ' · ' + hms(x.moving || x.time)}</span></span>${K.icon('next')}</button>`).join('') + '</div>'
          : `<div class="ck-empty">${K.icon('route')}<b>No tracks yet</b><button class="ck-b" data-do="import">${K.icon('download')}Import a GPX file</button></div>`}</div>`;
      page.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.id) show('detail', b.dataset.id); else if (b.dataset.do === 'back') show('live'); else if (b.dataset.do === 'import') importGPX(); });
    }
    function detailPage(page, id) {
      const x = D.state.list.find(t => t.id === id); if (!x) { show('list'); return; }
      const U1 = u(), M = MODES[x.mode];
      page.innerHTML = `
        <div class="tr-head"><button class="ck-b bare sq" data-do="back" aria-label="Back">${K.icon('prev')}</button><button class="tr-title ck-cut" data-do="rename" aria-label="Rename">${K.esc(x.name || dayName(x.start, x.mode))}</button><button class="ck-b bare sq" data-do="rename" aria-label="Rename">${K.icon('edit')}</button></div>
        <div class="ck-scroll tr-detail">
          <div class="tr-when">${when(x.start)}, ${hm(x.start)} · ${M.name}</div>
          <div class="tr-grid">
            <div class="ck-stat"><span class="ck-k">Distance</span><b class="ck-v">${U1.dist(x.dist)}<small>${U1.du}</small></b></div>
            <div class="ck-stat"><span class="ck-k">Moving</span><b class="ck-v">${x.imp === 1 ? '–' : hms(x.moving)}</b></div>
            <div class="ck-stat"><span class="ck-k">${M.pace ? 'Avg pace' : 'Avg speed'}</span><b class="ck-v">${x.moving > 5 && x.imp !== 1 ? (M.pace ? U1.pace(x.dist / x.moving) + '<small>' + U1.pu + '</small>' : U1.speed(x.dist / x.moving).toFixed(1) + '<small>' + U1.su + '</small>') : '–'}</b></div>
            <div class="ck-stat"><span class="ck-k">Elapsed</span><b class="ck-v">${x.imp === 1 ? '–' : hms(x.time)}</b></div>
            <div class="ck-stat"><span class="ck-k">Top speed</span><b class="ck-v">${x.maxV ? U1.speed(x.maxV).toFixed(1) + '<small>' + U1.su + '</small>' : '–'}</b></div>
            <div class="ck-stat"><span class="ck-k">Climb</span><b class="ck-v">${U1.height(x.climb)}<small>${U1.hu}</small></b></div>
          </div>
          <div class="tr-dmap"><canvas class="ck-hold" role="img" aria-label="Track"></canvas></div>
          <div class="tr-chart"><div class="tr-read" aria-live="polite"></div><canvas class="ck-hold" role="img" aria-label="Speed and height"></canvas></div>
          <div class="tr-laps"></div>
          <div class="ck-btns"><button class="ck-b" data-do="follow">${K.icon('route')}${P.follow === x.id ? 'Following' : 'Follow'}</button><button class="ck-b" data-do="gpx">${K.icon('share')}GPX</button><button class="ck-b" data-do="maps">${K.icon('pin')}Maps</button></div>
          <button class="ck-b bare tr-del" data-do="delete">${K.icon('trash')}Delete track</button>
        </div>`;
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || !shown) return;
        ({ back: () => show(from === 'list' ? 'list' : 'live'), rename, follow: () => { setFollow(P.follow === x.id ? '' : x.id); show('live'); if (P.follow) F.flash('Following ' + (x.name || 'the track')); },
          gpx: () => K.give(new Blob([toGPX(shown.rec, x.name)], { type: 'application/gpx+xml' }), ((x.name || '').replace(/[^\w -]+/g, '').trim() || 'track') + '.gpx'),
          maps: () => { const p = shown.P.pts[hi >= 0 ? hi : 0]; if (p) window.open(mapsUrl(p.lat, p.lon), '_blank', 'noopener'); },
          delete: () => remove(x) })[b.dataset.do]();
      });
      shown = { id, rec: null, P: null };
      load(id).then(r => {
        if (!shown || shown.id !== id || view !== 'detail') return;
        if (!r) { page.querySelector('.tr-dmap').innerHTML = '<p class="ck-p">The points of this track aren’t on this device.</p>'; return; }
        shown.rec = r; shown.P = replay(r);
        laps(page.querySelector('.tr-laps'));
        const cv = page.querySelector('.tr-chart canvas'), mv = page.querySelector('.tr-dmap canvas'), pick = i => { hi = i; drawDetail(); };
        F.off(K.drag(cv, { down: p => { pick(atChart(p.x)); }, move: p => pick(atChart(p.x)), up() {} }));
        F.off(K.drag(mv, { down: p => { const j = atMap(p.x, p.y); if (j < 0) return false; pick(j); }, move: p => { const j = atMap(p.x, p.y); if (j >= 0) pick(j); }, up() {} }));
        drawDetail();
      });
    }
    function laps(box) {
      const r = shown.rec, Q = shown.P, U1 = u(); if (!r.marks.length) { box.hidden = true; return; }
      const at = t => { let j = 0; Q.pts.forEach((q, i) => { if (q.t <= t) j = i; }); return j; }, cuts = r.marks.map(m => at(r.start + m)).concat([Q.pts.length - 1]);
      // a lap's time leaves out the pauses in it, as the track's does
      const span = (a, b) => { let s = 0; for (let i = a + 1; i <= b; i++) if (Q.pts[i].k !== PAUSE) s += Q.pts[i].t - Q.pts[i - 1].t; return s / 1000; };
      let prev = Q.pts[0], pj = 0;
      box.innerHTML = '<span class="ck-k">Laps</span><div class="ck-list">' + cuts.map((j, i) => { const p = Q.pts[j], d = p.d - prev.d, s = span(pj, j), row = `<div class="ck-row"><b class="tr-lapn">${i + 1}</b><span class="main">${U1.short(d)}</span><span class="ck-num">${hms(s)}</span><span class="ck-num tr-lapp">${d > 5 ? MODES[r.mode].pace ? U1.pace(d / s) + U1.pu : U1.speed(d / s).toFixed(1) + ' ' + U1.su : '–'}</span></div>`; prev = p; pj = j; return row; }).join('') + '</div>';
    }
    let dmap = null;
    function drawDetail() {
      if (!shown || !shown.P) return;
      const Q = shown.P, pg = F.q('.tr-page'), mv = pg.querySelector('.tr-dmap canvas'), cv = pg.querySelector('.tr-chart canvas');
      const M1 = F.canvas(mv), w = mv.parentNode.clientWidth, h = mv.parentNode.clientHeight; M1.size(w, h);
      dmap = map(M1.clear(), w, h, { pts: Q.pts, marks: shown.rec.marks.map(m => shown.rec.start + m), hi: hi >= 0 ? Q.pts[hi] : null, line: null });
      const C2 = F.canvas(cv), cw = cv.parentNode.clientWidth, ch = 132; C2.size(cw, ch); chart(C2.clear(), cw, ch, Q);
    }
    function chart(g, w, h, Q) {
      const col = K.colors(), U1 = u(), pts = Q.pts, D1 = Math.max(1, Q.total), alts = pts.filter(p => p.alt != null), rd = F.q('.tr-read');
      const top = Math.max(0.5, ...pts.map(p => p.v)), half = (h - 18) / 2, X = d => 4 + d / D1 * (w - 8), al = shown.al || (shown.al = along(pts));
      g.font = '600 10px ' + col.font; g.fillStyle = col.muted; g.textBaseline = 'top';
      // speed above
      g.strokeStyle = K.alpha(col.text, 0.08); g.lineWidth = 1; g.beginPath(); g.moveTo(0, half); g.lineTo(w, half); g.moveTo(0, h - 16); g.lineTo(w, h - 16); g.stroke();
      if (!shown.rec.imp || shown.rec.imp === 2) {
        g.strokeStyle = col.accent; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => { const x = X(al[i]), y = half - 4 - p.v / top * (half - 16); if (!i || p.k === PAUSE) g.moveTo(x, y); else g.lineTo(x, y); }); g.stroke();
        g.fillText('Speed · up to ' + U1.speed(top).toFixed(1) + ' ' + U1.su, 4, 2);
      }
      // height below, as a quiet area
      if (alts.length > 1) {
        let lo = Infinity, hi2 = -Infinity; alts.forEach(p => { lo = Math.min(lo, p.alt); hi2 = Math.max(hi2, p.alt); }); const sp = Math.max(10, hi2 - lo), Y = a => h - 18 - (a - lo) / sp * (half - 18);
        g.fillStyle = K.alpha(col.text, col.dark ? 0.16 : 0.1); const ai = []; pts.forEach((p, i) => { if (p.alt != null) ai.push(i); });
        g.beginPath(); g.moveTo(X(al[ai[0]]), h - 16); ai.forEach(i => g.lineTo(X(al[i]), Y(pts[i].alt))); g.lineTo(X(al[ai[ai.length - 1]]), h - 16); g.closePath(); g.fill();
        g.fillStyle = col.muted; g.fillText('Height · ' + U1.height(lo) + '–' + U1.height(hi2) + ' ' + U1.hu, 4, half + 3);
      } else { g.fillStyle = col.faint; g.fillText('No height in this track', 4, half + 3); }
      g.fillStyle = col.muted; g.textAlign = 'right'; g.fillText(U1.short(D1), w - 4, h - 13); g.textAlign = 'left'; g.fillText('0', 4, h - 13);
      if (hi >= 0 && pts[hi]) {
        const p = pts[hi], x = X(al[hi]); g.strokeStyle = col.text; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - 16); g.stroke();
        rd.textContent = U1.short(al[hi]) + ' · ' + hms((p.t - pts[0].t) / 1000) + ' · ' + U1.speed(p.v).toFixed(1) + ' ' + U1.su + (p.alt != null ? ' · ' + U1.height(p.alt) + ' ' + U1.hu : '');
      } else rd.textContent = '';
    }
    function atChart(x) { const al = shown.al || (shown.al = along(shown.P.pts)), w = F.q('.tr-chart canvas').clientWidth, d = K.clamp((x - 4) / (w - 8), 0, 1) * shown.P.total; let best = 0; al.forEach((v, i) => { if (Math.abs(v - d) < Math.abs(al[best] - d)) best = i; }); return best; }
    function atMap(x, y) { if (!dmap) return -1; let best = -1, bd = 30 * 30; shown.P.pts.forEach((p, i) => { const e = (dmap.X(p.x) - x) ** 2 + (dmap.Y(p.y) - y) ** 2; if (e < bd) { bd = e; best = i; } }); return best; }
    function rename() {
      const id = shown.id, x = D.state.list.find(t => t.id === id); if (!x) return;
      const sh = F.sheet({ title: 'Rename', html: `<input class="ck-in" maxlength="80" aria-label="Name" value="${K.esc(x.name)}">`, buttons: [{ label: 'Cancel' }, { label: 'Save', go: true, run() {
        const v = sh.q('input').value.trim().slice(0, 80); if (!v) { sh.q('input').focus(); return false; }
        const x = D.state.list.find(t => t.id === id); if (!x) return;             // the list may have come anew from another tab
        x.name = v; x.u = Date.now(); if (shown.rec && shown.id === id) { shown.rec.name = v; idb().set(TRK(x.id), shown.rec); } D.save(); show('detail', x.id);
      } }] });
      const i = sh.q('input'); i.focus(); i.select();
    }
    function remove(x) {
      const r = shown.rec; drop(x.id); show('list');
      F.snack('Track deleted', 'Undo', () => { if (r) keep(r, replay(r)).then(() => show('list')); else { x.u = Date.now(); delete D.state.gone[x.id]; D.state.list.push(x); D.state.list = cleanIndex(D.state).list; D.save(); show('list'); } });
    }
    function importGPX() {
      K.pick({ accept: '.gpx,application/gpx+xml,application/xml,text/xml' }).then(fs => fs[0] && fs[0].text()).then(text => {
        if (text == null) return;
        const g = fromGPX(text);
        if (!g) { F.flash('No track found in that file'); return; }
        const r = fromImport(g, Date.now()); if (!r.name) r.name = 'Imported track';
        const Q = replay(r); if (Q.pts.length < 2) { F.flash('No track found in that file'); return; }
        keep(r, Q).then(() => { show('detail', r.id); F.flash('Imported'); });
      }, () => F.flash('That file couldn’t be read'));
    }

    // ---- layout, keys
    function layout(w, h) {
      F.root.style.setProperty('--big', Math.round(K.clamp(Math.min(h * 0.16, w * (F.root.classList.contains('ck-wide') ? 0.11 : 0.3)), 44, 136)) + 'px');
      draw();
    }
    function keys(k) {
      if (view === 'detail' && shown && shown.P && (k === 'ArrowLeft' || k === 'ArrowRight')) { const n = shown.P.pts.length; hi = K.clamp((hi < 0 ? 0 : hi) + (k === 'ArrowRight' ? 1 : -1) * Math.max(1, Math.round(n / 60)), 0, n - 1); drawDetail(); return true; }
      if (k === 't') { show(view === 'list' ? 'live' : 'list'); return true; }
      if (view !== 'live') return false;
      if (k === ' ' || k === 'Enter') { main(); return true; }
      if (k === 'l') { mark(); return true; }
      return false;
    }
    F.acts({ main, mark, finish, locate: () => watch() });
    F.on(F.q('.tr-modes'), 'click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; P.set('mode', b.dataset.mode); if (rec) { rec.mode = b.dataset.mode; proc = replay(rec); store(true); } look = Proc(P.mode); if (last) look.add(last); refresh(); });
    F.onTheme(draw);
    F.peek = () => ({ view, rec, proc: proc && { total: proc.total, moving: proc.moving, climb: proc.climb, n: proc.pts.length, v: proc.v }, look: { v: look.v, n: look.pts.length }, last, perm, follow: follow && follow.id, list: D.state.list, shown: shown && shown.id, hi });

    // ---- where it was left: a recording goes on, the line to follow comes back
    if (P.follow) setFollow(P.follow);
    stats(); ask();
    Promise.resolve(idb().get(REC)).then(raw => {
      const r = cleanRec(raw);
      if (r && r.fixes.length + (r.run ? 1 : 0) > 0 && !rec) {
        rec = r; proc = replay(r); rec.act = +raw.act || 0; rec.on = +raw.on || Date.now(); rec.run = raw.run ? 1 : 0;
        if (rec.run && Date.now() - (+raw.saved || rec.on) > STALE) { rec.act += Math.max(0, (+raw.saved || rec.on) - rec.on); rec.run = 0; F.flash('Recording kept, paused'); }
        if (rec.run) { nextK = 0; F.awake(true); watch(); }
        refresh();
      }
    }, () => {}).then(() => {
      if (!watching && P.asked && navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(s => { if (s.state === 'granted' && F.open && !watching) watch(); }, () => {});
    });
  }

  Cade.registerWidget({
    name: 'Trail',
    description: 'Speed in large digits, distance, pace and climb, a track that you can keep, follow and save as GPX',
    icon: '🥾',
    tags: 'gps,speed,distance,walk,run,hike,bike,track,gpx,speedometer,pace,odometer,route,ride,drive,altitude,climb,map,location',
    open
  });
})();
