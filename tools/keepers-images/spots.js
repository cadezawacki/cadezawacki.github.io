/* Where things are in the painted rooms: what there is to find, and the file the game reads.
 *
 *   node tools/keepers-images/spots.js list <story> [room …]   what each painted room holds, as JSON:
 *                                                             { room: { title, prompt, look, ways: { dir: name }, things: [{ id, name, look, own }] } }
 *   node tools/keepers-images/spots.js check                  every spot is a thing of its room, inside the painting
 *
 * The spots themselves are in tools/keepers-images/spots/<story>.json,
 *   { room: { things: { thing: [x, y, w, h] }, ways: { dir: [x, y] } } }
 * in percent of the painting (a way: the middle of its door, stairs or path, when it is in the
 * painting). A picture of the room changed ("stalls-show") has the room's own spots, unless it has some
 * under its own name: then it has only those, or, with "like": "stalls", those of that picture with what
 * is different ("thing": null for one that isn't there). A thing's picture from close to has its spots under
 * "closeups/<thing>", with "at": where in the room's painting what it shows is, [x, y, w, h]; a changed one
 * ("closeups/model-open") is as a changed room. They are written to txt/widgets/keepers/keepers-spots.js by
 *
 *   node tools/keepers-images/spots.js build
 *
 * tools/keepers-images/spots.py draws the paintings with a grid, or with their spots on them. */
'use strict';
var fs = require('fs'), path = require('path');
var ROOT = path.join(__dirname, '..', '..'), K = path.join(ROOT, 'txt', 'widgets', 'keepers'), DIR = path.join(__dirname, 'spots');
var E = require(path.join(K, 'keepers-engine.js'));
var INDEX = Object.keys(require(path.join(K, 'img', 'index.json')).files);
var STORIES = ['practice', 'ambry', 'linden', 'aurelia', 'vigil', 'deadair', 'beacon', 'numbers', 'likeness', 'longquiet', 'meridian', 'nutshell', 'vanishing', 'knell', 'quartet'];

// the text a thing has before anything about the story's progress
function text(v) {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) {
    var base = v.filter(function (x) { return !(x && typeof x === 'object' && x.if); }), list = base.length ? base : v;
    for (var i = 0; i < list.length; i++) { var f = text(list[i]); if (f) return f; }
    return '';
  }
  if (v && typeof v === 'object') return text(v.say != null ? v.say : v.text);
  return '';
}
function plain(x, n) { return text(x).replace(/\{[^}]*\}/g, '').replace(/\[\[([^|\]]*\|)?([^|\]]*)(\|[^\]]*)?\]\]/g, '$2').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim().slice(0, n || 200); }
function load(id) {
  var story = require(path.join(K, id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js')), w = null;
  try { w = require(path.join(K, 'keepers-world-' + id + '.js')); } catch (e) { w = null; }
  return { story: story, world: w };
}
function prompts() {
  var out = {}, src = fs.readFileSync(path.join(__dirname, 'SCENES.txt'), 'utf8');
  src.split('\n').forEach(function (l) { var m = l.match(/^(\w+)\/scenes\/(\w+)\.png — (.*)$/); if (m) out[m[1] + '/' + m[2]] = m[3]; });
  return out;
}
// every room of a story with a painting, and what there is in it (whatever the story's state)
function rooms(id) {
  var d = load(id), st = d.story, P = prompts(), out = {};
  var g = new E.Game(st, { mode: 'free', world: d.world || undefined });
  Object.keys(st.rooms).forEach(function (r) {
    // (also one that is painted only as it is at another time: 'stalls-iron', and no 'stalls')
    if (!INDEX.some(function (k) { return k === id + '/scenes/' + r || k.indexOf(id + '/scenes/' + r + '-') === 0; })) return;
    g.state.p.A.room = r; g.state.p.A.joined = true;
    var things = [], seen = {}, add = function (t) { if (!seen[t.id]) { seen[t.id] = 1; things.push(t); } };
    Object.keys(st.features || {}).forEach(function (f) {
      var F = st.features[f]; if (F.w || (F.room !== r && [].concat(F.room || F.rooms || []).indexOf(r) < 0)) return;
      add({ id: f, name: F.name, look: plain(F.desc || F.look || (F.on && F.on.examine), 240), own: 1 });
    });
    var a = null; try { a = g.around('A'); } catch (e) { a = null; }
    (a ? a.things : []).forEach(function (t) {
      if (seen[t.id] || t.person || t.take || t.k === 'small') return;
      var F = (st.features || {})[t.id] || st.items[t.id] || {};
      add({ id: t.id, name: t.name, look: plain(F.desc || F.look || (F.on && F.on.examine), 160) });
    });
    var all = (g.story || st).features || {};   // and what the world shows there only at times
    Object.keys(all).forEach(function (f) { var F = all[f]; if (F.w && F.if && F.room === r) add({ id: f, name: F.name, look: plain(F.desc || F.look || (F.on && F.on.examine), 160), when: F.if }); });
    var ways = {}; Object.keys(st.rooms[r].exits || {}).forEach(function (d) { var x = st.rooms[r].exits[d], to = typeof x === 'string' ? x : x && x.to; ways[d] = to && st.rooms[to] ? st.rooms[to].name : String(to || '?'); });
    out[r] = { title: st.rooms[r].name, prompt: P[id + '/' + r] || '', look: plain(st.rooms[r].desc || st.rooms[r].look, 900), ways: ways, things: things };
  });
  return out;
}
function spotsOf(id) {
  var S; try { S = JSON.parse(fs.readFileSync(path.join(DIR, id + '.json'), 'utf8')); } catch (e) { return {}; }
  Object.keys(S).forEach(function (k) {
    var q = S[k], from = q.like && S[q.like]; if (!from) return;   // (check() says when there is none)
    delete q.like;
    if (from.at && !q.at) q.at = from.at;
    ['things', 'ways'].forEach(function (w) { if (!from[w] && !q[w]) return; var o = Object.assign({}, from[w], q[w]); Object.keys(o).forEach(function (t) { if (o[t] === null) delete o[t]; }); q[w] = o; });
  });
  return S;
}
function check() {
  var bad = [], n = 0, w = 0, none = [];
  STORIES.forEach(function (id) {
    var R = rooms(id), S = spotsOf(id);
    Object.keys(S).forEach(function (k) {
      var close = /^closeups\/(\w+)(-[a-z]+)?$/.exec(k), r = close ? Object.keys(R).filter(function (x) { return R[x].things.some(function (t) { return t.id === close[1]; }); })[0] : k.split('-')[0];
      if (close ? !r || INDEX.indexOf(id + '/' + k) < 0 : !R[r] || INDEX.indexOf(id + '/scenes/' + k) < 0) { bad.push(id + '/' + k + (close ? ': no such picture, or no such thing in a painted room' : ': no such painted room')); return; }
      Object.keys(S[k]).forEach(function (x) { if (x !== 'things' && x !== (close ? 'at' : 'ways')) bad.push(id + '/' + k + ': only "things" and ' + (close ? '"at"' : '"ways"') + ', not ' + x); });
      var a = S[k].at;
      if (close && !(Array.isArray(a) && a.length === 4 && a.every(function (v) { return typeof v === 'number' && v >= 0; }) && a[2] > 5 && a[0] + a[2] <= 100 && a[1] + a[3] <= 100 && Math.abs(a[2] - a[3]) < 2)) bad.push(id + '/' + k + ': "at" is where it is in the room’s painting, [x, y, w, h], in its shape: ' + JSON.stringify(a));
      if (close && S[k].things[close[1]]) bad.push(id + '/' + k + ': the thing itself is what is looked at, not a spot in it');
      var W = S[k].ways || {};
      Object.keys(W).forEach(function (d) {
        var q = W[d]; w++;
        if (!R[r].ways[d]) bad.push(id + '/' + k + ': no way ' + d + ' out of it');
        if (!Array.isArray(q) || q.length !== 2 || q.some(function (v) { return typeof v !== 'number' || v < 0 || v > 100; })) bad.push(id + '/' + k + ' way ' + d + ': not in the painting: ' + JSON.stringify(q));
      });
      var T = S[k].things || {};
      Object.keys(T).forEach(function (t) {
        var q = T[t]; n++;
        if (!R[r].things.some(function (x) { return x.id === t; })) bad.push(id + '/' + k + '/' + t + ': not a thing of this room');
        if (!Array.isArray(q) || q.length < 4 || q.slice(0, 4).some(function (v) { return typeof v !== 'number' || v < 0 || v > 100; }) || q[0] + q[2] > 100.5 || q[1] + q[3] > 100.5) bad.push(id + '/' + k + '/' + t + ': not inside the painting: ' + JSON.stringify(q));
        else if (q[2] < 3.5 || q[3] < 5) bad.push(id + '/' + k + '/' + t + ': too small to tap: ' + JSON.stringify(q));
      });
    });
    Object.keys(R).forEach(function (r) { if (!S[r] && !Object.keys(S).some(function (k) { return k.indexOf(r + '-') === 0; })) none.push(id + '/' + r); });
  });
  return { bad: bad, n: n, ways: w, none: none };
}
function build() {
  var out = STORIES.filter(function (id) { return Object.keys(spotsOf(id)).length; }).map(function (id) {
    var S = spotsOf(id);
    return '    ' + id + ': {\n' + Object.keys(S).map(function (r) {
      var obj = function (o) { return '{ ' + Object.keys(o || {}).map(function (t) { return t + ': ' + JSON.stringify(o[t]); }).join(', ') + ' }'; };
      return '      ' + (/^\w+$/.test(r) ? r : "'" + r + "'") + ': [' + obj(S[r].things) + ', ' + obj(S[r].ways) + (S[r].at ? ', ' + JSON.stringify(S[r].at) : '') + ']';
    }).join(',\n') + '\n    }';
  }).join(',\n');
  var f = path.join(K, 'keepers-spots.js'), src = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, src.replace(/var ALL = \{[\s\S]*?\n?  ?\};/, 'var ALL = {\n' + out + '\n  };'));
}
module.exports = { rooms: rooms, spotsOf: spotsOf, check: check, build: build, STORIES: STORIES };
if (require.main === module) {
  var cmd = process.argv[2], only = process.argv[3];
  if (cmd === 'list') {
    var R = rooms(process.argv[3]), want = process.argv.slice(4), o = {};
    Object.keys(R).forEach(function (r) { if (!want.length || want.indexOf(r) >= 0) o[r] = R[r]; });
    console.log(JSON.stringify(o, null, 1));
  } else if (cmd === 'check') {
    var c = check();
    if (only) { c.bad = c.bad.filter(function (b) { return b.indexOf(only + '/') === 0; }); c.none = c.none.filter(function (b) { return b.indexOf(only + '/') === 0; }); console.log(c.none.length ? 'without any: ' + c.none.join(' ') : ''); }
    c.bad.forEach(function (b) { console.log('  ' + b); });
    console.log(c.n + ' spots, ' + c.ways + ' ways, ' + c.bad.length + ' wrong, ' + c.none.length + ' painted rooms without any');
    if (c.bad.length) process.exit(1);
  } else if (cmd === 'build') build();
  else { console.log('list <story> [room …] | check | build'); process.exit(1); }
}
