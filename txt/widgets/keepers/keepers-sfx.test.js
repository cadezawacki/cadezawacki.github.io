/* The sounds of things done (tools/keepers-sfx/sfx.json → sfx/<name>.mp3).
 *   node keepers-sfx.test.js
 * Every recorded sound has its file, small, kept offline, and a built-in sound to stand in for it;
 * every sound the world asks for is one the page can play; and doing things makes them. */
'use strict';
var fs = require('fs'), path = require('path');
var K = require('./keepers-testkit.js');
var t = K.tester(), ok = t.ok;
var HERE = __dirname, ROOT = path.join(HERE, '..', '..', '..');
var spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'keepers-sfx', 'sfx.json'), 'utf8'));
var names = Object.keys(spec).filter(function (k) { return k[0] !== '_'; });
var A = require('./keepers-audio.js');
var BUILT = A && A._defs ? Object.keys(A._defs.SFX) : [];
ok(BUILT.length > 20, 'the built-in sounds are known: ' + BUILT.length);

// the page's table of recorded sounds is the list, each with its stand-in
var page = fs.readFileSync(path.join(HERE, 'keepers.js'), 'utf8');
var m = /var SFX_REC = \{([^}]*)\};/.exec(page), rec = {};
(m ? m[1] : '').split(',').forEach(function (x) { var p = /([a-z]+): '([a-z0-9]+)'/.exec(x); if (p) rec[p[1]] = p[2]; });
ok(Object.keys(rec).sort().join() === names.slice().sort().join(), 'keepers.js knows every recorded sound, and no other: ' + Object.keys(rec).join(' '));
var man = JSON.parse(fs.readFileSync(path.join(ROOT, 'txt', 'manifest.json'), 'utf8')).modules.filter(function (x) { return x.id === 'keepers'; })[0];
names.forEach(function (n) {
  var f = path.join(HERE, 'sfx', n + '.mp3'), st = fs.existsSync(f) ? fs.statSync(f) : null;
  ok(st && st.size > 1000 && st.size < 30000, n + ': has its file, and it is small: ' + (st ? st.size : 'none'));
  ok(BUILT.indexOf(spec[n].like) >= 0 && rec[n] === spec[n].like, n + ': stands in as the built-in "' + spec[n].like + '" when the file can’t be had');
  ok(man.precache.indexOf('widgets/keepers/sfx/' + n + '.mp3') >= 0, n + ': is kept offline with the game');
});

// what the world asks for is something the page can play
var known = function (n) { return names.indexOf(n) >= 0 || BUILT.indexOf(n) >= 0; };
var world = fs.readFileSync(path.join(HERE, 'keepers-world.js'), 'utf8'), used = {};
// the names in each c.sound(…): said outright, or as either side of a choice
var at = 0;
while ((at = world.indexOf('c.sound(', at)) >= 0) {
  var arg = world.slice(at + 8, world.indexOf(')', world.indexOf("'", at) > 0 ? at + 8 : at) + 1);
  arg = world.slice(at + 8, world.indexOf('\n', at));
  (arg.match(/(?:\? |: |^)'([a-z]+)'/g) || []).forEach(function (w) { used[w.replace(/^[?: ]*'|'$/g, '')] = 1; });
  at += 8;
}
var fsm = /const formSound = [\s\S]*?;\n/.exec(world);
((fsm && fsm[0].match(/\? '([a-z]+)'|: '([a-z]+)'/g)) || []).forEach(function (x) { used[x.replace(/[?:' ]/g, '')] = 1; });
fs.readdirSync(HERE).filter(function (f) { return /^keepers-world-[a-z]+\.js$/.test(f); }).forEach(function (f) {
  (fs.readFileSync(path.join(HERE, f), 'utf8').match(/fx: \{[^}]*\}/g) || []).forEach(function (x) { (x.match(/: '([a-z]+)'/g) || []).forEach(function (w) { used[w.slice(3, -1)] = 1; }); });
});
var un = Object.keys(used).filter(function (n) { return !known(n); });
ok(Object.keys(used).length >= 15 && !un.length, 'every sound the world makes can be played: ' + Object.keys(used).join(' ') + (un.length ? ' — unknown: ' + un.join(' ') : ''));

// doing things makes them
(function () {
  var E = require('./keepers-engine.js'), STORY = require('./keepers-story-practice.js'), DATA = require('./keepers-world-practice.js');
  var g = new E.Game(STORY, { world: DATA }), n = 0;
  var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; g.add([b]); return g.log.slice(f); };
  var fx = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (x) { return x.k === 'fx' && x.to === 'A'; }).map(function (x) { return x.sfx; }) : []; };
  go({ type: 'join', name: 'Ann' });
  ok(fx('eat mint').indexOf('bite') >= 0, 'a mint is a bite');
  ok(fx('drink tea').indexOf('sip') >= 0, 'tea is a sip');
  ok(fx('unfold scarf').indexOf('cloth') >= 0, 'a scarf unfolds softly');
  ok(fx('cap pens').indexOf('cap') >= 0, 'a pen is capped');
  g.state.p.A.room = 'archive'; fx('look behind chest');
  ok(fx('turn photo over').indexOf('flip') >= 0, 'a photograph flips');
})();
t.done('keepers-sfx');
