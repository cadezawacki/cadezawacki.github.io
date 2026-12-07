/* Node test for keepers-art.js — run: node txt/widgets/keepers/keepers-art.test.js
 * Uses only node core (assert, plus fs/vm/path to load the script as a browser would). */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var FILE = path.join(__dirname, 'keepers-art.js');
var Art = require(FILE);

// --- the script also works as a plain browser script (window global, no module)
(function () {
  var win = {};
  vm.runInNewContext(fs.readFileSync(FILE, 'utf8'), { window: win });
  assert.ok(win.__KeepersArt, 'defines window.__KeepersArt');
  assert.strictEqual(JSON.stringify(win.__KeepersArt.portraits), JSON.stringify(Art.portraits));
  assert.strictEqual(typeof win.__KeepersArt.portrait, 'function');
})();

// --- tiny XML-ish well-formedness check: balanced tags, quoted attributes, single <svg> root
function checkSvg(svg, label, vb, size) {
  assert.strictEqual(typeof svg, 'string', label + ': returns a string');
  assert.ok(/^<svg\s/.test(svg), label + ': starts with <svg');
  assert.ok(/<\/svg>$/.test(svg), label + ': ends with </svg>');
  var re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"<>]*")*)\s*(\/?)>/g;
  var stack = [], m, last = 0, roots = 0;
  while ((m = re.exec(svg))) {
    var between = svg.slice(last, m.index);
    assert.ok(!/[<>]/.test(between), label + ': stray angle bracket near "' + between.slice(0, 40) + '"');
    last = re.lastIndex;
    var closing = m[1] === '/', name = m[2], selfClose = m[4] === '/';
    if (closing) {
      assert.strictEqual(stack.pop(), name, label + ': mismatched </' + name + '>');
    } else {
      if (!stack.length) roots++;
      if (!selfClose) stack.push(name);
    }
  }
  assert.ok(!/[<>]/.test(svg.slice(last)), label + ': trailing junk');
  assert.strictEqual(stack.length, 0, label + ': unclosed <' + stack.join('>, <') + '>');
  assert.strictEqual(roots, 1, label + ': exactly one root element');
  // every tag fully matched the strict pattern (all attributes quoted)
  var tagCount = (svg.match(/</g) || []).length;
  var matched = (svg.match(re) || []).length;
  assert.strictEqual(matched, tagCount, label + ': every tag well-formed (quoted attributes)');
  // safety
  assert.ok(!/<script/i.test(svg), label + ': no <script');
  assert.ok(!/\son[a-z]+\s*=/i.test(svg), label + ': no on* attributes');
  assert.ok(!/href\s*=/i.test(svg), label + ': no hrefs');
  assert.ok(!/url\(\s*['"]?(?!#)/i.test(svg), label + ': no external url()');
  assert.ok(!/javascript:/i.test(svg), label + ': no javascript:');
  assert.ok(!/<foreignObject|<image|<use/i.test(svg), label + ': no foreignObject/image/use');
  assert.ok(!/NaN|undefined|Infinity|\[object/.test(svg), label + ': no NaN/undefined leaking into markup');
  // conventions
  assert.ok(svg.indexOf('viewBox="0 0 ' + vb + ' ' + vb + '"') > 0, label + ': viewBox 0 0 ' + vb + ' ' + vb);
  assert.ok(svg.indexOf(' width="' + size + '" height="' + size + '"') > 0, label + ': width/height ' + size);
  assert.ok(/^<svg[^>]*stroke="currentColor"/.test(svg), label + ': strokes use currentColor');
  assert.ok(/^<svg[^>]*fill="none"/.test(svg), label + ': default fill none');
}

function hexes(svg) {
  var set = {};
  (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (h) { set[h.toLowerCase()] = 1; });
  return Object.keys(set);
}

var MOODS = ['neutral', 'worried', 'sad', 'smile'];
var n = 0;

// --- required lists
var REQ_PORTRAITS = ['beatrix', 'ansel', 'ida', 'margit', 'odile', 'wren', 'jonas', 'bram', 'maud', 'pell', 'clementine',
  'otto', 'hester', 'silas', 'nell', 'fitz', 'lark', 'tamsin', 'reporter', 'reporter2', 'stranger'];
var REQ_ITEMS = ['envelope', 'card', 'button', 'scrap', 'key', 'bigkey', 'logbook', 'note', 'book', 'hat', 'bottle', 'page',
  'ledger', 'earring', 'mitten', 'lantern', 'spectacles', 'coin', 'piece', 'slip', 'tin', 'teacup', 'sheet', 'balloon', 'box',
  'whistle', 'token', 'compass', 'candle', 'matches', 'windkey', 'magnifier', 'glove', 'map', 'bell', 'clock', 'feather',
  'thread', 'ribbon', 'flower', 'ticket', 'stone'];
var REQ_ICONS = ['bag', 'map', 'board', 'chat', 'gear', 'hint', 'ping', 'eye', 'hand', 'send', 'close', 'back', 'people', 'music',
  'sound', 'mute', 'text', 'compass', 'notebook', 'pin', 'string', 'accuse', 'check', 'lock', 'unlock', 'door', 'stairs', 'person',
  'link', 'copy', 'trash', 'play', 'plus', 'minus', 'up', 'down', 'left', 'right', 'refresh', 'clock', 'star', 'menu', 'wave',
  'question', 'exclaim', 'heart', 'sparkle', 'flag', 'help', 'logout', 'keyboard', 'list', 'grid'];
REQ_PORTRAITS.forEach(function (id) { assert.ok(Art.portraits.indexOf(id) >= 0, 'portrait listed: ' + id); });
REQ_ITEMS.forEach(function (k) { assert.ok(Art.items.indexOf(k) >= 0, 'item listed: ' + k); });
REQ_ICONS.forEach(function (k) { assert.ok(Art.icons.indexOf(k) >= 0, 'icon listed: ' + k); });
['photo-frame', 'photo', 'camera', 'umbrella'].forEach(function (k) { assert.ok(Art.items.indexOf(k) < 0, 'unwanted item absent: ' + k); });

// --- portraits: every id x every mood, default and custom size, with title
Art.portraits.forEach(function (id) {
  var seen = {};
  MOODS.forEach(function (mood) {
    var s = Art.portrait(id, { mood: mood });
    checkSvg(s, 'portrait ' + id + '/' + mood, 64, 64); n++;
    assert.ok(/stroke-width="1.6"/.test(s.slice(0, 400)), id + ': portrait stroke 1.6');
    assert.ok(s.indexOf('kp-art-fallback') < 0, id + ': not a fallback');
    seen[s] = 1;
  });
  if (id !== 'stranger') assert.strictEqual(Object.keys(seen).length, 4, id + ': four distinct moods');
  var big = Art.portrait(id, { size: 140, title: 'Mayor <Beatrix> & "co"' });
  checkSvg(big, 'portrait ' + id + ' titled', 64, 140); n++;
  assert.ok(big.indexOf('<title>Mayor &lt;Beatrix&gt; &amp; &quot;co&quot;</title>') > 0, id + ': title escaped');
  assert.ok(/role="img"/.test(big), id + ': titled svg has role=img');
  assert.ok(/aria-hidden="true"/.test(Art.portrait(id)), id + ': untitled svg is aria-hidden');
  var cols = hexes(big);
  assert.ok(cols.length <= 1, id + ': at most one fixed accent colour (got ' + cols.join(',') + ')');
  if (/^reporter/.test(id)) assert.strictEqual(cols.length, 0, id + ': reporter tints only via currentColor');
});
// default mood is neutral; unknown moods fall back to neutral; aliases work
assert.strictEqual(Art.portrait('wren'), Art.portrait('wren', { mood: 'neutral' }));
assert.strictEqual(Art.portrait('wren', { mood: 'furious' }), Art.portrait('wren'));
assert.strictEqual(Art.portrait('wren', { mood: 'happy' }), Art.portrait('wren', { mood: 'smile' }));
assert.strictEqual(Art.portrait('  WREN '), Art.portrait('wren'), 'ids are trimmed / case-insensitive');

// --- items + icons
Art.items.forEach(function (k) {
  var s = Art.item(k);
  checkSvg(s, 'item ' + k, 32, 32); n++;
  checkSvg(Art.item(k, { size: 64, title: k }), 'item ' + k + ' 64', 32, 64); n++;
  assert.ok(/stroke-width="1.5"/.test(s.slice(0, 400)), k + ': item stroke 1.5');
  assert.ok(hexes(s).length <= 1, k + ': at most one accent colour');
  assert.ok(s.indexOf('kp-art-fallback') < 0, k + ': not a fallback');
});
Art.icons.forEach(function (k) {
  var s = Art.icon(k);
  checkSvg(s, 'icon ' + k, 24, 18); n++;
  checkSvg(Art.icon(k, { size: 36 }), 'icon ' + k + ' 36', 24, 36); n++;
  assert.ok(/stroke-width="1.5"/.test(s.slice(0, 400)), k + ': icon stroke 1.5');
  assert.strictEqual(hexes(s).length, 0, k + ': icons carry no colour');
  // no fills except tiny dots
  var fills = s.match(/<[^>]*fill="currentColor"[^>]*>/g) || [];
  fills.forEach(function (t) {
    assert.ok(/^<circle/.test(t), k + ': only dots are filled');
    assert.ok(parseFloat(t.match(/ r="([\d.]+)"/)[1]) <= 2, k + ': filled dots are tiny');
  });
  assert.ok(s.indexOf('kp-art-fallback') < 0, k + ': not a fallback');
});

// --- unknown ids -> sensible fallbacks (still valid svg, flagged by class)
[[Art.portrait, 'nobody', 64, 64], [Art.item, 'umbrella', 32, 32], [Art.item, 'photo-frame', 32, 32], [Art.icon, 'nope', 24, 18],
  [Art.portrait, undefined, 64, 64], [Art.item, null, 32, 32], [Art.icon, '', 24, 18], [Art.portrait, '__proto__', 64, 64],
  [Art.item, 'constructor', 32, 32], [Art.icon, 'toString', 24, 18]].forEach(function (c) {
  var s = c[0](c[1]);
  checkSvg(s, 'fallback ' + String(c[1]), c[2], c[3]); n++;
  assert.ok(s.indexOf('kp-art-fallback') > 0, 'fallback flagged for ' + String(c[1]));
});

// --- size handling
checkSvg(Art.item('key', { size: '48' }), 'size string', 32, 48); n++;
checkSvg(Art.item('key', { size: -3 }), 'size negative -> default', 32, 32); n++;
checkSvg(Art.icon('gear', { size: 'abc' }), 'size garbage -> default', 24, 18); n++;
checkSvg(Art.icon('gear', { className: 'x" onload="evil' }), 'className sanitised', 24, 18); n++;

console.log('keepers-art: ok — ' + Art.portraits.length + ' portraits, ' + Art.items.length + ' items, ' + Art.icons.length +
  ' icons; ' + n + ' svgs checked');
