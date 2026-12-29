/* Card Wallet — loyalty and membership cards, ready at the checkout.
 * A tap shows a card full size: white ground, the code as large as the screen allows with whole
 * pixels per bar and its quiet zones, sideways when it would be too fine, the number in groups.
 * Cards come in from the camera (found live), a photo or the number typed in.
 * Drawing and reading the codes need no page: node txt/widgets/cardwallet/cardwallet.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Kinds of code, check digits, a guess from the number
  // =========================================================================
  const KINDS = { ean13: 'EAN-13', upca: 'UPC-A', ean8: 'EAN-8', code128: 'Code 128', code39: 'Code 39', itf: 'ITF', qr: 'QR code', datamatrix: 'Data Matrix', pdf417: 'PDF417' };
  const TWO_D = { qr: 1, datamatrix: 1, pdf417: 1 };
  const isDigits = s => /^\d+$/.test(s);
  // the GS1 check digit of what comes before it (EAN, UPC, ITF-14)
  function mod10(body) { let s = 0; for (let i = body.length - 1, w = 3; i >= 0; i--, w = 4 - w) s += (body.charCodeAt(i) - 48) * w; return (10 - s % 10) % 10; }
  const checks = s => isDigits(s) && s.length > 1 && mod10(s.slice(0, -1)) === +s[s.length - 1];
  // what is typed: spaces and dashes go when only digits are left
  function tidy(text) { const t = String(text == null ? '' : text).trim(), d = t.replace(/[\s-]+/g, ''); return isDigits(d) ? d : t; }
  function guess(text) {
    const t = tidy(text);
    if (isDigits(t) && checks(t)) { if (t.length === 13) return 'ean13'; if (t.length === 12) return 'upca'; if (t.length === 8) return 'ean8'; }
    return 'code128';
  }
  const C39 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
  // '' when the number can be drawn as this kind, else what is wrong
  function problem(kind, text) {
    const t = tidy(text), n = t.length;
    if (!n) return 'Type the number';
    const need = (len, name) => (!isDigits(t) || n !== len ? name + ' has ' + len + ' digits' : !checks(t) ? 'The last digit should be ' + mod10(t.slice(0, -1)) : '');
    if (kind === 'ean13') return need(13, 'EAN-13');
    if (kind === 'upca') return need(12, 'UPC-A');
    if (kind === 'ean8') return need(8, 'EAN-8');
    if (kind === 'itf') return !isDigits(t) ? 'ITF holds digits only' : n % 2 ? 'ITF needs an even number of digits' : '';
    if (kind === 'code39') return [...t.toUpperCase()].every(c => C39.includes(c)) ? (n > 60 ? 'Too long for Code 39' : '') : 'Code 39 holds A–Z, 0–9 and - . $ / + % only';
    if (kind === 'code128') return /^[\x20-\x7e]+$/.test(t) ? (n > 80 ? 'Too long for Code 128' : '') : 'Code 128 holds plain letters, digits and signs';
    if (kind === 'qr') return n > 1200 || new TextEncoder().encode(t).length > 1200 ? 'Too long' : '';     // bytes: 1,200 of “é” don’t fit
    if (kind === 'datamatrix' || kind === 'pdf417') return n > 600 ? 'Too long' : '';
    return 'Unknown kind';
  }
  // the number in groups that are easy to read out
  function groups(kind, text) {
    const t = tidy(text);
    if (kind === 'ean13' && t.length === 13) return t[0] + ' ' + t.slice(1, 7) + ' ' + t.slice(7);
    if (kind === 'upca' && t.length === 12) return t[0] + ' ' + t.slice(1, 6) + ' ' + t.slice(6, 11) + ' ' + t[11];
    if (kind === 'ean8' && t.length === 8) return t.slice(0, 4) + ' ' + t.slice(4);
    if (isDigits(t) && t.length > 5) return t.replace(/(\d{4})(?=\d)/g, '$1 ');
    return t;
  }

  // =========================================================================
  // Drawing: 1D codes become runs of modules, bar first; quiet = modules left and right
  // =========================================================================
  const L_W = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'];     // L and R: space bar space bar / bar space bar space
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const G_W = L_W.map(p => p.split('').reverse().join(''));
  const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
    '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
    '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
    '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
    '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
    '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
  const C39W = [0x034, 0x121, 0x061, 0x160, 0x031, 0x130, 0x070, 0x025, 0x124, 0x064, 0x109, 0x049, 0x148, 0x019, 0x118, 0x058, 0x00D, 0x10C, 0x04C, 0x01C, 0x103, 0x043, 0x142, 0x013, 0x112, 0x052,
    0x007, 0x106, 0x046, 0x016, 0x181, 0x0C1, 0x1C0, 0x091, 0x190, 0x0D0, 0x085, 0x184, 0x0C4, 0x0A8, 0x0A2, 0x08A, 0x02A], C39STAR = 0x094;
  const ITFW = ['00110', '10001', '01001', '11000', '00101', '10100', '01100', '00011', '10010', '01010'];
  const WIDE = 3;                                                     // Code 39 and ITF: wide = 3 narrow
  const nums = s => s.split('').map(Number);

  function ean(d) {                                                   // 13 digits (or 8) → runs
    const out = [1, 1, 1], eight = d.length === 8, left = eight ? d.slice(0, 4) : d.slice(1, 7), right = eight ? d.slice(4) : d.slice(7), par = eight ? 'LLLL' : PARITY[+d[0]];
    // the runs of a digit in the left half start with a space, so its widths go after the guard's last bar
    [...left].forEach((c, i) => out.push(...nums((par[i] === 'L' ? L_W : G_W)[+c])));
    out.push(1, 1, 1, 1, 1);
    [...right].forEach(c => out.push(...nums(L_W[+c])));
    out.push(1, 1, 1);
    return out;                                                       // bar, space, … — the first L digit starts with a space after the guard's bar
  }
  // values of Code 128 for a text: C for runs of digits, else B
  function c128values(t) {
    const v = [], at = i => { let j = i; while (j < t.length && t.charCodeAt(j) >= 48 && t.charCodeAt(j) <= 57) j++; return j - i; };
    let set = '', i = 0;
    while (i < t.length) {
      const r = at(i), end = i + r === t.length, wantC = i === 0 ? r >= 4 || (r === 2 && end) : r >= 6 || (r >= 4 && end);
      if (wantC) {
        if (r % 2) { if (set !== 'B') { v.push(set ? 100 : 104); set = 'B'; } v.push(t.charCodeAt(i) - 32); i++; }    // odd: one digit in B first
        if (set !== 'C') { v.push(set ? 99 : 105); set = 'C'; }
        while (at(i) >= 2) { v.push(+t.substr(i, 2)); i += 2; }
        continue;
      }
      if (set !== 'B') { v.push(set ? 100 : 104); set = 'B'; }
      v.push(t.charCodeAt(i) - 32); i++;
    }
    let s = v[0];
    for (let k = 1; k < v.length; k++) s += v[k] * k;
    v.push(s % 103);
    return v;
  }
  // → { kind, runs, quiet: [left, right], text } (1D) or { kind, grid: [[0/1]], quiet, text } (2D, needs lib for QR …)
  function build(kind, text, lib) {
    const t = tidy(text);
    if (problem(kind, t)) return null;
    if (kind === 'upca') return Object.assign(build('ean13', '0' + t), { kind, text: t, quiet: [9, 9] });
    if (kind === 'ean13') return { kind, text: t, runs: ean(t), quiet: [11, 7] };
    if (kind === 'ean8') return { kind, text: t, runs: ean(t), quiet: [7, 7] };
    if (kind === 'code128') return { kind, text: t, runs: [].concat(...c128values(t).map(x => nums(C128[x])), nums(C128[106])), quiet: [10, 10] };
    if (kind === 'code39') {
      const u = t.toUpperCase(), runs = [], char = w => { for (let b = 8; b >= 0; b--) runs.push((w >> b) & 1 ? WIDE : 1); };
      [C39STAR, ...[...u].map(c => C39W[C39.indexOf(c)]), C39STAR].forEach((w, i) => { if (i) runs.push(1); char(w); });
      return { kind, text: u, runs, quiet: [10, 10] };
    }
    if (kind === 'itf') {
      const runs = [1, 1, 1, 1];
      for (let i = 0; i < t.length; i += 2) { const a = ITFW[+t[i]], b = ITFW[+t[i + 1]]; for (let k = 0; k < 5; k++) runs.push(a[k] === '1' ? WIDE : 1, b[k] === '1' ? WIDE : 1); }
      runs.push(WIDE, 1, 1);
      return { kind, text: t, runs, quiet: [10, 10] };
    }
    if (kind === 'qr') {
      if (!lib || !lib.qr) return null;
      const q = lib.qr.encode(t, 'M');
      return { kind, text: t, grid: q.modules.map(r => r.map(x => (x ? 1 : 0))), quiet: 4 };
    }
    if (kind === 'datamatrix' || kind === 'pdf417') {
      const def = lib && lib.cl && lib.cl.get(kind === 'pdf417' ? 'pdf417' : 'data-matrix');
      if (!def) return null;
      const g = svgGrid(def.encode(t).svg);
      return g && { kind, text: t, grid: g.grid, quiet: 0, tall: kind === 'pdf417' ? 3 : 1 };
    }
    return null;
  }
  // Cipher Lab draws Data Matrix and PDF417 as one path of rectangles (quiet zone included) → a grid
  function svgGrid(svg) {
    const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svg), d = /<path[^>]* d="([^"]*)"/.exec(svg);
    if (!vb) return null;
    const W = +vb[1], H = +vb[2], grid = Array.from({ length: H }, () => new Array(W).fill(0));
    if (!d) return { grid };
    const tok = d[1].match(/[MmhvzZ]|-?\d+(?:\.\d+)?/g) || [];
    let x = 0, y = 0, sx = 0, sy = 0, w = 0;
    for (let i = 0; i < tok.length; i++) {
      const c = tok[i];
      if (c === 'M') { x = sx = +tok[++i]; y = sy = +tok[++i]; } else if (c === 'm') { x = sx = sx + +tok[++i]; y = sy = sy + +tok[++i]; }
      else if (c === 'h') { const a = +tok[++i]; if (a > 0) w = a; x += a; }
      else if (c === 'v') { const b = +tok[++i]; if (b > 0) for (let yy = y; yy < y + b; yy++) for (let xx = x - w; xx < x; xx++) if (grid[yy] && xx >= 0 && xx < W) grid[yy][xx] = 1; y += b; }
      else if (c === 'z' || c === 'Z') { x = sx; y = sy; }
    }
    return { grid };
  }
  // modules from left to right of a 1D code, quiet zones included
  const width = c => c.quiet[0] + c.runs.reduce((s, x) => s + x, 0) + c.quiet[1];

  // How large it can be: whole device pixels per module; sideways if that gives more and upright is too fine.
  // w, h in device pixels, room left for the number below; → { side, px, … }
  function place(code, w, h, dpr) {
    if (code.grid) {
      const rows = code.grid.length, cols = code.grid[0].length, q = code.quiet * 2, tall = code.tall || 1;
      const up = Math.floor(Math.min(w / (cols + q), h / (rows * tall + q))), side = Math.floor(Math.min(h / (cols + q), w / (rows * tall + q)));
      return { side: code.tall > 1 && side > up && up < 2 * dpr, px: Math.max(1, code.tall > 1 && side > up && up < 2 * dpr ? side : up) };
    }
    const m = width(code), up = Math.floor(w / m), side = Math.floor(h / m);
    const turn = (up < 2 * dpr && side > up) || (up < 1 && h > w);   // under two CSS pixels a module is too fine for many scanners
    return { side: turn, px: (turn ? side : up) || (turn ? h : w) / m };   // not even one pixel: scaled to fit rather than cut
  }

  // =========================================================================
  // Reading 1D codes from gray pixels: edges along many lines, runs, patterns with tolerance
  // =========================================================================
  // samples of one line → runs: space, bar, space, …, space (first and last reach the ends of the line)
  const TUNE = { floor: 0.22, rel: 0.09 };
  // smooth: against noise (1-2-1, a difference over two pixels); else raw differences, for fine bars
  function lineRuns(s, n, out, smooth) {
    const a = smooth ? new Float32Array(n) : s, g = new Float32Array(n);
    let lo = 255, hi = 0;
    for (let i = 0; i < n; i++) { if (smooth) a[i] = (s[i > 0 ? i - 1 : 0] + 2 * s[i] + s[i < n - 1 ? i + 1 : n - 1]) / 4; if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
    if (hi - lo < 24) return null;
    if (smooth) for (let i = 1; i < n - 1; i++) g[i] = a[i + 1] - a[i - 1];
    else for (let i = 0; i < n - 1; i++) g[i] = a[i + 1] - a[i];                // between i and i + 1
    // the contrast around each place: flat or merely noisy parts give no edges
    const R = 12, B = Math.ceil(n / R), bl = new Float32Array(B), bh = new Float32Array(B);
    for (let b = 0; b < B; b++) { let x = 255, y = 0; for (let i = b * R, e = Math.min(n, i + R); i < e; i++) { if (a[i] < x) x = a[i]; if (a[i] > y) y = a[i]; } bl[b] = x; bh[b] = y; }
    const range = new Float32Array(B), span = 3;
    for (let b = 0; b < B; b++) { let x = 255, y = 0; for (let c = Math.max(0, b - span); c <= Math.min(B - 1, b + span); c++) { if (bl[c] < x) x = bl[c]; if (bh[c] > y) y = bh[c]; } range[b] = y - x; }
    const floor = Math.max(20, (hi - lo) * TUNE.floor), e = out || [];
    e.length = 0;
    let last = 0, lastM = 0;
    for (let i = 2; i < n - 2; i++) {
      const v = g[i], m = v < 0 ? -v : v, r = range[(i / R) | 0];
      if (r < floor || m < Math.max(5, r * TUNE.rel)) continue;
      const l = g[i - 1] * v > 0 ? Math.abs(g[i - 1]) : 0, q = g[i + 1] * v > 0 ? Math.abs(g[i + 1]) : 0;     // neighbors going the other way are other edges
      if (m < l || m <= q) continue;
      const den = l - 2 * m + q, x = i + (smooth ? 0 : 0.5) + (den < 0 ? 0.5 * (l - q) / den : 0), sg = v < 0 ? -1 : 1;
      if (last === sg) { if (m > lastM) { e[e.length - 1] = x; lastM = m; } continue; }
      if (!last && sg > 0) continue;                                  // the line starts in the dark: from the first bar on
      e.push(x); last = sg; lastM = m;
    }
    if (last < 0) e.pop();                                            // ends in a bar that never ends
    if (e.length < 20) return null;
    const runs = new Float32Array(e.length + 1);
    runs[0] = e[0];
    for (let i = 1; i < e.length; i++) runs[i] = e[i] - e[i - 1];
    runs[e.length] = n - e[e.length - 1];
    return runs;
  }

  // how far widths r[i…i+k-1], scaled to `mod` modules in all, are from a pattern → summed difference.
  // Ink that spreads makes every bar wider and every space narrower by the same: that part is taken out first.
  const dif = new Float32Array(8);
  function off(r, i, k, mod, pat) {
    let s = 0; for (let j = 0; j < k; j++) s += r[i + j];
    const f = mod / s; let ink = 0;
    for (let j = 0; j < k; j++) { const d = r[i + j] * f - pat[j]; dif[j] = d; ink += (i + j) & 1 ? d : -d; }
    ink = K.clamp(ink / k, -0.4, 0.4);
    let e = 0;
    for (let j = 0; j < k; j++) { const x = Math.abs(dif[j] - ((i + j) & 1 ? ink : -ink)); if (x > 0.7) return 99; e += x; }
    return e;
  }
  function best(r, i, k, mod, pats, from, to) {
    let b = -1, bd = 99, second = 99;
    for (let p = from; p < to; p++) { const d = off(r, i, k, mod, pats[p]); if (d < bd) { second = bd; bd = d; b = p; } else if (d < second) second = d; }
    return bd < 0.22 * k + 0.3 && second - bd > 0.15 ? b : -1;
  }
  const sum = (r, i, k) => { let s = 0; for (let j = 0; j < k; j++) s += r[i + j]; return s; };
  const PL = L_W.map(nums), PG = G_W.map(nums), P128 = C128.map(nums);
  const near = (x, m, a, b) => x >= m * a && x <= m * b;

  // EAN-13 / UPC-A / EAN-8 starting with the bar r[i]
  function readEAN(r, i, eight) {
    const k = eight ? 43 : 59, mods = eight ? 67 : 95, half = eight ? 4 : 6;
    if (i + k >= r.length) return null;
    const m = sum(r, i, k) / mods;
    if (r[i - 1] < m * 4 || r[i + k] < m * 3) return null;
    for (const j of [i, i + 1, i + 2, i + k - 3, i + k - 2, i + k - 1]) if (!near(r[j], m, 0.4, 1.9)) return null;
    const mid = i + 3 + half * 4;
    for (let j = mid; j < mid + 5; j++) if (!near(r[j], m, 0.4, 1.9)) return null;
    let par = '', d = '';
    for (let q = 0; q < half; q++) {
      const at = i + 3 + q * 4, a = best(r, at, 4, 7, PL, 0, 10), b = eight ? -1 : best(r, at, 4, 7, PG, 0, 10);
      if (a >= 0 && (b < 0 || off(r, at, 4, 7, PL[a]) <= off(r, at, 4, 7, PG[b]))) { par += 'L'; d += a; } else if (b >= 0) { par += 'G'; d += b; } else return null;
    }
    for (let q = 0; q < half; q++) { const a = best(r, mid + 5 + q * 4, 4, 7, PL, 0, 10); if (a < 0) return null; d += a; }
    if (eight) { if (par !== 'LLLL') return null; } else { const f = PARITY.indexOf(par); if (f < 0) return null; d = f + d; }
    if (!checks(d)) return null;
    return eight ? { kind: 'ean8', text: d } : d[0] === '0' ? { kind: 'upca', text: d.slice(1) } : { kind: 'ean13', text: d };
  }
  // Code 128: start, values, check, stop
  function read128(r, i) {
    if (i + 19 >= r.length) return null;
    const m0 = sum(r, i, 6) / 11;
    if (r[i - 1] < m0 * 5) return null;
    const st = best(r, i, 6, 11, P128, 103, 106);
    if (st < 0) return null;
    const v = [st];
    let j = i + 6;
    for (;;) {
      if (j + 7 >= r.length || v.length > 90) return null;
      if (off(r, j, 7, 13, P128[106]) < 0.22 * 7 + 0.3) { const m = sum(r, j, 7) / 13; if (r[j + 7] >= m * 5 && near(m, m0, 0.6, 1.6)) break; }
      const c = best(r, j, 6, 11, P128, 0, 103);
      if (c < 0) return null;
      const m = sum(r, j, 6) / 11;
      if (!near(m, m0, 0.6, 1.6)) return null;
      v.push(c); j += 6;
    }
    if (v.length < 3) return null;
    let s = v[0];
    for (let q = 1; q < v.length - 1; q++) s += v[q] * q;
    if (s % 103 !== v[v.length - 1]) return null;
    let set = v[0] === 103 ? 'A' : v[0] === 104 ? 'B' : 'C', t = '', shift = false;
    for (let q = 1; q < v.length - 1; q++) {
      const x = v[q], cur = shift ? (set === 'A' ? 'B' : 'A') : set; shift = false;
      if (cur === 'C') { if (x < 100) t += (x < 10 ? '0' : '') + x; else if (x === 100) set = 'B'; else if (x === 101) set = 'A'; continue; }
      if (x < 96) { t += cur === 'A' ? String.fromCharCode(x < 64 ? x + 32 : x - 64) : String.fromCharCode(x + 32); continue; }
      if (x === 98) shift = true; else if (x === 99) set = 'C'; else if (x === 100 && cur === 'A') set = 'B'; else if (x === 101 && cur === 'B') set = 'A';
    }
    return t ? { kind: 'code128', text: t } : null;
  }
  // nine (or five) widths → bits, wide = 1, when there are exactly `wide` clearly wider ones
  function wideBits(r, i, k, step, wide) {
    const w = []; for (let j = 0; j < k; j++) w.push(r[i + j * step]);
    const s = w.slice().sort((a, b) => b - a), lo = s[wide - 1], hi = s[wide];
    if (lo < hi * 1.6 || s[0] > s[k - 1] * 4.5) return -1;
    let b = 0; for (let j = 0; j < k; j++) b = b * 2 + (w[j] >= lo ? 1 : 0);
    return b;
  }
  function read39(r, i) {
    if (i + 29 >= r.length || wideBits(r, i, 9, 1, 3) !== C39STAR) return null;
    const cw = sum(r, i, 9), n = cw / (6 + 3 * WIDE);
    if (r[i - 1] < n * 6) return null;
    let j = i + 10, t = '';
    for (;;) {
      if (j + 9 >= r.length || t.length > 60 || !near(r[j - 1], n, 0.4, 3.5)) return null;
      const w = sum(r, j, 9); if (!near(w, cw, 0.75, 1.33)) return null;
      const b = wideBits(r, j, 9, 1, 3);
      if (b === C39STAR) { if (r[j + 9] < n * 6) return null; break; }
      const c = C39W.indexOf(b); if (c < 0) return null;
      t += C39[c]; j += 10;
    }
    return t ? { kind: 'code39', text: t } : null;
  }
  function readITF(r, i) {
    if (i + 26 >= r.length) return null;
    const n = sum(r, i, 4) / 4;
    for (let j = i; j < i + 4; j++) if (!near(r[j], n, 0.5, 1.6)) return null;
    if (r[i - 1] < n * 6) return null;
    let j = i + 4, t = '';
    for (;;) {
      if (j + 3 >= r.length || t.length > 40) return null;
      if (near(r[j], n, 1.8, 4.2) && near(r[j + 1], n, 0.5, 1.6) && near(r[j + 2], n, 0.5, 1.6) && r[j + 3] >= n * 6) break;
      if (j + 10 >= r.length) return null;
      const a = wideBits(r, j, 5, 2, 2), b = wideBits(r, j + 1, 5, 2, 2);
      const x = ITFW.indexOf(K_bits(a)), y = ITFW.indexOf(K_bits(b));
      if (x < 0 || y < 0 || !near(sum(r, j, 10), n, 10, 21)) return null;
      t += x + '' + y; j += 10;
    }
    return t.length >= 6 ? { kind: 'itf', text: t } : null;
  }
  const K_bits = b => (b < 0 ? '' : ('00000' + b.toString(2)).slice(-5));
  function readRuns(r, found) {
    for (let dir = 0; dir < 2; dir++) {
      if (dir) r = r.slice().reverse();
      for (let i = 1; i < r.length - 10; i += 2) {
        if (r[i - 1] < r[i] * 2) continue;                          // no quiet zone before this bar
        const x = readEAN(r, i, false) || readEAN(r, i, true) || read128(r, i) || read39(r, i) || readITF(r, i);
        if (x) { const key = x.kind + ':' + x.text, f = found.get(key); if (f) f.n++; else found.set(key, { kind: x.kind, text: x.text, n: 1 }); }
      }
    }
  }
  // gray pixels (w × h, 0 … 255) → the codes found, each with how many lines read it the same
  // o.angles: directions to try (degrees), o.lines: lines per direction
  function scan(gray, w, h, o) {
    o = o || {};
    const found = new Map(), angles = o.angles || [0, 90, 45, -45, 22, -22, 68, -68], per = o.lines || 13, len = Math.ceil(Math.hypot(w, h)) + 2, buf = new Float32Array(len), edges = [];
    const px = (x, y) => { const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, p = yi * w + xi, a = gray[p], b = gray[p + 1], c = gray[p + w], d = gray[p + w + 1]; return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy; };
    for (const deg of angles) {
      const t = deg * Math.PI / 180, dx = Math.cos(t), dy = Math.sin(t), nx = -dy, ny = dx, cx = w / 2, cy = h / 2;
      const reach = Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2;
      for (let k = 1; k <= per; k++) {
        const o2 = -reach + 2 * reach * k / (per + 1), ox = cx + nx * o2, oy = cy + ny * o2;
        // where the line enters and leaves the picture
        let t0 = -1e9, t1 = 1e9;
        [[dx, ox, w - 1.001], [dy, oy, h - 1.001]].forEach(([d, p, max]) => { if (Math.abs(d) < 1e-9) { if (p < 2 || p > max - 2) t0 = 1e9; return; } let a = (0 - p) / d, b = (max - p) / d; if (a > b) { const z = a; a = b; b = z; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); });
        if (t1 - t0 < 40) continue;
        let n = 0;
        // three lines side by side, averaged: less noise, the bars stay sharp
        const ax = nx * 1.2, ay = ny * 1.2;
        t0 += 2; t1 -= 2;
        for (let s = t0; s <= t1 && n < len; s += 1) { const x = ox + dx * s, y = oy + dy * s; buf[n++] = (px(x, y) * 2 + px(x + ax, y + ay) + px(x - ax, y - ay)) / 4; }
        for (const sm of [false, true]) { const r = lineRuns(buf, n, edges, sm); if (r) readRuns(r, found); }
      }
    }
    // a line that leaves a code without check digit early reads a part of it: what a longer read holds goes
    // (the same for EAN-8 in the middle of an EAN-13 or UPC-A, crossed at a slant)
    const all = [...found.values()], list = all.filter(x => !((x.kind === 'itf' || x.kind === 'code39') && all.some(y => y !== x && y.kind === x.kind && y.text.length > x.text.length && y.text.includes(x.text) && y.n * 2 >= x.n)) &&
      !(x.kind === 'ean8' && all.some(y => (y.kind === 'ean13' || y.kind === 'upca') && y.n >= x.n)));
    return list.sort((a, b) => b.n - a.n);
  }
  // RGBA → gray
  function grayOf(rgba, w, h, into) {
    const g = into && into.length >= w * h ? into : new Uint8Array(w * h);
    for (let i = 0, j = 0; j < w * h; i += 4, j++) g[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
    return g;
  }

  // =========================================================================
  // What is kept: cards (synced), how often each was used, photos only on the device
  // =========================================================================
  // UPC-E (what some readers report) as the UPC-A with the same number: a store's scanner takes either
  function upcE(e) {
    const t = tidy(e); if (!/^[01]\d{7}$/.test(t)) return '';
    const d = t.slice(1, 7), x = d[5];
    const mid = x < '3' ? d[0] + d[1] + x + '0000' + d[2] + d[3] + d[4] : x === '3' ? d.slice(0, 3) + '00000' + d[3] + d[4] : x === '4' ? d.slice(0, 4) + '00000' + d[4] : d.slice(0, 5) + '0000' + x;
    const a = t[0] + mid + t[7];
    return checks(a) ? a : '';
  }
  const KEEP = Object.keys(KINDS);
  function cleanCard(c) {
    const want = KEEP.includes(c.kind) ? c.kind : guess(c.code), code = tidy(c.code).slice(0, 1200), k1 = problem(want, code) ? guess(code) : want;
    const kind = problem(k1, code) && !problem('qr', code) ? 'qr' : k1;          // what no barcode holds (long, not plain ASCII) is still drawn: as a QR code
    return { id: String(c.id), u: +c.u || 0, o: +c.o || 0, name: String(c.name || '').trim().slice(0, 60) || 'Card', code, kind, color: K.clamp(Math.round(+c.color) || 0, 0, 11), note: String(c.note || '').slice(0, 400), pin: c.pin ? 1 : 0 };
  }
  function clean(raw) {
    const cards = (Array.isArray(raw.cards) ? raw.cards : []).filter(c => c && typeof c === 'object' && c.id && tidy(c.code)).map(cleanCard), on = new Set(cards.map(c => c.id)), use = {};
    Object.keys(raw.use && typeof raw.use === 'object' ? raw.use : {}).forEach(id => { const x = raw.use[id]; if (on.has(id) && Array.isArray(x)) use[id] = [Math.max(0, Math.round(+x[0]) || 0), Math.max(0, +x[1] || 0)]; });
    const gone = {}; Object.keys(raw.gone && typeof raw.gone === 'object' ? raw.gone : {}).forEach(id => { const t = +raw.gone[id]; if (t > 0) gone[id] = t; });
    return { cards, use, gone };
  }
  function merge(a, b) {
    const m = K.mergeRows(a.cards, b.cards, a.gone, b.gone), use = {};
    [a.use, b.use].forEach(u => Object.keys(u || {}).forEach(id => { const x = u[id], y = use[id]; use[id] = y ? [Math.max(x[0], y[0]), Math.max(x[1], y[1])] : x.slice(); }));
    return { cards: m.rows, use, gone: m.gone };
  }
  // most used first: pinned, then uses that fade with a half-life of six weeks
  function order(state, now) {
    const score = c => { const u = state.use[c.id] || [0, c.u || 0], days = Math.max(0, (now - (u[1] || c.u || 0)) / 864e5); return (u[0] + 1) * Math.pow(0.5, days / 42); };
    return state.cards.slice().sort((a, b) => b.pin - a.pin || score(b) - score(a) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1));
  }
  function find(cards, q) {
    const w = String(q || '').trim().toLowerCase(); if (!w) return cards;
    return cards.filter(c => (c.name + '\n' + c.note).toLowerCase().includes(w) || c.code.toLowerCase().includes(w.replace(/\s+/g, '')));
  }
  // a backup as text, and what can be read back: that text, or lines like "Name: 1234…"
  function exportText(state) {
    return JSON.stringify({ cardwallet: 1, cards: state.cards.map(c => ({ name: c.name, kind: c.kind, code: c.code, color: c.color, note: c.note || undefined, pin: c.pin || undefined })) }, null, 1);
  }
  function importText(text) {
    const s = String(text || '').trim();
    if (!s) return [];
    if (/^[{[]/.test(s)) {
      try { const j = JSON.parse(s), list = Array.isArray(j) ? j : j.cards; if (Array.isArray(list)) return list.filter(c => c && tidy(c.code)).map(c => { const x = cleanCard(Object.assign({}, c, { id: 'x' })); delete x.id; delete x.u; delete x.o; return x; }); } catch (e) {}
    }
    return s.split(/\r?\n/).filter(l => l.trim()).map((l, i) => {
      const m = /^\s*(?:[-*•]\s*)?(?:(.{1,60}?)\s*[:|,;\t]\s*)?([A-Za-z0-9][A-Za-z0-9 \-.$/+%]{2,80}?)\s*$/.exec(l);
      if (!m || !/\d/.test(m[2])) return null;
      const code = tidy(m[2]);
      return { name: (m[1] || '').trim() || 'Card', code, kind: guess(code), color: (i * 5) % 12, note: '', pin: 0 };
    }).filter(Boolean);
  }

  const Model = { TUNE, KINDS, TWO_D, upcE, mod10, checks, tidy, guess, problem, groups, build, svgGrid, width, place, lineRuns, readRuns, scan, grayOf, clean, merge, order, find, exportText, importText, C128, C39W, C39STAR, ITFW, L_W, PARITY };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('cardwallet.css');
  const ID = 'cardwallet', PHOTO = 'cade-cardwallet-photo:';
  const LIBS = { qr: './txt/widgets/qr/qr-core.js', cl: ['./txt/widgets/cipherlab/cl-core.js', './txt/widgets/cipherlab/cl-barcode.js'] };
  const lib = {};
  // QR, Data Matrix and PDF417 are drawn by files of other widgets, loaded when first needed
  function libsFor(kind) {
    if (kind === 'qr') return lib.qr ? Promise.resolve() : K.load(LIBS.qr).then(() => { lib.qr = window.__cadeQRCore; });
    if (kind === 'datamatrix' || kind === 'pdf417') return lib.cl ? Promise.resolve() : (lib.qr ? Promise.resolve() : libsFor('qr')).then(() => K.load(LIBS.cl[0])).then(() => K.load(LIBS.cl[1])).then(() => { lib.cl = window.CipherLab; });
    return Promise.resolve();
  }
  const NATIVE = { ean_13: 'ean13', ean_8: 'ean8', upc_a: 'upca', code_128: 'code128', code_39: 'code39', itf: 'itf', qr_code: 'qr', data_matrix: 'datamatrix', pdf417: 'pdf417' };
  // what a phone's own reader found → something this widget can draw again
  function fromNative(format, raw) {
    const t = String(raw || '').trim();
    if (format === 'upc_e') { const a = upcE(t); if (a) return { kind: 'upca', text: a.slice(1) }; }
    let kind = NATIVE[format] || (/^[\x20-\x7e]{1,80}$/.test(t) ? 'code128' : 'qr');
    if (kind === 'ean13' && t[0] === '0' && t.length === 13) return { kind: 'upca', text: t.slice(1) };
    if (problem(kind, t)) kind = /^[\x20-\x7e]{1,80}$/.test(t) ? 'code128' : 'qr';
    return problem(kind, t) ? null : { kind, text: t };
  }
  const textOn = hex => { const v = parseInt(hex.slice(1), 16), l = (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; return l > 0.62 ? '#14171a' : '#ffffff'; };
  const fileImage = file => new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('not a picture')); }; i.src = u; });
  const pause = () => new Promise(r => setTimeout(r, 0));

  function open() {
    const F = K.panel({
      id: ID, title: '💳 Card Wallet', size: [420, 680], cls: 'cw',
      more: () => (view === 'card' && cur() ? cardMenu(cur()) : [
        { label: 'Scan a card', icon: 'camera', run: () => scanCard() }, { label: 'From a photo', icon: 'image', run: () => fromPhoto() }, { label: 'Type the number', icon: 'edit', run: () => form(null) }, '-',
        { label: 'Back up as text', icon: 'upload', off: !D.state.cards.length, run: () => exportSheet() }, { label: 'Bring back from text', icon: 'download', run: () => importSheet() }]),
      help: `<p>Tap a card to show it at the checkout: the code fills the screen on white, sideways when it is long.</p>
        <p><b>Add card</b> opens the camera; it finds the barcode by itself. A photo or the typed number work too.</p>
        <p>The cards you use most come first. <b>Keep on top</b> (behind ⋯ on a card) holds one there.</p>
        <p>Cards are on all your devices; photos of them stay on this one.</p>
        <p><kbd>/</kbd> find &nbsp; <kbd>N</kbd> add &nbsp; <kbd>E</kbd> edit &nbsp; <kbd>Esc</kbd> back</p>`,
      helpTitle: 'How it works',
      layout: () => { if (view === 'card') draw(); },
      keys, back: () => { if (view === 'card') { show('home'); return true; } return false; },
      close: () => { urls.forEach(u => URL.revokeObjectURL(u)); }
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean, merge }), () => show(view));
    const P = K.prefs(ID, { open: '' });
    let view = 'home', cardId = '', q = '', code = null, urls = [];
    const cur = () => D.state.cards.find(c => c.id === cardId);
    const now = () => Date.now();

    // ---- what is changed
    function touch(c) { c.u = Math.max(now(), (c.u || 0) + 1); D.save(); }
    function addCard(x) {
      const c = { id: K.uid(), u: now(), o: D.state.cards.reduce((m, y) => Math.max(m, y.o), 0) + 1, name: x.name || 'Card', code: tidy(x.code), kind: x.kind, color: x.color || 0, note: x.note || '', pin: x.pin ? 1 : 0 };
      D.state.cards.push(c); D.save(); return c;
    }
    function remove(c) {
      const t = now(), kept = Object.assign({}, c), use = D.state.use[c.id];
      D.state.cards = D.state.cards.filter(x => x.id !== c.id); D.state.gone[c.id] = t; delete D.state.use[c.id]; D.save();
      show('home');
      F.snack(c.name + ' deleted', 'Undo', () => { delete D.state.gone[kept.id]; kept.u = now(); D.state.cards.push(kept); if (use) D.state.use[kept.id] = use; D.save(); show('home'); });
      F.later(() => { if (!D.state.cards.some(x => x.id === kept.id)) photoKeys(kept.id).forEach(k => Cade.idbStore.remove(k)); }, 6000);
    }
    const photoKeys = id => [PHOTO + id + ':f', PHOTO + id + ':b'];

    // ---- pages
    function show(name) {
      if (view === 'card' && name !== 'card') { F.awake(false); urls.forEach(u => URL.revokeObjectURL(u)); urls = []; }
      if (name === 'card' && !cur()) name = 'home';
      const keep = view === name && F.q('.ck-scroll') ? F.q('.ck-scroll').scrollTop : 0;
      view = name; P.set('open', name === 'card' ? cardId : '');
      F.qa('.cw-page').forEach(n => n.remove());
      const page = K.el('div', { class: 'cw-page cw-' + name });
      F.root.prepend(page);
      (name === 'card' ? cardPage : home)(page);
      const sc = page.querySelector('.ck-scroll'); if (sc) sc.scrollTop = keep;
    }

    function home(page) {
      const all = order(D.state, now()), list = find(all, q);
      if (!all.length) {
        page.innerHTML = `<div class="ck-empty">${K.icon('card')}<b>No cards yet</b><div class="cw-start"><button class="ck-b go" data-do="scan">${K.icon('camera')}Scan a card</button><button class="ck-b" data-do="photo">${K.icon('image')}From a photo</button><button class="ck-b" data-do="type">${K.icon('edit')}Type the number</button></div></div>`;
      } else {
        page.innerHTML = `${all.length >= 9 ? `<input class="ck-in cw-find" type="search" placeholder="Find among ${all.length} cards" aria-label="Find a card" value="${K.esc(q)}">` : ''}
          <div class="ck-scroll"><div class="cw-grid" role="list"></div></div>
          <div class="ck-btns"><button class="ck-b go" data-do="scan">${K.icon('plus')}Add card</button></div>`;
        const grid = page.querySelector('.cw-grid'), fill = () => {
          const hits = find(all, q);
          grid.innerHTML = hits.map(c => { const hue = K.hues[c.color], tail = c.code.replace(/\s/g, '').slice(-4); return `<button class="cw-tile" role="listitem" data-id="${K.esc(c.id)}" style="--c:${hue};--t:${textOn(hue)}" aria-label="${K.esc(c.name)}${c.pin ? ', kept on top' : ''}"><b class="cw-name">${K.esc(c.name)}</b><span class="cw-end">${c.pin ? K.icon('starred') : ''}<span>${TWO_D[c.kind] ? KINDS[c.kind] : '•• ' + K.esc(tail)}</span></span></button>`; }).join('') + (hits.length ? '' : `<p class="ck-p cw-none">No card matches “${K.esc(q)}”</p>`);
        };
        fill();
        const f = page.querySelector('.cw-find');
        if (f) f.addEventListener('input', () => { q = f.value; fill(); });
      }
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.id) openCard(b.dataset.id);
        else ({ scan: scanCard, photo: fromPhoto, type: () => form(null) })[b.dataset.do]();
      });
    }

    function openCard(id) {
      const c = D.state.cards.find(x => x.id === id); if (!c) return;
      const u = D.state.use[id] || [0, 0]; D.state.use[id] = [u[0] + 1, now()]; D.save();
      cardId = id; show('card');
    }
    function cardPage(page) {
      const c = cur(), hue = K.hues[c.color];
      code = null;
      page.innerHTML = `
        <div class="cw-top"><button class="ck-b bare sq" data-do="back" aria-label="Back">${K.icon('prev')}</button><i class="cw-dot" style="background:${hue}"></i><b class="ck-h ck-cut">${K.esc(c.name)}</b><span class="cw-kind">${KINDS[c.kind]}</span></div>
        <div class="cw-code"><canvas role="img" aria-label="${K.esc(KINDS[c.kind] + ' ' + c.code)}"></canvas><span class="cw-wait">${K.icon('barcode')}</span></div>
        ${c.note ? `<p class="cw-note">${K.esc(c.note)}</p>` : ''}
        <div class="cw-pics"></div>
        <div class="ck-btns"><button class="ck-b" data-do="edit">${K.icon('edit')}Edit</button><button class="ck-b go" data-do="back">Done</button></div>`;
      page.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.pic) picture(c, b.dataset.pic);
        else ({ back: () => show('home'), edit: () => form(c) })[b.dataset.do]();
      });
      libsFor(c.kind).then(() => { if (view !== 'card' || cur() !== c) return; code = build(c.kind, c.code, lib); draw(); }, () => { const w = F.q('.cw-wait'); if (w) w.innerHTML = 'This code needs a file that could not be loaded. Try again online.'; });
      pics(c);
      F.awake(true);
      F.say(c.name + ', ' + KINDS[c.kind] + ' shown');
    }
    // the code itself: device pixels, white ground, whole pixels per module, the number under it
    function draw() {
      const box = F.q('.cw-code'), cv = box && box.querySelector('canvas'), c = cur();
      if (!cv || !c) return;
      if (!code) return;
      F.q('.cw-wait').hidden = true;
      const dpr = Math.min(4, window.devicePixelRatio || 1), r = box.getBoundingClientRect(), pad = Math.round(10 * dpr);
      const W = Math.max(10, Math.floor(r.width * dpr)), H = Math.max(10, Math.floor(r.height * dpr));
      cv.width = W; cv.height = H; cv.style.width = W / dpr + 'px'; cv.style.height = H / dpr + 'px';
      const g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      const label = groups(c.kind, c.code);
      // the text takes a line under the code (smaller under a 2D code, and left out when it would make the code smaller);
      // sideways everything turns with it, and the code's length has the long side
      const fsFor = w => Math.round(K.clamp(w / (code.grid ? 22 : 15), 13 * dpr, 30 * dpr));
      const side = place(code, W - 2 * pad, H - 2 * pad, dpr).side, vw = side ? H : W, vh = side ? W : H, fs = fsFor(vw);
      let textH = code.grid && label.length > 60 ? 0 : Math.round(fs * 1.8);
      if (side) { g.translate(W, 0); g.rotate(Math.PI / 2); }
      let px = place(code, vw - 2 * pad, vh - 2 * pad - textH, dpr).px;
      if (code.grid) { const bare = place(code, vw - 2 * pad, vh - 2 * pad, dpr).px; if (px < bare * 0.85) { textH = 0; px = bare; } }
      else px = Math.floor((vw - 2 * pad) / width(code)) || (vw - 2 * pad) / width(code);
      const showText = textH > 0;
      g.fillStyle = '#000';
      let bottom;
      if (code.grid) {
        const rows = code.grid.length, cols = code.grid[0].length, qz = code.quiet, cw2 = (cols + 2 * qz) * px, ch = (rows + 2 * qz) * px;
        const x0 = Math.round((vw - cw2) / 2) + qz * px, y0 = Math.round((vh - textH - ch) / 2) + qz * px;
        for (let y = 0; y < rows; y++) { let x = 0; const row = code.grid[y]; while (x < cols) { if (!row[x]) { x++; continue; } const s = x; while (x < cols && row[x]) x++; g.fillRect(x0 + s * px, y0 + y * px, (x - s) * px, px); } }
        bottom = y0 + rows * px + qz * px;
      } else {
        const M = width(code), cwid = M * px, barH = Math.round(Math.min(vh - 2 * pad - textH, Math.max(cwid * 0.5, 60 * dpr), cwid * 0.7));
        let x = Math.round((vw - cwid) / 2) + code.quiet[0] * px;
        const y0 = Math.round((vh - textH - barH) / 2);
        code.runs.forEach((w, i) => { if (!(i % 2)) g.fillRect(x, y0, w * px, barH); x += w * px; });
        bottom = y0 + barH;
      }
      if (showText) {
        g.font = '600 ' + fs + 'px ' + (K.colors().font || 'system-ui') ; g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillStyle = '#111'; g.fillText(label, vw / 2, bottom + Math.round(fs * 0.45), vw - 2 * pad);
      }
      box.classList.toggle('side', side);
    }
    function pics(c) {
      const box = F.q('.cw-pics'); if (!box) return;
      Promise.all(photoKeys(c.id).map(k => Cade.idbStore.get(k).catch(() => null))).then(got => {
        if (view !== 'card' || cur() !== c || !F.q('.cw-pics')) return;
        box.innerHTML = got.map((x, i) => { const side = i ? 'b' : 'f', name = i ? 'Back' : 'Front'; if (!x || !x.buf) return ''; const u = URL.createObjectURL(new Blob([x.buf], { type: x.type || 'image/jpeg' })); urls.push(u); return `<button class="cw-pic" data-pic="${side}" aria-label="Photo of the ${name.toLowerCase()}"><img src="${u}" alt=""><span>${name}</span></button>`; }).join('');
      });
    }
    function picture(c, side) {
      const img = F.q('[data-pic="' + side + '"] img'); if (!img) return;
      F.sheet({ title: c.name + (side === 'b' ? ': back' : ': front'), full: true, html: `<img class="cw-big" src="${img.src}" alt="Photo of the card">`, buttons: [{ label: 'Remove photo', no: true, run: () => { Cade.idbStore.remove(PHOTO + c.id + ':' + side).then(() => pics(c)); } }, { label: 'Replace', icon: 'camera', run: () => { takePhoto(c, side); } }] });
    }
    function takePhoto(c, side) {
      K.pick({ accept: 'image/*' }).then(files => files[0] && fileImage(files[0])).then(img => {
        if (!img) return;
        const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        return new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.84)).then(b => b.arrayBuffer()).then(buf => Cade.idbStore.set(PHOTO + c.id + ':' + side, { type: 'image/jpeg', buf })).then(() => { if (view === 'card' && cur() === c) pics(c); F.snack('Photo kept on this device', '', null, 2500); });
      }).catch(() => F.flash('That file is not a picture'));
    }
    function cardMenu(c) {
      return [{ label: 'Edit', icon: 'edit', run: () => form(c) }, { label: 'Keep on top', icon: 'star', on: !!c.pin, run: () => { c.pin = c.pin ? 0 : 1; touch(c); F.snack(c.pin ? 'Kept on top' : 'Back in order of use', '', null, 2500); } },
        { label: 'Photo of the front', icon: 'camera', run: () => takePhoto(c, 'f') }, { label: 'Photo of the back', icon: 'camera', run: () => takePhoto(c, 'b') },
        { label: 'Copy the number', icon: 'copy', run: () => K.copy(c.code) }, '-', { label: 'Delete card', icon: 'trash', danger: true, run: () => remove(c) }];
    }

    // ---- a card's details
    function form(c, found) {
      const x = c ? Object.assign({}, c) : Object.assign({ name: '', code: '', kind: 'code128', color: D.state.cards.length % 12, note: '' }, found || {});
      let kindSet = !!c || !!found;
      const sh = F.sheet({ title: c ? 'Card' : 'New card', full: true, html: `
        <label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-f="name" maxlength="60" placeholder="Store or club" value="${K.esc(x.name)}" autocomplete="off"></label>
        <div class="ck-fields"><label class="ck-field cw-wide"><span class="ck-k">Number</span><input class="ck-in" data-f="code" value="${K.esc(x.code)}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
        <label class="ck-field"><span class="ck-k">Kind</span><select class="ck-in" data-f="kind">${Object.keys(KINDS).map(k => `<option value="${k}"${k === x.kind ? ' selected' : ''}>${KINDS[k]}</option>`).join('')}</select></label></div>
        <div class="cw-prev"><canvas aria-hidden="true"></canvas><span class="cw-err" role="status"></span></div>
        <div class="ck-field"><span class="ck-k">Color</span><div class="cw-colors" role="radiogroup" aria-label="Color">${K.hues.map((h, i) => `<button type="button" role="radio" aria-checked="${i === x.color}" aria-label="Color ${i + 1}" data-c="${i}" style="--c:${h}">${K.icon('check')}</button>`).join('')}</div></div>
        <label class="ck-field"><span class="ck-k">Note</span><textarea class="ck-in" data-f="note" rows="2" maxlength="400" placeholder="Member since, PIN hint, phone">${K.esc(x.note)}</textarea></label>`,
        buttons: (c ? [{ label: 'Delete', no: true, run: () => { remove(c); } }] : [{ label: 'Cancel' }]).concat([{ label: c ? 'Save' : 'Add card', go: true, run: () => save() }]) });
      const f = n => sh.q('[data-f="' + n + '"]');
      const preview = () => {
        const t = f('code').value, kind = f('kind').value, err = t.trim() ? problem(kind, t) : '';
        sh.q('.cw-err').textContent = err;
        const cv = sh.q('.cw-prev canvas'), box = sh.q('.cw-prev');
        libsFor(kind).then(() => {
          if (!sh.open) return;
          const code2 = !err && t.trim() ? build(kind, t, lib) : null, dpr = Math.min(3, window.devicePixelRatio || 1), W = Math.floor(box.clientWidth * dpr), H = Math.floor(64 * dpr);
          cv.width = W; cv.height = H; cv.style.width = W / dpr + 'px'; cv.style.height = H / dpr + 'px';
          const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
          box.classList.toggle('on', !!code2);
          if (!code2) return;
          g.fillStyle = '#000';
          if (code2.grid) { const n = code2.grid.length, m = code2.grid[0].length, p = Math.max(1, Math.floor(Math.min((H - 8) / n, W / m))), x0 = Math.round((W - m * p) / 2), y0 = Math.round((H - n * p) / 2); code2.grid.forEach((row, y) => row.forEach((v, xx) => { if (v) g.fillRect(x0 + xx * p, y0 + y * p, p, p); })); return; }
          const p = Math.max(1, Math.floor(W / width(code2))); let xx = Math.round((W - width(code2) * p) / 2) + code2.quiet[0] * p;
          code2.runs.forEach((w, i) => { if (!(i % 2)) g.fillRect(xx, 4 * dpr, w * p, H - 8 * dpr); xx += w * p; });
        }, () => { sh.q('.cw-err').textContent = 'This kind needs a file that could not be loaded'; });
      };
      f('code').addEventListener('input', () => { if (!kindSet) f('kind').value = guess(f('code').value); preview(); });
      f('kind').addEventListener('change', () => { kindSet = true; preview(); });
      sh.q('.cw-colors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; x.color = +b.dataset.c; sh.qa('.cw-colors button').forEach(n => n.setAttribute('aria-checked', n === b)); });
      function save() {
        const name = f('name').value.trim(), text = f('code').value, kind = f('kind').value, err = problem(kind, text);
        if (!name) { f('name').focus(); sh.q('.cw-err').textContent = 'Give the card a name'; return false; }
        if (err) { f('code').focus(); sh.q('.cw-err').textContent = err; return false; }
        const v = { name, code: tidy(text), kind, color: x.color, note: f('note').value.trim() };
        if (c) { const n = D.state.cards.find(y => y.id === c.id); if (!n) return; Object.assign(n, v); touch(n); cardId = n.id; show('card'); F.say('Saved'); }      // the live card: another device or tab may have sent the list anew
        else { const n = addCard(v); cardId = n.id; show('card'); F.say('Added ' + name); }
      }
      preview();
      if (!c) (found ? f('name') : f('code')).focus();
    }

    // ---- finding a code: the camera, live
    function scanCard() {
      const sh = F.sheet({ title: 'Scan a card', full: true, live: true, cls: 'cw-scan', html: `
        <div class="cw-cam"><video playsinline muted aria-label="Camera"></video><i class="cw-aim"></i><p class="cw-say" role="status">Starting the camera…</p></div>
        <div class="ck-btns"><button class="ck-b" data-x="photo">${K.icon('image')}From a photo</button><button class="ck-b" data-x="type">${K.icon('edit')}Type the number</button></div>`, closed: () => stop() });
      const video = sh.q('video'), say = t => { const n = sh.q('.cw-say'); if (n) n.textContent = t; };
      let stream = null, timer = 0, native = null, busy = false, frame = 0, gray = null, jsQR = null, t0 = now(), done = false;
      const tally = new Map(), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }), small = document.createElement('canvas'), gs = small.getContext('2d', { willReadFrequently: true });
      function stop() { done = true; F.stop(timer); if (stream) stream.end(); stream = null; }
      sh.q('[data-x="photo"]').onclick = () => { sh.close(); fromPhoto(); };
      sh.q('[data-x="type"]').onclick = () => { sh.close(); form(null); };
      F.camera(video).then(s => {
        if (done) { s.end(); return; }
        stream = s; say('Point the camera at the barcode');
        const BD = window.BarcodeDetector;
        (BD && BD.getSupportedFormats ? BD.getSupportedFormats().catch(() => []) : Promise.resolve([])).then(list => {
          const want = list.filter(x => NATIVE[x] || x === 'upc_e');
          if (want.length) try { native = new BD({ formats: want }); } catch (e) { native = null; }
          if (done) return;                                         // the sheet was closed meanwhile
          if (!native) K.load(LIBS.qr).then(() => window.__cadeQRCore.loadJsQR()).then(fn => { jsQR = fn; }, () => {});
          timer = F.every(tick, 110);
        });
      }, e => {
        say(e.say || 'The camera didn’t start.');
        sh.q('.cw-cam').classList.add('off');
        const again = K.el('button', { class: 'ck-b go cw-again', type: 'button', onclick: () => { sh.close(); scanCard(); } }, 'Try again');
        sh.q('.cw-cam').append(again);
      });
      function count(kind, text, n) {
        const t = now(); tally.forEach((v, k) => { if (t - v.t > 2000) tally.delete(k); });
        const key = kind + ':' + text, v = tally.get(key) || { kind, text, n: 0, t };
        v.n += n; v.t = t; tally.set(key, v);
        let rival = 0; tally.forEach(o => { if (o !== v) rival = Math.max(rival, o.n); });
        if (v.n >= 2 && v.n >= rival * 2) hit(v);                    // the same twice, and clearly more than anything else
      }
      function tick() {
        if (busy || done || !video.videoWidth) return;
        if (now() - t0 > 9000 && frame > 20) say('Closer and steady, or type the number');
        frame++;
        if (native) {
          busy = true;
          native.detect(video).then(list => { list.forEach(b => { const x = fromNative(b.format, b.rawValue); if (x) count(x.kind, x.text, 2); }); }, () => { native = null; }).then(() => { busy = false; });
          return;
        }
        const vw = video.videoWidth, vh = video.videoHeight, s = Math.min(1, 860 / Math.max(vw, vh)), w = Math.round(vw * s), h = Math.round(vh * s);
        if (cv.width !== w) { cv.width = w; cv.height = h; }
        g.drawImage(video, 0, 0, w, h);
        const img = g.getImageData(0, 0, w, h);
        gray = grayOf(img.data, w, h, gray);
        scan(gray, w, h, { angles: frame % 2 ? [0, 90, 45, -45] : [0, 22, -22, 68, -68], lines: 11 }).forEach(x => count(x.kind, x.text, x.n));
        if (jsQR && frame % 3 === 0 && !done) {
          const k = Math.min(1, 420 / Math.max(w, h)), sw = Math.round(w * k), shh = Math.round(h * k);
          if (small.width !== sw) { small.width = sw; small.height = shh; }
          gs.drawImage(cv, 0, 0, sw, shh);
          const r = jsQR(gs.getImageData(0, 0, sw, shh).data, sw, shh, { inversionAttempts: 'dontInvert' });
          if (r && r.data) count('qr', r.data, 1);
        }
      }
      function hit(v) {
        if (done) return;
        stop(); F.buzz(18); K.sound('coin');
        sh.close();
        foundCode(v.kind, v.text);
      }
    }
    // a code was found: a card that has it opens, else a new one with it
    function foundCode(kind, text) {
      const t = tidy(text), same = D.state.cards.find(c => c.code === t);
      if (same) { openCard(same.id); F.snack('Already in your wallet: ' + same.name, '', null, 3000); return; }
      form(null, { code: t, kind });
      F.say('Found ' + KINDS[kind] + ' ' + t);
    }
    function fromPhoto() {
      K.pick({ accept: 'image/*' }).then(async files => {
        if (!files[0]) return;
        F.flash('Looking for a barcode…', 4000);
        let img;
        try { img = await fileImage(files[0]); } catch (e) { F.flash('That file is not a picture'); return; }
        const x = await readPicture(img);
        if (!F.open) return;
        if (x) foundCode(x.kind, x.text);
        else F.snack('No barcode found in the photo', 'Type it', () => form(null), 7000);
      });
    }
    // a whole photo: two sizes, all directions, a QR code last; slices so that the page keeps moving
    async function readPicture(img) {
      const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
      let best = null, data = null;
      for (const size of [1400, 800]) {
        const k = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
        cv.width = w; cv.height = h; g.drawImage(img, 0, 0, w, h);
        await pause();
        data = g.getImageData(0, 0, w, h);
        const gray = grayOf(data.data, w, h);
        await pause();
        for (const angles of [[0, 90], [45, -45], [22, -22, 68, -68]]) {
          const r = scan(gray, w, h, { angles, lines: 17 });
          r.forEach(x => { if (!best || x.n > best.n) best = x; });
          if (best && best.n >= 3) return best;
          await pause();
        }
        if (best && best.n >= 2) return best;
      }
      try {
        await K.load(LIBS.qr); const jsQR = await window.__cadeQRCore.loadJsQR();
        const r = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
        if (r && r.data) return { kind: 'qr', text: r.data };
      } catch (e) {}
      return null;
    }

    // ---- backup
    function exportSheet() {
      const text = exportText(D.state);
      const sh = F.sheet({ title: 'Back up as text', full: true, html: `<textarea class="ck-in cw-text" readonly aria-label="Backup">${K.esc(text)}</textarea>`,
        buttons: [{ label: 'Save as a file', icon: 'download', run: () => { K.give(new Blob([text], { type: 'application/json' }), 'Card Wallet ' + K.dayKey() + '.json'); return false; } }, { label: 'Copy', icon: 'copy', go: true, run: () => { K.copy(text, K.plural(D.state.cards.length, 'card') + ' copied'); } }] });
      sh.q('textarea').addEventListener('focus', e => e.target.select());
    }
    function importSheet() {
      const sh = F.sheet({ title: 'Bring back from text', full: true, html: `<textarea class="ck-in cw-text" placeholder="Paste a backup, or lines like&#10;Library: 2938 4001 1234" aria-label="Cards as text"></textarea><div class="ck-btns"><button class="ck-b" data-x="file">${K.icon('folder')}Open a file</button></div><p class="ck-p cw-count"></p>`,
        buttons: [{ label: 'Cancel' }, { label: 'Add cards', go: true, run: () => {
          const got = importText(field.value), have = new Set(D.state.cards.map(c => c.kind + ':' + c.code)), fresh = got.filter(x => !have.has(x.kind + ':' + x.code) && have.add(x.kind + ':' + x.code));
          if (!got.length) return false;
          fresh.forEach(addCard); show('home');
          F.flash(fresh.length ? K.plural(fresh.length, 'card') + ' added' : 'All of them are here already');
        } }] });
      const field = sh.q('textarea'), cnt = () => { const n = importText(field.value).length; sh.q('.cw-count').textContent = field.value.trim() ? (n ? K.plural(n, 'card') + ' found' : 'No cards in this text') : ''; sh.go.disabled = !n; };
      field.addEventListener('input', cnt); cnt();
      sh.q('[data-x="file"]').onclick = () => K.pick({ accept: '.json,.txt,text/*,application/json' }).then(f => f[0] && f[0].text()).then(t => { if (t != null) { field.value = t; cnt(); } });
      if (!F.touch) field.focus();
    }

    function keys(k) {
      if (view === 'card') { if (k === 'e') { const c = cur(); if (c) form(c); return true; } return false; }
      if (k === '/') { const f = F.q('.cw-find'); if (f) { f.focus(); return true; } return false; }
      if (k === 'n' || k === 'a') { scanCard(); return true; }
      if (/^Arrow/.test(k)) {
        const tiles = F.qa('.cw-tile'); if (!tiles.length) return false;
        const i = tiles.indexOf(document.activeElement), cols = Math.max(1, Math.round(F.q('.cw-grid').clientWidth / tiles[0].offsetWidth));
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[k];
        tiles[K.clamp(i < 0 ? 0 : i + d, 0, tiles.length - 1)].focus(); return true;
      }
      return false;
    }
    // for tests: what is on the screen, and the drawn code read back by the reader itself
    F.peek = () => ({ view, cardId, state: D.state, code: code && { kind: code.kind, text: code.text }, order: order(D.state, now()).map(c => c.name),
      readBack() { const cv = F.q('.cw-code canvas'); if (!cv || !cv.width) return []; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height); return scan(grayOf(d.data, cv.width, cv.height), cv.width, cv.height); },
      side: !!F.q('.cw-code.side') });
    // photos of cards that are gone
    if (Cade.idbStore) Cade.idbStore.keys().then(ks => ks.filter(k => k.startsWith(PHOTO)).forEach(k => { const id = k.slice(PHOTO.length).split(':')[0]; if (!D.state.cards.some(c => c.id === id)) Cade.idbStore.remove(k); }), () => {});
    if (P.open && D.state.cards.some(c => c.id === P.open)) { cardId = P.open; show('card'); } else show('home');
  }

  Cade.registerWidget({
    name: 'Card Wallet',
    description: 'Loyalty and membership cards, ready at the checkout — scanned, from a photo or typed in',
    icon: '💳',
    tags: 'loyalty cards,barcode,store card,membership,wallet,rewards,club card,library card,gym,scan,checkout,points',
    open
  });
})();
