/* Node test for the pure parts of keepers-lobby.js (the front room) and keepers-cabinet.js: node keepers-lobby.test.js */
'use strict';
var fs = require('fs'), Lb = require('./keepers-lobby.js'), Cb = require('./keepers-cabinet.js'), n = 0;
function ok(c, m) { n++; if (!c) throw new Error('FAIL: ' + m); }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), (m || '') + ' ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); }

// ---------------------------------------------------------------- the shelf
eq(Lb.short('About 4–6 hours'), '4–6 h'); eq(Lb.short('About 10 minutes'), '10 min'); eq(Lb.short('A whole night'), 'A whole night');
eq(Lb.fits({ players: 1 }), 'one'); eq(Lb.fits({ players: 2 }), 'two'); eq(Lb.fits({ players: 1, cpu: true }), 'one'); ok(/one/.test(Lb.fits({ players: 2, cpu: true })), 'a CPU partner will do for one');
eq(Lb.fits({ players: 3 }), 'more'); eq(Lb.fits({ players: 4, both: true }), 'more', 'three or four have a part of the shelf');
var shelf = [{ id: 'practice', players: 2, cpu: true }, { id: 'pair', players: 2 }, { id: 'old', players: 1 }, { id: 'pair2', players: 2, isNew: true }, { id: 'fresh', players: 1, isNew: true }, { id: 'old2', players: 1 }];
eq(Lb.order(shelf).map(function (x) { return x.id; }), ['fresh', 'old', 'old2', 'pair2', 'pair', 'practice'], 'one-player stories first, new ones before the rest, practice last');
eq(shelf[0].id, 'practice', 'the list itself stays as it was');
var crowd = shelf.concat([{ id: 'three', players: 3 }, { id: 'four', players: 4, isNew: true }]);
eq(Lb.order(crowd).map(function (x) { return x.id; }), ['four', 'fresh', 'old', 'old2', 'pair2', 'pair', 'three', 'practice'], 'a new one for three or four comes first, an old one after those for two');
ok(Lb.first([], Lb.order(crowd), false).story.id === 'fresh', 'but is never proposed to somebody alone');
eq(Lb.first([], shelf, true), { practice: true }, 'somebody new starts with the practice case');
eq(Lb.first([], Lb.order(shelf), false).story.id, 'fresh', 'who has put that aside gets the first story');
eq(Lb.first([{ s: 'old', ended: true }, { s: 'fresh' }, { s: 'old2' }], shelf, false).game.s, 'fresh', 'the latest game that isn’t over');
eq(Lb.first([{ s: 'fresh', ended: true }, { s: 'old', gone: true }], Lb.order(shelf), false).story.id, 'old2', 'nothing open: the next one not played');
eq(Lb.first(shelf.map(function (x) { return { s: x.id, ended: true }; }), Lb.order(shelf), false).story.id, 'fresh', 'all played: the first again');
[0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.99].forEach(function (x) { ok(!/NaN/.test(Lb.moon(x, 14)), 'moon ' + x); });
ok(/A14\.00 14/.test(Lb.moon(0.5, 14)), 'a full moon is round');

// ---------------------------------------------------------------- the cabinet
var src = fs.readFileSync(__dirname + '/keepers.js', 'utf8'), at = src.indexOf('var STORIES = ['), list = src.slice(at, src.indexOf('\n  ];', at)), ids = [];
list.replace(/^\s+\{ id: '(\w+)'/gm, function (a, id) { ids.push(id); return a; });
ok(ids.length >= 8, 'the stories: ' + ids.join(' '));
var K = Cb.KEEPS, imgs = JSON.parse(fs.readFileSync(__dirname + '/img/index.json', 'utf8')).files, names = {};
ids.concat(['practice']).forEach(function (id) {
  var k = K[id]; ok(k && k.name && k.label && /^Keeper of /.test(k.keeper), id + ' leaves something behind'); if (!k) return;
  ok(!names[k.name] && !names[k.keeper], id + ': its own name and title'); names[k.name] = names[k.keeper] = 1;
  ok(k.svg ? /^<(?!svg)/.test(k.svg.trim()) && !/NaN|undefined/.test(k.svg) : imgs[id + '/things/' + k.thing] || imgs[id + '/things/' + k.thing + '.webp'], id + ': a picture of ' + k.name);
  if (id !== 'practice') ok(k.year > 1800 && /^[A-Z]$/.test(k.letter), id + ': a year and a letter');
  ok(!/colour|\bgrey\b|harbour|theatre/.test(k.name + k.label + k.keeper), id + ': American spelling');
});
// every story can be opened without a connection: its files, and all the game's others, are in the list of what is kept on the device
var kept = {}, mod = (function (m) { return (m.modules || m.widgets || m).filter(function (x) { return x.id === 'keepers'; })[0]; })(JSON.parse(fs.readFileSync(__dirname + '/../../manifest.json', 'utf8')));
[mod.entry].concat(mod.css || [], mod.precache).forEach(function (f) { kept[f.replace(/\?.*$/, '').replace('widgets/keepers/', '')] = 1; });
ids.concat(['practice']).forEach(function (id) {
  var own = id === 'ambry' ? ['keepers-story.js', 'keepers-world-ambry.js'] : ['story', 'art', 'world'].map(function (k) { return 'keepers-' + k + '-' + id + '.js'; });
  ok(own.every(function (f) { return kept[f] && fs.existsSync(__dirname + '/' + f); }), id + ' is kept on the device: ' + own.filter(function (f) { return !kept[f]; }).join(', '));
});
fs.readdirSync(__dirname).forEach(function (f) { if (/^keepers[a-z-]*\.(js|css)$/.test(f) && f !== 'keepers-testkit.js') ok(kept[f], f + ' is in the manifest’s precache'); });
// a story's big card and page show a painting of it
ids.forEach(function (id) {
  var h = new RegExp("\\{ id: '" + id + "', [^\\n]*?hero: '([a-z0-9_-]+)'(?:, heroAt: (\\d+))?").exec(list);
  ok(h && imgs[id + '/scenes/' + h[1]] && !(+h[2] > 100), id + ': a painting for its big card: ' + (h && h[1]));
});
// the letters under them, in the order of the years, are the word: all of it when all the stories are here
var years = Cb.byYear(Object.keys(K)), left = Cb.WORD.split(''), word = years.map(function (id) { return K[id].letter; });
eq(years.map(function (id) { return K[id].year; }), years.map(function (id) { return K[id].year; }).sort(function (a, b) { return a - b; }), 'by year');
var k = 0; left.forEach(function (c) { if (word[k] === c) k++; });
ok(k === word.length, 'the letters run the way the word does: ' + word.join(''));
if (ids.length >= Cb.WORD.length) eq(word.join(''), Cb.WORD, 'and spell it');
ok(Cb.right('to the forgotten') && Cb.right('TO-THE-FORGOTTEN!') && !Cb.right('to the forgot') && !Cb.right(''), 'the word on the drawer');
ok(Cb.right('the forgotten') && !Cb.right('forgotten'), 'and the one it was');
eq(Cb.treats(0), []); eq(Cb.treats(299).map(function (t) { return t.id; }), ['lamp']); eq(Cb.nextTreat(0).id, 'lamp'); eq(Cb.nextTreat(1e6), null);
eq(Cb.heap(0), []); ok(Cb.heap(50).length < Cb.heap(800).length && Cb.heap(1e9).length <= 78, 'the jar fills up, and doesn’t run over');
ok(Cb.heap(1e9).every(function (b) { return b[0] > 8 && b[0] < 54 && b[1] > 16 && b[1] < 88; }), 'every button is inside the glass');
var themes = fs.readFileSync(__dirname + '/keepers-audio.js', 'utf8');
Cb.TUNES.forEach(function (t) { ok(new RegExp('\\b' + t[0] + '\\b').test(themes), 'the music box knows ' + t[0]); });

// ---------------------------------------------------------------- what keepers.js hands the rooms: everything they ask for is in the kit
var kat = src.indexOf('var KIT = {'), kit = src.slice(kat, src.indexOf('\n  };', kat)), given = { night: 1 };
kit.replace(/(?:^|[,{]\s*)(\w+): /gm, function (a, w) { given[w] = 1; return a; });
['keepers-lobby.js', 'keepers-night.js', 'keepers-cabinet.js'].forEach(function (f) {
  fs.readFileSync(__dirname + '/' + f, 'utf8').replace(/\bK\.(\w+)/g, function (a, w) { ok(given[w], f + ' asks the kit for ' + w); return a; });
});

// ---------------------------------------------------------------- the end of a story
var html = Cb.offer({ esc: function (s) { return String(s); }, Img: function () { return null; }, Art: function () { return null; } }, 'linden');
ok(html.indexOf(K.linden.name) > 0 && html.indexOf(K.linden.keeper) > 0, 'what it leaves you'); eq(Cb.offer({ esc: String }, 'nothing'), '');
ok(!/colour|\bgrey\b/i.test(fs.readFileSync(__dirname + '/keepers-lobby.js', 'utf8').replace(/#\w+/g, '')), 'American spelling');
console.log('keepers-lobby: ok — ' + n + ' checks');
