/* Checks for the pictures made for the stories (keepers-img.js): the list, the tags, the
 * drawings in their place when the list is missing, empty or wrong, and the pictures kept
 * on this device to play with no connection.
 * Run: node keepers-img.test.js */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js');
require('./keepers-load.js');
var I = require('./keepers-img.js');
var Pics = require('./keepers-pics.js');

var t = K.tester();
var ok = t.ok;

// keys
ok(I.cover('ambry') === 'ambry/cover' && I.person('ambry', 'ida') === 'ambry/people/ida' && I.avatar('ambry', 'ida') === 'ambry/avatars/ida-graphic' &&
  I.thing('practice', 'umbrella') === 'practice/things/umbrella' && I.picture('linden', 'postcard') === 'linden/pictures/postcard', 'keys follow the lists’ file names');

// the hands of a painted clock: where their tips come to lie (drawn from the middle up to the XII, one unit long)
(function () {
  function m(svg, k) { var x = new RegExp('class="kp-dial-' + k + '" style="transform:matrix\\(([^)]*)\\)"').exec(svg); return x ? x[1].split(',').map(Number) : null; }
  function tip(svg, k) { var v = m(svg, k); return v ? [v[4] - v[2], v[5] - v[3]] : null; }
  function at(svg, k, x, y) { var p = tip(svg, k); return !!p && Math.hypot(p[0] - x, p[1] - y) < 0.02; }
  function shut(svg, k) { return new RegExp('class="kp-dial-' + k + '" style="display:none"').test(svg); }
  var d = { w: 100, h: 100, c: [50, 40], up: [0, -20], side: [16, 2], look: 'iron' }, s = I.hands(d, 180);
  ok(at(s, 'm', 50, 20) && at(s, 'h', 66, 42), 'three o’clock: the long hand at the XII, the short one at the III');
  ok(at(I.hands(d, 540), 'h', 34, 38) && at(I.hands(d, 360), 'h', 50, 60), 'nine o’clock and six o’clock');
  s = I.hands(d, 18 * 60 + 30);
  ok(at(s, 'm', 50, 60) && tip(s, 'h')[0] < 50 && tip(s, 'h')[0] > 41, 'half past six: the short hand is on its way to the VII');
  ok(I.hands(d, 1440).replace(/kpd\d+/g, '') === I.hands(d, 0).replace(/kpd\d+/g, '') && at(I.hands(d, 1440), 'h', 50, 20) && at(I.hands(d, -60), 'h', 50 + 16 * Math.sin(11 * Math.PI / 6), 40 + 2 * Math.sin(11 * Math.PI / 6) - 20 * Math.cos(11 * Math.PI / 6)), 'midnight is twelve o’clock, and an hour before it eleven');
  ok(at(I.hands(Object.assign({}, d, { side: [-16, 2] }), 180), 'h', 34, 42), 'from behind, the III is on the left');
  ok(at(I.hands(Object.assign({}, d, { long: 0.5 }), 0), 'm', 50, 30) && at(I.hands(Object.assign({}, d, { fat: 2 }), 0), 'm', 50, 20), 'shorter hands end sooner, wider ones do not end elsewhere');
  // painted numbers to point at, and some of them beyond the edge of the picture
  var n = { w: 100, h: 100, c: [50, 0], look: 'shadow', n: { 3: [90, 10], 4: [80, 40], 5: [60, 50] } };
  s = I.hands(n, 4 * 60 + 15);
  var h = tip(s, 'h'), a3 = Math.atan2(40, 30), a4 = Math.atan2(50, 10), a = Math.atan2(h[1], h[0] - 50);
  ok(at(s, 'm', 90, 10) && Math.abs(a - (a3 + (a4 - a3) / 4)) < 0.01, 'a quarter past four: at the painted III, and a quarter of the way from the IV to the V');
  s = I.hands(n, 4 * 60 + 50);
  ok(shut(s, 'm') && !shut(s, 'h'), 'ten to five: the X is not in the picture, and the long hand is not either');
  ok(at(I.hands(n, 300), 'h', 60, 50) && shut(I.hands(n, 320), 'h') && at(I.hands(n, 320), 'm', 80, 40), 'five o’clock is to be seen, and twenty past is not');
  ok(/<filter id="(kpd\d+)"/.test(s) && s.indexOf('url(#' + /<filter id="(kpd\d+)"/.exec(s)[1] + ')') > 0 && /<filter id="(kpd\d+)"/.exec(I.hands(n, 0))[1] !== /<filter id="(kpd\d+)"/.exec(s)[1], 'a shadow is soft, each by itself');
  ok(/viewBox="0 0 100 100"/.test(I.hands(d, 0)) && /viewBox="10 20 30 40"/.test(I.hands(d, 0, [10, 20, 30, 40])), 'over all of the picture, or a part of it');
  ok(I.hands(null, 60) === '' && I.hands({ w: 9, h: 9 }, 60) === '' && I.hands(d) === '' && I.hands(d, NaN) === '' && I.hands(d, null) === '', 'no dial or no time: no hands');
  // a dial that was painted bare
  s = I.hands(Object.assign({}, d, { marks: 'strokes' }), 0);
  ok((s.match(/ rotate\(|"rotate\(/g) || []).length === 12, 'twelve strokes');
  s = I.hands(Object.assign({}, d, { marks: 'roman' }), 0);
  var num = (s.match(/<path d="[^"]*" stroke-width="\.034" transform="translate\([^)]*\)"/g) || []).map(function (x) { return { strokes: (x.match(/M/g) || []).length, at: /translate\(([^)]*)\)/.exec(x)[1] }; });
  ok(num.map(function (x) { return x.strokes; }).join() === '4,1,2,3,2,1,2,3,4,3,2,3' && num[0].at === '0,-0.9' && num[3].at === '0.9,0' && num[6].at === '0,0.9' && num[9].at === '-0.9,0', 'the numbers from XII to XI, each in its place: ' + JSON.stringify(num.map(function (x) { return x.strokes; })));
  s = I.hands(Object.assign({}, d, { marks: 'strokes', face: ['#aa8866', '#886644'] }), 0);
  ok(s.indexOf('kp-dial-f') > 0 && s.indexOf('kp-dial-f') < s.indexOf('rotate(30)') && s.indexOf('rotate(330)') < s.indexOf('kp-dial-h') && /fill="url\(#(kpd\d+f)\)"/.test(s) && s.indexOf('<radialGradient id="' + /fill="url\(#(kpd\d+f)\)"/.exec(s)[1] + '"') > 0, 'painted hands are covered first, then come the marks and the hands');
  ok(!/<path[^>]*rotate/.test(I.hands(Object.assign({ marks: 'strokes' }, n), 0)), 'painted numbers need none');
  // on they go
  var g = { h: { style: {} }, m: { style: { display: 'none' } } }, svg = { querySelector: function (q) { return g[q.slice(-1)]; } };
  I.turn(svg, n, 260);
  ok(/^matrix\(/.test(g.h.style.transform) && /^matrix\(/.test(g.m.style.transform) && g.m.style.display === '' && g.h.style.display === '', 'turned on: both to be seen');
  I.turn(svg, n, 290);
  ok(g.m.style.display === 'none' && g.h.style.display === '', 'and one gone from the picture again');
})();

// nothing listed: nothing to show, the drawings stay
I._reset(null, 'B/');
ok(!I.has('ambry/cover') && I.url('ambry/cover') === null && I.tag('ambry/cover', 40) === '' && I.pick(['ambry/cover']) === null, 'no list: no pictures');

// a list: entries that look right are used, the rest left out
I._reset({ files: {
  'practice/avatars/mabel-graphic': 'practice/avatars/mabel-graphic.webp?d6fd111a83',
  'practice/people/mabel': 'practice/people/mabel.webp?6cb6544031',
  'practice/cover': 'practice/cover.webp?5fd47db73d',
  'practice/things/umbrella': 'javascript:alert(1)',
  '../escape': 'x.webp?123456',
  'practice/people/gus': 'practice/people/gus.webp',
  'practice/people/"x': 'a.webp?123456',
  'ambry/people/ida': 'https://elsewhere.example/ida.webp?123456'
} }, 'B/');
ok(I.has('practice/avatars/mabel-graphic') && I.has('practice/people/mabel') && I.has('practice/cover'), 'good entries kept');
ok(!I.has('practice/things/umbrella') && !I.has('../escape') && !I.has('practice/people/gus') && !I.has('practice/people/"x') && !I.has('ambry/people/ida'), 'bad entries dropped (script, path, no hash, quote, another site)');
ok(I.url('practice/cover') === 'B/img/practice/cover.webp?5fd47db73d', 'url under img/');
var tg = I.tag('practice/avatars/mabel-graphic', 40, 'kp-img-face');
var near = function (k, size, cls) { return / is-near/.test(I.tag(k, size, cls)); };
ok(near('practice/people/mabel', 40, 'kp-img-face') && near('practice/people/mabel', 64, 'kp-img-face'), 'a photo of somebody, shown small, is taken closer');
ok(!near('practice/people/mabel', 78, 'kp-img-face') && !near('practice/people/mabel', 40, 'kp-img-photo') && !near('practice/avatars/mabel-graphic', 40, 'kp-img-face'), 'a large one isn’t, nor a graphic');
ok(tg === '<img class="kp-img kp-img-face" src="B/img/practice/avatars/mabel-graphic.webp?d6fd111a83" width="40" height="40" alt="" decoding="async" draggable="false">', 'tag: ' + tg);
ok(I.tag('practice/cover', 43.6, 'a" onload="x').indexOf('onload="x"') < 0, 'class can’t break out of the tag');
ok(I.pick(['practice/people/gus', 'practice/people/mabel', 'practice/avatars/mabel-graphic']) === 'practice/people/mabel', 'pick: the first that has a file');
ok(I.data('practice/people/mabel') === null, 'no data: address before it is fetched');

// a picture that won't load: its drawing in its place, and drawn from then on
function fakeImg(html) {
  var at = {};
  html.replace(/(\w[\w-]*)="([^"]*)"/g, function (m, k, v) { at[k] = v.replace(/&quot;/g, '"').replace(/&amp;/g, '&'); });
  return { getAttribute: function (k) { return own_(at, k) ? at[k] : null; } };
}
function own_(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
var drawnN = 0;
var ft = I.tag('practice/avatars/mabel-graphic', 40, 'kp-img-face', function () { drawnN++; return '<svg>mabel</svg>'; });
ok(drawnN === 0, 'the drawing is only made if it is needed');
ok(I.failed(fakeImg(ft)) === '<svg>mabel</svg>' && drawnN === 1, 'failed: the drawing');
ok(!I.has('practice/avatars/mabel-graphic') && I.tag('practice/avatars/mabel-graphic', 40) === '' && I.pick(['practice/avatars/mabel-graphic', 'practice/people/mabel']) === 'practice/people/mabel', 'failed: drawn from then on (the other picture is tried next)');
ok(I.failed(fakeImg(I.tag('practice/cover', 30, 'kp-img-cover'))) === '', 'failed with no drawing: nothing');
ok(I.failed(fakeImg('<img class="kp-img" src="elsewhere.webp?123456" width="4">')) === null && I.failed(null) === null, 'failed: not one of ours');
ok(I.failed(fakeImg(I.tag('practice/people/mabel', 40, 'kp-img-face', function () { throw new Error('x'); }))) === '', 'a drawing that fails: nothing');
if (typeof globalThis.dispatchEvent === 'function' && typeof Event === 'function' && typeof globalThis.addEventListener === 'function') {
  globalThis.dispatchEvent(new Event('online'));
  ok(I.has('practice/avatars/mabel-graphic') && I.has('practice/cover'), 'online again: every picture is tried again');
}
I._reset({ files: { 'practice/cover': 'practice/cover.webp?5fd47db73d' } }, 'B/');
ok(I.has('practice/cover'), 'a new list: nothing counted as failed');

// a room's picture: its own, or the variant whose condition holds (the more specific first)
I._reset({ files: {
  'numbers/scenes/light': 'numbers/scenes/light.webp?aaaaaa', 'numbers/scenes/light-night': 'numbers/scenes/light-night.webp?bbbbbb',
  'numbers/scenes/light-lamp': 'numbers/scenes/light-lamp.webp?cccccc', 'numbers/scenes/light-odd': 'numbers/scenes/light-odd.webp?dddddd',
  'numbers/scenes/light_2': 'numbers/scenes/light_2.webp?eeeeee', 'numbers/scenes/bog-night': 'numbers/scenes/bog-night.webp?ffffff',
  'numbers/scenes/mast-low': 'numbers/scenes/mast-low.webp?111111', 'numbers/scenes/mast-night': 'numbers/scenes/mast-night.webp?222222'
}, when: { 'numbers/scenes/light-night': 'time:night', 'numbers/scenes/light-lamp': 'time:night lamp:lit', 'numbers/scenes/bog-night': 'time:night', 'numbers/scenes/light': 'never',
  'numbers/scenes/mast-night': 'time:night', 'numbers/scenes/mast-low': 'low_water' } }, 'B/');
var holds = function (set) { return function (c) { return c.split(/\s+/).every(function (x) { return set.indexOf(x) >= 0; }); }; };
ok(I.scene('numbers', 'light', holds([])) === 'numbers/scenes/light', 'scene: by day, the room’s own picture (its own when is not asked)');
ok(I.scene('numbers', 'light', holds(['time:night'])) === 'numbers/scenes/light-night', 'scene: at night, the night picture');
ok(I.scene('numbers', 'light', holds(['time:night', 'lamp:lit'])) === 'numbers/scenes/light-lamp', 'scene: by your lamp at night, the lamp picture over the night one');
ok(I.scene('numbers', 'light', null) === 'numbers/scenes/light' && I.scene('numbers', 'light_2', holds(['time:night'])) === 'numbers/scenes/light_2', 'scene: a variant with no when never shows; another room is not a variant');
ok(I.scene('numbers', 'bog', holds([])) === null && I.scene('numbers', 'bog', holds(['time:night'])) === 'numbers/scenes/bog-night' && I.scene('numbers', 'nowhere', holds([])) === null, 'scene: a room with no picture of its own has only what its variants give');
ok(I.scene('numbers', 'mast', holds(['time:night', 'low_water'])) === 'numbers/scenes/mast-night' && I.scene('numbers', 'mast', holds(['low_water'])) === 'numbers/scenes/mast-low', 'scene: when two hold and are as specific, the one listed first (SCENES.txt’s order, kept in index.json)');
ok(I.failed(fakeImg(I.tag('numbers/scenes/light-night', 960, 'kp-scene-img'))) === '' && I.scene('numbers', 'light', holds(['time:night'])) === 'numbers/scenes/light', 'scene: a picture that won’t load gives way to the room’s own');

// a room that has changed since it was painted: drawn, where it can be drawn, until the change is painted too
I._reset({ files: { 'numbers/scenes/pier': 'numbers/scenes/pier.webp?aaaaaa', 'numbers/scenes/pier-night': 'numbers/scenes/pier-night.webp?bbbbbb', 'numbers/scenes/pier-gone': 'numbers/scenes/pier-gone.webp?cccccc' },
  when: { 'numbers/scenes/pier-night': 'time:night', 'numbers/scenes/pier-gone': 'flood storm late' },
  miss: { 'numbers/scenes/pier-flood': 'flood storm', 'numbers/scenes/pier-lamp': 'lamp:lit', 'numbers/scenes/pier-night': 'never', 'numbers/scenes/pi': 'flood', '../x': 'flood' } }, 'B/');
ok(I.scene('numbers', 'pier', holds([]), true) === 'numbers/scenes/pier', 'miss: nothing changed: the painting');
ok(I.scene('numbers', 'pier', holds(['flood', 'storm']), true) === null, 'miss: changed, and not painted so: none, and the room is drawn');
ok(I.scene('numbers', 'pier', holds(['flood', 'storm'])) === 'numbers/scenes/pier', 'miss: with no drawing to go to, the painting as it was');
ok(I.scene('numbers', 'pier', holds(['time:night', 'lamp:lit']), true) === 'numbers/scenes/pier-night' && I.scene('numbers', 'pier', holds(['time:night', 'flood', 'storm']), true) === null && I.scene('numbers', 'pier', holds(['flood', 'storm', 'late']), true) === 'numbers/scenes/pier-gone', 'miss: the view with more to its condition decides, and a painted one comes first');
ok(I.scene('numbers', 'pier', null, true) === 'numbers/scenes/pier', 'miss: no conditions, no change');
// a thing from close to: a picture of its own while its condition holds, and variants as a room has them
I._reset({ files: { 'numbers/closeups/set': 'numbers/closeups/set.webp?abc12301', 'numbers/closeups/set-lit': 'numbers/closeups/set-lit.webp?abc12302', 'numbers/closeups/desk': 'numbers/closeups/desk.webp?abc12303',
  'numbers/moments/chapter-0': 'numbers/moments/chapter-0.webp?abc12304', 'numbers/moments/end-keep': 'numbers/moments/end-keep.webp?abc12305' },
  when: { 'numbers/closeups/set': '!dark|lamp:lit', 'numbers/closeups/set-lit': 'power' } }, '');
ok(I.closeup('numbers', 'desk', holds([])) === 'numbers/closeups/desk' && I.closeup('numbers', 'desk', null) === 'numbers/closeups/desk', 'closeup: a thing’s own, always');
ok(I.closeup('numbers', 'set', holds(['!dark|lamp:lit'])) === 'numbers/closeups/set' && I.closeup('numbers', 'set', holds([])) === null && I.closeup('numbers', 'set', null) === null, 'closeup: with a condition, only while that holds');
ok(I.closeup('numbers', 'set', holds(['!dark|lamp:lit', 'power'])) === 'numbers/closeups/set-lit' && I.closeup('numbers', 'set', holds(['power'])) === null, 'closeup: changed, as a room is; not without its own condition');
ok(I.closeup('numbers', 'lamp', holds([])) === null && I.closeup('practice', 'set', holds(['!dark|lamp:lit'])) === null, 'closeup: none');
// a chapter as it opens, and the ending that was chosen
ok(/^<img class="kp-img kp-moment" src="img\/numbers\/moments\/chapter-0\.webp\?abc12304" width="960" height="640" /.test(I.plate('numbers', 'chapter-0')) && /end-keep/.test(I.plate('numbers', 'end-keep')), 'plate: ' + I.plate('numbers', 'chapter-0'));
ok(I.plate('numbers', 'chapter-1') === '' && I.plate('numbers', 'end-undefined') === '' && I.plate('numbers', 'closeups') === '', 'plate: none');
ok(I.failed(fakeImg(I.plate('numbers', 'end-keep'))) === '' && I.plate('numbers', 'end-keep') === '', 'plate: one that won’t load is left out');

// a thing's other views and states (the storybook pictures)
(function () {
  var f = function (k) { return k + '.webp?abcdef12'; }, files = {};
  ['practice/things/w_front_mints', 'practice/things/w_front_mints_empty', 'practice/things/w_front_mints_partial', 'practice/things/w_front_mints_single',
    'practice/things/w_front_mints_inside', 'practice/things/w_front_mints_closed', 'practice/things/w_front_mac', 'practice/things/w_front_mac_single_ticket',
    'practice/things/w_front_teacup_single_saucer', 'practice/things/w_front_teacup_single_cup', 'practice/things/w_archive_magnifier_free',
    'practice/things/w_front_bag', 'practice/things/w_front_bag_photo_back', 'practice/things/w_front_bag_single_honesty_box', 'practice/things/w_front_bag_inside_caddy', 'practice/things/w_front_bag_inside', 'practice/things/w_front_bag_single', 'practice/things/w_front_bag_unlit',
    'practice/pictures/w_archive_photo_back', 'practice/things/w_front_pens_capped'].forEach(function (k) { files[k] = f(k); });
  I._reset({ files: files }, 'B/');
  ok(I.thingNow('practice', 'w_front_mints', []) === 'practice/things/w_front_mints' && I.thingNow('practice', 'w_front_mints', ['partial', 'free']) === 'practice/things/w_front_mints_partial' &&
    I.thingNow('practice', 'w_front_mints', ['lit', 'empty']) === 'practice/things/w_front_mints_empty', 'thingNow: the first of its looks with a picture, else its own');
  ok(I.thingNow('practice', 'w_archive_magnifier', []) === null && I.thingNow('practice', 'w_archive_magnifier', ['free', 'upright']) === 'practice/things/w_archive_magnifier_free', 'thingNow: a thing with only another view shows it when that is how it is, and nothing (its drawing) otherwise');
  ok(I.thingNow('practice', 'w_front_mints', ['../x', 'single_ticket_x', 7, null]) === 'practice/things/w_front_mints', 'thingNow: looks that are not looks are passed over');
  ok(I.moment('practice', ['things/w_front_teacup_unwrapped', 'things/w_front_teacup_single', 'things/w_front_teacup_single_saucer']) === 'practice/things/w_front_teacup_single_saucer' &&
    I.moment('practice', ['things/w_front_teacup_partial']) === null && I.moment('practice', null) === null && I.moment('practice', ['pictures/w_archive_photo_back']) === 'practice/pictures/w_archive_photo_back', 'moment: the first of its keys there is a picture of, or none');
  ok(I.moment('practice', ['../../secret', 'things/w_front_mints_inside/../x', 'people/mabel']) === null, 'moment: only things and pictures, by name');
  var v = I.views('practice', 'w_front_mints').map(function (x) { return x.v; }).join();
  ok(v === 'single,inside', 'views: one of them, then the inside (states are not closer looks): ' + v);
  v = I.views('practice', 'w_front_teacup').map(function (x) { return x.v; }).join();
  ok(v === 'single_cup,single_saucer', 'views: its parts, in order: ' + v);
  v = I.views('practice', 'w_front_bag').map(function (x) { return x.v; }).join();
  ok(v === 'single,single_honesty_box,inside,inside_caddy,photo_back', 'views: parts of more than one word, inside a part, the back of a part: ' + v);
  ok(I.thingNow('practice', 'w_front_bag', ['unlit', 'off']) === 'practice/things/w_front_bag_unlit' && I.thingNow('practice', 'w_front_bag', ['inside_caddy']) === 'practice/things/w_front_bag_inside_caddy', 'thingNow: looks of more than one word');
  ok(I.views('practice', 'w_archive_photo').map(function (x) { return x.key; }).join() === 'practice/pictures/w_archive_photo_back' && !I.views('practice', 'w_front_pens').length, 'views: the back of a photograph; a state alone is no closer look');
  I.failed(fakeImg(I.tag('practice/things/w_front_mints_partial', 40)));
  ok(I.thingNow('practice', 'w_front_mints', ['partial']) === 'practice/things/w_front_mints', 'thingNow: a picture that won’t load gives way to its own');
})();

// a thing whose looks the story changes: its picture while that is true, a picture of how it is later, else none
(function () {
  var f = function (k) { return k + '.webp?abcdef12'; }, files = {}, T = 'longquiet/things/';
  ['lights', 'lights-few', 'lights-one', 'bowls', 'bowls_empty', 'chest', 'hive', 'hive-open'].forEach(function (k) { files[T + k] = f(T + k); });
  var when = {}; when[T + 'lights-few'] = 'up'; when[T + 'lights-one'] = 'up late'; when[T + 'bowls'] = 'unwashed'; when[T + 'hive'] = 'frost'; when[T + 'hive-open'] = 'thaw'; when[T + 'gone'] = 'frost';
  I._reset({ files: files, when: when }, 'B/');
  var now = function (id, on, looks) { var k = I.thingNow('longquiet', id, looks || [], on && holds(on)); return k && k.slice(T.length); };
  ok(now('lights', []) === 'lights' && now('lights', ['up']) === 'lights-few' && now('lights', ['up', 'late']) === 'lights-one', 'thingNow: as it was, then as it is, the more particular first');
  ok(now('bowls', ['unwashed']) === 'bowls' && now('bowls', []) === null && now('bowls', null) === null, 'thingNow: a picture with a condition of its own, only while that holds');
  ok(now('bowls', [], ['empty']) === 'bowls_empty', 'thingNow: how the world says it is comes first');
  ok(now('hive', ['frost']) === 'hive' && now('hive', ['thaw']) === 'hive-open' && now('hive', []) === null && now('hive', ['frost', 'thaw']) === 'hive-open', 'thingNow: one picture for before, one for after');
  ok(now('chest', []) === 'chest' && now('chest', null) === 'chest' && now('gone', ['frost']) === null, 'thingNow: no condition, always; no picture, never');
  I.failed(fakeImg(I.tag(T + 'hive-open', 40)));
  ok(now('hive', ['thaw']) === null, 'thingNow: a later picture that won’t load does not bring back what is no longer true');
})();

// loading: fresh first, this device's copy if the network fails, nothing if neither
function res(ok_, body) { return Promise.resolve({ ok: ok_, status: ok_ ? 200 : 404, json: function () { return Promise.resolve(body); } }); }
var chain = Promise.resolve();   // one at a time: they share the module
function loads(name, fetcher, want) {
  chain = chain.then(function () {
    I._reset(null, '');
    var calls = [];
    return I.load('X/', function (u, o) { calls.push(u + (o && o.cache ? ' ' + o.cache : '')); return fetcher(calls.length); }).then(function () {
      ok(want(calls), name + ': ' + JSON.stringify(calls));
    });
  });
}
loads('fresh list', function () { return res(true, { files: { 'ambry/cover': 'ambry/cover.webp?abcdef12' } }); }, function (c) { return c.length === 1 && c[0] === 'X/img/index.json no-store' && I.has('ambry/cover'); });
loads('offline: the kept copy', function (n) { return n === 1 ? Promise.reject(new Error('offline')) : res(true, { files: { 'ambry/cover': 'ambry/cover.webp?abcdef12' } }); }, function (c) { return c.length === 2 && c[1] === 'X/img/index.json' && I.has('ambry/cover'); });
loads('no list at all', function () { return res(false, null); }, function () { return !I.has('ambry/cover'); });
loads('a list that isn’t json', function () { return Promise.resolve({ ok: true, json: function () { return Promise.reject(new Error('bad')); } }); }, function () { return !I.has('ambry/cover'); });

chain.then(function () {
  // only one load, however often it's asked for
  I._reset(null, '');
  var n = 0, f = function () { n++; return res(true, { files: {} }); };
  return Promise.all([I.load('', f), I.load('', f)]).then(function () { ok(n === 1, 'the list is read once'); });
}).then(function () {
  // a painted photograph: the painting, with the hidden line over it
  var d = 'data:image/webp;base64,UklGRg==';
  Pics.list('practice').concat(Pics.list('linden')).forEach(function (id) {
    var sid = Pics.get('practice', id) ? 'practice' : 'linden', p = Pics.get(sid, id, d), dr = Pics.get(sid, id);
    ok(p.painted && p.w === 480 && p.h === 360 && p.title === dr.title, sid + ' ' + id + ': painted, same title and size');
    ok(p.svg.indexOf('<image href="' + d + '"') > 0 && /fill="#(fff|000)" opacity="0\.0\d+"/.test(p.svg), sid + ' ' + id + ': the painting and its hidden line');
    ok(Pics.get(sid, id, d) === p, sid + ' ' + id + ': made once');
  });
  ok(Pics.fileOf('linden', 'card_left') === 'postcard' && Pics.fileOf('linden', 'card_right') === 'postcard' && Pics.fileOf('beacon', 'wedphoto') === 'wedphoto' && Pics.fileOf('nope', 'x') === null, 'the torn halves use the whole card’s painting');
  ok(Pics.get('linden', 'card_left', d).svg.indexOf('clip-path') > 0, 'a half is cut from the painting along the tear');
  ok(Pics.get('deadair', 'photos', d).svg.indexOf('scale(-1 1)') > 0, 'the banner is lettered back to front over the painting');
  ok(!Pics.get('practice', 'postcard', 'javascript:alert(1)').painted && !Pics.get('practice', 'postcard', 'data:image/svg+xml;base64,AAAA').painted, 'only a webp, png or jpeg data: address is painted in');

  // the list in the game folder: every entry is a file there, with its hash
  var dir = path.join(__dirname, 'img'), idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  I._reset(idx, '');
  Object.keys(idx.files).forEach(function (k) {
    var f = idx.files[k], file = path.join(dir, f.split('?')[0]);
    ok(I.has(k), 'img/index.json ' + k + ' is a good entry');
    ok(fs.existsSync(file) && require('crypto').createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10) === f.split('?')[1], 'img/' + f + ' is there, as listed');
  });
}).then(function () {
  // kept on this device: a story's pictures fetched into their own cache, counted, removed
  var G = globalThis, saved = { caches: G.caches, fetch: G.fetch, location: G.location };
  function Res(body, ok_) {
    return { ok: ok_ !== false, status: ok_ === false ? 404 : 200, body: body,
      json: function () { return Promise.resolve(JSON.parse(body)); }, arrayBuffer: function () { return Promise.resolve(new TextEncoder().encode(body).buffer); }, clone: function () { return Res(body, ok_); } };
  }
  var box = new Map();
  var cache = {
    put: function (u, r) { box.set(String(u.url || u), r); return Promise.resolve(); },
    match: function (u) { return Promise.resolve(box.get(String(u.url || u))); },
    keys: function () { return Promise.resolve(Array.from(box.keys()).map(function (u) { return { url: u }; })); },
    'delete': function (u) { return Promise.resolve(box['delete'](String(u.url || u))); }
  };
  var opened = [];
  G.caches = { open: function (n) { opened.push(n); return Promise.resolve(cache); } };
  G.location = { href: 'https://h/txt.html' };
  var list = { files: {
    'ambry/cover': 'ambry/cover.webp?aaaaaa01', 'ambry/people/ida': 'ambry/people/ida.webp?aaaaaa02', 'ambry/things/key': 'ambry/things/key.webp?aaaaaa03',
    'practice/cover': 'practice/cover.webp?bbbbbb01', 'practice/people/mabel': 'practice/people/mabel.webp?bbbbbb02',
    'shared/people/stranger': 'shared/people/stranger.webp?cccccc01'
  }, bytes: { 'ambry/cover': 250000, 'ambry/people/ida': 250000, 'ambry/things/key': 250000, 'practice/cover': 250000, 'practice/people/mabel': 250000, 'shared/people/stranger': 250000 } };
  var asked = [], failOnce = { 'https://h/X/img/ambry/things/key.webp?aaaaaa03': 1 };
  G.fetch = function (u, o) {
    var a = new URL(u, 'https://h/').href; asked.push(a + (o && o.cache ? ' ' + o.cache : ''));
    if (failOnce[a]) { delete failOnce[a]; return Promise.resolve(Res('', false)); }
    return Promise.resolve(Res('img'));
  };
  var tick = function () { return new Promise(function (ok) { setTimeout(ok, 5); }); };
  var I2 = I.offline, prog = [];
  I._reset(null, '');
  box.set('https://h/other.js', Res('x'));
  box.set('https://h/X/img/ambry/cover.webp?000000aa', Res('old'));
  return I.load('X/', function (u, o) { return o && o.cache === 'no-store' ? Promise.resolve(Res(JSON.stringify(list))) : Promise.reject(new Error('no')); }).then(tick).then(function () {
    ok(opened.every(function (n) { return n === 'cade-keepers-img-v1'; }) && I2.CACHE === 'cade-keepers-img-v1', 'one cache, the one sw.js names');
    ok(box.has('https://h/X/img/index.json'), 'the list is kept for when there is no connection');
    ok(!box.has('https://h/X/img/ambry/cover.webp?000000aa') && box.has('https://h/other.js'), 'a picture the list no longer names goes; nothing else is touched');
    return I2.status('ambry');
  }).then(function (st) {
    ok(st.story === 'ambry' && st.total === 2 && st.have === 0 && st.mb === 0.5 && !st.busy && !st.unavailable, 'status before (its own pictures, not its cover): ' + JSON.stringify(st));
    return I2.status('shared');
  }).then(function (st) {
    ok(st.total === 0, 'the shared pictures aren’t a story of their own');
    var p1 = I2.get('ambry', function (h, n) { prog.push(h + '/' + n); }), p2 = I2.get('ambry');
    ok(p1 === p2, 'asking twice: one download');
    return I2.status('ambry').then(function (s2) { ok(s2.busy, 'busy while it runs'); return p1; });
  }).then(function (r) {
    ok(r.total === 2 && r.have === 1 && r.failed === 1 && !r.stopped, 'a failed picture is counted: ' + JSON.stringify(r));
    ok(prog[0] === '0/2' && prog[prog.length - 1] === '1/2', 'progress told: ' + prog.join(' '));
    ok(asked.every(function (a) { return / no-store$/.test(a); }) && asked.length === 5, 'fetched past the browser’s cache: ' + asked.length);
    ok(asked.slice(0, 4).filter(function (a) { return /shared|cover/.test(a); }).length === 3, 'the shared ones and the covers are among the first: ' + asked.slice(0, 4).join(' '));
    ok(!box.has('https://h/X/img/practice/people/mabel.webp?bbbbbb02') && box.has('https://h/X/img/practice/cover.webp?bbbbbb01') && box.has('https://h/X/img/shared/people/stranger.webp?cccccc01'), 'another story: only its cover, for the library');
    return I2.status('practice').then(function (s3) {
      ok(s3.have === 0 && s3.total === 1, 'another story isn’t counted as begun: ' + JSON.stringify(s3));
      asked = [];
      return I2.get('ambry');
    });
  }).then(function (r) {
    ok(r.have === 2 && r.total === 2 && r.failed === 0 && asked.length === 1, 'again: only what was missing (' + asked.length + ')');
    return I2.status('ambry');
  }).then(function (st) {
    ok(st.have === 2 && !st.busy, 'status after: ' + JSON.stringify(st));
    return I2.remove('ambry').then(function () { return I2.status('ambry'); });
  }).then(function (st) {
    ok(st.have === 0 && box.has('https://h/X/img/ambry/cover.webp?aaaaaa01') && box.has('https://h/X/img/shared/people/stranger.webp?cccccc01') && !box.has('https://h/X/img/ambry/people/ida.webp?aaaaaa02'),
      'removed: its own pictures go, the cover and the shared ones stay (' + st.have + ')');
    // stopping part way
    var n = 0;
    G.fetch = function () { n++; return new Promise(function (ok_) { setTimeout(function () { ok_(Res('img')); }, 5); }); };
    var p = I2.get('practice');
    I2.stop('practice');
    return p.then(function (r) { ok(r.stopped && r.have < r.total && n <= 4, 'stopped part way: ' + JSON.stringify(r) + ' after ' + n); });
  }).then(function () {
    // a story with nothing of its own left to fetch still brings the shared ones
    var listCopy = box.get('https://h/X/img/index.json');
    box.clear();
    box.set('https://h/X/img/index.json', listCopy);
    G.fetch = function () { return Promise.resolve(Res('img')); };
    return I2.get('ambry').then(function (r) { return I2.get('practice'); }).then(function (r) {
      ok(r.total === 1 && r.have === 1 && box.has('https://h/X/img/practice/people/mabel.webp?bbbbbb02'), 'each story counts its own: ' + JSON.stringify(r));
    });
  }).then(function () {
    // no connection: the list kept on this device
    I._reset(null, '');
    return I.load('X/', function () { return Promise.reject(new Error('offline')); }).then(function () {
      ok(I.has('ambry/people/ida') && I.url('ambry/cover') === 'X/img/ambry/cover.webp?aaaaaa01', 'offline: the kept list');
      return I2.status('ambry');
    });
  }).then(function (st) {
    ok(st.mb === 0.5, 'the sizes come with the kept list');
    // no cache storage at all
    G.caches = undefined;
    return I2.status('ambry').then(function (s2) {
      ok(s2.unavailable && s2.have === 0 && s2.total === 2, 'no cache storage: said so');
      return I2.get('ambry').then(function () { ok(false, 'get with no cache storage'); }, function () { ok(true, 'get with no cache storage fails'); });
    });
  }).then(function () {
    // bad sizes are left out
    I._reset({ files: { 'ambry/cover': 'ambry/cover.webp?aaaaaa01', 'ambry/people/ida': 'ambry/people/ida.webp?aaaaaa02' }, bytes: { 'ambry/cover': 'big', 'ambry/people/ida': -4 } }, '');
    G.caches = { open: function () { return Promise.resolve(cache); } };
    return I2.status('ambry').then(function (st) { ok(st.mb === 0, 'sizes that aren’t numbers count for nothing'); });
  }).then(function () {
    // two stories that show one picture, because the one is set in the other's rooms
    var nave = 'https://h/X/img/vigil/scenes/nave.webp?dddddd01', anna = 'https://h/X/img/vigil/people/anna.webp?dddddd02', bell = 'https://h/X/img/knell/things/bell.webp?eeeeee01';
    I._reset({ files: { 'vigil/scenes/nave': 'vigil/scenes/nave.webp?dddddd01', 'vigil/people/anna': 'vigil/people/anna.webp?dddddd02', 'knell/scenes/a_nave': 'vigil/scenes/nave.webp?dddddd01', 'knell/things/bell': 'knell/things/bell.webp?eeeeee01' },
      bytes: { 'vigil/scenes/nave': 300000, 'vigil/people/anna': 100000, 'knell/scenes/a_nave': 300000, 'knell/things/bell': 100000 } }, 'X/');
    box.clear(); G.fetch = function () { return Promise.resolve(Res('img')); };
    return I2.get('knell').then(function (r) {
      ok(r.total === 2 && r.have === 2 && box.has(nave) && box.has(bell) && !box.has(anna), 'a story fetches what it borrows as well: ' + JSON.stringify(r));
      return I2.remove('knell');
    }).then(function () {
      ok(!box.has(nave) && !box.has(bell), 'taken off the device, it takes the borrowed picture along when nobody else needs it');
      return I2.get('vigil').then(function () { return I2.get('knell'); }).then(function () { return I2.remove('knell'); });
    }).then(function () {
      ok(box.has(nave) && box.has(anna) && !box.has(bell), 'but leaves it to a story that is kept here itself');
      return I2.status('vigil');
    }).then(function (st) { ok(st.have === 2 && st.total === 2, 'which is still whole: ' + JSON.stringify(st)); return I2.remove('vigil'); }).then(function () { ok(!box.size, 'and nothing is left behind in the end'); });
  }).then(function () {
    // a network that takes its time: the copy kept here is used meanwhile, the list from the network when it comes
    var late = null, newer = JSON.parse(JSON.stringify(list));
    newer.files['ambry/things/lamp'] = 'ambry/things/lamp.webp?aaaaaa04';
    box.clear(); box.set('https://h/X/img/index.json', Res(JSON.stringify(list)));
    I._reset(null, '', 20);
    ok(I2.mb('ambry') === null, 'no list yet: how much a story weighs isn’t known');
    var done = false, p = I.load('X/', function () { return new Promise(function (ok_) { late = ok_; }); });
    p.then(function () { done = true; });
    return tick().then(function () { ok(!done, 'a quick answer is waited for'); return p; }).then(function () {
      ok(I.has('ambry/people/ida') && !I.has('ambry/things/lamp') && I2.mb('ambry') === 0.5, 'a slow network: the kept list after a moment');
      late(Res(JSON.stringify(newer)));
      return tick();
    }).then(function () {
      ok(I.has('ambry/things/lamp') && box.get('https://h/X/img/index.json').body.indexOf('lamp') > 0, 'its list is taken when it comes, and kept');
    });
  }).then(function () {
    // a late failure takes nothing away
    var late = null;
    I._reset(null, '', 20);
    return I.load('X/', function () { return new Promise(function (ok_, no) { late = no; }); }).then(function () {
      late(new Error('gone'));
      return tick();
    }).then(function () { ok(I.has('ambry/things/lamp'), 'a network that fails late: the kept list stays'); });
  }).then(function () {
    // no list from anywhere: said so, and the next one to ask tries again
    box.clear();
    I._reset(null, '', 20);
    return I.load('X/', function () { return Promise.reject(new Error('offline')); }).then(function (f) {
      ok(f && !Object.keys(f).length && I2.mb('ambry') === null, 'no list at all');
      return I2.status('ambry');
    }).then(function (st) {
      ok(st.unavailable && st.total === 0, 'with no list, a story isn’t taken for one that is here: ' + JSON.stringify(st));
      return I2.get('ambry').then(function () { ok(false, 'get with no list'); }, function () { ok(true, 'get with no list fails'); });
    }).then(function () {
      return I.load('X/', function () { return Promise.resolve(Res(JSON.stringify(list))); });
    }).then(function () { ok(I.has('ambry/people/ida'), 'asked for again, it is fetched again'); });
  }).then(function () {
    // storage that never answers doesn't hold the network's list up
    G.caches = { open: function () { return new Promise(function () { /* never */ }); } };
    I._reset(null, '', 20);
    return I.load('X/', function (u, o) { return o && o.cache ? Promise.reject(new Error('offline')) : Promise.resolve(Res(JSON.stringify(list))); }).then(function () {
      ok(I.has('ambry/people/ida'), 'storage that never answers: whatever the browser has');
    });
  }).then(function () {
    // a device with no room left says so
    var kept_ = cache.put;
    cache.put = function (u) { return /index\.json/.test(u) ? Promise.resolve() : Promise.reject(Object.assign(new Error('full'), { name: 'QuotaExceededError' })); };
    G.caches = { open: function () { return Promise.resolve(cache); } };
    G.fetch = function () { return Promise.resolve(Res('img')); };
    I._reset(list, 'X/');
    return I2.get('ambry').then(function (r) { cache.put = kept_; ok(r.full === true && r.have === 0 && r.failed > 0, 'no room left: ' + JSON.stringify(r)); });
  }).then(function () {
    G.caches = saved.caches; G.fetch = saved.fetch;
    if (saved.location === undefined) delete G.location; else G.location = saved.location;
  });
}).then(function () {
  t.done('keepers-img');
}).catch(function (e) { console.error(e); process.exit(1); });
