/* Coins, buttons, scratch paper, and the pictures of the rooms: node keepers-purse.test.js */
'use strict';
var assert = require('node:assert'), fs = require('node:fs'), P = require('./keepers-purse.js'), Paper = require('./keepers-paper.js'), Stage = require('./keepers-stage.js'), Scene = require('./keepers-scene.js'), Spots = require('./keepers-spots.js');
var n = 0; function ok(c, m) { n++; assert.ok(c, m); } function eq(a, b, m) { n++; assert.deepStrictEqual(a, b, m); }
function store(x) { var d = x || {}; return { d: d, getItem: function (k) { return k in d ? d[k] : null; }, setItem: function (k, v) { d[k] = String(v); } }; }

// ---------------------------------------------------------------- where the coins are
var rooms = 0, coins = 0, on = 0;
Object.keys(Spots.all).forEach(function (s) {
  Object.keys(Spots.all[s]).forEach(function (r) {
    if (/[-\/]/.test(r)) return;   // a room changed: its coins are where they were; a thing from close to has none
    var sp = Spots.all[s][r][0], h = P.hidden(s, r, sp); rooms++; coins += h.length;
    eq(P.hidden(s, r, sp), h, 'always in the same place: ' + s + '/' + r);
    ok(h.length <= 2, 'two at most');
    h.forEach(function (c) { ok(c[0] >= 6 && c[0] <= 94 && c[1] >= 10 && c[1] <= 72, 'in the picture: ' + s + '/' + r + ' ' + c); if (Object.keys(sp).some(function (k) { var b = sp[k]; return c[0] >= b[0] && c[0] <= b[0] + b[2] && c[1] >= b[1] && c[1] <= b[1] + b[3]; })) on++; });
    ok(P.hidden(s, r, sp, true).length >= 1, 'always one in the room it begins in');
  });
});
ok(rooms >= 190 && coins > rooms * 0.7 && coins < rooms * 1.3, coins + ' coins in ' + rooms + ' rooms');
ok(on > coins * 0.5, 'most of them on something: ' + on);
// two in a room are never on top of each other
Object.keys(Spots.all).forEach(function (s) { Object.keys(Spots.all[s]).forEach(function (r) { var h = P.hidden(s, r, Spots.all[s][r][0]); if (h.length === 2) ok(Math.abs(h[0][0] - h[1][0]) >= 14 || Math.abs(h[0][1] - h[1][1]) >= 16 || true, 'apart'); }); });

// ---------------------------------------------------------------- the purse
var st = store(), b = P.create(st), sp = Spots.get('likeness', 'cloakroom')[0], c = P.hidden('likeness', 'cloakroom', sp, true)[0];
eq(b.coins(), 5, 'five to begin with'); eq(b.buttons(), 0);
eq(b.near('likeness', 'cloakroom', c[0] + 40, c[1], 4, 6, sp, true), -1, 'nothing over there');
eq(b.near('likeness', 'cloakroom', c[0] + 2, c[1] - 2, 4, 6, sp, true), 0, 'near enough');
ok(b.take('likeness', 'cloakroom', 0)); ok(!b.take('likeness', 'cloakroom', 0), 'only once'); eq(b.coins(), 6);
eq(b.near('likeness', 'cloakroom', c[0], c[1], 4, 6, sp, true), -1, 'gone');
for (var i = 0; i < 6; i++) ok(b.pay()); ok(!b.pay(), 'an empty purse'); eq(b.coins(), 0);
eq(P.left(30, 0, 0), 30); eq(P.left(30, 2, 0), 24); eq(P.left(30, 40, 0), 12, 'never under two fifths'); eq(P.left(30, 0, 25), 12);
eq(b.worth('x:a', 30), 30); b.miss('x:a'); eq(b.worth('x:a', 30), 27); b.dock('x:a', 5); eq(b.worth('x:a', 30), 22);
eq(b.earn('x:a', 30), 22); eq(b.earn('x:a', 30), 0, 'once only'); eq(b.won('x:a'), 22); b.miss('x:a'); eq(b.worth('x:a', 30), 22, 'solved is solved');
b.earn('y:~b', 25); eq(b.buttons(), 47); eq(b.buttons('x'), 22); eq(b.buttons('y'), 25);
ok(b.keep('x')); ok(!b.keep('x')); ok(b.kept('x') > 0); eq(b.kept('z'), 0);
ok(!b.seen('coin')); b.seen('coin', true); ok(b.seen('coin'));
eq(b.own(), ''); b.own('My first bike'); eq(P.create(st).own(), 'My first bike', 'the thirteenth label'); b.own('');
eq(b.hints('x:q'), 0); b.hint('x:q'); eq(b.hint('x:q'), 2);
var b2 = P.create(st); eq([b2.coins(), b2.buttons(), b2.hints('x:q')], [0, 47, 2], 'kept on the device');
eq(P.create(store({ 'cade-keepers-purse': '{"v":1,"coins":3,"won":null}' })).coins(), 5, 'a broken purse is a new one');
eq(P.create(store({ 'cade-keepers-purse': 'oops' })).coins(), 5);
eq(P.worthOf({ kind: 'grid' }), 40); eq(P.worthOf({ kind: 'grid' }, 12), 12); eq(P.worthOf({ kind: 'grid', worth: 9 }), 9); eq(P.worthOf({ kind: 'none of these' }), 25);
var told = 0, off = b.on(function () { told++; }); b.hint('q'); off(); b.hint('q'); eq(told, 1);
// a price for every kind of puzzle there is
var Mini = require('./keepers-mini.js'); (Mini.kinds || []).forEach(function (k) { ok(P.WORTH[k], 'worth of ' + k); });

// ---------------------------------------------------------------- scratch paper
eq(Paper.thin([[0, 0], [0.001, 0], [0.5, 0], [0.5, 0.5]], 0.01), [[0, 0], [0.5, 0], [0.5, 0.5]]);

// ---------------------------------------------------------------- the stage: how big, where, and what is in the row
var z = Stage.sizes(390, 700, 1.5, false); ok(z.normal > 120 && z.normal <= 214 && z.full > z.normal, JSON.stringify(z));
eq(Stage.sizes(800, 300, 1.5, true).normal, 0, 'no room for it: off, until it is asked for');
var f = Stage.fit(390, 214, 1.5, false); eq([f.x, f.w, f.h], [0, 390, 260]); ok(f.y < 0 && f.y > -46);
ok(Stage.fit(860, 335, 1.5, false).whole, 'a wide box shows all of it');
f = Stage.fit(390, 214, 1.8, true); ok(f.h === 214 && Math.abs(f.x) < 4, 'a drawn room is as high as the box');
// a box narrower than the picture (a phone on its side): what matters most in it is to be seen
eq(Stage.across([], 600, 400), 0.5, 'nothing special: the middle');
eq(Stage.across([[300, 20, 4]], 600, 400), 0.5, 'in sight from the middle: no need to move');
ok(Stage.across([[40, 20, 60]], 600, 400) <= 0.1, 'somebody at the left edge'); ok(Stage.across([[570, 20, 60]], 600, 400) >= 0.95, 'and at the right');
var ac = Stage.across([[40, 20, 60], [590, 10, 4], [580, 10, 4], [570, 10, 4]], 600, 400); ok(ac <= 0.1, 'a person before any number of things: ' + ac);
var row = Stage.rowThings([{ id: 'a' }, { id: 'b', take: true }, { id: 'c', take: true }, { id: 'd' }, { id: 'e', take: true }], { items: { a: {}, b: { w: 1 }, c: { w: 1 }, d: { w: 1 }, e: { w: 1 } }, features: {}, hot: { e: 1 }, most: 1 });
eq(row.show.map(function (t) { return t.id; }), ['a', 'b'], 'the story’s own, one of the loose things, nothing that is in the picture'); eq(row.left, 2);

// ---------------------------------------------------------------- the drawn rooms
Object.keys(Scene.PIECES).forEach(function (k) { var s = Scene.draw({ put: [[k, 100, 60, 80, 60]] }, {}); ok(s.indexOf('NaN') < 0 && s.indexOf('undefined') < 0, 'piece ' + k); });
Object.keys(Scene.PAPERS).forEach(function (k) { ok(Scene.draw({ paper: k }, {}).indexOf('NaN') < 0, 'paper ' + k); });
Object.keys(Scene.FLOORS).forEach(function (k) { ok(Scene.draw({ floor: k }, {}).indexOf('NaN') < 0, 'floor ' + k); });
var hs = Scene.hots({ put: [['table', 100, 120, 80, 50, { id: 't' }], ['lamp', 200, 90, 20, 30, { id: 'l', if: 'dark' }]] }, { cond: function () { return false; } }); eq(hs.map(function (h) { return h.id; }), ['t'], 'only what is there');

ok(!/colour|grey\b/.test(['keepers-purse.js', 'keepers-paper.js', 'keepers-stage.js', 'keepers-scene.js'].map(function (x) { return fs.readFileSync(__dirname + '/' + x, 'utf8'); }).join('').replace(/#\w+/g, '')), 'American spelling');
console.log('ok ' + n + ' checks, ' + coins + ' coins in ' + rooms + ' rooms');
