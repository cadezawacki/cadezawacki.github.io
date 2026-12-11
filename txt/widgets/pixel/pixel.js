/* Pixel Studio — a pixel-art and sprite editor for Cade.txt.
 *
 * Canvases from 8×8 to 128×128 (presets or any custom size), zoom and pan
 * (pinch, wheel, space-drag, the hand tool), a pixel grid and a checkerboard
 * under transparent pixels. Tools: pencil (1–3 px), eraser, fill (contiguous
 * or global), shapes (line, rectangle, ellipse — outline or filled), select
 * and move (copy, cut, paste, flip, rotate the selection), eyedropper, a
 * dithering brush (50 % or 25 % pattern) and mirror drawing across either axis.
 * The canvas can be shifted (wrapping), flipped, rotated and resized.
 *
 * Up to four layers (visibility, reorder, merge down) and up to 64 frames
 * (add, duplicate, delete, reorder, a delay per frame or the sprite's fps),
 * onion skin (the previous and next frames ghosted in two tints) and a live
 * preview that plays the animation while you draw.
 *
 * Palettes: four original built-in palettes (4, 8, 16 and 32 colors), the
 * project's own editable palette, custom palettes kept in Cade.syncedBlob
 * ('pixel') so they follow the account (merged per palette, newest edit wins,
 * deletions leave tombstones), palette extraction from an image (median cut)
 * and recent colors. Importing an image pixelates it to the canvas (fit, fill
 * or stretch; area-averaged), maps it to the palette and can dither it
 * (ordered 4×4 or error diffusion).
 *
 * Export: PNG at 1×–32×, a sprite sheet (a strip or a grid) with a JSON of
 * frame rects, and an animated GIF from our own encoder (pixel-gif.js, loaded
 * on demand: LZW, a global color table, transparency, per-frame delays, a
 * looping extension). A PNG goes into the note through the core image
 * pipeline (window.insertImageFile — it re-encodes to AVIF/WebP/JPEG, so the
 * sprite is enlarged by a whole number first to keep its edges crisp); a GIF
 * is attached as a file pill (the image pipeline would flatten the animation).
 * Copy and download too.
 *
 * Projects live in Cade.idbStore ('pixel:p:<id>' + an index 'pixel:index'
 * with thumbnails), autosaved; the gallery renames, duplicates and deletes.
 * Undo / redo per project for the session.
 *
 * Pixels are numbers: 0 is transparent, an opaque color is 0x1000000 | rgb.
 * Layers are bottom-first; each frame has one cel (a Uint32Array of w×h) per
 * layer. Everything in Model below is DOM-free and unit-tested by
 * pixel.test.js. The built-in palettes are original to this widget.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var MIN_SIZE = 8, MAX_SIZE = 128, MAX_LAYERS = 4, MAX_FRAMES = 64;
    var MIN_DELAY = 20, MAX_DELAY = 10000, MIN_FPS = 1, MAX_FPS = 50;
    var OP = 0x1000000;                 // opaque flag
    var NAME_MAX = 60, PAL_MAX = 256;

    // ---- original built-in palettes -------------------------------------
    var PALETTES = [
      { id: 'ink4', name: 'Ink 4', colors: ['#1c2321', '#56635e', '#a7b3ad', '#eef2ef'] },
      { id: 'ember8', name: 'Ember 8', colors: ['#1d1b24', '#f4ecd8', '#c8483b', '#e8a33d', '#5d8a3c', '#3b6aa0', '#7d4b8e', '#8ccbe0'] },
      { id: 'harbor16', name: 'Harbor 16', colors: [
        '#141820', '#3a3f55', '#7b8197', '#c9ccd6', '#fbf7ee', '#6b3a2c', '#b5643c', '#e9a86b',
        '#f6d77a', '#3f7a4a', '#8cc56a', '#2f5d8c', '#5fa8d8', '#a25d9e', '#e57a8a', '#c23b3b'] },
      { id: 'atlas32', name: 'Atlas 32', colors: [
        '#0f0f14', '#2b2b36', '#4d4e5c', '#777a88', '#a6a9b4', '#d3d5db', '#ffffff', '#3b1f2b',
        '#6e2f3a', '#a8403f', '#df6a4a', '#f29a6b', '#ffd0a8', '#7a5a1e', '#c28f2c', '#f2c84b',
        '#fff08a', '#2e4a2a', '#3f7a3a', '#6fb34a', '#b5e06a', '#1b2447', '#27478a', '#3c7fd0',
        '#6cc0f0', '#1f5a5a', '#2f9a8a', '#70d8b8', '#4a2a6a', '#8a4ab0', '#d07ad8', '#ffb8e0'] }
    ];
    var SIZE_PRESETS = [8, 16, 24, 32, 48, 64, 96, 128];

    // ---- small helpers ----------------------------------------------------
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function int(v, d) { v = Math.round(+v); return isFinite(v) ? v : d; }
    function uid() { return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 4); }
    function isOpaque(p) { return p !== 0; }
    function px(rgb) { return OP | (rgb & 0xffffff); }
    function rgbOf(p) { return p & 0xffffff; }
    function hex(rgb) { return '#' + ('00000' + (rgb & 0xffffff).toString(16)).slice(-6); }
    function parseHex(s) {
      s = String(s == null ? '' : s).trim().replace(/^#/, '');
      if (/^[0-9a-f]{3}$/i.test(s)) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
      if (!/^[0-9a-f]{6}$/i.test(s)) return -1;
      return parseInt(s, 16);
    }
    function clampSize(n) { return clamp(int(n, 32), MIN_SIZE, MAX_SIZE); }
    function cleanName(s, d) {
      s = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
      return s || d || 'Untitled';
    }
    function luma(rgb) { return 0.299 * ((rgb >> 16) & 255) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255); }

    // ---- project structure ------------------------------------------------
    function newLayer(name) { return { id: uid(), name: cleanName(name, 'Layer'), hidden: false }; }
    function newCel(w, h) { return new Uint32Array(w * h); }
    function newFrame(w, h, nLayers) {
      var cels = [];
      for (var i = 0; i < nLayers; i++) cels.push(newCel(w, h));
      return { id: uid(), delay: 0, cels: cels };
    }
    function paletteById(id) {
      for (var i = 0; i < PALETTES.length; i++) if (PALETTES[i].id === id) return PALETTES[i];
      return null;
    }
    function paletteInts(list) {
      var out = [];
      (list || []).forEach(function (c) { var v = typeof c === 'number' ? c & 0xffffff : parseHex(c); if (v >= 0 && out.length < PAL_MAX) out.push(v); });
      return out;
    }
    function newProject(opts) {
      opts = opts || {};
      var w = clampSize(opts.w || 32), h = clampSize(opts.h || opts.w || 32);
      var pal = opts.palette ? paletteInts(opts.palette) : paletteInts((paletteById(opts.paletteId) || PALETTES[2]).colors);
      var now = opts.now || Date.now();
      var p = {
        id: opts.id || uid(), name: cleanName(opts.name, 'Untitled'), w: w, h: h, fps: clamp(int(opts.fps, 8), MIN_FPS, MAX_FPS),
        palette: pal, layers: [newLayer('Layer 1')], frames: [], created: now, modified: now
      };
      p.frames.push(newFrame(w, h, 1));
      return p;
    }
    function frameDelay(p, i) {
      var f = p.frames[i];
      return f && f.delay ? f.delay : Math.round(1000 / (p.fps || 8));
    }
    function totalDuration(p) { var t = 0; for (var i = 0; i < p.frames.length; i++) t += frameDelay(p, i); return t; }
    function layerIndex(p, lid) { for (var i = 0; i < p.layers.length; i++) if (p.layers[i].id === lid) return i; return -1; }
    function frameIndex(p, fid) { for (var i = 0; i < p.frames.length; i++) if (p.frames[i].id === fid) return i; return -1; }

    // ---- compositing ------------------------------------------------------
    // Visible layers bottom to top; the top-most opaque pixel wins. opts.swap
    // = { index, cel } paints a working copy in place of one layer's cel;
    // opts.all ignores visibility.
    function composite(p, fi, opts, out) {
      var n = p.w * p.h, f = p.frames[fi];
      out = out && out.length === n ? out : new Uint32Array(n);
      out.fill(0);
      if (!f) return out;
      for (var l = 0; l < p.layers.length; l++) {
        if (p.layers[l].hidden && !(opts && opts.all)) continue;
        var c = opts && opts.swap && opts.swap.index === l ? opts.swap.cel : f.cels[l];
        if (!c) continue;
        for (var i = 0; i < n; i++) if (c[i] !== 0) out[i] = c[i];
      }
      return out;
    }
    // Paint `top` over `bottom` (opaque pixels only) into a new cel.
    function over(bottom, top) {
      var out = new Uint32Array(bottom);
      for (var i = 0; i < out.length; i++) if (top[i] !== 0) out[i] = top[i];
      return out;
    }

    // ---- rasterization ----------------------------------------------------
    function linePoints(x0, y0, x1, y1) {
      var pts = [], dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
      var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, e2;
      for (;;) {
        pts.push(x0, y0);
        if (x0 === x1 && y0 === y1) break;
        e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      return pts;
    }
    function rectPoints(x0, y0, x1, y1, filled) {
      var t, pts = [], x, y;
      if (x0 > x1) { t = x0; x0 = x1; x1 = t; }
      if (y0 > y1) { t = y0; y0 = y1; y1 = t; }
      if (filled) {
        for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) pts.push(x, y);
        return pts;
      }
      for (x = x0; x <= x1; x++) { pts.push(x, y0); if (y1 !== y0) pts.push(x, y1); }
      for (y = y0 + 1; y < y1; y++) { pts.push(x0, y); if (x1 !== x0) pts.push(x1, y); }
      return pts;
    }
    // An ellipse inscribed in the pixel box (x0,y0)–(x1,y1), any size, odd or
    // even (after A. Zingl's rectangle-bounded midpoint algorithm). Points are
    // de-duplicated and kept inside the box; filled spans each row.
    function ellipsePoints(x0, y0, x1, y1, filled) {
      var t;
      if (x0 > x1) { t = x0; x0 = x1; x1 = t; }
      if (y0 > y1) { t = y0; y0 = y1; y1 = t; }
      var bx0 = x0, by0 = y0, bx1 = x1, by1 = y1;
      var rows = {};
      function add(x, y) {
        if (x < bx0 || x > bx1 || y < by0 || y > by1) return;
        var r = rows[y];
        if (!r) rows[y] = [x, x];
        else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; }
        seen.push(x, y);
      }
      var seen = [];
      if (x1 - x0 < 2 || y1 - y0 < 2) return rectPoints(x0, y0, x1, y1, true);
      var a = x1 - x0, b = y1 - y0, b1 = b & 1;
      var dx = 4 * (1 - a) * b * b, dy = 4 * (b1 + 1) * a * a;
      var err = dx + dy + b1 * a * a, e2;
      y0 += (b + 1) >> 1; y1 = y0 - b1;
      var A = 8 * a * a, B1 = 8 * b * b;
      do {
        add(x1, y0); add(x0, y0); add(x0, y1); add(x1, y1);
        e2 = 2 * err;
        if (e2 <= dy) { y0++; y1--; err += dy += A; }
        if (e2 >= dx || 2 * err > dy) { x0++; x1--; err += dx += B1; }
      } while (x0 <= x1);
      while (y0 - y1 <= b) {
        add(x0 - 1, y0); add(x1 + 1, y0++); add(x0 - 1, y1); add(x1 + 1, y1--);
      }
      var pts = [], key = {}, i, y;
      if (filled) {
        for (y = by0; y <= by1; y++) { var r = rows[y]; if (r) for (var x = r[0]; x <= r[1]; x++) pts.push(x, y); }
        return pts;
      }
      for (i = 0; i < seen.length; i += 2) {
        var k = seen[i] + ',' + seen[i + 1];
        if (!key[k]) { key[k] = 1; pts.push(seen[i], seen[i + 1]); }
      }
      return pts;
    }
    // Shift-constrained end points: a square box, or a line snapped to 45°.
    function constrainBox(x0, y0, x1, y1) {
      var dx = x1 - x0, dy = y1 - y0, m = Math.max(Math.abs(dx), Math.abs(dy));
      return [x0 + (dx < 0 ? -m : m), y0 + (dy < 0 ? -m : m)];
    }
    function constrainLine(x0, y0, x1, y1) {
      var dx = x1 - x0, dy = y1 - y0, ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax > 2 * ay) return [x1, y0];
      if (ay > 2 * ax) return [x0, y1];
      var m = Math.max(ax, ay);
      return [x0 + (dx < 0 ? -m : m), y0 + (dy < 0 ? -m : m)];
    }
    // Square brush of size 1–3 at (x, y): 2 covers x..x+1, 3 covers x-1..x+1.
    function brushPoints(x, y, size) {
      size = clamp(int(size, 1), 1, 3);
      var lo = -((size - 1) >> 1), hi = lo + size - 1, pts = [];
      for (var dy = lo; dy <= hi; dy++) for (var dx = lo; dx <= hi; dx++) pts.push(x + dx, y + dy);
      return pts;
    }
    // Add mirrored copies of a flat point list (mx: left↔right, my: top↔bottom).
    function mirrorPoints(pts, w, h, mx, my) {
      if (!mx && !my) return pts;
      var out = pts.slice(), n = pts.length, i;
      for (i = 0; i < n; i += 2) {
        var x = pts[i], y = pts[i + 1];
        if (mx) out.push(w - 1 - x, y);
        if (my) out.push(x, h - 1 - y);
        if (mx && my) out.push(w - 1 - x, h - 1 - y);
      }
      return out;
    }
    // Dither pattern cell test: 50 % checkerboard or 25 % sparse grid.
    function ditherOn(x, y, pattern) {
      if (pattern === 25) return (x & 1) === 0 && (y & 1) === 0;
      return ((x + y) & 1) === 0;
    }
    // Plot points into a cel. opts: { dither: { pattern, alt } (alt: a pixel
    // for the off cells, or null to leave them), clip: {x,y,w,h} }.
    // Returns how many pixels changed.
    function plot(cel, w, h, pts, value, opts) {
      var n = 0, clip = opts && opts.clip, d = opts && opts.dither;
      for (var i = 0; i < pts.length; i += 2) {
        var x = pts[i], y = pts[i + 1];
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (clip && (x < clip.x || y < clip.y || x >= clip.x + clip.w || y >= clip.y + clip.h)) continue;
        var v = value;
        if (d) {
          if (!ditherOn(x, y, d.pattern)) { if (d.alt == null) continue; v = d.alt; }
        }
        var k = y * w + x;
        if (cel[k] !== v) { cel[k] = v; n++; }
      }
      return n;
    }

    // Scanline flood fill (4-connected), or a global replace of the color.
    function floodFill(cel, w, h, x, y, value, contiguous, clip) {
      var bx0 = 0, by0 = 0, bx1 = w - 1, by1 = h - 1;
      if (clip) { bx0 = Math.max(0, clip.x); by0 = Math.max(0, clip.y); bx1 = Math.min(w - 1, clip.x + clip.w - 1); by1 = Math.min(h - 1, clip.y + clip.h - 1); }
      if (x < bx0 || y < by0 || x > bx1 || y > by1) return 0;
      var target = cel[y * w + x];
      if (target === value) return 0;
      var n = 0, i, k;
      if (contiguous === false) {
        for (var yy = by0; yy <= by1; yy++) for (var xx = bx0; xx <= bx1; xx++) { k = yy * w + xx; if (cel[k] === target) { cel[k] = value; n++; } }
        return n;
      }
      var stack = [x, y];
      while (stack.length) {
        var py = stack.pop(), pxx = stack.pop(), row = py * w;
        if (cel[row + pxx] !== target) continue;
        var lx = pxx, rx = pxx;
        while (lx > bx0 && cel[row + lx - 1] === target) lx--;
        while (rx < bx1 && cel[row + rx + 1] === target) rx++;
        for (i = lx; i <= rx; i++) cel[row + i] = value;
        n += rx - lx + 1;
        for (var s = -1; s <= 1; s += 2) {
          var ny = py + s;
          if (ny < by0 || ny > by1) continue;
          var nrow = ny * w, inSpan = false;
          for (i = lx; i <= rx; i++) {
            if (cel[nrow + i] === target) { if (!inSpan) { stack.push(i, ny); inSpan = true; } }
            else inSpan = false;
          }
        }
      }
      return n;
    }

    // ---- regions / selection ----------------------------------------------
    function normRect(r, w, h) {
      if (!r) return null;
      var x0 = Math.max(0, Math.min(r.x, r.x + r.w)), y0 = Math.max(0, Math.min(r.y, r.y + r.h));
      var x1 = Math.min(w, Math.max(r.x, r.x + r.w)), y1 = Math.min(h, Math.max(r.y, r.y + r.h));
      if (x1 <= x0 || y1 <= y0) return null;
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    function rectFromPoints(ax, ay, bx, by) {
      return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax) + 1, h: Math.abs(by - ay) + 1 };
    }
    function extract(cel, w, h, r) {
      var out = new Uint32Array(r.w * r.h);
      for (var y = 0; y < r.h; y++) {
        var sy = r.y + y;
        if (sy < 0 || sy >= h) continue;
        for (var x = 0; x < r.w; x++) {
          var sx = r.x + x;
          if (sx >= 0 && sx < w) out[y * r.w + x] = cel[sy * w + sx];
        }
      }
      return { w: r.w, h: r.h, data: out };
    }
    function clearRect(cel, w, h, r) {
      var n = 0;
      for (var y = Math.max(0, r.y); y < Math.min(h, r.y + r.h); y++)
        for (var x = Math.max(0, r.x); x < Math.min(w, r.x + r.w); x++) { var k = y * w + x; if (cel[k]) { cel[k] = 0; n++; } }
      return n;
    }
    // Paint a buffer's opaque pixels at (ox, oy); off-canvas parts are dropped.
    function stamp(cel, w, h, buf, ox, oy) {
      var n = 0;
      for (var y = 0; y < buf.h; y++) {
        var ty = oy + y;
        if (ty < 0 || ty >= h) continue;
        for (var x = 0; x < buf.w; x++) {
          var tx = ox + x, v = buf.data[y * buf.w + x];
          if (tx < 0 || tx >= w || v === 0) continue;
          var k = ty * w + tx;
          if (cel[k] !== v) { cel[k] = v; n++; }
        }
      }
      return n;
    }
    // Lift a region out of a cel (cut) → the floating buffer.
    function lift(cel, w, h, r) {
      var b = extract(cel, w, h, r);
      clearRect(cel, w, h, r);
      return b;
    }

    // ---- transforms (return new arrays) ------------------------------------
    function flipCel(cel, w, h, axis) {
      var out = new Uint32Array(cel.length);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var tx = axis === 'h' ? w - 1 - x : x, ty = axis === 'v' ? h - 1 - y : y;
        out[ty * w + tx] = cel[y * w + x];
      }
      return out;
    }
    // Rotate by 90° (dir 1 = clockwise, -1 = counter-clockwise) or 180° (dir 2).
    // Returns { data, w, h } with swapped size for quarter turns.
    function rotateCel(cel, w, h, dir) {
      var out, x, y;
      if (dir === 2 || dir === -2) {
        out = new Uint32Array(cel.length);
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) out[(h - 1 - y) * w + (w - 1 - x)] = cel[y * w + x];
        return { data: out, w: w, h: h };
      }
      out = new Uint32Array(cel.length);
      var nw = h, nh = w;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var tx = dir === 1 ? h - 1 - y : y, ty = dir === 1 ? x : w - 1 - x;
        out[ty * nw + tx] = cel[y * w + x];
      }
      return { data: out, w: nw, h: nh };
    }
    function shiftCel(cel, w, h, dx, dy) {
      var out = new Uint32Array(cel.length);
      dx = ((dx % w) + w) % w; dy = ((dy % h) + h) % h;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) out[((y + dy) % h) * w + ((x + dx) % w)] = cel[y * w + x];
      return out;
    }
    // Place a w×h cel into an nw×nh one; anchor ax, ay ∈ {0, .5, 1} (left/center/right).
    function resizeCel(cel, w, h, nw, nh, ax, ay) {
      var out = new Uint32Array(nw * nh);
      var ox = Math.round((nw - w) * (ax == null ? 0.5 : ax)), oy = Math.round((nh - h) * (ay == null ? 0.5 : ay));
      for (var y = 0; y < h; y++) {
        var ty = y + oy;
        if (ty < 0 || ty >= nh) continue;
        for (var x = 0; x < w; x++) { var tx = x + ox; if (tx >= 0 && tx < nw) out[ty * nw + tx] = cel[y * w + x]; }
      }
      return out;
    }
    // A quarter turn of one layer inside the same canvas: rotate about the
    // center; what falls outside is dropped.
    function rotateInPlace(cel, w, h, dir) {
      var r = rotateCel(cel, w, h, dir);
      if (r.w === w && r.h === h) return r.data;
      return resizeCel(r.data, r.w, r.h, w, h, 0.5, 0.5);
    }

    // ---- layers & frames (structural: new arrays, never in-place) ----------
    function addLayer(p, at, name) {
      if (p.layers.length >= MAX_LAYERS) return -1;
      at = at == null ? p.layers.length : clamp(at, 0, p.layers.length);
      p.layers.splice(at, 0, newLayer(name || ('Layer ' + (p.layers.length + 1))));
      p.frames.forEach(function (f) { f.cels.splice(at, 0, newCel(p.w, p.h)); });
      return at;
    }
    function duplicateLayer(p, i) {
      if (p.layers.length >= MAX_LAYERS || !p.layers[i]) return -1;
      var src = p.layers[i], l = newLayer(src.name + ' copy');
      l.hidden = src.hidden;
      p.layers.splice(i + 1, 0, l);
      p.frames.forEach(function (f) { f.cels.splice(i + 1, 0, new Uint32Array(f.cels[i])); });
      return i + 1;
    }
    function removeLayer(p, i) {
      if (p.layers.length <= 1 || !p.layers[i]) return false;
      p.layers.splice(i, 1);
      p.frames.forEach(function (f) { f.cels.splice(i, 1); });
      return true;
    }
    function moveLayer(p, from, to) {
      if (!p.layers[from] || to < 0 || to >= p.layers.length || from === to) return false;
      p.layers.splice(to, 0, p.layers.splice(from, 1)[0]);
      p.frames.forEach(function (f) { f.cels.splice(to, 0, f.cels.splice(from, 1)[0]); });
      return true;
    }
    // Merge layer i into the one below it (i-1). Hidden top layers still merge
    // their pixels (the user asked for it); the result keeps the lower's name.
    function mergeDown(p, i) {
      if (i <= 0 || !p.layers[i]) return false;
      p.frames.forEach(function (f) {
        f.cels[i - 1] = over(f.cels[i - 1], f.cels[i]);
        f.cels.splice(i, 1);
      });
      p.layers.splice(i, 1);
      return true;
    }
    function addFrame(p, at) {
      if (p.frames.length >= MAX_FRAMES) return -1;
      at = at == null ? p.frames.length : clamp(at, 0, p.frames.length);
      p.frames.splice(at, 0, newFrame(p.w, p.h, p.layers.length));
      return at;
    }
    function duplicateFrame(p, i) {
      if (p.frames.length >= MAX_FRAMES || !p.frames[i]) return -1;
      var src = p.frames[i];
      p.frames.splice(i + 1, 0, { id: uid(), delay: src.delay, cels: src.cels.map(function (c) { return new Uint32Array(c); }) });
      return i + 1;
    }
    function removeFrame(p, i) {
      if (p.frames.length <= 1 || !p.frames[i]) return false;
      p.frames.splice(i, 1);
      return true;
    }
    function moveFrame(p, from, to) {
      if (!p.frames[from] || to < 0 || to >= p.frames.length || from === to) return false;
      p.frames.splice(to, 0, p.frames.splice(from, 1)[0]);
      return true;
    }
    function setDelay(p, i, ms) {
      if (!p.frames[i]) return;
      ms = int(ms, 0);
      p.frames[i].delay = ms <= 0 ? 0 : clamp(ms, MIN_DELAY, MAX_DELAY);
    }
    // Whole-sprite transforms (every layer of every frame).
    function transformAll(p, fn) { p.frames.forEach(function (f) { f.cels = f.cels.map(function (c) { return fn(c); }); }); }
    function flipAll(p, axis) { transformAll(p, function (c) { return flipCel(c, p.w, p.h, axis); }); }
    function shiftAll(p, dx, dy) { transformAll(p, function (c) { return shiftCel(c, p.w, p.h, dx, dy); }); }
    function rotateAll(p, dir) {
      var w = p.w, h = p.h, nw = w, nh = h;
      transformAll(p, function (c) { var r = rotateCel(c, w, h, dir); nw = r.w; nh = r.h; return r.data; });
      p.w = nw; p.h = nh;
    }
    function resizeAll(p, nw, nh, ax, ay) {
      nw = clampSize(nw); nh = clampSize(nh);
      var w = p.w, h = p.h;
      transformAll(p, function (c) { return resizeCel(c, w, h, nw, nh, ax, ay); });
      p.w = nw; p.h = nh;
    }

    // ---- history -----------------------------------------------------------
    // Two kinds of step: 'cels' restores pixel contents in place (by frame and
    // layer id); 'doc' swaps the structure (size, layers, frames — the cel
    // arrays are shared by reference, so structural operations must create new
    // arrays rather than edit old ones in place).
    function snapDoc(p) {
      return {
        w: p.w, h: p.h,
        layers: p.layers.map(function (l) { return { id: l.id, name: l.name, hidden: l.hidden }; }),
        frames: p.frames.map(function (f) { return { id: f.id, delay: f.delay, cels: f.cels.slice() }; })
      };
    }
    function restoreDoc(p, s) {
      p.w = s.w; p.h = s.h;
      p.layers = s.layers.map(function (l) { return { id: l.id, name: l.name, hidden: l.hidden }; });
      p.frames = s.frames.map(function (f) { return { id: f.id, delay: f.delay, cels: f.cels.slice() }; });
    }
    function History(limit) { this.u = []; this.r = []; this.limit = limit || 100; }
    History.prototype.push = function (e) {
      if (!e) return;
      this.u.push(e);
      if (this.u.length > this.limit) this.u.shift();
      this.r.length = 0;
    };
    History.prototype.canUndo = function () { return this.u.length > 0; };
    History.prototype.canRedo = function () { return this.r.length > 0; };
    History.prototype.clear = function () { this.u.length = 0; this.r.length = 0; };
    function celStep(p, fi, li, before, label) {
      var f = p.frames[fi];
      return { t: 'cels', label: label || '', items: [{ fid: f.id, lid: p.layers[li].id, before: before, after: new Uint32Array(f.cels[li]) }] };
    }
    function docStep(before, p, label, extra) {
      var s = { t: 'doc', label: label || '', before: before, after: snapDoc(p) };
      if (extra) for (var k in extra) s[k] = extra[k];
      return s;
    }
    function applyStep(p, e, dir) {
      if (e.t === 'doc') { restoreDoc(p, dir < 0 ? e.before : e.after); return { fid: null }; }
      var fid = null;
      e.items.forEach(function (it) {
        var fi = frameIndex(p, it.fid), li = layerIndex(p, it.lid);
        if (fi < 0 || li < 0) return;
        var c = p.frames[fi].cels[li], src = dir < 0 ? it.before : it.after;
        if (c.length === src.length) c.set(src);
        fid = it.fid;
      });
      return { fid: fid };
    }
    function undo(p, hist) {
      var e = hist.u.pop();
      if (!e) return null;
      var r = applyStep(p, e, -1);
      hist.r.push(e);
      r.step = e;
      return r;
    }
    function redo(p, hist) {
      var e = hist.r.pop();
      if (!e) return null;
      var r = applyStep(p, e, 1);
      hist.u.push(e);
      r.step = e;
      return r;
    }

    // ---- color math ------------------------------------------------------
    function dist(r1, g1, b1, r2, g2, b2) {
      var rm = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
      return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    }
    function nearest(palette, r, g, b) {
      var best = 0, bd = Infinity;
      for (var i = 0; i < palette.length; i++) {
        var c = palette[i], d = dist(r, g, b, (c >> 16) & 255, (c >> 8) & 255, c & 255);
        if (d < bd) { bd = d; best = i; if (d === 0) break; }
      }
      return best;
    }
    // Median cut: up to n representative colors of the opaque pixels of an
    // RGBA byte array (alpha ≥ 128). With n or fewer distinct colors they come
    // back exactly. Sorted dark to light.
    function extractPalette(rgba, n, alphaMin) {
      n = clamp(int(n, 16), 1, 256);
      var am = alphaMin == null ? 128 : alphaMin, counts = new Map(), i;
      for (i = 0; i < rgba.length; i += 4) {
        if (rgba[i + 3] < am) continue;
        var c = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
        counts.set(c, (counts.get(c) || 0) + 1);
      }
      var cols = [];
      counts.forEach(function (cnt, c) { cols.push({ c: c, r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255, n: cnt }); });
      var out;
      if (cols.length <= n) out = cols.map(function (o) { return o.c; });
      else {
        var boxes = [cols];
        while (boxes.length < n) {
          var bi = -1, bestScore = -1, ch = 'r';
          for (var k = 0; k < boxes.length; k++) {
            var bx = boxes[k];
            if (bx.length < 2) continue;
            var rr = range(bx, 'r'), gr = range(bx, 'g'), br = range(bx, 'b');
            var m = Math.max(rr, gr, br);
            if (m === 0) continue;
            var pop = 0; for (var q = 0; q < bx.length; q++) pop += bx[q].n;
            var score = m * Math.sqrt(pop);
            if (score > bestScore) { bestScore = score; bi = k; ch = m === gr ? 'g' : m === rr ? 'r' : 'b'; }
          }
          if (bi < 0) break;
          var box = boxes[bi].slice().sort(byCh(ch)), total = 0, half, acc = 0, cut = 1;
          for (i = 0; i < box.length; i++) total += box[i].n;
          half = total / 2;
          for (i = 0; i < box.length - 1; i++) { acc += box[i].n; if (acc >= half) { cut = i + 1; break; } cut = i + 1; }
          boxes.splice(bi, 1, box.slice(0, cut), box.slice(cut));
        }
        out = boxes.map(function (bx) {
          var t = 0, r = 0, g = 0, b = 0;
          bx.forEach(function (o) { t += o.n; r += o.r * o.n; g += o.g * o.n; b += o.b * o.n; });
          return (Math.round(r / t) << 16) | (Math.round(g / t) << 8) | Math.round(b / t);
        });
      }
      return sortByLuma(dedupe(out));
    }
    function range(bx, ch) { var lo = 255, hi = 0; for (var i = 0; i < bx.length; i++) { var v = bx[i][ch]; if (v < lo) lo = v; if (v > hi) hi = v; } return hi - lo; }
    function byCh(ch) { return function (a, b) { return a[ch] - b[ch]; }; }
    function dedupe(list) { var s = {}, out = []; list.forEach(function (c) { if (!s[c]) { s[c] = 1; out.push(c); } }); return out; }
    function sortByLuma(list) { return list.slice().sort(function (a, b) { return luma(a) - luma(b) || a - b; }); }

    // Area-averaged resample of a source region (rx, ry, rw, rh — may be
    // fractional) of an RGBA image into dw×dh RGBA bytes (premultiplied
    // averaging, so transparent pixels don't darken edges).
    function resample(src, sw, sh, rx, ry, rw, rh, dw, dh) {
      var tmp = new Float64Array(dw * sh * 4), out = new Uint8ClampedArray(dw * dh * 4);
      var sx = rw / dw, sy = rh / dh, x, y, k;
      var y0 = Math.max(0, Math.floor(ry)), y1 = Math.min(sh, Math.ceil(ry + rh));
      for (y = y0; y < y1; y++) {
        for (x = 0; x < dw; x++) {
          var a0 = rx + x * sx, a1 = a0 + sx, r = 0, g = 0, b = 0, a = 0, wsum = 0;
          for (k = Math.max(0, Math.floor(a0)); k < Math.min(sw, Math.ceil(a1)); k++) {
            var wgt = Math.min(a1, k + 1) - Math.max(a0, k);
            if (wgt <= 0) continue;
            var si = (y * sw + k) * 4, al = src[si + 3] / 255;
            r += src[si] * al * wgt; g += src[si + 1] * al * wgt; b += src[si + 2] * al * wgt; a += al * wgt; wsum += wgt;
          }
          var ti = (y * dw + x) * 4;
          if (wsum > 0) { tmp[ti] = r / wsum; tmp[ti + 1] = g / wsum; tmp[ti + 2] = b / wsum; tmp[ti + 3] = a / wsum; }
        }
      }
      for (y = 0; y < dh; y++) {
        var b0 = ry + y * sy, b1 = b0 + sy;
        for (x = 0; x < dw; x++) {
          var R = 0, G = 0, B = 0, A = 0, ws = 0;
          for (k = Math.max(0, Math.floor(b0)); k < Math.min(sh, Math.ceil(b1)); k++) {
            var w2 = Math.min(b1, k + 1) - Math.max(b0, k);
            if (w2 <= 0) continue;
            var t = (k * dw + x) * 4;
            R += tmp[t] * w2; G += tmp[t + 1] * w2; B += tmp[t + 2] * w2; A += tmp[t + 3] * w2; ws += w2;
          }
          var oi = (y * dw + x) * 4;
          if (ws > 0 && A > 0) {
            A /= ws;
            out[oi] = Math.round(R / ws / A); out[oi + 1] = Math.round(G / ws / A); out[oi + 2] = Math.round(B / ws / A);
            out[oi + 3] = Math.round(A * 255);
          }
        }
      }
      return out;
    }
    var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    // RGBA bytes → a cel of palette colors. dither: 'none' | 'ordered' |
    // 'diffusion'; alpha below 128 becomes transparent. An empty palette keeps
    // the image's own colors (exact).
    function quantize(rgba, w, h, palette, dither, strength) {
      var out = new Uint32Array(w * h), n = w * h, i, x, y;
      if (!palette || !palette.length) {
        for (i = 0; i < n; i++) if (rgba[i * 4 + 3] >= 128) out[i] = px((rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2]);
        return out;
      }
      var cache = new Map(), spread = strength == null ? 48 : strength;
      function look(r, g, b) {
        r = r < 0 ? 0 : r > 255 ? 255 : Math.round(r); g = g < 0 ? 0 : g > 255 ? 255 : Math.round(g); b = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
        var key = (r << 16) | (g << 8) | b, v = cache.get(key);
        if (v === undefined) { v = nearest(palette, r, g, b); cache.set(key, v); }
        return v;
      }
      if (dither === 'diffusion') {
        var buf = new Float32Array(n * 3);
        for (i = 0; i < n; i++) { buf[i * 3] = rgba[i * 4]; buf[i * 3 + 1] = rgba[i * 4 + 1]; buf[i * 3 + 2] = rgba[i * 4 + 2]; }
        for (y = 0; y < h; y++) {
          var ltr = (y & 1) === 0;
          for (var s = 0; s < w; s++) {
            x = ltr ? s : w - 1 - s;
            i = y * w + x;
            if (rgba[i * 4 + 3] < 128) continue;
            var r = buf[i * 3], g = buf[i * 3 + 1], b = buf[i * 3 + 2];
            var c = palette[look(r, g, b)];
            out[i] = px(c);
            var er = r - ((c >> 16) & 255), eg = g - ((c >> 8) & 255), eb = b - (c & 255), dx = ltr ? 1 : -1;
            spreadErr(buf, rgba, w, h, x + dx, y, er, eg, eb, 7 / 16);
            spreadErr(buf, rgba, w, h, x - dx, y + 1, er, eg, eb, 3 / 16);
            spreadErr(buf, rgba, w, h, x, y + 1, er, eg, eb, 5 / 16);
            spreadErr(buf, rgba, w, h, x + dx, y + 1, er, eg, eb, 1 / 16);
          }
        }
        return out;
      }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        i = y * w + x;
        if (rgba[i * 4 + 3] < 128) continue;
        var off = dither === 'ordered' ? (BAYER4[(y & 3) * 4 + (x & 3)] / 16 - 0.46875) * spread : 0;
        out[i] = px(palette[look(rgba[i * 4] + off, rgba[i * 4 + 1] + off, rgba[i * 4 + 2] + off)]);
      }
      return out;
    }
    function spreadErr(buf, rgba, w, h, x, y, er, eg, eb, f) {
      if (x < 0 || x >= w || y >= h) return;
      var i = y * w + x;
      if (rgba[i * 4 + 3] < 128) return;
      buf[i * 3] += er * f; buf[i * 3 + 1] += eg * f; buf[i * 3 + 2] += eb * f;
    }
    // Pixelate an image to a W×H cel. opts: { fit: 'fit' | 'fill' | 'stretch',
    // palette: [rgb] ([] = keep colors), dither }.
    function importImage(rgba, sw, sh, W, H, opts) {
      opts = opts || {};
      var fit = opts.fit || 'fit', rx = 0, ry = 0, rw = sw, rh = sh, dw = W, dh = H, ox = 0, oy = 0, s;
      if (fit === 'fit') {
        s = Math.min(W / sw, H / sh);
        dw = clamp(Math.round(sw * s), 1, W); dh = clamp(Math.round(sh * s), 1, H);
        ox = Math.floor((W - dw) / 2); oy = Math.floor((H - dh) / 2);
      } else if (fit === 'fill') {
        s = Math.max(W / sw, H / sh);
        rw = W / s; rh = H / s; rx = (sw - rw) / 2; ry = (sh - rh) / 2;
      }
      var small = resample(rgba, sw, sh, rx, ry, rw, rh, dw, dh);
      var q = quantize(small, dw, dh, opts.palette || [], opts.dither || 'none');
      if (dw === W && dh === H) return q;
      var out = new Uint32Array(W * H);
      for (var y = 0; y < dh; y++) for (var x = 0; x < dw; x++) out[(y + oy) * W + x + ox] = q[y * dw + x];
      return out;
    }
    // Opaque colors used anywhere in the project (or one frame).
    function usedColors(p) {
      var s = new Set();
      p.frames.forEach(function (f) { f.cels.forEach(function (c) { for (var i = 0; i < c.length; i++) if (c[i]) s.add(c[i] & 0xffffff); }); });
      return Array.from(s);
    }

    // ---- export preparation --------------------------------------------------
    function scaleCel(cel, w, h, s) {
      if (s === 1) return new Uint32Array(cel);
      var W = w * s, out = new Uint32Array(W * h * s);
      for (var y = 0; y < h; y++) {
        var row = new Uint32Array(W);
        for (var x = 0; x < w; x++) row.fill(cel[y * w + x], x * s, x * s + s);
        for (var k = 0; k < s; k++) out.set(row, (y * s + k) * W);
      }
      return out;
    }
    // Largest whole scale ≤ want so a w×h image stays within maxSide/maxArea.
    function maxScale(w, h, want, maxSide, maxArea) {
      var s = clamp(int(want, 1), 1, 64);
      while (s > 1 && (w * s > maxSide || h * s > maxSide || (maxArea && w * s * h * s > maxArea))) s--;
      return s;
    }
    // Indexed frames for the GIF encoder: a color table (index 0 reserved for
    // transparency when any frame has it), one index array per frame (scaled).
    // More than 255/256 colors are reduced by median cut first.
    function gifFrames(p, opts) {
      opts = opts || {};
      var s = opts.scale || 1, list = opts.frames || p.frames.map(function (_, i) { return i; });
      var comps = list.map(function (fi) { return composite(p, fi); });
      var set = new Map(), hasT = false;
      comps.forEach(function (c) { for (var i = 0; i < c.length; i++) { if (c[i] === 0) hasT = true; else set.set(c[i] & 0xffffff, 1); } });
      var colors = Array.from(set.keys()), cap = hasT ? 255 : 256, mapFn = null;
      if (colors.length > cap) {
        var all = new Uint8Array(comps.length * p.w * p.h * 4), o = 0;
        comps.forEach(function (c) { for (var i = 0; i < c.length; i++, o += 4) { if (c[i]) { all[o] = (c[i] >> 16) & 255; all[o + 1] = (c[i] >> 8) & 255; all[o + 2] = c[i] & 255; all[o + 3] = 255; } } });
        colors = extractPalette(all, cap);
        var cache = new Map();
        mapFn = function (rgb) { var v = cache.get(rgb); if (v === undefined) { v = nearest(colors, (rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255); cache.set(rgb, v); } return v; };
      }
      if (!colors.length) colors = [0];
      var table = hasT ? [0].concat(colors) : colors.slice(), base = hasT ? 1 : 0, idx = new Map();
      colors.forEach(function (c, i) { idx.set(c, i + base); });
      var frames = comps.map(function (c, k) {
        var ind = new Uint8Array(c.length);
        for (var i = 0; i < c.length; i++) {
          if (c[i] === 0) ind[i] = 0;
          else ind[i] = mapFn ? mapFn(c[i] & 0xffffff) + base : idx.get(c[i] & 0xffffff);
        }
        var scaled = s > 1 ? scaleIdx(ind, p.w, p.h, s) : ind;
        return { indices: scaled, delay: frameDelay(p, list[k]) };
      });
      return { width: p.w * s, height: p.h * s, palette: table, transparentIndex: hasT ? 0 : -1, frames: frames, loop: 0 };
    }
    function scaleIdx(ind, w, h, s) {
      var W = w * s, out = new Uint8Array(W * h * s);
      for (var y = 0; y < h; y++) {
        var row = new Uint8Array(W);
        for (var x = 0; x < w; x++) row.fill(ind[y * w + x], x * s, x * s + s);
        for (var k = 0; k < s; k++) out.set(row, (y * s + k) * W);
      }
      return out;
    }
    // Sprite sheet layout: 'strip' (one row) or 'grid' (cols ≈ √n).
    function sheetLayout(n, fw, fh, mode, cols) {
      var c = mode === 'grid' ? clamp(int(cols, 0) || Math.ceil(Math.sqrt(n)), 1, n) : n;
      var rows = Math.ceil(n / c), rects = [];
      for (var i = 0; i < n; i++) rects.push({ x: (i % c) * fw, y: Math.floor(i / c) * fh, w: fw, h: fh });
      return { width: c * fw, height: rows * fh, cols: c, rows: rows, rects: rects };
    }
    function sheetJSON(p, layout, scale, file) {
      return {
        frames: layout.rects.map(function (r, i) {
          return { index: i, name: p.name + ' ' + i, frame: { x: r.x, y: r.y, w: r.w, h: r.h }, duration: frameDelay(p, i) };
        }),
        meta: {
          app: 'Pixel Studio', image: file || 'sheet.png', size: { w: layout.width, h: layout.height },
          frameSize: { w: p.w * scale, h: p.h * scale }, scale: scale, fps: p.fps,
          layout: layout.rows === 1 ? 'strip' : 'grid', columns: layout.cols, rows: layout.rows
        }
      };
    }

    // ---- serialization -------------------------------------------------------
    var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    function b64enc(bytes) {
      var out = '', i;
      for (i = 0; i + 2 < bytes.length; i += 3) {
        var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
        out += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
      }
      if (i < bytes.length) {
        var m = bytes[i] << 16 | ((i + 1 < bytes.length ? bytes[i + 1] : 0) << 8);
        out += B64[m >> 18] + B64[(m >> 12) & 63] + (i + 1 < bytes.length ? B64[(m >> 6) & 63] : '=') + '=';
      }
      return out;
    }
    var B64R = null;
    function b64dec(s) {
      if (!B64R) { B64R = {}; for (var j = 0; j < 64; j++) B64R[B64[j]] = j; }
      s = String(s || '').replace(/[^A-Za-z0-9+/]/g, '');
      var out = [], buf = 0, bits = 0;
      for (var i = 0; i < s.length; i++) {
        buf = (buf << 6) | B64R[s[i]]; bits += 6;
        if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
      }
      return out;
    }
    function pushVar(arr, v) { while (v >= 128) { arr.push((v & 127) | 128); v = Math.floor(v / 128); } arr.push(v); }
    // A cel as run-length (count, color index) varint pairs, base64. Index 0
    // is transparent; index k is colors[k - 1].
    function encodeCel(cel, idx) {
      var bytes = [], i = 0, n = cel.length;
      while (i < n) {
        var v = cel[i], j = i + 1;
        while (j < n && cel[j] === v) j++;
        pushVar(bytes, j - i);
        pushVar(bytes, v === 0 ? 0 : idx.get(v & 0xffffff));
        i = j;
      }
      return b64enc(bytes);
    }
    function decodeCel(s, n, colors) {
      var bytes = b64dec(s), out = new Uint32Array(n), pos = 0, i = 0;
      function readVar() { var v = 0, mul = 1, b; do { b = bytes[i++]; if (b === undefined) return -1; v += (b & 127) * mul; mul *= 128; } while (b & 128); return v; }
      while (i < bytes.length && pos < n) {
        var run = readVar(), ci = readVar();
        if (run < 0 || ci < 0) break;
        var v = ci === 0 || ci > colors.length ? 0 : px(colors[ci - 1]);
        var end = Math.min(n, pos + run);
        if (v) out.fill(v, pos, end);
        pos = end;
      }
      return out;
    }
    function serialize(p) {
      var colors = usedColors(p), idx = new Map();
      colors.forEach(function (c, i) { idx.set(c, i + 1); });
      return {
        v: 1, id: p.id, name: p.name, w: p.w, h: p.h, fps: p.fps, created: p.created, modified: p.modified,
        palette: p.palette.map(hex),
        layers: p.layers.map(function (l) { return { id: l.id, name: l.name, hidden: !!l.hidden }; }),
        colors: colors.map(hex),
        frames: p.frames.map(function (f) { return { id: f.id, delay: f.delay || 0, cels: f.cels.map(function (c) { return encodeCel(c, idx); }) }; })
      };
    }
    function deserialize(o) {
      if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { return null; } }
      if (!o || typeof o !== 'object' || !Array.isArray(o.frames) || !o.frames.length) return null;
      var w = clampSize(o.w), h = clampSize(o.h), n = w * h;
      var colors = (Array.isArray(o.colors) ? o.colors : []).map(function (c) { var v = parseHex(c); return v < 0 ? 0 : v; });
      var layers = (Array.isArray(o.layers) && o.layers.length ? o.layers : [{}]).slice(0, MAX_LAYERS).map(function (l, i) {
        return { id: typeof l.id === 'string' && l.id ? l.id.slice(0, 24) : uid(), name: cleanName(l.name, 'Layer ' + (i + 1)), hidden: !!l.hidden };
      });
      var frames = o.frames.slice(0, MAX_FRAMES).map(function (f) {
        f = f || {};
        var cels = [];
        for (var i = 0; i < layers.length; i++) cels.push(f.cels && typeof f.cels[i] === 'string' ? decodeCel(f.cels[i], n, colors) : newCel(w, h));
        var d = int(f.delay, 0);
        return { id: typeof f.id === 'string' && f.id ? f.id.slice(0, 24) : uid(), delay: d > 0 ? clamp(d, MIN_DELAY, MAX_DELAY) : 0, cels: cels };
      });
      var now = Date.now();
      return {
        id: typeof o.id === 'string' && o.id ? o.id.slice(0, 24) : uid(), name: cleanName(o.name, 'Untitled'), w: w, h: h,
        fps: clamp(int(o.fps, 8), MIN_FPS, MAX_FPS), palette: paletteInts(o.palette || []),
        layers: layers, frames: frames, created: +o.created || now, modified: +o.modified || now
      };
    }
    function cloneProject(p, id, name) {
      var c = deserialize(serialize(p));
      c.id = id || uid();
      if (name) c.name = cleanName(name);
      return c;
    }

    // ---- custom palettes (synced blob) ----------------------------------------
    // { v: 1, pals: [{ id, name, colors: ['#rrggbb'], u: secs }], gone: { id: secs } }
    var GONE_KEEP = 400 * 86400;
    function normPalettes(o, nowS) {
      var out = { v: 1, pals: [], gone: {} }, seen = {};
      if (!o || typeof o !== 'object') return out;
      if (o.gone && typeof o.gone === 'object') {
        for (var k in o.gone) {
          var t = +o.gone[k];
          if (/^[A-Za-z0-9_-]{1,24}$/.test(k) && t > 0 && (!nowS || nowS - t < GONE_KEEP)) out.gone[k] = t;
        }
      }
      (Array.isArray(o.pals) ? o.pals : []).forEach(function (p) {
        if (!p || typeof p.id !== 'string' || !/^[A-Za-z0-9_-]{1,24}$/.test(p.id) || seen[p.id]) return;
        var cols = paletteInts(p.colors).map(hex);
        if (!cols.length) return;
        seen[p.id] = 1;
        out.pals.push({ id: p.id, name: cleanName(p.name, 'Palette'), colors: cols, u: +p.u || 0 });
      });
      out.pals = out.pals.filter(function (p) { return !(out.gone[p.id] >= p.u); });
      return out;
    }
    function mergePalettes(a, b) {
      a = normPalettes(a); b = normPalettes(b);
      var gone = {}, k, byId = {}, order = [];
      [a.gone, b.gone].forEach(function (g) { for (k in g) gone[k] = Math.max(gone[k] || 0, g[k]); });
      a.pals.concat(b.pals).forEach(function (p) {
        if (!byId[p.id]) { byId[p.id] = p; order.push(p.id); }
        else if (p.u > byId[p.id].u) byId[p.id] = p;
      });
      return { v: 1, pals: order.map(function (id) { return byId[id]; }).filter(function (p) { return !(gone[p.id] >= p.u); }), gone: gone };
    }
    function samePalettes(a, b) { return JSON.stringify(normPalettes(a)) === JSON.stringify(normPalettes(b)); }

    return {
      MIN_SIZE: MIN_SIZE, MAX_SIZE: MAX_SIZE, MAX_LAYERS: MAX_LAYERS, MAX_FRAMES: MAX_FRAMES, MIN_DELAY: MIN_DELAY, MAX_DELAY: MAX_DELAY,
      MIN_FPS: MIN_FPS, MAX_FPS: MAX_FPS, OP: OP, PALETTES: PALETTES, SIZE_PRESETS: SIZE_PRESETS,
      clamp: clamp, uid: uid, px: px, rgbOf: rgbOf, isOpaque: isOpaque, hex: hex, parseHex: parseHex, clampSize: clampSize, cleanName: cleanName, luma: luma,
      paletteById: paletteById, paletteInts: paletteInts, newProject: newProject, newLayer: newLayer, newFrame: newFrame, newCel: newCel,
      frameDelay: frameDelay, totalDuration: totalDuration, layerIndex: layerIndex, frameIndex: frameIndex,
      composite: composite, over: over,
      linePoints: linePoints, rectPoints: rectPoints, ellipsePoints: ellipsePoints, constrainBox: constrainBox, constrainLine: constrainLine,
      brushPoints: brushPoints, mirrorPoints: mirrorPoints, ditherOn: ditherOn, plot: plot, floodFill: floodFill,
      normRect: normRect, rectFromPoints: rectFromPoints, extract: extract, clearRect: clearRect, stamp: stamp, lift: lift,
      flipCel: flipCel, rotateCel: rotateCel, shiftCel: shiftCel, resizeCel: resizeCel, rotateInPlace: rotateInPlace,
      addLayer: addLayer, duplicateLayer: duplicateLayer, removeLayer: removeLayer, moveLayer: moveLayer, mergeDown: mergeDown,
      addFrame: addFrame, duplicateFrame: duplicateFrame, removeFrame: removeFrame, moveFrame: moveFrame, setDelay: setDelay,
      flipAll: flipAll, shiftAll: shiftAll, rotateAll: rotateAll, resizeAll: resizeAll,
      snapDoc: snapDoc, restoreDoc: restoreDoc, History: History, celStep: celStep, docStep: docStep, undo: undo, redo: redo,
      dist: dist, nearest: nearest, extractPalette: extractPalette, sortByLuma: sortByLuma, resample: resample, quantize: quantize,
      importImage: importImage, usedColors: usedColors,
      scaleCel: scaleCel, maxScale: maxScale, gifFrames: gifFrames, sheetLayout: sheetLayout, sheetJSON: sheetJSON,
      b64enc: b64enc, b64dec: b64dec, encodeCel: encodeCel, decodeCel: decodeCel, serialize: serialize, deserialize: deserialize, cloneProject: cloneProject,
      normPalettes: normPalettes, mergePalettes: mergePalettes, samePalettes: samePalettes
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('pixel.css');
  var BASE = (Cade.baseURL && Cade.baseURL()) || './txt/widgets/pixel/';
  var M = Model;
  var PANEL_ID = 'pixel-panel', TITLE = 'Pixel Studio';
  var IDX_KEY = 'pixel:index', PROJ_KEY = 'pixel:p:';
  var LAST_KEY = 'cade-pixel-last', UI_KEY = 'cade-pixel-ui', RECENT_KEY = 'cade-pixel-recent', PAL_SHADOW = 'cade-pixel-pals';
  var INSERT_SIDE = 512, PNG_SIDE = 4096, SHEET_SIDE = 16384, SHEET_AREA = 64e6, GIF_SIDE = 2048, GIF_AREA = 1100000;
  var SCALES = [1, 2, 4, 8, 16, 32];

  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 2200); } catch (e) {} }
  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function jparse(s, d) { try { var v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function dlg() { return window.CadeDialog || (Cade.dialog) || null; }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function slug(s) { return (String(s || 'sprite').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sprite').slice(0, 40); }
  function fmtBytes(n) { return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  function ago(ms) {
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    var d = new Date(ms);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  // ---- icons (outline, 24 box) -------------------------------------------------------------
  var IC = {
    pencil: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z"/><path d="M13.5 7l3.5 3.5"/>',
    eraser: '<path d="M8 20h12"/><path d="M4.4 14.6l8.9-8.9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19H8.8z"/><path d="M9 10l5 5"/>',
    fill: '<path d="M4.5 11.5L11 5l7 7-6.5 6.5a1.5 1.5 0 0 1-2.1 0l-4.9-4.9a1.5 1.5 0 0 1 0-2.1z"/><path d="M4.5 12h13.3"/><path d="M8 3.5l3 3"/><path d="M20 15.5s1.6 2 1.6 3.1a1.6 1.6 0 0 1-3.2 0c0-1.1 1.6-3.1 1.6-3.1z"/>',
    shape: '<rect x="3.5" y="10" width="9.5" height="9.5" rx="1"/><circle cx="16" cy="8" r="4.5"/>',
    line: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.2"/><circle cx="19" cy="5" r="1.2"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
    ellipse: '<ellipse cx="12" cy="12" rx="8" ry="6"/>',
    select: '<path d="M4 7V5a1 1 0 0 1 1-1h2M11 4h2M17 4h2a1 1 0 0 1 1 1v2M20 11v2M20 17v2a1 1 0 0 1-1 1h-2M13 20h-2M7 20H5a1 1 0 0 1-1-1v-2M4 13v-2"/>',
    picker: '<path d="M13.5 6.5l4 4"/><path d="M15 5l1.6-1.6a2 2 0 0 1 2.8 2.8L17.8 7.8"/><path d="M14.7 8.3L6.4 16.6 5 19l2.4-1.4 8.3-8.3"/>',
    dither: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M8 4v4H4M12 8v4H8V8M16 4v4h-4V4M20 12h-4V8M8 16v-4H4M16 16v-4h-4v4M12 20v-4H8v4M20 20v-4h-4"/>',
    pan: '<path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5.5"/><path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 11V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 6.5-6 6.5-2.6 0-4-1.2-5.4-3.4L3.8 14a1.5 1.5 0 0 1 2.5-1.6L8 15"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
    mirrorX: '<path d="M12 3v18" stroke-dasharray="2 2.5"/><path d="M8.5 7.5L4 12l4.5 4.5z"/><path d="M15.5 7.5L20 12l-4.5 4.5z"/>',
    mirrorY: '<path d="M3 12h18" stroke-dasharray="2 2.5"/><path d="M7.5 8.5L12 4l4.5 4.5z"/><path d="M7.5 15.5L12 20l4.5-4.5z"/>',
    zin: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.4-4.4M11 8v6M8 11h6"/>',
    zout: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.4-4.4M8 11h6"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    dup: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="1.5"/><path d="M15.5 8.5V5.5A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 19l1-12M9 7V4.5h6V7"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M4 4l16 16"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    merge: '<path d="M12 4v10M7 9.5l5 5 5-5M5 20h14"/>',
    onion: '<circle cx="9.5" cy="12" r="5.5"/><circle cx="14.5" cy="12" r="5.5" stroke-dasharray="2 2"/>',
    more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    gallery: '<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/>',
    swap: '<path d="M7 4L4 7l3 3M4 7h12M17 14l3 3-3 3M20 17H8"/>',
    layers: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5"/><path d="M3.5 16.5L12 21l8.5-4.5"/>',
    left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
    rotCW: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4v4h-4"/>',
    rotCCW: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4v4h4"/>',
    flipH: '<path d="M12 3v18" stroke-dasharray="2 2.5"/><path d="M9 7L4 17h5z"/><path d="M15 7l5 10h-5z"/>',
    flipV: '<path d="M3 12h18" stroke-dasharray="2 2.5"/><path d="M7 9L17 4v5z"/><path d="M7 15l10 5v-5z"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1 0 1.6-.7 1.6-1.5 0-1.1-.9-1.4-.9-2.4 0-.8.7-1.5 1.6-1.5h2.4a3.8 3.8 0 0 0 3.8-3.8c0-4.4-3.8-7.8-8.5-7.8z"/><circle cx="7.6" cy="11" r="1"/><circle cx="10.2" cy="7.4" r="1"/><circle cx="14.6" cy="7.6" r="1"/>',
    canvas: '<path d="M6.5 3v13.5a1 1 0 0 0 1 1H21"/><path d="M3 6.5h13.5a1 1 0 0 1 1 1V21"/>',
    imp: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 14.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4.5"/>',
    exp: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 14.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4.5"/>',
    keys: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><path d="M7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17.5 10.5h.01M8 14h8"/>',
    file: '<path d="M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20z"/><path d="M14 3.5V8h4"/>',
    note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8.5 9h7M8.5 12.5h4"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="1.5"/><path d="M15.5 8.5V5.5A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    cut: '<circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/><path d="M8.3 15.7L18 4M15.7 15.7L6 4"/>',
    paste: '<rect x="5" y="5" width="14" height="16" rx="1.5"/><path d="M9 5V3.5h6V5M9 11h6M9 15h4"/>',
    selAll: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 2.5"/><path d="M9 12l2 2 4-4"/>'
  };
  function ic(name, cls) {
    return '<svg class="pxs-i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[name] || '') + '</svg>';
  }
  function ib(act, icon, title, extra, attrs) {
    return '<button type="button" class="pxs-ib' + (extra ? ' ' + extra : '') + '" data-act="' + act + '" title="' + esc(title) + '" aria-label="' + esc(title.replace(/\s*\(.*\)$/, '')) + '"' + (attrs || '') + '>' + ic(icon) + '</button>';
  }

  var TOOLS = [
    { id: 'pencil', label: 'Pencil', key: 'B', icon: 'pencil' },
    { id: 'eraser', label: 'Eraser', key: 'E', icon: 'eraser' },
    { id: 'fill', label: 'Fill', key: 'G', icon: 'fill' },
    { id: 'shape', label: 'Shapes', key: 'U', icon: 'shape' },
    { id: 'select', label: 'Select', key: 'M', icon: 'select' },
    { id: 'picker', label: 'Eyedropper', key: 'I', icon: 'picker' },
    { id: 'dither', label: 'Dither brush', key: 'D', icon: 'dither' },
    { id: 'pan', label: 'Hand', key: 'H', icon: 'pan' }
  ];
  var SHAPES = [{ id: 'line', label: 'Line', key: 'L' }, { id: 'rect', label: 'Rectangle', key: 'U' }, { id: 'ellipse', label: 'Ellipse', key: 'O' }];
  var SHORTCUTS = [
    ['B', 'Pencil'], ['E', 'Eraser'], ['G', 'Fill (again: contiguous ↔ global)'], ['L / U / O', 'Line, rectangle, ellipse'], ['F', 'Shapes outline ↔ filled'],
    ['M', 'Select'], ['I', 'Eyedropper (Alt + click while drawing)'], ['D', 'Dither brush'], ['H or Space + drag', 'Pan'],
    ['1 2 3 or [ ]', 'Brush size'], ['X', 'Swap colors'], ['Right click', 'Draw with the second color'],
    ['Shift + H / Shift + V', 'Mirror left↔right / top↔bottom'], ['Shift + drag', 'Square, circle, 45° line'],
    ["' or #", 'Pixel grid'], ['+ / − / 0', 'Zoom in, out, fit'], ['Ctrl + Z / Ctrl + Shift + Z', 'Undo / redo'],
    ['Ctrl + C / X / V', 'Copy, cut, paste'], ['Ctrl + A / Ctrl + D', 'Select all / deselect'], ['Arrows (Shift: 8 px)', 'Nudge the selection'],
    ['Delete', 'Clear the selection'], ['Enter', 'Drop the selection'], [', / .', 'Previous / next frame'], ['P', 'Play / pause the preview'],
    ['K', 'Onion skin'], ['Esc', 'Drop selection, close a sheet, then the panel']
  ];

  // ---- state -----------------------------------------------------------------------------------------
  var DEF_UI = {
    tool: 'pencil', size: 1, fill: 'contig', shape: 'rect', filled: false, dither: 50, mx: false, my: false, grid: true,
    onion: false, onPrev: true, onNext: true, preview: true, pickAll: true, c1: M.px(0x141820), c2: 0,
    xKind: 'png', xScale: 8, xSheet: 'strip', iFit: 'fit', iDither: 'none', iColors: 'palette', iN: 16, iInto: 'layer'
  };
  var ui = null, recent = [], index = [], proj = null, hist = {}, clip = null;
  var palBlob = null, pals = { v: 1, pals: [], gone: {} };
  var P = null;   // the open panel's state

  function loadUI() {
    var o = jparse(sget(UI_KEY), {}) || {};
    ui = {};
    for (var k in DEF_UI) ui[k] = o[k] !== undefined && typeof o[k] === typeof DEF_UI[k] ? o[k] : DEF_UI[k];
    if (!TOOLS.some(function (t) { return t.id === ui.tool; })) ui.tool = 'pencil';
    ui.size = M.clamp(ui.size | 0, 1, 3);
    recent = (jparse(sget(RECENT_KEY), []) || []).filter(function (v) { return typeof v === 'number' && v > 0; }).slice(0, 12);
  }
  var uiT = 0;
  function saveUI() { clearTimeout(uiT); uiT = setTimeout(function () { sset(UI_KEY, JSON.stringify(ui)); }, 300); }
  function pushRecent(v) {
    if (!v) return;
    recent = [v].concat(recent.filter(function (x) { return x !== v; })).slice(0, 12);
    sset(RECENT_KEY, JSON.stringify(recent));
  }
  function getHist() { return hist[proj.id] || (hist[proj.id] = new M.History(120)); }

  // ---- custom palettes (synced) ---------------------------------------------------------------------
  function nowS() { return Math.floor(Date.now() / 1000); }
  function loadPals() {
    if (palBlob) return;
    try { palBlob = Cade.syncedBlob ? Cade.syncedBlob('pixel', { onChange: onRemotePals }) : null; } catch (e) { palBlob = null; }
    var cur = M.normPalettes(palBlob ? palBlob.get() : null, nowS());
    var shadow = jparse(sget(PAL_SHADOW), null);
    pals = shadow ? M.mergePalettes(shadow, cur) : cur;
    if (shadow && !M.samePalettes(pals, cur)) persistPals();
  }
  function persistPals() {
    try { if (palBlob) palBlob.set(pals); } catch (e) {}
    sset(PAL_SHADOW, JSON.stringify(pals));
  }
  function onRemotePals(data) {
    var remote = M.normPalettes(data, nowS());
    pals = M.mergePalettes(pals, remote);
    if (!M.samePalettes(pals, remote)) persistPals(); else sset(PAL_SHADOW, JSON.stringify(pals));
    if (P && P.sheet === 'palette') renderSheet();
  }

  // ---- projects in IndexedDB --------------------------------------------------------------------------
  function idb() { return Cade.idbStore; }
  function loadIndex() {
    return Promise.resolve().then(function () { return idb().get(IDX_KEY); })
      .then(function (v) { var a = typeof v === 'string' ? jparse(v, []) : v; index = Array.isArray(a) ? a.filter(function (e) { return e && typeof e.id === 'string'; }) : []; return index; })
      .catch(function () { index = []; return index; });
  }
  function saveIndex() { return Promise.resolve().then(function () { return idb().set(IDX_KEY, JSON.stringify(index)); }).catch(function () {}); }
  function readProject(id) {
    return Promise.resolve().then(function () { return idb().get(PROJ_KEY + id); })
      .then(function (v) { return v ? M.deserialize(v) : null; }).catch(function () { return null; });
  }
  function thumbURL(p) {
    try {
      var c = M.composite(p, 0), s = Math.max(1, Math.floor(96 / Math.max(p.w, p.h)));
      var a = document.createElement('canvas'); a.width = p.w; a.height = p.h;
      a.getContext('2d').putImageData(toImageData(c, p.w, p.h), 0, 0);
      var b = document.createElement('canvas'); b.width = p.w * s; b.height = p.h * s;
      var x = b.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(a, 0, 0, b.width, b.height);
      return b.toDataURL('image/png');
    } catch (e) { return ''; }
  }
  function indexEntry(p) {
    return { id: p.id, name: p.name, w: p.w, h: p.h, n: p.frames.length, m: p.modified, t: thumbURL(p) };
  }
  function writeProject(p) {
    var ser = M.serialize(p), entry = indexEntry(p);
    var i = -1; index.forEach(function (e, k) { if (e.id === p.id) i = k; });
    if (i >= 0) index[i] = entry; else index.unshift(entry);
    index.sort(function (a, b) { return (b.m || 0) - (a.m || 0); });
    return Promise.resolve().then(function () { return idb().set(PROJ_KEY + p.id, JSON.stringify(ser)); })
      .then(saveIndex).catch(function () { toast('Could not save the project on this device', 'error', 3000); });
  }
  // The project as it should be saved: a floating selection is stamped in.
  function projForSave() {
    if (!P || !P.float) return proj;
    var f = P.float, fi = M.frameIndex(proj, f.fid), li = M.layerIndex(proj, f.lid);
    if (fi < 0 || li < 0) return proj;
    var copy = { id: proj.id, name: proj.name, w: proj.w, h: proj.h, fps: proj.fps, palette: proj.palette, layers: proj.layers, created: proj.created, modified: proj.modified };
    copy.frames = proj.frames.map(function (fr, k) {
      if (k !== fi) return fr;
      var cels = fr.cels.slice(), c = new Uint32Array(cels[li]);
      M.stamp(c, proj.w, proj.h, f, f.x, f.y);
      cels[li] = c;
      return { id: fr.id, delay: fr.delay, cels: cels };
    });
    return copy;
  }
  var saveT = 0, saving = null;
  function scheduleSave(ms) {
    if (!proj) return;
    proj.modified = Date.now();
    clearTimeout(saveT);
    saveT = setTimeout(saveNow, ms == null ? 700 : ms);
  }
  function saveNow() {
    clearTimeout(saveT); saveT = 0;
    if (!proj) return Promise.resolve();
    var p = projForSave();
    saving = writeProject(p).then(function () { saving = null; if (P && P.sheet === 'gallery') renderSheet(); });
    return saving;
  }
  function flushSave() { if (saveT) return saveNow(); return saving || Promise.resolve(); }
  function setProject(p) {
    proj = p;
    sset(LAST_KEY, p.id);
    if (P) {
      P.f = 0; P.l = p.layers.length - 1;
      P.sel = null; P.float = null; P.stroke = null; P.ver++;
      P.fitPending = true;
      stopPlay();
      renderAll();
      fitView();
    }
  }
  function newDefaultProject() {
    var n = 1, names = {};
    index.forEach(function (e) { names[e.name] = 1; });
    while (names['Sprite ' + n]) n++;
    return M.newProject({ w: 32, h: 32, name: 'Sprite ' + n, paletteId: 'harbor16' });
  }
  function openProjectById(id) {
    if (proj && proj.id === id) { closeSheet(); return Promise.resolve(); }
    commitFloat();
    return flushSave().then(function () { return readProject(id); }).then(function (p) {
      if (!p) { toast('That project could not be opened', 'error'); return; }
      setProject(p);
      closeSheet();
    });
  }

  // ---- canvas helpers ----------------------------------------------------------------------------------
  var LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  function toImageData(cel, w, h, id) {
    id = id && id.width === w && id.height === h ? id : new ImageData(w, h);
    var d = id.data;
    if (LE) {
      var u = new Uint32Array(d.buffer);
      for (var i = 0; i < cel.length; i++) {
        var v = cel[i];
        u[i] = v ? (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255)) >>> 0 : 0;
      }
    } else {
      for (var k = 0, o = 0; k < cel.length; k++, o += 4) {
        var c = cel[k];
        if (c) { d[o] = (c >> 16) & 255; d[o + 1] = (c >> 8) & 255; d[o + 2] = c & 255; d[o + 3] = 255; } else d[o + 3] = 0;
      }
    }
    return id;
  }
  // Draw a cel into a canvas element, fitted and centered, crisp.
  function paintThumb(cv, cel, w, h) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), cw = cv.clientWidth || 40, ch = cv.clientHeight || 40;
    var W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    var x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    if (!scratch || scratch.width !== w || scratch.height !== h) { scratch = document.createElement('canvas'); scratch.width = w; scratch.height = h; }
    scratch.getContext('2d').putImageData(toImageData(cel, w, h), 0, 0);
    var s = Math.min(W / w, H / h), dw = w * s, dh = h * s;
    if (s >= 1) { s = Math.floor(s); dw = w * s; dh = h * s; }
    x.imageSmoothingEnabled = false;
    x.drawImage(scratch, Math.round((W - dw) / 2), Math.round((H - dh) / 2), Math.round(dw), Math.round(dh));
  }
  var scratch = null;
  function celCanvas(cel, w, h, scale) {
    var a = document.createElement('canvas'); a.width = w; a.height = h;
    a.getContext('2d').putImageData(toImageData(cel, w, h), 0, 0);
    if (!scale || scale === 1) return a;
    var b = document.createElement('canvas'); b.width = w * scale; b.height = h * scale;
    var x = b.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(a, 0, 0, b.width, b.height);
    return b;
  }
  function canvasBlob(cv, type) {
    return new Promise(function (res) {
      try { if (cv.toBlob) cv.toBlob(function (b) { res(b || null); }, type || 'image/png'); else res(null); } catch (e) { res(null); }
    });
  }
  function downloadBlob(blob, name) {
    try { if (Cade.files && Cade.files.save) { var r = Cade.files.save(blob, name); if (r !== false) return; } } catch (e) {}
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
  }
  function cssVar(n, d) { try { return getComputedStyle(P ? P.el : document.documentElement).getPropertyValue(n).trim() || d; } catch (e) { return d; } }
  // A variable resolved to a color the canvas understands (the checker colors are color-mix()es).
  function cssColor(n, d) {
    try {
      var pr = document.createElement('i');
      pr.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden;color:var(' + n + ')';
      P.root.appendChild(pr);
      var c = getComputedStyle(pr).color;
      pr.remove();
      return c || d;
    } catch (e) { return d; }
  }
  function readTheme() {
    if (!P) return;
    P.col = {
      stage: cssVar('--surface-2', '#f5f5f4'), c1: cssColor('--pxs-ck1', '#ffffff'), c2: cssColor('--pxs-ck2', '#e2e0dc'),
      line: cssVar('--text', '#1c1917'), accent: cssVar('--accent', '#0f9598'), dark: document.documentElement.getAttribute('data-theme') === 'dark'
    };
    P.checker = null;
  }

  // ---- skeleton -------------------------------------------------------------------------------------------
  function skeleton() {
    var tools = TOOLS.map(function (t) {
      return '<button type="button" class="pxs-tool" data-act="tool" data-v="' + t.id + '" title="' + esc(t.label + ' (' + t.key + ')') + '" aria-label="' + esc(t.label) + '">' + ic(t.icon) + '</button>';
    }).join('');
    return '<div class="pxs-wrap"><div class="pxs" tabindex="-1">' +
      '<div class="pxs-top">' +
        '<button type="button" class="pxs-proj" data-act="gallery" title="Projects">' + ic('gallery') + '<span class="pxs-pt"><b class="pxs-pname">…</b><span class="pxs-psize"></span></span></button>' +
        '<span class="pxs-gap"></span>' +
        ib('undo', 'undo', 'Undo (Ctrl+Z)') + ib('redo', 'redo', 'Redo (Ctrl+Shift+Z)') +
        '<span class="pxs-tick pxs-w"></span>' +
        '<span class="pxs-zoom pxs-w">' + ib('zout', 'zout', 'Zoom out (−)') + '<button type="button" class="pxs-zv" data-act="fit" title="Fit to the view (0)">100%</button>' + ib('zin', 'zin', 'Zoom in (+)') + '</span>' +
        ib('grid', 'grid', 'Pixel grid (\')', 'pxs-tog') +
        ib('layers', 'layers', 'Layers', 'pxs-n') +
        ib('import', 'imp', 'Import an image', 'pxs-w') +
        ib('more', 'more', 'More') +
        '<button type="button" class="pxs-primary" data-act="export" title="Export PNG, sprite sheet or GIF">' + ic('exp') + '<span>Export</span></button>' +
      '</div>' +
      '<div class="pxs-tools" role="toolbar" aria-label="Tools">' + tools + '</div>' +
      '<div class="pxs-opts"></div>' +
      '<div class="pxs-stage">' +
        '<canvas class="pxs-cv" aria-label="Sprite canvas"></canvas>' +
        '<div class="pxs-prev" title="Live preview — tap to play or pause"><canvas></canvas><span class="pxs-prev-f"></span></div>' +
        '<div class="pxs-hud"></div>' +
        '<div class="pxs-drop">Drop an image to import it</div>' +
        '<div class="pxs-load">Loading…</div>' +
      '</div>' +
      '<div class="pxs-side">' +
        '<div class="pxs-sec"><div class="pxs-lbl">Color</div><div class="pxs-colors"></div><div class="pxs-recent"></div></div>' +
        '<div class="pxs-sec pxs-palsec"><div class="pxs-lbl"><span>Palette</span><span class="pxs-palname"></span>' + ib('palette', 'palette', 'Edit the palette', 'pxs-sm') + '</div><div class="pxs-swatches"></div></div>' +
        '<div class="pxs-sec pxs-laysec"><div class="pxs-lbl"><span>Layers</span><span class="pxs-lcount"></span></div><div class="pxs-layers"></div></div>' +
      '</div>' +
      '<div class="pxs-strip"></div>' +
      '<div class="pxs-frames"></div>' +
      '<div class="pxs-sheet-host"></div>' +
    '</div></div>';
  }
  function q(s) { return P.el.querySelector(s); }
  function qa(s) { return Array.prototype.slice.call(P.el.querySelectorAll(s)); }

  // ---- render parts -----------------------------------------------------------------------------------------
  function renderAll() {
    if (!P || !proj) return;
    renderTop(); renderTools(); renderOpts(); renderColors(); renderPalette(); renderLayers(); renderFrames();
    queueDraw(); drawPreview();
  }
  function renderTop() {
    if (!P || !proj) return;
    q('.pxs-pname').textContent = proj.name;
    q('.pxs-psize').textContent = proj.w + '×' + proj.h;
    var h = getHist();
    q('[data-act="undo"]').disabled = !h.canUndo() && !P.float;
    q('[data-act="redo"]').disabled = !h.canRedo();
    q('[data-act="grid"]').classList.toggle('on', ui.grid);
    q('[data-act="grid"]').setAttribute('aria-pressed', ui.grid ? 'true' : 'false');
    q('.pxs-zv').textContent = Math.round(P.view.zoom * 100) + '%';
    var lb = q('[data-act="layers"]');
    lb.setAttribute('data-badge', String(P.l + 1));
  }
  function renderTools() {
    qa('.pxs-tool').forEach(function (b) {
      var on = b.getAttribute('data-v') === ui.tool;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (b.getAttribute('data-v') === 'shape') b.innerHTML = ic(ui.shape === 'line' ? 'line' : ui.shape === 'ellipse' ? 'ellipse' : 'rect');
    });
    var cv = q('.pxs-cv');
    cv.setAttribute('data-tool', ui.tool);
  }
  function seg(name, opts, val, label) {
    return '<span class="pxs-seg" role="group" aria-label="' + esc(label || name) + '">' + opts.map(function (o) {
      return '<button type="button" data-act="opt" data-k="' + name + '" data-v="' + o[0] + '" class="' + (String(val) === String(o[0]) ? 'on' : '') + '" title="' + esc(o[2] || o[1]) + '">' + o[1] + '</button>';
    }).join('') + '</span>';
  }
  function renderOpts() {
    var t = ui.tool, h = '';
    if (t === 'pencil' || t === 'eraser' || t === 'dither') {
      h += '<span class="pxs-ol">Size</span>' + seg('size', [[1, '1'], [2, '2'], [3, '3']], ui.size, 'Brush size');
      if (t === 'dither') h += '<span class="pxs-ol">Pattern</span>' + seg('dither', [[50, '50%', 'Checkerboard'], [25, '25%', 'Every other pixel and row']], ui.dither, 'Dither pattern');
    } else if (t === 'fill') {
      h += seg('fill', [['contig', 'Contiguous', 'Fill the connected area'], ['global', 'Global', 'Replace this color everywhere on the layer']], ui.fill, 'Fill mode');
    } else if (t === 'shape') {
      h += seg('shape', [['line', ic('line'), 'Line (L)'], ['rect', ic('rect'), 'Rectangle (U)'], ['ellipse', ic('ellipse'), 'Ellipse (O)']], ui.shape, 'Shape');
      if (ui.shape !== 'line') h += seg('filled', [['false', 'Outline'], ['true', 'Filled']], ui.filled, 'Fill (F)');
    } else if (t === 'select') {
      var has = !!(P.sel || P.float);
      h += '<span class="pxs-acts">' +
        ib('selall', 'selAll', 'Select all (Ctrl+A)', 'pxs-sm') +
        ib('copy', 'copy', 'Copy (Ctrl+C)', 'pxs-sm', '') +
        ib('cut', 'cut', 'Cut (Ctrl+X)', 'pxs-sm', has ? '' : ' disabled') +
        ib('paste', 'paste', 'Paste (Ctrl+V)', 'pxs-sm', clip ? '' : ' disabled') +
        ib('sflipH', 'flipH', 'Flip the selection left↔right', 'pxs-sm', has ? '' : ' disabled') +
        ib('sflipV', 'flipV', 'Flip the selection top↔bottom', 'pxs-sm', has ? '' : ' disabled') +
        ib('srot', 'rotCW', 'Rotate the selection 90°', 'pxs-sm', has ? '' : ' disabled') +
        ib('sdel', 'trash', 'Clear the selection (Delete)', 'pxs-sm', has ? '' : ' disabled') +
        ib('sdone', 'check', 'Drop the selection (Enter)', 'pxs-sm', has ? '' : ' disabled') +
        '</span>';
    } else if (t === 'picker') {
      h += seg('pickAll', [['true', 'All layers'], ['false', 'This layer']], ui.pickAll, 'Sample from');
    } else if (t === 'pan') {
      h += '<span class="pxs-hint">Drag to move · pinch or scroll to zoom</span>' + '<button type="button" class="pxs-btn pxs-sm2" data-act="fit">Fit</button>';
    }
    var mirror = t === 'select' || t === 'picker' || t === 'pan' ? '' :
      '<span class="pxs-mir">' + ib('mx', 'mirrorX', 'Mirror left↔right (Shift+H)', 'pxs-tog pxs-sm' + (ui.mx ? ' on' : ''), ' aria-pressed="' + ui.mx + '"') +
      ib('my', 'mirrorY', 'Mirror top↔bottom (Shift+V)', 'pxs-tog pxs-sm' + (ui.my ? ' on' : ''), ' aria-pressed="' + ui.my + '"') + '</span>';
    q('.pxs-opts').innerHTML = '<span class="pxs-ot">' + esc(toolLabel()) + '</span>' + h + mirror;
  }
  function toolLabel() {
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].id === ui.tool) {
      if (ui.tool === 'shape') for (var k = 0; k < SHAPES.length; k++) if (SHAPES[k].id === ui.shape) return SHAPES[k].label;
      return TOOLS[i].label;
    }
    return '';
  }
  function swatchStyle(v) { return v ? 'background:' + M.hex(M.rgbOf(v)) : ''; }
  function colorPair() {
    return '<label class="pxs-c1" title="Main color — tap to pick any color" style="' + swatchStyle(ui.c1) + '"><input type="color" data-in="c1" value="' + M.hex(M.rgbOf(ui.c1)) + '" aria-label="Main color"></label>' +
      '<label class="pxs-c2' + (ui.c2 ? '' : ' none') + '" title="Second color (right click draws with it)" style="' + swatchStyle(ui.c2) + '"><input type="color" data-in="c2" value="' + M.hex(M.rgbOf(ui.c2 || M.px(0xffffff))) + '" aria-label="Second color"></label>';
  }
  function renderColors() {
    var side = q('.pxs-colors');
    side.innerHTML = '<span class="pxs-pair">' + colorPair() + '</span>' + ib('swap', 'swap', 'Swap colors (X)', 'pxs-sm') +
      '<input class="pxs-hex" data-in="hex" value="' + M.hex(M.rgbOf(ui.c1)) + '" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Hex color">';
    q('.pxs-recent').innerHTML = recent.length ? recent.map(function (v) { return swatch(v, 'r'); }).join('') : '<span class="pxs-empty">Colors you use show up here</span>';
    renderStrip();
  }
  function swatch(v, kind, i) {
    var on = v === ui.c1 ? ' on' : '', on2 = v && v === ui.c2 ? ' on2' : '';
    var hx = v ? M.hex(M.rgbOf(v)) : 'transparent';
    return '<button type="button" class="pxs-sw' + on + on2 + (v ? '' : ' none') + '" data-act="sw" data-c="' + v + '"' + (i != null ? ' data-i="' + i + '"' : '') + ' style="' + swatchStyle(v) + '" title="' + hx + (kind === 'p' ? ' — right click or long-press: second color' : '') + '" aria-label="' + hx + '"></button>';
  }
  function palName() {
    var key = proj.palette.join(',');
    for (var i = 0; i < M.PALETTES.length; i++) if (M.paletteInts(M.PALETTES[i].colors).join(',') === key) return M.PALETTES[i].name;
    for (i = 0; i < pals.pals.length; i++) if (M.paletteInts(pals.pals[i].colors).join(',') === key) return pals.pals[i].name;
    return proj.palette.length + ' colors';
  }
  function renderPalette() {
    q('.pxs-palname').textContent = palName();
    q('.pxs-swatches').innerHTML = swatch(0, 'p') + proj.palette.map(function (c, i) { return swatch(M.px(c), 'p', i); }).join('');
    renderStrip();
  }
  function renderStrip() {
    if (!proj) return;
    q('.pxs-strip').innerHTML = '<span class="pxs-pair">' + colorPair() + '</span>' + ib('swap', 'swap', 'Swap colors', 'pxs-sm') +
      '<span class="pxs-strip-sw">' + swatch(0, 'p') + proj.palette.map(function (c, i) { return swatch(M.px(c), 'p', i); }).join('') +
      (recent.length ? '<span class="pxs-vt"></span>' + recent.slice(0, 8).map(function (v) { return swatch(v, 'r'); }).join('') : '') + '</span>' +
      ib('palette', 'palette', 'Edit the palette', 'pxs-sm');
  }
  function layerRows() {
    var rows = '';
    for (var i = proj.layers.length - 1; i >= 0; i--) {
      var L = proj.layers[i];
      rows += '<div class="pxs-lrow' + (i === P.l ? ' on' : '') + (L.hidden ? ' hid' : '') + '" data-act="layer" data-i="' + i + '">' +
        '<button type="button" class="pxs-ib pxs-sm" data-act="lvis" data-i="' + i + '" title="' + (L.hidden ? 'Show' : 'Hide') + ' layer" aria-label="' + (L.hidden ? 'Show' : 'Hide') + ' ' + esc(L.name) + '">' + ic(L.hidden ? 'eyeOff' : 'eye') + '</button>' +
        '<canvas class="pxs-lth" data-li="' + i + '"></canvas>' +
        '<span class="pxs-lname" title="' + esc(L.name) + (i === P.l ? ' — click to rename' : '') + '">' + esc(L.name) + '</span></div>';
    }
    var full = proj.layers.length >= M.MAX_LAYERS, one = proj.layers.length <= 1;
    return '<div class="pxs-lrows">' + rows + '</div><div class="pxs-lacts">' +
      ib('ladd', 'plus', 'New layer', 'pxs-sm', full ? ' disabled' : '') +
      ib('ldup', 'dup', 'Duplicate layer', 'pxs-sm', full ? ' disabled' : '') +
      ib('lup', 'up', 'Move layer up', 'pxs-sm', P.l >= proj.layers.length - 1 ? ' disabled' : '') +
      ib('ldown', 'down', 'Move layer down', 'pxs-sm', P.l <= 0 ? ' disabled' : '') +
      ib('lmerge', 'merge', 'Merge into the layer below', 'pxs-sm', P.l <= 0 ? ' disabled' : '') +
      ib('ldel', 'trash', 'Delete layer', 'pxs-sm', one ? ' disabled' : '') + '</div>';
  }
  function renderLayers() {
    if (!P || !proj) return;
    q('.pxs-lcount').textContent = proj.layers.length + ' / ' + M.MAX_LAYERS;
    var hosts = qa('.pxs-layers');
    hosts.forEach(function (h) { h.innerHTML = layerRows(); });
    paintLayerThumbs();
    renderTop();
  }
  function paintLayerThumbs() {
    var f = proj.frames[P.f];
    qa('.pxs-lth').forEach(function (cv) { var i = +cv.getAttribute('data-li'); if (f.cels[i]) paintThumb(cv, f.cels[i], proj.w, proj.h); });
  }
  function renderFrames() {
    if (!P || !proj) return;
    var n = proj.frames.length, h = '';
    for (var i = 0; i < n; i++) {
      h += '<button type="button" class="pxs-fr' + (i === P.f ? ' on' : '') + '" data-act="frame" data-i="' + i + '" title="Frame ' + (i + 1) + ' · ' + M.frameDelay(proj, i) + ' ms" aria-label="Frame ' + (i + 1) + '">' +
        '<canvas data-fi="' + i + '"></canvas><span class="pxs-fn">' + (i + 1) + '</span></button>';
    }
    var full = n >= M.MAX_FRAMES;
    q('.pxs-frames').innerHTML =
      '<button type="button" class="pxs-ib pxs-play' + (P.playing ? ' on' : '') + '" data-act="play" title="' + (P.playing ? 'Pause' : 'Play') + ' the preview (P)" aria-label="' + (P.playing ? 'Pause' : 'Play') + '">' + ic(P.playing ? 'pause' : 'play') + '</button>' +
      '<div class="pxs-flist">' + h + '<button type="button" class="pxs-fadd" data-act="fadd" title="New frame"' + (full ? ' disabled' : '') + ' aria-label="New frame">' + ic('plus') + '</button></div>' +
      '<span class="pxs-fmeta"><span class="pxs-lbl2">Frame</span><b>' + (P.f + 1) + '<i>/' + n + '</i></b></span>' +
      ib('fdup', 'dup', 'Duplicate frame', 'pxs-w', full ? ' disabled' : '') +
      ib('fdel', 'trash', 'Delete frame', 'pxs-w', n <= 1 ? ' disabled' : '') +
      ib('onion', 'onion', 'Onion skin (K)', 'pxs-tog' + (ui.onion ? ' on' : ''), ' aria-pressed="' + ui.onion + '"') +
      ib('fset', 'gear', 'Frame timing and order');
    paintFrameThumbs();
    var on = q('.pxs-fr.on');
    if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
  }
  function paintFrameThumbs(only) {
    qa('.pxs-fr canvas').forEach(function (cv) {
      var i = +cv.getAttribute('data-fi');
      if (only != null && i !== only) return;
      paintThumb(cv, frameComposite(i), proj.w, proj.h);
    });
  }
  function frameComposite(i) {
    if (P && P.float && proj.frames[i] && proj.frames[i].id === P.float.fid) {
      var li = M.layerIndex(proj, P.float.lid), work = new Uint32Array(proj.frames[i].cels[li]);
      M.stamp(work, proj.w, proj.h, P.float, P.float.x, P.float.y);
      return M.composite(proj, i, { swap: { index: li, cel: work } });
    }
    return M.composite(proj, i);
  }
  var thumbT = 0;
  function refreshThumbsSoon(all) {
    clearTimeout(thumbT);
    thumbT = setTimeout(function () {
      if (!P || !proj) return;
      if (all) renderFrames(); else paintFrameThumbs(P.f);
      paintLayerThumbs();
      drawPreview();
    }, all ? 0 : 120);
  }

  // ---- view: zoom / pan / fit --------------------------------------------------------------------------------
  function stageSize() { var s = P.stage; return { w: s.clientWidth || 1, h: s.clientHeight || 1 }; }
  function fitView() {
    if (!P || !proj) return;
    var s = stageSize(), pad = s.w < 420 ? 12 : 24;
    var z = Math.min((s.w - pad * 2) / proj.w, (s.h - pad * 2) / proj.h);
    if (z >= 2) z = Math.floor(z); else z = Math.max(0.5, Math.floor(z * 4) / 4);
    z = M.clamp(z, 0.5, 64);
    // Keep the sprite clear of the live preview (top right): move it down when there is room,
    // else one zoom step smaller (only at large zooms, where a step is a small change).
    var pv = q('.pxs-prev'), box = ui.preview && pv && pv.offsetWidth ? { l: pv.offsetLeft - 4, b: pv.offsetTop + pv.offsetHeight + 4 } : null;
    var x, y;
    for (var k = 0; k < 3; k++) {
      var W = proj.w * z, H = proj.h * z;
      x = Math.round((s.w - W) / 2); y = Math.round((s.h - H) / 2);
      if (!box || x + W <= box.l || y >= box.b) break;
      y = Math.max(y, Math.min(box.b, Math.round(s.h - H - 4)));
      if (y >= box.b || z < 6) break;
      z -= 1;
    }
    P.view.zoom = z; P.view.x = x; P.view.y = y;
    P.fitPending = false;
    P.fitted = { x: P.view.x, y: P.view.y, zoom: P.view.zoom };
    renderTop(); queueDraw();
  }
  function zoomAt(z, cx, cy) {
    z = M.clamp(z, 0.5, 64);
    var v = P.view, s = stageSize();
    if (cx == null) { cx = s.w / 2; cy = s.h / 2; }
    v.x = cx - (cx - v.x) * (z / v.zoom);
    v.y = cy - (cy - v.y) * (z / v.zoom);
    v.zoom = z;
    clampPan();
    renderTop(); queueDraw();
  }
  function zoomStep(dir, cx, cy) {
    var z = P.view.zoom, steps = [0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64], n = z;
    if (dir > 0) { for (var i = 0; i < steps.length; i++) if (steps[i] > z + 0.01) { n = steps[i]; break; } }
    else { for (var k = steps.length - 1; k >= 0; k--) if (steps[k] < z - 0.01) { n = steps[k]; break; } }
    zoomAt(n, cx, cy);
  }
  // Keep at least a sliver of the sprite on screen.
  function clampPan() {
    var v = P.view, s = stageSize(), W = proj.w * v.zoom, H = proj.h * v.zoom, m = 32;
    v.x = M.clamp(v.x, m - W, s.w - m);
    v.y = M.clamp(v.y, m - H, s.h - m);
  }
  function toPixel(e) {
    var r = P.cv.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left - P.view.x) / P.view.zoom), y: Math.floor((e.clientY - r.top - P.view.y) / P.view.zoom), sx: e.clientX - r.left, sy: e.clientY - r.top };
  }
  function inside(pt) { return pt.x >= 0 && pt.y >= 0 && pt.x < proj.w && pt.y < proj.h; }
  function resizeCanvas() {
    if (!P) return;
    var s = stageSize(), dpr = window.devicePixelRatio || 1;
    var W = Math.max(1, Math.round(s.w * dpr)), H = Math.max(1, Math.round(s.h * dpr));
    if (P.cv.width !== W || P.cv.height !== H) { P.cv.width = W; P.cv.height = H; }
    P.cv.style.width = s.w + 'px'; P.cv.style.height = s.h + 'px';
    P.dpr = dpr;
    var last = P.lastStage || s, v = P.view, fv = P.fitted;
    P.lastStage = s;
    if (!proj) return;
    // Still at the fitted view → fit again; otherwise keep the same point in the middle.
    if (P.fitPending || (fv && fv.x === v.x && fv.y === v.y && fv.zoom === v.zoom)) { fitView(); return; }
    v.x += Math.round((s.w - last.w) / 2); v.y += Math.round((s.h - last.h) / 2);
    clampPan(); queueDraw();
  }

  // ---- drawing the stage ---------------------------------------------------------------------------------------
  function queueDraw() {
    if (!P || P.raf) return;
    P.raf = requestAnimationFrame(function () { if (!P) return; P.raf = 0; draw(); });
  }
  function checker() {
    if (P.checker) return P.checker;
    var t = document.createElement('canvas'), n = 8;
    t.width = t.height = n * 2;
    var x = t.getContext('2d');
    x.fillStyle = P.col.c1; x.fillRect(0, 0, n * 2, n * 2);
    x.fillStyle = P.col.c2; x.fillRect(0, 0, n, n); x.fillRect(n, n, n, n);
    P.checker = P.ctx.createPattern(t, 'repeat');
    return P.checker;
  }
  // The working image of the current layer: the cel plus a floating
  // selection or a shape being dragged.
  function workingCel() {
    var f = proj.frames[P.f], cel = f.cels[P.l], st = P.stroke, work = null;
    if (P.float && P.float.fid === f.id && P.float.lid === proj.layers[P.l].id) {
      work = new Uint32Array(cel);
      M.stamp(work, proj.w, proj.h, P.float, P.float.x, P.float.y);
    }
    if (st && st.kind === 'shape' && st.b) {
      work = work || new Uint32Array(cel);
      M.plot(work, proj.w, proj.h, shapePoints(st), st.value, { clip: P.sel || null });
    }
    return work;
  }
  function draw() {
    if (!P || !proj || isMin()) return;
    var ctx = P.ctx, dpr = P.dpr || 1, s = stageSize(), v = P.view, z = v.zoom;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = P.col.stage;
    ctx.fillRect(0, 0, s.w, s.h);
    var x0 = Math.round(v.x * dpr) / dpr, y0 = Math.round(v.y * dpr) / dpr;
    var W = Math.round(proj.w * z * dpr) / dpr, H = Math.round(proj.h * z * dpr) / dpr;
    // checkerboard under the sprite
    ctx.save();
    ctx.translate(x0, y0);
    ctx.fillStyle = checker();
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // onion skin
    if (ui.onion && proj.frames.length > 1) {
      if (ui.onPrev && P.f > 0) ctx.drawImage(onionCanvas(P.f - 1, 'p'), x0, y0, W, H);
      if (ui.onNext && P.f < proj.frames.length - 1) ctx.drawImage(onionCanvas(P.f + 1, 'n'), x0, y0, W, H);
    }
    // the frame
    var work = workingCel();
    P.comp = M.composite(proj, P.f, work ? { swap: { index: P.l, cel: work } } : null, P.comp);
    if (!P.off || P.off.width !== proj.w || P.off.height !== proj.h) {
      P.off = document.createElement('canvas'); P.off.width = proj.w; P.off.height = proj.h; P.img = null;
    }
    P.img = toImageData(P.comp, proj.w, proj.h, P.img);
    P.off.getContext('2d').putImageData(P.img, 0, 0);
    ctx.drawImage(P.off, x0, y0, W, H);
    // grid
    if (ui.grid && z * dpr >= 6) drawGrid(ctx, x0, y0, z, dpr);
    // frame border
    ctx.strokeStyle = P.col.c2; ctx.lineWidth = 1 / dpr;
    ctx.strokeRect(x0 - 0.5 / dpr, y0 - 0.5 / dpr, W + 1 / dpr, H + 1 / dpr);
    // mirror axes
    if ((ui.mx || ui.my) && ui.tool !== 'select' && ui.tool !== 'picker' && ui.tool !== 'pan') {
      ctx.save();
      ctx.strokeStyle = P.col.accent; ctx.globalAlpha = 0.7; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (ui.mx) { ctx.moveTo(x0 + W / 2, y0 - 6); ctx.lineTo(x0 + W / 2, y0 + H + 6); }
      if (ui.my) { ctx.moveTo(x0 - 6, y0 + H / 2); ctx.lineTo(x0 + W + 6, y0 + H / 2); }
      ctx.stroke();
      ctx.restore();
    }
    // selection
    var r = P.float ? { x: P.float.x, y: P.float.y, w: P.float.w, h: P.float.h } : P.sel;
    if (P.stroke && P.stroke.kind === 'marquee' && P.stroke.b) r = M.rectFromPoints(P.stroke.a.x, P.stroke.a.y, P.stroke.b.x, P.stroke.b.y);
    if (r) {
      var rx = x0 + r.x * z, ry = y0 + r.y * z, rw = r.w * z, rh = r.h * z;
      ctx.save();
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#000'; ctx.lineDashOffset = P.ants || 0;
      ctx.strokeRect(Math.round(rx) + 0.5, Math.round(ry) + 0.5, Math.round(rw) - 1, Math.round(rh) - 1);
      ctx.strokeStyle = '#fff'; ctx.lineDashOffset = (P.ants || 0) + 4;
      ctx.strokeRect(Math.round(rx) + 0.5, Math.round(ry) + 0.5, Math.round(rw) - 1, Math.round(rh) - 1);
      ctx.restore();
    }
    // brush outline under the mouse
    if (P.hover && !P.stroke && (ui.tool === 'pencil' || ui.tool === 'eraser' || ui.tool === 'dither') && inside(P.hover)) {
      var bp = M.brushPoints(P.hover.x, P.hover.y, ui.size), bx = bp[0], by = bp[1];
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = P.col.dark ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.7)';
      ctx.strokeRect(Math.round(x0 + bx * z) + 0.5, Math.round(y0 + by * z) + 0.5, Math.round(ui.size * z) - 1, Math.round(ui.size * z) - 1);
      ctx.restore();
    } else if (P.hover && !P.stroke && (ui.tool === 'fill' || ui.tool === 'picker' || ui.tool === 'shape') && inside(P.hover)) {
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = P.col.dark ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.5)';
      ctx.strokeRect(Math.round(x0 + P.hover.x * z) + 0.5, Math.round(y0 + P.hover.y * z) + 0.5, Math.round(z) - 1, Math.round(z) - 1);
      ctx.restore();
    }
    renderHud();
  }
  function drawGrid(ctx, x0, y0, z, dpr) {
    var s = stageSize();
    var cx0 = Math.max(0, Math.floor(-x0 / z)), cx1 = Math.min(proj.w, Math.ceil((s.w - x0) / z));
    var cy0 = Math.max(0, Math.floor(-y0 / z)), cy1 = Math.min(proj.h, Math.ceil((s.h - y0) / z));
    var lw = 1 / dpr;
    ctx.save();
    ctx.fillStyle = P.col.line;
    for (var pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = pass ? (P.col.dark ? 0.36 : 0.3) : (P.col.dark ? 0.18 : 0.15);
      for (var x = cx0; x <= cx1; x++) {
        if ((x % 8 === 0) !== !!pass || x === 0 || x === proj.w) continue;
        ctx.fillRect(Math.round((x0 + x * z) * dpr) / dpr, y0 + cy0 * z, lw, (cy1 - cy0) * z);
      }
      for (var y = cy0; y <= cy1; y++) {
        if ((y % 8 === 0) !== !!pass || y === 0 || y === proj.h) continue;
        ctx.fillRect(x0 + cx0 * z, Math.round((y0 + y * z) * dpr) / dpr, (cx1 - cx0) * z, lw);
      }
    }
    ctx.restore();
  }
  function onionCanvas(fi, which) {
    var key = fi + ':' + P.ver + ':' + which;
    var c = P.onion[which];
    if (c && c.key === key) return c.cv;
    var comp = M.composite(proj, fi), cv = celCanvas(comp, proj.w, proj.h), x = cv.getContext('2d');
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = which === 'p' ? 'rgba(214,64,96,.55)' : 'rgba(40,120,220,.55)';
    x.fillRect(0, 0, proj.w, proj.h);
    x.globalCompositeOperation = 'destination-in';
    x.fillStyle = 'rgba(0,0,0,.42)';
    x.fillRect(0, 0, proj.w, proj.h);
    P.onion[which] = { key: key, cv: cv };
    return cv;
  }
  function renderHud() {
    var h = P.hud, t = '';
    if (P.hover && inside(P.hover)) t = P.hover.x + ', ' + P.hover.y;
    var r = P.float || P.sel;
    if (P.stroke && P.stroke.kind === 'marquee' && P.stroke.b) r = M.rectFromPoints(P.stroke.a.x, P.stroke.a.y, P.stroke.b.x, P.stroke.b.y);
    if (P.stroke && P.stroke.kind === 'shape' && P.stroke.b) { var a = P.stroke.a, b = shapeEnd(P.stroke); t = (Math.abs(b.x - a.x) + 1) + '×' + (Math.abs(b.y - a.y) + 1); }
    else if (r) t = (t ? t + ' · ' : '') + r.w + '×' + r.h;
    if (h.textContent !== t) h.textContent = t;
    h.style.display = t ? '' : 'none';
  }

  // ---- live preview ------------------------------------------------------------------------------------------------
  function drawPreview() {
    if (!P || !proj) return;
    var box = q('.pxs-prev');
    box.hidden = !ui.preview;
    if (!ui.preview) return;
    var i = P.playing ? P.playI % proj.frames.length : P.f;
    paintThumb(P.prevCv, frameComposite(i), proj.w, proj.h);
    q('.pxs-prev-f').textContent = proj.frames.length > 1 ? (i + 1) + '/' + proj.frames.length : '';
  }
  function play() {
    if (!P || P.playing) return;
    if (proj.frames.length < 2) { toast('Add a frame to animate', 'info', 1600); return; }
    P.playing = true; P.playI = P.f;
    ui.preview = true;
    tick();
    renderFrames();
  }
  function tick() {
    if (!P || !P.playing) return;
    drawPreview();
    var d = M.frameDelay(proj, P.playI % proj.frames.length);
    P.playI = (P.playI + 1) % proj.frames.length;
    P.playT = setTimeout(tick, d);
  }
  function stopPlay() {
    if (!P) return;
    clearTimeout(P.playT); P.playT = 0;
    if (P.playing) { P.playing = false; renderFrames(); drawPreview(); }
  }

  // ---- edits & history --------------------------------------------------------------------------------------------
  function changed(structure) {
    if (!P) return;
    P.ver++;
    scheduleSave();
    renderTop();
    if (structure) { renderLayers(); renderFrames(); renderPalette(); }
    refreshThumbsSoon(false);
    queueDraw();
  }
  function pushStep(step, structure) {
    getHist().push(step);
    changed(structure);
  }
  function clampCursor() {
    P.f = M.clamp(P.f, 0, proj.frames.length - 1);
    P.l = M.clamp(P.l, 0, proj.layers.length - 1);
  }
  function doUndo(redo) {
    if (P.stroke) return;
    if (!redo && P.float) { commitFloat(); }
    var h = getHist(), r = redo ? M.redo(proj, h) : M.undo(proj, h);
    if (!r) { renderTop(); return; }
    if (r.fid) { var fi = M.frameIndex(proj, r.fid); if (fi >= 0) P.f = fi; }
    if (r.step && r.step.t === 'doc') { P.sel = null; if (r.step.l != null) P.l = r.step.l; }
    clampCursor();
    if (P.sel) P.sel = M.normRect(P.sel, proj.w, proj.h);
    if (r.step && r.step.t === 'doc') P.fitPending = !(r.step.keepView);
    changed(true);
    if (P.fitPending) fitView();
    renderOpts();
  }
  function docChange(label, fn, opts) {
    commitFloat();
    var before = M.snapDoc(proj), ok = fn();
    if (ok === false) return false;
    pushStep(M.docStep(before, proj, label, { l: P.l, keepView: !(opts && opts.refit) }), true);
    if (opts && opts.refit) fitView();
    return true;
  }
  // Commit a floating selection back into its layer (one undo step).
  function commitFloat() {
    if (!P || !P.float) return;
    var f = P.float, fi = M.frameIndex(proj, f.fid), li = M.layerIndex(proj, f.lid);
    P.float = null;
    if (fi < 0 || li < 0) { queueDraw(); return; }
    var cel = proj.frames[fi].cels[li];
    M.stamp(cel, proj.w, proj.h, f, f.x, f.y);
    P.sel = M.normRect({ x: f.x, y: f.y, w: f.w, h: f.h }, proj.w, proj.h);
    var step = { t: 'cels', label: 'Move', items: [{ fid: f.fid, lid: f.lid, before: f.before, after: new Uint32Array(cel) }] };
    pushStep(step);
    renderOpts();
  }
  function cancelFloat() {
    if (!P.float) return;
    var f = P.float, fi = M.frameIndex(proj, f.fid), li = M.layerIndex(proj, f.lid);
    P.float = null;
    if (fi >= 0 && li >= 0) proj.frames[fi].cels[li].set(f.before);
    queueDraw();
  }
  function deselect() {
    commitFloat();
    P.sel = null;
    renderOpts(); queueDraw();
  }
  function liftSelection() {
    if (P.float) return true;
    var r = P.sel || { x: 0, y: 0, w: proj.w, h: proj.h };
    var f = proj.frames[P.f], cel = f.cels[P.l], before = new Uint32Array(cel);
    var buf = M.lift(cel, proj.w, proj.h, r);
    P.float = { x: r.x, y: r.y, w: buf.w, h: buf.h, data: buf.data, before: before, fid: f.id, lid: proj.layers[P.l].id };
    P.sel = null;
    renderOpts();
    return true;
  }

  // ---- tools ------------------------------------------------------------------------------------------------------------
  function setTool(id, shape) {
    if (P.stroke) endStroke(true);
    if (id !== 'select') commitFloat();
    if (shape) ui.shape = shape;
    ui.tool = id;
    saveUI();
    renderTools(); renderOpts(); queueDraw();
  }
  function paintValue(secondary) {
    if (ui.tool === 'eraser') return 0;
    return secondary ? ui.c2 : ui.c1;
  }
  function clipRect() { return P.sel && !P.float ? P.sel : null; }
  function paintPoints(pts) {
    var cel = proj.frames[P.f].cels[P.l], st = P.stroke;
    pts = M.mirrorPoints(pts, proj.w, proj.h, ui.mx, ui.my);
    var opts = { clip: clipRect() };
    if (ui.tool === 'dither') opts.dither = { pattern: ui.dither, alt: st.secondary ? (ui.c1 || null) : (ui.c2 || null) };
    st.n += M.plot(cel, proj.w, proj.h, pts, st.value, opts);
  }
  function brushLine(a, b) {
    var line = M.linePoints(a.x, a.y, b.x, b.y), pts = [];
    for (var i = 0; i < line.length; i += 2) {
      var bp = M.brushPoints(line[i], line[i + 1], ui.size);
      for (var k = 0; k < bp.length; k++) pts.push(bp[k]);
    }
    return pts;
  }
  function shapeEnd(st) {
    var b = st.b;
    if (!st.shift) return b;
    var c = ui.shape === 'line' ? M.constrainLine(st.a.x, st.a.y, b.x, b.y) : M.constrainBox(st.a.x, st.a.y, b.x, b.y);
    return { x: c[0], y: c[1] };
  }
  function shapePoints(st) {
    var a = st.a, b = shapeEnd(st), pts;
    if (ui.shape === 'line') pts = M.linePoints(a.x, a.y, b.x, b.y);
    else if (ui.shape === 'ellipse') pts = M.ellipsePoints(a.x, a.y, b.x, b.y, ui.filled);
    else pts = M.rectPoints(a.x, a.y, b.x, b.y, ui.filled);
    return M.mirrorPoints(pts, proj.w, proj.h, ui.mx, ui.my);
  }
  function pick(pt, secondary) {
    if (!inside(pt)) return;
    var v = ui.pickAll ? frameComposite(P.f)[pt.y * proj.w + pt.x] : proj.frames[P.f].cels[P.l][pt.y * proj.w + pt.x];
    if (secondary) ui.c2 = v; else if (v) ui.c1 = v; else return;
    saveUI(); renderColors(); renderPaletteMarks();
  }
  function renderPaletteMarks() {
    qa('.pxs-sw').forEach(function (b) {
      var c = +b.getAttribute('data-c');
      b.classList.toggle('on', c === ui.c1);
      b.classList.toggle('on2', !!c && c === ui.c2);
    });
  }
  function startStroke(e, pt) {
    var t = ui.tool, secondary = e.button === 2, cel = proj.frames[P.f].cels[P.l];
    if (e.altKey && (t === 'pencil' || t === 'dither' || t === 'fill' || t === 'shape')) t = 'picker';
    if (t !== 'select' && t !== 'picker' && t !== 'pan' && proj.layers[P.l].hidden) {
      toast('This layer is hidden — show it to draw on it', 'info', 1800);
      return;
    }
    if (t === 'pencil' || t === 'eraser' || t === 'dither') {
      P.stroke = { kind: 'paint', before: new Uint32Array(cel), last: pt, value: t === 'eraser' ? 0 : secondary ? ui.c2 : ui.c1, secondary: secondary, n: 0 };
      if (t === 'dither') P.stroke.value = secondary ? ui.c2 : ui.c1;
      paintPoints(M.brushPoints(pt.x, pt.y, ui.size));
    } else if (t === 'fill') {
      P.stroke = { kind: 'fill', pt: pt, value: secondary ? ui.c2 : ui.c1, deferred: e.pointerType === 'touch' };
      if (!P.stroke.deferred) finishFill();
    } else if (t === 'shape') {
      P.stroke = { kind: 'shape', a: pt, b: pt, value: secondary ? ui.c2 : ui.c1, shift: e.shiftKey };
    } else if (t === 'select') {
      var fr = P.float, inF = fr && pt.x >= fr.x && pt.y >= fr.y && pt.x < fr.x + fr.w && pt.y < fr.y + fr.h;
      var s = P.sel, inS = !fr && s && pt.x >= s.x && pt.y >= s.y && pt.x < s.x + s.w && pt.y < s.y + s.h;
      if (inS) { liftSelection(); inF = true; fr = P.float; }
      if (inF) P.stroke = { kind: 'move', start: pt, ox: fr.x, oy: fr.y };
      else { commitFloat(); P.prevSel = P.sel; P.sel = null; P.stroke = { kind: 'marquee', a: pt, b: null }; renderOpts(); }
    } else if (t === 'picker') {
      P.stroke = { kind: 'pick', secondary: secondary };
      pick(pt, secondary);
    }
    queueDraw();
  }
  function moveStroke(e, pt) {
    var st = P.stroke;
    if (!st) return;
    if (st.kind === 'paint') {
      if (pt.x === st.last.x && pt.y === st.last.y) return;
      paintPoints(brushLine(st.last, pt));
      st.last = pt;
    } else if (st.kind === 'shape') { st.b = pt; st.shift = e.shiftKey; }
    else if (st.kind === 'marquee') st.b = pt;
    else if (st.kind === 'move') {
      P.float.x = st.ox + pt.x - st.start.x; P.float.y = st.oy + pt.y - st.start.y;
    } else if (st.kind === 'pick') pick(pt, st.secondary);
    else if (st.kind === 'fill') { st.pt = pt; return; }
    queueDraw();
  }
  function finishFill() {
    var st = P.stroke, cel = proj.frames[P.f].cels[P.l], before = new Uint32Array(cel), n = 0;
    var pts = M.mirrorPoints([st.pt.x, st.pt.y], proj.w, proj.h, ui.mx, ui.my);
    for (var i = 0; i < pts.length; i += 2) n += M.floodFill(cel, proj.w, proj.h, pts[i], pts[i + 1], st.value, ui.fill !== 'global', clipRect());
    if (n) { pushStep(M.celStep(proj, P.f, P.l, before, 'Fill')); pushRecent(st.value); renderColorsSoon(); }
    P.stroke = null;
  }
  // cancel: a second finger arrived — put everything back as it was.
  function endStroke(cancel) {
    var st = P.stroke;
    if (!st) return;
    P.stroke = null;
    var cel = proj.frames[P.f].cels[P.l];
    if (st.kind === 'paint') {
      if (cancel) cel.set(st.before);
      else if (st.n) { pushStep(M.celStep(proj, P.f, P.l, st.before, 'Draw')); if (st.value) pushRecent(st.value); renderColorsSoon(); }
    } else if (st.kind === 'fill') {
      if (!cancel && st.deferred) { P.stroke = st; finishFill(); }
    } else if (st.kind === 'shape') {
      if (!cancel) {
        var before = new Uint32Array(cel);
        var n = M.plot(cel, proj.w, proj.h, shapePoints(st), st.value, { clip: clipRect() });
        if (n) { pushStep(M.celStep(proj, P.f, P.l, before, 'Shape')); if (st.value) pushRecent(st.value); renderColorsSoon(); }
      }
    } else if (st.kind === 'marquee') {
      if (cancel || !st.b) P.sel = cancel ? P.prevSel : null;
      else {
        var r = M.normRect(M.rectFromPoints(M.clamp(st.a.x, 0, proj.w - 1), M.clamp(st.a.y, 0, proj.h - 1), M.clamp(st.b.x, 0, proj.w - 1), M.clamp(st.b.y, 0, proj.h - 1)), proj.w, proj.h);
        P.sel = r && (r.w > 1 || r.h > 1) ? r : null;
      }
      renderOpts();
    } else if (st.kind === 'move') {
      if (cancel && P.float) { P.float.x = st.ox; P.float.y = st.oy; }
      else scheduleSave();
    }
    queueDraw();
  }
  var colT = 0;
  function renderColorsSoon() { clearTimeout(colT); colT = setTimeout(function () { if (P) renderColors(); }, 60); }

  // ---- pointers on the stage ----------------------------------------------------------------------------------------------
  function onDown(e) {
    if (!P || !proj || P.loading) return;
    focusPanel();
    var r = P.cv.getBoundingClientRect();
    P.ptrs[e.pointerId] = { x: e.clientX - r.left, y: e.clientY - r.top, type: e.pointerType };
    try { P.cv.setPointerCapture(e.pointerId); } catch (x) {}
    e.preventDefault();
    var ids = Object.keys(P.ptrs);
    if (e.pointerType === 'touch') {
      if (ids.length >= 2) {
        if (P.stroke) endStroke(true);
        startGesture();
        return;
      }
      if (P.gesture || P.touchLock) return;
    }
    if (e.button === 1 || (e.pointerType === 'mouse' && P.space) || (ui.tool === 'pan' && e.button !== 2)) {
      P.pan = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: P.view.x, vy: P.view.y };
      P.cv.classList.add('panning');
      return;
    }
    if (e.button > 2) return;
    var pt = toPixel(e);
    P.hover = e.pointerType === 'mouse' ? pt : null;
    startStroke(e, pt);
  }
  function onMove(e) {
    if (!P || !proj) return;
    var p = P.ptrs[e.pointerId], r = P.cv.getBoundingClientRect();
    if (p) { p.x = e.clientX - r.left; p.y = e.clientY - r.top; }
    if (P.gesture) { if (p) moveGesture(); return; }
    if (P.pan && P.pan.id === e.pointerId) {
      P.view.x = P.pan.vx + e.clientX - P.pan.x; P.view.y = P.pan.vy + e.clientY - P.pan.y;
      clampPan(); queueDraw();
      return;
    }
    var pt = toPixel(e);
    if (e.pointerType === 'mouse') {
      var hv = P.hover;
      P.hover = pt;
      if (!P.stroke && (!hv || hv.x !== pt.x || hv.y !== pt.y)) queueDraw();
    }
    if (P.stroke && p) {
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      if (evs && evs.length > 1 && P.stroke.kind === 'paint') evs.forEach(function (ce) { moveStroke(ce, toPixel(ce)); });
      else moveStroke(e, pt);
    }
  }
  function onUp(e) {
    if (!P) return;
    var had = !!P.ptrs[e.pointerId];
    delete P.ptrs[e.pointerId];
    try { P.cv.releasePointerCapture(e.pointerId); } catch (x) {}
    var left = Object.keys(P.ptrs).length;
    if (P.gesture) {
      if (left < 2) { P.gesture = null; P.touchLock = left > 0; renderTop(); }
      return;
    }
    if (!left) P.touchLock = false;
    if (P.pan && P.pan.id === e.pointerId) { P.pan = null; P.cv.classList.remove('panning'); return; }
    if (had && P.stroke) endStroke(false);
  }
  function onLeave(e) { if (P && e.pointerType === 'mouse' && !P.stroke) { P.hover = null; queueDraw(); } }
  function startGesture() {
    var ids = Object.keys(P.ptrs).slice(0, 2), a = P.ptrs[ids[0]], b = P.ptrs[ids[1]];
    P.pan = null;
    P.gesture = { ids: ids, d0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, z0: P.view.zoom, vx: P.view.x, vy: P.view.y };
    P.hover = null;
    queueDraw();
  }
  function moveGesture() {
    var g = P.gesture, a = P.ptrs[g.ids[0]], b = P.ptrs[g.ids[1]];
    if (!a || !b) return;
    var d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    var z = M.clamp(g.z0 * d / g.d0, 0.5, 64);
    P.view.zoom = z;
    P.view.x = mx - (g.mx - g.vx) * (z / g.z0);
    P.view.y = my - (g.my - g.vy) * (z / g.z0);
    clampPan();
    queueDraw();
    renderZoomLabel();
  }
  function renderZoomLabel() { var zv = q('.pxs-zv'); if (zv) zv.textContent = Math.round(P.view.zoom * 100) + '%'; }
  function onWheel(e) {
    if (!P || !proj) return;
    e.preventDefault();
    var r = P.cv.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, dx = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
    var mouseWheel = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 50 && Math.abs(dy) % 1 === 0);
    if (e.ctrlKey || e.metaKey) {
      if (mouseWheel) zoomStep(dy < 0 ? 1 : -1, cx, cy);
      else zoomAt(P.view.zoom * Math.exp(-M.clamp(dy, -40, 40) * 0.01), cx, cy);   // trackpad pinch
      return;
    }
    if (mouseWheel && !e.shiftKey) { zoomStep(dy < 0 ? 1 : -1, cx, cy); return; }
    P.view.x -= e.shiftKey && !dx ? dy : dx; P.view.y -= e.shiftKey && !dx ? 0 : dy;
    clampPan(); queueDraw();
  }
  function focusPanel() {
    var a = document.activeElement;
    if (a && P.el.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  // Re-rendering replaces the focused control; keep the keyboard focus (and so Esc and the shortcuts) in the panel.
  function focusKey(scope) {
    var a = document.activeElement;
    if (!a || !scope.contains(a)) return null;
    return ['data-in', 'data-act', 'data-v', 'data-i', 'data-id'].map(function (n) {
      var v = a.getAttribute(n);
      return v == null ? '' : '[' + n + '="' + String(v).replace(/["\\]/g, '') + '"]';
    }).join('');
  }
  function refocus(key) {
    if (!P) return;
    var a = document.activeElement;
    if (a && a !== document.body && a.isConnected) return;
    var el = null;
    try { el = key ? P.el.querySelector(key) : null; } catch (e) { el = null; }
    if (el && el.disabled) el = null;
    if (!el && P.sheet) el = q('.pxs-sheet');
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) {} } else focusPanel();
  }

  // ---- clipboard & selection actions ---------------------------------------------------------------------------------------
  function copySel(cut) {
    var f = proj.frames[P.f], cel = f.cels[P.l];
    if (P.float) clip = { w: P.float.w, h: P.float.h, data: new Uint32Array(P.float.data), x: P.float.x, y: P.float.y };
    else {
      var r = P.sel || { x: 0, y: 0, w: proj.w, h: proj.h }, b = M.extract(cel, proj.w, proj.h, r);
      clip = { w: b.w, h: b.h, data: b.data, x: r.x, y: r.y };
    }
    if (cut) clearSel(true);
    else toast('Copied ' + clip.w + '×' + clip.h, 'success', 1200);
    renderOpts();
  }
  function clearSel(quiet) {
    var f = proj.frames[P.f], cel = f.cels[P.l];
    if (P.float) {
      var fl = P.float; P.float = null;
      var fi = M.frameIndex(proj, fl.fid), li = M.layerIndex(proj, fl.lid);
      if (fi >= 0 && li >= 0) pushStep({ t: 'cels', label: 'Clear', items: [{ fid: fl.fid, lid: fl.lid, before: fl.before, after: new Uint32Array(proj.frames[fi].cels[li]) }] });
      P.sel = M.normRect({ x: fl.x, y: fl.y, w: fl.w, h: fl.h }, proj.w, proj.h);
    } else if (P.sel) {
      var before = new Uint32Array(cel);
      if (M.clearRect(cel, proj.w, proj.h, P.sel)) pushStep(M.celStep(proj, P.f, P.l, before, 'Clear'));
    } else if (!quiet) return;
    renderOpts(); queueDraw();
  }
  function paste() {
    if (!clip) { toast('Nothing copied yet', 'info', 1400); return; }
    commitFloat();
    if (ui.tool !== 'select') setTool('select');
    var f = proj.frames[P.f];
    var x = M.clamp(clip.x, 0, Math.max(0, proj.w - clip.w)), y = M.clamp(clip.y, 0, Math.max(0, proj.h - clip.h));
    P.float = { x: x, y: y, w: clip.w, h: clip.h, data: new Uint32Array(clip.data), before: new Uint32Array(f.cels[P.l]), fid: f.id, lid: proj.layers[P.l].id };
    P.sel = null;
    renderOpts(); renderTop(); queueDraw();
  }
  function selTransform(kind) {
    if (!P.float && !P.sel) return;
    liftSelection();
    var fl = P.float;
    if (kind === 'h' || kind === 'v') fl.data = M.flipCel(fl.data, fl.w, fl.h, kind);
    else {
      var r = M.rotateCel(fl.data, fl.w, fl.h, 1), cx = fl.x + fl.w / 2, cy = fl.y + fl.h / 2;
      fl.data = r.data; fl.w = r.w; fl.h = r.h;
      fl.x = Math.round(cx - fl.w / 2); fl.y = Math.round(cy - fl.h / 2);
    }
    queueDraw(); renderOpts();
  }
  function nudge(dx, dy) {
    if (!P.float && !P.sel) return false;
    liftSelection();
    P.float.x += dx; P.float.y += dy;
    queueDraw();
    return true;
  }
  function selectAll() {
    commitFloat();
    if (ui.tool !== 'select') setTool('select');
    P.sel = { x: 0, y: 0, w: proj.w, h: proj.h };
    renderOpts(); queueDraw();
  }

  // ---- frames & layers actions ------------------------------------------------------------------------------------------
  function setFrame(i) {
    if (!proj.frames[i]) return;
    if (P.stroke) endStroke(false);
    commitFloat();
    P.f = i; P.sel = P.sel;
    qa('.pxs-fr').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-i') === i); });
    var fm = q('.pxs-fmeta b'); if (fm) fm.innerHTML = (i + 1) + '<i>/' + proj.frames.length + '</i>';
    var on = q('.pxs-fr.on'); if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
    paintLayerThumbs(); drawPreview(); queueDraw();
    if (P.sheet === 'frame') renderSheet();
  }
  function setLayer(i) {
    if (!proj.layers[i]) return;
    commitFloat();
    P.l = i;
    renderLayers(); queueDraw();
  }
  function frameAction(act) {
    var n = proj.frames.length;
    if (act === 'fadd') { var at = P.f + 1; if (docChange('New frame', function () { return M.addFrame(proj, at) >= 0 ? true : false; })) setFrame(at); }
    else if (act === 'fdup') { var d = P.f + 1; if (docChange('Duplicate frame', function () { return M.duplicateFrame(proj, P.f) >= 0 ? true : false; })) setFrame(d); }
    else if (act === 'fdel') { if (n > 1 && docChange('Delete frame', function () { return M.removeFrame(proj, P.f); })) setFrame(Math.min(P.f, proj.frames.length - 1)); }
    else if (act === 'fleft' || act === 'fright') {
      var to = P.f + (act === 'fleft' ? -1 : 1);
      if (to >= 0 && to < n && docChange('Move frame', function () { return M.moveFrame(proj, P.f, to); })) setFrame(to);
    }
    if (n !== proj.frames.length && proj.frames.length < 2) stopPlay();
  }
  function layerAction(act) {
    var i = P.l;
    if (act === 'ladd') { if (docChange('New layer', function () { return M.addLayer(proj, i + 1) >= 0 ? true : false; })) setLayer(i + 1); }
    else if (act === 'ldup') { if (docChange('Duplicate layer', function () { return M.duplicateLayer(proj, i) >= 0 ? true : false; })) setLayer(i + 1); }
    else if (act === 'lup') { if (docChange('Move layer', function () { return M.moveLayer(proj, i, i + 1); })) setLayer(i + 1); }
    else if (act === 'ldown') { if (docChange('Move layer', function () { return M.moveLayer(proj, i, i - 1); })) setLayer(i - 1); }
    else if (act === 'lmerge') { if (docChange('Merge layers', function () { return M.mergeDown(proj, i); })) setLayer(i - 1); }
    else if (act === 'ldel') { if (docChange('Delete layer', function () { return M.removeLayer(proj, i); })) setLayer(Math.min(i, proj.layers.length - 1)); }
  }
  function toggleLayerVis(i) {
    var L = proj.layers[i];
    if (!L) return;
    L.hidden = !L.hidden;
    P.ver++;
    scheduleSave(); renderLayers(); refreshThumbsSoon(true); queueDraw();
  }
  function renameLayer(i) {
    var L = proj.layers[i], D = dlg();
    if (!L) return;
    var p = D ? D.prompt({ title: 'Rename layer', label: 'Name', value: L.name, okLabel: 'Rename' }) : Promise.resolve(window.prompt('Layer name', L.name));
    p.then(function (v) {
      if (v == null || !P) return;
      L.name = M.cleanName(v, L.name);
      scheduleSave(); renderLayers();
    });
  }

  // ---- keyboard --------------------------------------------------------------------------------------------------------------
  function onKey(e) {
    if (!P || isMin()) return;
    var t = e.target, tag = t && t.tagName, k = e.key, mod = e.ctrlKey || e.metaKey;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();
      if (k === 'Escape') { e.preventDefault(); if (P.sheet) closeSheet(); else { t.blur(); focusPanel(); } }
      if (k === 'Enter' && t.getAttribute('data-in') === 'hex') { e.preventDefault(); t.blur(); focusPanel(); }
      return;
    }
    if ((k === ' ' || k === 'Enter') && t !== P.root && t.closest && t.closest('button,label,[role="button"]')) { e.stopPropagation(); return; }
    var done = true;
    if (k === 'Escape') {
      if (P.sheet) closeSheet();
      else if (P.stroke) endStroke(true);
      else if (P.float || P.sel) deselect();
      else { close(); }
    } else if (P.sheet) { done = false; if (k === 'Tab') return; }
    else if (mod && (k === 'z' || k === 'Z')) doUndo(e.shiftKey);
    else if (mod && (k === 'y' || k === 'Y')) doUndo(true);
    else if (mod && (k === 'c' || k === 'C')) copySel(false);
    else if (mod && (k === 'x' || k === 'X')) copySel(true);
    else if (mod && (k === 'v' || k === 'V')) { if (clip) paste(); else done = false; }
    else if (mod && (k === 'a' || k === 'A')) selectAll();
    else if (mod && (k === 'd' || k === 'D')) deselect();
    else if (mod || e.altKey) done = false;
    else if (k === 'Enter') { if (P.float || P.sel) deselect(); else done = false; }
    else if (k === 'Delete' || k === 'Backspace') clearSel(false);
    else if (k.indexOf('Arrow') === 0) {
      var s = e.shiftKey ? 8 : 1;
      done = nudge(k === 'ArrowLeft' ? -s : k === 'ArrowRight' ? s : 0, k === 'ArrowUp' ? -s : k === 'ArrowDown' ? s : 0);
    }
    else if (k === ' ') { P.space = true; P.cv.classList.add('can-pan'); }
    else if (e.shiftKey && (k === 'H' || k === 'h')) action('mx');
    else if (e.shiftKey && (k === 'V' || k === 'v')) action('my');
    else {
      var lk = k.toLowerCase();
      if (lk === 'b') setTool('pencil');
      else if (lk === 'e') setTool('eraser');
      else if (lk === 'g') { if (ui.tool === 'fill') { ui.fill = ui.fill === 'global' ? 'contig' : 'global'; saveUI(); renderOpts(); } else setTool('fill'); }
      else if (lk === 'l') setTool('shape', 'line');
      else if (lk === 'u') setTool('shape', 'rect');
      else if (lk === 'o') setTool('shape', 'ellipse');
      else if (lk === 'f') { ui.filled = !ui.filled; saveUI(); renderOpts(); }
      else if (lk === 'm' || lk === 's') setTool('select');
      else if (lk === 'i') setTool('picker');
      else if (lk === 'd') setTool('dither');
      else if (lk === 'h') setTool('pan');
      else if (lk === 'x') action('swap');
      else if (k === '1' || k === '2' || k === '3') { ui.size = +k; saveUI(); renderOpts(); queueDraw(); }
      else if (k === '[' || k === ']') { ui.size = M.clamp(ui.size + (k === ']' ? 1 : -1), 1, 3); saveUI(); renderOpts(); queueDraw(); }
      else if (k === "'" || k === '#') action('grid');
      else if (k === '+' || k === '=') zoomStep(1);
      else if (k === '-' || k === '_') zoomStep(-1);
      else if (k === '0') fitView();
      else if (k === ',') setFrame(Math.max(0, P.f - 1));
      else if (k === '.') setFrame(Math.min(proj.frames.length - 1, P.f + 1));
      else if (lk === 'p') action('play');
      else if (lk === 'k') action('onion');
      else if (k === '?') openSheet('help');
      else done = false;
    }
    if (done) { e.preventDefault(); e.stopPropagation(); }
  }
  function onKeyUp(e) {
    if (P && e.key === ' ') { P.space = false; P.cv.classList.remove('can-pan'); }
  }

  // ---- click / input dispatch -------------------------------------------------------------------------------------------------
  function onClick(e) {
    if (!P) return;
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !P.el.contains(b) || b.disabled) return;
    if (P.longPressed) { P.longPressed = false; e.preventDefault(); return; }
    var fk = focusKey(P.el), mouse = e.detail > 0 && !b.closest('.pxs-sheet');
    action(b.getAttribute('data-act'), b, e);
    // A pointer click on the main controls hands the keys back to the canvas (shortcuts, Space to pan);
    // keyboard activation keeps focus on the control.
    if (P && mouse && !P.sheet) focusPanel(); else if (P) refocus(fk);
  }
  function action(act, b, e) {
    if (!proj && act !== 'sheetx') return;
    var v = b ? b.getAttribute('data-v') : null, i = b ? +b.getAttribute('data-i') : 0;
    switch (act) {
      case 'tool': setTool(v); break;
      case 'opt': {
        var key = b.getAttribute('data-k');
        if (key === 'size' || key === 'dither') ui[key] = +v;
        else if (key === 'filled' || key === 'pickAll') ui[key] = v === 'true';
        else ui[key] = v;
        saveUI(); renderOpts(); if (key === 'shape') renderTools(); queueDraw();
        break;
      }
      case 'mx': case 'my': ui[act] = !ui[act]; saveUI(); renderOpts(); queueDraw(); break;
      case 'grid': ui.grid = !ui.grid; saveUI(); renderTop(); queueDraw(); break;
      case 'undo': doUndo(false); break;
      case 'redo': doUndo(true); break;
      case 'zin': zoomStep(1); break;
      case 'zout': zoomStep(-1); break;
      case 'fit': fitView(); break;
      case 'swap': { var t = ui.c1; if (ui.c2) { ui.c1 = ui.c2; ui.c2 = t; } else { ui.c2 = t; } saveUI(); renderColors(); renderPaletteMarks(); break; }
      case 'sw': {
        var c = +b.getAttribute('data-c');
        if (e && (e.button === 2 || e.altKey)) ui.c2 = c; else if (c) ui.c1 = c; else ui.c2 = 0;
        if (!c && !(e && (e.button === 2 || e.altKey))) toast('Transparent is set as the second color', 'info', 1400);
        saveUI(); renderColors(); renderPaletteMarks();
        if (c && (ui.tool === 'eraser' || ui.tool === 'pan' || ui.tool === 'select' || ui.tool === 'picker') && !(e && (e.button === 2 || e.altKey))) setTool('pencil');
        break;
      }
      case 'layer': {
        if (e && e.target.closest('[data-act="lvis"]')) break;
        // Click (or tap) the name of the selected layer to rename it; a double-click does the same.
        // (A short wait on a single click, so the second click of a double-click doesn't land on the dialog's backdrop.)
        if (i === P.l) {
          if (e && e.target.closest('.pxs-lname')) {
            clearTimeout(P.renT);
            if (e.detail >= 2) renameLayer(i); else P.renT = setTimeout(function () { if (P) renameLayer(i); }, 280);
          }
        } else setLayer(i);
        break;
      }
      case 'lvis': toggleLayerVis(i); break;
      case 'ladd': case 'ldup': case 'lup': case 'ldown': case 'lmerge': case 'ldel': layerAction(act); if (P.sheet === 'layers') renderSheet(); break;
      case 'frame': setFrame(i); break;
      case 'fadd': case 'fdup': case 'fdel': case 'fleft': case 'fright': frameAction(act); if (P.sheet === 'frame') renderSheet(); break;
      case 'play': if (P.playing) stopPlay(); else play(); break;
      case 'prev': if (P.playing) stopPlay(); else play(); break;
      case 'onion': ui.onion = !ui.onion; saveUI(); renderFrames(); queueDraw(); break;
      case 'selall': selectAll(); break;
      case 'copy': copySel(false); break;
      case 'cut': copySel(true); break;
      case 'paste': paste(); break;
      case 'sflipH': selTransform('h'); break;
      case 'sflipV': selTransform('v'); break;
      case 'srot': selTransform('r'); break;
      case 'sdel': clearSel(false); break;
      case 'sdone': deselect(); break;
      case 'gallery': openSheet('gallery'); break;
      case 'export': openSheet('export'); break;
      case 'import': openSheet('import'); break;
      case 'palette': openSheet('palette'); break;
      case 'layers': openSheet('layers'); break;
      case 'fset': openSheet('frame'); break;
      case 'more': moreMenu(b); break;
      default: sheetAction(act, b, e);
    }
  }
  function moreMenu(b) {
    var touchOnly = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
    var items = [
      { label: 'New project…', value: 'new', icon: ic('plus') },
      { label: 'Projects', value: 'gallery', icon: ic('gallery') },
      '-',
      { label: 'Import an image…', value: 'import', icon: ic('imp') },
      { label: 'Canvas & transform…', value: 'canvas', icon: ic('canvas') },
      { label: 'Palette…', value: 'palette', icon: ic('palette') },
      { label: 'Frame timing…', value: 'frame', icon: ic('gear') },
      { label: (ui.preview ? 'Hide' : 'Show') + ' live preview', value: 'preview', icon: ic('play') },
      { label: 'Zoom to fit', value: 'fit', icon: ic('zin'), hint: touchOnly ? '' : '0' }
    ];
    if (!touchOnly) items.push('-', { label: 'Keyboard shortcuts', value: 'help', icon: ic('keys'), hint: '?' });
    var D = dlg();
    var go = function (v) {
      if (!v || !P) return;
      if (v === 'preview') { ui.preview = !ui.preview; if (!ui.preview) stopPlay(); saveUI(); drawPreview(); return; }
      if (v === 'fit') { fitView(); return; }
      openSheet(v);
    };
    if (D && D.menu) D.menu(b, items).then(go);
    else openSheet('canvas');
  }
  function onInput(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (!k || !P) return;
    if (k === 'c1' || k === 'c2') {
      var v = M.parseHex(t.value);
      if (v < 0) return;
      ui[k] = M.px(v);
      var lab = t.parentNode;
      lab.style.background = M.hex(v); lab.classList.remove('none');
      var hx = q('.pxs-hex'); if (k === 'c1' && hx && hx !== document.activeElement) hx.value = M.hex(v);
      saveUI();
      renderPaletteMarks();
    } else if (k === 'hex') {
      var h = M.parseHex(t.value);
      if (h >= 0) { ui.c1 = M.px(h); saveUI(); qa('.pxs-c1').forEach(function (l) { l.style.background = M.hex(h); }); renderPaletteMarks(); }
    } else sheetInput(k, t, e);
  }
  function onChange(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in');
    if (!k || !P) return;
    var fk = focusKey(P.el);
    if (k === 'c1' || k === 'c2') { pushRecent(ui[k]); renderColors(); }
    else if (k === 'hex') renderColors();
    else sheetChange(k, t, e);
    if (P) refocus(fk);
  }
  function onContext(e) {
    if (!P) return;
    var sw = e.target.closest && e.target.closest('.pxs-sw');
    if (sw) { e.preventDefault(); ui.c2 = +sw.getAttribute('data-c'); saveUI(); renderColors(); renderPaletteMarks(); return; }
    if (e.target === P.cv) e.preventDefault();
  }
  // Long-press a palette swatch (touch) → second color.
  function onPanelDown(e) {
    if (!P) return;
    var sw = e.pointerType !== 'mouse' && e.target.closest ? e.target.closest('.pxs-sw') : null;
    clearTimeout(P.lpT);
    if (sw) {
      var sx = e.clientX, sy = e.clientY;
      P.lp = { x: sx, y: sy };
      P.lpT = setTimeout(function () {
        if (!P || !P.lp) return;
        ui.c2 = +sw.getAttribute('data-c'); saveUI(); renderColors(); renderPaletteMarks();
        P.longPressed = true; haptic(12);
        toast('Second color set', 'info', 1000);
      }, 480);
    }
    if (!e.target.closest('input,textarea,select,button,label,.pxs-sheet')) focusPanel();
  }
  function onPanelMove(e) { if (P && P.lp && Math.hypot(e.clientX - P.lp.x, e.clientY - P.lp.y) > 8) { clearTimeout(P.lpT); P.lp = null; } }
  function onPanelUp() { if (P) { clearTimeout(P.lpT); P.lp = null; setTimeout(function () { if (P) P.longPressed = false; }, 400); } }

  // ---- sheets ---------------------------------------------------------------------------------------------------------------
  var SHEET_TITLES = { gallery: 'Projects', 'new': 'New project', export: 'Export', 'import': 'Import an image', palette: 'Palette', canvas: 'Canvas', frame: 'Frames', help: 'Keyboard shortcuts', layers: 'Layers' };
  function openSheet(kind) {
    if (!P || !proj) return;
    if (P.stroke) endStroke(false);
    if (kind !== 'export') commitFloat();
    if (kind === 'new') P.form = { name: newDefaultProject().name, w: proj.w, h: proj.h, pal: 'current', custom: false };
    if (kind === 'import' && P.sheet !== 'import') P.imp = null;
    if (kind === 'palette') { P.palSel = -1; loadPals(); }
    if (kind === 'canvas') P.cform = { w: proj.w, h: proj.h, ax: 0.5, ay: 0.5, scope: P.cform ? P.cform.scope : 'layer' };
    if (kind === 'export') { commitFloat(); P.xcache = {}; }
    if (kind === 'gallery') loadIndex().then(function () { if (P && P.sheet === 'gallery') renderSheet(); });
    P.sheet = kind;
    renderSheet();
    if (kind === 'export') buildExport();
    if (kind === 'import' && P.imp) renderImportPreview();
  }
  function closeSheet() {
    if (!P || !P.sheet) return;
    P.sheet = null;
    q('.pxs-sheet-host').innerHTML = '';
    if (P.xurl) { try { URL.revokeObjectURL(P.xurl); } catch (e) {} P.xurl = null; }
    focusPanel();
  }
  function sheetFrame(kind, body, foot, sub) {
    return '<div class="pxs-scrim" data-act="sheetx"></div><div class="pxs-sheet pxs-sh-' + kind + '" tabindex="-1" role="dialog" aria-label="' + esc(SHEET_TITLES[kind]) + '">' +
      '<div class="pxs-sh-head"><b>' + esc(SHEET_TITLES[kind]) + '</b>' + (sub ? '<span class="pxs-sh-sub">' + sub + '</span>' : '') + '<span class="pxs-gap"></span>' +
      ib('sheetx', 'x', 'Close (Esc)', 'pxs-sm') + '</div>' +
      '<div class="pxs-sh-body">' + body + '</div>' + (foot ? '<div class="pxs-sh-foot">' + foot + '</div>' : '') + '</div>';
  }
  function renderSheet() {
    if (!P || !P.sheet) return;
    var k = P.sheet, host = q('.pxs-sheet-host'), keep = host.querySelector('.pxs-sh-body');
    var st = keep ? keep.scrollTop : 0, h, fk = focusKey(host);
    if (k === 'gallery') h = galleryHTML();
    else if (k === 'new') h = newHTML();
    else if (k === 'export') h = exportHTML();
    else if (k === 'import') h = importHTML();
    else if (k === 'palette') h = paletteHTML();
    else if (k === 'canvas') h = canvasHTML();
    else if (k === 'frame') h = frameHTML();
    else if (k === 'help') h = sheetFrame('help', '<div class="pxs-keys">' + SHORTCUTS.map(function (s) { return '<span class="pxs-kk">' + esc(s[0]) + '</span><span>' + esc(s[1]) + '</span>'; }).join('') + '</div>');
    else if (k === 'layers') h = sheetFrame('layers', '<div class="pxs-layers">' + layerRows() + '</div>', '', proj.layers.length + ' / ' + M.MAX_LAYERS);
    host.innerHTML = h;
    var nb = host.querySelector('.pxs-sh-body');
    if (nb && keep) nb.scrollTop = st;
    if (fk !== null) refocus(fk);
    if (k === 'layers') paintLayerThumbs();
    if (k === 'export' && P.xurl) showExportPreview();
    if (k === 'import') renderImportPreview();
  }
  function chip(act, v, label, on, extra) {
    return '<button type="button" class="pxs-chip' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(v) + '"' + (extra || '') + '>' + label + '</button>';
  }
  function field(label, inner, hint) {
    return '<div class="pxs-field"><span class="pxs-lbl">' + label + '</span><div class="pxs-frow">' + inner + '</div>' + (hint ? '<div class="pxs-hint2">' + hint + '</div>' : '') + '</div>';
  }

  // gallery
  function galleryHTML() {
    var cards = index.map(function (e) {
      var on = proj && e.id === proj.id;
      return '<div class="pxs-card' + (on ? ' on' : '') + '" data-act="openp" data-id="' + esc(e.id) + '" role="button" tabindex="0" aria-label="Open ' + esc(e.name) + '">' +
        '<span class="pxs-cth">' + (e.t ? '<img alt="" src="' + esc(e.t) + '">' : '') + '</span>' +
        '<span class="pxs-cinfo"><b title="' + esc(e.name) + '">' + esc(e.name) + '</b><span>' + e.w + '×' + e.h + ' · ' + e.n + (e.n === 1 ? ' frame' : ' frames') + '</span><span>' + (on ? 'Open now' : esc(ago(e.m || 0))) + '</span></span>' +
        '<button type="button" class="pxs-ib pxs-sm" data-act="pmenu" data-id="' + esc(e.id) + '" title="Rename, duplicate or delete" aria-label="More for ' + esc(e.name) + '">' + ic('more') + '</button></div>';
    }).join('');
    return sheetFrame('gallery', '<div class="pxs-cards">' + (cards || '<div class="pxs-empty">No saved projects yet</div>') + '</div>',
      '<span class="pxs-hint2">Projects are kept on this device.</span><span class="pxs-gap"></span><button type="button" class="pxs-btn pxs-pri" data-act="newp">' + ic('plus') + 'New project</button>',
      index.length + (index.length === 1 ? ' project' : ' projects'));
  }
  function projectMenu(b, id) {
    var D = dlg(), e = null;
    index.forEach(function (x) { if (x.id === id) e = x; });
    if (!e) return;
    var items = [{ label: 'Rename…', value: 'rename', icon: ic('pencil') }, { label: 'Duplicate', value: 'dup', icon: ic('dup') }, '-', { label: 'Delete…', value: 'del', icon: ic('trash'), danger: true }];
    var go = function (v) {
      if (!v || !P) return;
      if (v === 'rename') renameProject(e);
      else if (v === 'dup') duplicateProject(e);
      else if (v === 'del') deleteProject(e);
    };
    if (D && D.menu) D.menu(b, items).then(go); else go(window.confirm('Delete “' + e.name + '”?') ? 'del' : null);
  }
  function withProject(id) {
    if (proj && proj.id === id) return flushSave().then(function () { return proj; });
    return readProject(id);
  }
  function renameProject(e) {
    var D = dlg();
    var p = D ? D.prompt({ title: 'Rename project', label: 'Name', value: e.name, okLabel: 'Rename' }) : Promise.resolve(window.prompt('Project name', e.name));
    p.then(function (v) {
      if (v == null || !P) return;
      var name = M.cleanName(v, e.name);
      return withProject(e.id).then(function (p2) {
        if (!p2) return;
        p2.name = name; p2.modified = Date.now();
        return writeProject(p2).then(function () { if (P) { renderTop(); if (P.sheet === 'gallery') renderSheet(); } });
      });
    });
  }
  function duplicateProject(e) {
    withProject(e.id).then(function (p2) {
      if (!p2) return;
      var c = M.cloneProject(p2, null, p2.name + ' copy');
      c.created = c.modified = Date.now();
      return writeProject(c).then(function () { if (P && P.sheet === 'gallery') renderSheet(); toast('Duplicated “' + p2.name + '”', 'success', 1600); });
    });
  }
  function deleteProject(e) {
    var D = dlg();
    var ask = D ? D.confirm({ title: 'Delete project?', message: '“' + e.name + '” and its frames will be removed from this device. This can’t be undone.', okLabel: 'Delete', danger: true }) : Promise.resolve(window.confirm('Delete “' + e.name + '”?'));
    ask.then(function (ok) {
      if (!ok || !P) return;
      index = index.filter(function (x) { return x.id !== e.id; });
      delete hist[e.id];
      var rm = Promise.resolve().then(function () { return idb().remove(PROJ_KEY + e.id); }).catch(function () {}).then(saveIndex);
      if (proj && proj.id === e.id) {
        clearTimeout(saveT); saveT = 0;
        rm.then(function () { return index[0] ? readProject(index[0].id) : null; }).then(function (p2) {
          var np = p2 || newDefaultProject();
          setProject(np);
          if (!p2) saveNow();
          if (P && P.sheet === 'gallery') renderSheet();
        });
      } else rm.then(function () { if (P && P.sheet === 'gallery') renderSheet(); });
    });
  }

  // new project
  function newHTML() {
    var f = P.form, sizes = M.SIZE_PRESETS.map(function (s) { return chip('nsize', s, s + '×' + s, !f.custom && f.w === s && f.h === s); }).join('');
    var palChips = chip('npal', 'current', 'This project’s', f.pal === 'current') + M.PALETTES.map(function (p) { return chip('npal', p.id, esc(p.name), f.pal === p.id); }).join('') +
      pals.pals.map(function (p) { return chip('npal', 'c:' + p.id, esc(p.name), f.pal === 'c:' + p.id); }).join('');
    var body = field('Name', '<input class="pxs-in" data-in="nname" value="' + esc(f.name) + '" maxlength="60" spellcheck="false">') +
      field('Size', sizes + chip('ncustom', '1', 'Custom', f.custom)) +
      (f.custom ? field('Custom size', '<input class="pxs-in pxs-num" type="number" inputmode="numeric" min="' + M.MIN_SIZE + '" max="' + M.MAX_SIZE + '" data-in="nw" value="' + f.w + '" aria-label="Width"><span class="pxs-x">×</span><input class="pxs-in pxs-num" type="number" inputmode="numeric" min="' + M.MIN_SIZE + '" max="' + M.MAX_SIZE + '" data-in="nh" value="' + f.h + '" aria-label="Height">', M.MIN_SIZE + ' to ' + M.MAX_SIZE + ' pixels each way') : '') +
      field('Palette', palChips);
    return sheetFrame('new', body, '<span class="pxs-gap"></span><button type="button" class="pxs-btn" data-act="sheetx">Cancel</button><button type="button" class="pxs-btn pxs-pri" data-act="create">' + ic('check') + 'Create</button>');
  }
  function createProject() {
    var f = P.form, pal;
    if (f.pal === 'current') pal = proj.palette.slice();
    else if (f.pal.indexOf('c:') === 0) { pals.pals.forEach(function (p) { if ('c:' + p.id === f.pal) pal = M.paletteInts(p.colors); }); }
    else pal = M.paletteInts(M.paletteById(f.pal).colors);
    var np = M.newProject({ w: f.w, h: f.h, name: f.name, palette: pal || proj.palette });
    commitFloat();
    flushSave().then(function () {
      setProject(np);
      saveNow();
      closeSheet();
    });
  }

  // canvas & transform
  function canvasHTML() {
    var c = P.cform, anchors = '';
    for (var y = 0; y < 3; y++) for (var x = 0; x < 3; x++) {
      var on = c.ax === x / 2 && c.ay === y / 2;
      anchors += '<button type="button" class="pxs-anc' + (on ? ' on' : '') + '" data-act="canchor" data-v="' + x + ',' + y + '" aria-label="Anchor ' + ['top', 'middle', 'bottom'][y] + ' ' + ['left', 'center', 'right'][x] + '"></button>';
    }
    var scope = c.scope;
    var body = field('Resize the canvas', '<input class="pxs-in pxs-num" type="number" inputmode="numeric" min="' + M.MIN_SIZE + '" max="' + M.MAX_SIZE + '" data-in="cw" value="' + c.w + '" aria-label="Width"><span class="pxs-x">×</span>' +
        '<input class="pxs-in pxs-num" type="number" inputmode="numeric" min="' + M.MIN_SIZE + '" max="' + M.MAX_SIZE + '" data-in="ch" value="' + c.h + '" aria-label="Height"><span class="pxs-anchors" role="group" aria-label="Anchor">' + anchors + '</span>' +
        '<button type="button" class="pxs-btn" data-act="cresize"' + (c.w === proj.w && c.h === proj.h ? ' disabled' : '') + '>Resize</button>',
        'Now ' + proj.w + '×' + proj.h + '. The anchor keeps that side in place; pixels outside the new size are cut.') +
      field('Transform', chip('cscope', 'layer', 'This layer, this frame', scope === 'layer') + chip('cscope', 'all', 'Whole sprite', scope === 'all')) +
      '<div class="pxs-frow pxs-tgrid">' +
        '<button type="button" class="pxs-btn" data-act="tflipH">' + ic('flipH') + 'Flip horizontally</button>' +
        '<button type="button" class="pxs-btn" data-act="tflipV">' + ic('flipV') + 'Flip vertically</button>' +
        '<button type="button" class="pxs-btn" data-act="trotCW">' + ic('rotCW') + 'Rotate 90°</button>' +
        '<button type="button" class="pxs-btn" data-act="trotCCW">' + ic('rotCCW') + 'Rotate −90°</button>' +
        '<button type="button" class="pxs-btn" data-act="trot180">' + ic('rotCW') + 'Rotate 180°</button>' +
      '</div>' +
      field('Shift, wrapping around', '<button type="button" class="pxs-btn" data-act="tshift" data-v="-1,0" aria-label="Shift left">' + ic('left') + '</button>' +
        '<button type="button" class="pxs-btn" data-act="tshift" data-v="1,0" aria-label="Shift right">' + ic('right') + '</button>' +
        '<button type="button" class="pxs-btn" data-act="tshift" data-v="0,-1" aria-label="Shift up">' + ic('up') + '</button>' +
        '<button type="button" class="pxs-btn" data-act="tshift" data-v="0,1" aria-label="Shift down">' + ic('down') + '</button>',
        scope === 'all' ? 'Every layer of every frame' : 'Layer “' + esc(proj.layers[P.l].name) + '” on frame ' + (P.f + 1)) +
      (scope === 'layer' && proj.w !== proj.h ? '<div class="pxs-hint2">On a non-square canvas a quarter turn of one layer is cropped to the canvas.</div>' : '');
    return sheetFrame('canvas', body, '', proj.w + '×' + proj.h);
  }
  function transform(kind, v) {
    var scope = P.cform.scope;
    if (scope === 'all') {
      docChange('Transform', function () {
        if (kind === 'flipH') M.flipAll(proj, 'h');
        else if (kind === 'flipV') M.flipAll(proj, 'v');
        else if (kind === 'rotCW') M.rotateAll(proj, 1);
        else if (kind === 'rotCCW') M.rotateAll(proj, -1);
        else if (kind === 'rot180') M.rotateAll(proj, 2);
        else if (kind === 'shift') M.shiftAll(proj, v[0], v[1]);
      }, { refit: kind === 'rotCW' || kind === 'rotCCW' });
      P.cform.w = proj.w; P.cform.h = proj.h;
    } else {
      var f = proj.frames[P.f], cel = f.cels[P.l], before = new Uint32Array(cel), out;
      if (kind === 'flipH') out = M.flipCel(cel, proj.w, proj.h, 'h');
      else if (kind === 'flipV') out = M.flipCel(cel, proj.w, proj.h, 'v');
      else if (kind === 'rotCW') out = M.rotateInPlace(cel, proj.w, proj.h, 1);
      else if (kind === 'rotCCW') out = M.rotateInPlace(cel, proj.w, proj.h, -1);
      else if (kind === 'rot180') out = M.rotateInPlace(cel, proj.w, proj.h, 2);
      else if (kind === 'shift') out = M.shiftCel(cel, proj.w, proj.h, v[0], v[1]);
      cel.set(out);
      pushStep(M.celStep(proj, P.f, P.l, before, 'Transform'));
    }
    renderSheet();
  }

  // frames sheet
  function frameHTML() {
    var f = proj.frames[P.f], n = proj.frames.length;
    var body = field('Frame ' + (P.f + 1) + ' of ' + n,
        '<button type="button" class="pxs-btn" data-act="fleft"' + (P.f <= 0 ? ' disabled' : '') + '>' + ic('left') + 'Move</button>' +
        '<button type="button" class="pxs-btn" data-act="fright"' + (P.f >= n - 1 ? ' disabled' : '') + '>Move' + ic('right') + '</button>' +
        '<button type="button" class="pxs-btn" data-act="fdup"' + (n >= M.MAX_FRAMES ? ' disabled' : '') + '>' + ic('dup') + 'Duplicate</button>' +
        '<button type="button" class="pxs-btn pxs-danger" data-act="fdel"' + (n <= 1 ? ' disabled' : '') + '>' + ic('trash') + 'Delete</button>') +
      field('This frame’s delay', '<input class="pxs-in pxs-num" type="number" inputmode="numeric" min="0" max="' + M.MAX_DELAY + '" step="10" data-in="fdelay" value="' + (f.delay || '') + '" placeholder="' + Math.round(1000 / proj.fps) + '" aria-label="Delay in milliseconds"><span class="pxs-x">ms</span>' +
        chip('fdelay0', '0', 'Use the sprite’s speed', !f.delay), 'Leave empty to follow the frames-per-second below.') +
      field('Speed', '<input class="pxs-in pxs-num" type="number" inputmode="numeric" min="' + M.MIN_FPS + '" max="' + M.MAX_FPS + '" data-in="fps" value="' + proj.fps + '" aria-label="Frames per second"><span class="pxs-x">fps</span>' +
        '<span class="pxs-stat"><span class="pxs-lbl">Length</span><b>' + (M.totalDuration(proj) / 1000).toFixed(2) + ' s</b></span>') +
      field('Onion skin', chip('onionT', '1', ui.onion ? 'On' : 'Off', ui.onion) + chip('onPrev', '1', '<i class="pxs-dot pxs-dot-p"></i>Previous frame', ui.onPrev) + chip('onNext', '1', '<i class="pxs-dot pxs-dot-n"></i>Next frame', ui.onNext));
    return sheetFrame('frame', body, '', n + (n === 1 ? ' frame' : ' frames'));
  }

  // help & layers handled inline in renderSheet

  // palette sheet
  function paletteHTML() {
    var sel = P.palSel, cur = proj.palette;
    var grid = cur.map(function (c, i) {
      return '<button type="button" class="pxs-sw pxs-psw' + (i === sel ? ' sel' : '') + '" data-act="psel" data-i="' + i + '" style="background:' + M.hex(c) + '" title="' + M.hex(c) + '" aria-label="' + M.hex(c) + '"></button>';
    }).join('');
    var edit = sel >= 0 && sel < cur.length ?
      '<div class="pxs-frow pxs-pedit"><label class="pxs-cedit" style="background:' + M.hex(cur[sel]) + '"><input type="color" data-in="pcol" value="' + M.hex(cur[sel]) + '" aria-label="Edit color"></label>' +
      '<input class="pxs-in pxs-hexin" data-in="phex" value="' + M.hex(cur[sel]) + '" maxlength="7" spellcheck="false" aria-label="Hex">' +
      '<button type="button" class="pxs-btn" data-act="puse">Use</button>' +
      '<button type="button" class="pxs-btn" data-act="pleft" aria-label="Move left"' + (sel <= 0 ? ' disabled' : '') + '>' + ic('left') + '</button>' +
      '<button type="button" class="pxs-btn" data-act="pright" aria-label="Move right"' + (sel >= cur.length - 1 ? ' disabled' : '') + '>' + ic('right') + '</button>' +
      '<button type="button" class="pxs-btn pxs-danger" data-act="pdel">' + ic('trash') + 'Remove</button></div>' :
      '<div class="pxs-hint2">Tap a swatch to edit, move or remove it.</div>';
    var lib = M.PALETTES.map(function (p) { return palRow(p.id, p.name, M.paletteInts(p.colors), false); }).join('') +
      pals.pals.map(function (p) { return palRow('c:' + p.id, p.name, M.paletteInts(p.colors), true); }).join('');
    var body = field('This project · ' + cur.length + ' colors', '<div class="pxs-pgrid">' + grid + '</div>') + edit +
      '<div class="pxs-frow">' +
        '<button type="button" class="pxs-btn" data-act="padd">' + ic('plus') + 'Add main color</button>' +
        '<button type="button" class="pxs-btn" data-act="pused">Add colors in the sprite</button>' +
        '<button type="button" class="pxs-btn" data-act="psort">Sort by brightness</button>' +
        '<button type="button" class="pxs-btn" data-act="pextract">' + ic('imp') + 'From an image…</button>' +
      '</div>' +
      field('Load a palette', '<div class="pxs-plib">' + lib + '</div>', 'Loading replaces this project’s palette; the drawing keeps its colors.') +
      '<input type="file" accept="image/*" class="pxs-file" data-in="pfile" hidden>';
    return sheetFrame('palette', body, '<span class="pxs-hint2">Custom palettes follow your account.</span><span class="pxs-gap"></span><button type="button" class="pxs-btn pxs-pri" data-act="psave">' + ic('check') + 'Save as custom…</button>', esc(palName()));
  }
  function palRow(id, name, cols, custom) {
    return '<div class="pxs-prow"><button type="button" class="pxs-pload" data-act="pload" data-v="' + esc(id) + '"><b>' + esc(name) + '</b><span class="pxs-pstrip">' +
      cols.slice(0, 32).map(function (c) { return '<i style="background:' + M.hex(c) + '"></i>'; }).join('') + '</span><span class="pxs-pn">' + cols.length + '</span></button>' +
      (custom ? ib('pdelc', 'trash', 'Delete this custom palette', 'pxs-sm', ' data-v="' + esc(id) + '"') : '') + '</div>';
  }
  function setPalette(list) {
    proj.palette = list.slice(0, 256);
    scheduleSave();
    renderPalette();
    if (P.sheet === 'palette') renderSheet();
  }
  function paletteAction(act, b) {
    var cur = proj.palette.slice(), sel = P.palSel;
    if (act === 'psel') { P.palSel = +b.getAttribute('data-i') === sel ? -1 : +b.getAttribute('data-i'); renderSheet(); return; }
    if (act === 'puse') { ui.c1 = M.px(cur[sel]); saveUI(); renderColors(); renderPaletteMarks(); return; }
    if (act === 'pdel') { cur.splice(sel, 1); P.palSel = Math.min(sel, cur.length - 1); setPalette(cur); return; }
    if (act === 'pleft' || act === 'pright') {
      var to = sel + (act === 'pleft' ? -1 : 1);
      if (to < 0 || to >= cur.length) return;
      cur.splice(to, 0, cur.splice(sel, 1)[0]); P.palSel = to; setPalette(cur); return;
    }
    if (act === 'padd') {
      var c = M.rgbOf(ui.c1);
      if (cur.indexOf(c) >= 0) { toast('Already in the palette', 'info', 1200); P.palSel = cur.indexOf(c); renderSheet(); return; }
      if (cur.length >= 256) { toast('A palette holds up to 256 colors', 'info'); return; }
      cur.push(c); P.palSel = cur.length - 1; setPalette(cur); return;
    }
    if (act === 'pused') {
      var used = M.sortByLuma(M.usedColors(proj)), added = 0;
      used.forEach(function (u) { if (cur.indexOf(u) < 0 && cur.length < 256) { cur.push(u); added++; } });
      toast(added ? 'Added ' + added + (added === 1 ? ' color' : ' colors') : 'Every color in the sprite is already here', 'info', 1600);
      if (added) setPalette(cur);
      return;
    }
    if (act === 'psort') { P.palSel = -1; setPalette(M.sortByLuma(cur)); return; }
    if (act === 'pextract') { var fi = q('[data-in="pfile"]'); if (fi) fi.click(); return; }
    if (act === 'pload') {
      var id = b.getAttribute('data-v'), list = null;
      if (id.indexOf('c:') === 0) pals.pals.forEach(function (p) { if ('c:' + p.id === id) list = M.paletteInts(p.colors); });
      else { var bp = M.paletteById(id); if (bp) list = M.paletteInts(bp.colors); }
      if (list) { P.palSel = -1; setPalette(list); toast('Palette loaded', 'success', 1000); }
      return;
    }
    if (act === 'pdelc') {
      var cid = b.getAttribute('data-v').slice(2);
      pals.pals = pals.pals.filter(function (p) { return p.id !== cid; });
      pals.gone[cid] = nowS();
      persistPals(); renderSheet(); return;
    }
    if (act === 'psave') {
      var D = dlg();
      var ask = D ? D.prompt({ title: 'Save palette', label: 'Name', value: proj.name + ' colors', okLabel: 'Save' }) : Promise.resolve(window.prompt('Palette name', proj.name + ' colors'));
      ask.then(function (v) {
        if (v == null || !P) return;
        if (!proj.palette.length) { toast('The palette is empty', 'info'); return; }
        pals.pals.push({ id: M.uid().slice(0, 12), name: M.cleanName(v, 'Palette'), colors: proj.palette.map(M.hex), u: nowS() });
        persistPals();
        toast('Palette saved', 'success', 1200);
        if (P.sheet === 'palette') renderSheet(); renderPalette();
      });
    }
  }

  // ---- image loading (import + palette extraction) -------------------------------------------------------------------------------
  function readImage(file, maxSide) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('Not an image')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = Math.min(1, maxSide / Math.max(w, h));
          var W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
          var c = document.createElement('canvas'); c.width = W; c.height = H;
          var x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
          x.drawImage(img, 0, 0, W, H);
          var d = x.getImageData(0, 0, W, H);
          URL.revokeObjectURL(url);
          resolve({ rgba: d.data, w: W, h: H, name: file.name || 'image', srcW: w, srcH: h });
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
      img.src = url;
    });
  }
  function importHTML() {
    var im = P.imp;
    var body = '<div class="pxs-imp">' +
      '<label class="pxs-btn pxs-pick">' + ic('imp') + (im ? 'Choose another image…' : 'Choose an image…') + '<input type="file" accept="image/*" data-in="ifile" hidden></label>' +
      (im ? '<span class="pxs-hint2">' + esc(im.name) + ' · ' + im.srcW + '×' + im.srcH + '</span>' : '<span class="pxs-hint2">or drop one on the canvas. PNG, JPEG, GIF (first frame) or WebP.</span>') + '</div>' +
      (im ? '<div class="pxs-iprev"><canvas class="pxs-ipcv"></canvas><span class="pxs-icap"></span></div>' : '') +
      field('Fit', chip('iFit', 'fit', 'Fit', ui.iFit === 'fit') + chip('iFit', 'fill', 'Fill', ui.iFit === 'fill') + chip('iFit', 'stretch', 'Stretch', ui.iFit === 'stretch'),
        ui.iFit === 'fit' ? 'The whole image, with empty space around it.' : ui.iFit === 'fill' ? 'Covers the canvas; the edges are cropped.' : 'Squeezed to the canvas shape.') +
      field('Colors', chip('iColors', 'palette', 'This palette', ui.iColors === 'palette') + chip('iColors', 'extract', 'New palette from the image', ui.iColors === 'extract') + chip('iColors', 'exact', 'Exact colors', ui.iColors === 'exact')) +
      (ui.iColors === 'extract' ? field('How many colors', [4, 8, 16, 32, 64].map(function (n) { return chip('iN', n, String(n), ui.iN === n); }).join(''), 'Replaces the project’s palette.') : '') +
      field('Dithering', chip('iDither', 'none', 'None', ui.iDither === 'none') + chip('iDither', 'ordered', 'Ordered', ui.iDither === 'ordered') + chip('iDither', 'diffusion', 'Diffusion', ui.iDither === 'diffusion')) +
      field('Put it on', chip('iInto', 'layer', 'A new layer', ui.iInto === 'layer', proj.layers.length >= M.MAX_LAYERS ? ' disabled' : '') + chip('iInto', 'replace', 'This layer', ui.iInto === 'replace') + chip('iInto', 'frame', 'A new frame', ui.iInto === 'frame', proj.frames.length >= M.MAX_FRAMES ? ' disabled' : ''));
    return sheetFrame('import', body, '<span class="pxs-gap"></span><button type="button" class="pxs-btn" data-act="sheetx">Cancel</button><button type="button" class="pxs-btn pxs-pri" data-act="idoit"' + (im ? '' : ' disabled') + '>' + ic('check') + 'Import</button>', proj.w + '×' + proj.h);
  }
  function importPalette() {
    if (ui.iColors === 'exact') return [];
    if (ui.iColors === 'extract') return M.extractPalette(P.imp.rgba, ui.iN);
    return proj.palette.length ? proj.palette : M.extractPalette(P.imp.rgba, 16);
  }
  function importResult() {
    var im = P.imp, pal = importPalette();
    var key = [ui.iFit, ui.iColors, ui.iN, ui.iDither, proj.w, proj.h, pal.length, im.stamp].join('|');
    if (im.cache && im.cache.key === key) return im.cache;
    var cel = M.importImage(im.rgba, im.w, im.h, proj.w, proj.h, { fit: ui.iFit, palette: pal, dither: ui.iDither });
    im.cache = { key: key, cel: cel, pal: pal };
    return im.cache;
  }
  function renderImportPreview() {
    if (!P || !P.imp || P.sheet !== 'import') return;
    var cv = q('.pxs-ipcv');
    if (!cv) return;
    var r = importResult();
    paintThumb(cv, r.cel, proj.w, proj.h);
    var cap = q('.pxs-icap');
    if (cap) {
      var n = new Set(); for (var i = 0; i < r.cel.length; i++) if (r.cel[i]) n.add(r.cel[i]);
      cap.textContent = proj.w + '×' + proj.h + ' · ' + n.size + (n.size === 1 ? ' color' : ' colors');
    }
  }
  function loadImportFile(file) {
    readImage(file, 768).then(function (im) {
      if (!P) return;
      im.stamp = Date.now();
      if (P.sheet !== 'import') openSheet('import');
      P.imp = im;
      renderSheet();
    }, function (err) { toast((err && err.message) || 'Could not read that image', 'error', 2400); });
  }
  function doImport() {
    if (!P.imp) return;
    var r = importResult(), into = ui.iInto;
    if (into === 'layer' && proj.layers.length >= M.MAX_LAYERS) into = 'replace';
    if (into === 'frame' && proj.frames.length >= M.MAX_FRAMES) into = 'replace';
    if (ui.iColors === 'extract') proj.palette = r.pal.slice();
    if (into === 'replace') {
      var cel = proj.frames[P.f].cels[P.l], before = new Uint32Array(cel);
      cel.set(r.cel);
      pushStep(M.celStep(proj, P.f, P.l, before, 'Import'));
    } else if (into === 'layer') {
      var at = P.l + 1;
      docChange('Import', function () { M.addLayer(proj, at, 'Image'); proj.frames[P.f].cels[at] = new Uint32Array(r.cel); });
      P.l = at;
    } else {
      var fat = P.f + 1;
      docChange('Import', function () { M.addFrame(proj, fat); proj.frames[fat].cels[P.l] = new Uint32Array(r.cel); });
      P.f = fat;
    }
    P.imp = null;
    closeSheet();
    renderAll();
    toast('Image imported', 'success', 1400);
  }

  // ---- export ---------------------------------------------------------------------------------------------------------------------
  function exportLimits(kind) {
    var n = proj.frames.length;
    if (kind === 'gif') return M.maxScale(proj.w, proj.h, 32, GIF_SIDE, GIF_AREA);
    if (kind === 'sheet') {
      var L = M.sheetLayout(n, proj.w, proj.h, ui.xSheet);
      return M.maxScale(L.width, L.height, 32, SHEET_SIDE, SHEET_AREA);
    }
    return M.maxScale(proj.w, proj.h, 32, PNG_SIDE);
  }
  function exportScale() { return Math.max(1, Math.min(ui.xScale, exportLimits(ui.xKind))); }
  function exportHTML() {
    var kind = ui.xKind, max = exportLimits(kind), s = exportScale();
    var scales = SCALES.map(function (v) { return chip('xScale', v, v + '×', s === v, v > max ? ' disabled' : ''); }).join('');
    var acts;
    if (kind === 'png') acts = '<button type="button" class="pxs-btn pxs-pri" data-act="xinsert">' + ic('note') + 'Insert into note</button><button type="button" class="pxs-btn" data-act="xcopy">' + ic('copy') + 'Copy</button><button type="button" class="pxs-btn" data-act="xdl">' + ic('imp') + 'Download</button>';
    else if (kind === 'sheet') acts = '<button type="button" class="pxs-btn pxs-pri" data-act="xdl">' + ic('imp') + 'Download PNG</button><button type="button" class="pxs-btn" data-act="xjson">' + ic('file') + 'Download JSON</button><button type="button" class="pxs-btn" data-act="xjsoncopy">' + ic('copy') + 'Copy JSON</button><button type="button" class="pxs-btn" data-act="xinsert">' + ic('note') + 'Insert</button>';
    else acts = '<button type="button" class="pxs-btn pxs-pri" data-act="xattach">' + ic('note') + 'Attach to note</button><button type="button" class="pxs-btn" data-act="xdl">' + ic('imp') + 'Download</button>' + (gifCopyOK() ? '<button type="button" class="pxs-btn" data-act="xcopy">' + ic('copy') + 'Copy</button>' : '');
    var hint = kind === 'png' ? 'The current frame, visible layers. Inserting enlarges it to ' + insertScale() + '× so the note’s image compression keeps the edges crisp.'
      : kind === 'sheet' ? 'Every frame, left to right' + (ui.xSheet === 'grid' ? ' in rows' : '') + '. The JSON lists each frame’s rectangle and duration.'
      : 'Every frame with its delay, looping. Attached as a file so the animation is kept (an inline image would be a still).';
    var body = '<div class="pxs-frow">' + chip('xKind', 'png', 'PNG', kind === 'png') + chip('xKind', 'sheet', 'Sprite sheet', kind === 'sheet') + chip('xKind', 'gif', 'Animated GIF', kind === 'gif') + '</div>' +
      field('Scale', scales, max < 32 ? 'Up to ' + max + '× for this size.' : '') +
      (kind === 'sheet' ? field('Layout', chip('xSheet', 'strip', 'One row', ui.xSheet === 'strip') + chip('xSheet', 'grid', 'Grid', ui.xSheet === 'grid')) : '') +
      '<div class="pxs-xprev"><div class="pxs-xbox"><img class="pxs-ximg" alt="Export preview"></div><div class="pxs-xinfo"><span class="pxs-lbl">Output</span><b class="pxs-xdim">…</b><span class="pxs-xsize"></span></div></div>' +
      '<div class="pxs-hint2">' + hint + '</div>';
    return sheetFrame('export', body, '<div class="pxs-xacts">' + acts + '</div>', esc(proj.name));
  }
  function gifCopyOK() { try { return !!(window.ClipboardItem && ClipboardItem.supports && ClipboardItem.supports('image/gif')); } catch (e) { return false; } }
  function insertScale() { return Math.max(1, Math.min(32, Math.floor(INSERT_SIDE / Math.max(proj.w, proj.h)))); }
  function loadGif() {
    if (window.__cadePixelGif) return Promise.resolve(window.__cadePixelGif);
    if (!loadGif.p) {
      loadGif.p = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = BASE + 'pixel-gif.js';
        s.onload = function () { if (window.__cadePixelGif) res(window.__cadePixelGif); else { loadGif.p = null; rej(new Error('GIF encoder missing')); } };
        s.onerror = function () { loadGif.p = null; rej(new Error('The GIF encoder could not load (offline?)')); };
        document.head.appendChild(s);
      });
    }
    return loadGif.p;
  }
  // → Promise<{ blob, w, h, json? }>
  function renderExport(kind, scale) {
    var key = kind + ':' + scale + ':' + ui.xSheet + ':' + P.ver + ':' + P.f;
    if (P.xcache[key]) return P.xcache[key];
    var pr;
    if (kind === 'png') {
      var cv = celCanvas(frameComposite(P.f), proj.w, proj.h, scale);
      pr = canvasBlob(cv).then(function (b) { return { blob: b, w: cv.width, h: cv.height }; });
    } else if (kind === 'sheet') {
      var fw = proj.w * scale, fh = proj.h * scale, L = M.sheetLayout(proj.frames.length, fw, fh, ui.xSheet);
      var sc = document.createElement('canvas'); sc.width = L.width; sc.height = L.height;
      var x = sc.getContext('2d'); x.imageSmoothingEnabled = false;
      proj.frames.forEach(function (_, i) { x.drawImage(celCanvas(frameComposite(i), proj.w, proj.h), L.rects[i].x, L.rects[i].y, fw, fh); });
      var json = M.sheetJSON(proj, L, scale, slug(proj.name) + '-sheet.png');
      pr = canvasBlob(sc).then(function (b) { return { blob: b, w: L.width, h: L.height, json: json }; });
    } else {
      // Let “Working…” paint before the (main-thread) encode of a long animation.
      pr = loadGif().then(function (G) {
        return new Promise(function (res) { requestAnimationFrame(function () { setTimeout(function () { res(G); }, 0); }); });
      }).then(function (G) {
        if (!P) throw new Error('Closed');
        var data = M.gifFrames(proj, { scale: scale });
        var bytes = G.encode(data);
        return { blob: new Blob([bytes], { type: 'image/gif' }), w: data.width, h: data.height };
      });
    }
    P.xcache[key] = pr;
    pr.catch(function () { if (P) delete P.xcache[key]; });
    return pr;
  }
  function buildExport() {
    if (!P || P.sheet !== 'export') return;
    var kind = ui.xKind, s = exportScale(), token = (P.xtok = (P.xtok || 0) + 1);
    var dim = q('.pxs-xdim'); if (dim) dim.textContent = 'Working…';
    renderExport(kind, s).then(function (r) {
      if (!P || P.sheet !== 'export' || token !== P.xtok) return;
      if (!r.blob) throw new Error('Could not render the image');
      if (P.xurl) { try { URL.revokeObjectURL(P.xurl); } catch (e) {} }
      P.xurl = URL.createObjectURL(r.blob);
      P.xres = r;
      showExportPreview();
    }).catch(function (err) {
      if (!P || token !== P.xtok) return;
      var d = q('.pxs-xdim'); if (d) d.textContent = (err && err.message) || 'Export failed';
    });
  }
  function showExportPreview() {
    var img = q('.pxs-ximg'), r = P.xres;
    if (!img || !r) return;
    img.src = P.xurl;
    var box = q('.pxs-xbox'), bw = box.clientWidth || 240, bh = box.clientHeight || 180;
    var s = Math.min(bw / r.w, bh / r.h, 1 * Math.max(1, Math.floor(Math.min(bw / r.w, bh / r.h))));
    img.style.width = Math.max(1, Math.round(r.w * s)) + 'px'; img.style.height = Math.max(1, Math.round(r.h * s)) + 'px';
    var nf = ui.xKind === 'png' ? 0 : proj.frames.length;
    q('.pxs-xdim').textContent = r.w + '×' + r.h;
    q('.pxs-xsize').textContent = (nf ? nf + (nf === 1 ? ' frame · ' : ' frames · ') : '') + fmtBytes(r.blob.size);
  }
  function exportName(ext) { return slug(proj.name) + (ui.xKind === 'sheet' && ext !== 'gif' ? '-sheet' : '') + '.' + ext; }
  function exportAction(act) {
    var kind = ui.xKind, s = exportScale();
    if (act === 'xinsert') {
      var ins = kind === 'png' ? insertScale() : s;
      renderExport(kind === 'sheet' ? 'sheet' : 'png', kind === 'png' ? ins : s).then(function (r) {
        if (typeof window.insertImageFile !== 'function') { toast('Image pipeline unavailable', 'error', 2400); return; }
        var file = new File([r.blob], exportName('png'), { type: 'image/png' });
        closeSheet();
        return window.insertImageFile(file);
      }).catch(function (e) { toast('Insert failed: ' + ((e && e.message) || e), 'error', 3000); });
    } else if (act === 'xattach') {
      renderExport('gif', s).then(function (r) {
        var file = new File([r.blob], exportName('gif'), { type: 'image/gif' });
        var att = Cade.files && Cade.files.attach ? Cade.files.attach.bind(Cade.files) : window.insertAttachmentFile;
        if (!att) { toast('Attachments are unavailable here — download it instead', 'error', 2600); return; }
        closeSheet();
        return att(file);
      }).catch(function (e) { toast((e && e.message) || 'Could not make the GIF', 'error', 3000); });
    } else if (act === 'xdl') {
      renderExport(kind, s).then(function (r) { downloadBlob(r.blob, exportName(kind === 'gif' ? 'gif' : 'png')); })
        .catch(function (e) { toast((e && e.message) || 'Export failed', 'error', 3000); });
    } else if (act === 'xcopy') {
      if (!navigator.clipboard || !window.ClipboardItem) { toast('Copying images isn’t supported in this browser', 'info', 2400); return; }
      var type = kind === 'gif' ? 'image/gif' : 'image/png';
      var item = {}; item[type] = renderExport(kind, s).then(function (r) { return r.blob; });
      navigator.clipboard.write([new ClipboardItem(item)]).then(function () { toast('Copied', 'success', 1200); }, function () { toast('Copy was blocked by the browser', 'error', 2400); });
    } else if (act === 'xjson' || act === 'xjsoncopy') {
      renderExport('sheet', s).then(function (r) {
        var txt = JSON.stringify(r.json, null, 2);
        if (act === 'xjson') downloadBlob(new Blob([txt], { type: 'application/json' }), slug(proj.name) + '-sheet.json');
        else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('JSON copied', 'success', 1200); }, function () { toast('Copy was blocked by the browser', 'error', 2400); });
      });
    }
  }

  // ---- sheet actions & inputs ----------------------------------------------------------------------------------------------------
  function sheetAction(act, b, e) {
    var v = b ? b.getAttribute('data-v') : null;
    if (act === 'sheetx') { closeSheet(); return; }
    if (act === 'openp') { if (e && e.target.closest('[data-act="pmenu"]')) return; openProjectById(b.getAttribute('data-id')); return; }
    if (act === 'pmenu') { projectMenu(b, b.getAttribute('data-id')); return; }
    if (act === 'newp') { openSheet('new'); return; }
    if (act === 'nsize') { P.form.w = P.form.h = +v; P.form.custom = false; renderSheet(); return; }
    if (act === 'ncustom') { P.form.custom = true; renderSheet(); return; }
    if (act === 'npal') { P.form.pal = v; renderSheet(); return; }
    if (act === 'create') { createProject(); return; }
    if (act === 'canchor') { var a = v.split(','); P.cform.ax = +a[0] / 2; P.cform.ay = +a[1] / 2; renderSheet(); return; }
    if (act === 'cresize') {
      var c = P.cform;
      docChange('Resize', function () { M.resizeAll(proj, c.w, c.h, c.ax, c.ay); }, { refit: true });
      P.sel = null; c.w = proj.w; c.h = proj.h;
      renderSheet(); renderTop(); return;
    }
    if (act === 'cscope') { P.cform.scope = v; renderSheet(); return; }
    if (act === 'tflipH' || act === 'tflipV' || act === 'trotCW' || act === 'trotCCW' || act === 'trot180') { transform(act.slice(1), null); return; }
    if (act === 'tshift') { transform('shift', v.split(',').map(Number)); return; }
    if (act === 'fdelay0') { M.setDelay(proj, P.f, 0); scheduleSave(); renderSheet(); renderFrames(); return; }
    if (act === 'onionT') { ui.onion = !ui.onion; saveUI(); renderSheet(); renderFrames(); queueDraw(); return; }
    if (act === 'onPrev' || act === 'onNext') { ui[act] = !ui[act]; if (ui[act]) ui.onion = true; saveUI(); renderSheet(); renderFrames(); queueDraw(); return; }
    if (act === 'xKind' || act === 'xSheet' || act === 'xScale') {
      ui[act] = act === 'xScale' ? +v : v; saveUI(); renderSheet(); buildExport(); return;
    }
    if (act.charAt(0) === 'x') { exportAction(act); return; }
    if (act === 'iFit' || act === 'iColors' || act === 'iDither' || act === 'iInto' || act === 'iN') {
      ui[act] = act === 'iN' ? +v : v; saveUI(); renderSheet(); return;
    }
    if (act === 'idoit') { doImport(); return; }
    if (act.charAt(0) === 'p') { paletteAction(act, b); return; }
  }
  function sheetInput(k, t) {
    if (k === 'nname') P.form.name = t.value;
    else if (k === 'nw' || k === 'nh') P.form[k.slice(1)] = M.clampSize(t.value);
    else if (k === 'cw' || k === 'ch') {
      P.cform[k.slice(1)] = M.clampSize(t.value);
      var rb = q('[data-act="cresize"]'); if (rb) rb.disabled = P.cform.w === proj.w && P.cform.h === proj.h;
    } else if (k === 'pcol' || k === 'phex') {
      var v = M.parseHex(t.value);
      if (v < 0 || P.palSel < 0) return;
      proj.palette[P.palSel] = v;
      var sw = q('.pxs-psw.sel'); if (sw) sw.style.background = M.hex(v);
      var lab = q('.pxs-cedit'); if (lab) lab.style.background = M.hex(v);
      if (k === 'pcol') { var hx = q('[data-in="phex"]'); if (hx) hx.value = M.hex(v); }
      scheduleSave(); renderPalette();
    }
  }
  function sheetChange(k, t) {
    if (k === 'nw' || k === 'nh' || k === 'cw' || k === 'ch') { t.value = M.clampSize(t.value); }
    else if (k === 'fdelay') { M.setDelay(proj, P.f, +t.value || 0); scheduleSave(); renderSheet(); renderFrames(); }
    else if (k === 'fps') { proj.fps = M.clamp(Math.round(+t.value) || 8, M.MIN_FPS, M.MAX_FPS); scheduleSave(); renderSheet(); renderFrames(); }
    else if (k === 'ifile') { if (t.files && t.files[0]) loadImportFile(t.files[0]); }
    else if (k === 'pfile') {
      var file = t.files && t.files[0];
      if (!file) return;
      readImage(file, 512).then(function (im) {
        var D = dlg(), sizes = [4, 8, 16, 32, 64];
        var ask = D && D.menu ? D.menu(q('[data-act="pextract"]'), sizes.map(function (n) { return { label: n + ' colors', value: n }; })) : Promise.resolve(16);
        return ask.then(function (n) {
          if (!n || !P) return;
          var pal = M.extractPalette(im.rgba, n);
          if (!pal.length) { toast('That image has no opaque pixels', 'info'); return; }
          P.palSel = -1; setPalette(pal);
          toast(pal.length + ' colors from ' + im.name, 'success', 1600);
        });
      }).catch(function (e) { toast((e && e.message) || 'Could not read that image', 'error'); });
    }
  }
  function onSheetKey(e) {
    if (!P || !P.sheet) return;
    var card = e.target.closest && e.target.closest('.pxs-card');
    if (card && (e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); openProjectById(card.getAttribute('data-id')); }
  }

  // ---- drop & paste an image --------------------------------------------------------------------------------------------------
  function hasFiles(e) { var t = e.dataTransfer && e.dataTransfer.types; return !!t && Array.prototype.indexOf.call(t, 'Files') >= 0; }
  function onDragOver(e) { if (!P || !hasFiles(e)) return; e.preventDefault(); P.stage.classList.add('dropping'); }
  function onDragLeave(e) { if (P && (!e.relatedTarget || !P.stage.contains(e.relatedTarget))) P.stage.classList.remove('dropping'); }
  function onDrop(e) {
    if (!P || !hasFiles(e)) return;
    e.preventDefault();
    P.stage.classList.remove('dropping');
    var f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadImportFile(f);
  }
  function onPaste(e) {
    if (!P || !proj) return;
    var t = e.target;
    if (t && /INPUT|TEXTAREA/.test(t.tagName)) return;
    var items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image/') === 0) {
        var f = items[i].getAsFile();
        if (f) { e.preventDefault(); e.stopPropagation(); loadImportFile(f); return; }
      }
    }
  }

  // ---- lifecycle ----------------------------------------------------------------------------------------------------------------
  function onVis() {
    if (!P) return;
    if (document.hidden) { if (P.stroke) endStroke(false); stopPlay(); flushSave(); }
  }
  function onMinimize() {
    if (!P) return;
    if (P.stroke) endStroke(false);
    stopPlay();
    flushSave();
  }
  function onRestore() { if (P) { resizeCanvas(); renderAll(); } }
  function onFocusOut(e) { if (P && !P.el.contains(e.relatedTarget)) { P.space = false; P.cv.classList.remove('can-pan'); } }
  function cleanup() {
    if (!P) return;
    var st = P;
    try { if (st.stroke) endStroke(false); commitFloat(); } catch (e) {}
    flushSave();
    stopPlay();
    if (st.raf) cancelAnimationFrame(st.raf);
    clearTimeout(st.lpT); clearTimeout(thumbT); clearTimeout(colT);
    if (st.ro) st.ro.disconnect();
    if (st.mo) st.mo.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('resize', onWinResize);
    if (st.xurl) { try { URL.revokeObjectURL(st.xurl); } catch (e) {} }
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function onWinResize() { if (P) resizeCanvas(); }
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close();
      return;
    }
    if (!ui) loadUI();
    loadPals();
    var el = Cade.mkPanel(PANEL_ID, TITLE, skeleton());
    var root = el.querySelector('.pxs'), cv = el.querySelector('.pxs-cv');
    P = {
      el: el, root: root, stage: el.querySelector('.pxs-stage'), cv: cv, ctx: cv.getContext('2d'), prevCv: el.querySelector('.pxs-prev canvas'), hud: el.querySelector('.pxs-hud'),
      view: { zoom: 8, x: 0, y: 0 }, ptrs: {}, f: 0, l: 0, ver: 0, onion: {}, xcache: {}, loading: true, fitPending: true, sel: null, float: null, stroke: null,
      sheet: null, playing: false, playI: 0, dpr: window.devicePixelRatio || 1
    };
    readTheme();
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('keydown', onSheetKey);
    el.addEventListener('keyup', onKeyUp);
    el.addEventListener('contextmenu', onContext);
    el.addEventListener('pointerdown', onPanelDown);
    el.addEventListener('pointermove', onPanelMove);
    el.addEventListener('pointerup', onPanelUp);
    el.addEventListener('pointercancel', onPanelUp);
    el.addEventListener('focusout', onFocusOut);
    el.addEventListener('paste', onPaste);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('pointerleave', onLeave);
    cv.addEventListener('wheel', onWheel, { passive: false });
    P.stage.addEventListener('dragover', onDragOver);
    P.stage.addEventListener('dragleave', onDragLeave);
    P.stage.addEventListener('drop', onDrop);
    el.querySelector('.pxs-prev').addEventListener('click', function () { action('play'); });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onWinResize);
    if (typeof ResizeObserver === 'function') { P.ro = new ResizeObserver(function () { resizeCanvas(); }); P.ro.observe(P.stage); }
    if (typeof MutationObserver === 'function') {
      P.mo = new MutationObserver(function () { readTheme(); P.onion = {}; queueDraw(); refreshThumbsSoon(true); });
      P.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
    resizeCanvas();
    var ready = function (p, isNew) {
      if (!P) return;
      P.loading = false;
      var ld = q('.pxs-load'); if (ld) ld.remove();
      setProject(p);
      if (isNew) saveNow();
      focusPanel();
    };
    if (proj) { loadIndex(); ready(proj, false); return; }
    loadIndex().then(function () {
      var last = sget(LAST_KEY);
      return last ? readProject(last) : null;
    }).then(function (p) {
      if (!p && index[0]) return readProject(index[0].id);
      return p;
    }).then(function (p) {
      if (!P) return;
      if (proj) { ready(proj, false); return; }
      ready(p || newDefaultProject(), !p);
    });
  }

  Cade.registerWidget({
    name: 'Pixel Studio',
    description: 'Pixel art and sprites — layers, frames, onion skin, palettes; export PNG, sprite sheets and GIFs',
    icon: '🖌️',
    tags: 'pixel,pixel art,sprite,sprites,sprite sheet,8-bit,16-bit,retro,art,draw,drawing,paint,editor,animation,animate,frames,gif,png,palette,dither,tiles,game art,icon',
    open: open,
    close: close
  });
})();
