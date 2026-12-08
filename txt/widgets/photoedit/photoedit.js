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
  //@@UI@@
})();
