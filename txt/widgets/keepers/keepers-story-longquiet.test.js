/* Tests for "The Long Quiet" (keepers-story-longquiet.js). SPOILERS.
 * Run: node txt/widgets/keepers/keepers-story-longquiet.test.js [-v] [--dump file.json]
 * One player with a scripted partner (Juniper's lamp, lane B, played by keepers-bot.js from
 * S.bot). Lint and shape; wording; every puzzle proved to have exactly one answer; the whole
 * story played with commands that can be tapped, checking after every step that the hint and the
 * Notes agree, asking for every tier, and carrying out what the last tier says in a copy of the
 * game; a second route in another order (the four woken backward, things found early, lies
 * caught, the minutes left in the drawer); every topic, feature and thing looked at in every
 * chapter; all three endings, both ways; replays; the mysteries; the art and the drawn scenes. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var K = require('./keepers-testkit.js'), E = K.E;
var STORY = require('./keepers-story-longquiet.js');
var Bot = require('./keepers-bot.js');
var Art = require('./keepers-art.js');
var Scene = require('./keepers-scene.js');
require('./keepers-art-longquiet.js');
var M = require('./keepers-mini.js'), MP = M._pure;
var GP = require('./keepers-games.js')._pure;
var AUDIO = require('./keepers-audio.js')._defs;
var RECORDED = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'tools', 'keepers-sfx', 'sfx.json'), 'utf8'));

var t = K.tester();
var ok = t.ok;
var A = 'A', B = 'B';
var plain = function (x) { return JSON.parse(JSON.stringify(x)); };

// ------------------------------------------------------------------ 0. lint and shape
var errs = E.lint(STORY);
ok(errs.length === 0, 'lint: ' + errs.join(' | '));
var botConds = STORY.bot.rules.filter(function (r) { return typeof r.if === 'string'; }).map(function (r) { return { id: 'bot:' + r.id, if: r.if }; });
var mystConds = [];
STORY.mysteries.forEach(function (m) { if (m.if) mystConds.push({ id: 'my:' + m.id, if: m.if }); mystConds.push({ id: 'myd:' + m.id, if: m.done }); });
var errs2 = E.lint(Object.assign({}, STORY, { goals: botConds.concat(mystConds) }));
ok(errs2.length === 0, 'partner and mystery conditions lint: ' + errs2.join(' | '));

ok(STORY.id === 'longquiet' && STORY.players === 1 && STORY.title === 'The Long Quiet', 'id, players, title');
ok(STORY.kicker && STORY.kicker.length <= 60 && STORY.blurb && STORY.blurb.length > 80, 'kicker (≤ 60) and blurb');
ok(!/captain|ingrid|\bsol\b|morrow|vesper|\bgone\b|flare/i.test(STORY.blurb + STORY.kicker), 'the blurb doesn’t give it away');
ok(STORY.bot && STORY.bot.player === 'B' && STORY.bot.name === 'Juniper’s lamp', 'the partner is Juniper’s lamp, on lane B');
ok(STORY.selfWatch === true, 'the player can catch a lie alone');

var rooms = Object.keys(STORY.rooms), items = Object.keys(STORY.items), npcs = Object.keys(STORY.npcs), feats = Object.keys(STORY.features);
var puzzles = Object.keys(STORY.puzzles), clues = Object.keys(STORY.clues);
ok(rooms.length === 14, 'fourteen rooms (' + rooms.length + ')');
ok(items.length >= 25 && items.length <= 32, 'items (' + items.length + ')');
ok(npcs.length === 7, 'seven people (' + npcs.length + ')');
ok(clues.length >= 30, 'thirty clues or more (' + clues.length + ')');
ok(clues.filter(function (c) { return STORY.clues[c].kind === 'lie'; }).length === 5, 'five lies to catch');
ok(Object.keys(STORY.areas).length === 4, 'four areas');
ok(STORY.choices.options.length === 3 && STORY.choices.options.every(function (o) { return typeof STORY.epilogues[o.id] === 'string'; }), 'three endings, each with an epilogue');
ok(STORY.keepsake && STORY.keepsake.keeper === 'Keeper of Minutes Nobody Can Account For' && STORY.keepsake.label.length < 110 && /^</.test(STORY.keepsake.svg), 'a keepsake for the shelf');

// chapters: an opening, five chapters and an epilogue, each with music that exists, a time of day, a date and a clock
ok(STORY.chapters.length === 7, 'an opening, five chapters and an epilogue');
(function () {
  var HM = /^([01]\d|2[0-3]):[0-5]\d$/, YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, prev = null;
  STORY.chapters.forEach(function (c, i) {
    ok(c.title && typeof c.sub === 'string', 'chapter ' + i + ' has a title and sub');
    ok(!!AUDIO.THEMES[c.music], 'chapter ' + i + ' music exists: ' + c.music);
    ok(/^(dawn|day|dusk|night)$/.test(c.time), 'chapter ' + i + ' time of day');
    ok(HM.test(c.clock || '') && YMD.test(c.date || ''), 'chapter ' + i + ' has a date and a clock');
    if (prev) ok(c.date + ' ' + c.clock > prev.date + ' ' + prev.clock, 'chapter ' + i + ' begins after chapter ' + (i - 1));
    ok(typeof c.intro === 'string' && c.intro.length > 100, 'chapter ' + i + ' has an intro');
    prev = c;
  });
  for (var i = 0; i <= 5; i++) {
    ok(STORY.goals.some(function (g) { return new RegExp('^ch(=|>=)' + i + '\\b').test(g.if || ''); }), 'chapter ' + i + ' has goals');
    ok(STORY.hints.some(function (h) { return new RegExp('^ch=' + i + '\\b').test(h.if || ''); }), 'chapter ' + i + ' has hints');
  }
  ok(Array.isArray(STORY.calendar) && STORY.calendar.length >= 3, 'a calendar of days that matter');
  STORY.calendar.forEach(function (d, j) { ok(YMD.test(d.date) && !!d.label, 'calendar entry ' + j); });
})();
rooms.forEach(function (id) {
  var r = STORY.rooms[id];
  ok(Array.isArray(r.pos) && r.pos.length === 2 && STORY.areas[r.area], id + ': pos and area');
  ok(!!AUDIO.AMB[r.amb], id + ': ambience exists (' + r.amb + ')');
  ok(!!r.nouns && !!r.listen && !!r.smell && !!r.desc && !!r.noexit, id + ': nouns, listen, smell, desc, noexit');
  ok(Array.isArray(r.desc) && r.desc.length >= 2, id + ': its description changes');
});
(function () {
  var names = {};
  items.forEach(function (id) {
    var it = STORY.items[id], n = String(it.name).toLowerCase();
    ok(!names[n], 'item name is unique: ' + n); names[n] = 1;
    ok(!!it.nouns && !!it.desc && !!it.art, id + ': nouns, desc, art');
    ok(!!it.keep, id + ': kept (it can’t be dropped or lost)');
  });
})();
npcs.forEach(function (id) {
  var n = STORY.npcs[id];
  ok(!!n.about && !!n.about.age && !!n.about.role, id + ': a character card');
  ok(!!n.greet && !!n.topics && Object.keys(n.topics).length >= 8, id + ': greets, and has eight things to say or more (' + Object.keys(n.topics).length + ')');
  ok(!!STORY.clues['person:' + id], id + ': a card on the board');
  ok(typeof n.here === 'string', id + ': “here” is plain text');
});
var kinds = {};
puzzles.forEach(function (p) {
  var pz = STORY.puzzles[p], specs = pz.specs ? pz.specs.map(function (x) { return x.spec; }) : [pz.spec];
  specs.forEach(function (sp) {
    kinds[sp.kind] = 1;
    ok(M.kinds.indexOf(sp.kind) >= 0, p + ': a real widget kind (' + sp.kind + ')');
    ok(!!sp.prompt && sp.prompt.length > 30, p + ': its rules are on the card');
  });
  ok(pz.title && pz.hints && pz.hints.length === 3, p + ': a title and three hint tiers');
  ok(!!pz.solve || !!pz.rules, p + ': something happens');
});
(function () {
  var NEW = ['wave', 'film', 'overlay', 'stars', 'weave', 'alibi', 'gears', 'pour', 'beam', 'deduce', 'lens', 'scales', 'fold'];
  var used = NEW.filter(function (k) { return kinds[k]; });
  ok(puzzles.length >= 10 && used.length >= 7, puzzles.length + ' puzzles; of the new kinds: ' + used.join(', '));
})();
STORY.hints.forEach(function (h) { ok(h.tiers.length === 3, 'hint ' + h.id + ' has three tiers'); });
ok(STORY.hints[STORY.hints.length - 1].if == null, 'a catch-all hint comes last');
['partnerRole', 'chooseNote', 'chooseNeeds', 'sendHint', 'sendZone', 'loading', 'finding', 'inviteKicker', 'inviteBody', 'offline', 'offlineBanner', 'partnerAway', 'noHint', 'stay', 'endButton', 'told', 'endPortrait', 'nameA', 'nameB'].forEach(function (k) {
  ok(typeof STORY.ui[k] === 'string' && STORY.ui[k].length > 0, 'ui.' + k);
});

// ------------------------------------------------------------------ 1. wording: American, clean, original
var SRC = fs.readFileSync(path.join(__dirname, 'keepers-story-longquiet.js'), 'utf8');
var WSRC = fs.readFileSync(path.join(__dirname, 'keepers-world-longquiet.js'), 'utf8');
var ART_SRC = fs.readFileSync(path.join(__dirname, 'keepers-art-longquiet.js'), 'utf8');
(function () {
  ['colour', 'grey', 'centre', 'travelled', 'favour', 'favourite', 'honour', 'neighbour', 'metre', 'metres', 'litre', 'litres', 'theatre', 'realise', 'realised', 'recognise', 'recognised', 'organise', 'programme', 'tyre', 'kerb',
    'torch', 'jewellery', 'whilst', 'towards', 'burnt', 'storey', 'plough', 'aluminium', 'cosy', 'pyjamas', 'parlour', 'harbour', 'rumour',
    'mould', 'smoulder', 'licence', 'defence', 'learnt', 'spelt', 'the lift', 'pavement', 'queue', 'jumper', 'amongst', 'afterwards', 'spoilt', 'dreamt', 'leant', 'leapt',
    'odour', 'labour', 'behaviour', 'armour', 'cheque', 'marvellous', 'travelling', 'woollen', 'practise', 'practised', 'practising', 'moustache', 'grandad', 'mum', 'forwards', 'backwards', 'sceptical', 'fulfil', 'enrol', 'tap water', 'spanner', 'hob'].forEach(function (w) {
    ok(!new RegExp('\\b' + w + '\\b', 'i').test(SRC + WSRC + ART_SRC), 'American spelling and words: no “' + w + '”');
  });
  // no names borrowed from the other stories
  var mine = npcs.map(function (id) { return STORY.npcs[id].name; }).join(' ').toLowerCase().split(/\s+/);
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-story-.*\.js$/.test(f) && !/\.test\.js$/.test(f) && f !== 'keepers-story-longquiet.js'; }).forEach(function (f) {
    var other;
    try { other = require('./' + f); } catch (e) { return; }
    if (!other || !other.npcs) return;
    Object.keys(other.npcs).forEach(function (id) {
      String(other.npcs[id].name || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2 && !/^(the|father|mother|miss|mrs\.?|mr\.?|dr\.?|old|young|sir|captain)$/.test(w); }).forEach(function (w) {
        ok(mine.indexOf(w) < 0, 'no name borrowed from ' + f + ': ' + w);
      });
      ok(npcs.indexOf(id) < 0, 'no person id shared with ' + f + ': ' + id);
    });
  });
  // it also loads as a plain browser script
  var win = {};
  vm.runInNewContext(SRC, { window: win });
  ok(win.__KeepersStories && win.__KeepersStories.longquiet && win.__KeepersStories.longquiet.id === 'longquiet', 'registers window.__KeepersStories.longquiet');
})();

// ------------------------------------------------------------------ 2. every puzzle has exactly one answer
(function () {
  var P = STORY.puzzles, sp, r;
  // the speaker: it starts out of tune, and only one pitch can ever be brought near
  sp = P.tune.spec;
  ok(GP.waveDiff(sp.parts, GP.waveSet(sp, sp.knobs.map(function (k) { return k.from; }))) > sp.near * 2, 'tune: starts well out');
  ok(GP.waveDiff(sp.parts, GP.waveSet(sp, [3, 0.6, 0.3])) <= sp.near, 'tune: pitch 3, strength 0.6, timing 0.3');
  (function () {
    var good = {};
    for (var f = 1; f <= 6; f++) for (var a = 0.1; a <= 0.901; a += 0.05) for (var ph = 0; ph <= 1.001; ph += 0.05) if (GP.waveDiff(sp.parts, GP.waveSet(sp, [f, a, ph])) <= sp.near) good[f] = 1;
    ok(Object.keys(good).join() === '3', 'tune: one pitch only (' + Object.keys(good) + ')');
  })();
  // the balance: 51 can be made one way only out of 23, 23, 23, 8 and 5
  sp = P.air.spec;
  (function () {
    var w = sp.weights, seen = {};
    for (var m = 0; m < 1 << w.length; m++) {
      var pick = w.filter(function (x, i) { return m & 1 << i; }), sum = pick.reduce(function (a, b) { return a + b; }, 0);
      if (sum === sp.load) seen[pick.join()] = 1;
    }
    ok(Object.keys(seen).join('|') === '23,23,5', 'air: two people and the sleepers, one way only (' + Object.keys(seen).join('|') + ')');
  })();
  // the roof: one way to hang the four wheels
  r = GP.gearSolve(P.roof.spec, 5);
  ok(r.length === 1 && Object.keys(r[0]).length === 4, 'roof: one way to hang the wheels, and it takes all four');
  // the wall: four scratched suns, one beside each mark that the captain never gilded
  sp = P.wall.spec;
  ok(sp.kind === 'lens' && sp.need === 4 && sp.finds.length === 4, 'wall: four small suns to find');
  sp.finds.forEach(function (f) { ok(GP.lensFind(sp, f.x, f.y, {}) != null, 'wall: ' + f.id + ' can be found where it is'); });
  // the film: a sleeve in the corner mirror at 03:04, and the first wrong picture at 03:06
  sp = P.film.spec;
  ok(sp.frames.length === 12 && sp.labels.length === 12 && sp.spots.length === 2, 'film: twelve pictures, two finds');
  ok(GP.filmFind(sp, 2, 286, 82, {}) === 0 && GP.filmFind(sp, 3, null, null, {}) === 1, 'film: both can be found where the hint says');
  ok([4, 5, 6, 11].every(function (i) { return GP.filmFind(sp, i, null, null, {}) == null; }), 'film: a later picture isn’t the first wrong one');
  // the thaw bench: six pours, as the hint has them
  r = GP.pourSolve(P.coolant.spec);
  ok(r && r.length === 6 && JSON.stringify(r) === '[[0,1],[1,2],[2,0],[1,2],[0,1],[1,2]]', 'coolant: six pours');
  // the panel: one picture for those numbers
  ok(GP.weaveSolve(P.panel.spec.rows, 3) === 1, 'panel: one picture only');
  // the rota: one way that fits what everybody said, and the bow empty all four nights
  r = GP.alibiSolve(P.rota.spec, 3);
  ok(r.length === 1, 'rota: one way only (' + r.length + ')');
  ok(r[0] && !Object.keys(r[0]).some(function (k) { return r[0][k] === 'bow'; }), 'rota: nobody at the bow, on any of the four nights');
  // the mirrors: one path to the cup
  r = GP.beamSolve(P.relay.spec, 3);
  ok(r.n === 1, 'relay: one way only (' + r.n + ')');
  // the tracing: starts crooked, and lies flat at nought
  sp = P.chart.spec;
  ok(!GP.overlayOff(sp, sp.start).ok && GP.overlayOff(sp, { x: 0, y: 0, r: 0 }).ok, 'chart: starts crooked, and fits one way');
  // the door: one way to draw the lamp, with a star in the middle that no line touches
  r = GP.starsSolve(P.door.spec, 3);
  ok(r.length === 1 && Object.keys(r[0]).length === 11, 'door: one way only, eleven lines');
  ok(!Object.keys(r[0]).some(function (k) { return k.split('-').indexOf('9') >= 0; }), 'door: the small star is left alone');
  // the core: the tune that the schoolroom knows
  sp = P.core.spec || P.core.specs[0].spec;
  ok(sp.answer.join() === 'e,g,a,g,e,d,e,c', 'core: eight notes for eight o’clock');
  ok(/E, G, A, G, E, D, E, C/.test(SRC), 'core: the notes are written down somewhere');
  // the theories: every blank takes one word, no word is offered twice, and there are wrong ones
  ['night', 'silence', 'truth'].forEach(function (p) {
    var spec = P[p].spec, fill = GP.deduceAnswer(spec), blanks = GP.deduceBlanks(spec), ids = {}, texts = {};
    ok(!!P[p].theory, p + ': a theory');
    ok(GP.deduceWrong(spec, fill) === 0, p + ': its own answer is right');
    spec.words.forEach(function (w) { ok(!ids[w.id] && !texts[w.text], p + ': one word, once: ' + w.id); ids[w.id] = texts[w.text] = 1; });
    blanks.forEach(function (b) {
      var bl = spec.blanks[b], fits = spec.words.filter(function (w) { return w.t === bl.t; });
      ok(typeof bl.a === 'string' && fits.length >= 2, p + ': blank ' + b + ' has one right word among ' + fits.length);
    });
    ok(blanks.length >= 5 && spec.words.length >= blanks.length * 1.5, p + ': ' + blanks.length + ' blanks, ' + spec.words.length + ' words');
  });
})();

// ------------------------------------------------------------------ 3. playing it, with the lamp on lane B
var HINT_GOAL = {
  h_tune: 'g_tune', h_air: 'g_air', h_find: 'g_find',
  h_flask: 'g_roof', h_thaw: 'g_roof', h_roof: 'g_roof', h_watch: 'g_osric', h_siren: 'g_osric', h_gdoor: 'g_osric', h_spoons: 'g_supper', h_night: 'g_night',
  h_dark: 'g_camera', h_thread: 'g_thread', h_film: 'g_film', h_chisel: 'g_mark', h_mark: 'g_mark', h_wall: 'g_mark', h_blanket: 'g_cover', h_cover: 'g_cover', h_sleep: 'g_sleep',
  h_foot: 'g_foot', h_row: 'g_row', h_bench: 'g_bench', h_wake: 'g_wake', h_switch: 'g_bexley', h_askpanel: 'g_bexley', h_panel: 'g_panel', h_log: 'g_log', h_stub: 'g_log',
  h_letters: 'g_letters', h_give: 'g_letters', h_up_bexley: 'g_wake', h_up_imogen: 'g_wake', h_up_caspian: 'g_wake', h_up_lettie: 'g_wake', h_rota: 'g_sheet', h_mirror: 'g_relay', h_relay: 'g_relay',
  h_breaks: 'g_caspian', h_chart: 'g_chart', h_cannot: 'g_asks', h_logsays: 'g_asks', h_orders: 'g_asks', h_silence: 'g_silence', h_break: 'g_break',
  h_post: 'g_post', h_door: 'g_door', h_hesaid: 'g_ingrid', h_forty: 'g_ingrid', h_flare: 'g_ingrid', h_why: 'g_ingrid', h_itasked: 'g_ingrid', h_truth: 'g_truth',
  h_gettune: 'g_beads', h_beads: 'g_beads', h_sit: 'g_place', h_choose: 'g_choose'
};
ok(STORY.hints.every(function (h) { return h.id === 'any' || !!HINT_GOAL[h.id]; }), 'every hint belongs to a goal');
var HINTS_SEEN = {}, TIERS_DONE = {}, MYST = {}, BAD = /undefined|NaN|\[object|\bnull\b|  +|\.\.(?!\.)|\s[.,;](?!\.)|\b(run|puzzle|clue|set|give|take):\w/;

function World(label, quiet) {
  this.label = label; this.quiet = !!quiet;
  this.s = new K.Session(STORY, t, { names: { A: 'Robin' } });
  this.f = {}; this.log = []; this.errs = []; this.script = []; this.marks = {}; this.at = 0;
  this.s.ev(B, Bot.join(STORY));
  this.pump(); this.track();
}
World.prototype.pump = function () {
  for (var guard = 0; guard < 60; guard++) {
    var self = this, moves = Bot.next(this.s.g, STORY, this.f, { onError: function (r, e) { self.errs.push(r.id + ': ' + e); } });
    if (!moves.length) return;
    for (var i = 0; i < moves.length; i++) {
      if (!Bot.ok(this.s.g, STORY, moves[i], this.f)) continue;
      var good = this.s.ev(B, moves[i].ev);
      this.log.push(moves[i].id);
      ok(good, this.label + ': the lamp’s move ' + moves[i].id + ' is accepted: ' + this.s.last(B));
    }
  }
  ok(false, this.label + ': the lamp settles down');
};
World.prototype.hint = function () { var g = this.s.g; return STORY.hints.filter(function (x) { return !x.if || g.cond(A, x.if); })[0]; };
World.prototype.open = function () { return this.s.g.view(A).goals.filter(function (g) { return !g.done; }).map(function (g) { return g.id; }); };
// After every step: clean text, a hint that points at an open goal; the first time that a hint comes up, every tier of it is asked for.
World.prototype.track = function () {
  var self = this, g = this.s.g, ms = g.msgsFor(A);
  for (; this.at < ms.length; this.at++) { var m = ms[this.at]; if (m.text && m.k !== 'fx') ok(!BAD.test(m.text), this.label + ': clean text: ' + String(m.text).slice(0, 90)); }
  STORY.mysteries.forEach(function (x) { if (!MYST[x.id] && (!x.if || g.cond(A, x.if))) MYST[x.id] = g.state.ch + 1; });
  if (g.state.ended || this.quiet) return;
  var h = this.hint();
  HINTS_SEEN[h.id] = 1;
  ok(h.id !== 'any' && this.open().indexOf(HINT_GOAL[h.id]) >= 0, this.label + ': hint ' + h.id + ' points at an open goal (open: ' + this.open().join(',') + ')');
  if (!TIERS_DONE[h.id]) {
    TIERS_DONE[h.id] = 1;
    follow(this, h);
    h.tiers.forEach(function (tx, i) {
      self.ev({ type: 'hint' }, true);
      var last = g.msgsFor(A).filter(function (x) { return x.k === 'hint'; }).slice(-1)[0];
      ok(last && last.text === tx && last.tier === i + 1, self.label + ': hint ' + h.id + ' tier ' + (i + 1) + ' is given');
    });
    this.at = g.msgsFor(A).length;
  }
};
// Do what the last tier of a hint says, in a copy of the game: every *command* must be understood, and get somewhere.
function follow(w, h) {
  var g = new E.Game(STORY, { names: { A: 'Robin' }, debug: true }); g.add(plain(w.s.all()));
  var n = w.s.n.A, T = w.s.t + 5, act = function (body) { var e = Object.assign({ by: A, n: ++n, t: T += 10 }, body); g.add([e]); return g.results[A + ':' + e.n]; };
  var before = g.msgsFor(A).filter(function (m) { return m.k === 'puzzle'; }).length;
  var parts = h.tiers[2].split(/\. Or |, or /)[0], cmds = (parts.match(/\*[^*]+\*/g) || []).map(function (c) { return c.slice(1, -1); });
  cmds.forEach(function (c) {
    var p = g.parse(A, c);
    ok(!!p.ev, w.label + ': hint ' + h.id + ', “' + c + '” is understood: ' + (p.error || ''));
    if (p.ev && !(p.ev.type === 'go' && p.ev.to === g.state.p.A.room)) ok(act(p.ev), w.label + ': hint ' + h.id + ', “' + c + '” works: ' + (g.msgsFor(A).slice(-1)[0] || {}).text);
  });
  if (!cmds.length) { ok(/theory:|deciding/.test(goalOf(HINT_GOAL[h.id]).if), w.label + ': hint ' + h.id + ' without a command is for a theory or the choice'); return; }
  var now = STORY.hints.filter(function (x) { return !x.if || g.cond(A, x.if); })[0], opened = g.msgsFor(A).filter(function (m) { return m.k === 'puzzle'; }).length > before;
  ok(now.id !== h.id || opened, w.label + ': doing what hint ' + h.id + ' says gets you on');
}
function goalOf(id) { return STORY.goals.filter(function (g) { return g.id === id; })[0]; }
World.prototype.cmd = function (text, expectFail) { this.script.push(text); var r = this.s.cmd(A, text, expectFail); this.pump(); this.track(); return r; };
World.prototype.cmds = function (list) { var self = this; list.split('\n').forEach(function (c) { c = c.trim(); if (c) { if (/^solve:/.test(c)) self.solve(c.slice(6)); else self.cmd(c); } }); return this; };
World.prototype.ev = function (body, quiet) { this.script.push(body); var r = this.s.ev(A, body); this.pump(); if (!quiet) this.track(); return r; };
World.prototype.solve = function (pid) {
  ok(this.s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === pid; }), this.label + ': ' + pid + ' was opened before it is solved');
  this.script.push('solve:' + pid);
  this.s.solve(A, pid); this.pump(); this.track();
};
World.prototype.saw = function (re, label) { ok(this.s.saw(A, re), this.label + ': ' + (label || 'saw ' + re)); };
World.prototype.is = function (cond, label) { ok(this.s.g.cond(A, cond), this.label + ': ' + (label || cond)); };
World.prototype.mark = function (name) { this.marks[name] = { evs: plain(this.s.all()), f: plain(this.f) }; };
World.prototype.done = function () { ok(this.errs.length === 0, this.label + ': the lamp’s rules all run: ' + this.errs.join(' | ')); };
// go on from a mark, in a fresh copy
function from(w, name, label, quiet) {
  var x = Object.create(World.prototype), evs = w.marks[name].evs;
  x.label = label; x.quiet = quiet !== false; x.s = new K.Session(STORY, t, { names: { A: 'Robin' } }); x.f = {}; x.log = []; x.errs = []; x.script = []; x.marks = {};
  x.s.g.add(plain(evs)); x.s.lanes = { A: plain(evs.filter(function (e) { return e.by === A; })), B: plain(evs.filter(function (e) { return e.by === B; })) };
  x.s.n = { A: x.s.lanes.A.length, B: x.s.lanes.B.length }; x.s.t = evs.reduce(function (m, e) { return Math.max(m, e.t); }, 1000) + 10;
  x.f = plain(w.marks[name].f); Bot.resume(x.f);
  x.at = x.s.g.msgsFor(A).length;
  return x;
}

// ------------------------------------------------------------------ 4. the main route
var w = new World('main');
w.saw(/the lid has opened, on time, with a sigh/, 'the opening');
w.saw(/SPEAKER\. ON THE WALL\. PLEASE\./, 'the lamp says what to do');
(function () { var p = w.s.g.parse(A, 'frobnicate'); ok(!p.ev && !!p.error, 'nonsense gets a friendly reply'); })();
w.cmd('talk to Juniper', true);
w.cmds('examine speaker\nsolve:tune');
w.saw(/There you are\. Good morning\./, 'Juniper’s first words');
w.is('npc:juniper:wake', 'Juniper is here');
w.cmds('ask Juniper about Osric\nexamine air gauge\nexamine two-pan balance');
w.cmd('west', true); w.is('in:wake', 'not out of the door before the sum is done');
w.cmds('solve:air\nwest\nexamine glass\nnorth\neast\nexamine round window');
w.is('ch=1 saw clue:person:osric', 'he’s in the garden');
w.mark('ch1');
w.cmds('go to the wake room\ntake flask\ntake gray blanket\nread white card\ngo to the garden lock');
w.cmd('east', true); w.is('in:lock', 'the garden door stays shut while the roof is open');
w.cmds('use flask on gear case\nsolve:roof\neast\nexamine Osric\ntake page\ntake Osric’s watch\nexamine siren\nexamine garden door\nexamine mast\nuse gray blanket on Osric');
w.is('clue:watch clue:alarm clue:gardendoor covered', 'when, a warning, and a way out');
w.cmds('go to the galley\nplay handover recorder');
w.is('theory:night clue:spoons', 'the first theory is offered');
w.saw(/You could at least say \*when\*/, 'and the prose says so');
w.solve('night');
w.is('ch=2', 'forty-one minutes');
w.mark('ch2');
w.cmds('go to the spine\nexamine notice board\nask Juniper about the Admiral\ngo to the memory core\nexamine cut thread\nread brass plate\ngo to the workshop\nuse film viewer\nsolve:film\ngo to the spine');
w.saw(/They’re bare, and they’re running/, 'the lights go out');
w.cmds('examine spine camera\ngo to the galley\ntake mark chisel\nuse mark chisel on caretakers’ marks\nsolve:wall\ngo to the watch cabin\nexamine bunk');
w.is('ch=2', 'looking at a bunk isn’t lying down in it');
w.cmd('use bunk');
w.is('ch=3', 'somebody has tucked you in');
w.mark('ch3');
w.cmds('examine bare footprint\ngo to the hall of sleepers\nexamine front row\nexamine warmth board\nuse thaw bench\nsolve:coolant\nexamine cradle five\nopen cradle five');
w.is('up_bexley npc:bexley:workshop count:up=1', 'Bexley is up');
w.cmds('go to the workshop\nshow brass loop switch to Bexley\nask Bexley about the vent panel\ngo to the garden lock\nuse vent panel\nsolve:panel');
w.is('clue:madefor clue:keyed', 'forty seconds, by hand');
w.cmds('go to the hall of sleepers\nopen cradle six\ngo to the infirmary\nread medical log\nask Imogen about the medical log\nread missing page');
w.is('page_told clue:stub', 'what was on page 212');
w.cmds('go to the hall of sleepers\nopen cradle seven\nopen cradle eight');
w.is('count:up=4', 'all four are up');
w.saw(/there are nine left/, 'and nine nights of warmth are left');
w.mark('allup');
w.cmds('go to the garden\nask Lettie about Osric\ngo to the watch cabin\nopen letter drawer\ntake bundle of letters\nread Osric’s letter\ngo to the garden\ngive bundle of letters to Lettie');
w.is('let_true', 'nine days, and then every day since');
w.cmds('go to the infirmary\nexamine handover sheet\nsolve:rota');
w.is('has:drkey clue:rota', 'nobody at the bow, and Imogen’s key');
w.cmds('go to the garden');
w.cmd('use sun mirrors', true); ok(!w.s.g.msgsFor(A).some(function (m) { return m.k === 'puzzle' && m.pid === 'relay'; }), 'the mirrors want a mirror first');
w.cmds('go to the watch cabin\ntake shaving mirror\ngo to the garden\nuse sun mirrors\nsolve:relay');
w.is('ch=4 clue:broadcast', 'the place they were going is gone');
w.mark('ch4');
w.cmds('go to the bow window\ntalk to Caspian\nuse star tracing on bow window\nsolve:chart\nask Juniper about the second spoon\nask Juniper about Captain Sol\nask Juniper about orders');
w.is('clue:cannot clue:logsays clue:orders theory:silence', 'three ways of not answering');
w.solve('silence');
w.cmds('go to the hall of sleepers\nuse mark chisel on Captain’s Glass');
w.is('ch=5 one_open clue:empty', 'empty, and warm');
w.mark('ch5');
w.cmds('go to the bow window\nuse wax sun on letter slot\nexamine captain’s door\nsolve:door\nnorth');
w.is('in:captain met_sol', 'Captain Sol');
w.saw(/I’m afraid that I’ve killed your friend/, 'who says so at once');
w.cmds('ask Ingrid about supper\nask Ingrid about the forty seconds\nask Ingrid about Vesper\nask Ingrid about why\nask Ingrid about Juniper');
w.is('theory:truth', 'the last theory is offered');
w.solve('truth');
w.is('gathered has:beads', 'the beads are in your pocket');
w.mark('gathered');
w.cmds('go to the galley'); w.cmd('sit at your place');
w.is('!deciding', 'not with Juniper’s minutes in your pocket');
w.cmds('go to the schoolroom\nplay glockenspiel\ngo to the memory core\nuse forty-one beads on cut thread\nsolve:core');
w.is('remembers clue:lit !has:beads', 'Juniper remembers');
w.saw(/He said, “Good morning\.”/, 'the last thing that Osric said');
w.cmds('go to the galley\nask Bexley about what they’re owed\nask Imogen about what they’re owed\nask Caspian about what they’re owed\nask Lettie about what they’re owed\nask Ingrid about what they’re owed\nask Juniper about what they’re owed\nsit at your place');
w.is('deciding', 'at the head of the table');
w.mark('deciding');
var mainEvents;
w.ev({ type: 'choose', choice: 'dream' });
ok(w.s.g.state.ended && w.s.g.state.ch === 6, 'main: it ends');
w.done();
mainEvents = plain(w.s.all());
STORY.mysteries.forEach(function (m) {
  ok(!!MYST[m.id], 'mystery “' + m.title + '” comes up on the main route');
  ok(w.s.g.cond(A, m.done), 'mystery “' + m.title + '” is answered by the end');
});

// ------------------------------------------------------------------ 5. another way round: out of order, lies caught, the minutes left for later
var x2 = new World('second');
x2.cmds('listen\nsmell\nexamine speaker\nsolve:tune\ntake flask\nuse brass balance\nsolve:air\ngo to the spine\nexamine bicycle\neast\nexamine trays of seedlings\nlook through round window');
x2.cmds('use flask on gear case\nsolve:roof\neast\nexamine Osric\ntake Osric’s watch\nexamine garden door\nexamine siren');
x2.is('clue:watch has:watch');
x2.cmds('go to the galley\nexamine two bowls\nplay handover recorder');
x2.solve('night');
x2.is('ch=2 !covered', 'he hasn’t been covered up yet');
ok(x2.open().indexOf('g_cover') >= 0, 'second: the Notes still say to cover him');
x2.cmds('take mark chisel\nuse mark chisel on caretakers’ marks');
x2.cmd('use bunk', true);
x2.cmds('go to the workshop\nuse film viewer\nsolve:film\ngo to the memory core\nread brass plate\nexamine cut thread\ngo to the watch cabin\nuse bunk');
x2.is('ch=2', 'not to bed yet, with things to see to');
x2.cmds('go to the galley\nexamine caretakers’ marks\nsolve:wall\ngo to the spine\nexamine spine camera');
x2.cmds('go to the wake room\ntake gray blanket\ngo to the garden\nuse gray blanket on Osric\ngo to the watch cabin\nsleep');
x2.is('ch=3 has:blanket', 'the blanket comes back to you in the night');
x2.cmds('open letter drawer\nread Osric’s letter\ntake bundle of letters\ntake shaving mirror');
ok(!x2.s.has(A, 'letters'), 'second: nobody takes somebody else’s letters');
x2.cmds('go to the hall of sleepers\nuse thaw bench');
x2.cmd('open cradle eight', true); x2.is('!up_lettie', 'nobody wakes before the bench is primed');
x2.cmds('solve:coolant\nexamine front row\nopen cradle eight\nopen cradle seven\nopen cradle six\nopen cradle five');
x2.is('count:up=4 frontrow', 'any order will do');
// five lies, each caught by watching first
[['garden', 'Lettie', 'Osric', 'hardly'], ['bow', 'Caspian', 'Vesper', 'steady'], ['infirmary', 'Imogen', 'the medical log', 'complete'], ['workshop', 'Bexley', 'the cameras', 'cameras'], ['workshop', 'Bexley', 'since her watch', 'slept']].forEach(function (l) {
  if (!x2.s.g.cond(A, 'in:' + l[0])) x2.s.go(A, l[0]);
  x2.pump();
  x2.cmd('watch ' + l[1]); x2.cmd('ask ' + l[1] + ' about ' + l[2]);
  ok(x2.s.clue('lie_' + l[3]), 'second: ' + l[1] + ' about ' + l[2] + ': the lie is caught (' + x2.s.last(A).slice(0, 160) + ')');
});
x2.cmds('examine Bexley’s seal\ngo to the watch cabin\ntake bundle of letters\ngo to the garden\ngive bundle of letters to Lettie\ngo to the infirmary\nread medical log\nask Imogen about the missing page\nexamine handover sheet\nsolve:rota\ngo to the workshop\nshow brass loop switch to Bexley\nask Bexley about the vent panel\ngo to the garden');
x2.cmd('use sun mirrors', true); x2.is('!solved:relay');
x2.cmds('go to the garden lock\nexamine vent panel\nsolve:panel\ngo to the garden\nuse shaving mirror on sun mirrors\nsolve:relay');
x2.is('ch=4', 'the star');
x2.cmds('ask Juniper about orders\nask Juniper about Captain Sol\nask Juniper about the second spoon\ngo to the bow window\nask Caspian about Vesper\nlook out of bow window\nsolve:chart\nsolve:silence\ngo to the hall of sleepers');
x2.cmd('open captain’s glass'); x2.is('ch=5', 'the lid can simply be opened, with the chisel in your pocket');
x2.cmds('go to the bow window\npush wax sun through letter slot\nuse captain’s door\nsolve:door\ngo to the captain’s cabin\nexamine wall of names\nask Ingrid about Juniper\nask Ingrid about why\nask Ingrid about Vesper\nask Ingrid about the forty seconds\nask Ingrid about supper\nsolve:truth');
x2.cmds('go to the watch cabin\nuse forty-one beads on letter drawer');
x2.is('kept !has:beads', 'the minutes can be left for later');
x2.cmds('go to the galley\nsit at your place');
x2.is('deciding');
x2.done();
x2.mark('deciding');
// a third: Bexley left till last, with everything else done; and a blanket still in the wake room
var x3 = from(w, 'ch3', 'third', false);
x3.cmds('go to the hall of sleepers\nexamine front row\nuse thaw bench\nsolve:coolant\nopen cradle six\nopen cradle eight\nopen cradle seven\ngo to the infirmary\nread medical log\nask Imogen about the medical log');
x3.cmds('go to the watch cabin\nopen letter drawer\ntake bundle of letters\ngo to the garden\ngive bundle of letters to Lettie');
ok(x3.hint().id === 'h_up_bexley', 'third: the hint is to wake the last of them (' + x3.hint().id + ')');
x3.cmds('go to the hall of sleepers\nopen cradle five');
x3.is('count:up=4');
x3.done();
Object.keys(HINT_GOAL).forEach(function (h) { ok(HINTS_SEEN[h], 'hint ' + h + ' comes up on one of the routes'); });

// ------------------------------------------------------------------ 6. the endings: three, each with Juniper's minutes back and without
['tell', 'turn', 'dream'].forEach(function (c) {
  [['remembers', w], ['kept', x2]].forEach(function (r) {
    var z = from(r[1], 'deciding', c + ' / ' + r[0]), n = z.s.g.msgsFor(A).length;
    ok(z.ev({ type: 'choose', choice: c }), c + ' / ' + r[0] + ': can be chosen');
    ok(z.s.g.state.ended && z.s.g.state.ch === 6, c + ' / ' + r[0] + ': ends');
    var out = z.s.g.msgsFor(A).slice(n).map(function (m) { return m.text; }).join('\n');
    ok(out.indexOf(STORY.epilogues[c].slice(0, 60)) >= 0 && out.length > 2500, c + ' / ' + r[0] + ': its own epilogue (' + out.length + ')');
    ok(out.split(STORY.epilogues[c].slice(0, 60)).length === 2, c + ' / ' + r[0] + ': told once');
    ok(/Keeper of Minutes Nobody Can Account For/.test(out) && /May I keep this\?/.test(out) && /gray (coat|thread)/.test(out), c + ' / ' + r[0] + ': the Keeper calls');
    ok(/opens its letter/.test(out) === (r[0] === 'kept'), c + ' / ' + r[0] + ': what became of the forty-one minutes');
    STORY.mysteries.forEach(function (m) { if (!m.if || z.s.g.cond(A, m.if)) ok(z.s.g.cond(A, m.done), c + ' / ' + r[0] + ': “' + m.title + '” is answered'); });
    ok(Bot.next(z.s.g, STORY, z.f).length === 0, c + ' / ' + r[0] + ': the lamp is quiet once it’s over');
  });
});
// it ends even if the lamp never moves again
(function () {
  var g = new E.Game(STORY, { names: { A: 'Robin' } }), evs = w.marks.deciding.evs, n = evs.filter(function (e) { return e.by === A; }).length;
  g.add(plain(evs)); g.add([{ by: A, n: n + 1, t: 9e6, type: 'choose', choice: 'turn' }]);
  ok(g.state.ended, 'the choice is the caretaker’s alone');
})();

// ------------------------------------------------------------------ 7. everything, looked at and asked about, in every chapter
var TOLD = {}, OUT = process.argv.indexOf('--told'), tell = [];
(function () {
  var MARKS = [['ch1', w], ['ch2', w], ['ch3', w], ['allup', w], ['ch4', w], ['ch5', w], ['gathered', w], ['deciding', x2]];
  MARKS.forEach(function (mk) {
    var z = from(mk[1], mk[0], 'sweep ' + mk[0]), g = z.s.g, st = g.state, ch = st.ch, seen = 0;
    var run = function (text, body) {
      var n = g.msgsFor(A).length, p = body ? { ev: body } : g.parse(A, text);
      ok(!!p.ev || !!p.error || !!p.options, z.label + ': “' + text + '” gets an answer');
      if (!p.ev) { ok(!/^(examine|ask|read) /.test(text), z.label + ' (' + st.p.A.room + '): “' + text + '” is understood: ' + (p.error || JSON.stringify(p.options || p).slice(0, 80))); return ''; }
      z.s.ev(A, p.ev);
      var out = g.msgsFor(A).slice(n).filter(function (m) { return m.k !== 'fx' && m.k !== 'cmd'; }), txt = out.map(function (m) { return (m.npc ? m.npc.toUpperCase() + ': ' : '') + (m.text || (m.k === 'puzzle' ? '[' + m.pid + ']' : '')); }).join('\n');
      ok(!BAD.test(txt.replace(/\[\w+\]/g, '')), z.label + ': “' + text + '” reads clean: ' + (BAD.exec(txt) || [''])[0] + ' in ' + txt.slice(0, 120));
      ok(txt.length > 0, z.label + ' (' + st.p.A.room + '): “' + text + '” says something');
      seen++;
      if (!TOLD[txt]) { TOLD[txt] = 1; tell.push('[' + mk[0] + ' ' + st.p.A.room + '] > ' + text + '\n' + txt + '\n'); }
      return txt;
    };
    rooms.forEach(function (r) {
      if (st.ch !== ch || st.ended) return;
      if (st.p.A.room !== r) { var map = g.parse(A, 'go to ' + STORY.rooms[r].name); if (!map.ev) return; if (!z.s.ev(A, map.ev) || st.p.A.room !== r) return; z.pump(); }
      ['look', 'listen', 'smell', 'search'].forEach(function (v) { run(v); });
      var things = g.things(A).filter(function (x) { return !x.w; });
      things.forEach(function (x) {
        if (st.ch !== ch || st.p.A.room !== r) return;
        run('examine ' + x.label);
        if (x.t === 'item') { run('read ' + x.label); run('use ' + x.label); if (st.items[x.id] !== A && !/^w_/.test(x.id)) run('take ' + x.label); }
        if (x.t === 'feat') {
          var f = STORY.features[x.id];
          ['touch', 'search', 'listen to', 'smell'].forEach(function (v) { run(v + ' ' + x.label); });
          if (f && f.chipCmd && !/^(open cradle|use bunk|sit at|play|use mark)/.test(f.chipCmd) && !(x.id === 'glass')) run(f.chipCmd);
        }
      });
      g.view(A).npcs.slice().forEach(function (id) {
        if (st.ch !== ch || st.p.A.room !== r) return;
        var n = STORY.npcs[id], unk = [].concat(n.unknown).map(function (u) { return String(u.say || u).replace(/^@\w+: /, '').slice(0, 40); });
        if (id === 'juniper' && r !== rooms[mk[0].length % 5] && r !== 'galley') return;   // it's in every room, and says the same in each
        run('examine ' + n.name); run('talk to ' + n.name);
        (g.view(A).topics || []).forEach(function (tp) {
          if (st.ch !== ch || tp.hidden) return;
          var said = run('ask ' + n.name.replace(/^(Captain|Dr\.) /, '') + ' about ' + tp.label);
          unk.forEach(function (u) { ok(said.indexOf(u) < 0, z.label + ': ' + id + ' knows about “' + tp.label + '”'); });
        });
        things.concat(g.things(A).filter(function (x) { return x.t === 'item' && !x.w; })).forEach(function (x) { if (x.t === 'item' && st.items[x.id] === A && st.ch === ch && st.p.A.room === r) run('show ' + x.label + ' to ' + n.name); });
      });
    });
    ok(seen > 60, z.label + ': ' + seen + ' things tried');
  });
})();
if (OUT >= 0) fs.writeFileSync(process.argv[OUT + 1], tell.join('\n'));

// ------------------------------------------------------------------ 8. writing to the lamp, playful words, sounds, replays
(function () {
  // What you type to the lamp is answered in Juniper’s own words, once, and counts as having asked.
  var z = from(w, 'ch2', 'the lamp', true), g = z.s.g;
  var chat = function (text) {
    var n = g.msgsFor(A).length;
    z.ev({ type: 'chat', text: text }, true);
    var got = g.msgsFor(A).slice(n).filter(function (m) { return m.k === 'chat' && m.by === B; }).map(function (m) { return m.text; });
    ok(got.length === 1, 'the lamp answers “' + text + '” once: ' + JSON.stringify(got));
    ok(!/[@*]|undefined|^\s*$/.test(got[0] || ''), 'the lamp’s answer is clean: ' + got[0]);
    return got[0] || '';
  };
  ok(/The log says Captain Sol is asleep/.test(chat('where is the captain?')), 'asked in writing about the captain');
  z.is('asked:juniper:captain clue:logsays', 'and it counts as having asked, with its clue');
  ok(/orders? me|gives me an order|been ordered/.test(chat('has anybody given you orders?')), 'asked in writing about orders');
  z.is('clue:orders', 'the orders are in the Notes');
  ok(/I count one/.test(chat('who is awake right now')), 'asked in writing who is awake');
  ok(/He read everything to me|He was my friend/.test(chat('tell me about osric')), 'asked in writing about Osric');
  ok(/Would you ask me out loud/.test(chat('xyzzy plugh')), 'nonsense is owned up to');
  ok(/Would you ask me out loud/.test(chat('zzz')), 'every time');
  z.done();

  // words tried for fun
  z = from(w, 'ch1', 'playful', true); g = z.s.g;
  ['whistle', 'knock', 'sleep', 'sing', 'dance', 'jump', 'wait', 'call osric', 'talk to osric', 'pray', 'sit', 'help', 'inventory', 'open garden door', 'look at osric', 'shout', 'cry', 'laugh', 'smell', 'listen'].forEach(function (c) {
    var p = g.parse(A, c), n = g.msgsFor(A).length;
    ok(!!p.ev || !!p.ui || !!p.error || !!p.options, '“' + c + '” gets an answer');
    if (!p.ev) return;
    z.s.ev(A, p.ev);
    var txt = g.msgsFor(A).slice(n).filter(function (m) { return m.k !== 'fx' && m.k !== 'cmd'; }).map(function (m) { return m.text || ''; }).join(' ');
    ok(txt && !BAD.test(txt), '“' + c + '” reads clean: ' + txt.slice(0, 100));
  });

  // every sound is one that the page can play
  var used = {};
  (SRC.match(/sfx:[a-z0-9]+|\{fx:[a-z0-9]+\}/g) || []).forEach(function (x) { used[x.replace(/^sfx:|^\{fx:|\}$/g, '')] = 1; });
  Object.keys(used).forEach(function (n) { ok(!!AUDIO.SFX[n] || !!RECORDED[n], 'the sound “' + n + '” exists'); });
  ok(Object.keys(used).length >= 15, 'sounds: ' + Object.keys(used).join(' '));

  // the same events in any order make the same game
  [w, x2].forEach(function (r) {
    var evs = plain(r.s.all()), want = JSON.stringify(r.s.g.state), text = r.s.g.msgsFor(A).map(function (m) { return m.text; }).join('\n');
    var again = function (label, feed) {
      var h = new E.Game(STORY, { names: { A: 'Robin' } }); feed(h);
      ok(JSON.stringify(h.state) === want, r.label + ': ' + label + ' gives the same state');
      ok(h.msgsFor(A).map(function (m) { return m.text; }).join('\n') === text, r.label + ': ' + label + ' gives the same words');
    };
    again('replaying in reverse', function (h) { h.add(plain(evs).reverse()); });
    again('your lane, then the lamp’s', function (h) { h.add(plain(evs.filter(function (e) { return e.by === A; }))); h.add(plain(evs.filter(function (e) { return e.by === B; }))); });
    again('sevens, last seven first', function (h) { for (var i = evs.length; i > 0; i -= 7) h.add(plain(evs.slice(Math.max(0, i - 7), i))); });
  });
  var at = process.argv.indexOf('--dump');
  if (at >= 0) K.dump(w.s, process.argv[at + 1]);
})();

// ------------------------------------------------------------------ 9. the brain teasers: complete, one answer each, and somebody or something you come across poses them
(function () {
  var R = STORY.riddles, ids = {}, by = {}, met = {};
  ok(R.length >= 6 && R.length <= 9, 'six to nine brain teasers (' + R.length + ')');
  R.forEach(function (r) {
    var sp = r.spec;
    ok(/^[a-z]+$/.test(r.id) && !ids[r.id], r.id + ': an id of its own'); ids[r.id] = 1;
    ok(!!r.title && r.worth >= 20 && r.worth <= 60 && !!r.ask && !!r.done && !!r.why && r.hints.length === 3 && !!sp.prompt, r.id + ': complete');
    ok(!BAD.test([r.title, r.ask, r.done, r.why, sp.prompt, sp.ask || ''].concat(r.hints, Object.keys(sp.near || {}).map(function (k) { return sp.near[k]; })).join('\n')), r.id + ': reads clean');
    ok(!/^@/m.test(r.ask + '\n' + r.done + '\n' + r.why), r.id + ': plain text');
    ok(!!r.by !== !!r.on && (!r.by || !!STORY.npcs[r.by]) && (!r.on || !!STORY.features[r.on]), r.id + ': somebody or something poses it');
    if (r.by) by[r.by] = (by[r.by] || 0) + 1;
    ok(M.kinds.indexOf(sp.kind) >= 0, r.id + ': a real kind (' + sp.kind + ')');
    ok(!/clue:|give:|set:/.test(JSON.stringify([r.ask, r.done])), r.id + ': no part of the plot');
  });
  Object.keys(by).forEach(function (n) { ok(by[n] <= 2, n + ' poses two at most'); });
  var bad = E.lint(Object.assign({}, STORY, { goals: R.filter(function (r) { return r.if; }).map(function (r) { return { id: 'rid:' + r.id, if: r.if }; }) }));
  ok(bad.length === 0, 'their conditions lint: ' + bad.join(' | '));
  // come across on the way
  var g = new E.Game(STORY, { names: { A: 'Robin' } });
  plain(w.s.all()).forEach(function (e) {
    g.add([e]);
    R.forEach(function (r) {
      if (met[r.id] || (r.if && !g.cond(A, r.if))) return;
      var f = r.on && STORY.features[r.on];
      if (r.by ? g.cond(A, 'here:' + r.by) && (g.state.flags['met:' + r.by] || r.by === 'juniper') : g.state.p.A.room === f.room && (!f.if || g.cond(A, f.if))) met[r.id] = 1;
    });
  });
  R.forEach(function (r) { ok(!!met[r.id], r.id + ': you come across it on the way'); });

  // each of them worked out again, from nothing
  var S1 = {}; R.forEach(function (r) { S1[r.id] = r.spec; });
  ok(S1.name.answer === 'silence' && S1.name.answer.length === 7 && /seven letters, it begins with S/.test(R[0].hints[2]), 'name: silence, and the hint counts its letters');
  ok(6 / (4 - 1) * (8 - 1) === S1.strikes.answer, 'strikes: seven gaps of two seconds');
  var on = 0; for (var fan = 1; fan <= 30; fan++) { var state = false; for (var p = 1; p <= 30; p++) if (fan % p === 0) state = !state; if (state) on++; if (fan === 30) ok(!state, 'thirty: Fan Thirty is off'); }
  ok(on === S1.thirty.answer, 'thirty: ' + on + ' fans are running');
  // rods: every pair taken away in turn
  var sl = S1.rods.slots, seg = function (x1, y1, x2, y2) { for (var i = 0; i < sl.length; i++) if (sl[i].join() === [x1, y1, x2, y2].join()) return i; return -1; };
  var X = [90, 170, 250], Y = [18, 98, 178], squares = [];
  for (var size = 1; size <= 2; size++) for (var c = 0; c + size <= 2; c++) for (var q = 0; q + size <= 2; q++) {
    var sq = []; for (var k = 0; k < size; k++) sq.push(seg(X[c + k], Y[q], X[c + k + 1], Y[q]), seg(X[c + k], Y[q + size], X[c + k + 1], Y[q + size]), seg(X[c], Y[q + k], X[c], Y[q + k + 1]), seg(X[c + size], Y[q + k], X[c + size], Y[q + k + 1])); squares.push(sq);
  }
  ok(squares.length === 5 && squares.every(function (s2) { return s2.indexOf(-1) < 0; }), 'rods: five squares to begin with');
  var ways = [];
  for (var i1 = 0; i1 < 12; i1++) for (var i2 = i1 + 1; i2 < 12; i2++) {
    var left = S1.rods.on.filter(function (z) { return z !== i1 && z !== i2; }), whole = squares.filter(function (s2) { return s2.every(function (z) { return left.indexOf(z) >= 0; }); }), used = {};
    whole.forEach(function (s2) { s2.forEach(function (z) { used[z] = 1; }); });
    if (whole.length === 2 && left.every(function (z) { return used[z]; })) ways.push(left.join());
  }
  ok(ways.length === 4 && JSON.stringify(ways.slice().sort()) === JSON.stringify(S1.rods.goals.map(function (x) { return x.join(); }).sort()), 'rods: one way, in any of four corners');
  ok(S1.rods.goals.every(function (x) { return GP.matchesDone(S1.rods, x); }) && GP.matchesOff(S1.rods).every(function (x) { return x === 2; }), 'rods: two to take');
  // ampoules: 1 against 2, then 1 against 3, against a balance that never helps
  var all = GP.weighAll(S1.ampoules), one = function (cs) { var o = {}; cs.forEach(function (z) { o[z[0]] = 1; }); return Object.keys(o).length; };
  ok(all.length === 8 && S1.ampoules.tries === 2, 'ampoules: eight ways for it to be');
  var tip = function (cs, a, b) { return [-1, 0, 1].map(function (d) { return cs.filter(function (z) { var v = z[0] === a ? z[1] : z[0] === b ? -z[1] : 0; return (v > 0 ? -1 : v < 0 ? 1 : 0) === d; }); }).filter(function (z) { return z.length; }); };
  ok(tip(all, 0, 1).every(function (cs) { return tip(cs, 0, 2).every(function (z) { return one(z) === 1; }); }), 'ampoules: 1 against 2, and then 1 against 3, always tells');
  // the cat: only two places to begin
  var deg = {}; S1.admiral.lines.forEach(function (l) { l.forEach(function (z) { deg[z] = (deg[z] || 0) + 1; }); });
  var odd = Object.keys(deg).filter(function (z) { return deg[z] % 2; });
  ok(odd.join() === '0,1' && deg[0] === 1, 'admiral: the tip of the tail, and where it joins on');
  ok((GP.traceSolve(S1.admiral) || []).length === S1.admiral.lines.length + 1, 'admiral: it can be done');
  ok(GP.divSolve(S1.beds, 3).length === 1, 'beds: one way to cut it');
  // the duck: exactly one sign is true
  var truth = { north: function (h2) { return h2 === 'north'; }, east: function (h2) { return h2 !== 'east'; }, south: function (h2) { return h2 !== 'north'; }, west: function (h2) { return h2 === 'west' || h2 === 'south'; } };
  var fits = Object.keys(truth).filter(function (h2) { return Object.keys(truth).filter(function (z) { return truth[z](h2); }).length === 1; });
  ok(fits.join() === S1.duck.answer, 'duck: only the east path fits (' + fits + ')');
  ok(/HOME IS THIS WAY/.test(S1.duck.svg) && /HOME IS NOT THIS WAY/.test(S1.duck.svg) && /HOME IS NOT NORTH/.test(S1.duck.svg) && /HOME IS WEST OR SOUTH/.test(S1.duck.svg), 'duck: the signs say so');
  // the folded square: opened out from what was cut, and set against the four pictures
  var cut = [[-3, -3, 'd'], [-3, 11, 0], [16.5, 16.5, 0]], opened = {};   // (right of the fold, above the fold) in the pictures’ own units; the corner cut, the bite, the hole
  cut.forEach(function (z) { [1, -1].forEach(function (a) { [1, -1].forEach(function (b) { var x = z[0] < 0 ? 0 : z[0], y = z[1] < 0 ? 0 : z[1]; opened[(32 + a * x) + ',' + (24 - b * y) + (z[2] === 'd' ? 'd' : '')] = 1; }); }); });
  var read = function (svg) {
    var o = {}; (svg.match(/<circle [^>]*>/g) || []).forEach(function (z) { o[+/cx="([^"]+)"/.exec(z)[1] + ',' + +/cy="([^"]+)"/.exec(z)[1]] = 1; });
    (svg.match(/d="M[\d.]+ [\d.]+l6\.5/g) || []).forEach(function (z) { var m2 = /M([\d.]+) ([\d.]+)/.exec(z); o[+m2[1] + ',' + (+m2[2] + 6.5) + 'd'] = 1; }); (svg.match(/h-?7l/g) || []).forEach(function (_, i) { o['corner' + i] = 1; });
    return Object.keys(o).sort().join(' ');
  };
  var match = S1.folds.options.filter(function (o) { return read(o.svg) === Object.keys(opened).sort().join(' '); }).map(function (o) { return o.id; });
  ok(match.join() === S1.folds.answer, 'folds: opened out, it is picture ' + S1.folds.answer + ' (' + match + ')');
  R.forEach(function (r) { var sp = r.spec; if (sp.kind === 'answer') { ok(GP.answerRight(sp, [].concat(sp.answer)[0]), r.id + ': its answer is right'); Object.keys(sp.near || {}).forEach(function (n) { ok(!GP.answerRight(sp, n), r.id + ': ' + n + ' is wrong'); }); } });
})();

// ------------------------------------------------------------------ 10. the art, and the rooms as they are drawn
(function () {
  var SET = 'longquiet', broken = /NaN|undefined|\[object/;
  var hexes = function (svg) { var h = {}; (svg.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach(function (x) { h[x.toLowerCase()] = 1; }); return Object.keys(h); };
  ok(Art.sets().indexOf(SET) >= 0, 'the art set is registered');
  npcs.forEach(function (id) {
    var key = STORY.npcs[id].art || id, seen = {};
    ok(Art.hasPortrait(key, SET), 'a portrait of ' + id);
    ['neutral', 'worried', 'sad', 'smile'].forEach(function (m) {
      var svg = Art.portrait(key, { set: SET, mood: m });
      ok(svg.indexOf('kp-art-fallback') < 0 && !broken.test(svg), id + '/' + m + ' renders');
      ok(/stroke-width="1.6"/.test(svg.slice(0, 400)) && hexes(svg).length <= 1, id + ': portrait stroke 1.6, one accent');
      seen[svg] = 1;
    });
    ok(Object.keys(seen).length === 4, id + ': four moods that differ');
  });
  ok(Art.setKeys(SET).portraits.length === npcs.length + 1 && Art.setKeys(SET).portraits.indexOf(STORY.bot.face) >= 0, 'one portrait for each of them and one for the lamp, and no strangers');
  var want = {}; items.forEach(function (i) { ok(!!STORY.items[i].art, i + ' has a picture'); want[STORY.items[i].art] = 1; }); clues.forEach(function (c) { if (STORY.clues[c].icon) want[STORY.clues[c].icon] = 1; });
  if (STORY.ui && STORY.ui.endPortrait) ok(!!STORY.npcs[STORY.ui.endPortrait], 'the face at the end is one of theirs');
  Object.keys(want).filter(function (k) { return /^lq_/.test(k); }).forEach(function (k) {
    ok(Art.hasItem(k, SET), 'the picture ' + k + ' is drawn'); var svg = Art.item(k, { set: SET });
    ok(hexes(svg).length <= 1 && /stroke-width="1.5"/.test(svg.slice(0, 400)) && !broken.test(svg) && svg.indexOf('kp-art-fallback') < 0, k + ' follows the conventions');
  });
  items.forEach(function (i) { var k = STORY.items[i].art; ok(Art.hasItem(k, SET) || Art.hasItem(k), 'a picture of ' + i + ' (' + k + ')'); });
  var idle = Art.setKeys(SET).items.filter(function (k) { return !want[k]; }); ok(idle.length === 0, 'every picture is used: ' + idle.join(' '));
  fs.readdirSync(__dirname).filter(function (f) { return /^keepers-art-.*\.js$/.test(f) && !/\.test\.js$/.test(f); }).forEach(function (f) { try { require('./' + f); } catch (e) { /* another story’s art, half written */ } });
  ['portraits', 'items'].forEach(function (kind) {
    Art.setKeys(SET)[kind].forEach(function (k) {
      ok(Art[kind].indexOf(k) < 0, kind + ': ' + k + ' doesn’t shadow the shared art');
      Art.sets().filter(function (x) { return x !== SET; }).forEach(function (set) { ok(((Art.setKeys(set) || {})[kind] || []).indexOf(k) < 0, kind + ': ' + k + ' is its own (also in ' + set + ')'); });
    });
  });

  // a scene for every room, everything in its room somewhere in the picture, a door for every way out, a place for everybody
  var WORLD = (globalThis.__KeepersWorlds || {})[SET] || { rooms: {} };
  ok(Object.keys(Scene.all(SET)).length === rooms.length + 1 && !!Scene.get(SET, 'cover'), 'a scene for every room, and a cover');
  ok(!(Scene.get(SET, 'cover').put || []).some(function (p) { return p[5] && p[5].id; }), 'nothing to tap on the cover');
  npcs.forEach(function (n) { ok(!!Scene.person(SET, n) && !broken.test(Scene.figure(Scene.person(SET, n))), n + ' can stand in a room'); });
  ok(Object.keys(npcs.reduce(function (o, n) { o[Scene.figure(Scene.person(SET, n))] = 1; return o; }, {})).length === npcs.length, 'and nobody looks like anybody else');
  var walls = {};
  rooms.forEach(function (r) {
    var sc = Scene.get(SET, r), drawn = {}; ok(!!sc, 'a scene of ' + r); if (!sc) return;
    ok(sc.put.length >= 7, r + ' is furnished (' + sc.put.length + ' pieces)');
    sc.put.forEach(function (p) { ok(!!Scene.PIECES[p[0]], r + ': a piece the kit has (' + p[0] + ')'); if (p[5] && p[5].id) drawn[p[5].id] = 1; });
    Object.keys(sc.at || {}).forEach(function (id) { ok(!!STORY.items[id], r + ': ' + id + ' is a thing'); drawn[id] = 1; });
    feats.forEach(function (f) { if (STORY.features[f].room === r) ok(!!drawn[f], r + ': ' + f + ' is in the picture'); });
    items.forEach(function (i) { if (STORY.items[i].in === r || STORY.items[i].room === r) ok(!!drawn[i], r + ': ' + i + ' is in the picture'); });
    Object.keys(drawn).forEach(function (id) { ok((STORY.features[id] && STORY.features[id].room === r) || !!STORY.items[id] || !!((WORLD.rooms[r] || {}).things || {})[id], r + ': ' + id + ' is a thing of this room'); });
    Object.keys(STORY.rooms[r].exits).forEach(function (d) { ok(!!(sc.ways && sc.ways[d]), r + ': the way ' + d + ' has a door'); });
    Object.keys(sc.ways || {}).forEach(function (d) { ok(!!STORY.rooms[r].exits[d], r + ': the way ' + d + ' goes somewhere'); });
    Object.keys(sc.who || {}).forEach(function (n) { ok(!!STORY.npcs[n], r + ': ' + n + ' is somebody'); });
    walls[sc.wall + sc.floorc] = 1;
  });
  ok(Object.keys(walls).length === rooms.length, 'no two rooms have the same walls and floor');
  // drawn as you find them, in every chapter, on both routes
  var bad = 0, small = 0, looks = {};
  [w, x2].forEach(function (r2) {
    var g = new E.Game(STORY, { names: { A: 'Robin' } }), evs = plain(r2.s.all()), last = -1, n = 0;
    var look = function () {
      rooms.concat(['cover']).forEach(function (r) {
        var ctx = { cond: function (c) { return g.cond(A, c); }, here: function (id) { var f = STORY.features[id]; return f ? !f.if || g.cond(A, f.if) : STORY.items[id] ? g.cond(A, 'at:' + id + ':' + r) : undefined; }, min: 1200, pre: 't' + n + r };
        var svg = Scene.draw(Scene.get(SET, r), ctx);
        if (broken.test(svg) || svg.length < 3000) { bad++; if (bad < 4) ok(false, r + ' at ' + n + ': ' + (svg.match(/.{60}(NaN|undefined)/) || [svg.length])[0]); }
        (looks[r] = looks[r] || {})[svg.replace(/t\d+[a-z]+/g, '')] = 1;
        if (r === 'cover') return;
        Scene.hots(Scene.get(SET, r), ctx).forEach(function (q) { if (!(q.x >= -0.01 && q.y >= -0.01 && q.x + q.w <= 360.01 && q.y + q.h <= 200.01) || Math.min(q.w, q.h) < 12) { small++; if (small < 6) ok(false, r + ': ' + q.id + ' is hard to tap ' + JSON.stringify(q)); } });
      });
    };
    evs.forEach(function (e, i) { g.add([e]); n = i; if (g.state.ch !== last || i === evs.length - 1 || i % 60 === 0) { last = g.state.ch; look(); } });
  });
  ok(bad === 0, 'every room draws in every chapter (' + bad + ')');
  ok(small === 0, 'and everything in it can be tapped (' + small + ')');
  ok(rooms.filter(function (r) { return Object.keys(looks[r]).length > 1; }).length >= 9, 'most of the rooms look different later on: ' + rooms.map(function (r) { return r + ' ' + Object.keys(looks[r]).length; }).join(', '));

  // what the puzzles and the brain teasers open with
  puzzles.map(function (p) { return [p, STORY.puzzles[p].spec || w.s.g.puzzleSpec(A, p) || {}]; }).concat(STORY.riddles.map(function (r) { return [r.id, r.spec]; })).forEach(function (x) {
    ['svg', 'under', 'base', 'top', 'reveal'].forEach(function (k) { if (typeof x[1][k] === 'string') ok(x[1][k].length > 20 && !broken.test(x[1][k]), x[0] + ': its ' + k + ' is drawn'); });
    (x[1].frames || []).forEach(function (f, i) { ok(typeof f === 'string' && f.length > 600 && !broken.test(f), x[0] + ': picture ' + i + ' of it is drawn'); });
  });
})();

t.done('longquiet story');
