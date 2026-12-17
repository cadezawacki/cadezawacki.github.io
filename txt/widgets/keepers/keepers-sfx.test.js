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
// Sounds in a story's words: each {fx:name} and sfx:/bsfx: is one the page can play, each
// {@who} is somebody in that story, and the marks never reach what is shown or said
(function () {
  var E = require('./keepers-engine.js'), KV = require('./keepers-voice.js');
  var marks = 0, voices = 0, bad = [];
  fs.readdirSync(HERE).filter(function (f) { return /^keepers-story(-[a-z]+)?\.js$/.test(f); }).forEach(function (f) {
    var src = fs.readFileSync(path.join(HERE, f), 'utf8'), S = require('./' + f), x;
    var re = /\{fx:([a-z0-9_-]+)\}|\bb?sfx:([a-z0-9_]+)/g;
    while ((x = re.exec(src))) { var n = x[1] || x[2]; if (x[1]) marks++; if (!known(n)) bad.push(f + ': ' + n); }
    var rv = /\{@([a-z0-9_]+)\}(.?)/g;
    while ((x = rv.exec(src))) { voices++; if (!S.npcs || !S.npcs[x[1]]) bad.push(f + ': nobody called ' + x[1]); }
  });
  ok(marks >= 12 && voices >= 15 && !bad.length, 'the sounds and the speakers marked in the stories are all real: ' + marks + ' sounds, ' + voices + ' quotes' + (bad.length ? ' — ' + bad.join('; ') : ''));
  var raw = 'Sprocket barks{fx:bark}. A voice: {@tolley}“It’s gone{fx:police}!” he cries.\nAnd {@tolley}SO IT IS';
  var m = E.sayMarks({ k: 'narr', vo: 'scene', text: raw, cut: [raw.indexOf('. A') + 1, raw.indexOf('\n')] });
  ok(m.text === 'Sprocket barks. A voice: “It’s gone!” he cries.\nAnd SO IT IS' && m.cues[0].at === 14 && m.cues[1].at === 35, 'a sound’s mark comes out, and keeps its place: ' + JSON.stringify(m.cues));
  ok(m.voices[0].at === 25 && m.text.slice(m.voices[0].at, m.voices[0].end) === '“It’s gone!”' && m.text.slice(m.voices[1].at, m.voices[1].end) === 'SO IT IS', 'a quote marked with its speaker runs to its close, or to the end of the paragraph');
  ok(m.cut[0] === 15 && m.cut[1] === m.text.indexOf('\n'), 'the places in the words move up with it: ' + m.cut);
  var ps = KV.piecesOf(m, { tolley: {} });
  ok(ps.map(function (p) { return (p.who || '-') + ':' + p.text; }).join('|') === '-:Sprocket barks.|-:A voice:|tolley:It’s gone!|-:he cries.|-:And|tolley:SO IT IS', 'the narration is said in pieces, the quotes in the speaker’s voice: ' + JSON.stringify(ps.map(function (p) { return p.text; })));
  ok(ps[0].cues && ps[0].cues[0].sfx === 'bark' && ps[0].cues[0].f > 0.9 && ps[2].cues[0].sfx === 'police' && ps[2].cues[0].f > 0.7, 'each sound goes with its piece, where in it it comes');
  ok(KV.piecesOf(m, {}).every(function (p) { return p.who == null && p.text.indexOf('“') < 0 || p.who == null; }) && KV.piecesOf(m, {}).some(function (p) { return p.text.indexOf('“It’s gone!”') >= 0; }), 'somebody the story doesn’t know is read by the narrator, quote marks and all');
  ok(KV.clean('a {@tolley}“b{fx:bark}”') === 'a “b”' && KV.key(null, 'x{fx:bark} y') === KV.key(null, 'x y'), 'a recording is found whatever the marks');
  var g = new E.Game(require('./keepers-story-likeness.js'), {}), seen = [];
  g.add([{ type: 'join', name: 'Ann', by: 'A', n: 1, t: 10 }]);
  g.msgsFor('A').forEach(function (x) { if (/\{(fx:|@)/.test(x.text)) seen.push(x.text.slice(0, 40)); });
  var intro = g.msgsFor('A').filter(function (x) { return x.voices; })[0];
  ok(!seen.length && intro && intro.cues && intro.cues[0].sfx === 'police' && intro.voices[0].who === 'tolley', 'the Likeness opens on a whistle, and Tolley’s own voice: ' + (intro ? JSON.stringify([intro.cues, intro.voices]) : 'no quote'));
  // a story's own word (whistle) answers before the verb it is filed under (play)
  var n0 = g.msgsFor('A').length, pw = g.parse('A', 'whistle');
  g.add([Object.assign({ by: 'A', n: 2, t: 20 }, pw.ev)]);
  var wl = g.msgsFor('A').slice(n0).filter(function (x) { return x.k !== 'cmd' && /whistle/.test(x.text); })[0];
  ok(wl && /Sprocket barks/.test(wl.text) && (wl.cues || []).map(function (c) { return c.sfx; }).join() === 'whistle,bark', 'whistling in the Likeness is its own: ' + (wl ? wl.text + ' ' + JSON.stringify(wl.cues) : 'no line'));
  var gp = new E.Game(require('./keepers-story-practice.js'), {});
  gp.add([{ type: 'join', name: 'Ann', by: 'A', n: 1, t: 10 }]);
  var m0 = gp.msgsFor('A').length; gp.add([Object.assign({ by: 'A', n: 2, t: 20 }, gp.parse('A', 'whistle').ev)]);
  ok(gp.msgsFor('A').slice(m0).some(function (x) { return /whistles them back/.test(x.text); }), 'and in Practice Night');
})();
t.done('keepers-sfx');
