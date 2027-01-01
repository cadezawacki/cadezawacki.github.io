/* Every story's world file (keepers-world-<id>.js), held to the same bar.
 *   node keepers-worlds.test.js [story ids]
 * The file is well formed, every thing in it can be looked at, touched and picked up without
 * a wrong word, every person the story has is filled in, and its people answer in their own
 * words: a spoken line ("@who: …") stands at the start of a line and is one of the story's people
 * (a recorded story has a clip for each of them: tools/keepers-vo/test.js). */
'use strict';
var fs = require('fs'), path = require('path');
var E = require('./keepers-engine.js');
var WL = require('./keepers-world.js');
var K = require('./keepers-testkit.js');
var MP = require('./keepers-mini.js')._pure;
var t = K.tester();
var ok = t.ok;

var PICS = require('./img/index.json');   // the pictures there are
var IDS = ['ambry', 'practice', 'numbers', 'aurelia', 'beacon', 'deadair', 'linden', 'vigil', 'likeness', 'vanishing', 'nutshell', 'meridian', 'longquiet', 'knell', 'quartet'];
var ONLY = process.argv.slice(2).filter(function (a) { return IDS.indexOf(a) >= 0; });   // node keepers-worlds.test.js knell
if (ONLY.length) IDS = ONLY;
var ODD = /undefined|NaN|\[object|\bnull\b|  +|\b(a|an|the) (a|an|the|some)\b|\.\.(?!\.)|\s[.,;]/;
var VERBS = ['examine', 'feel', 'smell', 'take'];
var t0 = { ok: function () {} };

IDS.forEach(function (id) {
  var storyFile = id === 'ambry' ? './keepers-story.js' : './keepers-story-' + id + '.js', worldFile = path.join(__dirname, 'keepers-world-' + id + '.js');
  ok(fs.existsSync(worldFile), id + ': has a world file');
  if (!fs.existsSync(worldFile)) return;
  var STORY = require(storyFile), DATA = require(worldFile);
  ok(DATA && DATA.implicit === false, id + ': the world is written out, not guessed (implicit: false)');
  var errs = WL.lint(STORY, DATA);
  ok(!errs.length, id + ': lint: ' + errs.slice(0, 4).join(' | '));
  // A tap on a thing does the obvious with it (chipCmd), but never what moves the chapter on or ends the
  // story: there the first tap looks (tap: 'look'), and the bar under the picture offers the rest.
  (function () {
    var does = function (r, seen) {
      var out = [];
      [].concat(r || []).forEach(function (x) {
        if (!x || typeof x !== 'object') return;
        [x.do, x.then].forEach(function (fn) { if (typeof fn === 'function') out = out.concat(String(fn).match(/\bch:\d+/g) || []); });
        if (typeof x.do === 'string') x.do.split(/\s+/).forEach(function (a) {
          out.push(a);
          var m = /^(run|hold):(\w+)/.exec(a), to = m && (m[1] === 'run' ? STORY.scripts || {} : STORY.holds || {})[m[2]];
          if (to && !seen[m[0]]) { seen[m[0]] = 1; out = out.concat(does(to, seen)); }
        });
      });
      return out.filter(function (a) { return /^(ch:\d+|end)$/.test(a); });
    };
    var bad = STORY.evening ? [] : Object.keys(STORY.features).filter(function (k) {
      var f = STORY.features[k], v = String(f.chipCmd || '').split(' ')[0], room = STORY.rooms[f.room] || {};
      if (!v || v === 'examine' || f.tap === 'look') return false;
      var look = does(f.desc, {});
      return does((f.verbs || {})[v] || (room.verbs || {})[v] || f.desc, {}).some(function (a) { return look.indexOf(a) < 0; });
    });
    ok(!bad.length, id + ': a first tap moves the story on: ' + bad.join(', '));
  })();
  // the pins of a tangle are where they lie once it is undone (it is shown so when it is solved): no string crosses there
  Object.keys(STORY.puzzles || {}).forEach(function (k) {
    var z = STORY.puzzles[k].spec;
    if (z && z.kind === 'tangle') ok(!MP.tangleCrossings(z.pins, z.strings).length, id + ': ' + k + ' lies untangled in its own layout');
  });
  // a clue is read as clue:id and a puzzle as solved:id. Bare, the word is a flag, and if nothing
  // sets that flag the line can never show (Beacon's nets once gave the ladder over and over).
  (function () {
    var src = [require.resolve(storyFile), worldFile].map(function (f) { return fs.readFileSync(f, 'utf8'); }).join('\n');
    var re = /\b(?:if|when|unless|hidden|can)\s*:\s*'([^']*)'/g, m, bare = {};
    while ((m = re.exec(src))) m[1].trim().split(/\s+/).forEach(function (t) {
      t.split('|').forEach(function (a) {
        a = a.replace(/^!/, '');
        if ((STORY.clues[a] || STORY.puzzles[a]) && !new RegExp('(^|[\\s\'"])set:' + a + '\\b').test(src)) bare[a] = 1;
      });
    });
    ok(!Object.keys(bare).length, id + ': a clue or puzzle read as a flag nothing sets: ' + Object.keys(bare).join(', '));
  })();
  if (id === 'beacon') (function () {
    var g = new E.Game(STORY, { world: DATA }), n = 0;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; g.add([b]); return g.log.slice(f); };
    var say = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (m) { return m.to === 'A' && m.k !== 'fx' && m.k !== 'att' && m.k !== 'cmd'; }).map(function (m) { return m.text; }).join(' ') : 'not understood: ' + p.error; };
    go({ type: 'join', name: 'Ann' });
    g.state.ch = 4; g.state.p.A.room = 'boathouse';
    ok(/coiled tight/.test(say('search nets')) && g.state.items.rope_ladder === 'A', id + ': the ladder is under the nets');
    g.state.items.rope_ladder = 'room:boathouse';
    var again = say('search nets');
    ok(/Nothing else in there/.test(again) && g.state.items.rope_ladder === 'room:boathouse', id + ': and is found once: ' + again.slice(0, 80));
    ok(/strewn across the floor/.test(say('examine nets')), id + ': the nets lie strewn after');
  })();
  // shapes and portions: only the shapes the game knows, and portions only of what is eaten or drunk
  (function () {
    var g = new E.Game(STORY, { world: DATA }), W = g.world, SHAPES = /^(open|closed|folded|unfolded|extended|collapsed|capped|unwrapped|uncoiled|unwound|unrolled|uncovered|untied)$/;
    Object.keys(g.story.items).forEach(function (iid) {
      var th = W.thing(iid); if (!th || !th.o) return;
      if (th.o.forms != null) ok(String(th.o.forms).split(/\s+/).every(function (f) { return SHAPES.test(f); }), id + ': ' + iid + ' takes only shapes the game knows: ' + th.o.forms);
      if (th.o.portions != null) ok('portions' in th && +th.o.portions >= 1, id + ': ' + iid + ' has portions and is eaten or drunk');
      // its own pictures: for a verb it knows (or for looking under it), named as build.py's views are
      Object.keys(th.o.pics || {}).forEach(function (v) { ok((!!E.verbs[v] || v === 'under') && String(th.o.pics[v]).split(' ').every(function (w) { return w.charAt(0) === '/' ? !!PICS['files'][id + '/things/' + w.slice(1)] : /^[a-z]+(_[a-z]+)*$/.test(w); }), id + ': ' + iid + '.pics.' + v + ' is a verb and its views: ' + th.o.pics[v]); });
    });
  })();
  if (id === 'practice') (function () {
    var g = new E.Game(STORY, { world: DATA }), n = 0, W = g.world;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; g.add([b]); return g.log.slice(f); };
    var said = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (m) { return m.to === 'A' && m.k === 'narr'; }) : []; };
    var say = function (line) { return said(line).map(function (m) { return m.text; }).join(' '); };
    var pic = function (line) { var m = said(line).filter(function (x) { return x.pic; })[0]; return m ? m.pic.join(' ') : ''; };
    go({ type: 'join', name: 'Ann' });
    ok(/things\/w_front_mints_single/.test(pic('examine mint')), id + ': looking at one mint shows one mint');
    ok(/things\/w_front_mints_inside/.test(pic('look in mints')), id + ': looking in the tin shows the inside of it');
    say('open drawer'); say('take mints');
    var eat = said('eat mint');
    ok(/extra strong/i.test(eat[0].text) && /w_front_mints_single/.test(eat[0].pic.join(' ')) && /w_front_mints_partial/.test(eat[0].pic.join(' ')), id + ': eating a mint shows the mint, and what is left');
    ok(W.looks(g.state, 'w_front_mints')[0] === 'partial' && W.looks(g.state, 'w_front_mints').indexOf('free') > 0, id + ': the tin in the bag is partly eaten, and taken from where it was: ' + W.looks(g.state, 'w_front_mints'));
    ok(/You close the tin/.test(say('close mints')) && W.looks(g.state, 'w_front_mints').indexOf('closed') >= 0, id + ': the tin shuts, and looks it');
    for (var i = 0; i < 4; i++) say('eat mint');
    var last = say('eat mint');
    ok(/last of it/.test(last) && W.looks(g.state, 'w_front_mints')[0] === 'empty' && W.looks(g.state, 'w_front_mints').indexOf('closed') < 0, id + ': the sixth is the last, from an opened tin: ' + last);
    ok(/empty/.test(say('eat mint')) && g.state.items.w_front_mints === 'A', id + ': then there are none, and the tin is still yours');
    ok(/not a single peppermint/.test(say('examine mints')), id + ': and it is described as empty');
    ok(/mouthful/.test(say('drink tea')) && /w_front_teacup_partial/.test(pic('drink tea')), id + ': tea goes a mouthful at a time');
    ok(/last of it/.test(say('drink tea')) && g.state.items.w_front_teacup && W.looks(g.state, 'w_front_teacup')[0] === 'empty', id + ': and the cup is left, empty');
    ok(/triangle of toast/.test(say('eat toast')) && /stands empty/.test(say('eat toast')), id + ': the toast is eaten, and the rack stays');
    ok(/bus tickets/.test(say('search mac')), id + ': the pockets of the mac');
    ok(/w_front_mac_single_ticket/.test((g.log.filter(function (m) { return m.pic && /mac/.test(m.pic.join(' ')); }).pop() || { pic: [] }).pic.join(' ')), id + ': and a ticket from one of them, in the picture of the moment');
    ok(/You unfold the knitted scarf/.test(say('unfold scarf')) && W.looks(g.state, 'w_front_scarf')[0] === 'unfolded', id + ': a scarf unfolds');
    ok(/already unfolded/.test(say('unfold scarf')) && /fold up/.test(say('fold scarf')) && !W.looks(g.state, 'w_front_scarf').length && /already folded/.test(say('fold scarf')), id + ': and folds back up');
    ok(/put the cap on/.test(say('cap pens')) && W.looks(g.state, 'w_front_pens')[0] === 'capped' && /take the cap off/.test(say('uncap pens')), id + ': pens are capped and uncapped');
    ok(/stretch a rubber band/.test(say('stretch bands')), id + ': a rubber band stretches');
    ok(!W.looks(g.state, 'w_front_pens').length && !g.state.w.moved.w_front_pens, id + ': a thing left where it is has only its own looks');
  })();
  if (id === 'numbers') (function () {
    var g = new E.Game(STORY, { world: DATA }), n = 0, W = g.world;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; g.add([b]); return g.log.slice(f); };
    var said = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (m) { return m.to === 'A' && m.k === 'narr'; }) : []; };
    go({ type: 'join', name: 'Ann' });
    g.state.p.A.room = 'lantern'; g.state.items.w_cottage_matches = 'A';
    var m = said('light candle')[0] || {};
    ok(/You light the spare candle/.test(m.text) && m.pic && m.pic.indexOf('things/w_lantern_candle_lit') === 0 && m.pic.indexOf('things/w_cottage_matches_lit') > 0, id + ': a candle lit shows lit, or else the match that lit it: ' + (m.pic || []).join(' '));
    ok(W.looks(g.state, 'w_lantern_candle')[0] === 'lit', id + ': and looks lit');
    m = said('put out candle')[0] || {};
    ok(/put out/.test(m.text) && W.looks(g.state, 'w_lantern_candle')[0] === 'spent' && /w_lantern_candle_spent/.test((m.pic || []).join(' ')), id + ': put out, it is burned down a little');
    m = said('light match')[0] || {};
    ok(/You strike one of the matches/.test(m.text) && /w_cottage_matches_lit/.test((m.pic || []).join(' ')), id + ': a match struck for its own sake: ' + m.text);
  })();
  // shapes asked for in so many words, and food that is eaten down to its paper
  // a spool unwound, and wound up again by either word
  if (id === 'deadair') (function () {
    var g = new E.Game(STORY, { world: DATA }), n = 0, W = g.world;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; g.add([b]); return g.log.slice(f); };
    var said = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (m) { return m.to === 'A' && m.k === 'narr'; }) : []; };
    var say = function (line) { return said(line).map(function (m) { return m.text; }).join(' '); };
    go({ type: 'join', name: 'Ann' });
    g.state.items.w_script_spare_ribbon = 'A';
    var m = said('unwind ribbon');
    ok(/You unwind the spare ribbon/.test(m.map(function (x) { return x.text; }).join(' ')) && /w_script_spare_ribbon_unwound/.test(m.map(function (x) { return (x.pic || []).join(' '); }).join(' ')) && W.looks(g.state, 'w_script_spare_ribbon')[0] === 'unwound', id + ': the ribbon unwinds, and looks it');
    ok(/already unwound/.test(say('unwind ribbon')) && /You wind up the spare ribbon/.test(say('wind ribbon')) && W.looks(g.state, 'w_script_spare_ribbon').indexOf('unwound') < 0, id + ': and winds up again');
    ok(/You unwind the spare ribbon/.test(say('open ribbon')) && /You wind up the spare ribbon/.test(say('close ribbon')), id + ': opening and closing it is the same');
  })();
  if (id === 'beacon' || id === 'linden') (function () {
    var g = new E.Game(STORY, { world: DATA }), n = 0, W = g.world;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; g.add([b]); return g.log.slice(f); };
    var said = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (m) { return m.to === 'A' && m.k === 'narr'; }) : []; };
    var say = function (line) { return said(line).map(function (m) { return m.text; }).join(' '); };
    var pics = function (ms) { return ms.map(function (m) { return (m.pic || []).join(' '); }).join(' '); };
    go({ type: 'join', name: 'Ann' });
    if (id === 'beacon') {
      g.state.items.w_boathouse_green_rope = 'A';
      var m = said('uncoil rope');
      ok(/You uncoil the green rope/.test(m.map(function (x) { return x.text; }).join(' ')) && /w_boathouse_green_rope_uncoiled/.test(pics(m)) && W.looks(g.state, 'w_boathouse_green_rope')[0] === 'uncoiled', id + ': the rope uncoils, and looks it');
      ok(/already uncoiled/.test(say('uncoil rope')) && /You coil up the green rope/.test(say('coil rope')) && W.looks(g.state, 'w_boathouse_green_rope').indexOf('uncoiled') < 0, id + ': and coils up again');
      ok(/already coiled up/.test(say('coil rope')), id + ': a coil is already coiled');
    } else {
      g.state.items.w_airfield_spanners = 'A';
      ok(/You roll up the set of spanners/.test(say('roll up spanners')) && W.looks(g.state, 'w_airfield_spanners')[0] === 'closed', id + ': the spanners roll up');
      ok(/already rolled up/.test(say('roll up spanners')) && /You unroll the set of spanners/.test(say('unroll spanners')) && W.looks(g.state, 'w_airfield_spanners').indexOf('closed') < 0, id + ': and unroll');
      g.state.items.w_tram_rye_roll = 'A';
      var bite = said('eat roll');
      ok(/You take a bite/.test(bite.map(function (x) { return x.text; }).join(' ')) && !/rye_roll_empty/.test(pics(bite)), id + ': a bite of the roll, and it is not gone: ' + pics(bite));
      say('eat roll'); var last = said('eat roll');
      ok(/last of it/.test(last.map(function (x) { return x.text; }).join(' ')) && /w_tram_rye_roll_empty/.test(pics(last)) && W.looks(g.state, 'w_tram_rye_roll')[0] === 'empty', id + ': the third bite is the last, and leaves the paper');
      ok(/crumbs, a smear/.test(say('examine roll')) && /nothing left in the paper/.test(say('eat roll')) && g.state.items.w_tram_rye_roll === 'A', id + ': the paper is described, and stays');
    }
  })();
  // the storybook's other views, wired to what is done: untied, unrolled, uncovered, under, spun,
  // weighed, waved, put out, wiped, looked into
  if (/^(ambry|aurelia|beacon|numbers|vigil)$/.test(id)) (function () {
    var g = new E.Game(STORY, { world: DATA }), n = 0, W = g.world;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; g.add([b]); return g.log.slice(f); };
    var said = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (m) { return m.to === 'A' && m.k === 'narr'; }) : []; };
    var both = function (line) { var ms = said(line); return { text: ms.map(function (m) { return m.text; }).join(' '), pic: ms.map(function (m) { return (m.pic || []).join(' '); }).join(' ') }; };
    var at = function (room) { g.state.p.A.room = room; };
    go({ type: 'join', name: 'Ann' });
    var r;
    if (id === 'vigil') {
      at('causeway'); g.state.items.w_causeway_brushwood = 'A';
      r = both('untie brushwood');
      ok(/You untie the brushwood/.test(r.text) && /w_causeway_brushwood_untied/.test(r.pic) && W.looks(g.state, 'w_causeway_brushwood')[0] === 'untied', id + ': the brushwood comes untied: ' + r.text);
      ok(/You tie up the brushwood/.test(both('tie brushwood').text) && W.looks(g.state, 'w_causeway_brushwood').indexOf('untied') < 0, id + ': and is tied up again');
      at('inn');
      r = both('wipe slate');
      ok(/wipe the slate/.test(r.text) && /w_inn_tally_slate_erased/.test(r.pic), id + ': the slate wiped shows wiped: ' + r.pic);
      g.state.items.w_hut_spinning_top = 'A';
      r = both('spin top');
      ok(/hums/.test(r.text) && /w_hut_spinning_top_spinning/.test(r.pic), id + ': the top spins: ' + r.text);
    }
    if (id === 'aurelia') {
      at('guard_van'); r = both('wave flag');
      ok(/green flag/.test(r.text) && /w_guard_van_flags_open_green/.test(r.pic), id + ': the green flag waved, unrolled: ' + r.pic);
      ok(W.looks(g.state, 'w_tallow_hut_storm_lantern')[0] === 'lit', id + ': the storm lantern burns');
      at('tallow_hut'); r = both('put out storm lantern');
      ok(/put out/.test(r.text) && /w_tallow_hut_storm_lantern_spent things\/w_tallow_hut_storm_lantern_unlit/.test(r.pic) && W.looks(g.state, 'w_tallow_hut_storm_lantern').indexOf('unlit') >= 0, id + ': put out, it shows unlit: ' + r.pic);
    }
    if (id === 'ambry') {
      ok(W.looks(g.state, 'w_bookbarn_loft_reading_lamp').indexOf('off') >= 0, id + ': a lamp not lit is off');
      g.state.items.w_map_room_tracing_roll = 'A';
      r = both('unroll tracing paper');
      ok(/You unroll the roll of tracing paper/.test(r.text) && /w_map_room_tracing_roll_unrolled/.test(r.pic), id + ': the tracing paper unrolls: ' + r.text);
      ok(/You roll up/.test(both('roll up tracing paper').text) && !W.looks(g.state, 'w_map_room_tracing_roll').length, id + ': and rolls up');
    }
    if (id === 'beacon') {
      at('wireless'); r = both('look under chair');
      ok(/lift the cushion/.test(r.text) && /w_wireless_worn_chair_bare/.test(r.pic), id + ': the cushion lifted shows the bare chair');
      at('kitchen'); r = both('uncover teapot');
      ok(/You uncover the brown teapot/.test(r.text) && /w_kitchen_brown_teapot_uncovered/.test(r.pic), id + ': the teapot out of its jacket: ' + r.text);
      ok(/You cover the brown teapot/.test(both('cover teapot').text) && /already covered/.test(both('cover teapot').text), id + ': and back in it');
      g.state.items.w_boathouse_sinkers = 'A';
      r = both('weigh sinkers');
      ok(/You try the lead sinkers on the kitchen scales/.test(r.text) && /w_kitchen_kitchen_scales_tilted/.test(r.pic), id + ': weighed on the scales where they stand (not carried), the scales tip: ' + r.text);
    }
    if (id === 'numbers') {
      at('halvard'); r = both('look in caddy');
      ok(/w_halvard_shelf_inside_caddy/.test(r.pic), id + ': looking in the tea caddy on the shelf: ' + r.pic);
    }
  })();
  // its own verbs are ones the game knows
  Object.keys(DATA.rooms || {}).forEach(function (rid) {
    ok(!!STORY.rooms[rid], id + ': rooms.' + rid + ' is a room of the story');
    var th = DATA.rooms[rid].things || {};
    Object.keys(th).forEach(function (k) { Object.keys((th[k] && th[k].verbs) || {}).forEach(function (v) { ok(!!E.verbs[v], id + ': rooms.' + rid + '.' + k + '.verbs.' + v + ' is a verb'); }); });
  });
  Object.keys(DATA.people || {}).forEach(function (nid) {
    ok(!!STORY.npcs[nid], id + ': people.' + nid + ' is somebody in the story');
    Object.keys(DATA.people[nid].react || {}).forEach(function (v) { ok(!!E.verbs[v], id + ': people.' + nid + '.react.' + v + ' is a verb'); });
  });
  // a place names what is in it only while it is there ("[[key|words]]", keepers-engine.js: here):
  // every key is a thing of that place, every mark is well formed, and taking it leaves good prose
  (function () {
    var g = new E.Game(STORY, {}), st = g.story, W = g.world, marks = 0;
    var texts = function (x, out) {
      out = out || [];
      if (x == null || typeof x === 'function') return out;
      if (typeof x === 'string') out.push(x);
      else if (Array.isArray(x)) x.forEach(function (y) { texts(y, out); });
      else if (typeof x === 'object') ['say', 'text', 'A', 'B', 'any', 'again'].forEach(function (k) { if (x[k] != null) texts(x[k], out); });
      return out;
    };
    var check = function (where, rooms, x) {
      texts(x).forEach(function (t) {
        if (t.indexOf('[[') < 0 && t.indexOf(']]') < 0) return;
        var left = t.replace(E.LIST, '').replace(E.MARK, '');
        ok(left.indexOf('[[') < 0 && left.indexOf(']]') < 0, id + ': ' + where + ': a mark is written "[[key|words]]" or "[[key|words|otherwise]]": ' + t.slice(0, 120));
        var keysOf = function (t) {
          var ks = [];
          (t.match(E.LIST) || []).forEach(function (m) { m.slice(2, -2).split('|')[0].split(';').forEach(function (p) { var k = p.split('=')[0].trim(); if (k) ks.push(k); }); });
          (t.replace(E.LIST, '').match(E.MARK) || []).forEach(function (m) { ks.push(/^\[\[!?([a-z0-9_]+)/.exec(m)[1]); });
          return ks;
        };
        keysOf(t).forEach(function (key) {
          marks++;
          rooms.forEach(function (rid) {
            var iid = st.items['w_' + rid + '_' + key] ? 'w_' + rid + '_' + key : st.items[key] ? key : st.npcs[key] ? key : null;
            ok(!!iid, id + ': ' + where + ': [[' + key + '|…]] is a thing in ' + rid + ' or a person (a story item, a key in the world file\'s rooms.' + rid + '.things, or one of the people)');
          });
        });
        // every way it can read: the prose stays whole
        var S2 = JSON.parse(JSON.stringify(g.state));
        rooms.forEach(function (rid) {
          [true, false].forEach(function (here) {
            keysOf(t).forEach(function (key) {
              var iid = st.items['w_' + rid + '_' + key] ? 'w_' + rid + '_' + key : key;
              S2.items[iid] = here ? 'room:' + rid : 'A';
            });
            var out = E.here(S2, st, rid, t);
            ok(!/  |\s[.,;:]|,\s*[.,;]|^\s*[,.;]|\.\s*\./.test(out.replace(/\.\.\./g, '…')), id + ': ' + where + ': reads well with ' + (here ? 'everything there' : 'everything taken') + ': ' + out.slice(0, 160));
          });
        });
      });
    };
    Object.keys(st.rooms).forEach(function (rid) { check('rooms.' + rid, [rid], [st.rooms[rid].desc, st.rooms[rid].extra]); });
    Object.keys(st.features).forEach(function (f) { var fe = st.features[f]; if (!fe.w) check('features.' + f, [].concat(fe.room || []), fe.desc); });
    // a world thing's every text, fixed ones too: what it says, what is under or behind it, why it stays
    var allTexts = function (o, d) { var out = []; if (typeof o === 'string') { if (o.indexOf('[[') >= 0) out.push(o); } else if (o && typeof o === 'object' && d < 4) Object.keys(o).forEach(function (k) { out = out.concat(allTexts(o[k], d + 1)); }); return out; };
    Object.keys(st.items).concat(Object.keys(st.features)).forEach(function (i) {
      var e = st.items[i] || st.features[i], th = e.w && W.thing(i);
      if (th && typeof th.o.room === 'string') check('things.' + i, [th.o.room], allTexts(th.o, 0));
    });
    if (marks) ok(true, id + ': ' + marks + ' marks');
  })();
  // looking around names what the place's own words don't (the scene itself is left as written);
  // walking in doesn't. In the Numbers lantern: the chart on the frame, which nothing else mentions.
  (function () {
    var g = new E.Game(STORY, {}), n = 0;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; try { g.add([b]); } catch (x) { return []; } return g.log.slice(f); };
    var meta = function (ms) { return ms.filter(function (m) { return m.k === 'meta'; }).map(function (m) { return m.text; }).join('\n'); };
    var came = meta(go({ type: 'join', name: 'Ann' }));
    if (!g.state.p.A) return;
    ok(!/Also here/.test(came), id + ': coming into a place lists nothing more than it did');
    if (id === 'numbers') {
      g.state.p.A.room = 'lantern';
      var all = function (ms) { return ms.map(function (m) { return m.text; }).join('\n'); };
      var look = all(go(g.parse('A', 'look around').ev)), room = all(go(g.parse('A', 'examine room').ev));
      ok(/chart of Skarth/.test(look) && !/Also here/.test(look) && /chart of Skarth/.test(room), id + ': looking around the lantern, you see the chart, in the scene: ' + look);
      var walls = go(g.parse('A', 'examine walls').ev).map(function (m) { return m.text; }).join(' ');
      ok(/On them:[^.]*chart of Skarth/.test(walls), id + ': and on its walls: ' + walls);
    }
  })();
  // a thing's own words follow it: what is with it, carried or not. A cup drunk is gone; full
  // hands say what they hold. (Linden's lunch tin and its roll; the Numbers kitchen.)
  (function () {
    var g = new E.Game(STORY, { world: DATA }), n = 0;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; var f = g.log.length; try { g.add([b]); } catch (x) { return []; } return g.log.slice(f); };
    var say = function (line) { var p = g.parse('A', line); return p.ev ? go(p.ev).filter(function (m) { return m.to === 'A' && m.k !== 'fx' && m.k !== 'att' && m.k !== 'cmd'; }).map(function (m) { return m.text; }).join(' ') : 'not understood: ' + p.error; };
    go({ type: 'join', name: 'Ann' });
    if (!g.state.p.A) return;
    if (id === 'practice') {
      // a basket its own words fill is not empty; a look leaves the room's fittings to "What's here"
      g.state.p.A.room = 'sorting';
      var bin = say('examine wastepaper basket');
      ok(/full of string ends/.test(bin) && !/empty/.test(bin), id + ': the basket full of string ends is not also empty: ' + bin);
      ok(/^Nothing in the wastepaper basket but string ends and torn brown paper\./.test(say('look in wastepaper basket')), id + ': looking in it: ' + say('look in wastepaper basket'));
      g.state.p.A.room = 'front';
      var lk = say('look');
      ok(!/message tube|radiator|wall clock|coat stand|papers/.test(lk), id + ': looking around, the fittings are not listed: ' + lk);
    }
    if (id === 'vigil') {
      g.state.p.A.room = 'hut';
      ok(/On Absalom’s body/.test(say('look')) && !/the Absalom/.test(say('look')), id + ': somebody’s own is never “the”: ' + say('look'));
    }
    if (id === 'linden') {
      var tin = 'w_tram_lunch_tin', roll = 'w_tram_rye_roll';
      g.state.items[tin] = 'A'; g.state.p.A.room = 'square';
      ok(g.state.items[roll] === 'in:' + tin && /Something inside it smells/.test(say('examine lunch tin')), id + ': a carried tin still has its roll: ' + say('examine lunch tin'));
      g.state.items[roll] = 'room:square';
      ok(/It still smells/.test(say('examine lunch tin')), id + ': and not once the roll is out: ' + say('examine lunch tin'));
    }
    if (id === 'numbers') {
      g.state.p.A.room = 'light';
      ok(/last of it/.test(say('drink tea')) && g.state.items.w_light_tea == null, id + ': a cup of tea drunk is gone');
      ok(/^Taken/.test(say('take scales')) && /^Taken/.test(say('take kettle')), id + ': two things to hand');
      ok(/hands are full: you are holding the kettle and the kitchen scales/.test(say('take teapot')), id + ': full hands say what they hold');
      ok(/In your hands: the kettle and the kitchen scales, so they are full/.test(say('i')) && /pounds/.test(say('i')), id + ': and so does the inventory, in pounds');
      ok(/In your hands: the kettle and the kitchen scales, so they are full/.test(say('hands')) && /full/.test(say('are my hands full')), id + ': asked, hands say what they hold');
      ok(/won’t go in a pocket/.test(say('put kettle in my pocket')) && g.state.items.w_light_kettle === 'A', id + ': a kettle stays in hand, not dropped, when pocketed');
      ok(/won’t go in a pocket/.test(say('pocket kettle')), id + ': and is not pocketed by another name');
      var pb = g.parse('A', 'put kettle in bag');
      ok(!pb.ev && /no bag/.test(pb.error), id + ': with no bag, putting into one says so: ' + (pb.error || 'parsed'));
      say('drop kettle');
      ok(/^In your hand: the kitchen scales\. The other is free/.test(say('hands')), id + ': one hand free: ' + say('hands'));
      ok(/^Taken: kettle, in your other hand\./.test(say('take kettle')), id + ': taking says where it went');
      // the time of day by the chapter's clock, and a lamp in hand: what a room's picture goes by
      ok(g.cond('A', 'time:day') && !g.cond('A', 'time:night') && g.cond('A', 'lamp:lit'), id + ': chapter 0 is afternoon, and the flashlight in hand counts as a lamp');
      // examine: what is in front of you is offered before what you carry
      var mineN = {}; g.view('A').items.forEach(function (i) { mineN[g.story.items[i].name] = 1; });
      var xs = g.suggest('A', 'x '), held = xs.map(function (c) { return !!mineN[c.label]; });
      ok(held.indexOf(true) > 0 && held.lastIndexOf(false) < held.indexOf(true), id + ': x offers the room before the bag: ' + xs.map(function (c) { return c.label; }).join(', '));
      var us = g.suggest('A', 'use ');
      ok(us.length && mineN[us[0].label], id + ': and use, what is in hand first: ' + us.map(function (c) { return c.label; }).join(', '));
      // Dagny is only in what is said while she is in the room (chapter 1: she is up at the lantern)
      ok(/Dagny raises an eyebrow/.test(say('sit in rocking chair')), id + ': Dagny, at home, minds her chair');
      g.state.ch = 1;
      ok(g.cond('A', 'time:night') && !g.cond('A', 'time:day'), id + ': chapter 1 is night');
      var sat = say('sit in rocking chair');
      ok(!/raises an eyebrow/.test(sat) && /Dagny’s chair/.test(sat), id + ': and not while she is up the tower: ' + sat);
      g.state.items.w_light_teapot = 'A';
      var p2 = g.parse('A', 'give teapot to dagny');
      ok(!p2.ev && p2.error === 'Dagny isn’t here.', id + ': someone elsewhere is not here: ' + (p2.error || 'parsed'));
      g.state.items.w_light_teapot = 'room:light'; g.state.ch = 0;
    }
    // a little joining word is no match: "book of arrivals" is not Maud's "Tea for the tip of your tongue"
    if (id === 'ambry') {
      g.state.npcAt = { maud: g.state.p.A.room };
      var tea = say('ask maud about tea'), boa = say('ask maud about the book of arrivals');
      ok(tea && boa && tea !== boa && boa.indexOf(tea.slice(-40)) < 0 && /Book of Arrivals/.test(boa), id + ': “of” alone does not choose a topic: ' + boa.slice(0, 120));
    }
    // a name anyone here might say (the world's lore): a person's own answer, the common one, a dog's
    if (id === 'practice') {
      g.state.npcAt = { mabel: g.state.p.A.room, gus: g.state.p.A.room, biscuit: g.state.p.A.room };
      ok(/purple ink, always with a goat/.test(say('ask mabel about aunt peg')), id + ': Mabel has her own word on Aunt Peg');
      var gp = say('ask gus about peg');
      ok(/^Gus: Aunt Peg\? Only from the postcards|Aunt Peg\? Only from the postcards/.test(gp) && !/\{who\}/.test(gp), id + ': Gus has the common one: ' + gp);
      ok(/He’s a dog/.test(say('ask biscuit about aunt peg')), id + ': Biscuit is not to be asked');
      // talking: a topic once asked goes behind the ones not asked yet
      say('talk to mabel');
      var t0 = g.chips('A').filter(function (c) { return /^topic/.test(c.kind); });
      say(t0[0].insert);
      var t1 = g.chips('A').filter(function (c) { return /^topic/.test(c.kind); });
      ok(t1.length === t0.length && t1[t1.length - 1].insert === t0[0].insert && t1[0].insert === t0[1].insert && t1.slice(0, -1).every(function (c) { return c.kind === 'topic'; }), id + ': asked topics go to the back: ' + t1.map(function (c) { return c.label; }).join(', '));
      say('bye');
      g.state.flags.dog_talks = 1;   // and if he ever were, he would answer as a dog
      var bp = say('ask biscuit about aunt peg');
      ok(/ears go up/.test(bp) && !/postcards/.test(bp), id + ': and Biscuit answers as a dog: ' + bp);
    }
  })();
  // a floorplan, sketched: only with a pencil or a pen, and then of every room, drawn sensibly
  (function () {
    var PL = require('./keepers-plan.js');
    var g = new E.Game(STORY, { world: DATA }), n = 0;
    var go = function (b) { b.by = 'A'; b.n = ++n; b.t = n * 10; try { g.add([b]); } catch (x) { /* a refused move */ } };
    go({ type: 'join', name: 'Ann' });
    if (!g.state.p.A) return;
    var P = g.state.p.A, start = P.room;
    var noPen = !g.world.kit(g.state, 'A').some(function (k) { return k.cap === 'write' && k.have; });
    if (noPen) ok((g.plan('A') || {}).need === 'write', id + ': no floorplan without a pencil or a pen');
    var pen = Object.keys(g.state.items).filter(function (k) { var th = g.world.thing(k); return th && th.gives && th.gives.indexOf('write') >= 0; })[0];
    if (!pen) { ok(!noPen, id + ': something to write with, somewhere'); return; }
    g.state.items[pen] = 'A';
    var drawn = 0;
    Object.keys(STORY.rooms).forEach(function (rid) {
      P.room = rid; P.seen[rid] = 1;
      var pd = g.plan('A'), svg = '';
      try { svg = PL.svg(pd); } catch (e) { ok(false, id + '/' + rid + ': the plan threw ' + e.message); return; }
      ok(pd && !pd.need && pd.now && Array.isArray(pd.things), id + '/' + rid + ': a plan of the room you are in');
      ok(/^<svg/.test(svg) && !/NaN|undefined/.test(svg), id + '/' + rid + ': drawn cleanly');
      var ids = (svg.match(/data-thing="[^"]+"/g) || []).map(function (a) { return a.slice(12, -1); });
      ok(ids.every(function (x) { return g.story.items[x] || g.story.features[x] || g.world.thing(x); }), id + '/' + rid + ': every drawn thing is a thing');
      ok(ids.length === new Set(ids).size, id + '/' + rid + ': each drawn once');
      pd.things.forEach(function (th) { ok(th.id !== pen, id + '/' + rid + ': not the pencil in your pocket'); });
      drawn++;
    });
    ok(drawn === Object.keys(STORY.rooms).length, id + ': every room can be drawn');
    // a room you have left is drawn as you saw it
    P.room = start;
    var other = Object.keys(STORY.rooms).filter(function (r) { return r !== start; })[0];
    if (other) { var pd2 = g.plan('A', other); ok(pd2 && pd2.now === false && !pd2.people.length, id + ': a room you are not in is drawn from memory'); }
    t.checks += drawn;
  })();
  // every room is placed, and everybody is somebody
  Object.keys(STORY.rooms).forEach(function (rid) { ok(!!(DATA.rooms && DATA.rooms[rid] && DATA.rooms[rid].terrain), id + ': ' + rid + ' has a terrain'); });
  Object.keys(STORY.npcs).forEach(function (nid) {
    var p = (DATA.people || {})[nid];
    ok(!!p, id + ': ' + nid + ' is filled in');
    if (!p) return;
    ok(typeof p.role === 'string' && p.role.length > 2, id + ': ' + nid + ' has a role');
    ok(typeof p.attitude === 'number' && Math.abs(p.attitude) <= 2, id + ': ' + nid + ' has an opinion to start from');
    var others = Object.keys(STORY.npcs).filter(function (o) { return o !== nid; });
    var known = others.filter(function (o) { return p.knows && p.knows[o]; });
    ok(!others.length || known.length >= Math.min(others.length, 2), id + ': ' + nid + ' knows the others (' + known.length + ' of ' + others.length + ')');
  });
  // its spoken lines are its people's, each on a line of its own, unquoted
  var src = fs.readFileSync(worldFile, 'utf8'), bad = [];
  (src.match(/@[a-z0-9_]+:[^\n'\\]*/g) || []).forEach(function (m) { var w = m.match(/^@([a-z0-9_]+):/)[1]; if (!STORY.npcs[w]) bad.push(m.slice(0, 40)); });
  (src.match(/[^'n]\s*@[a-z0-9_]+:/g) || []).forEach(function (m) { bad.push('mid-line ' + m.trim().slice(0, 40)); });
  (src.match(/@[a-z0-9_]+:\s*[“"]/g) || []).forEach(function (m) { bad.push('quoted ' + m); });
  ok(!bad.length, id + ': spoken lines name the story’s people, open a line, and are not in quotes: ' + bad.slice(0, 3).join(' | '));
  // every thing can be looked at, touched, smelled and picked up
  var G = new E.Game(STORY, { debug: true, world: DATA }), W = G.world, st = G.story, n = 0, hidden = 0;
  Object.keys(STORY.rooms).forEach(function (rid) {
    var ids = Object.keys(st.items).concat(Object.keys(st.features)).filter(function (x) { var e = st.items[x] || st.features[x], th = e.w && W.thing(x); return th && th.o.room === rid && !/^w__/.test(x) && th.o.key; });
    ids.forEach(function (tid) {
      var th = W.thing(tid), s = new K.Session(STORY, t0, { world: DATA });
      if (STORY.players > 2) s.seat('A');   // (of three or four, nobody is in before they come in)
      s.g.state.p.A.room = rid;
      if (st.items[tid] && s.g.state.items[tid] == null) { s.g.state.items[tid] = 'room:' + rid; hidden++; }
      if (st.items[tid] && String(s.g.state.items[tid]).indexOf('in:') === 0) s.g.state.w.open[s.g.state.items[tid].slice(3)] = 1;
      var own = s.g.story.items[tid] || s.g.story.features[tid];
      if (th.o.if || (th.o.hidden && th.o.hidden !== true)) { var free = Object.assign({}, own); free.hidden = null; free.if = null; if (s.g.story.items[tid]) s.g.story.items[tid] = free; else s.g.story.features[tid] = free; }
      VERBS.forEach(function (v) {
        if (st.items[tid] && s.g.state.items[tid] == null) s.g.state.items[tid] = 'room:' + rid;
        var line = v + ' ' + th.name, before = s.g.log.length, out = '', err = '';
        try {
          var p = s.g.parse('A', line);
          if (!p.ev) err = 'not understood: ' + (p.error || '');
          else { s.ev('A', p.ev); out = s.g.log.slice(before).filter(function (m) { return m.to === 'A' && m.k !== 'cmd' && m.k !== 'fx' && m.k !== 'att'; }).map(function (m) { return m.text; }).join(' ').replace(/\n/g, ' '); }
        } catch (e) { err = 'threw: ' + (e && e.message); }
        n++;
        if (err || !out.trim() || ODD.test(out)) ok(false, id + '/' + rid + ': “' + line + '” ' + (err || (out.trim() ? 'reads wrong: ' + out.slice(0, 160) : 'says nothing')));
      });
    });
  });
  ok(n > 200, id + ': a world’s worth of things (' + n / VERBS.length + ')');
  ok(hidden >= 3, id + ': things to find (' + hidden + ' hidden)');
  ok((DATA.eggs || []).length >= 8, id + ': oddities of its own (' + (DATA.eggs || []).length + ')');
  // the weather is something, in every chapter
  (STORY.chapters || [{}]).forEach(function (c, i) {
    var s = new K.Session(STORY, t0, { world: DATA }); s.g.state.ch = i;
    var w = s.g.world.weather(s.g.state);
    ok(w && typeof w.label === 'string' && w.label, id + ': chapter ' + i + ' has weather');
  });
  t.checks += n;
});

t.done('keepers-worlds');
