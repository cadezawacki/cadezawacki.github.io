/* Camera Match — repeat a shot from the same spot, then watch the change.
 * A series ("Balcony", "Beard", "House front") holds visits. The camera opens with the last picture laid over the
 * live view (faded, as outlines, split, blinking or as a difference), a meter compares both a few times a second
 * and says which way to move. Visits are fitted to the series' reference afterwards (automatically, by hand with
 * two fingers, or by two pairs of points), kept as a transform; the original stays untouched. Then: a before-and-after
 * slider, side by side, fade, a filmstrip and a time lapse; out as a picture, a video, a GIF, a contact sheet.
 * Pictures stay on this device (Cade.idbStore); names, dates, notes, transforms and tiny thumbs travel (K.data).
 * The same file is the worker that does the heavy work. Rules without a page: node txt/widgets/cameramatch/cameramatch.test.js
 */
(function () {
  'use strict';
  const WORKER = typeof window === 'undefined' && typeof self !== 'undefined' && typeof importScripts === 'function';
  const NODE = !WORKER && typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : WORKER ? null : window.CadeKit;

  // =========================================================================
  // Pictures as numbers: gray, smaller, smoother, gradients
  // =========================================================================
  // gray, at most `max` px on the long side (the average of the pixels each one covers)
  function small(rgba, w, h, max) {
    const k = Math.max(1, Math.max(w, h) / (max || 360)), sw = Math.max(1, Math.round(w / k)), sh = Math.max(1, Math.round(h / k));
    const g = new Float32Array(sw * sh), n = new Float32Array(sw * sh);
    for (let y = 0; y < h; y++) {
      const sy = Math.min(sh - 1, (y / k) | 0) * sw, row = y * w;
      for (let x = 0; x < w; x++) { const i = (row + x) * 4, j = sy + Math.min(sw - 1, (x / k) | 0); g[j] += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; n[j]++; }
    }
    for (let i = 0; i < g.length; i++) g[i] /= n[i] || 1;
    return { g, w: sw, h: sh };
  }
  // bilinear, to exactly nw × nh (for sizes close to the source; small() for big steps down)
  function resize(g, w, h, nw, nh) {
    const o = new Float32Array(nw * nh), kx = nw > 1 ? (w - 1) / (nw - 1) : 0, ky = nh > 1 ? (h - 1) / (nh - 1) : 0;
    for (let y = 0; y < nh; y++) {
      const fy = y * ky, y0 = Math.min(h - 1, fy | 0), y1 = Math.min(h - 1, y0 + 1), b = fy - y0;
      for (let x = 0; x < nw; x++) { const fx = x * kx, x0 = Math.min(w - 1, fx | 0), x1 = Math.min(w - 1, x0 + 1), a = fx - x0; o[y * nw + x] = (g[y0 * w + x0] * (1 - a) + g[y0 * w + x1] * a) * (1 - b) + (g[y1 * w + x0] * (1 - a) + g[y1 * w + x1] * a) * b; }
    }
    return o;
  }
  function half(g, w, h) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), o = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const i = 2 * y * w + 2 * x, r = Math.min(w - 1, 2 * x + 1) - 2 * x, d = Math.min(h - 1, 2 * y + 1) - 2 * y; o[y * nw + x] = (g[i] + g[i + r] + g[i + d * w] + g[i + d * w + r]) * 0.25; }
    return { g: o, w: nw, h: nh };
  }
  function blur(src, w, h, r) {
    if (r < 1) return src;
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += src[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { tmp[o + x] = s / n; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { out[y * w + x] = s / n; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
    return out;
  }
  // Sobel: gx, gy and the strength
  function sobel(g, w, h) {
    const gx = new Float32Array(w * h), gy = new Float32Array(w * h), m = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const a = Math.max(0, y - 1) * w, b = y * w, c = Math.min(h - 1, y + 1) * w;
      for (let x = 0; x < w; x++) {
        const l = Math.max(0, x - 1), r = Math.min(w - 1, x + 1);
        const X = (g[a + r] + 2 * g[b + r] + g[c + r]) - (g[a + l] + 2 * g[b + l] + g[c + l]);
        const Y = (g[c + l] + 2 * g[c + x] + g[c + r]) - (g[a + l] + 2 * g[a + x] + g[a + r]);
        gx[b + x] = X; gy[b + x] = Y; m[b + x] = Math.sqrt(X * X + Y * Y);
      }
    }
    return { gx, gy, m };
  }
  // The gradient field that is compared: directions count, strength only a little (shadows, sun and a dim day
  // change how strong an edge is, much less where it is and which way it runs).
  function field(g, w, h) {
    const s = sobel(blur(g, w, h, 1), w, h); let mean = 0;
    for (let i = 0; i < s.m.length; i++) mean += s.m[i];
    mean = mean / s.m.length + 1e-3;
    for (let i = 0; i < s.m.length; i++) { const k = 1 / (s.m[i] + mean); s.gx[i] *= k; s.gy[i] *= k; }
    return { w, h, gx: s.gx, gy: s.gy };
  }
  // finest first, each half the size, down to `low` px on the long side
  function pyramid(g, w, h, low) {
    const out = []; let cur = { g, w, h };
    for (;;) { out.push(field(cur.g, cur.w, cur.h)); if (Math.max(cur.w, cur.h) / 2 < (low || 36) || cur.w < 8 || cur.h < 8) break; cur = half(cur.g, cur.w, cur.h); }
    return out;
  }

  // =========================================================================
  // How well two pictures fit under a transform. p = { x, y, r, s }: a point P of the reference lies at
  // Cm + s·R(r)·(P − Cr) + (x, y) in the other one (pixels of this level). Gradient correlation: 1 is a perfect fit.
  // =========================================================================
  function score(R, M, p, stride) {
    const st = stride || 1, cs = Math.cos(p.r), sn = Math.sin(p.r), a = cs * p.s, b = sn * p.s;
    const crx = (R.w - 1) / 2, cry = (R.h - 1) / 2, cmx = (M.w - 1) / 2 + p.x, cmy = (M.h - 1) / 2 + p.y, mw = M.w, xm = M.w - 1, ym = M.h - 1;
    const Rx = R.gx, Ry = R.gy, Mx = M.gx, My = M.gy;
    let num = 0, er = 0, em = 0;
    for (let y = 1; y < R.h - 1; y += st) {
      const Y = y - cry, bx = cmx - b * Y, by = cmy + a * Y;
      for (let x = 1; x < R.w - 1; x += st) {
        const i = y * R.w + x, ax = Rx[i], ay = Ry[i]; er += ax * ax + ay * ay;
        const X = x - crx, qx = bx + a * X, qy = by + b * X;
        if (qx < 0 || qy < 0 || qx >= xm || qy >= ym) continue;
        const x0 = qx | 0, y0 = qy | 0, fx = qx - x0, fy = qy - y0, j = y0 * mw + x0;
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        const gx = Mx[j] * w00 + Mx[j + 1] * w10 + Mx[j + mw] * w01 + Mx[j + mw + 1] * w11;
        const gy = My[j] * w00 + My[j + 1] * w10 + My[j + mw] * w01 + My[j + mw + 1] * w11;
        const ux = cs * gx + sn * gy, uy = -sn * gx + cs * gy;          // the other's gradient, turned back
        num += ax * ux + ay * uy; em += ux * ux + uy * uy;
      }
    }
    return em > 0 && er > 0 ? num / Math.sqrt(er * em) : 0;
  }
  const RAD = Math.PI / 180;
  // every turn × size × shift at the smallest level; the best few that are not neighbors of each other
  function coarse(R, M, o) {
    o = o || {};
    const turn = (o.turn == null ? 10 : o.turn) * RAD, rs = (o.turnStep || 2.5) * RAD, smin = o.smin || 0.8, smax = o.smax || 1.25, sn = o.sizes || 7;
    const T = Math.max(2, Math.round((o.shift == null ? 0.25 : o.shift) * R.w)), step = o.step || 1, all = [];
    const sizes = []; for (let i = 0; i < sn; i++) sizes.push(sn === 1 ? 1 : smin * Math.pow(smax / smin, i / (sn - 1)));
    for (let r = -turn; r <= turn + 1e-9; r += rs) for (const s of sizes) for (let y = -T; y <= T; y += step) for (let x = -T; x <= T; x += step) {
      const p = { x: x + (o.x || 0), y: y + (o.y || 0), r, s }; all.push([score(R, M, p, o.stride || 1), p]);
    }
    all.sort((A, B) => B[0] - A[0]);
    const keep = [];
    for (const c of all) {
      if (keep.length >= (o.keep || 4)) break;
      if (keep.some(k => Math.abs(k[1].x - c[1].x) < 2.5 && Math.abs(k[1].y - c[1].y) < 2.5 && Math.abs(k[1].r - c[1].r) < rs * 1.5 && Math.abs(Math.log(k[1].s / c[1].s)) < 0.08)) continue;
      keep.push(c);
    }
    return keep.map(c => ({ p: c[1], score: c[0] }));
  }
  // small steps in each of the four directions while one of them helps, then smaller ones
  function refine(R, M, p, o) {
    o = o || {};
    let st = [o.t || 1, o.t || 1, (o.r || 1) * RAD, o.s || 0.02], best = score(R, M, p, o.stride), n = 1;
    const max = o.max || 160, low = o.low || 0.04;
    p = Object.assign({}, p);
    while (n < max && st[0] > low) {
      let better = false;
      for (let k = 0; k < 4; k++) for (const sg of [1, -1]) {
        const q = Object.assign({}, p);
        if (k === 0) q.x += sg * st[0]; else if (k === 1) q.y += sg * st[1]; else if (k === 2) q.r += sg * st[2]; else q.s *= Math.exp(sg * st[3]);
        const v = score(R, M, q, o.stride); n++;
        if (v > best) { best = v; p = q; better = true; break; }
      }
      if (!better) st = st.map(v => v / 2);
    }
    return { p, score: best, n };
  }
  // up one level: the shift grows with the size
  const upTo = (p, from, to) => ({ x: p.x * to.w / from.w, y: p.y * to.w / from.w, r: p.r, s: p.s });

  // The visit (mov) fitted to the reference (ref): gray pictures of any size; the visit is brought to the width of the
  // reference first. → { dx, dy, r, k } in units of that width around the centers (see place()), and how sure (score).
  function align(ref, mov, o) {
    o = o || {};
    const W = ref.w, mh = Math.max(8, Math.round(mov.h * W / mov.w)), mg = mov.w === W && mov.h === mh ? mov.g : resize(mov.g, mov.w, mov.h, W, mh);
    const low = o.low || 20, PR = o.refPyr || pyramid(ref.g, ref.w, ref.h, low), PM = pyramid(mg, W, mh, low), top = PR.length - 1;
    const L = Math.min(top, PM.length - 1), start = o.from;
    let cands;
    if (start) {
      const k = PR[L].w / W; cands = [{ p: { x: start.dx * W * k, y: start.dy * W * k, r: start.r, s: start.k } }];
    } else cands = coarse(PR[L], PM[L], o.coarse);
    let best = null;
    for (const c of cands) {
      let p = c.p, sc = 0;
      for (let l = L; l >= 0; l--) {
        const fine = l === 0, big = PR[l].w * PR[l].h;
        const r = refine(PR[l], PM[l], p, { t: l === L ? 1 : 0.75, r: l === L ? 1.25 : 0.5, s: l === L ? 0.03 : 0.012, low: fine ? (o.precise || 0.03) : 0.25, stride: big > 60000 ? 2 : 1, max: fine ? 260 : 120 });
        p = r.p; sc = r.score;
        if (l > 0) p = upTo(p, PR[l], PR[l - 1]);
      }
      if (!best || sc > best.score) best = { p, score: sc };
    }
    const p = best.p;
    return { dx: p.x / W, dy: p.y / W, r: p.r, k: p.s, score: best.score };
  }

  // The live meter: a small reference once, then for each live frame its transform, starting from the last answer;
  // now and then a wide search too (the camera may have jumped).
  function tracker(ref, size) {
    const s = small8(ref, size || 112); return { w: s.w, h: s.h, P: pyramid(s.g, s.w, s.h, 28), id: field(s.g, s.w, s.h), n: 0, last: null };
  }
  function small8(img, max) { return img.g.length && Math.max(img.w, img.h) <= max ? img : (() => { const k = max / Math.max(img.w, img.h), w = Math.max(8, Math.round(img.w * k)), h = Math.max(8, Math.round(img.h * k)); return { g: resize(blur(img.g, img.w, img.h, Math.max(0, Math.round(1 / k / 2) - 1)), img.w, img.h, w, h), w, h }; })(); }
  function track(T, live) {
    const W = T.w, lh = Math.max(8, Math.round(live.h * W / live.w)), lg = live.w === W && live.h === lh ? live.g : resize(live.g, live.w, live.h, W, lh);
    const PM = pyramid(lg, W, lh, 28), L = Math.min(T.P.length, PM.length) - 1;
    const tries = [{ x: 0, y: 0, r: 0, s: 1 }];
    if (T.last) { const k = T.P[L].w / W; tries.push({ x: T.last.dx * W * k, y: T.last.dy * W * k, r: T.last.r, s: T.last.k }); }
    if (T.n++ % 4 === 0 || !T.last || T.lastScore < 0.3) coarse(T.P[L], PM[L], { turn: 8, turnStep: 4, sizes: 5, smin: 0.8, smax: 1.25, shift: 0.3, keep: 2 }).forEach(c => tries.push(c.p));
    let best = null;
    for (const t of tries) {
      let p = t, sc = 0;
      for (let l = L; l >= 0; l--) { const r = refine(T.P[l], PM[l], p, { t: 0.75, r: 0.6, s: 0.015, low: l ? 0.3 : 0.12, max: 50 }); p = r.p; sc = r.score; if (l) p = upTo(p, T.P[l], T.P[l - 1]); }
      if (!best || sc > best.score) best = { p, score: sc };
    }
    const now = score(T.P[0], PM[0], { x: 0, y: 0, r: 0, s: 1 });
    const x = { dx: best.p.x / W, dy: best.p.y / W, r: best.p.r, k: best.p.s };
    T.last = x; T.lastScore = best.score;
    return { x, score: best.score, now };
  }
  // How close the live view is, and what to do: words and an arrow. x maps the old picture into the live one.
  const STRICT = { relaxed: [0.03, 2.2, 0.045, 0.22], normal: [0.016, 1.2, 0.025, 0.28], exact: [0.008, 0.6, 0.013, 0.34] };
  function advise(m, strict) {
    const tol = STRICT[strict] || STRICT.normal, x = m && m.x;
    if (!x || m.score < tol[3] * 0.75) return { fit: 0, sure: false, words: 'Looking for the old picture', dir: null };
    const sh = Math.hypot(x.dx, x.dy) / tol[0], tu = Math.abs(x.r / RAD) / tol[1], sz = Math.abs(Math.log(x.k)) / tol[2];
    const far = Math.max(sh, tu, sz), fit = Math.round(100 * Math.exp(-0.06 * (sh * sh + tu * tu + sz * sz)));
    const ok = far <= 1 && m.score >= tol[3];
    const bit = v => (v < 3 ? 'a bit ' : '');
    const parts = [];
    if (sz >= 1 && sz >= sh * 0.6) parts.push(x.k < 1 ? bit(sz) + 'closer' : bit(sz) + 'farther back');
    if (sh >= 1) {
      const ax = Math.abs(x.dx) / tol[0], ay = Math.abs(x.dy) / tol[0], w = [];
      if (ax >= 0.7) w.push(x.dx > 0 ? 'right' : 'left');
      if (ay >= 0.7) w.push(x.dy > 0 ? 'down' : 'up');
      if (w.length) parts.push(bit(sh) + w.join(' and '));
    }
    if (tu >= 1) parts.push(x.r > 0 ? 'turn clockwise' : 'turn counterclockwise');
    const words = ok ? 'Hold it there' : parts.length ? parts.slice(0, 2).join(', ').replace(/^./, c => c.toUpperCase()) : 'Almost there';
    return { fit, sure: true, ok, words, dir: sh >= 1 ? [x.dx, x.dy] : null, turn: tu >= 1 ? Math.sign(x.r) : 0, zoom: sz >= 1 ? (x.k < 1 ? 1 : -1) : 0 };
  }

  // =========================================================================
  // Transforms, places, the common crop
  // =========================================================================
  // u = (pixel − center) / width, for each picture its own; a visit's x = { dx, dy, r, k } says u_visit = k·R(r)·u_ref + d
  const ID_X = { dx: 0, dy: 0, r: 0, k: 1 };
  const cleanX = x => (x && [x.dx, x.dy, x.r, x.k].every(v => typeof v === 'number' && isFinite(v)) && x.k > 0.2 && x.k < 5 && Math.abs(x.dx) < 2 && Math.abs(x.dy) < 2 ? { dx: +x.dx, dy: +x.dy, r: +x.r, k: +x.k } : null);
  const fwd = (x, u) => { const c = Math.cos(x.r) * x.k, s = Math.sin(x.r) * x.k; return [c * u[0] - s * u[1] + x.dx, s * u[0] + c * u[1] + x.dy]; };
  const back = (x, v) => { const c = Math.cos(x.r) / x.k, s = Math.sin(x.r) / x.k, a = v[0] - x.dx, b = v[1] - x.dy; return [c * a + s * b, -s * a + c * b]; };
  // x of a visit to another reference: through the old one. (to the visit from the new ref) = (old ref → visit) ∘ (new ref → old ref)
  function compose(a, b) { const c = Math.cos(a.r) * a.k, s = Math.sin(a.r) * a.k, d = fwd(a, [b.dx, b.dy]); return { dx: d[0], dy: d[1], r: a.r + b.r, k: a.k * b.k }; }
  function invert(x) { const d = back(x, [0, 0]); return { dx: d[0], dy: d[1], r: -x.r, k: 1 / x.k }; }
  // A canvas transform that draws the visit (vw × vh pixels) into the reference shown with its center at (cx, cy), D px per unit
  function place(x, vw, vh, cx, cy, D) {
    const c = Math.cos(x.r) / x.k, s = Math.sin(x.r) / x.k, k = D / vw, o = back(x, [0, 0]);
    // u_ref = R(−r)/k · (u_vis − d); u_vis = (v − cv) / vw
    const a = c * k, b = -s * k, cc = s * k, d = c * k;
    const e = cx + D * o[0] - (a * vw / 2 + cc * vh / 2), f = cy + D * o[1] - (b * vw / 2 + d * vh / 2);
    return [a, b, cc, d, e, f];
  }
  // where a visit's picture lies in the reference: its four corners there
  const corners = hv => [[-0.5, -hv / 2], [0.5, -hv / 2], [0.5, hv / 2], [-0.5, hv / 2]];
  const footprint = (x, hv) => corners(hv).map(v => back(x, v));
  // convex polygon cut by a convex one (clockwise or not)
  function clip(poly, by) {
    let out = poly.slice();
    const sgn = area(by) > 0 ? 1 : -1;
    for (let i = 0; i < by.length && out.length; i++) {
      const A = by[i], B = by[(i + 1) % by.length], side = P => sgn * ((B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0])), inp = out; out = [];
      for (let j = 0; j < inp.length; j++) {
        const P = inp[j], Q = inp[(j + 1) % inp.length], sp = side(P), sq = side(Q);
        if (sp >= 0) out.push(P);
        if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); }
      }
    }
    return out;
  }
  function area(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  // What all visits show: the biggest rectangle of the reference's shape inside every one of them.
  // list: [{ x, hv }]; hr: height / width of the reference. → { x0, y0, x1, y1 } in reference units, or null
  function crop(hr, list) {
    let poly = corners(hr);
    for (const v of list) { poly = clip(poly, footprint(v.x || ID_X, v.hv)); if (poly.length < 3) return null; }
    if (Math.abs(area(poly)) < 1e-6) return null;
    // the edges as n·c ≤ b; a rectangle of half-size (a, a·hr) around c fits when n·c + a(|nx| + |ny|·hr) ≤ b for all
    const sg = area(poly) > 0 ? 1 : -1, H = [];
    for (let i = 0; i < poly.length; i++) { const A = poly[i], B = poly[(i + 1) % poly.length]; let nx = sg * (B[1] - A[1]), ny = -sg * (B[0] - A[0]); const L = Math.hypot(nx, ny); if (L < 1e-12) continue; nx /= L; ny /= L; H.push([nx, ny, nx * A[0] + ny * A[1]]); }
    const room = a => { let p = [[-2, -2], [2, -2], [2, 2], [-2, 2]]; for (const [nx, ny, b] of H) { const lim = b - a * (Math.abs(nx) + Math.abs(ny) * hr); p = cutHalf(p, nx, ny, lim); if (p.length < 3) return null; } return p; };
    let lo = 0, hi = 0.5;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (room(m)) lo = m; else hi = m; }
    const p = room(lo * 0.999) || room(0) || poly; let cx = 0, cy = 0; p.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= p.length; cy /= p.length;
    const a = lo * 0.999;
    return { x0: cx - a, y0: cy - a * hr, x1: cx + a, y1: cy + a * hr };
  }
  function cutHalf(p, nx, ny, b) {
    const out = [];
    for (let j = 0; j < p.length; j++) {
      const P = p[j], Q = p[(j + 1) % p.length], sp = b - (nx * P[0] + ny * P[1]), sq = b - (nx * Q[0] + ny * Q[1]);
      if (sp >= 0) out.push(P);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); }
    }
    return out;
  }
  const inPoly = (poly, P) => { const sg = area(poly) > 0 ? 1 : -1; for (let i = 0; i < poly.length; i++) { const A = poly[i], B = poly[(i + 1) % poly.length]; if (sg * ((B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0])) < -1e-9) return false; } return true; };
  // two pairs of points (in reference units and visit units) → the transform that puts one pair on the other
  function fromPoints(r1, r2, v1, v2) {
    const ar = [r2[0] - r1[0], r2[1] - r1[1]], av = [v2[0] - v1[0], v2[1] - v1[1]], lr = Math.hypot(ar[0], ar[1]), lv = Math.hypot(av[0], av[1]);
    if (lr < 1e-4 || lv < 1e-4) return null;
    const r = Math.atan2(av[1], av[0]) - Math.atan2(ar[1], ar[0]), k = lv / lr, x = { dx: 0, dy: 0, r, k }, m = fwd(x, r1);
    x.dx = v1[0] - m[0]; x.dy = v1[1] - m[1];
    return cleanX(x);
  }
  // two fingers: the visit follows them. From the fingers' old and new places in the panel, D px per unit, (cx, cy) the center
  function pinch(x, a0, b0, a1, b1, cx, cy, D) {
    const u = p => [(p[0] - cx) / D, (p[1] - cy) / D];
    // the points of the visit under the fingers stay under them: v = fwd(x, u0) must now lie at u1
    const va = fwd(x, u(a0)), vb = fwd(x, u(b0));
    return fromPoints(u(a1), u(b1), va, vb) || x;
  }

  // =========================================================================
  // Light: the same mean and contrast for each frame of a time lapse
  // =========================================================================
  function stats(rgba, step) {
    let s = 0, q = 0, n = 0; const st = (step || 1) * 4;
    for (let i = 0; i < rgba.length; i += st) { const l = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; s += l; q += l * l; n++; }
    const m = n ? s / n : 0; return { m, sd: Math.sqrt(Math.max(1, (n ? q / n : 0) - m * m)) };
  }
  // from { m, sd } to { m, sd }, at most twice as bright or dark
  function even(rgba, from, to, k) {
    const t = k == null ? 1 : k, g = K_clamp(to.sd / from.sd, 0.6, 1.7), gain = 1 + (g - 1) * t, add = from.m + t * (to.m - from.m) - from.m * gain;
    for (let i = 0; i < rgba.length; i += 4) { rgba[i] = rgba[i] * gain + add; rgba[i + 1] = rgba[i + 1] * gain + add; rgba[i + 2] = rgba[i + 2] * gain + add; }
    return rgba;
  }
  const K_clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // the targets: the mean of all, so that no frame jumps out
  function targets(list) { if (!list.length) return { m: 128, sd: 50 }; let m = 0, sd = 0; list.forEach(s => { m += s.m; sd += s.sd; }); return { m: m / list.length, sd: sd / list.length }; }

  // =========================================================================
  // Outlines for the camera: strong edges, thin, in one color
  // =========================================================================
  function outline(rgba, w, h, color, soft) {
    const g = new Float32Array(w * h);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    const s = sobel(blur(g, w, h, 1), w, h), m = s.m, out = new Uint8ClampedArray(w * h * 4);
    const sorted = Float32Array.from(m.filter((v, i) => i % 7 === 0)).sort(), hiQ = sorted[Math.floor(sorted.length * 0.9)] || 1, lo = hiQ * (soft ? 0.45 : 0.6), hi = hiQ * 1.6;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, v = m[i]; if (v < lo) continue;
      // thin: keep the strongest across the edge
      const gx = Math.abs(s.gx[i]), gy = Math.abs(s.gy[i]);
      const a = gx > 2 * gy ? [m[i - 1], m[i + 1]] : gy > 2 * gx ? [m[i - w], m[i + w]] : s.gx[i] * s.gy[i] > 0 ? [m[i - w - 1], m[i + w + 1]] : [m[i - w + 1], m[i + w - 1]];
      if (v < a[0] || v < a[1]) continue;
      const k = i * 4, al = Math.min(1, (v - lo) / (hi - lo)) * 0.85 + 0.15;
      out[k] = color[0]; out[k + 1] = color[1]; out[k + 2] = color[2]; out[k + 3] = Math.round(al * 255);
    }
    return out;
  }

  // =========================================================================
  // GIF: our own small encoder (one palette for all frames, LZW, looping)
  // =========================================================================
  function palette(frames, n) {
    n = n || 256; const px = [];
    frames.forEach(f => { const st = Math.max(1, Math.floor(f.length / 4 / 6000)) * 4; for (let i = 0; i < f.length; i += st) px.push([f[i], f[i + 1], f[i + 2]]); });
    let boxes = [px];
    while (boxes.length < n) {
      let bi = -1, bc = 0, br = -1;
      boxes.forEach((b, i) => { if (b.length < 2) return; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; b.forEach(p => { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; }); if (hi - lo > br) { br = hi - lo; bi = i; bc = c; } } });
      if (bi < 0 || br <= 0) break;
      const b = boxes[bi].sort((p, q) => p[bc] - q[bc]), m = b.length >> 1;
      boxes.splice(bi, 1, b.slice(0, m), b.slice(m));
    }
    const pal = boxes.filter(b => b.length).map(b => { const s = [0, 0, 0]; b.forEach(p => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return s.map(v => Math.round(v / b.length)); });
    while (pal.length < 2) pal.push([0, 0, 0]);
    return pal;
  }
  function indexer(pal) {
    const memo = new Int16Array(32768).fill(-1);
    return (r, g, b) => {
      const key = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3); let v = memo[key];
      if (v < 0) { let best = 1e9; const R = (r & 248) + 4, G = (g & 248) + 4, B = (b & 248) + 4; for (let i = 0; i < pal.length; i++) { const p = pal[i], d = (p[0] - R) * (p[0] - R) * 2 + (p[1] - G) * (p[1] - G) * 4 + (p[2] - B) * (p[2] - B) * 3; if (d < best) { best = d; v = i; } } memo[key] = v; }
      return v;
    };
  }
  function lzw(ix, minCode) {
    const clear = 1 << minCode, eoi = clear + 1, out = []; let size = minCode + 1, next = eoi + 1, acc = 0, bits = 0, dict = new Map();
    const put = c => { acc |= c << bits; bits += size; while (bits >= 8) { out.push(acc & 255); acc >>>= 8; bits -= 8; } };
    const emit = c => { put(c); if (next > (1 << size) - 1 && size < 12) size++; };
    put(clear);
    let pre = ix[0];
    for (let i = 1; i < ix.length; i++) {
      const k = ix[i], key = pre * 256 + k, got = dict.get(key);
      if (got !== undefined) { pre = got; continue; }
      emit(pre);
      if (next < 4096) dict.set(key, next++);
      else { put(clear); dict = new Map(); next = eoi + 1; size = minCode + 1; }
      pre = k;
    }
    emit(pre); put(eoi);
    if (bits > 0) out.push(acc & 255);
    return out;
  }
  // frames: [{ rgba, delay (ms) }] all w × h → Uint8Array
  function gif(frames, w, h, pal) {
    pal = pal || palette(frames.map(f => f.rgba));
    let bitsPal = 1; while ((1 << bitsPal) < pal.length) bitsPal++;
    const N = 1 << bitsPal, idx = indexer(pal), bytes = [];
    const w16 = v => { bytes.push(v & 255, (v >> 8) & 255); }, str = s => { for (const c of s) bytes.push(c.charCodeAt(0)); };
    str('GIF89a'); w16(w); w16(h); bytes.push(0xf0 | (bitsPal - 1), 0, 0);
    for (let i = 0; i < N; i++) { const p = pal[i] || [0, 0, 0]; bytes.push(p[0], p[1], p[2]); }
    bytes.push(0x21, 0xff, 11); str('NETSCAPE2.0'); bytes.push(3, 1, 0, 0, 0);
    const minCode = Math.max(2, bitsPal);
    for (const f of frames) {
      bytes.push(0x21, 0xf9, 4, 0x04); w16(Math.max(2, Math.round((f.delay || 500) / 10))); bytes.push(0, 0);
      bytes.push(0x2c); w16(0); w16(0); w16(w); w16(h); bytes.push(0);
      const ix = new Uint8Array(w * h), d = f.rgba;
      for (let i = 0, j = 0; j < ix.length; i += 4, j++) ix[j] = idx(d[i], d[i + 1], d[i + 2]);
      const data = lzw(ix, minCode); bytes.push(minCode);
      for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); bytes.push(n); for (let j = 0; j < n; j++) bytes.push(data[i + j]); }
      bytes.push(0);
    }
    bytes.push(0x3b);
    return Uint8Array.from(bytes);
  }

  // =========================================================================
  // Dates: from a photo's EXIF, how far apart, when the next visit is due
  // =========================================================================
  // → { date (ms, local time as written), orient } from the first bytes of a JPEG
  function exif(buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), out = { date: null, orient: null };
    if (b[0] !== 0xff || b[1] !== 0xd8) return out;
    let i = 2;
    while (i + 4 < b.length) {
      if (b[i] !== 0xff) break;
      const mk = b[i + 1], len = b[i + 2] << 8 | b[i + 3];
      if (mk === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) { tiff(b, i + 10, out); break; }
      if (mk === 0xda || len < 2) break;
      i += 2 + len;
    }
    return out;
  }
  function tiff(b, t, out) {
    if (t + 8 > b.length) return;
    const le = b[t] === 0x49, u16 = o => (le ? b[o] | b[o + 1] << 8 : b[o] << 8 | b[o + 1]), u32 = o => (le ? (b[o] | b[o + 1] << 8 | b[o + 2] << 16) + b[o + 3] * 16777216 : b[o] * 16777216 + (b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]));
    const read = (ifd, want) => {
      const at = t + ifd; if (at + 2 > b.length) return {}; const n = u16(at), got = {};
      for (let k = 0; k < n; k++) {
        const e = at + 2 + k * 12; if (e + 12 > b.length) break;
        const tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
        if (want.indexOf(tag) < 0) continue;
        if (type === 3) got[tag] = u16(e + 8);
        else if (type === 4) got[tag] = u32(e + 8);
        else if (type === 2) { const o = cnt > 4 ? t + u32(e + 8) : e + 8; let s = ''; for (let j = 0; j < cnt - 1 && o + j < b.length; j++) s += String.fromCharCode(b[o + j]); got[tag] = s; }
      }
      return got;
    };
    const i0 = read(u32(t + 4), [0x0112, 0x0132, 0x8769]);
    if (i0[0x0112]) out.orient = i0[0x0112];
    let when = i0[0x0132];
    if (i0[0x8769]) { const ex = read(i0[0x8769], [0x9003, 0x9004]); when = ex[0x9003] || ex[0x9004] || when; }
    out.date = exifDate(when);
  }
  function exifDate(s) {
    const m = /^(\d{4}):(\d\d):(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(String(s || ''));
    if (!m || +m[1] < 1990) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)); return isNaN(d) ? null : d.getTime();
  }
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dateText(t, year) { const d = new Date(t), y = d.getFullYear(); return MONTHS[d.getMonth()] + ' ' + d.getDate() + (year === false || (year == null && y === new Date().getFullYear()) ? '' : ', ' + y); }
  // calendar days between two times (local days, not 24-hour steps: summer time changes nothing)
  const days = (a, b) => Math.round((Date.UTC(new Date(b).getFullYear(), new Date(b).getMonth(), new Date(b).getDate()) - Date.UTC(new Date(a).getFullYear(), new Date(a).getMonth(), new Date(a).getDate())) / 864e5);
  // "3 weeks", "2 months", "1 year, 4 months"
  function spanText(a, b) {
    const d = Math.abs(days(a, b));
    if (d === 0) return 'same day';
    if (d < 14) return d + (d === 1 ? ' day' : ' days');
    if (d < 60) { const w = Math.round(d / 7); return w + (w === 1 ? ' week' : ' weeks'); }
    const A = new Date(Math.min(a, b)), B = new Date(Math.max(a, b));
    let mo = (B.getFullYear() - A.getFullYear()) * 12 + B.getMonth() - A.getMonth(); if (B.getDate() < A.getDate()) mo--;
    if (mo < 12) return mo + (mo === 1 ? ' month' : ' months');
    const y = Math.floor(mo / 12), r = mo % 12;
    return y + (y === 1 ? ' year' : ' years') + (r ? ', ' + r + (r === 1 ? ' month' : ' months') : '');
  }
  // n months on, the same day (or the last one of a shorter month), the same time
  function addMonths(t, n) { const d = new Date(t), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return d.getTime(); }
  const EVERY = [[0, 'Off'], [7, 'Every week'], [14, 'Every 2 weeks'], [30, 'Every month'], [91, 'Every 3 months'], [365, 'Every year']];
  // when the next visit is due: from the last one, at 9 in the morning of that day
  function nextDue(last, every) {
    if (!every || !last) return null;
    let t = every === 30 ? addMonths(last, 1) : every === 91 ? addMonths(last, 3) : every === 365 ? addMonths(last, 12) : (() => { const d = new Date(last); d.setDate(d.getDate() + every); return d.getTime(); })();
    const d = new Date(t); d.setHours(9, 0, 0, 0); return d.getTime();
  }
  function dueText(due, now) { if (!due) return ''; const d = days(now, due); return d < 0 ? (d === -1 ? 'due since yesterday' : 'due ' + -d + ' days ago') : d === 0 ? 'due today' : d === 1 ? 'due tomorrow' : 'next in ' + (d < 14 ? d + ' days' : Math.round(d / 7) + ' weeks'); }

  // =========================================================================
  // What is kept (K.data): series and visits as rows that merge, tiny thumbs within a budget
  // =========================================================================
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const series = (Array.isArray(raw.series) ? raw.series : []).filter(s => s && s.id).map(s => ({
      id: str(s.id, 40), u: num(+s.u, 0), o: num(+s.o, 0), name: str(s.name, 60).trim() || 'Series', at: num(+s.at, 0), every: EVERY.some(e => e[0] === +s.every) ? +s.every : 0,
      ref: str(s.ref, 40), note: str(s.note, 400)
    }));
    const on = new Set(series.map(s => s.id));
    const visits = (Array.isArray(raw.visits) ? raw.visits : []).filter(v => v && v.id && on.has(v.s)).map(v => {
      const o = { id: str(v.id, 40), u: num(+v.u, 0), o: num(+v.o, 0), s: v.s, t: num(+v.t, 0), dev: str(v.dev, 24), w: Math.max(0, num(+v.w, 0) | 0), h: Math.max(0, num(+v.h, 0) | 0), note: str(v.note, 400), fit: /^(auto|hand|points)$/.test(v.fit) ? v.fit : '', bytes: Math.max(0, num(+v.bytes, 0) | 0) };
      const x = cleanX(v.x); if (x) o.x = x;
      if (typeof v.thumb === 'string' && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(v.thumb) && v.thumb.length < 12000) o.thumb = v.thumb;
      if (Array.isArray(v.tilt) && v.tilt.length === 2 && v.tilt.every(a => typeof a === 'number' && isFinite(a) && Math.abs(a) <= 180)) o.tilt = [v.tilt[0], v.tilt[1]];
      if (typeof v.head === 'number' && isFinite(v.head)) o.head = ((v.head % 360) + 360) % 360;
      if (typeof v.zoom === 'number' && isFinite(v.zoom) && v.zoom > 0 && v.zoom < 100) o.zoom = v.zoom;
      return o;
    });
    const gone = {}; Object.keys(raw.gone && typeof raw.gone === 'object' ? raw.gone : {}).forEach(k => { const t = +raw.gone[k]; if (isFinite(t) && t > 0) gone[str(k, 40)] = t; });
    return { series, visits, gone };
  }
  function merge(a, b) {
    const s = K.mergeRows(a.series, b.series, a.gone, b.gone), v = K.mergeRows(a.visits, b.visits, a.gone, b.gone), gone = {};
    Object.keys(Object.assign({}, a.gone, b.gone)).forEach(id => { const t = s.gone[id] || v.gone[id] || Math.max(a.gone[id] || 0, b.gone[id] || 0); if (t) gone[id] = t; });
    const on = new Set(s.rows.map(x => x.id));
    return { series: s.rows, visits: v.rows.filter(x => on.has(x.s)), gone };
  }
  // The thumbs that travel take room: past `max` characters the middle visits of the longest series lose theirs
  // (the first and the last of each keep it). Deleted ids older than half a year are forgotten.
  function trim(state, max, now) {
    max = max || 150000; now = now || Date.now();
    Object.keys(state.gone).forEach(k => { if (now - state.gone[k] > 183 * 864e5) delete state.gone[k]; });
    let size = JSON.stringify(state).length; if (size <= max) return 0;
    let n = 0;
    const by = {}; state.visits.forEach(v => { (by[v.s] = by[v.s] || []).push(v); });
    const cand = [];
    Object.values(by).forEach(list => { list.sort((a, b) => a.t - b.t); list.slice(1, -1).forEach((v, i) => { if (v.thumb) cand.push([list.length, i % 2 ? 0 : 1, v.t, v]); }); });
    cand.sort((a, b) => b[0] - a[0] || b[1] - a[1] || a[2] - b[2]);
    for (const c of cand) { if (size <= max) break; size -= c[3].thumb.length + 12; delete c[3].thumb; n++; }
    return n;
  }
  const visitsOf = (state, sid) => state.visits.filter(v => v.s === sid).sort((a, b) => a.t - b.t || a.o - b.o);
  // the reference of a series: the one chosen, else the first visit
  function refOf(state, sid) { const list = visitsOf(state, sid), s = state.series.find(x => x.id === sid); return (s && list.find(v => v.id === s.ref)) || list[0] || null; }
  // the transform of a visit to the reference: itself is identity; one without a fit is taken as it is
  const xOf = (v, ref) => (!v || !ref || v.id === ref.id ? ID_X : v.x || ID_X);
  // a new reference: every visit's transform through the old one, so that nothing moves
  function reRef(state, sid, id, now) {
    const s = state.series.find(x => x.id === sid), list = visitsOf(state, sid), old = refOf(state, sid), nw = list.find(v => v.id === id);
    if (!s || !nw || !old || nw.id === old.id) return false;
    const to = xOf(nw, old);                         // u_new = to(u_old)  →  u_old = inv(to)(u_new)
    const inv = invert(to);
    list.forEach(v => { const x = v.id === old.id ? inv : v.id === nw.id ? null : compose(xOf(v, old), inv); if (x) v.x = cleanX(x) || Object.assign({}, ID_X); else delete v.x; v.u = Math.max(now, v.u + 1); });
    s.ref = nw.id; s.u = Math.max(now, s.u + 1);
    return true;
  }
  const bytesText = b => (b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB');

  const Model = {
    small, resize, half, blur, sobel, field, pyramid, score, coarse, refine, align, tracker, track, advise, STRICT,
    ID_X, cleanX, fwd, back, compose, invert, place, footprint, clip, area, crop, inPoly, fromPoints, pinch,
    stats, even, targets, outline, palette, indexer, lzw, gif, exif, exifDate, dateText, days, spanText, addMonths, nextDue, dueText, EVERY,
    clean, merge, trim, visitsOf, refOf, xOf, reRef, bytesText
  };

  // ---- as a worker: the heavy work off the page --------------------------------------------------
  if (WORKER) {
    let T = null;
    self.onmessage = e => {
      const m = e.data || {};
      try {
        if (m.do === 'align') { const ref = { g: new Float32Array(m.ref), w: m.rw, h: m.rh }, mov = { g: new Float32Array(m.mov), w: m.mw, h: m.mh }; self.postMessage({ id: m.id, x: align(ref, mov, { from: m.from }) }); }
        else if (m.do === 'ref') { T = tracker({ g: new Float32Array(m.g), w: m.w, h: m.h }, m.size); self.postMessage({ id: m.id, ok: true }); }
        else if (m.do === 'track') { self.postMessage({ id: m.id, m: T ? track(T, { g: new Float32Array(m.g), w: m.w, h: m.h }) : null }); }
        else if (m.do === 'gif') { const out = gif(m.frames.map(f => ({ rgba: new Uint8ClampedArray(f.buf), delay: f.delay })), m.w, m.h); self.postMessage({ id: m.id, buf: out.buffer }, [out.buffer]); }
      } catch (er) { self.postMessage({ id: m.id, error: String(er && er.message || er) }); }
    };
    return;
  }
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined' || !K) return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('cameramatch.css');
  const ID = 'cameramatch', IMG = 'cade-cameramatch-img:', TH = 'cade-cameramatch-th:', WORKER_URL = Cade.asset('cameramatch.js');
  const store = Cade.idbStore, DAY = 864e5;
  const MODES = [['slider', 'Slider'], ['side', 'Side'], ['fade', 'Fade'], ['all', 'All'], ['lapse', 'Lapse']];
  const OVER = [['fade', 'Fade'], ['edges', 'Edges'], ['split', 'Split'], ['blink', 'Blink'], ['diff', 'Diff']];
  const EDGE = [['lime', 'Green', [128, 255, 96]], ['pink', 'Pink', [255, 92, 205]], ['cyan', 'Cyan', [80, 225, 255]], ['yellow', 'Yellow', [255, 222, 50]], ['white', 'White', [255, 255, 255]]];
  const NAMES = ['Balcony', 'Garden', 'House front', 'Beard', 'Desk', 'Window plant', 'Haircut', 'Street corner', 'Kitchen', 'Workshop'];
  const SPEEDS = [[0.5, '½×'], [1, '1×'], [2, '2×'], [4, '4×']];
  const pause = () => new Promise(r => setTimeout(r, 0));
  const blobOf = v => (v && v.buf ? new Blob([v.buf], { type: v.type || 'image/jpeg' }) : null);
  const NOT_KEPT = 'Not kept on this device';
  async function keep(key, blob, extra) { const buf = await blob.arrayBuffer(); if (await store.set(key, Object.assign({ type: blob.type, buf }, extra || {})) === false) throw new Error(NOT_KEPT); return buf.byteLength; }
  // An <img>, not createImageBitmap(): drawn small, it is also decoded small on an iPhone; the photo's own
  // orientation is applied when it is drawn (image-orientation: from-image), and the copy we keep has none left to apply.
  function decode(blob) { return new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('not a picture')); }; i.src = u; }); }
  const sizeOf = im => [im.naturalWidth || im.videoWidth || im.width || 1, im.naturalHeight || im.videoHeight || im.height || 1];
  function canvasFor(src, max, w0, h0) {
    const [w, h] = w0 ? [w0, h0] : sizeOf(src), k = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, cv.width, cv.height); return cv;
  }
  const free = cv => { if (cv && cv.getContext) { cv.width = cv.height = 0; } };      // Safari counts the canvases that are still there
  const jpegOf = (cv, q, type) => new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('no picture'))), type || 'image/jpeg', q || 0.88));
  function grayOf(src, max) { const cv = canvasFor(src, max), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), g = Model.small(d.data, cv.width, cv.height, max); free(cv); return g; }
  const fileName = s => String(s || 'series').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'series';
  const isoDay = t => { const d = new Date(t); return d.getFullYear() + '-' + K.pad(d.getMonth() + 1) + '-' + K.pad(d.getDate()); };

  // ---- the heavy work: in a worker, or on the page when there is none --------------------------------
  let worker = null, noWorker = false, answered = false, ask = 0, localT = null; const waiting = {};
  function work(msg, transfer) {
    if (!worker && !noWorker) {
      try {
        worker = new Worker(WORKER_URL);
        worker.onmessage = e => { answered = true; const m = e.data || {}, w = waiting[m.id]; if (!w) return; delete waiting[m.id]; if (m.error) w.no(new Error(m.error)); else w.ok(m); };
        worker.onerror = () => { noWorker = true; try { worker.terminate(); } catch (e) {} worker = null; const list = Object.values(waiting); Object.keys(waiting).forEach(k => delete waiting[k]); list.forEach(w => local(w.msg).then(w.ok, w.no)); };
      } catch (e) { noWorker = true; worker = null; }
    }
    if (!worker) return local(msg);
    const id = ++ask;
    return new Promise((ok, no) => { waiting[id] = { ok, no, msg }; msg.id = id; worker.postMessage(msg, answered ? transfer || [] : []); });
  }
  async function local(m) {
    await pause();
    if (m.do === 'align') return { x: Model.align({ g: new Float32Array(m.ref), w: m.rw, h: m.rh }, { g: new Float32Array(m.mov), w: m.mw, h: m.mh }, { from: m.from }) };
    if (m.do === 'ref') { localT = Model.tracker({ g: new Float32Array(m.g), w: m.w, h: m.h }, m.size); return { ok: true }; }
    if (m.do === 'track') return { m: localT ? Model.track(localT, { g: new Float32Array(m.g), w: m.w, h: m.h }) : null };
    if (m.do === 'gif') return { buf: Model.gif(m.frames.map(f => ({ rgba: new Uint8ClampedArray(f.buf), delay: f.delay })), m.w, m.h).buffer };
    return {};
  }
  const stopWorker = () => { if (worker) { try { worker.terminate(); } catch (e) {} worker = null; } Object.keys(waiting).forEach(k => { waiting[k].no(new Error('closed')); delete waiting[k]; }); };

  // ---- the made-up series: a window sill whose plant grows, photographed now and then, never quite from the same spot
  function drawSample(g, W, H, i, n, month) {
    const grow = (i + 1) / n;
    const sky = [['#9fb6c9', '#d9e1e6'], ['#8fa6bd', '#cdd8e0'], ['#7f97b0', '#c4d1dc'], ['#8eb0cf', '#dbe6ee'], ['#79a9d8', '#d7e9f6'], ['#5f9ad6', '#cfe5f7'], ['#4d90d8', '#c9e4fa'], ['#3f8ade', '#c6e4fb']][i % 8];
    const u = W / 100;
    g.fillStyle = '#d9cbb6'; g.fillRect(0, 0, W, H);
    let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // the window
    const wx = 18 * u, wy = 8 * u, ww = 52 * u, wh = 44 * u;
    g.fillStyle = '#f3efe7'; g.fillRect(wx - 2.2 * u, wy - 2.2 * u, ww + 4.4 * u, wh + 4.4 * u);
    gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = 'rgba(255,255,255,.75)';
    [[0.25, 0.3, 7], [0.62, 0.22, 9], [0.8, 0.45, 5]].forEach(([cx, cy, r], k) => { for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(wx + ww * cx + (j - 1.5) * r * 0.55 * u, wy + wh * cy + (j % 2) * 0.8 * u, r * 0.45 * u, r * 0.28 * u, 0, 0, 7); g.fill(); } });
    g.fillStyle = '#6f7d68'; g.beginPath(); g.moveTo(wx, wy + wh); for (let x = 0; x <= 20; x++) g.lineTo(wx + ww * x / 20, wy + wh * (0.82 - 0.06 * Math.abs(Math.sin(x * 1.7)) - (x % 5 === 2 ? 0.08 : 0))); g.lineTo(wx + ww, wy + wh); g.fill();
    g.fillStyle = '#f3efe7'; g.fillRect(wx + ww / 2 - 1.1 * u, wy, 2.2 * u, wh); g.fillRect(wx, wy + wh * 0.45 - 1.1 * u, ww, 2.2 * u);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.35 * u; g.strokeRect(wx, wy, ww, wh);
    // the sill
    g.fillStyle = '#9b6b43'; g.fillRect(4 * u, wy + wh + 2.2 * u, 80 * u, 5 * u); g.fillStyle = '#7e5432'; g.fillRect(4 * u, wy + wh + 7.2 * u, 80 * u, 1.6 * u);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(4 * u, wy + wh + 8.8 * u, 80 * u, 3 * u);
    // a calendar on the wall: the month in big letters
    const cx = 76 * u, cy = 12 * u;
    g.fillStyle = '#fbfaf6'; g.fillRect(cx, cy, 18 * u, 22 * u); g.fillStyle = '#c4473a'; g.fillRect(cx, cy, 18 * u, 6 * u);
    g.fillStyle = '#fff'; g.font = '700 ' + 3.6 * u + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Model.dateText(Date.UTC(2026, month, 2)).split(' ')[0].toUpperCase(), cx + 9 * u, cy + 3.1 * u);
    g.fillStyle = '#8a8a8a'; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) g.fillRect(cx + (2 + c * 3.1) * u, cy + (8.5 + r * 3.2) * u, 1.8 * u, 1.6 * u);
    g.fillStyle = '#5b4a3a'; g.beginPath(); g.arc(cx + 9 * u, cy - 1.2 * u, 0.7 * u, 0, 7); g.fill();
    // a mug
    const mx = 62 * u, my = wy + wh + 2.2 * u;
    g.fillStyle = '#3f6e8c'; K.rr(g, mx, my - 7 * u, 6 * u, 7 * u, 0.8 * u); g.fill(); g.strokeStyle = '#3f6e8c'; g.lineWidth = 1.1 * u; g.beginPath(); g.arc(mx + 6.4 * u, my - 3.8 * u, 1.7 * u, -1.4, 1.4); g.stroke();
    // the pot and the plant
    const px = 34 * u, py = wy + wh + 2.2 * u;
    g.fillStyle = '#c26a3d'; g.beginPath(); g.moveTo(px - 7 * u, py - 10 * u); g.lineTo(px + 7 * u, py - 10 * u); g.lineTo(px + 5.2 * u, py); g.lineTo(px - 5.2 * u, py); g.fill();
    g.fillStyle = '#a95731'; g.fillRect(px - 7.6 * u, py - 11.6 * u, 15.2 * u, 2.4 * u);
    const r = K.rng('sill'), stems = 3 + Math.round(grow * 4), top = py - 11 * u;
    for (let s = 0; s < stems; s++) {
      const lean = (s - (stems - 1) / 2) * 0.32 + (r() - 0.5) * 0.2, len = (10 + 26 * grow) * u * (0.6 + 0.4 * r()), ex = px + Math.sin(lean) * len, ey = top - Math.cos(lean) * len;
      g.strokeStyle = '#4f7a35'; g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(px + (s - stems / 2) * 0.6 * u, top); g.quadraticCurveTo(px + Math.sin(lean) * len * 0.3, top - len * 0.6, ex, ey); g.stroke();
      const leaves = 2 + Math.round(grow * 4);
      for (let l = 0; l < leaves; l++) {
        const t = (l + 1) / (leaves + 0.5), lx = px + (ex - px) * t, ly = top + (ey - top) * t, side = l % 2 ? 1 : -1, sz = (2.2 + 2.4 * grow) * u * (0.7 + 0.3 * t);
        g.fillStyle = l % 3 ? '#5f9a3e' : '#4c8a33'; g.beginPath(); g.ellipse(lx + side * sz * 0.8, ly, sz, sz * 0.42, side * 0.6 + lean, 0, 7); g.fill();
      }
      if (grow > 0.7 && s % 2 === 0) { g.fillStyle = '#f2c94c'; g.beginPath(); g.arc(ex, ey, 1.5 * u, 0, 7); g.fill(); g.fillStyle = '#e27d3c'; g.beginPath(); g.arc(ex, ey, 0.6 * u, 0, 7); g.fill(); }
    }
    // the light of that day
    const light = [0.9, 0.82, 0.78, 0.95, 1.05, 1.1, 1.0, 1.08][i % 8];
    if (light < 1) { g.fillStyle = 'rgba(30,35,50,' + (1 - light) * 1.6 + ')'; g.fillRect(0, 0, W, H); }
    else { g.fillStyle = 'rgba(255,236,200,' + (light - 1) * 1.4 + ')'; g.fillRect(0, 0, W, H); }
    gr = g.createRadialGradient(W * 0.45, H * 0.4, W * 0.15, W * 0.5, H * 0.5, W * 0.75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  // a whole sample picture: the scene through a camera that is a little off each time
  function samplePicture(i, n, month) {
    const W = 1280, H = 960, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const sc = document.createElement('canvas'); sc.width = W; sc.height = H; drawSample(sc.getContext('2d'), W, H, i, n, month == null ? i % 12 : month);
    const r = K.rng('cam' + i), x = i ? { dx: (r() - 0.5) * 0.09, dy: (r() - 0.5) * 0.07, r: (r() - 0.5) * 0.09, k: 0.94 + r() * 0.12 } : Model.ID_X;
    const g = cv.getContext('2d'); g.fillStyle = '#d9cbb6'; g.fillRect(0, 0, W, H);
    // the scene is the reference; this picture shows it through x: draw the scene into the picture with x
    const c = Math.cos(x.r) * x.k, s = Math.sin(x.r) * x.k;
    g.setTransform(c, s, -s, c, W / 2 + x.dx * W - (c * W / 2 - s * H / 2), H / 2 + x.dy * W - (s * W / 2 + c * H / 2));
    g.drawImage(sc, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); free(sc);
    return cv;
  }

  function open() {
    const F = K.panel({
      id: ID, title: 'Camera Match', size: [960, 720], cls: 'cm', sound: true,
      head: [{ id: 'gear', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => menu(),
      help: `<p><b>Camera</b> shows the last picture over the live view. Line them up until the meter says <b>Hold it there</b>, then take the picture.</p>
        <p>Below the camera: <b>Fade</b>, <b>Edges</b> (outlines of the old picture), <b>Split</b>, <b>Blink</b> and <b>Diff</b>. Drag the slider for how strong it shows.</p>
        <p><b>Align</b> fits a visit to the first one: <b>Auto</b>, by hand with two fingers (move, pinch, turn), or by two pairs of <b>Points</b>. The picture itself is never changed.</p>
        <p>In the strip, a tap moves the nearer end of the comparison there; a tap on <b>Before</b> or <b>After</b> opens that visit.</p>
        <p>Pictures stay on this device. Other devices see small previews.</p>
        <p><kbd>Space</kbd> take the picture &nbsp; <kbd>←</kbd> <kbd>→</kbd> slider &nbsp; <kbd>1</kbd>–<kbd>5</kbd> views &nbsp; <kbd>Esc</kbd> back</p>`,
      helpTitle: 'How it works',
      keys, back: () => goBack(), layout: () => fit(),
      pause: () => { if (lapse.L) lapse.L.stop(); }, resume: () => { if (view === 'camera' && cam.L) cam.L.start(); if (view === 'series' && lapse.play && lapse.L) lapse.L.start(); },
      close: () => { endCamera(); stopWorker(); urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); pics.forEach(p => p.then(free, () => {})); pics.clear(); lapseFree(); }
    });
    if (!F) return;
    const DEV = (() => { let d = Cade.store.get('cade-cameramatch-dev'); if (!d) { d = K.uid().slice(0, 12); Cade.store.set('cade-cameramatch-dev', d); } return d; })();
    const D = F.follow(K.data(ID, { clean: Model.clean, merge: Model.merge }), () => { if (view === 'home' || view === 'series') show(view); });
    const P = K.prefs(ID, { ser: '', view: 'series', mode: 'slider', over: 'fade', alpha: 0.5, grid: 1, level: 0, timer: 0, front: 0, auto: 0, strict: 'normal', edge: 'lime', vert: 0, mix: 0.5, speed: 1, evenLight: 1, mirror: 1, size: 2560, awake: 1, big: 0, a: '', b: '' });
    let view = 'home', sid = P.ser, busy = false;
    const have = new Set(), urls = new Map(), pics = new Map();
    const now = () => Date.now();
    const series = () => D.state.series.find(s => s.id === sid) || null;
    const visits = () => Model.visitsOf(D.state, sid);
    const refV = () => Model.refOf(D.state, sid);
    const touch = row => { row.u = Math.max(now(), (row.u || 0) + 1); };
    const nextO = rows => rows.reduce((m, x) => Math.max(m, x.o || 0), 0) + 1;
    const live = (rows, id) => rows.find(r => r.id === id);
    F.root.classList.toggle('cm-big', !!P.big);

    // ---- pictures of this device ----
    const ready = store.keys().then(ks => { ks.forEach(k => { if (k.startsWith(IMG)) have.add(k.slice(IMG.length)); }); }, () => {});
    // a picture for the screen (at most 1600 px), kept for a while
    function pic(id) {
      if (pics.has(id)) { const p = pics.get(id); pics.delete(id); pics.set(id, p); return p; }
      const pr = store.get(IMG + id).then(v => { const b = blobOf(v); if (!b) throw new Error('missing'); return decode(b); }).then(im => { const cv = canvasFor(im, 1600); im.src = ''; return cv; });
      pics.set(id, pr); pr.catch(() => pics.delete(id));
      // six at most; the ones on the screen are never let go, and one that goes is loaded again when it is wanted
      const shown = view === 'align' ? [refV(), { id: al.id }] : pair();
      while (pics.size > 6) {
        const k = [...pics.keys()].find(x => x !== id && !shown.some(v => v && v.id === x)); if (!k) break;
        pics.get(k).then(free, () => {}); pics.delete(k); scr.delete(k);
      }
      return pr;
    }
    const full = id => store.get(IMG + id).then(v => { const b = blobOf(v); if (!b) throw new Error('missing'); return b; });
    async function thumbURL(v) {
      if (urls.has(v.id)) return urls.get(v.id);
      if (have.has(v.id)) { const t = await store.get(TH + v.id).catch(() => null), b = blobOf(t); if (b && F.open) { const u = URL.createObjectURL(b); urls.set(v.id, u); return u; } }
      return v.thumb || '';
    }
    const bytesOf = list => list.reduce((s, v) => s + (have.has(v.id) ? v.bytes || 0 : 0), 0);

    // ---- a new visit from a camera frame, a photo or a made-up picture ----
    async function addPicture(s, src, meta) {
      meta = meta || {};
      const big = canvasFor(src, P.size), blob = await jpegOf(big, 0.88), th = canvasFor(big, 320), tb = await jpegOf(th, 0.8), tiny = canvasFor(big, 64);
      const v = { id: K.uid(), u: now(), o: nextO(D.state.visits), s: s.id, t: meta.t || now(), dev: DEV, w: big.width, h: big.height, note: '', fit: '', bytes: blob.size + tb.size, thumb: tiny.toDataURL('image/jpeg', 0.6) };
      if (meta.tilt) v.tilt = meta.tilt; if (meta.head != null) v.head = meta.head; if (meta.zoom) v.zoom = meta.zoom;
      if (meta.x) { v.x = meta.x; v.fit = 'auto'; }
      try { await keep(IMG + v.id, blob, { w: big.width, h: big.height }); await keep(TH + v.id, tb); } finally { free(th); free(tiny); }
      have.add(v.id); pics.set(v.id, Promise.resolve(canvasFor(big, 1600))); free(big);
      D.state.visits.push(Model.clean({ series: [s], visits: [v] }).visits[0] || v);
      Model.trim(D.state); D.save();
      return v;
    }
    function newSeries(name) {
      const n = D.state.series.length + 1, s = { id: K.uid(), u: now(), o: nextO(D.state.series), name: name || 'Series ' + n, at: now(), every: 0, ref: '', note: '' };
      D.state.series.push(s); D.save(); sid = s.id; P.set('ser', sid); return s;
    }
    async function fromFiles(files) {
      files = (files || []).filter(f => f && (!f.type || /^image\//.test(f.type)));
      if (!files.length || busy) return;
      busy = true; let s = series(); const made = !s; if (!s) s = newSeries();
      const items = [];
      for (const f of files) { let t = f.lastModified || now(); try { const ex = Model.exif(await f.slice(0, 262144).arrayBuffer()); if (ex.date) t = ex.date; } catch (e) {} items.push([t, f]); }
      items.sort((a, b) => a[0] - b[0]);
      let n = 0;
      for (const [t, f] of items) {
        F.flash(files.length > 1 ? 'Adding ' + (n + 1) + ' of ' + files.length : 'Adding', 2500);
        try { const im = await decode(f); await addPicture(s, im, { t }); n++; } catch (e) { F.flash(e.message === NOT_KEPT ? 'No room left on this device' : 'One of them is not a picture', 1800); }
        await pause();
      }
      busy = false;
      if (!n) { if (made && !visits().length) { D.state.series = D.state.series.filter(x => x.id !== s.id); D.save(); } return; }
      const list = visits(); P.set('a', list[0].id); P.set('b', list[list.length - 1].id);
      show('series');
      if (made) nameSheet(s);
      if (list.length > 1) alignAll(true);
    }
    async function sample() {
      if (busy) return; busy = true;
      const s = newSeries('Window plant'), n = 8, start = new Date(); start.setMonth(start.getMonth() - (n - 1)); start.setHours(10, 20, 0, 0);
      show('series');
      for (let i = 0; i < n; i++) { F.flash('Making picture ' + (i + 1) + ' of ' + n, 2000); const t = Model.addMonths(start.getTime(), i) + i * 37 * 60000, cv = samplePicture(i, n, new Date(t).getMonth()); try { await addPicture(s, cv, { t }); } catch (e) {} free(cv); await pause(); }
      busy = false; const list = visits(); if (list.length) { P.set('a', list[0].id); P.set('b', list[list.length - 1].id); }
      show('series'); alignAll(true);
    }

    // ---- aligning in the background: each visit to the reference ----
    let aligning = null;
    async function fitOne(v, ref, from) {
      const a = await pic(ref.id), b = await pic(v.id), ga = grayOf(a, 384), gb = grayOf(b, 384);
      const r = await work({ do: 'align', ref: ga.g.buffer, rw: ga.w, rh: ga.h, mov: gb.g.buffer, mw: gb.w, mh: gb.h, from }, [ga.g.buffer, gb.g.buffer]);
      return r.x;
    }
    async function alignAll(quiet, every) {
      if (aligning) return; const ref = refV(); if (!ref || !have.has(ref.id)) return;
      const todo = visits().filter(v => v.id !== ref.id && have.has(v.id) && (every || !v.fit));
      if (!todo.length) { if (!quiet) F.flash('All fitted'); return; }
      aligning = { n: 0, of: todo.length, s: sid }; drawStatus();
      let weak = 0;
      for (const v of todo) {
        if (!F.open || aligning.s !== sid) break;
        try { const x = await fitOne(v, ref); const row = live(D.state.visits, v.id); if (row && x.score > 0.12) { row.x = Model.cleanX(x) || Model.ID_X; row.fit = 'auto'; touch(row); D.saveSoon(); } else weak++; } catch (e) { weak++; }
        aligning.n++; drawStatus(); lapseFree(); if (view === 'series') draw();
      }
      aligning = null; D.save(); drawStatus(); if (view === 'series') { stripDraw(); draw(); }
      if (!F.open) return;
      if (weak) F.flash(K.plural(weak, 'visit') + ' to fit by hand', 2200); else if (!quiet) F.flash('Fitted');
    }

    // =====================================================================
    // Pages
    // =====================================================================
    function show(name) {
      if (view === 'camera' && name !== 'camera') endCamera();
      if (lapse.L && name !== 'series') { lapse.L.stop(); lapse.play = false; }
      if (name === 'series' && !series()) name = 'home';
      view = name; P.set('view', name === 'camera' || name === 'align' ? 'series' : name);
      F.root.classList.toggle('cm-full', name === 'camera');
      F.qa('.cm-page, .ck-coach').forEach(n => n.remove()); F.unsheet();
      const page = K.el('div', { class: 'cm-page cm-' + name });
      F.root.prepend(page);
      ({ home, series: seriesPage, camera: cameraPage, align: alignPage })[name](page);
      seatTips();
    }
    function goBack() {
      if (view === 'camera') { show('series'); return true; }
      if (view === 'align') { leaveAlign(); return true; }
      if (view === 'series') { show('home'); return true; }
      return false;
    }
    function fit() { seatTips(); if (view === 'series') { sizeStage(); draw(); } else if (view === 'align') { sizeStage(); alDraw(); } else if (view === 'camera') camSize(); }
    // tips and flashes over the pictures, not over the controls
    function seatTips() {
      const st = F.q('.cm-page > .cm-stage'), s = F.root.style;
      if (!st || view === 'camera') { ['--cm-sx', '--cm-sb', '--cm-sw'].forEach(k => s.removeProperty(k)); return; }
      const R = F.root.getBoundingClientRect(), S = st.getBoundingClientRect();
      s.setProperty('--cm-sx', Math.round(S.left - R.left + S.width / 2) + 'px'); s.setProperty('--cm-sb', Math.round(R.bottom - S.bottom + 14) + 'px'); s.setProperty('--cm-sw', Math.round(S.width - 24) + 'px');
    }

    // ---- home: the series ----
    function home(page) {
      const list = D.state.series.slice().sort((a, b) => lastT(b) - lastT(a));
      if (!list.length) {
        page.innerHTML = `<div class="ck-empty cm-first">${ART}<b>Same spot, another day</b>
          <div class="cm-start"><button class="ck-b go" data-do="camera">${K.icon('camera')}Take the first picture</button><button class="ck-b" data-do="photos">${K.icon('image')}Choose photos</button><button class="ck-b bare" data-do="sample">Try it with sample pictures</button></div></div>`;
      } else {
        const all = D.state.visits, here = bytesOf(all);
        page.innerHTML = `<div class="cm-top"><b class="ck-h">Series</b><span class="ck-dim">${K.plural(all.length, 'picture')}${here ? ' · ' + Model.bytesText(here) + ' here' : ''}</span></div>
          <div class="ck-scroll"><div class="cm-cards">${list.map(s => { const vs = Model.visitsOf(D.state, s.id), due = Model.nextDue(lastT(s), s.every), late = due && due <= now();
            return `<button class="cm-card" data-ser="${K.esc(s.id)}"><span class="cm-pic"><img alt="" data-th="${vs.length ? K.esc(vs[vs.length - 1].id) : ''}"><img alt="" data-th="${vs.length > 1 ? K.esc(vs[0].id) : ''}" class="cm-old"></span><span class="cm-ct"><b class="ck-cut">${K.esc(s.name)}</b><small>${K.plural(vs.length, 'visit')}${vs.length > 1 ? ' · ' + Model.spanText(vs[0].t, vs[vs.length - 1].t) : ''}</small>${due ? `<em class="${late ? 'late' : ''}">${K.icon('bell')}${Model.dueText(due, now())}</em>` : ''}</span></button>`; }).join('')}</div></div>
          <div class="ck-bar"><button class="ck-tool" data-do="photos">${K.icon('image')}Photos</button><button class="ck-tool go" data-do="camera">${K.icon('camera')}New series</button><button class="ck-tool" data-do="sample">${K.icon('layers')}Sample</button></div>`;
        page.querySelectorAll('img[data-th]').forEach(img => { const v = live(D.state.visits, img.dataset.th); if (!v) { img.remove(); return; } thumbURL(v).then(u => { if (u) img.src = u; else img.remove(); }); });
      }
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.ser) { sid = b.dataset.ser; P.set('ser', sid); pickPair(); show('series'); return; }
        if (b.dataset.do === 'camera') { sid = ''; startCamera(true); }
        else if (b.dataset.do === 'photos') { sid = ''; K.pick({ accept: 'image/*', many: true }).then(fromFiles); }
        else if (b.dataset.do === 'sample') sample();
      });
    }
    const lastT = s => { const vs = Model.visitsOf(D.state, s.id); return vs.length ? vs[vs.length - 1].t : s.at; };
    const ART = `<svg class="cm-art" viewBox="0 0 120 90" aria-hidden="true"><rect x="10" y="16" width="62" height="46" rx="5" fill="none" stroke="currentColor" stroke-width="3" opacity=".45"/><rect x="40" y="30" width="66" height="48" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="73" cy="54" r="12" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="73" cy="54" r="4.5" fill="currentColor"/><path d="M50 30v-5h12v5" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`;

    // a sound pair to compare: the chosen ones if they are still there, else the first and the last
    function pickPair() {
      const list = visits(); if (!list.length) return;
      let a = list.find(v => v.id === P.a), b = list.find(v => v.id === P.b);
      if (!a || !b || a.id === b.id) { a = list[0]; b = list[list.length - 1]; }
      if (a.t > b.t) [a, b] = [b, a];
      P.set('a', a.id); P.set('b', b.id);
    }

    // ---- the series: before and after ----
    let C = null, stage = null, drag = null;
    const scr = new Map();                                 // id → a picture for the screen, when it has come
    const thIm = new Map();                                // id → the small picture, for the strip and All
    const noTh = new Set();                                // the ones without a small picture
    let redrawSoon = 0;
    const redraw = () => { if (redrawSoon) return; redrawSoon = requestAnimationFrame(() => { redrawSoon = 0; if (view === 'series') draw(); else if (view === 'align') alDraw(); }); };
    F.off(() => { if (redrawSoon) cancelAnimationFrame(redrawSoon); });
    function screenOf(v) {
      if (!v) return null;
      if (scr.has(v.id)) return scr.get(v.id);
      scr.set(v.id, null);
      if (have.has(v.id)) pic(v.id).then(cv => { if (!F.open) return; scr.set(v.id, cv); redraw(); }, () => { scr.delete(v.id); have.delete(v.id); tinyOf(v); });
      else tinyOf(v);
      return null;
    }
    function tinyOf(v) { if (!v.thumb) return; const i = new Image(); i.onload = () => { if (!F.open) return; i.tiny = true; scr.set(v.id, i); redraw(); }; i.src = v.thumb; }
    function thumbOf(v) {
      if (thIm.has(v.id)) return thIm.get(v.id);
      thIm.set(v.id, null);
      thumbURL(v).then(u => { if (!F.open) return; if (!u) { noTh.add(v.id); redraw(); return; } const i = new Image(); i.onload = () => { if (!F.open) return; thIm.set(v.id, i); redraw(); }; i.src = u; });
      return null;
    }
    // what the pictures share: the crop, in units of the reference
    function region(list) {
      const ref = refV(); if (!ref) return { x0: -0.5, y0: -0.375, x1: 0.5, y1: 0.375 };
      const hr = (ref.h || 3) / (ref.w || 4), c = Model.crop(hr, list.map(v => ({ x: Model.xOf(v, ref), hv: (v.h || 3) / (v.w || 4) })));
      return c && c.x1 - c.x0 > 0.15 ? c : { x0: -0.5, y0: -hr / 2, x1: 0.5, y1: hr / 2 };
    }
    // a region shown inside a box of the canvas: where the reference's units land
    function frameIn(c, bx, by, bw, bh) {
      const rw = c.x1 - c.x0, rh = c.y1 - c.y0, Dk = Math.min(bw / rw, bh / rh), w = rw * Dk, h = rh * Dk, l = bx + (bw - w) / 2, t = by + (bh - h) / 2;
      return { l, t, w, h, D: Dk, cx: l - c.x0 * Dk, cy: t - c.y0 * Dk };
    }
    function paint(g, v, G, clip, alpha) {
      const im = screenOf(v), ref = refV(); if (!im || !ref || !im.width) return false;
      const [iw, ih] = sizeOf(im), m = Model.place(Model.xOf(v, ref), iw, ih, G.cx, G.cy, G.D), k = C.k;
      g.save(); g.beginPath(); g.rect(clip[0], clip[1], clip[2], clip[3]); g.clip();
      g.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] * k, m[5] * k);
      if (alpha != null) g.globalAlpha = alpha;
      g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0);
      g.restore();
      if (im.tiny && !alpha) { g.save(); g.font = '600 12px ' + K.colors().font; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.55)'; const tw = Math.min(clip[2] - 16, 250); K.rr(g, clip[0] + clip[2] / 2 - tw / 2, clip[1] + clip[3] - 34, tw, 24, 12); g.fill(); g.fillStyle = '#fff'; g.fillText('On the device it was taken with', clip[0] + clip[2] / 2, clip[1] + clip[3] - 18, tw - 12); g.restore(); }
      return true;
    }
    const pair = () => { const list = visits(), a = list.find(v => v.id === P.a) || list[0], b = list.find(v => v.id === P.b) || list[list.length - 1]; return [a, b]; };

    function seriesPage(page) {
      const s = series(), list = visits();
      pickPair();
      const n = list.length, many = n > 1, mode = many ? P.mode : 'one';
      page.innerHTML = `
        <div class="cm-head"><button class="ck-b bare sq" data-do="back" aria-label="All series">${K.icon('prev')}</button><button class="cm-title" data-do="rename"><b class="ck-cut">${K.esc(s.name)}</b><small class="ck-cut cm-sub"></small></button></div>
        ${many ? `<div class="ck-seg cm-modes" role="tablist">${MODES.map(([k, l], i) => `<button data-mode="${k}" aria-pressed="${k === mode}" title="${l} (${i + 1})">${l}</button>`).join('')}</div>` : ''}
        <div class="cm-stage ck-hold">${n ? '<canvas></canvas>' : `<div class="ck-empty cm-first">${ART}<div class="cm-start"><button class="ck-b go" data-do="camera">${K.icon('camera')}Take the first picture</button><button class="ck-b" data-do="photos">${K.icon('image')}Choose photos</button></div></div>`}<span class="cm-lab a"></span><span class="cm-lab b"></span><span class="cm-lab c"></span></div>
        <div class="cm-ctl"></div>
        <div class="cm-strip" role="list"></div>
        <div class="ck-bar"><button class="ck-tool" data-do="photos">${K.icon('image')}Photos</button><button class="ck-tool go" data-do="camera">${K.icon('camera')}Camera</button><button class="ck-tool" data-do="align"${n > 1 ? '' : ' disabled'}>${K.icon('crop')}Align</button><button class="ck-tool" data-do="share"${n ? '' : ' disabled'}>${K.icon('share')}Share</button></div>`;
      stage = page.querySelector('.cm-stage');
      const cv = page.querySelector('canvas'); C = cv ? F.canvas(cv) : null;
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.mode) { setMode(b.dataset.mode); return; }
        if (b.dataset.v) { stripTap(b.dataset.v); return; }
        ({ back: () => show('home'), rename: () => nameSheet(series()), camera: () => startCamera(), photos: () => K.pick({ accept: 'image/*', many: true }).then(fromFiles), align: () => openAlign(), share: () => shareSheet(), play: () => lapseToggle(), vert: () => { P.set('vert', P.vert ? 0 : 1); ctl(); draw(); }, swap: () => { const [a, b] = pair(); if (a && b) { P.set('a', b.id); P.set('b', a.id); draw(); stripDraw(); } }, even: () => { P.set('evenLight', P.evenLight ? 0 : 1); lapseFree(); ctl(); draw(); } }[b.dataset.do] || (() => {}))();
      });
      if (C) F.off(K.drag(cv, { down: stageDown, move: stageMove, up: stageUp }));
      ctl(); stripDraw(); drawStatus(); sizeStage(); draw();
      if (many && mode === 'slider') F.coach(K.coarse() ? 'Drag the line across' : 'Drag the line, or use ← and →', 'cm-slider');
    }
    function setMode(m) {
      if (!MODES.some(x => x[0] === m)) return;
      P.set('mode', m); if (m !== 'slider') F.qa('.ck-coach').forEach(n => n.remove()); F.qa('.cm-modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
      if (m !== 'lapse' && lapse.L) { lapse.L.stop(); lapse.play = false; }
      ctl(); stripDraw(); draw();
      if (m === 'lapse' && !lapse.play) lapseToggle();
    }
    function sizeStage() { if (!C || !stage) return; C.size(stage.clientWidth, stage.clientHeight); }
    function drawStatus() {
      const sub = F.q('.cm-sub'); if (!sub || view !== 'series') return;
      const s = series(), list = visits(); if (!s) return;
      const due = Model.nextDue(list.length ? list[list.length - 1].t : 0, s.every), b = bytesOf(list);
      sub.textContent = aligning && aligning.s === sid ? 'Fitting ' + Math.min(aligning.n + 1, aligning.of) + ' of ' + aligning.of + '…' : [K.plural(list.length, 'visit'), b ? Model.bytesText(b) : '', Model.dueText(due, now())].filter(Boolean).join(' · ');
    }
    function ctl() {
      const box = F.q('.cm-ctl'); if (!box) return;
      const m = visits().length > 1 ? P.mode : 'one';
      box.dataset.mode = m;
      box.innerHTML = m === 'slider' ? `<button class="ck-b sm" data-do="vert" aria-pressed="${!!P.vert}">${K.icon(P.vert ? 'down' : 'right')}${P.vert ? 'Up and down' : 'Side to side'}</button><button class="ck-b sm" data-do="swap">${K.icon('swap')}Swap</button>`
        : m === 'fade' ? `<span class="ck-k">Before</span><input class="ck-range" type="range" min="0" max="1" step="0.01" value="${P.mix}" aria-label="Before and after"><span class="ck-k">After</span>`
        : m === 'lapse' ? `<button class="ck-b sm sq" data-do="play" aria-label="${lapse.play ? 'Pause' : 'Play'}">${K.icon(lapse.play ? 'pause' : 'play')}</button><div class="ck-seg cm-speed">${SPEEDS.map(([v, l]) => `<button data-speed="${v}" aria-pressed="${v === P.speed}">${l}</button>`).join('')}</div><button class="ck-b sm" data-do="even" aria-pressed="${!!P.evenLight}" title="Even out the light">${K.icon('sun')}Even</button>`
        : m === 'side' ? `<button class="ck-b sm" data-do="swap">${K.icon('swap')}Swap</button>`
        : '';
      const r = box.querySelector('.ck-range'); if (r) r.addEventListener('input', () => { P.set('mix', +r.value); draw(); });
      box.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => { P.set('speed', +b.dataset.speed); box.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
    }
    function stripDraw() {
      const box = F.q('.cm-strip'); if (!box) return;
      const list = visits(), [a, b] = pair(), m = P.mode, ref = refV();
      box.innerHTML = list.map((v, i) => { const tag = list.length > 1 && m !== 'lapse' && m !== 'all' ? (v.id === a.id ? 'Before' : v.id === b.id ? 'After' : '') : '';
        return `<button class="cm-v${tag ? ' on' : ''}${lapse.at === i && m === 'lapse' ? ' now' : ''}" data-v="${K.esc(v.id)}" role="listitem" aria-label="${K.esc(Model.dateText(v.t, true))}${tag ? ', ' + tag : ''}"><span class="cm-vp"><img alt="">${have.has(v.id) ? '' : `<i class="cm-away" title="On another device">${K.icon('lock')}</i>`}${ref && v.id === ref.id && list.length > 1 ? '<i class="cm-ref" title="Reference">' + K.icon('flag') + '</i>' : ''}${tag ? `<i class="cm-tag">${tag}</i>` : ''}</span><small>${Model.dateText(v.t)}</small></button>`; }).join('');
      box.querySelectorAll('[data-v]').forEach(btn => { const v = live(list, btn.dataset.v); thumbURL(v).then(u => { const img = btn.querySelector('img'); if (u && img) img.src = u; }); });
      const on = box.querySelector('.now') || box.querySelector('.cm-v.on:last-of-type') || box.lastElementChild;
      if (on) { const r = on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2; box.scrollLeft = r; }
    }
    // a tap in the strip: the nearer end of the comparison moves there; a tap on an end opens that visit
    function stripTap(id) {
      const list = visits(), i = list.findIndex(v => v.id === id); if (i < 0) return;
      if (P.mode === 'lapse' && list.length > 1) { lapse.t = i; lapse.at = i; if (lapse.play) lapseToggle(); draw(); stripDraw(); return; }
      if (P.mode === 'all' || list.length < 2) { visitSheet(list[i]); return; }
      const [a, b] = pair(), ia = list.indexOf(a), ib = list.indexOf(b);
      if (i === ia || i === ib) { visitSheet(list[i]); return; }
      if (Math.abs(i - ia) <= Math.abs(i - ib) && i < ib) P.set('a', id); else P.set('b', id);
      pickPair(); F.play('tap'); stripDraw(); draw();
    }
    const lab = (cls, text, x, y, al) => { const n = F.q('.cm-lab.' + cls); if (!n) return; n.hidden = !text; if (!text) return; n.textContent = text; n.style.left = x + 'px'; n.style.top = y + 'px'; n.dataset.al = al || 'l'; };

    // the picture on the stage
    let split = 0.5;
    function draw() {
      if (!C || view !== 'series') return;
      if (stage && (C.w !== stage.clientWidth || C.h !== stage.clientHeight)) sizeStage();
      const g = C.clear(), W = C.w, H = C.h, list = visits(); if (!list.length) return;
      g.fillStyle = '#0f1012'; g.fillRect(0, 0, W, H);
      ['a', 'b', 'c'].forEach(c => lab(c, ''));
      const m = list.length > 1 ? P.mode : 'one', [a, b] = pair();
      if (m === 'one') { const G = frameIn(region([list[0]]), 0, 0, W, H); paint(g, list[0], G, [G.l, G.t, G.w, G.h]); lab('a', Model.dateText(list[0].t, true), G.l + 8, G.t + 8); return; }
      if (m === 'slider') {
        const G = frameIn(region([a, b]), 0, 0, W, H), vert = !!P.vert;
        paint(g, b, G, [G.l, G.t, G.w, G.h]);
        const cut = vert ? G.t + G.h * split : G.l + G.w * split;
        paint(g, a, G, vert ? [G.l, G.t, G.w, cut - G.t] : [G.l, G.t, cut - G.l, G.h]);
        // the line and its knob
        g.save(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 6;
        g.beginPath(); if (vert) { g.moveTo(G.l, cut); g.lineTo(G.l + G.w, cut); } else { g.moveTo(cut, G.t); g.lineTo(cut, G.t + G.h); } g.stroke();
        const kx = vert ? G.l + G.w / 2 : cut, ky = vert ? cut : G.t + G.h / 2;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(kx, ky, 19, 0, 7); g.fill(); g.shadowBlur = 0;
        g.fillStyle = '#1c1d20'; const tri = (x, y, dx, dy) => { g.beginPath(); g.moveTo(x + dx * 6, y + dy * 6); g.lineTo(x - dy * 5, y + dx * 5); g.lineTo(x + dy * 5, y - dx * 5); g.fill(); };
        if (vert) { tri(kx, ky - 8, 0, -1); tri(kx, ky + 8, 0, 1); } else { tri(kx - 8, ky, -1, 0); tri(kx + 8, ky, 1, 0); }
        g.restore();
        const pre = G.w < 340 ? ['', ''] : ['Before · ', 'After · '];
        lab('a', pre[0] + Model.dateText(a.t), G.l + 8, G.t + 8);
        if (vert) lab('b', pre[1] + Model.dateText(b.t), G.l + 8, G.t + G.h - 34); else lab('b', pre[1] + Model.dateText(b.t), G.l + G.w - 8, G.t + 8, 'r');
        lab('c', Model.spanText(a.t, b.t), vert ? G.l + G.w - 8 : G.l + G.w / 2, vert ? G.t + 8 : G.t + G.h - 34, vert ? 'r' : 'c');
        return;
      }
      if (m === 'side') {
        const c = region([a, b]), wide = W >= H * ((c.x1 - c.x0) / (c.y1 - c.y0)) * 1.0, gap = 4;
        const A = wide ? frameIn(c, 0, 0, W / 2 - gap / 2, H) : frameIn(c, 0, 0, W, H / 2 - gap / 2), B = wide ? frameIn(c, W / 2 + gap / 2, 0, W / 2 - gap / 2, H) : frameIn(c, 0, H / 2 + gap / 2, W, H / 2 - gap / 2);
        paint(g, a, A, [A.l, A.t, A.w, A.h]); paint(g, b, B, [B.l, B.t, B.w, B.h]);
        lab('a', 'Before · ' + Model.dateText(a.t), A.l + 8, A.t + 8); lab('b', 'After · ' + Model.dateText(b.t), B.l + 8, B.t + 8); lab('c', Model.spanText(a.t, b.t), B.l + B.w - 8, B.t + B.h - 34, 'r');
        return;
      }
      if (m === 'fade') {
        const G = frameIn(region([a, b]), 0, 0, W, H);
        paint(g, a, G, [G.l, G.t, G.w, G.h]); paint(g, b, G, [G.l, G.t, G.w, G.h], P.mix);
        const t = a.t + (b.t - a.t) * P.mix;
        lab('a', P.mix < 0.5 ? 'Before · ' + Model.dateText(a.t) : 'After · ' + Model.dateText(b.t), G.l + 8, G.t + 8); lab('c', Math.round(P.mix * 100) + '%', G.l + G.w - 8, G.t + 8, 'r');
        return;
      }
      if (m === 'all') { drawAll(g, W, H, list); return; }
      if (m === 'lapse') { drawLapse(g, W, H, list); }
    }
    // every visit, small, in a grid, each with its date
    let cells = [];
    function drawAll(g, W, H, list) {
      const c = region(list), ar = (c.x1 - c.x0) / (c.y1 - c.y0), n = Math.min(list.length, 60);
      let best = null;
      for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), cw = (W - (cols - 1) * 4) / cols, ch = Math.min((H - (rows - 1) * 4) / rows, cw / ar), w = ch * ar; if (!best || w > best.w) best = { cols, rows, w, h: ch }; }
      const { cols, rows, w, h } = best, ox = (W - cols * w - (cols - 1) * 4) / 2, oy = (H - rows * h - (rows - 1) * 4) / 2, ref = refV(), font = K.colors().font;
      cells = [];
      list.slice(-n).forEach((v, i) => {
        const x = ox + (i % cols) * (w + 4), y = oy + Math.floor(i / cols) * (h + 4), G = frameIn(c, x, y, w, h), im = thumbOf(v) || scr.get(v.id) || (noTh.has(v.id) ? screenOf(v) : null);
        cells.push([x, y, w, h, v.id]);
        if (im) { const [iw, ih] = sizeOf(im), mtx = Model.place(Model.xOf(v, ref), iw, ih, G.cx, G.cy, G.D), k = C.k; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.setTransform(mtx[0] * k, mtx[1] * k, mtx[2] * k, mtx[3] * k, mtx[4] * k, mtx[5] * k); g.drawImage(im, 0, 0); g.restore(); }
        else { g.fillStyle = '#1d1f23'; g.fillRect(x, y, w, h); }
        if (h > 36) { g.save(); g.font = '600 12px ' + font; const t = Model.dateText(v.t), tw = g.measureText(t).width + 12; g.fillStyle = 'rgba(0,0,0,.6)'; K.rr(g, x + 4, y + h - 22, Math.min(tw, w - 8), 18, 9); g.fill(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(t, x + 10, y + h - 13, w - 20); g.restore(); }
      });
    }

    // ---- the time lapse: each visit cropped alike, with even light, then shown one after the other ----
    const lapse = { frames: null, key: '', making: false, play: false, t: 0, at: 0, L: null };
    function lapseFree() { if (lapse.frames) lapse.frames.forEach(f => { if (f && f.url) URL.revokeObjectURL(f.url); }); lapse.frames = null; lapse.key = ''; }
    async function lapseMake(list, W, H) {
      const key = sid + '|' + list.map(v => v.id + ':' + v.u).join(',') + '|' + Math.round(W) + 'x' + Math.round(H) + '|' + P.evenLight;
      if (lapse.key === key && (lapse.frames || lapse.making)) return;
      lapseFree(); lapse.key = key; lapse.making = true;
      const c = region(list), ar = (c.x1 - c.x0) / (c.y1 - c.y0), k = Math.min(2, C ? C.k : 1), fw = Math.round(Math.min(960, Math.max(W * k, 200))), fh = Math.round(fw / ar);
      const out = [], st = [];
      for (let i = 0; i < list.length; i++) {
        if (lapse.key !== key || !F.open) return;
        const cv = await renderCrop(list[i], c, fw, fh);
        if (!cv) { out.push(null); st.push(null); continue; }
        const g = cv.getContext('2d'), d = g.getImageData(0, 0, fw, fh); st.push(Model.stats(d.data, 7)); out.push({ cv, d, v: list[i] });
        lab('c', 'Preparing ' + (i + 1) + ' of ' + list.length, 8, 8); await pause();
      }
      const target = Model.targets(st.filter(Boolean));
      for (let i = 0; i < out.length; i++) {
        const f = out[i]; if (!f) continue;
        if (P.evenLight) { Model.even(f.d.data, st[i], target, 0.85); f.cv.getContext('2d').putImageData(f.d, 0, 0); }
        const b = await jpegOf(f.cv, 0.86); free(f.cv); const url = URL.createObjectURL(b), im = await decode(b).catch(() => null);
        out[i] = im ? { im, url, v: f.v, blob: b } : null; await pause();
      }
      if (lapse.key !== key) { out.forEach(f => f && URL.revokeObjectURL(f.url)); return; }
      lapse.frames = out; lapse.making = false; lab('c', ''); draw();
    }
    // a visit, fitted and cropped, w × h
    async function renderCrop(v, c, w, h, fullSize) {
      const ref = refV(); let im;
      try { im = fullSize ? await decode(await full(v.id)) : await pic(v.id); } catch (e) { im = null; }
      if (!im) { im = screenOf(v); if (!im) return null; }
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'), G = frameIn(c, 0, 0, w, h), [iw, ih] = sizeOf(im), m = Model.place(Model.xOf(v, ref), iw, ih, G.cx, G.cy, G.D);
      g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
      if (fullSize) im.src = '';
      return cv;
    }
    function drawLapse(g, W, H, list) {
      lapseMake(list, W, H);
      const fr = lapse.frames, c = region(list), G = frameIn(c, 0, 0, W, H);
      if (!fr) { const v = list[Math.min(list.length - 1, lapse.at)]; paint(g, v, G, [G.l, G.t, G.w, G.h]); return; }
      const n = fr.length, t = ((lapse.t % n) + n) % n, i = Math.floor(t), j = (i + 1) % n, f = t - i, e = f < 0.7 ? 0 : (f - 0.7) / 0.3, ease = e * e * (3 - 2 * e);
      const A = fr[i], B = fr[j];
      if (A) g.drawImage(A.im, G.l, G.t, G.w, G.h);
      if (B && ease > 0 && j > i) { g.globalAlpha = ease; g.drawImage(B.im, G.l, G.t, G.w, G.h); g.globalAlpha = 1; }
      const at = ease > 0.5 && j > i ? j : i, v = list[at];
      if (lapse.at !== at) { lapse.at = at; F.qa('.cm-strip .cm-v').forEach((b, k) => b.classList.toggle('now', k === at)); const on = F.q('.cm-strip .now'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      lab('a', Model.dateText(v.t, true), G.l + 8, G.t + 8); lab('c', (at + 1) + ' / ' + n, G.l + G.w - 8, G.t + 8, 'r');
      // the time line
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(G.l + 10, G.t + G.h - 10, G.w - 20, 3); g.fillStyle = '#fff'; g.fillRect(G.l + 10, G.t + G.h - 10, (G.w - 20) * (n > 1 ? t / (n - 1 + 0.0001) : 1), 3);
    }
    function lapseToggle() {
      lapse.play = !lapse.play;
      if (!lapse.L) { let last = 0; lapse.L = F.loop(dt => { if (!lapse.play || view !== 'series' || P.mode !== 'lapse') { lapse.L.stop(); return; } if (!lapse.frames) { draw(); return; } const n = lapse.frames.length; lapse.t += dt * P.speed * 1.25; if (lapse.t >= n - 1 + 0.6) lapse.t = 0; if (K.still()) { const s = Math.floor(lapse.t); if (s === last) return; last = s; } draw(); }, false); }
      if (lapse.play) { if (lapse.t >= visits().length - 1) lapse.t = 0; lapse.L.start(); } else lapse.L.stop();
      const b = F.q('[data-do="play"]'); if (b) { b.innerHTML = K.icon(lapse.play ? 'pause' : 'play'); b.setAttribute('aria-label', lapse.play ? 'Pause' : 'Play'); }
    }

    // fingers on the stage: the slider's line, the fade, scrubbing the time lapse; a tap in All opens that visit
    function stageDown(p) { drag = { x: p.x, y: p.y, split, mix: P.mix, t: lapse.t, playing: lapse.play }; const m = P.mode; if (m === 'slider' && visits().length > 1) stageMove(p); if (m === 'lapse' && lapse.play) lapseToggle(); }
    function stageMove(p) {
      if (!drag) return; const m = visits().length > 1 ? P.mode : 'one';
      if (m === 'slider') { const G = frameIn(region(pair()), 0, 0, C.w, C.h); split = K.clamp(P.vert ? (p.y - G.t) / G.h : (p.x - G.l) / G.w, 0, 1); draw(); }
      else if (m === 'fade' && p.moved) { P.set('mix', K.clamp(drag.mix + p.dx / Math.max(160, C.w * 0.7), 0, 1)); const r = F.q('.cm-ctl .ck-range'); if (r) r.value = P.mix; draw(); }
      else if (m === 'lapse' && p.moved && lapse.frames) { const n = lapse.frames.length; lapse.t = K.clamp(drag.t + p.dx / Math.max(120, C.w * 0.8) * (n - 1), 0, n - 1); draw(); }
    }
    function stageUp(p) {
      const m = visits().length > 1 ? P.mode : 'one';
      if (!p.moved && m === 'all') { const c = cells.find(c => p.x >= c[0] && p.x <= c[0] + c[2] && p.y >= c[1] && p.y <= c[1] + c[3]); if (c) visitSheet(live(visits(), c[4])); }
      else if (!p.moved && m === 'lapse') lapseToggle();
      else if (!p.moved && m === 'one') { const v = visits()[0]; if (v) visitSheet(v); }
      else if (m === 'slider' && p.moved) F.coach.done();
      drag = null;
    }

    // =====================================================================
    // The camera, with the old picture over it
    // =====================================================================
    const cam = { stream: null, track: null, video: null, C: null, L: null, ov: null, edges: null, overId: '', key: '', meter: null, adv: null, inFlight: false, okRun: 0, shooting: false, count: 0, tilt: null, head: null, zoom: 0, zooms: null, err: '', meterT: 0, rect: null, armed: true, tiny: null };
    function startCamera() {
      // iOS gives the sensors only from a tap, and this is one
      if (P.level) K.motion().catch(() => {});
      show('camera');
    }
    function cameraPage(page) {
      const s = series(), list = s ? visits() : [], withPic = list.filter(v => have.has(v.id));
      if (!withPic.some(v => v.id === cam.overId)) cam.overId = withPic.length ? withPic[withPic.length - 1].id : '';
      const has = !!cam.overId;
      page.innerHTML = `
        <div class="cm-cam ck-hold"><video playsinline muted></video><canvas></canvas>
          <div class="cm-meter" hidden><span class="cm-fit"><i></i></span><b></b></div>
          <div class="cm-count" hidden></div>
          <div class="cm-msg" hidden><p></p><div class="ck-btns"><button class="ck-b go" data-do="photos">${K.icon('image')}Choose photos</button><button class="ck-b" data-do="retry">${K.icon('refresh')}Try again</button></div></div>
        </div>
        <div class="cm-camfoot">
          <div class="cm-tools">
            <button class="cm-ic" data-do="grid" aria-pressed="${!!P.grid}" title="Grid">${K.icon('grid')}</button>
            <button class="cm-ic" data-do="level" aria-pressed="${!!P.level}" title="Level">${LEVEL}</button>
            <button class="cm-ic" data-do="timer" aria-pressed="${!!P.timer}" title="Timer">${K.icon('timer')}<i>${P.timer ? P.timer + 's' : ''}</i></button>
            ${has ? `<button class="cm-ic" data-do="auto" aria-pressed="${!!P.auto}" title="Take it by itself when it fits">${K.icon('bolt')}<i>Auto</i></button><button class="cm-ic" data-do="which" title="Which old picture">${K.icon('image')}</button>` : ''}
            <button class="cm-ic" data-do="zoom" hidden title="Zoom"><b>1×</b></button>
          </div>
          ${has ? `<div class="cm-over">${OVER.map(([k, l]) => `<button data-over="${k}" aria-pressed="${k === P.over}">${l}</button>`).join('')}</div>
          <label class="cm-alpha"><span class="ck-k">Old</span><input class="ck-range" type="range" min="0" max="1" step="0.01" value="${P.alpha}" aria-label="How strong the old picture shows"></label>` : ''}
          <div class="cm-shoot"><button class="cm-ic big" data-do="close" title="Back">${K.icon('x')}</button><button class="cm-shutter" data-do="shoot" aria-label="Take the picture"><i></i></button><button class="cm-ic big" data-do="flip" title="Front or back camera">${K.icon('refresh')}</button></div>
        </div>`;
      const v = cam.video = page.querySelector('video'), cv = page.querySelector('canvas');
      cam.C = F.canvas(cv); cam.err = ''; cam.adv = null; cam.okRun = 0; cam.armed = true; cam.key = '';
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.over) { P.set('over', b.dataset.over); page.querySelectorAll('[data-over]').forEach(x => x.setAttribute('aria-pressed', x === b)); camAlphaShow(); return; }
        const tog = k => { P.set(k, P[k] ? 0 : 1); b.setAttribute('aria-pressed', !!P[k]); };
        ({ grid: () => tog('grid'), level: () => { tog('level'); if (P.level) K.motion().then(r => { if (r !== 'granted') F.flash('No tilt sensor here'); }); },
          timer: () => { P.set('timer', P.timer === 0 ? 3 : P.timer === 3 ? 10 : 0); b.setAttribute('aria-pressed', !!P.timer); b.querySelector('i').textContent = P.timer ? P.timer + 's' : ''; F.flash(P.timer ? 'Timer ' + P.timer + ' s' : 'Timer off', 800); },
          auto: () => { tog('auto'); cam.armed = true; F.flash(P.auto ? 'Takes the picture when it fits' : 'Auto off', 1200); },
          which: () => whichMenu(b), zoom: () => zoomNext(b), close: () => show(series() ? 'series' : 'home'), flip: () => { P.set('front', P.front ? 0 : 1); openStream(); },
          shoot: () => shoot(), photos: () => K.pick({ accept: 'image/*', many: true }).then(fs => { if (fs.length) fromFiles(fs); }), retry: () => openStream() }[b.dataset.do] || (() => {}))();
      });
      const al = page.querySelector('.cm-alpha input'); if (al) al.addEventListener('input', () => P.set('alpha', +al.value));
      camAlphaShow();
      // the split's line follows the finger
      F.off(K.drag(page.querySelector('.cm-cam'), { down: (p, e) => !e.target.closest('button'), move: p => { if (P.over === 'split' && cam.rect) cam.split = K.clamp((p.x - cam.rect.l) / cam.rect.w, 0.02, 0.98); else if (p.moved && cam.ov && P.over !== 'blink') { P.set('alpha', K.clamp(P.alpha - p.dy / 260, 0, 1)); const r = F.q('.cm-alpha input'); if (r) r.value = P.alpha; } } }));
      cam.split = 0.5;
      if (!cam.L) cam.L = F.loop(camDraw, false);
      openStream(); loadOverlay();
      if (P.awake) F.awake(true);
      if (P.level) F.on(window, 'deviceorientation', onTilt);
      F.coach(has ? 'Line up the old picture with the live view, then take it' : 'Take the first picture of this series', has ? 'cm-cam' : 'cm-cam0');
    }
    const LEVEL = '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="8" width="19" height="8" rx="4"/><circle cx="12" cy="12" r="2"/><path d="M8.5 8v8M15.5 8v8"/></svg>';
    function camAlphaShow() { const a = F.q('.cm-alpha'); if (a) a.hidden = P.over === 'blink' || P.over === 'split' || P.over === 'diff'; }
    function onTilt(e) {
      if (e.beta == null || e.gamma == null) return;
      const b = e.beta * RAD, gm = e.gamma * RAD, ux = -Math.sin(gm) * Math.cos(b), uy = Math.sin(b), uz = Math.cos(gm) * Math.cos(b);
      const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      let roll = Math.atan2(ux, uy) / RAD + ang; roll = ((roll + 540) % 360) - 180;
      const pitch = Math.atan2(uz, Math.hypot(ux, uy)) / RAD;
      cam.tilt = [Math.round(roll * 10) / 10, Math.round(pitch * 10) / 10];
      const h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null;
      cam.head = h == null ? null : Math.round(h);
    }
    function endCamera() {
      if (cam.stream) { cam.stream.end(); cam.stream = null; cam.track = null; }
      if (cam.L) cam.L.stop();
      if (cam.meterT) { F.stop(cam.meterT); cam.meterT = 0; }
      window.removeEventListener('deviceorientation', onTilt);
      F.awake(false); cam.count = 0; cam.shooting = false; cam.inFlight = false;
      if (cam.video) { try { cam.video.srcObject = null; } catch (e) {} cam.video = null; }
    }
    function openStream() {
      if (cam.stream) { cam.stream.end(); cam.stream = null; }
      const msg = F.q('.cm-msg'); if (msg) msg.hidden = true;
      const z = cam.overId && live(D.state.visits, cam.overId);
      F.camera(cam.video, { front: !!P.front }).then(st => {
        if (view !== 'camera') { st.end(); return; }
        cam.stream = st; cam.track = st.getVideoTracks()[0] || null; cam.err = '';
        const caps = cam.track && cam.track.getCapabilities ? cam.track.getCapabilities() : {}, zb = F.q('[data-do="zoom"]');
        if (caps && caps.zoom && caps.zoom.max > caps.zoom.min) { cam.zooms = [caps.zoom.min, 1.5, 2, 3, 5, 10].filter((x, i) => i === 0 || (x > caps.zoom.min && x <= caps.zoom.max)); if (zb) zb.hidden = false; if (z && z.zoom) setZoom(z.zoom); } else cam.zooms = null;
        cam.L.start(); if (!cam.meterT) cam.meterT = F.every(meterTick, 280);
      }, e => {
        if (view !== 'camera') return;
        cam.err = e.say || 'The camera didn’t start.';
        const m = F.q('.cm-msg'); if (m) { m.hidden = false; m.querySelector('p').textContent = cam.err; }
        cam.L.start();
      });
    }
    function setZoom(z) { if (!cam.track) return; cam.zoom = z; cam.track.applyConstraints({ advanced: [{ zoom: z }] }).catch(() => {}); const b = F.q('[data-do="zoom"] b'); if (b) b.textContent = (Math.round(z * 10) / 10) + '×'; }
    function zoomNext() { if (!cam.zooms) return; const i = cam.zooms.findIndex(x => Math.abs(x - (cam.zoom || cam.zooms[0])) < 0.05); setZoom(cam.zooms[(i + 1) % cam.zooms.length]); }
    function whichMenu(b) {
      const list = visits().filter(v => have.has(v.id)).reverse();
      F.menu(b, list.slice(0, 14).map((v, i) => ({ label: Model.dateText(v.t, true) + (i === 0 ? ' (last)' : i === list.length - 1 ? ' (first)' : ''), on: v.id === cam.overId, run: () => { cam.overId = v.id; cam.key = ''; loadOverlay(); } })));
    }
    // the old picture in the live view's shape: cropped like 'cover' when the shapes differ; its outlines; the meter's reference
    async function loadOverlay() {
      const v = cam.video; if (!cam.overId) { cam.ov = null; return; }
      if (!v || !v.videoWidth) { F.later(loadOverlay, 200); return; }
      const key = cam.overId + '|' + v.videoWidth + 'x' + v.videoHeight + '|' + P.edge; if (key === cam.key) return; cam.key = key;
      let im; try { im = await pic(cam.overId); } catch (e) { cam.ov = null; return; }
      if (view !== 'camera' || cam.key !== key) return;
      const vw = v.videoWidth, vh = v.videoHeight, k = Math.min(1, 960 / Math.max(vw, vh)), W = Math.round(vw * k), H = Math.round(vh * k);
      const ov = document.createElement('canvas'); ov.width = W; ov.height = H;
      const g = ov.getContext('2d'), [iw, ih] = sizeOf(im), sc = Math.max(W / iw, H / ih); g.drawImage(im, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc);
      const d = g.getImageData(0, 0, W, H), ec = document.createElement('canvas'); ec.width = W; ec.height = H;
      const col = (EDGE.find(e => e[0] === P.edge) || EDGE[0])[2], ed = new ImageData(Model.outline(d.data, W, H, col), W, H); ec.getContext('2d').putImageData(ed, 0, 0);
      free(cam.ov); free(cam.edges); cam.ov = ov; cam.edges = ec;
      const gr = Model.small(d.data, W, H, 112);
      cam.meter = null; work({ do: 'ref', g: gr.g.buffer, w: gr.w, h: gr.h, size: 112 }, [gr.g.buffer]).then(() => { cam.meter = key; }, () => {});
    }
    // a few times a second: how the live view and the old picture fit
    function meterTick() {
      const v = cam.video; if (view !== 'camera' || !v || !v.videoWidth || cam.meter !== cam.key || cam.inFlight || F.busy) return;
      const k = 112 / Math.max(v.videoWidth, v.videoHeight), w = Math.max(8, Math.round(v.videoWidth * k)), h = Math.max(8, Math.round(v.videoHeight * k));
      if (!cam.tiny) cam.tiny = document.createElement('canvas');
      const t = cam.tiny; if (t.width !== w || t.height !== h) { t.width = w; t.height = h; }
      const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h), gr = Model.small(d.data, w, h, 112), key = cam.key;
      cam.inFlight = true;
      work({ do: 'track', g: gr.g.buffer, w: gr.w, h: gr.h }, [gr.g.buffer]).then(r => {
        cam.inFlight = false; if (view !== 'camera' || key !== cam.key) return;
        const a = Model.advise(r.m, P.strict); cam.adv = a; meterShow(a);
        if (a.ok) cam.okRun++; else { cam.okRun = 0; if (a.fit < 50) cam.armed = true; }
        if (P.auto && cam.armed && cam.okRun >= 3 && !cam.shooting && !cam.count) { cam.armed = false; shoot(true); }
      }, () => { cam.inFlight = false; });
    }
    function meterShow(a) {
      const m = F.q('.cm-meter'); if (!m) return;
      m.hidden = false; m.classList.toggle('ok', !!a.ok); m.classList.toggle('lost', !a.sure);
      m.querySelector('i').style.width = (a.sure ? Math.max(4, a.fit) : 0) + '%';
      const words = P.front && P.mirror ? a.words.replace(/\b(left|right)\b/g, w => (w === 'left' ? 'right' : 'left')) : a.words;
      m.querySelector('b').textContent = (a.sure ? a.fit + '% · ' : '') + words;
    }
    function camSize() { if (cam.C && view === 'camera') { const n = F.q('.cm-cam'); cam.C.size(n.clientWidth, n.clientHeight); } }
    function camDraw(dt, t) {
      const C2 = cam.C, v = cam.video; if (!C2 || view !== 'camera') return;
      const box = F.q('.cm-cam'); if (C2.w !== box.clientWidth || C2.h !== box.clientHeight) C2.size(box.clientWidth, box.clientHeight);
      const g = C2.clear(), W = C2.w, H = C2.h; g.fillStyle = '#060708'; g.fillRect(0, 0, W, H);
      if (!v || !v.videoWidth || cam.err) { if (!cam.err) { g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '500 14px ' + K.colors().font; g.textAlign = 'center'; g.fillText('Starting the camera…', W / 2, H / 2); } return; }
      if (!cam.ov && cam.overId) loadOverlay();
      const vw = v.videoWidth, vh = v.videoHeight, foot = F.q('.cm-camfoot'), fh = foot && !F.root.classList.contains('ck-wide') ? foot.offsetHeight : 0, side = foot && F.root.classList.contains('ck-wide') ? foot.offsetWidth : 0;
      const fitR = (bw, bh) => { const k = Math.min(bw / vw, bh / vh); return { w: vw * k, h: vh * k, l: (bw - vw * k) / 2, t: (bh - vh * k) / 2 }; };
      let R = fitR(W, H); const R2 = fitR(W - side, H - fh); if (R2.w * R2.h >= R.w * R.h * 0.8) R = R2;
      cam.rect = R;
      const mir = P.front && P.mirror;
      g.save(); if (mir) { g.translate(R.l * 2 + R.w, 0); g.scale(-1, 1); }
      g.drawImage(v, R.l, R.t, R.w, R.h);
      const ov = cam.ov, mode = P.over;
      if (ov) {
        if (mode === 'fade') { g.globalAlpha = P.alpha; g.drawImage(ov, R.l, R.t, R.w, R.h); }
        else if (mode === 'edges') { g.globalAlpha = Math.min(1, 0.25 + P.alpha * 1.1); g.drawImage(cam.edges, R.l, R.t, R.w, R.h); }
        else if (mode === 'blink') { if (Math.floor(t / 650) % 2 === 0) g.drawImage(ov, R.l, R.t, R.w, R.h); }
        else if (mode === 'diff') { g.globalCompositeOperation = 'difference'; g.drawImage(ov, R.l, R.t, R.w, R.h); }
        else if (mode === 'split') { const cut = R.w * (mir ? 1 - cam.split : cam.split); g.save(); g.beginPath(); if (mir) g.rect(R.l + cut, R.t, R.w - cut, R.h); else g.rect(R.l, R.t, cut, R.h); g.clip(); g.drawImage(ov, R.l, R.t, R.w, R.h); g.restore(); }
      }
      g.restore();
      if (ov && mode === 'split') { const x = R.l + R.w * cam.split; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, R.t); g.lineTo(x, R.t + R.h); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, R.t + R.h / 2, 7, 0, 7); g.fill(); }
      if (P.grid) { g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 3; i++) { g.moveTo(R.l + R.w * i / 3, R.t); g.lineTo(R.l + R.w * i / 3, R.t + R.h); g.moveTo(R.l, R.t + R.h * i / 3); g.lineTo(R.l + R.w, R.t + R.h * i / 3); } g.stroke(); }
      if (P.level) drawLevel(g, R);
      const a = cam.adv; if (a && a.sure && !a.ok && ov) drawHint(g, R, a, mir);
      if (a && a.ok && ov) { g.strokeStyle = '#7ee08a'; g.lineWidth = 4; g.strokeRect(R.l + 2, R.t + 2, R.w - 4, R.h - 4); }
      if (cam.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + cam.flash + ')'; g.fillRect(0, 0, W, H); cam.flash = Math.max(0, cam.flash - dt * 4); }
    }
    function drawHint(g, R, a, mir) {
      const cx = R.l + R.w / 2, cy = R.t + R.h / 2, L = Math.min(R.w, R.h) * 0.16;
      g.save(); g.strokeStyle = '#ffd34d'; g.fillStyle = '#ffd34d'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 4;
      if (a.dir) {
        let dx = a.dir[0] * (mir ? -1 : 1), dy = a.dir[1]; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
        const x0 = cx - dx * L * 0.5, y0 = cy - dy * L * 0.5, x1 = cx + dx * L * 0.6, y1 = cy + dy * L * 0.6;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        g.beginPath(); g.moveTo(x1 + dx * 10, y1 + dy * 10); g.lineTo(x1 - dx * 8 - dy * 11, y1 - dy * 8 + dx * 11); g.lineTo(x1 - dx * 8 + dy * 11, y1 - dy * 8 - dx * 11); g.closePath(); g.fill();
      }
      if (a.zoom) {                                                 // corners: outward = closer (things must grow), inward = back
        const s = a.zoom > 0 ? 1 : -1, w2 = Math.min(R.w, R.h) * 0.3;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { const x = cx + sx * w2, y = cy + sy * w2 * 0.8, e = 14 * s; g.beginPath(); g.moveTo(x - sx * e, y); g.lineTo(x, y); g.lineTo(x, y - sy * e); g.stroke(); });
      }
      if (a.turn) {
        const r = L * 0.9, dir = a.turn * (mir ? -1 : 1), a0 = -Math.PI / 2 - 0.9 * dir, a1 = -Math.PI / 2 + 0.9 * dir;
        g.beginPath(); g.arc(cx, cy, r, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
        const ex = cx + Math.cos(a1) * r, ey = cy + Math.sin(a1) * r, tx = -Math.sin(a1) * dir, ty = Math.cos(a1) * dir;
        g.beginPath(); g.moveTo(ex + tx * 10, ey + ty * 10); g.lineTo(ex - tx * 6 - ty * 10, ey - ty * 6 + tx * 10); g.lineTo(ex - tx * 6 + ty * 10, ey - ty * 6 - tx * 10); g.closePath(); g.fill();
      }
      g.restore();
    }
    function drawLevel(g, R) {
      const t = cam.tilt, cx = R.l + R.w / 2, cy = R.t + R.h / 2, r = Math.min(70, R.w * 0.2), old = cam.overId && live(D.state.visits, cam.overId), font = K.colors().font;
      g.save();
      if (!t) { g.fillStyle = 'rgba(0,0,0,.45)'; K.rr(g, cx - 70, R.t + 54, 140, 26, 13); g.fill(); g.fillStyle = '#fff'; g.font = '500 12px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('No tilt sensor', cx, R.t + 67); g.restore(); return; }
      const roll = t[0] * RAD, line = (ang, col, wd, len) => { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(cx - Math.cos(ang) * len, cy - Math.sin(ang) * len); g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len); g.stroke(); };
      if (old && old.tilt) { line(-old.tilt[0] * RAD, 'rgba(255,190,60,.9)', 3, r * 1.25); g.fillStyle = 'rgba(255,190,60,.9)'; g.beginPath(); g.arc(cx, cy - K.clamp(old.tilt[1], -45, 45) / 45 * r, 5, 0, 7); g.fill(); }
      const flat = Math.abs(t[0]) < 0.8; line(-roll, flat ? '#7ee08a' : '#fff', 2, r);
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy - K.clamp(t[1], -45, 45) / 45 * r, 9, 0, 7); g.stroke();
      const txt = 'Tilt ' + t[0].toFixed(1) + '°' + (old && old.tilt ? ' · was ' + old.tilt[0].toFixed(1) + '°' : '') + (cam.head != null ? ' · ' + cam.head + '°' + (old && old.head != null ? ' (' + Math.round(old.head) + '°)' : '') : '');
      g.font = '600 12px ' + font; const tw = g.measureText(txt).width + 18; g.fillStyle = 'rgba(0,0,0,.5)'; K.rr(g, cx - tw / 2, cy + r + 10, tw, 24, 12); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, cx, cy + r + 22);
      g.restore();
    }
    function shutterSound() {
      if (!F.soundOn) return; const ac = K.audio(); if (!ac) return;
      const t0 = ac.currentTime, len = 0.09, buf = ac.createBuffer(1, Math.round(ac.sampleRate * len), ac.sampleRate), d = buf.getChannelData(0), r = K.rng('shutter');
      for (let i = 0; i < d.length; i++) { const x = i / d.length, env = (x < 0.35 ? 1 - x / 0.35 : 0) + (x > 0.55 ? Math.max(0, 1 - (x - 0.55) / 0.3) * 0.7 : 0); d[i] = (r() * 2 - 1) * env; }
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.8; gn.gain.value = 0.25;
      src.buffer = buf; src.connect(f); f.connect(gn); gn.connect(ac.destination); src.start(t0);
    }
    function shoot(auto) {
      const v = cam.video; if (cam.shooting || !v || !v.videoWidth) return;
      if (P.timer && !auto && !cam.count) {
        cam.count = P.timer; const n = F.q('.cm-count'); n.hidden = false; n.textContent = cam.count; F.play('tick');
        const tk = F.every(() => { cam.count--; if (view !== 'camera') { F.stop(tk); cam.count = 0; return; } if (cam.count <= 0) { F.stop(tk); n.hidden = true; cam.count = 0; snap(); } else { n.textContent = cam.count; F.play('tick'); } }, 1000);
        return;
      }
      if (cam.count) return;
      snap();
    }
    async function snap() {
      const v = cam.video; if (!v || !v.videoWidth || cam.shooting) return;
      F.coach.done(); cam.shooting = true; cam.flash = K.still() ? 0 : 0.9;
       shutterSound(); F.buzz(10);
      const cv = canvasFor(v, P.size, v.videoWidth, v.videoHeight);
      let s = series(); const fresh = !s; if (!s) s = newSeries();
      try {
        const nv = await addPicture(s, cv, { tilt: cam.tilt, head: cam.head, zoom: cam.zoom || 0 });
        const list = visits(); P.set('a', list[0].id); P.set('b', nv.id);
        F.later(() => { if (view !== 'camera') return; show('series'); if (fresh) nameSheet(s); else { split = 0.08; F.tween(900, k => { split = 0.08 + 0.42 * k; draw(); }); F.flash('Visit ' + list.length, 1200); alignAll(true); } }, K.still() ? 0 : 260);
      } catch (e) { cam.shooting = false; F.flash(e.message === NOT_KEPT ? 'No room left on this device' : 'The picture could not be kept', 2200); }
      free(cv);
    }

    // =====================================================================
    // Fitting one visit to the reference: automatic, two fingers, two pairs of points
    // =====================================================================
    const al = { id: '', x: null, fit: '', undo: [], view: 'fade', pts: null, loupe: null, fingers: new Map(), start: null, edges: null, edgesId: '', blinkL: null, busy: false };
    function openAlign(id) {
      const list = visits(), ref = refV(); if (list.length < 2 || !ref) return;
      if (!have.has(ref.id)) { F.flash('The reference is on another device', 2200); return; }
      const can = list.filter(v => v.id !== ref.id && have.has(v.id));
      if (!can.length) { F.flash('These pictures are on another device', 2200); return; }
      const v = can.find(x => x.id === id) || can.find(x => !x.fit) || can.find(x => x.id === P.b) || can[0];
      startAlign(v.id); show('align');
    }
    function startAlign(id) { const v = live(D.state.visits, id); al.id = id; al.x = Object.assign({}, Model.xOf(v, refV())); al.fit = v.fit; al.undo = []; al.pts = null; al.loupe = null; }
    function keepAlign() { const row = live(D.state.visits, al.id); if (!row || !al.x) return; const x = Model.cleanX(al.x); if (!x || K.same(x, Model.xOf(row, refV())) && row.fit === al.fit) return; row.x = x; row.fit = al.fit || 'hand'; touch(row); D.save(); lapseFree(); }
    function leaveAlign() { keepAlign(); show('series'); }
    function alignPage(page) {
      const list = visits(), ref = refV(), can = list.filter(v => v.id !== ref.id && have.has(v.id)), i = can.findIndex(v => v.id === al.id), v = can[i];
      if (!v) { show('series'); return; }
      page.innerHTML = `
        <div class="cm-head"><button class="ck-b bare sq" data-do="back" aria-label="Back">${K.icon('prev')}</button><div class="cm-title"><b class="ck-cut">${K.esc(Model.dateText(v.t, true))}</b><small class="ck-cut cm-alsub"></small></div><button class="ck-b bare sq" data-do="prev" aria-label="Earlier visit"${i > 0 ? '' : ' disabled'}>${K.icon('left')}</button><button class="ck-b bare sq" data-do="next" aria-label="Later visit"${i < can.length - 1 ? '' : ' disabled'}>${K.icon('right')}</button></div>
        <div class="cm-stage ck-hold"><canvas></canvas><div class="cm-step" hidden></div></div>
        <div class="cm-ctl cm-alctl"><div class="ck-seg">${[['fade', 'Fade'], ['edges', 'Edges'], ['blink', 'Blink'], ['diff', 'Diff']].map(([k, l]) => `<button data-av="${k}" aria-pressed="${k === al.view}">${l}</button>`).join('')}</div><input class="ck-range" type="range" min="0" max="1" step="0.01" value="${P.alpha}" aria-label="How strong the reference shows"></div>
        <div class="ck-bar"><button class="ck-tool" data-do="auto">${K.icon('bolt')}Auto</button><button class="ck-tool" data-do="points">${K.icon('target')}Points</button><button class="ck-tool" data-do="reset">${K.icon('restart')}Reset</button><button class="ck-tool go" data-do="done">${K.icon('check')}Done</button></div>`;
      stage = page.querySelector('.cm-stage'); C = F.canvas(page.querySelector('canvas'));
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.av) { al.view = b.dataset.av; page.querySelectorAll('[data-av]').forEach(x => x.setAttribute('aria-pressed', x === b)); blinkRun(); alDraw(); return; }
        ({ back: () => leaveAlign(), done: () => { keepAlign(); F.play('put'); show('series'); }, prev: () => { keepAlign(); startAlign(can[i - 1].id); show('align'); }, next: () => { keepAlign(); startAlign(can[i + 1].id); show('align'); },
          auto: () => alAuto(), points: () => pointsStart(), reset: () => { push(); al.x = Object.assign({}, Model.ID_X); al.fit = ''; alDraw(); } }[b.dataset.do] || (() => {}))();
      });
      const r = page.querySelector('.cm-alctl .ck-range'); r.addEventListener('input', () => { P.set('alpha', +r.value); alDraw(); });
      const cv = page.querySelector('canvas');
      F.off(K.drag(cv, { many: true, down: alDown, move: alMove, up: alUp, cancel: alUp }));
      F.on(cv, 'wheel', e => { e.preventDefault(); const r2 = cv.getBoundingClientRect(), p = [e.clientX - r2.left, e.clientY - r2.top]; if (!al.wheel) { push(); al.wheel = F.later(() => { al.wheel = 0; }, 500); } if (e.shiftKey) { const t = -e.deltaY * 0.0015; al.x = Model.pinch(al.x, p, [p[0] + 100, p[1]], p, [p[0] + 100 * Math.cos(t), p[1] + 100 * Math.sin(t)], G().cx, G().cy, G().D); } else { const f = Math.exp(-e.deltaY * 0.0015); al.x = Model.pinch(al.x, p, [p[0] + 100, p[1]], p, [p[0] + 100 * f, p[1]], G().cx, G().cy, G().D); } al.fit = 'hand'; alDraw(); }, { passive: false });
      sizeStage(); alStatus(); blinkRun(); alDraw();
      F.coach(K.coarse() ? 'Two fingers: move, pinch and turn until the pictures meet' : 'Drag to move · wheel to size · Shift+wheel to turn', 'cm-align');
    }
    function blinkRun() { if (al.view === 'blink') { if (!al.blinkL) al.blinkL = F.loop((dt, t) => { if (view !== 'align' || al.view !== 'blink') { al.blinkL.stop(); return; } alDraw(t); }); else al.blinkL.start(); } else if (al.blinkL) al.blinkL.stop(); }
    const push = () => { al.undo.push(Object.assign({}, al.x)); if (al.undo.length > 60) al.undo.shift(); };
    function alStatus() { const n = F.q('.cm-alsub'); if (!n) return; const x = al.x; n.textContent = (al.fit === 'auto' ? 'Fitted automatically' : al.fit === 'points' ? 'Fitted by points' : al.fit === 'hand' ? 'Fitted by hand' : 'Not fitted yet') + ' · ' + (x.r / RAD).toFixed(1) + '° · ' + Math.round(x.k * 100) + '%'; }
    // the reference with a margin around it, so that a visit that sticks out can be seen
    function G() { const ref = refV(), hr = (ref.h || 3) / (ref.w || 4), m = 0.07; return frameIn({ x0: -0.5 - m, y0: -hr / 2 - m, x1: 0.5 + m, y1: hr / 2 + m }, 0, 0, C.w, C.h); }
    function img(g, im, x, Gm) { const [iw, ih] = sizeOf(im), m = Model.place(x, iw, ih, Gm.cx, Gm.cy, Gm.D); g.save(); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0); g.restore(); }
    function alDraw(t) {
      if (!C || view !== 'align') return;
      if (stage && (C.w !== stage.clientWidth || C.h !== stage.clientHeight)) sizeStage();
      const g = C.g, W = C.w, H = C.h, ref = refV(), v = live(D.state.visits, al.id); if (!ref || !v) return;
      g.setTransform(C.k, 0, 0, C.k, 0, 0); g.fillStyle = '#0f1012'; g.fillRect(0, 0, W, H);
      const Gm = G(), A = screenOf(ref), B = screenOf(v);
      if (!A || !B) return;
      const layers = gx => {
        const p = al.pts;
        if (p) { const step = p.length; if (step === 0 || step === 2) img(gx, A, Model.ID_X, Gm); else img(gx, B, al.x, Gm); return; }
        img(gx, B, al.x, Gm);
        if (al.view === 'fade') { gx.globalAlpha = P.alpha; img(gx, A, Model.ID_X, Gm); gx.globalAlpha = 1; }
        else if (al.view === 'edges') { const E = refEdges(A); if (E) { gx.globalAlpha = Math.min(1, 0.3 + P.alpha); img(gx, E, Model.ID_X, Gm); gx.globalAlpha = 1; } }
        else if (al.view === 'blink') { if (Math.floor((t || performance.now()) / 600) % 2 === 0) img(gx, A, Model.ID_X, Gm); }
        else if (al.view === 'diff') { gx.globalCompositeOperation = 'difference'; img(gx, A, Model.ID_X, Gm); gx.globalCompositeOperation = 'source-over'; }
      };
      layers(g);
      // the frame of the reference
      const hr = (ref.h || 3) / (ref.w || 4); g.save(); g.setLineDash([6, 5]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.strokeRect(Gm.cx - 0.5 * Gm.D, Gm.cy - hr / 2 * Gm.D, Gm.D, hr * Gm.D); g.restore();
      // points: the ones set, and the loupe under a finger
      if (al.pts) {
        const step = al.pts.length, mine = step === 0 || step === 2 ? [al.pts[0], al.pts[2]] : [al.pts[1], al.pts[3]];
        mine.forEach((q, k) => { if (!q) return; const s = step === 0 || step === 2 ? [Gm.cx + q[0] * Gm.D, Gm.cy + q[1] * Gm.D] : (() => { const u = Model.back(al.x, q); return [Gm.cx + u[0] * Gm.D, Gm.cy + u[1] * Gm.D]; })(); mark(g, s[0], s[1], k + 1); });
        if (al.loupe) {
          const [px, py] = al.loupe, R = 54, lx = K.clamp(px, R + 4, W - R - 4), ly = py - R - 46 > R ? py - R - 46 : py + R + 46;
          g.save(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.clip(); g.fillStyle = '#0f1012'; g.fillRect(lx - R, ly - R, 2 * R, 2 * R);
          g.translate(lx, ly); g.scale(3, 3); g.translate(-px, -py); layers(g); g.restore();
          g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(lx, ly, R, 0, 7); g.stroke();
          g.strokeStyle = '#ffd34d'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx - 12, ly); g.lineTo(lx + 12, ly); g.moveTo(lx, ly - 12); g.lineTo(lx, ly + 12); g.stroke();
        }
      }
      alStatus();
    }
    function mark(g, x, y, n) { g.save(); g.fillStyle = '#ffd34d'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1b1b1b'; g.font = '700 12px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, y + 0.5); g.restore(); }
    function refEdges(A) {
      const ref = refV(); if (al.edgesId === ref.id + P.edge && al.edges) return al.edges;
      const [w, h] = sizeOf(A), k = Math.min(1, 900 / Math.max(w, h)), cv = canvasFor(A, 900), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), col = (EDGE.find(e => e[0] === P.edge) || EDGE[0])[2];
      cv.getContext('2d').putImageData(new ImageData(Model.outline(d.data, cv.width, cv.height, col), cv.width, cv.height), 0, 0);
      free(al.edges); al.edges = cv; al.edgesId = ref.id + P.edge; return cv;
    }
    function alDown(p) {
      if (al.pts) { al.loupe = [p.x, p.y]; alDraw(); return; }
      al.fingers.set(p.id, [p.x, p.y]); al.start = { x: Object.assign({}, al.x), at: new Map([...al.fingers].map(([k, q]) => [k, q.slice()])) };
      push();
    }
    function alMove(p) {
      if (al.pts) { al.loupe = [p.x, p.y]; alDraw(); return; }
      if (!al.fingers.has(p.id) || !al.start) return;
      al.fingers.set(p.id, [p.x, p.y]);
      const ids = [...al.start.at.keys()].filter(k => al.fingers.has(k)).slice(0, 2), Gm = G();
      if (!ids.length) return;
      const a0 = al.start.at.get(ids[0]), a1 = al.fingers.get(ids[0]);
      let b0, b1; if (ids.length > 1) { b0 = al.start.at.get(ids[1]); b1 = al.fingers.get(ids[1]); if (Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) < 20) return; } else { b0 = [a0[0] + 100, a0[1]]; b1 = [a1[0] + 100, a1[1]]; }
      al.x = Model.pinch(al.start.x, a0, b0, a1, b1, Gm.cx, Gm.cy, Gm.D); al.fit = 'hand'; alDraw();
    }
    function alUp(p) {
      if (al.pts) { al.loupe = null; if (p.lost) { alDraw(); return; } pointSet(p.x, p.y); return; }
      al.fingers.delete(p.id);
      if (al.start && !p.moved && al.fingers.size === 0) { al.undo.pop(); al.start = null; return; }
      // the fingers that stay start afresh from here
      al.start = al.fingers.size ? { x: Object.assign({}, al.x), at: new Map([...al.fingers].map(([k, q]) => [k, q.slice()])) } : null;
      if (!al.fingers.size) { const row = live(D.state.visits, al.id); if (row) { keepAlign(); F.coach.done(); } }
    }
    async function alAuto() {
      if (al.busy) return; al.busy = true; const b = F.q('[data-do="auto"]'); if (b) b.disabled = true; F.flash('Fitting…', 4000);
      const v = live(D.state.visits, al.id), ref = refV();
      try { const x = await fitOne(v, ref); if (view !== 'align' || al.id !== v.id) return; if (x.score < 0.15) F.flash('No good fit found. Fit it by hand.', 2400); else { push(); al.x = Model.cleanX(x) || al.x; al.fit = 'auto'; keepAlign(); F.flash('Fitted', 900); F.play('pop'); } }
      catch (e) { F.flash('That did not work', 1500); }
      al.busy = false; if (b && b.isConnected) b.disabled = false; alDraw();
    }
    const STEPS = ['Point 1 on the reference', 'The same point on this visit', 'Point 2 on the reference, far from the first', 'The same point on this visit'];
    function pointsStart() {
      if (al.pts) { al.pts = null; stepShow(); alDraw(); return; }
      al.pts = []; stepShow(); alDraw();
    }
    function stepShow() { const n = F.q('.cm-step'); if (!n) return; n.hidden = !al.pts; if (al.pts) n.innerHTML = '<b>' + (al.pts.length + 1) + '/4</b> ' + K.esc(STEPS[al.pts.length]) + (K.coarse() ? ' · drag to aim' : ''); const b = F.q('[data-do="points"]'); if (b) b.setAttribute('aria-pressed', !!al.pts); }
    function pointSet(x, y) {
      const Gm = G(), u = [(x - Gm.cx) / Gm.D, (y - Gm.cy) / Gm.D], st = al.pts.length;
      al.pts.push(st % 2 === 0 ? u : Model.fwd(al.x, u)); F.play('tap');
      if (al.pts.length === 4) {
        const [r1, v1, r2, v2] = al.pts, x2 = Model.fromPoints(r1, r2, v1, v2);
        al.pts = null;
        if (x2) { push(); al.x = x2; al.fit = 'points'; keepAlign(); F.flash('Fitted by two points', 1100); } else F.flash('The two points were too close together', 1800);
      }
      stepShow(); alDraw();
    }

    // =====================================================================
    // Sheets
    // =====================================================================
    function nameSheet(s) {
      if (!s) return;
      const sh = F.sheet({ title: 'Name this series', html: `<input class="ck-in cm-name" maxlength="60" value="${K.esc(s.name)}" aria-label="Name"><div class="ck-chips cm-names">${NAMES.map(n => `<button class="ck-chip" data-n="${K.esc(n)}">${K.esc(n)}</button>`).join('')}</div>`,
        buttons: [{ label: 'Save', go: true, run: () => { const row = live(D.state.series, s.id), v = sh.q('input').value.trim(); if (row && v) { row.name = v.slice(0, 60); touch(row); D.save(); } if (view === 'series') show('series'); } }] });
      sh.qa('[data-n]').forEach(b => b.addEventListener('click', () => { sh.q('input').value = b.dataset.n; sh.go.click(); }));
      if (!K.coarse()) { const i = sh.q('input'); i.focus(); i.select(); }
    }
    function visitSheet(v) {
      if (!v) return;
      const list = visits(), ref = refV(), isRef = ref && ref.id === v.id, here = have.has(v.id), [a, b] = pair();
      const d = new Date(v.t), info = [isRef ? 'Reference' : v.fit === 'auto' ? 'Fitted automatically' : v.fit === 'hand' ? 'Fitted by hand' : v.fit === 'points' ? 'Fitted by points' : list.length > 1 ? 'Not fitted yet' : '', here ? v.w + ' × ' + v.h + ' · ' + Model.bytesText(v.bytes || 0) : 'The picture is on the device it was taken with', v.tilt ? 'Tilt ' + v.tilt[0].toFixed(1) + '°' : ''].filter(Boolean).join(' · ');
      const sh = F.sheet({ title: Model.dateText(v.t, true) + ', ' + K.pad(d.getHours()) + ':' + K.pad(d.getMinutes()), html: `
        <div class="cm-vbig"><img alt=""></div><p class="ck-p cm-vinfo">${K.esc(info)}</p>
        <textarea class="ck-in cm-note" rows="2" maxlength="400" placeholder="Note" aria-label="Note">${K.esc(v.note)}</textarea>
        <label class="ck-field"><span class="ck-k">Day</span><input class="ck-in" type="date" value="${isoDay(v.t)}"></label>
        <div class="cm-vacts">
          ${list.length > 1 ? `<button class="ck-b" data-x="a"${v.id === a.id ? ' disabled' : ''}>Before</button><button class="ck-b" data-x="b"${v.id === b.id ? ' disabled' : ''}>After</button>` : ''}
          ${!isRef && here && list.length > 1 ? `<button class="ck-b" data-x="align">${K.icon('crop')}Align</button>` : ''}
          ${!isRef && list.length > 1 ? `<button class="ck-b" data-x="ref">Make it the reference</button>` : ''}
          ${here ? `<button class="ck-b" data-x="give">${K.icon('download')}Original</button>` : ''}
          <button class="ck-b no" data-x="del">${K.icon('trash')}Delete</button>
        </div>`, closed: () => {
          const row = live(D.state.visits, v.id); if (!row) return;
          const note = sh.q('.cm-note').value.trim().slice(0, 400), day = sh.q('input[type=date]').value; let ch = false;
          if (note !== row.note) { row.note = note; ch = true; }
          const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day); if (m && day !== isoDay(row.t)) { const o = new Date(row.t); row.t = new Date(+m[1], +m[2] - 1, +m[3], o.getHours(), o.getMinutes()).getTime(); ch = true; }
          if (ch) { touch(row); D.save(); if (view === 'series') { pickPair(); stripDraw(); draw(); } }
        } });
      thumbURL(v).then(u => { const i = sh.q('img'); if (u && i) i.src = u; });
      if (here) pic(v.id).then(cv => { const i = sh.q('img'); if (i && sh.open) { const c2 = canvasFor(cv, 900); c2.toBlob(bl => { if (!bl || !sh.open) return; const u = URL.createObjectURL(bl); i.onload = () => URL.revokeObjectURL(u); i.src = u; }, 'image/jpeg', 0.85); } }, () => {});
      sh.qa('[data-x]').forEach(btn => btn.addEventListener('click', () => {
        const x = btn.dataset.x;
        if (x === 'a' || x === 'b') { P.set(x, v.id); if ((x === 'a' && v.t > b.t) || (x === 'b' && v.t < a.t)) { P.set(x === 'a' ? 'b' : 'a', x === 'a' ? a.id : b.id); } pickPair(); sh.close(); if (view === 'series') { stripDraw(); draw(); } }
        else if (x === 'align') { sh.close(); openAlign(v.id); }
        else if (x === 'ref') { if (Model.reRef(D.state, sid, v.id, now())) { D.save(); lapseFree(); F.flash('The new reference'); } sh.close(); if (view === 'series') show('series'); }
        else if (x === 'give') { full(v.id).then(bl => K.give(bl, fileName(series().name) + '-' + isoDay(v.t) + '.jpg'), () => F.flash('Not on this device')); }
        else if (x === 'del') { sh.close(); delVisit(v.id); }
      }));
    }
    // deleted at once, with Undo; the picture itself goes once Undo is no longer offered
    const doomed = new Map();
    function forget(ids) { const t = F.later(() => { ids.forEach(id => { store.remove(IMG + id).catch(() => {}); store.remove(TH + id).catch(() => {}); have.delete(id); doomed.delete(id); }); }, 6500); ids.forEach(id => doomed.set(id, t)); }
    function spare(ids) { ids.forEach(id => { if (doomed.has(id)) { F.stop(doomed.get(id)); doomed.delete(id); } }); }
    F.off(() => { doomed.forEach((t, id) => { store.remove(IMG + id).catch(() => {}); store.remove(TH + id).catch(() => {}); }); });
    function delVisit(id) {
      const row = live(D.state.visits, id); if (!row) return; const keepRow = JSON.parse(JSON.stringify(row)), s = series(), wasRef = s && s.ref === id;
      D.state.visits = D.state.visits.filter(v => v.id !== id); D.state.gone[id] = now(); if (wasRef) { s.ref = ''; touch(s); }
      D.save(); scr.delete(id); pics.delete(id); lapseFree(); forget([id]); show('series');
      F.snack('Visit deleted', 'Undo', () => { spare([id]); delete D.state.gone[id]; keepRow.u = now(); D.state.visits.push(keepRow); if (wasRef) { const s2 = live(D.state.series, keepRow.s); if (s2) { s2.ref = id; touch(s2); } } D.save(); lapseFree(); show('series'); });
    }
    function delSeries() {
      const s = series(); if (!s) return; const vs = visits();
      F.confirm({ title: 'Delete “' + s.name + '”?', text: vs.length ? K.plural(vs.length, 'picture') + ' go with it.' : '', ok: 'Delete', no: true }).then(y => {
        if (!y) return; const keepS = JSON.parse(JSON.stringify(s)), keepV = JSON.parse(JSON.stringify(vs)), t = now(), ids = vs.map(v => v.id);
        D.state.series = D.state.series.filter(x => x.id !== s.id); D.state.visits = D.state.visits.filter(v => v.s !== s.id); D.state.gone[s.id] = t; ids.forEach(id => { D.state.gone[id] = t; });
        D.save(); forget(ids); sid = ''; P.set('ser', ''); lapseFree(); show('home');
        F.snack('Series deleted', 'Undo', () => { spare(ids); delete D.state.gone[s.id]; ids.forEach(id => delete D.state.gone[id]); keepS.u = now(); keepV.forEach(v => { v.u = now(); }); D.state.series.push(keepS); D.state.visits.push(...keepV); D.save(); sid = keepS.id; P.set('ser', sid); show('series'); });
      });
    }
    function reminderSheet() {
      const s = series(); if (!s) return;
      const list = visits(), last = list.length ? list[list.length - 1].t : now();
      const seg = K.seg({ options: Model.EVERY.map(([v, l]) => [v, l.replace('Every ', '').replace(/^./, c => c.toUpperCase())]), value: s.every, onChange: v => { const row = live(D.state.series, s.id); if (!row) return; row.every = +v; touch(row); D.save(); upd(); } });
      const node = K.el('div', { class: 'cm-rem' }, [K.el('span', { class: 'ck-k' }, 'Next visit'), seg, K.el('p', { class: 'ck-p cm-due' }), K.el('div', { class: 'ck-btns' }, [K.el('button', { class: 'ck-b', 'data-r': 'cal', html: K.icon('calendar') + 'Add to Calendar' }), K.el('button', { class: 'ck-b', 'data-r': 'note', html: K.icon('bell') + 'Reminder in the note' })])]);
      const sh = F.sheet({ title: 'Remind me', node, buttons: [{ label: 'Done', go: true }] });
      function upd() { const row = live(D.state.series, s.id), due = row && Model.nextDue(last, row.every); sh.q('.cm-due').textContent = due ? Model.dateText(due, true) + ' · ' + Model.dueText(due, now()) : 'No reminder'; sh.qa('[data-r]').forEach(b => { b.disabled = !due; }); drawStatus(); }
      upd();
      sh.q('[data-r="cal"]').addEventListener('click', () => {
        const row = live(D.state.series, s.id), due = row && Model.nextDue(last, row.every); if (!due) return; const title = 'Camera Match: ' + row.name;
        sh.close();
        if (window.__calAddEventFor) window.__calAddEventFor(isoDay(due), title, '09:00');
        else Promise.resolve(Cade.runCommand('Calendar Events')).then(() => F.later(() => { if (window.__calAddEventFor) window.__calAddEventFor(isoDay(due), title, '09:00'); }, 400));
      });
      sh.q('[data-r="note"]').addEventListener('click', () => {
        const row = live(D.state.series, s.id), due = row && Model.nextDue(last, row.every); if (!due) return;
        try { const e = Cade.editor, at = e.state.selection.main.to, text = '\n@remind!' + isoDay(due) + ' 09:00!Camera Match: ' + row.name.replace(/[!\n]/g, ' ') + '\n'; e.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } }); K.toast('Reminder in the note', 'success'); } catch (er) { F.flash('No note open'); }
      });
    }
    function settings() {
      const node = K.el('div', { class: 'cm-set' });
      const row = (label, ctl) => K.el('div', { class: 'cm-line' }, [K.el('span', {}, label), ctl]);
      node.append(
        K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }),
        row('Match', K.seg({ options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['exact', 'Exact']], value: P.strict, onChange: v => P.set('strict', v) })),
        K.toggle({ label: 'Take the picture by itself when it fits', value: !!P.auto, onChange: v => P.set('auto', v ? 1 : 0) }),
        row('Timer', K.seg({ options: [[0, 'Off'], [3, '3 s'], [10, '10 s']], value: P.timer, onChange: v => P.set('timer', +v) })),
        row('Outlines', K.seg({ options: EDGE.map(e => [e[0], e[1]]), value: P.edge, onChange: v => { P.set('edge', v); cam.key = ''; al.edgesId = ''; } })),
        K.toggle({ label: 'Grid in the camera', value: !!P.grid, onChange: v => P.set('grid', v ? 1 : 0) }),
        K.toggle({ label: 'Level and compass', value: !!P.level, onChange: v => { P.set('level', v ? 1 : 0); if (v) K.motion(); } }),
        K.toggle({ label: 'Mirror the front camera', value: !!P.mirror, onChange: v => P.set('mirror', v ? 1 : 0) }),
        K.toggle({ label: 'Keep the screen on in the camera', value: !!P.awake, onChange: v => { P.set('awake', v ? 1 : 0); if (view === 'camera') F.awake(!!v); } }),
        row('Photo size', K.seg({ options: [[1920, '1920'], [2560, '2560']], value: P.size, onChange: v => P.set('size', +v) })),
        K.toggle({ label: 'Even out the light in time lapses', value: !!P.evenLight, onChange: v => { P.set('evenLight', v ? 1 : 0); lapseFree(); } }),
        K.toggle({ label: 'Larger labels', value: !!P.big, onChange: v => { P.set('big', v ? 1 : 0); F.root.classList.toggle('cm-big', !!v); } }),
        K.el('p', { class: 'ck-p cm-store' }, 'Pictures on this device: ' + Model.bytesText(bytesOf(D.state.visits))),
        K.el('button', { class: 'ck-b no full', 'data-x': 'over', html: K.icon('trash') + 'Start over' })
      );
      const sh = F.sheet({ title: 'Settings', node, buttons: [{ label: 'Done', go: true }], closed: () => { if (view === 'series') draw(); } });
      sh.q('[data-x="over"]').addEventListener('click', () => { sh.close(); F.confirm({ title: 'Start over?', text: 'Every series and its pictures on this device are deleted.', ok: 'Delete all', no: true }).then(y => {
        if (!y) return; const t = now(), ids = D.state.visits.map(v => v.id);
        D.state.series.forEach(s => { D.state.gone[s.id] = t; }); ids.forEach(id => { D.state.gone[id] = t; }); D.state.series = []; D.state.visits = []; D.save();
        store.keys().then(ks => ks.forEach(k => { if (k.startsWith(IMG) || k.startsWith(TH)) store.remove(k).catch(() => {}); })); have.clear(); scr.clear(); lapseFree(); sid = ''; P.set('ser', ''); show('home');
      }); });
    }
    function menu() {
      const s = view === 'series' && series(), n = s ? visits().length : 0, items = [];
      if (s) items.push({ label: 'Rename', icon: 'edit', run: () => nameSheet(s) }, { label: 'Remind me', icon: 'bell', run: reminderSheet }, { label: 'Fit all again', icon: 'crop', off: n < 2 || !!aligning, run: () => alignAll(false, true) }, { label: 'Share and save', icon: 'share', off: !n, run: shareSheet }, '-', { label: 'Delete series', icon: 'trash', danger: true, run: delSeries }, '-');
      else if (view === 'home') items.push({ label: 'Try it with sample pictures', icon: 'layers', run: sample }, '-');
      return items;
    }

    // =====================================================================
    // Out: pictures, a contact sheet, a GIF, a video, the originals; or into the note
    // =====================================================================
    const canVideo = () => { try { const c = document.createElement('canvas'); if (typeof MediaRecorder === 'undefined' || !c.captureStream) return ''; return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || ''; } catch (e) { return ''; } };
    function shareSheet() {
      const list = visits(); if (!list.length) return;
      const vid = canVideo(), two = list.length > 1, note = typeof window.insertImageFile === 'function';
      let to = 'file';
      const rows = [
        two && ['pair', 'image', 'Side by side, with dates', 'Before and after in one picture'],
        two && ['frame', 'crop', 'The slider as it is now', ''],
        ['sheet', 'grid', 'Contact sheet', K.plural(list.length, 'visit') + ' with their dates'],
        two && vid && ['video', 'play', 'Time lapse video', vid.indexOf('mp4') >= 0 ? 'MP4' : 'WebM'],
        two && ['gif', 'layers', 'Time lapse GIF', 'Plays anywhere'],
        ['orig', 'download', 'The original pictures', list.filter(v => have.has(v.id)).length + ' here']
      ].filter(Boolean);
      const sh = F.sheet({ title: 'Share and save', html: `${note ? `<div class="ck-seg cm-to"><button data-to="file" aria-pressed="true">${K.icon('download')}Save or send</button><button data-to="note" aria-pressed="false">${K.icon('file')}Into the note</button></div>` : ''}
        <div class="ck-list">${rows.map(r => `<button class="ck-row" data-out="${r[0]}">${K.icon(r[1])}<span class="main"><span>${r[2]}</span>${r[3] ? `<span class="sub">${K.esc(r[3])}</span>` : ''}</span></button>`).join('')}</div><div class="cm-prog" hidden><i></i></div>` });
      sh.qa('[data-to]').forEach(b => b.addEventListener('click', () => { to = b.dataset.to; sh.qa('[data-to]').forEach(x => x.setAttribute('aria-pressed', x === b)); const o = sh.q('[data-out="orig"]'); if (o) o.disabled = to === 'note'; }));
      sh.qa('[data-out]').forEach(b => b.addEventListener('click', async () => {
        if (busy) return; busy = true; sh.qa('[data-out]').forEach(x => { x.disabled = true; }); const bar = sh.q('.cm-prog'); bar.hidden = false;
        const prog = k => { bar.firstElementChild.style.width = Math.round(k * 100) + '%'; };
        try { const r = await exportAs(b.dataset.out, prog); if (r) await deliver(r, to); sh.close(); }
        catch (e) { F.flash(e && e.message === 'missing' ? 'Some pictures are on another device' : 'That did not work', 2000); sh.close(); }
        busy = false;
      }));
    }
    async function deliver(r, to) {
      if (r.files) { for (const f of r.files) { await K.give(f.blob, f.name); await pause(); } return; }
      if (to === 'note') {
        const file = new File([r.blob], r.name, { type: r.blob.type });
        if (/^image\/(jpeg|png)$/.test(r.blob.type) && window.insertImageFile) { F.unsheet(); await window.insertImageFile(file); K.toast('In the note', 'success'); return; }
        if (window.insertAttachmentFile) { await window.insertAttachmentFile(file); K.toast('In the note', 'success'); return; }
      }
      await K.give(r.blob, r.name);
    }
    const label = (g, text, x, y, size, al) => { g.save(); g.font = '700 ' + size + 'px ' + K.colors().font; g.textAlign = al || 'left'; g.textBaseline = 'middle'; const w = g.measureText(text).width, pad = size * 0.5, bx = al === 'right' ? x - w - pad * 2 : al === 'center' ? x - w / 2 - pad : x; g.fillStyle = 'rgba(0,0,0,.6)'; K.rr(g, bx, y - size * 0.8, w + pad * 2, size * 1.6, size * 0.8); g.fill(); g.fillStyle = '#fff'; g.fillText(text, al === 'right' ? x - pad : al === 'center' ? x : x + pad, y); g.restore(); };
    async function exportAs(kind, prog) {
      const s = series(), list = visits(), [a, b] = pair(), base = fileName(s.name);
      if (kind === 'orig') {
        const here = list.filter(v => have.has(v.id)); if (!here.length) throw new Error('missing');
        const files = []; for (let i = 0; i < here.length; i++) { files.push({ blob: await full(here[i].id), name: base + '-' + isoDay(here[i].t) + '-' + (i + 1) + '.jpg' }); prog((i + 1) / here.length); }
        const JSZip = Cade.zipLib ? await Cade.zipLib() : null;
        if (JSZip && files.length > 1) { const z = new JSZip(); files.forEach(f => z.file(f.name, f.blob)); return { blob: await z.generateAsync({ type: 'blob' }), name: base + '-originals.zip' }; }
        return { files };
      }
      if (kind === 'pair' || kind === 'frame') {
        if (!have.has(a.id) || !have.has(b.id)) throw new Error('missing');
        const c = region([a, b]), ar = (c.x1 - c.x0) / (c.y1 - c.y0), w = ar >= 1 ? 1400 : Math.round(1400 * ar), h = Math.round(w / ar);
        const A = await renderCrop(a, c, w, h, true); prog(0.4); const B = await renderCrop(b, c, w, h, true); prog(0.8);
        let cv;
        if (kind === 'pair') {
          const side = ar < 1.25, gap = 12, W2 = side ? w * 2 + gap : w, H2 = side ? h : h * 2 + gap; cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
          const g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, W2, H2); g.drawImage(A, 0, 0); g.drawImage(B, side ? w + gap : 0, side ? 0 : h + gap);
          const fs = Math.round(Math.max(22, w / 30)); label(g, Model.dateText(a.t, true), fs, fs * 1.5, fs); label(g, Model.dateText(b.t, true), (side ? w + gap : 0) + fs, (side ? 0 : h + gap) + fs * 1.5, fs);
          label(g, Model.spanText(a.t, b.t) + ' later', W2 - fs, H2 - fs * 1.5, fs, 'right');
        } else {
          cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), vert = !!P.vert;
          g.drawImage(B, 0, 0); g.save(); g.beginPath(); if (vert) g.rect(0, 0, w, h * split); else g.rect(0, 0, w * split, h); g.clip(); g.drawImage(A, 0, 0); g.restore();
          g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, w / 400); g.beginPath(); if (vert) { g.moveTo(0, h * split); g.lineTo(w, h * split); } else { g.moveTo(w * split, 0); g.lineTo(w * split, h); } g.stroke();
          const fs = Math.round(Math.max(22, w / 32)); label(g, Model.dateText(a.t, true), fs, fs * 1.5, fs); if (vert) label(g, Model.dateText(b.t, true), fs, h - fs * 1.5, fs); else label(g, Model.dateText(b.t, true), w - fs, fs * 1.5, fs, 'right');
        }
        free(A); free(B);
        const blob = await jpegOf(cv, 0.9); free(cv); prog(1);
        return { blob, name: base + '-' + isoDay(a.t) + '-to-' + isoDay(b.t) + '.jpg' };
      }
      if (kind === 'sheet') {
        const c = region(list), ar = (c.x1 - c.x0) / (c.y1 - c.y0), n = list.length, cols = Math.max(1, Math.min(6, Math.ceil(Math.sqrt(n * 0.9 / Math.max(0.6, ar) * ar)))), rows = Math.ceil(n / cols);
        const cw = 480, ch = Math.round(cw / ar), gap = 14, head = 86, lab2 = 40, W2 = cols * cw + (cols + 1) * gap, H2 = head + rows * (ch + lab2) + (rows + 1) * gap;
        const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const g = cv.getContext('2d'), font = K.colors().font;
        g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W2, H2); g.fillStyle = '#1d1d1f'; g.font = '700 38px ' + font; g.textBaseline = 'middle'; g.fillText(s.name, gap + 4, head / 2 + 4);
        g.font = '500 22px ' + font; g.fillStyle = '#6b6b70'; g.textAlign = 'right'; g.fillText(n > 1 ? Model.dateText(list[0].t, true) + ' – ' + Model.dateText(list[n - 1].t, true) : Model.dateText(list[0].t, true), W2 - gap - 4, head / 2 + 4); g.textAlign = 'left';
        for (let i = 0; i < n; i++) {
          const x = gap + (i % cols) * (cw + gap), y = head + gap + Math.floor(i / cols) * (ch + lab2 + gap), im = await renderCrop(list[i], c, cw, ch);
          if (im) { g.drawImage(im, x, y); free(im); } else { g.fillStyle = '#ddd'; g.fillRect(x, y, cw, ch); }
          g.fillStyle = '#1d1d1f'; g.font = '600 22px ' + font; g.fillText(Model.dateText(list[i].t, true), x + 2, y + ch + lab2 / 2 + 2);
          if (list[i].note) { g.fillStyle = '#6b6b70'; g.font = '400 18px ' + font; g.textAlign = 'right'; g.fillText(list[i].note.slice(0, 30), x + cw - 2, y + ch + lab2 / 2 + 2); g.textAlign = 'left'; }
          prog((i + 1) / n); await pause();
        }
        const blob = await jpegOf(cv, 0.88); free(cv); return { blob, name: base + '-contact-sheet.jpg' };
      }
      // the time lapse frames, evened, at the size asked
      const c = region(list), ar = (c.x1 - c.x0) / (c.y1 - c.y0), long = kind === 'gif' ? 480 : 1280, w = ar >= 1 ? long : Math.round(long * ar), h = Math.round(w / ar), frames = [], st = [];
      for (let i = 0; i < list.length; i++) { const cv = await renderCrop(list[i], c, w & ~1, h & ~1); if (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height); frames.push({ cv, d, v: list[i] }); st.push(Model.stats(d.data, 5)); } prog(0.5 * (i + 1) / list.length); await pause(); }
      if (frames.length < 2) throw new Error('missing');
      const target = Model.targets(st), fw = frames[0].cv.width, fh = frames[0].cv.height;
      frames.forEach((f, i) => { if (P.evenLight) Model.even(f.d.data, st[i], target, 0.85); f.cv.getContext('2d').putImageData(f.d, 0, 0); label(f.cv.getContext('2d'), Model.dateText(f.v.t, true), Math.round(fw / 28), Math.round(fw / 20), Math.round(Math.max(13, fw / 30))); f.d = f.cv.getContext('2d').getImageData(0, 0, fw, fh); });
      const per = 1000 / (P.speed * 1.25);
      if (kind === 'gif') {
        const msg = { do: 'gif', w: fw, h: fh, frames: frames.map(f => ({ buf: f.d.data.buffer, delay: per })) };
        frames.forEach(f => free(f.cv)); prog(0.6);
        const r = await work(msg, msg.frames.map(f => f.buf)); prog(1);
        return { blob: new Blob([r.buf], { type: 'image/gif' }), name: base + '-time-lapse.gif' };
      }
      // video: the frames drawn in time onto a canvas that is recorded
      const type = canVideo(), cv = document.createElement('canvas'); cv.width = fw; cv.height = fh; const g = cv.getContext('2d');
      const stream = cv.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 }), parts = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      const done = new Promise(ok => { rec.onstop = ok; });
      g.drawImage(frames[0].cv, 0, 0); rec.start(250);
      const total = frames.length * per + 600, t0 = performance.now();
      await new Promise(ok => { const step = () => { const t = performance.now() - t0, i = Math.min(frames.length - 1, Math.floor(t / per)), f = (t - i * per) / per, j = Math.min(frames.length - 1, i + 1); g.globalAlpha = 1; g.drawImage(frames[i].cv, 0, 0); if (j > i && f > 0.7) { g.globalAlpha = (f - 0.7) / 0.3; g.drawImage(frames[j].cv, 0, 0); g.globalAlpha = 1; } prog(0.5 + 0.5 * Math.min(1, t / total)); if (t < total && F.open) setTimeout(step, 33); else ok(); }; step(); });
      rec.stop(); await done; stream.getTracks().forEach(t => t.stop()); frames.forEach(f => free(f.cv)); free(cv);
      const blob = new Blob(parts, { type: type.split(';')[0] });
      return { blob, name: base + '-time-lapse.' + (type.indexOf('mp4') >= 0 ? 'mp4' : 'webm') };
    }

    // =====================================================================
    // Keys
    // =====================================================================
    function keys(k) {
      if (view === 'camera') {
        if (k === ' ' || k === 'Enter') { shoot(); return true; }
        if (/^[1-5]$/.test(k) && cam.ov) { const b = F.q('[data-over="' + OVER[+k - 1][0] + '"]'); if (b) b.click(); return true; }
        if (k === 'g') { F.q('[data-do="grid"]').click(); return true; }
        if (k === 'ArrowUp' || k === 'ArrowDown') { P.set('alpha', K.clamp(P.alpha + (k === 'ArrowUp' ? 0.1 : -0.1), 0, 1)); const r = F.q('.cm-alpha input'); if (r) r.value = P.alpha; return true; }
        return false;
      }
      if (view === 'align') {
        const Gm = C && G(); if (!Gm) return false;
        const c = [C.w / 2, C.h / 2], mv = (dx, dy) => { push(); al.x = Model.pinch(al.x, c, [c[0] + 100, c[1]], [c[0] + dx, c[1] + dy], [c[0] + 100 + dx, c[1] + dy], Gm.cx, Gm.cy, Gm.D); al.fit = 'hand'; alDraw(); keepAlignSoon(); };
        const sc = f => { push(); al.x = Model.pinch(al.x, c, [c[0] + 100, c[1]], c, [c[0] + 100 * f, c[1]], Gm.cx, Gm.cy, Gm.D); al.fit = 'hand'; alDraw(); keepAlignSoon(); };
        const tu = t => { push(); al.x = Model.pinch(al.x, c, [c[0] + 100, c[1]], c, [c[0] + 100 * Math.cos(t), c[1] + 100 * Math.sin(t)], Gm.cx, Gm.cy, Gm.D); al.fit = 'hand'; alDraw(); keepAlignSoon(); };
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (d) { mv(d[0], d[1]); return true; }
        if (k === '+' || k === '=') { sc(1.005); return true; } if (k === '-' || k === '_') { sc(1 / 1.005); return true; }
        if (k === ']') { tu(0.1 * RAD); return true; } if (k === '[') { tu(-0.1 * RAD); return true; }
        if (k === 'z' || k === 'undo') { const x = al.undo.pop(); if (x) { al.x = x; alDraw(); keepAlignSoon(); } return true; }
        if (k === 'a') { alAuto(); return true; } if (k === 'p') { pointsStart(); return true; }
        if (k === 'Enter') { keepAlign(); show('series'); return true; }
        return false;
      }
      if (view === 'series') {
        const n = visits().length;
        if (/^[1-5]$/.test(k) && n > 1) { setMode(MODES[+k - 1][0]); return true; }
        if (k === 'c') { startCamera(); return true; }
        if (k === 'a' && n > 1) { openAlign(); return true; }
        if ((k === 'ArrowLeft' || k === 'ArrowRight') && n > 1) {
          const s1 = k === 'ArrowLeft' ? -1 : 1;
          if (P.mode === 'slider') { split = K.clamp(split + s1 * 0.05, 0, 1); draw(); }
          else if (P.mode === 'fade') { P.set('mix', K.clamp(P.mix + s1 * 0.1, 0, 1)); const r = F.q('.cm-ctl .ck-range'); if (r) r.value = P.mix; draw(); }
          else if (P.mode === 'lapse') { if (lapse.play) lapseToggle(); lapse.t = K.clamp(Math.round(lapse.t) + s1, 0, n - 1); draw(); }
          return true;
        }
        if (k === ' ' && P.mode === 'lapse' && n > 1) { lapseToggle(); return true; }
      }
      return false;
    }
    let keepT = 0; const keepAlignSoon = () => { F.stop(keepT); keepT = F.later(keepAlign, 600); };

    F.peek = () => ({ view, sid, state: D.state, have: [...have], P: Object.assign({}, P), adv: cam.adv, split, lapse: { frames: lapse.frames ? lapse.frames.length : 0, t: lapse.t, play: lapse.play }, al: { id: al.id, x: al.x, fit: al.fit, pts: al.pts && al.pts.length, busy: al.busy }, aligning: !!aligning, busy });
    F.test = { addPicture: (s, cv, m) => addPicture(s, cv, m), newSeries, samplePicture, fromFiles, alignAll, show, openAlign, shoot };
    ready.then(() => { if (!F.open) return; if (P.view === 'series' && series()) { pickPair(); show('series'); } else show('home'); });
  }

  Cade.registerWidget({
    name: 'Camera Match',
    description: 'Repeat a photo from the same spot with the last one laid over the camera, then slide between before and after or play the time lapse',
    icon: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><rect x='2.5' y='4' width='13' height='10' rx='2' opacity='.55'/><rect x='8.5' y='9' width='13' height='11' rx='2'/><circle cx='15' cy='14.5' r='3'/><path d='M11 9V7.5h3V9'/></svg>",
    tags: 'camera,photo,before and after,time lapse,overlay,progress,repeat photo,same angle,rephotography,align,ghost,onion skin,slider,growth,renovation,garden,plant,beard,haircut,fitness,construction,compare,gif,video',
    open
  });
})();
