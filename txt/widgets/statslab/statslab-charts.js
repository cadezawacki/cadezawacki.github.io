/* Stats Lab charts — SVG strings for the Stats Lab widget (histogram, box
 * plot, strip plot, scatter with fit, residuals, normal Q–Q, category bars).
 * DOM-free: every chart is built from numbers and a theme object, so the
 * same code draws the live chart (theme = CSS variables) and the image that
 * is inserted into a note (theme = resolved colors). Each data mark carries
 * a data-tip text; the panel shows it in a readout line on hover or tap.
 * Loaded by statslab.js (window.__StatsLabCharts); node-testable. */
(function (root) {
  'use strict';
  var C = {};
  var E = null;
  function eng() {
    if (E) return E;
    if (root && root.__StatsLabEngine) E = root.__StatsLabEngine;
    else if (typeof require === 'function') E = require('./statslab-engine.js');
    return E;
  }

  var FS = 11;                 // tick / label font size, px
  var CW = 6.3;                // average character width at FS (layout estimate)
  var MINUS = '−';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  function px(v) { return Math.round(v) + 0.5; }     // crisp 1px lines
  function trunc(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function tw(s) { return String(s).length * CW; }
  function sty(o) {
    var s = '';
    for (var k in o) if (o[k] != null && o[k] !== '') s += k + ':' + o[k] + ';';
    return ' style="' + esc(s) + '"';
  }
  function text(x, y, s, o) {
    o = o || {};
    return '<text x="' + r1(x) + '" y="' + r1(y) + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') +
      (o.rot ? ' transform="rotate(' + o.rot + ' ' + r1(x) + ' ' + r1(y) + ')"' : '') +
      sty({ fill: o.color, 'font-size': (o.size || FS) + 'px', 'font-weight': o.weight, 'font-variant-numeric': 'tabular-nums' }) + '>' + esc(s) + '</text>';
  }
  function line(x1, y1, x2, y2, color, w, extra) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"' + sty({ stroke: color, 'stroke-width': w || 1 }) + (extra || '') + '/>';
  }
  function scale(d0, d1, r0, r1_) {
    var k = d1 === d0 ? 0 : (r1_ - r0) / (d1 - d0);
    return function (v) { return r0 + (v - d0) * k; };
  }
  // Tick label: true minus, thin grouping above 9,999, compact above a million.
  function tick(v, dec) {
    if (Math.abs(v) < 1e-12) v = 0;
    var a = Math.abs(v), s;
    if (a >= 1e6) {
      var u = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : [1e6, 'M'];
      s = trimNum((a / u[0]).toPrecision(4)) + u[1];
    } else {
      s = a.toFixed(Math.max(0, Math.min(10, dec)));
      if (a >= 1e4) s = s.replace(/^(\d+)/, function (m) { return m.replace(/\B(?=(\d{3})+$)/g, ','); });
    }
    return (v < 0 ? MINUS : '') + s;
  }
  function trimNum(s) { return s.indexOf('.') >= 0 ? s.replace(/0+$/, '').replace(/\.$/, '') : s; }
  C.tick = tick;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // Ticks on a day axis (days since 1970-01-01, UTC).
  function dateTicks(lo, hi, want) {
    var span = hi - lo, ticks = [], d, y, m, step;
    if (!(span > 0)) span = 1;
    function day(t) { return Math.round(t / 864e5); }
    var dLo = new Date(lo * 864e5), dHi = new Date(hi * 864e5);
    if (span > 365 * 2) {
      step = Math.max(1, Math.ceil(span / 365.25 / want));
      step = step <= 1 ? 1 : step <= 2 ? 2 : step <= 5 ? 5 : Math.ceil(step / 10) * 10;
      for (y = Math.ceil(dLo.getUTCFullYear() / step) * step; y <= dHi.getUTCFullYear() + step; y += step) {
        var t = day(Date.UTC(y, 0, 1));
        if (t >= lo - 1e-9 && t <= hi + 1e-9) ticks.push({ v: t, s: String(y) });
      }
    } else if (span / want > 16) {
      var months = span / 30.44 / want;
      step = months <= 1 ? 1 : months <= 2 ? 2 : months <= 3 ? 3 : months <= 6 ? 6 : 12;
      y = dLo.getUTCFullYear(); m = dLo.getUTCMonth();
      m = Math.ceil(m / step) * step;
      for (var k = 0; k < 200; k++) {
        var tt = day(Date.UTC(y, m, 1));
        if (tt > hi + 1e-9) break;
        if (tt >= lo - 1e-9) ticks.push({ v: tt, s: (m % 12 === 0 ? String(y + Math.floor(m / 12)) : MON[m % 12]) });
        m += step;
      }
    } else {
      var days = span / want;
      step = days <= 1 ? 1 : days <= 2 ? 2 : days <= 7 ? 7 : 14;
      // weekly ticks fall on Mondays (day 4 since 1970-01-01 was one)
      var base = step >= 7 ? 4 : 0;
      for (d = base + Math.ceil((lo - base) / step) * step; d <= hi + 1e-9; d += step) {
        var dd = new Date(d * 864e5);
        ticks.push({ v: d, s: MON[dd.getUTCMonth()] + ' ' + dd.getUTCDate() });
      }
    }
    return ticks;
  }
  C.dateTicks = dateTicks;
  function fmtDay(v) {
    var d = new Date(Math.round(v) * 864e5), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
  }
  // Value for a tooltip (more digits than ticks).
  function tipNum(v) {
    if (v == null || isNaN(v)) return '–';
    var s = eng().fmtSig(v, 5);
    return s.replace(/^-/, MINUS);
  }
  C.tipNum = tipNum;

  function open(w, h, theme, label) {
    return '<svg xmlns="http://www.w3.org/2000/svg" class="sl-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) +
      '" font-family="' + esc(theme.font || 'system-ui, sans-serif') + '">' +
      (theme.bg ? '<rect width="' + w + '" height="' + h + '"' + sty({ fill: theme.bg }) + '/>' : '');
  }
  // Grid + y axis; returns svg and the scale.
  function yAxis(ticks, sy, L, R, theme, fmt) {
    var s = '';
    ticks.forEach(function (t) {
      var y = px(sy(t.v));
      s += line(L, y, R, y, theme.grid, 1, ' shape-rendering="crispEdges"');
      s += text(L - 6, y + 3.5, t.s, { anchor: 'end', color: theme.muted });
    });
    return s;
  }
  function xAxis(ticks, sx, B, theme, grid, T) {
    var s = '', last = -1e9;
    ticks.forEach(function (t) {
      var x = sx(t.v);
      if (grid) s += line(px(x), T, px(x), B, theme.grid, 1, ' shape-rendering="crispEdges"');
      else s += line(px(x), B, px(x), B + 4, theme.axis, 1, ' shape-rendering="crispEdges"');
      var wv = tw(t.s);
      if (x - wv / 2 > last + 4) { s += text(x, B + 16, t.s, { anchor: 'middle', color: theme.muted }); last = x + wv / 2; }
    });
    return s;
  }
  function numTicks(lo, hi, n) {
    var nt = eng().niceTicks(lo, hi, n);
    return { lo: nt.lo, hi: nt.hi, ticks: nt.ticks.map(function (v) { return { v: v, s: tick(v, nt.dec) }; }), dec: nt.dec };
  }
  function intTicks(max, n) {
    var nt = eng().niceTicks(0, Math.max(1, max), n), step = Math.max(1, nt.step);
    if (step !== Math.round(step)) {      // counts: whole-number steps only (2.5 → 5)
      var p = Math.pow(10, Math.floor(Math.log10(step))), f = step / p;
      step = (f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
    }
    var hi = Math.ceil(max / step) * step || step;
    var t = [];
    for (var v = 0; v <= hi + 1e-9; v += step) t.push({ v: v, s: tick(v, 0) });
    return { lo: 0, hi: hi, ticks: t };
  }
  function roundTop(x, y, w, h, r) {      // rect with rounded top corners (bar growing up)
    r = Math.max(0, Math.min(r, w / 2, h));
    return 'M' + r1(x) + ' ' + r1(y + h) + 'V' + r1(y + r) + 'Q' + r1(x) + ' ' + r1(y) + ' ' + r1(x + r) + ' ' + r1(y) +
      'H' + r1(x + w - r) + 'Q' + r1(x + w) + ' ' + r1(y) + ' ' + r1(x + w) + ' ' + r1(y + r) + 'V' + r1(y + h) + 'Z';
  }
  function roundRight(x, y, w, h, r) {    // rect with rounded right end (bar growing right)
    r = Math.max(0, Math.min(r, h / 2, w));
    return 'M' + r1(x) + ' ' + r1(y) + 'H' + r1(x + w - r) + 'Q' + r1(x + w) + ' ' + r1(y) + ' ' + r1(x + w) + ' ' + r1(y + r) +
      'V' + r1(y + h - r) + 'Q' + r1(x + w) + ' ' + r1(y + h) + ' ' + r1(x + w - r) + ' ' + r1(y + h) + 'H' + r1(x) + 'Z';
  }
  function tipAttr(s) { return ' data-tip="' + esc(s) + '"'; }
  function axisTitle(x, y, s, theme, rot) { return text(x, y, s, { anchor: 'middle', color: theme.muted, rot: rot }); }

  // ---------------------------------------------------------------------------
  // Histogram. d = { edges, counts, label, normal: { mean, sd } | null }
  C.histogram = function (d, size, theme) {
    var W = size.w, H = size.h, n = 0, i, maxC = 0;
    d.counts.forEach(function (c) { n += c; if (c > maxC) maxC = c; });
    var width = d.edges[1] - d.edges[0], peak = 0;
    if (d.normal && d.normal.sd > 0) peak = n * width / (d.normal.sd * Math.sqrt(2 * Math.PI));
    var yt = intTicks(Math.max(maxC, peak), Math.max(3, Math.floor((H - 50) / 40)));
    var maxLab = 0;
    yt.ticks.forEach(function (t) { maxLab = Math.max(maxLab, tw(t.s)); });
    var L = Math.ceil(maxLab + 26), R = W - 12, T = 10, B = H - 34;
    var x0 = d.edges[0], x1 = d.edges[d.edges.length - 1];
    var sx = scale(x0, x1, L, R), sy = scale(0, yt.hi, B, T);
    var s = open(W, H, theme, 'Histogram of ' + d.label);
    s += yAxis(yt.ticks, sy, L, R, theme);
    var xt = numTicks(x0, x1, Math.max(2, Math.floor((R - L) / 64)));
    xt.ticks = xt.ticks.filter(function (t) { return t.v >= x0 - 1e-9 && t.v <= x1 + 1e-9; });
    s += xAxis(xt.ticks, sx, B, theme, false);
    for (i = 0; i < d.counts.length; i++) {
      var a = d.edges[i], b = d.edges[i + 1], c = d.counts[i];
      var xa = Math.round(sx(a)) + 1, xb = Math.round(sx(b)) - 1, bw = Math.max(1, xb - xa);
      var tip = (i === d.counts.length - 1 ? '[' : '[') + tick(a, d.dec || 0) + ', ' + tick(b, d.dec || 0) + (i === d.counts.length - 1 ? ']' : ')') +
        ' · ' + c + (c === 1 ? ' value' : ' values') + ' · ' + (n ? (100 * c / n).toFixed(1) : '0') + '%';
      // full-height invisible hit target so short bars are easy to tap
      s += '<rect x="' + xa + '" y="' + T + '" width="' + bw + '" height="' + (B - T) + '" fill="transparent"' + tipAttr(tip) + '/>';
      if (c > 0) s += '<path d="' + roundTop(xa, sy(c), bw, B - sy(c), 3) + '"' + sty({ fill: theme.c1, 'fill-opacity': 0.42 }) + tipAttr(tip) + '/>';
      if (c > 0) s += line(xa + 0.5, r1(sy(c)) + 0.5, xb - 0.5, r1(sy(c)) + 0.5, theme.c1, 1.5, ' pointer-events="none" stroke-linecap="round"');
    }
    if (d.normal && d.normal.sd > 0) {
      var pts = [], m = d.normal.mean, sd = d.normal.sd;
      for (i = 0; i <= 120; i++) {
        var xv = x0 + (x1 - x0) * i / 120, z = (xv - m) / sd;
        pts.push(r1(sx(xv)) + ',' + r1(sy(n * width * Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI)))));
      }
      s += '<polyline points="' + pts.join(' ') + '" fill="none"' + sty({ stroke: theme.c2, 'stroke-width': 2, 'stroke-linejoin': 'round' }) + ' pointer-events="none"/>';
    }
    s += line(L, px(B), R, px(B), theme.axis, 1, ' shape-rendering="crispEdges"');
    s += axisTitle((L + R) / 2, H - 4, d.label, theme);
    s += axisTitle(11, (T + B) / 2, 'Count', theme, -90);
    return s + '</svg>';
  };

  // Horizontal rows (box / strip): label column width and the shared x scale.
  function rowsLayout(groups, size, valuesOf) {
    var lo = Infinity, hi = -Infinity, lab = 0;
    groups.forEach(function (g) {
      valuesOf(g).forEach(function (v) { if (v < lo) lo = v; if (v > hi) hi = v; });
      lab = Math.max(lab, tw(trunc(g.name, 18)));
    });
    var L = Math.min(Math.ceil(lab + 14), Math.round(size.w * 0.38)), R = size.w - 14;
    var xt = numTicks(lo, hi, Math.max(2, Math.floor((R - L) / 64)));
    return { L: L, R: R, xt: xt, sx: scale(xt.lo, xt.hi, L, R) };
  }
  C.rowHeight = function (k) { return k <= 2 ? 52 : k <= 4 ? 44 : 36; };
  // Box plot. groups = [{ name, s: E.boxStats(...) }]
  C.boxplot = function (groups, size, theme, o) {
    o = o || {};
    var rh = C.rowHeight(groups.length), W = size.w, T = 8, H = T + groups.length * rh + 40;
    var lay = rowsLayout(groups, size, function (g) { return [g.s.lo, g.s.hi].concat(g.s.outliers); });
    var L = lay.L, R = lay.R, sx = lay.sx, B = H - 34;
    var s = open(W, H, theme, 'Box plot');
    s += xAxis(lay.xt.ticks, sx, B, theme, true, T);
    groups.forEach(function (g, i) {
      var cy = T + rh * i + rh / 2, bh = Math.min(22, rh * 0.5), st = g.s;
      var full = trunc(g.name, 18);
      s += text(L - 8, cy + 4, full, { anchor: 'end', color: theme.text });
      var tip = g.name + ' · median ' + tipNum(st.median) + ' · Q1 ' + tipNum(st.q1) + ' · Q3 ' + tipNum(st.q3) +
        ' · whiskers ' + tipNum(st.lo) + ' to ' + tipNum(st.hi) + ' · mean ' + tipNum(st.mean) + ' · n ' + st.n +
        (st.outliers.length ? ' · ' + st.outliers.length + ' outlier' + (st.outliers.length === 1 ? '' : 's') : '');
      s += '<rect x="' + L + '" y="' + r1(cy - rh / 2) + '" width="' + (R - L) + '" height="' + rh + '" fill="transparent"' + tipAttr(tip) + '/>';
      var xl = sx(st.lo), xh = sx(st.hi), x1 = sx(st.q1), x3 = sx(st.q3), xm = sx(st.median);
      s += line(r1(xl), px(cy), r1(x1), px(cy), theme.text, 1, ' pointer-events="none"');
      s += line(r1(x3), px(cy), r1(xh), px(cy), theme.text, 1, ' pointer-events="none"');
      s += line(px(xl), r1(cy - bh / 4), px(xl), r1(cy + bh / 4), theme.text, 1, ' pointer-events="none"');
      s += line(px(xh), r1(cy - bh / 4), px(xh), r1(cy + bh / 4), theme.text, 1, ' pointer-events="none"');
      s += '<rect x="' + r1(x1) + '" y="' + r1(cy - bh / 2) + '" width="' + r1(Math.max(1, x3 - x1)) + '" height="' + r1(bh) + '" rx="3"' +
        sty({ fill: theme.c1, 'fill-opacity': 0.22, stroke: theme.c1, 'stroke-width': 1.5 }) + tipAttr(tip) + '/>';
      s += line(r1(xm), r1(cy - bh / 2), r1(xm), r1(cy + bh / 2), theme.text, 2.5, ' pointer-events="none" stroke-linecap="round"');
      if (o.mean !== false && isFinite(st.mean)) {
        var xmn = sx(st.mean);
        s += '<path d="M' + r1(xmn) + ' ' + r1(cy - 4.5) + 'l4.5 4.5l-4.5 4.5l-4.5 -4.5Z"' + sty({ fill: theme.surface, stroke: theme.text, 'stroke-width': 1.5 }) +
          tipAttr(g.name + ' · mean ' + tipNum(st.mean)) + '/>';
      }
      st.outliers.slice(0, 400).forEach(function (v) {
        s += '<circle cx="' + r1(sx(v)) + '" cy="' + r1(cy) + '" r="3.5"' + sty({ fill: theme.surface, stroke: theme.c1, 'stroke-width': 1.5 }) +
          tipAttr(g.name + ' · outlier ' + tipNum(v)) + '/>';
      });
    });
    s += axisTitle((L + R) / 2, H - 4, o.label || 'Value', theme);
    return s + '</svg>';
  };
  // Deterministic jitter in [−0.5, 0.5).
  function jitter(i, k) {
    var h = (i + 1) * 2654435761 ^ (k + 7) * 40503;
    h = Math.imul ? Math.imul(h ^ (h >>> 15), 2246822507) : h * 2246822507;
    h ^= h >>> 13;
    return ((h >>> 0) % 10007) / 10007 - 0.5;
  }
  C.jitter = jitter;
  // Strip plot. groups = [{ name, values, mean }]
  C.strip = function (groups, size, theme, o) {
    o = o || {};
    var rh = Math.max(C.rowHeight(groups.length), 40), W = size.w, T = 8, H = T + groups.length * rh + 40, B = H - 34;
    var lay = rowsLayout(groups, size, function (g) { return g.values; });
    var L = lay.L, R = lay.R, sx = lay.sx;
    var s = open(W, H, theme, 'Strip plot');
    s += xAxis(lay.xt.ticks, sx, B, theme, true, T);
    groups.forEach(function (g, gi) {
      var cy = T + rh * gi + rh / 2, band = rh * 0.62, vals = g.values, n = vals.length;
      s += text(L - 8, cy + 4, trunc(g.name, 18), { anchor: 'end', color: theme.text });
      var step = n > 1500 ? n / 1500 : 1, r = n > 300 ? 2.5 : 3.5, op = n > 300 ? 0.45 : 0.7;
      for (var j = 0; j < n; j += step) {
        var k = Math.floor(j), v = vals[k];
        s += '<circle cx="' + r1(sx(v)) + '" cy="' + r1(cy + jitter(k, gi) * band) + '" r="' + r + '"' +
          sty({ fill: theme.c1, 'fill-opacity': op, stroke: theme.surface, 'stroke-width': n > 300 ? 0.5 : 1 }) + tipAttr(g.name + ' · ' + tipNum(v)) + '/>';
      }
      if (isFinite(g.mean)) {
        var xm = sx(g.mean);
        s += line(r1(xm), r1(cy - band / 2 - 3), r1(xm), r1(cy + band / 2 + 3), theme.c2, 2.5, ' stroke-linecap="round"' + tipAttr(g.name + ' · mean ' + tipNum(g.mean)));
      }
    });
    s += axisTitle((L + R) / 2, H - 4, o.label || 'Value', theme);
    return s + '</svg>';
  };

  // Generic x–y frame used by scatter / residual / Q–Q plots.
  function xyFrame(xs, ys, size, theme, o) {
    var W = size.w, H = size.h, xlo = Infinity, xhi = -Infinity, ylo = Infinity, yhi = -Infinity, i;
    for (i = 0; i < xs.length; i++) { if (xs[i] < xlo) xlo = xs[i]; if (xs[i] > xhi) xhi = xs[i]; }
    for (i = 0; i < ys.length; i++) { if (ys[i] < ylo) ylo = ys[i]; if (ys[i] > yhi) yhi = ys[i]; }
    (o.yExtra || []).forEach(function (v) { if (v < ylo) ylo = v; if (v > yhi) yhi = v; });
    if (o.yZero) { ylo = Math.min(ylo, 0); yhi = Math.max(yhi, 0); }
    var yt = numTicks(ylo, yhi, Math.max(3, Math.floor((H - 50) / 42)));
    var maxLab = 0;
    yt.ticks.forEach(function (t) { maxLab = Math.max(maxLab, tw(t.s)); });
    var L = Math.ceil(maxLab + 26), R = W - 14, T = 10, B = H - 34;
    var xt, sx;
    if (o.xDate) {
      var pad = Math.max(0.5, (xhi - xlo) * 0.03);
      xlo -= pad; xhi += pad;
      sx = scale(xlo, xhi, L, R);
      xt = { ticks: dateTicks(xlo, xhi, Math.max(2, Math.floor((R - L) / 80))).map(function (t) { return { v: t.v, s: t.s }; }) };
    } else {
      xt = numTicks(xlo, xhi, Math.max(2, Math.floor((R - L) / 64)));
      sx = scale(xt.lo, xt.hi, L, R);
    }
    var sy = scale(yt.lo, yt.hi, B, T);
    var s = yAxis(yt.ticks, sy, L, R, theme);
    s += xAxis(xt.ticks, sx, B, theme, false);
    s += line(L, px(B), R, px(B), theme.axis, 1, ' shape-rendering="crispEdges"');
    return { s: s, sx: sx, sy: sy, L: L, R: R, T: T, B: B, W: W, H: H, xlo: o.xDate ? xlo : xt.lo, xhi: o.xDate ? xhi : xt.hi };
  }
  function thin(n, max) {          // indices of at most max evenly spread points
    if (n <= max) return null;
    var idx = [], step = n / max;
    for (var j = 0; j < n; j += step) idx.push(Math.floor(j));
    if (idx[idx.length - 1] !== n - 1) idx.push(n - 1);   // keep both extremes
    return idx;
  }
  function dot(x, y, r, theme, tip, op) {
    return '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r + '"' +
      sty({ fill: theme.c1, 'fill-opacity': op == null ? 0.75 : op, stroke: theme.surface, 'stroke-width': 1.5 }) + (tip ? tipAttr(tip) : '') + '/>';
  }
  // Scatter. d = { x, y, xLabel, yLabel, xDate, fit: E.linreg result | null, band: bool }
  C.scatter = function (d, size, theme) {
    var yExtra = [];
    var f = d.fit, n = d.x.length;
    var fr = xyFrame(d.x, d.y, size, theme, { xDate: d.xDate, yExtra: yExtra });
    var s = open(fr.W, fr.H, theme, 'Scatter plot of ' + d.yLabel + ' against ' + d.xLabel) + fr.s;
    s += '<defs><clipPath id="slclip' + (d.id || '') + '"><rect x="' + fr.L + '" y="' + fr.T + '" width="' + (fr.R - fr.L) + '" height="' + (fr.B - fr.T) + '"/></clipPath></defs>';
    if (f && !f.error) {
      var xmin = Math.min.apply(null, f.x), xmax = Math.max.apply(null, f.x), k, up = [], dn = [];
      if (d.band !== false && f.s > 0 && isFinite(f.tc)) {
        for (k = 0; k <= 40; k++) {
          var xv = xmin + (xmax - xmin) * k / 40, yv = f.b0 + f.b1 * xv, se = f.s * Math.sqrt(1 / f.n + (xv - f.mx) * (xv - f.mx) / f.sxx);
          up.push(r1(fr.sx(xv)) + ',' + r1(fr.sy(yv + f.tc * se)));
          dn.unshift(r1(fr.sx(xv)) + ',' + r1(fr.sy(yv - f.tc * se)));
        }
        s += '<polygon points="' + up.concat(dn).join(' ') + '" clip-path="url(#slclip' + (d.id || '') + ')"' + sty({ fill: theme.c2, 'fill-opacity': 0.12 }) + ' pointer-events="none"/>';
      }
      s += '<line x1="' + r1(fr.sx(xmin)) + '" y1="' + r1(fr.sy(f.b0 + f.b1 * xmin)) + '" x2="' + r1(fr.sx(xmax)) + '" y2="' + r1(fr.sy(f.b0 + f.b1 * xmax)) + '"' +
        ' clip-path="url(#slclip' + (d.id || '') + ')"' + sty({ stroke: theme.c2, 'stroke-width': 2, 'stroke-linecap': 'round' }) +
        tipAttr('Fit: ŷ = ' + tipNum(f.b0) + (f.b1 < 0 ? ' − ' : ' + ') + tipNum(Math.abs(f.b1)) + '·x · r² = ' + f.r2.toFixed(3)) + '/>';
    }
    var idx = thin(n, 3000), r = n > 500 ? 3 : 4;
    var fmtX = d.xDate ? fmtDay : tipNum;
    (idx || d.x).forEach(function (_, j) {
      var i = idx ? idx[j] : j;
      s += dot(fr.sx(d.x[i]), fr.sy(d.y[i]), r, theme, d.xLabel + ' ' + fmtX(d.x[i]) + ' · ' + d.yLabel + ' ' + tipNum(d.y[i]), n > 500 ? 0.5 : 0.75);
    });
    s += axisTitle((fr.L + fr.R) / 2, fr.H - 4, d.xLabel, theme);
    s += axisTitle(11, (fr.T + fr.B) / 2, d.yLabel, theme, -90);
    return s + '</svg>';
  };
  // Residuals against fitted values. f = E.linreg result
  C.residuals = function (f, size, theme, o) {
    o = o || {};
    var fr = xyFrame(f.fitted, f.resid, size, theme, { yZero: true });
    var s = open(fr.W, fr.H, theme, 'Residuals against fitted values') + fr.s;
    s += line(fr.L, r1(fr.sy(0)), fr.R, r1(fr.sy(0)), theme.c2, 1.5);
    var n = f.fitted.length, idx = thin(n, 3000), r = n > 500 ? 3 : 4;
    (idx || f.fitted).forEach(function (_, j) {
      var i = idx ? idx[j] : j;
      s += dot(fr.sx(f.fitted[i]), fr.sy(f.resid[i]), r, theme, 'Fitted ' + tipNum(f.fitted[i]) + ' · residual ' + tipNum(f.resid[i]) + (o.xs ? ' · x ' + tipNum(f.x[i]) : ''), n > 500 ? 0.5 : 0.75);
    });
    s += axisTitle((fr.L + fr.R) / 2, fr.H - 4, 'Fitted ' + (o.yLabel || 'value'), theme);
    s += axisTitle(11, (fr.T + fr.B) / 2, 'Residual', theme, -90);
    return s + '</svg>';
  };
  // Normal Q–Q. q = E.qq(...)
  C.qq = function (q, size, theme, o) {
    o = o || {};
    var xs = q.points.map(function (p) { return p[0]; }), ys = q.points.map(function (p) { return p[1]; });
    var fr = xyFrame(xs, ys, size, theme, {});
    var s = open(fr.W, fr.H, theme, 'Normal Q–Q plot of ' + (o.label || 'values')) + fr.s;
    s += '<defs><clipPath id="slqq' + (o.id || '') + '"><rect x="' + fr.L + '" y="' + fr.T + '" width="' + (fr.R - fr.L) + '" height="' + (fr.B - fr.T) + '"/></clipPath></defs>';
    if (isFinite(q.slope)) {
      s += '<line x1="' + r1(fr.sx(fr.xlo)) + '" y1="' + r1(fr.sy(q.intercept + q.slope * fr.xlo)) + '" x2="' + r1(fr.sx(fr.xhi)) + '" y2="' + r1(fr.sy(q.intercept + q.slope * fr.xhi)) + '"' +
        ' clip-path="url(#slqq' + (o.id || '') + ')"' + sty({ stroke: theme.c2, 'stroke-width': 2, 'stroke-linecap': 'round' }) + ' pointer-events="none"/>';
    }
    var n = xs.length, idx = thin(n, 2500), r = n > 500 ? 3 : 4;
    (idx || xs).forEach(function (_, j) {
      var i = idx ? idx[j] : j;
      s += dot(fr.sx(xs[i]), fr.sy(ys[i]), r, theme, 'Theoretical ' + tipNum(xs[i]) + ' · sample ' + tipNum(ys[i]), n > 500 ? 0.5 : 0.75);
    });
    s += axisTitle((fr.L + fr.R) / 2, fr.H - 4, 'Theoretical normal quantile', theme);
    s += axisTitle(11, (fr.T + fr.B) / 2, o.label || 'Sample', theme, -90);
    return s + '</svg>';
  };
  // Category bars (horizontal). rows = [{ value, count, pct }]
  C.bars = function (rows, size, theme, o) {
    o = o || {};
    var MAXR = o.max || 20, list = rows.slice(0, MAXR);
    if (rows.length > MAXR) {
      var rest = rows.slice(MAXR - 1), c = 0, p = 0;
      rest.forEach(function (r) { c += r.count; p += r.pct; });
      list = rows.slice(0, MAXR - 1).concat([{ value: 'Other (' + rest.length + ')', count: c, pct: p, other: true }]);
    }
    var rh = 28, T = 6, W = size.w, H = T + list.length * rh + 34, B = H - 30, max = 0, lab = 0;
    list.forEach(function (r) { if (r.count > max) max = r.count; lab = Math.max(lab, tw(trunc(r.value, 22))); });
    var L = Math.min(Math.ceil(lab + 14), Math.round(W * 0.42)), R = W - 14 - Math.ceil(tw(String(max)) + 10);
    var xt = intTicks(max, Math.max(2, Math.floor((R - L) / 64))), sx = scale(0, xt.hi, L, R);
    var s = open(W, H, theme, 'Bar chart of ' + (o.label || 'categories'));
    s += xAxis(xt.ticks, sx, B, theme, true, T);
    list.forEach(function (r, i) {
      var cy = T + rh * i + rh / 2, bh = 18, w = Math.max(r.count > 0 ? 2 : 0, sx(r.count) - L);
      var tip = r.value + ' · ' + r.count + ' · ' + (100 * r.pct).toFixed(1) + '%';
      s += '<rect x="0" y="' + r1(cy - rh / 2) + '" width="' + W + '" height="' + rh + '" fill="transparent"' + tipAttr(tip) + '/>';
      s += text(L - 8, cy + 4, trunc(r.value, 22), { anchor: 'end', color: r.other ? theme.muted : theme.text });
      if (w > 0) s += '<path d="' + roundRight(L, cy - bh / 2, w, bh, 4) + '"' + sty({ fill: theme.c1, 'fill-opacity': r.other ? 0.25 : 0.55 }) + tipAttr(tip) + '/>';
      s += text(L + w + 6, cy + 4, String(r.count), { color: theme.text });
    });
    s += line(px(L), T, px(L), B, theme.axis, 1, ' shape-rendering="crispEdges"');
    s += axisTitle((L + R) / 2, H - 2, 'Count', theme);
    return s + '</svg>';
  };

  C.esc = esc;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  if (root) root.__StatsLabCharts = C;
})(typeof window !== 'undefined' ? window : null);
