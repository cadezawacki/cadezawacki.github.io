/* The Keepers of Forgotten Things: mini-game (puzzle) module.
 *
 * Plain browser script, no dependencies. Defines window.__KeepersMini:
 *   kinds, open(el, spec, api) -> { destroy, markSolved, reset }, layouts, glyphKey, glyphText, _pure.
 * Loads in node too (module.exports) so the pure logic can be tested: node keepers-mini.test.js
 *
 * Glyph alphabets used by the 'word' kind, glyphKey and glyphText:
 *   pigpen  classic pigpen: A-I tic-tac-toe cells, J-R the same cells with a dot,
 *           S-V the X quadrants (S top, T left, U right, V bottom), W-Z the same with a dot.
 *   morse   International Morse (dots and dashes), digits too.
 *   rain    26 weather pictograms: A drop, B two drops, C three drops, D cloud, E cloud+drop,
 *           F cloud+two drops, G cloud+rain streaks, H cloud+bolt, I cloud+snowflake, J sun,
 *           K sun+cloud, L crescent moon, M moon+cloud, N star, O rainbow, P wind, Q fog,
 *           R snowflake, S lightning bolt, T umbrella, U hail, V puddle, W waves, X tornado,
 *           Y thermometer, Z sunset.
 *   notes   a note head on a treble staff: A-M are filled quarter notes on the 13 white-key
 *           pitches C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 (A = middle C on a ledger line,
 *           M = A5 on the ledger above); N-Z are hollow half notes on the same pitches
 *           (N = C4 ... Z = A5). Words are separated by bar lines.
 */
(function () {
  'use strict';

  var HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var KINDS = ['slider', 'dials', 'cipher', 'sequence', 'toggles', 'order', 'jigsaw', 'match', 'clock', 'safe', 'word', 'rotate', 'pick', 'grid', 'anagram', 'tangle', 'scales', 'crossword'];

  /* ------------------------------------------------------------------ */
  /* Small pure utilities                                                 */
  /* ------------------------------------------------------------------ */

  function mod(a, n) { return ((a % n) + n) % n; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function hashStr(s) {
    var h = 2166136261 >>> 0; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  // mulberry32, seeded from a number or a string
  function rng(seed) {
    var a = (typeof seed === 'number' ? seed : hashStr(seed)) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedFor(spec, salt) {
    var base = spec && spec.seed != null ? String(spec.seed)
      : JSON.stringify([spec && spec.kind, spec && (spec.answer || spec.items || spec.tiles || spec.text || spec.letters || spec.svg)]);
    return hashStr(base + '|' + (salt || ''));
  }
  function shuffled(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // letters and digits only, uppercased (answers are case/space/punctuation-insensitive)
  function letters(s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function sameArr(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (String(a[i]) !== String(b[i])) return false;
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Ciphers                                                              */
  /* ------------------------------------------------------------------ */

  function keywordAlphabet(kw) {
    var seen = {}, out = '';
    (String(kw || '').toUpperCase().replace(/[^A-Z]/g, '') + ABC).split('').forEach(function (c) {
      if (!seen[c]) { seen[c] = 1; out += c; }
    });
    return out;
  }
  // 26-char string: plain letter i encodes to map[i]
  function cipherMap(mode, key) {
    if (mode === 'atbash') return ABC.split('').reverse().join('');
    if (mode === 'keyword') return keywordAlphabet(key);
    var k = mod(parseInt(key, 10) || 0, 26);
    return ABC.slice(k) + ABC.slice(0, k);
  }
  function cipherEncode(mode, text, key) {
    var m = cipherMap(mode, key);
    return String(text == null ? '' : text).toUpperCase().replace(/[A-Z]/g, function (c) { return m[c.charCodeAt(0) - 65]; });
  }
  function cipherDecode(mode, text, key) {
    var m = cipherMap(mode, key);
    return String(text == null ? '' : text).toUpperCase().replace(/[A-Z]/g, function (c) { return ABC[m.indexOf(c)]; });
  }
  function caesarShift(cipher, answer) {
    var a = letters(answer).replace(/[0-9]/g, ''), c = letters(cipher).replace(/[0-9]/g, '');
    if (!a || !c) return 0;
    return mod(c.charCodeAt(0) - a.charCodeAt(0), 26);
  }

  /* ------------------------------------------------------------------ */
  /* Slider (Rush Hour rules)                                             */
  /* ------------------------------------------------------------------ */

  function sliderNorm(spec) {
    var W = spec.w || 6, H = spec.h || 6;
    var blocks = (spec.blocks || []).map(function (b) {
      var w = Math.max(1, b.w | 0), hh = Math.max(1, b.h | 0);
      return { id: String(b.id), x: b.x | 0, y: b.y | 0, w: w, h: hh, key: !!b.key, hz: w > hh, vt: hh > w };
    });
    var ki = -1;
    blocks.forEach(function (b, i) { if (b.key && ki < 0) ki = i; });
    if (ki < 0) blocks.forEach(function (b, i) { if (b.id === 'K' && ki < 0) ki = i; });
    if (ki < 0) ki = 0;
    var kb = blocks[ki] || { x: 0, y: 0, hz: true };
    var ex = spec.exit || {};
    var side = ex.side || (kb.vt ? 'bottom' : 'right');
    var line = (side === 'left' || side === 'right') ? (ex.row != null ? ex.row : kb.y) : (ex.col != null ? ex.col : kb.x);
    return { W: W, H: H, blocks: blocks, ki: ki, side: side, line: line };
  }
  function sliderStart(S) { return S.blocks.map(function (b) { return b.vt ? b.y : b.x; }); }
  function sliderXY(S, pos, i) {
    var b = S.blocks[i];
    return b.vt ? { x: b.x, y: pos[i] } : b.hz ? { x: pos[i], y: b.y } : { x: b.x, y: b.y };
  }
  function sliderGrid(S, pos, skip) {
    var g = new Int16Array(S.W * S.H); g.fill(-1);
    for (var i = 0; i < S.blocks.length; i++) {
      if (i === skip) continue;
      var b = S.blocks[i], p = sliderXY(S, pos, i);
      for (var yy = p.y; yy < p.y + b.h; yy++) for (var xx = p.x; xx < p.x + b.w; xx++) {
        if (xx >= 0 && yy >= 0 && xx < S.W && yy < S.H) g[yy * S.W + xx] = i;
      }
    }
    return g;
  }
  function sliderRange(S, pos, i, g) {
    var b = S.blocks[i], lo = pos[i], hi = pos[i];
    g = g || sliderGrid(S, pos, i);
    function free(idx) { return g[idx] < 0 || g[idx] === i; }
    if (b.hz) {
      while (lo - 1 >= 0 && free(b.y * S.W + lo - 1)) lo--;
      while (hi + b.w < S.W && free(b.y * S.W + hi + b.w)) hi++;
    } else if (b.vt) {
      while (lo - 1 >= 0 && free((lo - 1) * S.W + b.x)) lo--;
      while (hi + b.h < S.H && free((hi + b.h) * S.W + b.x)) hi++;
    }
    return { lo: lo, hi: hi };
  }
  function sliderAtGoal(S, pos) {
    var b = S.blocks[S.ki], p = pos[S.ki];
    if (!b) return false;
    if (S.side === 'right') return b.hz && b.y === S.line && p + b.w === S.W;
    if (S.side === 'left') return b.hz && b.y === S.line && p === 0;
    if (S.side === 'bottom') return b.vt && b.x === S.line && p + b.h === S.H;
    if (S.side === 'top') return b.vt && b.x === S.line && p === 0;
    return false;
  }
  // BFS, Rush Hour metric (sliding one block any distance = one move).
  // Returns the list of moves [{id, x, y}] to bring the key block to the exit, [] if already there, or null.
  function sliderSolvePath(spec, limit) {
    var S = sliderNorm(spec), start = sliderStart(S);
    if (sliderAtGoal(S, start)) return [];
    var seen = new Map(), q = [start], qi = 0;
    seen.set(start.join(','), null);
    limit = limit || 2000000;
    while (qi < q.length) {
      var s = q[qi++];
      var g = sliderGrid(S, s, -1);
      for (var i = 0; i < S.blocks.length; i++) {
        var b = S.blocks[i];
        if (!b.hz && !b.vt) continue;
        var r = sliderRange(S, s, i, g);
        for (var p = r.lo; p <= r.hi; p++) {
          if (p === s[i]) continue;
          var ns = s.slice(); ns[i] = p;
          var key = ns.join(',');
          if (seen.has(key)) continue;
          seen.set(key, { prev: s.join(','), i: i, p: p });
          if (sliderAtGoal(S, ns)) {
            var path = [], k = key;
            while (seen.get(k)) {
              var st = seen.get(k), bb = S.blocks[st.i];
              path.unshift({ id: bb.id, x: bb.hz ? st.p : bb.x, y: bb.vt ? st.p : bb.y });
              k = st.prev;
            }
            return path;
          }
          if (seen.size > limit) return null;
          q.push(ns);
        }
      }
    }
    return null;
  }
  function sliderSolve(spec) { var p = sliderSolvePath(spec); return p ? p.length : -1; }

  // Two verified layouts (see keepers-mini.test.js): pellbox 15 moves, tin 27 moves.
  var LAYOUTS = {
    pellbox: {
      kind: 'slider', w: 6, h: 6, exit: { side: 'right', row: 2 },
      blocks: [
        { id: 'K', x: 0, y: 2, w: 2, h: 1, key: true },
        { id: 'a', x: 4, y: 2, w: 1, h: 3 }, { id: 'b', x: 0, y: 0, w: 1, h: 2 }, { id: 'c', x: 2, y: 1, w: 1, h: 2 },
        { id: 'd', x: 2, y: 3, w: 2, h: 1 }, { id: 'e', x: 4, y: 0, w: 1, h: 2 }, { id: 'f', x: 5, y: 1, w: 1, h: 2 },
        { id: 'g', x: 2, y: 0, w: 2, h: 1 }, { id: 'h', x: 3, y: 4, w: 1, h: 2 }, { id: 'i', x: 1, y: 3, w: 1, h: 2 },
        { id: 'j', x: 0, y: 5, w: 2, h: 1 }, { id: 'k', x: 0, y: 3, w: 1, h: 2 }, { id: 'l', x: 5, y: 4, w: 1, h: 2 }
      ]
    },
    tin: {
      kind: 'slider', w: 6, h: 6, exit: { side: 'right', row: 2 },
      blocks: [
        { id: 'K', x: 0, y: 2, w: 2, h: 1, key: true },
        { id: 'a', x: 1, y: 0, w: 3, h: 1 }, { id: 'b', x: 4, y: 4, w: 2, h: 1 }, { id: 'c', x: 5, y: 2, w: 1, h: 2 },
        { id: 'd', x: 0, y: 3, w: 1, h: 2 }, { id: 'e', x: 1, y: 3, w: 3, h: 1 }, { id: 'f', x: 2, y: 1, w: 1, h: 2 },
        { id: 'g', x: 3, y: 4, w: 1, h: 2 }, { id: 'h', x: 5, y: 0, w: 1, h: 2 }, { id: 'i', x: 4, y: 2, w: 1, h: 2 },
        { id: 'j', x: 3, y: 1, w: 1, h: 2 }, { id: 'k', x: 4, y: 0, w: 1, h: 2 }
      ]
    }
  };

  /* ------------------------------------------------------------------ */
  /* Rotate (pipe tiles)                                                  */
  /* ------------------------------------------------------------------ */

  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W -> bits 1 2 4 8
  var TILE_MASK = { blank: 0, end: 1, straight: 5, corner: 3, tee: 7, cross: 15 };
  function rotMask(m, r) { r = mod(r | 0, 4); for (var k = 0; k < r; k++) m = ((m << 1) | (m >> 3)) & 15; return m; }
  function tileMask(t, r) { return rotMask(TILE_MASK[t] || 0, r); }
  function rotatePowered(spec, rots) {
    var w = spec.w, hh = spec.h, tiles = spec.tiles || [], on = new Array(w * hh).fill(false);
    var src = spec.src || { x: 0, y: 0 };
    var s0 = src.y * w + src.x;
    if (s0 < 0 || s0 >= w * hh) return on;
    var stack = [s0]; on[s0] = true;
    while (stack.length) {
      var c = stack.pop(), cx = c % w, cy = (c - cx) / w;
      var m = tileMask((tiles[c] || {}).t, rots[c]);
      for (var d = 0; d < 4; d++) {
        if (!(m & (1 << d))) continue;
        var nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= hh) continue;
        var n = ny * w + nx;
        if (on[n]) continue;
        var nm = tileMask((tiles[n] || {}).t, rots[n]);
        if (nm & (1 << ((d + 2) % 4))) { on[n] = true; stack.push(n); }
      }
    }
    return on;
  }
  function rotateSolved(spec, rots) {
    var on = rotatePowered(spec, rots);
    var dst = spec.dst || [];
    if (!dst.length) return false;
    return dst.every(function (p) { return on[p.y * spec.w + p.x]; });
  }
  function rotateMovable(spec) {
    var fixed = {};
    (spec.fixed || []).forEach(function (i) { fixed[i] = 1; });
    var out = [];
    (spec.tiles || []).forEach(function (t, i) { if (!fixed[i] && t && t.t !== 'blank' && t.t !== 'cross') out.push(i); });
    return out;
  }
  function rotateScramble(spec) {
    var rand = rng(seedFor(spec, 'rotate'));
    var rots = (spec.tiles || []).map(function (t) { return (t && t.r) | 0; });
    var mov = rotateMovable(spec);
    if (!mov.length) return rots;
    // every movable tile starts off its solved shape (a straight turned twice looks the same, so it gets 1 or 3)
    mov.forEach(function (i) {
      var t = spec.tiles[i].t, solved = tileMask(t, rots[i]);
      var opts = [1, 2, 3].filter(function (k) { return tileMask(t, rots[i] + k) !== solved; });
      if (opts.length) rots[i] = mod(rots[i] + opts[Math.floor(rand() * opts.length)], 4);
    });
    var guard = 0;
    while (rotateSolved(spec, rots) && guard++ < 200) {
      var i = mov[Math.floor(rand() * mov.length)];
      rots[i] = mod(rots[i] + 1 + Math.floor(rand() * 3), 4);
    }
    return rots;
  }

  /* ------------------------------------------------------------------ */
  /* Toggles (lights out)                                                 */
  /* ------------------------------------------------------------------ */

  function toggleApply(state, links, i) {
    var s = state.slice();
    var l = links && links[i] ? links[i] : [i];
    l.forEach(function (j) { if (j >= 0 && j < s.length) s[j] = s[j] ? 0 : 1; });
    return s;
  }
  // Brute force (press order is irrelevant, pressing twice cancels): min set of presses or null.
  function toggleSolve(spec) {
    var n = spec.n || (spec.start || []).length;
    if (n > 20) return null;
    var start = 0, goal = 0, eff = [];
    for (var i = 0; i < n; i++) {
      if ((spec.start || [])[i]) start |= 1 << i;
      if ((spec.goal || [])[i]) goal |= 1 << i;
      var m = 0;
      ((spec.links || [])[i] || [i]).forEach(function (j) { if (j >= 0 && j < n) m ^= 1 << j; });
      eff.push(m);
    }
    var best = -1, bestCount = 99;
    for (var mask = 0; mask < (1 << n); mask++) {
      var s = start, c = 0;
      for (var k = 0; k < n; k++) if (mask & (1 << k)) { s ^= eff[k]; c++; }
      if (s === goal && c < bestCount) { best = mask; bestCount = c; }
    }
    if (best < 0) return null;
    var out = [];
    for (var b = 0; b < n; b++) if (best & (1 << b)) out.push(b);
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Clock, safe, grid, order, match helpers                             */
  /* ------------------------------------------------------------------ */

  // total minutes on a 12-hour face (0 = 12:00 .. 719 = 11:59)
  function clockParse(s) {
    var m = /^\s*(\d{1,2})\s*[:.h]\s*(\d{1,2})\s*$/.exec(String(s == null ? '' : s));
    if (!m) return null;
    return mod((parseInt(m[1], 10) % 12) * 60 + parseInt(m[2], 10), 720);
  }
  function clockFormat(total) {
    total = mod(Math.round(total), 720);
    var hr = Math.floor(total / 60), mn = total % 60;
    return (hr === 0 ? 12 : hr) + ':' + (mn < 10 ? '0' : '') + mn;
  }

  // Safe dial state machine. R = clockwise (the reading goes down), L = counterclockwise (up).
  function safeNew(max, value) { return { max: max || 40, v: mod(value | 0, max || 40), dir: null, since: 0, entries: [] }; }
  function safeTurn(st, dir) {
    var rec = null;
    if (st.dir && st.dir !== dir && st.since > 0) { rec = [st.dir, st.v]; st.entries.push(rec); st.since = 0; }
    st.dir = dir;
    st.v = mod(st.v + (dir === 'R' ? -1 : 1), st.max);
    st.since++;
    return rec;
  }
  function safeEnter(st) {
    if (!st.dir || st.since <= 0) return null;
    var rec = [st.dir, st.v];
    st.entries.push(rec); st.since = 0; st.dir = null;
    return rec;
  }
  function safeMatch(entries, answer) {
    if (!answer || !answer.length || entries.length < answer.length) return false;
    var tail = entries.slice(entries.length - answer.length);
    return tail.every(function (e, i) {
      return String(e[0]).toUpperCase() === String(answer[i][0]).toUpperCase() && Number(e[1]) === Number(answer[i][1]);
    });
  }

  function gridLayout(cats) {
    var n = cats.length, colCats = [], rowCats = [0];
    for (var c = 1; c < n; c++) colCats.push(c);
    for (var r = n - 1; r >= 2; r--) rowCats.push(r);
    function colsFor(r) { return r === 0 ? colCats.slice() : colCats.filter(function (c) { return c < r; }); }
    return { colCats: colCats, rowCats: rowCats, colsFor: colsFor };
  }
  function gridKey(a, ia, b, ib) { return a < b ? a + ':' + ia + '|' + b + ':' + ib : b + ':' + ib + '|' + a + ':' + ia; }
  function gridTruth(spec, a, ia, b, ib) {
    var A = spec.cats[a].items[ia], Bv = spec.cats[b].items[ib];
    return (spec.answer || []).some(function (row) { return String(row[a]) === String(A) && String(row[b]) === String(Bv); });
  }
  // marks: { gridKey: 0 blank | 1 cross | 2 check }. Blocks against the first category must match exactly;
  // other blocks may hold only true checks.
  function gridCheck(spec, marks) {
    var L = gridLayout(spec.cats);
    for (var ri = 0; ri < L.rowCats.length; ri++) {
      var r = L.rowCats[ri], cols = L.colsFor(r);
      for (var ci = 0; ci < cols.length; ci++) {
        var c = cols[ci];
        for (var i = 0; i < spec.cats[r].items.length; i++) for (var j = 0; j < spec.cats[c].items.length; j++) {
          var t = gridTruth(spec, r, i, c, j), m = marks[gridKey(r, i, c, j)] === 2;
          if (r === 0 ? m !== t : m && !t) return false;
        }
      }
    }
    return true;
  }
  function gridSolution(spec) {
    var marks = {}, L = gridLayout(spec.cats);
    L.rowCats.forEach(function (r) {
      L.colsFor(r).forEach(function (c) {
        spec.cats[r].items.forEach(function (_, i) {
          spec.cats[c].items.forEach(function (__, j) { marks[gridKey(r, i, c, j)] = gridTruth(spec, r, i, c, j) ? 2 : 1; });
        });
      });
    });
    return marks;
  }

  function orderScore(order, answer) {
    var n = 0;
    for (var i = 0; i < answer.length; i++) if (String(order[i]) === String(answer[i])) n++;
    return n;
  }
  // where a dragged row lands: past the middle of another with its leading edge, it takes that one's place
  // (its edge, not its middle: a row stops at the end of the list, and must still come to stand first or last)
  function orderDrop(rects, from, dy) {
    var r = rects[from], head = r.top + dy, foot = r.bottom + dy, to = from;
    rects.forEach(function (q, k) {
      var mid = (q.top + q.bottom) / 2;
      if (k > from && foot > mid) to = k;
      if (k < from && head < mid && to > k) to = k;
    });
    return to;
  }
  function orderShuffle(ids, answer, seed) {
    var rand = rng(seed), best = ids.slice(), bestScore = 1e9;
    if (ids.length < 2) return best;
    for (var t = 0; t < 30; t++) {
      var s = shuffled(ids, rand), sc = orderScore(s, answer);
      if (sc < bestScore) { best = s; bestScore = sc; }
      if (sc === 0) break;
    }
    return best;
  }
  function matchScore(conn, answer) {
    var n = 0;
    Object.keys(answer || {}).forEach(function (k) { if (conn[k] != null && String(conn[k]) === String(answer[k])) n++; });
    return n;
  }
  function anagramFits(pool, answer) {
    var a = letters(pool).split('').sort().join(''), b = letters(answer).split('').sort().join('');
    return a === b;
  }

  /* ------------------------------------------------------------------ */
  /* Glyph alphabets (SVG strings, no DOM needed)                         */
  /* ------------------------------------------------------------------ */

  var MORSE = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
    M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
    Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...',
    8: '---..', 9: '----.'
  };
  var NOTE_PITCHES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5'];

  var PIG = {
    A: 'M19,5V19H5', B: 'M5,5V19H19V5', C: 'M5,5V19H19', D: 'M5,5H19V19H5', E: 'M5,5H19V19H5Z',
    F: 'M19,5H5V19H19', G: 'M5,5H19V19', H: 'M5,19V5H19V19', I: 'M5,19V5H19',
    S: 'M5,6L12,18L19,6', T: 'M6,5L18,12L6,19', U: 'M18,5L6,12L18,19', V: 'M5,18L12,6L19,18'
  };
  var PIG_DOT = { S: [12, 10.5], T: [11, 12], U: [13, 12], V: [12, 13.5] };

  function svgWrap(vw, vh, inner, cls, scale) {
    scale = scale || 1;
    return '<svg class="kpm-gl' + (cls ? ' ' + cls : '') + '" viewBox="0 0 ' + vw + ' ' + vh + '" width="' + Math.round(vw * scale * 10) / 10 +
      '" height="' + Math.round(vh * scale * 10) / 10 + '" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }
  function pigpenInner(ch) {
    var i = ABC.indexOf(ch), base, dot = null;
    if (i < 0) return '';
    if (i < 9) base = ch;
    else if (i < 18) { base = ABC[i - 9]; dot = [12, 12]; }
    else if (i < 22) base = ch;
    else { base = ABC[i - 4]; dot = PIG_DOT[base]; }
    var s = '<path d="' + PIG[base] + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    if (dot) s += '<circle cx="' + dot[0] + '" cy="' + dot[1] + '" r="1.9" fill="currentColor"/>';
    return s;
  }

  // rain pictograms, 24x24
  function rDrop(cx, cy, s) {
    function f(v) { return Math.round(v * 100) / 100; }
    return '<path fill="currentColor" stroke="none" d="M' + f(cx) + ',' + f(cy - 3.6 * s) +
      'C' + f(cx + 0.9 * s) + ',' + f(cy - 2.2 * s) + ' ' + f(cx + 2.5 * s) + ',' + f(cy - 0.3 * s) + ' ' + f(cx + 2.5 * s) + ',' + f(cy + 1.2 * s) +
      'A' + f(2.5 * s) + ',' + f(2.5 * s) + ' 0 0 1 ' + f(cx - 2.5 * s) + ',' + f(cy + 1.2 * s) +
      'C' + f(cx - 2.5 * s) + ',' + f(cy - 0.3 * s) + ' ' + f(cx - 0.9 * s) + ',' + f(cy - 2.2 * s) + ' ' + f(cx) + ',' + f(cy - 3.6 * s) + 'Z"/>';
  }
  var CLOUD = '<circle cx="8.5" cy="13" r="3.5"/><circle cx="13" cy="10.5" r="5"/><circle cx="17" cy="13.5" r="3"/><rect x="8.5" y="12" width="8.5" height="4.5"/>';
  function rCloud(tx, ty, s) { return '<g fill="currentColor" stroke="none" transform="translate(' + tx + ' ' + ty + ') scale(' + (s || 1) + ')">' + CLOUD + '</g>'; }
  function rRays(cx, cy, r1, r2, n, skip) {
    var d = '';
    for (var k = 0; k < n; k++) {
      if (skip && skip.indexOf(k) >= 0) continue;
      var a = k * 2 * Math.PI / n;
      d += 'M' + (cx + r1 * Math.sin(a)).toFixed(2) + ',' + (cy - r1 * Math.cos(a)).toFixed(2) + 'L' + (cx + r2 * Math.sin(a)).toFixed(2) + ',' + (cy - r2 * Math.cos(a)).toFixed(2);
    }
    return '<path d="' + d + '"/>';
  }
  function rFlake(cx, cy, r) {
    var d = '';
    for (var k = 0; k < 3; k++) {
      var a = k * Math.PI / 3;
      d += 'M' + (cx + r * Math.sin(a)).toFixed(2) + ',' + (cy - r * Math.cos(a)).toFixed(2) + 'L' + (cx - r * Math.sin(a)).toFixed(2) + ',' + (cy + r * Math.cos(a)).toFixed(2);
    }
    return '<path d="' + d + '"/>';
  }
  function rStar(cx, cy, ro, ri) {
    var d = '';
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? ri : ro;
      d += (k ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2);
    }
    return '<path d="' + d + 'Z"/>';
  }
  var MOON = '<path fill="currentColor" stroke="none" d="M15,4.5A8.2,8.2 0 1 0 20,17.5A6.6,6.6 0 0 1 15,4.5Z"/>';
  var RAIN = {
    A: rDrop(12, 12, 1.6),
    B: rDrop(8, 12, 1.15) + rDrop(16, 12, 1.15),
    C: rDrop(6.5, 15, 1) + rDrop(12, 9, 1) + rDrop(17.5, 15, 1),
    D: rCloud(-0.5, 0.5),
    E: rCloud(-0.5, -4) + rDrop(12.5, 18.8, 0.95),
    F: rCloud(-0.5, -4) + rDrop(9, 18.8, 0.9) + rDrop(16, 18.8, 0.9),
    G: rCloud(-0.5, -4) + '<path d="M9,15L7.5,19.5M13,15L11.5,19.5M17,15L15.5,19.5M11,20.5L10.5,22"/>',
    H: rCloud(-0.5, -4) + '<path fill="currentColor" stroke="none" d="M13.8,13.2L9.6,18.6H12.2L10.9,23L16.2,16.6H13.5L15,13.2Z"/>',
    I: rCloud(-0.5, -4) + rFlake(12.5, 18.6, 3.8),
    J: '<circle cx="12" cy="12" r="4.2"/>' + rRays(12, 12, 6.8, 9.6, 8),
    K: '<circle cx="9" cy="9" r="3.4"/>' + rRays(9, 9, 5.5, 7.8, 8, [3, 4]) + rCloud(3.2, 5.2, 0.82),
    L: MOON,
    M: '<g transform="translate(-3.5 -2.5) scale(0.78)">' + MOON + '</g>' + rCloud(3, 5.5, 0.8),
    N: rStar(12, 12.8, 9.6, 4.1),
    O: '<path d="M3,18.5A9,9 0 0 1 21,18.5M7,18.5A5,5 0 0 1 17,18.5"/>',
    P: '<path d="M3,9.5H14.5A2.8,2.8 0 1 0 11.7,6.7M3,14.5H18A3,3 0 1 1 15,17.5"/>',
    Q: '<path d="M3,7.5H9M12,7.5H21M3,12.5H15M18,12.5H21M3,17.5H6.5M9.5,17.5H21"/>',
    R: rFlake(12, 12, 9) + '<path d="M9.8,4.3L12,6.2L14.2,4.3M9.8,19.7L12,17.8L14.2,19.7"/>',
    S: '<path fill="currentColor" stroke="none" d="M14.5,2L6,13.6H11.5L9.4,22.5L18.2,10.2H12.8L14.6,2Z"/>',
    T: '<path d="M3,12.5A9,9 0 0 1 21,12.5Q18,10.6 15,12.5Q12,10.6 9,12.5Q6,10.6 3,12.5ZM12,12.5V19.5A2,2 0 0 1 8,19.5"/>',
    U: '<circle cx="6.5" cy="6.5" r="2.2"/><circle cx="17.5" cy="6.5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="6.5" cy="17.5" r="2.2"/><circle cx="17.5" cy="17.5" r="2.2"/>',
    V: rDrop(12, 8, 1.25) + '<ellipse cx="12" cy="18.5" rx="8" ry="2.6"/>',
    W: '<path d="M2.5,9.5Q4.75,6.5 7,9.5T11.5,9.5T16,9.5T20.5,9.5M2.5,15.5Q4.75,12.5 7,15.5T11.5,15.5T16,15.5T20.5,15.5"/>',
    X: '<path d="M3,4.5H21M5,8.5H19M7.5,12.5H17M9.5,16.5H15M11,20.5H13.5"/>',
    Y: '<path d="M10,14.6V5A2,2 0 0 1 14,5V14.6A4,4 0 1 1 10,14.6Z"/><circle cx="12" cy="18" r="1.9" fill="currentColor" stroke="none"/><path d="M12,16V9"/>',
    Z: '<path d="M3,17H21M7,17A5,5 0 0 1 17,17M8.5,21H15.5"/>' + rRays(12, 17, 7.6, 10.2, 12, [3, 4, 5, 6, 7, 8, 9])
  };
  function rainInner(ch) {
    var g = RAIN[ch];
    if (!g) return '';
    return '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + g + '</g>';
  }

  function morseSvg(ch, scale) {
    var code = MORSE[ch];
    if (!code) return '';
    var x = 0, inner = '';
    for (var i = 0; i < code.length; i++) {
      if (i) x += 3;
      if (code[i] === '.') { inner += '<circle cx="' + (x + 2.2) + '" cy="5" r="2.2"/>'; x += 4.4; }
      else { inner += '<rect x="' + x + '" y="2.8" width="10" height="4.4" rx="2.2"/>'; x += 10; }
    }
    return svgWrap(x, 10, '<g fill="currentColor">' + inner + '</g>', 'kpm-gl-morse', scale || 1.25);
  }

  var STAFF_Y = [12, 19, 26, 33, 40];
  function staffLines(w) {
    return '<g stroke="currentColor" stroke-width="0.8" opacity="0.42">' + STAFF_Y.map(function (y) {
      return '<line x1="0" y1="' + y + '" x2="' + w + '" y2="' + y + '"/>';
    }).join('') + '</g>';
  }
  function noteHead(cx, p, hollow, stem) {
    var y = 40 - (p - 2) * 3.5, s = '';
    if (p <= 0 || p >= 12) s += '<line x1="' + (cx - 5.5) + '" y1="' + (p <= 0 ? 47 : 5) + '" x2="' + (cx + 5.5) + '" y2="' + (p <= 0 ? 47 : 5) + '" stroke="currentColor" stroke-width="1"/>';
    s += '<ellipse cx="' + cx + '" cy="' + y + '" rx="3.6" ry="2.6" transform="rotate(-20 ' + cx + ' ' + y + ')" ' +
      (hollow ? 'fill="none" stroke="currentColor" stroke-width="1.4"' : 'fill="currentColor"') + '/>';
    if (stem !== false) {
      if (p < 6) s += '<line x1="' + (cx + 3.3) + '" y1="' + (y - 0.8) + '" x2="' + (cx + 3.3) + '" y2="' + (y - 20) + '" stroke="currentColor" stroke-width="1.2"/>';
      else s += '<line x1="' + (cx - 3.3) + '" y1="' + (y + 0.8) + '" x2="' + (cx - 3.3) + '" y2="' + (y + 20) + '" stroke="currentColor" stroke-width="1.2"/>';
    }
    return s;
  }
  function notesInner(ch) {
    var i = ABC.indexOf(ch);
    if (i < 0) return '';
    return staffLines(16) + noteHead(8, i % 13, i >= 13);
  }
  function barSvg(scale) {
    return svgWrap(6, 52, staffLines(6) + '<line x1="3" y1="12" x2="3" y2="40" stroke="currentColor" stroke-width="1.2"/>', 'kpm-gl-bar', scale);
  }

  var GLYPH_SETS = ['pigpen', 'morse', 'rain', 'notes'];
  function glyphSvg(set, ch, scale) {
    ch = String(ch).toUpperCase();
    if (set === 'morse') return morseSvg(ch, scale);
    if (ABC.indexOf(ch) < 0) return '';
    if (set === 'pigpen') return svgWrap(24, 24, pigpenInner(ch), 'kpm-gl-pigpen', scale || 1.05);
    if (set === 'rain') return svgWrap(24, 24, rainInner(ch), 'kpm-gl-rain', scale || 1.1);
    if (set === 'notes') return svgWrap(16, 52, notesInner(ch), 'kpm-gl-notes', scale || 1.15);
    return '';
  }
  // Inner markup (no .kpm wrapper): words wrap as units.
  function glyphTextInner(set, text) {
    set = GLYPH_SETS.indexOf(set) >= 0 ? set : 'pigpen';
    var words = String(text == null ? '' : text).toUpperCase().split(/\s+/).filter(Boolean);
    return words.map(function (w, wi) {
      var parts = w.split('').map(function (c) {
        var g = glyphSvg(set, c);
        return g ? '<span class="kpm-glc">' + g + '</span>' : '<span class="kpm-gx">' + esc(c) + '</span>';
      }).join('');
      if (set === 'notes') parts = (wi === 0 ? barSvg(1.15) : '') + parts + barSvg(1.15);
      return '<span class="kpm-gw">' + parts + '</span>';
    }).join('');
  }
  function glyphText(set, text) {
    set = GLYPH_SETS.indexOf(set) >= 0 ? set : 'pigpen';
    return '<span class="kpm kpm-gtext kpm-g-' + set + '" role="img" aria-label="Coded message">' + glyphTextInner(set, text) + '</span>';
  }
  function glyphKeyInner(set) {
    set = GLYPH_SETS.indexOf(set) >= 0 ? set : 'pigpen';
    var cells = ABC.split('').map(function (c) {
      return '<div class="kpm-kc" data-letter="' + c + '"><span class="kpm-kg">' + glyphSvg(set, c, set === 'notes' ? 0.9 : set === 'morse' ? 1.05 : 0.95) +
        '</span><b>' + c + '</b></div>';
    }).join('');
    var cap = set === 'notes' ? '<div class="kpm-kcap">Filled notes A to M climb from middle C; hollow notes N to Z climb the same way.</div>'
      : set === 'pigpen' ? '<div class="kpm-kcap">A dot means the second grid or the second X.</div>' : '';
    return '<div class="kpm-key-grid">' + cells + '</div>' + cap;
  }
  function glyphKey(set) {
    set = GLYPH_SETS.indexOf(set) >= 0 ? set : 'pigpen';
    return '<div class="kpm kpm-key kpm-g-' + set + '">' + glyphKeyInner(set) + '</div>';
  }
  function notesForText(text) {
    var out = [];
    letters(text).split('').forEach(function (c) {
      var i = ABC.indexOf(c);
      if (i >= 0) out.push({ n: NOTE_PITCHES[i % 13], d: i >= 13 ? 0.6 : 0.3 });
    });
    return out;
  }

  // note name -> staff step relative to E4 (0 = bottom line). Supports sharps/flats.
  function staffStep(note) {
    var m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(note || ''));
    if (!m) return 4;
    return (parseInt(m[3], 10) * 7 + 'CDEFGAB'.indexOf(m[1].toUpperCase())) - (4 * 7 + 2);
  }

  /* ------------------------------------------------------------------ */
  /* Cooldown: a breather after repeated wrong tries                      */
  /* ------------------------------------------------------------------ */
  // UI only: the engine never sees it, and a partner's solve or a scripted
  // 'solve' event is never delayed. After COOL_FREE wrong tries in a row on a
  // checkable puzzle, each further wrong try asks for a short pause that grows
  // (4s, 8s, 15s, then 30s). A right answer clears it; so does coming back to
  // the puzzle after COOL_FORGET ms without a wrong try. The record outlives the
  // widget (closing and reopening the puzzle does not skip the wait).
  var COOL_FREE = 3, COOL_STEPS = [4, 8, 15, 30], COOL_FORGET = 120000;
  var coolBook = {};
  function coolWait(streak) {
    return streak < COOL_FREE ? 0 : COOL_STEPS[Math.min(streak - COOL_FREE, COOL_STEPS.length - 1)];
  }
  function coolKey(spec) {
    spec = spec || {};
    if (spec.coolKey != null) return 'k:' + spec.coolKey;
    return 'h:' + hashStr(JSON.stringify([spec.kind, spec.title, spec.answer, spec.text, spec.goal, spec.items && spec.items.length]));
  }
  // Pure bookkeeping (testable): returns the record after a wrong try at time now.
  function coolFail(rec, now) {
    rec = rec && now - rec.last <= COOL_FORGET ? rec : { streak: 0, until: 0, last: now };
    var streak = rec.streak + 1, wait = coolWait(streak);
    return { streak: streak, until: wait ? now + wait * 1000 : 0, last: now, wait: wait };
  }
  // A record is stale (forgotten) once its wait is over and it has been quiet a while.
  function coolStale(rec, now) { return !rec || (now >= rec.until && now - rec.last > COOL_FORGET); }

  /* ------------------------------------------------------------------ */
  /* DOM helpers + shared puzzle chrome                                   */
  /* ------------------------------------------------------------------ */

  // a button's words in the middle of a sentence: names in them keep their capitals
  function uncap(t) { t = String(t); return t.charAt(0).toLowerCase() + t.slice(1); }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var ICONS = {
    up: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 10l4.5-4.5 4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 6l4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    left: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ccw: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></g></svg>',
    cw: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></g></svg>',
    grip: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 5h10M3 8h10M3 11h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 20 16" width="20" height="16" aria-hidden="true"><path d="M7 2.5h10.5v11H7L2 8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.5 5.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    play: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4.5 3v10l8.5-5z" fill="currentColor"/></svg>',
    key: '<svg viewBox="0 0 24 12" width="22" height="11" aria-hidden="true"><circle cx="5.5" cy="6" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 6h13M18 6v3.5M21 6v2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  function makeCtx(el, spec, api) {
    api = api || {};
    var ctx = { spec: spec, api: api, locked: false, solved: false, offs: [], timers: [], rafs: [] };
    var root = ctx.root = h('div', 'kpm kpm-pz kpm-' + spec.kind);
    root.tabIndex = -1;
    if (spec.title) root.appendChild(h('div', 'kpm-title', spec.title));
    if (spec.prompt) root.appendChild(h('p', 'kpm-prompt', spec.prompt));
    // pic: { w, h, svg, label, max }, something to go by, above any kind of puzzle
    if (spec.pic) {
      var pic = root.appendChild(h('div', 'kpm-pic'));
      pic.innerHTML = '<svg viewBox="0 0 ' + spec.pic.w + ' ' + spec.pic.h + '" role="img" aria-label="' + esc(spec.pic.label || spec.title || '') + '">' + spec.pic.svg + '</svg>';
      if (spec.pic.max) pic.style.maxWidth = spec.pic.max + 'px';
    }
    ctx.body = root.appendChild(h('div', 'kpm-body'));
    ctx.foot = root.appendChild(h('div', 'kpm-foot'));
    ctx.footL = ctx.foot.appendChild(h('div', 'kpm-foot-l'));
    ctx.statusEl = ctx.foot.appendChild(h('div', 'kpm-status'));
    ctx.statusEl.setAttribute('aria-live', 'polite');
    ctx.footR = ctx.foot.appendChild(h('div', 'kpm-foot-r'));
    ctx.done = root.appendChild(h('div', 'kpm-solved'));
    ctx.done.innerHTML = '<span class="kpm-solved-mark" aria-hidden="true">&#10003;</span><span>' + esc(spec.doneText || 'Solved') + '</span>';
    ctx.done.hidden = true;
    ctx.done.setAttribute('role', 'status');

    function call(name, a, b, c) {
      if (typeof api[name] !== 'function') return undefined;
      try { return api[name](a, b, c); } catch (e) { if (typeof console !== 'undefined') console.warn('[keepers-mini] api.' + name, e); }
      return undefined;
    }
    ctx.call = call;
    ctx.sfx = function (n) { call('sfx', n); };
    ctx.haptic = function (ms) { call('haptic', ms); };
    ctx.soundOn = function () {
      if (typeof api.soundOn === 'function') { try { return !!api.soundOn(); } catch (e) { return false; } }
      return typeof api.note === 'function' || typeof api.tune === 'function';
    };
    ctx.note = function (n, d) {
      if (ctx.soundOn() && typeof api.note === 'function') { call('note', n, d || 0.4, spec && spec.voice); return true; }
      return false;
    };
    ctx.tune = function (notes) {
      if (!ctx.soundOn()) return null;
      if (typeof api.tune === 'function') {
        var p = call('tune', notes);
        return p && typeof p.then === 'function' ? p : null;
      }
      return null;
    };
    ctx.on = function (t, ev, fn, opt) {
      t.addEventListener(ev, fn, opt);
      ctx.offs.push(function () { t.removeEventListener(ev, fn, opt); });
    };
    ctx.later = function (fn, ms) {
      var id = setTimeout(function () {
        var k = ctx.timers.indexOf(id);
        if (k >= 0) ctx.timers.splice(k, 1);
        fn();
      }, ms);
      ctx.timers.push(id);
      return id;
    };
    ctx.cancel = function (id) {
      clearTimeout(id);
      var k = ctx.timers.indexOf(id);
      if (k >= 0) ctx.timers.splice(k, 1);
    };
    ctx.frame = function (fn) {
      if (typeof requestAnimationFrame !== 'function') return ctx.later(fn, 16);
      var id = requestAnimationFrame(function () { var k = ctx.rafs.indexOf(id); if (k >= 0) ctx.rafs.splice(k, 1); fn(); });
      ctx.rafs.push(id);
      return id;
    };
    ctx.status = function (text, tone) {
      ctx.statusEl.textContent = text || '';
      ctx.statusEl.className = 'kpm-status' + (tone ? ' is-' + tone : '');
      footed();
    };
    ctx.btn = function (label, onClick, cls, parent) {
      var b = h('button', 'kpm-btn' + (cls ? ' ' + cls : ''));
      b.type = 'button';
      if (label && label.charAt(0) === '<') b.innerHTML = label; else b.textContent = label;
      ctx.on(b, 'click', function (e) { if (ctx.locked) return; onClick(e); });
      if (parent) parent.appendChild(b);
      return b;
    };
    ctx.shake = function (elem) {
      elem = elem || ctx.body;
      elem.classList.remove('kpm-shake');
      void elem.offsetWidth;
      elem.classList.add('kpm-shake');
      ctx.later(function () { elem.classList.remove('kpm-shake'); }, 420);
    };
    // A wrong try. Kinds with a memory game (nothing to guess) set ctx.noCool.
    ctx.fail = function (msg, elem) {
      ctx.sfx('fail');
      ctx.haptic(30);
      ctx.shake(elem);
      if (msg != null) ctx.status(msg, 'neg');
      if (ctx.noCool) return;
      call('wrong');
      var rec = coolFail(coolBook[ctx.coolKey], Date.now());
      coolBook[ctx.coolKey] = rec;
      if (rec.wait) coolRun(msg);
    };
    // ---- cooldown (see coolWait) ----
    ctx.coolKey = coolKey(spec);
    if (coolStale(coolBook[ctx.coolKey], Date.now())) delete coolBook[ctx.coolKey];
    ctx.checks = [];
    ctx.readyFns = [];
    var coolT = null;
    ctx.coolLeft = function () {
      var r = coolBook[ctx.coolKey];
      return r ? Math.max(0, Math.ceil((r.until - Date.now()) / 1000)) : 0;
    };
    // ms until the shown number of seconds next changes (ticks line up with the deadline)
    function coolNext() {
      var r = coolBook[ctx.coolKey], ms = r ? r.until - Date.now() : 0;
      return ms > 0 ? (ms % 1000 || 1000) + 5 : 5;
    }
    function coolText(left) { return 'Take a breath — try again in ' + left + 's.'; }
    function coolSet(on) {
      root.classList.toggle('kpm-is-cooling', on);
      ctx.checks.forEach(function (b) {
        if (on) { if (!b.disabled) { b.disabled = true; b.setAttribute('data-kpm-cool', '1'); } }
        else if (b.getAttribute('data-kpm-cool')) { b.removeAttribute('data-kpm-cool'); b.disabled = false; }
      });
    }
    function coolRun(lead) {
      if (coolT) { ctx.cancel(coolT); coolT = null; }
      var left = ctx.coolLeft();
      if (!left || ctx.solved) { coolSet(false); return; }
      coolSet(true);
      ctx.status((lead ? lead + ' ' : '') + coolText(left), lead ? 'neg' : 'warn');
      (function tick() {
        coolT = ctx.later(function () {
          coolT = null;
          if (ctx.solved) { coolSet(false); return; }
          var l = ctx.coolLeft();
          if (l > 0) { ctx.status(coolText(l), 'warn'); tick(); return; }
          coolSet(false);
          ctx.status('Ready when you are.');
          var fns = ctx.readyFns.slice(); ctx.readyFns = [];
          fns.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
        }, coolNext());
      })();
    }
    ctx.coolResume = function () { if (ctx.coolLeft() > 0 && !ctx.solved) coolRun(''); else ctx.coolClear(false); };
    ctx.coolClear = function (forget) {
      if (forget) delete coolBook[ctx.coolKey];
      if (coolT) { ctx.cancel(coolT); coolT = null; }
      ctx.readyFns = [];
      coolSet(false);
    };
    // Call at the top of a check: true (and a kind word) while the player must wait.
    // onReady (optional) runs once the wait is over, for kinds that check by themselves.
    ctx.gate = function (onReady) {
      if (ctx.solved || ctx.coolLeft() <= 0) return false;
      if (onReady && ctx.readyFns.indexOf(onReady) < 0) ctx.readyFns.push(onReady);
      ctx.sfx('tick');
      coolRun('');
      return true;
    };
    // The primary Check button of a kind: gated, and resting during a cooldown.
    ctx.checkBtn = function (label, onClick) {
      var b = ctx.btn(label, function (e) { if (ctx.gate()) return; onClick(e); }, 'kpm-btn-p', ctx.footR);
      ctx.checks.push(b);
      return b;
    };
    // How much of the puzzle can be seen at once: the height of the box it scrolls in (a sheet, or the page).
    function box() {
      var e = root.parentElement;
      while (e && e !== document.body && !/(auto|scroll)/.test(getComputedStyle(e).overflowY)) e = e.parentElement;
      return e && e !== document.body ? e : null;
    }
    ctx.room = function () { var b = box(); return b ? b.clientHeight : window.innerHeight; };
    // Too tall to be seen whole?
    ctx.tall = function () { var b = box(); return (!b || b.scrollHeight > b.clientHeight + 1) && root.offsetHeight + 40 > ctx.room(); };
    // fn once the puzzle is on the page, and whenever the room for it changes
    ctx.fit = function (fn) { ctx.frame(fn); ctx.on(window, 'resize', fn); };
    // A board that stays in sight while the clues go by under it (or beside it, in a grid), wherever there is room
    // for both (its rows a little closer together, if that is what it takes: .kpm-snug).
    ctx.pin = function (elem) {
      ctx.fit(function () {
        var cl = elem.classList, room = ctx.room(), most = getComputedStyle(elem.parentElement).display === 'grid' ? room - ctx.foot.offsetHeight : room * 0.64 - 16;
        cl.remove('kpm-pin', 'kpm-snug');
        if (!ctx.tall()) return;
        if (elem.offsetHeight > most) cl.add('kpm-snug');
        if (elem.offsetHeight <= most) cl.add('kpm-pin');
      });
    };
    // What the board is filled in with (words, letters): in a puzzle too tall to be seen whole (.kpm-is-tall) it lies
    // over the foot, under the thumb. fn(tall) is told each time that is found out.
    ctx.dock = function (elem, fn) {
      elem.classList.add('kpm-dock');
      ctx.fit(function () {
        root.classList.remove('kpm-is-tall');
        var tall = ctx.tall();
        root.classList.toggle('kpm-is-tall', tall);
        footed();
        if (fn) fn(tall);
      });
    };
    function footed() { if (root.classList.contains('kpm-is-tall')) root.style.setProperty('--foot', ctx.foot.offsetHeight + 'px'); }
    // Bring something out from under what is pinned or docked (with: what belongs to it, if there is room for that too).
    ctx.show = function (elem, along) {
      var b = box(); if (!b || !elem || !ctx.tall()) return;
      var B = b.getBoundingClientRect(), top = B.top + 14, bottom = B.bottom - 14, r = elem.getBoundingClientRect(), lo = r.top, hi = r.bottom;
      Array.prototype.forEach.call(root.querySelectorAll('.kpm-pin, .kpm-foot, .kpm-dock'), function (p) {
        if (p.contains(elem) || getComputedStyle(p).position !== 'sticky') return;
        if (p.classList.contains('kpm-pin')) top += p.offsetHeight; else bottom -= p.offsetHeight;
      });
      (along || []).forEach(function (x) { var q = x.getBoundingClientRect(), l = Math.min(lo, q.top), h2 = Math.max(hi, q.bottom); if (h2 - l <= bottom - top) { lo = l; hi = h2; } });
      var by = lo < top ? lo - top : hi > bottom ? hi - bottom : 0;
      if (Math.abs(by) > 1) b.scrollBy({ top: by, behavior: stillness() ? 'auto' : 'smooth' });
    };
    function stillness() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
    // Clear, which can be taken back until something new is put in (call the function it returns then).
    // get: what there is now (null when there is nothing); set: puts that back; empty: clears it.
    ctx.clearBtn = function (get, set, empty) {
      var old = null, b = ctx.btn('Clear', function () {
        if (old) { set(old); old = null; } else { old = get(); empty(); }
        b.textContent = old ? 'Put it back' : 'Clear';
        ctx.status('');
        ctx.sfx('click');
      }, '', ctx.footL);
      return function () { if (old) { old = null; b.textContent = 'Clear'; } };
    };
    ctx.showSolved = function () {
      root.classList.add('kpm-is-solved');
      ctx.foot.hidden = true;
      ctx.done.hidden = false;
      Array.prototype.forEach.call(root.querySelectorAll('input, button, textarea, select'), function (b) {
        if (!b.disabled) { b.disabled = true; b.setAttribute('data-kpm-off', '1'); }
      });
    };
    ctx.hideSolved = function () {
      root.classList.remove('kpm-is-solved');
      ctx.foot.hidden = false;
      ctx.done.hidden = true;
      Array.prototype.forEach.call(root.querySelectorAll('[data-kpm-off]'), function (b) { b.disabled = false; b.removeAttribute('data-kpm-off'); });
    };
    // the player finished it
    ctx.win = function (detail, sound) {
      if (ctx.solved) return;
      ctx.solved = true;
      ctx.locked = true;
      ctx.coolClear(true);
      ctx.sfx(sound || 'solve');
      ctx.haptic(20);
      ctx.showSolved();
      if (detail != null) call('solved', detail); else call('solved');
    };
    return ctx;
  }

  // Pointer drag on `target`. handlers.down(e) -> false to ignore; move(e, dx, dy, moved); up(e, dx, dy, moved, cancelled)
  function dragger(ctx, target, handlers) {
    var cur = null;
    ctx.on(target, 'pointerdown', function (e) {
      if (ctx.locked || cur) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (handlers.down && handlers.down(e) === false) return;
      cur = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
      try { target.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      if (handlers.prevent !== false) e.preventDefault();
    });
    ctx.on(target, 'pointermove', function (e) {
      if (!cur || e.pointerId !== cur.id) return;
      var dx = e.clientX - cur.sx, dy = e.clientY - cur.sy;
      if (!cur.moved && Math.abs(dx) + Math.abs(dy) > 5) cur.moved = true;
      if (handlers.move) handlers.move(e, dx, dy, cur.moved);
    });
    function end(e) {
      if (!cur || e.pointerId !== cur.id) return;
      var c = cur; cur = null;
      try { target.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      if (handlers.up) handlers.up(e, e.clientX - c.sx, e.clientY - c.sy, c.moved, e.type === 'pointercancel');
    }
    ctx.on(target, 'pointerup', end);
    ctx.on(target, 'pointercancel', end);
    return { active: function () { return !!cur; } };
  }

  function angleAt(e, elem) {
    var r = elem.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return Math.atan2(e.clientX - cx, -(e.clientY - cy)) * 180 / Math.PI; // 0 = up, clockwise positive
  }
  function angDiff(a, b) { return mod(a - b + 180, 360) - 180; }
  function microLabel(text) { return h('div', 'kpm-ml', text); }
  function arrowKey(e) { return { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key] || null; }

  var B = {};

  /* ------------------------------------------------------------------ */
  /* 1. slider                                                            */
  /* ------------------------------------------------------------------ */
  B.slider = function (ctx, spec) {
    var S = sliderNorm(spec), pos0 = sliderStart(S), pos = pos0.slice();
    var moves = 0, sel = -1, lastMoved = -1, finishing = false;
    var frame = ctx.body.appendChild(h('div', 'kpm-sframe kpm-exit-' + S.side));
    var board = frame.appendChild(h('div', 'kpm-sb'));
    board.style.aspectRatio = S.W + ' / ' + S.H;
    frame.style.setProperty('--ar', S.W / S.H);
    board.style.backgroundSize = (100 / S.W) + '% ' + (100 / S.H) + '%';
    board.tabIndex = 0;
    board.setAttribute('role', 'application');
    board.setAttribute('aria-label', 'Sliding blocks. Drag a block, or tap it and use the arrow keys.');
    var exitEl = board.appendChild(h('div', 'kpm-sexit'));
    exitEl.innerHTML = S.side === 'left' ? ICONS.left : S.side === 'top' ? ICONS.up : S.side === 'bottom' ? ICONS.down : ICONS.right;
    if (S.side === 'left' || S.side === 'right') { exitEl.style.top = (S.line / S.H * 100) + '%'; exitEl.style.height = (100 / S.H) + '%'; }
    else { exitEl.style.left = (S.line / S.W * 100) + '%'; exitEl.style.width = (100 / S.W) + '%'; }

    var els = S.blocks.map(function (b, i) {
      var e = board.appendChild(h('div', 'kpm-blk' + (i === S.ki ? ' is-key' : '') + (b.hz ? ' is-h' : b.vt ? ' is-v' : ' is-fixed')));
      e.setAttribute('data-i', i);
      var inner = e.appendChild(h('div', 'kpm-blk-i'));
      if (i === S.ki) inner.innerHTML = ICONS.key;
      return e;
    });
    function place(i) {
      var b = S.blocks[i], p = sliderXY(S, pos, i), e = els[i];
      e.style.left = (p.x / S.W * 100) + '%';
      e.style.top = (p.y / S.H * 100) + '%';
      e.style.width = (b.w / S.W * 100) + '%';
      e.style.height = (b.h / S.H * 100) + '%';
    }
    function placeAll() { for (var i = 0; i < els.length; i++) place(i); }
    function select(i) {
      sel = i;
      els.forEach(function (e, k) { e.classList.toggle('is-sel', k === i); });
    }
    function showMoves() { ctx.status('Moves ' + moves); }
    function commit(i, np, merge) {
      if (np === pos[i]) return;
      pos[i] = np;
      place(i);
      ctx.sfx('slide');
      ctx.haptic(6);
      if (!(merge && lastMoved === i)) moves++;
      lastMoved = i;
      showMoves();
      if (sliderAtGoal(S, pos)) finish();
    }
    function finish() {
      finishing = true;
      ctx.locked = true;
      select(-1);
      var e = els[S.ki], b = S.blocks[S.ki];
      var dist = ((S.side === 'left' || S.side === 'right') ? b.w : b.h) + 0.5;
      var sign = (S.side === 'right' || S.side === 'bottom') ? 1 : -1;
      var horiz = S.side === 'left' || S.side === 'right';
      e.classList.add('is-out');
      ctx.frame(function () {
        e.style.transform = horiz ? 'translate(' + (sign * dist * 100 / b.w) + '%,0)' : 'translate(0,' + (sign * dist * 100 / b.h) + '%)';
      });
      ctx.later(function () { ctx.locked = false; ctx.win({ moves: moves }, 'unlock'); }, 420);
    }
    function exitSlack(i, r) {
      // how far past the board edge the key may be dragged (it can only leave through the exit)
      if (i !== S.ki) return { lo: 0, hi: 0 };
      var b = S.blocks[i];
      if (S.side === 'right' && b.hz && b.y === S.line && r.hi + b.w === S.W) return { lo: 0, hi: b.w };
      if (S.side === 'left' && b.hz && b.y === S.line && r.lo === 0) return { lo: b.w, hi: 0 };
      if (S.side === 'bottom' && b.vt && b.x === S.line && r.hi + b.h === S.H) return { lo: 0, hi: b.h };
      if (S.side === 'top' && b.vt && b.x === S.line && r.lo === 0) return { lo: b.h, hi: 0 };
      return { lo: 0, hi: 0 };
    }

    var drag = null;
    dragger(ctx, board, {
      down: function (e) {
        if (finishing) return false;
        try { board.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
        var be = e.target && e.target.closest ? e.target.closest('.kpm-blk') : null;
        var i = be ? +be.getAttribute('data-i') : -1;
        var rect = board.getBoundingClientRect();
        drag = { i: i, rect: rect, cw: rect.width / S.W, chh: rect.height / S.H, off: 0, x: e.clientX, y: e.clientY };
        if (i >= 0 && (S.blocks[i].hz || S.blocks[i].vt)) { drag.r = sliderRange(S, pos, i); drag.slack = exitSlack(i, drag.r); }
      },
      move: function (e, dx, dy, moved) {
        if (!drag || drag.i < 0 || !drag.r || !moved) return;
        var i = drag.i, b = S.blocks[i];
        var d = b.hz ? dx / drag.cw : dy / drag.chh;
        d = clamp(d, drag.r.lo - pos[i] - drag.slack.lo, drag.r.hi - pos[i] + drag.slack.hi);
        drag.off = d;
        var e2 = els[i];
        e2.classList.add('is-drag');
        e2.style.transform = b.hz ? 'translate(' + (d * drag.cw) + 'px,0)' : 'translate(0,' + (d * drag.chh) + 'px)';
      },
      up: function (e, dx, dy, moved, cancelled) {
        var dr = drag; drag = null;
        if (!dr) return;
        if (dr.i >= 0 && dr.r && moved) {
          var e2 = els[dr.i];
          e2.classList.remove('is-drag');
          e2.style.transform = '';
          select(dr.i);
          var np = clamp(pos[dr.i] + Math.round(dr.off), dr.r.lo, dr.r.hi);
          if (!cancelled) commit(dr.i, np, false);
          return;
        }
        if (moved || cancelled) return;
        if (dr.i >= 0) { select(sel === dr.i ? -1 : dr.i); ctx.sfx('click'); return; }
        // tap on an empty cell: slide the selected block toward it
        if (sel < 0) return;
        var cx = Math.floor((dr.x - dr.rect.left) / dr.cw), cy = Math.floor((dr.y - dr.rect.top) / dr.chh);
        var b = S.blocks[sel], r = sliderRange(S, pos, sel), np2 = null;
        if (b.hz && cy === b.y) np2 = cx < pos[sel] ? cx : cx - b.w + 1;
        if (b.vt && cx === b.x) np2 = cy < pos[sel] ? cy : cy - b.h + 1;
        if (np2 != null && np2 >= r.lo && np2 <= r.hi) commit(sel, np2, false);
      }
    });
    ctx.on(board, 'keydown', function (e) {
      if (ctx.locked) return;
      var a = arrowKey(e);
      if (e.key === 'Escape') { select(-1); return; }
      if (!a) return;
      e.preventDefault();
      if (sel < 0) select(S.ki);
      var b = S.blocks[sel], d = 0;
      if (b.hz && (a === 'left' || a === 'right')) d = a === 'left' ? -1 : 1;
      if (b.vt && (a === 'up' || a === 'down')) d = a === 'up' ? -1 : 1;
      if (!d) return;
      var r = sliderRange(S, pos, sel), np = pos[sel] + d;
      if (np < r.lo || np > r.hi) { ctx.sfx('tick'); return; }
      commit(sel, np, true);
    });
    ctx.btn('Reset', function () { reset(); ctx.sfx('click'); }, '', ctx.footL);

    function reset() {
      pos = pos0.slice(); moves = 0; lastMoved = -1; finishing = false;
      els.forEach(function (e) { e.classList.remove('is-out', 'is-drag'); e.style.transform = ''; });
      select(-1); placeAll(); showMoves();
    }
    placeAll(); showMoves();
    return {
      reset: reset,
      _moveTo: function (id, x, y) { // test hook: move block by id (respects the rules)
        var i = -1; S.blocks.forEach(function (b, k) { if (b.id === String(id)) i = k; });
        if (i < 0 || ctx.locked) return false;
        var b = S.blocks[i], np = b.hz ? x : y, r = sliderRange(S, pos, i);
        if (np < r.lo || np > r.hi) return false;
        commit(i, np, false);
        return true;
      }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 2. dials                                                             */
  /* ------------------------------------------------------------------ */
  B.dials = function (ctx, spec) {
    var wheels = (spec.wheels || []).map(function (w) { return (w || []).map(String); });
    var answer = (spec.answer || []).map(String);
    var target = wheels.map(function (w, i) { return Math.max(0, w.indexOf(answer[i])); });
    function initial() {
      if (spec.start) return wheels.map(function (w, i) { var k = w.indexOf(String(spec.start[i])); return k < 0 ? 0 : k; });
      var rand = rng(seedFor(spec, 'dials'));
      var s = wheels.map(function (w) { return Math.floor(rand() * w.length); });
      if (sameArr(s, target) && wheels.length) s[0] = mod(s[0] + 1, wheels[0].length);
      return s;
    }
    var idx = initial(), cur = 0, checkT = null;
    var row = ctx.body.appendChild(h('div', 'kpm-dials-row'));
    row.tabIndex = 0;
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Combination wheels. Arrow keys turn them.');
    // Word wheels need room: widen them and set the words smaller.
    var longest = 0;
    wheels.forEach(function (w) { w.forEach(function (x) { longest = Math.max(longest, x.length); }); });
    if (longest > 3) row.classList.add('is-words');
    var cols = wheels.map(function (syms, wi) {
      var col = row.appendChild(h('div', 'kpm-wheel'));
      var up = ctx.btn(ICONS.up, function () { cur = wi; step(wi, 1); }, 'kpm-wbtn', col);
      up.setAttribute('aria-label', 'Turn wheel ' + (wi + 1) + ' up');
      var win = col.appendChild(h('div', 'kpm-wwin'));
      var prev = win.appendChild(h('span', 'kpm-wsym kpm-wprev'));
      var mid = win.appendChild(h('span', 'kpm-wsym kpm-wcur'));
      var next = win.appendChild(h('span', 'kpm-wsym kpm-wnext'));
      var dn = ctx.btn(ICONS.down, function () { cur = wi; step(wi, -1); }, 'kpm-wbtn', col);
      dn.setAttribute('aria-label', 'Turn wheel ' + (wi + 1) + ' down');
      var acc = 0;
      dragger(ctx, win, {
        down: function () { acc = 0; cur = wi; mark(); },
        move: function (e, dx, dy) {
          // finger moving up rolls the wheel up: the symbol below comes to the window
          var steps = Math.trunc((-dy) / 30) - acc;
          while (steps > 0) { step(wi, 1); acc++; steps--; }
          while (steps < 0) { step(wi, -1); acc--; steps++; }
        }
      });
      return { col: col, prev: prev, mid: mid, next: next };
    });
    function render(wi, dir) {
      var syms = wheels[wi], c = cols[wi], n = syms.length;
      c.prev.textContent = syms[mod(idx[wi] - 1, n)];
      c.mid.textContent = syms[idx[wi]];
      c.next.textContent = syms[mod(idx[wi] + 1, n)];
      c.col.setAttribute('aria-label', 'Wheel ' + (wi + 1) + ': ' + syms[idx[wi]]);
      if (dir) {
        var cls = dir > 0 ? 'kpm-roll-up' : 'kpm-roll-down';
        c.mid.classList.remove('kpm-roll-up', 'kpm-roll-down');
        void c.mid.offsetWidth;
        c.mid.classList.add(cls);
      }
    }
    function mark() { cols.forEach(function (c, k) { c.col.classList.toggle('is-cur', k === cur); }); }
    function step(wi, d) {
      if (ctx.locked || !wheels[wi] || !wheels[wi].length) return;
      idx[wi] = mod(idx[wi] + d, wheels[wi].length);
      render(wi, d);
      ctx.sfx('dial');
      ctx.haptic(4);
      schedule();
    }
    function matches() { return wheels.every(function (w, i) { return w[idx[i]] === answer[i]; }); }
    function schedule() {
      if (checkT) ctx.cancel(checkT);
      checkT = null;
      if (matches()) checkT = ctx.later(function () { checkT = null; if (matches()) ctx.win(null, 'unlock'); }, 450);
    }
    ctx.on(row, 'keydown', function (e) {
      if (ctx.locked) return;
      var a = arrowKey(e);
      if (!a) return;
      e.preventDefault();
      if (a === 'left' || a === 'right') { cur = mod(cur + (a === 'left' ? -1 : 1), wheels.length); mark(); ctx.sfx('tick'); }
      else step(cur, a === 'up' ? 1 : -1);
    });
    ctx.on(row, 'focus', function () { mark(); });
    ctx.on(row, 'blur', function () { cols.forEach(function (c) { c.col.classList.remove('is-cur'); }); });
    ctx.status('Turn each wheel.');
    wheels.forEach(function (w, i) { render(i); });
    return {
      reset: function () { idx = initial(); wheels.forEach(function (w, i) { render(i); }); ctx.status('Turn each wheel.'); },
      reveal: function () { idx = target.slice(); wheels.forEach(function (w, i) { render(i); }); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 3. cipher                                                            */
  /* ------------------------------------------------------------------ */
  B.cipher = function (ctx, spec) {
    var mode = spec.mode === 'atbash' || spec.mode === 'keyword' ? spec.mode : 'caesar';
    var ct = String(spec.cipher != null ? spec.cipher : cipherEncode(mode, spec.answer, mode === 'keyword' ? spec.keyword : spec.shift)).toUpperCase();
    var box = ctx.body.appendChild(h('div', 'kpm-ctbox'));
    box.appendChild(microLabel('Message'));
    var ctEl = box.appendChild(h('div', 'kpm-ct', ct));
    var preview = null, guesses = {};

    if (spec.tool !== false) {
      var tool = ctx.body.appendChild(h('div', 'kpm-tool kpm-tool-' + mode));
      if (mode === 'caesar') caesarTool(tool);
      else if (mode === 'atbash') atbashTool(tool);
      else keywordTool(tool);
    }

    function caesarTool(tool) {
      var C = 120, R1 = 103, R2 = 79, stepDeg = 360 / 26;
      var outer = '', inner = '';
      for (var i = 0; i < 26; i++) {
        var a = i * stepDeg;
        outer += '<text class="kpm-cw-o" transform="rotate(' + a + ' ' + C + ' ' + C + ')" x="' + C + '" y="' + (C - R1 + 5) + '">' + ABC[i] + '</text>';
        inner += '<text class="kpm-cw-i" transform="rotate(' + a + ' ' + C + ' ' + C + ')" x="' + C + '" y="' + (C - R2 + 5) + '">' + ABC[i] + '</text>';
      }
      var wrap = tool.appendChild(h('div', 'kpm-cwheel'));
      wrap.innerHTML = '<svg viewBox="0 0 240 240" role="img" aria-label="Cipher wheel">' +
        '<circle class="kpm-cw-ring" cx="120" cy="120" r="116"/>' +
        outer + '<g class="kpm-cw-rot"><circle class="kpm-cw-disk" cx="120" cy="120" r="91"/>' + inner + '</g>' +
        '<rect class="kpm-cw-win" x="107" y="1" width="26" height="60" rx="9"/>' +
        '<circle class="kpm-cw-hub" cx="120" cy="120" r="34"/>' +
        '<text class="kpm-cw-lab" x="120" y="112">SHIFT</text><text class="kpm-cw-num" x="120" y="136">0</text></svg>';
      var svg = wrap.firstChild, rotG = svg.querySelector('.kpm-cw-rot'), numT = svg.querySelector('.kpm-cw-num');
      var rot = 0, lastK = 0;
      function kOf(r) { return Math.round(-r / stepDeg); }
      function apply(r, anim) {
        rotG.style.transition = anim ? '' : 'none';
        rotG.style.transform = 'rotate(' + r + 'deg)';
        var k = mod(kOf(r), 26);
        numT.textContent = String(k);
        legend.textContent = 'Outer ring is plain, inner is code: A becomes ' + ABC[k] + '.';
      }
      var btns = tool.appendChild(h('div', 'kpm-row kpm-cw-btns'));
      var lb = ctx.btn(ICONS.left, function () { rot -= stepDeg; rot = -kOf(rot) * stepDeg; apply(rot, true); ctx.sfx('tick'); }, 'kpm-btn-i', btns);
      lb.setAttribute('aria-label', 'Shift up');
      var legend = btns.appendChild(h('div', 'kpm-cw-legend'));
      var rb = ctx.btn(ICONS.right, function () { rot += stepDeg; rot = -kOf(rot) * stepDeg; apply(rot, true); ctx.sfx('tick'); }, 'kpm-btn-i', btns);
      rb.setAttribute('aria-label', 'Shift down');
      var a0 = 0, r0 = 0;
      dragger(ctx, svg, {
        down: function (e) { a0 = angleAt(e, svg); r0 = rot; lastK = kOf(rot); },
        move: function (e) {
          rot = r0 + angDiff(angleAt(e, svg), a0);
          a0 = angleAt(e, svg); r0 = rot;
          apply(rot, false);
          var k = kOf(rot);
          if (k !== lastK) { lastK = k; ctx.sfx('tick'); ctx.haptic(3); }
        },
        up: function () { rot = -kOf(rot) * stepDeg; apply(rot, true); }
      });
      apply(0, false);
    }

    function atbashTool(tool) {
      tool.appendChild(microLabel('Fold strip'));
      var strip = tool.appendChild(h('div', 'kpm-fold'));
      for (var i = 0; i < 13; i++) {
        var col = strip.appendChild(h('button', 'kpm-fold-c'));
        col.type = 'button';
        col.innerHTML = '<span>' + ABC[i] + '</span><i aria-hidden="true"></i><span>' + ABC[25 - i] + '</span>';
        col.setAttribute('aria-label', ABC[i] + ' and ' + ABC[25 - i]);
      }
      ctx.on(strip, 'click', function (e) {
        var c = e.target.closest ? e.target.closest('.kpm-fold-c') : null;
        if (!c || ctx.locked) return;
        var was = c.classList.contains('is-on');
        Array.prototype.forEach.call(strip.children, function (x) { x.classList.remove('is-on'); });
        if (!was) c.classList.add('is-on');
        ctx.sfx('paper');
      });
    }

    function keywordTool(tool) {
      var kwRow = tool.appendChild(h('div', 'kpm-row kpm-kwrow'));
      var kw = kwRow.appendChild(h('input', 'kpm-in kpm-in-sm'));
      kw.placeholder = 'Keyword';
      setInputAttrs(kw);
      ctx.btn('Fill', function () {
        var alpha = keywordAlphabet(kw.value);
        if (!letters(kw.value)) { ctx.status('Type a keyword first.'); return; }
        for (var i = 0; i < 26; i++) guesses[alpha[i]] = ABC[i];
        syncCells(); updatePreview(); ctx.sfx('paper');
      }, '', kwRow);
      ctx.btn('Clear', function () { guesses = {}; syncCells(); updatePreview(); ctx.sfx('click'); }, '', kwRow);
      tool.appendChild(microLabel('Code letter, then your guess'));
      var grid = tool.appendChild(h('div', 'kpm-subs'));
      var used = {};
      letters(ct).split('').forEach(function (c) { used[c] = 1; });
      var cells = {};
      ABC.split('').forEach(function (c) {
        var cell = grid.appendChild(h('label', 'kpm-sub' + (used[c] ? ' is-used' : '')));
        cell.appendChild(h('span', 'kpm-sub-c', c));
        var inp = cell.appendChild(h('input', 'kpm-sub-in'));
        inp.maxLength = 2;
        setInputAttrs(inp);
        inp.setAttribute('aria-label', 'Guess for ' + c);
        ctx.on(inp, 'input', function () {
          var v = inp.value.toUpperCase().replace(/[^A-Z]/g, '');
          v = v.slice(-1);
          inp.value = v;
          if (v) guesses[c] = v; else delete guesses[c];
          updatePreview();
        });
        cells[c] = inp;
      });
      function syncCells() { ABC.split('').forEach(function (c) { cells[c].value = guesses[c] || ''; }); }
      preview = box.appendChild(h('div', 'kpm-ctprev'));
      updatePreview();
    }
    function updatePreview() {
      if (!preview) return;
      preview.textContent = ct.replace(/[A-Z]/g, function (c) { return guesses[c] || '·'; });
    }

    var row = ctx.body.appendChild(h('div', 'kpm-row kpm-answer'));
    var inp = row.appendChild(h('input', 'kpm-in'));
    inp.placeholder = 'Your reading';
    setInputAttrs(inp);
    inp.setAttribute('aria-label', 'Your answer');
    var check = ctx.checkBtn('Check', doCheck);
    ctx.on(inp, 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doCheck(); } });
    function doCheck() {
      if (ctx.locked || ctx.gate()) return;
      if (!letters(inp.value)) { ctx.status('Type what it says.'); return; }
      if (letters(inp.value) === letters(spec.answer)) { ctx.status(''); ctx.win(); }
      else ctx.fail('Not quite. Look again.', row);
    }
    void check; void ctEl;
    return {
      reset: function () { inp.value = ''; guesses = {}; Array.prototype.forEach.call(ctx.body.querySelectorAll('.kpm-sub-in'), function (x) { x.value = ''; }); updatePreview(); ctx.status(''); },
      reveal: function () { inp.value = String(spec.answer || ''); }
    };
  };
  function setInputAttrs(inp) {
    inp.type = 'text';
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('autocorrect', 'off');
    inp.setAttribute('autocapitalize', 'characters');
    inp.setAttribute('spellcheck', 'false');
  }

  /* ------------------------------------------------------------------ */
  /* 4. sequence                                                          */
  /* ------------------------------------------------------------------ */
  // Pads to press in order. Two ways to play:
  //   check: 'each' (default with demo) — a memory game: every press is judged
  //     at once, a wrong one starts over. The demo shows (and, with sound, plays)
  //     the whole tune first, so nothing here needs to be heard.
  //   check: 'end' (default without demo) — compose the whole thing on a tape
  //     you can read back (pad.mark, e.g. '·' and '—'), then commit it with
  //     checkLabel. Only the whole answer is judged, so it can't be felt out
  //     press by press. A pad with sep: true writes a gap on the tape (between
  //     letters, say) and is ignored by the check.
  // staff: true draws the answer on a treble staff with its note names under it.
  function seqEntryMatch(entry, answer, pads) {
    var sep = {};
    (pads || []).forEach(function (p) { if (p.sep) sep[String(p.id)] = 1; });
    return sameArr((entry || []).map(String).filter(function (id) { return !sep[id]; }), (answer || []).map(String));
  }
  B.sequence = function (ctx, spec) {
    var pads = spec.pads || [], answer = (spec.answer || []).map(String);
    var dur = spec.tempo || 0.45;
    var mode = spec.check === 'end' || spec.check === 'each' ? spec.check : (spec.demo ? 'each' : 'end');
    var byId = {};
    pads.forEach(function (p) { byId[String(p.id)] = p; });
    // A memory game has nothing to guess, so no cooldown for it.
    if (mode === 'each' && spec.demo) ctx.noCool = true;
    var progress = 0, playing = false, playTimers = [], entry = [];
    var maxLen = spec.max || answer.length + 6;
    var staffHeads = [];
    function noteName(p) {
      var m = /^([A-G])([#b]?)/.exec(String((p && p.note) || ''));
      return p && p.name != null ? String(p.name) : m ? m[1] + (m[2] === '#' ? '♯' : m[2] === 'b' ? '♭' : '') : '';
    }
    if (spec.staff) {
      var sw = ctx.body.appendChild(h('div', 'kpm-staff'));
      var n = answer.length, W = 24 + n * 22, inner = '', names = spec.names !== false;
      // lines: E4..F5 at y 50..22 (gap 7)
      for (var l = 0; l < 5; l++) inner += '<line x1="4" x2="' + (W - 4) + '" y1="' + (50 - l * 7) + '" y2="' + (50 - l * 7) + '" class="kpm-st-line"/>';
      var top = 14, bot = 58;
      answer.forEach(function (id) {
        var s2 = staffStep((byId[id] || {}).note), y2 = 50 - s2 * 3.5;
        top = Math.min(top, s2 < 4 ? y2 - 23 : y2 - 6);
        bot = Math.max(bot, s2 < 4 ? y2 + 6 : y2 + 23);
      });
      var nameY = bot + 9;
      answer.forEach(function (id, i) {
        var p = byId[id] || {}, s = staffStep(p.note), x = 18 + i * 22, y = 50 - s * 3.5;
        for (var lg = -2; lg >= s; lg -= 2) inner += '<line class="kpm-st-ledger" x1="' + (x - 7) + '" x2="' + (x + 7) + '" y1="' + (50 - lg * 3.5) + '" y2="' + (50 - lg * 3.5) + '"/>';
        for (var lu = 10; lu <= s; lu += 2) inner += '<line class="kpm-st-ledger" x1="' + (x - 7) + '" x2="' + (x + 7) + '" y1="' + (50 - lu * 3.5) + '" y2="' + (50 - lu * 3.5) + '"/>';
        var acc = /^[A-G]#/.test(String(p.note || '')) ? '<text class="kpm-st-acc" x="' + (x - 9) + '" y="' + (y + 3) + '">♯</text>' : '';
        var stem = s < 4 ? '<line class="kpm-st-stem" x1="' + (x + 3.6) + '" x2="' + (x + 3.6) + '" y1="' + (y - 1) + '" y2="' + (y - 21) + '"/>'
          : '<line class="kpm-st-stem" x1="' + (x - 3.6) + '" x2="' + (x - 3.6) + '" y1="' + (y + 1) + '" y2="' + (y + 21) + '"/>';
        var nm = names ? '<text class="kpm-st-name" x="' + x + '" y="' + nameY + '">' + esc(noteName(p)) + '</text>' : '';
        inner += '<g class="kpm-st-note" data-k="' + i + '">' + acc + '<ellipse cx="' + x + '" cy="' + y + '" rx="4.2" ry="3" transform="rotate(-20 ' + x + ' ' + y + ')"/>' + stem + nm + '</g>';
      });
      if (names) bot = nameY + 3;
      var noteList = answer.map(function (id) { return noteName(byId[id]); }).join(' ');
      sw.innerHTML = '<svg viewBox="0 ' + top + ' ' + W + ' ' + (bot - top) + '" style="max-width:' + (W * 1.3) + 'px" role="img" aria-label="The melody on a staff' + (names ? ': ' + esc(noteList) : '') + '">' + inner + '</svg>';
      staffHeads = Array.prototype.slice.call(sw.querySelectorAll('.kpm-st-note'));
    }
    // more than six pads, or more than four with words on them: even rows of three or four, with room for the words
    var words = pads.map(function (p) { return p.label != null ? String(p.label) : String(p.id); }), n = pads.length;
    var wordy = n > 6 || (n > 4 && words.some(function (w) { return w.length > 7; }));
    var padRow = ctx.body.appendChild(h('div', 'kpm-pads' + (wordy ? ' is-wordy' : '')));
    if (wordy) padRow.style.setProperty('--cols', n === 6 || n % 4 === 1 || words.some(function (w) { return /\S{12}/.test(w); }) ? 3 : 4);
    var padEls = {};
    pads.forEach(function (p) {
      var b = padRow.appendChild(h('button', 'kpm-pad' + (p.mark != null ? ' has-mark' : '') + (p.sep ? ' is-sep' : '')));
      b.type = 'button';
      b.setAttribute('data-id', p.id);
      if (p.color) b.style.setProperty('--pad', p.color);
      if (p.mark != null) b.appendChild(h('span', 'kpm-pad-m', p.mark)).setAttribute('aria-hidden', 'true');
      b.appendChild(h('span', 'kpm-pad-l', p.label != null ? p.label : p.id));
      padEls[String(p.id)] = b;
    });
    var dots = null, tape = null;
    if (mode === 'each') {
      dots = ctx.body.appendChild(h('div', 'kpm-dots'));
      answer.forEach(function () { dots.appendChild(h('span', 'kpm-dot')); });
    } else {
      tape = ctx.body.appendChild(h('div', 'kpm-tape'));
      tape.setAttribute('aria-live', 'polite');
    }
    function showProgress() {
      if (dots) Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('is-on', i < progress); });
    }
    function renderTape() {
      if (!tape) return;
      tape.innerHTML = '';
      if (!entry.length) { tape.appendChild(h('span', 'kpm-tape-hint', spec.tapeHint || 'Nothing yet')); tape.setAttribute('aria-label', 'Nothing yet'); return; }
      var words = [];
      entry.forEach(function (id) {
        var p = byId[id] || {};
        if (p.sep) { tape.appendChild(h('span', 'kpm-tape-sep')); words.push('gap'); return; }
        tape.appendChild(h('span', 'kpm-tape-m', p.mark != null ? p.mark : (p.label != null ? p.label : id)));
        words.push(p.label != null ? p.label : id);
      });
      tape.setAttribute('aria-label', words.join(', '));
    }
    function flash(id, ms) {
      var b = padEls[id];
      if (!b) return;
      b.classList.add('is-lit');
      ctx.later(function () { b.classList.remove('is-lit'); }, ms || 260);
    }
    function play(id) {
      var p = byId[id];
      if (!p) return;
      if (!(p.note && ctx.note(p.note, p.dur || 0.4))) ctx.sfx(p.sfx || 'note');
    }
    ctx.on(padRow, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('.kpm-pad') : null;
      if (!b || ctx.locked) return;
      var id = b.getAttribute('data-id');
      if (playing) stopDemo();
      flash(id, 200); play(id); ctx.haptic(5);
      if (mode === 'end') {
        if (entry.length >= maxLen) { ctx.status('That’s as long as the tape goes. Clear it, or take one back.'); return; }
        entry.push(id); renderTape();
        if (!ctx.coolLeft()) ctx.status('');
        return;
      }
      if (id === answer[progress]) {
        progress++; showProgress();
        if (progress >= answer.length) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win(); }, 380); }
        else ctx.status(progress + ' of ' + answer.length);
      } else {
        progress = 0; showProgress();
        ctx.fail('Not that one. From the top.', dots);
      }
    });
    function stopDemo() {
      playTimers.forEach(function (t) { ctx.cancel(t); });
      playTimers = []; playing = false;
      staffHeads.forEach(function (n) { n.classList.remove('is-lit'); });
      if (listen) listen.disabled = ctx.locked;
    }
    var listen = null;
    if (spec.demo) {
      // Every demo is shown as well as played: pads and staff light in turn.
      var heard = ctx.soundOn();
      listen = ctx.btn(ICONS.play + '<span>' + (heard ? 'Listen' : 'Show me') + '</span>', function () {
        if (playing) return;
        playing = true; progress = 0; showProgress();
        listen.disabled = true;
        var withSound = !!ctx.tune(answer.map(function (id) { return { n: (byId[id] || {}).note || 'C5', d: dur }; }));
        ctx.status(withSound || ctx.soundOn() ? 'Listen… and watch the pads.' : 'Watch the pads…');
        answer.forEach(function (id, i) {
          playTimers.push(ctx.later(function () {
            flash(id, dur * 1000 * 0.8);
            staffHeads.forEach(function (n, k) { n.classList.toggle('is-lit', k === i); });
            if (!withSound) { var p = byId[id]; if (p && p.note) ctx.note(p.note, dur); }
          }, 120 + i * dur * 1000));
        });
        playTimers.push(ctx.later(function () { stopDemo(); ctx.status('Your turn.'); }, 120 + answer.length * dur * 1000 + 100));
      }, 'kpm-btn-ic', ctx.footL);
    }
    if (mode === 'end') {
      var back = ctx.btn(ICONS.back, function () { if (entry.length) { entry.pop(); renderTape(); ctx.sfx('tick'); } }, 'kpm-btn-i', ctx.footL);
      back.setAttribute('aria-label', 'Take the last one back');
      ctx.btn('Clear', function () { entry = []; renderTape(); ctx.sfx('click'); if (!ctx.coolLeft()) ctx.status(''); }, '', ctx.footL);
      ctx.checkBtn(spec.checkLabel || 'Check', function () {
        if (!entry.length) { ctx.status(spec.emptyText || 'Nothing to send yet.'); return; }
        if (seqEntryMatch(entry, answer, pads)) { ctx.status(''); ctx.win({ entry: entry.slice() }); }
        else ctx.fail(spec.failText || 'Nothing answers. Check it against what you have.', tape);
      });
      renderTape();
    }
    showProgress();
    ctx.status(mode === 'end' ? (spec.status || 'Tap it out, then ' + uncap(spec.checkLabel || 'check') + '.')
      : spec.status || (spec.demo ? (ctx.soundOn() ? 'Listen, then play it back.' : 'Watch, then play it back.') : 'Play it back.'));
    return {
      reset: function () { stopDemo(); progress = 0; entry = []; showProgress(); renderTape(); ctx.status(''); },
      destroy: stopDemo,
      reveal: function () { progress = answer.length; showProgress(); if (mode === 'end') { entry = answer.slice(); renderTape(); } }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 5. toggles                                                           */
  /* ------------------------------------------------------------------ */
  B.toggles = function (ctx, spec) {
    var n = spec.n || (spec.start || []).length;
    var links = spec.links || [];
    var start = []; for (var i = 0; i < n; i++) start.push((spec.start || [])[i] ? 1 : 0);
    var goal = []; for (var j = 0; j < n; j++) goal.push(spec.goal ? (spec.goal[j] ? 1 : 0) : 1);
    var state = start.slice(), presses = 0;
    var layout = spec.layout || (n > 8 ? 'grid' : 'row');
    function build(parent, mini) {
      var wrap = parent.appendChild(h('div', 'kpm-lamps kpm-lamps-' + layout + (mini ? ' is-mini' : '')));
      var cols = spec.cols || Math.ceil(Math.sqrt(n));
      if (layout === 'grid') wrap.style.gridTemplateColumns = 'repeat(' + cols + ', auto)';
      var out = [];
      for (var k = 0; k < n; k++) {
        var lamp = wrap.appendChild(h(mini ? 'span' : 'button', 'kpm-lamp'));
        if (!mini) {
          lamp.type = 'button';
          lamp.setAttribute('data-i', k);
          lamp.innerHTML = '<span class="kpm-lamp-b" aria-hidden="true"></span>';
          if (spec.labels && spec.labels[k] != null) lamp.appendChild(h('span', 'kpm-lamp-l', spec.labels[k]));
        }
        if (layout === 'ring') {
          var a = (k / n) * 2 * Math.PI;
          lamp.style.left = (50 + 40 * Math.sin(a)) + '%';
          lamp.style.top = (50 - 40 * Math.cos(a)) + '%';
        }
        out.push(lamp);
      }
      return { wrap: wrap, lamps: out };
    }
    var main = build(ctx.body, false);
    if (spec.showGoal !== false) {
      var g = ctx.body.appendChild(h('div', 'kpm-goal'));
      g.appendChild(microLabel('Goal'));
      var mini = build(g, true);
      mini.lamps.forEach(function (l, k) { l.classList.toggle('is-on', !!goal[k]); });
    }
    function render() {
      main.lamps.forEach(function (l, k) {
        l.classList.toggle('is-on', !!state[k]);
        l.setAttribute('aria-pressed', state[k] ? 'true' : 'false');
        l.setAttribute('aria-label', (spec.labels && spec.labels[k] ? spec.labels[k] : 'Lamp ' + (k + 1)) + (state[k] ? ', lit' : ', dark'));
      });
      if (!confirm) ctx.status(presses ? 'Presses ' + presses : 'Tap a lamp.');
    }
    // confirm: '<label>' — the pattern only counts when the player commits to it
    // (for hidden goals, so that idle tapping can't stumble onto the answer).
    var confirm = spec.confirm ? String(spec.confirm) : '';
    ctx.on(main.wrap, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('.kpm-lamp') : null;
      if (!b || ctx.locked) return;
      var k = +b.getAttribute('data-i');
      state = toggleApply(state, links, k);
      presses++;
      ctx.sfx('click'); ctx.haptic(5);
      render();
      if (confirm) { if (!ctx.coolLeft()) ctx.status(presses ? 'Presses ' + presses : ''); return; }
      if (sameArr(state, goal)) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win({ presses: presses }); }, 300); }
    });
    ctx.btn('Reset', function () { state = start.slice(); presses = 0; render(); ctx.sfx('click'); }, '', ctx.footL);
    if (confirm) {
      ctx.checkBtn(confirm, function () {
        if (sameArr(state, goal)) ctx.win({ presses: presses });
        else ctx.fail('Not that pattern.', main.wrap);
      });
      ctx.status('Set the lamps, then ' + uncap(confirm) + '.');
    }
    render();
    return {
      reset: function () { state = start.slice(); presses = 0; render(); },
      reveal: function () { state = goal.slice(); render(); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 6. order                                                             */
  /* ------------------------------------------------------------------ */
  B.order = function (ctx, spec) {
    var items = spec.items || [], byId = {};
    items.forEach(function (it) { byId[String(it.id)] = it; });
    var answer = (spec.answer || items.map(function (it) { return it.id; })).map(String);
    var ids = items.map(function (it) { return String(it.id); });
    var initial = orderShuffle(ids, answer, seedFor(spec, 'order'));
    var order = initial.slice(), sel = null;
    var list = ctx.body.appendChild(h('ol', 'kpm-olist'));
    var rows = {};
    ids.forEach(function (id) {
      var it = byId[id];
      var li = h('li', 'kpm-orow');
      li.setAttribute('data-id', id);
      li.tabIndex = 0;
      li.appendChild(h('span', 'kpm-onum'));
      var txt = li.appendChild(h('span', 'kpm-otxt'));
      // svg (w × h) with say: a row that is a picture, a strip of paper
      if (it.svg) txt.appendChild(h('span', 'kpm-opic')).innerHTML = '<svg viewBox="0 0 ' + (it.w || 200) + ' ' + (it.h || 60) + '" role="img" aria-label="' + esc(it.say || it.label || '') + '">' + it.svg + '</svg>';
      if (!it.svg || it.label) txt.appendChild(h('span', 'kpm-olab', it.label != null ? it.label : id));
      if (it.sub) txt.appendChild(h('span', 'kpm-osub', it.sub));
      var grip = li.appendChild(h('span', 'kpm-grip'));
      grip.innerHTML = ICONS.grip;
      grip.setAttribute('aria-hidden', 'true');
      rows[id] = li;
    });
    function render() {
      order.forEach(function (id, i) {
        var li = rows[id];
        li.firstChild.textContent = String(i + 1);
        li.classList.toggle('is-sel', sel === id);
        li.style.transform = '';
        list.appendChild(li);
      });
    }
    ctx.on(list, 'click', function (e) {
      if (ctx.locked || dragging) return;
      if (e.target.closest && e.target.closest('.kpm-grip')) return;
      var li = e.target.closest ? e.target.closest('.kpm-orow') : null;
      if (!li) return;
      var id = li.getAttribute('data-id');
      if (sel == null) { sel = id; ctx.sfx('click'); }
      else if (sel === id) { sel = null; }
      else {
        var a = order.indexOf(sel), b = order.indexOf(id);
        order[a] = id; order[b] = sel; sel = null;
        ctx.sfx('paper'); ctx.haptic(5);
        ctx.status('');
      }
      render();
    });
    ctx.on(list, 'keydown', function (e) {
      var li = e.target.closest ? e.target.closest('.kpm-orow') : null;
      if (!li || ctx.locked) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); return; }
      var a = arrowKey(e);
      if (a !== 'up' && a !== 'down') return;
      e.preventDefault();
      var id = li.getAttribute('data-id'), k = order.indexOf(id), k2 = k + (a === 'up' ? -1 : 1);
      if (k2 < 0 || k2 >= order.length) return;
      order[k] = order[k2]; order[k2] = id; sel = null;
      ctx.sfx('paper');
      render();
      li.focus();
    });
    var dragging = null;
    dragger(ctx, list, {
      down: function (e) {
        var g = e.target.closest ? e.target.closest('.kpm-grip') : null;
        if (!g) return false;
        var li = g.closest('.kpm-orow'), id = li.getAttribute('data-id');
        var rects = order.map(function (x) { return rows[x].getBoundingClientRect(); });
        dragging = { id: id, from: order.indexOf(id), rects: rects, to: order.indexOf(id) };
        sel = null; render();
        li.classList.add('is-drag');
        list.classList.add('is-dragging');
      },
      move: function (e, dx, dy) {
        if (!dragging) return;
        var d = dragging, r = d.rects[d.from], li = rows[d.id];
        var top = d.rects[0].top, bottom = d.rects[d.rects.length - 1].bottom;
        dy = clamp(dy, top - r.top, bottom - r.bottom);
        li.style.transform = 'translateY(' + dy + 'px)';
        var to = d.to = orderDrop(d.rects, d.from, dy);
        // the others make room for this one: its own height, and the space between two rows
        var gap = r.height + (d.rects.length > 1 ? d.rects[1].top - d.rects[0].bottom : 0);
        order.forEach(function (x, k) {
          if (x === d.id) return;
          var sh = 0;
          if (k > d.from && k <= to) sh = -gap;
          if (k < d.from && k >= to) sh = gap;
          rows[x].style.transform = sh ? 'translateY(' + sh + 'px)' : '';
        });
      },
      up: function (e, dx, dy, moved, cancelled) {
        if (!dragging) return;
        var d = dragging;
        rows[d.id].classList.remove('is-drag');
        list.classList.remove('is-dragging');
        if (!cancelled && d.to !== d.from) {
          order.splice(d.from, 1);
          order.splice(d.to, 0, d.id);
          ctx.sfx('paper'); ctx.haptic(5);
          ctx.status('');
        }
        list.classList.add('no-anim');
        render();
        void list.offsetWidth;
        list.classList.remove('no-anim');
        ctx.later(function () { dragging = null; }, 0);
      }
    });
    // score: false keeps the count to itself (for orders a clue gives outright).
    ctx.checkBtn('Check', function () {
      var right = orderScore(order, answer);
      if (right === answer.length) ctx.win();
      else ctx.fail(spec.score === false ? 'Not in that order.' : right + ' of ' + answer.length + ' in the right place.', list);
    });
    ctx.status('Drag the handles, or tap two to swap.');
    render();
    return {
      reset: function () { order = initial.slice(); sel = null; render(); ctx.status(''); },
      reveal: function () { order = answer.filter(function (id) { return rows[id]; }); sel = null; render(); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 7. jigsaw                                                            */
  /* ------------------------------------------------------------------ */
  B.jigsaw = function (ctx, spec) {
    var rows = spec.rows || 3, cols = spec.cols || 3, N = rows * cols;
    var src = String(spec.svg || '<svg viewBox="0 0 300 300"></svg>');
    var vbm = /viewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)/i.exec(src);
    var vb = vbm ? [+vbm[1], +vbm[2], +vbm[3], +vbm[4]] : [0, 0, 300, 300];
    var inner = src.replace(/^[\s\S]*?<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
    // Keep the root's presentation attributes (fill="none", stroke…): without them, unfilled shapes paint black.
    var rootTag = (/<svg\b[^>]*>/i.exec(src) || [''])[0], keep = [];
    rootTag.replace(/\s((?:fill|stroke|font|text|opacity|color)[\w-]*)\s*=\s*("[^"]*"|'[^']*')/gi, function (m0, k, v) { keep.push(k + '=' + v); return m0; });
    if (keep.length) inner = '<g ' + keep.join(' ') + '>' + inner + '</g>';
    var hole = spec.missing != null && !spec.havePiece ? spec.missing : -1;
    var tw = vb[2] / cols, th = vb[3] / rows;
    function initial() {
      var rand = rng(seedFor(spec, 'jigsaw')), ids = [];
      for (var i = 0; i < N; i++) ids.push(i);
      var best = ids, bestS = 1e9;
      for (var t = 0; t < 40; t++) {
        var s = shuffled(ids, rand), sc = orderScore(s, ids);
        if (sc < bestS) { best = s; bestS = sc; }
        if (sc <= Math.floor(N / 6)) break;
      }
      if (bestS === N && N > 1) { var tmp = best[0]; best[0] = best[1]; best[1] = tmp; }
      return best;
    }
    var start = initial(), perm = start.slice(), sel = -1, waiting = false;
    var board = ctx.body.appendChild(h('div', 'kpm-jig'));
    board.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
    board.style.aspectRatio = vb[2] + ' / ' + vb[3];
    board.style.setProperty('--ar', vb[2] / vb[3]);
    board.style.maxWidth = Math.min(440, Math.round(440 * (vb[2] / vb[3]) / 1.1)) + 'px';
    var tiles = [];
    for (var t = 0; t < N; t++) {
      var r = Math.floor(t / cols), c = t % cols;
      var cell = h('button', 'kpm-jt');
      cell.type = 'button';
      if (t === hole) cell.classList.add('is-hole');
      else cell.innerHTML = '<svg viewBox="' + (vb[0] + c * tw) + ' ' + (vb[1] + r * th) + ' ' + tw + ' ' + th + '" preserveAspectRatio="none" aria-hidden="true">' + inner + '</svg>';
      cell.setAttribute('data-t', t);
      tiles.push(cell);
    }
    function render() {
      perm.forEach(function (t, p) {
        var cell = tiles[t];
        cell.setAttribute('data-p', p);
        cell.setAttribute('aria-label', t === hole ? 'Empty space' : 'Piece ' + (p + 1));
        cell.classList.toggle('is-sel', p === sel);
        board.appendChild(cell);
      });
    }
    function placed() { return perm.every(function (t, p) { return t === p; }); }
    ctx.on(board, 'click', function (e) {
      var cell = e.target.closest ? e.target.closest('.kpm-jt') : null;
      if (!cell || ctx.locked) return;
      var p = +cell.getAttribute('data-p');
      if (sel < 0) { sel = p; ctx.sfx('click'); render(); return; }
      if (sel === p) { sel = -1; render(); return; }
      var tmp = perm[sel]; perm[sel] = perm[p]; perm[p] = tmp;
      sel = -1;
      ctx.sfx('paper'); ctx.haptic(5);
      render();
      if (placed()) {
        if (hole >= 0) { waiting = true; board.classList.add('is-wait'); ctx.status('One piece is missing.', 'warn'); }
        else { board.classList.add('is-whole'); ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win(); }, 260); }
      } else if (waiting) { waiting = false; board.classList.remove('is-wait'); ctx.status('Tap two pieces to swap them.'); }
    });
    ctx.btn('Reset', function () { perm = start.slice(); sel = -1; waiting = false; board.classList.remove('is-wait'); render(); ctx.status('Tap two pieces to swap them.'); }, '', ctx.footL);
    ctx.status('Tap two pieces to swap them.');
    render();
    return {
      reset: function () { perm = start.slice(); sel = -1; waiting = false; board.classList.remove('is-wait', 'is-whole'); render(); ctx.status('Tap two pieces to swap them.'); },
      reveal: function () { perm = start.slice().sort(function (a, b) { return a - b; }); sel = -1; board.classList.add('is-whole'); render(); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 8. match                                                             */
  /* ------------------------------------------------------------------ */
  var LINE_COLORS = ['var(--kpm-accent)', 'var(--kpm-warn)', 'var(--kpm-pos)', 'var(--kpm-muted)', 'var(--kpm-neg)', 'var(--kpm-ink)'];
  B.match = function (ctx, spec) {
    var left = spec.left || [], right = spec.right || [];
    var conn = {}, sel = null;
    var wrap = ctx.body.appendChild(h('div', 'kpm-mwrap'));
    var colL = wrap.appendChild(h('div', 'kpm-mcol kpm-mcol-l'));
    wrap.appendChild(h('div', 'kpm-mgap'));
    var colR = wrap.appendChild(h('div', 'kpm-mcol kpm-mcol-r'));
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'kpm-mlines');
    wrap.appendChild(svg);
    var cardsL = {}, cardsR = {}, colorOf = {};
    function card(it, side, col) {
      var b = col.appendChild(h('button', 'kpm-mcard'));
      b.type = 'button';
      b.setAttribute('data-side', side);
      b.setAttribute('data-id', it.id);
      b.appendChild(h('span', 'kpm-mlab', it.label != null ? it.label : it.id));
      if (it.sub) b.appendChild(h('span', 'kpm-msub', it.sub));
      b.appendChild(h('span', 'kpm-mpin'));
      return b;
    }
    left.forEach(function (it, i) { cardsL[it.id] = card(it, 'l', colL); colorOf[it.id] = LINE_COLORS[i % LINE_COLORS.length]; });
    right.forEach(function (it) { cardsR[it.id] = card(it, 'r', colR); });
    function draw() {
      var wr = wrap.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + Math.max(1, wr.width) + ' ' + Math.max(1, wr.height));
      var s = '';
      Object.keys(conn).forEach(function (lid) {
        var a = cardsL[lid], b = cardsR[conn[lid]];
        if (!a || !b) return;
        var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        var x1 = ra.right - wr.left, y1 = ra.top + ra.height / 2 - wr.top, x2 = rb.left - wr.left, y2 = rb.top + rb.height / 2 - wr.top;
        var mx = (x1 + x2) / 2;
        var d = 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2;
        s += '<g class="kpm-mline" data-l="' + esc(lid) + '" style="color:' + colorOf[lid] + '"><path class="kpm-mhit" d="' + d + '"/><path class="kpm-mvis" d="' + d + '"/>' +
          '<circle cx="' + x1 + '" cy="' + y1 + '" r="3.5"/><circle cx="' + x2 + '" cy="' + y2 + '" r="3.5"/></g>';
      });
      svg.innerHTML = s;
    }
    function render() {
      var usedR = {};
      Object.keys(conn).forEach(function (l) { usedR[conn[l]] = l; });
      Object.keys(cardsL).forEach(function (id) {
        var c = cardsL[id];
        c.classList.toggle('is-sel', !!sel && sel.side === 'l' && sel.id === id);
        c.classList.toggle('is-linked', conn[id] != null);
        c.style.setProperty('--pin', conn[id] != null ? colorOf[id] : 'transparent');
      });
      Object.keys(cardsR).forEach(function (id) {
        var c = cardsR[id];
        c.classList.toggle('is-sel', !!sel && sel.side === 'r' && sel.id === id);
        c.classList.toggle('is-linked', usedR[id] != null);
        c.style.setProperty('--pin', usedR[id] != null ? colorOf[usedR[id]] : 'transparent');
      });
      draw();
    }
    function link(lid, rid) {
      if (conn[lid] === rid) { delete conn[lid]; ctx.sfx('click'); return; }
      Object.keys(conn).forEach(function (l) { if (conn[l] === rid) delete conn[l]; });
      conn[lid] = rid;
      ctx.sfx('string'); ctx.haptic(5);
    }
    ctx.on(wrap, 'click', function (e) {
      if (ctx.locked) return;
      var ln = e.target.closest ? e.target.closest('.kpm-mline') : null;
      if (ln) { delete conn[ln.getAttribute('data-l')]; sel = null; ctx.sfx('click'); render(); return; }
      var c = e.target.closest ? e.target.closest('.kpm-mcard') : null;
      if (!c) return;
      var side = c.getAttribute('data-side'), id = c.getAttribute('data-id');
      if (!sel || sel.side === side) {
        sel = sel && sel.side === side && sel.id === id ? null : { side: side, id: id };
        if (sel) ctx.sfx('click');
      } else {
        if (side === 'r') link(sel.id, id); else link(id, sel.id);
        sel = null;
        ctx.status('');
      }
      render();
    });
    if (typeof ResizeObserver === 'function') {
      var ro = new ResizeObserver(function () { draw(); });
      ro.observe(wrap);
      ctx.offs.push(function () { ro.disconnect(); });
    } else ctx.on(window, 'resize', draw);
    ctx.checkBtn('Check', function () {
      var total = Object.keys(spec.answer || {}).length, right = matchScore(conn, spec.answer);
      if (right === total && Object.keys(conn).length === total) ctx.win();
      else ctx.fail(spec.score === false ? 'Not all of them are right.' : right + ' of ' + total + ' are right.', wrap);
    });
    ctx.btn('Clear', function () { conn = {}; sel = null; render(); ctx.status(''); ctx.sfx('click'); }, '', ctx.footL);
    ctx.status('Tap one on each side.');
    ctx.frame(render);
    return {
      reset: function () { conn = {}; sel = null; render(); ctx.status(''); },
      reveal: function () { conn = {}; Object.keys(spec.answer || {}).forEach(function (k) { conn[k] = spec.answer[k]; }); sel = null; render(); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 9. clock                                                             */
  /* ------------------------------------------------------------------ */
  var ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  B.clock = function (ctx, spec) {
    var step = Math.max(1, spec.step || 5), free = spec.answer == null;
    var start = clockParse(spec.start || '12:00');
    var total = start == null ? 0 : start;
    var faceKind = spec.face || 'roman';
    var wrap = ctx.body.appendChild(h('div', 'kpm-clockwrap'));
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'slider');
    wrap.setAttribute('aria-label', 'Clock hands. Arrow keys move the minute hand.');
    var marks = '', nums = '';
    for (var m = 0; m < 60; m++) {
      var big = m % 5 === 0;
      marks += '<line class="kpm-ck-tick' + (big ? ' is-big' : '') + '" x1="110" y1="' + (big ? 13 : 13) + '" x2="110" y2="' + (big ? 21 : 17) + '" transform="rotate(' + (m * 6) + ' 110 110)"/>';
    }
    if (faceKind !== 'plain') {
      for (var hh = 0; hh < 12; hh++) {
        var a = hh * 30 * Math.PI / 180, r = 75;
        var label = faceKind === 'roman' ? ROMAN[hh] : String(hh === 0 ? 12 : hh);
        nums += '<text class="kpm-ck-num' + (faceKind === 'roman' ? ' is-roman' : '') + '" x="' + (110 + r * Math.sin(a)).toFixed(1) + '" y="' + (110 - r * Math.cos(a) + 5).toFixed(1) + '">' + label + '</text>';
      }
    }
    wrap.innerHTML = '<svg viewBox="0 0 220 220" class="kpm-ck"><circle class="kpm-ck-face" cx="110" cy="110" r="104"/>' + marks + nums +
      '<line class="kpm-ck-h" x1="110" y1="122" x2="110" y2="62"/><line class="kpm-ck-m" x1="110" y1="126" x2="110" y2="30"/>' +
      '<circle class="kpm-ck-hub" cx="110" cy="110" r="5"/></svg>';
    var svg = wrap.firstChild, hand = svg.querySelector('.kpm-ck-h'), mhand = svg.querySelector('.kpm-ck-m');
    var ctrl = ctx.body.appendChild(h('div', 'kpm-row kpm-ck-ctrl'));
    var minus = ctx.btn('−' + step, function () { set(total - step, true); }, 'kpm-btn-sm', ctrl);
    minus.setAttribute('aria-label', 'Back ' + step + ' minutes');
    var readWrap = ctrl.appendChild(h('div', 'kpm-ck-read'));
    readWrap.appendChild(microLabel('Time'));
    var read = readWrap.appendChild(h('div', 'kpm-ck-digits'));
    var plus = ctx.btn('+' + step, function () { set(total + step, true); }, 'kpm-btn-sm', ctrl);
    plus.setAttribute('aria-label', 'Forward ' + step + ' minutes');
    function render() {
      var mm = total % 60;
      mhand.setAttribute('transform', 'rotate(' + (mm * 6) + ' 110 110)');
      hand.setAttribute('transform', 'rotate(' + (total * 0.5) + ' 110 110)');
      read.textContent = clockFormat(total);
      wrap.setAttribute('aria-valuetext', clockFormat(total));
    }
    function set(v, sound) {
      v = mod(Math.round(v / step) * step, 720);
      if (v === total) return;
      total = v;
      render();
      if (sound) { ctx.sfx('tick'); ctx.haptic(3); }
      if (free) ctx.call('change', clockFormat(total));
      else ctx.status('');
    }
    function fromPointer(e) {
      var ang = mod(angleAt(e, svg), 360);
      var mm = mod(Math.round(ang / 6 / step) * step, 60);
      var delta = mm - (total % 60);
      if (delta > 30) delta -= 60;
      if (delta < -30) delta += 60;
      if (delta) set(total + delta, true);
    }
    dragger(ctx, svg, { down: function (e) { fromPointer(e); try { wrap.focus({ preventScroll: true }); } catch (_) { /* ignore */ } }, move: function (e) { fromPointer(e); } });
    ctx.on(wrap, 'keydown', function (e) {
      if (ctx.locked) return;
      var a = arrowKey(e);
      if (a) { e.preventDefault(); set(total + (a === 'up' || a === 'right' ? step : -step), true); }
      else if (e.key === 'Enter' && !free) { e.preventDefault(); check(); }
    });
    function check() {
      if (ctx.locked || ctx.gate()) return;
      if (clockParse(spec.answer) === total) ctx.win({ time: clockFormat(total) });
      else ctx.fail('The hands are not right yet.', wrap);
    }
    if (!free) ctx.checkBtn('Set', check);
    else ctx.foot.classList.add('is-empty');
    render();
    return {
      reset: function () { total = start == null ? 0 : start; render(); ctx.status(''); },
      reveal: function () { if (!free) { total = clockParse(spec.answer) || 0; render(); } },
      _set: function (s) { var v = clockParse(s); if (v != null) set(v, false); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 10. safe                                                             */
  /* ------------------------------------------------------------------ */
  B.safe = function (ctx, spec) {
    var max = spec.max || 40, answer = spec.answer || [];
    var st = safeNew(max, spec.start || 0), stepDeg = 360 / max;
    var wrap = ctx.body.appendChild(h('div', 'kpm-safewrap'));
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'slider');
    wrap.setAttribute('aria-label', 'Safe dial. Left and right arrows turn it, Enter takes the number.');
    var labelEvery = max <= 40 ? 5 : 10, ticks = '';
    for (var i = 0; i < max; i++) {
      var big = i % labelEvery === 0;
      ticks += '<line class="kpm-sf-tick' + (big ? ' is-big' : '') + '" x1="120" y1="30" x2="120" y2="' + (big ? 40 : 36) + '" transform="rotate(' + (i * stepDeg) + ' 120 120)"/>';
      if (big) ticks += '<text class="kpm-sf-num" transform="rotate(' + (i * stepDeg) + ' 120 120)" x="120" y="56">' + i + '</text>';
    }
    wrap.innerHTML = '<svg viewBox="0 0 240 240" class="kpm-sf"><circle class="kpm-sf-rim" cx="120" cy="120" r="112"/>' +
      '<g class="kpm-sf-dial"><circle class="kpm-sf-face" cx="120" cy="120" r="94"/>' + ticks + '<circle class="kpm-sf-knob" cx="120" cy="120" r="38"/>' +
      '<path class="kpm-sf-grip" d="M120,88V100M120,140V152M88,120H100M140,120H152"/></g>' +
      '<path class="kpm-sf-mark" d="M113,5H127L120,20Z"/><text class="kpm-sf-val" x="120" y="128">0</text></svg>';
    var svg = wrap.firstChild, dial = svg.querySelector('.kpm-sf-dial'), markEl = svg.querySelector('.kpm-sf-mark'), valT = svg.querySelector('.kpm-sf-val');
    var rot = -st.v * stepDeg;
    var ctrl = ctx.body.appendChild(h('div', 'kpm-row kpm-sf-ctrl'));
    var lb = holdBtn(ICONS.ccw + '<span>L</span>', function () { turn('L'); });
    lb.setAttribute('aria-label', 'Turn left');
    var enter = ctx.btn('Enter number', function () { enterNum(); }, '', ctrl);
    var rb = holdBtn('<span>R</span>' + ICONS.cw, function () { turn('R'); });
    rb.setAttribute('aria-label', 'Turn right');
    ctrl.insertBefore(lb, enter);
    var seq = ctx.body.appendChild(h('div', 'kpm-sf-seq'));
    function holdBtn(html, fn) {
      var b = h('button', 'kpm-btn kpm-btn-ic');
      b.type = 'button';
      b.innerHTML = html;
      ctrl.appendChild(b);
      var t1 = null, t2 = null;
      function stop() { if (t1) ctx.cancel(t1); if (t2) ctx.cancel(t2); t1 = t2 = null; }
      function rep() { fn(); t2 = ctx.later(rep, 85); }
      ctx.on(b, 'pointerdown', function (e) {
        if (ctx.locked) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        fn();
        t1 = ctx.later(function () { t1 = null; rep(); }, 480);   // (a slow tap is still one step)
      });
      ctx.on(b, 'pointerup', stop);
      ctx.on(b, 'pointerleave', stop);
      ctx.on(b, 'pointercancel', stop);
      ctx.on(b, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!ctx.locked) fn(); } });
      ctx.offs.push(stop);
      return b;
    }
    function renderSeq() {
      var parts = st.entries.slice(-6).map(function (en) { return '<b>' + en[0] + en[1] + '</b>'; });
      var live = st.dir ? '<span class="kpm-sf-live">' + st.dir + ' ' + st.v + '</span>' : '';
      seq.innerHTML = (parts.length || live ? parts.join('<i> · </i>') + (parts.length && live ? '<i> · </i>' : '') + live : '<span class="kpm-sf-hint">No numbers yet</span>');
    }
    function render(anim) {
      dial.style.transition = anim === false ? 'none' : '';
      dial.style.transform = 'rotate(' + rot + 'deg)';
      valT.textContent = String(st.v);
      wrap.setAttribute('aria-valuenow', String(st.v));
      renderSeq();
    }
    var flashT = null;
    function turn(dir) {
      if (ctx.locked) return;
      var rec = safeTurn(st, dir);
      rot += dir === 'R' ? stepDeg : -stepDeg;
      ctx.sfx('dial'); ctx.haptic(4);
      markEl.classList.remove('is-flash'); void markEl.getBBox; markEl.classList.add('is-flash');
      if (flashT) ctx.cancel(flashT);
      flashT = ctx.later(function () { markEl.classList.remove('is-flash'); }, 90);
      render();
      if (rec) afterRecord();
    }
    function enterNum() {
      if (safeEnter(st)) { ctx.sfx('click'); afterRecord(); }
      else ctx.status('Turn the dial first.');
      render();
    }
    function afterRecord() {
      renderSeq();
      if (safeMatch(st.entries, answer)) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win({ entries: st.entries.slice() }, 'unlock'); }, 300); }
      else if (st.entries.length >= answer.length && st.dir === null) ctx.status('The bolt does not move.', 'neg');
      else ctx.status('');
    }
    var acc = 0, a0 = 0;
    dragger(ctx, svg, {
      down: function (e) { a0 = angleAt(e, svg); acc = 0; try { wrap.focus({ preventScroll: true }); } catch (_) { /* ignore */ } },
      move: function (e) {
        var a = angleAt(e, svg);
        acc += angDiff(a, a0);
        a0 = a;
        while (acc >= stepDeg) { acc -= stepDeg; turn('R'); }
        while (acc <= -stepDeg) { acc += stepDeg; turn('L'); }
      }
    });
    ctx.on(wrap, 'keydown', function (e) {
      if (ctx.locked) return;
      var a = arrowKey(e);
      if (a === 'left' || a === 'down') { e.preventDefault(); turn('L'); }
      else if (a === 'right' || a === 'up') { e.preventDefault(); turn('R'); }
      else if (e.key === 'Enter') { e.preventDefault(); enterNum(); }
    });
    ctx.btn('Clear', function () { st.entries = []; st.dir = null; st.since = 0; ctx.status(''); render(); ctx.sfx('click'); }, '', ctx.footL);
    ctx.status('Turn, reverse, repeat.');
    render(false);
    return {
      reset: function () { st = safeNew(max, spec.start || 0); rot = -st.v * stepDeg; render(false); ctx.status(''); },
      reveal: function () { st.entries = answer.map(function (a) { return [a[0], a[1]]; }); st.dir = null; renderSeq(); },
      _turn: turn, _enter: enterNum
    };
  };

  /* ------------------------------------------------------------------ */
  /* 11. word (glyph cipher)                                              */
  /* ------------------------------------------------------------------ */
  B.word = function (ctx, spec) {
    var set = GLYPH_SETS.indexOf(spec.glyphs) >= 0 ? spec.glyphs : 'pigpen';
    var text = String(spec.text || spec.answer || '');
    var box = ctx.body.appendChild(h('div', 'kpm-wordbox kpm-g-' + set));
    box.innerHTML = '<div class="kpm-gtext" role="img" aria-label="Coded message">' + glyphTextInner(set, text) + '</div>';
    if (set === 'notes' && (typeof ctx.api.tune === 'function' || typeof ctx.api.soundOn === 'function')) {
      var pb = ctx.btn(ICONS.play + '<span>Play</span>', function () {
        if (!ctx.soundOn()) { ctx.status('Sound is off.'); return; }
        pb.disabled = true;
        var p = ctx.tune(notesForText(text));
        if (p) p.then(function () { pb.disabled = ctx.locked; }, function () { pb.disabled = ctx.locked; });
        else pb.disabled = false;
      }, 'kpm-btn-ic', ctx.footL);
    }
    if (spec.showKey) {
      var kb = ctx.body.appendChild(h('div', 'kpm-key kpm-g-' + set));
      kb.innerHTML = glyphKeyInner(set);
    }
    var row = ctx.body.appendChild(h('div', 'kpm-row kpm-answer'));
    var inp = row.appendChild(h('input', 'kpm-in'));
    inp.placeholder = 'Your reading';
    setInputAttrs(inp);
    inp.setAttribute('aria-label', 'Your answer');
    var answer = spec.answer != null ? spec.answer : text;
    function doCheck() {
      if (ctx.locked || ctx.gate()) return;
      if (!letters(inp.value)) { ctx.status('Type what it says.'); return; }
      if (letters(inp.value) === letters(answer)) { ctx.status(''); ctx.win(); }
      else ctx.fail('Not quite. Look again.', row);
    }
    ctx.on(inp, 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doCheck(); } });
    ctx.checkBtn('Check', doCheck);
    return {
      reset: function () { inp.value = ''; ctx.status(''); },
      reveal: function () { inp.value = String(answer); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 12. rotate (pipes)                                                   */
  /* ------------------------------------------------------------------ */
  function pipeSvg(t) {
    var m = TILE_MASK[t] || 0, s = '';
    var ends = [[30, 0], [60, 30], [30, 60], [0, 30]];
    for (var d = 0; d < 4; d++) if (m & (1 << d)) s += '<line x1="30" y1="30" x2="' + ends[d][0] + '" y2="' + ends[d][1] + '"/>';
    if (m) s += '<circle cx="30" cy="30" r="' + (t === 'end' ? 9 : 6) + '"/>';
    return '<g class="kpm-pipe">' + s + '</g>';
  }
  B.rotate = function (ctx, spec) {
    var w = spec.w, hgt = spec.h, tiles = spec.tiles || [];
    var fixed = {};
    (spec.fixed || []).forEach(function (i) { fixed[i] = 1; });
    var start = rotateScramble(spec), turns = start.slice(); // turns: unbounded counts for smooth animation
    var srcI = spec.src ? spec.src.y * w + spec.src.x : 0;
    var dstI = {};
    (spec.dst || []).forEach(function (p) { dstI[p.y * w + p.x] = 1; });
    var board = ctx.body.appendChild(h('div', 'kpm-rot'));
    board.style.gridTemplateColumns = 'repeat(' + w + ', 1fr)';
    board.style.maxWidth = (w * 60) + 'px';
    var cells = tiles.map(function (t, i) {
      var b = board.appendChild(h('button', 'kpm-rt' + (fixed[i] ? ' is-fixed' : '') + (t.t === 'blank' ? ' is-blank' : '')));
      b.type = 'button';
      b.setAttribute('data-i', i);
      var marker = '';
      if (i === srcI) marker = '<circle class="kpm-rt-src" cx="30" cy="30" r="10"/>';
      else if (dstI[i]) marker = '<circle class="kpm-rt-dst" cx="30" cy="30" r="10"/>';
      b.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true"><g class="kpm-rt-spin">' + pipeSvg(t.t) + '</g>' + marker + '</svg>';
      b.setAttribute('aria-label', (t.t || 'blank') + ' tile');
      return b;
    });
    function rots() { return turns.map(function (v) { return mod(v, 4); }); }
    function render(noAnim) {
      var on = rotatePowered(spec, rots());
      cells.forEach(function (c, i) {
        var g = c.querySelector('.kpm-rt-spin');
        g.style.transition = noAnim ? 'none' : '';
        g.style.transform = 'rotate(' + (turns[i] * 90) + 'deg)';
        c.classList.toggle('is-on', !!on[i]);
      });
      var lit = (spec.dst || []).filter(function (p) { return on[p.y * w + p.x]; }).length;
      ctx.status((spec.dst || []).length > 1 ? lit + ' of ' + spec.dst.length + ' lit' : 'Tap a tile to turn it.');
    }
    ctx.on(board, 'click', function (e) {
      var c = e.target.closest ? e.target.closest('.kpm-rt') : null;
      if (!c || ctx.locked) return;
      var i = +c.getAttribute('data-i');
      if (fixed[i] || tiles[i].t === 'blank') { ctx.sfx('tick'); return; }
      turns[i]++;
      ctx.sfx('click'); ctx.haptic(4);
      render();
      if (rotateSolved(spec, rots())) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win(); }, 280); }
    });
    ctx.btn('Reset', function () { turns = start.slice(); render(); ctx.sfx('click'); }, '', ctx.footL);
    render(true);
    return {
      reset: function () { turns = start.slice(); render(true); },
      reveal: function () { turns = tiles.map(function (t, i) { var r = (t.r | 0); var k = turns[i]; while (mod(k, 4) !== mod(r, 4)) k++; return k; }); render(); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 13. pick                                                             */
  /* ------------------------------------------------------------------ */
  B.pick = function (ctx, spec) {
    var items = spec.items || [], answer = (spec.answer || []).map(String);
    // free: how many to choose is for you to find out; tally: what the chosen ones come to (each item's n), and of what
    var count = spec.count || answer.length || 1, free = !!spec.free;
    var chosen = [];
    var grid = ctx.body.appendChild(h('div', 'kpm-pgrid' + (spec.wide ? ' is-wide' : '')));
    function total() { return items.reduce(function (n, it) { return n + (chosen.indexOf(String(it.id)) >= 0 ? it.n || 0 : 0); }, 0); }
    var cols = spec.cols || Math.min(4, items.length);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    var cards = {};
    items.forEach(function (it) {
      var b = grid.appendChild(h('button', 'kpm-pcard'));
      b.type = 'button';
      b.setAttribute('data-id', it.id);
      if (it.glyph != null) {
        var g = b.appendChild(h('span', 'kpm-pglyph'));
        if (/^\s*</.test(String(it.glyph))) g.innerHTML = String(it.glyph); else g.textContent = String(it.glyph);
      }
      if (it.label != null) b.appendChild(h('span', 'kpm-plab', it.label));
      if (it.sub) b.appendChild(h('span', 'kpm-psub', it.sub));
      cards[it.id] = b;
    });
    function render() {
      Object.keys(cards).forEach(function (id) {
        var on = chosen.indexOf(id) >= 0;
        cards[id].classList.toggle('is-on', on);
        cards[id].setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      ctx.status(spec.tally ? total() + ' ' + spec.tally : free ? (chosen.length ? chosen.length + ' chosen' : 'None chosen') : chosen.length + ' of ' + count + ' chosen');
    }
    ctx.on(grid, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('.kpm-pcard') : null;
      if (!b || ctx.locked) return;
      var id = b.getAttribute('data-id'), k = chosen.indexOf(id);
      if (k >= 0) chosen.splice(k, 1);
      else if (!free && chosen.length >= count) { ctx.status('That is ' + count + '. Let one go first.'); ctx.sfx('tick'); return; }
      else chosen.push(id);
      ctx.sfx('click'); ctx.haptic(4);
      render();
    });
    ctx.checkBtn('Check', function () {
      if (free ? !chosen.length : chosen.length < count) { ctx.status(free ? 'Choose some.' : 'Choose ' + count + '.'); return; }
      var right = chosen.filter(function (id) { return answer.indexOf(id) >= 0; }).length;
      if (right === answer.length && chosen.length === answer.length) ctx.win();
      else if (free || spec.failText) ctx.fail(spec.failText || 'Not those.', grid);
      else ctx.fail(spec.score === false || count === 1 ? (count === 1 ? 'Not that one.' : 'Not those.') : right + ' of ' + count + ' are right.', grid);
    });
    render();
    return {
      reset: function () { chosen = []; render(); },
      reveal: function () { chosen = answer.slice(); render(); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 14. grid (logic grid)                                                */
  /* ------------------------------------------------------------------ */
  B.grid = function (ctx, spec) {
    var cats = spec.cats || [], L = gridLayout(cats), marks = {};
    var scroller = ctx.body.appendChild(h('div', 'kpm-gwrap'));
    var tbl = scroller.appendChild(h('table', 'kpm-gt'));
    var thead = tbl.appendChild(h('thead')), tr1 = thead.appendChild(h('tr')), tr2 = thead.appendChild(h('tr'));
    var corner = tr1.appendChild(h('th', 'kpm-gcorner'));
    corner.colSpan = 2; corner.rowSpan = 2;
    L.colCats.forEach(function (c) {
      var th = tr1.appendChild(h('th', 'kpm-gcat', cats[c].name));
      th.colSpan = cats[c].items.length;
      cats[c].items.forEach(function (it, j) {
        var t2 = tr2.appendChild(h('th', 'kpm-gch' + (j === 0 ? ' is-first' : '')));
        t2.appendChild(h('span', null, it));
      });
    });
    var tbody = tbl.appendChild(h('tbody'));
    var cellEls = {};
    L.rowCats.forEach(function (r) {
      var allowed = L.colsFor(r);
      cats[r].items.forEach(function (it, i) {
        var tr = tbody.appendChild(h('tr', i === 0 ? 'is-first' : ''));
        if (i === 0) {
          var thc = tr.appendChild(h('th', 'kpm-gcatv'));
          thc.rowSpan = cats[r].items.length;
          thc.appendChild(h('span', null, cats[r].name));
        }
        tr.appendChild(h('th', 'kpm-grh', it));
        L.colCats.forEach(function (c) {
          cats[c].items.forEach(function (_, j) {
            if (allowed.indexOf(c) < 0) { tr.appendChild(h('td', 'kpm-gnone' + (j === 0 ? ' is-first' : ''))); return; }
            var td = tr.appendChild(h('td', 'kpm-gc' + (j === 0 ? ' is-first' : '')));
            var k = gridKey(r, i, c, j);
            td.setAttribute('data-k', k);
            td.tabIndex = 0;
            td.setAttribute('role', 'button');
            td.setAttribute('aria-label', cats[r].items[i] + ' and ' + cats[c].items[j]);
            cellEls[k] = td;
          });
        });
      });
    });
    var clues = (spec.clues || []);
    if (clues.length) {
      ctx.body.appendChild(microLabel('Clues'));
      var ol = ctx.body.appendChild(h('ol', 'kpm-clues'));
      clues.forEach(function (c) { ol.appendChild(h('li', null, c)); });
      ctx.on(ol, 'click', function (e) {
        var li = e.target.closest ? e.target.closest('li') : null;
        if (!li) return;
        li.classList.toggle('is-struck');
        ctx.sfx('paper');
      });
    }
    function paint(k) {
      var td = cellEls[k], v = marks[k] || 0;
      td.className = td.className.replace(/\s*is-(x|ok)\b/g, '') + (v === 1 ? ' is-x' : v === 2 ? ' is-ok' : '');
      td.textContent = v === 1 ? '✕' : v === 2 ? '✓' : '';
    }
    ctx.on(tbl, 'keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('td.kpm-gc')) { e.preventDefault(); e.target.click(); }
    });
    ctx.on(tbl, 'click', function (e) {
      var td = e.target.closest ? e.target.closest('td.kpm-gc') : null;
      if (!td || ctx.locked) return;
      var k = td.getAttribute('data-k');
      marks[k] = ((marks[k] || 0) + 1) % 3;
      changed();
      paint(k);
      ctx.sfx('pin'); ctx.haptic(3);
      if (gridCheck(spec, marks)) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win(); }, 250); }
    });
    function repaint(m) { marks = m; Object.keys(cellEls).forEach(paint); }
    var changed = ctx.clearBtn(function () { return Object.keys(marks).some(function (k) { return marks[k]; }) ? marks : null; }, repaint, function () { repaint({}); });
    if (clues.length) ctx.pin(scroller);
    ctx.status('Tap: ✕, then ✓, then blank.');
    return {
      reset: function () { changed(); repaint({}); },
      reveal: function () { repaint(gridSolution(spec)); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 15. anagram                                                          */
  /* ------------------------------------------------------------------ */
  B.anagram = function (ctx, spec) {
    var answer = String(spec.answer || '').toUpperCase();
    var target = letters(answer);
    var pool = letters(spec.letters || '').split('');
    if (!pool.length) { // no letters given: scramble the answer (deterministic, never the answer itself)
      var rand = rng(seedFor(spec, 'anagram'));
      pool = target.split('');
      for (var t = 0; t < 12 && pool.join('') === target && target.length > 1; t++) pool = shuffled(target.split(''), rand);
    }
    var slotsN = target.length;
    var placed = []; // indices into pool
    var slots = ctx.body.appendChild(h('div', 'kpm-aslots'));
    var slotEls = [], wordBreaks = {};
    // keep word gaps of the answer visible
    var ai = 0;
    answer.split('').forEach(function (ch) { if (/[A-Z0-9]/.test(ch)) ai++; else if (ai > 0) wordBreaks[ai] = 1; });
    for (var s = 0; s < slotsN; s++) {
      if (wordBreaks[s]) slots.appendChild(h('span', 'kpm-agap'));
      var se = slots.appendChild(h('button', 'kpm-aslot'));
      se.type = 'button';
      se.setAttribute('data-s', s);
      slotEls.push(se);
    }
    var tray = ctx.body.appendChild(h('div', 'kpm-atiles'));
    var tileEls = pool.map(function (ch, i) {
      var b = tray.appendChild(h('button', 'kpm-atile', ch));
      b.type = 'button';
      b.setAttribute('data-i', i);
      return b;
    });
    var tools = ctx.body.appendChild(h('div', 'kpm-row kpm-atools'));
    var bs = ctx.btn(ICONS.back, function () { removeAt(placed.length - 1); }, 'kpm-btn-i', tools);
    bs.setAttribute('aria-label', 'Backspace');
    ctx.btn('Shuffle', function () {
      var rand = rng(Date.now() >>> 0);
      var order = shuffled(tileEls.map(function (_, i) { return i; }), rand);
      order.forEach(function (i) { tray.appendChild(tileEls[i]); });
      ctx.sfx('paper');
    }, '', tools);
    function render() {
      slotEls.forEach(function (se, s) {
        var pi = placed[s];
        se.textContent = pi != null ? pool[pi] : '';
        se.classList.toggle('is-full', pi != null);
        se.classList.toggle('is-next', s === placed.length);
      });
      tileEls.forEach(function (b, i) { b.classList.toggle('is-used', placed.indexOf(i) >= 0); b.disabled = placed.indexOf(i) >= 0 || ctx.locked; });
    }
    function add(i) {
      if (ctx.locked || placed.length >= slotsN || placed.indexOf(i) >= 0) return;
      placed.push(i);
      ctx.sfx('click'); ctx.haptic(4);
      render();
      if (placed.length === slotsN) judge();
      else ctx.status('');
    }
    function judge() {
      if (ctx.locked || placed.length !== slotsN || ctx.gate(judge)) return;
      var word = placed.map(function (k) { return pool[k]; }).join('');
      if (word === target) { ctx.locked = true; ctx.later(function () { ctx.locked = false; ctx.win(); }, 260); }
      else ctx.fail('Not a fit. Tap a letter to take it back.', slots);
    }
    function removeAt(s) {
      if (ctx.locked || s < 0 || s >= placed.length) return;
      placed.splice(s, 1);
      ctx.sfx('tick');
      ctx.status('');
      render();
    }
    ctx.on(tray, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('.kpm-atile') : null;
      if (b) add(+b.getAttribute('data-i'));
    });
    ctx.on(slots, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('.kpm-aslot') : null;
      if (b) removeAt(+b.getAttribute('data-s'));
    });
    ctx.on(ctx.root, 'keydown', function (e) {
      if (ctx.locked || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === 'Backspace') { e.preventDefault(); removeAt(placed.length - 1); return; }
      if (e.key && e.key.length === 1) {
        var ch = e.key.toUpperCase();
        for (var i = 0; i < pool.length; i++) if (pool[i] === ch && placed.indexOf(i) < 0) { e.preventDefault(); add(i); return; }
      }
    });
    ctx.btn('Clear', function () { placed = []; render(); ctx.status(''); ctx.sfx('click'); }, '', ctx.footL);
    if (!anagramFits(pool.join(''), target) && typeof console !== 'undefined') console.warn('[keepers-mini] anagram letters do not spell the answer');
    render();
    return {
      reset: function () { placed = []; render(); ctx.status(''); },
      reveal: function () {
        placed = [];
        target.split('').forEach(function (ch) { for (var i = 0; i < pool.length; i++) if (pool[i] === ch && placed.indexOf(i) < 0) { placed.push(i); return; } });
        render();
      }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 16. tangle: colored strings between pins. Drag the pins about until  */
  /*     no two strings cross. spec.pins is a layout where none do (0-100 */
  /*     each way); spec.strings the pairs of pins each string ties.      */
  /* ------------------------------------------------------------------ */
  var STRING_COLORS = [['#c8463c', 'red'], ['#2f6db5', 'blue'], ['#d9a21b', 'yellow'], ['#3f9a52', 'green'], ['#8a4fb0', 'purple'], ['#e07a2e', 'orange'], ['#1f9e9a', 'teal'], ['#c2477f', 'pink'], ['#7a5a3a', 'brown'], ['#55606b', 'gray']];
  function orient(a, b, c) { var v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return Math.abs(v) < 1e-9 ? 0 : v > 0 ? 1 : -1; }
  function onSeg(a, b, p) { return Math.min(a[0], b[0]) - 1e-9 <= p[0] && p[0] <= Math.max(a[0], b[0]) + 1e-9 && Math.min(a[1], b[1]) - 1e-9 <= p[1] && p[1] <= Math.max(a[1], b[1]) + 1e-9; }
  // Do the strings a-b and c-d cross or touch? (A pin lying on another string counts.)
  function segCross(a, b, c, d) {
    var o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
    if (o1 !== o2 && o3 !== o4) return true;
    return (o1 === 0 && onSeg(a, b, c)) || (o2 === 0 && onSeg(a, b, d)) || (o3 === 0 && onSeg(c, d, a)) || (o4 === 0 && onSeg(c, d, b));
  }
  // The pairs of strings that cross: [[i, j, x, y]] (strings that share a pin don't count against each other).
  function tangleCrossings(pos, strings) {
    var out = [];
    for (var i = 0; i < strings.length; i++) {
      for (var j = i + 1; j < strings.length; j++) {
        var s = strings[i], t = strings[j];
        if (s[0] === t[0] || s[0] === t[1] || s[1] === t[0] || s[1] === t[1]) continue;
        var a = pos[s[0]], b = pos[s[1]], c = pos[t[0]], d = pos[t[1]];
        if (!segCross(a, b, c, d)) continue;
        // where they meet (for the knot drawn there)
        var den = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]), x = (a[0] + b[0] + c[0] + d[0]) / 4, y = (a[1] + b[1] + c[1] + d[1]) / 4;
        if (Math.abs(den) > 1e-9) {
          var u = ((a[0] - c[0]) * (c[1] - d[1]) - (a[1] - c[1]) * (c[0] - d[0])) / den;
          x = a[0] + u * (b[0] - a[0]); y = a[1] + u * (b[1] - a[1]);
        }
        out.push([i, j, x, y]);
      }
    }
    return out;
  }
  // Where the pins start: round a circle, in an order that ties the strings in about as many
  // knots as spec.knots (by default half as many as there are strings), never none.
  function tangleStart(spec) {
    var n = (spec.pins || []).length, strings = spec.strings || [], rand = rng(seedFor(spec, 'tangle:' + JSON.stringify(strings)));
    var want = Math.max(2, spec.knots || Math.ceil(strings.length / 2)), best = null, bestD = Infinity;
    var ring = []; for (var i = 0; i < n; i++) { var an = -Math.PI / 2 + i * 2 * Math.PI / n; ring.push([+(50 + 37 * Math.cos(an)).toFixed(2), +(50 + 37 * Math.sin(an)).toFixed(2)]); }
    var idx = []; for (var k = 0; k < n; k++) idx.push(k);
    for (var tries = 0; tries < 200; tries++) {
      var order = shuffled(idx, rand), pos = [];
      order.forEach(function (pin, slot) { pos[pin] = ring[slot].slice(); });
      var kn = tangleCrossings(pos, strings).length, d = kn ? Math.abs(kn - want) : Infinity;
      if (d < bestD) { best = pos; bestD = d; }
      if (d === 0) break;
    }
    return best || ring;
  }
  // a pin set down too close to another is eased away from it, and kept on the board
  function tangleSettle(pos, i) {
    var p = pos[i], MIN = 9;
    p[0] = clamp(p[0], 5, 95); p[1] = clamp(p[1], 5, 95);
    for (var j = 0; j < pos.length; j++) {
      if (j === i) continue;
      var dx = p[0] - pos[j][0], dy = p[1] - pos[j][1], d = Math.sqrt(dx * dx + dy * dy);
      if (d >= MIN) continue;
      if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      p[0] = clamp(pos[j][0] + dx / d * MIN, 5, 95); p[1] = clamp(pos[j][1] + dy / d * MIN, 5, 95);
    }
    p[0] = +p[0].toFixed(2); p[1] = +p[1].toFixed(2);
    return p;
  }
  B.tangle = function (ctx, spec) {
    var strings = (spec.strings || []).map(function (s) { return [s[0] | 0, s[1] | 0]; });
    var start = tangleStart(spec), pos = start.map(function (p) { return p.slice(); });
    var colors = strings.map(function (s, i) { var c = (spec.colors && spec.colors[i]) || STRING_COLORS[i % STRING_COLORS.length][0]; return c; });
    var names = strings.map(function (s, i) { return (spec.names && spec.names[i]) || STRING_COLORS[i % STRING_COLORS.length][1]; });
    var board = ctx.body.appendChild(h('div', 'kpm-tboard'));
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Pins and strings');
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'kpm-tsvg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-hidden', 'true');
    board.appendChild(svg);
    var pins = (spec.pins || []).map(function (p, i) {
      var b = board.appendChild(h('button', 'kpm-tpin'));
      b.type = 'button'; b.setAttribute('data-i', i);
      var ties = []; strings.forEach(function (s, k) { if (s[0] === i || s[1] === i) ties.push(names[k]); });
      b.setAttribute('aria-label', 'Pin ' + (i + 1) + (ties.length ? ', tying the ' + ties.join(', ') + ' string' + (ties.length > 1 ? 's' : '') : ''));
      return b;
    });
    var sel = -1, lastKnots = null, moves = 0;
    function draw() {
      var kn = tangleCrossings(pos, strings), crossed = {};
      kn.forEach(function (k) { crossed[k[0]] = crossed[k[1]] = 1; });
      var s = '';
      strings.forEach(function (st, i) {
        var a = pos[st[0]], b = pos[st[1]];
        if (!a || !b) return;
        var d = 'M' + a[0] + ',' + a[1] + 'L' + b[0] + ',' + b[1];
        s += '<g class="kpm-tstr' + (crossed[i] ? ' is-x' : '') + '" style="color:' + colors[i] + '"><path class="kpm-tstr-sh" d="' + d + '"/><path class="kpm-tstr-in" d="' + d + '"/></g>';
      });
      kn.forEach(function (k) { s += '<circle class="kpm-tknot" cx="' + k[2].toFixed(2) + '" cy="' + k[3].toFixed(2) + '" r="2.1"/>'; });
      svg.innerHTML = s;
      pins.forEach(function (b, i) {
        b.style.left = pos[i][0] + '%'; b.style.top = pos[i][1] + '%';
        b.classList.toggle('is-sel', i === sel);
      });
      return kn.length;
    }
    function say(kn) {
      ctx.status(kn ? kn + (kn === 1 ? ' knot' : ' knots') + ' left' : '', kn ? '' : 'pos');
    }
    function settled(i) {
      tangleSettle(pos, i);
      moves++;
      var kn = draw();
      if (lastKnots != null && kn < lastKnots) { ctx.sfx('string'); ctx.haptic(6); } else ctx.sfx('tick');
      lastKnots = kn;
      say(kn);
      if (!kn) { ctx.locked = true; sel = -1; draw(); ctx.later(function () { ctx.locked = false; ctx.win({ moves: moves }, spec.winSfx || 'untangle'); }, 280); }
    }
    function toBoard(e) {
      var r = board.getBoundingClientRect();
      return [(e.clientX - r.left) / Math.max(1, r.width) * 100, (e.clientY - r.top) / Math.max(1, r.height) * 100];
    }
    var dragI = -1, from = null;
    dragger(ctx, board, {
      down: function (e) {
        var b = e.target.closest ? e.target.closest('.kpm-tpin') : null;
        if (!b) {
          // a pin picked by a tap goes where the board is tapped
          if (sel >= 0) { var p = toBoard(e); pos[sel] = [p[0], p[1]]; var i0 = sel; sel = -1; settled(i0); }
          return false;
        }
        dragI = +b.getAttribute('data-i'); from = pos[dragI].slice();
        b.classList.add('is-drag');
        try { b.focus({ preventScroll: true }); } catch (x) { /* ignore */ }
      },
      move: function (e, dx, dy, moved) {
        if (dragI < 0 || !moved) return;
        var p = toBoard(e);
        pos[dragI] = [clamp(p[0], 3, 97), clamp(p[1], 3, 97)];
        draw();
      },
      up: function (e, dx, dy, moved, cancelled) {
        var i = dragI; dragI = -1;
        if (i < 0) return;
        pins[i].classList.remove('is-drag');
        if (cancelled) { pos[i] = from; draw(); return; }
        if (!moved) { sel = sel === i ? -1 : i; ctx.sfx('click'); draw(); return; }
        sel = -1;
        settled(i);
      }
    });
    ctx.on(board, 'keydown', function (e) {
      var b = e.target.closest ? e.target.closest('.kpm-tpin') : null, k = arrowKey(e);
      if (!b || !k || ctx.locked) return;
      e.preventDefault();
      var i = +b.getAttribute('data-i'), step = e.shiftKey ? 10 : 3;
      pos[i] = [pos[i][0] + (k === 'left' ? -step : k === 'right' ? step : 0), pos[i][1] + (k === 'up' ? -step : k === 'down' ? step : 0)];
      settled(i);
    });
    ctx.btn('Start again', function () { pos = start.map(function (p) { return p.slice(); }); sel = -1; lastKnots = null; ctx.sfx('click'); say(draw()); }, '', ctx.footL);
    lastKnots = draw();
    say(lastKnots);
    return {
      reset: function () { pos = start.map(function (p) { return p.slice(); }); sel = -1; lastKnots = draw(); say(lastKnots); },
      reveal: function () { pos = (spec.pins || []).map(function (p) { return [p[0], p[1]]; }); sel = -1; draw(); ctx.status(''); },
      _moveTo: function (i, x, y) { pos[i] = [x, y]; settled(i); return tangleCrossings(pos, strings).length; }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 17. scales: a thing in one pan; drag weights into the other until the */
  /*     beam rides level. spec.load in ounces, spec.weights in ounces.    */
  /*     unit: '' for plain numbers, or another word ('g'); names: what    */
  /*     each weight stands for, in the order of spec.weights.             */
  /* ------------------------------------------------------------------ */
  var SCALE_WEIGHTS = [32, 16, 8, 4, 2, 1, 0.5, 0.25];
  function cap1(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
  function ozLabel(oz) {
    if (oz >= 16 && oz % 16 === 0) return (oz / 16) + ' lb';
    var f = { 0.25: '¼', 0.5: '½', 0.75: '¾' }, w = Math.floor(oz), r = oz - w;
    return (w ? String(w) : '') + (r ? f[r] || ('.' + String(r).split('.')[1]) : '') + ' oz';
  }
  function ozWords(oz) {
    var lb = Math.floor(oz / 16), r = oz - lb * 16, parts = [];
    if (lb) parts.push(lb + (lb === 1 ? ' pound' : ' pounds'));
    if (r) { var f = { 0.25: '¼', 0.5: '½', 0.75: '¾' }, w = Math.floor(r), q = r - w; parts.push((w ? String(w) : '') + (q ? f[q] || '' : '') + (r === 1 ? ' ounce' : ' ounces')); }
    return parts.join(' ') || 'nothing';
  }
  // The beam: how far it leans (degrees, + = the load side down), and whether it rides level.
  function scaleLean(load, onPan, weights) {
    var least = Math.min.apply(null, weights && weights.length ? weights : SCALE_WEIGHTS), d = load - onPan;
    if (Math.abs(d) <= least / 2 + 1e-9) return { level: true, deg: 0 };
    var span = Math.max(load, onPan, 1);
    return { level: false, deg: clamp(d / span * 14, -14, 14) + (d > 0 ? 2 : -2) };
  }
  // the weights that make up a load (the biggest first), for the partner's solved view
  function scaleMake(load, weights) {
    var ids = weights.map(function (w, i) { return i; }).sort(function (a, b) { return weights[b] - weights[a] || a - b; }), half = weights[ids[ids.length - 1]] / 2, best = null;
    // the biggest that fits, and the next: and where that comes out wrong, the first lot that does ride level
    var greedy = [], left = load;
    ids.forEach(function (i) { if (weights[i] <= left + half + 1e-9) { greedy.push(i); left -= weights[i]; } });
    if (Math.abs(left) <= half + 1e-9 || ids.length > 12) return greedy;
    (function go(k, on, rest) {
      if (best) return;
      if (Math.abs(rest) <= half + 1e-9 && on.length) { best = on; return; }
      if (k >= ids.length || rest < -half) return;
      go(k + 1, on.concat(ids[k]), rest - weights[ids[k]]); go(k + 1, on, rest);
    })(0, [], load);
    return best || greedy;
  }
  B.scales = function (ctx, spec) {
    var box = (spec.weights || SCALE_WEIGHTS).map(function (w, i) { return [w, (spec.names || [])[i] || '']; }).sort(function (a, b) { return b[0] - a[0]; });
    var weights = box.map(function (x) { return x[0]; }), named = !!spec.names;
    var load = +spec.load || 0, on = []; // indexes of the weights in the pan
    var plain = spec.unit != null, unit = plain && spec.unit !== '' ? ' ' + spec.unit : '';
    var label = function (w) { return plain ? w + unit : ozLabel(w); }, words = function (w) { return plain ? w + unit : ozWords(w); };
    var wrap = ctx.body.appendChild(h('div', 'kpm-scale' + (named ? ' is-named' : '')));
    var STR = '<svg class="kpm-sstr" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M50 1L5 40M50 1L95 40"/></svg>';
    wrap.innerHTML =
      '<div class="kpm-sbeam-wrap"><div class="kpm-smark" aria-hidden="true"></div><div class="kpm-spost" aria-hidden="true"></div>' +
        '<div class="kpm-sbeam">' +
          '<div class="kpm-span kpm-span-l">' + STR + '<div class="kpm-sdish"><div class="kpm-sload">' + (spec.loadArt || '') + '<span class="kpm-sload-name">' + esc(spec.loadName || '') + '</span></div></div></div>' +
          '<div class="kpm-span kpm-span-r">' + STR + '<div class="kpm-sdish kpm-sdish-w" role="list" aria-label="The pan for the weights"></div></div>' +
        '</div></div>' +
      '<div class="kpm-stray" role="list" aria-label="The box of weights"></div>';
    var beam = wrap.querySelector('.kpm-sbeam'), panR = wrap.querySelector('.kpm-sdish-w'), tray = wrap.querySelector('.kpm-stray');
    var els = weights.map(function (w, i) {
      var b = h('button', 'kpm-sw');
      b.type = 'button'; b.setAttribute('data-i', i); b.setAttribute('role', 'listitem');
      var size = 22 + Math.round(Math.log(w / weights[weights.length - 1] + 1) / Math.LN2 * 3.2);
      b.style.setProperty('--sw', size + 'px');
      b.innerHTML = '<span class="kpm-sw-knob"></span><span class="kpm-sw-body">' + esc(label(w)) + '</span>' + (box[i][1] ? '<span class="kpm-sw-name">' + esc(box[i][1]) + '</span>' : '');
      b.setAttribute('aria-label', label(w) + ' weight' + (box[i][1] ? ', ' + box[i][1] : ''));
      return b;
    });
    var total = function () { return on.reduce(function (s, i) { return s + weights[i]; }, 0); };
    function render() {
      els.forEach(function (b, i) { var inPan = on.indexOf(i) >= 0, home = inPan ? panR : tray; if (b.parentNode !== home) home.appendChild(b); b.setAttribute('aria-pressed', inPan ? 'true' : 'false'); });
      // the tray keeps its order, biggest first
      els.forEach(function (b, i) { if (on.indexOf(i) < 0) tray.appendChild(b); });
      var ln = scaleLean(load, total(), weights);
      beam.style.setProperty('--tilt', (-ln.deg).toFixed(2) + 'deg');
      wrap.classList.toggle('is-level', ln.level);
      return ln;
    }
    function moved() {
      var ln = render();
      ctx.sfx(on.length ? 'weight' : 'click'); ctx.haptic(5);
      if (ln.level && on.length) {
        ctx.locked = true;
        ctx.status('Level: ' + words(total()) + '.', 'pos');
        ctx.later(function () { ctx.locked = false; ctx.win({ oz: total() }, spec.winSfx || 'balance'); }, 650);
      } else ctx.status(on.length ? (total() < load ? cap1(spec.loadThe || 'the load') + ' is heavier.' : 'The weights are heavier.') : '');
    }
    function toggle(i) {
      if (ctx.locked) return;
      var k = on.indexOf(i);
      if (k >= 0) on.splice(k, 1); else on.push(i);
      moved();
    }
    // a weight dragged onto the pan goes in it; dragged off the pan, back in the box; tapped, the other way
    var dragEl = null;
    dragger(ctx, wrap, {
      down: function (e) {
        var b = e.target.closest ? e.target.closest('.kpm-sw') : null;
        if (!b) return false;
        dragEl = b;
      },
      move: function (e, dx, dy, mv) {
        if (!dragEl || !mv) return;
        dragEl.classList.add('is-drag');
        dragEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        var r = panR.getBoundingClientRect();
        panR.classList.toggle('is-over', e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 50 && e.clientY < r.bottom + 30);
      },
      up: function (e, dx, dy, mv, cancelled) {
        var b = dragEl; dragEl = null;
        if (!b) return;
        b.classList.remove('is-drag'); b.style.transform = '';
        var over = panR.classList.contains('is-over'); panR.classList.remove('is-over');
        if (cancelled) return;
        var i = +b.getAttribute('data-i'), inPan = on.indexOf(i) >= 0;
        if (!mv) { toggle(i); return; }
        if (over && !inPan) toggle(i);
        else if (!over && inPan) toggle(i);
      }
    });
    ctx.on(wrap, 'keydown', function (e) {
      var b = e.target.closest ? e.target.closest('.kpm-sw') : null;
      if (!b || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault(); toggle(+b.getAttribute('data-i'));
    });
    ctx.btn('Empty the pan', function () { on = []; render(); ctx.status(''); ctx.sfx('click'); }, '', ctx.footL);
    render();
    ctx.status(spec.startText || 'Drag weights into the empty pan until the beam rides level.');
    return {
      reset: function () { on = []; render(); ctx.status(''); },
      reveal: function () { on = scaleMake(load, weights); render(); },
      _set: function (list) { on = []; list.forEach(function (w) { for (var i = 0; i < weights.length; i++) if (weights[i] === w && on.indexOf(i) < 0) { on.push(i); return; } }); moved(); return scaleLean(load, total(), weights); }
    };
  };

  /* ------------------------------------------------------------------ */
  /* 18. crossword                                                        */
  /* ------------------------------------------------------------------ */
  // spec.rows: the answers, one string a row, '#' for a black square.
  // spec.given: the same shape, with the letters already written in ('.' for an empty square).
  // spec.clues: { '1a': 'What the band plays', '1d': … }; the length is added, as (5).
  // spec.hand: how the given letters were written: 'pencil', 'capitals' or 'ink'.
  function xwNorm(rows) { return (rows || []).map(function (r) { return String(r).toUpperCase(); }); }
  function xwOpen(rows, r, c) { return r >= 0 && r < rows.length && c >= 0 && c < rows[r].length && rows[r].charAt(c) !== '#'; }
  // The entries, numbered the usual way: along each row in turn, a number for every square that starts one.
  function xwSlots(rows) {
    rows = xwNorm(rows);
    var out = [], n = 0;
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        if (!xwOpen(rows, r, c)) continue;
        var a = !xwOpen(rows, r, c - 1) && xwOpen(rows, r, c + 1), d = !xwOpen(rows, r - 1, c) && xwOpen(rows, r + 1, c);
        if (!a && !d) continue;
        n++;
        if (a) out.push(xwSlot(rows, n, 'a', r, c));
        if (d) out.push(xwSlot(rows, n, 'd', r, c));
      }
    }
    return out;
  }
  function xwSlot(rows, n, d, r, c) {
    var cells = [], dr = d === 'd' ? 1 : 0, dc = d === 'a' ? 1 : 0, rr = r, cc = c;
    while (xwOpen(rows, rr, cc)) { cells.push([rr, cc]); rr += dr; cc += dc; }
    return { n: n, d: d, key: n + d, r: r, c: c, len: cells.length, cells: cells, answer: cells.map(function (x) { return rows[x[0]].charAt(x[1]); }).join('') };
  }
  // The letters already written in: the rows' shape, ' ' for an empty square.
  function xwGiven(spec) {
    var rows = xwNorm(spec && spec.rows), g = spec && spec.given ? xwNorm(spec.given) : null;
    return rows.map(function (row, r) {
      return row.split('').map(function (ch, c) {
        if (ch === '#') return '#';
        var x = g && g[r] ? g[r].charAt(c) : '';
        return /[A-Z]/.test(x) ? x : ' ';
      }).join('');
    });
  }
  // What is written in (one string a row, ' ' for an empty square) against the answers.
  function xwCheck(rows, fill) {
    rows = xwNorm(rows);
    var wrong = [], empty = 0;
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        var want = rows[r].charAt(c);
        if (want === '#') continue;
        var got = String((fill && fill[r]) || '').charAt(c).toUpperCase();
        if (!/[A-Z]/.test(got)) empty++;
        else if (got !== want) wrong.push([r, c]);
      }
    }
    return { empty: empty, wrong: wrong, done: !empty && !wrong.length };
  }
  function xwClue(text, len) {
    text = String(text || '').trim();
    return /\(\d[\d,\- ]*\)$/.test(text) ? text : text + (text ? ' ' : '') + '(' + len + ')';
  }
  // what has been written in, while the page is open (closing the puzzle doesn't rub it out)
  var xwBook = {};
  var XW_KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM<'];

  B.crossword = function (ctx, spec) {
    ctx.noCool = true;
    var rows = xwNorm(spec.rows), R = rows.length, C = R ? rows[0].length : 0;
    var slots = xwSlots(rows), given = xwGiven(spec), clues = spec.clues || {};
    var book = 'xw:' + hashStr(JSON.stringify(rows));
    var at = {}, num = {};
    slots.forEach(function (s) {
      num[s.r + ',' + s.c] = s.n;
      s.cells.forEach(function (x) { var k = x[0] + ',' + x[1]; (at[k] = at[k] || {})[s.d] = s; });
    });
    function isGiven(r, c) { return given[r].charAt(c) !== ' ' && given[r].charAt(c) !== '#'; }
    function blank() { return given.map(function (row) { return row.split(''); }); }
    var L = blank(), wrong = {};
    var saved = xwBook[book];
    if (saved) saved.forEach(function (row, r) { for (var c = 0; c < C && r < R; c++) if (!isGiven(r, c) && rows[r].charAt(c) !== '#' && /[A-Z]/.test(row.charAt(c))) L[r][c] = row.charAt(c); });
    var cur = { r: 0, c: 0, d: 'a' };

    var wrap = ctx.body.appendChild(h('div', 'kpm-xw' + (spec.hand ? ' kpm-xw-' + spec.hand : '')));
    var grid = wrap.appendChild(h('div', 'kpm-xw-grid'));
    grid.style.setProperty('--xw-n', String(C));
    grid.style.gridTemplateColumns = 'repeat(' + C + ', 1fr)';
    grid.tabIndex = 0;
    grid.setAttribute('aria-label', 'Crossword: type to fill in the squares');
    var els = [];
    for (var r = 0; r < R; r++) {
      els[r] = [];
      for (var c = 0; c < C; c++) {
        var e = grid.appendChild(h('div', 'kpm-xw-c' + (rows[r].charAt(c) === '#' ? ' is-block' : isGiven(r, c) ? ' is-given' : '')));
        e.setAttribute('data-r', r); e.setAttribute('data-c', c);
        if (num[r + ',' + c]) e.appendChild(h('span', 'kpm-xw-n', String(num[r + ',' + c])));
        if (rows[r].charAt(c) !== '#') e.appendChild(h('span', 'kpm-xw-l'));
        els[r][c] = e;
      }
    }
    var pad = wrap.appendChild(h('div', 'kpm-xw-pad')), bar = pad.appendChild(h('div', 'kpm-xw-bar'));   // the clue and the letters
    var prev = ctx.btn(ICONS.left, function () { step(-1); }, 'kpm-btn-ic kpm-xw-nav', bar);
    prev.setAttribute('aria-label', 'Previous clue');
    var q = bar.appendChild(h('div', 'kpm-xw-q'));
    q.setAttribute('aria-live', 'polite');
    var next = ctx.btn(ICONS.right, function () { step(1); }, 'kpm-btn-ic kpm-xw-nav', bar);
    next.setAttribute('aria-label', 'Next clue');
    var keys = pad.appendChild(h('div', 'kpm-xw-keys'));
    XW_KEYS.forEach(function (line) {
      var row = keys.appendChild(h('div', 'kpm-xw-krow'));
      line.split('').forEach(function (k) {
        var b = ctx.btn(k === '<' ? ICONS.back : k, function () { if (k === '<') back(); else put(k); }, 'kpm-xw-k' + (k === '<' ? ' is-back' : ''), row);
        if (k === '<') b.setAttribute('aria-label', 'Rub out');
      });
    });
    // the clue lists go below Check, so it stays near the grid
    var lists = ctx.root.appendChild(h('div', 'kpm-xw-lists'));
    var items = {};
    [['a', 'Across'], ['d', 'Down']].forEach(function (p) {
      var col = lists.appendChild(h('div', 'kpm-xw-col'));
      col.appendChild(microLabel(p[1]));
      var ol = col.appendChild(h('ol', 'kpm-xw-ol'));
      slots.filter(function (s) { return s.d === p[0]; }).forEach(function (s) {
        var li = ol.appendChild(h('li', 'kpm-xw-li'));
        li.setAttribute('data-k', s.key);
        li.innerHTML = '<b>' + s.n + '</b><span>' + esc(xwClue(clues[s.key], s.len)) + '</span>';
        items[s.key] = li;
      });
    });

    function slotAt(r, c, d) { var x = at[r + ',' + c]; return x ? x[d] || null : null; }
    function cur$() { return slotAt(cur.r, cur.c, cur.d) || slotAt(cur.r, cur.c, cur.d === 'a' ? 'd' : 'a'); }
    function full(s) { return s.cells.every(function (x) { return L[x[0]][x[1]] !== ' '; }); }
    function text() { return L.map(function (row) { return row.join(''); }); }
    function go(r, c, d) {
      cur.r = r; cur.c = c;
      if (d) cur.d = d;
      if (!slotAt(r, c, cur.d)) cur.d = cur.d === 'a' ? 'd' : 'a';
    }
    // a word: its first empty square, else its first square to write in
    function select(s) {
      var pick = s.cells.filter(function (x) { return !isGiven(x[0], x[1]) && L[x[0]][x[1]] === ' '; })[0] ||
        s.cells.filter(function (x) { return !isGiven(x[0], x[1]); })[0] || s.cells[0];
      go(pick[0], pick[1], s.d);
    }
    function order() { return slots.filter(function (s) { return s.d === 'a'; }).concat(slots.filter(function (s) { return s.d === 'd'; })); }
    function step(by) {
      var list = order(), s = cur$(), i = Math.max(0, list.indexOf(s));
      for (var k = 1; k <= list.length; k++) {
        var o = list[(i + by * k + list.length * 2) % list.length];
        if (!full(o) || k === list.length) { select(o); break; }
      }
      render(); seen();
    }
    // the square to write in, and its word, are to be seen
    function seen() { var s = cur$(); ctx.show(els[cur.r][cur.c], s ? s.cells.map(function (x) { return els[x[0]][x[1]]; }) : []); }
    function wipe(r, c) { delete wrong[r + ',' + c]; }
    function put(ch) {
      if (ctx.locked) return;
      var s = cur$();
      if (!s) return;
      if (!isGiven(cur.r, cur.c)) { L[cur.r][cur.c] = ch; wipe(cur.r, cur.c); ctx.sfx('tick'); }
      var i = -1;
      s.cells.forEach(function (x, k) { if (x[0] === cur.r && x[1] === cur.c) i = k; });
      var on = s.cells.slice(i + 1).filter(function (x) { return !isGiven(x[0], x[1]); })[0];
      if (on) go(on[0], on[1], s.d);
      else if (full(s)) {
        // the end of a word: on to the next one with room in it
        var list = order(), j = list.indexOf(s);
        for (var k = 1; k < list.length; k++) { var o = list[(j + k) % list.length]; if (!full(o)) { select(o); break; } }
      }
      changed();
    }
    function back() {
      if (ctx.locked) return;
      var s = cur$();
      if (!s) return;
      if (!isGiven(cur.r, cur.c) && L[cur.r][cur.c] !== ' ') { L[cur.r][cur.c] = ' '; wipe(cur.r, cur.c); changed(); return; }
      var i = -1;
      s.cells.forEach(function (x, k) { if (x[0] === cur.r && x[1] === cur.c) i = k; });
      var before = s.cells.slice(0, Math.max(0, i)).filter(function (x) { return !isGiven(x[0], x[1]); }).pop();
      if (before) { go(before[0], before[1], s.d); L[before[0]][before[1]] = ' '; wipe(before[0], before[1]); }
      changed();
    }
    function move(dr, dc) {
      var d = dc ? 'a' : 'd';
      if (cur.d !== d && slotAt(cur.r, cur.c, d)) { cur.d = d; render(); seen(); return; }
      var r = cur.r + dr, c = cur.c + dc;
      while (r >= 0 && r < R && c >= 0 && c < C && rows[r].charAt(c) === '#') { r += dr; c += dc; }
      if (r >= 0 && r < R && c >= 0 && c < C) go(r, c, d);
      render(); seen();
    }
    function changed() {
      xwBook[book] = text();
      var res = xwCheck(rows, xwBook[book]);
      render(); seen();
      if (res.done) { ctx.status(''); ctx.win(); return; }
      ctx.status(res.empty ? '' : 'Every square is filled, but something doesn’t fit. Check shows where.');
    }
    function render() {
      var s = cur$(), inWord = {};
      if (s) s.cells.forEach(function (x) { inWord[x[0] + ',' + x[1]] = 1; });
      for (var r = 0; r < R; r++) {
        for (var c = 0; c < C; c++) {
          if (rows[r].charAt(c) === '#') continue;
          var e = els[r][c], k = r + ',' + c;
          e.lastChild.textContent = L[r][c] === ' ' ? '' : L[r][c];
          e.classList.toggle('is-word', !!inWord[k]);
          e.classList.toggle('is-cur', r === cur.r && c === cur.c);
          e.classList.toggle('is-wrong', !!wrong[k]);
        }
      }
      Object.keys(items).forEach(function (key) {
        var o = slots.filter(function (x) { return x.key === key; })[0];
        items[key].classList.toggle('is-on', o === s);
        items[key].classList.toggle('is-done', full(o));
      });
      if (s) q.innerHTML = '<b>' + s.n + ' ' + (s.d === 'a' ? 'Across' : 'Down') + '</b> <span>' + esc(xwClue(clues[s.key], s.len)) + '</span>';
    }

    ctx.on(grid, 'click', function (ev) {
      if (ctx.locked) return;
      var t = ev.target && ev.target.closest ? ev.target.closest('.kpm-xw-c') : null;
      if (!t || t.classList.contains('is-block')) return;
      var r = +t.getAttribute('data-r'), c = +t.getAttribute('data-c');
      if (r === cur.r && c === cur.c && slotAt(r, c, cur.d === 'a' ? 'd' : 'a')) cur.d = cur.d === 'a' ? 'd' : 'a';
      else go(r, c, cur.d);
      try { grid.focus({ preventScroll: true }); } catch (x) { grid.focus(); }
      render(); seen();
    });
    ctx.dock(pad);
    ctx.on(lists, 'click', function (ev) {
      if (ctx.locked) return;
      var li = ev.target && ev.target.closest ? ev.target.closest('.kpm-xw-li') : null;
      var s = li && slots.filter(function (x) { return x.key === li.getAttribute('data-k'); })[0];
      if (!s) return;
      select(s);
      render(); seen();
    });
    ctx.on(ctx.root, 'keydown', function (ev) {
      if (ctx.locked || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var t = ev.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (tag === 'BUTTON' && (ev.key === 'Enter' || ev.key === ' ')) return;
      var k = ev.key;
      if (/^[a-zA-Z]$/.test(k)) { put(k.toUpperCase()); ev.preventDefault(); return; }
      if (k === 'Backspace' || k === 'Delete') { back(); ev.preventDefault(); return; }
      var a = arrowKey(ev);
      if (a) { move(a === 'up' ? -1 : a === 'down' ? 1 : 0, a === 'left' ? -1 : a === 'right' ? 1 : 0); ev.preventDefault(); return; }
      if (k === 'Tab' || k === 'Enter') { step(ev.shiftKey ? -1 : 1); ev.preventDefault(); return; }
      if (k === ' ') { var o = slotAt(cur.r, cur.c, cur.d === 'a' ? 'd' : 'a'); if (o) { cur.d = o.d; render(); } ev.preventDefault(); }
    });
    ctx.checkBtn('Check', function () {
      var res = xwCheck(rows, text());
      wrong = {};
      res.wrong.forEach(function (x) { wrong[x[0] + ',' + x[1]] = 1; });
      render();
      if (res.done) { ctx.win(); return; }
      if (res.wrong.length) { ctx.fail(res.wrong.length === 1 ? 'One square doesn’t fit.' : res.wrong.length + ' squares don’t fit.', grid); return; }
      ctx.status('Nothing wrong so far: ' + res.empty + (res.empty === 1 ? ' square' : ' squares') + ' to go.');
    });

    // start at the first word with room in it
    var first = order().filter(function (s) { return !full(s); })[0] || slots[0];
    if (first) select(first);
    render();
    // typing goes straight into the grid (a phone's keyboard doesn't come up for it: the letter keys are below)
    ctx.frame(function () { if (!ctx.locked && grid.isConnected) { try { grid.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } });
    return {
      reset: function () { L = blank(); wrong = {}; delete xwBook[book]; if (first) select(first); render(); ctx.status(''); },
      reveal: function () { L = rows.map(function (row) { return row.split(''); }); wrong = {}; render(); },
      _type: function (s) {
        String(s).split('').forEach(function (ch) { if (ch === '<') back(); else if (/[a-z]/i.test(ch)) put(ch.toUpperCase()); });
        return text();
      },
      _at: function (r, c, d) { go(r, c, d); render(); return cur$() && cur$().key; }
    };
  };

  /* ------------------------------------------------------------------ */
  /* open()                                                               */
  /* ------------------------------------------------------------------ */
  function open(el, spec, api) {
    if (!HAS_DOM) throw new Error('KeepersMini.open needs a DOM');
    spec = spec || {};
    var ctx = makeCtx(el, spec, api);
    el.appendChild(ctx.root);
    var inst = {};
    if (B[spec.kind]) {
      try { inst = B[spec.kind](ctx, spec) || {}; } catch (e) {
        if (typeof console !== 'undefined') console.error('[keepers-mini] could not build ' + spec.kind, e);
        ctx.body.textContent = 'This puzzle could not be set up.';
      }
    } else {
      ctx.body.appendChild(h('div', 'kpm-empty', 'Unknown puzzle.'));
    }
    // A wait left over from an earlier visit carries on where it was.
    ctx.coolResume();
    var dead = false;
    function stopAll() {
      ctx.timers.slice().forEach(function (t) { clearTimeout(t); });
      ctx.timers = [];
      if (typeof cancelAnimationFrame === 'function') ctx.rafs.forEach(function (r) { cancelAnimationFrame(r); });
      ctx.rafs = [];
    }
    var ctl = {
      destroy: function () {
        if (dead) return;
        dead = true;
        stopAll();
        if (inst.destroy) { try { inst.destroy(); } catch (e) { /* ignore */ } }
        ctx.offs.forEach(function (off) { try { off(); } catch (e) { /* ignore */ } });
        ctx.offs = [];
        if (ctx.root.parentNode) ctx.root.parentNode.removeChild(ctx.root);
      },
      // the partner solved it: show the solved state, no api.solved
      markSolved: function () {
        if (dead || ctx.solved) return;
        stopAll();
        ctx.coolClear(true);
        ctx.solved = true;
        ctx.locked = true;
        if (inst.reveal) { try { inst.reveal(); } catch (e) { /* ignore */ } }
        ctx.showSolved();
      },
      // start over (also clears a solved state, so the puzzle can be played again)
      reset: function () {
        if (dead) return;
        stopAll();
        ctx.solved = false;
        ctx.locked = false;
        ctx.hideSolved();
        ctx.status('');
        if (inst.reset) inst.reset();
        ctx.coolResume();
      }
    };
    // test hooks (not part of the public contract)
    if (inst._moveTo) ctl._moveTo = inst._moveTo;
    if (inst._turn) { ctl._turn = inst._turn; ctl._enter = inst._enter; }
    if (inst._set) ctl._set = inst._set;
    if (inst._type) { ctl._type = inst._type; ctl._at = inst._at; }
    if (inst._t) ctl._t = inst._t;
    return ctl;
  }

  var M = {
    kinds: KINDS.slice(),
    open: open,
    layouts: LAYOUTS,
    glyphKey: glyphKey,
    glyphText: glyphText,
    _pure: {
      rng: rng, hashStr: hashStr, shuffled: shuffled, letters: letters, seedFor: seedFor,
      keywordAlphabet: keywordAlphabet, cipherMap: cipherMap, cipherEncode: cipherEncode, cipherDecode: cipherDecode, caesarShift: caesarShift,
      sliderNorm: sliderNorm, sliderSolve: sliderSolve, sliderSolvePath: sliderSolvePath, sliderAtGoal: sliderAtGoal, sliderStart: sliderStart,
      tileMask: tileMask, rotatePowered: rotatePowered, rotateSolved: rotateSolved, rotateScramble: rotateScramble,
      toggleApply: toggleApply, toggleSolve: toggleSolve,
      clockParse: clockParse, clockFormat: clockFormat,
      safeNew: safeNew, safeTurn: safeTurn, safeEnter: safeEnter, safeMatch: safeMatch,
      coolWait: coolWait, coolKey: coolKey, coolFail: coolFail, coolStale: coolStale, COOL_FORGET: COOL_FORGET,
      seqEntryMatch: seqEntryMatch,
      gridLayout: gridLayout, gridKey: gridKey, gridCheck: gridCheck, gridSolution: gridSolution,
      orderScore: orderScore, orderShuffle: orderShuffle, orderDrop: orderDrop, matchScore: matchScore, anagramFits: anagramFits,
      glyphSvg: glyphSvg, MORSE: MORSE, NOTE_PITCHES: NOTE_PITCHES, notesForText: notesForText, staffStep: staffStep,
      GLYPH_SETS: GLYPH_SETS,
      segCross: segCross, tangleCrossings: tangleCrossings, tangleStart: tangleStart, tangleSettle: tangleSettle, STRING_COLORS: STRING_COLORS,
      ozLabel: ozLabel, ozWords: ozWords, scaleLean: scaleLean, scaleMake: scaleMake, SCALE_WEIGHTS: SCALE_WEIGHTS,
      xwSlots: xwSlots, xwGiven: xwGiven, xwCheck: xwCheck, xwClue: xwClue
    }
  };
  // More kinds from other files (keepers-games.js): Mini.add(name, build, pure), where build(ctx, spec)
  // is as every B.<kind> above, with the kit it needs. A file that loads first waits in __KeepersMiniMore.
  M.kit = {
    h: h, esc: esc, mod: mod, clamp: clamp, rng: rng, seedFor: seedFor, shuffled: shuffled, letters: letters, sameArr: sameArr,
    dragger: dragger, angleAt: angleAt, angDiff: angDiff, microLabel: microLabel, arrowKey: arrowKey, ICONS: ICONS
  };
  M.add = function (name, build, pure) {
    if (M.kinds.indexOf(name) < 0) M.kinds.push(name);
    B[name] = build;
    for (var k in pure || {}) M._pure[k] = pure[k];
  };
  if (typeof window !== 'undefined') {
    window.__KeepersMini = M;
    (window.__KeepersMiniMore || []).splice(0).forEach(function (fn) { fn(M); });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})();
