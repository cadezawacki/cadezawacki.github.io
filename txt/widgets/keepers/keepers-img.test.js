/* Checks for the pictures made for the stories (keepers-img.js): the list, the tags, and
 * the drawings in their place when the list is missing, empty or wrong.
 * Run: node keepers-img.test.js */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js');
var I = require('./keepers-img.js');
var Pics = require('./keepers-pics.js');

var t = K.tester();
var ok = t.ok;

// keys
ok(I.cover('ambry') === 'ambry/cover' && I.person('ambry', 'ida') === 'ambry/people/ida' && I.avatar('ambry', 'ida') === 'ambry/avatars/ida-graphic' &&
  I.thing('practice', 'umbrella') === 'practice/things/umbrella' && I.picture('linden', 'postcard') === 'linden/pictures/postcard', 'keys follow the lists’ file names');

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
ok(tg === '<img class="kp-img kp-img-face" src="B/img/practice/avatars/mabel-graphic.webp?d6fd111a83" width="40" height="40" alt="" decoding="async" draggable="false">', 'tag: ' + tg);
ok(I.tag('practice/cover', 43.6, 'a" onload="x').indexOf('onload="x"') < 0, 'class can’t break out of the tag');
ok(I.pick(['practice/people/gus', 'practice/people/mabel', 'practice/avatars/mabel-graphic']) === 'practice/people/mabel', 'pick: the first that has a file');
ok(I.data('practice/people/mabel') === null, 'no data: address before it is fetched');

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
  t.done('keepers-img');
}).catch(function (e) { console.error(e); process.exit(1); });
