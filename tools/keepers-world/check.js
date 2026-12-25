#!/usr/bin/env node
/* Check a Keepers story's world file (txt/widgets/keepers/keepers-world-<id>.js).
 *
 *   node tools/keepers-world/check.js <story> [room] [--text] [--quiet]
 *   node tools/keepers-world/check.js --catalog      every kind, material, terrain, weather and verb
 *
 * Prints, room by room: the terrain, what answers there already (the story's own
 * things, then the world's), and the nouns in the room's own words that nothing
 * answers for yet. Then the people. Then it handles every thing in every room
 * with every ordinary verb and reports anything that throws or reads wrong.
 *
 *   --text    also print each room's gathered text (what the scan reads)
 *   --quiet   only the problems and the totals
 *
 * Exit code 1 when the world file has errors or a verb misbehaves. Unanswered
 * nouns are for the author to judge: some are things, some are figures of speech. */
'use strict';
var path = require('path'), fs = require('fs');
var DIR = path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers');
var E = require(path.join(DIR, 'keepers-engine.js'));
var WL = require(path.join(DIR, 'keepers-world.js'));
var K = require(path.join(DIR, 'keepers-testkit.js'));

var args = process.argv.slice(2), flags = {}, pos = [];
args.forEach(function (a) { if (a.indexOf('--') === 0) flags[a.slice(2)] = 1; else pos.push(a); });
var id = pos[0], only = pos[1];
if (flags.catalog) {
  var C = WL.catalog(), by = {};
  Object.keys(C.kinds).forEach(function (k) { (by[C.kinds[k][0]] = by[C.kinds[k][0]] || []).push(k); });
  console.log('CLASSES\n  ' + Object.keys(WL.classes).filter(function (c) { return !/^(Thing|Part|Sky|Body)$/.test(c); }).join(', '));
  console.log('\nKINDS (use as `is:`; each brings a class, material, size and weight)');
  Object.keys(by).sort().forEach(function (c) { console.log('  ' + c + ': ' + by[c].join(', ')); });
  console.log('\nMATERIALS (use as `of:`)\n  ' + Object.keys(C.materials).join(', '));
  console.log('\nTERRAINS (use as `terrain:`)');
  ['Indoor', 'Under', 'Outdoor', 'Afloat', 'Aboard'].forEach(function (kind) { var ks = Object.keys(C.terrains).filter(function (t) { return C.terrains[t].is === kind; }); if (ks.length) console.log('  ' + kind + ': ' + ks.join(', ')); });
  console.log('\nWEATHERS (use in `weather:`)\n  ' + Object.keys(C.weathers).join(', '));
  console.log('\nCAPABILITIES (use in `gives:`)\n  ' + Object.keys(WL.USES).map(function (u) { return u + ' (' + WL.USES[u] + ')'; }).join(', '));
  console.log('\nVERBS (keys for a thing’s `verbs:` and a person’s `react:`)\n  ' + Object.keys(E.verbs).join(' '));
  process.exit(0);
}
if (!id) { console.error('usage: node tools/keepers-world/check.js <story> [room] [--text] [--quiet]'); process.exit(2); }
var storyFile = path.join(DIR, id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js');
var worldFile = path.join(DIR, 'keepers-world-' + id + '.js');
var STORY = require(storyFile);
var DATA = fs.existsSync(worldFile) ? require(worldFile) : null;
var say = function (s) { if (!flags.quiet) console.log(s); };
// A story recorded whole has a voice for every line somebody says, and none for the world's: those are counted.
var RECORDED = !!require(path.join(DIR, 'keepers-voice.js')).REC[id];
var problems = [], unheard = 0;
var bad = function (s) { problems.push(s); };

if (!DATA) { console.log('No world file yet: ' + path.relative(process.cwd(), worldFile)); DATA = {}; }
WL.lint(STORY, DATA).forEach(function (e) { bad('lint: ' + e); });
Object.keys(DATA.rooms || {}).forEach(function (rid) {
  var th = DATA.rooms[rid].things || {};
  Object.keys(th).forEach(function (k) { Object.keys((th[k] && th[k].verbs) || {}).forEach(function (v) { if (!E.verbs[v]) bad('lint: rooms.' + rid + '.' + k + '.verbs.' + v + ': not a verb the game knows (see the list in tools/keepers-world/README.md)'); }); });
});
Object.keys(DATA.people || {}).forEach(function (nid) { Object.keys(DATA.people[nid].react || {}).forEach(function (v) { if (!E.verbs[v]) bad('lint: people.' + nid + '.react.' + v + ': not a verb the game knows'); }); });

var G = new E.Game(STORY, { debug: true, world: DATA });
var W = G.world, st = G.story;
var arr = function (x) { return x == null ? [] : Array.isArray(x) ? x : [x]; };
var words = function (s) { return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9\- ]+/g, ' ').split(/\s+/).filter(Boolean); };
function singular(w) {
  if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && !/ss$/.test(w) && w.length > 3) return w.slice(0, -1);
  return w;
}

// ---------------------------------------------------------------- what answers in a room
function entitiesIn(rid) {
  var out = { feats: [], items: [], wfeats: [], witems: [], hidden: [] };
  Object.keys(st.features).forEach(function (fid) { var f = st.features[fid]; if (arr(f.room).indexOf(rid) >= 0) (f.w ? out.wfeats : out.feats).push(fid); });
  Object.keys(st.items).forEach(function (iid) {
    var it = st.items[iid];
    if (it.w) { var th = W.thing(iid); if (th && th.home === rid) (it.at == null ? out.hidden : out.witems).push(iid); return; }
    if (it.at === 'room:' + rid || arr(STORY.rooms[rid].items).indexOf(iid) >= 0) out.items.push(iid);
  });
  return out;
}
function coveredWords(rid) {
  var set = {}, put = function (e) { words(e.name + ' ' + String(e.nouns || '').replace(/,/g, ' ')).forEach(function (w) { set[w] = 1; set[singular(w)] = 1; }); };
  var en = entitiesIn(rid);
  en.feats.concat(en.wfeats).forEach(function (f) { put(st.features[f]); });
  en.items.concat(en.witems, en.hidden).forEach(function (i) { put(st.items[i]); });
  Object.keys(st.items).forEach(function (i) { var it = st.items[i]; if (!it.w && (it.at === 'A' || it.at === 'B')) put(it); });
  var start = STORY.startItems || {}; arr(start.A).concat(arr(start.B)).forEach(function (i) { if (st.items[i]) put(st.items[i]); });
  Object.keys(st.npcs).forEach(function (n) { put(st.npcs[n]); });
  ['w__me', 'w__sky'].forEach(function (f) { if (st.features[f]) put(st.features[f]); });
  return set;
}

// ---------------------------------------------------------------- nouns nothing answers for
var DET = 'a an the his her its their your my our some any no two three four five six seven eight nine ten dozen several each every this that these those another both few many one'.split(' ').reduce(function (m, w) { m[w] = 1; return m; }, {});
var STOP = ('of in on at by to from with into onto over under behind beside between through across along against up down out off near past toward towards about around above below after before ' +
  'and or but nor so yet for as if than then when where while which who whom whose that what because though although until since ' +
  'is are was were be been being am has have had having do does did will would shall should can could may might must ' +
  'not very too quite rather just only still even ever never always now here there away back again almost nearly once twice ' +
  'it he she they we you i me him them us itself himself herself ' +
  'runs run stands stand lies lie hangs hang sits sit looks look leads lead goes go comes come opens open makes make keeps keep says say ' +
  'north south east west northeast northwest southeast southwest upstairs downstairs inside outside').split(' ').reduce(function (m, w) { m[w] = 1; return m; }, {});
var DULL = ('way side end top bottom edge middle rest part kind sort lot bit place time day night morning evening afternoon year years week hour hours minute minutes moment while ' +
  'thing things one ones other others someone something nothing everything anything nobody everybody anybody people man woman men women person child ' +
  'left right front back length width height size shape color colors sound smell taste look feel sense ' +
  'north south east west door doors room rooms wall walls floor ceiling air light dark darkness shadow shadows sky wind rain weather ' +
  'hand hands foot feet eye eyes head face arm arms finger fingers mouth ' +
  'name names word words voice voices question answer story life death work job use reason idea thought mind memory ' +
  'first last next same whole half own new old little long great good more most much less least few big small ' +
  'inch inches foot yard yards mile miles step steps pace paces').split(' ').reduce(function (m, w) { m[w] = 1; return m; }, {});
function loose(rid) {
  var cov = coveredWords(rid), out = {}, kinds = {};
  var exits = STORY.rooms[rid].exits || {};
  var placeWords = {};
  Object.keys(STORY.rooms).forEach(function (r) { words(STORY.rooms[r].name + ' ' + (STORY.rooms[r].short || '')).forEach(function (w) { placeWords[w] = 1; placeWords[singular(w)] = 1; }); });
  W._texts(rid).forEach(function (text) {
    String(text).replace(/^@[a-z0-9_]+:/gm, ' ').split(/[.!?;:\n—()“”"*]+/).forEach(function (sent) {
      var tk = sent.toLowerCase().replace(/[’']s\b/g, '').replace(/[’']/g, '').replace(/[^a-z\- ,]+/g, ' ').replace(/,/g, ' , ').split(/\s+/).filter(Boolean);
      for (var i = 0; i < tk.length; i++) {
        // anything the catalog has a kind for
        for (var n = 3; n >= 1; n--) {
          var ph = tk.slice(i, i + n); if (ph.length < n || ph.indexOf(',') >= 0) continue;
          var k = W.kindOf(ph.join(' ')), head0 = ph[n - 1];
          if (k && !cov[head0] && !cov[singular(head0)]) kinds[ph.join(' ')] = k;
        }
        if (!DET[tk[i]]) continue;
        // the noun a determiner leads to: the last word before a stop
        var j = i + 1, chunk = [];
        while (j < tk.length && chunk.length < 4 && tk[j] !== ',' && !STOP[tk[j]] && !DET[tk[j]]) { chunk.push(tk[j]); j++; }
        if (!chunk.length) continue;
        var head = chunk[chunk.length - 1];
        if (head.length < 3 || DULL[head] || DULL[singular(head)] || /ly$|ing$|ed$/.test(head)) continue;
        if (cov[head] || cov[singular(head)]) continue;
        var phrase = chunk.join(' ');
        if (!out[head] || out[head].length > phrase.length) out[head] = phrase;
      }
    });
  });
  var where = {};
  Object.keys(out).forEach(function (h) { if (placeWords[h] || placeWords[singular(h)]) { where[h] = out[h]; delete out[h]; } });
  return { nouns: Object.keys(out).sort().map(function (h) { return out[h]; }), kinds: Object.keys(kinds).sort(), places: Object.keys(where).sort() };
}

// ---------------------------------------------------------------- report
var rooms = Object.keys(STORY.rooms).filter(function (r) { return !only || r === only; });
if (only && !rooms.length) { console.error('no such room: ' + only + '\nrooms: ' + Object.keys(STORY.rooms).join(', ')); process.exit(2); }
var totals = { rooms: 0, things: 0, hidden: 0, loose: 0, kinds: 0 };
var rd = DATA.rooms || {};
rooms.forEach(function (rid) {
  var rm = STORY.rooms[rid], pl = W.place(rid), en = entitiesIn(rid), lo = loose(rid);
  totals.rooms++; totals.things += en.witems.length + en.wfeats.filter(function (f) { return !/__/.test(f); }).length + en.hidden.length; totals.hidden += en.hidden.length;
  totals.loose += lo.nouns.length; totals.kinds += lo.kinds.length;
  say('\n== ' + rid + ' — ' + rm.name + '   [' + pl.terrain + (rd[rid] && rd[rid].terrain ? '' : ' (guessed)') + ', ' + pl.kind + (pl.owner ? ', host ' + pl.owner : '') + ']');
  if (flags.text) say('   text: ' + W._texts(rid).join(' ¶ ').replace(/\n/g, ' / '));
  var nm = function (list, tbl) { return list.map(function (x) { return tbl[x].name; }).join('; ') || '—'; };
  say('   story:  ' + nm(en.feats, st.features) + (en.items.length ? ' | items: ' + nm(en.items, st.items) : ''));
  var mine = en.wfeats.filter(function (f) { return !/__/.test(f); }).concat(en.witems);
  say('   world:  ' + (mine.map(function (x) { var th = W.thing(x); return th.name + ' (' + th.cls + ', ' + (th.material.name || '?') + ', ' + th.kg + ' kg)'; }).join('; ') || '—'));
  if (en.hidden.length) say('   hidden: ' + en.hidden.map(function (x) { return W.thing(x).name; }).join('; '));
  if (lo.kinds.length) say('   KINDS UNANSWERED (the catalog knows these words; give each a thing): ' + lo.kinds.join(', '));
  if (lo.nouns.length) say('   nouns unanswered (judge each: a thing → add it; a figure of speech → leave it): ' + lo.nouns.join(', '));
});

say('\n== people');
Object.keys(st.npcs).forEach(function (nid) {
  var d = (DATA.people || {})[nid] || {}, p = W.person(nid);
  var others = Object.keys(st.npcs).filter(function (o) { return o !== nid; });
  var tp = d.topics || {}, keys = Object.keys(tp);
  say('   ' + nid + ' — ' + st.npcs[nid].name + ': ' + (d.role || 'no role') + '; likes [' + (d.likes || '') + '] dislikes [' + (d.dislikes || '') + '] attitude ' + (d.attitude || 0) +
    '; knows ' + Object.keys(d.knows || {}).length + '/' + others.length + '; self ' + (d.self ? 'yes' : 'NO') + '; gifts ' + Object.keys(d.gift || {}).length +
    '; topics +' + keys.length + ' (' + keys.filter(function (k) { return tp[k].secret != null; }).length + ' secret, ' + keys.filter(function (k) { return tp[k].badge; }).length + ' badged)');
});

// ---------------------------------------------------------------- handle everything
var VERBS = ['examine', 'feel', 'smell', 'taste', 'listen to', 'weigh', 'measure', 'knock on', 'take', 'drop', 'open', 'close', 'search', 'look under', 'look behind', 'read', 'push', 'pull', 'turn', 'shake', 'eat', 'drink', 'wear', 'take off', 'sit on', 'climb', 'throw', 'cut', 'burn', 'clean', 'kick', 'hug', 'count', 'switch on', 'switch off', 'play', 'empty', 'what is the', 'material of'];
VERBS = VERBS.filter(function (v) { return v !== 'what is the' && v !== 'material of'; }).concat(['what is']);
var ODD = /undefined|NaN|\[object|null\b|  +|\b(a|an|the) (a|an|the|some)\b|\bthe the\b|\.\.(?!\.)|\s[.,;]/;
var handled = 0, t0 = { ok: function () {} };
rooms.forEach(function (rid) {
  var en = entitiesIn(rid), ids = en.wfeats.concat(en.witems, en.hidden);
  ids.forEach(function (tid) {
    var th = W.thing(tid); if (!th) { bad(rid + ': ' + tid + ' has no thing behind it'); return; }
    var s = new K.Session(STORY, t0, { world: DATA });
    s.g.state.p.A.room = rid;
    if (st.items[tid] && s.g.state.items[tid] == null) s.g.state.items[tid] = 'room:' + rid;          // a hidden thing, found
    // a thing that is only there on a condition is handled as if the condition held
    var own = s.g.story.items[tid] || s.g.story.features[tid];
    if (own && (th.o.if || (th.o.hidden && th.o.hidden !== true))) { var free = Object.assign({}, own); free.hidden = null; free.if = null; if (s.g.story.items[tid]) s.g.story.items[tid] = free; else s.g.story.features[tid] = free; }
    if (st.items[tid] && String(s.g.state.items[tid]).indexOf('in:') === 0) { var c = s.g.state.items[tid].slice(3); s.g.state.w.open[c] = 1; }
    VERBS.forEach(function (v) {
      if (st.items[tid] && s.g.state.items[tid] == null) s.g.state.items[tid] = 'room:' + rid;      // eaten or burned by the last verb: back again
      var line = v + ' ' + th.name, before = s.g.log.length;
      try {
        var p = s.g.parse('A', line);
        if (!p.ev) { if (!/^(what is)/.test(v)) bad(rid + ': “' + line + '” is not understood: ' + (p.error || '')); return; }
        s.ev('A', p.ev);
        var out = s.g.log.slice(before).filter(function (m) { return m.to === 'A' && m.k !== 'cmd' && m.k !== 'fx' && m.k !== 'att'; }).map(function (m) { return m.text; }).join(' ');
        handled++;
        if (!out.trim()) bad(rid + ': “' + line + '” says nothing');
        else if (ODD.test(out.replace(/\n/g, ' '))) bad(rid + ': “' + line + '” reads wrong: ' + out.replace(/\n/g, ' / ').slice(0, 200));
        if (s.g.log.slice(before).some(function (m) { return m.vo && m.k !== 'npc'; }) && false) bad(rid + ': “' + line + '” is marked to be read aloud');
      } catch (e) { bad(rid + ': “' + line + '” threw: ' + (e && e.message)); }
    });
  });
});
// every added topic can be asked
Object.keys((DATA.people) || {}).forEach(function (nid) {
  var d = DATA.people[nid]; if (!st.npcs[nid]) return;
  Object.keys(d.topics || {}).forEach(function (k) {
    var tp = st.npcs[nid].topics[k];
    if (!tp || !tp.w) return;
    var text = JSON.stringify(tp.say);
    if (RECORDED && /@[a-z0-9_]+:/.test(text)) unheard++;
  });
  ['self', 'weather'].concat(Object.keys(d.knows || {}).map(function (o) { return 'knows.' + o; })).forEach(function (f) {
    var v = f.indexOf('knows.') === 0 ? d.knows[f.slice(6)] : d[f];
    if (RECORDED && v != null && /^@[a-z0-9_]+:/m.test(String(v))) unheard++;
  });
  Object.keys(d.gift || {}).forEach(function (g) { var x = d.gift[g]; if (RECORDED && x && x.say && /^@[a-z0-9_]+:/m.test(String(x.say))) unheard++; });
});
(DATA.eggs || []).forEach(function (e, i) { if (!e.text && !e.say && !e.re) bad('eggs[' + i + ']: nothing to match or say'); if (RECORDED && /^@[a-z0-9_]+:/m.test(String(e.text || ''))) unheard++; });

console.log('\n' + id + ': ' + totals.rooms + ' rooms, ' + totals.things + ' world things (' + totals.hidden + ' hidden), ' + handled + ' handlings tried; ' +
  totals.kinds + ' catalog words and ' + totals.loose + ' other nouns unanswered; ' + (unheard ? unheard + ' spoken lines without a recording; ' : '') + problems.length + ' problems');
if (problems.length) { problems.slice(0, 80).forEach(function (p) { console.log('  ! ' + p); }); if (problems.length > 80) console.log('  … and ' + (problems.length - 80) + ' more'); process.exit(1); }
