// Chart blocks — the pure block finder. Run with: node chart-blocks.test.js
'use strict';
var V = require('./chart-blocks.js');
var NC = require('../../widgets/notecharts/notecharts-engine.js');

var checks = 0, failures = [];
function eq(a, b, msg) {
  checks++;
  var sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa !== sb) failures.push(msg + '\n      got:      ' + sa + '\n      expected: ' + sb);
}
function ok(c, msg) { checks++; if (!c) failures.push(msg); }

// a minimal CodeMirror Text stand-in
function Doc(text) {
  var ls = text.split('\n'), st = [], p = 0;
  for (var i = 0; i < ls.length; i++) { st.push(p); p += ls[i].length + 1; }
  this.length = text.length; this.lines = ls.length;
  this.line = function (n) { return { number: n, from: st[n - 1], to: st[n - 1] + ls[n - 1].length, text: ls[n - 1] }; };
  this.lineAt = function (pos) { var lo = 0, hi = st.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (st[m] <= pos) lo = m; else hi = m - 1; } return this.line(lo + 1); };
  this.sliceString = function (a, b) { return text.slice(a, b); };
  this.iterLines = function () { var i = -1; return { done: false, value: '', next: function () { i++; this.done = i >= ls.length; this.value = this.done ? '' : ls[i]; return this; } }; };
}
function sel(pairs) { return { ranges: pairs.map(function (p) { return { anchor: p[0], head: p[1] }; }) }; }

var A = '```chart Weight\nrule: <date>: <number:kg>\ntype: line\n```';
var B = '```Chart\nsource: Health log\nkv: sleep\n```';
var note = 'intro\n```js\nconsole.log(1)\n```\n' + A + '\nmid\n' + B + '\n```chart\nrule: <number>';
var sc = V.scan(new Doc(note));
eq(sc.n, 3, 'three ```chart lines (one unclosed)');
eq(sc.blocks.length, 2, 'two closed chart blocks');
eq(sc.blocks.map(function (b) { return note.slice(b.from, b.to); }), [A, B], 'blocks span fence to fence');
eq(sc.blocks.map(function (b) { return b.text; }), [A, B], 'block text');
ok(sc.blocks[0].h !== sc.blocks[1].h, 'different content, different hash');
eq(V.scan(new Doc('x\n' + A + '\n' + A)).blocks.map(function (b) { return b.h; }).filter(function (h, i, a) { return a.indexOf(h) === i; }).length, 1, 'same content, same hash');
eq(V.scan(new Doc('plain\ntext\n```js\n```')), { n: 0, blocks: [] }, 'no charts');
// a ```chart line inside another fence closes it (the core's rule)
var nested = '```\n```chart\nrule: <number>\n```\n```';
eq(V.scan(new Doc(nested)).blocks.length, 0, 'a ```chart line that closes another fence is not a block');
ok(V.OPEN_RE.test('```chart') && V.OPEN_RE.test('```chart Title') && !V.OPEN_RE.test('```charts') && !V.OPEN_RE.test(' ```chart'), 'opening fence pattern');

// body and title
eq(V.bodyOf(A), { info: 'Weight', body: 'rule: <date>: <number:kg>\ntype: line' }, 'body and info title');
eq(V.bodyOf('```chart\n```'), { info: '', body: '' }, 'empty block');
eq(NC.parseSpec(V.bodyOf(A).body).rules, [{ kind: 'pattern', src: '<date>: <number:kg>' }], 'the body is a spec');
eq(NC.parseSpec(A).title, 'Weight', 'the engine reads the info title too');
eq(V.bakedBlock('Weight\n70 ┤⠉'), '```text\nWeight\n70 ┤⠉\n```', 'baked block');
ok(V.scan(new Doc(V.bakedBlock('x'))).n === 0, 'a baked block is not a chart');

// which blocks show their spec
var blocks = [{ from: 10, to: 50 }, { from: 60, to: 90 }];
eq(V.openKey(sel([[0, 0]]), blocks, -1), '00', 'caret outside: both closed');
eq(V.openKey(sel([[20, 20]]), blocks, -1), '10', 'caret strictly inside (search, undo): opens');
eq(V.openKey(sel([[10, 10]]), blocks, -1), '00', 'caret on the edge without ✎: closed');
eq(V.openKey(sel([[10, 10]]), blocks, 10), '10', 'opened with ✎: the edge counts');
eq(V.openKey(sel([[50, 50]]), blocks, 10), '10', 'opened with ✎: the end edge counts');
eq(V.openKey(sel([[55, 55]]), blocks, 10), '00', 'moved out: closed');
eq(V.openKey(sel([[0, 70]]), blocks, -1), '01', 'a selection end inside');
eq(V.openKey(sel([[0, 0], [70, 70]]), blocks, 10), '01', 'multiple ranges');

if (failures.length) {
  console.error(failures.length + ' of ' + checks + ' checks failed:');
  failures.forEach(function (f) { console.error('  ✗ ' + f); });
  process.exit(1);
}
console.log('chart-blocks: ok — ' + checks + ' checks');
