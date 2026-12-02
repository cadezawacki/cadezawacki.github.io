/* Sparkcharts Pack — turn a series of numbers into text charts built from
   Unicode/ASCII symbols, embedded right in the note.
   Script-pack module (3 palette rows). The engine is window.__CADE_SPARK__
   (also module.exports under Node, for the tests):
     parse(text)            → { values, labels, delim }   (delimiter inferred)
     STYLES                 → [{ id, name, group, tags, multi, render(values, opts, labels) → string }]
     render(id, text|values, opts) → string
     gallery(ctx)           → the picker dialog (CadeDialog), used by "Sparkcharts…"
   opts: { width: max columns (default 32), height: rows (default 5),
           zero: scale from zero, annotate: add min/max/last or axis labels } */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;

  // ================================================================ parsing
  var NUM_CORE = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\.\\d+';
  var CURRENCY = '[$€£¥₹]';
  function numIn(tok, delim) {
    var t = String(tok).trim().replace(/^[\[\(\{]+|[\]\)\}]+$/g, '').trim();
    if (!t) return null;
    // decimal comma ("1,5") when the comma isn't the delimiter and isn't a thousands group
    if (delim !== ',' && /^[+-]?\d+,\d+$/.test(t) && !/^[+-]?\d{1,3},\d{3}$/.test(t)) t = t.replace(',', '.');
    var re = new RegExp('^([+\\-−])?\\s*' + CURRENCY + '?\\s*([+\\-−])?(' + (delim === ',' ? '\\d+(?:\\.\\d+)?|\\.\\d+' : NUM_CORE) + ')\\s*(%|[kKmMbB])?$');
    var m = re.exec(t);
    if (!m) return null;
    var n = parseFloat(m[3].replace(/,/g, ''));
    if ((m[1] && m[1] !== '+') || (m[2] && m[2] !== '+')) n = -n;
    var suf = m[4];
    if (suf === 'k' || suf === 'K') n *= 1e3; else if (suf === 'm' || suf === 'M') n *= 1e6; else if (suf === 'b' || suf === 'B') n *= 1e9;
    return isFinite(n) ? n : null;
  }
  var DELIMS = [
    { id: 'newline', label: 'one per line', re: /\r?\n/ },
    { id: 'tab', label: 'tab', re: /\t/ },
    { id: ';', label: 'semicolon', re: /;/ },
    { id: '|', label: 'pipe', re: /\|/ },
    { id: ',', label: 'comma', re: /,/ },
    { id: 'space', label: 'space', re: /\s+/ },
    { id: 'mixed', label: 'mixed separators', re: /[\s,;|\t]+/ }
  ];
  // "Mon: 12", "Mon 12", "apples, 4", "x | 7" — a label and a trailing number per line.
  var LABELED = /^(.*?\S)\s*(?:[:=|,\t]|\s)\s*([+\-−]?\s*[$€£¥₹]?\s*[\d.,]+\s*[%kKmMbB]?)\s*$/;
  function parse(text) {
    text = String(text == null ? '' : text).trim();
    var out = { values: [], labels: null, delim: null };
    if (!text) return out;
    var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    // 1) labelled lines
    if (lines.length > 1) {
      var labs = [], vals = [], ok = lines.every(function (l) {
        var m = LABELED.exec(l);
        if (!m || numIn(m[1], 'newline') != null) return false;
        var v = numIn(m[2], 'newline');
        if (v == null) return false;
        labs.push(m[1].replace(/[:=|,]\s*$/, '').trim()); vals.push(v);
        return true;
      });
      if (ok) { out.values = vals; out.labels = labs; out.delim = 'label + value per line'; return out; }
    }
    // 2) a single delimiter where every token is a number
    var body = text.replace(/^[\[\(\{]\s*|\s*[\]\)\}]$/g, '');
    for (var i = 0; i < DELIMS.length; i++) {
      var d = DELIMS[i];
      if (d.id === 'newline' && lines.length < 2) continue;
      var toks = body.split(d.re).map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
      if (toks.length < 1 || (toks.length < 2 && d.id !== 'space')) continue;
      var nums = toks.map(function (x) { return numIn(x, d.id); });
      if (nums.every(function (n) { return n != null; })) { out.values = nums; out.delim = d.label; return out; }
    }
    // 3) whatever numbers appear in the text
    var all = text.match(/[+\-−]?\d+(?:\.\d+)?/g) || [];
    out.values = all.map(function (s) { return parseFloat(s.replace('−', '-')); }).filter(isFinite);
    out.delim = out.values.length ? 'numbers found in text' : null;
    return out;
  }

  // ================================================================ helpers
  function stats(v) {
    var s = v.slice().sort(function (a, b) { return a - b; }), n = s.length;
    var sum = v.reduce(function (a, b) { return a + b; }, 0);
    var q = function (p) { if (!n) return 0; var i = (n - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
    return { n: n, min: s[0], max: s[n - 1], sum: sum, mean: n ? sum / n : 0, median: q(.5), q1: q(.25), q3: q(.75) };
  }
  function fmt(n) {
    if (n == null || !isFinite(n)) return '–';
    var a = Math.abs(n), sign = n < 0 ? '-' : '';
    var trim = function (x, d) { return String(+x.toFixed(d)); };
    if (a >= 1e9) return sign + trim(a / 1e9, 1) + 'b';
    if (a >= 1e6) return sign + trim(a / 1e6, 1) + 'm';
    if (a >= 1e4) return sign + trim(a / 1e3, 1) + 'k';
    if (a >= 100) return sign + trim(a, 0);
    if (a >= 10) return sign + trim(a, 1);
    return sign + trim(a, 2);
  }
  // Shrink a long series to `w` points by averaging buckets.
  function fit(v, w) {
    w = Math.max(1, w | 0);
    if (v.length <= w) return v.slice();
    var out = [];
    for (var i = 0; i < w; i++) {
      var a = Math.floor(i * v.length / w), b = Math.max(a + 1, Math.floor((i + 1) * v.length / w)), s = 0;
      for (var j = a; j < b; j++) s += v[j];
      out.push(s / (b - a));
    }
    return out;
  }
  function range(v, zero) {
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
    if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    return { lo: lo, hi: hi };
  }
  // 0..1 position of x within [lo, hi]; a flat series sits in the middle.
  function frac(x, r) { return r.hi === r.lo ? 0.5 : (x - r.lo) / (r.hi - r.lo); }
  function level(x, r, n) { return Math.max(0, Math.min(n - 1, Math.round(frac(x, r) * (n - 1)))); }
  function rep(ch, n) { n = Math.max(0, n | 0); var s = ''; while (n-- > 0) s += ch; return s; }
  function padL(s, n) { s = String(s); return rep(' ', n - s.length) + s; }
  function padR(s, n) { s = String(s); return s + rep(' ', n - s.length); }
  function strW(s) { return Array.from(String(s)).length; }
  function mapChars(chars) {
    return function (v, o) { var w = fit(v, o.width), r = range(w, o.zero); return w.map(function (x) { return chars[level(x, r, chars.length)]; }).join(''); };
  }
  var EIGHTHS_UP = ' ▁▂▃▄▅▆▇█';            // vertical, from the bottom
  var EIGHTHS_RIGHT = ' ▏▎▍▌▋▊▉█';         // horizontal, from the left
  function hbar(f, width) {                 // f in 0..1 → a left-aligned bar of `width` cells, in eighths
    var e = Math.round(Math.max(0, Math.min(1, f)) * width * 8), full = Math.floor(e / 8), part = e % 8;
    return rep('█', full) + (part ? EIGHTHS_RIGHT[part] : '');
  }
  function labelsFor(v, labels) { return v.map(function (_, i) { return labels && labels[i] != null ? String(labels[i]) : String(i + 1); }); }
  function annotateLine(line, v, o) {
    if (!o.annotate) return line;
    var s = stats(v);
    return line + '  min ' + fmt(s.min) + ' · max ' + fmt(s.max) + ' · last ' + fmt(v[v.length - 1]);
  }
  function single(fn) { return function (v, o, labels) { return annotateLine(fn(v, o, labels), v, o); }; }

  // Braille canvas: cells × rows of 2×4 dots.
  var BRAILLE_BITS = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
  function brailleCanvas(cols, rows) {
    var grid = []; for (var i = 0; i < rows * 4; i++) grid.push(new Array(cols * 2).fill(false));
    return {
      w: cols * 2, h: rows * 4,
      set: function (x, y) { if (x >= 0 && y >= 0 && x < cols * 2 && y < rows * 4) grid[y][x] = true; },
      line: function (x0, y0, x1, y1) {
        var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
        for (var k = 0; k < 4000; k++) { this.set(x0, y0); if (x0 === x1 && y0 === y1) break; var e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
      },
      toString: function () {
        var out = [];
        for (var r = 0; r < rows; r++) {
          var s = '';
          for (var c = 0; c < cols; c++) {
            var code = 0x2800;
            for (var dy = 0; dy < 4; dy++) for (var dx = 0; dx < 2; dx++) if (grid[r * 4 + dy][c * 2 + dx]) code |= BRAILLE_BITS[dy][dx];
            s += String.fromCharCode(code);
          }
          out.push(s);
        }
        return out.join('\n');
      }
    };
  }
  function brailleChart(v, o, mode) {
    var rows = Math.max(1, o.height), cols = Math.max(2, Math.min(o.width, Math.ceil(v.length / 2) || 1));
    var pts = fit(v, cols * 2), r = range(pts, o.zero || mode === 'area');
    var c = brailleCanvas(Math.ceil(pts.length / 2), rows), H = c.h - 1;
    var ys = pts.map(function (x) { return H - Math.round(frac(x, r) * H); });
    ys.forEach(function (y, x) {
      if (mode === 'area') { for (var yy = y; yy <= H; yy++) c.set(x, yy); }
      else if (mode === 'line' && x > 0) c.line(x - 1, ys[x - 1], x, y);
      else c.set(x, y);
    });
    return withAxis(c.toString(), r, o);
  }
  // Left axis labels (max on top, min at the bottom) for multi-row charts.
  function withAxis(text, r, o) {
    if (!o.annotate) return text;
    var rows = text.split('\n'), hi = fmt(r.hi), lo = fmt(r.lo), w = Math.max(hi.length, lo.length);
    return rows.map(function (line, i) {
      var lab = i === 0 ? hi : i === rows.length - 1 ? lo : '';
      return padL(lab, w) + ' ┤' + line;
    }).join('\n');
  }
  function columns(v, o, full, partials) {
    var w = fit(v, o.width), r = range(w, true), H = Math.max(1, o.height), rows = [];
    var units = w.map(function (x) { return Math.round(frac(x, r) * H * (partials ? 8 : 1)); });
    for (var row = H - 1; row >= 0; row--) {
      rows.push(units.map(function (u) {
        if (partials) { var e = u - row * 8; return e >= 8 ? full : e > 0 ? EIGHTHS_UP[e] : ' '; }
        return u > row ? full : ' ';
      }).join('').replace(/\s+$/, ''));
    }
    return withAxis(rows.map(function (s, i) { return padR(s, w.length); }).join('\n'), r, o);
  }

  // ================================================================ catalogue
  var STYLES = [
    // --- one-line sparklines
    { id: 'blocks', name: 'Blocks', group: 'Sparklines', tags: 'classic sparkline bars bar vertical', render: single(mapChars('▁▂▃▄▅▆▇█')) },
    { id: 'blocks-zero', name: 'Blocks from zero', group: 'Sparklines', tags: 'baseline absolute bars', render: single(function (v, o) { return mapChars('▁▂▃▄▅▆▇█')(v, Object.assign({}, o, { zero: true })); }) },
    { id: 'braille-dots', name: 'Braille dots', group: 'Sparklines', tags: 'dots dense high resolution scatter', render: single(function (v, o) { return brailleChart(v, Object.assign({}, o, { height: 1, annotate: false }), 'dots'); }) },
    { id: 'braille-line', name: 'Braille line', group: 'Sparklines', tags: 'line connected dense high resolution', render: single(function (v, o) { return brailleChart(v, Object.assign({}, o, { height: 1, annotate: false }), 'line'); }) },
    { id: 'braille-area', name: 'Braille area', group: 'Sparklines', tags: 'filled dense high resolution', render: single(function (v, o) { return brailleChart(v, Object.assign({}, o, { height: 1, annotate: false }), 'area'); }) },
    { id: 'shades', name: 'Heat strip', group: 'Sparklines', tags: 'shade heatmap intensity gradient', render: single(mapChars('·░▒▓█')) },
    { id: 'dots', name: 'Dot sizes', group: 'Sparklines', tags: 'bubbles size points', render: single(mapChars('·∘•●')) },
    { id: 'circles', name: 'Pie circles', group: 'Sparklines', tags: 'fraction moon pie fill', render: single(mapChars('○◔◑◕●')) },
    { id: 'ascii', name: 'Plain ASCII', group: 'Sparklines', tags: 'ascii safe email plain text', render: single(mapChars('_,.-~=*^')) },
    { id: 'digits', name: 'Digits 0–9', group: 'Sparklines', tags: 'numbers scale decile', render: single(mapChars('0123456789')) },
    { id: 'heights', name: 'Low · mid · high', group: 'Sparklines', tags: 'three levels tercile simple', render: single(mapChars('▁▄█')) },
    { id: 'arrows', name: 'Trend arrows', group: 'Change', tags: 'direction slope change delta arrows', render: single(function (v, o) {
      var w = fit(v, o.width + 1), s = stats(w), span = (s.max - s.min) || 1, out = '';
      for (var i = 1; i < w.length; i++) { var d = (w[i] - w[i - 1]) / span; out += d > .25 ? '↑' : d > .04 ? '↗' : d < -.25 ? '↓' : d < -.04 ? '↘' : '→'; }
      return out || '→';
    }) },
    { id: 'updown', name: 'Up / down', group: 'Change', tags: 'triangles change delta increase decrease', render: single(function (v, o) {
      var w = fit(v, o.width + 1), out = '';
      for (var i = 1; i < w.length; i++) out += w[i] > w[i - 1] ? '▲' : w[i] < w[i - 1] ? '▼' : '▬';
      return out || '▬';
    }) },
    { id: 'winloss', name: 'Win / loss', group: 'Change', tags: 'sign positive negative binary profit', render: single(function (v, o) {
      return fit(v, o.width).map(function (x) { return x > 0 ? '▀' : x < 0 ? '▄' : '─'; }).join('');
    }) },
    { id: 'deltas', name: 'Change bars', group: 'Change', tags: 'differences delta diverging up down', multi: true, render: function (v, o) {
      var d = []; for (var i = 1; i < v.length; i++) d.push(v[i] - v[i - 1]);
      if (!d.length) d = [0];
      return divergingColumns(d, o);
    } },
    { id: 'running', name: 'Running total', group: 'Change', tags: 'cumulative sum accumulate', render: single(function (v, o) {
      var t = 0; return mapChars('▁▂▃▄▅▆▇█')(v.map(function (x) { return (t += x); }), o);
    }) },
    { id: 'smooth', name: 'Smoothed (moving avg)', group: 'Change', tags: 'moving average trend rolling mean', render: single(function (v, o) {
      var k = Math.max(2, Math.round(v.length / 8)), m = v.map(function (_, i) { var a = Math.max(0, i - k + 1), s = 0; for (var j = a; j <= i; j++) s += v[j]; return s / (i - a + 1); });
      return mapChars('▁▂▃▄▅▆▇█')(m, o);
    }) },
    // --- multi-row charts
    { id: 'columns', name: 'Column chart', group: 'Charts', tags: 'bars vertical histogram columns', multi: true, render: function (v, o) { return columns(v, o, '█', true); } },
    { id: 'columns-ascii', name: 'Column chart (ASCII #)', group: 'Charts', tags: 'ascii hash bars vertical', multi: true, render: function (v, o) { return columns(v, o, '#', false); } },
    { id: 'columns-gap', name: 'Spaced columns', group: 'Charts', tags: 'bars gaps vertical', multi: true, render: function (v, o) {
      return columns(v, Object.assign({}, o, { width: Math.max(1, Math.floor(o.width / 2)) }), '█', true).split('\n').map(function (l) {
        var lab = /^(.*┤)/.exec(l), head = lab ? lab[1] : '', rest = lab ? l.slice(head.length) : l;
        return head + Array.from(rest).join(' ');
      }).join('\n');
    } },
    { id: 'line', name: 'Line chart', group: 'Charts', tags: 'line curve box drawing asciichart', multi: true, render: lineChart },
    { id: 'braille-hi', name: 'Braille line (tall)', group: 'Charts', tags: 'high resolution line dense', multi: true, render: function (v, o) { return brailleChart(v, o, 'line'); } },
    { id: 'braille-area-hi', name: 'Braille area (tall)', group: 'Charts', tags: 'filled high resolution', multi: true, render: function (v, o) { return brailleChart(v, o, 'area'); } },
    { id: 'area', name: 'Shaded area', group: 'Charts', tags: 'area filled shade', multi: true, render: function (v, o) {
      var w = fit(v, o.width), r = range(w, true), H = Math.max(1, o.height), rows = [];
      var units = w.map(function (x) { return Math.round(frac(x, r) * H * 8); });
      for (var row = H - 1; row >= 0; row--) rows.push(units.map(function (u) { var e = u - row * 8; return e >= 8 ? (u - (row + 1) * 8 < 8 ? '▓' : '░') : e > 0 ? EIGHTHS_UP[e] : ' '; }).join(''));
      return withAxis(rows.join('\n'), r, o);
    } },
    { id: 'scatter', name: 'Scatter (ASCII *)', group: 'Charts', tags: 'points scatter plot ascii', multi: true, render: function (v, o) {
      var w = fit(v, o.width), r = range(w, o.zero), H = Math.max(2, o.height), g = [];
      for (var i = 0; i < H; i++) g.push(new Array(w.length).fill(' '));
      w.forEach(function (x, c) { g[H - 1 - level(x, r, H)][c] = '*'; });
      return withAxis(g.map(function (row) { return row.join(''); }).join('\n'), r, o);
    } },
    { id: 'diverging', name: 'Above / below zero', group: 'Charts', tags: 'diverging positive negative baseline', multi: true, render: function (v, o) { return divergingColumns(v, o); } },
    { id: 'waterfall', name: 'Waterfall', group: 'Charts', tags: 'cumulative steps bridge contributions', multi: true, render: function (v, o) {
      var w = fit(v, o.width), H = Math.max(2, o.height), cum = [0], i;
      for (i = 0; i < w.length; i++) cum.push(cum[i] + w[i]);
      var r = range(cum, true), g = [];
      for (i = 0; i < H; i++) g.push(new Array(w.length).fill(' '));
      w.forEach(function (x, c) {
        var a = level(cum[c], r, H), b = level(cum[c + 1], r, H), lo = Math.min(a, b), hi = Math.max(a, b);
        for (var y = lo; y <= hi; y++) g[H - 1 - y][c] = x >= 0 ? '█' : '░';
      });
      return withAxis(g.map(function (row) { return row.join(''); }).join('\n'), r, o);
    } },
    { id: 'calendar', name: 'Calendar heatmap', group: 'Charts', tags: 'weeks github contributions days heat grid', multi: true, render: function (v, o) {
      var r = range(v, o.zero), ch = '·░▒▓█', rows = ['', '', '', '', '', '', ''], names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      v.forEach(function (x, i) { rows[i % 7] += ch[level(x, r, ch.length)]; });
      return rows.map(function (s, i) { return (o.annotate ? names[i] + ' ' : '') + s; }).filter(function (s, i) { return i < v.length || o.annotate; }).join('\n');
    } },
    // --- bars, one row per value
    { id: 'hbars', name: 'Bar chart', group: 'Bars', tags: 'horizontal bars labels values ranking', multi: true, render: function (v, o, labels) { return hbars(v, o, labels, function (f, W) { return hbar(f, W); }); } },
    { id: 'hbars-ascii', name: 'Bar chart (ASCII =)', group: 'Bars', tags: 'horizontal ascii equals', multi: true, render: function (v, o, labels) { return hbars(v, o, labels, function (f, W) { return rep('=', Math.round(f * W)); }); } },
    { id: 'hbars-track', name: 'Bars on a track', group: 'Bars', tags: 'progress meter horizontal track', multi: true, render: function (v, o, labels) { return hbars(v, o, labels, function (f, W) { var b = hbar(f, W); return b + rep('░', W - strW(b)); }); } },
    { id: 'lollipop', name: 'Lollipops', group: 'Bars', tags: 'dot line horizontal stick', multi: true, render: function (v, o, labels) { return hbars(v, o, labels, function (f, W) { var n = Math.max(0, Math.round(f * (W - 1))); return rep('─', n) + '●'; }); } },
    { id: 'sorted', name: 'Sorted bars (Pareto)', group: 'Bars', tags: 'ranking sorted descending pareto cumulative percent', multi: true, render: function (v, o, labels) {
      var labs = labelsFor(v, labels), idx = v.map(function (_, i) { return i; }).sort(function (a, b) { return v[b] - v[a]; });
      var tot = v.reduce(function (a, b) { return a + Math.abs(b); }, 0) || 1, cum = 0;
      var body = hbars(idx.map(function (i) { return v[i]; }), Object.assign({}, o, { annotate: true }), idx.map(function (i) { return labs[i]; }), function (f, W) { return hbar(f, W); }).split('\n');
      return body.map(function (l, k) { cum += Math.abs(v[idx[k]]); return l + '  ' + Math.round(cum * 100 / tot) + '%'; }).join('\n');
    } },
    { id: 'hdiverging', name: 'Diverging bars', group: 'Bars', tags: 'positive negative horizontal zero center', multi: true, render: function (v, o, labels) {
      var labs = labelsFor(v, labels), lw = Math.max.apply(null, labs.map(strW)), m = Math.max.apply(null, v.map(Math.abs)) || 1, half = Math.max(3, Math.floor(o.width / 2));
      // a side with no values takes no room (all-positive data is just bars from the axis)
      var hasNeg = v.some(function (x) { return x < 0; }), hasPos = v.some(function (x) { return x > 0; });
      var L = hasNeg ? (hasPos ? half : half * 2) : 0, R = hasPos ? (hasNeg ? half : half * 2) : 0;
      var vals = v.map(fmt), vw = Math.max.apply(null, vals.map(strW));
      return v.map(function (x, i) {
        var nl = x < 0 ? Math.round(-x / m * L) : 0, nr = x > 0 ? Math.round(x / m * R) : 0;
        return padR(labs[i], lw) + ' ' + rep(' ', L - nl) + rep('█', nl) + '│' + padR(rep('█', nr), R) + ' ' + padL(vals[i], vw);
      }).join('\n');
    } },
    { id: 'tally', name: 'Tally marks', group: 'Bars', tags: 'count tally five hand', multi: true, render: function (v, o, labels) {
      var labs = labelsFor(v, labels), lw = Math.max.apply(null, labs.map(strW));
      return v.map(function (x, i) {
        var n = Math.max(0, Math.round(Math.abs(x))), cap = Math.min(n, 100), s = '';
        for (var k = 0; k < Math.floor(cap / 5); k++) s += '||||/ ';
        s += rep('|', cap % 5);
        return padR(labs[i], lw) + ' ' + s.trim() + (n > cap ? ' …' : '') + '  ' + fmt(x);
      }).join('\n');
    } },
    // --- distribution & summary
    { id: 'histogram', name: 'Histogram', group: 'Distribution', tags: 'distribution bins frequency buckets', multi: true, render: function (v, o) {
      var s = stats(v), k = Math.max(1, Math.min(12, Math.ceil(Math.log2(v.length) + 1))), span = (s.max - s.min) || 1, bins = new Array(k).fill(0);
      v.forEach(function (x) { bins[Math.min(k - 1, Math.floor((x - s.min) / span * k))]++; });
      var labs = bins.map(function (_, i) { return fmt(s.min + span * i / k) + '–' + fmt(s.min + span * (i + 1) / k); });
      return hbars(bins, Object.assign({}, o, { annotate: true }), labs, function (f, W) { return hbar(f, W); });
    } },
    { id: 'strip', name: 'Strip plot', group: 'Distribution', tags: 'dot plot rug distribution positions', render: function (v, o) {
      var W = Math.max(8, o.width), r = range(v, o.zero), cells = new Array(W).fill(0);
      v.forEach(function (x) { cells[level(x, r, W)]++; });
      var line = cells.map(function (c) { return c === 0 ? '─' : c === 1 ? '•' : c < 4 ? '●' : '█'; }).join('');
      return o.annotate ? fmt(r.lo) + ' ' + line + ' ' + fmt(r.hi) : line;
    } },
    { id: 'boxplot', name: 'Box plot', group: 'Distribution', tags: 'quartiles median whiskers box and whisker', render: function (v, o) {
      var W = Math.max(12, o.width), s = stats(v), r = { lo: s.min, hi: s.max }, cells = new Array(W).fill(' ');
      var p = function (x) { return level(x, r, W); };
      var a = p(s.min), q1 = p(s.q1), med = p(s.median), q3 = p(s.q3), b = p(s.max), i;
      for (i = a; i <= b; i++) cells[i] = '─';
      for (i = q1; i <= q3; i++) cells[i] = '▒';
      cells[a] = '├'; cells[b] = '┤'; cells[q1] = '['; cells[q3] = ']'; cells[med] = '┃';
      var line = cells.join('');
      return o.annotate ? line + '  min ' + fmt(s.min) + ' · q1 ' + fmt(s.q1) + ' · med ' + fmt(s.median) + ' · q3 ' + fmt(s.q3) + ' · max ' + fmt(s.max) : line;
    } },
    { id: 'stem', name: 'Stem-and-leaf', group: 'Distribution', tags: 'stem leaf statistics tukey', multi: true, render: function (v) {
      var s = stats(v), span = (s.max - s.min) || Math.abs(s.max) || 1, unit = Math.pow(10, Math.floor(Math.log10(span)) - 1);
      var map = {}, keys = [];
      v.slice().sort(function (a, b) { return a - b; }).forEach(function (x) {
        var n = Math.round(x / unit), stem = Math.trunc(n / 10), leaf = Math.abs(n % 10), key = (n < 0 && stem === 0 ? '-0' : String(stem));
        if (!map[key]) { map[key] = []; keys.push(key); }
        map[key].push(leaf);
      });
      var w = Math.max.apply(null, keys.map(function (k) { return k.length; }));
      return keys.map(function (k) { return padL(k, w) + ' │ ' + map[k].join(''); }).join('\n') + (unit !== 1 ? '\n' + rep(' ', w) + '   key: 1 │ 2 = ' + fmt(12 * unit) : '');
    } },
    { id: 'range', name: 'Where the last value sits', group: 'Summary', tags: 'range position latest current min max', render: function (v, o) {
      var W = Math.max(8, o.width), r = range(v, o.zero), at = level(v[v.length - 1], r, W), cells = new Array(W).fill('─');
      cells[0] = '├'; cells[W - 1] = '┤'; cells[at] = '●';
      return fmt(r.lo) + ' ' + cells.join('') + ' ' + fmt(r.hi) + (o.annotate ? '  last ' + fmt(v[v.length - 1]) : '');
    } },
    { id: 'gauge', name: 'Gauge (last ÷ max)', group: 'Summary', tags: 'progress percent meter completion', render: function (v, o) {
      var s = stats(v), last = v[v.length - 1], f = s.max > 0 ? Math.max(0, last) / s.max : 0, W = Math.max(8, o.width), b = hbar(f, W);
      return b + rep('░', W - strW(b)) + ' ' + Math.round(f * 100) + '%';
    } },
    { id: 'bullet', name: 'Bullet (last vs mean)', group: 'Summary', tags: 'target average benchmark kpi', render: function (v, o) {
      var s = stats(v), last = v[v.length - 1], W = Math.max(8, o.width), r = { lo: Math.min(0, s.min), hi: s.max }, b = hbar(frac(last, r), W);
      var cells = Array.from(b + rep('░', W - strW(b))), m = level(s.mean, r, W);
      cells[m] = '│';
      return cells.join('') + (o.annotate ? '  last ' + fmt(last) + ' · mean ' + fmt(s.mean) : '');
    } },
    { id: 'share', name: 'Share of total', group: 'Summary', tags: 'parts of whole stacked percent composition pie', multi: true, render: function (v, o, labels) {
      var pos = v.map(function (x) { return Math.max(0, x); }), labs = labelsFor(v, labels), W = Math.max(10, o.width), fills = '█▓▒░▚▞▙·';
      if (pos.length > 8) {   // the seven biggest by name, the rest as "other"
        var keep = pos.map(function (x, i) { return i; }).sort(function (a, b) { return pos[b] - pos[a]; }).slice(0, 7).sort(function (a, b) { return a - b; });
        var other = pos.reduce(function (a, x, i) { return keep.indexOf(i) >= 0 ? a : a + x; }, 0);
        labs = keep.map(function (i) { return labs[i]; }).concat('other'); pos = keep.map(function (i) { return pos[i]; }).concat(other);
      }
      var tot = pos.reduce(function (a, b) { return a + b; }, 0) || 1;
      var bar = '', used = 0;
      pos.forEach(function (x, i) { var n = i === pos.length - 1 ? W - used : Math.round(x / tot * W); n = Math.max(0, Math.min(n, W - used)); bar += rep(fills[i % fills.length], n); used += n; });
      var legend = pos.map(function (x, i) { return fills[i % fills.length] + ' ' + labs[i] + ' ' + Math.round(x * 100 / tot) + '%'; }).join('  ');
      return bar + '\n' + legend;
    } },
    { id: 'summary', name: 'Summary line', group: 'Summary', tags: 'statistics stats mean median count total', render: function (v, o) {
      var s = stats(v);
      return mapChars('▁▂▃▄▅▆▇█')(v, o) + '  n ' + s.n + ' · Σ ' + fmt(s.sum) + ' · mean ' + fmt(s.mean) + ' · median ' + fmt(s.median) + ' · ' + fmt(s.min) + '–' + fmt(s.max);
    } }
  ];
  function lineChart(v, o) {
    // Box-drawing line in the style of asciichart: ─ ╭ ╮ ╰ ╯ │
    var w = fit(v, o.width), H = Math.max(2, o.height), r = range(w, o.zero), g = [], i, y;
    for (i = 0; i < H; i++) g.push(new Array(w.length).fill(' '));
    var ys = w.map(function (x) { return level(x, r, H); });
    for (var c = 0; c < ys.length; c++) {
      var cur = ys[c], prev = c > 0 ? ys[c - 1] : cur;
      if (cur === prev) { g[H - 1 - cur][c] = '─'; continue; }
      if (cur > prev) { g[H - 1 - prev][c] = '╯'; g[H - 1 - cur][c] = '╭'; for (y = prev + 1; y < cur; y++) g[H - 1 - y][c] = '│'; }
      else { g[H - 1 - prev][c] = '╮'; g[H - 1 - cur][c] = '╰'; for (y = cur + 1; y < prev; y++) g[H - 1 - y][c] = '│'; }
    }
    return withAxis(g.map(function (row) { return row.join(''); }).join('\n'), r, o);
  }
  function divergingColumns(v, o) {
    var w = fit(v, o.width), m = Math.max.apply(null, w.map(Math.abs)) || 1, half = Math.max(1, Math.floor(Math.max(2, o.height) / 2)), rows = [], row;
    for (row = half - 1; row >= 0; row--) rows.push(w.map(function (x) { var e = Math.round(Math.max(0, x) / m * half * 8) - row * 8; return e >= 8 ? '█' : e > 0 ? EIGHTHS_UP[e] : ' '; }).join(''));
    rows.push(w.map(function (x) { return x === 0 ? '─' : '┄'; }).join('').replace(/┄/g, '─'));
    for (row = 0; row < half; row++) rows.push(w.map(function (x) { var e = Math.round(Math.max(0, -x) / m * half * 2) - row * 2; return e >= 2 ? '█' : e > 0 ? '▀' : ' '; }).join(''));
    if (!o.annotate) return rows.join('\n');
    var top = fmt(m), bot = fmt(-m), lw = Math.max(top.length, bot.length, 1);
    return rows.map(function (l, i) { return padL(i === 0 ? top : i === half ? '0' : i === rows.length - 1 ? bot : '', lw) + ' ┤' + l; }).join('\n');
  }
  function hbars(v, o, labels, bar) {
    var labs = labelsFor(v, labels), lw = Math.max.apply(null, labs.map(strW)), W = Math.max(4, o.width);
    var lo = Math.min(0, Math.min.apply(null, v)), hi = Math.max.apply(null, v), r = { lo: lo, hi: hi };
    var vals = v.map(fmt), vw = Math.max.apply(null, vals.map(strW));
    return v.map(function (x, i) {
      var b = bar(frac(x, r), W);
      return padR(labs[i], lw) + ' │' + padR(b, W) + ' ' + padL(vals[i], vw);
    }).join('\n').replace(/[ ]+$/gm, '');
  }

  var BY_ID = {};
  STYLES.forEach(function (s) { BY_ID[s.id] = s; });
  var DEFAULTS = { width: 32, height: 5, zero: false, annotate: false };
  function render(id, input, opts) {
    var st = BY_ID[id];
    if (!st) throw new Error('Unknown chart style: ' + id);
    var p = Array.isArray(input) ? { values: input, labels: null } : parse(input);
    if (!p.values.length) return '';
    var o = Object.assign({}, DEFAULTS, opts || {});
    o.width = Math.max(4, Math.min(200, o.width | 0)); o.height = Math.max(1, Math.min(40, o.height | 0));
    return st.render(p.values, o, p.labels).replace(/ +$/gm, '').replace(/\n+$/, '');
  }

  // ================================================================ the picker (browser only)
  var LAST_KEY = 'cade-spark-last';
  function loadLast() { try { return JSON.parse(localStorage.getItem(LAST_KEY)) || null; } catch (e) { return null; } }
  function saveLast(v) { try { localStorage.setItem(LAST_KEY, JSON.stringify(v)); } catch (e) {} }
  function fence(text) { return '```\n' + text + '\n```'; }
  // Put `chart` into the note relative to the numbers ctx covers.
  function place(ctx, chart, where, fenced, multi) {
    var src = ctx.text, block = fenced ? fence(chart) : chart;
    if (where === 'replace') ctx.selection = block;
    else if (where === 'inline' && !multi) ctx.selection = src.replace(/\s+$/, '') + '  ' + chart;
    else ctx.selection = src.replace(/\s+$/, '') + '\n' + block;
  }
  function toast(m, t) { try { root.showToast(m, t || 'info', 2600); } catch (e) {} }

  function gallery(ctx) {
    var D = root.CadeDialog;
    var p = parse(ctx.text);
    if (!p.values.length) { toast('No numbers found — select a series like 3, 7, 2, 9', 'error'); return Promise.resolve(); }
    var last = loadLast() || {};
    var o = Object.assign({}, DEFAULTS, last.opts || {});
    var where = last.where || 'below', fenced = !!last.fenced, chosen = BY_ID[last.id] ? last.id : 'blocks', q = '';
    if (!D) {   // no dialog library: a numbered prompt
      var list = STYLES.map(function (s, i) { return (i + 1) + '. ' + s.name; }).join('\n');
      var ans = root.prompt('Chart style (number):\n' + list, String(STYLES.indexOf(BY_ID[chosen]) + 1));
      var st = STYLES[(parseInt(ans, 10) || 0) - 1];
      if (!st) return Promise.resolve();
      place(ctx, render(st.id, p.values.length && p.labels ? ctx.text : p.values, o), where, fenced, st.multi);
      return Promise.resolve();
    }
    return new Promise(function (resolve) {
      var h = D.h, ui = D.ui, done = false, grid, dlg;
      function input() { return p.labels ? ctx.text : p.values; }
      function insert(id) {
        var st = BY_ID[id || chosen];
        var out = render(st.id, input(), o);
        saveLast({ id: st.id, opts: o, where: where, fenced: fenced });
        if (where === 'copy') {
          (navigator.clipboard ? navigator.clipboard.writeText(fenced ? fence(out) : out) : Promise.reject()).then(function () { toast('Chart copied', 'success'); }, function () { toast('Couldn’t copy', 'error'); });
        } else place(ctx, out, where, fenced, st.multi);
        done = true; dlg.close(); resolve();
      }
      function paint() {
        grid.innerHTML = '';
        var items = D.fuzzy.rank(STYLES, q, function (s) { return [[s.name, 3], [s.tags, 1.5], [s.group, 1]]; });
        if (!items.length) { grid.appendChild(h('div', { class: 'cd-empty', html: '<b>No chart matches</b>Try “bar”, “line”, “heat” or “box”.' })); return; }
        var lastGroup = null;
        items.forEach(function (r) {
          var s = r.item;
          if (!q.trim() && s.group !== lastGroup) { grid.appendChild(h('div', { class: 'spk-g cd-micro', text: s.group })); lastGroup = s.group; }
          var txt; try { txt = render(s.id, input(), o); } catch (e) { txt = '(can’t draw this series)'; }
          var card = h('button', { type: 'button', class: 'spk-card' + (s.id === chosen ? ' on' : ''), 'data-id': s.id, title: 'Click to choose · double-click to insert' },
            [h('span', { class: 'spk-name', html: D.fuzzy.mark(s.name, r.hits[0]) }), h('pre', { class: 'spk-pre', text: txt })]);
          card.addEventListener('click', function () { chosen = s.id; [].forEach.call(grid.querySelectorAll('.spk-card'), function (c) { c.classList.toggle('on', c === card); }); });
          card.addEventListener('dblclick', function () { insert(s.id); });
          card.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); insert(s.id); } });
          grid.appendChild(card);
        });
      }
      var optsBar = h('div', { class: 'spk-opts' });
      function lab(t, c) { return h('label', { class: 'spk-opt' }, [h('span', { class: 'cd-micro', text: t }), c]); }
      optsBar.appendChild(lab('Width', ui.number(o.width, function (n) { o.width = n; paint(); }, { min: 4, max: 200, live: true, width: 64 })));
      optsBar.appendChild(lab('Rows', ui.number(o.height, function (n) { o.height = n; paint(); }, { min: 1, max: 40, live: true, width: 56 })));
      optsBar.appendChild(lab('From zero', ui.toggle(o.zero, function (b) { o.zero = b; paint(); })));
      optsBar.appendChild(lab('Labels', ui.toggle(o.annotate, function (b) { o.annotate = b; paint(); })));
      optsBar.appendChild(lab('Code block', ui.toggle(fenced, function (b) { fenced = b; })));
      optsBar.appendChild(lab('Put it', ui.segmented(where, [{ value: 'below', label: 'Below', tip: 'Insert under the numbers' }, { value: 'inline', label: 'Inline', tip: 'After the numbers on the same line (one-line charts)' }, { value: 'replace', label: 'Replace', tip: 'Replace the numbers' }, { value: 'copy', label: 'Copy', tip: 'Copy to the clipboard' }], function (v) { where = v; })));
      dlg = D.open({
        title: 'Sparkcharts', icon: '▁▃▆', width: 980, height: 820, className: 'spk-dlg',
        subtitle: p.values.length + ' number' + (p.values.length === 1 ? '' : 's') + (p.labels ? ' with labels' : '') + ' · ' + (p.delim || '') + ' · ' + STYLES.length + ' styles',
        search: { placeholder: 'Find a chart — bar, line, heat, box…', onInput: function (v) { q = v; paint(); }, onEnter: function () { var f = grid.querySelector('.spk-card'); if (f) insert(f.getAttribute('data-id')); } },
        body: function (b) { b.appendChild(optsBar); grid = h('div', { class: 'spk-grid' }); b.appendChild(grid); paint(); setTimeout(function () { var on = grid.querySelector('.spk-card.on'); if (on) on.scrollIntoView({ block: 'nearest' }); }, 30); },
        footer: [{ left: true, node: h('span', { class: 'cd-tag', text: 'Click to choose · double-click or Enter to insert' }) }, { label: 'Cancel', kind: 'ghost', onClick: function (d) { d.close(); } }, { label: 'Insert chart', kind: 'primary', onClick: function () { insert(); } }],
        onClose: function () { if (!done) resolve(); }
      });
    });
  }
  if (typeof document !== 'undefined' && !document.getElementById('spk-style')) {
    var css = document.createElement('style');
    css.id = 'spk-style';
    css.textContent = [
      '.spk-dlg .cd-body{padding:12px 16px 20px}',
      '.spk-opts{position:sticky;top:-12px;z-index:2;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;margin:-12px -16px 12px;padding:10px 16px;background:var(--cd-bg2);border-bottom:1px solid var(--cd-line)}',
      '.spk-opt{display:inline-flex;align-items:center;gap:6px}',
      '.spk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px}',
      '.spk-g{grid-column:1/-1;padding:8px 2px 2px;border-bottom:1px solid var(--cd-line)}',
      '.spk-card{display:flex;flex-direction:column;align-items:stretch;gap:6px;min-width:0;padding:8px 10px;border:1px solid var(--cd-line);border-radius:10px;background:var(--cd-bg);color:var(--cd-ink);text-align:left;cursor:pointer;font:inherit;transition:border-color .14s,box-shadow .14s,background-color .14s}',
      '.spk-card:hover{border-color:var(--cd-accent-line);background:var(--cd-accent-soft)}',
      '.spk-card.on{border-color:var(--cd-accent);box-shadow:var(--cd-lift),inset 0 0 0 1px var(--cd-accent);background:var(--cd-accent-soft)}',
      '.spk-card:focus-visible{outline:none;box-shadow:var(--cd-ring)}',
      '.spk-name{font-size:12px;font-weight:600}',
      '.spk-pre{margin:0;max-height:150px;overflow:hidden;font:12px/1.15 var(--cd-mono);color:var(--cd-ink);white-space:pre}'
    ].join('\n');
    document.head.appendChild(css);
  }

  // A quick sparkline and "same again" for the two other palette rows.
  function quick(ctx) {
    var p = parse(ctx.text);
    if (!p.values.length) { toast('No numbers found — select a series like 3, 7, 2, 9', 'error'); return; }
    place(ctx, render('blocks', p.values, DEFAULTS), 'inline', false, p.labels != null);
  }
  function again(ctx) {
    var last = loadLast();
    if (!last || !BY_ID[last.id]) return gallery(ctx);
    var p = parse(ctx.text);
    if (!p.values.length) { toast('No numbers found', 'error'); return; }
    var out = render(last.id, p.labels ? ctx.text : p.values, last.opts);
    if (last.where === 'copy') { navigator.clipboard.writeText(last.fenced ? fence(out) : out); toast('Chart copied', 'success'); return; }
    place(ctx, out, last.where, last.fenced, BY_ID[last.id].multi);
  }

  var API = { parse: parse, STYLES: STYLES, render: render, stats: stats, fmt: fmt, fit: fit, gallery: gallery, quick: quick, again: again, place: place, DEFAULTS: DEFAULTS };
  root.__CADE_SPARK__ = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;

  if (!root.Cade || typeof root.Cade.registerScript !== 'function') return;
  var registerScript = function (src) { root.Cade.registerScript(src); };
  registerScript(`/**
  {
    "name": "Sparkcharts…",
    "description": "Turn a series of numbers into a text chart — sparklines, bars, line, braille, heatmaps, box plots and more (pick from a gallery)",
    "author": "Cade",
    "icon": "▁▃▆",
    "tags": "sparkline,spark,chart,graph,plot,ascii,bars,histogram,braille,visualize,numbers,trend"
  }
**/
async function main(ctx) { await window.__CADE_SPARK__.gallery(ctx); }`);
  registerScript(`/**
  {
    "name": "Sparkline (quick)",
    "description": "Append a ▁▂▅█ sparkline after the selected numbers",
    "author": "Cade",
    "icon": "▂▅",
    "tags": "sparkline,spark,chart,inline,trend,numbers"
  }
**/
function main(ctx) { window.__CADE_SPARK__.quick(ctx); }`);
  registerScript(`/**
  {
    "name": "Sparkchart (repeat last style)",
    "description": "Chart the selected numbers with the style and options you used last",
    "author": "Cade",
    "icon": "↻▃",
    "tags": "sparkline,chart,repeat,again,last"
  }
**/
async function main(ctx) { await window.__CADE_SPARK__.again(ctx); }`);
})();
