/* Picture Cross — fill cells by the numbers at the rows and columns until a picture appears.
 * Hand-made pictures (5×5, 10×10, 15×15) in an album, endless ones made from a number, and a
 * daily. Every puzzle can be solved by looking at one line at a time, which the solver proves
 * and which also gives the hints.
 * Rules, pictures and the maker need no page: node txt/widgets/nonogram/nonogram.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  const EMPTY = 0, FILL = 1, MARK = 2;                // a cell, as the player has it (for the solver: 0 not known yet)

  // =========================================================================
  // Lines
  // =========================================================================
  // The numbers of a line: lengths of its filled runs
  function runs(line, w, at, step) {
    const out = []; let n = 0;
    for (let i = 0; i < w; i++) { if (line[at + i * step] === FILL) n++; else if (n) { out.push(n); n = 0; } }
    if (n) out.push(n);
    return out;
  }
  // What the numbers force on a line of 0 (not known), 1 (filled), 2 (empty): every way the runs
  // can lie, at once (from the end: can the rest fit; from the start: which ways are reachable).
  // → the line with all that is certain, or null if nothing fits.
  function settle(cl, line) {
    const n = line.length, k = cl.length, K1 = k + 1;
    const gap = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) gap[i + 1] = gap[i] + (line[i] === MARK ? 1 : 0);
    const fits = (i, c) => i + c <= n && gap[i + c] === gap[i] && (i + c === n || line[i + c] !== FILL);
    const f = new Uint8Array((n + 1) * K1);           // f[i, j]: cells i… can hold runs j…
    for (let j = k; j >= 0; j--) for (let i = n; i >= 0; i--) {
      let v = 0;
      if (i === n) v = j === k ? 1 : 0;
      else {
        if (line[i] !== FILL && f[(i + 1) * K1 + j]) v = 1;
        else if (j < k && fits(i, cl[j]) && f[Math.min(n, i + cl[j] + 1) * K1 + j + 1]) v = 1;
      }
      f[i * K1 + j] = v;
    }
    if (!f[0]) return null;
    const g = new Uint8Array((n + 1) * K1), full = new Int32Array(n + 1), empty = new Uint8Array(n);
    g[0] = 1;
    for (let i = 0; i < n; i++) for (let j = 0; j <= k; j++) {
      if (!g[i * K1 + j]) continue;
      if (line[i] !== FILL && f[(i + 1) * K1 + j]) { empty[i] = 1; g[(i + 1) * K1 + j] = 1; }
      if (j < k && fits(i, cl[j])) {
        const c = cl[j], nx = Math.min(n, i + c + 1);
        if (f[nx * K1 + j + 1]) { full[i]++; full[i + c]--; if (i + c < n) empty[i + c] = 1; g[nx * K1 + j + 1] = 1; }
      }
    }
    const out = line.slice();
    for (let i = 0, s = 0; i < n; i++) {
      s += full[i];
      if (s > 0 && !empty[i]) out[i] = FILL; else if (!s && empty[i]) out[i] = MARK; else if (!s && !empty[i]) return null;
    }
    return out;
  }

  // A puzzle: { w, h, rows: [[…]], cols: [[…]] } from its cells (anything but 0 is filled)
  function clues(cells, w, h) {
    const b = Array.from(cells, v => (v ? FILL : EMPTY)), rows = [], cols = [];
    for (let y = 0; y < h; y++) rows.push(runs(b, w, y * w, 1));
    for (let x = 0; x < w; x++) cols.push(runs(b, h, x, w));
    return { w, h, rows, cols };
  }
  const lineOf = (g, p, t, i) => (t === 'r' ? Array.from({ length: p.w }, (x, k) => g[i * p.w + k]) : Array.from({ length: p.h }, (x, k) => g[k * p.w + i]));
  const cellOf = (p, t, i, k) => (t === 'r' ? i * p.w + k : k * p.w + i);

  // One line at a time until nothing more follows. → { g, done, bad }
  function solve(p, start) {
    const g = start ? Uint8Array.from(start) : new Uint8Array(p.w * p.h), todo = [];
    const on = { r: new Uint8Array(p.h).fill(1), c: new Uint8Array(p.w).fill(1) };
    for (let i = 0; i < p.h; i++) todo.push(['r', i]);
    for (let i = 0; i < p.w; i++) todo.push(['c', i]);
    while (todo.length) {
      const [t, i] = todo.shift(); on[t][i] = 0;
      const was = lineOf(g, p, t, i), now = settle(t === 'r' ? p.rows[i] : p.cols[i], was);
      if (!now) return { g, done: false, bad: true };
      for (let k = 0; k < was.length; k++) if (now[k] !== was[k]) {
        g[cellOf(p, t, i, k)] = now[k];
        const u = t === 'r' ? 'c' : 'r';
        if (!on[u][k]) { on[u][k] = 1; todo.push([u, k]); }
      }
    }
    return { g, done: g.every(v => v), bad: false };
  }
  // The next thing that follows from what is known (g: 0, 1, 2): the line with the most to say,
  // filled cells first. → { t: 'r' | 'c', i, cells: [[cell, 1 | 2] …] } or null
  function hint(p, g) {
    let best = null;
    [['r', p.h], ['c', p.w]].forEach(([t, n]) => {
      for (let i = 0; i < n; i++) {
        const was = lineOf(g, p, t, i), now = settle(t === 'r' ? p.rows[i] : p.cols[i], was);
        if (!now) continue;
        const cells = [];
        for (let k = 0; k < was.length; k++) if (now[k] !== was[k]) cells.push([cellOf(p, t, i, k), now[k]]);
        const fills = cells.filter(c => c[1] === FILL).length, score = fills * 4 + cells.length;
        if (cells.length && (!best || score > best.score)) best = { t, i, cells, score };
      }
    });
    if (best) best.cells.sort((a, b) => b[1] === FILL ? 1 : a[1] === FILL ? -1 : 0);
    return best;
  }
  // Which numbers of a line the player has certainly placed: runs closed off by marks or the
  // edge, counted from both ends; all of them once the runs are the numbers.
  function placed(cl, line) {
    const n = line.length, ok = cl.map(() => false), have = [];
    let r = 0;
    for (let i = 0; i <= n; i++) { if (i < n && line[i] === FILL) r++; else if (r) { have.push(r); r = 0; } }
    if (have.length === cl.length && have.every((v, i) => v === cl[i])) return { ok: cl.map(() => true), full: true };
    const scan = (dir) => {
      let i = dir > 0 ? 0 : n - 1, j = dir > 0 ? 0 : cl.length - 1;
      const stop = dir > 0 ? n : -1;
      while (i !== stop && j >= 0 && j < cl.length) {
        if (line[i] === MARK) { i += dir; continue; }
        if (line[i] !== FILL) return;
        let len = 0; while (i !== stop && line[i] === FILL) { len++; i += dir; }
        if (i !== stop && line[i] !== MARK) return;    // still open at its end
        if (len !== cl[j]) return;
        ok[j] = true; j += dir;
      }
    };
    scan(1); scan(-1);
    return { ok, full: false };
  }

  // =========================================================================
  // The album: name, colors (K.hues numbers; k: ink), rows of a = first color … '.' empty
  // =========================================================================
  const PICS = [
    'heart|Heart|1|.a.a./aaaaa/aaaaa/.aaa./..a..',
    'house|House|1,10|..b../.bbb./bbbbb/.aaa./.a.a.',
    'arrow|Arrow|3|..a../.aaa./a.a.a/..a../..a..',
    'smile|Smile|2|.aaa./a.a.a/aaaaa/a...a/.aaa.',
    'tree|Tree|4,10|..a../.aaa./aaaaa/..b../..b..',
    'shroom|Mushroom|1,2|.aaa./aaaaa/aaaaa/..b../.bbb.',
    'boat|Boat|11,3|..a../..aa./.aaa./bbbbb/.bbb.',
    'goldfish|Goldfish|7|.aa../aaa.a/aaaaa/aaa.a/.aa..',
    'star|Star|2|..a../aaaaa/.aaa./.a.a./a...a',
    'note|Note|5|..aa./..a.a/..a../aaa../aaa..',
    'alien|Alien|9|.aaa./a.a.a/aaaaa/aaaaa/a.a.a',
    'brolly|Umbrella|6,10|.aaa./aaaaa/..b../..b../.bb..',
    'tick|Check|4|....a/...aa/a.aa./aaaa./.aa..',
    'cat|Cat|7|a...a/aaaaa/a.a.a/aaaaa/.aaa.',
    'flower|Flower|6,2,4|.a.a./aabaa/.aaa./..c../.cc..',
    'moon|Moon|2|.aaa./aa.../aa.../aa.../.aaa.',
    'gem|Gem|8|.aaa./aaaaa/.aaa./..a../.....',
    'apple|Apple|1,4,10|.....c.bb./.....cbb../..aaa.aaa./.aaaaaaaaa/.aaaaaaaaa/.aaaaaaaaa/.aaaaaaaaa/..aaaaaaa./..aaaaaaa./...aa.aa..',
    'rocket|Rocket|11,8,7|....aa..../...aaaa.../...abba.../...abba.../...aaaa.../...aaaa.../..aaaaaa../.aaaaaaaa./.aa.cc.aa./....cc....',
    'umbrella|Rain|3,10|....aa..../..aaaaaa../.aaaaaaaa./aaaaaaaaaa/aaaaaaaaaa/aa.a.ba.aa/.....b..../.....b..../..b..b..../...bb.....',
    'fish|Fish|7,k|........../....aa..../...aaaa..a/..aaaaaaaa/.akaaaaaa./.aaaaaaaa./..aaaaaaaa/...aaaa..a/....aa..../..........',
    'key|Key|2|..aaa...../.aa.aa..../.a...a..../.aa.aa..../..aaa...../...a....../...aa...../...a....../...aaa..../...a......',
    'cup|Coffee|10,11|..a..a..../...a..a.../..a..a..../........../.aaaaaaa../.aaaaaaaaa/.aaaaaaa.a/.aaaaaaaaa/..aaaaa.../bbbbbbbbb.',
    'pine|Pine|4,10|....aa..../...aaaa.../..aaaaaa../...aaaa.../..aaaaaa../.aaaaaaaa./..aaaaaa../.aaaaaaaa./aaaaaaaaaa/....bb....',
    'duck|Duck|2,7,3|...aaa..../..aaaaa.../..aakaabb./..aaaaabb./...aaa..../.aaaaaaa../aaaaaaaaa./aaaaaaaaa./.aaaaaaa../cccccccccc',
    'bulb|Light bulb|2,11|...aaaa.../..aaaaaa../.aaaaaaaa./.aaaaaaaa./.aaaaaaaa./..aaaaaa../...aaaa.../...bbbb.../...bbbb.../....bb....',
    'anchor|Anchor|3|....aa..../...a..a.../....aa..../..aaaaaa../....aa..../....aa..../aa..aa..aa/.a..aa..a./.aaaaaaaa./...aaaa...',
    'cherry|Cherries|1,4|.......bb./.....bbb../.....b.b../....b...b./...b....b./.aaa...aaa/aaaaa.aaaa/aaaaa.aaaa/aaaaa.aaaa/.aaa...aa.',
    'icecream|Ice cream|6,10|...aaaa.../..aaaaaa../.aaaaaaaa./.aaaaaaaa./.bbbbbbbb./..bbbbbb../..bbbbbb../...bbbb.../...bbbb.../....bb....',
    'car|Car|1,k|........../...aaaa.../..aa.a.a../.aaaaaaaaa/aaaaaaaaaa/aaaaaaaaaa/.bb....bb./.bb....bb./........../..........',
    'turtle|Turtle|4,9|........../...aaaa.../..aaaaaa../aaaaaaaabb/.aaaaaaabb/aaaaaaaaa./.b.b..b.b./.b.b..b.b./........../..........',
    'butterfly|Butterfly|5,k|aaa....aaa/aaaa..aaaa/aaaabbaaaa/.aaabbaaa./..aabbaa../..aabbaa../.aaabbaaa./aaaabbaaaa/aaa.bb.aaa/.a......a.',
    'crown|Crown|2,1|........../a...a...a./aa.aaa.aa./aaaaaaaaa./aabaabaaa./aaaaaaaaa./aaaaaaaaa./aaaaaaaaa./........../..........',
    'leaf|Leaf|4,10|......aaaa/....aaaaaa/...aaaaaaa/..aaaaaaaa/..aaaaaaa./.aaaaaab../.aaaaab.../.aaaab..../..ab....../.b........',
    'bird|Bird|3,2|........../...aaa..../..aaaaa.../..akaaa.../bbaaaaa.../...aaaaaa./..aaaaaaaa/...aaaaaa./....b.b.../...bb.bb..',
    'penguin|Penguin|k,2|...aaaa.../..aaaaaa../..akaaka../..aabbaa../.aaabbaaa./.aa....aa./.aa....aa./.aa....aa./..a....a../..bb..bb..',
    'ghost10|Boo|11,k|...aaaa.../..aaaaaa../.aaaaaaaa./.aabaabaa./.aabaabaa./.aaaaaaaa./.aaabbaaa./.aaaaaaaa./.aaaaaaaa./.a.aa.aa.a',
    'snail|Snail|6,2|........../...aaaa.../..aa..aa../..a.aa.a.b/..a.a.aa.b/..aa..a.bb/...aaaabb./bbbbbbbbb./bbbbbbbb../..........',
    'sail|Sailboat|11,1,3|....a...../....aa..../....aaa.../...baaaa../..bbaaaaa./.bbbaaaaaa/....a...../cccccccccc/.cccccccc./..cccccc..',
    'lighthouse|Lighthouse|1,2,11,3|.......bbb...../......bbbbb..../.......kkk...../......aaaaa..../.......aaa...../.......ccc...../.......ccc...../.......aaa...../......aaaaa..../......ccccc..../......ccccc..../.....aaaaaaa.../.....aaaaaaa.../ddd.ccccccccc.d/ddddddddddddddd',
    'teapot|Teapot|8,k|.......a......./......aaa....../....aaaaaaa..../...aaaaaaaaa.../.a.aaaaaaaaa.aa/aa.aaaaaaaaaa.a/aaaaaaaaaaaaa.a/.aaaaaaaaaaaa.a/..aaaaaaaaaaaa./...aaaaaaaaaa../...aaaaaaaaa.../....aaaaaaa..../...bbbbbbbbb.../.............../...............',
    'owl|Owl|10,2,k|.aa.........aa./.aaa.......aaa./.aaaaaaaaaaaaa./aabbbbaaabbbbaa/abb..bbabb..bba/abb.cbbabb.cbba/abb..bbabb..bba/aabbbbaaabbbbaa/aaaaaaa.aaaaaaa/aaaaaaa.aaaaaaa/aaaaaaaaaaaaaaa/.aaaaaaaaaaaaa./..aaaaaaaaaaa../...bbb...bbb.../...............',
    'whale|Whale|3,8|.............../.b.b.........../..b............/.aaaaa.......a./aaaaaaaa....aa./aaaaaaaaaa.aaa./akaaaaaaaaaaa../aaaaaaaaaaaaa../aaaaaaaaaaaa.../bbbbbbbbbbb..../.bbbbbbbbb...../.............../.bbbb..bbbbb..b/bbbbbbbbbbbbbbb/...............',
    'cactus|Cactus|4,7,10|......aaa....../.....aaaaa...../.....aaaaa...../..a..aaaaa...../.aaa.aaaaa..a../.aaa.aaaaa.aaa./.aaa.aaaaa.aaa./.aaaaaaaaa.aaa./..aaaaaaaaaaaa./.....aaaaaaaa../.....aaaaa...../.....aaaaa...../...ccccccccc.../....ccccccc..../....ccccccc....',
    'snowman|Snowman|11,k,7|....bbbbbbb..../.....bbbbb...../.....bbbbb...../....bbbbbbb..../....aaaaaaa..../...aakaakaa..../...aaaacaaaa.../....aaaaaaa..../..aaaaaaaaaaa../.aaaaaakaaaaaa./.aaaaaaaaaaaaa./.aaaaaakaaaaaa./.aaaaaaaaaaaaa./..aaaaaaaaaaa../....aaaaaaa....',
    'castle|Castle|11,1,10|..b.........b../..bb.......bb../..b.........b../.aaa.......aaa./.aaa.a.a.a.aaa./.aaaaaaaaaaaaa./.aaaaaaaaaaaaa./.aa.aaaaaaa.aa./.aa.aaaaaaa.aa./.aaaaaaaaaaaaa./.aaaaa...aaaaa./.aaaa.....aaaa./.aaaa.....aaaa./.aaaa.....aaaa./ccccccccccccccc',
    'fox|Fox|7,k|.............../aa...........aa/aaa.........aaa/aaaa.......aaaa/aaaaaaaaaaaaaaa/aaaaaaaaaaaaaaa/aaakaaaaaaakaaa/aaaaaaaaaaaaaaa/.aaaaaaaaaaaaa./..aaaaaaaaaaa../...aaaaaaaaa.../....aaaaaaa..../.....aaaaa...../......aka....../.......a.......',
    'balloon|Balloon|1,2,10|.....aaaaa...../...aaaaaaaaa.../..aaabbbbbaaa../.aaabbbbbbbaaa./.aaaabbbbbaaaa./.aaaabbbbbaaaa./..aaaabbbaaaa../...aaaabaaaa.../....aaaaaaa..../.....a...a...../......a.a....../......ccc....../......ccc....../.............../...............',
    'strawberry|Strawberry|1,4|......b.b....../....bbbbbbb..../...bbbbbbbbb.../..aaaabbbaaaa../.aaaaaaaaaaaaa./.aa.aaaa.aaaaa./.aaaaaaaaaa.aa./.aaaa.aaaaaaaa./..aaaaaaa.aaa../..aa.aaaaaaaa../...aaaaa.aaa.../....aaaaaaa..../.....aaaaa...../......aaa....../.......a.......',
    'rabbit|Rabbit|11,6,k|...aa....aa..../...ab....ba..../...ab....ba..../...ab....ba..../...aaa..aaa..../....aaaaaa...../...aaaaaaaa..../..aaaakaakaa.../..aaaaaaaaaa.../..aaaaabaaaa.../...aaaaaaaa..../....aaaaaa...../..aaaaaaaaaa.../.aaaaaaaaaaaa../.aaaaaaaaaaaa..',
    'tulip|Tulip|1,4|.............../....a..a..a..../....aa.a.aa..../....aaaaaaa..../....aaaaaaa..../....aaaaaaa..../.....aaaaa...../....b..b..b..../..bb...b......./..bbb..b...bb../...bbb.b..bbb../....bbbb.bbb.../.....bbbbbb..../.......b......./.......b.......',
    'camera|Camera|k,8,11|.............../....aaaa......./...aaaaaa...cc./.aaaaaaaaaaaaaa/.aaaaabbbaaaaaa/.aaaabbbbbaaaaa/.aaabbaaabbaaaa/.aaabbacabbaaaa/.aaabbaaabbaaaa/.aaaabbbbbaaaaa/.aaaaabbbaaaaaa/.aaaaaaaaaaaaaa/.............../.............../...............',
    'guitar|Guitar|7,10,k|............bb./...........bbb./..........bb.../.........cb..../........cb...../...aaa.cb....../..aaaacbaa...../..aaacbaaa...../...aakkaa....../..aaakkaaa...../.aaaaaaaaaa..../.aaaacaaaaa..../.aaaaaaaaaa..../..aaaaaaaa...../...aaaaaa......',
    'mushhouse|Toadstool house|1,11,10|.....aaaaa...../...aaaaaaaaa.../..aabaaaaabaa../.aabbbaaabbbaa./.aaabaaaaabaaa./aaaaaaaaaaaaaaa/aaaaaaaaaaaaaaa/...bbbbbbbbb.../...bbcbbbbbb.../...bcccbbbbb.../...bcccbbkbb.../...bcccbbbbb.../...bcccbbbbb.../...bcccbbbbb.../.ccccccccccccc.',
    'robot|Robot|11,8,1|.......c......./.......a......./....aaaaaaa..../....abbabba..../....abbabba..../....aaaaaaa..../....aacccaa..../.....aaaaa...../..aaaaaaaaaaa../.aaaaabbbaaaaa./.a.aaabbbaaa.a./.a.aaaaaaaaa.a./.c.aaaaaaaaa.c./...aaa...aaa.../..aaaa...aaaa..',
    'sun|Sun|2|....aa..../....aa..../..aaaaaa../.aaaaaaaa./aaaaaaaaaa/aaaaaaaaaa/.aaaaaaaa./..aaaaaa../....aa..../....aa....',
    'cloud|Rain cloud|11,3|........../...aaa..../..aaaaa.a./.aaaaaaaaa/aaaaaaaaaa/aaaaaaaaaa/.aaaaaaaa./........../b..b..b..b/b..b..b..b',
    'melon|Watermelon|4,1|........../........../aaaaaaaaaa/abbkbbkbba/.abbbkbba./..abbbba../...abba.../....aa..../........../..........',
    'hat|Top hat|k,1|........../...aaaa.../...aaaa.../...aaaa.../...aaaa.../...bbbb.../...aaaa.../.aaaaaaaa./aaaaaaaaaa/..........',
    'pear|Pear|9,10,4|.....b..../....bc..../....aa..../...aaaa.../...aaaa.../..aaaaaa../.aaaaaaaa./.aaaaaaaa./.aaaaaaaa./..aaaaaa..',
    'kitty|Kitty|7,6|.............../.aa.........aa./.aaa.......aaa./.aaaaaaaaaaaaa./.aaaaaaaaaaaaa./aaakkaaaaakkaaa/aaakkaaaaakkaaa/aaaaaaaaaaaaaaa/aaaaaabbbaaaaaa/kkaaaaabaaaaakk/aakkaaaaaaakkaa/.aaaaakkkaaaaa./..aaaaaaaaaaa../....aaaaaaa..../...............',
    'appletree|Apple tree|4,10,1,9|.....aaaaa...../...aaaaaaaaa.../..aaaacaaaaaa../.aaaaaaaaacaaa./.aacaaaaaaaaaa./aaaaaaaacaaaaaa/aaaaaaaaaaaaaca/.aacaaaaaaaaaa./..aaaaaaacaaa../...aaaaaaaaa.../......bbb....../......bbb....../......bbb....../.....bbbbb...../ddddddddddddddd'
  ];
  const ALBUM = PICS.map(s => {
    const [id, name, pal, rows] = s.split('|'), lines = rows.split('/'), w = lines[0].length, h = lines.length;
    const cells = new Uint8Array(w * h);
    lines.forEach((l, y) => { for (let x = 0; x < w; x++) cells[y * w + x] = l[x] === '.' ? 0 : l.charCodeAt(x) - 96; });
    return { id, name, pal: pal.split(','), w, h, cells };
  });
  const SIZES = [5, 10, 15];
  const bySize = s => ALBUM.filter(p => p.w === s);

  // =========================================================================
  // Endless and daily puzzles: shapes that look like something (see shape), kept only when one line
  // at a time solves them. A generator: it gives way after each try.
  // =========================================================================
  const PAIRS = [[0, 3], [7, 1], [9, 4], [6, 5], [2, 7], [8, 3], [4, 0], [1, 5], [3, 5], [10, 7]];
  function* maker(size, seed) {
    for (let t = 0; t < 400; t++) {
      const r = K.rng(seed + ':' + t), n = size, cells = shape(r, n);
      yield;
      let s = solve(clues(cells, n, n));
      for (let fix = 0; !s.done && fix < 14; fix++) {               // a few cells changed where the logic gets stuck
        const open = []; s.g.forEach((v, i) => { if (!v) open.push(i); });
        const i = r.pick(open), x = i % n, y = (i / n) | 0, m = y * n + (n - 1 - x), v = cells[i] ? 0 : 1;
        cells[i] = v; if (r.sym) cells[m] = v;
        s = solve(clues(cells, n, n));
        yield;
      }
      const fill = cells.reduce((a, v) => a + v, 0) / (n * n);
      let bare = 0;                                                  // rows and columns with nothing in them waste the board
      for (let k = 0; k < n; k++) { let r0 = 1, c0 = 1; for (let j = 0; j < n; j++) { if (cells[k * n + j]) r0 = 0; if (cells[j * n + k]) c0 = 0; } bare += r0 + c0; }
      if (!s.done || fill < 0.36 || fill > 0.7 || bare > n / 5) continue;
      const pair = PAIRS[r.int(PAIRS.length)], out = new Uint8Array(n * n);
      // the edge of the shape in the second color
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x; if (!cells[i]) continue;
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < n && b < n && !cells[b * n + a]; });
        out[i] = edge ? 2 : 1;
      }
      return { w: n, h: n, cells: out, pal: pair.map(String), tries: t + 1 };
    }
    throw new Error('no puzzle for ' + seed);
  }
  // noise that thins out from the middle, mirrored mostly, smoothed twice: little creatures, masks, robots
  function shape(r, n) {
    const c = new Uint8Array(n * n), sym = r() < 0.8, cx = (n - 1) / 2, cy = (n - 1) / 2 + (r() - 0.5) * n * 0.2, sx = 0.5 + r() * 0.5, sy = 0.5 + r() * 0.5;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot((x - cx) / (n / 2) / sx, (y - cy) / (n / 2) / sy); c[y * n + x] = r() < 1.25 - 0.58 * d ? 1 : 0; }
    const mirror = () => { if (sym) for (let y = 0; y < n; y++) for (let x = 0; x < n / 2; x++) c[y * n + n - 1 - x] = c[y * n + x]; };
    mirror();
    for (let k = 0; k < 2; k++) {
      const s = c.slice();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let m = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if ((dx || dy) && a >= 0 && b >= 0 && a < n && b < n) m += s[b * n + a]; }
        c[y * n + x] = m >= 5 ? 1 : m <= 2 ? 0 : s[y * n + x];
      }
    }
    // eyes: a cell or two deep inside left empty
    const deep = [];
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < (sym ? n / 2 : n - 1); x++) { let all = 1; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) all &= c[(y + dy) * n + x + dx]; if (all) deep.push(y * n + x); }
    for (let k = r.int(3); k > 0 && deep.length; k--) { const i = deep.splice(r.int(deep.length), 1)[0]; c[i] = 0; if (sym) c[i - (i % n) + n - 1 - (i % n)] = 0; }
    r.sym = sym;
    return c;
  }
  // Run a maker to its end (node, tests)
  function make(size, seed) { const it = maker(size, seed); for (;;) { const s = it.next(); if (s.done) return s.value; } }
  const endlessSeed = (size, no) => 'nonogram:e' + size + ':' + no;
  const dailySeed = day => 'nonogram:day:' + day;

  // =========================================================================
  // What is kept: best times of pictures { id: ms }, endless numbers reached { 10: n, 15: n }, dailies { day: ms }
  // =========================================================================
  const ms = v => (v > 0 && v < 864e5 * 30 ? Math.round(v) : 0);
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  function clean(raw) {
    const o = { p: {}, e: { 10: 1, 15: 1 }, d: {} };
    raw = { p: obj(raw.p), e: obj(raw.e), d: obj(raw.d) };
    Object.keys(raw.p || {}).forEach(k => { if (/^[a-z0-9]{1,24}$/.test(k) && ms(raw.p[k])) o.p[k] = ms(raw.p[k]); });
    [10, 15].forEach(s => { const v = Math.floor(raw.e && raw.e[s]); if (v > 0) o.e[s] = Math.min(v, 1e6); });
    Object.keys(raw.d || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && ms(raw.d[k])) o.d[k] = ms(raw.d[k]); });
    return o;
  }
  function merge(a, b) {
    const o = { p: Object.assign({}, a.p), e: { 10: Math.max(a.e[10], b.e[10]), 15: Math.max(a.e[15], b.e[15]) }, d: Object.assign({}, a.d) };
    Object.keys(b.p).forEach(k => { o.p[k] = Math.min(o.p[k] || 1e15, b.p[k]); });
    Object.keys(b.d).forEach(k => { o.d[k] = Math.min(o.d[k] || 1e15, b.d[k]); });
    return o;
  }

  const Game = { EMPTY, FILL, MARK, runs, settle, clues, lineOf, cellOf, solve, hint, placed, ALBUM, SIZES, bySize, maker, make, endlessSeed, dailySeed, clean, merge };
  if (NODE) { module.exports = Game; return; }
  if (typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The widget
  // =========================================================================
  Cade.loadCSS('nonogram.css');
  const ID = 'nonogram', INK = '#3b3f45', PAPER = '#f7f4ec';
  const made = new Map();                              // puzzles made in this visit, by seed
  const ORDER = SIZES.reduce((a, s) => a.concat(bySize(s)), []);
  const hue = (pal, v) => { const x = v === 11 ? 'k' : pal[v - 1]; return x === 'k' || x == null ? INK : K.hues[+x % 12]; };
  const SQUARE = '<svg class="ck-i" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor"/></svg>';
  // a picture as a small SVG on paper (solved) or a grid with a question mark
  function thumb(p, open) {
    const n = p.w, u = 100 / n;
    if (!open) return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${Array.from({ length: n - 1 }, (x, i) => 'M' + (u * (i + 1)).toFixed(1) + ' 0V100M0 ' + (u * (i + 1)).toFixed(1) + 'H100').join('')}" class="nono-tgrid"/><text x="50" y="50" class="nono-tq">?</text></svg>`;
    let r = '';
    for (let i = 0; i < n * n; i++) if (p.cells[i]) r += `<rect x="${((i % n) * u).toFixed(2)}" y="${(((i / n) | 0) * u).toFixed(2)}" width="${(u + 0.3).toFixed(2)}" height="${(u + 0.3).toFixed(2)}" fill="${hue(p.pal, p.cells[i])}"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true" class="nono-paper">${r}</svg>`;
  }

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🖼️ Picture Cross', game: true, sound: true, size: [460, 720],
      html: `
        <div class="ck-stats">
          <div class="ck-stat"><span class="ck-k" data-k="what">Picture</span><b class="ck-v" data-v="what"></b></div>
          <div class="ck-stat"><span class="ck-k">Time</span><b class="ck-v" data-v="time">0:00</b></div>
          <div class="ck-stat"><span class="ck-k" data-k="best">Best</span><b class="ck-v" data-v="best"></b></div>
        </div>
        <div class="ck-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ck-bar nono-play">
          <div class="nono-mode" role="radiogroup" aria-label="What a tap does">
            <button class="ck-tool" role="radio" data-mode="1">${SQUARE}Fill</button>
            <button class="ck-tool" role="radio" data-mode="2">${K.icon('x')}Mark</button>
          </div>
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="redo">${K.icon('redo')}Redo</button>
          <button class="ck-tool" data-act="hint">${K.icon('hint')}Hint</button>
        </div>
        <div class="ck-btns nono-done" hidden>
          <button class="ck-b" data-act="album">${K.icon('grid')}Album</button>
          <button class="ck-b go" data-act="next">Next picture${K.icon('next')}</button>
        </div>`,
      head: [{ id: 'album', icon: 'grid', title: 'Album', run: () => album() }, { id: 'check', icon: 'check', title: 'Check', run: () => acts.check() }],
      more: () => [
        { label: D.state.d[today] ? 'Daily puzzle: done' : 'Daily puzzle', icon: 'calendar', off: G && G.k === 'd:' + today, run: () => begin('d:' + today) },
        { label: 'Endless 10×10', icon: 'shuffle', run: () => begin('e10:' + D.state.e[10]) },
        { label: 'Endless 15×15', icon: 'shuffle', run: () => begin('e15:' + D.state.e[15]) },
        { label: 'Start this one again', icon: 'restart', off: !G || G.over || !G.g.some(v => v), run: () => acts.again() },
        '-',
        { label: 'Mark the rest of a finished line', icon: 'x', on: !!P.rest, run: () => P.set('rest', P.rest ? 0 : 1) }],
      help: `<p>The numbers at a row or column are its runs of filled cells, in order, with at least one empty cell between them.</p>
        <p>Tap a cell to fill it, or drag along a row or column to fill a run.</p>
        <p>With <b>Mark</b>, a tap puts an × on a cell that stays empty. A right click marks too.</p>
        <p>When a line is right, its numbers fade. <b>Hint</b> fills a cell and shows the line it follows from; <b>Check</b> shows wrong cells.</p>
        <p><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move &nbsp; <kbd>Space</kbd> fill &nbsp; <kbd>X</kbd> mark &nbsp; <kbd>Z</kbd> undo</p>`,
      layout, save, pause: () => tick(false), resume: () => tick(true),
      back: () => false,
      keys(k) {
        const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (!G) return false;
        if (mv) { if (!cur) cur = { x: 0, y: 0 }; else { cur.x = K.clamp(cur.x + mv[0], 0, G.p.w - 1); cur.y = K.clamp(cur.y + mv[1], 0, G.p.h - 1); } draw(); return true; }
        if (k === ' ' || k === 'Enter') { if (G.over) { acts.next(); return true; } if (!cur) cur = { x: 0, y: 0 }; poke(cur.y * G.p.w + cur.x, P.mode); return true; }
        if (k === 'x' || k === 'f') { if (!cur) cur = { x: 0, y: 0 }; poke(cur.y * G.p.w + cur.x, k === 'x' ? MARK : FILL); return true; }
        if (k === 'm') { setMode(P.mode === FILL ? MARK : FILL); return true; }
        const act = { z: 'undo', undo: 'undo', y: 'redo', redo: 'redo', h: 'hint', c: 'check' }[k];
        if (act) { acts[act](); return true; }
        return false;
      }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean, merge }), () => hud());
    const P = K.prefs(ID, { mode: FILL, rest: 1, tab: 5, game: '', saved: {} });
    const C = F.canvas(F.q('canvas'));
    let G = null;              // { k, p: puzzle with clues, pic, g: the player's cells, t, u, r, over }
    let job = null, cur = null, hover = -1, gest = null, wrong = null, shown = null, reveal = 0, Z = null, t0 = 0, running = false;

    // ---- a game
    function puzzleOf(k) {
      const m = /^(p|e10|e15|d):(.+)$/.exec(k || '');
      if (!m) return null;
      if (m[1] === 'p') { const pic = ALBUM.find(x => x.id === m[2]); return pic ? { pic } : null; }
      if (m[1] === 'd') return /^\d{4}-\d\d-\d\d$/.test(m[2]) ? { size: 10, seed: dailySeed(m[2]) } : null;
      const no = parseInt(m[2], 10), size = +m[1].slice(1);
      return no > 0 ? { size, seed: endlessSeed(size, no) } : null;
    }
    // again: a picture that was solved starts empty
    function begin(k, was, again) {
      if (!puzzleOf(k)) k = nextKey();
      const q = puzzleOf(k);
      if (was === undefined) was = P.saved[k];
      if (job) job.off = true;
      tick(false); F.unsheet(); wrong = shown = gest = null; hover = -1;
      if (q.pic) return ready(k, q.pic, was, again);
      if (made.has(q.seed)) return ready(k, made.get(q.seed), was, again);
      G = null; draw();
      job = slices(maker(q.size, q.seed), pic => {
        pic.name = k[0] === 'd' ? 'Daily ' + day(k.slice(2)) : 'No. ' + k.split(':')[1];
        made.set(q.seed, pic); ready(k, pic, was, again);
      });
    }
    // a generator, a few milliseconds at a time, so that the page never waits
    function slices(it, done) {
      const me = { off: false };
      const step = () => { if (me.off || !F.open) return; const end = performance.now() + 8; let s; do { s = it.next(); } while (!s.done && performance.now() < end); if (s.done) { if (!me.off) done(s.value); } else F.later(step, 0); };
      F.later(step, 0);
      return me;
    }
    function ready(k, pic, was, again) {
      const n = pic.w * pic.h;
      let ok = !!was && typeof was.g === 'string' && was.g.length === n && /^[012]*$/.test(was.g);
      if (ok && again && Array.from(was.g, Number).every((v, i) => (v === FILL) === !!pic.cells[i])) ok = false;
      G = { k, pic, p: clues(pic.cells, pic.w, pic.h), g: ok ? Uint8Array.from(was.g, Number) : new Uint8Array(n), t: ok ? Math.max(0, +was.t || 0) : 0,
        u: ok && Array.isArray(was.u) ? was.u.filter(okStep(n)).slice(-150) : [], r: ok && Array.isArray(was.r) ? was.r.filter(okStep(n)).slice(-150) : [], over: false };
      if (cur) { cur.x = Math.min(cur.x, pic.w - 1); cur.y = Math.min(cur.y, pic.h - 1); }
      G.over = solved(); reveal = G.over ? 1 : 0;
      layout(); hud(); save();
      if (!G.over) { tick(true); if (pic.w === 5) F.coach('Fill runs of cells to match the numbers'); }
    }
    const okStep = n => s => Array.isArray(s) && s.length % 3 === 0 && s.every((v, i) => Number.isInteger(v) && v >= 0 && (i % 3 ? v <= 2 : v < n));
    function nextKey(from) {
      const at = ORDER.findIndex(p => 'p:' + p.id === from), size = at >= 0 ? ORDER[at].w : 0;
      const open = p => !D.state.p[p.id] && 'p:' + p.id !== from;
      const pic = ORDER.slice(at + 1).find(p => p.w === size && open(p)) || ORDER.find(p => p.w === size && open(p)) || ORDER.find(open);
      return pic ? 'p:' + pic.id : 'e10:' + D.state.e[10];
    }
    const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    // each puzzle keeps its cells (the last dozen played), so that switching loses nothing
    function save() {
      if (!G) return;
      const all = {}, keep = Object.keys(P.saved).filter(k => k !== G.k).slice(-11);
      keep.forEach(k => { all[k] = P.saved[k]; });
      all[G.k] = { g: Array.from(G.g).join(''), t: Math.round(elapsed()), u: G.u, r: G.r };
      P.set('saved', all); P.set('game', G.k);
    }
    const elapsed = () => (G ? G.t + (running ? performance.now() - t0 : 0) : 0);
    // the clock runs while a puzzle is open and not solved
    function tick(on) {
      on = !!(on && G && !G.over && F.open && !F.paused);
      if (on === running) return;
      if (running) G.t += performance.now() - t0;
      running = on; t0 = performance.now();
    }
    F.every(() => { if (running) F.q('[data-v="time"]').textContent = K.clock(elapsed()); }, 1000);
    const solved = () => G.g.every((v, i) => (v === FILL) === !!G.pic.cells[i]);

    // ---- what the player does
    // what a touch does to a cell in a mode
    const turn = (v, mode) => (mode === FILL ? (v === FILL ? EMPTY : FILL) : v === MARK ? EMPTY : MARK);
    function poke(i, mode) {                          // one cell, from a key
      if (!G || G.over) return;
      const was = G.g.slice(); G.g[i] = turn(G.g[i], mode);
      commit(was, [i]);
    }
    // a move is done: what changed becomes one step to undo; finished lines may get their marks
    function commit(was, touched) {
      const lines = new Set();
      touched.forEach(i => { lines.add('r' + ((i / G.p.w) | 0)); lines.add('c' + (i % G.p.w)); });
      let full = 0;
      lines.forEach(l => {
        const t = l[0], n = +l.slice(1), line = lineOf(G.g, G.p, t, n), pl = placed(t === 'r' ? G.p.rows[n] : G.p.cols[n], line);
        if (!pl.full) return;
        const wasFull = placed(t === 'r' ? G.p.rows[n] : G.p.cols[n], lineOf(was, G.p, t, n)).full;
        if (wasFull) return;                           // an × taken away in a finished line stays away
        full++;
        if (P.rest) line.forEach((v, k) => { if (v === EMPTY) G.g[cellOf(G.p, t, n, k)] = MARK; });
      });
      const step = [];
      G.g.forEach((v, i) => { if (v !== was[i]) step.push(i, was[i], v); });
      if (!step.length) { draw(); return; }
      G.u.push(step); if (G.u.length > 150) G.u.shift(); G.r = [];
      F.coach.done(); wrong = null;
      if (full) { F.play('pop', { up: Math.min(8, full * 2) }); F.buzz(8); }
      after();
    }
    function after() {
      if (solved()) { won(); return; }
      hud(); draw(); save();
    }
    const acts = {
      undo() { if (!G || G.over || !G.u.length) return; const s = G.u.pop(); for (let k = 0; k < s.length; k += 3) G.g[s[k]] = s[k + 1]; G.r.push(s); wrong = null; F.play('slide'); after(); },
      redo() { if (!G || G.over || !G.r.length) return; const s = G.r.pop(); for (let k = 0; k < s.length; k += 3) G.g[s[k]] = s[k + 2]; G.u.push(s); wrong = null; F.play('slide'); after(); },
      check() {
        if (!G || G.over) return;
        const bad = []; G.g.forEach((v, i) => { if ((v === FILL && !G.pic.cells[i]) || (v === MARK && G.pic.cells[i])) bad.push(i); });
        if (!bad.length) { F.flash(G.g.some(v => v) ? 'No mistakes so far' : 'Nothing to check yet'); F.play('tap'); return; }
        show(bad); F.flash(K.plural(bad.length, 'wrong cell')); F.play('bad');
      },
      hint() {
        if (!G || G.over) return;
        const bad = []; G.g.forEach((v, i) => { if ((v === FILL && !G.pic.cells[i]) || (v === MARK && G.pic.cells[i])) bad.push(i); });
        if (bad.length) { show(bad); F.flash(bad.length === 1 ? 'This cell is wrong' : 'These cells are wrong'); F.play('bad'); return; }
        const h = hint(G.p, G.g);
        if (!h) return;
        const [i, v] = h.cells[0], was = G.g.slice();
        G.g[i] = v; cur = null;
        shown = { t: h.t, i: h.i, cell: i, until: performance.now() + 2600 };
        const name = (h.t === 'r' ? 'row ' : 'column ') + (h.i + 1);
        F.flash('From ' + name, 1400); F.say((v === FILL ? 'Filled' : 'Marked') + ' a cell, from ' + name);
        F.play('tap'); commit(was, [i]);
        F.later(() => { shown = null; draw(); }, 2600);
      },
      again() {
        if (!G || G.over) return;
        const before = { g: Array.from(G.g).join(''), t: elapsed(), u: G.u, r: G.r }, k = G.k;
        G.g.fill(0); G.u = []; G.r = []; G.t = 0; t0 = performance.now(); wrong = null; after();
        F.snack('Started again', 'Undo', () => begin(k, before));
      },
      album: () => album(),
      next: () => begin(nextOf())
    };
    F.acts(acts);
    function show(bad) { wrong = new Set(bad); F.stop(show.t); show.t = F.later(() => { wrong = null; draw(); }, 1800); draw(); }
    function setMode(m) { P.set('mode', m); F.qa('[data-mode]').forEach(b => { const on = +b.dataset.mode === m; b.setAttribute('aria-checked', on); b.setAttribute('aria-pressed', on); }); F.say(m === FILL ? 'Fill' : 'Mark'); }
    F.qa('[data-mode]').forEach(b => F.on(b, 'click', () => { setMode(+b.dataset.mode); F.play('tap'); }));
    setMode(P.mode === MARK ? MARK : FILL);

    // ---- fingers: a tap toggles, a drag paints a straight run in its row or column
    const cellAt = (x, y, clip) => {
      if (!Z) return -1;
      let cx = Math.floor((x - Z.ox) / Z.s), cy = Math.floor((y - Z.oy) / Z.s);
      if (clip) { cx = K.clamp(cx, 0, G.p.w - 1); cy = K.clamp(cy, 0, G.p.h - 1); } else if (cx < 0 || cy < 0 || cx >= G.p.w || cy >= G.p.h) return -1;
      return cy * G.p.w + cx;
    };
    function press(p, mode) {
      if (!G) return false;
      if (G.over) { result(); return false; }
      const i = cellAt(p.x, p.y);
      if (i < 0) return false;
      cur = null;
      gest = { a: i, b: i, mode, from: G.g[i], to: turn(G.g[i], mode), was: G.g.slice(), axis: '', x: p.x, y: p.y, len: 1 };
      paint(); hover = i;
      F.play(gest.to === FILL ? 'put' : 'tap'); F.buzz(5);
      return true;
    }
    function slide(p) {
      if (!gest) return;
      const j = cellAt(p.x, p.y, true), w = G.p.w, ax = gest.a % w, ay = (gest.a / w) | 0, jx = j % w, jy = (j / w) | 0;
      if (!gest.axis && j !== gest.a) gest.axis = Math.abs(jx - ax) >= Math.abs(jy - ay) ? 'r' : 'c';
      const b = gest.axis === 'r' ? ay * w + jx : gest.axis === 'c' ? jy * w + ax : gest.a;
      gest.x = p.x; gest.y = p.y; hover = b;
      if (b !== gest.b) { gest.b = b; const len = paint(); if (len !== gest.len) { gest.len = len; F.play('tick', { up: Math.min(12, len) }); } }
      draw();
    }
    // the run from a to b gets what the first cell got, where it was like the first cell
    function paint() {
      const w = G.p.w, g = gest, ax = g.a % w, ay = (g.a / w) | 0, bx = g.b % w, by = (g.b / w) | 0;
      G.g.set(g.was);
      const cells = [];
      for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) cells.push(y * w + x);
      cells.forEach(i => { if (g.was[i] === g.from) G.g[i] = g.to; });
      g.cells = cells;
      draw();
      return cells.length;
    }
    function lift() {
      if (!gest) return;
      const g = gest; gest = null; hover = -1;
      commit(g.was, g.cells || [g.a]);
    }
    F.off(K.drag(C.el, { down: p => press(p, P.mode), move: slide, up: lift, cancel: () => { if (gest) { G.g.set(gest.was); gest = null; hover = -1; draw(); } } }));
    // the right mouse button marks (K.drag leaves it alone)
    F.on(C.el, 'pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 2) return;
      const r = C.el.getBoundingClientRect(), pt = ev => ({ x: ev.clientX - r.left, y: ev.clientY - r.top });
      if (!press(pt(e), MARK)) return;
      e.preventDefault();
      const mv = ev => slide(pt(ev)), up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); lift(); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    });
    F.on(C.el, 'pointermove', e => { if (gest || e.pointerType !== 'mouse') return; const r = C.el.getBoundingClientRect(), i = cellAt(e.clientX - r.left, e.clientY - r.top); if (i !== hover) { hover = i; draw(); } });
    F.on(C.el, 'pointerleave', () => { if (!gest && hover >= 0) { hover = -1; draw(); } });

    // ---- solved
    function won() {
      G.over = true; tick(false);
      const t = Math.round(G.t), k = G.k;
      let best = 0, better = false;
      if (k[0] === 'p') { const id = k.slice(2); best = D.state.p[id]; better = !best || t < best; if (better) D.state.p[id] = t; }
      else if (k[0] === 'd') { const d = k.slice(2); best = D.state.d[d]; better = !best || t < best; if (better) D.state.d[d] = t; K.daily(ID, K.clock(D.state.d[d]), { day: d }); }
      else { const size = +k.slice(1, 3), no = +k.split(':')[1]; if (no >= D.state.e[size]) D.state.e[size] = no + 1; }
      G.best = best; G.better = better && !!best;
      D.save(); save(); hud();
      F.play('win'); F.buzz(20); F.say('Solved: ' + G.pic.name);
      F.tween(1100, x => { reveal = x; draw(); }, () => F.later(() => { if (G && G.over && G.k === k) result(true); }, 350));
    }
    function result(party) {
      if (!G || !G.over || F.busy) return;
      const k = G.k, rows = [['Time', K.clock(G.t), G.better]];
      if (k[0] === 'p') rows.push(['Best', K.clock(D.state.p[k.slice(2)])]);
      else if (k[0] === 'd') rows.push(['Streak', K.plural(K.streak(D.state.d, today).cur, 'day')]);
      else rows.push(['Solved', K.num(D.state.e[+k.slice(1, 3)] - 1)]);
      const btns = [{ label: 'Album', icon: 'grid', run: () => { album(); return false; } }, { label: 'Next', icon: 'next', go: true, run: () => { begin(nextOf()); } }];
      if (k[0] === 'd') btns[0] = { label: 'Share', icon: 'share', run: () => { K.share({ text: 'Picture Cross ' + k.slice(2) + ': ' + K.clock(G.t) }); return false; } };
      F.result({ title: G.pic.name, html: '<div class="nono-print">' + thumb(G.pic, true) + '</div>', rows, party: party && !K.still(), buttons: btns });
    }
    // after a picture: the next one of the album, or the next endless one of the same size
    function nextOf() { return G && G.k[0] === 'e' ? G.k.slice(0, 3) + ':' + D.state.e[+G.k.slice(1, 3)] : nextKey(G && G.k); }

    // ---- the album
    function album() {
      F.unsheet();
      const tabs = K.seg({ options: [[5, '5×5'], [10, '10×10'], [15, '15×15'], [0, 'More']], value: [0, 5, 10, 15].includes(P.tab) ? P.tab : 5, label: 'Size', onChange: v => { P.set('tab', v); fill(); } });
      const box = K.el('div', { class: 'nono-album' }), node = K.el('div', { class: 'nono-sheet' }, [tabs, box]);
      const s = F.sheet({ title: 'Album', node, full: F.touch });
      function fill() {
        const size = tabs.value;
        if (!size) {
          const dd = D.state.d[today], row = (k, title, sub, icon) => `<button class="ck-row" data-k="${k}">${K.icon(icon)}<span class="main"><span>${title}</span><span class="sub">${sub}</span></span>${K.icon('next')}</button>`;
          box.innerHTML = '<div class="ck-list">' + row('d:' + today, 'Daily puzzle', dd ? 'Done in ' + K.clock(dd) + ' · streak ' + K.plural(K.streak(D.state.d, today).cur, 'day') : '10×10, the same for everybody', 'calendar') +
            row('e10:' + D.state.e[10], 'Endless 10×10', 'No. ' + D.state.e[10], 'shuffle') + row('e15:' + D.state.e[15], 'Endless 15×15', 'No. ' + D.state.e[15], 'shuffle') + '</div>';
          return;
        }
        const list = bySize(size), done = list.filter(p => D.state.p[p.id]).length;
        box.innerHTML = `<span class="ck-k">${done} of ${list.length} solved</span><div class="nono-pics">` + list.map((p, i) => {
          const t = D.state.p[p.id], here = G && G.k === 'p:' + p.id;
          return `<button class="nono-pic${t ? ' done' : ''}" data-k="p:${p.id}"${here ? ' aria-current="true"' : ''} aria-label="${t ? K.esc(p.name) + ', ' + K.clock(t) : 'Picture ' + (i + 1) + ', not solved'}">${thumb(p, !!t)}<span class="ck-cut">${t ? K.esc(p.name) : i + 1}</span></button>`;
        }).join('') + '</div>';
        const here = box.querySelector('[aria-current]'); if (here) here.scrollIntoView({ block: 'nearest' });
      }
      box.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; s.close(); if (!G || G.k !== k || G.over) begin(k, undefined, true); });
      fill();
    }

    function hud() {
      if (!G) { F.q('[data-v="what"]').textContent = '…'; return; }
      const k = G.k, kind = k[0], size = G.pic.w + '×' + G.pic.h;
      F.q('[data-k="what"]').textContent = kind === 'p' ? 'Picture' : kind === 'd' ? 'Daily' : 'Endless';
      F.q('[data-v="what"]').textContent = G.over ? G.pic.name : kind === 'p' ? size + ' · ' + (bySize(G.pic.w).indexOf(G.pic) + 1) : kind === 'd' ? day(k.slice(2)) : size + ' · ' + k.split(':')[1];
      F.q('[data-v="time"]').textContent = K.clock(elapsed());
      const best = kind === 'p' ? D.state.p[k.slice(2)] : kind === 'd' ? D.state.d[k.slice(2)] : 0;
      F.q('[data-k="best"]').textContent = kind === 'e' ? 'Solved' : 'Best';
      F.q('[data-v="best"]').textContent = kind === 'e' ? K.num(D.state.e[+k.slice(1, 3)] - 1) : best ? K.clock(best) : '–';
      F.q('[data-act="undo"]').disabled = !G.u.length;
      F.q('[data-act="redo"]').disabled = !G.r.length;
      F.q('.nono-play').hidden = G.over; F.q('.nono-done').hidden = !G.over;
      F.head.check.disabled = G.over;
      C.el.setAttribute('aria-label', G.over ? G.pic.name : 'Puzzle ' + size + '. Rows: ' + G.p.rows.map(r => r.join(' ') || '0').join(', ') + '. Columns: ' + G.p.cols.map(r => r.join(' ') || '0').join(', '));
    }

    // ---- where everything goes: numbers get as little room as they need, cells the rest
    function layout() {
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      if (!G) { Z = null; draw(); return; }
      const n = G.p.w, m = G.p.h, g = C.g, col = K.colors();
      const wide = f => { g.font = '600 ' + f + 'px ' + col.font; const gap = f * 0.38; return G.p.rows.reduce((a, r) => Math.max(a, (r.length ? r : [0]).reduce((s, v) => s + g.measureText(String(v)).width + gap, 0)), 0) + f * 0.3; };
      const tall = f => Math.max(1, ...G.p.cols.map(c => c.length)) * f * 1.12 + f * 0.35;
      let s = Math.min(w / (n + 3), h / (m + 3)), f = 12, lw = 0, th = 0;
      for (let k = 0; k < 3; k++) { f = K.clamp(Math.round(s * 0.5), 11, 20); lw = wide(f); th = tall(f); s = Math.floor(Math.min((w - lw - 4) / n, (h - th - 4) / m, 62)); }
      const W = lw + n * s, H = th + m * s;
      Z = { s, f, lw, th, ox: Math.round((w - W) / 2 + lw), oy: Math.round((h - H) * 0.62 + th) };       // a little low: nearer the thumb
      // solved: the picture alone, in the middle, with its name above
      const ss = Math.floor(Math.min((w - 28) * 0.88 / n, (h - 64) * 0.9 / m, 36));
      Z.done = { s: ss, ox: Math.round((w - n * ss) / 2), oy: Math.round((h - m * ss) / 2 + 18) };
      draw();
    }

    function draw() {
      const g = C.clear(), col = K.colors();
      if (!G || !Z) { g.fillStyle = col.muted; g.font = '600 14px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Making a puzzle…', C.w / 2, C.h / 2); return; }
      const n = G.p.w, m = G.p.h, rv = reveal, now = performance.now(), f = Z.f, e = rv * rv * (3 - 2 * rv);
      const s = Z.s + (Z.done.s - Z.s) * e, ox = Z.ox + (Z.done.ox - Z.ox) * e, oy = Z.oy + (Z.done.oy - Z.oy) * e;
      const hx = hover >= 0 ? hover % n : cur && !gest ? cur.x : -1, hy = hover >= 0 ? (hover / n) | 0 : cur && !gest ? cur.y : -1;
      const fillC = col.accent, cellBg = K.mix(col.surface, col.text, col.dark ? 0.06 : 0.035);
      // rows and columns under the finger, and the line of a hint
      const band = (t, i, c) => { g.fillStyle = c; if (t === 'r') g.fillRect(ox - Z.lw, oy + i * s, Z.lw + n * s, s); else g.fillRect(ox + i * s, oy - Z.th, s, Z.th + m * s); };
      // the paper the picture is printed on
      if (rv > 0) { g.fillStyle = K.alpha(PAPER, rv); K.rr(g, ox - 6, oy - 6, n * s + 12, m * s + 12, 8); g.fill(); g.strokeStyle = K.alpha(col.text, 0.12 * rv); g.lineWidth = 1; g.stroke(); }
      for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x, v = G.g[i], px = ox + x * s, py = oy + y * s;
        if (rv < 1) { g.fillStyle = K.alpha(cellBg, 1 - rv); g.fillRect(px, py, s, s); }
        if (v === FILL || (rv > 0 && G.pic.cells[i])) {
          const k = K.clamp(rv * 2.2 - (x + y) / (n + m - 2) * 1.2, 0, 1);
          g.fillStyle = k > 0 ? K.mix(fillC, hue(G.pic.pal, G.pic.cells[i]), k) : fillC;
          const pad = Math.max(1, s * 0.06) * (1 - k);
          if (k >= 1) g.fillRect(px - 0.25, py - 0.25, s + 0.5, s + 0.5); else { K.rr(g, px + pad, py + pad, s - pad * 2, s - pad * 2, s * 0.14 * (1 - k)); g.fill(); }
        } else if (v === MARK && rv < 1) {
          g.strokeStyle = K.alpha(col.muted, 0.9 * (1 - rv)); g.lineWidth = Math.max(1.3, s * 0.08); g.lineCap = 'round';
          const a = s * 0.3; g.beginPath(); g.moveTo(px + a, py + a); g.lineTo(px + s - a, py + s - a); g.moveTo(px + s - a, py + a); g.lineTo(px + a, py + s - a); g.stroke();
        }
      }
      if (rv < 1) {
        g.globalAlpha = 1 - rv;
        if (hy >= 0) band('r', hy, K.alpha(col.accent, col.dark ? 0.16 : 0.12));
        if (hx >= 0) band('c', hx, K.alpha(col.accent, col.dark ? 0.16 : 0.12));
        if (shown) band(shown.t, shown.i, K.alpha(col.accent, 0.22 + 0.1 * Math.sin(now / 140)));
        // the lines: thin, every fifth stronger
        for (let k = 0; k <= Math.max(n, m); k++) {
          [[k <= n, ox + k * s, oy, ox + k * s, oy + m * s, k % 5 === 0 || k === n], [k <= m, ox, oy + k * s, ox + n * s, oy + k * s, k % 5 === 0 || k === m]].forEach(([on, x1, y1, x2, y2, bold]) => {
            if (!on) return;
            g.strokeStyle = bold ? K.alpha(col.text, col.dark ? 0.5 : 0.45) : K.alpha(col.text, col.dark ? 0.16 : 0.14); g.lineWidth = bold ? 1.5 : 1;
            g.beginPath(); g.moveTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5); g.lineTo(Math.round(x2) + 0.5, Math.round(y2) + 0.5); g.stroke();
          });
        }
        // the numbers; those certainly placed fade
        g.font = '600 ' + f + 'px ' + col.font; g.textBaseline = 'middle';
        const gap = f * 0.38;
        for (let y = 0; y < m; y++) {
          const cl = G.p.rows[y], pl = placed(cl, lineOf(G.g, G.p, 'r', y)), list = cl.length ? cl : [0];
          let x = ox - f * 0.4; g.textAlign = 'right';
          for (let j = list.length - 1; j >= 0; j--) { g.fillStyle = !cl.length || pl.ok[j] ? K.alpha(col.text, 0.3) : y === hy ? col.accent : col.text; g.fillText(String(list[j]), x, oy + y * s + s / 2 + 0.5); x -= g.measureText(String(list[j])).width + gap; }
        }
        g.textAlign = 'center';
        for (let x = 0; x < n; x++) {
          const cl = G.p.cols[x], pl = placed(cl, lineOf(G.g, G.p, 'c', x)), list = cl.length ? cl : [0];
          for (let j = list.length - 1, yy = oy - f * 0.62; j >= 0; j--, yy -= f * 1.12) { g.fillStyle = !cl.length || pl.ok[j] ? K.alpha(col.text, 0.3) : x === hx ? col.accent : col.text; g.fillText(String(list[j]), ox + x * s + s / 2, yy); }
        }
        // wrong cells: a red ring and a slash, not only a color
        if (wrong) wrong.forEach(i => { const px = ox + (i % n) * s, py = oy + ((i / n) | 0) * s; g.strokeStyle = col.error; g.lineWidth = 2; g.strokeRect(px + 1.5, py + 1.5, s - 3, s - 3); g.beginPath(); g.moveTo(px + s - 3, py + 3); g.lineTo(px + 3, py + s - 3); g.stroke(); });
        if (shown && shown.cell >= 0) { const px = ox + (shown.cell % n) * s, py = oy + ((shown.cell / n) | 0) * s; g.strokeStyle = col.accent; g.lineWidth = 2.5; g.strokeRect(px - 1, py - 1, s + 2, s + 2); }
        if (cur && !gest && hover < 0) { g.strokeStyle = col.text; g.lineWidth = 2; g.setLineDash([3, 2]); g.strokeRect(ox + cur.x * s + 1, oy + cur.y * s + 1, s - 2, s - 2); g.setLineDash([]); }
        g.globalAlpha = 1;
        // how long the run is, above the finger
        if (gest && gest.len > 1) {
          const t = String(gest.len), bw = Math.max(34, f * 2.4), bh = 30, bx = K.clamp(gest.x, bw / 2 + 2, C.w - bw / 2 - 2), by = Math.max(bh / 2 + 2, gest.y - (F.touch ? 62 : 30));
          g.fillStyle = col.text; K.rr(g, bx - bw / 2, by - bh / 2, bw, bh, bh / 2); g.fill();
          g.fillStyle = col.bg; g.font = '700 16px ' + col.font; g.textAlign = 'center'; g.fillText(t, bx, by + 1);
        }
      }
      if (rv > 0) {                                     // its name, where the numbers were
        g.globalAlpha = rv; g.fillStyle = col.text; g.font = '700 ' + Math.round(K.clamp(s * 0.9, 16, 24)) + 'px ' + col.font; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(G.pic.name, ox + n * s / 2, oy - 26); g.globalAlpha = 1;
      }
      if (shown && !K.still()) requestAnimationFrame(() => { if (shown && F.open) draw(); });
    }
    F.onTheme(() => { layout(); });

    F.peek = () => ({ k: G && G.k, g: G ? Array.from(G.g) : null, sol: G ? Array.from(G.pic.cells, v => (v ? 1 : 0)) : null, over: G && G.over, w: G && G.p.w, u: G && G.u.length, mode: P.mode, wrong: wrong ? [...wrong] : null, shown, t: elapsed(),
      at: i => { const r = C.el.getBoundingClientRect(); return [r.left + Z.ox + (i % G.p.w + 0.5) * Z.s, r.top + Z.oy + (((i / G.p.w) | 0) + 0.5) * Z.s]; }, s: Z && Z.s });   // for tests

    // ---- go on where it was left
    if (!P.saved || typeof P.saved !== 'object' || Array.isArray(P.saved)) P.set('saved', {});
    begin(P.game);
  }

  Cade.registerWidget({
    name: 'Picture Cross',
    description: 'Fill cells by the numbers until a picture appears — an album of pictures, endless puzzles and a daily',
    icon: '🖼️',
    tags: 'game,puzzle,nonogram,picross,griddlers,hanjie,paint by numbers,logic,pictures,daily',
    open
  });
})();
