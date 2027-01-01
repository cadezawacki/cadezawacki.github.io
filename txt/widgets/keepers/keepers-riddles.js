/* The Keepers of Forgotten Things: brain teasers that people in the older stories ask you when you
 * stop to talk. They have nothing to do with the mystery and are never needed. A newer story brings
 * its own (story.riddles, the same format).
 *
 *   window.__KeepersRiddles.of('ambry')  → [{ id, by | on, if, title, worth, ask, spec, hints: [3], done, why }]
 *     by    the person who asks it, or on: the thing it is found on
 *     if    a condition of the story, for when it may be asked (none: whenever you meet)
 *     ask   what they say; done: what they say when you have it; why: how it works
 *     spec  the puzzle (keepers-mini.js, keepers-games.js)
 *
 * Every one has exactly one answer: node keepers-riddles.test.js works each of them out.
 * Plain browser script (UMD), registers window.__KeepersRiddles. */
(function (root) {
  'use strict';
  var INK = '#2b332f';
  function rect(x, y, w, h, f, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"' + (more ? ' ' + more : '') + '/>'; }
  function circ(x, y, r, f, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (more ? ' ' + more : '') + '/>'; }
  function path(d, f, more) { return '<path d="' + d + '" fill="' + (f || 'none') + '"' + (more ? ' ' + more : '') + '/>'; }
  function line(d, c, w, more) { return path(d, 'none', 'stroke="' + (c || INK) + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round"' + (more ? ' ' + more : '')); }
  function text(x, y, t, size, f, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + (f || INK) + '" text-anchor="middle"' + (more ? ' ' + more : '') + '>' + t + '</text>'; }
  var EDGE = 'stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"';
  function button(x, y, r, c) { return circ(x, y, r, c, EDGE) + circ(x, y, r * 0.68, 'none', 'stroke="#fff" stroke-opacity=".45" stroke-width="1.2"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (q) { return circ(x + q[0] * r * 0.24, y + q[1] * r * 0.24, r * 0.11, INK); }).join(''); }

  // ------------------------------------------------------------------ Emil's board: 4 × 4, the knight in the corner, two pawns he won't take
  var BOARD = { w: 4, h: 4, start: 0, pawns: [2, 6], last: 13 };
  function knightMoves(b) {
    var J = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], d = {}, q = [b.start]; d[b.start] = 0;
    while (q.length) { var c = q.shift(); J.forEach(function (m) { var x = c % b.w + m[0], y = Math.floor(c / b.w) + m[1], n = y * b.w + x; if (x < 0 || y < 0 || x >= b.w || y >= b.h || b.pawns.indexOf(n) >= 0 || d[n] != null) return; d[n] = d[c] + 1; q.push(n); }); }
    return d;
  }
  function board() {
    var s = rect(0, 0, 340, 200, '#5b4636') + rect(76, 6, 188, 188, '#3f3027', 'rx="4"'), i, S = 44;
    for (i = 0; i < 16; i++) s += rect(82 + i % 4 * S, 12 + Math.floor(i / 4) * S, S, S, (i % 4 + Math.floor(i / 4)) % 2 ? '#a97c50' : '#ecd9b4');
    BOARD.pawns.forEach(function (p) { var x = 104 + p % 4 * S, y = 34 + Math.floor(p / 4) * S; s += path('M' + (x - 11) + ' ' + (y + 15) + 'h22c0-6-6-8-7-15h-8c-1 7-7 9-7 15z', '#f6efe0', EDGE) + circ(x, y - 7, 6.5, '#f6efe0', EDGE); });
    return s + '<g transform="translate(82 12)">' + path('M11 38h24c1-12-1-24-13-29l-2-4-4 4c-5 3-9 9-10 15l5 4 7-4c1 5-6 7-7 14z', '#2b2a2c', 'stroke="#f4ead6" stroke-width="1"') + circ(17, 16, 1.5, '#f4ead6') + '</g>';
  }
  function square(i) { return 'abcd'.charAt(i % 4) + (4 - Math.floor(i / 4)); }
  function boardSpots() { var o = []; for (var i = 0; i < 16; i++) if (i !== BOARD.start && BOARD.pawns.indexOf(i) < 0) o.push({ id: 's' + i, x: 104 + i % 4 * 44, y: 34 + Math.floor(i / 4) * 44, r: 19, label: square(i) }); return o; }
  function boardNear() { var d = knightMoves(BOARD), o = {}; Object.keys(d).forEach(function (k) { if (+k !== BOARD.last && +k !== BOARD.start) o['s' + k] = 'He can be there in ' + ['no', 'one move', 'two moves', 'three moves', 'four moves', 'five moves'][d[k]] + '. There’s a square that takes him longer.'; }); return o; }

  // ------------------------------------------------------------------ Lotte's matches: a grid of 4 × 3 little squares
  var GRID = (function () {
    var S = [], id = {}, X0 = 74, Y0 = 26, C = 48, cells = [];
    function add(x1, y1, x2, y2) { var k = [x1, y1, x2, y2].join(); if (id[k] == null) { id[k] = S.length; S.push([X0 + x1 * C, Y0 + y1 * C, X0 + x2 * C, Y0 + y2 * C]); } return id[k]; }
    for (var y = 0; y < 3; y++) for (var x = 0; x < 4; x++) cells.push([add(x, y, x + 1, y), add(x, y + 1, x + 1, y + 1), add(x, y, x, y + 1), add(x + 1, y, x + 1, y + 1)]);
    return { slots: S, cells: cells, of: function (list) { var on = {}; list.forEach(function (c) { cells[c].forEach(function (k) { on[k] = 1; }); }); return Object.keys(on).map(Number); } };
  })();

  // ------------------------------------------------------------------ Wren's ripples: three rings, six crossings
  var RINGS = (function () {
    var r = 66, c = [[126, 88], [214, 88], [170, 160]], P = [], L = [];
    function cross(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.sqrt(dx * dx + dy * dy), h = Math.sqrt(r * r - d * d / 4), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return [[mx - dy / d * h, my + dx / d * h], [mx + dy / d * h, my - dx / d * h]]; }
    [[0, 1], [1, 2], [0, 2]].forEach(function (q) { cross(c[q[0]], c[q[1]]).forEach(function (p) { P.push({ x: p[0], y: p[1], on: q }); }); });
    c.forEach(function (o, i) {
      var on = P.map(function (p, k) { return { k: k, a: Math.atan2(p.y - o[1], p.x - o[0]) }; }).filter(function (z) { return P[z.k].on.indexOf(i) >= 0; }).sort(function (a, b) { return a.a - b.a; });
      on.forEach(function (z, n) { var w = on[(n + 1) % on.length], t = w.a - z.a; if (t <= 0) t += Math.PI * 2; L.push([z.k, w.k, -Math.round(r * (1 - Math.cos(t / 2)) * 10) / 10, r]); });
    });
    return { pts: P.map(function (p) { return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]; }), lines: L };
  })();

  // ------------------------------------------------------------------ Tova's boats: all of them twice, one of them once
  // [hull, stripes on the sail, flag to the left, portholes]
  var BOATS = [['r', 1, 0, 2], ['b', 0, 1, 3], ['r', 0, 0, 2], ['b', 1, 0, 2], ['r', 1, 1, 3], ['b', 0, 0, 3], ['b', 1, 0, 2], ['r', 1, 0, 2], ['b', 0, 1, 3], ['r', 0, 0, 2], ['r', 1, 1, 3]];
  function boatAt(i) { return i < 4 ? [46 + i * 83, 38] : i < 8 ? [46 + (i - 4) * 83, 104] : [87 + (i - 8) * 83, 170]; }
  function boat(b, x, y) {
    var c = b[0] === 'r' ? '#c1443a' : '#34608f', s = '';
    s += line('M' + x + ' ' + (y + 10) + 'V' + (y - 27), INK, 2) + path('M' + (x + 2) + ' ' + (y - 22) + 'L' + (x + 23) + ' ' + (y + 6) + 'H' + (x + 2) + 'z', '#fffdf4', 'stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"');
    if (b[1]) s += line('M' + (x + 3) + ' ' + (y - 9) + 'h8M' + (x + 3) + ' ' + (y - 1) + 'h13', '#2b332f', 2.2);
    s += path(b[2] ? 'M' + x + ' ' + (y - 28) + 'l-12 4 12 4z' : 'M' + x + ' ' + (y - 28) + 'l12 4-12 4z', '#e0a63a', 'stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"');
    s += path('M' + (x - 27) + ' ' + (y + 9) + 'h54l-9 15h-36z', c, 'stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"');
    for (var i = 0; i < b[3]; i++) s += circ(x + (i - (b[3] - 1) / 2) * 12, y + 16, 2.8, '#fff');
    return s;
  }
  function boats() { return rect(0, 0, 340, 206, '#f8eecb') + BOATS.map(function (b, i) { var p = boatAt(i); return boat(b, p[0], p[1]) + line('M' + (p[0] - 34) + ' ' + (p[1] + 28) + 'q8 -5 16 0t16 0t16 0t16 0', '#6f9fb0', 1.8); }).join(''); }

  // ------------------------------------------------------------------ Dagny's stamps: every number, and what is wrong with it
  function stampNear() {
    var o = {};
    for (var n = 1; n < 100; n++) {
      var a = null, b = 0; for (var k = 0; k * 8 <= n && a == null; k++) if ((n - k * 8) % 5 === 0) { a = (n - k * 8) / 5; b = k; }
      var say = function (q, w) { return q ? ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'][q] + ' ' + w + (q === 1 ? '' : 's') : ''; };
      if (a == null) { if (n !== 27) o[n] = 'True, there’s no way to make ' + n + '. But there’s a bigger one.'; }
      else o[n] = 'That can be done: ' + [say(a, 'five'), say(b, 'eight')].filter(Boolean).join(' and ') + '.';
    }
    return o;
  }

  // ------------------------------------------------------------------ Pim's buckets: a crank, four drums; a straight belt keeps the way round, a crossed one turns it
  // [belt from the wheel before: crossed?, which side of the drum the rope hangs on]
  var DRUMS = [[0, 'r'], [1, 'l'], [0, 'r'], [1, 'r']];
  function drumWays() { var cw = true; return DRUMS.map(function (d) { if (d[0]) cw = !cw; return { cw: cw, up: cw ? d[1] === 'l' : d[1] === 'r' }; }); }
  function buckets() {
    var X = [30, 92, 166, 228, 292], Y = 52, r = 18, s = rect(0, 0, 340, 200, '#e8ddc4');
    s += line('M10 22H330', '#8a6f4d', 6);
    X.forEach(function (x) { s += line('M' + x + ' 22V' + Y, '#8a6f4d', 5); });
    DRUMS.forEach(function (d, i) { var a = X[i], b = X[i + 1]; s += d[0] ? line('M' + a + ' ' + (Y - r) + 'L' + b + ' ' + (Y + r) + 'M' + a + ' ' + (Y + r) + 'L' + b + ' ' + (Y - r), '#3a3f3c', 2.4) : line('M' + a + ' ' + (Y - r) + 'H' + b + 'M' + a + ' ' + (Y + r) + 'H' + b, '#3a3f3c', 2.4); });
    X.forEach(function (x, i) { s += circ(x, Y, r, i ? '#c99a4b' : '#9fb3ab', EDGE) + circ(x, Y, 3.5, INK); });
    s += line('M30 52L16 74', INK, 4) + line('M11 74h11', INK, 5) + path('M48 88a26 26 0 0 1-34 6', 'none', 'stroke="#b5530c" stroke-width="3" stroke-linecap="round"') + path('M8 88l11-2-4 12z', '#b5530c');
    DRUMS.forEach(function (d, i) { var x = X[i + 1] + (d[1] === 'l' ? -r : r); s += line('M' + x + ' ' + Y + 'V128', '#6b5233', 2) + line('M' + (x - 11) + ' 142q11 -26 22 0', INK, 1.8) + path('M' + (x - 14) + ' 142h28l-4 28h-20z', '#7f9aa3', EDGE) + text(x, 162, 'ABCD'.charAt(i), 14, '#fff', 'font-weight="700"'); });
    return s;
  }

  // ------------------------------------------------------------------ pictures
  function clockFace(cx, cy, r, hourDeg, minDeg) {
    var s = circ(cx, cy, r, '#f7f1e2', 'stroke="' + INK + '" stroke-width="3"'), i;
    for (i = 0; i < 12; i++) { var a = i * 30 * Math.PI / 180, k = i % 3 ? 0.86 : 0.78; s += line('M' + (cx + Math.sin(a) * r * k).toFixed(1) + ' ' + (cy - Math.cos(a) * r * k).toFixed(1) + 'L' + (cx + Math.sin(a) * r * 0.93).toFixed(1) + ' ' + (cy - Math.cos(a) * r * 0.93).toFixed(1), INK, i % 3 ? 2 : 3.4); }
    function hand(deg, L, w) { var t = deg * Math.PI / 180; return line('M' + cx + ' ' + cy + 'L' + (cx + Math.sin(t) * r * L).toFixed(1) + ' ' + (cy - Math.cos(t) * r * L).toFixed(1), INK, w); }
    return s + hand(hourDeg, 0.5, 5.5) + hand(minDeg, 0.74, 3.2) + circ(cx, cy, 4.5, '#b5530c');
  }
  function note(x, y, step, name) {   // step 0: C, on its own short line under the staff
    var cy = y - step * 5, s = '';
    if (!step) s += line('M' + (x - 10) + ' ' + y + 'h20', INK, 1.4);
    s += '<ellipse cx="' + x + '" cy="' + cy + '" rx="6.2" ry="4.6" transform="rotate(-18 ' + x + ' ' + cy + ')" fill="' + INK + '"/>' + (step > 5 ? line('M' + (x - 5.4) + ' ' + (cy + 1) + 'v28', INK, 1.6) : line('M' + (x + 5.4) + ' ' + (cy - 1) + 'v-28', INK, 1.6));
    return s + (name ? text(x, y + 24, name, 13, '#8a4a14', 'font-weight="700"') : '');
  }
  function staff(y) { var s = ''; for (var i = 1; i <= 5; i++) s += line('M20 ' + (y - i * 10) + 'H320', '#7b7466', 1.1); return s; }
  function music() { return rect(0, 0, 340, 210, '#f6efdd') + staff(74) + 'CDEFGAB'.split('').map(function (n, i) { return note(52 + i * 40, 74, i, n); }).join('') + line('M20 112H320', '#d9ccb0', 1) + staff(184) + 'CABBAGE'.split('').map(function (n, i) { return note(52 + i * 40, 184, 'CDEFGAB'.indexOf(n)); }).join(''); }
  function tries(list) {
    return rect(0, 0, 340, 206, '#5c6a6e') + rect(14, 12, 312, 182, '#f5f0df', 'rx="3"') + list.map(function (t, i) {
      var y = 44 + i * 34; return text(60, y, t[0].split('').join(' '), 20, INK, 'font-weight="700"') + '<text x="104" y="' + (y - 1) + '" font-size="12.5" fill="#5a4c30">' + t[1] + '</text>' + (i ? line('M28 ' + (y - 23) + 'H312', '#ddd2b4', 1) : '');
    }).join('');
  }
  function gull(x, y, s) { return line('M' + (x - 9 * s) + ' ' + (y - 3 * s) + 'q' + 5 * s + ' ' + -5 * s + ' ' + 9 * s + ' ' + 2 * s + 'q' + 4 * s + ' ' + -7 * s + ' ' + 9 * s + ' ' + -2 * s, '#f7f8f6', 2.2 * s); }
  var KEY = rect(10.7, 14, 2.6, 9.6, '#b07f1f') + rect(13, 18.4, 3.8, 1.9, '#b07f1f') + rect(13, 21.6, 2.8, 1.9, '#b07f1f') + circ(12, 8.6, 7.6, '#ecca7c', 'stroke="#b07f1f" stroke-width="1.8"');
  function face(bg, hat, skin, coat) { return circ(20, 20, 19, bg) + path('M7 38c0-9 6-13 13-13s13 4 13 13z', coat) + circ(20, 18, 8, skin) + hat; }

  var ALL = {
    // ================================================================ The Keepers of Forgotten Things
    ambry: [
      {
        id: 'jar', by: 'nell', title: 'All but nine', worth: 25,
        ask: 'There’s a jar on my shelf with red, blue and bone buttons in it. All but nine are red. All but nine are blue. All but ten are bone. It never takes me long to count.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 14, unit: 'buttons', ask: 'How many buttons are in the jar?', w: 340, h: 150,
          svg: rect(0, 0, 340, 150, '#e6d6ba') + rect(0, 112, 340, 38, '#a8794c') + line('M0 112H340', '#7c5732', 2) + path('M128 48c-10 8-14 18-14 30 0 20 6 32 14 38h72c8-6 14-18 14-38 0-12-4-22-14-30z', '#8fa7a0', EDGE) + path('M126 50c-6-14 4-22 38-22s44 8 38 22c-8 6-68 6-76 0z', '#f1e4cb', EDGE) + line('M126 50q38 10 76 0', '#b5530c', 3) + rect(138, 74, 52, 22, '#f7f1e2', 'rx="2" ' + EDGE) + line('M146 82h36M146 89h24', '#8f8a7c', 1.6) + button(66, 116, 13, '#c1443a') + button(96, 124, 13, '#34608f') + button(250, 120, 13, '#efe3c6'),
          near: { 28: 'That’s every button counted twice.', 19: 'Start with what isn’t red.', 9: 'Nine is only the ones that aren’t red.' }
        },
        hints: ['“All but nine are red” means that the blue ones and the bone ones make nine together.', 'So blue and bone are nine, red and bone are nine, and red and blue are ten. Add the three up.', 'That comes to 28, and every button has been counted twice.'],
        done: 'Fourteen. Five red, five blue, four bone. Most people start opening the jar.', why: 'Blue and bone make 9, red and bone make 9, red and blue make 10. Together that is 28, with each button counted twice, so there are 14.'
      },
      {
        id: 'hollow', by: 'pell', title: 'The hollow key', worth: 30,
        ask: 'Eight keys, all off one mold, and one of them was cast hollow. You can’t see it and you can’t hear it, but it’s lighter than the rest. My scale’s good for two more weighings. Then the pin goes.',
        spec: { kind: 'weigh', n: 8, odd: 'light', tries: 2, name: 'key', svg: KEY, lift: 5 },
        hints: ['A key you leave off the scale can be found out, too.', 'Put three on one side, three on the other, and leave two on the counter.', 'If one side goes up, weigh one of its three against another. If neither does, weigh the two from the counter.'],
        done: 'That’s the one. It opens nothing, very quietly.', why: 'Each weighing can say one of three things: left, right, or neither. So two of them are enough to sort nine keys, and eight are easy, as long as you begin with threes and not with fours.'
      },
      {
        id: 'behind', by: 'bram', title: 'One day behind', worth: 25,
        ask: 'I live one day behind everybody else, and I’ve grown fond of it. Yesterday, by my reckoning, I wrote in my book: “The day after tomorrow is Thursday.” By my reckoning that was perfectly true.',
        spec: {
          kind: 'answer', type: 'choice', cols: 2, answer: 'thu', ask: 'What day is it today, for you?', w: 340, h: 128,
          options: [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']].map(function (d) { return { id: d[0], label: d[1] }; }),
          svg: rect(0, 0, 340, 128, '#7a5a3c') + path('M170 26c-34-14-78-14-116-4v84c38-10 82-10 116 4 34-14 78-14 116-4V22c-38-10-82-10-116 4z', '#f7efdb', EDGE) + line('M170 26v84', '#b7a582', 2) + '<g fill="#3d3a5c" text-anchor="middle"><text x="112" y="44" font-size="10.500">My yesterday</text><text x="112" y="63" font-size="12.500" font-weight="600">The day after</text><text x="112" y="78" font-size="12.500" font-weight="600">tomorrow is</text><text x="112" y="93" font-size="12.500" font-weight="600">Thursday.</text></g>' + clockFace(228, 66, 30, 95, 60),
          near: { wed: 'That’s what it is for Bram.', tue: 'That’s the day he wrote it, by his own reckoning.', fri: 'One too many. He is only one day behind.' }
        },
        hints: ['Forget yourself for a moment and stay in Bram’s calendar. On which day did he write that?', 'The day after tomorrow is Thursday, so he wrote it on a Tuesday. That was his yesterday.', 'So it’s Wednesday for Bram, and he is a day behind you.'],
        done: 'Thursday! Is it, already? I shall look forward to it.', why: 'He wrote it on his Tuesday. That was yesterday for him, so today is his Wednesday, and everyone else is a day ahead of him.'
      },
      {
        id: 'uncut', by: 'hester', title: 'The uncut board', worth: 30,
        ask: 'Here’s a board nobody has cut yet. I want four pieces out of it, every one the same shape, and every one with a knob. They may be turned round. They may be turned over.',
        spec: { kind: 'divide', rows: ['....', 'AA..', '.A..', '...A'], parts: 4, each: 'A', marks: { A: { label: 'a knob', svg: path('M5 9.500h4.200c1-1-.8-2.200-.8-3.800a3.600 3.600 0 0 1 7.200 0c0 1.600-1.800 2.800-.8 3.800H19v10H5z', '#3b6ea5', 'stroke="#20334a" stroke-width="1.300" stroke-linejoin="round"') } } },
        hints: ['Sixteen squares, four pieces: four squares each.', 'Two of the knobs are side by side, so there has to be a cut between them.', 'Every piece is an L: three squares in a row, and one round the corner.'],
        done: 'Clean edges, too. You may touch things now.', why: 'Each piece is three squares and a corner. With the two knobs on the left kept apart, the rest follows.'
      },
      {
        id: 'ripples', by: 'wren', title: 'Three drops', worth: 25,
        ask: 'Three drops, three rings. Go over every line once, and don’t lift the chalk. If it rains before you’re done, you lose. It won’t, though. It never quite does.',
        spec: { kind: 'trace', w: 340, h: 240, pts: RINGS.pts, lines: RINGS.lines, svg: rect(0, 0, 340, 240, '#59645f', 'rx="10"') + line('M0 80H340M0 160H340M90 0V80M230 0V80M150 80V160M290 80V160M60 160V240M210 160V240', '#4b5550', 2) },
        hints: ['Four lines meet at every crossing, so you can start at any of them.', 'Try not to finish one ring before you’ve been round the others.', 'At each crossing, turn off onto the other ring.'],
        done: 'All of it, and you’re still dry.', why: 'At every crossing there is a way out for each way in, so you can never get stuck for good, and you finish where you began.'
      },
      {
        id: 'word', by: 'maud', title: 'The word I wanted', worth: 35,
        ask: 'It’s four letters long, dear. It isn’t any of these, but every one of these has two of its letters, and in the right places, too. Oh, it’s on the tip of my tongue.',
        spec: {
          kind: 'answer', type: 'word', answer: 'lamp', letters: 'dyjuneh', ask: 'Which word did Maud come in for?', w: 340, h: 138,
          svg: rect(0, 0, 340, 138, '#c9b48e') + [['LADY', 86, 38, -3], ['JUMP', 246, 36, 2.5], ['NAME', 92, 100, 2], ['LEAP', 252, 102, -2]].map(function (c) { return '<g transform="rotate(' + c[3] + ' ' + c[1] + ' ' + c[2] + ')">' + rect(c[1] - 66, c[2] - 23, 132, 46, '#fbf6e8', 'rx="3" stroke="#b39b6d"') + c[0].split('').map(function (q, i) { return text(c[1] - 45 + i * 30, c[2] + 9, q, 25, INK, 'font-weight="700"'); }).join('') + '</g>'; }).join('')
        },
        hints: ['Look at one place at a time. Which letter stands first in two of the words?', 'The first letter is the L of LADY and LEAP. The last is the P of JUMP and LEAP.', 'LADY gives its first two letters, JUMP its last two.'],
        done: 'Lamp! I came in to light the lamp. That was on Tuesday.', why: 'L is right in LADY and LEAP, A in LADY and NAME, M in JUMP and NAME, P in JUMP and LEAP: two in every word.'
      }
    ],

    // ================================================================ The Linden Line
    linden: [
      {
        id: 'knight', by: 'emil', title: 'The long way round', worth: 35,
        ask: 'He starts in the corner, and he won’t set foot on my two pawns. Everywhere else he can get to, sooner or later. But there is one square that takes him longer than all the others.',
        spec: { kind: 'answer', type: 'spot', w: 340, h: 200, svg: board(), spots: boardSpots(), answer: 's' + BOARD.last, near: boardNear(), ask: 'Which square does the knight get to last?' },
        hints: ['A knight goes two squares one way and one to the side. From the corner that leaves him two squares to go to, and a pawn is on one of them.', 'Write a 1 on every square he can reach in one move, then a 2 on every new one he can reach from there, and go on.', 'It’s in the bottom row, and it takes him six moves.'],
        done: 'Six moves to go three squares. I have known men like that. Some of them got there.', why: 'Number the squares by how many moves he needs, one step at a time. Every square has a number of five or less, except one.'
      },
      {
        id: 'stops', by: 'pavel', title: 'Three stops', worth: 25,
        ask: 'Three stops. At every one of them half of my passengers get off, and two new ones get on. I come to the end of the line with five.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 12, unit: 'passengers', ask: 'How many did Pavel set out with?', w: 340, h: 140,
          svg: rect(0, 0, 340, 140, '#bfccd4') + rect(0, 112, 340, 28, '#8a949a') + line('M0 118H340M0 130H340', '#5b646a', 2) + line('M0 14H340', '#4a5358', 1.6) + line('M160 14l14 18M190 14l-14 18', INK, 2) + rect(70, 32, 210, 76, '#a8332e', 'rx="8" ' + EDGE) + rect(70, 74, 210, 10, '#ecd9b4') + [84, 122, 160, 198, 236].map(function (x) { return rect(x, 42, 30, 28, '#f6e7b8', 'rx="2" ' + EDGE); }).join('') + rect(228, 86, 30, 18, '#7d2420', 'rx="2"') + circ(175, 94, 9, '#ecd9b4', EDGE) + text(175, 99, '4', 13, INK, 'font-weight="700"') + [110, 236].map(function (x) { return circ(x, 112, 10, '#3a3f42', EDGE) + circ(x, 112, 3, '#9aa3a7'); }).join(''),
          near: { 6: 'That’s how many there were as he came to the last stop.', 8: 'That’s how many there were after the first stop.', 5: 'That’s how many he ended with.' }
        },
        hints: ['Go back along the line, from the end to the start.', 'Five at the end. Before the last two got on there were three, and that was half.', 'So there were six before the last stop. Take off two and double it, once for each stop.'],
        done: 'Twelve. And not one of them said good morning.', why: 'Backward: 5 less 2 is 3, doubled is 6. Less 2 is 4, doubled is 8. Less 2 is 6, doubled is 12.'
      },
      {
        id: 'lamp', by: 'sasha', title: 'One lamp', worth: 40,
        ask: 'Four people have to get over the weir at night. It holds two at a time, and there’s one lamp, so somebody always has to bring it back. Two of them walk at the pace of the slower one. In sixteen minutes the patrol is back.',
        spec: {
          kind: 'ferry', look: 'lamp', seats: 2, times: { runner: 1, me: 2, doctor: 4, colonel: 9 }, limit: 16, unit: 'minutes', banks: ['This side', 'The far side'], boat: 'Cross', boatName: 'With the lamp', water: '#4d6470',
          who: [
            { id: 'runner', name: 'The runner', svg: face('#cfe3dc', path('M11 15c2-9 16-9 18 0z', '#2f6f5f'), '#edc7a4', '#2f6f5f') },
            { id: 'me', name: 'Sasha', svg: face('#efe0bd', path('M10 15c1-8 18-9 20-1l4 1H10z', '#6b5a48'), '#e8bd98', '#7a6248') },
            { id: 'doctor', name: 'The doctor', svg: face('#d5dcec', path('M12 14c2-7 14-7 16 0-4-3-12-3-16 0z', '#b9b9bd') + circ(17, 18, 2.6, 'none', 'stroke="#2b332f" stroke-width="1.1"') + circ(23, 18, 2.6, 'none', 'stroke="#2b332f" stroke-width="1.1"'), '#f0d0b2', '#4d5f86') },
            { id: 'colonel', name: 'The old colonel', svg: face('#ead2cc', path('M10 14h20l-2-6H12z', '#6d3a35') + line('M15 22q5 3 10 0', '#f4f1ea', 3), '#e3b795', '#6d3a35') }
          ]
        },
        hints: ['The two slowest cost least when they go together.', 'Then somebody quick has to be on the far side already, to bring the lamp back.', 'Sasha and the runner first, and the runner back. Then the doctor and the colonel, and Sasha back.'],
        done: 'Sixteen, on the dot. The colonel said we could have done it in fifteen. He says that about everything.', why: 'Over: 2. Back: 1. The two slow ones: 9. Back with Sasha, who waited there: 2. Over: 2. That makes 16. If the runner walks everybody over, it takes 17.'
      }
    ],

    // ================================================================ The Aurelia Express
    aurelia: [
      {
        id: 'tunnel', by: 'ruth', title: 'Into the dark', worth: 25,
        ask: 'She’s two hundred and forty meters long, from the buffers to the tail lamp, and she’s doing twenty meters a second. I’ve written it down. The tunnel up ahead is three hundred and sixty. I like to know how long I shall have to stop reading.',
        spec: {
          kind: 'answer', type: 'number', max: 999, answer: 30, unit: 'seconds', ask: 'From the engine going in to the tail lamp coming out: how long?', w: 340, h: 140,
          svg: rect(0, 0, 340, 140, '#c7d3d8') + path('M128 104V60c20-34 60-46 96-46s80 12 112 40v50z', '#7f8f86', EDGE) + rect(0, 104, 340, 36, '#b9a98a') + line('M0 106H340', '#4b4335', 3) + rect(134, 68, 206, 36, '#39423e') + path('M134 104V82a14 14 0 0 1 14-14h6v36z', '#20272a') + [6, 34, 62].map(function (x) { return rect(x, 82, 26, 18, '#7d2b34', 'rx="2" ' + EDGE) + rect(x + 4, 86, 18, 6, '#f2dc9a'); }).join('') + rect(90, 80, 30, 20, '#2f4f46', 'rx="3" ' + EDGE) + rect(108, 70, 6, 12, '#2f4f46', EDGE) + [12, 26, 40, 54, 68, 82, 98, 112].map(function (x) { return circ(x, 102, 3.6, INK); }).join('') + line('M6 122H120M6 118v8M120 118v8', INK, 1.6) + text(63, 135, '240 m', 11.5, INK, 'font-weight="700"') + line('M134 122H334M134 118v8M334 118v8', INK, 1.6) + text(234, 135, '360 m', 11.5, INK, 'font-weight="700"'),
          near: { 18: 'By then the engine is out. The rest of the train is still in the dark.', 12: 'That’s how long she takes to pass a man standing still.', 6: 'That’s how long the whole train is inside, end to end.' }
        },
        hints: ['When the engine comes out at the far end, where is the tail lamp?', 'The engine has to go the whole length of the tunnel, and then the whole length of the train.', '360 and 240 make 600 meters, at twenty meters a second.'],
        done: 'Thirty seconds. That’s long enough to think of someone and short enough to stop.', why: 'The engine runs 360 meters to the end of the tunnel and 240 more before the last carriage is out: 600 meters at 20 a second.'
      },
      {
        id: 'trolley', by: 'casimir', title: 'The tea trolley', worth: 35,
        ask: 'The trolley goes out on the stroke, whatever else happens on this train. And look at it. Somebody has packed my galley like a hatbox.',
        spec: {
          kind: 'blocks', rows: ['.ee.a.', '.hhfab', 'CC.fab', '..dfgg', '..d.cc', '..d...'], goal: { id: 'C', x: 4, y: 2 }, door: 'e', startText: 'Get the trolley out of the door. Everything slides, nothing turns.',
          looks: { C: { c: '#d08a3c', label: 'Tea' }, a: { c: '#7f9aa3' }, b: { c: '#8d7a63' }, c: { c: '#8b9f7a' }, d: { c: '#7f9aa3' }, e: { c: '#8b9f7a' }, f: { c: '#8d7a63' }, g: { c: '#7f9aa3' }, h: { c: '#8d7a63' } }
        },
        hints: ['Look at what is in the trolley’s way, and then at what is in the way of that.', 'The two tall ones on the right have to leave the trolley’s row, one upward or downward each.', 'Make room at the bottom first: slide the low crates there to the left.'],
        done: 'On the stroke. You may have the first cup, and nobody will ever know.', why: 'Each crate can only go along its own line, so the way out is worked backward: free the trolley’s row, then the place where the last crate has to go.'
      },
      {
        id: 'squares', by: 'lotte', title: 'Five into four', worth: 35,
        ask: 'My class does this one with matches. There are five squares. Move three matches, and no more, and leave exactly four, all of them the same size, with no match left over. They’re nine years old. Take your time.',
        spec: { kind: 'matches', w: 340, h: 196, slots: GRID.slots, on: GRID.of([0, 1, 2, 3, 7]), moves: 3, goals: [GRID.of([0, 2, 5, 7])] },
        hints: ['Count the matches first. If four squares have no side in common, how many do they need?', 'Sixteen: just as many as there are. So in the end no two squares may share a side. They can only touch at the corners.', 'Leave the first and the third of the row as they are, and the one below on the right.'],
        done: 'Good. You may clean the blackboard.', why: 'There are sixteen matches, and four squares that share no side need exactly sixteen. So the squares have to touch only at their corners, like the dark squares on a chessboard.'
      }
    ],

    // ================================================================ The Salt Vigil
    vigil: [
      {
        id: 'eels', by: 'tobit', title: 'Two thieves', worth: 25,
        ask: 'One night I’d two thieves at my trap. The first took half of my eels, and one more for his trouble. The second took half of what he’d left, and one more. In the morning there were three. They looked ashamed of themselves.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 18, unit: 'eels', ask: 'How many had Tobit caught?', w: 340, h: 130,
          svg: rect(0, 0, 340, 130, '#5d6b68') + path('M0 88q42 -8 85 0t85 0t85 0t85 0V130H0z', '#46534f') + path('M92 52c26-20 118-20 148 0l14 14-14 14c-30 20-122 20-148 0z', '#b39461', EDGE) + line('M110 44c10 14 10 30 0 44M138 38c10 18 10 38 0 56M168 36c10 20 10 40 0 60M198 38c10 18 10 38 0 56M226 46c8 12 8 28 0 40M94 60h152M94 72h152', '#6f5733', 2) + line('M122 66q12 -12 24 0t24 0', '#23302e', 7) + line('M150 78q12 -10 24 0t24 0', '#2f3f3a', 7) + line('M170 60q10 -9 20 0t20 0', '#23302e', 6) + line('M254 66q30 -20 62 -46', '#8a7a55', 2.4) + line('M20 104q14 -6 28 0M280 112q14 -6 28 0M130 114q12 -5 24 0', '#7f8f8b', 2),
          near: { 12: 'That’s if they’d only taken half. Each of them took one more.', 8: 'That’s how many the first thief left.', 14: 'He took the half first, and then one more.' }
        },
        hints: ['Begin with the three that were left, and give the second thief’s back to the trap.', 'He took half and one more. So with the one put back there were four, and that was half.', 'Eight, then, when he came. Do it once more for the first thief.'],
        done: 'Eighteen. I knew them both. I never said.', why: 'Backward: 3 and 1 make 4, and that was half of 8. Then 8 and 1 make 9, and that was half of 18.'
      },
      {
        id: 'candles', by: 'dorcas', title: 'Two candles', worth: 35,
        ask: 'Two candles of a height. The tallow one’s gone in four hours, the wax one in six. I lit them together. When I looked in again, the wax stood just twice as tall as the tallow.',
        spec: {
          kind: 'answer', type: 'number', max: 9, answer: 3, unit: 'hours', ask: 'How long had they been burning?', w: 340, h: 150,
          svg: rect(0, 0, 340, 150, '#37312d') + circ(118, 48, 44, '#f0b04a', 'opacity=".14"') + circ(222, 48, 44, '#f0b04a', 'opacity=".14"') + rect(0, 122, 340, 28, '#5b4636') + [[118, '#d9c79a', '4 h'], [222, '#f4ecd8', '6 h']].map(function (c) { return rect(c[0] - 10, 52, 20, 66, c[1], 'rx="2" stroke="#1c1815" stroke-width="1.400"') + line('M' + c[0] + ' 52v-6', '#1c1815', 2) + path('M' + c[0] + ' 26c7 9 8 13 5 18a6 6 0 0 1-10 0c-3-5-2-9 5-18z', '#f6c35a') + path('M' + (c[0] - 20) + ' 122c0-6 6-6 20-6s20 0 20 6z', '#8a7a55', 'stroke="#1c1815" stroke-width="1.400"') + text(c[0], 142, c[2], 13, '#efe3c6', 'font-weight="700"'); }).join(''),
          near: { 2: 'After two hours there’s half of the tallow and two thirds of the wax.', 4: 'After four hours there is no tallow at all.', 1: 'After one hour there’s hardly a difference to see.' }
        },
        hints: ['Take a height that four and six both go into, such as twelve inches.', 'Then the tallow loses three inches in an hour, and the wax two.', 'After an hour: nine and ten. After two: six and eight. One more.'],
        done: 'Three hours. Long enough for anybody to have been anywhere.', why: 'After three hours a quarter of the tallow is left, and half of the wax.'
      },
      {
        id: 'banks', by: 'tansy', title: 'The bank-walker', worth: 30,
        ask: 'There’s a man walks the banks at night. All of them, and never one of them twice, or the water follows him home. Nobody’s seen where he starts. I drew it.',
        spec: {
          kind: 'trace', w: 340, h: 236, pts: [[52, 178, 'Inn'], [170, 34, 'Chapel'], [288, 178, 'Weir'], [58, 78, 'Hut'], [170, 122], [282, 78, 'Mere'], [170, 208]],
          lines: [[0, 3], [3, 1], [1, 5], [5, 2], [2, 6], [6, 0], [3, 4], [4, 5], [0, 4], [4, 2], [3, 5, 22]],
          svg: rect(0, 0, 340, 236, '#53625f', 'rx="10"') + line('M20 40q10 -5 20 0M296 34q10 -5 20 0M96 150q10 -5 20 0M224 150q10 -5 20 0M112 60q8 -4 16 0M20 220q10 -5 20 0M296 220q10 -5 20 0', '#6f807b', 2) + [[52, 206, 'Inn'], [170, 18, 'Chapel'], [288, 206, 'Weir'], [34, 62, 'Hut'], [306, 62, 'Mere']].map(function (p) { return text(p[0], p[1], p[2], 13, '#eaf2ef', 'font-weight="600"'); }).join('')
        },
        hints: ['Count the banks that meet at each place. Wherever he passes through, he needs one to come by and one to go by.', 'So a place with an odd number of banks can only be where he starts, or where he stops.', 'There are two of those: the inn and the weir.'],
        done: 'The inn or the weir. I thought so. I’m not going to look, though.', why: 'Three banks meet at the inn, and three at the weir. Everywhere else it is two or four. So he starts at one of them and ends at the other.'
      }
    ],

    // ================================================================ Dead Air
    deadair: [
      {
        id: 'groove', by: 'teddy', title: 'Seventy-eight', worth: 20,
        ask: 'Here’s one that’s been round the building twice. This record turns seventy-eight times a minute, and this side of it plays for three minutes and twenty seconds.',
        spec: {
          kind: 'answer', type: 'number', max: 999, answer: 1, ask: 'How many grooves are there on this side?', w: 340, h: 150,
          svg: rect(0, 0, 340, 150, '#6d3a35') + circ(150, 75, 66, '#1f1d1f') + [60, 53, 46, 39, 32].map(function (r) { return circ(150, 75, r, 'none', 'stroke="#4a4648" stroke-width="1.200"'); }).join('') + path('M150 75L104 28A66 66 0 0 1 122 15z', '#fff', 'opacity=".12"') + circ(150, 75, 23, '#d9a441') + text(150, 72, '78', 12, INK, 'font-weight="700"') + line('M138 82h24', INK, 1.4) + circ(150, 77, 2.4, '#1f1d1f') + line('M262 24L250 70L204 96', '#d8d2c4', 6) + path('M194 90l16 -4 6 12 -16 6z', '#d8d2c4', EDGE) + circ(262, 24, 11, '#8f8a7c', EDGE),
          near: { 260: 'That’s how many times it goes round. It isn’t what he asked.', 78: 'That’s in a minute, and it’s how often it turns.', 234: 'You’ve forgotten the twenty seconds. But that isn’t what he asked, either.' }
        },
        hints: ['It isn’t arithmetic.', 'Think of the needle. Does anybody ever lift it while the record plays?', 'It goes down once, at the edge, and it follows one thing all the way to the middle.'],
        done: 'One! One long groove, all the way in to the middle. It cost me a dollar to find out.', why: 'The record goes round 260 times, but the needle never leaves the groove: it is a single spiral.'
      },
      {
        id: 'grocer', by: 'winnie', title: 'A line of music', worth: 25,
        ask: 'My first teacher never wrote a shopping list in her life. She sent me to the grocer with a line of music. The top row is the one she taught me from.',
        spec: { kind: 'answer', type: 'word', answer: 'cabbage', letters: 'dfcega', ask: 'What did she want from the grocer?', w: 340, h: 210, svg: music() },
        hints: ['The top row has the name under every note. Find the same notes in the row below.', 'The first one sits on a little line of its own, under the others. That’s a C.', 'The third and the fourth are the same: B, on the middle line.'],
        done: 'Cabbage. It’s a very sad little tune, if you play it slowly.', why: 'C, A, B, B, A, G, E.'
      },
      {
        id: 'wrappers', by: 'pruitt', title: 'Something for nothing', worth: 30,
        ask: 'Send us four Honey Drop wrappers and we’ll send you a Honey Drop. People love a thing they get for nothing. A boy in Ohio bought sixteen, and he knew his arithmetic.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 21, unit: 'drops', ask: 'How many did he get to eat, all told?', w: 340, h: 120,
          svg: rect(0, 0, 340, 120, '#f0dfb2') + [34, 78, 122, 166].map(function (x) { return path('M' + (x - 17) + ' 48l9 6h16l9-6-3 12 3 12-9-6h-16l-9 6 3-12z', '#e9c46a', EDGE) + circ(x, 60, 7, 'none', 'stroke="#a86f1c" stroke-width="1.400"'); }).join('') + line('M202 60h34M228 52l9 8-9 8', INK, 3) + path('M262 46l12 8h28l12-8-4 14 4 14-12-8h-28l-12 8 4-14z', '#d08a3c', EDGE) + '<ellipse cx="288" cy="60" rx="15" ry="11" fill="#f6b73c" ' + EDGE + '/>' + line('M280 56q6 -4 12 -2', '#fff', 2),
          near: { 20: 'And the four he was sent? Those came in wrappers, too.', 4: 'That’s the first lot he got for nothing.', 16: 'That’s how many he paid for.', 5: 'That’s how many he got for nothing. He ate the others as well.' }
        },
        hints: ['Sixteen drops leave sixteen wrappers.', 'Sixteen wrappers are worth four drops. And then he has four more wrappers.', 'Sixteen, and four, and one.'],
        done: 'Twenty-one. We had to let the copywriter go.', why: '16 bought, 4 for their wrappers, and 1 more for the wrappers of those four. One wrapper is left, and nobody sends anything for that.'
      }
    ],

    // ================================================================ The Beacon
    beacon: [
      {
        id: 'gulls', by: 'rook', title: 'Two rocks', worth: 35,
        ask: 'There are gulls on the west rock and gulls on the east rock. If two fly over from west to east, there are as many on the one as on the other. If two fly from east to west instead, there are three times as many on the west rock. Quick, before they do it.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 10, unit: 'gulls', ask: 'How many are on the west rock now?', w: 340, h: 136,
          svg: rect(0, 0, 340, 136, '#8fa3ab') + rect(0, 96, 340, 40, '#4f6a72') + path('M22 104c10-34 26-52 50-54s44 14 62 54z', '#5a5f5c', EDGE) + path('M206 104c12-26 26-40 50-42s44 12 60 42z', '#5a5f5c', EDGE) + path('M46 74c8-14 18-20 30-20s20 6 26 14c-18-6-36-4-56 6z', '#e8ebe6', 'opacity=".8"') + line('M10 110q12 -6 24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0', '#a9bdc2', 1.8) + gull(150, 34, 1.2) + gull(182, 48, 1) + line('M136 62h66M194 56l8 6-8 6', '#f7f8f6', 2, 'stroke-dasharray="5 5"') + text(78, 94, 'WEST', 12, '#e8ebe6', 'font-weight="700"') + text(262, 94, 'EAST', 12, '#e8ebe6', 'font-weight="700"'),
          near: { 6: 'That’s the east rock.', 8: 'That’s how many there’d be on each after the first two flew.', 12: 'That’s how many there’d be if two came over from the east.' }
        },
        hints: ['If two leaving makes them even, how many more are there on the west rock to begin with?', 'Four more. When two come over from the east, there are eight more on the west rock.', 'And that is three times what is left on the east rock: so eight is two times what is left there.'],
        done: 'Ten. There were ten. Now there are none, of course.', why: 'The west rock has 4 more than the east. If two come over from the east it has 8 more, and that is three times as many: 12 and 4. Put the two back: 10 and 6.'
      },
      {
        id: 'rungs', by: 'jory', title: 'Rungs', worth: 20,
        ask: 'There’s the Gannet, lying at the stage with a ladder over her side. Ten rungs, a foot apart, and the lowest one’s just touching the water. The tide’s making six inches every half hour.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 0, unit: 'rungs', ask: 'How many will be under water in two hours?', w: 340, h: 150,
          svg: rect(0, 0, 340, 150, '#b9c8cc') + path('M36 42h250c-6 34-22 58-52 66H92C62 100 42 76 36 42z', '#34608f', EDGE) + line('M36 50h249', '#f2efe4', 3) + rect(196, 14, 54, 28, '#ecd9b4', 'rx="3" ' + EDGE) + rect(204, 20, 16, 12, '#7fa3b0', EDGE) + rect(226, 20, 16, 12, '#7fa3b0', EDGE) + line('M124 34V100M150 34V100', '#7a5230', 4) + line('M124 44h26M124 55h26M124 66h26M124 77h26M124 88h26M124 99h26', '#7a5230', 3.4) + rect(0, 100, 340, 50, '#5f858c') + line('M0 102q14 -7 28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0t28 0', '#dbe8e8', 2) + text(96, 82, 'GANNET', 12, '#f2efe4', 'font-weight="700"'),
          near: { 2: 'They would be, if the ladder were made fast to the rock.', 1: 'Two feet is two rungs, if it’s feet you’re counting.', 4: 'Six inches each half hour makes two feet, not four. And have another look at what the ladder hangs on.' }
        },
        hints: ['Two feet of water. That’s the easy part.', 'What is the ladder fixed to?', 'What does a boat do when the water comes up?'],
        done: 'None. She’s a boat. Up she goes, and her ladder with her. You’d be surprised how many Board men have reached for a pencil.', why: 'The boat rises with the tide, so the lowest rung goes on just touching the water.'
      },
      {
        id: 'flashes', by: 'hallam', title: 'Three lights', worth: 30,
        ask: 'The Board puts this to every man who applies. From the lamp room you can see three other lights. One flashes every eight seconds, one every twelve, one every fifteen. They have just flashed together.',
        spec: {
          kind: 'answer', type: 'number', max: 1999, answer: 120, unit: 'seconds', ask: 'How long until they do it again, all three?', w: 340, h: 130,
          svg: rect(0, 0, 340, 130, '#1f2d3a') + rect(0, 92, 340, 38, '#16202a') + [[62, 8], [172, 12], [280, 15]].map(function (l) { return path('M' + l[0] + ' 46L' + (l[0] - 56) + ' 20v34zM' + l[0] + ' 46l56 -26v34z', '#f6d98a', 'opacity=".28"') + circ(l[0], 46, 16, '#f6d98a', 'opacity=".35"') + circ(l[0], 46, 6, '#fff2c4') + path('M' + (l[0] - 7) + ' 92l3-38h8l3 38z', '#d9d4c6') + text(l[0], 116, l[1] + ' s', 14, '#f0e6c8', 'font-weight="700"'); }).join(''),
          near: { 24: 'The first two do. The third is early.', 60: 'Twelve and fifteen agree by then. Eight doesn’t.', 35: 'Adding them up won’t help. Try the times at which each one flashes.', 40: 'Eight goes into it, but neither of the others does.', 240: 'They will, but that isn’t the first time.', 360: 'They will, but that isn’t the first time.', 1440: 'They will, but that isn’t the first time.' }
        },
        hints: ['You want the first number that eight, twelve and fifteen all go into.', 'Twelve and fifteen first meet at sixty. Does eight go into that?', 'Sixty won’t do. Try twice that.'],
        done: 'One hundred and twenty. Most of them say sixty, and get posted to a very small island.', why: '12 and 15 meet at 60, then at 120. 8 goes into 120 fifteen times.'
      }
    ],

    // ================================================================ Station 4
    numbers: [
      {
        id: 'boats', by: 'tova', title: 'Lonely boat', worth: 25,
        ask: 'I drew all the boats two times, so none of them has to be alone. But I forgot one.',
        spec: { kind: 'answer', type: 'spot', w: 340, h: 206, svg: boats(), spots: BOATS.map(function (b, i) { var p = boatAt(i); return { id: 'b' + i, x: p[0], y: p[1], r: 32, label: 'Boat ' + (i + 1) }; }), answer: 'b5', ask: 'Which boat is there only once?' },
        hints: ['Look at four things: the color, the stripes, the flag, and how many round windows.', 'It’s a blue one.', 'It has three windows and no stripes, and its flag points to the right.'],
        done: 'That one. I’ll draw it another one tomorrow. A big one.', why: 'Every other boat has a twin with the same color, sail, flag and windows.'
      },
      {
        id: 'stamps', by: 'dagny', title: 'Fives and eights', worth: 40,
        ask: 'I’ve nothing in the drawer but fives and eights, and plenty of both. Most letters I can stamp to the penny. Some I can’t.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 27, near: stampNear(), ask: 'What’s the highest postage that Dagny can’t make?', w: 340, h: 124,
          svg: rect(0, 0, 340, 124, '#7d8f8a') + rect(24, 22, 170, 86, '#f7f1e2', EDGE) + line('M44 62h70M44 76h90M44 90h54', '#8f8a7c', 2) + line('M150 34h32v26h-32z', '#b9ae93', 1.6, 'stroke-dasharray="3 3"') + [[232, 5, '#a8332e', -5], [288, 8, '#34608f', 4]].map(function (s) { return '<g transform="rotate(' + s[3] + ' ' + s[0] + ' 64)">' + rect(s[0] - 22, 36, 44, 56, '#fbf8ee', 'stroke="#2b332f" stroke-width="1.600" stroke-dasharray="3 2"') + rect(s[0] - 17, 41, 34, 46, s[2]) + text(s[0], 73, s[1], 25, '#fff', 'font-weight="700"') + '</g>'; }).join('')
        },
        hints: ['Go up from one, and mark every number you can make.', 'Once you can make five numbers in a row, you can make everything after them: just add a five.', '28, 29, 30, 31 and 32 can all be made.'],
        done: 'Twenty-seven. I wrote to him anyway. I put on twenty-eight.', why: '28 to 32 can all be made, and from there on you only have to add fives. 27 can’t: take away none, one, two or three eights, and 27, 19, 11 or 3 is left, and none of those is made of fives.'
      },
      {
        id: 'locker', by: 'edda', title: 'Five wrong tries', worth: 40,
        ask: 'Somebody forgot the number of the instrument locker. He wrote down five tries, and what was right about each. He never got it open. I did.',
        spec: {
          kind: 'answer', type: 'number', max: 999, answer: 356, ask: 'What is the number?', w: 340, h: 206,
          svg: tries([['342', 'One right, and in its place'], ['867', 'One right, but in the wrong place'], ['537', 'Two right, both in the wrong place'], ['270', 'None right'], ['832', 'One right, but in the wrong place']]),
          near: { 342: 'He tried that one.', 867: 'He tried that one.', 537: 'He tried that one.', 270: 'He tried that one.', 832: 'He tried that one.' }
        },
        hints: ['Begin with the try that had nothing right: 2, 7 and 0 are out, everywhere.', 'So in 537 the two right ones are the 5 and the 3, and neither is where he put it.', 'In 342 the 3 has its place: it comes first. The 5 isn’t first, so it’s in the middle or at the end.'],
        done: 'Three, five, six. He was a careful man. He only never read his own notes.', why: '2, 7 and 0 are out. So 5 and 3 are in, and 3 comes first. In 832 the 3 is the one that’s right, so 8 is out, and 867 leaves the 6. It isn’t in the middle, so it comes last.'
      }
    ],

    // ================================================================ A Perfect Likeness
    likeness: [
      {
        id: 'buckets', by: 'pim', title: 'Four buckets', worth: 30,
        ask: 'If you turn the crank the way of the arrow, three of the buckets go down and one comes up. It isn’t built yet. I’ve only drawn it.',
        spec: {
          kind: 'answer', type: 'spot', w: 340, h: 200, svg: buckets(), answer: 'C', ask: 'Which bucket comes up?',
          spots: DRUMS.map(function (d, i) { return { id: 'ABCD'.charAt(i), x: [92, 166, 228, 292][i] + (d[1] === 'l' ? -18 : 18), y: 152, r: 24, label: 'Bucket ' + 'ABCD'.charAt(i) }; }),
          near: { A: 'That drum goes the way of the crank, and the rope runs off its right side: down.', B: 'The crossed belt turns this drum the other way. On its left side the rope runs down.', D: 'There’s another crossed belt before that one, so it turns the way of the crank again.' }
        },
        hints: ['A belt that runs straight turns both its wheels the same way. A crossed one turns them opposite ways.', 'Go from the crank to the right, and draw an arrow on every drum.', 'The first and the last drum turn like the crank. The two in the middle turn against it.'],
        done: 'Yes! So that’s where the water has to go.', why: 'The crossed belts turn the second and third drum against the crank. On a drum that turns to the left, the rope on the right side is wound up, and that’s bucket C.'
      },
      {
        id: 'plates', by: 'isabeau', title: 'One sheet of brass', worth: 35,
        ask: 'One sheet of brass, five plates, and not a scrap left over. All five of them the same shape, and every one with a rivet in it. Go on. I did it before breakfast.',
        spec: { kind: 'divide', rows: ['##A.##', '##..##', '..A...', '.A...A', '##..##', '##.A##'], parts: 5, each: 'A', marks: { A: { label: 'a rivet', svg: circ(12, 12, 6.4, '#d9a441', 'stroke="#6b4a14" stroke-width="1.400"') + circ(10, 10, 1.8, '#fbe9bd') } } },
        hints: ['Twenty squares, five plates: four squares each.', 'Start at the ends of the arms. There isn’t much choice there.', 'The plate in the middle is the one that has to fit what the four others leave.'],
        done: 'Not a scrap. Do you want a job?', why: 'Each arm of the cross can only be cut in a few ways, and only one of them leaves a middle of the same shape with a rivet in it.'
      },
      {
        id: 'mirror', by: 'tolley', title: 'The clock in the glass', worth: 25,
        ask: 'I pass the long mirror on my round, and I see the big clock in it, behind me. There’s no numbers on it, only the marks. This is what it looked like in the glass, just now.',
        spec: {
          kind: 'answer', type: 'choice', cols: 2, answer: '340', ask: 'What time was it really?', w: 340, h: 160,
          options: [{ id: '820', label: '8:20' }, { id: '340', label: '3:40' }, { id: '420', label: '4:20' }, { id: '940', label: '9:40' }],
          svg: rect(0, 0, 340, 160, '#4a3a4f') + rect(82, 6, 176, 150, '#c99a4b', 'rx="8" ' + EDGE) + rect(92, 15, 156, 132, '#a9bcc0', 'rx="4" ' + EDGE) + path('M92 60L140 15h26L92 88z', '#fff', 'opacity=".22"') + clockFace(170, 81, 54, 250, 120) + path('M206 147L248 104v24l-20 19z', '#fff', 'opacity=".16"'),
          near: { 820: 'That’s what the glass says.', 420: 'The long hand isn’t where it looks, either. In a mirror, right is left.', 940: 'Have another look at the short hand: it’s well past the middle, on its way to the next mark.' }
        },
        hints: ['A mirror swaps left and right. Up stays up, and down stays down.', 'The long hand looks as if it were on the four. So really it’s on the eight.', 'The short hand looks as if it were a little past the eight. So really it’s a little before the four.'],
        done: 'Twenty to four. Then I’m late for my own rounds.', why: 'Seen in a mirror, every hour changes places with the one across from it: 4 with 8, 3 with 9. So twenty past eight in the glass is twenty to four.'
      }
    ],

    // ================================================================ Eyes and Hands
    practice: [
      {
        id: 'labels', by: 'mabel', title: 'Three wrong labels', worth: 25,
        ask: 'Three boxes: gloves, scarves, and some of each. Every one of them has the wrong label on it. I did that myself, for practice. You may put your hand into one box, without looking, and take out one thing.',
        spec: {
          kind: 'answer', type: 'choice', answer: 'both', ask: 'Which box do you reach into, to put all three right?', w: 340, h: 118,
          options: [{ id: 'gloves', label: 'The one that says GLOVES' }, { id: 'scarves', label: 'The one that says SCARVES' }, { id: 'both', label: 'The one that says GLOVES AND SCARVES' }],
          svg: rect(0, 0, 340, 118, '#6b5a48') + rect(0, 92, 340, 26, '#3f3027') + [[60, 'GLOVES'], [170, 'SCARVES'], [280, 'GLOVES +', 'SCARVES']].map(function (b) { return path('M' + (b[0] - 44) + ' 34l8-12h72l8 12z', '#d8b98a', EDGE) + rect(b[0] - 44, 34, 88, 60, '#c9a26c', EDGE) + rect(b[0] - 33, 46, 66, 34, '#fbf6e8', 'stroke="#8f7a55"') + (b[2] ? text(b[0], 60, b[1], 10.5, INK, 'font-weight="700"') + text(b[0], 73, b[2], 10.5, INK, 'font-weight="700"') : text(b[0], 67, b[1], 11.5, INK, 'font-weight="700"')); }).join(''),
          near: { gloves: 'Say a scarf comes out. Is it the box of scarves, or the box with some of each?', scarves: 'Say a glove comes out. Is it the box of gloves, or the box with some of each?' }
        },
        hints: ['Every label is wrong. That tells you something about a box before you open it.', 'In one of the boxes, a single thing is enough to tell you what all the rest of it is.', 'The box that says it has some of each hasn’t. So whatever comes out, it’s full of those.'],
        done: 'You’ll do. The last one opened all three and tried on a hat.', why: 'That box holds only one kind, so one thing tells you which. Say it’s gloves: then the box that says SCARVES can’t be scarves or gloves, so it’s some of each, and the last one is scarves.'
      },
      {
        id: 'buns', by: 'gus', title: 'The bag of buns', worth: 25,
        ask: 'Mabel had a bag of buns. She gave Biscuit half of them, and half a bun. She gave me half of what was left, and half a bun. Then there was one, and she ate it. And nobody cut a bun. I’d have seen the crumbs.',
        spec: {
          kind: 'answer', type: 'number', max: 99, answer: 7, unit: 'buns', ask: 'How many were in the bag?', w: 340, h: 124,
          svg: rect(0, 0, 340, 124, '#cdb58c') + rect(0, 96, 340, 28, '#8a6844') + path('M112 100V34l8-7 8 7 8-7 8 7 8-7 8 7 8-7 8 7 8-7 8 7v66z', '#e9dcc0', EDGE) + line('M130 50v36M170 46v44', '#cbb992', 1.6) + path('M232 98c-10 0-14-6-12-14 4-14 14-18 28-18s24 4 28 18c2 8-2 14-12 14z', '#d08a3c', EDGE) + line('M238 74q10 -6 20 0M234 84q14 -7 28 0', '#fbe9bd', 2.4) + [[60, 96], [72, 99], [84, 95]].map(function (c) { return circ(c[0], c[1], 1.8, '#e9c46a'); }).join(''),
          near: { 4: 'Half of four and half a bun is two and a half. Somebody would have had to cut one.', 6: 'Half of six and half a bun is three and a half. Somebody would have had to cut one.', 3: 'That’s how many there were when it was Gus’s turn.', 8: 'Half of eight and half a bun is four and a half. Somebody would have had to cut one.' }
        },
        hints: ['It has to be an odd number: half of an odd number has a half in it already.', 'Begin at the end, with one bun. Put half a bun back, and double it.', 'One and a half, doubled, is three. Do that once more.'],
        done: 'Seven. Biscuit had four of them. He’s never been sorry.', why: 'Backward: 1 and a half, doubled, is 3. 3 and a half, doubled, is 7. So Biscuit got four, Gus got two, and Mabel had the last.'
      }
    ]
  };

  var api = {
    of: function (id) { return ALL[id] || null; }, all: ALL,
    _: { BOARD: BOARD, knightMoves: knightMoves, GRID: GRID, RINGS: RINGS, BOATS: BOATS, drumWays: drumWays }
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersRiddles = api;
})(typeof window !== 'undefined' ? window : null);
