/* Headless checks for the Flank & Fire engine (rules, captures, turns, saves, CPU).
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/flankfire/flankfire.test.js */
'use strict';
var assert = require('assert');

var E = require('./flankfire.js');
var widget = null, css = [];
global.window = { Cade: { loadCSS: function (p) { css.push(p); }, asset: function (p) { return './' + p; }, registerWidget: function (w) { widget = w; } } };
delete require.cache[require.resolve('./flankfire.js')];
require('./flankfire.js');
delete global.window;

var passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
var B = E.BLUE, R = E.RED;
var LET = { Q: E.HQ, I: E.INF, A: E.ARM, P: E.AIR, R: E.ART, T: E.AART, H: E.HART };
var DIRS = { N: 0, NE: 1, E: 2, SE: 3, S: 4, SW: 5, W: 6, NW: 7 };
function sq(name) { return (8 - (+name[1])) * 8 + 'abcdefgh'.indexOf(name[0]); }
// A position from { e4: 'BI', e5: 'RI', g1: 'BR:N' }; empty reserves unless given.
function P(spec, side, res) {
  var b = new Int8Array(64), r = new Int8Array(16);
  for (var k in spec) {
    var s = spec[k], sd = s[0] === 'B' ? B : R, t = LET[s[1]], d = s.indexOf(':') > 0 ? DIRS[s.split(':')[1]] : (t >= E.ART ? E.fwd(sd) : 0);
    b[sq(k)] = E.mk(sd, t, d);
  }
  if (res) for (var key in res) { var sd2 = key[0] === 'B' ? B : R; r[E.ri(sd2, LET[key[1]])] = res[key]; }
  return { b: b, res: r, side: side || B, acts: 0, used: [], result: null, cap: 0 };
}
function acts(pos, from) { return E.genActions(pos).filter(function (a) { return from == null || a.f === sq(from); }); }
function dests(pos, from) {
  var o = {};
  acts(pos, from).forEach(function (a) { if (a.k === 0) o[E.sqName(a.t)] = 1; });
  return Object.keys(o).sort();
}
function moveTo(pos, from, to, x) {
  return acts(pos, from).filter(function (a) { return a.k === 0 && a.t === sq(to) && (x === undefined || a.x === (x === null ? -1 : sq(x))); });
}
function names(list) { return list.map(E.sqName).sort(); }

test('registers as a widget with its css', function () {
  assert.ok(widget && widget.name === 'Flank & Fire' && typeof widget.open === 'function');
  assert.strictEqual(css[0], 'flankfire.css');
  assert.strictEqual(widget._engine.WIN, E.WIN);
});

test('setup: five pieces a side in opposite corners, thirteen in reserve, Blue first', function () {
  var p = E.initPos(), on = { 1: [], '-1': [] };
  for (var i = 0; i < 64; i++) if (p.b[i]) on[p.b[i] > 0 ? 1 : -1].push(E.sqName(i) + ':' + E.TYPES[E.pt(p.b[i])].key);
  assert.deepStrictEqual(on[1].sort(), ['f2:inf', 'g1:art', 'g2:inf', 'h1:hq', 'h2:inf']);
  assert.deepStrictEqual(on[-1].sort(), ['a7:inf', 'a8:hq', 'b7:inf', 'b8:art', 'c7:inf']);
  assert.strictEqual(E.pdir(p.b[sq('g1')]), 0, 'Blue artillery faces up the board');
  assert.strictEqual(E.pdir(p.b[sq('b8')]), 4, 'Red artillery faces down');
  var tot = 0; for (var t = 2; t < 8; t++) tot += p.res[E.ri(B, t)];
  assert.strictEqual(tot, 13);
  assert.deepStrictEqual([p.res[E.ri(B, E.INF)], p.res[E.ri(B, E.ARM)], p.res[E.ri(B, E.AIR)], p.res[E.ri(B, E.ART)], p.res[E.ri(B, E.AART)], p.res[E.ri(B, E.HART)]], [5, 3, 1, 2, 1, 1]);
  assert.strictEqual(p.side, B);
});

test('opening: 57 actions (12 infantry steps, 9 artillery options, 36 reinforcements)', function () {
  var a = E.legal(E.newGame());
  assert.strictEqual(a.length, 57);
  assert.strictEqual(a.filter(function (x) { return x.k === 2; }).length, 36);
  assert.strictEqual(a.filter(function (x) { return x.k === 1; }).length, 4);
});

test('every piece steps one square any way; armored up to two in a straight line, no jumping', function () {
  var p = P({ d4: 'BI', a8: 'RQ', h1: 'BQ' });
  assert.deepStrictEqual(dests(p, 'd4'), ['c3', 'c4', 'c5', 'd3', 'd5', 'e3', 'e4', 'e5']);
  var p2 = P({ d4: 'BA', d5: 'BI', a8: 'RQ', h1: 'BQ' });
  var d = dests(p2, 'd4');
  assert.ok(d.indexOf('b2') >= 0 && d.indexOf('f6') >= 0 && d.indexOf('d2') >= 0, 'two squares straight: ' + d);
  assert.ok(d.indexOf('d6') < 0, 'may not jump the piece on d5');
  assert.ok(d.indexOf('e6') < 0 && d.indexOf('c6') < 0, 'no bending: ' + d);
});

test('artillery fires 2 squares (heavy 3) the way it faces, through pieces', function () {
  var p = P({ d4: 'BR:N', f4: 'BH:E', d5: 'RI' });
  assert.deepStrictEqual(names(E.fireOf(sq('d4'), p.b[sq('d4')])), ['d5', 'd6']);
  assert.deepStrictEqual(names(E.fireOf(sq('f4'), p.b[sq('f4')])), ['g4', 'h4']);
  var m = E.bombMask(p.b, B), hit = [];
  for (var i = 0; i < 64; i++) if (m[i]) hit.push(i);
  assert.deepStrictEqual(names(hit), ['d5', 'd6', 'g4', 'h4']);
  var p3 = P({ a1: 'BH:NE' });
  assert.deepStrictEqual(names(E.fireOf(sq('a1'), p3.b[sq('a1')])), ['b2', 'c3', 'd4']);
});

test('nothing moves into or through enemy fire', function () {
  // Red artillery on d8 facing S fires on d7, d6. Blue armored on d5 may not go to d6 / d7 / through d6.
  var p = P({ d8: 'RR:S', d5: 'BA', h1: 'BQ', a8: 'RQ' });
  var d = dests(p, 'd5');
  assert.ok(d.indexOf('d6') < 0 && d.indexOf('d7') < 0, d.join());
  var p3 = P({ f8: 'RH:SW', d5: 'BA', h1: 'BQ', a8: 'RQ' });   // fires e7, d6, c5
  var d3 = dests(p3, 'd5');
  assert.ok(d3.indexOf('d6') < 0 && d3.indexOf('c5') < 0, d3.join());
  assert.ok(d3.indexOf('d7') < 0, 'through d6 is blocked: ' + d3.join());
  assert.ok(d3.indexOf('b5') < 0, 'through c5 is blocked: ' + d3.join());
});

test('a lone infantry next to an enemy infantry is a standoff: no capture', function () {
  var p = P({ d4: 'BI', d6: 'RI', h1: 'BQ', a8: 'RQ' });
  var m = moveTo(p, 'd4', 'd5');
  assert.strictEqual(m.length, 1);
  assert.strictEqual(m[0].x, -1);
  var after = E.applyAction(p, m[0]);
  assert.deepStrictEqual(E.engagements(after.b).map(function (x) { return names(x); }), [['d5', 'd6']]);
});

test('a second infantry beside an engaged enemy captures it', function () {
  var p = P({ d5: 'BI', d6: 'RI', f6: 'BI', h1: 'BQ', a8: 'RQ' });
  var m = moveTo(p, 'f6', 'e6');
  assert.strictEqual(m.length, 1);
  assert.strictEqual(E.sqName(m[0].x), 'd6');
  var after = E.applyAction(p, m[0]);
  assert.strictEqual(after.b[sq('d6')], 0);
  assert.strictEqual(after.b[sq('e6')], E.mk(B, E.INF));
  assert.strictEqual(after.cap, E.mk(R, E.INF));
});

test('the mover must engage a free enemy instead of capturing', function () {
  // d6 is engaged with d5; e7 is free. Moving to e6 touches both -> engage e7, no capture.
  var p = P({ d5: 'BI', d6: 'RI', e7: 'RI', f6: 'BI', h1: 'BQ', a8: 'RQ' });
  var m = moveTo(p, 'f6', 'e6');
  assert.strictEqual(m.length, 1);
  assert.strictEqual(m[0].x, -1);
});

test('one capture per move; the player picks which', function () {
  // e5 lands beside d5 (engaged with c5) and f5 (engaged with g5)
  var p2 = P({ c5: 'BI', d5: 'RI', g5: 'BI', f5: 'RI', e6: 'BA', h1: 'BQ', a8: 'RQ' });
  var m2 = moveTo(p2, 'e6', 'e5');
  assert.deepStrictEqual(names(m2.map(function (a) { return a.x; })), ['d5', 'f5']);
});

test('infantry never captures diagonally', function () {
  var p = P({ d5: 'BI', d6: 'RI', f6: 'BI', h1: 'BQ', a8: 'RQ' });
  var m = moveTo(p, 'f6', 'e7');     // e7 is diagonal to d6
  assert.strictEqual(m.length, 1);
  assert.strictEqual(m[0].x, -1);
});

test('one free infantry captures an artillery, but not from in front of it', function () {
  var p = P({ d5: 'RR:S', d3: 'BI', c4: 'BI', h1: 'BQ', a8: 'RQ' });
  // d4 is the square d5 faces (and it is under fire: can't even go there)
  assert.strictEqual(moveTo(p, 'd3', 'd4').length, 0);
  var p2 = P({ d5: 'RR:S', b5: 'BI', d2: 'BI', h1: 'BQ', a8: 'RQ' });
  var m = moveTo(p2, 'b5', 'c5');
  assert.strictEqual(m.length, 1);
  assert.strictEqual(E.sqName(m[0].x), 'd5');
  // the front rule on its own: an infantry already standing in front doesn't capture at turn start
  var p3 = P({ d5: 'BR:N', d6: 'RI', h1: 'BQ', a8: 'RQ' }, R);
  var b3 = p3.b.slice(), caps = E.startCaptures(b3, R, []);
  assert.strictEqual(caps.length, 0, 'the infantry in front of the artillery cannot take it');
});

test('a diagonally facing artillery can be taken from all four sides', function () {
  ['c5', 'e5', 'd4', 'd6'].forEach(function (s) {
    var spec = { d5: 'RR:SE', h1: 'BQ', a8: 'RQ' };
    spec[s] = 'BI';
    var p = P(spec, R), b = p.b.slice(), caps = E.startCaptures(b, B, []);
    assert.strictEqual(caps.length, 1, s);
    assert.strictEqual(E.sqName(caps[0].sq), 'd5');
  });
});

test('an infantry may not capture an artillery while a free enemy infantry is beside it', function () {
  var p = P({ d5: 'RR:N', e6: 'RI', f5: 'BI', h1: 'BQ', a8: 'RQ' });
  var m = moveTo(p, 'f5', 'e5');
  assert.strictEqual(m.length, 1);
  assert.strictEqual(m[0].x, -1, 'must engage e6');
});

test('zone of control: an infantry next to an enemy infantry cannot step to another square next to one', function () {
  // d4 is engaged with d5; f4 is another enemy infantry
  var p = P({ d4: 'BI', d5: 'RI', f4: 'RI', h1: 'BQ', a8: 'RQ' });
  assert.deepStrictEqual(dests(p, 'd4'), ['c3', 'c4', 'd3', 'e3'], 'c5/e5 touch d5, e4 touches f4');
  // diagonal contact doesn't count
  var p1 = P({ d4: 'BI', d5: 'RI', f5: 'RI', h1: 'BQ', a8: 'RQ' });
  assert.ok(dests(p1, 'd4').indexOf('e4') >= 0);
  // a piece not next to an enemy infantry may walk up to one
  var p0 = P({ d3: 'BI', d5: 'RI', h1: 'BQ', a8: 'RQ' });
  assert.ok(dests(p0, 'd3').indexOf('d4') >= 0);
  // HQ and artillery ignore the zone
  var p2 = P({ d4: 'BR:N', c5: 'RI', h1: 'BQ', a8: 'RQ' });
  assert.ok(dests(p2, 'd4').indexOf('c4') >= 0);
});

test('armored infantry: only the first square counts for the zone of control', function () {
  // d3 is engaged with c3; d6 is another enemy infantry
  var p = P({ d3: 'BA', c3: 'RI', d6: 'RI', h1: 'BQ', a8: 'RQ' });
  var d = dests(p, 'd3');
  ['c2', 'c4', 'b1', 'b5'].forEach(function (s) { assert.ok(d.indexOf(s) < 0, s + ' (first square touches c3): ' + d); });
  assert.ok(d.indexOf('d5') >= 0, 'first square d4 is clear, so landing on d5 beside d6 is fine: ' + d);
});

test('airborne on its back row drops onto any empty square out of enemy fire', function () {
  var p = P({ c1: 'BP', h1: 'BQ', a8: 'RQ', d8: 'RR:S' });
  var d = dests(p, 'c1');
  assert.strictEqual(d.length, 64 - 4 - 2, 'every empty square but d7/d6: ' + d.length);
  assert.ok(d.indexOf('e6') >= 0 && d.indexOf('d7') < 0);
  var p2 = P({ c2: 'BP', h1: 'BQ', a8: 'RQ' });
  assert.strictEqual(dests(p2, 'c2').length, 8, 'off the back row it steps like infantry');
  // and it captures as it lands
  var p3 = P({ c1: 'BP', d5: 'BI', d6: 'RI', h1: 'BQ', a8: 'RQ' });
  var m = moveTo(p3, 'c1', 'c6');
  assert.strictEqual(m.length, 1);
  assert.strictEqual(E.sqName(m[0].x), 'd6');
});

test('reinforcements: any empty back-row square out of enemy fire; artillery faces forward', function () {
  var p = P({ h1: 'BQ', a8: 'RQ', b3: 'RH:S' }, B, { BI: 1, BR: 1 });
  // Red heavy artillery on b3 fires b2, b1: b1 is closed
  var places = E.genActions(p).filter(function (a) { return a.k === 2 && a.ty === E.INF; }).map(function (a) { return E.sqName(a.t); }).sort();
  assert.deepStrictEqual(places, ['a1', 'c1', 'd1', 'e1', 'f1', 'g1']);
  var art = E.genActions(p).filter(function (a) { return a.k === 2 && a.ty === E.ART; })[0];
  var np = E.applyAction(p, art);
  assert.strictEqual(E.pdir(np.b[art.t]), 0);
  assert.strictEqual(np.res[E.ri(B, E.ART)], 0);
  assert.strictEqual(np.used.indexOf(art.t), 0, 'a piece brought in has acted this turn');
  assert.ok(E.genActions(np).every(function (a) { return a.f !== art.t; }));
});

test('artillery: move and face any way for free, or spend an action to turn in place', function () {
  var p = P({ d4: 'BR:N', h1: 'BQ', a8: 'RQ' });
  var rot = acts(p, 'd4').filter(function (a) { return a.k === 1; });
  assert.strictEqual(rot.length, 7);
  var mv = acts(p, 'd4').filter(function (a) { return a.k === 0 && a.t === sq('d5'); });
  assert.strictEqual(mv.length, 8, 'eight facings after the move');
  var np = E.applyAction(p, rot.filter(function (a) { return a.d === 2; })[0]);
  assert.strictEqual(E.pdir(np.b[sq('d4')]), 2);
});

test('start of turn: your artillery destroys enemies left in its fire, never your own', function () {
  var p = P({ d4: 'BR:N', d5: 'RI', d6: 'BI', h1: 'BQ', a8: 'RQ' }, R);
  var b = p.b.slice(), caps = E.startCaptures(b, B, []);
  assert.deepStrictEqual(caps.map(function (c) { return E.sqName(c.sq) + ':' + c.by; }), ['d5:fire']);
  assert.strictEqual(b[sq('d5')], 0);
  assert.ok(b[sq('d6')] > 0);
});

test('start of turn: a capture left set up happens for free', function () {
  // Red engaged d5/d6; a second Blue infantry stands on e6 (it arrived engaged elsewhere, which has since gone)
  var p = P({ d5: 'BI', d6: 'RI', e6: 'BI', h1: 'BQ', a8: 'RQ' }, R);
  var b = p.b.slice(), caps = E.startCaptures(b, B, []);
  assert.deepStrictEqual(caps.map(function (c) { return E.sqName(c.sq) + ':' + c.by; }), ['d6:inf']);
});

test('the HQ falls to two free infantry beside it, or fire it cannot leave', function () {
  var p = P({ d5: 'RQ', c5: 'BI', e4: 'BI', h1: 'BQ' });
  var m = moveTo(p, 'e4', 'e5');
  assert.strictEqual(m.length, 1);
  assert.strictEqual(E.sqName(m[0].x), 'd5');
  var np = E.applyAction(p, m[0]);
  assert.deepStrictEqual(np.result, { winner: B, reason: 'hq' });
  // one infantry beside the HQ is not enough; and an engaged one doesn't count
  var p2 = P({ d5: 'RQ', c5: 'BI', e4: 'BI', f5: 'RI', h1: 'BQ' });
  var m2 = moveTo(p2, 'e4', 'e5');
  assert.strictEqual(m2[0].x, -1, 'e5 must engage f5');
  // fire
  var p3 = P({ a1: 'BQ', a3: 'RR:S', h8: 'RQ' }, B);
  var nx = E.passTurn(Object.assign({}, p3, { acts: 1 }));
  assert.deepStrictEqual(nx.result, { winner: R, reason: 'shelled' });
});

test('a turn: up to three actions, each piece once, then the other side', function () {
  var g = E.newGame();
  var a1 = E.legal(g).filter(function (a) { return a.k === 0 && a.f === sq('f2'); })[0];
  assert.ok(E.play(g, E.encode(a1)));
  assert.ok(E.legal(g).every(function (a) { return a.f !== a1.t; }), 'the moved piece is spent');
  assert.strictEqual(E.endTurn(E.newGame()), null, 'cannot end a turn before acting');
  var a2 = E.legal(g).filter(function (a) { return a.k === 2; })[0];
  E.play(g, E.encode(a2));
  assert.strictEqual(g.pos.side, B);
  var a3 = E.legal(g).filter(function (a) { return a.k === 2; })[0];
  var r = E.play(g, E.encode(a3));
  assert.ok(r.ended, 'the third action ends the turn');
  assert.strictEqual(g.pos.side, R);
  assert.strictEqual(g.turns.length, 2);
  var r2 = E.play(g, E.encode(E.legal(g)[0]));
  assert.ok(r2 && !r2.ended);
  assert.ok(E.endTurn(g).ended, 'ending early after one action');
  assert.strictEqual(g.pos.side, B);
  assert.strictEqual(E.play(g, [0, 0, 0, -1, -1]), null, 'illegal action refused');
});

test('log replay rebuilds the game; a shorter log is an undo', function () {
  var g = E.newGame(), rnd = E.rng(5);
  for (var i = 0; i < 40 && !g.result; i++) {
    var l = E.legal(g);
    if (g.pos.acts > 0 && rnd() < 0.2) E.endTurn(g);
    else E.play(g, E.encode(l[Math.floor(rnd() * l.length)]));
  }
  var g2 = E.replay(g.log);
  assert.ok(g2);
  assert.strictEqual(E.posKey(g2.pos), E.posKey(g.pos));
  assert.strictEqual(g2.pos.acts, g.pos.acts);
  assert.strictEqual(g2.turns.length, g.turns.length);
  var g3 = E.replay(g.log.slice(0, g.log.length - 1));
  assert.ok(g3 && g3.log.length === g.log.length - 1);
  assert.strictEqual(E.replay([[9, 9]]), null);
});

test('threefold repetition draws', function () {
  var g = E.newGame();
  function mv(f, t) { var a = E.legal(g).filter(function (x) { return x.k === 0 && x.f === sq(f) && x.t === sq(t); })[0]; E.play(g, E.encode(a)); E.endTurn(g); }
  for (var i = 0; i < 2 && !g.result; i++) { mv('f2', 'e3'); mv('c7', 'd6'); mv('e3', 'f2'); mv('d6', 'c7'); }
  assert.deepStrictEqual(g.result, { winner: 0, reason: 'repetition' });
});

test('saves round-trip; stats count once', function () {
  var g = E.newGame();
  E.play(g, E.encode(E.legal(g)[3]));
  E.endTurn(g);
  g.mode = 'cpu'; g.level = 3; g.human = B; g.id = 4; g.t = 99; g.undos = 1; g.hints = 2; g.seat = 'face';
  var s = JSON.parse(JSON.stringify(E.gameSave(g))), g2 = E.normGame(s);
  assert.ok(g2);
  assert.strictEqual(E.posKey(g2.pos), E.posKey(g.pos));
  assert.strictEqual(g2.level, 3);
  assert.strictEqual(g2.hints, 2);
  assert.strictEqual(g2.seat, 'face');
  assert.strictEqual(E.normGame({ v: 1, log: [], autoFlip: false }).seat, 'side');   // saves from before seating
  assert.strictEqual(E.normGame({ v: 1, log: [] }).seat, 'pass');
  assert.strictEqual(E.normGame({ v: 1, log: [[7, 7]] }), null);
  assert.strictEqual(E.normGame(null), null);
  var st = E.newStats();
  g.result = { winner: B, reason: 'hq' };
  var info = E.recordResult(st, g, { mode: 'cpu', level: 3, human: B });
  assert.ok(info.won);
  assert.strictEqual(st.lv[3].w, 1);
  assert.strictEqual(st.streak, 1);
  var p = E.normPrefs({ mode: 'pvp', level: 9, color: 'q' });
  assert.deepStrictEqual([p.mode, p.level, p.color, p.seat], ['pvp', 4, 'b', 'pass']);
  assert.strictEqual(E.normPrefs({ seat: 'face' }).seat, 'face');
  assert.strictEqual(E.normPrefs({ seat: 'nope', autoFlip: false }).seat, 'side');
  assert.deepStrictEqual(E.normStats(JSON.parse(JSON.stringify(st))), st);
});

test('CPU: takes an HQ that is there for the taking', function () {
  var p = P({ d5: 'RQ', c5: 'BI', e3: 'BI', h1: 'BQ', h8: 'RI' });
  var r = E.plan(p, E.levelOf(1), E.rng(3), function () { return 0; }, 1e9, false);
  var np = p;
  r.seq.forEach(function (a) { np = E.applyAction(np, a); });
  assert.deepStrictEqual(np.result, { winner: B, reason: 'hq' });
});

test('CPU: steps its HQ out of a lane that is about to be shelled', function () {
  // Blue HQ on h1 boxed by its own pieces except g2 ... Red heavy artillery on h4 facing S hits h3, h2, h1 next Red turn start?
  // It is Blue to move; the HQ is in Red fire NOW (h4 S: h3,h2,h1). Blue must leave h1.
  var p = P({ h1: 'BQ', h4: 'RH:S', a8: 'RQ', b7: 'RI' }, B);
  [2, 4].forEach(function (lv) {
    var r = E.plan(p, E.levelOf(lv), E.rng(11), function () { return 0; }, 1e9, false), np = p;
    r.seq.forEach(function (a) { np = E.applyAction(np, a); });
    var nx = E.passTurn(np);
    assert.ok(!nx.result, 'level ' + lv + ' keeps the HQ alive: ' + r.seq.map(E.actText).join(', '));
  });
});

test('CPU: worker handler returns a legal plan from a log', function () {
  var g = E.newGame();
  var r = E.handle({ id: 7, log: g.log, level: 2, seed: 9 });
  assert.strictEqual(r.id, 7);
  assert.ok(r.seq.length >= 1 && r.seq.length <= 3);
  r.seq.forEach(function (c) { assert.ok(E.play(g, c), 'legal ' + JSON.stringify(c)); });
  var h = E.handle({ id: 8, log: g.log, hint: true, seed: 1 });
  assert.ok(Array.isArray(h.seq));
  assert.strictEqual(E.handle({ id: 9, log: [[5]] }).error, 'bad log');
});

test('CPU self-play stays legal to the end', function () {
  var g = E.newGame(), turns = 0;
  while (!g.result && turns < 30) {
    var side = g.pos.side, r = E.handle({ id: 1, log: g.log, level: 1, seed: 100 + turns });
    for (var i = 0; i < r.seq.length; i++) { var o = E.play(g, r.seq[i]); assert.ok(o, 'legal'); if (o.ended || g.result) break; }
    if (!g.result && g.pos.side === side && g.pos.acts > 0) E.endTurn(g);
    turns++;
  }
  assert.ok(turns > 0);
});

console.log(passed + ' passed');
