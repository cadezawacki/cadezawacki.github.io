/* Every line a Keepers story can say aloud: the list its recordings are made from.
 *
 *   node tools/keepers-vo/lines.js <story>            a summary
 *   node tools/keepers-vo/lines.js <story> --json     the lines, as JSON
 *   require('./lines.js').linesOf('<story>')          → [{ key, who, text, said, from }]
 *                                                       (.scenes, for a story with only its big scenes
 *                                                       recorded: the keys each message is read from)
 *
 * `who` is null for the narrator, or a character's id. `text` is the line as
 * the game holds it, `said` what is spoken of it (no asides, no emphasis
 * marks), and `key` the name its recording goes by (keepers-voice.js: key()).
 *
 * The list is put together these ways, and each line is kept once:
 *   story  the story's own text, cut into narration and speech as the engine
 *          cuts it, and kept where the engine would have it read aloud
 *   play   whatever the story's test playthroughs make the game say (this
 *          catches text a story builds in code: a confession, an ending)
 *   world  what the story's people say in its open world (keepers-world-<id>.js):
 *          answers to its topics, about each other, themselves and the weather,
 *          what they do when given things or thanked, read aloud like any answer
 *          (what someone makes of you, asked, is left to the game's own voices)
 *   deal   what anybody says when things change hands: each person's own few
 *          of the stock phrases (keepers-world.js: PHRASES), and whose a thing
 *          is, for every owner in the story
 *   probe  at every step of those playthroughs: greeting, asking (watched and
 *          not) about every topic, the story's and the world's, about each
 *          other, themselves and the weather, and showing things to whoever
 *          is in the room, and examining everything there is to look at: what you
 *          carry, the room's things and features, and the people in it; and
 *          everything that can be done to a part of you (your own hand)
 * A line with a player's name in it is recorded with "you" and "your partner"
 * where the names go (keepers-voice.js: unname()), which is how the game looks
 * for it; and where the partner is the story's own (a practice partner), with
 * that name too. A story one person plays both people of (SCENES: names) always has the names it
 * gives them, so its lines are recorded with those. A line built around anything else that changes ("{it}") can't
 * be recorded ahead of time: those are counted and left to the game's own voices. */
'use strict';
var path = require('path');
var DIR = path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers') + path.sep;
var KV = require(DIR + 'keepers-voice.js');

function storyFile(id) { return DIR + (id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js'); }
// the tests that play a story through (the first story's are the engine's own)
function testFile(id) { return DIR + (id === 'ambry' ? 'keepers-engine.test.js' : 'keepers-story-' + id + '.test.js'); }
function arr(x) { return x == null ? [] : Array.isArray(x) ? x : [x]; }
// the story's open world, if it has one
function worldOf(id) { var f = DIR + 'keepers-world-' + id + '.js'; return require('fs').existsSync(f) ? require(f) : null; }

function linesOf(id, opts) {
  opts = opts || {};
  var E = require(DIR + 'keepers-engine.js');
  var STORY = require(storyFile(id));
  var npcs = STORY.npcs || {};
  var out = new Map(), named = new Map(), some = KV.SCENES[id] || null, scenes = {};

  var bot = STORY.bot || null, OTHER = { A: 'B', B: 'A' };
  var STAND = { A: 'Aqxa', B: 'Bqxb' };   // stand-in names, to see where a line names a player
  var PAIR = some && some.names && STORY.pair ? { A: STORY.pair.A.name, B: STORY.pair.B.name } : null;   // names that never change

  function put(who, text, from) {
    var said = KV.clean(text);
    if (!said || !/[A-Za-z0-9]/.test(said)) return;
    var key = KV.key(who, text), e = out.get(key);
    if (put.keys) put.keys.push(key);
    if (e && (e.who !== who || e.said !== said)) throw new Error('two lines share the key ' + key + ': ' + JSON.stringify([e.said, said]));
    if (e) { if (e.from.indexOf(from) < 0) e.from.push(from); }
    else out.set(key, { key: key, who: who, text: text, said: said, from: [from] });
  }
  // `to`: who the line is shown to ('A' or 'B'), where the story says; otherwise either may see it
  function add(who, text, from, to) {
    text = String(text == null ? '' : text);
    if (/\{(npc|it|It|item)\}/.test(text)) { var said = KV.clean(text); if (said) named.set((who || '') + '|' + said, { who: who, said: said, from: from }); return; }
    if (!/\{(me|them|A|B|Me|Them)\}/.test(text)) { put(who, text, from); return; }
    (to ? [to] : ['A', 'B']).forEach(function (X) {
      var O = OTHER[X];
      var t = text.replace(/\{(me|them|A|B|Me|Them)\}/g, function (_, k) { k = k.toLowerCase(); return (PAIR || STAND)[k === 'me' ? X : k === 'them' ? O : k.toUpperCase()]; });
      put(who, PAIR ? t : KV.unname(t, STAND[X], STAND[O]), from);
      if (bot && bot.player === O && t.indexOf(STAND[X]) < 0) put(who, t.split(STAND[O]).join(bot.name), from);
    });
  }
  // What is written on a thing, in a hand the story knows, is read in that writer's voice
  // (once you have heard them speak): the words written, as the game reads them.
  function doc(text, d, from) {
    if (!d || !d.hand || !npcs[d.hand]) return;
    var body = KV.docParts(text, d).body;
    if (KV.clean(body)) add(d.hand, body, from + '-doc');
  }
  // Looking closely at a thing with writing on it, the game reads the writing and what follows it
  // (keepers.js: docLines), never the whole: the writing in the narrator's voice where it is in
  // nobody's hand, and what follows in the narrator's
  function examDoc(text, d, from, to) {
    var p = KV.docParts(text, d);
    if (!(d.hand && npcs[d.hand]) && KV.clean(p.body)) add(null, p.body, from, to);
    if (KV.clean(p.after)) add(null, p.after, from, to);
  }
  // `g`: the game a message came out of, whose players have names
  function msg(m, from, g, to) {
    // the marks in a story's words (sounds, and who says a quote) come out as the engine takes them out
    m = E.sayMarks(Object.assign({}, m));
    if (m.k === 'narr' && m.doc) doc(m.text, m.doc, from);
    if (m.k === 'narr' && m.doc && m.vo === 'exam') { examDoc(m.text, m.doc, from, to); return; }
    // a close look in pieces (the thing as it always is, then how it is just now) is read piece by piece
    KV.piecesOf(m, npcs).forEach(function (l) { said(m, l, from, g, to); });
    // a quote in the narration is said in its speaker's voice (above), and the whole in the
    // narrator's, for when people's voices are off (keepers.js: voicePieces)
    if (m.voices) KV.piecesOf(Object.assign({}, m, { voices: null }), npcs).forEach(function (l) { said(m, l, from, g, to); });
    // where only the big scenes are recorded, some people speak for themselves in them and the
    // narrator quotes the others (keepers.js: bigPieces)
    if (some) {
      var was = put.keys; put.keys = [];
      KV.piecesOf(m, npcs, some.who).forEach(function (l) { said(m, l, from, g, to); });
      if (put.keys.length) scenes[put.keys.join(' ')] = put.keys;
      put.keys = was;
    }
  }
  function said(m, l, from, g, to) {
    if (g && (m.to === 'A' || m.to === 'B')) {
      var X = m.to, O = OTHER[X], P = g.state.p, pf = g.state.pf || {};
      var isBot = function (pl) { return !!(bot && bot.player === pl && pf[pl] && pf[pl].bot); };
      if (isBot(X)) return;   // the practice partner's own side of things: nobody hears it
      var u = PAIR ? l.text : KV.unname(l.text, P[X].name, P[O].name);
      if (u !== l.text) {
        put(l.who, u, from);
        if (isBot(O) && KV.unname(l.text, null, P[X].name) === l.text) put(l.who, l.text, from);
        return;
      }
    }
    add(l.who, l.text, from, to);
  }

  // ---- 1. the story's own text
  // a text as the engine's emit() cuts it; `scene`: its narration is read aloud
  // (a place's text as written: everything in it where it was put; see the engine's here())
  function variants(t) {
    if (t == null || typeof t === 'function') return [];
    if (Array.isArray(t)) return [E.unmark(t.join('\n\n'))];
    if (typeof t === 'object') return Object.keys(t).map(function (k) { return t[k]; }).filter(function (x) { return typeof x === 'string'; }).map(E.unmark);
    return [E.unmark(String(t))];
  }
  function emit(text, scene, vo, to) {
    // a text keyed by player ({ A: …, B: … }) says who each wording is for
    if (text && typeof text === 'object' && !Array.isArray(text)) {
      Object.keys(text).forEach(function (k) { if (typeof text[k] === 'string') emit(text[k], scene, vo, k === 'A' || k === 'B' ? k : to); });
      return;
    }
    variants(text).forEach(function (t) {
      var lines = t.split('\n'), buf = [];
      var spoken = lines.some(function (l) { var m = l.match(/^@([a-z0-9_]+):/); return !!m && !!npcs[m[1]]; });
      var narr = function () {
        var s = buf.join('\n').trim(); buf = [];
        if (!s || !(scene || spoken)) return;
        var d = scene && examE ? E.docOf(STORY, examE, s) : null;
        msg(d ? { k: 'narr', vo: 'exam', text: s, doc: d } : { k: 'narr', vo: vo || (scene && examE ? 'exam' : 'scene'), text: s }, 'story', null, to);
      };
      lines.forEach(function (l) {
        var m = l.match(/^@([a-z0-9_]+):\s*(.*)$/);
        if (m && npcs[m[1]]) { narr(); msg({ k: 'npc', npc: m[1], text: m[2] }, 'story', null, to); } else buf.push(l);
      });
      narr();
    });
  }
  var anyLie = false, examE = null;
  // rules whose text is what looking closely at `e` says
  function exam(e, r) { var e0 = examE; examE = e; try { rules(r, true); } finally { examE = e0; } }
  // `to`: who the rules' text is for, where that is known ("isA" in a rule's condition says so too)
  function rules(r, scene, to) {
    if (r == null || typeof r === 'function') return;
    if (typeof r === 'string') { emit(r, scene, null, to); return; }
    arr(r).forEach(function (x) {
      if (typeof x === 'string') { emit(x, scene, null, to); return; }
      if (!x || typeof x !== 'object') return;
      if (bot && x.if === bot.player + '.bot') return;   // only ever shown to the practice partner
      var is = typeof x.if === 'string' && x.if.match(/(?:^|\s)is([AB])(?:\s|$)/), t = is ? is[1] : to;
      emit(x.say, scene, null, t); emit(x.them, true, null, t ? OTHER[t] : null); emit(x.all, true);
      if (x.lie) { if (x.tell) variants(x.tell).forEach(function (t) { msg({ k: 'tell', text: t }, 'story'); }); else anyLie = true; }
      if (x.then) rules(x.then, scene);
    });
  }
  function each(o, fn) { Object.keys(o || {}).forEach(function (k) { fn(o[k], k); }); }

  (STORY.chapters || []).forEach(function (c, n) {
    if (n) msg({ k: 'chapter', text: c.title, sub: c.sub || '', ch: n }, 'story');
    emit(c.intro, true);
  });
  rules(STORY.onStart, true, 'A'); rules(STORY.onJoin, true, 'B');
  (STORY.triggers || []).forEach(function (t) { rules([t], true); });
  each(STORY.rooms, function (r) {
    msg({ k: 'room', text: r.name }, 'story');
    if (Array.isArray(r.desc)) r.desc.forEach(function (d) { emit(typeof d === 'string' ? d : d.say != null ? d.say : d.text, true, 'look'); });
    else emit(r.desc, true, 'look');
    arr(r.extra).forEach(function (d) { if (d) emit(typeof d === 'string' ? d : d.say != null ? d.say : d.text, true, 'look'); });
    rules(r.enter, true); rules(r.first, true);
    ['search', 'listen', 'smell', 'noexit'].forEach(function (k) { rules(r[k], false); });
    each(r.exits, function (x) { if (x && typeof x === 'object') rules(x.fail, false); });
    each(r.verbs, function (v) { rules(v, false); });
  });
  // the writing on things, wherever their text has some
  function writing(e, v) {
    if (typeof v === 'string') doc(v, E.docOf(STORY, e, v), 'story');
    else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { writing(e, v[k]); });
  }
  each(STORY.items, function (it) { writing(it, it); });
  each(STORY.features, function (f) { writing(f, f); });
  // what examining a thing, a feature or a person says is read aloud (vo 'exam')
  var EXAMV = { examine: 1, x: 1 };
  each(STORY.items, function (it) { exam(it, it.desc); rules(it.take, false); rules(it.keep, false); each(it.verbs, function (v, k) { if (EXAMV[k]) exam(it, v); else rules(v, false); }); each(it.combine, function (v) { rules(v, false); }); });
  each(STORY.features, function (f) { exam(f, f.desc); each(f.verbs, function (v, k) { if (EXAMV[k]) exam(f, v); else rules(v, false); }); });
  each(npcs, function (n) { exam(n, n.desc); if (n.verbs && n.verbs.examine) exam(n, n.verbs.examine); });
  each(npcs, function (n, nid) {
    if (!n.greet && !n.topics && !n.shows) return;   // someone who is only spoken of
    if (n.greet) rules(n.greet, true); else if (!(n.talk && n.talk.no)) msg({ k: 'npc', npc: nid, text: 'Hello.' }, 'story');
    each(n.topics, function (tp) { rules(tp.say != null || tp.do || tp.lie ? tp : tp.rules, true); });
    if (n.topics || n.unknown) { if (n.unknown) rules(n.unknown, true); else msg({ k: 'npc', npc: nid, text: 'I’m not sure what to tell you about that.' }, 'story'); }
    each(n.shows, function (v) { rules(v, true); });
    if (n.shows && !n.shows['*']) msg({ k: 'npc', npc: nid, text: n.shrug || 'I’m afraid that doesn’t mean anything to me.' }, 'story');
    each(n.gives, function (v) { rules(v, false); });
    each(n.verbs, function (v) { rules(v, false); });
    rules(n.bye, false);
    if (n.talk) rules(n.talk.no, true);
  });
  each(STORY.puzzles, function (p) { rules(p.solve, true); });
  each(STORY.verbs, function (v) { rules(v, false); });
  each(STORY.scripts, function (s) { rules(s, false); });
  // text a story puts together in code, listed for this: { A: [...], B: [...], any: [...] }, by who it is shown to
  each(STORY.spoken, function (list, k) { arr(list).forEach(function (t) { emit(t, true, null, k === 'A' || k === 'B' ? k : null); }); });
  each(STORY.holds, function (g) { rules([{ all: g.all, say: g.say, them: g.them }], false); rules(g.no, false); if (g.wait) emit(g.wait, false); });
  if (STORY.accuse) rules(STORY.accuse.reveal, false);
  if (STORY.choices) rules(STORY.choices.done, true);
  if (anyLie) msg({ k: 'tell', text: 'Something in their face doesn’t match their words.' }, 'story');

  // ---- 1b. what its people say in the open world, read aloud like any answer (keepers-world.js: out())
  var WL = require(DIR + 'keepers-world.js'), WD = worldOf(id);
  each(WD && WD.people, function (p, pid) {
    var name = npcs[pid] && npcs[pid].name;
    if (!name) return;
    each(p.topics, function (tp) { rules(tp, true); if (tp.deflect != null) rules(tp.deflect, true); });
    each(p.knows, function (v) { rules(v, true); });
    // what they say may hang on how the story stands: 'text', or [ 'text' | { if, say } … ]
    var says = function (x) { return arr(x).map(function (r) { return typeof r === 'string' ? r : r && (r.say != null ? r.say : r.text); }).filter(function (t) { return t != null; }).map(String); };
    says(p.self).forEach(function (t) { emit(t, true); });
    says(p.weather).forEach(function (t) { ['up', 'toward the outside'].forEach(function (d) { emit(WL.then(name + ' glances ' + d + '.', t), true); }); });
    each(p.gift, function (g) { if (g && g.say != null) rules(g.say, true); });
    each(p.react, function (v) { rules(v, true); });
  });
  // what anyone can be asked about (the world file's lore): each person's own answer, or the common one in their voice
  each(WD && WD.lore, function (lo) {
    Object.keys(npcs).forEach(function (pid) {
      var t = (lo.by && lo.by[pid]) || (WD.people && WD.people[pid] && WD.people[pid].lore) || lo.say;
      arr(t).forEach(function (r) { var x = typeof r === 'string' ? r : r && (r.say != null ? r.say : r.text); if (x != null) emit(String(x).replace(/\{who\}/g, pid), true); });
    });
  });
  // ---- 1c. what anybody says when things change hands (keepers-world.js: PHRASES, Person.lines, whoseLine):
  // each person's own few of the stock phrases, and whose a thing is, for every owner in the story
  if (WD) {
    var W0 = new WL.World(STORY, WD, { npcRoom: function () { return null; }, cond: function () { return true; } });
    var owners = {};
    Object.keys(W0._things || {}).forEach(function (k) { var th = W0._things[k]; if (th && th.owner && npcs[th.owner]) owners[th.owner] = 1; });
    // where a person can be: the rooms the story puts them in, and the rooms their own things are in
    var roomsOf = function (pid) {
      var rs = {}, n = npcs[pid] || {};
      arr(n.loc).forEach(function (l) { if (l && l.room) rs[l.room] = 1; });
      if (n.room) rs[n.room] = 1;
      Object.keys(W0._things).forEach(function (k) { var th = W0._things[k]; if (th && th.owner === pid && th.home) rs[th.home] = 1; });
      return rs;
    };
    Object.keys(npcs).forEach(function (pid) {
      var p = W0.person(pid);
      if (!p || p.beast || !arr(npcs[pid].loc).length) return;      // a creature, or somebody never met (Rune)
      Object.keys(WL.PHRASES).forEach(function (cat) { p.lines(cat).forEach(function (t) { put(pid, t, 'deal'); }); });
      // whose a thing is: their kin's, and the things they could be asked about where they are, and know whose
      var rs = roomsOf(pid);
      Object.keys(owners).forEach(function (o) {
        if (o === pid) return;
        var near = p.kin[o] || Object.keys(W0._things).some(function (k) { var th = W0._things[k]; return th && th.owner === o && rs[th.home] && p.knowsOwner({ W: W0 }, th); });
        if (near) put(pid, p.whoseText(o), 'deal');
      });
    });
  }
  if (opts.staticOnly) return finish();

  // ---- 2. what the test playthroughs say
  var games = [], Add = E.Game.prototype.add;
  E.Game.prototype.add = function () { if (games.indexOf(this) < 0) games.push(this); return Add.apply(this, arguments); };
  var exit = process.exit, log = console.log, err = console.error;
  process.exit = function () {}; console.log = function () {}; console.error = function () {};
  try { require(testFile(id)); }
  finally { process.exit = exit; console.log = log; console.error = err; E.Game.prototype.add = Add; }
  games = games.filter(function (g) { return (g.raw || g.story) === STORY; });   // the game plays a copy with the open world added
  games.forEach(function (g) { g.log.forEach(function (m) { msg(m, 'play', g); }); });

  // ---- 3. at every step of them: everything that can be said to whoever is there
  function fork(g) {
    var f = Object.create(E.Game.prototype);
    f.story = g.story; f.raw = g.raw; f.world = g.world; f.it = {}; f.opts = {}; f.events = []; f.ids = {}; f.results = {}; f.log = [];
    f.state = JSON.parse(JSON.stringify(g.state));
    return f;
  }
  var n = 9000000;
  function act(f, body) {
    body.by = 'A'; body.n = ++n; body.t = (f.state.t || 0) + 10;
    var from = f.log.length;
    try { f.add([body]); } catch (e) { /* a probe the story refuses */ }
    f.log.slice(from).forEach(function (m) { msg(m, 'probe', f); });
  }
  // every verb a thing answers in its own way: its class's, all the way up, and its world file's
  function limbVerbs(th) {
    var vs = { touch: 1 };
    for (var pr = Object.getPrototypeOf(th); pr && pr !== Object.prototype; pr = Object.getPrototypeOf(pr)) {
      Object.getOwnPropertyNames(pr).forEach(function (k) { if (/^v_[a-z]+$/.test(k)) vs[k.slice(2)] = 1; });
    }
    Object.keys((th.o && th.o.verbs) || {}).forEach(function (k) { vs[k] = 1; });
    return Object.keys(vs).sort();
  }
  var seen = {};
  function probe(g) {
    var S = g.state, P = S.p.A;
    if (!P || S.ended) return;
    var held = Object.keys(S.items).filter(function (i) { return S.items[i] === 'A'; });
    var sig = P.room + '|' + S.ch + '|' + Object.keys(S.flags).sort().join(',') + '|' + held.join(',') + '|' + Object.keys(S.clues).length + '|' + Object.keys(S.pf.A).length;
    if (seen[sig]) return;
    seen[sig] = 1;
    Object.keys(npcs).forEach(function (nid) {
      if (g.npcRoom(nid) !== P.room) return;
      var who = { t: 'npc', id: nid }, np = npcs[nid], tps = (g.story.npcs[nid] || np).topics || {};
      act(fork(g), { type: 'act', v: 'talk', o: who });
      [false, true].forEach(function (watch) {
        Object.keys(tps).concat(['zzz']).forEach(function (tk) {
          var f = fork(g);
          if (watch) act(f, { type: 'act', v: 'watch', o: who });
          act(f, tk === 'zzz' ? { type: 'act', v: 'ask', o: who, x: 'qqqq' } : { type: 'act', v: 'ask', o: who, topic: tk });
        });
      });
      // in the open world: about each other, themselves, the weather and you
      if (g.world) Object.keys(npcs).filter(function (o) { return o !== nid; }).map(function (o) { return npcs[o].name; }).concat(['yourself', 'weather']).forEach(function (q) {
        act(fork(g), { type: 'act', v: 'ask', o: who, x: String(q).toLowerCase() });
      });
      held.forEach(function (it) { act(fork(g), { type: 'act', v: 'show', o: { t: 'item', id: it }, o2: who }); });
      Object.keys(S.clues).forEach(function (c) { if (np.shows && np.shows[c]) act(fork(g), { type: 'act', v: 'show', o: { t: 'clue', id: c }, o2: who }); });
    });
    act(fork(g), { type: 'act', v: 'look' });
    // everything there is to look at closely
    var vw = g.view('A'), things = [];
    vw.items.concat(vw.roomItems).forEach(function (id) { things.push({ t: 'item', id: id }); });
    vw.features.forEach(function (id) { things.push({ t: 'feat', id: id }); });
    vw.npcs.forEach(function (id) { things.push({ t: 'npc', id: id }); });
    things.forEach(function (o) { act(fork(g), { type: 'act', v: 'examine', o: o }); });
    // a part of you (your own hand: keepers-world.js, Limb), with everything that can be done to it:
    // what it answers is read aloud, and changes as the story goes on
    held.forEach(function (it) {
      var e = STORY.items[it], th = e && e.part && g.world ? g.world.thing(it) : null;
      if (!th) return;
      limbVerbs(th).forEach(function (v) { act(fork(g), { type: 'act', v: v === 'touch' ? 'hold' : v, o: { t: 'item', id: it }, text: v + ' ' + e.name }); });
    });
    if (STORY.accuse) {
      var ac = STORY.accuse;
      arr(ac.suspects).forEach(function (who) { arr(ac.hows).forEach(function (h) { arr(ac.whys).forEach(function (w) { act(fork(g), { type: 'accuse', who: who, how: h.id, why: w.id }); }); }); });
    }
    if (STORY.choices) arr(STORY.choices.options).forEach(function (o) { act(fork(g), { type: 'choose', choice: o.id }); });
  }
  if (!opts.noProbe) games.forEach(function (g) {
    if (g.events.some(function (e) { return e.by !== 'A'; }) && !E.isSolo(STORY)) return;   // two-player runs: their own lines are enough
    var r = new E.Game(STORY, g.opts);
    probe(r);
    g.events.forEach(function (e) { try { r.add([e]); } catch (x) { return; } probe(r); });
  });

  // ---- 4. a close look at everything the open world put in each place, as the story opens
  // (and, for a light, lit as well as not): wherever the playthroughs went or did not. Only what
  // is the same hours later is kept: the time on a clock and the weather through a window change.
  if (WD && !opts.noProbe) {
    var g0 = new E.Game(STORY, {});
    try { g0.add([{ type: 'join', by: 'A', name: 'Aqxa', n: ++n, t: 1 }]); } catch (x) { /* a story that starts otherwise */ }
    var W0 = g0.world, all = W0 ? Object.keys(W0._things) : [];
    var look = function (th, id, rid, o, lit, later) {
      var f = fork(g0), from;
      f.state.p.A.room = rid;
      if (later) f.state.tick = (f.state.tick || 0) + 333;
      if (o.t === 'item' && String(f.state.items[id] || '').indexOf('room:') !== 0) f.state.items[id] = 'room:' + rid;
      if (lit) { f.state.w.lit = f.state.w.lit || {}; f.state.w.lit[id] = 1; }
      from = f.log.length;
      try { f.add([{ type: 'act', v: 'examine', o: o, by: 'A', n: ++n, t: (f.state.t || 0) + 10 }]); } catch (x) { return { f: f, ms: [] }; }
      return { f: f, ms: f.log.slice(from) };
    };
    all.forEach(function (id) {
      var th = W0._things[id], rid = [].concat(th.o.room)[0], o = { t: g0.story.items[id] ? 'item' : 'feat', id: id };
      if (!rid || !g0.story.rooms[rid] || !g0.state.p.A || /^(Sky|Body|Mirror)$/.test(th.constructor.name)) return;
      [false, true].forEach(function (lit) {
        if (lit && typeof th.lit !== 'function') return;
        var now = look(th, id, rid, o, lit, false), later = look(th, id, rid, o, lit, true), same = {};
        later.ms.forEach(function (m) { KV.piecesOf(m, npcs).forEach(function (l) { same[l.text] = 1; }); });
        now.ms.forEach(function (m) {
          if (m.doc) { msg(m, 'world', now.f); return; }
          // (what is on a room's walls is a list of whatever is still there: only the walls themselves)
          KV.piecesOf(m, npcs).forEach(function (l, i) { if (same[l.text] && !(i > 0 && th.constructor.name === 'Part')) said(m, l, 'world', now.f); });
        });
      });
    });
  }
  return finish();

  function finish() {
    // writing in the hand of somebody you never hear is only ever read by the narrator
    var talks = {};
    out.forEach(function (l) { if (l.who && l.from.some(function (f) { return !/-doc$/.test(f); })) talks[l.who] = 1; });
    out.forEach(function (l, k) { if (l.who && !talks[l.who]) out.delete(k); });
    var list = Array.from(out.values());
    list.named = Array.from(named.values());
    list.scenes = Object.keys(scenes).map(function (k) { return scenes[k]; });
    return list;
  }
}

module.exports = { linesOf: linesOf, DIR: DIR, KV: KV, storyFile: storyFile };

if (require.main === module) {
  var id = process.argv[2];
  if (!id) { console.error('usage: node tools/keepers-vo/lines.js <story> [--json]'); process.exit(2); }
  var list = linesOf(id);
  if (process.argv.indexOf('--json') >= 0) { process.stdout.write(JSON.stringify(list, null, 1) + '\n'); }
  else {
    var by = {}, chars = 0;
    list.forEach(function (l) { var k = l.who || '(narrator)'; by[k] = by[k] || { n: 0, c: 0 }; by[k].n++; by[k].c += l.said.length; chars += l.said.length; });
    console.log(id + ': ' + list.length + ' lines, ' + chars + ' characters');
    Object.keys(by).sort(function (a, b) { return by[b].c - by[a].c; }).forEach(function (k) { console.log('  ' + (k + '            ').slice(0, 12) + String(by[k].n).padStart(4) + ' lines ' + String(by[k].c).padStart(7) + ' characters'); });
    var src = {};
    list.forEach(function (l) { var k = l.from.join('+'); src[k] = (src[k] || 0) + 1; });
    console.log('  found by: ' + Object.keys(src).map(function (k) { return k + ' ' + src[k]; }).join(', '));
    if (list.named.length) console.log('  built around something that changes (not recorded): ' + list.named.length);
  }
}
