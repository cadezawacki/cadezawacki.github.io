/* Snippets: the narrator's words recorded in pieces, for what the game makes up as it goes.
 *
 *   node tools/keepers-vo/snips.js plan                 what would be recorded, and what it costs
 *   node tools/keepers-vo/snips.js plan --list          and every snippet, with where it was heard
 *   node tools/keepers-vo/snips.js speak <takes-dir>    record what has no take yet (--dry: only the cost;
 *                                                       --max N: stop after N)
 *   node tools/keepers-vo/snips.js build <takes-dir>    → txt/widgets/keepers/vo/snip/
 *
 * A line the game builds around a thing ("The brown teapot is shut.", "You lift the inkwell.",
 * "A green umbrella catches your eye.") can't be recorded whole ahead of time: there are too many,
 * and which comes up depends on what the player does. Its pieces can be. This plays each recorded
 * story the way a curious player would (every room looked at, everything in it examined, looked
 * under and into, things taken, put down elsewhere, the room looked at again), keeps each sentence
 * the narrator says that has no recording, and cuts it where the names of things are:
 *
 *   names       every thing's name as the game says it ("the brown teapot", "a brown teapot"),
 *               for all of a story's things, whether or not this play came across them
 *   the rest    the words around them ("is shut", "you lift", "nothing under it but where it was"),
 *               each recorded once
 *
 * Each in two shapes: going on ("A green umbrella…" in "A green umbrella catches your eye.") and
 * ending the sentence ("…the inkwell." in "You lift the inkwell."). A snippet is said with the
 * words around it given to the voice as context, not spoken (previous_text, next_text), so it
 * rises or falls as it would in the sentence; a name is said in a sentence of the same shape.
 *
 * The narrator is one voice in all the recorded stories (cast.json), so one bank serves them all.
 * After a build, raise SNIP.v in keepers-voice.js, so devices fetch the new list.
 * The game (keepers-voice.js: stitch) says a sentence from the fewest snippets that cover every
 * word of it, and reads it with its own voice when they don't. Needs ffmpeg for build. */
'use strict';
var fs = require('fs');
var path = require('path');
var cp = require('child_process');
var DIR = path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers') + path.sep;
var KV = require(DIR + 'keepers-voice.js');
var CAST = require('./cast.json');
var OUT = DIR + 'vo' + path.sep + 'snip' + path.sep;
var CONCURRENT = 4;

function storyFile(id) { return DIR + (id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js'); }
function arg(name) { var i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; }
function has(name) { return process.argv.indexOf(name) > 0; }
// the stories recorded in the narrator's voice
function stories() {
  var v = null;
  return Object.keys(KV.REC).filter(function (id) {
    var c = CAST[id], n = c && c.voices && c.voices.narrator;
    if (!n) return false;
    if (!v) v = n.id;
    return n.id === v;
  });
}

// ---------------------------------------------------------------- what a curious player hears
function explore(id) {
  var E = require(DIR + 'keepers-engine.js'), S = require(storyFile(id));
  var clips = JSON.parse(fs.readFileSync(DIR + 'vo/' + id + '/index.json', 'utf8')).clips || {};
  var g = new E.Game(S, {}), n = 0, heard = new Map(), st = g.state, P = st.p.A;
  var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; try { g.add([b]); } catch (x) { return []; } return g.log.slice(f); };
  var said = function (line) {
    var p = g.parse('A', line); if (!p.ev) return;
    go(p.ev).filter(function (m) { return m.to === 'A'; }).forEach(function (m) {
      // a piece of writing is read as the game reads it (keepers.js: docLines): what is written, in
      // its writer's voice or the narrator's, then what follows it
      var ls = m.k === 'narr' && m.doc ? (function (d) { return [{ who: null, text: d.body, hand: m.doc.hand }, { who: null, text: d.after }]; })(KV.docParts(m.text, m.doc)) : KV.piecesOf(m, S.npcs);
      ls.forEach(function (l) {
        if (l.who != null || !KV.clean(l.text)) return;
        var t = KV.unname(l.text, P.name, st.p.B.name);
        if (clips[KV.key(null, l.text)] || clips[KV.key(null, t)] || (l.hand && (clips[KV.key(l.hand, l.text)] || clips[KV.key(l.hand, t)]))) return;
        KV.sentences(t).forEach(function (s) {
          if (clips[KV.key(null, s)]) return;
          var h = heard.get(s); if (!h) heard.set(s, h = { text: s, n: 0, from: line });
          h.n++;
        });
      });
    });
  };
  go({ type: 'join', name: 'Sam', bot: true });
  var nm = function (t) { return String(t.name).toLowerCase(); };
  var mine = function () { return Object.keys(st.items).filter(function (k) { return st.items[k] === 'A'; }); };
  Object.keys(S.rooms).forEach(function (r) {
    P.room = r; P.seen[r] = 1;
    said('look');
    var a = null; try { a = g.around('A'); } catch (e) { a = null; }
    var things = a ? a.things : [];
    things.forEach(function (t) {
      ['examine ', 'look under ', 'look in ', 'open ', 'look in ', 'close ', 'search '].forEach(function (v) { said(v + nm(t)); });
    });
    // what can be carried, carried a little way: put down here and there, looked at again
    things.filter(function (t) { return t.take; }).slice(0, 4).forEach(function (t) { said('take ' + nm(t)); said('examine ' + nm(t)); });
    // the people here, and what passes between you and them over things: distracting, asking whose
    // a thing is, asking for it, trading for it
    ((a && a.people) || []).forEach(function (who) {
      var w = String(who).toLowerCase();
      ['a joke', 'the weather', 'a compliment', 'some gossip', 'a story', 'a song'].forEach(function (x) { said('distract ' + w + ' with ' + x); });
      things.filter(function (t) { return t.take; }).slice(0, 2).forEach(function (t) { said('distract ' + w + ' with ' + nm(t)); });
      things.slice(0, 6).forEach(function (t) { said('who owns ' + nm(t)); said('ask ' + w + ' for ' + nm(t)); });
      var m0 = mine()[0];
      if (m0) things.slice(0, 4).forEach(function (t) { said('trade ' + String(g.story.items[m0].name).toLowerCase() + ' for ' + nm(t) + ' with ' + w); });
    });
    var m = mine();
    if (m[0]) { said('drop ' + String(g.story.items[m[0]].name).toLowerCase()); said('look'); }
    if (m[1]) { said('drop ' + String(g.story.items[m[1]].name).toLowerCase()); said('look'); }
    mine().forEach(function (k) { said('drop ' + String(g.story.items[k].name).toLowerCase()); });
    said('look');
  });
  return Array.from(heard.values());
}

// ---------------------------------------------------------------- names, and what is around them
function namesOf(id) {
  var E = require(DIR + 'keepers-engine.js'), S = require(storyFile(id)), g = new E.Game(S, {}), W = g.world, out = new Map();
  var put = function (t) { var w = KV.snipWords(t); if (w.length) out.set(w.join(' '), t.charAt(0).toUpperCase() + t.slice(1)); };
  if (W) Object.keys(W._things).forEach(function (k) {
    if (/^w__/.test(k)) return;
    var t = W._things[k];
    put(t.the); put(t.a);
  });
  Object.keys(S.items || {}).forEach(function (k) { var nm = String(S.items[k].name || ''); if (nm) { put('the ' + nm); put((/^[aeiou]/i.test(nm) ? 'an ' : 'a ') + nm); } });
  Object.keys(S.npcs || {}).forEach(function (k) { put(String(S.npcs[k].name || '')); });
  return out;
}
// a sentence as [{ words, text, name }]: the names in it, longest first, and the runs between
function cut(sentence, names, longest) {
  var toks = KV.sentences(sentence).length ? sentence.trim().split(/\s+/) : [], ws = [], at = [];
  toks.forEach(function (tk, i) { KV.snipWords(tk).forEach(function (w) { ws.push(w); at.push(i); }); });
  var parts = [], i = 0, run = [];
  var flush = function () {
    if (!run.length) return;
    var a = at[run[0]], b = at[run[run.length - 1]];
    parts.push({ words: run.map(function (j) { return ws[j]; }).join(' '), text: toks.slice(a, b + 1).join(' '), name: false, end: run[run.length - 1] === ws.length - 1, a: a, b: b });
    run = [];
  };
  while (i < ws.length) {
    var hit = 0;
    for (var k = Math.min(longest, ws.length - i); k > 0 && !hit; k--) if (names.has(ws.slice(i, i + k).join(' '))) hit = k;
    if (hit) { flush(); parts.push({ words: ws.slice(i, i + hit).join(' '), name: true, end: i + hit === ws.length, a: at[i], b: at[i + hit - 1] }); i += hit; } else { run.push(i); i++; }
  }
  flush();
  // what comes before and after each, as the voice is given it
  parts.forEach(function (p) { p.prev = toks.slice(0, p.a).join(' '); p.next = toks.slice(p.b + 1).join(' '); });
  return parts;
}
// what the voice is sent for a run of words: as written, with the sentence's end where it ends
function spoken(p) {
  var t = p.text.replace(/^[“"‘'(]+|[”"’')]+$/g, '').replace(/[,;:—–]+$/, '');
  if (p.end) return /[.!?…]$/.test(t) ? t : t + '.';
  return t.replace(/[.!?…]+$/, '');
}
// a snippet's name: its words, and how it ends
function snipKey(words, end) { return KV.key(end ? '.' : null, words); }
// a name in its two shapes: going on ("A green umbrella" catches your eye), and ending ("You see" the green umbrella.)
function nameSnips(words, said) {
  var up = said.charAt(0).toUpperCase() + said.slice(1), down = /^(the|a|an) /i.test(said) ? said.charAt(0).toLowerCase() + said.slice(1) : said;
  return [
    { words: words, end: false, say: up, next: 'is here.', kind: 'name' },
    { words: words, end: true, say: down + '.', prev: 'You see', kind: 'name' }
  ];
}

function plan() {
  var ids = stories(), snips = new Map(), heardN = 0;
  var put = function (s, from) { s.key = snipKey(s.words, s.end); if (!snips.has(s.key)) { s.from = from; snips.set(s.key, s); } };
  ids.forEach(function (id) {
    var names = namesOf(id), longest = 0;
    names.forEach(function (v, k) { longest = Math.max(longest, k.split(' ').length); nameSnips(k, v).forEach(function (s) { put(s, id); }); });
    var heard = explore(id);
    heardN += heard.length;
    heard.forEach(function (h) {
      cut(h.text, names, longest).forEach(function (p) {
        // the time of day changes as you play: a clock's reading is no use another time
        if (p.name || /\bit is \d+ \d+/.test(p.words)) return;
        var s = { words: p.words, end: p.end, say: spoken(p), kind: 'words' };
        if (p.prev) s.prev = p.prev;
        if (p.next) s.next = p.next;
        put(s, id + ': ' + h.from);
      });
    });
  });
  return { stories: ids, heard: heardN, list: Array.from(snips.values()) };
}

// ---------------------------------------------------------------- recording and building
function one(s, dir, done) {
  var c = CAST[stories()[0]], v = c.voices.narrator;
  var out = path.join(dir, s.key + '.mp3'), part = out + '.part';
  var p = cp.spawn('curl', ['-sS', '-m', '120', '-o', part, '-w', '%{http_code}', '-X', 'POST',
    'https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(v.id) + '?output_format=mp3_44100_128',
    '-H', 'xi-api-key: ' + (process.env.ELEVENLABS_API_KEY || 'proxy-injected'),
    '-H', 'Content-Type: application/json', '-H', 'Accept: audio/mpeg', '--data-binary', '@-']);
  var code = '', err = '';
  p.stdout.on('data', function (d) { code += d; });
  p.stderr.on('data', function (d) { err += d; });
  p.on('close', function () {
    var http = +code.trim();
    if (http === 200 && fs.existsSync(part) && fs.statSync(part).size > 500) { fs.renameSync(part, out); return done(null); }
    var said = fs.existsSync(part) ? fs.readFileSync(part, 'utf8').slice(0, 400) : err.trim();
    try { fs.unlinkSync(part); } catch (e) { /* none */ }
    var e = new Error('HTTP ' + (http || '?') + ': ' + said);
    e.busy = http === 429 && /concurrent/i.test(said);
    done(e);
  });
  var body = { text: s.say, model_id: c.model };
  if (s.prev) body.previous_text = s.prev;
  if (s.next) body.next_text = s.next;
  p.stdin.end(JSON.stringify(body));
}
function speak(dir) {
  var r = plan(), all = r.list, chars = 0, left = 0;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify(r, null, 1));
  all.forEach(function (s) { chars += s.say.length; });
  var todo = all.filter(function (s) { return !fs.existsSync(path.join(dir, s.key + '.mp3')); });
  var max = +arg('--max'); if (max > 0) todo = todo.slice(0, max);
  todo.forEach(function (s) { left += s.say.length; });
  console.log(all.length + ' snippets, ' + chars + ' characters; ' + todo.length + ' to record (' + left + ' characters, about as many credits)');
  if (has('--dry') || !todo.length) return;
  var i = 0, running = 0, ok = 0, failed = [], tries = {}, log = path.join(dir, 'speak-failed.txt');
  (function next() {
    while (running < CONCURRENT && i < todo.length) {
      (function (s) {
        running++;
        one(s, dir, function (e) {
          if (e && e.busy && (tries[s.key] = (tries[s.key] || 0) + 1) < 6) todo.push(s);   // nothing was made: again, later
          else if (e) failed.push(s.key + ' ' + JSON.stringify(s.say) + ' ' + e.message.replace(/\s+/g, ' '));
          else if (++ok % 50 === 0) console.log('  ' + ok + ' recorded');
          running--;
          if (e && e.busy && tries[s.key] < 6) setTimeout(next, 3000); else next();
        });
      })(todo[i++]);
    }
    if (!running && i >= todo.length) {
      if (failed.length) fs.writeFileSync(log, failed.join('\n') + '\n');
      console.log(ok + ' recorded' + (failed.length ? ', ' + failed.length + ' failed (not sent again; see ' + log + ')' : ''));
      process.exitCode = failed.length ? 1 : 0;
    }
  })();
}
function build(dir) {
  var B = require('./build.js'), r = JSON.parse(fs.readFileSync(path.join(dir, 'plan.json'), 'utf8'));
  fs.mkdirSync(OUT, { recursive: true });
  var crypto = require('crypto'), go = {}, end = {}, max = 0, n = 0, keep = {}, bytes = 0, mute = [];
  r.list.forEach(function (s) {
    var src = path.join(dir, s.key + '.mp3');
    if (!fs.existsSync(src)) return;
    // trimmed close: the pause between two snippets is the game's to make
    var tmp = path.join(dir, s.key + '.enc.mp3'), m;
    // a take with no speech in it (a word too short for the voice alone) is left out: the game
    // reads a sentence that needs it with its own voice, until it is recorded again
    try { m = B.measure(src); } catch (e) { m = null; }
    if (!m || m.max < -30) { mute.push(s); return; }
    B.encode(src, B.gainOf(m), tmp, B.CLOSE);
    var h = crypto.createHash('sha1').update(fs.readFileSync(tmp)).digest('hex').slice(0, 10);
    bytes += fs.statSync(tmp).size;
    fs.renameSync(tmp, OUT + h + '.mp3');
    (s.end ? end : go)[s.words] = h; keep[h + '.mp3'] = 1; n++;
    max = Math.max(max, s.words.split(' ').length);
  });
  fs.readdirSync(OUT).forEach(function (f) { if (/\.mp3$/.test(f) && !keep[f]) fs.unlinkSync(OUT + f); });
  var sort = function (o) { var x = {}; Object.keys(o).sort().forEach(function (k) { x[k] = o[k]; }); return x; };
  fs.writeFileSync(OUT + 'index.json', JSON.stringify({ voice: CAST[r.stories[0]].voices.narrator.id, stories: r.stories, max: max, go: sort(go), end: sort(end) }) + '\n');
  console.log(n + ' snippets built into ' + path.relative(process.cwd(), OUT) + ', ' + (bytes / 1048576).toFixed(1) + ' MB');
  if (mute.length) console.log('  no speech in ' + mute.length + ' (left out): ' + mute.map(function (s) { return s.key + ' ' + JSON.stringify(s.say); }).join(', '));
}

function main() {
  var what = process.argv[2];
  if (what === 'plan') {
    var r = plan(), c = { name: [0, 0], words: [0, 0] };
    r.list.forEach(function (s) { c[s.kind][0]++; c[s.kind][1] += s.say.length; });
    console.log(r.stories.join(', ') + ': ' + r.heard + ' sentences heard with no recording');
    console.log('names: ' + c.name[0] + ' snippets, ' + c.name[1] + ' characters');
    console.log('words around them: ' + c.words[0] + ' snippets, ' + c.words[1] + ' characters');
    console.log('in all: ' + r.list.length + ' snippets, ' + (c.name[1] + c.words[1]) + ' characters (about as many credits)');
    if (has('--list')) r.list.forEach(function (s) { console.log(s.kind + '\t' + JSON.stringify(s.say) + '\t' + s.from); });
    return;
  }
  if (what === 'speak' && process.argv[3]) return speak(process.argv[3]);
  if (what === 'build' && process.argv[3]) return build(process.argv[3]);
  console.error('usage: node tools/keepers-vo/snips.js plan [--list] | speak <takes-dir> [--dry] [--max N] | build <takes-dir>');
  process.exit(2);
}
if (require.main === module) main();
module.exports = { plan: plan, explore: explore, namesOf: namesOf, cut: cut, stories: stories, one: one };
