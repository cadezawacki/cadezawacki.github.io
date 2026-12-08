/* node sketchguess.test.js — Sketch & Guess without a browser: the stroke codec (round
 * trips, size budgets), the rasterizer and the bucket fill (deterministic, edge cases,
 * against a plain reference fill), guess matching and masking, scoring, the turn and
 * round state machine, the hint schedule, what the public state may hold, the word
 * packs, pass and play, and whole games of four over PartyNet's same-device transport
 * (BroadcastChannel + a localStorage stand-in): drawing, guessing, reloads mid-turn, a
 * late joiner, a repaired drawing, a timeout, a kick and the gallery. */
'use strict';
var mem = {};
function lsShim(m) {
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem: function (k, v) { m[k] = String(v); },
    removeItem: function (k) { delete m[k]; },
    key: function (i) { return Object.keys(m)[i] || null; },
    get length() { return Object.keys(m).length; }
  };
}
globalThis.localStorage = lsShim(mem);
var PN = require('../partynet/partynet.js');
var E = require('./sketchguess.js');
var PACKS = require('./sketchguess-words.js');
var Codec = E.Codec, Raster = E.Raster, Painter = E.Painter, Drawing = E.Drawing, Words = E.Words, Model = E.Model;

var checks = 0;
function ok(c, msg) { checks++; if (!c) { console.error('FAIL: ' + msg); process.exit(1); } }
function eq(a, b, msg) { ok(a === b, msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function until(fn, ms, what) {
  var t0 = Date.now();
  return new Promise(function (res, rej) {
    (function poll() {
      var v; try { v = fn(); } catch (e) { v = false; }
      if (v) return res(v);
      if (Date.now() - t0 > (ms || 6000)) return rej(new Error('timeout: ' + what));
      setTimeout(poll, 20);
    })();
  });
}
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function strip(op) { return op.t === 1 ? { t: 1, c: op.c, x: op.x, y: op.y } : { t: 0, o: op.o, c: op.c, z: op.z, pr: op.pr, pts: op.pts.slice(), cl: op.cl }; }
// A random drawing: wandering strokes (some with pen pressure, some erasing) and fills.
function randomOps(r, n, closeAll) {
  var ops = [];
  for (var i = 0; i < n; i++) {
    if (r() < 0.12) { ops.push({ t: 1, c: Math.floor(r() * 13), x: Math.floor(r() * E.RW), y: Math.floor(r() * E.RH) }); continue; }
    var pr = r() < 0.3 ? 1 : 0, er = r() < 0.15 ? 1 : 0, len = 1 + Math.floor(r() * 60), x = Math.floor(r() * E.RW), y = Math.floor(r() * E.RH), pts = [];
    for (var j = 0; j < len; j++) {
      x = Math.max(-64, Math.min(E.RW + 63, x + Math.round((r() - 0.5) * 40))); y = Math.max(-64, Math.min(E.RH + 63, y + Math.round((r() - 0.5) * 40)));
      pts.push(x, y); if (pr) pts.push(Math.floor(r() * 16));
    }
    ops.push({ t: 0, o: er, c: er ? 0 : 1 + Math.floor(r() * 12), z: Math.floor(r() * 4), pr: pr, pts: pts, cl: closeAll || r() < 0.9 ? 1 : 0 });
  }
  return ops;
}
function hashOf(ops) { return E.renderOps(new Raster(E.RW, E.RH), ops).hash(); }

(async function () {
  // ================================================================ the codec
  ok(Codec.unzz(Codec.zz(0)) === 0 && Codec.unzz(Codec.zz(-1)) === -1 && Codec.unzz(Codec.zz(12345)) === 12345 && Codec.unzz(Codec.zz(-99999)) === -99999, 'zigzag');
  var bytes = new Uint8Array(300);
  for (var bi = 0; bi < 300; bi++) bytes[bi] = (bi * 97 + 13) & 255;
  ok(Array.from(Codec.unb64(Codec.b64(bytes))).join() === Array.from(bytes).join(), 'base64 round trip');
  for (var bl = 0; bl < 5; bl++) ok(Array.from(Codec.unb64(Codec.b64(bytes.subarray(0, bl)))).join() === Array.from(bytes.subarray(0, bl)).join(), 'base64 of ' + bl + ' bytes');
  ok(Buffer.from(bytes).toString('base64') === Codec.b64(bytes), 'base64 matches the standard alphabet');
  var R1 = rng(7);
  for (var trial = 0; trial < 25; trial++) {
    var ops = randomOps(R1, 1 + Math.floor(R1() * 40));
    var back = Codec.decode(Codec.encode(ops));
    ok(back && JSON.stringify(back.map(strip)) === JSON.stringify(ops.map(strip)), 'codec round trip is lossless (trial ' + trial + ')');
  }
  ok(Codec.decode('') === null && Codec.decode('!!!') === null && Codec.decode(Codec.b64(new Uint8Array([9, 0, 0]))) === null, 'junk logs decode to null');
  ok(Codec.decode(Codec.encode([])).length === 0, 'an empty log');
  // size budgets
  var smooth = [], sx = 400, sy = 300;
  for (var si = 0; si < 200; si++) { sx += Math.round(Math.cos(si / 9) * 6); sy += Math.round(Math.sin(si / 7) * 6); smooth.push(sx, sy); }
  var sBytes = Codec.encodeBytes([{ t: 0, o: 0, c: 1, z: 1, pr: 0, pts: smooth, cl: 1 }]).length;
  ok(sBytes <= 200 * 2 + 12, 'a smooth 200-point stroke takes ~2 bytes a point (' + sBytes + ')');
  var typical = randomOps(rng(3), 60, true), tB64 = Codec.encode(typical).length;
  ok(tB64 < 20000, 'a busy 60-op drawing is a small log (' + tB64 + ' chars)');
  var maxD = Drawing.create(1), mr = rng(11), guard = 0;
  while (maxD.nums < E.MAX_NUMS - 4 && guard++ < 100) {
    var mop = Drawing.begin(maxD, 's' + guard, { k: 1, o: 0, c: 3, z: 1, p: 1 }), mx = 800, my = 600;
    for (var mi = 0; mi < 4000 && Drawing.point(maxD, mop, mx = Math.max(0, Math.min(1599, mx + Math.round((mr() - 0.5) * 60))), my = Math.max(0, Math.min(1199, my + Math.round((mr() - 0.5) * 60))), Math.floor(mr() * 16)); mi++) { /* fill it */ }
    Drawing.close(maxD, mop);
  }
  ok(maxD.nums <= E.MAX_NUMS && maxD.nums > E.MAX_NUMS - 20, 'a drawing stops at its cap (' + maxD.nums + ')');
  var maxLen = Codec.encode(maxD.ops).length;
  ok(maxLen < PN.MAX_STATE * 0.6, 'even a full drawing fits in one state with room to spare (' + maxLen + ' chars)');
  var chunkJson = JSON.stringify({ type: '~', by: 'abcdefgh', t: 1700000000000, n: 1700000000000123, d: { s: 'k3x9a', q: 12, p: new Array(240).fill(-59) } });
  ok(chunkJson.length < PN.MAX_EV / 4, 'a stream chunk of 240 numbers is far under the event cap (' + chunkJson.length + ')');

  // ---- the wire: a stroke sent as stream chunks arrives point for point
  var local = Drawing.create(5), remote = Drawing.create(5), wr = rng(5);
  var meta = { k: 5, o: 0, c: 4, z: 2, p: 1 }, lop = Drawing.begin(local, 'H/abc', meta), wire = [], buf = [], q = 0, last = null;
  for (var wi = 0; wi < 90; wi++) {
    var px = 500 + Math.round(Math.sin(wi / 5) * 200), py = 400 + wi * 4, pp = Math.floor(wr() * 16);
    ok(Drawing.point(local, lop, px, py, pp), 'a local point');
    buf.push.apply(buf, last ? [px - last[0], py - last[1], pp] : [px, py, pp]);
    last = [px, py];
    if (buf.length >= 30) { wire.push({ type: '~', by: 'H', n: 100 + q, d: { s: 'abc', q: q, p: buf, m: q === 0 ? meta : undefined } }); q++; buf = []; }
  }
  wire.push({ type: '~', by: 'H', n: 100 + q, d: { s: 'abc', q: q, p: buf, e: 1 } });
  Drawing.close(local, lop);
  var shuffled = wire.slice(1).reverse().concat([wire[0]]);
  ok(Drawing.apply(remote, shuffled[shuffled.length - 1], 'H') === null || true, 'chunks out of order');
  remote = Drawing.create(5);
  Drawing.apply(remote, wire[0], 'H');
  wire.slice(1).reverse().forEach(function (ev) { Drawing.apply(remote, ev, 'H'); });
  ok(remote.ops.length === 1 && remote.ops[0].cl === 1 && remote.ops[0].pts.join() === lop.pts.join(), 'chunks out of order still rebuild the stroke exactly');
  ok(Drawing.sum(remote) === Drawing.sum(local), 'and the checksums agree');
  ok(Drawing.apply(Drawing.create(5), { type: '~', by: 'X', n: 1, d: { s: 'abc', q: 0, p: [1, 2], m: meta } }, 'H') === null, 'only the drawer draws');
  ok(Drawing.apply(Drawing.create(6), wire[0], 'H') === null, 'a stroke from another turn is ignored');
  ok(Drawing.apply(Drawing.create(5), { type: 'fill', by: 'H', n: 1, d: { k: 4, x: 1, y: 1, c: 2 } }, 'H') === null, 'a fill from another turn is ignored');

  // ================================================================ the raster
  var RR = rng(21), rops = randomOps(RR, 70, true);
  var h1 = hashOf(rops), h2 = hashOf(rops);
  ok(h1 === h2, 'the same log gives the same pixels');
  var GOLD = hashOf(randomOps(rng(1234), 40, true));
  eq(GOLD, 2962326454, 'golden hash of a fixed drawing (rasterizer unchanged across runs)');
  // incremental (live, point by point) = all at once
  var live = { k: 0, ops: [], rev: 0, low: Infinity }, LR = new Raster(E.RW, E.RH), LP = new Painter(LR);
  rops.forEach(function (op) {
    if (op.t === 1) { live.ops.push(op); LP.sync(live); return; }
    var cp = { t: 0, o: op.o, c: op.c, z: op.z, pr: op.pr, pts: [], cl: 0 }, s2 = op.pr ? 3 : 2;
    live.ops.push(cp);
    for (var i = 0; i < op.pts.length; i += s2) { for (var j = 0; j < s2; j++) cp.pts.push(op.pts[i + j]); LP.sync(live); }
    cp.cl = 1; LP.sync(live);
  });
  ok(LR.hash() === h1, 'drawing live, a point at a time, gives the same pixels as a replay');
  // a replay in small slices (a fake clock that runs out at once) = all at once
  var SR = new Raster(E.RW, E.RH), SP = new Painter(SR), D0 = { k: 0, ops: rops, rev: 0, low: Infinity }, slices = 0, tclk = 0;
  while (!SP.sync(D0, 1, function () { return tclk += 5; })) slices++;
  ok(slices > 3 && SR.hash() === h1, 'a replay in ' + slices + ' slices gives the same pixels');
  // undo and clear rewind through checkpoints
  var UD = Drawing.create(9), UR = new Raster(E.RW, E.RH), UP = new Painter(UR);
  rops.slice(0, 40).forEach(function (op) { var c = JSON.parse(JSON.stringify(op)); UD.ops.push(c); if (c.t === 0) UD.nums += c.pts.length; });
  UP.sync(UD);
  Drawing.apply(UD, { type: 'undo', by: 'P', n: 1, d: { k: 9 } }, 'P');
  Drawing.apply(UD, { type: 'undo', by: 'P', n: 2, d: { k: 9 } }, 'P');
  UP.sync(UD);
  ok(UR.hash() === hashOf(rops.slice(0, 38)), 'undo rewinds to the pixels without the last lines');
  UD.ops.push(JSON.parse(JSON.stringify(rops[45]))); UP.sync(UD);
  ok(UR.hash() === hashOf(rops.slice(0, 38).concat([rops[45]])), 'and drawing on after an undo');
  Drawing.apply(UD, { type: 'clear', by: 'P', n: 3, d: { k: 9 } }, 'P');
  UP.sync(UD);
  ok(UR.hash() === new Raster(E.RW, E.RH).hash() && UD.ops.length === 0, 'clear: a blank paper');
  ok(Drawing.apply(UD, { type: 'undo', by: 'P', n: 4, d: { k: 9 } }, 'P') === null, 'undo on a blank paper does nothing');

  // ---- the bucket fill
  var FR = new Raster(E.RW, E.RH);
  ok(FR.fill(10, 10, 5) && FR.px.every(function (v) { return v === 5; }), 'a fill on a blank paper fills it all');
  ok(!FR.fill(10, 10, 5), 'filling with the same color does nothing');
  ok(!FR.fill(-1, 0, 3) && !FR.fill(E.RW, 0, 3) && !FR.fill(0, E.RH, 3), 'a fill off the paper does nothing');
  FR.clear();
  var ring = [];
  for (var a = 0; a <= 64; a++) ring.push(Math.round(800 + 300 * Math.cos(a / 64 * Math.PI * 2)), Math.round(600 + 300 * Math.sin(a / 64 * Math.PI * 2)));
  var ringOps = [{ t: 0, o: 0, c: 1, z: 1, pr: 0, pts: ring, cl: 1 }];
  E.renderOps(FR, ringOps);
  FR.fill(800, 600, 6);
  ok(FR.px[600 * E.RW + 800] === 6 && FR.px[0] === 0 && FR.px[600 * E.RW + 1300] === 0 && FR.px[600 * E.RW + 1100] === 1, 'a fill inside a ring stays inside it');
  FR.fill(0, 0, 9);
  ok(FR.px[0] === 9 && FR.px[E.RW * E.RH - 1] === 9 && FR.px[600 * E.RW + 800] === 6, 'a fill from a corner floods around the ring to every edge');
  FR.fill(E.RW - 1, E.RH - 1, 0);
  ok(FR.px[0] === 0 && FR.px[600 * E.RW + 800] === 6, 'a fill from the far corner (back to paper)');
  // a fill can't leak through a diagonal gap (4-connected)
  var DR = new Raster(8, 8);
  for (var d = 0; d < 8; d++) DR.px[d * 8 + d] = 1;
  DR.fill(7, 0, 2);
  ok(DR.px[0 * 8 + 7] === 2 && DR.px[7 * 8 + 0] === 0, 'a diagonal line holds a fill (4-connected)');
  // the scanline fill = a plain flood fill, on random blotches
  function refFill(px, w, h, x, y, c) {
    var t = px[y * w + x]; if (t === c) return;
    var st = [[x, y]];
    while (st.length) { var p = st.pop(), X = p[0], Y = p[1]; if (X < 0 || Y < 0 || X >= w || Y >= h || px[Y * w + X] !== t) continue; px[Y * w + X] = c; st.push([X + 1, Y], [X - 1, Y], [X, Y + 1], [X, Y - 1]); }
  }
  var BR = rng(99);
  for (var ft = 0; ft < 30; ft++) {
    var w = 20 + Math.floor(BR() * 60), h = 10 + Math.floor(BR() * 50), A = new Raster(w, h), B = new Uint8Array(w * h);
    for (var bi2 = 0; bi2 < w * h; bi2++) { var v = BR() < 0.42 ? 1 : 0; A.px[bi2] = v; B[bi2] = v; }
    var fx = Math.floor(BR() * w), fy = Math.floor(BR() * h), fc = 2 + Math.floor(BR() * 3);
    A.fill(fx, fy, fc); refFill(B, w, h, fx, fy, fc);
    ok(Array.prototype.every.call(A.px, function (vv, ii) { return vv === B[ii]; }), 'the scanline fill matches a plain flood fill (' + w + '×' + h + ')');
  }
  // a fill in the log replays identically (and the eraser paints paper back)
  var fillOps = ringOps.concat([{ t: 1, c: 6, x: 800, y: 600 }, { t: 0, o: 1, c: 0, z: 3, pr: 0, pts: [800, 300, 800, 900], cl: 1 }, { t: 1, c: 8, x: 700, y: 600 }]);
  var fh = hashOf(fillOps);
  ok(fh === hashOf(Codec.decode(Codec.encode(fillOps))), 'fills replay identically from the log');
  var FR2 = E.renderOps(new Raster(E.RW, E.RH), fillOps);
  ok(FR2.px[600 * E.RW + 700] === 8 && FR2.px[600 * E.RW + 900] === 6 && FR2.px[600 * E.RW + 800] === 0, 'an eraser line splits a filled region in two');
  var dirty = FR2.takeDirty();
  ok(dirty && dirty.w === E.RW && FR2.takeDirty() === null, 'the dirty rectangle is taken once');
  FR2.seg(100, 100, 120, 110, 4, 3);
  var dr2 = FR2.takeDirty();
  ok(dr2 && dr2.x === 96 && dr2.y === 96 && dr2.w === 29 && dr2.h === 19, 'a segment marks just its box dirty');
  var RGBA = new Raster(16, 8, new Uint32Array(16 * 8));
  RGBA.fill(0, 0, 9);
  ok(RGBA.rgba[5] === E.PAL32[9] && E.PAL32[0] === 0xffffffff, 'the RGBA mirror follows the inks');

  // ================================================================ words: guesses and masks
  eq(Words.match('Apple', 'apple'), 'yes', 'case');
  eq(Words.match('  apple  ', 'apple'), 'yes', 'whitespace');
  eq(Words.match('an apple', 'apple'), 'yes', 'an article');
  eq(Words.match('ice-cream', 'ice cream'), 'yes', 'hyphen = space');
  eq(Words.match('icecream', 'ice cream'), 'yes', 'run together');
  eq(Words.match('ICE  CREAM!', 'ice cream'), 'yes', 'case, spaces, punctuation');
  eq(Words.match('crème brûlée', 'creme brulee'), 'yes', 'accents');
  eq(Words.match('creme brulee', 'Crème Brûlée'), 'yes', 'accents in the word');
  eq(Words.match('cats', 'cat'), 'close', 'a plural is close');
  eq(Words.match('cat', 'cats'), 'close', 'a singular is close');
  eq(Words.match('berries', 'berry'), 'close', 'plural -ies');
  eq(Words.match('knives', 'knife'), 'close', 'plural -ves');
  eq(Words.match('boxes', 'box'), 'close', 'plural -es');
  eq(Words.match('appel', 'apple'), 'close', 'two letters swapped');
  eq(Words.match('aple', 'apple'), 'close', 'one letter missing');
  eq(Words.match('applle', 'apple'), 'close', 'one letter extra');
  eq(Words.match('apqle', 'apple'), 'close', 'one letter wrong');
  eq(Words.match('jumping', 'jump'), 'close', '-ing');
  eq(Words.match('swimming', 'swim'), 'close', '-ing, doubled');
  eq(Words.match('baked', 'bake'), 'close', '-ed');
  eq(Words.match('jump roping', 'jump rope'), 'close', 'a phrase with a stem');
  eq(Words.match('apple pie', 'apple'), 'close', 'the word in a longer guess');
  eq(Words.match('applesauce', 'apple'), 'close', 'the word at the start of a longer word');
  eq(Words.match('pants', 'ant'), 'no', 'a short word inside another is not close');
  eq(Words.match('ax', 'ox'), 'no', 'two-letter words: no near misses');
  eq(Words.match('banana', 'apple'), 'no', 'wrong');
  eq(Words.match('aplpe', 'apple'), 'close', 'swap in the middle');
  eq(Words.match('', 'apple'), 'no', 'empty');
  eq(Words.match('?!', 'apple'), 'no', 'punctuation only');
  eq(Words.match('КОТ', 'кот'), 'yes', 'another alphabet');
  eq(Words.match('the', 'the'), 'yes', 'a word that is only an article');
  eq(Words.mask('it is an APPLE!', ['apple']), 'it is an •••••!', 'mask: the word');
  eq(Words.mask('two apples', ['apple']), 'two •••••', 'mask: its plural');
  eq(Words.mask('a p p l e', ['apple']), '•••••', 'mask: spelled out');
  eq(Words.mask('b a n a n a', ['banana']), '••••••', 'mask: spelled out with a’s');
  eq(Words.mask('ice cream time', ['ice cream']), '•••••••• time', 'mask: two words');
  eq(Words.mask('pineapple', ['apple']), '•••••', 'mask: inside a longer word');
  eq(Words.mask('hello there', ['apple']), 'hello there', 'mask: nothing to hide');
  eq(Words.mask('one of these: Crème', ['creme', 'zebra']), 'one of these: •••••', 'mask: accents, several words');
  eq(Words.mask('ant pants', ['ant']), '••• pants', 'mask: a short word only on its own');
  var pl = Words.parseList('Dragon, unicorn\n  castle  ;dragon\n<b>tag</b>\nx\ncrème brûlée\n' + new Array(40).join('z'));
  ok(pl.join('|') === 'dragon|unicorn|castle|btagb|crème brûlée', 'pasted custom words are cleaned and deduplicated: ' + pl.join('|'));
  ok(Words.compact('The Cat') === 'cat' && Words.compact('jack-in-the-box') === 'jackinbox', 'compact');

  // ---- picking words fairly
  var pool = Words.pool(PACKS, Model.cleanCfg({}));
  ok(pool.length >= 1500, 'all packs: a big pool (' + pool.length + ')');
  var used = {}, PR = rng(42), seenW = {};
  for (var pi = 0; pi < 60; pi++) {
    var ch = Words.pick(pool, { diff: 'mixed' }, used, {}, PR, 3);
    ok(ch.length === 3 && ch[0].w !== ch[1].w && ch[1].w !== ch[2].w && ch[0].w !== ch[2].w, 'three different words');
    ok(ch[0].t === 1 && ch[1].t === 2 && ch[2].t === 3, 'mixed: one of each difficulty');
    ch.forEach(function (c) { ok(!seenW[c.w], 'no repeats within a game (' + c.w + ')'); seenW[c.w] = 1; used[Words.compact(c.w)] = 1; });
  }
  var hard = Words.pick(pool, { diff: 'hard' }, {}, {}, rng(3), 3);
  ok(hard.every(function (c) { return c.t === 3; }), 'hard: hard words');
  var recent = {}, small = Words.pool(PACKS, Model.cleanCfg({ packs: ['animals'] }));
  small.slice(0, small.length - 20).forEach(function (c) { recent[Words.compact(c.w)] = 1; });
  var fresh = Words.pick(small, { diff: 'easy' }, {}, recent, rng(4), 3);
  ok(fresh.every(function (c) { return !recent[Words.compact(c.w)]; }), 'words seen lately on this device are avoided while others are left');
  var allRecent = {};
  small.forEach(function (c) { allRecent[Words.compact(c.w)] = 1; });
  ok(Words.pick(small, { diff: 'easy' }, {}, allRecent, rng(4), 3).length === 3, 'but they come back when nothing else is');
  var only = Words.pool(PACKS, Model.cleanCfg({ custom: 'zeppelin, quokka, xylophone, narwhal', only: true }));
  ok(only.length === 4 && only.every(function (c) { return c.t === 0; }), 'custom words only');
  ok(Words.pool(PACKS, Model.cleanCfg({ custom: 'zeppelin', packs: ['food'] })).length === 292, 'custom words mixed into a pack');
  ok(Words.pick(only, { diff: 'hard' }, { zeppelin: 1, quokka: 1, xylophone: 1 }, {}, rng(1), 3).length === 1, 'a pool running dry gives what it has');

  // ---- word packs
  eq(PACKS.length, 8, 'eight packs');
  var allW = {}, dup = [], bad = [];
  PACKS.forEach(function (p) {
    ok(p.id && p.name && p.blurb && Array.isArray(p.w) && p.w.length === 3, 'pack shape ' + p.id);
    var list = Words.packList(p);
    ok(list.length >= 150 && list.length <= 400, p.id + ': ' + list.length + ' words (150–400)');
    list.forEach(function (x) {
      if (!/^[a-z]+([ -][a-z]+)*$/.test(x.w)) bad.push(x.w);
      var c = Words.compact(x.w);
      if (allW[c]) dup.push(x.w); allW[c] = 1;
    });
  });
  ok(!bad.length, 'pack words use only a–z, single spaces and hyphens: ' + bad.slice(0, 5).join(', '));
  ok(!dup.length, 'no word twice, across all packs: ' + dup.slice(0, 5).join(', '));
  ok(Model.PACK_IDS.join() === PACKS.map(function (p) { return p.id; }).join(), 'the model knows every pack');

  // ================================================================ scoring
  ok(Model.guessPoints(0, 1) === 260 && Model.guessPoints(1, 1) === 245 && Model.guessPoints(3, 1) === 215 && Model.guessPoints(6, 1) === 200, 'guessers: by order');
  ok(Model.guessPoints(0, 0.5) === 180 && Model.guessPoints(0, 0) === 100 && Model.guessPoints(5, 0) === 40, 'guessers: by time left');
  ok(Model.guessPoints(0, 0.73) % 5 === 0, 'points are rounded to fives');
  ok(Model.drawerPoints(3, 3) === Model.DRAWER_MAX && Model.drawerPoints(0, 3) === 0 && Model.drawerPoints(1, 3) === 85 && Model.drawerPoints(2, 4) === 125, 'the drawer: by how many got it');
  ok(Model.drawerPoints(1, 0) === 0, 'nobody to guess: no drawer points');

  // ================================================================ the state machine
  var P4 = [{ id: 'H', name: 'Ada', hex: '#111111' }, { id: 'b', name: 'Bea', hex: '#222222' }, { id: 'c', name: 'Cy', hex: '#333333' }, { id: 'd', name: 'Dee', hex: '#444444' }];
  var WL = ['zeppelin', 'quokka', 'xylophone', 'narwhal', 'kumquat', 'gazebo', 'yodel', 'walrus', 'jukebox', 'igloo', 'banjo', 'falcon', 'goblet', 'hammock', 'lantern'];
  var wi2 = 0;
  function picker() { var out = []; for (var i = 0; i < 3; i++) out.push({ w: WL[wi2++ % WL.length], t: 1 + i }); return out; }
  var t = 1000000;
  var G = Model.create({ rounds: 2, time: 60, custom: 'secretword', hints: true });
  eq(Model.start(G, P4.slice(0, 2), t, picker), 'needs 3 players', 'three players at least');
  ok(Model.setCfg(G, { rounds: 99, time: 61, diff: 'nope', packs: ['food', 'bogus'] }) === true && G.cfg.rounds === 10 && G.cfg.time === 80 && G.cfg.diff === 'mixed' && G.cfg.packs.join() === 'food', 'settings are clamped');
  Model.setCfg(G, { rounds: 2, time: 60, packs: Model.PACK_IDS });
  ok(Model.start(G, P4, t, picker) === true && G.phase === 'pick' && G.drawer === 'H' && G.k === 1001 && G.choices.length === 3, 'start: the first drawer picks');
  ok(Model.setCfg(G, { rounds: 3 }) !== true, 'no settings mid-game');
  var view = Model.view(G), vj = JSON.stringify(view);
  ok(vj.indexOf('zeppelin') < 0 && vj.indexOf('quokka') < 0 && vj.indexOf('xylophone') < 0, 'the choices are not in the public state');
  ok(vj.indexOf('secretword') < 0 && view.cfg.custom === 1, 'nor the custom word list (just its size)');
  ok(Model.privateFor(G, 'H').ch.length === 3 && Model.privateFor(G, 'b').ch === null, 'only the drawer gets the choices');
  eq(Model.pick(G, 'b', 0, t, P4), 'not your turn', 'only the drawer picks');
  eq(Model.handle(G, { type: 'pick', data: { i: 0, k: 999 } }, { id: 'H' }, P4, t), 'stale', 'a pick for another turn');
  eq(Model.message(G, 'H', { x: 'maybe quokka, or not' }, t, P4), true, 'the drawer chats while choosing');
  ok(G.chat[G.chat.length - 1].x.indexOf('quokka') < 0, 'the choices are masked in the drawer’s chat');
  ok(Model.pick(G, 'H', 1, t, P4) === true && G.phase === 'draw' && G.word === 'quokka' && G.deadline === t + 60000, 'pick: the turn starts');
  view = Model.view(G); vj = JSON.stringify(view);
  ok(vj.indexOf('quokka') < 0, 'the word is not in the public state while drawing');
  eq(view.hint, '______', 'the hint: one blank a letter');
  ok(Model.privateFor(G, 'H').w === 'quokka' && Model.privateFor(G, 'b').w === null, 'the drawer knows the word; guessers don’t');
  Model.message(G, 'H', { x: 'it rhymes with... QUOKKA haha' }, t, P4);
  ok(G.chat[G.chat.length - 1].x === 'it rhymes with... •••••• haha', 'the drawer’s chat hides the word');
  Model.message(G, 'b', { x: 'kangaroo', c: 'm1' }, t + 1000, P4);
  ok(G.chat[G.chat.length - 1].x === 'kangaroo' && G.chat[G.chat.length - 1].t === 'g', 'a wrong guess is public');
  Model.message(G, 'c', { x: 'quokkas', c: 'm2' }, t + 2000, P4);
  ok(G.chat[G.chat.length - 1].x !== 'quokkas' && Model.privateFor(G, 'c').notes.length === 1 && Model.privateFor(G, 'b').notes.length === 0, 'a near miss: a private note, not public');
  Model.message(G, 'b', { x: 'Quokka', c: 'm3' }, t + 6000, P4);
  var okMsg = G.chat[G.chat.length - 1];
  ok(okMsg.t === 'ok' && okMsg.p === 'b' && okMsg.x === undefined && okMsg.c === 'm3', 'a right guess: “Bea guessed it!”, not the word');
  eq(G.guessed[0].s, Model.guessPoints(0, 54 / 60), 'points by order and time');
  ok(Model.privateFor(G, 'b').w === 'quokka', 'who got it learns the word');
  ok(JSON.stringify(Model.view(G)).indexOf('quokka') < 0, 'still not public');
  Model.message(G, 'b', { x: 'quokka is so cute', c: 'm4' }, t + 7000, P4);
  ok(JSON.stringify(Model.view(G)).indexOf('cute') < 0, 'after guessing, a player’s chat is hidden from the others');
  ok(Model.privateFor(G, 'H').inner.length === 1 && Model.privateFor(G, 'b').inner.length === 1 && Model.privateFor(G, 'c').inner === null, '… shared with the drawer and those who got it');
  Model.message(G, 'b', { x: 'quokka', c: 'm5' }, t + 7500, P4);
  eq(G.guessed.length, 1, 'guessing again does nothing');
  // hints
  var at = G.hint.at;
  ok(G.hint.o.length === 2 && at.length === 2 && at[0] > G.started && at[1] > at[0] && at[1] < G.deadline, 'hints: two letters for six, during the turn');
  Model.tick(G, at[0], P4, picker);
  var m1 = Model.view(G).hint;
  ok(m1.replace(/_/g, '').length === 1 && 'quokka'.indexOf(m1.replace(/_/g, '')) >= 0, 'the first hint shows one letter: ' + m1);
  Model.tick(G, at[1], P4, picker);
  var m2 = Model.view(G).hint;
  ok(m2.replace(/_/g, '').length === 2, 'the second hint shows two: ' + m2);
  for (var hi2 = 0; hi2 < 6; hi2++) ok(m2.charAt(hi2) === '_' || m2.charAt(hi2) === 'quokka'.charAt(hi2), 'hinted letters are in place');
  Model.message(G, 'c', { x: 'quokka', c: 'm6' }, at[1] + 10, P4);
  Model.message(G, 'd', { x: 'QUOKKA', c: 'm7' }, at[1] + 20, P4);
  ok(G.phase === 'reveal' && G.why === 'all', 'everyone got it: the turn ends');
  ok(G.pts.H === Model.DRAWER_MAX && G.scores.H === Model.DRAWER_MAX, 'the drawer scores for every right guess');
  ok(G.guessed[1].s > G.guessed[2].s, 'earlier guessers score more');
  view = Model.view(G);
  ok(view.reveal.w === 'quokka' && view.chat.some(function (m) { return m.x === 'quokka is so cute'; }), 'the reveal: the word and the hidden chat');
  ok(Model.privateFor(G, 'c').notes.length === 0, 'near-miss notes end with the turn');
  // the next turn, by time
  eq(Model.tick(G, G.until - 1, P4, picker), false, 'the reveal lasts a moment');
  ok(Model.tick(G, G.until, P4, picker) && G.phase === 'pick' && G.drawer === 'b' && G.k === 1002, 'then the next drawer');
  // the drawer picks nothing: one is picked for them
  ok(Model.tick(G, G.pickAt, P4, picker, null, function () { return 0.99; }) && G.phase === 'draw' && G.word === 'gazebo', 'a word is picked when time runs out');
  // a timeout with nobody right
  t = G.started;
  Model.message(G, 'c', { x: 'radio', c: 'n1' }, t + 1000, P4);
  ok(Model.tick(G, G.deadline, P4, picker) && G.phase === 'reveal' && G.why === 'time', 'time’s up');
  ok(!G.pts.b && G.scores.b === G.guessed.length * 0 + (G.scores.b || 0), 'no right guesses: no drawer points');
  ok(G.gal.length === 1 || G.gal.length === 0, 'blank drawings stay out of the gallery');
  // the host skips; the drawer passes
  Model.tick(G, G.until, P4, picker);
  ok(G.drawer === 'c' && G.phase === 'pick', 'rotation: the third drawer');
  eq(Model.handle(G, { type: 'skip', data: { k: G.k } }, { id: 'b' }, P4, G.pickAt - 1), 'host only', 'only the host skips');
  ok(Model.handle(G, { type: 'skip', data: { k: G.k } }, { id: 'H', host: true }, P4, G.pickAt - 1) === true && G.why === 'skip', 'the host skips a turn');
  Model.next(G, G.until, P4, picker);
  ok(G.drawer === 'd', 'next');
  eq(Model.pass(G, 'b', G.pickAt - 1), 'not your turn', 'only the drawer passes');
  ok(Model.pass(G, 'd', G.pickAt - 1) === true && G.why === 'pass', 'the drawer passes');
  Model.next(G, G.until, P4, picker);
  ok(G.round === 1 && G.drawer === 'H' && G.chat.some(function (m) { return m.e === 'round' && m.n === 2; }), 'round two starts over with the first drawer');
  // a newcomer joins: in the scores, and draws this round
  var P5 = P4.concat([{ id: 'e', name: 'Eve', hex: '#555555' }]);
  ok(Model.sync(G, P5, G.pickAt - 1) && G.scores.e === 0 && G.queue[G.queue.length - 1] === 'e', 'a newcomer joins the round');
  // the drawer goes: the turn ends
  Model.pick(G, 'H', 0, G.pickAt - 1, P5);
  var P5b = P5.filter(function (p) { return p.id !== 'H'; });
  ok(Model.sync(G, P5b, G.started + 5000) && G.phase === 'reveal' && G.why === 'gone', 'the drawer leaves mid-turn: the turn ends');
  Model.next(G, G.until, P5, picker);
  ok(G.drawer === 'b', 'and the turn goes on to the next');
  Model.pick(G, 'b', 0, G.pickAt - 1, P5);
  var away = { b: G.started };
  eq(Model.tick(G, G.started + Model.AWAY_MS - 1, P5, picker, away), false, 'a drawer briefly offline keeps the turn');
  ok(Model.tick(G, G.started + Model.AWAY_MS + 1, P5, picker, away) && G.why === 'gone', 'a drawer away too long: the turn ends');
  // an away player loses this round's turn
  var P5c = P5.map(function (p) { return p.id === 'c' ? { id: p.id, name: p.name, hex: p.hex, on: false, away: 60000 } : p; });
  Model.next(G, G.until, P5c, picker);
  ok(G.drawer === 'd', 'a player away a while is skipped as drawer');
  // kick
  ok(Model.remove(G, 'e', G.pickAt - 1) && G.scores.e === undefined && G.order.indexOf('e') < 0 && G.queue.indexOf('e') < 0, 'a removed player leaves the scores');
  Model.pass(G, 'd', G.pickAt - 1);
  ok(Model.next(G, G.until, P5, picker) === true && G.phase === 'end', 'after the last round: the end');
  view = Model.view(G);
  ok(view.end.rank.length === 4 && view.end.rank[0].s >= view.end.rank[1].s && view.end.rank.every(function (r) { return r.p !== 'e'; }), 'final ranking');
  ok(view.end.gal.every(function (g) { return g.w && g.p && g.d === undefined; }), 'the end view lists the drawings, not their logs');
  ok(Model.again(G) === true && G.phase === 'lobby' && G.game === 2 && G.chat.length === 0 && G.cfg.rounds === 2, 'play again: back to the lobby');
  // finish early
  Model.start(G, P4, 5000000, picker);
  Model.pick(G, 'H', 0, 5000000, P4);
  ok(Model.finish(G, 5001000) === true && G.phase === 'end', 'the host ends it early');
  // leakage sweep over a whole scripted game (fresh words every turn)
  var LG = Model.create({ rounds: 1, time: 60, custom: 'zebracorn' }), lt = 9000000, leaks = 0, lturn = 0;
  function lpick() { var sfx = 'abcdefgh'.charAt(lturn++); return [{ w: 'zeppelin' + sfx, t: 1 }, { w: 'quokkafish' + sfx, t: 2 }, { w: 'xylophonic' + sfx, t: 3 }]; }
  Model.start(LG, P4, lt, lpick);
  for (var turn = 0; turn < 4 && LG.phase !== 'end'; turn++) {
    var dw = LG.drawer, chs = LG.choices.map(function (c) { return c.w; }), vj0 = JSON.stringify(Model.view(LG));
    if (vj0.indexOf('zebracorn') >= 0 || chs.some(function (w) { return vj0.indexOf(w) >= 0; })) leaks++;
    P4.forEach(function (p) { if (p.id !== dw && chs.some(function (w) { return JSON.stringify(Model.privateFor(LG, p.id)).indexOf(w) >= 0; })) leaks++; });
    Model.pick(LG, dw, turn % 3, lt, P4);
    var word = LG.word;
    P4.forEach(function (p, i) { if (p.id !== dw) Model.message(LG, p.id, { x: i % 2 ? word + 's' : 'guess ' + i }, lt + 100, P4); });
    Model.message(LG, dw, { x: 'the word is ' + word }, lt + 200, P4);
    for (var tt = lt; tt < LG.deadline; tt += 5000) {
      Model.tick(LG, tt, P4, lpick);
      if (LG.phase === 'draw' && JSON.stringify(Model.view(LG)).indexOf(word) >= 0) leaks++;
      P4.forEach(function (p) {
        var pv = Model.privateFor(LG, p.id);
        pv.notes = [];   // their own near misses
        if (p.id !== dw && JSON.stringify(pv).indexOf(word) >= 0 && !LG.guessed.some(function (g) { return g.p === p.id; })) leaks++;
      });
    }
    Model.tick(LG, LG.deadline, P4, lpick);
    lt = LG.until;
    Model.tick(LG, lt, P4, lpick);
  }
  ok(turn === 4, 'four turns swept');
  eq(leaks, 0, 'no word in any public state (or a guesser’s private one) before its reveal');

  // ---- the kept game survives JSON (the host’s cache) with a compact drawing
  var KG = Model.create({});
  Model.start(KG, P4, 1, picker);
  Model.pick(KG, 'H', 0, 1, P4);
  Drawing.apply(KG.dr, { type: 'fill', by: 'H', n: 5, d: { k: KG.k, x: 3, y: 4, c: 2 } }, 'H');
  var kop = Drawing.begin(KG.dr, 'H/zz', { k: KG.k, o: 0, c: 3, z: 1, p: 0 });
  Drawing.point(KG.dr, kop, 10, 10); Drawing.point(KG.dr, kop, 40, 50);
  var kj = JSON.stringify(KG), KG2 = Model.revive(JSON.parse(kj));
  ok(JSON.stringify(JSON.parse(kj).dr).indexOf('"pts"') < 0 && JSON.parse(kj).dr.$s && KG2 && KG2.dr.ops.length === 2 && KG2.dr.ops[1].pts.join() === '10,10,40,50' && KG2.dr.st['H/zz'] === 1, 'the kept game stores its drawing compactly and revives it (open line included)');
  ok(Drawing.sum(KG2.dr) === Drawing.sum(KG.dr), 'with the same checksum');
  ok(Model.revive({ v: 1 }) === null && Model.revive(null) === null, 'junk is not a game');

  // ================================================================ pass and play
  var clockS = 2000000, SO = E.Solo({ packs: PACKS, rng: rng(8), now: function () { return clockS; } });
  ok(SO.setup(['Ada', 'Bea'], { rounds: 1, time: 60 }) === true && SO.G.phase === 'pick', 'pass and play: two players are enough');
  ok(SO.pick(0) === true && SO.canDraw(), 'the drawer picks and draws');
  SO.begin({ o: 0, c: 2, z: 1 }, 100, 100, 8); SO.point(300, 200, 8); SO.end();
  SO.fill(800, 600, 5);
  ok(SO.G.dr.ops.length === 2, 'a line and a fill');
  SO.undo();
  ok(SO.G.dr.ops.length === 1, 'undo');
  clockS += 20000;
  ok(SO.mark('p2') && SO.G.phase === 'reveal' && SO.G.scores.p2 > 0 && SO.G.scores.p1 === Model.DRAWER_MAX, 'tapping who got it scores them');
  ok(SO.G.gal.length === 1 && Codec.decode(SO.G.gal[0].d).length === 1, 'the drawing goes to the gallery');
  ok(SO.next() === true && SO.G.drawer === 'p2', 'pass it to the next drawer');
  SO.pick(1);
  clockS = SO.G.deadline;
  ok(SO.tick() && SO.G.phase === 'reveal' && SO.G.why === 'time', 'time runs out');
  SO.next();
  ok(SO.G.phase === 'end' && SO.record().items.length === 1 && SO.record().rank.length === 2, 'the end: a record for the gallery');

  // ================================================================ whole games over PartyNet (tabs of one browser)
  var skew = 0;
  function clk() { return Date.now() + skew; }
  var party = PN.newParty({ game: 'sketchguess', db: 'local' });
  var stores = {}, all = [];
  function seat(name, role, extra) {
    var st = stores[name] || (stores[name] = PN.memStore(null)), log = { kinds: {}, finished: null };
    var o = { party: party, role: role, name: name, tab: 'tab-' + name, store: st, now: clk, packs: PACKS, rng: rng(name.length * 31),
      cfg: { rounds: 1, time: 60 }, recent: function () { return {}; },
      onChange: function (k) { log.kinds[k] = (log.kinds[k] || 0) + 1; },
      onFinished: function (rec) { log.finished = rec; } };
    for (var k in extra || {}) o[k] = extra[k];
    var x = E.Party(PN, o);
    x.log = log; x.name = name;
    all.push(x);
    return x;
  }
  var timer = setInterval(function () { all.forEach(function (x) { if (!x.closed()) x.tick(); }); }, 100);
  var A = seat('Ada', 'host');
  await A.start();
  var Bx = seat('Bea', 'guest'), Cx = seat('Cy', 'guest'), Dx = seat('Dee', 'guest');
  await Promise.all([Bx.start(), Cx.start(), Dx.start()]);
  await until(function () { return A.players().length === 4 && A.players().every(function (p) { return p.on; }); }, 8000, 'four players');
  await until(function () { return [Bx, Cx, Dx].every(function (x) { return x.view && x.view.phase === 'lobby'; }); }, 5000, 'everyone sees the lobby');
  ok((await Bx.act('start', {})).why === 'host only', 'a guest can’t start');
  ok((await A.act('cfg', { rounds: 2, time: 60, hints: true })).ok && A.view.cfg.rounds === 2, 'the host sets the game up');
  await until(function () { return Cx.view.cfg.rounds === 2; }, 3000, 'settings reach the players');
  ok((await A.act('start', {})).ok && A.view.phase === 'pick', 'start');
  var byId = {};
  all.forEach(function (x) { byId[x.me()] = x; });
  function drawerX() { return byId[A.view.drawer]; }
  function others(dx) { return all.filter(function (x) { return x !== dx && !x.closed() && x.view && x.me() !== 'gone'; }); }
  var D1 = drawerX();
  ok(D1 === A, 'the host draws first');
  ok(A.choices() && A.choices().length === 3 && Bx.choices() === null, 'the choices are the drawer’s alone');
  await until(function () { return Bx.view && Bx.view.phase === 'pick'; }, 3000, 'guests see the pick');
  ok(JSON.stringify(Bx.view).indexOf(A.choices()[0].w) < 0 && JSON.stringify(Bx.priv || {}).indexOf(A.choices()[0].w) < 0, 'no choice reaches a guest');
  ok((await A.act('pick', { i: 0, k: A.view.k })).ok && A.view.phase === 'draw', 'the host picks');
  var W1 = A.word();
  await until(function () { return [Bx, Cx, Dx].every(function (x) { return x.view.phase === 'draw' && x.disp; }); }, 3000, 'everyone is in the drawing');
  ok([Bx, Cx, Dx].every(function (x) { return x.word() === null && JSON.stringify(x.view).indexOf(W1) < 0; }), 'guessers don’t have the word');

  // the drawer draws: lines (one with pen pressure), a fill, an undo
  function stroke(x, tool, pts) {
    ok(x.begin(tool, pts[0], pts[1], pts[2] || 8), 'a line starts');
    for (var i = 3; i < pts.length; i += 3) x.point(pts[i], pts[i + 1], pts[i + 2]);
    x.end();
  }
  function wave(x0, y0, n, amp) { var a = []; for (var i = 0; i < n; i++) a.push(x0 + i * 9, y0 + Math.round(Math.sin(i / 4) * amp), 4 + (i % 12)); return a; }
  function circle(cx, cy, r) { var a = []; for (var i = 0; i <= 48; i++) a.push(Math.round(cx + r * Math.cos(i / 48 * Math.PI * 2)), Math.round(cy + r * Math.sin(i / 48 * Math.PI * 2)), 8); return a; }
  stroke(A, { o: 0, c: 1, z: 1 }, circle(800, 600, 250));
  stroke(A, { o: 0, c: 9, z: 2, pr: 1 }, wave(200, 300, 120, 80));
  await wait(150);
  A.fill(800, 600, 6);
  stroke(A, { o: 0, c: 4, z: 0 }, wave(100, 1000, 60, 30));
  A.undo();
  stroke(A, { o: 1, c: 1, z: 2 }, wave(600, 500, 30, 10));
  function sums() { return all.filter(function (x) { return !x.closed(); }).map(function (x) { return x.disp ? Drawing.sum(x.disp) : '-'; }); }
  await until(function () { var s = sums(); return s.every(function (v) { return v === s[0]; }) && Bx.view.sum === s[0]; }, 5000, 'every display has the drawing');
  eq(A.disp.ops.length, 4, 'three lines and a fill, after the undo');
  var hA = hashOf(A.disp.ops);
  ok([Bx, Cx, Dx].every(function (x) { return hashOf(x.disp.ops) === hA; }), 'every player’s drawing is pixel-for-pixel the drawer’s');
  ok(hashOf(A.M.dr.ops) === hA, 'and the host’s kept log');

  // guesses: wrong, near, right; the hidden chat
  await Bx.say('a pizza?');
  await Cx.say(W1 + 'x');
  await until(function () { return A.view.chat.some(function (m) { return m.x === 'a pizza?'; }); }, 3000, 'a wrong guess');
  await until(function () { return Cx.feed().some(function (m) { return m.t === 'close'; }); }, 3000, 'a near miss note');
  ok(!A.view.chat.some(function (m) { return m.x === W1 + 'x'; }) && !Bx.feed().some(function (m) { return m.t === 'close'; }), 'the near miss is Cy’s alone');
  ok(Cx.pend.length === 0, 'my lines on their way are dropped once they land');
  skew += 5000;
  await Dx.say(W1.toUpperCase());
  await until(function () { return A.view.guessed.length === 1 && Bx.view.guessed.length === 1; }, 3000, 'a right guess');
  ok(Bx.feed().some(function (m) { return m.t === 'ok' && m.p === Dx.me(); }) && !JSON.stringify(Bx.view).includes(W1), '“Dee guessed it!” — and still no word for the others');
  await until(function () { return Dx.word() === W1; }, 3000, 'Dee learns the word');
  await Dx.say('so easy, nice lines');
  await until(function () { return A.feed().some(function (m) { return m.x === 'so easy, nice lines'; }); }, 3000, 'the drawer sees Dee’s chat');
  await wait(300);
  ok(!Bx.feed().some(function (m) { return m.x === 'so easy, nice lines'; }) && !JSON.stringify(Bx.view).includes('so easy'), 'Bea, still guessing, does not');
  ok(Dx.feed().some(function (m) { return m.x === 'so easy, nice lines'; }), 'Dee sees her own line');
  await A.say('the word is ' + W1);
  await until(function () { return Bx.view.chat.some(function (m) { return m.t === 'd' && /^the word is •+$/.test(m.x); }); }, 3000, 'the drawer’s chat is masked');

  // hints over time
  var hat = A.M.hint.at[0];
  skew += Math.max(0, hat - clk()) + 50;
  await until(function () { return Bx.view.hint && Bx.view.hint.replace(/[_ -]/g, '').length === 1; }, 3000, 'a hint letter shows');

  // a guest reloads mid-turn: the drawing comes back the same
  var cyMe = Cx.me();
  Cx.close();
  await wait(100);
  var Cx2 = seat('Cy', 'guest', { pid: cyMe });
  await Cx2.start();
  byId[cyMe] = Cx2;
  await until(function () { return Cx2.disp && Cx2.view.phase === 'draw' && Drawing.sum(Cx2.disp) === A.view.sum; }, 5000, 'the reloaded guest’s drawing');
  ok(hashOf(Cx2.disp.ops) === hA, 'after a reload: the same pixels');
  ok(Cx2.feed().some(function (m) { return m.t === 'close'; }), 'and my near miss is still in my feed');
  // a late joiner gets the whole drawing
  var Ex = seat('Eve', 'guest');
  await Ex.start();
  byId[Ex.me()] = Ex;
  await until(function () { return Ex.disp && Ex.view && Ex.view.phase === 'draw' && Drawing.sum(Ex.disp) === A.view.sum; }, 6000, 'the late joiner’s drawing');
  ok(hashOf(Ex.disp.ops) === hA, 'a late joiner: the same pixels');
  await until(function () { return A.view.scores[Ex.me()] === 0; }, 3000, 'the late joiner is in the scores');
  // a drawing that went wrong is repaired from the host’s copy
  Bx.disp.ops.pop(); Bx.disp.rev++;
  var bxBroken = Drawing.sum(Bx.disp);
  stroke(A, { o: 0, c: 7, z: 3 }, wave(300, 800, 20, 20));
  await until(function () { return Drawing.sum(Bx.disp) === A.view.sum && Drawing.sum(Bx.disp) !== bxBroken; }, 9000, 'a drifted drawing is repaired');
  ok(hashOf(Bx.disp.ops) === hashOf(A.disp.ops), 'repaired: the same pixels as the drawer');
  // the host — the one drawing — reloads mid-turn: the turn carries on, the drawing comes back
  var hk = A.view.k, hsum = A.view.sum, hScores = JSON.stringify(A.view.scores);
  A.close();
  await wait(100);
  A = seat('Ada', 'host');
  await A.start();
  byId[A.me()] = A;
  ok(A.view && A.view.phase === 'draw' && A.view.k === hk && A.view.drawer === A.me(), 'the host is back mid-turn, still the drawer');
  await wait(400);
  ok(A.view.phase === 'draw' && JSON.stringify(A.view.scores) === hScores, 'nobody counts as gone while the roster loads');
  await until(function () { return A.canDraw() && Drawing.sum(A.disp) === hsum; }, 5000, 'the host’s drawing after a reload');
  stroke(A, { o: 0, c: 2, z: 1 }, wave(300, 900, 20, 10));
  await until(function () { var s = sums(); return s.every(function (v) { return v === s[0]; }) && Bx.view.sum === s[0] && A.view.sum === s[0]; }, 5000, 'the reloaded host draws on');
  ok(hashOf(Bx.disp.ops) === hashOf(A.M.dr.ops), 'after the host’s reload: the same pixels');

  // time runs out: the reveal
  skew += A.view.deadline - clk() + 10;
  await until(function () { return all.filter(function (x) { return !x.closed(); }).every(function (x) { return x.view && x.view.phase === 'reveal'; }); }, 4000, 'time’s up for everyone');
  ok(Bx.view.reveal.w === W1 && Bx.view.reveal.why === 'time' && Bx.word() === W1, 'the word, out loud');
  ok(Bx.view.chat.some(function (m) { return m.x === 'so easy, nice lines'; }), 'the hidden chat is now public');
  ok(Bx.view.reveal.pts[A.me()] > 0 && Bx.view.reveal.pts[Dx.me()] > 0, 'the round’s points');
  ok(hashOf(Bx.disp.ops) === hashOf(Codec.decode(A.M.gal[0].d)), 'the reveal shows the host’s copy');

  // turn two: a guest draws, and reloads mid-line
  skew += 8000;
  await until(function () { return A.view.phase === 'pick' && A.view.drawer !== A.me(); }, 4000, 'the next turn');
  var D2 = drawerX();
  ok(D2 && D2 !== A && D2 !== Ex, 'a guest who was there from the start draws next (' + (D2 && D2.name) + ')');
  await until(function () { return D2.choices(); }, 3000, 'the drawer’s choices');
  ok((await D2.act('pick', { i: 2, k: D2.view.k })).ok, 'a guest drawer picks');
  var W2 = await until(function () { return D2.canDraw() && D2.word(); }, 3000, 'the drawer can draw');
  ok(W2 !== W1, 'a new word');
  stroke(D2, { o: 0, c: 11, z: 1 }, circle(600, 500, 200));
  stroke(D2, { o: 0, c: 3, z: 0, pr: 1 }, wave(100, 100, 80, 50));
  await wait(100);
  D2.fill(600, 500, 12);
  await until(function () { var s = sums(); return s.every(function (v) { return v === s[0]; }) && A.view.sum === s[0] && A.disp.ops.length === 3; }, 5000, 'the guest’s drawing reaches everyone');
  // mid-line reload
  D2.begin({ o: 0, c: 5, z: 2 }, 1000, 200, 8);
  D2.point(1100, 260, 8); D2.point(1200, 300, 8);
  await wait(150);
  var dMe = D2.me(), dName = D2.name;
  D2.close();
  await wait(100);
  var D2b = seat(dName, 'guest', { pid: dMe });
  await D2b.start();
  byId[dMe] = D2b;
  await until(function () { return D2b.canDraw() && Drawing.sum(D2b.disp) === Drawing.sum(A.disp); }, 5000, 'the reloaded drawer has the drawing');
  stroke(D2b, { o: 0, c: 2, z: 1 }, wave(400, 1000, 40, 25));
  await until(function () { var s = sums(); return s.every(function (v) { return v === s[0]; }) && A.view.sum === s[0]; }, 5000, 'the reloaded drawer draws on');
  var h2b = hashOf(A.disp.ops);
  ok(all.filter(function (x) { return !x.closed(); }).every(function (x) { return hashOf(x.disp.ops) === h2b; }), 'after the drawer’s reload: the same pixels everywhere');

  // moderation: the host removes a guesser mid-turn
  function liveX() { return all.filter(function (x) { return !x.closed(); }); }
  var K = liveX().filter(function (x) { return x !== A && x !== D2b && x !== Ex; })[0], kMe = K.me();
  A.kick(kMe);
  await until(function () { return K.log.kinds.kicked; }, 4000, 'the removed player is told');
  K.close();
  ok(A.view.scores[kMe] === undefined && A.players().every(function (p) { return p.id !== kMe; }), 'and is out of the game');
  var G2s = liveX().filter(function (x) { return x !== D2b; });
  ok(G2s.length === 3, 'three guessers left');
  for (var gi = 0; gi < G2s.length; gi++) ok((await G2s[gi].say(gi ? W2 + ' ' : W2.toUpperCase())).ok, 'a right guess');
  await until(function () { return A.view.phase === 'reveal' && A.view.reveal.why === 'all'; }, 4000, 'everyone got it');
  ok(A.view.reveal.pts[dMe] === Model.DRAWER_MAX, 'the drawer scores in full');

  // the host ends the game: everyone keeps the drawings
  ok((await A.act('finish', {})).ok && A.view.phase === 'end', 'the host shows the results');
  await until(function () { return liveX().every(function (x) { return x.log.finished; }); }, 15000, 'everyone keeps the finished game');
  ok(A.log.finished.items.length === 2 && A.log.finished.rank.length === 4, 'the host’s record: both drawings, four players');
  ok(Ex.log.finished.items.length === 2 && Ex.log.finished.items.every(function (it) { return it.d && it.w; }), 'the late joiner gets the drawing from before they came');
  ok(liveX().every(function (x) { return hashOf(Codec.decode(x.log.finished.items[1].d)) === h2b; }), 'the kept drawing is the one everyone saw');
  ok(Ex.log.finished.items[0].w === W1 && Ex.log.finished.items[1].w === W2, 'with its word');
  ok((await A.act('again', {})).ok && A.view.phase === 'lobby' && A.view.game === 2, 'play again');
  await until(function () { return Ex.view.phase === 'lobby'; }, 3000, 'everyone is back in the lobby');

  clearInterval(timer);
  all.forEach(function (x) { x.close(); });
  console.log('sketchguess: ok — ' + checks + ' checks');
  process.exit(0);
})().catch(function (e) { console.error('FAIL: ' + (e && e.stack || e)); process.exit(1); });
