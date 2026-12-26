/* Checks for the stories' photographs and postcards (keepers-pics.js), and the engine
 * marking what was looked at. Run: node keepers-pics.test.js */
'use strict';
var K = require('./keepers-testkit.js');
var Pics = require('./keepers-pics.js');

var t = K.tester();
var ok = t.ok;
var STORIES = { practice: 'practice', beacon: 'beacon', numbers: 'numbers', aurelia: 'aurelia', deadair: 'deadair', linden: 'linden' };

// every picture belongs to a thing of its story, and is a whole, self-contained svg
Object.keys(STORIES).forEach(function (sid) {
  var story = require('./keepers-story-' + STORIES[sid] + '.js');
  ok(story.id === sid, sid + ': story id');
  var ids = Pics.list(sid);
  ok(ids.length > 0, sid + ': has pictures');
  ids.forEach(function (id) {
    var where = sid + ' ' + id;
    ok(!!(story.items[id] || (story.features || {})[id]), where + ': is an item or a feature of the story');
    var p = Pics.get(sid, id);
    ok(p && typeof p.title === 'string' && p.title && p.w === 480 && p.h === 360, where + ': title and size');
    ok(Pics.get(sid, id) === p, where + ': drawn once, then cached');
    var svg = p.svg;
    ok(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 480 360">/.test(svg) && /<\/svg>$/.test(svg), where + ': an svg element');
    ok(!/<script|on\w+=|href="(?!#)|url\((?!#)/i.test(svg), where + ': nothing but drawing (no scripts, no outside references)');
    // tags balance
    var stack = [], bad = null;
    svg.replace(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g, function (all, close, name, self) {
      if (self) return all;
      if (!close) stack.push(name);
      else if (stack.pop() !== name) bad = bad || name;
      return all;
    });
    ok(!bad && !stack.length, where + ': tags balance' + (bad ? ' (at ' + bad + ')' : ''));
    var defs = (svg.match(/ id="[^"]+"/g) || []);
    ok(defs.length === new Set(defs).size, where + ': ids unique');
    (svg.match(/url\(#([^)]+)\)/g) || []).forEach(function (u) { ok(svg.indexOf(' id="' + u.slice(5, -1) + '"') >= 0, where + ': ' + u + ' is defined'); });
    // the line nobody is told about: a faint wash, or letters printed back to front
    ok(/fill="#(fff|000)" opacity="0\.0\d+"/.test(svg) || /scale\(-1 1\)/.test(svg), where + ': has its hidden line');
  });
});
ok(Pics.get('practice', 'nope') === null && Pics.get('nope', 'postcard') === null && Pics.list('nope').length === 0, 'unknown stories and things have no picture');

// over a painting: the painting itself, the hidden line on its bed, and nothing else from outside
(function () {
  var src = 'data:image/webp;base64,UklGRg==';
  Object.keys(STORIES).forEach(function (sid) {
    Pics.list(sid).forEach(function (id) {
      var where = sid + ' ' + id + ' (painted)', p = Pics.get(sid, id, src), svg = p.svg;
      ok(p.painted === true && p.w === 480 && p.h === 360 && p !== Pics.get(sid, id) && Pics.get(sid, id, src) === p, where + ': its own, cached');
      ok(svg.indexOf('<image href="' + src + '"') > 0 && svg.split('href="data:').length === 2, where + ': the painting, once');
      ok(!/<script|on\w+=|url\((?!#)/i.test(svg.replace(src, '')), where + ': nothing else from outside');
      var defs = (svg.match(/ id="[^"]+"/g) || []);
      ok(defs.length === new Set(defs).size, where + ': ids unique');
      (svg.match(/url\(#([^)]+)\)/g) || []).forEach(function (u) { ok(svg.indexOf(' id="' + u.slice(5, -1) + '"') >= 0, where + ': ' + u + ' is defined'); });
      ok(/fill="#(fff|000)" opacity="0\.0\d+"/.test(svg) || /scale\(-1 1\)/.test(svg), where + ': has its hidden line');
      ok(/scale\(-1 1\)/.test(svg) || /-b\)"/.test(svg), where + ': the words lie on a bed');
      ok(Pics.fileOf(sid, id) === (/^card_/.test(id) ? 'postcard' : id), where + ': painted file');
    });
  });
  ok(Pics.get('practice', 'postcard', 'https://example.com/x.webp').painted !== true, 'only a data: picture is painted in');
})();

// looking at a thing marks the first words about it with the thing's id
(function () {
  var story = require('./keepers-story-practice.js');
  var s = new K.Session(story, t, { names: { A: 'Robin' } });
  s.cmd('A', 'north');
  var before = s.g.msgsFor('A').length;
  s.cmd('A', 'examine postcard');
  var got = s.g.msgsFor('A').slice(before).filter(function (m) { return m.of; });
  ok(got.length === 1 && got[0].of === 'postcard' && got[0].k === 'narr', 'examine marks one narr with of=postcard: ' + JSON.stringify(got.map(function (m) { return [m.k, m.of]; })));
  before = s.g.msgsFor('A').length;
  s.cmd('A', 'look');
  ok(!s.g.msgsFor('A').slice(before).some(function (m) { return m.of; }), 'looking around marks nothing');

  // what you are told of a thing you take something from is how it was before that: the words say what you had
  // from it (the picture under them shows it with that still there), and the next look says nothing of it
  ['harlan’s desk', 'harlan’s desk'].forEach(function (what, i) {
    var n = new K.Session(require('./keepers-story-nutshell.js'), t, { names: { A: 'Robin' } });
    n.g.state.p.A.room = 'study'; n.g.state.ch = 2;
    var from = 0, m = null;
    for (var k = 0; k <= i; k++) { from = n.g.msgsFor('A').length; n.cmd('A', 'examine ' + what); }
    m = n.g.msgsFor('A').slice(from).filter(function (x) { return x.of === 'hdesk'; })[0];
    ok(m && JSON.stringify(m.got || null) === (i ? 'null' : '["collector"]'), 'look ' + (i + 1) + ' at the desk: ' + JSON.stringify(m && [m.of, m.got]));
  });
})();

t.done('keepers-pics');
