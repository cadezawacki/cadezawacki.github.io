/* Headless checks for the Keepers tools panel (pure logic only: calculator,
 * sketches, transforms, calendar, clock, codes).
 * Not loaded by the app. Run: node txt/widgets/keepers/keepers-tools.test.js */
'use strict';
var assert = require('assert');
var T = require('./keepers-tools.js');
var P = T._pure;

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

test('loads without a DOM and exposes the public API', function () {
  assert.strictEqual(typeof T.mount, 'function');
  assert.strictEqual(typeof T.sketchBytes, 'function');
  assert.strictEqual(typeof T.simplify, 'function');
  assert.strictEqual(typeof T.sketchSvg, 'function');
  assert.strictEqual(T.MAX_BYTES, 14000);
  assert.deepStrictEqual(T.tools.map(function (t) { return t.id; }), ['scratchpad', 'calculator', 'whiteboard', 'image', 'clock', 'calendar', 'codes']);
  assert.throws(function () { T.mount({}, {}); }, /DOM/);
});

/* ---------- calculator ---------- */
function run(keys, s) {
  s = s || P.calcNew();
  var recs = [];
  keys.forEach(function (k) { s = P.calcKey(s, k); if (s.rec) recs.push(s.rec); });
  s.recs = recs;
  return s;
}
function shown(keys) { return P.calcShow(run(keys)).main; }
function seq(str) { return str.split(' '); }

test('calculator: precedence, decimals and float noise', function () {
  assert.strictEqual(shown(seq('2 + 3 * 4 =')), '14');
  assert.strictEqual(shown(seq('1 0 / 4 =')), '2.5');
  assert.strictEqual(shown(seq('. 1 + . 2 =')), '0.3');
  assert.strictEqual(shown(seq('7 - 1 0 =')), '−3');
  assert.strictEqual(shown(seq('1 2 3 4 5 6 7 =')), '1,234,567');
  assert.strictEqual(shown(seq('2 * 3 - 8 / 4 =')), '4');
  assert.strictEqual(shown(seq('1 / 3 =')), '0.333333333333');
  assert.strictEqual(shown(seq('1 . 5 0')), '1.50', 'the entry keeps what was typed');
  assert.strictEqual(shown(seq('. . 5')), '0.5', 'a second point is ignored');
});

test('calculator: errors, chaining, operator changes', function () {
  var s = run(seq('5 / 0 ='));
  assert.ok(s.err && /zero/.test(s.err));
  assert.strictEqual(P.calcShow(s).main, 'Error');
  assert.strictEqual(P.calcShow(P.calcKey(s, '7')).main, '7', 'a digit after an error starts over');
  assert.strictEqual(shown(seq('2 + * 3 =')), '6', 'the last operator pressed wins');
  assert.strictEqual(shown(seq('2 + 3 = + 1 =')), '6', 'an operator after = continues from the result');
  assert.strictEqual(shown(seq('2 + 3 = 4')), '4', 'a digit after = starts a new sum');
  assert.strictEqual(shown(seq('9 + =')), '9');
  var d = P.calcShow(run(seq('1 2 +')));
  assert.strictEqual(d.main, '12');
  assert.strictEqual(d.sub, '12 +');
  assert.strictEqual(d.op, '+');
});

test('calculator: percent, sign, backspace, clear', function () {
  assert.strictEqual(shown(seq('5 0 + 1 0 % =')), '55', 'x + y% adds y percent of x');
  assert.strictEqual(shown(seq('2 0 0 - 1 5 % =')), '170');
  assert.strictEqual(shown(seq('2 0 * 1 0 % =')), '2', 'x × y% multiplies by y/100');
  assert.strictEqual(shown(seq('4 5 %')), '0.45');
  assert.strictEqual(shown(seq('1 2 neg')), '−12');
  assert.strictEqual(shown(seq('1 2 neg neg')), '12');
  assert.strictEqual(shown(seq('3 + neg 2 =')), '1');
  assert.strictEqual(shown(seq('1 2 3 back')), '12');
  assert.strictEqual(shown(seq('7 back')), '0');
  var s = run(seq('1 2 + back'));
  assert.strictEqual(P.calcShow(s).main, '12');
  assert.deepStrictEqual(s.toks, [], 'backspace after an operator takes the operator back');
  assert.strictEqual(P.calcShow(run(seq('1 2 + 3'))).clear, 'C');
  var c = P.calcShow(run(seq('1 2 + 3 clear')));
  assert.deepStrictEqual([c.main, c.sub, c.clear], ['0', '12 +', 'AC'], 'C clears the entry only');
  assert.strictEqual(shown(seq('1 2 + 3 clear 4 =')), '16');
  var ac = run(seq('1 2 + 3 clear clear'));
  assert.deepStrictEqual([ac.toks, ac.entry], [[], '0'], 'then AC clears everything');
});

test('calculator: history records and reuse', function () {
  var s = run(seq('6 * 7 = 1 + 1 ='));
  assert.deepStrictEqual(s.recs, [{ expr: '6 × 7', result: '42' }, { expr: '1 + 1', result: '2' }]);
  s = P.calcUse(run(seq('1 0 0 +')), '42');
  assert.strictEqual(P.calcShow(P.calcKey(s, '=')).main, '142');
  assert.strictEqual(P.calcShow(P.calcKey(P.calcUse(P.calcNew(), '−3'), '=')).main, '−3');
  assert.strictEqual(P.calcFmt(1e21), '1e21');
  assert.strictEqual(P.calcFmt(0.0000001), '1e-7');
  assert.strictEqual(P.calcFmt(-0), '0');
  assert.strictEqual(shown(seq('1 2 3 4 5 6 7 8 9 * 9 8 7 6 5 4 3 2 1 =')), '1.219326e17');
  assert.strictEqual(shown(seq('9 9 9 9 9 9 9 9 * 9 9 9 9 9 9 9 9 =')), '1e16', '12 significant digits');
});

/* ---------- sketches ---------- */
function wiggle(n, x0, y0, len, amp, seed) {
  var p = [], r = seed || 1;
  for (var i = 0; i < n; i++) {
    r = (r * 9301 + 49297) % 233280;
    p.push(x0 + len * i / n, y0 + amp * Math.sin(i / 7) + (r / 233280 - 0.5) * 0.6);
  }
  return p;
}
var meta = { w: 600, h: 800, title: 'Whiteboard', base: null, bg: '#fffdf8' };

test('simplify (Ramer–Douglas–Peucker)', function () {
  var line = []; for (var i = 0; i <= 100; i++) line.push([i, 2 * i]);
  assert.deepStrictEqual(T.simplify(line, 0.5), [[0, 0], [100, 200]], 'a straight line keeps its ends');
  var corner = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]];
  assert.deepStrictEqual(T.simplify(corner, 0.5), [[0, 0], [10, 0], [10, 10]]);
  var loop = []; for (var k = 0; k <= 40; k++) loop.push([50 + 40 * Math.cos(k / 40 * 2 * Math.PI), 50 + 40 * Math.sin(k / 40 * 2 * Math.PI)]);
  var s = T.simplify(loop, 1);
  assert.ok(s.length > 6 && s.length < loop.length, 'a closed loop survives (' + s.length + ' points)');
  assert.deepStrictEqual(T.simplify([[1, 2]], 1), [[1, 2]]);
  assert.deepStrictEqual(T.simplify([], 1), []);
  var big = []; for (var j = 0; j < 20000; j++) big.push([j % 300, Math.floor(j / 300)]);
  assert.ok(T.simplify(big, 0.5).length >= 2, 'long strokes do not overflow the stack');
});

test('path data uses only M L, integers, and draws dots', function () {
  assert.strictEqual(P.pathD([[1.2, 3.7], [10.49, 20.5], [10.4, 20.6]], 0), 'M1 4L10 21');
  assert.strictEqual(P.pathD([[5, 5]], 0), 'M5 5L5 5');
  assert.strictEqual(P.pathD([[5, 5], [5.2, 4.9]], 0), 'M5 5L5 5', 'a dot stays a dot after rounding');
  assert.strictEqual(P.pathD([[-0.2, 0.3]], 0), 'M0 0L0 0', 'never "-0"');
  assert.strictEqual(P.lineD([0, 0, 10.5, 10, 20, 0]), 'M0 0L10.5 10L20 0');
  assert.strictEqual(P.lineD([3, 4]), 'M3 4L3 4');
});

test('a sketch is valid, compact and faithful to its layout', function () {
  var doc = {
    strokes: [{ c: '#1f2a27', w: 2.5, o: 1, p: wiggle(300, 20, 100, 500, 30) }, { c: '#FFD83D', w: 25, o: 0.4, p: [100, 200, 300, 200] }, { c: 'red', w: 99, o: 7, p: [10, 10] }],
    texts: [{ x: 40, y: 60, s: 24, c: '#d64545', t: '  The  vault\nopens  ' }, { x: 1, y: 2, s: 16, c: '#000000', t: '   ' }],
    tf: { rot: 0 }
  };
  var r = P.fitSketch(doc, meta);
  assert.ok(r.ok);
  assert.strictEqual(r.level, 0, 'a small drawing is kept at the finest level');
  var sk = r.sketch;
  assert.deepStrictEqual(T.checkSketch(sk), []);
  assert.strictEqual(sk.v, 1);
  assert.deepStrictEqual([sk.w, sk.h, sk.title, sk.base, sk.bg], [600, 800, 'Whiteboard', null, '#fffdf8']);
  assert.deepStrictEqual(sk.tf, { rot: 0, fx: false, fy: false, inv: false, gray: false, hi: false, lift: false });
  assert.strictEqual(sk.strokes.length, 3);
  assert.strictEqual(sk.strokes[1].c, '#ffd83d', 'colors are lowercased');
  assert.deepStrictEqual([sk.strokes[2].c, sk.strokes[2].w, sk.strokes[2].o], ['#1f2a27', 40, 1], 'bad values are clamped');
  assert.strictEqual(sk.strokes[1].d, 'M100 200L300 200');
  assert.ok(sk.strokes[0].d.split('L').length < 300, 'strokes are simplified');
  assert.deepStrictEqual(sk.texts, [{ x: 40, y: 60, s: 24, c: '#d64545', t: 'The vault opens' }]);
  assert.strictEqual(T.sketchBytes(sk), Buffer.byteLength(JSON.stringify({ type: 'board', op: 'sketch', x: -99999.99, y: -99999.99, sketch: sk }), 'utf8'));
});

test('titles, texts and bytes: limits and UTF-8', function () {
  var sk = P.sketchFrom({ strokes: [], texts: [{ x: 1, y: 20, s: 200, c: '#111111', t: new Array(200).join('é') }] }, { w: 10, h: 99999, title: new Array(80).join('x') }, 1);
  assert.deepStrictEqual([sk.w, sk.h], [64, 1200]);
  assert.strictEqual(sk.title.length, 60);
  assert.ok(/…$/.test(sk.title));
  assert.strictEqual(sk.texts[0].s, 96);
  assert.strictEqual(sk.texts[0].t.length, 120);
  assert.deepStrictEqual(T.checkSketch(sk), []);
  assert.strictEqual(P.utf8Len('aé€😀'), 1 + 2 + 3 + 4);
  assert.strictEqual(P.cleanText('ab😀', 3), 'ab', 'never half a surrogate pair');
  assert.ok(T.checkSketch({ v: 1, w: 100, h: 100, title: 't', base: { t: 'room', id: 'x' }, tf: P.normTf(), strokes: [{ c: '#000000', w: 2, o: 1, d: 'M1 2A3 4' }], texts: [], bg: null }).length >= 2);
});

test('big drawings are simplified harder, then refused', function () {
  var strokes = [];
  for (var i = 0; i < 40; i++) strokes.push({ c: '#2f6bd8', w: 4, o: 1, p: wiggle(400, 10, 15 + i * 19, 580, 6 + i % 5, i + 3) });
  var r = P.fitSketch({ strokes: strokes, texts: [] }, meta);
  assert.ok(r.ok, 'fits after simplifying');
  assert.ok(r.level > 0, 'needed a rougher level (' + r.level + ')');
  assert.ok(r.bytes <= T.MAX_BYTES && T.sketchBytes(r.sketch) === r.bytes);
  assert.deepStrictEqual(T.checkSketch(r.sketch), []);
  var lots = [];
  for (var j = 0; j < 500; j++) lots.push({ c: '#2f6bd8', w: 4, o: 1, p: wiggle(60, 10, j * 1.5, 580, 40, j) });
  var no = P.fitSketch({ strokes: lots, texts: [] }, meta);
  assert.strictEqual(no.ok, false);
  assert.strictEqual(no.why, 'bytes');
  assert.ok(no.bytes > T.MAX_BYTES);
  var dots = [];
  for (var k = 0; k < 601; k++) dots.push({ c: '#000000', w: 2, o: 1, p: [k % 600, 5] });
  assert.strictEqual(P.fitSketch({ strokes: dots, texts: [] }, meta).why, 'strokes', 'the engine keeps 600 strokes at most');
  var texts = [];
  for (var t = 0; t < 61; t++) texts.push({ x: 5, y: 10 + t, s: 12, c: '#000000', t: 'x' });
  assert.strictEqual(P.fitSketch({ strokes: [], texts: texts }, meta).why, 'texts');
});

test('the engine accepts the sketches unchanged', function () {
  var E;
  try { E = require('./keepers-engine.js'); } catch (e) { E = null; }
  if (!E || !E.board || !E.board.sketch) { console.log('  (engine sanitizer not found, skipped)'); return; }
  var story = { items: { map: {} }, clues: {}, npcs: {}, puzzles: { photo: {} } };
  var doc = {
    strokes: [{ c: '#d64545', w: 4, o: 1, p: wiggle(120, 30, 200, 400, 20) }, { c: '#ffd83d', w: 20, o: 0.4, p: [10, 10, 400, 30] }],
    texts: [{ x: 33, y: 80, s: 24, c: '#1f2a27', t: 'Here — “the lamp”' }],
    tf: P.tfApply(P.tfApply(P.tfApply(P.normTf(), 'rot'), 'fx'), 'inv')
  };
  [{ w: 480, h: 480, title: 'Map of Velde', base: { t: 'item', id: 'map' }, bg: '#000000' }, { w: 480, h: 480, title: 'The cracked plate', base: { t: 'pz', id: 'photo' }, bg: '#ffffff' }, meta].forEach(function (m) {
    var sk = P.fitSketch(doc, m).sketch, clean = E.board.sketch(JSON.parse(JSON.stringify(sk)), story);
    assert.deepStrictEqual(clean, sk);
  });
});

/* ---------- transforms ---------- */
test('turns and flips compose like the picture on screen', function () {
  var tf = P.normTf();
  var r = tf;
  for (var i = 0; i < 4; i++) r = P.tfApply(r, 'rot');
  assert.deepStrictEqual(r, tf, 'four quarter turns are no turn');
  assert.deepStrictEqual(P.tfApply(P.tfApply(tf, 'fx'), 'fx'), tf);
  assert.deepStrictEqual(P.tfApply(tf, 'rot').rot, 90);
  assert.deepStrictEqual(P.tfApply(P.tfApply(tf, 'fx'), 'fy'), P.normTf({ rot: 180 }), 'mirror both ways = half turn');
  // flipping left-right after a quarter turn mirrors what is seen: a point on the right moves to the left
  var t2 = P.tfApply(P.tfApply(tf, 'rot'), 'fx'), m = P.tfMat(t2);
  var top = [0, -1], seen = [m[0] * top[0] + m[1] * top[1], m[2] * top[0] + m[3] * top[1]];
  assert.deepStrictEqual(seen, [-1, 0], 'the top of the picture ends up on the left');
  assert.strictEqual(t2.fy, false, 'output is canonical: fy is never needed');
  var inv = P.tfApply(t2, 'inv');
  assert.deepStrictEqual([inv.rot, inv.fx, inv.inv], [t2.rot, t2.fx, true], 'colors do not disturb the turn');
  assert.deepStrictEqual(P.tfApply(inv, 'reset'), tf);
  assert.strictEqual(P.normTf({ rot: -90, fx: 1 }).rot, 270);
  assert.strictEqual(P.tfCss(P.normTf({ rot: 90, fx: true })), 'rotate(90deg) scale(-1,1)');
  assert.strictEqual(P.tfTransform(P.normTf(), 480, 480), '');
  assert.strictEqual(P.tfTransform(P.normTf({ rot: 90, fy: true }), 480, 480), 'rotate(90 240 240) translate(240 240) scale(1 -1) translate(-240 -240)');
});

test('sketchSvg renders the contract and escapes text', function () {
  var sk = P.sketchFrom({ strokes: [{ c: '#d64545', w: 4, o: 0.5, p: [1, 2, 30, 40] }], texts: [{ x: 5, y: 9, s: 16, c: '#1f2a27', t: '<b>&"x"' }], tf: { rot: 90, inv: true } },
    { w: 480, h: 480, title: 'x', base: { t: 'item', id: 'map' }, bg: '#000000' }, 1);
  var svg = T.sketchSvg(sk, '<svg viewBox="0 0 32 32"><path d="M1 1L5 5"/></svg>', { id: 'a"b' });
  assert.ok(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 480 480">/.test(svg));
  assert.ok(svg.indexOf('<rect width="480" height="480" fill="#000000"/>') > 0);
  assert.ok(svg.indexOf('filter id="ab-f"') > 0 && svg.indexOf('tableValues="1 0"') > 0);
  assert.ok(svg.indexOf('rotate(90 240 240)') > 0);
  assert.ok(svg.indexOf('href="data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22') > 0, 'the base gets an xmlns and is a data URL');
  assert.ok(svg.indexOf('&lt;b&gt;&amp;&quot;x&quot;') > 0 && svg.indexOf('<b>') < 0);
  assert.ok(svg.indexOf('stroke-opacity="0.5"') > 0);
  assert.ok(T.sketchSvg({ v: 1, w: 100, h: 100, strokes: [{ c: '#000000', w: 2, o: 1, d: 'M0 0"/><script>' }], texts: [] }).indexOf('script') < 0);
});

test('stored drawings come back safe', function () {
  var d = P.normDoc({ strokes: [{ c: 'x', w: 'big', p: [1, 2, 'a', 4, 5000, -9, 3] }, { p: [] }, null], texts: [{ x: 1, y: 2, t: '' }, { x: 3, y: 4, s: 2, t: 'hi' }], tf: { rot: 450 } }, 600, 800);
  assert.deepStrictEqual(d.strokes, [{ c: '#1f2a27', w: 3, o: 1, p: [1, 2, 600, 0] }]);
  assert.deepStrictEqual(d.texts, [{ x: 3, y: 4, s: 8, c: '#1f2a27', t: 'hi' }]);
  assert.strictEqual(d.tf.rot, 90);
  var line = []; for (var i = 0; i < 500; i++) line.push(i, 50 + i / 2);
  var packed = P.packDoc({ strokes: [{ c: '#000000', w: 2, o: 1, p: line }], texts: [], tf: P.normTf() });
  assert.ok(packed.strokes[0].p.length < 200, 'storage keeps a light copy');
});

/* ---------- calendar & clock ---------- */
test('calendar month math', function () {
  assert.strictEqual(P.daysIn(2024, 2), 29);
  assert.strictEqual(P.daysIn(1900, 2), 28);
  assert.strictEqual(P.daysIn(2000, 2), 29);
  assert.strictEqual(P.daysIn(1979, 12), 31);
  assert.strictEqual(P.weekday(1979, 12, 14), 5, '14 December 1979 was a Friday');
  assert.strictEqual(P.weekday(2000, 1, 1), 6);
  assert.strictEqual(P.weekday(2024, 2, 29), 4);
  assert.strictEqual(P.weekday(1752, 9, 14), 4);
  for (var y = 1890; y <= 2030; y += 7) for (var m = 1; m <= 12; m++) assert.strictEqual(P.weekday(y, m, 13), new Date(Date.UTC(y, m - 1, 13)).getUTCDay());
  var g = P.monthGrid(1979, 12);
  assert.strictEqual(g.length, 6);
  assert.deepStrictEqual(g[0], [null, null, null, null, null, null, 1]);
  assert.deepStrictEqual(g[5], [30, 31, null, null, null, null, null]);
  assert.strictEqual(P.monthGrid(2015, 2).length, 4, 'February 2015 fills exactly four weeks');
  assert.deepStrictEqual(P.addMonths(1979, 12, 1), { y: 1980, m: 1 });
  assert.deepStrictEqual(P.addMonths(1980, 1, -1), { y: 1979, m: 12 });
  assert.deepStrictEqual(P.addMonths(1979, 3, -27), { y: 1976, m: 12 });
  assert.deepStrictEqual(P.parseYMD('1979-12-14'), { y: 1979, m: 12, d: 14 });
  assert.strictEqual(P.parseYMD('1979-02-30'), null);
  assert.strictEqual(P.parseYMD('14/12/1979'), null);
  assert.strictEqual(P.fmtDate('1979-12-14'), 'Friday, December 14, 1979');
  assert.strictEqual(P.fmtDate('1979-12-14', { day: false }), 'December 14, 1979');
});

test('clock helpers', function () {
  assert.deepStrictEqual(P.parseHM('23:40'), { h: 23, m: 40 });
  assert.deepStrictEqual(P.parseHM('7:05 pm'), { h: 7, m: 5 });
  assert.strictEqual(P.parseHM('25:00'), null);
  assert.strictEqual(P.parseHM(null), null);
  assert.strictEqual(P.fmt12({ h: 0, m: 5 }), '12:05 AM');
  assert.strictEqual(P.fmt12({ h: 12, m: 0 }), '12:00 PM');
  assert.strictEqual(P.fmt12({ h: 23, m: 40 }), '11:40 PM');
  assert.deepStrictEqual([2, 9, 13, 19, 22].map(P.partOfDay), ['Night', 'Morning', 'Afternoon', 'Evening', 'Night']);
});

/* ---------- the color toggles: brighten, contrast, gray, invert ---------- */
test('image editor: brighten and contrast toggle, filter, validate and render', function () {
  var tf = P.tfApply(P.normTf({}), 'lift');
  assert.deepStrictEqual([tf.lift, tf.hi], [true, false]);
  tf = P.tfApply(P.tfApply(tf, 'hi'), 'rot');
  assert.deepStrictEqual([tf.rot, tf.lift, tf.hi], [90, true, true], 'turning keeps the colors');
  assert.strictEqual(P.tfFilter(tf), 'brightness(' + P.LIFT + ') contrast(' + P.HI + ')');
  assert.strictEqual(P.tfFilter(P.normTf({ inv: true, gray: true })), 'grayscale(1) invert(1)');
  assert.strictEqual(P.tfFilter(P.normTf({})), 'none');
  assert.ok(!P.tfPlain(P.normTf({ hi: true })) && P.tfPlain(P.normTf({})));
  assert.deepStrictEqual(P.tfApply(tf, 'reset'), P.normTf({}));
  var base = { v: 1, w: 480, h: 480, title: 'Photo', base: { t: 'pic', id: 'photo' }, strokes: [], texts: [], bg: '#ffffff' };
  var old = Object.assign({}, base, { tf: { rot: 0, fx: false, fy: false, inv: false, gray: false } });
  assert.deepStrictEqual(T.checkSketch(old), [], 'a sketch from before the new toggles is still valid');
  assert.deepStrictEqual(T.checkSketch(Object.assign({}, base, { tf: P.normTf({ hi: true }) })), []);
  assert.deepStrictEqual(T.checkSketch(Object.assign({}, base, { tf: Object.assign(P.normTf({}), { lift: 'yes' }) })), ['tf']);
  var svg = T.sketchSvg(Object.assign({}, base, { tf: P.normTf({ lift: true, hi: true }) }), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>', { id: 't' });
  assert.ok(/color-interpolation-filters="sRGB"/.test(svg));
  assert.ok(svg.indexOf('slope="' + P.LIFT + '" intercept="0"') > 0 && svg.indexOf('slope="' + P.HI + '" intercept="' + (0.5 - P.HI / 2) + '"') > svg.indexOf('slope="' + P.LIFT + '" intercept="0"'), 'brighten, then contrast');
});

/* ---------- codes ---------- */
test('codes: Caesar, A1Z26, Morse', function () {
  assert.strictEqual(P.caesar('Hello, World!', 3), 'Khoor, Zruog!');
  assert.strictEqual(P.caesar(P.caesar('Velde at dawn', 11), 15), 'Velde at dawn');
  assert.strictEqual(P.caesar('abc', -1), 'zab');
  assert.strictEqual(P.a1z26Encode('Hello world'), '8-5-12-12-15 23-15-18-12-4');
  assert.strictEqual(P.a1z26Decode('8-5-12-12-15 23-15-18-12-4'), 'HELLO WORLD');
  assert.strictEqual(P.a1z26Decode('8 5 12 12 15 / 23 15 18 12 4'), 'HELLO WORLD');
  assert.strictEqual(P.a1z26Decode('1 2 27'), 'AB?');
  assert.strictEqual(P.morseEncode('SOS help'), '... --- ... / .... . .-.. .--.');
  assert.strictEqual(P.morseDecode('... --- ... / .... . .-.. .--.'), 'SOS HELP');
  assert.strictEqual(P.morseDecode('•••  ———  •••'), 'SOS', 'dot and dash glyphs are read too');
  assert.strictEqual(P.morseDecode('.-.-.-.-'), '?');
  assert.ok(P.isMorse('-- --- .-. ... .') && !P.isMorse('MORSE') && !P.isMorse('   '));
  Object.keys(P.MORSE).forEach(function (k) { assert.strictEqual(P.morseDecode(P.morseEncode(k)), k); });
});

console.log('keepers-tools: ' + passed + ' passed' + (failed ? ', ' + failed + ' FAILED' : ''));
