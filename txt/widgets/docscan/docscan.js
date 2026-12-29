/* Document Scanner — paper in, a straight, clean PDF out.
 * A photo of a page: the corners are found by themselves (and moved with a finger when they are not right),
 * the page is straightened, cleaned and turned into a PDF or JPGs. Pages and documents stay on this device.
 * The same file is the worker that does the heavy work. Rules without a page: node txt/widgets/docscan/docscan.test.js
 */
(function () {
  'use strict';
  const WORKER = typeof window === 'undefined' && typeof self !== 'undefined' && typeof importScripts === 'function';

  // =========================================================================
  // Finding the page: a small gray picture, edges, straight lines, the best four-sided shape
  // =========================================================================
  // gray, at most `max` px on the long side (the box average of the pixels it covers)
  function small(rgba, w, h, max) {
    const k = Math.max(1, Math.max(w, h) / (max || 360)), sw = Math.max(1, Math.round(w / k)), sh = Math.max(1, Math.round(h / k));
    const g = new Float32Array(sw * sh), n = new Float32Array(sw * sh);
    for (let y = 0; y < h; y++) {
      const sy = Math.min(sh - 1, (y / k) | 0), row = y * w;
      for (let x = 0; x < w; x++) { const i = (row + x) * 4, j = sy * sw + Math.min(sw - 1, (x / k) | 0); g[j] += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; n[j]++; }
    }
    for (let i = 0; i < g.length; i++) g[i] /= n[i] || 1;
    return { g, w: sw, h: sh, k: w / sw };
  }
  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += src[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { tmp[o + x] = s / (2 * r + 1); s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { out[y * w + x] = s / (2 * r + 1); s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
    return out;
  }
  // the brightest (or darkest) within r, rows then columns
  function spread(src, w, h, r, most) {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), f = most ? Math.max : Math.min;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = src[y * w + x]; for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < w) m = f(m, src[y * w + xx]); } tmp[y * w + x] = m; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = tmp[y * w + x]; for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < h) m = f(m, tmp[yy * w + x]); } out[y * w + x] = m; }
    return out;
  }
  // Sobel on the picture with the writing taken out (thin dark strokes closed over) and blurred:
  // strength and direction of every edge. The paper's own edges stay where they are.
  function edges(g, w, h) {
    const r = Math.max(2, Math.round(Math.max(w, h) / 120)), c = spread(spread(g, w, h, r, true), w, h, r, false);
    const b = boxBlur(boxBlur(c, w, h, 1), w, h, 1), gx = new Float32Array(w * h), gy = new Float32Array(w * h), m = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, a = b[i - w - 1], c = b[i - w + 1], d = b[i - 1], f = b[i + 1], p = b[i + w - 1], q = b[i + w + 1];
      const X = c + 2 * f + q - a - 2 * d - p, Y = p + 2 * b[i + w] + q - a - 2 * b[i - w] - c;
      gx[i] = X; gy[i] = Y; m[i] = Math.hypot(X, Y);
    }
    return { b, gx, gy, m };
  }
  const line = (t, r) => ({ t, r, c: Math.cos(t), s: Math.sin(t) });     // x cos t + y sin t = r
  function cross(a, b) { const d = a.c * b.s - a.s * b.c; if (Math.abs(d) < 1e-6) return null; return [(a.r * b.s - b.r * a.s) / d, (a.c * b.r - b.c * a.r) / d]; }

  // the lines the picture's edges lie on, strongest first
  function lines(E, w, h, most) {
    const { gx, gy, m } = E, NT = 180, D = Math.ceil(Math.hypot(w, h)), NR = 2 * D + 1, acc = new Float32Array(NT * NR);
    const COS = new Float32Array(NT), SIN = new Float32Array(NT);
    for (let t = 0; t < NT; t++) { COS[t] = Math.cos(t * Math.PI / NT); SIN[t] = Math.sin(t * Math.PI / NT); }
    // an edge is the top of the ridge across it, and strong against the picture's own edges
    let mx = 0; for (let i = 0; i < m.length; i++) if (m[i] > mx) mx = m[i];
    const floor = Math.max(24, mx * 0.12);
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x, v = m[i]; if (v < floor) continue;
      const ux = gx[i] / v, uy = gy[i] / v, ox = Math.round(ux), oy = Math.round(uy);
      if (m[i + oy * w + ox] > v || m[i - oy * w - ox] >= v) continue;
      let t0 = Math.atan2(uy, ux); if (t0 < 0) t0 += Math.PI;
      const tc = Math.round(t0 / Math.PI * NT), wgt = Math.min(1, v / (mx * 0.5));
      for (let d = -6; d <= 6; d++) { const t = (tc + d + NT) % NT, r = Math.round(x * COS[t] + y * SIN[t]) + D; acc[t * NR + r] += wgt; }
    }
    const peaks = [], minV = Math.min(w, h) * 0.12;
    for (let t = 0; t < NT; t++) for (let r = 2; r < NR - 2; r++) {
      const v = acc[t * NR + r]; if (v < minV) continue;
      let top = true;
      for (let dt = -3; dt <= 3 && top; dt++) for (let dr = -3; dr <= 3; dr++) {
        if (!dt && !dr) continue; let tt = t + dt, rr = r + dr;
        if (tt < 0) { tt += NT; rr = NR - 1 - rr; } else if (tt >= NT) { tt -= NT; rr = NR - 1 - rr; }
        if (rr < 0 || rr >= NR) continue; const u = acc[tt * NR + rr]; if (u > v || (u === v && (dt < 0 || (!dt && dr < 0)))) { top = false; break; }
      }
      if (top) peaks.push({ v, t, r: r - D });
    }
    peaks.sort((a, b) => b.v - a.v);
    return peaks.slice(0, most || 24).map(p => Object.assign(line(p.t * Math.PI / NT, p.r), { v: p.v }));
  }

  // how well a straight side has an edge under it, with the paper on its inner side: 0 … 1
  function sideSupport(E, w, h, a, b, inner, flip) {
    const { gx, gy, m } = E, n = Math.max(12, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
    if ((inner[0] - a[0]) * nx + (inner[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; }   // n points inward
    let hit = 0, seen = 0;
    for (let k = 1; k < n; k++) {
      const x0 = a[0] + (b[0] - a[0]) * k / n, y0 = a[1] + (b[1] - a[1]) * k / n;
      if (x0 < 2 || y0 < 2 || x0 > w - 3 || y0 > h - 3) continue;
      seen++; let best = 0;
      for (let d = -2; d <= 2; d++) {
        const x = Math.round(x0 + nx * d), y = Math.round(y0 + ny * d), i = y * w + x, v = m[i]; if (v < 12) continue;
        const along = (gx[i] * nx + gy[i] * ny) / v * (flip ? -1 : 1);   // brighter inside: the gradient points inward
        if (along > best) best = along * Math.min(1, v / 40);
      }
      if (best > 0.85) hit++; else if (best > 0.6) hit += 0.5;
    }
    return seen < n * 0.3 ? 0 : hit / Math.max(seen, n * 0.6);
  }
  const area = q => Math.abs(q.reduce((s, p, i) => { const r = q[(i + 1) % 4]; return s + p[0] * r[1] - r[0] * p[1]; }, 0)) / 2;
  function convex(q) {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (!z) return false; if (sign && Math.sign(z) !== sign) return false; sign = Math.sign(z);
    }
    return true;
  }
  function angleOk(q) {
    for (let i = 0; i < 4; i++) {
      const a = q[(i + 3) % 4], b = q[i], c = q[(i + 1) % 4], ux = a[0] - b[0], uy = a[1] - b[1], vx = c[0] - b[0], vy = c[1] - b[1];
      const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)); if (Math.abs(cos) > 0.62) return false;   // 52° … 128°
    }
    return true;
  }
  // top-left, top-right, bottom-right, bottom-left
  function order4(q) {
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    const s = q.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));   // clockwise from the left
    let k = 0, best = Infinity; s.forEach((p, i) => { const v = p[0] + p[1]; if (v < best) { best = v; k = i; } });
    return [0, 1, 2, 3].map(i => s[(k + i) % 4]);
  }
  // mean brightness inside the shape, and in a band just outside it
  function contrast(b, w, h, q) {
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    let si = 0, ni = 0, so = 0, no = 0;
    for (const f of [0.55, 0.75]) for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) {
      const a = q[i], c = q[(i + 1) % 4], px = a[0] + (c[0] - a[0]) * k / 8, py = a[1] + (c[1] - a[1]) * k / 8, x = Math.round(cx + (px - cx) * f), y = Math.round(cy + (py - cy) * f);
      if (x >= 0 && y >= 0 && x < w && y < h) { si += b[y * w + x]; ni++; }
    }
    for (let i = 0; i < 4; i++) for (let k = 0; k < 10; k++) {
      const a = q[i], c = q[(i + 1) % 4], px = a[0] + (c[0] - a[0]) * (k + 0.5) / 10, py = a[1] + (c[1] - a[1]) * (k + 0.5) / 10;
      const dx = px - cx, dy = py - cy, L = Math.hypot(dx, dy) || 1, x = Math.round(px + dx / L * 6), y = Math.round(py + dy / L * 6);
      if (x >= 0 && y >= 0 && x < w && y < h) { so += b[y * w + x]; no++; }
    }
    return { inside: ni ? si / ni : 0, outside: no ? so / no : null };
  }

  // The page in a picture: four corners (top-left first, clockwise) in the picture's pixels, and how sure.
  // When nothing four-sided stands out, nearly the whole picture.
  function findPage(rgba, w, h, o) {
    o = o || {};
    const S = small(rgba, w, h, o.size || 360), E = edges(S.g, S.w, S.h), L = lines(E, S.w, S.h, 28), W = S.w, H = S.h;
    const hor = L.filter(l => Math.abs(l.t - Math.PI / 2) < Math.PI / 4).slice(0, 12), ver = L.filter(l => Math.abs(l.t - Math.PI / 2) >= Math.PI / 4).slice(0, 12);
    const whole = W * H, slack = Math.max(W, H) * 0.04;
    let best = null;
    for (let i = 0; i < hor.length; i++) for (let j = i + 1; j < hor.length; j++) for (let p = 0; p < ver.length; p++) for (let r = p + 1; r < ver.length; r++) {
      const cs = [cross(hor[i], ver[p]), cross(hor[i], ver[r]), cross(hor[j], ver[r]), cross(hor[j], ver[p])];
      if (cs.some(c => !c || c[0] < -slack || c[1] < -slack || c[0] > W + slack || c[1] > H + slack)) continue;
      const q = order4(cs), A = area(q);
      if (A < whole * 0.1 || !convex(q) || !angleOk(q)) continue;
      const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4, ctr = contrast(E.b, W, H, q), flip = ctr.outside != null && ctr.inside < ctr.outside;
      let sup = 0, low = 1;
      for (let k = 0; k < 4; k++) { const s = sideSupport(E, W, H, q[k], q[(k + 1) % 4], [cx, cy], flip); sup += s / 4; low = Math.min(low, s); }
      if (low < 0.3) continue;
      const lift = ctr.outside == null ? 0.1 : Math.min(1, Math.abs(ctr.inside - ctr.outside) / 60);
      const score = sup * 0.6 + low * 0.25 + lift * 0.2 + Math.sqrt(A / whole) * 0.25;
      if (!best || score > best.score) best = { q, score, sup, low, flip };
    }
    if (!best || best.score < 0.55) {
      const m = 0.03;
      return { corners: [[w * m, h * m], [w * (1 - m), h * m], [w * (1 - m), h * (1 - m)], [w * m, h * (1 - m)]], found: false, score: best ? best.score : 0 };
    }
    const k = S.k, cl = (v, a) => Math.max(0, Math.min(a, v));
    return { corners: sharpen(rgba, w, h, best.q.map(p => [(p[0] + 0.5) * k, (p[1] + 0.5) * k]), k, best.flip).map(p => [cl(p[0], w), cl(p[1], h)]), found: true, score: best.score };
  }
  // In the small picture the corners are right to within two of its pixels, and so much of the table would
  // show as a dark rim. Each side goes exactly onto the paper's edge in the full picture, a hair inside it.
  const middle = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  function sharpen(rgba, w, h, q, k, flip) {
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4, R = Math.ceil(3.5 * k), W = Math.max(2, Math.round(k * 0.5)), N = 48;
    const at = (x, y) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return NaN; const i = (y * w + x) * 4; return 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; };
    const sides = q.map((a, i) => {
      const b = q[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, f = (cx - a[0]) * -ty + (cy - a[1]) * tx < 0 ? -1 : 1, nx = -ty * f, ny = tx * f;   // n points inward
      const hits = [];
      for (let m = 0; m < N; m++) {
        const s = L * (m + 0.5) / N, sum = [0];                               // the brightness across the edge, from outside to inside, summed up
        for (let d = -R - W; d < R + W; d++) { let v = 0; for (let e = -2; e <= 2; e++) v += at(a[0] + tx * (s + e * k * 0.3) + nx * (d + 0.5), a[1] + ty * (s + e * k * 0.3) + ny * (d + 0.5)); sum.push(sum[sum.length - 1] + v / 5); }
        let top = 10, d = null;
        for (let j = W; j < sum.length - W; j++) { const step = (sum[j + W] - 2 * sum[j] + sum[j - W]) / W * (flip ? -1 : 1); if (step > top) { top = step; d = j - R - W; } }
        if (d !== null) hits.push([s, d]);
      }
      // the straight line most of them lie on (the middle of all the slopes doesn't mind the few that are elsewhere)
      const slopes = []; for (let x = 0; x < hits.length; x++) for (let y = x + 6; y < hits.length; y++) slopes.push((hits[y][1] - hits[x][1]) / (hits[y][0] - hits[x][0]));
      let m = 0, c = 0;
      if (slopes.length) { m = middle(slopes); c = middle(hits.map(p => p[1] - m * p[0])); }
      const out = hits.map(p => p[1] - m * p[0] - c).filter(d => Math.abs(d) < k), good = out.length > N * 0.45;
      if (!good) m = c = 0; else c += 1 + Math.max(0, out.sort((x, y) => x - y)[out.length * 0.9 | 0]);
      const p0 = [a[0] + nx * c, a[1] + ny * c], p1 = [b[0] + nx * (c + m * L), b[1] + ny * (c + m * L)], t = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) + Math.PI / 2;
      return line(t, p0[0] * Math.cos(t) + p0[1] * Math.sin(t));
    });
    const r = q.map((p, i) => cross(sides[(i + 3) % 4], sides[i]));
    return r.every((p, i) => p && Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) < 8 * k) ? r : q;
  }

  // =========================================================================
  // Straightening: the four corners onto a rectangle
  // =========================================================================
  // the projective map from the unit square to a quadrilateral (Heckbert): (u, v) → (x, y)
  function squareToQuad(q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    let g = 0, hh = 0;
    if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { const d = dx1 * dy2 - dx2 * dy1; g = (sx * dy2 - dx2 * sy) / d; hh = (dx1 * sy - sx * dy1) / d; }
    return [x1 - x0 + g * x1, x3 - x0 + hh * x3, x0, y1 - y0 + g * y1, y3 - y0 + hh * y3, y0, g, hh];
  }
  const mapUV = (M, u, v) => { const z = M[6] * u + M[7] * v + 1; return [(M[0] * u + M[1] * v + M[2]) / z, (M[3] * u + M[4] * v + M[5]) / z]; };
  const SHEETS = { a4: 297 / 210, letter: 11 / 8.5, legal: 14 / 8.5 };
  // the size of the straight page: from the sides, at most `max` px, and snapped to A4 or Letter when it is nearly that
  function outSize(q, max) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let W = (d(q[0], q[1]) + d(q[3], q[2])) / 2, H = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
    const long = Math.max(W, H), short = Math.min(W, H), ratio = long / short;
    for (const k in SHEETS) if (Math.abs(ratio / SHEETS[k] - 1) < 0.045) { if (W > H) H = W / SHEETS[k]; else H = W * SHEETS[k]; break; }
    const s = Math.min(1.25, (max || 2200) / Math.max(W, H));
    return { w: Math.max(8, Math.round(W * s)), h: Math.max(8, Math.round(H * s)) };
  }
  // the page straightened, rows y0 … y1 of out (so it can be done a bit at a time)
  function warpRows(src, sw, sh, M, out, ow, oh, y0, y1) {
    const o = out.data || out;
    for (let y = y0; y < y1; y++) {
      const v = (y + 0.5) / oh;
      for (let x = 0; x < ow; x++) {
        const u = (x + 0.5) / ow, z = M[6] * u + M[7] * v + 1;
        let fx = (M[0] * u + M[1] * v + M[2]) / z - 0.5, fy = (M[3] * u + M[4] * v + M[5]) / z - 0.5;
        fx = fx < 0 ? 0 : fx > sw - 1.001 ? sw - 1.001 : fx; fy = fy < 0 ? 0 : fy > sh - 1.001 ? sh - 1.001 : fy;
        const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, i = (iy * sw + ix) * 4, j = i + sw * 4, k = (y * ow + x) * 4;
        for (let c = 0; c < 3; c++) {
          const t = src[i + c] + (src[i + 4 + c] - src[i + c]) * ax, b = src[j + c] + (src[j + 4 + c] - src[j + c]) * ax;
          o[k + c] = t + (b - t) * ay;
        }
        o[k + 3] = 255;
      }
    }
  }

  // =========================================================================
  // Cleaning: the paper made white, the ink kept
  // =========================================================================
  const LOOKS = { color: 'Color', gray: 'Gray', bw: 'Black & white', original: 'Original' };
  // how bright the paper itself is everywhere (the light falling on it), from blocks of the page with the ink taken out
  function paperLight(px, w, h) {
    const B = Math.max(8, Math.round(Math.max(w, h) / 48)), bw = Math.ceil(w / B), bh = Math.ceil(h / B), grid = new Float32Array(bw * bh), tops = [];
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      // the brightest of a few small averages in the block: paper, not ink, and not one bright speck
      let top = 0, tc = null;
      for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
        let s = 0, n = 0, r = 0, g = 0, b = 0; const x0 = bx * B + (sx * B / 3 | 0), y0 = by * B + (sy * B / 3 | 0), x1 = Math.min(w, x0 + Math.max(1, B / 3 | 0)), y1 = Math.min(h, y0 + Math.max(1, B / 3 | 0));
        for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * w + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; n++; }
        if (n && s / n > top) { top = s / n; tc = [r / n, g / n, b / n]; }
      }
      grid[by * bw + bx] = top; tops.push([top, tc]);
    }
    // ink in big letters or pictures: a block much darker than its neighbors takes theirs
    const dil = new Float32Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < bh && xx < bw && grid[yy * bw + xx] > m) m = grid[yy * bw + xx]; } dil[y * bw + x] = m; }
    // the paper's own tint (from the brighter half of the blocks): taken out, so the paper comes out white
    const lit = tops.filter(t => t[1]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(1, tops.length >> 1)), avg = [0, 1, 2].map(c => lit.reduce((s, t) => s + t[1][c], 0) / lit.length);
    const L = 0.299 * avg[0] + 0.587 * avg[1] + 0.114 * avg[2], wb = avg.map(v => Math.max(0.7, Math.min(1.4, v > 1 ? L / v : 1)));
    return { grid: boxBlur(boxBlur(dil, bw, bh, 1), bw, bh, 1), B, bw, bh, wb };
  }
  // one look on rows y0 … y1 of an RGBA page, in place
  function lookRows(px, w, h, look, P, y0, y1) {
    if (look === 'original') return;
    const { grid, B, bw, bh } = P, wb = look === 'color' && P.wb ? P.wb : [1, 1, 1];
    for (let y = y0; y < y1; y++) {
      const gy = Math.max(0, Math.min(bh - 1.001, (y + 0.5) / B - 0.5)), iy = gy | 0, ay = gy - iy, iy2 = Math.min(bh - 1, iy + 1);
      for (let x = 0; x < w; x++) {
        const gx = Math.max(0, Math.min(bw - 1.001, (x + 0.5) / B - 0.5)), ix = gx | 0, ax = gx - ix, ix2 = Math.min(bw - 1, ix + 1);
        const top = grid[iy * bw + ix] + (grid[iy * bw + ix2] - grid[iy * bw + ix]) * ax, bot = grid[iy2 * bw + ix] + (grid[iy2 * bw + ix2] - grid[iy2 * bw + ix]) * ax;
        const light = Math.max(24, top + (bot - top) * ay), i = (y * w + x) * 4;
        const r = px[i] * wb[0] / light, g = px[i + 1] * wb[1] / light, b = px[i + 2] * wb[2] / light, lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (look === 'bw') {
          // dark against its own paper: ink; a soft step of a few levels keeps the letters' edges smooth
          const v = lum < 0.62 ? 0 : lum > 0.8 ? 255 : Math.round((lum - 0.62) / 0.18 * 255);
          px[i] = px[i + 1] = px[i + 2] = v;
        } else if (look === 'gray') {
          const v = curve(lum); px[i] = px[i + 1] = px[i + 2] = v;
        } else {
          // the paper white, the ink a little deeper, colors kept (and a touch stronger)
          const L = curve(lum) / 255, k = lum > 0.02 ? L / lum : 0;
          px[i] = clamp8((lum + (r - lum) * 1.15) * k * 255); px[i + 1] = clamp8((lum + (g - lum) * 1.15) * k * 255); px[i + 2] = clamp8((lum + (b - lum) * 1.15) * k * 255);
        }
      }
    }
  }
  const clamp8 = v => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  // paper (≥ 0.88 of its light) → white; ink deepened
  const curve = v => clamp8(v >= 0.88 ? 255 : Math.pow(v / 0.88, 1.6) * 255);
  // a quarter turn (or more) of an RGBA page
  function turn(px, w, h, quarters) {
    const q = ((quarters % 4) + 4) % 4; if (!q) return { data: px, w, h };
    const W = q % 2 ? h : w, H = q % 2 ? w : h, out = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = q === 1 ? h - 1 - y : q === 2 ? w - 1 - x : y, Y = q === 1 ? x : q === 2 ? h - 1 - y : w - 1 - x, i = (y * w + x) * 4, j = (Y * W + X) * 4;
      out[j] = px[i]; out[j + 1] = px[i + 1]; out[j + 2] = px[i + 2]; out[j + 3] = 255;
    }
    return { data: out, w: W, h: H };
  }
  // all of it at once: picture + corners + look + turn → a straight page
  function render(src, sw, sh, corners, o) {
    o = o || {};
    const sz = outSize(corners, o.max || 2200), M = squareToQuad(corners), out = new Uint8ClampedArray(sz.w * sz.h * 4), step = 64;
    for (let y = 0; y < sz.h; y += step) { warpRows(src, sw, sh, M, out, sz.w, sz.h, y, Math.min(sz.h, y + step)); if (o.progress) o.progress(0.7 * y / sz.h); }
    const look = o.look || 'color';
    if (look !== 'original') { const P = paperLight(out, sz.w, sz.h); for (let y = 0; y < sz.h; y += step) { lookRows(out, sz.w, sz.h, look, P, y, Math.min(sz.h, y + step)); if (o.progress) o.progress(0.7 + 0.3 * y / sz.h); } }
    return turn(out, sz.w, sz.h, o.turn || 0);
  }

  // =========================================================================
  // The PDF, written by hand: one JPEG per page
  // =========================================================================
  const PAGE = { a4: [595.28, 841.89], letter: [612, 792] };
  // the size of a JPEG, from its start-of-frame marker
  function jpegSize(b) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    for (let i = 2; i < b.length - 9;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1]; if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = (b[i + 2] << 8) | b[i + 3];
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], gray: b[i + 9] === 1 };
      i += 2 + len;
    }
    return null;
  }
  // a text for the PDF's own fields: plain when it can be, else UTF-16 in hex
  function pdfText(s) {
    s = String(s || '');
    if (/^[\x20-\x7e]*$/.test(s)) return '(' + s.replace(/[\\()]/g, '\\$&') + ')';
    let h = '<FEFF'; for (const ch of s) { const c = ch.codePointAt(0); const u = c > 0xffff ? [0xd800 + ((c - 0x10000) >> 10), 0xdc00 + ((c - 0x10000) & 0x3ff)] : [c]; u.forEach(x => { h += x.toString(16).padStart(4, '0').toUpperCase(); }); }
    return h + '>';
  }
  const pad2 = n => String(n).padStart(2, '0');
  // pages: [{ jpeg: Uint8Array }]; size: 'a4' | 'letter' | 'fit' (the page is the picture, at 200 dpi)
  function pdf(pages, o) {
    o = o || {};
    const enc = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
    const parts = [], offs = []; let len = 0;
    const put = x => { const b = typeof x === 'string' ? enc(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; put(n + ' 0 obj\n'); (Array.isArray(body) ? body : [body]).forEach(put); put('\nendobj\n'); };
    const n = pages.length, N = 4 + 3 * n, d = o.date || new Date();
    const stamp = 'D:' + d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
    put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + pages.map((p, i) => (4 + 3 * i) + ' 0 R').join(' ') + '] >>');
    obj(3, '<< /Title ' + pdfText(o.title || 'Scan') + ' /Producer (Cade.txt Document Scanner) /CreationDate (' + stamp + ') >>');
    pages.forEach((p, i) => {
      const s = jpegSize(p.jpeg); if (!s) throw new Error('page ' + (i + 1) + ' is not a JPEG');
      const land = s.w > s.h, size = o.size === 'fit' || !PAGE[o.size || 'a4'] ? [s.w * 72 / 200, s.h * 72 / 200] : land ? [PAGE[o.size || 'a4'][1], PAGE[o.size || 'a4'][0]] : PAGE[o.size || 'a4'];
      const k = Math.min(size[0] / s.w, size[1] / s.h), dw = s.w * k, dh = s.h * k, x = (size[0] - dw) / 2, y = (size[1] - dh) / 2, f = v => (Math.round(v * 100) / 100).toString();
      const pg = 4 + 3 * i, cs = 'q ' + f(dw) + ' 0 0 ' + f(dh) + ' ' + f(x) + ' ' + f(y) + ' cm /Im' + i + ' Do Q';
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(size[0]) + ' ' + f(size[1]) + '] /Resources << /XObject << /Im' + i + ' ' + (pg + 2) + ' 0 R >> /ProcSet [/PDF /ImageC /ImageB] >> /Contents ' + (pg + 1) + ' 0 R >>');
      obj(pg + 1, ['<< /Length ' + cs.length + ' >>\nstream\n', cs, '\nendstream']);
      obj(pg + 2, ['<< /Type /XObject /Subtype /Image /Width ' + s.w + ' /Height ' + s.h + ' /ColorSpace /' + (s.gray ? 'DeviceGray' : 'DeviceRGB') + ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n', p.jpeg, '\nendstream']);
    });
    const xref = len;
    let t = 'xref\n0 ' + N + '\n0000000000 65535 f \n';
    for (let i = 1; i < N; i++) t += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    put(t + 'trailer\n<< /Size ' + N + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    const out = new Uint8Array(len); let at = 0; parts.forEach(b => { out.set(b, at); at += b.length; });
    return out;
  }

  // =========================================================================
  // Documents: names, what is kept
  // =========================================================================
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // "Scan Dec 29", or "Scan Dec 29 (2)" when that one is taken
  function nameFor(d, taken) {
    const base = 'Scan ' + MONTHS[d.getMonth()] + ' ' + d.getDate(), have = new Set((taken || []).map(s => String(s).toLowerCase()));
    if (!have.has(base.toLowerCase())) return base;
    for (let i = 2; ; i++) if (!have.has((base + ' (' + i + ')').toLowerCase())) return base + ' (' + i + ')';
  }
  const fileName = s => (String(s || 'Scan').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Scan');
  const okCorners = c => Array.isArray(c) && c.length === 4 && c.every(p => Array.isArray(p) && p.length === 2 && p.every(v => typeof v === 'number' && isFinite(v)));
  // the list of documents (kept on this device): only what makes sense stays
  function cleanIndex(x) {
    const list = Array.isArray(x && x.docs) ? x.docs : [];
    const seen = new Set();
    return { docs: list.filter(d => d && typeof d.id === 'string' && d.id && !seen.has(d.id) && seen.add(d.id)).map(d => ({
      id: d.id.slice(0, 40), name: String(d.name || 'Scan').slice(0, 80), t: +d.t || 0, u: +d.u || +d.t || 0,
      pages: Array.isArray(d.pages) ? d.pages.filter(p => p && typeof p.id === 'string').slice(0, 200).map(p => ({
        id: p.id.slice(0, 40), sw: Math.max(1, p.sw | 0), sh: Math.max(1, p.sh | 0), corners: okCorners(p.corners) ? p.corners : null,
        look: LOOKS[p.look] ? p.look : 'color', turn: ((p.turn | 0) % 4 + 4) % 4, bytes: Math.max(0, +p.bytes || 0), w: p.w | 0, h: p.h | 0 })) : [],
      size: ['a4', 'letter', 'fit'].includes(d.size) ? d.size : '', thumb: typeof d.thumb === 'string' && d.thumb.startsWith('data:image/') && d.thumb.length < 60000 ? d.thumb : ''
    })).filter(d => d.pages.length).sort((a, b) => b.u - a.u) };
  }
  // the paper size people use where they are
  const regionSize = lang => (/^(en|es)-(US|CA|MX|PH|CL|CO|VE|GT|CR|PA|SV|DO|PR)\b/i.test(lang || '') || /^en-US/i.test(lang || '') ? 'letter' : 'a4');
  function bytesText(n) { return n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + ' MB'; }
  // a page moved from place a to place b
  function move(list, a, b) { const l = list.slice(); const [x] = l.splice(a, 1); l.splice(Math.max(0, Math.min(l.length, b)), 0, x); return l; }

  // what this window has (mine) and what is stored (theirs, perhaps written by another window): documents this
  // window never knew are taken over, ones it knew and dropped stay dropped, and of the rest the newer one wins
  function mergeIndex(mine, theirs, known) {
    const out = mine.map(d => { const t = theirs.find(x => x.id === d.id); return t && t.u > d.u ? t : d; });
    theirs.forEach(t => { if (!known.has(t.id) && !out.some(d => d.id === t.id)) out.push(t); });
    return out.sort((a, b) => b.u - a.u);
  }
  const Model = { mergeIndex, small, edges, lines, findPage, squareToQuad, mapUV, outSize, warpRows, paperLight, lookRows, turn, render, LOOKS, SHEETS, PAGE, jpegSize, pdfText, pdf, nameFor, fileName, cleanIndex, regionSize, bytesText, move, order4, area };

  // ---- as a worker: the heavy work off the page --------------------------------------------------
  if (WORKER) {
    self.onmessage = e => {
      const m = e.data || {};
      try {
        if (m.do === 'find') self.postMessage({ id: m.id, page: findPage(new Uint8ClampedArray(m.buf), m.w, m.h) });
        else if (m.do === 'render') {
          let last = 0; const r = render(new Uint8ClampedArray(m.buf), m.w, m.h, m.corners, { look: m.look, turn: m.turn, max: m.max, progress: p => { if (p - last > 0.1) { last = p; self.postMessage({ id: m.id, progress: p }); } } });
          self.postMessage({ id: m.id, out: r.data.buffer, w: r.w, h: r.h }, [r.data.buffer]);
        }
      } catch (er) { self.postMessage({ id: m.id, error: String(er && er.message || er) }); }
    };
    return;
  }
  if (typeof module === 'object' && module.exports) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined' || !window.CadeKit) return;
  const K = window.CadeKit, Cade = window.Cade;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('docscan.css');
  const ID = 'docscan', INDEX = 'cade-docscan-index', SRC = 'cade-docscan-src:', OUT = 'cade-docscan-out:', WORKER_URL = Cade.asset('docscan.js');
  const MAX = 2200, store = Cade.idbStore;
  const pause = () => new Promise(r => setTimeout(r, 0));
  const blobOf = v => (v && v.buf ? new Blob([v.buf], { type: v.type || 'image/jpeg' }) : null);
  const keep = async (key, blob) => { const buf = await blob.arrayBuffer(); if (await store.set(key, { type: blob.type, buf }) === false) throw new Error(NOT_KEPT); return buf.byteLength; };
  const NOT_KEPT = 'not kept on this device';
  // An <img>, not createImageBitmap(): what is drawn small is also decoded small on an iPhone, where the bitmap of a
  // 48-megapixel photo would be there twice at its full size (200 MB each).
  function decode(blob) {
    return new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('not a picture')); }; i.src = u; });
  }
  const sizeOf = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];
  function canvasFor(im, max) {
    const [w, h] = sizeOf(im), k = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return cv;
  }
  const free = cv => { cv.width = cv.height = 0; };     // Safari counts the canvases that are still there
  const jpegOf = (cv, q) => new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', q || 0.86));

  // ---- the heavy work: in a worker, or a bit at a time on the page when there is none ----
  let worker = null, noWorker = false, answered = false, ask = 0; const waiting = {};
  function work(msg, transfer, progress) {
    if (!worker && !noWorker) {
      try {
        worker = new Worker(WORKER_URL);
        worker.onmessage = e => { answered = true; const m = e.data || {}, w = waiting[m.id]; if (!w) return; if (m.progress != null) { if (w.progress) w.progress(m.progress); return; } delete waiting[m.id]; if (m.error) w.no(new Error(m.error)); else w.ok(m); };
        worker.onerror = () => { noWorker = true; try { worker.terminate(); } catch (e) {} worker = null; const list = Object.values(waiting); Object.keys(waiting).forEach(k => delete waiting[k]); list.forEach(w => local(w.msg, w.progress).then(w.ok, w.no)); };
      } catch (e) { noWorker = true; worker = null; }
    }
    if (!worker) return local(msg, progress);
    const id = ++ask;
    return new Promise((ok, no) => { waiting[id] = { ok, no, progress, msg }; msg.id = id; worker.postMessage(msg, answered ? transfer || [] : []); });   // copied until the worker is known to work: a failed one must leave the pixels to the page
  }
  async function local(m, progress) {
    const src = new Uint8ClampedArray(m.buf);
    if (m.do === 'find') { await pause(); return { page: findPage(src, m.w, m.h) }; }
    const sz = outSize(m.corners, m.max || MAX), M = squareToQuad(m.corners), out = new Uint8ClampedArray(sz.w * sz.h * 4);
    for (let y = 0, t = performance.now(); y < sz.h; y += 16) { warpRows(src, m.w, m.h, M, out, sz.w, sz.h, y, Math.min(sz.h, y + 16)); if (performance.now() - t > 10) { if (progress) progress(0.7 * y / sz.h); await pause(); t = performance.now(); } }
    if (m.look !== 'original') { const P = paperLight(out, sz.w, sz.h); for (let y = 0, t = performance.now(); y < sz.h; y += 16) { lookRows(out, sz.w, sz.h, m.look, P, y, Math.min(sz.h, y + 16)); if (performance.now() - t > 10) { if (progress) progress(0.7 + 0.3 * y / sz.h); await pause(); t = performance.now(); } } }
    const r = turn(out, sz.w, sz.h, m.turn || 0); return { out: r.data.buffer, w: r.w, h: r.h };
  }
  const pixels = im => { const cv = canvasFor(im, MAX); return { cv, d: cv.getContext('2d').getImageData(0, 0, cv.width, cv.height) }; };

  function open() {
    const F = K.panel({
      id: ID, title: '📄 Document Scanner', size: [440, 700], cls: 'ds',
      more: () => menu(),
      help: `<p><b>Scan</b> opens the camera; <b>From photos</b> takes pictures you already have, several at once.</p>
        <p>The page's corners are found by themselves. When they are off, drag the round handles; a loupe shows the corner under your finger.</p>
        <p>Each page can be <b>Color</b>, <b>Gray</b>, <b>Black &amp; white</b> (sharpest for text) or the <b>Original</b> photo.</p>
        <p>Drag a page sideways in the list to move it. <b>Save PDF</b> makes one file of all pages; JPGs are behind ⋯.</p>
        <p>Scans stay on this device and are never uploaded.</p>
        <p><kbd>S</kbd> scan &nbsp; <kbd>O</kbd> from photos &nbsp; <kbd>R</kbd> rotate &nbsp; <kbd>1</kbd>–<kbd>4</kbd> looks &nbsp; <kbd>Esc</kbd> back</p>`,
      helpTitle: 'How it works',
      keys, back: () => goBack(),
      close: () => { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); if (worker) { worker.terminate(); worker = null; } }
    });
    if (!F) return;
    const P = K.prefs(ID, { open: '', page: '', look: 'color', size: Model.regionSize(navigator.language) });
    let idx = { docs: [] }, view = 'home', docId = '', pageId = '', busy = false, edit = null;
    const urls = new Map();
    const doc = () => idx.docs.find(d => d.id === docId), page = () => { const d = doc(); return d && d.pages.find(p => p.id === pageId); };
    // the list of documents: read with a second try (IndexedDB can drop out for a moment), saved one after the other,
    // merged with what another window may have written meanwhile
    const known = new Set(); let chain = Promise.resolve(), readOk = false;
    async function readIndex(tries) {
      for (let i = 0; i < tries; i++) {
        const x = await store.get(INDEX); if (x && Array.isArray(x.docs)) { readOk = true; return Model.cleanIndex(x); }
        // nothing at all, and no page files either: simply nothing scanned yet
        if (!i && !readOk && !(await store.keys()).some(k => k.startsWith(SRC) || k.startsWith(OUT))) return { docs: [] };   // (not counted as read: keys() may be a fallback)
        if (i < tries - 1) await new Promise(r => setTimeout(r, 300));
      }
      return null;
    }
    const saveIndex = () => (chain = chain.then(async () => {
      const there = await readIndex(readOk ? 1 : 3);
      if (there) idx.docs = Model.mergeIndex(idx.docs, there.docs, known);
      idx.docs.forEach(d => known.add(d.id));
      if (await store.set(INDEX, idx) === false) throw new Error(NOT_KEPT);
    }).catch(() => F.flash('Could not keep it on this device')));
    async function urlOf(p) {
      if (urls.has(p.id)) return urls.get(p.id);
      const b = blobOf(await store.get(OUT + p.id)); if (!b || !F.open) return ''; if (urls.has(p.id)) return urls.get(p.id);   // (closed, or asked twice meanwhile)
      const u = URL.createObjectURL(b); urls.set(p.id, u); return u;
    }
    const forget = id => { if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } };

    // ---- pages in: a picture → its corners → straight and clean ----
    async function addPictures(files, camera) {
      files = (files || []).filter(f => f && (!f.type || /^image\//.test(f.type)));
      if (!files.length) return;
      if (busy) return; busy = true;
      let d = doc(), fresh = false;
      if (!d || view === 'home') { d = { id: K.uid(), name: Model.nameFor(new Date(), idx.docs.map(x => x.name)), t: Date.now(), u: Date.now(), pages: [], size: '', thumb: '' }; fresh = true; }
      const added = [];
      try {
        for (let i = 0; i < files.length; i++) {
          working(files.length > 1 ? `Reading page ${i + 1} of ${files.length}` : 'Finding the page', i / files.length);
          let im; try { im = await decode(files[i]); } catch (e) { F.flash('That file is not a picture'); continue; }
          const { cv, d: px } = pixels(im);
          const src = await jpegOf(cv, 0.9), p = { id: K.uid(), sw: cv.width, sh: cv.height, corners: null, look: P.look, turn: 0, bytes: 0, w: 0, h: 0 };
          free(cv);
          const f = await work({ do: 'find', buf: px.data.buffer, w: px.width, h: px.height }, [px.data.buffer]);
          p.corners = f.page.corners; p.found = f.page.found;
          p.bytes = await keep(SRC + p.id, src);
          added.push(p);
        }
        if (!added.length) return;
        if (fresh) { idx.docs.unshift(d); known.add(d.id); docId = d.id; }
        const at = pageId && d.pages.some(p => p.id === pageId) && view === 'page' && edit === 'retake' ? d.pages.findIndex(p => p.id === pageId) : -1;
        if (at >= 0) { const old = d.pages[at]; d.pages.splice(at, 1, added[0]); dropFiles([old.id], 0); } else d.pages.push(...added);
        // one photo from the camera: its corners shown first; several: straight away (each can be fixed later)
        if (added.length === 1 && (camera || !added[0].found)) { pageId = added[0].id; await saveIndex(); done(); busy = false; crop(added[0], true); return; }
        const lost = added.filter(p => !p.found);
        for (let i = 0; i < added.length; i++) await renderPage(added[i], i / added.length, added.length > 1 ? `Straightening page ${i + 1} of ${added.length}` : 'Straightening', 1 / added.length);
        d.u = Date.now(); await saveIndex(); done(); pageId = added[added.length - 1].id;
        show('doc');
        if (lost.length) F.snack('No page edges in ' + (added.length > 1 ? K.plural(lost.length, 'photo') : 'the photo') + ': the whole picture is used', 'Adjust', () => { const p = lost[0]; if (!doc() || !doc().pages.includes(p)) return; pageId = p.id; crop(p); });
      } catch (e) { done(); F.flash(e && e.message === NOT_KEPT ? 'Could not keep it on this device' : 'Something went wrong with that picture'); console.warn(e); } finally { busy = false; edit = null; done(); }
    }
    // the page made from its picture with its corners, look and turn; kept on this device
    async function renderPage(p, base, label, share) {
      share = share || 1; working(label, base);
      const b = blobOf(await store.get(SRC + p.id)); if (!b) throw new Error('picture missing');
      const { cv: from, d: px } = pixels(await decode(b)); free(from);
      const r = await work({ do: 'render', buf: px.data.buffer, w: px.width, h: px.height, corners: p.corners, look: p.look, turn: p.turn, max: MAX }, [px.data.buffer], v => working(label, base + v * share));
      const cv = document.createElement('canvas'); cv.width = r.w; cv.height = r.h;
      cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.out), r.w, r.h), 0, 0);
      const out = await jpegOf(cv, p.look === 'bw' ? 0.82 : 0.86), srcBytes = (await store.get(SRC + p.id) || { buf: { byteLength: 0 } }).buf.byteLength;
      p.bytes = srcBytes + await keep(OUT + p.id, out); p.w = r.w; p.h = r.h; delete p.found; forget(p.id);
      const d = idx.docs.find(x => x.pages.includes(p)); if (d && d.pages[0] === p) d.thumb = thumbOf(cv);
      free(cv);
    }
    function thumbOf(cv) { const t = document.createElement('canvas'), k = 120 / Math.max(cv.width, cv.height); t.width = Math.round(cv.width * k); t.height = Math.round(cv.height * k); t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height); return t.toDataURL('image/jpeg', 0.7); }
    // a page's own files go a little later, so Undo can bring them back
    function dropFiles(ids, ms) { F.later(() => ids.forEach(id => { if (!idx.docs.some(d => d.pages.some(p => p.id === id))) { store.remove(SRC + id); store.remove(OUT + id); forget(id); } }), ms); }

    // ---- the progress line over everything while it works ----
    function working(label, v) {
      let w = F.q('.ds-work');
      if (!w) { w = K.el('div', { class: 'ds-work', role: 'status' }); w.innerHTML = '<div class="ds-work-in"><span class="ds-work-t"></span><div class="ds-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>'; F.root.append(w); }
      w.querySelector('.ds-work-t').textContent = label;
      const pct = Math.round(K.clamp(v, 0, 1) * 100); w.querySelector('.ds-bar').setAttribute('aria-valuenow', pct); w.querySelector('.ds-bar i').style.width = Math.max(4, pct) + '%';
    }
    const done = () => { const w = F.q('.ds-work'); if (w) w.remove(); };

    // ---- what is in the menu ----
    function menu() {
      const d = doc(), p = page();
      if (view === 'page' && p) return [
        { label: 'Retake', icon: 'camera', run: () => { edit = 'retake'; K.pick({ accept: 'image/*', camera: true }).then(f => addPictures(f, true)); } },
        { label: 'Move earlier', icon: 'prev', off: d.pages[0] === p, run: () => shift(p, -1) }, { label: 'Move later', icon: 'next', off: d.pages[d.pages.length - 1] === p, run: () => shift(p, 1) }, '-',
        { label: 'Save this page as JPG', icon: 'download', run: () => giveJpgs([p]) }, { label: 'Remove page', icon: 'trash', danger: true, run: () => removePage(p) }];
      if (view === 'doc' && d) return [
        { label: 'Rename', icon: 'edit', run: () => rename(d) }, { label: 'Save as JPGs', icon: 'image', run: () => giveJpgs(d.pages) },
        { label: 'Page size: ' + { a4: 'A4', letter: 'Letter', fit: 'Fit to the scan' }[d.size || P.size], icon: 'file', run: () => sizeSheet(d) }, '-',
        { label: 'Delete document', icon: 'trash', danger: true, run: () => removeDoc(d) }];
      return [{ label: 'Scan', icon: 'camera', run: scan }, { label: 'From photos', icon: 'image', run: fromPhotos }];
    }
    const scan = () => K.pick({ accept: 'image/*', camera: true }).then(f => addPictures(f, true));
    const fromPhotos = () => K.pick({ accept: 'image/*', many: true }).then(f => addPictures(f, false));

    function goBack() {
      if (F.q('.ds-work')) return true;
      if (view === 'crop') { cancelCrop(); return true; }
      if (view === 'page') { show('doc'); return true; }
      if (view === 'doc') { show('home'); return true; }
      return false;
    }

    // ---- views ----
    function show(name) {
      if (name === 'doc' && !doc()) name = 'home';
      if (name === 'page' && !page()) name = doc() ? 'doc' : 'home';
      view = name; P.set('open', name === 'home' ? '' : docId); P.set('page', name === 'page' ? pageId : '');
      F.qa('.ds-view').forEach(n => n.remove()); if (name !== 'doc') F.coach.done();
      const v = K.el('div', { class: 'ds-view ds-v-' + name }); F.root.append(v);
      ({ home, doc: docView, page: pageView })[name](v);
    }

    function home(v) {
      if (!idx.docs.length) {
        v.innerHTML = `<div class="ck-empty ds-empty">${K.icon('file')}<b>No scans yet</b></div>
          <div class="ck-bar ds-foot"><button class="ck-b soft ck-tool" data-do="photos">${K.icon('image')}<span>From photos</span></button><button class="ck-b go ck-tool" data-do="scan">${K.icon('camera')}<span>Scan</span></button></div>`;
      } else {
        const total = idx.docs.reduce((s, d) => s + d.pages.reduce((a, p) => a + p.bytes, 0), 0);
        v.innerHTML = `<div class="ck-scroll ds-list" role="list">${idx.docs.map(d => `<button class="ds-doc" role="listitem" data-id="${d.id}" aria-label="${K.esc(d.name)}, ${K.plural(d.pages.length, 'page')}">
            <span class="ds-thumb">${d.thumb ? `<img src="${d.thumb}" alt="">` : K.icon('file')}</span>
            <span class="ds-meta"><b>${K.esc(d.name)}</b><span class="ck-v">${K.plural(d.pages.length, 'page')} · ${new Date(d.u).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${Model.bytesText(d.pages.reduce((a, p) => a + p.bytes, 0))}</span></span>${K.icon('next')}</button>`).join('')}
            <p class="ds-total ck-k">${K.plural(idx.docs.length, 'document')} · ${Model.bytesText(total)} on this device</p></div>
          <div class="ck-bar ds-foot"><button class="ck-b soft ck-tool" data-do="photos">${K.icon('image')}<span>From photos</span></button><button class="ck-b go ck-tool" data-do="scan">${K.icon('camera')}<span>Scan</span></button></div>`;
        v.querySelectorAll('.ds-doc').forEach(b => b.addEventListener('click', () => { docId = b.dataset.id; pageId = ''; show('doc'); }));
      }
      v.querySelector('[data-do="scan"]').addEventListener('click', scan);
      v.querySelector('[data-do="photos"]').addEventListener('click', fromPhotos);
    }

    function docView(v) {
      const d = doc();
      v.innerHTML = `<div class="ds-top"><button class="ck-b bare sq" data-do="back" aria-label="All documents">${K.icon('prev')}</button>
          <button class="ds-name" data-do="rename" aria-label="Rename ${K.esc(d.name)}">${K.esc(d.name)}</button><span class="ck-k">${K.plural(d.pages.length, 'page')}</span></div>
        <div class="ck-scroll ds-pages" role="list" aria-label="Pages, drag sideways to move"></div>
        <div class="ck-bar ds-foot"><button class="ck-b soft ck-tool" data-do="add">${K.icon('plus')}<span>Add page</span></button><button class="ck-b go ck-tool" data-do="pdf">${K.icon('download')}<span>Save PDF</span></button></div>`;
      const box = v.querySelector('.ds-pages');
      d.pages.forEach((p, i) => {
        const b = K.el('button', { class: 'ds-page', role: 'listitem', 'data-id': p.id, 'aria-label': 'Page ' + (i + 1) + ', ' + Model.LOOKS[p.look] });
        b.innerHTML = `<span class="ds-pic"><img alt=""></span><span class="ds-num">${i + 1}</span>`;
        urlOf(p).then(u => { if (u) b.querySelector('img').src = u; });
        box.append(b);
      });
      v.querySelector('[data-do="back"]').addEventListener('click', () => show('home'));
      v.querySelector('[data-do="rename"]').addEventListener('click', () => rename(d));
      v.querySelector('[data-do="add"]').addEventListener('click', () => F.menu ? addMenu(v.querySelector('[data-do="add"]')) : scan());
      v.querySelector('[data-do="pdf"]').addEventListener('click', () => givePdf(d));
      dragPages(box, d);
      if (d.pages.length > 1) F.coach('Drag a page to move it', 'drag');
    }
    function addMenu(at) {
      F.menu(at, [{ label: 'Scan', icon: 'camera', run: scan }, { label: 'From photos', icon: 'image', run: fromPhotos }]);
    }
    // pages move by dragging (a sideways start, then anywhere); a tap opens one
    function dragPages(box, d) {
      let ghost = null, from = -1, over = -1;
      K.drag(box, {
        down(p) { const b = document.elementFromPoint(...client(box, p))?.closest('.ds-page'); if (!b) return false; from = [...box.children].indexOf(b); over = from; },
        move(p) {
          if (from < 0) return; const b = box.children[from];
          if (!ghost && Math.hypot(p.dx, p.dy) > 8) { ghost = b; b.classList.add('lift'); box.classList.add('moving'); }
          if (!ghost) return;
          b.style.transform = `translate(${p.dx}px, ${p.dy}px)`;
          const [cx, cy] = client(box, p); let best = from, bd = Infinity;
          [...box.children].forEach((c, i) => { const r = c.getBoundingClientRect(), o = i === from ? [p.dx, p.dy] : [0, 0], dd = Math.hypot(r.left + r.width / 2 - o[0] - cx, r.top + r.height / 2 - o[1] - cy); if (dd < bd) { bd = dd; best = i; } });   // the lifted one counts where it came from
          if (best !== over) { over = best; [...box.children].forEach((c, i) => c.classList.toggle('drop', i === over && i !== from)); }
        },
        up(p) {
          const b = box.children[from];
          if (!ghost) { if (b && !p.moved && !p.lost) { pageId = b.dataset.id; show('page'); } from = -1; return; }
          b.style.transform = ''; b.classList.remove('lift'); box.classList.remove('moving'); ghost = null;
          if (over !== from && over >= 0 && !p.lost) { d.pages = Model.move(d.pages, from, over); d.u = Date.now(); F.coach.done(); if (d.pages[0]) refreshThumb(d); saveIndex(); F.say('Moved to page ' + (over + 1)); show('doc'); }
          else [...box.children].forEach(c => c.classList.remove('drop'));
          from = -1;
        }
      });
    }
    const client = (node, p) => { const r = node.getBoundingClientRect(); return [r.left + p.x * r.width / (node.offsetWidth || r.width), r.top + p.y * r.height / (node.offsetHeight || r.height)]; };
    async function refreshThumb(d) { const p = d.pages[0], b = p && blobOf(await store.get(OUT + p.id)); if (!b) return; const im = await decode(b); d.thumb = thumbOf(canvasFor(im, 240)); saveIndex(); }
    function shift(p, k) { const d = doc(), i = d.pages.indexOf(p); d.pages = Model.move(d.pages, i, i + k); d.u = Date.now(); refreshThumb(d); saveIndex(); F.say('Page ' + (i + 1 + k)); show('page'); }

    function pageView(v) {
      const d = doc(), p = page(), i = d.pages.indexOf(p);
      v.innerHTML = `<div class="ds-top"><button class="ck-b bare sq" data-do="back" aria-label="All pages">${K.icon('prev')}</button>
          <span class="ds-name">Page ${i + 1} <span class="ck-k">of ${d.pages.length}</span></span>
          <button class="ck-b bare sq" data-do="prevp" aria-label="Previous page" ${i ? '' : 'disabled'}>${K.icon('left')}</button><button class="ck-b bare sq" data-do="nextp" aria-label="Next page" ${i < d.pages.length - 1 ? '' : 'disabled'}>${K.icon('right')}</button></div>
        <div class="ds-big"><img alt="Page ${i + 1}"></div>
        <div class="ds-looks"></div>
        <div class="ck-bar ds-foot"><button class="ck-b soft ck-tool" data-do="rotate">${K.icon('rotate')}<span>Rotate</span></button><button class="ck-b soft ck-tool" data-do="crop">${K.icon('crop')}<span>Corners</span></button><button class="ck-b go ck-tool" data-do="done">${K.icon('check')}<span>Done</span></button></div>`;
      urlOf(p).then(u => { if (u) v.querySelector('.ds-big img').src = u; });
      const seg = K.seg({ options: Object.entries(Model.LOOKS).map(([k, l]) => [k, k === 'bw' ? 'B & W' : l]), value: p.look, label: 'Look', onChange: async look => { P.set('look', look); p.look = look; await redo(p); } });
      v.querySelector('.ds-looks').append(seg);
      v.querySelector('[data-do="back"]').addEventListener('click', () => show('doc'));
      v.querySelector('[data-do="done"]').addEventListener('click', () => show('doc'));
      v.querySelector('[data-do="prevp"]').addEventListener('click', () => { pageId = d.pages[i - 1].id; show('page'); });
      v.querySelector('[data-do="nextp"]').addEventListener('click', () => { pageId = d.pages[i + 1].id; show('page'); });
      v.querySelector('[data-do="rotate"]').addEventListener('click', async () => { p.turn = (p.turn + 1) % 4; await redo(p); });
      v.querySelector('[data-do="crop"]').addEventListener('click', () => crop(p));
    }
    // the page made again with its look and turn; a wish that came while it worked is made after it
    const again = new Set();
    async function redo(p) {
      if (busy) { again.add(p.id); return; }
      busy = true; working('Making the page', 0);
      try { do { again.delete(p.id); await renderPage(p, 0, 'Making the page'); } while (again.has(p.id)); const d = doc(); if (d) d.u = Date.now(); await saveIndex(); }
      catch (e) { F.flash(e && e.message === NOT_KEPT ? 'Could not keep it on this device' : 'Could not make the page'); } finally { busy = false; done(); }
      if (view === 'page') show('page');
    }

    // ---- corners: four handles and a loupe ----
    function crop(p, isNew) {
      view = 'crop'; F.qa('.ds-view').forEach(n => n.remove()); F.coach.done();
      const v = K.el('div', { class: 'ds-view ds-v-crop' }); F.root.append(v);
      const was = p.corners.map(c => c.slice());
      v.innerHTML = `<div class="ds-top"><span class="ds-name">${isNew ? 'Check the corners' : 'Corners'}</span></div>
        <div class="ds-stage ck-hold"><img alt="" draggable="false"><svg class="ds-quad" aria-hidden="true"><polygon></polygon>${[0, 1, 2, 3].map(k => `<circle class="h" data-k="${k}" r="11"></circle>`).join('')}</svg><canvas class="ds-loupe" width="240" height="240" aria-hidden="true"></canvas></div>
        <div class="ck-bar ds-foot"><button class="ck-b soft ck-tool" data-do="whole">${K.icon('expand')}<span>Whole photo</span></button><button class="ck-b soft ck-tool" data-do="cancel">${isNew ? K.icon('trash') + '<span>Discard</span>' : '<span>Cancel</span>'}</button><button class="ck-b go ck-tool" data-do="keep">${K.icon('check')}<span>${isNew ? 'Keep' : 'Done'}</span></button></div>`;
      const stage = v.querySelector('.ds-stage'), img = v.querySelector('img'), svg = v.querySelector('svg'), loupe = v.querySelector('.ds-loupe'), lg = loupe.getContext('2d');
      let fit = { k: 1, x: 0, y: 0 }, src = '', left = false;
      store.get(SRC + p.id).then(x => { const b = blobOf(x); if (!b || left || !F.open) return; src = URL.createObjectURL(b); img.onload = place; img.src = src; });
      function place() {
        if (!img.naturalWidth) return; const W = stage.clientWidth, H = stage.clientHeight, k = Math.min((W - 28) / p.sw, (H - 28) / p.sh);
        fit = { k, x: (W - p.sw * k) / 2, y: (H - p.sh * k) / 2 };
        Object.assign(img.style, { left: fit.x + 'px', top: fit.y + 'px', width: p.sw * k + 'px', height: p.sh * k + 'px' }); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); paint();
      }
      const toScreen = c => [fit.x + c[0] * fit.k, fit.y + c[1] * fit.k];
      function paint() {
        const pts = p.corners.map(toScreen); svg.querySelector('polygon').setAttribute('points', pts.map(q => q.join(',')).join(' '));
        svg.querySelectorAll('circle').forEach((c, k) => { c.setAttribute('cx', pts[k][0]); c.setAttribute('cy', pts[k][1]); });
      }
      F.on(window, 'resize', place);
      let k = -1;
      K.drag(stage, {
        down(e) { let bd = 30 + (K.coarse() ? 14 : 0); k = -1; p.corners.map(toScreen).forEach((q, i) => { const d = Math.hypot(q[0] - e.x, q[1] - e.y); if (d < bd) { bd = d; k = i; } }); if (k < 0) return false; e.start = p.corners[k].slice(); stage.classList.add('dragging'); lens(e); },
        move(e) { if (k < 0) return; p.corners[k] = [K.clamp(e.start[0] + e.dx / fit.k, 0, p.sw), K.clamp(e.start[1] + e.dy / fit.k, 0, p.sh)]; paint(); lens(e); },
        up() { stage.classList.remove('dragging'); loupe.style.display = 'none'; if (k >= 0) F.say(['Top left', 'Top right', 'Bottom right', 'Bottom left'][k] + ' corner moved'); k = -1; }
      });
      // the loupe sits above the finger (below it at the top), and shows the corner twice as large
      function lens(e) {
        const c = p.corners[k], [sx, sy] = toScreen(c), R = 60, z = Math.max(2, 2.5 / Math.max(0.3, fit.k) * fit.k);
        loupe.style.display = 'block'; loupe.style.left = K.clamp(sx - R, 0, stage.clientWidth - 2 * R) + 'px'; loupe.style.top = (sy - 2 * R - 44 < 0 ? sy + 44 : sy - 2 * R - 44) + 'px';
        lg.save(); lg.fillStyle = '#222'; lg.fillRect(0, 0, 240, 240); const s = 120 / (fit.k * z);
        try { lg.drawImage(img, c[0] - s, c[1] - s, 2 * s, 2 * s, 0, 0, 240, 240); } catch (er) { /* not loaded yet */ }
        lg.strokeStyle = 'rgba(255,255,255,.9)'; lg.lineWidth = 2; lg.beginPath(); lg.moveTo(120, 96); lg.lineTo(120, 144); lg.moveTo(96, 120); lg.lineTo(144, 120); lg.stroke();
        lg.strokeStyle = 'rgba(0,0,0,.6)'; lg.lineWidth = 1; lg.beginPath(); lg.moveTo(121, 96); lg.lineTo(121, 144); lg.moveTo(96, 121); lg.lineTo(144, 121); lg.stroke(); lg.restore();
      }
      const leave = () => { left = true; if (src) URL.revokeObjectURL(src); src = ''; };     // also when the panel closes in here
      F.off(leave);
      v.querySelector('[data-do="whole"]').addEventListener('click', () => { const m = 0; p.corners = [[m, m], [p.sw - m, m], [p.sw - m, p.sh - m], [m, p.sh - m]]; paint(); F.say('The whole photo'); });
      cancelCrop = () => {
        leave();
        if (isNew) { const d = doc(); d.pages = d.pages.filter(x => x !== p); dropFiles([p.id], 0); if (!d.pages.length) { idx.docs = idx.docs.filter(x => x !== d); docId = ''; } saveIndex(); pageId = ''; show(d.pages.length ? 'doc' : 'home'); }
        else { p.corners = was; show('page'); }
      };
      v.querySelector('[data-do="cancel"]').addEventListener('click', () => cancelCrop());
      v.querySelector('[data-do="keep"]').addEventListener('click', async () => {
        leave(); if (busy) return; busy = true;
        try { do { again.delete(p.id); await renderPage(p, 0, 'Straightening'); } while (again.has(p.id)); doc().u = Date.now(); await saveIndex(); } catch (e) { F.flash(e && e.message === NOT_KEPT ? 'Could not keep it on this device' : 'Could not make the page'); } finally { busy = false; done(); }
        if (isNew) { show('doc'); F.say('Page ' + doc().pages.length + ' kept'); } else show('page');
      });
      F.later(place, 30);
    }
    let cancelCrop = () => show('page');

    // ---- out: PDF, JPGs ----
    async function givePdf(d) {
      if (busy) return; busy = true; working('Making the PDF', 0.1);
      try {
        const pages = [];
        for (const p of d.pages) { const x = await store.get(OUT + p.id); if (x && x.buf) pages.push({ jpeg: new Uint8Array(x.buf) }); working('Making the PDF', 0.1 + 0.8 * pages.length / d.pages.length); await pause(); }
        if (!pages.length) { F.flash('There are no pages yet'); return; }
        const bytes = Model.pdf(pages, { title: d.name, size: d.size || P.size });
        done(); await K.give(new Blob([bytes], { type: 'application/pdf' }), Model.fileName(d.name) + '.pdf');
      } catch (e) { F.flash('The PDF could not be made'); console.warn(e); } finally { busy = false; done(); }
    }
    async function giveJpgs(list) {
      const d = doc(), files = [];
      for (const p of list) { const b = blobOf(await store.get(OUT + p.id)); if (b) files.push(new File([b], Model.fileName(d.name) + (list.length > 1 || d.pages.length > 1 ? ' - ' + (d.pages.indexOf(p) + 1) : '') + '.jpg', { type: 'image/jpeg' })); }
      if (!files.length) return;
      if (K.coarse() && navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files }); } catch (e) { /* closed */ } return; }
      for (const f of files) { await K.give(f, f.name); await new Promise(r => setTimeout(r, 250)); }
    }
    function sizeSheet(d) {
      const cur = d.size || P.size;
      F.sheet({ title: 'Page size', html: `<div class="ds-sizes" role="radiogroup">${[['a4', 'A4', '210 × 297 mm'], ['letter', 'Letter', '8.5 × 11 in'], ['fit', 'Fit to the scan', 'The page is the picture']].map(([k, l, s]) => `<button class="ds-size" role="radio" aria-checked="${k === cur}" data-k="${k}"><b>${l}</b><span class="ck-v">${s}</span></button>`).join('')}</div>`,
        buttons: [{ label: 'Done', go: true }] }).body.querySelectorAll('.ds-size').forEach(b => b.addEventListener('click', e => {
        d.size = b.dataset.k; P.set('size', b.dataset.k); saveIndex(); e.currentTarget.parentNode.querySelectorAll('.ds-size').forEach(x => x.setAttribute('aria-checked', x === b)); }));
    }
    function rename(d) {
      const sh = F.sheet({ title: 'Rename', html: `<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in ds-rename" maxlength="80" value="${K.esc(d.name)}" enterkeyhint="done"></label>`,
        buttons: [{ label: 'Cancel' }, { label: 'Save', go: true, run: () => { const n = sh.q('.ds-rename').value.trim(); if (n) { d.name = n.slice(0, 80); saveIndex(); show(view === 'page' ? 'page' : 'doc'); } } }] });
      const i = sh.q('.ds-rename'); F.later(() => { i.focus(); i.select(); }, 60);
      i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sh.go(1); } });
    }
    function removePage(p) {
      const d = doc(), i = d.pages.indexOf(p);
      d.pages.splice(i, 1); saveIndex();
      const gone = !d.pages.length; if (gone) { idx.docs = idx.docs.filter(x => x !== d); }
      if (i === 0 && !gone) refreshThumb(d);
      show(gone ? 'home' : 'doc');
      F.snack(gone ? d.name + ' deleted' : 'Page ' + (i + 1) + ' removed', 'Undo', () => { d.pages.splice(i, 0, p); if (gone) idx.docs.unshift(d); docId = d.id; if (i === 0) refreshThumb(d); saveIndex(); show('doc'); });
      dropFiles([p.id], 7000);
    }
    function removeDoc(d) {
      idx.docs = idx.docs.filter(x => x !== d); saveIndex(); docId = ''; show('home');
      F.snack(d.name + ' deleted', 'Undo', () => { idx.docs.push(d); idx.docs.sort((a, b) => b.u - a.u); saveIndex(); docId = d.id; show('doc'); });
      dropFiles(d.pages.map(p => p.id), 7000);
    }

    function keys(k) {
      if (view === 'crop') return false;
      if (k === 's') { scan(); return true; }
      if (k === 'o') { fromPhotos(); return true; }
      const d = doc(), p = page();
      if (view === 'page' && p) {
        const i = d.pages.indexOf(p);
        if (k === 'r') { F.q('[data-do="rotate"]').click(); return true; }
        if (/^[1-4]$/.test(k)) { const look = Object.keys(Model.LOOKS)[+k - 1]; if (look !== p.look) { P.set('look', look); p.look = look; redo(p); } return true; }
        if (k === 'ArrowLeft' && i > 0) { pageId = d.pages[i - 1].id; show('page'); return true; }
        if (k === 'ArrowRight' && i < d.pages.length - 1) { pageId = d.pages[i + 1].id; show('page'); return true; }
        if (k === 'Delete' || k === 'Backspace') { removePage(p); return true; }
      }
      return false;
    }
    // for tests
    F.peek = () => ({ view, docId, pageId, idx, busy, corners: page() && page().corners, worker: !!worker });

    (async () => {
      idx = (await readIndex(3)) || { docs: [] }; idx.docs.forEach(d => known.add(d.id));
      // files of pages that are no longer in any document
      // (only when the list was really read: a failed read must not cost the scans)
      if (readOk) store.keys().then(ks => { const live = new Set(); idx.docs.forEach(d => d.pages.forEach(p => live.add(p.id))); ks.filter(k => k.startsWith(SRC) || k.startsWith(OUT)).forEach(k => { if (!live.has(k.slice(k.indexOf(':') + 1))) store.remove(k); }); }, () => {});
      // pages whose straight version was never made (closed while working): made now
      for (const d of idx.docs) for (const p of d.pages) if (!p.w && p.corners) { try { await renderPage(p, 0, 'Finishing a page'); } catch (e) { /* its picture is gone */ } done(); }
      if (P.open && idx.docs.some(d => d.id === P.open)) { docId = P.open; pageId = P.page; show(pageId ? 'page' : 'doc'); } else show('home');
    })();
  }

  Cade.registerWidget({
    name: 'Document Scanner',
    description: 'Photograph a page: corners found, straightened, cleaned, saved as a PDF',
    icon: '📄',
    tags: 'scan,scanner,document,pdf,receipt,paper,camera,photo,crop,black and white,pages,form,contract',
    open
  });
})();
