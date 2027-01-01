/* No plot holes in what people say: whatever a person names (a place, a body, somebody not here,
 * a boat, a feast day), you can ask them about, and they answer it. A story topic, what they know
 * of the other people, or the story's lore (keepers-world.js: loreOf) will do; "I couldn't tell
 * you" will not.
 *
 *   node txt/widgets/keepers/keepers-holes.test.js [story…]   all of them, or the ones named
 *
 * A capitalized word that is not a name (a button Mabel names, the start of a song title) goes in
 * the world file's notNames: 'Call, Chat'. */
'use strict';
var fs = require('fs'), path = require('path');
var L = require(path.join(__dirname, '..', '..', '..', 'tools', 'keepers-vo', 'lines.js'));
var E = require('./keepers-engine.js');
require('./keepers-world.js');

var STORIES = process.argv.slice(2).length ? process.argv.slice(2) : ['practice', 'numbers', 'ambry', 'aurelia', 'beacon', 'deadair', 'linden', 'vigil', 'likeness', 'vanishing', 'nutshell', 'meridian', 'longquiet', 'knell', 'quartet'];
// capitalized, but no name: the words of a sentence, titles, days and months, feast days of the year
var SKIP = new Set(('I Mr Mrs Miss Ms Dr Father Mother Saint St Sir Madam Lord Lady God Christ Jesus Heaven Hell OK Oh Ah Well Yes No Not Now Then There Here This That These Those What Who Why How When Where ' +
  'Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Christmas Easter ' +
  'And But Or So If Do Don’t It’s It You We He She They My Your Our His Her Their A An The One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Mind Good Look Listen Come Go Wait Please Thank Thanks Hello Goodbye Sorry Right Still Just Only Never Always Every Each Some Any All Nobody Somebody Everybody Nothing Something Everything').split(' '));
var DAYS = /^(Mondays|Tuesdays|Wednesdays|Thursdays|Fridays|Saturdays|Sundays)$/;
var failed = 0, checks = 0;

STORIES.forEach(function (id) {
  var STORY = require(L.storyFile(id)), wf = path.join(__dirname, 'keepers-world-' + id + '.js');
  var DATA = fs.existsSync(wf) ? require(wf) : null;
  var not = new Set(String((DATA && DATA.notNames) || '').split(/\s*,\s*/).filter(Boolean));
  // the names each person says
  var said = {};
  L.linesOf(id).forEach(function (l) {
    if (!l.who || !STORY.npcs[l.who]) return;
    var t = l.said.replace(/\s+/g, ' '), re = /(?:^|[^.!?…:“"‘\s])(\s+)((?:[A-Z][a-zA-Z’'-]+)(?:\s+(?:of|the|de|van|von)?\s*[A-Z][a-zA-Z’'-]+)*)/g, m;
    while ((m = re.exec(t))) {
      var nm = m[2].replace(/’s$|'s$/, ''), first = nm.split(/\s+/)[0];
      if (nm.length < 3 || /^I[’']/.test(nm) || nm === nm.toUpperCase() || DAYS.test(nm) || not.has(nm) || SKIP.has(nm) || (SKIP.has(first) && nm.indexOf(' ') < 0)) continue;
      (said[l.who] = said[l.who] || {})[nm] = t.slice(0, 120);
    }
  });
  Object.keys(said).forEach(function (nid) {
    var npc = STORY.npcs[nid], own = new Set(npc.name.split(/\s+/)), call = npc.name.split(/\s+/)[0].toLowerCase();
    var g = new E.Game(STORY, DATA ? { world: DATA } : {}), n = 0;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; try { g.add([b]); } catch (x) { /* refused */ } return g.log.slice(f); };
    go({ type: 'join', name: 'Ann' });
    // a chapter they will talk in, here with you
    var chs = (STORY.chapters || [{}]).length, base = null;
    for (var ch = 0; ch < chs && !base; ch++) {
      g.state.ch = ch; g.state.npcAt = g.state.npcAt || {}; g.state.npcAt[nid] = g.state.p.A.room;
      var p0 = g.parse('A', 'talk to ' + call); if (p0.ev) go(p0.ev);
      if (g.state.p.A.talking === nid) base = JSON.stringify(g.state);
    }
    if (!base) return;
    var ask = function (x) {
      g.state = JSON.parse(base);
      var p = g.parse('A', 'ask ' + call + ' about ' + x);
      if (!p.ev) return 'not understood: ' + p.error;
      return go(p.ev).filter(function (q) { return q.to === 'A' && ['fx', 'att', 'cmd', 'talk'].indexOf(q.k) < 0; }).map(function (q) { return q.text; }).join(' ');
    };
    var none = ask('zqxjv');
    Object.keys(said[nid]).forEach(function (nm) {
      if (nm.split(/\s+/).every(function (w) { return own.has(w); })) return;
      checks++;
      var got = ask(nm.toLowerCase());
      if (got === none || /^not understood/.test(got) || /couldn’t tell you anything you haven’t guessed/.test(got)) {
        failed++;
        console.log('HOLE: ' + id + ' ' + nid + ' says “' + nm + '” — ' + said[nid][nm] + ' → ' + got.slice(0, 90));
      }
    });
  });
});
console.log(failed ? 'keepers-holes: ' + failed + ' of ' + checks + ' names said cannot be asked about' : 'keepers-holes: ok — ' + checks + ' names said, all of them askable');
if (failed) process.exitCode = 1;
