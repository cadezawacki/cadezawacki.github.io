/* Photo Edit for Cade.txt — a quick photo editor for a picture on its way into a note.
 *
 * Open from the file picker, the camera (the phone's own camera app; a live
 * preview with a shutter on desktop), paste (Ctrl/⌘+V on the panel or the
 * Paste button), drag and drop, or a picture already in the note: the one at
 * the cursor is offered first (or loads at once when the selection holds an
 * image token), and saving can replace it in place.
 *
 * Tools: Crop (Free / Original / 1:1 / 4:3 / 16:9 / 3:2, portrait or
 * landscape, eight handles), rotate 90°, flip, straighten (−45…45°, zooms to
 * fill so no empty corners show); Adjust (exposure, brightness, contrast,
 * saturation, warmth, sharpen — hold Before, or the \ key, to compare);
 * Markup (arrow, box, ellipse, pen, highlighter, text in three sizes, numbered
 * steps; colors from the app's highlight palette; Select moves, recolors or
 * deletes a mark); Redact (pixelate, blur or a solid box over a dragged region;
 * Find faces uses the Shape Detection API's FaceDetector where the browser has
 * one); Resize (px or %, aspect locked or not).
 *
 * Non-destructive: the original file is kept untouched and every edit is a
 * small JSON state on an undo/redo stack. Geometry is one affine matrix from
 * original pixels to output pixels (orientation · straighten · crop · resize);
 * marks are stored in ORIGINAL pixel coordinates, so they follow the picture
 * through later rotates, flips and crops. The screen shows a downscaled working
 * copy (≤ 2–2.5k px) for speed; exports decode the original again and render
 * at full resolution (capped at 16 MP on phones, 40 MP elsewhere).
 *
 * Export: JPEG / PNG / WebP, quality, a longest-side cap, or a target file size
 * (binary search on quality, then on scale when quality alone can't get
 * there); shows the resulting dimensions and bytes. Re-encoding through a
 * canvas carries no metadata, so GPS location, camera and date never leave
 * with the file — the sheet says what the original carried. Insert into the
 * note goes through the app's own pipeline (window.insertImageFile, which
 * stores pictures at ≤ 800 px), Replace swaps the token it came from (keeping
 * its |w display width), Copy puts a PNG on the clipboard, Download and Share
 * (navigator.share) use the chosen format.
 *
 * The session (original + edit stack) is kept in Cade.idbStore as a draft, so
 * closing the panel or the browser dropping the page while the camera app is
 * up doesn't lose work; it is cleared once the photo lands in the note.
 *
 * The Model below is DOM-free and unit-tested by photoedit.test.js.
 */
(function () {
  'use strict';

  // ===========================================================================
  // Pure model — no DOM, no Cade.
  // ===========================================================================
  var Model = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    var MAX_DIM = 16384;
    var LINE_H = 1.25;

    function own(o, k) { return hasOwn.call(o, k); }
    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function num(v, d) { v = +v; return isFinite(v) ? v : d; }

    // ------------------------------------------------------ 2-D affine matrices
    // [a, b, c, d, e, f] as in canvas setTransform: x' = a·x + c·y + e, y' = b·x + d·y + f.
    var ID = [1, 0, 0, 1, 0, 0];
    // p ∘ q: apply q first, then p.
    function mMul(p, q) {
      return [
        p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1],
        p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3],
        p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]
      ];
    }
    function mInv(m) {
      var det = m[0] * m[3] - m[1] * m[2];
      if (!det) return ID.slice();
      return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det,
        (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
    }
    function mApply(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
    function mScaleOf(m) { return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); }
    function mT(x, y) { return [1, 0, 0, 1, x, y]; }
    function mS(x, y) { return [x, 0, 0, y == null ? x : y, 0, 0]; }
    function mR(rad) { var c = Math.cos(rad), s = Math.sin(rad); return [c, s, -s, c, 0, 0]; }

    // ------------------------------------------------------------------- state
    // { q: quarter turns clockwise 0–3, fh / fv: mirrored after the turn,
    //   st: straighten degrees (−45…45), crop: null | {x, y, w, h} as fractions
    //   of the turned + straightened frame, sx / sy: resize factors of the crop,
    //   adj: {exp, bri, con, sat, warm (−100…100), sharp (0…100)},
    //   marks: [annotation / redaction, in ORIGINAL pixel coordinates] }
    var ADJ_KEYS = ['exp', 'bri', 'con', 'sat', 'warm', 'sharp'];
    // kind → number of stored points (0 = any, at least one)
    var KINDS = { arrow: 2, box: 4, ellipse: 4, redact: 4, pen: 0, hl: 0, text: 1, step: 1 };
    var REDACT_MODES = { pixel: 1, blur: 1, solid: 1 };

    function emptyAdj() { return { exp: 0, bri: 0, con: 0, sat: 0, warm: 0, sharp: 0 }; }
    function emptyState() { return { q: 0, fh: false, fv: false, st: 0, crop: null, sx: 1, sy: 1, adj: emptyAdj(), marks: [] }; }
    function copyAdj(a) { var o = {}; ADJ_KEYS.forEach(function (k) { o[k] = a[k]; }); return o; }
    // Shallow structural copy: marks are shared (they are never changed in place).
    function cloneState(s) {
      return {
        q: s.q, fh: s.fh, fv: s.fv, st: s.st,
        crop: s.crop ? { x: s.crop.x, y: s.crop.y, w: s.crop.w, h: s.crop.h } : null,
        sx: s.sx, sy: s.sy, adj: copyAdj(s.adj), marks: s.marks.slice()
      };
    }
    function isIdentityAdj(a) {
      if (!a) return true;
      for (var i = 0; i < ADJ_KEYS.length; i++) if (a[ADJ_KEYS[i]]) return false;
      return true;
    }
    function normMark(m) {
      if (!m || typeof m !== 'object' || !own(KINDS, m.k)) return null;
      var pts = [];
      if (Array.isArray(m.pts)) {
        for (var i = 0; i < m.pts.length && pts.length < 20000; i++) {
          var p = m.pts[i];
          if (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])) pts.push([+p[0], +p[1]]);
        }
      }
      var need = KINDS[m.k];
      if (need ? pts.length !== need : pts.length < 1) return null;
      var out = {
        id: String(m.id || '').slice(0, 16) || 'm0', k: m.k, pts: pts,
        c: /^#[0-9a-f]{6}$/i.test(m.c) ? m.c.toLowerCase() : '#e23b3b',
        w: clamp(num(m.w, 4), 0, 4000)
      };
      if (m.k === 'text') {
        out.text = String(m.text == null ? '' : m.text).slice(0, 500);
        out.size = clamp(num(m.size, 24), 1, 8000);
        if (!out.text.trim()) return null;
      }
      if (m.k === 'step') out.r = clamp(num(m.r, 16), 1, 8000);
      if (m.k === 'redact') out.mode = own(REDACT_MODES, m.mode) ? m.mode : 'pixel';
      return out;
    }
    // Defensive read of a stored state (drafts may come from older code).
    function normalizeState(raw) {
      var s = emptyState();
      if (!raw || typeof raw !== 'object') return s;
      s.q = (Math.round(num(raw.q, 0)) % 4 + 4) % 4;
      s.fh = !!raw.fh; s.fv = !!raw.fv;
      s.st = clamp(num(raw.st, 0), -45, 45);
      var c = raw.crop;
      if (c && typeof c === 'object') {
        var x = clamp(num(c.x, 0), 0, 1), y = clamp(num(c.y, 0), 0, 1);
        var w = clamp(num(c.w, 1), 0, 1 - x), h = clamp(num(c.h, 1), 0, 1 - y);
        if (w > 1e-4 && h > 1e-4 && !(x === 0 && y === 0 && w === 1 && h === 1)) s.crop = { x: x, y: y, w: w, h: h };
      }
      s.sx = clamp(num(raw.sx, 1), 1e-4, 64); s.sy = clamp(num(raw.sy, 1), 1e-4, 64);
      var a = raw.adj || {};
      ADJ_KEYS.forEach(function (k) { s.adj[k] = clamp(Math.round(num(a[k], 0)), k === 'sharp' ? 0 : -100, 100); });
      if (Array.isArray(raw.marks)) {
        var seen = {};
        raw.marks.forEach(function (m) {
          var n = normMark(m);
          if (!n) return;
          while (seen[n.id]) n.id = n.id + 'x';
          seen[n.id] = 1;
          s.marks.push(n);
        });
      }
      return s;
    }

    // ---------------------------------------------------------------- geometry
    function frameSize(W, H, q) { return (q & 1) ? { w: H, h: W } : { w: W, h: H }; }
    // Original pixels → the turned (and mirrored) frame.
    function orientMatrix(W, H, q, fh, fv) {
      var m = q === 1 ? [0, 1, -1, 0, H, 0] : q === 2 ? [-1, 0, 0, -1, W, H] : q === 3 ? [0, -1, 1, 0, 0, W] : ID.slice();
      var f = frameSize(W, H, q);
      if (fh) m = mMul([-1, 0, 0, 1, f.w, 0], m);
      if (fv) m = mMul([1, 0, 0, -1, 0, f.h], m);
      return m;
    }
    // Smallest zoom that keeps a fw×fh frame covered by the same-size picture
    // turned by `deg` about its center (no empty corners).
    function straightenZoom(fw, fh, deg) {
      var t = Math.abs(num(deg, 0)) * Math.PI / 180;
      if (!t || !fw || !fh) return 1;
      return Math.cos(t) + Math.max(fw / fh, fh / fw) * Math.sin(t);
    }
    function straightenMatrix(fw, fh, deg) {
      if (!deg) return ID.slice();
      // A hair of extra zoom so antialiased edges never leave a sliver in a corner.
      var z = straightenZoom(fw, fh, deg) * 1.0015;
      return mMul(mT(fw / 2, fh / 2), mMul(mR(deg * Math.PI / 180), mMul(mS(z), mT(-fw / 2, -fh / 2))));
    }
    function cropPx(s, fw, fh) {
      var c = s.crop;
      if (!c) return { x: 0, y: 0, w: fw, h: fh };
      return { x: c.x * fw, y: c.y * fh, w: c.w * fw, h: c.h * fh };
    }
    function outputSize(s, W, H) {
      var f = frameSize(W, H, s.q), cp = cropPx(s, f.w, f.h);
      return { cw: cp.w, ch: cp.h, w: clamp(Math.round(cp.w * s.sx), 1, MAX_DIM), h: clamp(Math.round(cp.h * s.sy), 1, MAX_DIM) };
    }
    // Original pixels → output pixels. o.full: the whole straightened frame
    // (the crop view) instead of the crop; o.scale: an extra uniform scale (the
    // preview's working-copy scale); o.resize: apply the Resize factors;
    // o.w / o.h: force the output size (exports).
    function buildMatrix(s, W, H, o) {
      o = o || {};
      var f = frameSize(W, H, s.q);
      var cp = o.full ? { x: 0, y: 0, w: f.w, h: f.h } : cropPx(s, f.w, f.h);
      var k = o.scale || 1, rx = o.resize ? s.sx : 1, ry = o.resize ? s.sy : 1;
      var ow = o.w || clamp(Math.round(cp.w * rx * k), 1, MAX_DIM);
      var oh = o.h || clamp(Math.round(cp.h * ry * k), 1, MAX_DIM);
      var m = orientMatrix(W, H, s.q, s.fh, s.fv);
      m = mMul(straightenMatrix(f.w, f.h, s.st), m);
      m = mMul(mT(-cp.x, -cp.y), m);
      m = mMul(mS(ow / cp.w, oh / cp.h), m);
      return { m: m, w: ow, h: oh, fw: f.w, fh: f.h, crop: cp };
    }
    // Turning the output a quarter turn: flips swap (R·Fh = Fv·R), the crop
    // turns with it, the straighten angle commutes, resize factors swap.
    function rotateState(s, dir) {
      var n = cloneState(s), c = s.crop;
      n.q = (s.q + (dir < 0 ? 3 : 1)) % 4;
      n.fh = s.fv; n.fv = s.fh;
      n.sx = s.sy; n.sy = s.sx;
      if (c) n.crop = dir < 0 ? { x: c.y, y: 1 - c.x - c.w, w: c.h, h: c.w } : { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w };
      return n;
    }
    // Mirroring the output: the crop mirrors, the straighten angle negates.
    function flipState(s, axis) {
      var n = cloneState(s), c = s.crop;
      if (axis === 'v') { n.fv = !s.fv; if (c) n.crop = { x: c.x, y: 1 - c.y - c.h, w: c.w, h: c.h }; }
      else { n.fh = !s.fh; if (c) n.crop = { x: 1 - c.x - c.w, y: c.y, w: c.w, h: c.h }; }
      n.st = s.st ? -s.st : 0;
      return n;
    }
    function withStraighten(s, deg) { var n = cloneState(s); n.st = clamp(Math.round(num(deg, 0) * 10) / 10, -45, 45); return n; }
    // r in frame pixels; the whole frame means "no crop".
    function withCrop(s, r, fw, fh) {
      var n = cloneState(s);
      if (!r || (r.x <= 0.5 && r.y <= 0.5 && r.x + r.w >= fw - 0.5 && r.y + r.h >= fh - 0.5)) n.crop = null;
      else {
        var x = clamp(r.x / fw, 0, 1), y = clamp(r.y / fh, 0, 1);
        n.crop = { x: x, y: y, w: clamp(r.w / fw, 1e-4, 1 - x), h: clamp(r.h / fh, 1e-4, 1 - y) };
      }
      return n;
    }
    function withAdj(s, key, v) {
      var n = cloneState(s);
      if (key === '*') n.adj = emptyAdj();
      else if (ADJ_KEYS.indexOf(key) >= 0) n.adj[key] = clamp(Math.round(num(v, 0)), key === 'sharp' ? 0 : -100, 100);
      return n;
    }
    function withResize(s, sx, sy) { var n = cloneState(s); n.sx = sx; n.sy = sy; return n; }
    function resetGeometry(s) { var n = cloneState(s); n.q = 0; n.fh = n.fv = false; n.st = 0; n.crop = null; n.sx = n.sy = 1; return n; }

    // Crop handle drag in frame pixels, always from the rect at drag start.
    // h: 'move' | n s e w ne nw se sw; o: { aspect (w/h, 0 = free), bw, bh, min }.
    function cropDrag(r, h, dx, dy, o) {
      var bw = o.bw, bh = o.bh, a = o.aspect || 0, mn = Math.min(o.min || 16, bw, bh);
      if (h === 'move') return { x: clamp(r.x + dx, 0, bw - r.w), y: clamp(r.y + dy, 0, bh - r.h), w: r.w, h: r.h };
      var W_ = h.indexOf('w') >= 0, E_ = h.indexOf('e') >= 0, N_ = h.indexOf('n') >= 0, S_ = h.indexOf('s') >= 0;
      if (!a) {
        var x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h;
        if (W_) x0 = clamp(x0 + dx, 0, x1 - mn);
        if (E_) x1 = clamp(x1 + dx, x0 + mn, bw);
        if (N_) y0 = clamp(y0 + dy, 0, y1 - mn);
        if (S_) y1 = clamp(y1 + dy, y0 + mn, bh);
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
      var minW = Math.max(mn, mn * a);
      if ((W_ || E_) && (N_ || S_)) {
        // corner: the opposite corner stays put; follow the larger relative change
        var ax = E_ ? r.x : r.x + r.w, ay = S_ ? r.y : r.y + r.h;
        var w = E_ ? r.w + dx : r.w - dx, hh = S_ ? r.h + dy : r.h - dy;
        if (Math.abs(hh / r.h - 1) > Math.abs(w / r.w - 1)) w = hh * a;
        var maxW = Math.min(E_ ? bw - ax : ax, (S_ ? bh - ay : ay) * a);
        w = clamp(w, Math.min(minW, maxW), maxW);
        hh = w / a;
        return { x: E_ ? ax : ax - w, y: S_ ? ay : ay - hh, w: w, h: hh };
      }
      if (W_ || E_) {
        // side edge: the opposite edge stays, the height follows about the middle
        var ex = E_ ? r.x : r.x + r.w, cy = r.y + r.h / 2;
        var w2 = E_ ? r.w + dx : r.w - dx;
        var max2 = Math.min(E_ ? bw - ex : ex, 2 * Math.min(cy, bh - cy) * a);
        w2 = clamp(w2, Math.min(minW, max2), max2);
        return { x: E_ ? ex : ex - w2, y: cy - w2 / a / 2, w: w2, h: w2 / a };
      }
      var ey = S_ ? r.y : r.y + r.h, cx = r.x + r.w / 2;
      var h3 = S_ ? r.h + dy : r.h - dy;
      var max3 = Math.min(S_ ? bh - ey : ey, 2 * Math.min(cx, bw - cx) / a);
      h3 = clamp(h3, Math.min(minW / a, max3), max3);
      return { x: cx - h3 * a / 2, y: S_ ? ey : ey - h3, w: h3 * a, h: h3 };
    }
    // The largest rect of aspect `a` inside bw×bh, centered on (cx, cy).
    function fitAspect(a, bw, bh, cx, cy) {
      var w = bw, h = bw / a;
      if (h > bh) { h = bh; w = bh * a; }
      if (cx == null) cx = bw / 2;
      if (cy == null) cy = bh / 2;
      return { x: clamp(cx - w / 2, 0, bw - w), y: clamp(cy - h / 2, 0, bh - h), w: w, h: h };
    }
    var ASPECTS = { free: 0, '1:1': 1, '4:3': 4 / 3, '16:9': 16 / 9, '3:2': 3 / 2 };
    function aspectValue(id, portrait, fw, fh) {
      if (id === 'orig') return fw && fh ? fw / fh : 0;
      var a = ASPECTS[id] || 0;
      if (a && a !== 1 && portrait) a = 1 / a;
      return a;
    }
    // Resize input → factors. inp: { w | h | pctW | pctH, lock }.
    function resizeFrom(cw, ch, cur, inp) {
      var sx = cur.sx, sy = cur.sy;
      if (inp.w != null) { sx = num(inp.w, cw * sx) / cw; if (inp.lock) sy = sx; }
      else if (inp.h != null) { sy = num(inp.h, ch * sy) / ch; if (inp.lock) sx = sy; }
      else if (inp.pctW != null) { sx = num(inp.pctW, 100) / 100; if (inp.lock) sy = sx; }
      else if (inp.pctH != null) { sy = num(inp.pctH, 100) / 100; if (inp.lock) sx = sy; }
      return { sx: clamp(sx, 1 / cw, MAX_DIM / cw), sy: clamp(sy, 1 / ch, MAX_DIM / ch) };
    }
    // Final pixel size under a longest-side cap and a pixel-count cap.
    function exportDims(w, h, maxLong, maxArea) {
      var s = 1;
      if (maxLong > 0 && Math.max(w, h) > maxLong) s = maxLong / Math.max(w, h);
      if (maxArea > 0 && w * h * s * s > maxArea) s = Math.sqrt(maxArea / (w * h));
      return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)), s: s };
    }
    function fitWithin(w, h, maxLong, maxArea) { return exportDims(w, h, maxLong, maxArea); }

    // ------------------------------------------------------------------- marks
    // Marks: { id, k, pts: [[x, y]…] in original pixels, c: '#rrggbb', w: stroke
    // (original px) } + text {text, size} / step {r} / redact {mode}.
    // Box, ellipse and redact keep all four corners, so after a later turn the
    // shape still covers the same content (its output box = the corners' bbox).
    function bbox(pts) {
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (p[0] < x0) x0 = p[0];
        if (p[0] > x1) x1 = p[0];
        if (p[1] < y0) y0 = p[1];
        if (p[1] > y1) y1 = p[1];
      }
      if (x0 === Infinity) return { x: 0, y: 0, w: 0, h: 0 };
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    function pad(r, d) { return { x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d }; }
    function padRect(r, frac) { var dx = r.w * frac, dy = r.h * frac; return { x: r.x - dx, y: r.y - dy, w: r.w + 2 * dx, h: r.h + 2 * dy }; }
    function rectCorners(x0, y0, x1, y1) {
      var a = Math.min(x0, x1), b = Math.min(y0, y1), c = Math.max(x0, x1), d = Math.max(y0, y1);
      return [[a, b], [c, b], [c, d], [a, d]];
    }
    function mapPts(pts, m) { return pts.map(function (p) { return mApply(m, p[0], p[1]); }); }
    function arrowHead(lw) { return Math.max(lw * 4.2, 6); }
    function approxMeasure(text, px) { return text.length * px * 0.56; }
    // A mark's geometry in output pixels: pts, r (shape rect), box (with stroke), lw.
    function markGeom(mk, m, measure) {
      var s = mScaleOf(m), pts = mapPts(mk.pts, m), lw = (mk.w || 0) * s;
      var g = { k: mk.k, pts: pts, lw: lw, s: s, r: null, box: null };
      if (mk.k === 'box' || mk.k === 'ellipse' || mk.k === 'redact') { g.r = bbox(pts); g.box = pad(g.r, lw / 2); }
      else if (mk.k === 'text') {
        var size = mk.size * s, lines = String(mk.text).split('\n'), tw = 0;
        for (var i = 0; i < lines.length; i++) tw = Math.max(tw, (measure || approxMeasure)(lines[i], size));
        var th = lines.length * size * LINE_H;
        g.size = size; g.lines = lines;
        g.r = { x: pts[0][0] - tw / 2, y: pts[0][1] - th / 2, w: tw, h: th };
        g.box = pad(g.r, size * 0.12);
      } else if (mk.k === 'step') {
        var rr = mk.r * s;
        g.rad = rr;
        g.r = { x: pts[0][0] - rr, y: pts[0][1] - rr, w: 2 * rr, h: 2 * rr };
        g.box = g.r;
      } else {
        g.r = bbox(pts);
        g.box = pad(g.r, lw / 2 + (mk.k === 'arrow' ? arrowHead(lw) : 0));
      }
      return g;
    }
    function distSeg(px, py, ax, ay, bx, by) {
      var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      var t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
      var x = ax + t * dx - px, y = ay + t * dy - py;
      return Math.sqrt(x * x + y * y);
    }
    function polyDist(pts, x, y) {
      if (pts.length === 1) return Math.sqrt(Math.pow(pts[0][0] - x, 2) + Math.pow(pts[0][1] - y, 2));
      var d = Infinity;
      for (var i = 1; i < pts.length; i++) d = Math.min(d, distSeg(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
      return d;
    }
    function hitMark(mk, m, x, y, tol, measure) {
      var g = markGeom(mk, m, measure);
      if (mk.k === 'arrow' || mk.k === 'pen' || mk.k === 'hl') return polyDist(g.pts, x, y) <= tol + g.lw / 2;
      var b = g.box;
      return x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol;
    }
    // Topmost (latest) mark under (x, y) that passes `filter`.
    function hitTest(marks, m, x, y, tol, filter, measure) {
      for (var i = marks.length - 1; i >= 0; i--) {
        if (filter && !filter(marks[i])) continue;
        if (hitMark(marks[i], m, x, y, tol, measure)) return marks[i];
      }
      return null;
    }
    function moveMark(mk, dx, dy) {
      var n = {}, k;
      for (k in mk) if (own(mk, k)) n[k] = mk[k];
      n.pts = mk.pts.map(function (p) { return [p[0] + dx, p[1] + dy]; });
      return n;
    }
    function nextId(marks) {
      var n = 0;
      for (var i = 0; i < marks.length; i++) {
        var mm = /^m([0-9a-z]{1,8})$/.exec(String(marks[i].id));
        var v = mm ? parseInt(mm[1], 36) : -1;
        if (v >= n) n = v + 1;
      }
      return 'm' + n.toString(36);
    }
    // Steps number themselves by order, so deleting one renumbers the rest.
    function stepNumber(marks, id) {
      var n = 0;
      for (var i = 0; i < marks.length; i++) {
        if (marks[i].k === 'step') n++;
        if (marks[i].id === id) return n;
      }
      return n + 1;
    }
    function addMark(s, mk) { var n = cloneState(s); n.marks.push(mk); return n; }
    function replaceMark(s, mk) {
      var n = cloneState(s);
      n.marks = n.marks.map(function (x) { return x.id === mk.id ? mk : x; });
      return n;
    }
    function removeMark(s, id) { var n = cloneState(s); n.marks = n.marks.filter(function (x) { return x.id !== id; }); return n; }
    function setMarkProp(s, id, key, val) {
      var n = cloneState(s);
      n.marks = n.marks.map(function (x) {
        if (x.id !== id) return x;
        var c = {}, k;
        for (k in x) if (own(x, k)) c[k] = x[k];
        c[key] = val;
        return c;
      });
      return n;
    }
    // Drop freehand points closer than `tol` to the last kept one (the last point always stays).
    function simplify(pts, tol) {
      if (pts.length < 3) return pts.slice();
      var out = [pts[0]], t2 = tol * tol;
      for (var i = 1; i < pts.length - 1; i++) {
        var l = out[out.length - 1], dx = pts[i][0] - l[0], dy = pts[i][1] - l[1];
        if (dx * dx + dy * dy >= t2) out.push(pts[i]);
      }
      out.push(pts[pts.length - 1]);
      return out;
    }
    // Redaction strength follows the region's size, so preview and export match.
    function redactBlock(rw, rh) { return Math.max(4, Math.round(Math.sqrt(Math.max(1, rw * rh)) / 7)); }
    function redactRadius(rw, rh) { return Math.max(3, Math.round(Math.sqrt(Math.max(1, rw * rh)) / 8)); }

    // ------------------------------------------------------------------- color
    // In place on RGBA bytes (Uint8ClampedArray); alpha is never touched.
    var S2L = new Float64Array(256);
    for (var si = 0; si < 256; si++) {
      var sv = si / 255;
      S2L[si] = sv <= 0.04045 ? sv / 12.92 : Math.pow((sv + 0.055) / 1.055, 2.4);
    }
    function lin2srgb(v) {
      if (v <= 0) return 0;
      if (v >= 1) return 1;
      return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    }
    // One lookup table per channel: exposure (in linear light, ±2 stops) →
    // brightness (a midtone gamma; black and white stay put) → contrast (about
    // middle gray) → warmth (red/green up, blue down, or the reverse).
    function toneLUTs(adj) {
      var f = Math.pow(2, num(adj.exp, 0) / 50);
      var g = Math.pow(2, -num(adj.bri, 0) / 100);
      var c = num(adj.con, 0), k = c >= 0 ? 1 + c / 100 * 1.2 : 1 + c / 100 * 0.75;
      var t = num(adj.warm, 0) / 100, gr = 1 + 0.1 * t, gg = 1 + 0.035 * t, gb = 1 - 0.1 * t;
      var R = new Uint8ClampedArray(256), G = new Uint8ClampedArray(256), B = new Uint8ClampedArray(256);
      for (var v = 0; v < 256; v++) {
        var x = v / 255;
        if (f !== 1) x = lin2srgb(S2L[v] * f);
        if (g !== 1) x = Math.pow(x, g);
        if (k !== 1) x = (x - 0.5) * k + 0.5;
        x = clamp(x, 0, 1) * 255;
        R[v] = Math.round(x * gr); G[v] = Math.round(x * gg); B[v] = Math.round(x * gb);
      }
      return { r: R, g: G, b: B };
    }
    function applyAdjust(d, w, h, adj) {
      if (isIdentityAdj(adj)) return false;
      var L = toneLUTs(adj), R = L.r, G = L.g, B = L.b;
      var sat = 1 + num(adj.sat, 0) / 100, n = w * h * 4, i, r, g, b, y;
      if (sat === 1) {
        for (i = 0; i < n; i += 4) { d[i] = R[d[i]]; d[i + 1] = G[d[i + 1]]; d[i + 2] = B[d[i + 2]]; }
      } else {
        for (i = 0; i < n; i += 4) {
          r = R[d[i]]; g = G[d[i + 1]]; b = B[d[i + 2]];
          y = 0.299 * r + 0.587 * g + 0.114 * b;
          d[i] = y + (r - y) * sat; d[i + 1] = y + (g - y) * sat; d[i + 2] = y + (b - y) * sat;
        }
      }
      if (adj.sharp > 0) sharpen(d, w, h, adj.sharp / 100);
      return true;
    }
    // Laplacian sharpen: v + k·(4v − up − down − left − right), edges clamped.
    function sharpen(d, w, h, amount) {
      var k = clamp(num(amount, 0), 0, 1) * 0.9;
      if (!k || w < 1 || h < 1) return;
      var src = new Uint8ClampedArray(d), row = w * 4;
      for (var y = 0; y < h; y++) {
        var up = (y > 0 ? -row : 0), dn = (y < h - 1 ? row : 0);
        for (var x = 0; x < w; x++) {
          var i = (y * w + x) * 4, lf = x > 0 ? -4 : 0, rt = x < w - 1 ? 4 : 0;
          for (var c = 0; c < 3; c++) {
            var j = i + c, v = src[j];
            d[j] = v + k * (4 * v - src[j + up] - src[j + dn] - src[j + lf] - src[j + rt]);
          }
        }
      }
    }
    function iRect(w, h, rx, ry, rw, rh) {
      var x0 = clamp(Math.floor(rx), 0, w), y0 = clamp(Math.floor(ry), 0, h);
      var x1 = clamp(Math.ceil(rx + rw), 0, w), y1 = clamp(Math.ceil(ry + rh), 0, h);
      return { x0: x0, y0: y0, x1: x1, y1: y1 };
    }
    // Average color per block×block cell inside the rect (cells clipped to it).
    function pixelate(d, w, h, rx, ry, rw, rh, block) {
      var R = iRect(w, h, rx, ry, rw, rh), bs = Math.max(1, Math.round(block));
      for (var by = R.y0; by < R.y1; by += bs) {
        for (var bx = R.x0; bx < R.x1; bx += bs) {
          var ex = Math.min(bx + bs, R.x1), ey = Math.min(by + bs, R.y1), n = 0, s0 = 0, s1 = 0, s2 = 0, x, y, i;
          for (y = by; y < ey; y++) for (x = bx; x < ex; x++) { i = (y * w + x) * 4; s0 += d[i]; s1 += d[i + 1]; s2 += d[i + 2]; n++; }
          if (!n) continue;
          s0 = Math.round(s0 / n); s1 = Math.round(s1 / n); s2 = Math.round(s2 / n);
          for (y = by; y < ey; y++) for (x = bx; x < ex; x++) { i = (y * w + x) * 4; d[i] = s0; d[i + 1] = s1; d[i + 2] = s2; }
        }
      }
    }
    // Separable box blur inside the rect (samples clamp to its edges, so nothing
    // outside bleeds in or is changed); three passes approximate a Gaussian.
    function boxBlur(d, w, h, rx, ry, rw, rh, radius, passes) {
      var R = iRect(w, h, rx, ry, rw, rh), W = R.x1 - R.x0, H = R.y1 - R.y0, r = Math.max(0, Math.round(radius));
      if (W < 1 || H < 1 || !r) return;
      var a = new Float32Array(W * H * 4), b = new Float32Array(W * H * 4), x, y, c, i;
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        i = ((R.y0 + y) * w + R.x0 + x) * 4;
        var j = (y * W + x) * 4;
        a[j] = d[i]; a[j + 1] = d[i + 1]; a[j + 2] = d[i + 2];
      }
      var span = 2 * r + 1;
      function pass1(src, dst, len, count, stride, step) {
        // `count` lines of `len` samples; sample k of line l is at l·stride + k·step
        for (var l = 0; l < count; l++) {
          for (var ch = 0; ch < 3; ch++) {
            var base = l * stride + ch, sum = 0, k;
            for (k = -r; k <= r; k++) sum += src[base + clamp(k, 0, len - 1) * step];
            for (k = 0; k < len; k++) {
              dst[base + k * step] = sum / span;
              sum += src[base + Math.min(k + r + 1, len - 1) * step] - src[base + Math.max(k - r, 0) * step];
            }
          }
        }
      }
      for (var p = 0; p < (passes || 1); p++) {
        pass1(a, b, W, H, W * 4, 4);   // rows
        pass1(b, a, H, W, 4, W * 4);   // columns
      }
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        i = ((R.y0 + y) * w + R.x0 + x) * 4;
        var q = (y * W + x) * 4;
        for (c = 0; c < 3; c++) d[i + c] = Math.round(a[q + c]);
      }
    }

    // ------------------------------------------------------------- edit stack
    // A list of states with a cursor. push() drops the redo tail; a push with
    // the same `key` as the top entry replaces it (one undo step per slider
    // drag / crop session); the oldest step after the original is merged away
    // past `max`.
    function History(state, max) {
      this.list = [{ s: state, label: '', key: null }];
      this.i = 0;
      this.max = max || 200;
    }
    History.prototype.current = function () { return this.list[this.i].s; };
    History.prototype.push = function (s, label, key) {
      this.list.length = this.i + 1;
      var top = this.list[this.i];
      if (key && this.i > 0 && top.key === key) { top.s = s; if (label) top.label = label; return false; }
      this.list.push({ s: s, label: label || '', key: key || null });
      this.i++;
      while (this.list.length > this.max) { this.list.splice(1, 1); this.i--; }
      return true;
    };
    History.prototype.seal = function () { this.list[this.i].key = null; };
    History.prototype.canUndo = function () { return this.i > 0; };
    History.prototype.canRedo = function () { return this.i < this.list.length - 1; };
    History.prototype.undo = function () { if (!this.canUndo()) return null; this.i--; this.seal(); return this.current(); };
    History.prototype.redo = function () { if (!this.canRedo()) return null; this.i++; this.seal(); return this.current(); };
    History.prototype.undoLabel = function () { return this.i > 0 ? this.list[this.i].label : ''; };
    History.prototype.redoLabel = function () { return this.canRedo() ? this.list[this.i + 1].label : ''; };
    History.prototype.count = function () { return this.list.length - 1; };
    History.prototype.toJSON = function () {
      return { i: this.i, list: this.list.map(function (e) { return { s: e.s, label: e.label }; }) };
    };
    History.from = function (o, norm, max) {
      if (!o || !Array.isArray(o.list) || !o.list.length) return null;
      var h = new History((norm || normalizeState)(o.list[0].s), max);
      for (var i = 1; i < o.list.length; i++) h.list.push({ s: (norm || normalizeState)(o.list[i].s), label: String(o.list[i].label || ''), key: null });
      h.i = clamp(Math.round(num(o.i, h.list.length - 1)), 0, h.list.length - 1);
      return h;
    };

    // ------------------------------------------------------ note image tokens
    // The core's embedded-image tokens (txt.html IMG_TOKEN_RE): a content-hash
    // ref "![img:<j|w|a>#<hash>]" or legacy inline base64 "![img:<code>:<b64>]"
    // / "![img:<b64>]", each with an optional "|w<px>" display width.
    var TOKEN_SRC = '!\\[img:(?:([jwa])([:#]))?([A-Za-z0-9+/=]+)(?:\\|w(\\d{2,4}))?\\]';
    function tokenRe(flags) { return new RegExp(TOKEN_SRC, flags); }
    function readToken(m, base) {
      var ref = m[2] === '#';
      if (ref ? !/^[a-f0-9]{8,}$/.test(m[3]) : m[3].length < 24) return null;
      return {
        from: base + m.index, to: base + m.index + m[0].length, tok: m[0], ref: ref,
        code: m[1] || (ref ? 'w' : 'j'), data: m[3], w: m[4] ? parseInt(m[4], 10) : null
      };
    }
    function findTokens(text, base, limit) {
      var out = [], re = tokenRe('g'), m;
      text = String(text || '');
      if (text.indexOf('![img:') < 0) return out;
      while ((m = re.exec(text)) !== null) {
        var t = readToken(m, base || 0);
        if (t) out.push(t);
        if (limit && out.length >= limit) break;
      }
      return out;
    }
    // The picture "at the cursor": on the caret's line (nearest one), or — when
    // that line is blank — on the line above (where a fresh insert leaves it).
    function tokenAt(text, pos) {
      text = String(text || '');
      pos = clamp(pos | 0, 0, text.length);
      function onLine(ls, at) {
        var le = text.indexOf('\n', ls);
        if (le < 0) le = text.length;
        var toks = findTokens(text.slice(ls, le), ls), best = null, bd = Infinity;
        for (var i = 0; i < toks.length; i++) {
          var t = toks[i], d = at >= t.from && at <= t.to ? 0 : Math.min(Math.abs(at - t.from), Math.abs(at - t.to));
          if (d < bd) { bd = d; best = t; }
        }
        return { tok: best, blank: !text.slice(ls, le).trim() };
      }
      var ls = text.lastIndexOf('\n', pos - 1) + 1;
      var here = onLine(ls, pos);
      if (here.tok) return here.tok;
      if (here.blank && ls > 0) {
        var pls = text.lastIndexOf('\n', ls - 2) + 1;
        return onLine(pls, ls - 1).tok;
      }
      return null;
    }
    function tokensInRange(text, from, to) {
      return findTokens(text).filter(function (t) { return t.to > from && t.from < to; });
    }
    // Where `tok` sits now: the occurrence nearest the remembered position.
    function findTokenNear(text, tok, pos) {
      var best = -1, bd = Infinity, i = -1;
      if (!tok) return -1;
      while ((i = text.indexOf(tok, i + 1)) >= 0) {
        var d = Math.abs(i - pos);
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }
    // After the core inserted "\n" + newToken + "\n" right behind the old token
    // (the caret was parked there), fold the new one into the old one's spot:
    // drop old token + separator and the trailing newline the core added, and
    // carry the old "|w<px>" width over. null when nothing new landed there.
    function planReplace(text, oldFrom, oldTok) {
      var oldTo = oldFrom + oldTok.length;
      if (text.slice(oldFrom, oldTo) !== oldTok) return null;
      var m = tokenRe('').exec(text.slice(oldTo, oldTo + 200));
      if (!m || m.index > 2) return null;
      var newFrom = oldTo + m.index, newTo = newFrom + m[0].length, newTok = m[0];
      var changes = [{ from: oldFrom, to: newFrom, insert: '' }];
      var ws = /\|w\d{2,4}\]$/.exec(oldTok);
      if (ws && newTok.indexOf('|') < 0) {
        var sfx = ws[0].slice(0, -1);
        changes.push({ from: newTo - 1, to: newTo - 1, insert: sfx });
        newTok = newTok.slice(0, -1) + sfx + ']';
      }
      if (text.charAt(newTo) === '\n') changes.push({ from: newTo, to: newTo + 1, insert: '' });
      return { changes: changes, newTok: newTok };
    }
    function applyChanges(text, changes) {
      var cs = changes.slice().sort(function (a, b) { return b.from - a.from; });
      for (var i = 0; i < cs.length; i++) text = text.slice(0, cs[i].from) + (cs[i].insert || '') + text.slice(cs[i].to);
      return text;
    }

    // ---------------------------------------------------------------- metadata
    // What a file carries besides pixels (JPEG / PNG / WebP / HEIF): EXIF with
    // GPS, camera make/model, date; XMP, ICC, text chunks. Exports re-encode
    // through a canvas and carry none of it — this tells the user what went.
    function metaInfo(b) {
      var out = { type: '', exif: false, gps: false, make: '', model: '', date: '', orientation: 0, xmp: false, icc: false, text: false };
      if (!b || b.length < 12) return out;
      var i, len;
      function str(o, n) { var s = ''; for (var k = 0; k < n && o + k < b.length; k++) s += String.fromCharCode(b[o + k]); return s; }
      if (b[0] === 0xFF && b[1] === 0xD8) {
        out.type = 'jpeg';
        i = 2;
        while (i + 4 <= b.length) {
          if (b[i] !== 0xFF) break;
          var mk = b[i + 1];
          if (mk === 0xFF) { i++; continue; }
          if (mk === 0xD8 || mk === 0x01 || (mk >= 0xD0 && mk <= 0xD7)) { i += 2; continue; }
          if (mk === 0xDA || mk === 0xD9) break;
          len = (b[i + 2] << 8) | b[i + 3];
          if (len < 2) break;
          var ds = i + 4, de = Math.min(b.length, i + 2 + len);
          if (mk === 0xE1 && str(ds, 6) === 'Exif\0\0') parseTiff(b, ds + 6, de, out);
          else if (mk === 0xE1 && str(ds, 28) === 'http://ns.adobe.com/xap/1.0/') out.xmp = true;
          else if (mk === 0xE2 && str(ds, 11) === 'ICC_PROFILE') out.icc = true;
          else if (mk === 0xED || mk === 0xFE) out.text = true;
          i += 2 + len;
        }
      } else if (b[0] === 0x89 && str(1, 3) === 'PNG') {
        out.type = 'png';
        i = 8;
        while (i + 8 <= b.length) {
          len = ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
          var ty = str(i + 4, 4);
          if (ty === 'eXIf') parseTiff(b, i + 8, Math.min(b.length, i + 8 + len), out);
          else if (ty === 'tEXt' || ty === 'iTXt' || ty === 'zTXt') {
            out.text = true;
            if (str(i + 8, 17) === 'XML:com.adobe.xmp') out.xmp = true;
          } else if (ty === 'iCCP') out.icc = true;
          else if (ty === 'IEND') break;
          i += 12 + len;
        }
      } else if (str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP') {
        out.type = 'webp';
        i = 12;
        while (i + 8 <= b.length) {
          var cc = str(i, 4);
          len = b[i + 4] + (b[i + 5] << 8) + (b[i + 6] << 16) + ((b[i + 7] << 24) >>> 0);
          var cs = i + 8, ce = Math.min(b.length, cs + len);
          if (cc === 'EXIF') parseTiff(b, str(cs, 6) === 'Exif\0\0' ? cs + 6 : cs, ce, out);
          else if (cc === 'XMP ') out.xmp = true;
          else if (cc === 'ICCP') out.icc = true;
          i = cs + len + (len & 1);
        }
      } else if (str(4, 4) === 'ftyp') {
        var brand = str(8, 4);
        if (/^(heic|heix|hevc|mif1|msf1|avif)$/.test(brand)) {
          out.type = brand === 'avif' ? 'avif' : 'heic';
          // HEIF keeps EXIF in an item; look for the TIFF header after an "Exif" marker.
          var lim = Math.min(b.length, 1 << 20);
          for (i = 12; i < lim - 10; i++) {
            if (b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66 && b[i + 4] === 0 && b[i + 5] === 0) {
              parseTiff(b, i + 6, Math.min(b.length, i + 6 + 65536), out);
              if (out.exif) break;
            }
          }
        }
      }
      return out;
    }
    function parseTiff(b, s, e, out) {
      if (e - s < 8) return;
      var le = b[s] === 0x49 && b[s + 1] === 0x49;
      if (!le && !(b[s] === 0x4D && b[s + 1] === 0x4D)) return;
      function u16(o) { o += s; if (o < s || o + 2 > e) return -1; return le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]; }
      function u32(o) {
        o += s;
        if (o < s || o + 4 > e) return -1;
        return le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + ((b[o + 3] << 24) >>> 0)
          : ((b[o] << 24) >>> 0) + ((b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]);
      }
      if (u16(2) !== 42) return;
      out.exif = true;
      function ascii(entry, count) {
        var o = count <= 4 ? entry + 8 : u32(entry + 8), t = '';
        if (o < 0) return '';
        for (var k = 0; k < count && k < 256; k++) {
          var at = s + o + k;
          if (at >= e) break;
          var ch = b[at];
          if (!ch) break;
          t += String.fromCharCode(ch);
        }
        return t.trim();
      }
      var seen = {};
      function ifd(off, fn) {
        if (off <= 0 || seen[off]) return;
        seen[off] = 1;
        var n = u16(off);
        if (n < 0 || n > 512) return;
        for (var k = 0; k < n; k++) {
          var en = off + 2 + k * 12;
          var tag = u16(en), type = u16(en + 2), count = u32(en + 4);
          if (tag < 0) return;
          fn(tag, type, count, en);
        }
      }
      ifd(u32(4), function (tag, type, count, en) {
        if (tag === 0x010F && type === 2) out.make = ascii(en, count);
        else if (tag === 0x0110 && type === 2) out.model = ascii(en, count);
        else if (tag === 0x0132 && type === 2 && !out.date) out.date = ascii(en, count);
        else if (tag === 0x0112) out.orientation = u16(en + 8);
        else if (tag === 0x8825) {
          ifd(u32(en + 8), function (gt) { if (gt >= 1 && gt <= 4) out.gps = true; });
        } else if (tag === 0x8769) {
          ifd(u32(en + 8), function (xt, xtype, xcount, xen) {
            if ((xt === 0x9003 || xt === 0x9004) && xtype === 2) out.date = ascii(xen, xcount) || out.date;
          });
        }
      });
    }

    // ----------------------------------------------------- target-size search
    // enc(q) → bytes (or a Promise of them). The largest quality in [lo, hi]
    // whose output fits `target`, by binary search; fits:false (with the size
    // at lo) when even the lowest quality is too big.
    function searchQuality(enc, target, o) {
      o = o || {};
      var lo = o.lo != null ? o.lo : 0.05, hi = o.hi != null ? o.hi : 0.95, steps = o.steps || 7, tries = 0;
      function run(q) { tries++; return Promise.resolve(enc(q)).then(function (size) { return { q: q, size: +size }; }); }
      return run(hi).then(function (top) {
        if (top.size <= target) return { q: hi, size: top.size, fits: true, tries: tries };
        return run(lo).then(function (bot) {
          if (bot.size > target) return { q: lo, size: bot.size, fits: false, tries: tries };
          var best = bot, a = lo, z = hi, n = 0;
          function step() {
            if (n++ >= steps || z - a < 0.01) return { q: best.q, size: best.size, fits: true, tries: tries };
            var mid = Math.round((a + z) * 500) / 1000;
            return run(mid).then(function (r) {
              if (r.size <= target) { if (r.q > best.q) best = r; a = mid; } else z = mid;
              return step();
            });
          }
          return step();
        });
      });
    }
    // enc(scale, q) → bytes. Quality first (down to o.floor), then shrink the
    // picture by roughly √(target/size) per round; lossless formats search the
    // scale alone. Returns { scale, q, size, fits, tries }.
    function searchTarget(enc, target, o) {
      o = o || {};
      var minScale = o.minScale || 0.02, rounds = o.rounds || 6, floor = o.floor != null ? o.floor : 0.4, tries = 0;
      function size(scale, q) { tries++; return Promise.resolve(enc(scale, q)).then(function (v) { return +v; }); }
      if (o.lossless) {
        return size(1, 1).then(function (s1) {
          if (s1 <= target) return { scale: 1, q: 1, size: s1, fits: true, tries: tries };
          var a = minScale, z = 1, best = null, n = 0, guess = clamp(Math.sqrt(target / s1) * 0.98, minScale, 1);
          function step(sc) {
            return size(sc, 1).then(function (sz) {
              if (sz <= target) { if (!best || sc > best.scale) best = { scale: sc, size: sz }; a = sc; } else z = sc;
              if (++n >= 9 || z - a < 0.005) {
                if (best) return { scale: best.scale, q: 1, size: best.size, fits: true, tries: tries };
                return size(minScale, 1).then(function (sm) { return { scale: minScale, q: 1, size: sm, fits: sm <= target, tries: tries }; });
              }
              return step(Math.round((a + z) * 5000) / 10000);
            });
          }
          return step(guess);
        });
      }
      var scale = 1, r = 0;
      function round() {
        var last = r === rounds - 1 || scale <= minScale;
        return searchQuality(function (q) { return size(scale, q); }, target, { lo: last ? 0.05 : floor, hi: o.hi || 0.95, steps: o.steps || 6 }).then(function (res) {
          if (res.fits || last) return { scale: scale, q: res.q, size: res.size, fits: res.fits, tries: tries };
          r++;
          scale = Math.max(minScale, scale * clamp(Math.sqrt(target / res.size) * 0.95, 0.2, 0.92));
          return round();
        });
      }
      return round();
    }
    function formatBytes(n) {
      n = Math.max(0, Math.round(num(n, 0)));
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n < 10240 ? (n / 1024).toFixed(1) : Math.round(n / 1024)) + ' KB';
      return (n / 1048576).toFixed(n < 10485760 ? 2 : 1) + ' MB';
    }

    return {
      MAX_DIM: MAX_DIM, LINE_H: LINE_H, ADJ_KEYS: ADJ_KEYS, KINDS: KINDS, ASPECTS: ASPECTS, TOKEN_SRC: TOKEN_SRC,
      clamp: clamp, mMul: mMul, mInv: mInv, mApply: mApply, mScaleOf: mScaleOf, mT: mT, mS: mS, mR: mR,
      emptyState: emptyState, emptyAdj: emptyAdj, cloneState: cloneState, normalizeState: normalizeState, normMark: normMark,
      isIdentityAdj: isIdentityAdj,
      frameSize: frameSize, orientMatrix: orientMatrix, straightenZoom: straightenZoom, straightenMatrix: straightenMatrix,
      cropPx: cropPx, outputSize: outputSize, buildMatrix: buildMatrix, rotateState: rotateState, flipState: flipState,
      withStraighten: withStraighten, withCrop: withCrop, withAdj: withAdj, withResize: withResize, resetGeometry: resetGeometry,
      cropDrag: cropDrag, fitAspect: fitAspect, aspectValue: aspectValue, resizeFrom: resizeFrom,
      exportDims: exportDims, fitWithin: fitWithin,
      bbox: bbox, padRect: padRect, rectCorners: rectCorners, mapPts: mapPts, markGeom: markGeom, arrowHead: arrowHead,
      hitMark: hitMark, hitTest: hitTest, polyDist: polyDist, moveMark: moveMark, nextId: nextId, stepNumber: stepNumber,
      addMark: addMark, replaceMark: replaceMark, removeMark: removeMark, setMarkProp: setMarkProp, simplify: simplify,
      redactBlock: redactBlock, redactRadius: redactRadius,
      toneLUTs: toneLUTs, applyAdjust: applyAdjust, sharpen: sharpen, pixelate: pixelate, boxBlur: boxBlur,
      History: History,
      findTokens: findTokens, tokenAt: tokenAt, tokensInRange: tokensInRange, findTokenNear: findTokenNear,
      planReplace: planReplace, applyChanges: applyChanges,
      metaInfo: metaInfo,
      searchQuality: searchQuality, searchTarget: searchTarget, formatBytes: formatBytes
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // ===========================================================================
  // UI
  // ===========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('photoedit.css');
  var M = Model;

  var PANEL_ID = 'photoedit-panel', NAME = 'Photo Edit', ICON = '📸';
  var DESCRIPTION = 'Crop, straighten, adjust, mark up and redact photos before they go in a note — exports strip location data';
  var TAGS = 'photo,photo editor,edit photo,image,image editor,picture,crop,rotate,straighten,flip,resize,scale,adjust,exposure,brightness,contrast,saturation,warmth,sharpen,annotate,markup,mark up,arrow,box,circle,highlight,highlighter,text,label,steps,numbered,redact,blur,pixelate,hide faces,faces,privacy,exif,metadata,location,gps,compress,file size,jpeg,png,webp,camera,screenshot,paste,share';
  var PREF_KEY = 'cade-photoedit-prefs', DRAFT_KEY = 'photoedit:draft', SRC_KEY = 'photoedit:src';
  var MIME = { j: 'image/jpeg', w: 'image/webp', a: 'image/avif' };
  var FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  function coarse() { try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  var PHONEISH = coarse() || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  var WORK_LONG = PHONEISH ? 2048 : 2560, WORK_AREA = PHONEISH ? 3.2e6 : 5.2e6;   // the on-screen working copy
  var EXPORT_AREA = PHONEISH ? 16777216 : 40e6;                                   // biggest export (16 MP / 40 MP)
  var NOTE_LONG = 800;                                                             // the core stores pictures at ≤ 800 px

  // The app's highlight palette (txt.html AUTOCOLOR_CSS) plus white and black.
  var COLORS = [['Red', '#e23b3b'], ['Orange', '#ea7a25'], ['Yellow', '#caa218'], ['Green', '#16a34a'], ['Blue', '#2f7ef0'],
    ['Purple', '#a45cf0'], ['Pink', '#e0489b'], ['Gray', '#8b93a1'], ['White', '#ffffff'], ['Black', '#111111']];
  // Mark sizes as fractions of the picture's short side: stroke, text, step radius.
  var SIZES = { S: { w: 0.004, t: 0.035, r: 0.024 }, M: { w: 0.008, t: 0.055, r: 0.036 }, L: { w: 0.015, t: 0.085, r: 0.052 } };
  var SIZE_NAMES = { S: 'Small', M: 'Medium', L: 'Large' };
  var HL_MUL = 3.5, HL_ALPHA = 0.38;
  var TOOLS = [['select', 'Select', 'Select — move, recolor or delete a mark'], ['arrow', 'Arrow', 'Arrow'], ['box', 'Box', 'Box'],
    ['ellipse', 'Ellipse', 'Ellipse'], ['pen', 'Pen', 'Pen'], ['hl', 'Highlighter', 'Highlighter'], ['text', 'Text', 'Text — tap to type, tap text to edit'],
    ['step', 'Steps', 'Numbered steps — tap to drop the next number']];
  var LABELS = { arrow: 'Arrow', box: 'Box', ellipse: 'Ellipse', pen: 'Pen', hl: 'Highlight', text: 'Text', step: 'Step', redact: 'Redaction' };
  var ADJ = [['exp', 'Exposure'], ['bri', 'Brightness'], ['con', 'Contrast'], ['sat', 'Saturation'], ['warm', 'Warmth'], ['sharp', 'Sharpen']];
  var ASPECTS = [['free', 'Free'], ['orig', 'Original'], ['1:1', '1:1'], ['4:3', '4:3'], ['16:9', '16:9'], ['3:2', '3:2']];
  var RMODES = [['pixel', 'Pixelate'], ['blur', 'Blur'], ['solid', 'Solid']];
  var FORMATS = { jpeg: { label: 'JPEG', mime: 'image/jpeg', ext: 'jpg' }, png: { label: 'PNG', mime: 'image/png', ext: 'png' }, webp: { label: 'WebP', mime: 'image/webp', ext: 'webp' } };
  var MAX_LONGS = [0, 4096, 2048, 1600, 1280, 1024, 800];
  var TARGETS = [0, 100, 200, 500, 1024, 2048, 5120];   // KB
  var TABS = [['crop', 'Crop'], ['adjust', 'Adjust'], ['markup', 'Markup'], ['redact', 'Redact'], ['size', 'Resize']];
  var HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    open: svg('<rect x="3" y="5" width="14" height="14" rx="2"/><circle cx="8" cy="10" r="1.5"/><path d="M17 15l-3.5-3.5L6 19"/><path d="M20 3v6M17 6h6"/>'),
    trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
    crop: svg('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>'),
    adjust: svg('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
    markup: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    redact: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'),
    size: svg('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
    rotl: svg('<rect x="4" y="10" width="11" height="10" rx="1.5"/><path d="M20 14V9a5 5 0 0 0-5-5h-4"/><path d="M13 2l-2 2 2 2"/>'),
    rotr: svg('<rect x="9" y="10" width="11" height="10" rx="1.5"/><path d="M4 14V9a5 5 0 0 1 5-5h4"/><path d="M11 2l2 2-2 2"/>'),
    fliph: svg('<path d="M12 3v18" stroke-dasharray="2 2.5"/><path d="M9 7v10H3z"/><path d="M15 7v10h6z"/>'),
    flipv: svg('<path d="M3 12h18" stroke-dasharray="2 2.5"/><path d="M7 9h10V3z"/><path d="M7 15h10v6z"/>'),
    orient: svg('<rect x="3" y="7" width="12" height="9" rx="1"/><rect x="11" y="4" width="9" height="16" rx="1" stroke-dasharray="2 2"/>'),
    select: svg('<path d="M6 3l12 9-5.5 1L10 19z"/>'),
    arrow: svg('<path d="M5 19L19 5"/><path d="M10 5h9v9"/>'),
    box: svg('<rect x="4" y="6" width="16" height="12" rx="1"/>'),
    ellipse: svg('<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>'),
    pen: svg('<path d="M3 17c3-6 5.5-9 7.5-7s-2.5 7 .5 8 5-6 10-9"/>'),
    hl: svg('<path d="M15 4l5 5-8 8H7v-5z"/><path d="M4 21h9"/>'),
    text: svg('<path d="M5 7V4h14v3M12 4v16M9 20h6"/>'),
    step: svg('<circle cx="12" cy="12" r="8.5"/><path d="M10.5 9.5L12.5 8v8"/>'),
    camera: svg('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>'),
    photo: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-9 9"/>'),
    paste: svg('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    face: svg('<circle cx="12" cy="12" r="8.5"/><path d="M9 10h.01M15 10h.01M8.5 14.5a5 5 0 0 0 7 0"/>'),
    download: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
    share: svg('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>'),
    shield: svg('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'),
    note: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
    flip: svg('<path d="M7 7h10l-2-2M17 17H7l2 2"/>')
  };

  // ------------------------------------------------------------------ prefs
  function defaultPrefs() {
    return { tab: 'crop', tool: 'arrow', color: '#e23b3b', size: 'M', rmode: 'pixel', aspect: 'free', adj: 'exp',
      fmt: 'jpeg', q: 85, maxLong: 0, target: 0, unit: 'px', lock: true };
  }
  var prefs = defaultPrefs();
  function loadPrefs() {
    var p = defaultPrefs(), o = null;
    try { o = JSON.parse(Cade.store.get(PREF_KEY) || 'null'); } catch (e) { o = null; }
    if (o && typeof o === 'object') {
      if (TABS.some(function (t) { return t[0] === o.tab; })) p.tab = o.tab;
      if (TOOLS.some(function (t) { return t[0] === o.tool; })) p.tool = o.tool;
      if (COLORS.some(function (c) { return c[1] === o.color; })) p.color = o.color;
      if (SIZES[o.size]) p.size = o.size;
      if (RMODES.some(function (r) { return r[0] === o.rmode; })) p.rmode = o.rmode;
      if (ASPECTS.some(function (a) { return a[0] === o.aspect; })) p.aspect = o.aspect;
      if (ADJ.some(function (a) { return a[0] === o.adj; })) p.adj = o.adj;
      if (FORMATS[o.fmt]) p.fmt = o.fmt;
      if (o.q >= 10 && o.q <= 100) p.q = Math.round(o.q);
      if (MAX_LONGS.indexOf(o.maxLong) >= 0) p.maxLong = o.maxLong;
      if (TARGETS.indexOf(o.target) >= 0) p.target = o.target;
      if (o.unit === 'px' || o.unit === '%') p.unit = o.unit;
      if (typeof o.lock === 'boolean') p.lock = o.lock;
    }
    if (p.fmt === 'webp' && !canEncode('image/webp')) p.fmt = 'jpeg';
    prefs = p;
  }
  function savePrefs() { try { Cade.store.set(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }

  // ------------------------------------------------------------------ helpers
  var P = null;   // the open panel (UI refs + view state)
  var E = null;   // the photo being edited
  var G = null;   // the gesture in progress
  function q(sel) { return P.el.querySelector(sel); }
  function qa(sel) { return Array.prototype.slice.call(P.el.querySelectorAll(sel)); }
  function toast(msg, type, ms) { try { Cade.showToast(msg, type || 'info', ms || 2200); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function newCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
  function ctxOf(c) { return c.__ctx || (c.__ctx = c.getContext('2d', { willReadFrequently: true })); }
  function free(c) { if (c) { try { c.width = 0; c.height = 0; } catch (e) {} } }
  function luma(hex) { var n = parseInt(String(hex).slice(1), 16) || 0; return ((n >> 16 & 255) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114) / 255; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function modKey() { return /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl'; }
  function sign(v) { return v > 0 ? '+' + v : v < 0 ? '−' + Math.abs(v) : '0'; }
  function activeRoom() { try { return Cade.roomsApi && Cade.roomsApi.activeRoom ? Cade.roomsApi.activeRoom() : null; } catch (e) { return null; } }
  var _enc = {};
  function canEncode(mime) {
    if (mime in _enc) return _enc[mime];
    try { var c = newCanvas(2, 2); _enc[mime] = c.toDataURL(mime).indexOf('data:' + mime) === 0; } catch (e) { _enc[mime] = false; }
    return _enc[mime];
  }
  function ago(t) {
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }
  function baseName() {
    var n = String(E && E.name || 'photo').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[^\w\- ]+/g, '').trim();
    return (n || 'photo').slice(0, 60);
  }
  function b64ToBlob(b64, mime) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  function readBytes(blob) {
    var part = blob.size > 40 * 1048576 ? blob.slice(0, 1048576) : blob;
    var p = part.arrayBuffer ? part.arrayBuffer() : new Response(part).arrayBuffer();
    return p.then(function (buf) { return new Uint8Array(buf); });
  }
  function isImageFile(f) { return !!f && (/^image\//.test(f.type || '') || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tiff?)$/i.test(f.name || '')); }

  // --------------------------------------------------------------- decoding
  // EXIF orientation is applied by the browser (createImageBitmap 'from-image', <img>).
  function decodeImg(blob) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () { res({ src: img, w: img.naturalWidth, h: img.naturalHeight, close: function () { URL.revokeObjectURL(url); } }); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('decode')); };
      img.src = url;
    });
  }
  function decode(blob) {
    if (typeof window.createImageBitmap === 'function') {
      return window.createImageBitmap(blob, { imageOrientation: 'from-image' }).then(function (bm) {
        return { src: bm, w: bm.width, h: bm.height, close: function () { try { bm.close(); } catch (e) {} } };
      }).catch(function () { return decodeImg(blob); });
    }
    return decodeImg(blob);
  }
  // Downscale in halving steps (clean on browsers without mipmapped scaling).
  function scaledCopy(src, sw, sh, tw, th) {
    var cur = src, cw = sw, ch = sh, tmp = null;
    while (cw > tw * 2 && ch > th * 2) {
      var nw = Math.max(tw, Math.round(cw / 2)), nh = Math.max(th, Math.round(ch / 2));
      var c = newCanvas(nw, nh), x = c.getContext('2d');
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(cur, 0, 0, nw, nh);
      if (tmp) free(tmp);
      tmp = cur = c; cw = nw; ch = nh;
    }
    var out = newCanvas(tw, th), o = ctxOf(out);
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
    o.drawImage(cur, 0, 0, tw, th);
    if (tmp) free(tmp);
    return out;
  }
  function hasAlpha(c) {
    try {
      var d = ctxOf(c).getImageData(0, 0, c.width, c.height).data, step = Math.max(1, Math.floor(c.width * c.height / 60000)) * 4;
      for (var i = 3; i < d.length; i += step) if (d[i] < 250) return true;
    } catch (e) {}
    return false;
  }

  // ---------------------------------------------------------------- painting
  function paintGeometry(x, src, W, H, m, w, h) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, w, h);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    x.drawImage(src, 0, 0, W, H);
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  function adjustCanvas(c, adj) {
    var x = ctxOf(c), id = x.getImageData(0, 0, c.width, c.height);
    if (M.applyAdjust(id.data, c.width, c.height, adj)) x.putImageData(id, 0, 0);
  }
  var _mctx = null;
  function measureText(text, px) {
    if (!_mctx) _mctx = document.createElement('canvas').getContext('2d');
    _mctx.font = '700 ' + px + 'px ' + FONT;
    return _mctx.measureText(text).width;
  }
  function paintRedact(x, mk, m) {
    var g = M.markGeom(mk, m), r = g.r, cw = x.canvas.width, ch = x.canvas.height;
    var x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y));
    var x1 = Math.min(cw, Math.ceil(r.x + r.w)), y1 = Math.min(ch, Math.ceil(r.y + r.h));
    if (x1 - x0 < 1 || y1 - y0 < 1) return;
    if (mk.mode === 'solid') { x.fillStyle = '#111111'; x.fillRect(x0, y0, x1 - x0, y1 - y0); return; }
    var w = x1 - x0, h = y1 - y0, id = x.getImageData(x0, y0, w, h);
    if (mk.mode === 'blur') M.boxBlur(id.data, w, h, 0, 0, w, h, M.redactRadius(r.w, r.h), 3);
    else M.pixelate(id.data, w, h, 0, 0, w, h, M.redactBlock(r.w, r.h));
    x.putImageData(id, x0, y0);
  }
  function strokePts(x, pts, lw) {
    var same = pts.every(function (p) { return Math.abs(p[0] - pts[0][0]) < 0.01 && Math.abs(p[1] - pts[0][1]) < 0.01; });
    x.beginPath();
    if (same) { x.arc(pts[0][0], pts[0][1], Math.max(0.5, lw / 2), 0, Math.PI * 2); x.fill(); return; }
    x.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 2) x.lineTo(pts[1][0], pts[1][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      x.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    if (pts.length > 2) x.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    x.stroke();
  }
  function paintArrow(x, a, b, lw) {
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.5) return;
    var ux = dx / len, uy = dy / len, head = Math.min(M.arrowHead(lw), len * 0.7), wing = head * 0.58;
    var bx = b[0] - ux * head * 0.82, by = b[1] - uy * head * 0.82;
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(bx, by); x.stroke();
    x.beginPath();
    x.moveTo(b[0], b[1]);
    x.lineTo(b[0] - ux * head - uy * wing, b[1] - uy * head + ux * wing);
    x.lineTo(b[0] - ux * head * 0.82, b[1] - uy * head * 0.82);
    x.lineTo(b[0] - ux * head + uy * wing, b[1] - uy * head - ux * wing);
    x.closePath();
    x.lineWidth = Math.max(1, lw * 0.5);
    x.fill(); x.stroke();
  }
  function paintMark(x, mk, m, stepNo) {
    var g = M.markGeom(mk, m, measureText), lw = Math.max(1, g.lw);
    x.save();
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = mk.c; x.fillStyle = mk.c; x.lineWidth = lw;
    if (mk.k !== 'hl' && mk.k !== 'text') { x.shadowColor = 'rgba(0,0,0,0.3)'; x.shadowBlur = Math.max(1, lw * 0.9); }
    if (mk.k === 'arrow') paintArrow(x, g.pts[0], g.pts[1], lw);
    else if (mk.k === 'box') x.strokeRect(g.r.x, g.r.y, g.r.w, g.r.h);
    else if (mk.k === 'ellipse') {
      x.beginPath();
      x.ellipse(g.r.x + g.r.w / 2, g.r.y + g.r.h / 2, Math.max(0.5, g.r.w / 2), Math.max(0.5, g.r.h / 2), 0, 0, Math.PI * 2);
      x.stroke();
    } else if (mk.k === 'pen') strokePts(x, g.pts, lw);
    else if (mk.k === 'hl') { x.globalAlpha = HL_ALPHA; strokePts(x, g.pts, lw); }
    else if (mk.k === 'text') {
      x.font = '700 ' + g.size + 'px ' + FONT;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = Math.max(1, g.size * 0.16);
      x.strokeStyle = luma(mk.c) > 0.62 ? 'rgba(0,0,0,0.82)' : 'rgba(255,255,255,0.92)';
      var lh = g.size * M.LINE_H, y0 = g.pts[0][1] - (g.lines.length - 1) * lh / 2;
      for (var i = 0; i < g.lines.length; i++) {
        x.strokeText(g.lines[i], g.pts[0][0], y0 + i * lh);
        x.fillText(g.lines[i], g.pts[0][0], y0 + i * lh);
      }
    } else if (mk.k === 'step') {
      var c = g.pts[0], r = g.rad;
      x.beginPath(); x.arc(c[0], c[1], r, 0, Math.PI * 2); x.fill();
      x.shadowColor = 'transparent';
      x.lineWidth = Math.max(1, r * 0.15); x.strokeStyle = luma(mk.c) > 0.62 ? 'rgba(0,0,0,0.7)' : '#ffffff'; x.stroke();
      x.fillStyle = luma(mk.c) > 0.62 ? '#111111' : '#ffffff';
      var label = String(stepNo || 1);
      x.font = '800 ' + (r * (label.length > 1 ? 0.95 : 1.15)) + 'px ' + FONT;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(label, c[0], c[1] + r * 0.06);
    }
    x.restore();
  }
  // Redactions act on the photo first, then annotations draw on top in order.
  function paintMarks(x, marks, m, skipId) {
    var i, mk, steps = 0;
    for (i = 0; i < marks.length; i++) { mk = marks[i]; if (mk.k === 'redact' && mk.id !== skipId) paintRedact(x, mk, m); }
    for (i = 0; i < marks.length; i++) {
      mk = marks[i];
      if (mk.k === 'step') steps++;
      if (mk.k !== 'redact' && mk.id !== skipId) paintMark(x, mk, m, steps);
    }
  }

  // ----------------------------------------------------------------- markup
  function tools() {
    return TOOLS.map(function (t) {
      return '<button type="button" class="pe-tool" data-tool="' + t[0] + '" title="' + esc(t[2]) + '" aria-label="' + esc(t[1]) + '" aria-pressed="false">' + I[t[0]] + '</button>';
    }).join('');
  }
  function bodyHtml() {
    var tabBtns = TABS.map(function (t) {
      return '<button type="button" class="pe-tab" role="tab" data-tab="' + t[0] + '" aria-selected="false">' + I[t[0]] + '<span>' + t[1] + '</span></button>';
    }).join('');
    var aspects = ASPECTS.map(function (a) { return '<button type="button" class="pe-chip" data-aspect="' + a[0] + '" aria-pressed="false">' + a[1] + '</button>'; }).join('');
    var adjChips = ADJ.map(function (a) { return '<button type="button" class="pe-chip" data-adj="' + a[0] + '" aria-pressed="false">' + a[1] + '<i></i></button>'; }).join('');
    var swatches = COLORS.map(function (c) { return '<button type="button" class="pe-sw" data-color="' + c[1] + '" style="--pe-c:' + c[1] + '" title="' + c[0] + '" aria-label="' + c[0] + '" aria-pressed="false"><span></span></button>'; }).join('');
    var rmodes = RMODES.map(function (r) { return '<button type="button" data-rmode="' + r[0] + '" aria-pressed="false">' + r[1] + '</button>'; }).join('');
    var handles = HANDLES.map(function (h) { return '<span class="pe-h pe-h-' + h + '" data-h="' + h + '"></span>'; }).join('');
    var fmts = Object.keys(FORMATS).map(function (k) { return '<button type="button" data-fmt="' + k + '" aria-pressed="false">' + FORMATS[k].label + '</button>'; }).join('');
    var maxOpts = MAX_LONGS.map(function (v) { return '<option value="' + v + '">' + (v ? v + ' px' : 'Full size') + '</option>'; }).join('');
    var tgtOpts = TARGETS.map(function (v) { return '<option value="' + v + '">' + (v ? (v >= 1024 ? v / 1024 + ' MB' : v + ' KB') : 'No limit') + '</option>'; }).join('');
    return '<div class="pe" data-mode="start" data-tab="crop">' +
      '<div class="pe-top">' +
        '<button type="button" class="pe-ib" data-act="open" title="Open another photo" aria-label="Open another photo">' + I.open + '</button>' +
        '<button type="button" class="pe-ib" data-act="undo" aria-label="Undo">' + I.undo + '</button>' +
        '<button type="button" class="pe-ib" data-act="redo" aria-label="Redo">' + I.redo + '</button>' +
        '<button type="button" class="pe-ib pe-del" data-act="del" title="Delete the selected mark (Delete)" aria-label="Delete the selected mark" hidden>' + I.trash + '</button>' +
        '<span class="pe-dims" title="Output size"></span>' +
        '<span class="pe-zoom"><button type="button" class="pe-ib" data-act="zoomout" title="Zoom out (−)" aria-label="Zoom out">−</button>' +
          '<button type="button" class="pe-zl" data-act="fit" title="Fit (0)">Fit</button>' +
          '<button type="button" class="pe-ib" data-act="zoomin" title="Zoom in (+)" aria-label="Zoom in">+</button></span>' +
        '<button type="button" class="pe-go" data-act="export">Export</button>' +
      '</div>' +
      '<div class="pe-stage" tabindex="-1" aria-label="Photo">' +
        '<div class="pe-layer"><canvas class="pe-cv"></canvas>' +
          '<div class="pe-dim"><div class="pe-hole"></div></div>' +
          '<div class="pe-crop" data-h="move">' + handles + '</div>' +
          '<textarea class="pe-text" rows="1" spellcheck="false" autocomplete="off" aria-label="Text on the photo" hidden></textarea>' +
        '</div>' +
        '<div class="pe-start"><div class="pe-start-in">' +
          '<button type="button" class="pe-pick" data-act="file">' + I.photo + '<b>Choose a photo</b><span>' +
            (coarse() ? 'From your photos, the camera or the clipboard' : 'or drop one here · paste with ' + modKey() + '+V') + '</span></button>' +
          '<div class="pe-srcs">' +
            '<button type="button" class="pe-btn" data-act="file">' + I.photo + 'Photos</button>' +
            '<button type="button" class="pe-btn" data-act="camera">' + I.camera + 'Camera</button>' +
            '<button type="button" class="pe-btn" data-act="paste">' + I.paste + 'Paste</button>' +
          '</div>' +
          '<div class="pe-card pe-resume" hidden><div class="pe-tx"><span class="pe-lbl"></span><b class="pe-res-name"></b><span class="pe-sub pe-res-sub"></span></div>' +
            '<button type="button" class="pe-btn" data-act="discard" hidden>Discard</button><button type="button" class="pe-btn" data-act="resume">Continue</button></div>' +
          '<div class="pe-card pe-at" hidden><img class="pe-thumb" alt=""><div class="pe-tx"><span class="pe-lbl">At the cursor</span><b>Photo in this note</b><span class="pe-sub">Edit it, then replace it in place</span></div>' +
            '<button type="button" class="pe-btn pe-prim" data-act="edit-at">Edit</button></div>' +
          '<div class="pe-noteimgs" hidden><span class="pe-lbl">In this note</span><div class="pe-strip"></div></div>' +
        '</div></div>' +
        '<div class="pe-badge" hidden>Before</div>' +
        '<div class="pe-drop">Drop the photo here</div>' +
        '<div class="pe-busy" hidden><span></span></div>' +
      '</div>' +
      '<div class="pe-opts">' +
        '<div class="pe-o" data-for="crop">' +
          '<div class="pe-row pe-scroll">' + aspects +
            '<button type="button" class="pe-chip pe-orient" data-act="orient" title="Portrait or landscape" aria-label="Portrait or landscape">' + I.orient + '</button>' +
            '<button type="button" class="pe-chip" data-act="resetgeo" title="Undo every crop, turn and straighten">Reset</button></div>' +
          '<div class="pe-row">' +
            '<button type="button" class="pe-ib" data-act="rotl" title="Rotate left" aria-label="Rotate left">' + I.rotl + '</button>' +
            '<button type="button" class="pe-ib" data-act="rotr" title="Rotate right" aria-label="Rotate right">' + I.rotr + '</button>' +
            '<button type="button" class="pe-ib" data-act="fliph" title="Flip horizontally" aria-label="Flip horizontally">' + I.fliph + '</button>' +
            '<button type="button" class="pe-ib" data-act="flipv" title="Flip vertically" aria-label="Flip vertically">' + I.flipv + '</button>' +
            '<label class="pe-sl"><span class="pe-lbl">Straighten</span><input type="range" class="pe-range" data-k="st" min="-45" max="45" step="0.5" value="0" aria-label="Straighten">' +
            '<output class="pe-val pe-st-val">0°</output></label></div>' +
        '</div>' +
        '<div class="pe-o" data-for="adjust">' +
          '<div class="pe-row pe-scroll">' + adjChips + '</div>' +
          '<div class="pe-row"><label class="pe-sl"><span class="pe-lbl pe-adj-name">Exposure</span>' +
            '<input type="range" class="pe-range" data-k="adj" min="-100" max="100" step="1" value="0" aria-label="Amount"><output class="pe-val pe-adj-val">0</output></label>' +
            '<button type="button" class="pe-btn pe-hold" data-hold="1" title="Hold to see the photo without adjustments (\\)">Before</button>' +
            '<button type="button" class="pe-btn" data-act="resetadj" title="Set every adjustment back to 0">Reset</button></div>' +
        '</div>' +
        '<div class="pe-o" data-for="markup">' +
          '<div class="pe-row pe-tools">' + tools() +
            '<button type="button" class="pe-tool pe-size" data-act="size" title="Size: Medium" aria-label="Size">M</button></div>' +
          '<div class="pe-row pe-colors">' + swatches + '</div>' +
        '</div>' +
        '<div class="pe-o" data-for="redact">' +
          '<div class="pe-row"><div class="pe-seg" role="group" aria-label="Style">' + rmodes + '</div>' +
            '<button type="button" class="pe-btn pe-faces" data-act="faces" hidden>' + I.face + 'Find faces</button></div>' +
          '<p class="pe-hint pe-rhint">Drag over faces, plates or text to hide them. Only Solid hides text for sure.</p>' +
        '</div>' +
        '<div class="pe-o" data-for="size">' +
          '<div class="pe-row">' +
            '<label class="pe-num"><span class="pe-lbl">W</span><input type="number" data-k="rw" inputmode="decimal" min="1" step="1" aria-label="Width"></label>' +
            '<button type="button" class="pe-ib pe-lock" data-act="lock" title="Keep the aspect ratio" aria-label="Keep the aspect ratio" aria-pressed="true">' + I.link + '</button>' +
            '<label class="pe-num"><span class="pe-lbl">H</span><input type="number" data-k="rh" inputmode="decimal" min="1" step="1" aria-label="Height"></label>' +
            '<div class="pe-seg" role="group" aria-label="Unit"><button type="button" data-unit="px" aria-pressed="false">px</button><button type="button" data-unit="%" aria-pressed="false">%</button></div>' +
          '</div>' +
          '<div class="pe-row pe-scroll">' + [25, 50, 75, 100].map(function (v) { return '<button type="button" class="pe-chip" data-pct="' + v + '">' + v + '%</button>'; }).join('') +
            '<span class="pe-sub pe-from"></span></div>' +
        '</div>' +
      '</div>' +
      '<nav class="pe-tabs" role="tablist" aria-label="Tools">' + tabBtns + '</nav>' +
      '<div class="pe-sheet pe-xp" role="dialog" aria-label="Export" hidden>' +
        '<div class="pe-sh-head"><b>Export</b><span class="pe-sub pe-xp-src"></span>' +
          '<button type="button" class="pe-ib" data-act="closesheet" title="Back to editing (Esc)" aria-label="Close">×</button></div>' +
        '<div class="pe-sh-body">' +
          '<section class="pe-sec"><span class="pe-lbl">To the note</span>' +
            '<div class="pe-row pe-wrap"><button type="button" class="pe-btn" data-act="replace" hidden>' + I.note + 'Replace in note</button>' +
            '<button type="button" class="pe-btn" data-act="insert">' + I.note + 'Insert into note</button></div>' +
            '<p class="pe-hint">Notes keep pictures light: Cade.txt stores them at up to 800 px and compresses them.</p></section>' +
          '<section class="pe-sec"><span class="pe-lbl">As a file</span>' +
            '<div class="pe-row"><div class="pe-seg" role="group" aria-label="Format">' + fmts + '</div></div>' +
            '<div class="pe-row pe-qrow"><label class="pe-sl"><span class="pe-lbl">Quality</span><input type="range" class="pe-range" data-k="q" min="10" max="100" step="1" aria-label="Quality"><output class="pe-val pe-q-val"></output></label></div>' +
            '<div class="pe-row pe-wrap"><label class="pe-pick2"><span class="pe-lbl">Longest side</span><select data-k="max">' + maxOpts + '</select></label>' +
              '<label class="pe-pick2"><span class="pe-lbl">Target size</span><select data-k="target">' + tgtOpts + '</select></label></div>' +
            '<div class="pe-res"><div><span class="pe-lbl">Pixels</span><b class="pe-res-dim">–</b></div><div><span class="pe-lbl">File</span><b class="pe-res-bytes">–</b></div>' +
              '<div class="pe-res-note"></div></div>' +
            '<div class="pe-row pe-wrap pe-acts">' +
              '<button type="button" class="pe-btn" data-act="download">' + I.download + 'Download</button>' +
              '<button type="button" class="pe-btn" data-act="copy">' + I.copy + 'Copy</button>' +
              '<button type="button" class="pe-btn" data-act="share" hidden>' + I.share + 'Share</button></div>' +
          '</section>' +
          '<p class="pe-priv">' + I.shield + '<span></span></p>' +
        '</div>' +
      '</div>' +
      '<div class="pe-sheet pe-cam" role="dialog" aria-label="Camera" hidden>' +
        '<video class="pe-video" playsinline muted autoplay></video>' +
        '<div class="pe-cam-bar"><button type="button" class="pe-btn" data-act="camclose">Cancel</button>' +
          '<button type="button" class="pe-shutter" data-act="shoot" aria-label="Take the photo"><span></span></button>' +
          '<button type="button" class="pe-btn" data-act="camflip" hidden>' + I.flip + 'Switch</button></div>' +
      '</div>' +
      '<input type="file" class="pe-file" accept="image/*" tabindex="-1" aria-hidden="true">' +
      '<input type="file" class="pe-file pe-capture" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true">' +
    '</div>';
  }

  // ------------------------------------------------------------------ state
  function liveState() { return E.live || E.state; }
  function invalidate() { if (P && !P.raf) P.raf = requestAnimationFrame(render); }
  function commit(s, label, key) {
    E.live = null;
    E.hist.push(s, label, key);
    E.state = E.hist.current();
    E.exported = false;
    afterChange();
  }
  function afterChange() {
    if (P.sel && !E.state.marks.some(function (m) { return m.id === P.sel; })) P.sel = null;
    syncAll();
    invalidate();
    saveDraftSoon();
    if (P.sheet === 'xp') measureSoon();   // edited beside the side sheet: the file changes too
  }
  function undo() {
    if (!E) return;
    commitText(); cancelGesture();
    var label = E.hist.undoLabel(), s = E.hist.undo();
    if (!s) return;
    E.state = s; E.live = null; P.sel = null;
    afterChange();
    status('Undid ' + (label || 'edit').toLowerCase());
  }
  function redo() {
    if (!E) return;
    commitText(); cancelGesture();
    var s = E.hist.redo();
    if (!s) return;
    E.state = s; E.live = null; P.sel = null;
    afterChange();
    status('Redid ' + (E.hist.undoLabel() || 'edit').toLowerCase());
  }
  function status(msg) { if (P && P.live) P.live.textContent = msg; }
  function unitSrc() { return Math.min(E.mm.w, E.mm.h) / M.mScaleOf(E.mm.m); }

  // ------------------------------------------------------------------ render
  function render() {
    if (!P) return;
    P.raf = 0;
    if (!E || P.root.dataset.mode !== 'edit') return;
    var st = liveState(), full = P.tab === 'crop';
    var mm = M.buildMatrix(st, E.W, E.H, { full: full, scale: E.k * previewScale(st, full) });
    var key = JSON.stringify([st.q, st.fh, st.fv, st.st, full ? 0 : st.crop, P.compare ? 0 : st.adj, mm.w, mm.h]);
    if (key !== E.baseKey) {
      var b = E.base;
      if (b.width !== mm.w || b.height !== mm.h) { b.width = mm.w; b.height = mm.h; }
      paintGeometry(ctxOf(b), E.work, E.W, E.H, mm.m, mm.w, mm.h);
      if (!P.compare && !M.isIdentityAdj(st.adj)) adjustCanvas(b, st.adj);
      E.baseKey = key;
    }
    E.mm = mm;
    var cv = P.cv, sized = cv.width !== mm.w || cv.height !== mm.h;
    if (sized) { cv.width = mm.w; cv.height = mm.h; }
    var x = ctxOf(cv);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, mm.w, mm.h);
    x.drawImage(E.base, 0, 0);
    paintMarks(x, st.marks, mm.m, P.textEdit && P.textEdit.id);
    if (P.draft) {
      if (P.draft.k === 'redact') paintRedact(x, P.draft, mm.m);
      else paintMark(x, P.draft, mm.m, M.stepNumber(st.marks, P.draft.id));
    }
    if (P.sel) paintSelection(x, st, mm);
    if (sized || P.layoutDirty) layout();
    updateCropUI();
    updateDims();
  }
  function paintSelection(x, st, mm) {
    var mk = null;
    for (var i = 0; i < st.marks.length; i++) if (st.marks[i].id === P.sel) mk = st.marks[i];
    if (!mk) return;
    var b = M.markGeom(mk, mm.m, measureText).box, k = cvPerCss(), d = 4 * k;
    x.save();
    x.lineWidth = 1.5 * k;
    x.setLineDash([5 * k, 4 * k]);
    x.strokeStyle = '#ffffff'; x.strokeRect(b.x - d, b.y - d, b.w + 2 * d, b.h + 2 * d);
    x.lineDashOffset = 5 * k; x.strokeStyle = P.accent || '#0f9598'; x.strokeRect(b.x - d, b.y - d, b.w + 2 * d, b.h + 2 * d);
    x.restore();
  }
  // Fit the layer (canvas + overlays) into the stage; zoom / pan ride on a CSS transform.
  function layout() {
    if (!P || !E || !E.mm) return;
    P.layoutDirty = false;
    var sw = P.stage.clientWidth, sh = P.stage.clientHeight, pad = coarse() ? 10 : 18;
    if (!sw || !sh) { P.layoutDirty = true; return; }
    var f = Math.min((sw - pad * 2) / E.mm.w, (sh - pad * 2) / E.mm.h, 6);
    P.lw = Math.max(1, Math.round(E.mm.w * f)); P.lh = Math.max(1, Math.round(E.mm.h * f));
    P.layer.style.width = P.lw + 'px'; P.layer.style.height = P.lh + 'px';
    applyView();
  }
  // The preview renders at screen resolution (× zoom once it settles), not at
  // the working copy's: adjustments then cost a fraction while a slider moves.
  function previewScale(st, full) {
    var f = M.frameSize(E.W, E.H, st.q), cp = full ? { w: f.w, h: f.h } : M.cropPx(st, f.w, f.h);
    var long = Math.max(cp.w, cp.h) * E.k;
    var sw = P.stage.clientWidth || 800, sh = P.stage.clientHeight || 600, dpr = Math.min(window.devicePixelRatio || 1, 3);
    var want = Math.ceil(Math.max(sw, sh) * dpr * (P.resZ || 1) / 128) * 128;
    return Math.min(1, want / Math.max(1, long));
  }
  function settleRes() {
    clearTimeout(P.resT);
    P.resT = setTimeout(function () {
      if (!P || !E) return;
      if (G || P.pinch || P.textEdit) { settleRes(); return; }
      var z = Math.min(4, Math.max(1, Math.round(P.view.z * 4) / 4));
      if (z !== (P.resZ || 1)) { P.resZ = z; invalidate(); }
    }, 220);
  }
  function applyView() {
    var v = P.view;
    clampView();
    settleRes();
    P.layer.style.transform = 'translate(-50%, -50%) translate(' + v.px.toFixed(1) + 'px, ' + v.py.toFixed(1) + 'px) scale(' + v.z.toFixed(4) + ')';
    P.layer.style.setProperty('--pe-inv', (1 / v.z).toFixed(4));
    P.root.classList.toggle('pe-zoomed', v.z > 1.01);
    var zl = q('.pe-zl');
    if (zl) zl.textContent = v.z > 1.01 ? Math.round(v.z * 100) + '%' : 'Fit';
  }
  function clampView() {
    var v = P.view, sw = P.stage.clientWidth, sh = P.stage.clientHeight;
    if (v.z <= 1.001) { v.z = 1; v.px = 0; v.py = 0; return; }
    var lx = Math.max(0, (P.lw * v.z - sw) / 2 + 40), ly = Math.max(0, (P.lh * v.z - sh) / 2 + 40);
    v.px = M.clamp(v.px, -lx, lx); v.py = M.clamp(v.py, -ly, ly);
  }
  function resetView() { P.view = { z: 1, px: 0, py: 0 }; if (E && E.mm) applyView(); }
  function stageCenter() { var r = P.stage.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function zoomAt(cx, cy, z) {
    var v = P.view, c = stageCenter(), nz = M.clamp(z, 1, 10);
    var ux = (cx - c[0] - v.px) / v.z, uy = (cy - c[1] - v.py) / v.z;
    v.z = nz; v.px = cx - c[0] - nz * ux; v.py = cy - c[1] - nz * uy;
    applyView();
  }
  function zoomBy(f) { var c = stageCenter(); zoomAt(c[0], c[1], P.view.z * f); }
  function cvPt(e) {
    var r = P.cv.getBoundingClientRect();
    return [(e.clientX - r.left) * P.cv.width / (r.width || 1), (e.clientY - r.top) * P.cv.height / (r.height || 1)];
  }
  function cvPerCss() { var r = P.cv.getBoundingClientRect(); return P.cv.width / (r.width || 1); }
  function updateDims() {
    if (!P.dims) return;
    var o = M.outputSize(liveState(), E.W, E.H);
    P.dims.textContent = o.w + ' × ' + o.h;
  }
  function updateCropUI() {
    if (P.tab !== 'crop' || !E.mm) return;
    var r = M.cropPx(liveState(), E.mm.fw, E.mm.fh), fw = E.mm.fw, fh = E.mm.fh;
    [P.cropBox, P.hole].forEach(function (el) {
      el.style.left = (r.x / fw * 100) + '%'; el.style.top = (r.y / fh * 100) + '%';
      el.style.width = (r.w / fw * 100) + '%'; el.style.height = (r.h / fh * 100) + '%';
    });
    P.cropBox.classList.toggle('pe-dragging', !!(G && G.t === 'crop'));
  }

  // ------------------------------------------------------------- controls
  function syncAll() {
    if (!P || !E) return;
    var st = E.state;
    // crop
    var stIn = q('[data-k="st"]');
    if (document.activeElement !== stIn || !E.live) stIn.value = st.st;
    q('.pe-st-val').textContent = (st.st > 0 ? '+' : st.st < 0 ? '−' : '') + Math.abs(st.st).toFixed(1) + '°';
    qa('[data-aspect]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.aspect === prefs.aspect ? 'true' : 'false'); });
    var orient = q('.pe-orient'), oriented = ['4:3', '16:9', '3:2'].indexOf(prefs.aspect) >= 0;
    orient.disabled = !oriented;
    orient.title = oriented ? (P.portrait ? 'Switch to landscape' : 'Switch to portrait') : 'Portrait or landscape (pick a ratio first)';
    orient.classList.toggle('pe-portrait', !!P.portrait);
    // adjust
    qa('[data-adj]').forEach(function (b) {
      var v = st.adj[b.dataset.adj];
      b.setAttribute('aria-pressed', b.dataset.adj === prefs.adj ? 'true' : 'false');
      b.querySelector('i').textContent = v ? sign(v) : '';
    });
    var ai = q('[data-k="adj"]'), av = st.adj[prefs.adj] || 0;
    ai.min = prefs.adj === 'sharp' ? 0 : -100;
    if (!E.live) ai.value = av;
    q('.pe-adj-name').textContent = ADJ.filter(function (a) { return a[0] === prefs.adj; })[0][1];
    q('.pe-adj-val').textContent = sign(+ai.value);
    q('[data-act="resetadj"]').disabled = M.isIdentityAdj(st.adj);
    // markup
    qa('[data-tool]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tool === prefs.tool ? 'true' : 'false'); });
    var selMk = selectedMark();
    var shownColor = selMk && selMk.k !== 'redact' ? selMk.c : prefs.color;
    qa('[data-color]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.color === shownColor ? 'true' : 'false'); });
    var sz = q('.pe-size');
    sz.textContent = prefs.size; sz.title = 'Size: ' + SIZE_NAMES[prefs.size] + ' — tap to change';
    // redact
    var rm = selMk && selMk.k === 'redact' ? selMk.mode : prefs.rmode;
    qa('[data-rmode]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.rmode === rm ? 'true' : 'false'); });
    q('.pe-faces').hidden = !('FaceDetector' in window);
    // size
    syncSize();
    updateTop();
  }
  function syncSize() {
    var st = E.state, o = M.outputSize(st, E.W, E.H), w = q('[data-k="rw"]'), h = q('[data-k="rh"]');
    var pct = prefs.unit === '%';
    w.step = h.step = pct ? '0.1' : '1';
    if (document.activeElement !== w) w.value = pct ? +(st.sx * 100).toFixed(1) : o.w;
    if (document.activeElement !== h) h.value = pct ? +(st.sy * 100).toFixed(1) : o.h;
    qa('[data-unit]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.unit === prefs.unit ? 'true' : 'false'); });
    q('.pe-lock').setAttribute('aria-pressed', prefs.lock ? 'true' : 'false');
    qa('[data-pct]').forEach(function (b) { b.setAttribute('aria-pressed', Math.abs(st.sx * 100 - b.dataset.pct) < 0.05 && Math.abs(st.sy * 100 - b.dataset.pct) < 0.05 ? 'true' : 'false'); });
    q('.pe-from').textContent = 'of ' + Math.round(o.cw) + ' × ' + Math.round(o.ch) + (st.crop ? ' crop' : '');
  }
  function updateTop() {
    if (!P || !E) return;
    var h = E.hist, u = q('[data-act="undo"]'), r = q('[data-act="redo"]');
    u.disabled = !h.canUndo(); r.disabled = !h.canRedo();
    u.title = h.canUndo() ? 'Undo ' + h.undoLabel().toLowerCase() + ' (' + modKey() + '+Z)' : 'Nothing to undo';
    r.title = h.canRedo() ? 'Redo ' + h.redoLabel().toLowerCase() + ' (' + modKey() + '+Shift+Z)' : 'Nothing to redo';
    q('.pe-del').hidden = !P.sel;
    updateDims();
  }
  function selectedMark() {
    if (!P.sel || !E) return null;
    var ms = E.state.marks;
    for (var i = 0; i < ms.length; i++) if (ms[i].id === P.sel) return ms[i];
    return null;
  }

  function setTab(t, force) {
    if (!TABS.some(function (x) { return x[0] === t; })) t = 'crop';
    if (P.tab === t && !force) return;
    commitText(); cancelGesture();
    if (E) E.hist.seal();
    P.tab = t; P.root.dataset.tab = t;
    prefs.tab = t; savePrefs();
    qa('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
    P.sel = null;
    resetView();
    P.layoutDirty = true;
    if (E) { syncAll(); invalidate(); }
  }
  function setTool(t) {
    commitText();
    prefs.tool = t; savePrefs();
    if (t !== 'select' && P.sel) { P.sel = null; invalidate(); }
    syncAll();
  }
  function setColor(c) {
    prefs.color = c; savePrefs();
    var mk = selectedMark();
    if (mk && mk.k !== 'redact' && mk.c !== c) commit(M.setMarkProp(E.state, mk.id, 'c', c), 'Color');
    if (P.textEdit) { P.textEdit.color = c; P.text.style.color = c; styleText(); }
    syncAll();
  }
  function setRMode(r) {
    prefs.rmode = r; savePrefs();
    var mk = selectedMark();
    if (mk && mk.k === 'redact' && mk.mode !== r) commit(M.setMarkProp(E.state, mk.id, 'mode', r), 'Redaction style');
    syncAll();
  }
  function curAspect() { return M.aspectValue(prefs.aspect, P.portrait, E.mm.fw, E.mm.fh); }
  function setAspect(id) {
    prefs.aspect = id; savePrefs();
    if (id !== 'free' && E && E.mm) {
      var fw = E.mm.fw, fh = E.mm.fh, cur = M.cropPx(E.state, fw, fh);
      var r = M.fitAspect(curAspect(), fw, fh, cur.x + cur.w / 2, cur.y + cur.h / 2);
      commit(M.withCrop(E.state, r, fw, fh), 'Crop ratio');
    }
    syncAll();
  }
  function pickAdj(k) { prefs.adj = k; savePrefs(); E.live = null; syncAll(); }
  function setPct(p) { commit(M.withResize(E.state, p / 100, p / 100), 'Resize', 'resize'); }
  function rotate(dir) { commit(M.rotateState(E.state, dir), dir > 0 ? 'Rotate right' : 'Rotate left'); P.portrait = !P.portrait; syncAll(); }
  function deleteSel() {
    var mk = selectedMark();
    if (!mk) return;
    P.sel = null;
    commit(M.removeMark(E.state, mk.id), 'Delete ' + (LABELS[mk.k] || 'mark').toLowerCase());
  }
  function setCompare(on) {
    if (!P || !E || P.compare === !!on) return;
    P.compare = !!on;
    P.badge.hidden = !on;
    invalidate();
  }

  // ------------------------------------------------------------- gestures
  function tolCv() { return (coarse() ? 14 : 8) * cvPerCss(); }
  function annotFilter(mk) { return mk.k !== 'redact'; }
  function redactFilter(mk) { return mk.k === 'redact'; }
  function onDown(e) {
    if (!E || P.root.dataset.mode !== 'edit' || P.sheet === 'cam') return;
    if (e.button) return;
    if (e.target === P.text) return;
    if (P.textEdit) { commitText(); e.preventDefault(); return; }
    P.ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { P.stage.setPointerCapture(e.pointerId); } catch (x) {}
    var n = Object.keys(P.ptrs).length;
    if (e.pointerType === 'mouse') e.preventDefault();   // no text selection; touch is held by touch-action: none
    if (n === 2) { cancelGesture(); startPinch(); return; }
    if (n > 2) return;
    try { P.stage.focus({ preventScroll: true }); } catch (x) { P.stage.focus(); }
    var st = liveState(), h = e.target.getAttribute && e.target.getAttribute('data-h');
    if (P.tab === 'crop' && h) {
      G = { t: 'crop', h: h, x0: e.clientX, y0: e.clientY, r0: M.cropPx(st, E.mm.fw, E.mm.fh) };
      updateCropUI();
      return;
    }
    var pt = cvPt(e);
    if (P.tab === 'markup' || P.tab === 'redact') {
      var red = P.tab === 'redact', tool = red ? 'redact' : prefs.tool;
      var hit = M.hitTest(st.marks, E.mm.m, pt[0], pt[1], tolCv(), red ? redactFilter : annotFilter, measureText);
      if (tool === 'text') { G = { t: 'text', x0: e.clientX, y0: e.clientY, pt: pt, hit: hit && hit.k === 'text' ? hit : null }; return; }
      if (hit && (tool === 'select' || red)) {
        P.sel = hit.id;
        G = { t: 'move', id: hit.id, p0: pt, mk0: hit, moved: false };
        syncAll(); invalidate();
        return;
      }
      if (tool === 'select') { if (P.sel) { P.sel = null; syncAll(); invalidate(); } G = panGesture(e); return; }
      if (P.sel) { P.sel = null; syncAll(); }
      G = { t: 'draw', k: tool, pts: tool === 'step' ? [pt] : [pt, pt] };
      updateDraft();
      return;
    }
    G = panGesture(e);
  }
  function panGesture(e) { return { t: 'pan', x0: e.clientX, y0: e.clientY, px: P.view.px, py: P.view.py }; }
  function onMove(e) {
    if (!P.ptrs[e.pointerId]) {
      if (!G && e.pointerType === 'mouse' && E && P.tab === 'markup' && prefs.tool === 'select') hoverCursor(e);
      return;
    }
    P.ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (P.pinch) { updatePinch(); return; }
    if (!G) return;
    e.preventDefault();
    if (G.t === 'pan') {
      P.view.px = G.px + e.clientX - G.x0; P.view.py = G.py + e.clientY - G.y0;
      applyView();
    } else if (G.t === 'crop') {
      var k = E.mm.fw / (P.lw * P.view.z);
      var r = M.cropDrag(G.r0, G.h, (e.clientX - G.x0) * k, (e.clientY - G.y0) * k,
        { aspect: curAspect(), bw: E.mm.fw, bh: E.mm.fh, min: Math.max(8, Math.min(E.mm.fw, E.mm.fh) * 0.03) });
      E.live = M.withCrop(E.state, r, E.mm.fw, E.mm.fh);
      invalidate();
    } else if (G.t === 'move') {
      var pt = cvPt(e), inv = M.mInv(E.mm.m);
      var a = M.mApply(inv, G.p0[0], G.p0[1]), b = M.mApply(inv, pt[0], pt[1]);
      if (!G.moved && Math.abs(pt[0] - G.p0[0]) + Math.abs(pt[1] - G.p0[1]) < 3 * cvPerCss()) return;
      G.moved = true;
      E.live = M.replaceMark(E.state, M.moveMark(G.mk0, b[0] - a[0], b[1] - a[1]));
      invalidate();
    } else if (G.t === 'draw') {
      var p = cvPt(e);
      if (G.k === 'pen' || G.k === 'hl') {
        var last = G.pts[G.pts.length - 1], d = Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]);
        if (G.pts.length === 2 && G.pts[0] === G.pts[1]) G.pts[1] = p;
        else if (d >= 1.5 * cvPerCss()) G.pts.push(p);
      } else if (G.k === 'step') G.pts = [p];
      else G.pts[1] = constrain(G.pts[0], p, e.shiftKey, G.k);
      updateDraft();
    }
  }
  function constrain(a, b, shift, k) {
    if (!shift) return b;
    var dx = b[0] - a[0], dy = b[1] - a[1];
    if (k === 'arrow') {
      var ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), len = Math.sqrt(dx * dx + dy * dy);
      return [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len];
    }
    var s = Math.max(Math.abs(dx), Math.abs(dy));
    return [a[0] + (dx < 0 ? -s : s), a[1] + (dy < 0 ? -s : s)];
  }
  function hoverCursor(e) {
    var pt = cvPt(e), hit = M.hitTest(E.state.marks, E.mm.m, pt[0], pt[1], tolCv(), annotFilter, measureText);
    P.stage.style.cursor = hit ? 'move' : '';
  }
  function onUp(e) {
    if (!P.ptrs[e.pointerId]) return;
    delete P.ptrs[e.pointerId];
    try { P.stage.releasePointerCapture(e.pointerId); } catch (x) {}
    if (P.pinch) { if (!Object.keys(P.ptrs).length) P.pinch = null; return; }
    var g = G;
    G = null;
    if (!g) return;
    if (e.type === 'pointercancel') { dropGesture(g); return; }
    if (g.t === 'crop') {
      if (E.live) commit(E.live, 'Crop');
      updateCropUI();
    } else if (g.t === 'move') {
      if (g.moved && E.live) commit(E.live, 'Move ' + (LABELS[g.mk0.k] || 'mark').toLowerCase(), 'move:' + g.id);
      else { E.live = null; invalidate(); }
    } else if (g.t === 'draw') {
      var mk = draftMark(g, true);
      P.draft = null;
      if (mk) commit(M.addMark(E.state, mk), LABELS[mk.k] || 'Mark');
      else invalidate();
    } else if (g.t === 'text') {
      if (Math.abs(e.clientX - g.x0) + Math.abs(e.clientY - g.y0) < 12) openText(g.hit, g.pt);
    }
  }
  function dropGesture(g) {
    if (g && (g.t === 'crop' || g.t === 'move')) E.live = null;
    P.draft = null;
    invalidate();
  }
  function cancelGesture() {
    if (!P) return;
    if (G) { dropGesture(G); G = null; }
    P.pinch = null;
  }
  function startPinch() {
    var ids = Object.keys(P.ptrs), a = P.ptrs[ids[0]], b = P.ptrs[ids[1]], c = stageCenter(), v = P.view;
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    P.pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: v.z, ux: (mx - c[0] - v.px) / v.z, uy: (my - c[1] - v.py) / v.z };
  }
  function updatePinch() {
    var ids = Object.keys(P.ptrs);
    if (ids.length < 2) return;
    var a = P.ptrs[ids[0]], b = P.ptrs[ids[1]], p = P.pinch, c = stageCenter(), v = P.view;
    v.z = M.clamp(p.z0 * Math.hypot(a.x - b.x, a.y - b.y) / p.d0, 1, 10);
    v.px = (a.x + b.x) / 2 - c[0] - v.z * p.ux; v.py = (a.y + b.y) / 2 - c[1] - v.z * p.uy;
    applyView();
  }
  function onWheel(e) {
    if (!E || P.root.dataset.mode !== 'edit' || P.sheet === 'cam') return;
    e.preventDefault();
    var f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
    zoomAt(e.clientX, e.clientY, P.view.z * f);
  }
  function onDbl(e) {
    if (!E || P.root.dataset.mode !== 'edit') return;
    if ((P.tab === 'markup' && prefs.tool !== 'select') || P.tab === 'redact' || e.target.getAttribute('data-h')) return;
    if (P.view.z > 1.01) resetView(); else zoomAt(e.clientX, e.clientY, 2.5);
  }
  // A mark from the gesture's preview points, in original pixels.
  function draftMark(g, final) {
    var inv = M.mInv(E.mm.m), unit = unitSrc(), sz = SIZES[prefs.size], k = g.k, c = prefs.color, cpc = cvPerCss();
    var a = g.pts[0], b = g.pts[g.pts.length - 1];
    var mk = { id: M.nextId(E.state.marks), k: k, c: c, w: sz.w * unit };
    if (k === 'redact' || k === 'box' || k === 'ellipse') {
      if (final && (Math.abs(b[0] - a[0]) < 6 * cpc || Math.abs(b[1] - a[1]) < 6 * cpc)) return null;
      mk.pts = M.mapPts(M.rectCorners(a[0], a[1], b[0], b[1]), inv);
      if (k === 'redact') { mk.mode = prefs.rmode; mk.c = '#111111'; mk.w = 0; }
    } else if (k === 'arrow') {
      if (final && Math.hypot(b[0] - a[0], b[1] - a[1]) < 10 * cpc) return null;
      mk.pts = M.mapPts([a, b], inv);
    } else if (k === 'pen' || k === 'hl') {
      mk.pts = M.mapPts(final ? M.simplify(g.pts, 0.75 * cpc) : g.pts, inv);
      if (k === 'hl') mk.w *= HL_MUL;
    } else if (k === 'step') {
      mk.pts = M.mapPts([b], inv); mk.r = sz.r * unit; mk.w = 0;
    }
    return mk;
  }
  function updateDraft() { P.draft = G && G.t === 'draw' ? draftMark(G, false) : null; invalidate(); }

  // ------------------------------------------------------------------- text
  function openText(mk, pt) {
    commitText();
    var unit = unitSrc(), sz = SIZES[prefs.size];
    var src = mk ? mk.pts[0].slice() : M.mApply(M.mInv(E.mm.m), pt[0], pt[1]);   // original pixels
    P.textEdit = { id: mk ? mk.id : null, src: src, size: mk ? mk.size : sz.t * unit, color: mk ? mk.c : prefs.color, orig: mk ? mk.text : '' };
    var ta = P.text;
    ta.value = mk ? mk.text : '';
    ta.hidden = false;
    styleText();
    invalidate();
    try { ta.focus({ preventScroll: true }); } catch (e) { ta.focus(); }
    if (mk) ta.select();
  }
  function styleText() {
    var te = P.textEdit, ta = P.text;
    if (!te) return;
    var cssPerCv = P.lw / P.cv.width, fs = te.size * M.mScaleOf(E.mm.m) * cssPerCv;
    var center = M.mApply(E.mm.m, te.src[0], te.src[1]);
    ta.style.left = (center[0] * cssPerCv) + 'px';
    ta.style.top = (center[1] * cssPerCv) + 'px';
    // Type at ≥ 16 px and scale down (iOS zooms the page into smaller fields).
    var base = Math.max(16, fs);
    ta.style.fontSize = base + 'px';
    ta.style.transform = 'translate(-50%, -50%) scale(' + (fs / base).toFixed(4) + ')';
    ta.style.color = te.color;
    var dark = luma(te.color) > 0.62;
    ta.style.setProperty('--pe-halo', dark ? 'rgba(0,0,0,0.8)' : 'rgba(255,255,255,0.9)');
    var lines = (ta.value || ' ').split('\n'), w = 0;
    lines.forEach(function (l) { w = Math.max(w, measureText(l || ' ', base)); });
    ta.style.width = Math.ceil(w + base * 0.8) + 'px';
    ta.style.height = Math.ceil(lines.length * base * M.LINE_H + 4) + 'px';
  }
  function commitText() {
    var te = P && P.textEdit;
    if (!te) return;
    P.textEdit = null;
    var v = P.text.value.replace(/\s+$/, '');
    P.text.hidden = true;
    if (document.activeElement === P.text) { try { P.stage.focus({ preventScroll: true }); } catch (e) {} }
    if (te.id) {
      var mk = null;
      E.state.marks.forEach(function (m) { if (m.id === te.id) mk = m; });
      if (!mk) { invalidate(); return; }
      if (!v.trim()) commit(M.removeMark(E.state, te.id), 'Delete text');
      else if (v !== te.orig || mk.c !== te.color) commit(M.setMarkProp(M.setMarkProp(E.state, te.id, 'text', v), te.id, 'c', te.color), 'Edit text');
      else invalidate();
    } else if (v.trim()) {
      var c = te.src;
      commit(M.addMark(E.state, { id: M.nextId(E.state.marks), k: 'text', pts: [c], c: te.color, w: 0, size: te.size, text: v }), 'Text');
    } else invalidate();
  }
  function cancelText() {
    if (!P.textEdit) return;
    P.textEdit = null;
    P.text.hidden = true;
    try { P.stage.focus({ preventScroll: true }); } catch (e) {}
    invalidate();
  }
  function onTextKey(e) {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); cancelText(); }
    else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitText(); }
  }

  // -------------------------------------------------------------- loading
  function busy(msg) {
    if (!P) return;
    P.busyEl.hidden = !msg;
    if (msg) P.busyEl.querySelector('span').textContent = msg;
  }
  function loadBlob(blob, name, origin, resume) {
    if (!P || !blob) return Promise.resolve(false);
    if (!isImageFile(blob) && !/^image\//.test(blob.type || '')) { toast('That isn’t a picture', 'error'); return Promise.resolve(false); }
    var g = ++P.gen;
    busy('Opening…');
    commitText(); cancelGesture(); closeSheet(true); closeCamera();
    var metaP = readBytes(blob).then(M.metaInfo).catch(function () { return null; });
    return Promise.all([decode(blob), metaP]).then(function (r) {
      var d = r[0];
      if (!P || g !== P.gen) { d.close(); return false; }
      if (!d.w || !d.h) { d.close(); throw new Error('empty'); }
      var fit = M.fitWithin(d.w, d.h, WORK_LONG, WORK_AREA), work;
      try { work = scaledCopy(d.src, d.w, d.h, fit.w, fit.h); } finally { d.close(); }
      if (E) releaseSession(E);
      var hist = resume && resume.hist ? M.History.from(resume.hist) : null;
      E = {
        id: resume ? resume.src : uid(), blob: blob, name: name || 'photo', type: blob.type || 'image/jpeg',
        W: d.w, H: d.h, work: work, k: fit.w / d.w, meta: r[1] || {}, alpha: !/jpe?g/i.test(blob.type || '') && hasAlpha(work),
        origin: origin || null, hist: hist || new M.History(M.emptyState()), live: null,
        base: newCanvas(1, 1), baseKey: '', mm: null, full: null, fullP: null, exported: false, t: Date.now()
      };
      E.state = E.hist.current();
      if (!resume) saveSource();
      saveDraftSoon();
      busy(false);
      enterEdit();
      return true;
    }).catch(function () {
      if (!P || g !== P.gen) return false;
      busy(false);
      var heic = /hei[cf]/i.test((blob.type || '') + ' ' + (name || ''));
      toast(heic ? 'This browser can’t open HEIC photos — try a JPEG or PNG' : 'Couldn’t open that picture', 'error', 3200);
      return false;
    });
  }
  function releaseSession(s) {
    free(s.work); free(s.base);
    if (s.full) free(s.full.canvas);
    s.full = null; s.fullP = null;
  }
  function enterEdit() {
    P.root.dataset.mode = 'edit';
    P.root.classList.toggle('pe-alpha', !!E.alpha);
    var f = M.frameSize(E.W, E.H, E.state.q);
    P.portrait = f.h > f.w;
    P.sel = null; G = null; P.draft = null;
    E.mm = M.buildMatrix(E.state, E.W, E.H, { full: prefs.tab === 'crop', scale: E.k });
    setTab(prefs.tab, true);
    try { P.stage.focus({ preventScroll: true }); } catch (e) {}
  }
  function pickFile(capture) {
    var inp = capture ? P.capture : P.file;
    inp.value = '';
    inp.click();
  }
  function onFile(e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (f) loadBlob(f, f.name || 'photo');
  }
  function pasteButton() {
    var cb = navigator.clipboard;
    if (!cb || !cb.read) { toast('Copy a picture, then press ' + modKey() + '+V here', 'info', 2800); return; }
    cb.read().then(function (items) {
      for (var i = 0; i < items.length; i++) {
        var types = items[i].types || [];
        for (var j = 0; j < types.length; j++) {
          if (/^image\//.test(types[j])) {
            var t = types[j];
            return items[i].getType(t).then(function (b) { return loadBlob(b, 'pasted.' + (t.split('/')[1] || 'png')); });
          }
        }
      }
      toast('No picture on the clipboard', 'info');
    }).catch(function () { toast('Couldn’t read the clipboard — press ' + modKey() + '+V here instead', 'info', 2800); });
  }
  function onPaste(e) {
    if (e.target === P.text || (e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
    var items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file' && /^image\//.test(items[i].type)) {
        var f = items[i].getAsFile();
        if (f) { e.preventDefault(); e.stopPropagation(); loadBlob(f, f.name || 'pasted.png'); return; }
      }
    }
  }
  function hasFiles(e) { var t = e.dataTransfer && e.dataTransfer.types; return !!t && Array.prototype.indexOf.call(t, 'Files') >= 0; }
  function onDragEnter(e) { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); P.dragN++; P.root.classList.add('pe-dragging'); }
  function onDragOver(e) { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); try { e.dataTransfer.dropEffect = 'copy'; } catch (x) {} }
  function onDragLeave(e) { if (!hasFiles(e)) return; e.stopPropagation(); P.dragN = Math.max(0, P.dragN - 1); if (!P.dragN) P.root.classList.remove('pe-dragging'); }
  function onDrop(e) {
    if (!hasFiles(e)) return;
    e.preventDefault(); e.stopPropagation();
    P.dragN = 0; P.root.classList.remove('pe-dragging');
    try { window.dispatchEvent(new Event('dragleave')); } catch (x) {}   // let the app's own drop overlay reset
    var fs = e.dataTransfer.files;
    for (var i = 0; i < fs.length; i++) if (isImageFile(fs[i])) { loadBlob(fs[i], fs[i].name); return; }
    toast('That isn’t a picture', 'error');
  }

  // ------------------------------------------------- pictures in the note
  function tokenB64(t) {
    if (!t.ref) return Promise.resolve({ b64: t.data, mime: MIME[t.code] || 'image/jpeg' });
    return Promise.resolve().then(function () {
      return typeof window.resolveImageRef === 'function' ? window.resolveImageRef(t.code, t.data) : null;
    }).catch(function () { return null; }).then(function (r) {
      if (r && r.b64) return { b64: r.b64, mime: MIME[t.code] || 'image/webp' };
      return Cade.idbStore.get('img:' + t.data).then(function (s) {
        if (!s) return null;
        s = String(s);
        var i = s.indexOf(':'), code = i > 0 ? s.slice(0, i) : t.code;
        return { b64: i > 0 ? s.slice(i + 1) : s, mime: MIME[code] || 'image/jpeg' };
      });
    }).catch(function () { return null; });
  }
  function tokenBlob(t) {
    return tokenB64(t).then(function (r) { try { return r ? b64ToBlob(r.b64, r.mime) : null; } catch (e) { return null; } });
  }
  function ownUrl(blob) { var u = URL.createObjectURL(blob); P.urls.push(u); return u; }
  function scanNote() {
    var ed = Cade.editor;
    if (!ed || !ed.state) return { list: [], at: null };
    var st = ed.state, text = st.doc.toString(), head = st.selection.main.head;
    var all = M.findTokens(text, 0, 400), seen = {}, list = [];
    all.forEach(function (t) { if (list.length < 24 && !seen[t.tok]) { seen[t.tok] = 1; list.push(t); } });
    return { list: list, at: M.tokenAt(text, head) };
  }
  // A selection holding an image token = "edit this one" (loads straight away).
  function selectedToken() {
    try {
      var st = Cade.editor.state, sel = st.selection.main;
      if (sel.empty) return null;
      var t = M.tokensInRange(st.sliceDoc(sel.from, sel.to), 0, sel.to - sel.from)[0];
      if (!t) return null;
      t.from += sel.from; t.to += sel.from;
      return t;
    } catch (e) { return null; }
  }
  function loadToken(t) {
    if (!P) return Promise.resolve(false);
    var g = ++P.gen;
    busy('Opening…');
    return tokenBlob(t).then(function (blob) {
      if (!P || g !== P.gen) return false;
      busy(false);
      if (!blob) { toast('That picture isn’t on this device yet — try again once it has synced', 'error', 3000); return false; }
      var ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      return loadBlob(blob, 'note-photo.' + ext, { room: activeRoom(), tok: t.tok, from: t.from });
    });
  }
  function showStart() {
    commitText(); cancelGesture(); closeSheet(true); closeCamera();
    setCompare(false);
    P.root.dataset.mode = 'start';
    refreshStart();
  }
  function refreshStart() {
    if (!P) return;
    var info = scanNote(), strip = q('.pe-strip'), at = q('.pe-at');
    P.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    P.urls = [];
    P.noteList = info.list; P.atTok = info.at;
    at.hidden = !info.at;
    if (info.at) {
      var img = at.querySelector('img');
      img.removeAttribute('src');
      tokenBlob(info.at).then(function (b) { if (P && b) img.src = ownUrl(b); });
    }
    q('.pe-noteimgs').hidden = !info.list.length;
    strip.innerHTML = info.list.map(function (t, i) {
      return '<button type="button" class="pe-ni" data-ni="' + i + '" title="Edit this picture" aria-label="Edit picture ' + (i + 1) + ' from this note"><img alt=""></button>';
    }).join('');
    info.list.forEach(function (t, i) {
      tokenBlob(t).then(function (b) {
        var im = P && strip.querySelector('[data-ni="' + i + '"] img');
        if (im && b) im.src = ownUrl(b);
      });
    });
    var rc = q('.pe-resume');
    if (E) {
      rc.hidden = false;
      rc.querySelector('.pe-lbl').textContent = 'Open now';
      rc.querySelector('.pe-res-name').textContent = E.name;
      rc.querySelector('.pe-res-sub').textContent = E.W + ' × ' + E.H + ' · ' + plural(E.hist.count(), 'edit');
      q('[data-act="discard"]').hidden = true;
    } else {
      rc.hidden = true;
      loadDraftInfo().then(function (d) {
        if (!P || E || !d) return;
        rc.hidden = false;
        rc.querySelector('.pe-lbl').textContent = 'Unfinished edit';
        rc.querySelector('.pe-res-name').textContent = d.name || 'photo';
        rc.querySelector('.pe-res-sub').textContent = plural(Math.max(0, d.hist.list.length - 1), 'edit') + ' · ' + ago(d.t || Date.now());
        q('[data-act="discard"]').hidden = false;
      });
    }
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  // ------------------------------------------------------------------ draft
  function saveSource() {
    var s = E;
    Cade.idbStore.set(SRC_KEY, { id: s.id, blob: s.blob, name: s.name, type: s.type }).then(function (ok) {
      if (!ok) Cade.idbStore.remove(SRC_KEY);   // fell back to small storage: don't keep a broken copy there
    }).catch(function () {});
  }
  function saveDraftSoon() { if (!P) return; clearTimeout(P.draftT); P.draftT = setTimeout(saveDraft, 700); }
  function saveDraft() {
    if (P) { clearTimeout(P.draftT); P.draftT = 0; }
    if (!E || E.exported) return;
    try { Cade.idbStore.set(DRAFT_KEY, { v: 1, src: E.id, name: E.name, hist: E.hist.toJSON(), origin: E.origin, t: Date.now() }).catch(function () {}); } catch (e) {}
  }
  function loadDraftInfo() {
    return Promise.all([Cade.idbStore.get(DRAFT_KEY), Cade.idbStore.get(SRC_KEY)]).then(function (r) {
      var d = r[0], s = r[1];
      if (!d || !s || d.src !== s.id || !(s.blob instanceof Blob) || !d.hist || !Array.isArray(d.hist.list) || !d.hist.list.length) return null;
      d.blob = s.blob; d.type = s.type;
      return d;
    }).catch(function () { return null; });
  }
  function resumeDraft() {
    loadDraftInfo().then(function (d) {
      if (!P) return;
      if (!d) { toast('That edit is no longer saved', 'info'); refreshStart(); return; }
      loadBlob(d.blob, d.name, d.origin && typeof d.origin.tok === 'string' ? d.origin : null, { src: d.src, hist: d.hist });
    });
  }
  function clearDraft() {
    try { Cade.idbStore.remove(DRAFT_KEY); Cade.idbStore.remove(SRC_KEY); } catch (e) {}
  }

  // ------------------------------------------------------------------ camera
  function openCamera() {
    var md = navigator.mediaDevices;
    if (coarse() || !md || !md.getUserMedia) { pickFile(true); return; }
    commitText(); cancelGesture(); closeSheet(true);
    P.sheet = 'cam';
    P.camEl.hidden = false;
    startStream();
  }
  function startStream() {
    stopStream();
    var g = ++P.camGen;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: P.facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }).then(function (s) {
      if (!P || P.sheet !== 'cam' || g !== P.camGen) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      P.stream = s;
      P.video.srcObject = s;
      var pr = P.video.play();
      if (pr && pr.catch) pr.catch(function () {});
      if (navigator.mediaDevices.enumerateDevices) {
        navigator.mediaDevices.enumerateDevices().then(function (ds) {
          if (P) q('[data-act="camflip"]').hidden = ds.filter(function (d) { return d.kind === 'videoinput'; }).length < 2;
        }).catch(function () {});
      }
    }).catch(function (e) {
      if (!P || g !== P.camGen) return;
      closeCamera();
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) toast('Camera blocked — allow it for this site, or pick a photo', 'error', 3200);
      else toast('No camera found — pick a photo instead', 'error', 2800);
    });
  }
  function stopStream() {
    if (P && P.stream) { P.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); P.stream = null; }
    if (P && P.video) { try { P.video.srcObject = null; } catch (e) {} }
  }
  function closeCamera() {
    if (!P) return;
    P.camGen++;
    stopStream();
    if (P.sheet === 'cam') P.sheet = null;
    P.camEl.hidden = true;
  }
  function shoot() {
    var v = P.video;
    if (!v.videoWidth) return;
    var c = newCanvas(v.videoWidth, v.videoHeight);
    c.getContext('2d').drawImage(v, 0, 0);
    closeCamera();
    c.toBlob(function (b) { free(c); if (b) loadBlob(b, 'camera.jpg'); }, 'image/jpeg', 0.95);
  }

  // ------------------------------------------------------------------ export
  // Render the current state from the ORIGINAL at full resolution (or capped).
  function renderAt(st, maxLong) {
    return decode(E.blob).then(function (d) {
      try {
        var os = M.outputSize(st, E.W, E.H), dm = M.exportDims(os.w, os.h, maxLong, EXPORT_AREA);
        var mm = M.buildMatrix(st, E.W, E.H, { resize: true, w: dm.w, h: dm.h });
        var c = newCanvas(dm.w, dm.h), x = ctxOf(c), src = d.src, tmp = null, f = M.mScaleOf(mm.m);
        if (f < 0.5) {   // much smaller than the original: shrink the source first for a clean result
          tmp = scaledCopy(d.src, d.w, d.h, Math.max(1, Math.round(E.W * f * 2)), Math.max(1, Math.round(E.H * f * 2)));
          src = tmp;
        }
        paintGeometry(x, src, E.W, E.H, mm.m, dm.w, dm.h);
        if (tmp) free(tmp);
        if (!M.isIdentityAdj(st.adj)) adjustCanvas(c, st.adj);
        paintMarks(x, st.marks, mm.m, null);
        return { canvas: c, w: dm.w, h: dm.h, capped: dm.w < os.w && (!maxLong || Math.max(os.w, os.h) <= maxLong || dm.w * dm.h >= EXPORT_AREA * 0.98) };
      } finally { d.close(); }
    });
  }
  function fullRender() {
    var key = JSON.stringify(E.state) + '|' + prefs.maxLong;
    if (E.full && E.full.key === key) return Promise.resolve(E.full);
    if (E.fullP && E.fullP.key === key) return E.fullP.p;
    var s = E, p = renderAt(E.state, prefs.maxLong).then(function (r) {
      if (s.full) free(s.full.canvas);
      r.key = key;
      if (E !== s) { free(r.canvas); throw new Error('stale'); }
      s.full = r;
      return r;
    });
    E.fullP = { key: key, p: p };
    p.catch(function () { if (s.fullP && s.fullP.p === p) s.fullP = null; });
    return p;
  }
  function encode(c, fmt, quality, scale) {
    return new Promise(function (res) {
      var src = c, tmp = null, w = Math.max(1, Math.round(c.width * (scale || 1))), h = Math.max(1, Math.round(c.height * (scale || 1)));
      if (w !== c.width || h !== c.height || fmt === 'jpeg') {
        tmp = newCanvas(w, h);
        var x = tmp.getContext('2d');
        if (fmt === 'jpeg') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); }   // JPEG has no alpha
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        x.drawImage(c, 0, 0, w, h);
        src = tmp;
      }
      src.toBlob(function (b) { if (tmp) free(tmp); res(b ? { blob: b, w: w, h: h } : null); }, FORMATS[fmt].mime, fmt === 'png' ? undefined : quality);
    });
  }
  function openExport() {
    if (!E) return;
    commitText(); cancelGesture(); setCompare(false);
    P.sheet = 'xp';
    P.root.dataset.sheet = 'xp';   // wide panels: a side sheet, the photo refits beside it
    P.xpEl.hidden = false;
    var rep = q('[data-act="replace"]'), ins = q('[data-act="insert"]');
    rep.hidden = !E.origin;
    rep.classList.toggle('pe-prim', !!E.origin);
    ins.classList.toggle('pe-prim', !E.origin);
    ins.lastChild.textContent = E.origin ? 'Insert as new' : 'Insert into note';
    q('[data-act="share"]').hidden = !(navigator.share && window.File);
    q('.pe-xp-src').textContent = E.origin ? 'from this note' : '';
    var meta = E.meta || {}, bits = [];
    if (meta.gps) bits.push('GPS location');
    if (meta.make || meta.model) bits.push('camera (' + (meta.make + ' ' + meta.model).trim() + ')');
    if (meta.date) bits.push('date taken');
    var priv = q('.pe-priv span');
    priv.textContent = bits.length
      ? 'Metadata stripped: the original carried ' + listJoin(bits) + ' — none of it is in the export.'
      : 'Metadata stripped: exports carry no location, camera or date data.';
    q('.pe-priv').classList.toggle('pe-had', !!meta.gps);
    syncExport();
    measureSoon(0);
    var first = q('.pe-xp .pe-prim');
    if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
  }
  function listJoin(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function closeSheet(quiet) {
    if (!P || P.sheet !== 'xp') return;
    P.sheet = null;
    delete P.root.dataset.sheet;
    P.xpEl.hidden = true;
    P.xpGen++;
    clearTimeout(P.xpT);
    if (E && E.full) { free(E.full.canvas); E.full = null; }
    if (E) E.fullP = null;
    P.xpRes = null; P.xpWait = null; P.xpPending = false;
    if (!quiet) { try { P.stage.focus({ preventScroll: true }); } catch (e) {} }
  }
  function syncExport() {
    qa('[data-fmt]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.fmt === prefs.fmt ? 'true' : 'false');
      if (b.dataset.fmt === 'webp') { b.disabled = !canEncode('image/webp'); if (b.disabled) b.title = 'This browser can’t save WebP'; }
    });
    var lossless = prefs.fmt === 'png';
    q('.pe-qrow').hidden = lossless || prefs.target > 0;
    var qi = q('[data-k="q"]');
    qi.value = prefs.q;
    q('.pe-q-val').textContent = prefs.q + '%';
    q('[data-k="max"]').value = String(prefs.maxLong);
    q('[data-k="target"]').value = String(prefs.target);
  }
  function measureSoon(ms) {
    clearTimeout(P.xpT); P.xpRes = null; setReadout(null, true);
    P.xpPending = true;
    P.xpT = setTimeout(measureExport, ms == null ? 300 : ms);
  }
  // Run `fn` with the encoded file once it's ready (a tap while it renders waits for it).
  function whenReady(fn) {
    if (P.xpRes) { fn(P.xpRes); return; }
    P.xpWait = fn;
    if (P.xpPending) { clearTimeout(P.xpT); measureExport(); }
  }
  function measureExport() {
    if (!P || !E || P.sheet !== 'xp') return;
    P.xpPending = false;
    var g = ++P.xpGen, fmt = prefs.fmt, target = prefs.target * 1024;
    fullRender().then(function (fr) {
      if (!P || g !== P.xpGen) return null;
      if (!target) return encode(fr.canvas, fmt, prefs.q / 100, 1).then(function (r) { return r && { r: r, q: prefs.q / 100, fits: true, fr: fr }; });
      var cache = {};
      return M.searchTarget(function (scale, qq) {
        if (!P || g !== P.xpGen) return Infinity;
        return encode(fr.canvas, fmt, qq, scale).then(function (r) { cache[scale + ':' + qq] = r; return r ? r.blob.size : Infinity; });
      }, target, { lossless: fmt === 'png', minScale: Math.min(1, 64 / Math.max(fr.w, fr.h)) }).then(function (res) {
        return { r: cache[res.scale + ':' + res.q], q: res.q, fits: res.fits, fr: fr };
      });
    }).then(function (o) {
      if (!P || g !== P.xpGen || !o || !o.r) return;
      P.xpRes = { blob: o.r.blob, w: o.r.w, h: o.r.h, q: o.q, fits: o.fits, fmt: fmt, capped: o.fr.capped };
      setReadout(P.xpRes);
      var w = P.xpWait;
      P.xpWait = null;
      if (w) w(P.xpRes);
    }).catch(function () {
      if (!P || g !== P.xpGen) return;
      P.xpWait = null;
      setReadout(null, false, 'Couldn’t render this photo — try a smaller longest side');
    });
  }
  function setReadout(r, working, err) {
    if (!P) return;
    var dim = q('.pe-res-dim'), by = q('.pe-res-bytes'), note = q('.pe-res-note');
    note.classList.remove('pe-warn');
    q('.pe-res').setAttribute('aria-busy', r || !working ? 'false' : 'true');   // (buttons stay enabled: disabling a focused one drops focus)
    if (!r) {
      dim.textContent = working ? '…' : '–'; by.textContent = working ? '…' : '–';
      note.textContent = err || (working ? 'Rendering from the full-size original…' : '');
      if (err) note.classList.add('pe-warn');
      return;
    }
    dim.textContent = r.w + ' × ' + r.h;
    by.textContent = M.formatBytes(r.blob.size);
    var bits = [FORMATS[r.fmt].label + (r.fmt === 'png' ? ' · lossless' : ' · quality ' + Math.round(r.q * 100) + '%')];
    if (r.capped) bits.push('capped at ' + Math.round(EXPORT_AREA / 1e6) + ' MP on this device');
    note.textContent = bits.join(' · ');
    if (prefs.target && !r.fits) { note.textContent = 'Can’t get under ' + M.formatBytes(prefs.target * 1024) + ' — this is the smallest'; note.classList.add('pe-warn'); }
  }
  function fileName(fmt) { return baseName() + '-edited.' + FORMATS[fmt].ext; }
  function doDownload() { whenReady(download); }
  function download(r) {
    var url = URL.createObjectURL(r.blob), a = document.createElement('a');
    a.href = url; a.download = fileName(r.fmt);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 8000);
    toast('Saved ' + a.download + ' — no metadata', 'success', 2200);
  }
  function doCopy() {
    if (!navigator.clipboard || !navigator.clipboard.write || typeof window.ClipboardItem !== 'function') { toast('This browser can’t copy pictures', 'error', 2600); return; }
    var r = P.xpRes, s = E;
    // The item is made inside the tap (Safari) with a promise of the PNG.
    var p = fullRender().then(function (fr) { return encode(fr.canvas, 'png', 1, r ? r.w / fr.w : 1); }).then(function (o) {
      if (!o || E !== s) throw new Error('render');
      return o.blob;
    });
    try {
      navigator.clipboard.write([new window.ClipboardItem({ 'image/png': p })]).then(function () {
        toast('Copied as PNG — no metadata', 'success', 2000);
      }, function () { toast('Couldn’t copy the picture', 'error', 2400); });
    } catch (e) { toast('Couldn’t copy the picture', 'error', 2400); }
  }
  function doShare() { whenReady(share); }
  function share(r) {
    var f;
    try { f = new File([r.blob], fileName(r.fmt), { type: r.blob.type }); } catch (e) { toast('This browser can’t share files', 'error'); return; }
    if (navigator.canShare && !navigator.canShare({ files: [f] })) { toast('This browser can’t share pictures', 'error', 2400); return; }
    navigator.share({ files: [f], title: baseName() }).catch(function (e) { if (!e || e.name !== 'AbortError') toast('Sharing didn’t work', 'error', 2400); });
  }
  // Into the note through the core's own pipeline (compress, hash, sync, token).
  function toNote(replace) {
    if (typeof window.insertImageFile !== 'function') { toast('Pictures can’t be added to the note here', 'error', 2600); return; }
    var ed = Cade.editor;
    if (!ed || ed.state.readOnly) { toast('Read-only mode — editing is locked', 'error', 2400); return; }
    if (replace && E.origin && E.origin.room && activeRoom() && E.origin.room !== activeRoom()) {
      toast('Open “' + E.origin.room + '” to replace its photo — or use Insert as new', 'error', 3600);
      return;
    }
    var s = E;
    busy(replace ? 'Replacing the photo…' : 'Adding to the note…');
    renderAt(s.state, NOTE_LONG).then(function (r) {
      return encode(r.canvas, 'png', 1, 1).then(function (o) { free(r.canvas); return o; });
    }).then(function (o) {
      if (!o) throw new Error('render');
      var file = new File([o.blob], 'photo.png', { type: 'image/png' });
      return replace ? replaceInNote(file, s.origin) : insertFile(file);
    }).then(function (ok) {
      busy(false);
      if (!ok || !P || E !== s) return;
      s.exported = true;
      clearDraft();
      close();
    }).catch(function (e) {
      busy(false);
      toast('Couldn’t add it to the note' + (e && e.message && e.message !== 'render' ? ': ' + e.message : ''), 'error', 3000);
    });
  }
  function insertFile(file) {
    var ed = Cade.editor, before = ed.state.doc.length;
    return Promise.resolve(window.insertImageFile(file)).then(function () { return ed.state.doc.length !== before; });
  }
  function replaceInNote(file, o) {
    var ed = Cade.editor, text = ed.state.doc.toString(), at = M.findTokenNear(text, o.tok, o.from);
    if (at < 0) {
      toast('The original isn’t in this note any more — added at the cursor instead', 'info', 3000);
      return insertFile(file);
    }
    var oldTo = at + o.tok.length, before = ed.state.doc.length;
    ed.dispatch({ selection: { anchor: oldTo } });
    return Promise.resolve(window.insertImageFile(file)).then(function () {
      if (ed.state.doc.length === before) return false;   // the core said why
      var plan = M.planReplace(ed.state.doc.toString(), at, o.tok);
      if (!plan) { toast('Added the new photo next to the old one', 'info', 2600); return true; }
      ed.dispatch({ changes: plan.changes, selection: { anchor: at + plan.newTok.length } });
      toast('Photo replaced in the note', 'success', 2000);
      return true;
    });
  }

  // ------------------------------------------------------------------ faces
  // Results show in the tab's hint line (a toast would cover the tab bar).
  var RHINT = 'Drag over faces, plates or text to hide them. Only Solid hides text for sure.';
  function flashHint(msg) {
    var h = q('.pe-rhint');
    h.textContent = msg; h.classList.add('pe-flash');
    clearTimeout(P.hintT);
    P.hintT = setTimeout(function () { if (P) { h.textContent = RHINT; h.classList.remove('pe-flash'); } }, 6000);
  }
  function findFaces() {
    if (!('FaceDetector' in window) || !E) return;
    var fd;
    try { fd = new window.FaceDetector({ fastMode: false, maxDetectedFaces: 40 }); } catch (e) { flashHint('Face finding isn’t available here — drag over each face.'); return; }
    busy('Looking for faces…');
    // Look at the cropped picture at working resolution (the preview may be smaller).
    var s = E, mm = M.buildMatrix(E.state, E.W, E.H, { scale: E.k }), c = newCanvas(mm.w, mm.h);
    paintGeometry(ctxOf(c), E.work, E.W, E.H, mm.m, mm.w, mm.h);
    Promise.resolve().then(function () { return fd.detect(c); }).then(function (faces) {
      free(c);
      busy(false);
      if (!P || E !== s) return;
      if (!faces || !faces.length) { flashHint('No faces found — drag over any you want hidden.'); return; }
      var inv = M.mInv(mm.m), st = M.cloneState(E.state);
      faces.forEach(function (f) {
        var b = f.boundingBox, r = M.padRect({ x: b.x, y: b.y, w: b.width, h: b.height }, 0.2);
        st.marks.push({ id: M.nextId(st.marks), k: 'redact', mode: prefs.rmode, c: '#111111', w: 0, pts: M.mapPts(M.rectCorners(r.x, r.y, r.x + r.w, r.y + r.h), inv) });
      });
      commit(st, faces.length === 1 ? 'Hide a face' : 'Hide faces');
      flashHint('Hid ' + plural(faces.length, 'face') + '. Tap one to change its style or delete it; check for any it missed.');
    }).catch(function () { free(c); busy(false); flashHint('Face finding failed — drag over each face.'); });
  }

  // ----------------------------------------------------------------- events
  function onClick(e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b || !P || !P.el.contains(b) || b.disabled) return;
    var d = b.dataset;
    if (d.tab) { setTab(d.tab); return; }
    if (d.tool) { setTool(d.tool); return; }
    if (d.color) { setColor(d.color); return; }
    if (d.aspect) { setAspect(d.aspect); return; }
    if (d.adj) { pickAdj(d.adj); return; }
    if (d.rmode) { setRMode(d.rmode); return; }
    if (d.fmt) { prefs.fmt = d.fmt; savePrefs(); syncExport(); measureSoon(); return; }
    if (d.unit) { prefs.unit = d.unit; savePrefs(); syncSize(); return; }
    if (d.pct) { setPct(+d.pct); return; }
    if (d.ni) { var t = P.noteList && P.noteList[+d.ni]; if (t) loadToken(t); return; }
    switch (d.act) {
      case 'file': pickFile(false); break;
      case 'camera': openCamera(); break;
      case 'paste': pasteButton(); break;
      case 'open': saveDraft(); showStart(); break;
      case 'resume': if (E) { P.root.dataset.mode = 'edit'; setTab(P.tab, true); } else resumeDraft(); break;
      case 'discard': clearDraft(); q('.pe-resume').hidden = true; break;
      case 'edit-at': if (P.atTok) loadToken(P.atTok); break;
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'del': deleteSel(); break;
      case 'zoomin': zoomBy(1.4); break;
      case 'zoomout': zoomBy(1 / 1.4); break;
      case 'fit': resetView(); break;
      case 'export': openExport(); break;
      case 'closesheet': closeSheet(); break;
      case 'insert': toNote(false); break;
      case 'replace': toNote(true); break;
      case 'download': doDownload(); break;
      case 'copy': doCopy(); break;
      case 'share': doShare(); break;
      case 'rotl': rotate(-1); break;
      case 'rotr': rotate(1); break;
      case 'fliph': commit(M.flipState(E.state, 'h'), 'Flip'); break;
      case 'flipv': commit(M.flipState(E.state, 'v'), 'Flip'); break;
      case 'orient': P.portrait = !P.portrait; setAspect(prefs.aspect); break;
      case 'resetgeo': commit(M.resetGeometry(E.state), 'Reset crop'); prefs.aspect = 'free'; savePrefs(); syncAll(); break;
      case 'resetadj': E.live = null; commit(M.withAdj(E.state, '*'), 'Reset adjustments'); break;
      case 'size': prefs.size = prefs.size === 'S' ? 'M' : prefs.size === 'M' ? 'L' : 'S'; savePrefs(); syncAll(); break;
      case 'faces': findFaces(); break;
      case 'lock':
        prefs.lock = !prefs.lock; savePrefs();
        if (prefs.lock && Math.abs(E.state.sx - E.state.sy) > 1e-9) commit(M.withResize(E.state, E.state.sx, E.state.sx), 'Resize', 'resize');
        syncSize(); break;
      case 'camclose': closeCamera(); break;
      case 'shoot': shoot(); break;
      case 'camflip': P.facing = P.facing === 'environment' ? 'user' : 'environment'; startStream(); break;
    }
  }
  function onInput(e) {
    var t = e.target, k = t.dataset && t.dataset.k;
    if (!k || !E) { if (t === P.text) styleText(); return; }
    if (k === 'st') {
      E.live = M.withStraighten(E.state, +t.value);
      q('.pe-st-val').textContent = (+t.value > 0 ? '+' : +t.value < 0 ? '−' : '') + Math.abs(+t.value).toFixed(1) + '°';
      invalidate();
    } else if (k === 'adj') {
      E.live = M.withAdj(E.state, prefs.adj, +t.value);
      q('.pe-adj-val').textContent = sign(+t.value);
      var chip = q('[data-adj="' + prefs.adj + '"] i');
      if (chip) chip.textContent = +t.value ? sign(+t.value) : '';
      invalidate();
    } else if (k === 'q') {
      prefs.q = +t.value; q('.pe-q-val').textContent = prefs.q + '%';
      measureSoon(450);
    }
  }
  function onChange(e) {
    var t = e.target, k = t.dataset && t.dataset.k;
    if (!k || !E) return;
    if (k === 'st') commit(M.withStraighten(E.state, +t.value), 'Straighten', 'straighten');
    else if (k === 'adj') commit(M.withAdj(E.state, prefs.adj, +t.value), ADJ.filter(function (a) { return a[0] === prefs.adj; })[0][1], 'adj:' + prefs.adj);
    else if (k === 'q') savePrefs();
    else if (k === 'max') { prefs.maxLong = +t.value || 0; savePrefs(); measureSoon(0); }
    else if (k === 'target') { prefs.target = +t.value || 0; savePrefs(); syncExport(); measureSoon(0); }
    else if (k === 'rw' || k === 'rh') {
      var v = parseFloat(t.value), o = M.outputSize(E.state, E.W, E.H), inp = { lock: prefs.lock };
      if (!isFinite(v) || v <= 0) { syncSize(); return; }
      if (prefs.unit === '%') inp[k === 'rw' ? 'pctW' : 'pctH'] = v; else inp[k === 'rw' ? 'w' : 'h'] = v;
      var r = M.resizeFrom(o.cw, o.ch, E.state, inp);
      commit(M.withResize(E.state, r.sx, r.sy), 'Resize', 'resize');
    }
  }
  function onKey(e) {
    if (!P) return;
    var t = e.target, k = e.key, mod = e.metaKey || e.ctrlKey;
    if (t === P.text) return;
    var field = t && (t.tagName === 'INPUT' && t.type !== 'range' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); escape(); return; }
    if (field) { e.stopPropagation(); return; }
    if (!E || P.root.dataset.mode !== 'edit') return;
    if (mod && !e.altKey && (k === 'z' || k === 'Z')) { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && !e.altKey && (k === 'y' || k === 'Y')) { e.preventDefault(); e.stopPropagation(); redo(); return; }
    if (mod || e.altKey || P.sheet) return;
    if ((k === 'Delete' || k === 'Backspace') && P.sel) { e.preventDefault(); e.stopPropagation(); deleteSel(); return; }
    if (k === '\\') { e.preventDefault(); setCompare(true); return; }
    if (t && t.type === 'range') return;
    if (k === '+' || k === '=') { e.preventDefault(); zoomBy(1.4); }
    else if (k === '-' || k === '_') { e.preventDefault(); zoomBy(1 / 1.4); }
    else if (k === '0') { e.preventDefault(); resetView(); }
  }
  function onKeyUp(e) { if (e.key === '\\') setCompare(false); }
  // Escape when focus fell back to the page (nothing focused): still ours while open.
  function onDocKey(e) {
    if (!P || e.key !== 'Escape' || e.defaultPrevented) return;
    var a = document.activeElement;
    if (a && a !== document.body && a !== document.documentElement) return;
    if (Cade.isMinimized && Cade.isMinimized(P.el)) return;
    e.preventDefault(); e.stopPropagation();
    escape();
  }
  function escape() {
    if (P.textEdit) cancelText();
    else if (P.sheet === 'cam') closeCamera();
    else if (P.sheet === 'xp') closeSheet();
    else if (G || P.pinch) cancelGesture();
    else if (P.sel) { P.sel = null; syncAll(); invalidate(); }
    else if (P.root.dataset.mode === 'start' && E) { P.root.dataset.mode = 'edit'; setTab(P.tab, true); }
    else close();
  }
  function holdOn(e) { if (e.button) return; e.preventDefault(); setCompare(true); }
  function holdOff() { setCompare(false); }
  function onResize() { if (!P) return; P.layoutDirty = true; if (E && E.mm) { layout(); styleText(); } }
  function onVisibility() { if (document.hidden) { if (P && P.sheet === 'cam') closeCamera(); saveDraft(); } }
  function onMinimize() { closeCamera(); commitText(); setCompare(false); saveDraft(); }

  // ------------------------------------------------------------ open / close
  function build() {
    loadPrefs();
    var el = Cade.mkPanel(PANEL_ID, ICON + ' ' + NAME, bodyHtml());
    P = {
      el: el, root: el.querySelector('.pe'), tab: null, view: { z: 1, px: 0, py: 0 }, lw: 1, lh: 1, ptrs: {}, pinch: null,
      sel: null, compare: false, textEdit: null, draft: null, sheet: null, raf: 0, gen: 0, xpGen: 0, xpT: 0, draftT: 0, camGen: 0,
      portrait: false, urls: [], stream: null, facing: 'environment', xpRes: null, dragN: 0, layoutDirty: true,
      noteList: [], atTok: null
    };
    P.stage = q('.pe-stage'); P.layer = q('.pe-layer'); P.cv = q('.pe-cv'); P.text = q('.pe-text');
    P.cropBox = q('.pe-crop'); P.hole = q('.pe-hole'); P.busyEl = q('.pe-busy'); P.badge = q('.pe-badge');
    P.xpEl = q('.pe-xp'); P.camEl = q('.pe-cam'); P.video = q('.pe-video'); P.file = q('.pe-file:not(.pe-capture)');
    P.capture = q('.pe-capture'); P.dims = q('.pe-dims');
    try { P.accent = getComputedStyle(P.root).getPropertyValue('--accent').trim() || null; } catch (e) { P.accent = null; }
    P.live = document.createElement('span');
    P.live.className = 'pe-sr'; P.live.setAttribute('aria-live', 'polite');
    P.root.appendChild(P.live);
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('keyup', onKeyUp);
    el.addEventListener('paste', onPaste);
    el.addEventListener('dragenter', onDragEnter);
    el.addEventListener('dragover', onDragOver);
    el.addEventListener('dragleave', onDragLeave);
    el.addEventListener('drop', onDrop);
    el.addEventListener('cade-panel-minimize', onMinimize);
    P.stage.addEventListener('pointerdown', onDown);
    P.stage.addEventListener('pointermove', onMove);
    P.stage.addEventListener('pointerup', onUp);
    P.stage.addEventListener('pointercancel', onUp);
    P.stage.addEventListener('wheel', onWheel, { passive: false });
    P.stage.addEventListener('dblclick', onDbl);
    P.stage.addEventListener('contextmenu', function (e) { if (P.root.dataset.mode === 'edit') e.preventDefault(); });
    P.text.addEventListener('keydown', onTextKey);
    P.text.addEventListener('blur', function () { if (P && P.textEdit) setTimeout(commitText, 0); });
    var hold = q('[data-hold]');
    hold.addEventListener('pointerdown', holdOn);
    ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (ev) { hold.addEventListener(ev, holdOff); });
    hold.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setCompare(true); } });
    hold.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') setCompare(false); });
    P.file.addEventListener('change', onFile);
    P.capture.addEventListener('change', onFile);
    if (typeof ResizeObserver === 'function') { P.ro = new ResizeObserver(onResize); P.ro.observe(P.stage); }
    window.addEventListener('resize', onResize);
    document.addEventListener('keydown', onDocKey, true);
    document.addEventListener('visibilitychange', onVisibility);
  }
  function cleanup() {
    if (!P) return;
    var p = P;
    if (E && !E.exported) {
      saveDraft();
      if (E.hist.count()) toast('Your edit is kept — open Photo Edit to pick it up', 'info', 2600);
    }
    closeCamera();
    clearTimeout(p.xpT); clearTimeout(p.draftT); clearTimeout(p.hintT); clearTimeout(p.resT);
    if (p.raf) cancelAnimationFrame(p.raf);
    if (p.ro) p.ro.disconnect();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('keydown', onDocKey, true);
    document.removeEventListener('visibilitychange', onVisibility);
    p.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    if (E) releaseSession(E);
    free(p.cv);
    E = null; G = null; P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    cleanup();
    if (el) el.remove();
  }
  function ensureOpen() {
    if (!document.getElementById(PANEL_ID) || !P) { try { Cade.closeAllMenus(); } catch (e) {} build(); showStart(); }
    return P;
  }
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    var tok = selectedToken();
    if (document.getElementById(PANEL_ID) && P) {
      if (tok) { loadToken(tok); return; }
      close();
      return;
    }
    build();
    showStart();
    if (tok) loadToken(tok);
  }

  // Hooks for the core / other modules (feature-detect them):
  //   __photoEdit.open()            — open the panel (no toggle)
  //   __photoEdit.openBlob(blob, n) — edit this picture
  //   __photoEdit.openAt(pos)       — edit the note picture at / next to doc position `pos`, replace it on save
  window.__photoEdit = {
    open: function () { ensureOpen(); return true; },
    openBlob: function (blob, name) { ensureOpen(); return loadBlob(blob, name || 'photo'); },
    openAt: function (pos) {
      try {
        var text = Cade.editor.state.doc.toString(), t = M.tokenAt(text, pos == null ? Cade.editor.state.selection.main.head : pos);
        if (!t) return Promise.resolve(false);
        ensureOpen();
        return loadToken(t);
      } catch (e) { return Promise.resolve(false); }
    }
  };

  Cade.registerWidget({ name: NAME, description: DESCRIPTION, icon: ICON, tags: TAGS, open: open, close: close });

  // Test hook (headless checks drive the session through it).
  window.__photoEditTest = {
    state: function () { return E ? E.state : null; },
    session: function () { return E; },
    panel: function () { return P; },
    commit: function (s, l) { commit(s, l); },
    render: function () { if (P && P.raf) { cancelAnimationFrame(P.raf); P.raf = 0; } render(); },
    renderAt: function (maxLong) { return renderAt(E.state, maxLong || 0).then(function (r) { return r; }); },
    measureNow: function () { measureExport(); },
    model: M
  };
})();
