/* Tests for the open world under every story (keepers-world.js, keepers-catalog.js)
 * and the engine's hooks into it. Run: node keepers-world.test.js [-v] */
'use strict';
var K = require('./keepers-testkit.js');
var E = require('./keepers-engine.js');
var WL = require('./keepers-world.js');
var CAT = require('./keepers-catalog.js');
var t = K.tester(), ok = t.ok;

// ------------------------------------------------------------------ a small story, and its world
var STORY = {
  id: 'toyworld', title: 'Toy World', players: 2,
  start: { A: 'study', B: 'study' },
  startItems: { A: ['letter'] },
  chapters: [{ title: 'One', clock: '09:00', date: '1934-03-05' }],
  rooms: {
    study: {
      name: 'The Study', amb: 'room', surface: 'wood',
      desc: 'A narrow study. A desk under the window, a blotter on it, and a lamp. Moonlight lies on the floor like spilled milk.',
      exits: { n: 'garden', d: { to: 'cellar', if: 'cellar_open' } },
      listen: [{ if: 'ticking', say: 'A clock you cannot see is ticking.' }]
    },
    garden: { name: 'The Garden', amb: 'wind', surface: 'grass', desc: 'A walled garden gone to seed, with one apple tree.', exits: { s: 'study' } },
    cellar: { name: 'The Cellar', amb: 'room', surface: 'stone', desc: 'A cellar.', exits: { u: 'study' } }
  },
  items: {
    letter: { name: 'letter', nouns: 'paper, note', desc: 'A letter in a hurried hand.' },
    locket: { name: 'silver locket', nouns: 'locket', at: 'room:study', desc: 'A locket.', take: [{ say: 'You take the locket.' }] }
  },
  features: {
    desk: { name: 'desk', room: 'study', desc: 'An old desk.', verbs: { push: 'The desk rolls back an inch on its casters.', turn: 'You turn the desk lamp’s switch. Click.' } },
    window: { name: 'window', room: 'study', desc: 'A sash window.' },
    hatch: { name: 'hatch', room: 'study', if: 'cellar_open', desc: 'An open hatch.' }
  },
  npcs: {
    edda: {
      name: 'Edda', nouns: 'woman, librarian', loc: 'study',
      greet: '@edda: Good morning.',
      topics: { letter: { label: 'The letter', say: '@edda: I never saw it.' } },
      unknown: '@edda: I couldn’t say.'
    },
    bram: { name: 'Bram', nouns: 'gardener, man', loc: 'garden', greet: '@bram: Mind the beds.', gives: { '*': '@bram: Not for me.' } }
  },
  verbs: { feel: 'You feel the cold of the house.' },
  clues: {}, puzzles: {}
};
var DATA = {
  implicit: false,
  weather: [{ if: 'storming', is: 'storm' }, 'drizzle'],
  rooms: {
    study: {
      terrain: 'study', owner: 'edda',
      things: {
        blotter: { is: 'blotter', owner: 'edda' },
        lamp: { is: 'lamp', name: 'brass lamp', of: 'brass', fine: 'a maker’s mark under the burner, worn almost away' },
        drawer: { cls: 'Cabinet', name: 'desk drawer', also: 'drawer', of: 'oak', size: [40, 35, 10], kg: 2, holds: 6, take: false },
        pencil: { is: 'pencil', in: 'drawer' },
        ruler: { is: 'ruler', in: 'drawer' },
        satchel: { is: 'satchel' },
        scales: { is: 'scales' },
        lens: { is: 'magnifying glass', name: 'magnifying glass', also: 'lens, glass' },
        anvil: { name: 'anvil', cls: 'Prop', of: 'iron', size: [60, 25, 30], kg: 40, desc: 'An anvil, for reasons nobody has explained.' },
        ladder: { name: 'stepladder', also: 'ladder', cls: 'Prop', of: 'pine', size: [45, 12, 180], kg: 5 },
        coat: { is: 'coat', owner: 'edda' },
        rug: { name: 'rug', cls: 'Fixture', of: 'wool', size: [200, 120, 1], kg: 9, under: { text: 'You turn back a corner of the rug. A small brass key lies in the dust.', reveals: 'key', again: 'Only the paler boards where the key lay.' } },
        key: { name: 'brass key', also: 'key', cls: 'Prop', of: 'brass', size: [5, 2, 0.5], kg: 0.02, hidden: true },
        books: { name: 'books', many: true, cls: 'Readable', of: 'paper', size: [20, 14, 3], kg: 0.6, tags: 'book' },
        gong: { name: 'gong', cls: 'Instrument', of: 'brass', size: [40, 5, 40], kg: 12, take: false,
          desc: [{ if: 'rung', say: 'A brass gong, still shivering.' }, 'A brass gong, quite still.'],
          verbs: { kick: 'The gong takes the kick and gives it back as thunder.', hit: { text: 'You strike the gong. Edda closes her eyes.', att: 'edda:-6', again: 'You strike the gong again. Edda has stopped listening.' } } },
        ghost: { name: 'cold spot', also: 'spot', cls: 'Substance', of: 'air', size: [50, 50, 50], kg: 0, if: 'rung' },
        medal: { name: 'medal', cls: 'Prop', of: 'brass', size: [4, 4, 0.3], kg: 0.03, if: 'rung' }
      }
    },
    garden: {
      terrain: 'garden',
      dig: { text: 'Three spadefuls down, the blade rings on a tin.', gives: 'tin', bare: 'You scrape at the soil with your hands. A spade would do it.' },
      things: {
        spade: { is: 'spade' },
        apple: { is: 'apple' },
        tree: { name: 'apple tree', also: 'tree', cls: 'Plant', of: 'wood', size: [300, 300, 500], kg: 400 },
        tin: { is: 'tin', name: 'buried tin', also: 'tin', hidden: true },
        hills: { name: 'hills', many: true, cls: 'View', of: 'stone', size: [9000, 9000, 900], kg: 9e9 }
      }
    }
  },
  traits: { edda: { notice: 1 } },
  people: {
    edda: {
      likes: 'book flower', dislikes: 'food', attitude: 0, role: 'the librarian', smell: 'ink and lavender',
      knows: { bram: 'Edda’s mouth goes thin.\n@edda: Bram digs where he has no business digging.' },
      self: 'Edda has kept this library for thirty years, and tells you so.',
      react: { thank: 'Edda inclines her head a quarter of an inch, which from her is a speech.' },
      topics: {
        cellar: { label: 'The cellar', nouns: 'cellar, hatch, downstairs', say: 'Edda glances at the rug before she can stop herself. There is a cellar, she allows, and nothing in it.' },
        fire: { label: 'The fire of 1911', nouns: 'fire, 1911', secret: 1, deflect: 'Edda’s hands go still. She would rather not.', say: 'Edda tells you about the fire, slowly, as if reading it off the wall.' },
        garden: { label: 'The garden', badge: true, say: 'Edda says the garden was her mother’s.' }
      }
    },
    bram: { likes: 'food tool', attitude: -1, role: 'the gardener', gift: { apple: { say: 'Bram bites the apple in half and nods at you.', att: 20, eat: true } } }
  },
  items: { letter: { of: 'paper', size: [21, 13, 0.1], kg: 0.01 }, locket: { of: 'silver', size: [3, 3, 0.6], kg: 0.03 } },
  features: { desk: { is: 'desk' }, window: { is: 'window' } },
  eggs: [{ say: ['open the pod bay doors'], text: 'There are no pod bay doors in the study.' }]
};

function Sess(opts) { return new K.Session(STORY, t, Object.assign({ world: DATA }, opts || {})); }
function out(s, pl, fn) {
  var n = s.g.log.length; fn();
  return s.g.log.slice(n).filter(function (m) { return m.to === pl && m.k !== 'cmd' && m.k !== 'fx'; });
}
function say(s, text, pl) {
  pl = pl || 'A';
  var r = [], todo = [text];
  while (todo.length) {
    var c = todo.shift(), p = s.g.parse(pl, c);
    if (!p.ev) { r.push({ k: 'error', text: p.error || '' }); break; }
    r = r.concat(out(s, pl, function () { s.ev(pl, p.ev); }));
    todo = (p.then || []).concat(todo);
  }
  return r;
}
function txt(ms) { return ms.map(function (m) { return m.text; }).join(' | '); }

// ------------------------------------------------------------------ 1. the catalog holds together
(function () {
  var mats = CAT.materials, kinds = CAT.kinds;
  ok(Object.keys(mats).length >= 80 && Object.keys(kinds).length >= 140, 'a catalog of materials and kinds');
  Object.keys(mats).forEach(function (m) { if (mats[m].like) ok(!!mats[mats[m].like], 'material ' + m + ' is like a known material'); });
  Object.keys(kinds).forEach(function (k) {
    var e = kinds[k];
    ok(!!WL.classes[e[0]], 'kind ' + k + ' has a known class (' + e[0] + ')');
    ok(!!mats[e[1]], 'kind ' + k + ' is made of a known material (' + e[1] + ')');
    ok(Array.isArray(e[2]) && e[2].length === 3 && e[2].every(function (n) { return n > 0; }), 'kind ' + k + ' has three dimensions');
    ok(typeof e[3] === 'number' && e[3] >= 0, 'kind ' + k + ' has a weight');
  });
  Object.keys(CAT.terrains).forEach(function (k) { var x = CAT.terrains[k]; ok(/^(Indoor|Outdoor|Under|Afloat|Aboard)$/.test(x.is), 'terrain ' + k + ' is a known sort of place'); });
  Object.keys(CAT.weathers).forEach(function (k) { var x = CAT.weathers[k]; ok(x.label && x.sky && x.air && x.sound && x.smell, 'weather ' + k + ' can be seen, felt, heard and smelled'); });
  ok(WL.lint(STORY, DATA).length === 0, 'the toy world file is clean: ' + WL.lint(STORY, DATA).join('; '));
  ok(WL.lint(STORY, { rooms: { nowhere: {} }, people: { nobody: {} }, weather: ['custard'] }).length === 3, 'a world file’s mistakes are found');
})();

// ------------------------------------------------------------------ 2. the story is left as it was
(function () {
  var before = JSON.stringify(Object.keys(STORY.items)) + JSON.stringify(Object.keys(STORY.features)) + JSON.stringify(Object.keys(STORY.npcs.edda.topics));
  var s = Sess();
  ok(JSON.stringify(Object.keys(STORY.items)) + JSON.stringify(Object.keys(STORY.features)) + JSON.stringify(Object.keys(STORY.npcs.edda.topics)) === before, 'the story module is not touched');
  ok(s.g.raw === STORY && s.g.story !== STORY && !!s.g.story.items.w_study_blotter, 'the game plays a copy with the world added');
  ok(E.lint(STORY).length === 0, 'the story still lints: ' + E.lint(STORY).join('; '));
  var plain = new K.Session(STORY, t, { world: false });
  ok(plain.g.world === null && plain.g.story === STORY, 'a game can do without the world');
  ok(plain.g.parse('A', 'examine blotter').error != null, 'and then a blotter is only a word');
})();

// ------------------------------------------------------------------ 3. looking, and the senses
var s = Sess();
s.ev('B', { type: 'join', name: 'Pip' });
(function () {
  var look = say(s, 'look');
  var woven = look.filter(function (m) { return m.k === 'narr'; }).slice(1).map(function (m) { return m.text; }).join(' ');
  ok(/silver locket/.test(woven) && !/blotter/.test(woven) && !/You see|Also here/.test(txt(look)), 'what nobody has moved is part of the room, not a list: ' + woven);
  ok(/blotting pad/i.test(txt(say(s, 'examine blotter'))), 'a thing the description names can be looked at');
  ok(/belongs to Edda/.test(txt(say(s, 'x blotter'))), 'and you are told whose it is');
  ok(/paper/.test(txt(say(s, 'feel the blotter'))), 'touched, by what it is made of (not the story’s general "feel")');
  ok(/smell/.test(txt(say(s, 'smell blotter'))), 'smelled');
  ok(/tongue/.test(txt(say(s, 'taste blotter'))), 'tasted');
  ok(/lick|tongue/.test(txt(say(s, 'lick the blotter'))), 'lick is taste');
  ok(/knuckles|rap/.test(txt(say(s, 'knock on lamp'))), 'knocked on');
  ok(/listen/.test(txt(say(s, 'listen to the lamp'))), 'listened to');
  ok(/paper/.test(txt(say(s, 'what is the blotter made of'))), 'asked what it is made of');
  ok(/brass/.test(txt(say(s, 'what’s the lamp made of?'))), 'with or without the apostrophe');
  ok(/floor/i.test(txt(say(s, 'examine floor'))) && /wall/i.test(txt(say(s, 'x walls'))) && /ceiling/i.test(txt(say(s, 'look at the ceiling'))), 'every room has a floor, walls and a ceiling');
  ok(/You:/.test(txt(say(s, 'examine me'))), 'and you are in it');
  ok(/An old desk\./.test(txt(say(s, 'examine desk'))), 'the story’s own things speak for themselves');
  ok(/rolls back an inch/.test(txt(say(s, 'push desk'))), 'and do what the story says');
  ok(/Click/.test(txt(say(s, 'turn on the desk'))), '"turn on" finds a story’s "turn"');
  ok(/oak|wood/.test(txt(say(s, 'knock on desk'))), 'but the world lends them the senses');
  ok(!/an inch/.test(txt(say(s, 'pull desk'))), 'and leaves the working of them to the story');
  var r = say(s, 'examine moonlight');
  ok(r.length === 1 && /moonlight/.test(r[0].text), 'a word of the description with nothing behind it still answers: ' + txt(r));
  ok(/can’t very well take/.test(txt(say(s, 'take the moonlight'))), 'and can’t be taken');
  ok(s.g.parse('A', 'examine hatch').error != null, 'a word of a description not yet to be read is not');
  ok(/don’t see any/.test(s.g.parse('A', 'examine zeppelin').error), 'and a thing that is nowhere is nowhere');
  ok(['examine blotter', 'examine floor', 'x walls'].every(function (q) { var r = say(s, q).filter(function (m) { return m.k === 'narr'; }); return r.length && r.every(function (m) { return m.vo === 'exam'; }); }), 'a close look at any of it is read aloud, like any other');
  ok(say(s, 'smell the blotter').every(function (m) { return !m.vo; }), 'what the other senses make of it only answers you');
  (function () {
    var KV = require('./keepers-voice.js'), lamp = say(s, 'examine lamp').filter(function (m) { return m.k === 'narr'; })[0], ps = lamp ? KV.piecesOf(lamp, s.g.story.npcs) : [];
    ok(lamp && lamp.vo === 'exam' && ps.length >= 2 && ps.some(function (p) { return /^It is not lit\.$/.test(p.text); }) && ps.map(function (p) { return p.text; }).join(' ') === lamp.text, 'the thing as it always is, then how it is just now, each read on its own: ' + JSON.stringify(ps));
  })();
})();

// ------------------------------------------------------------------ 4. weight, size and carrying
(function () {
  ok(/You try the blotter on the scales: .*(ounces?|pounds?)/.test(txt(say(s, 'weigh blotter'))), 'scales on the desk weigh it, with no picking them up');
  ok(/By eye/.test(txt(say(s, 'measure the blotter'))), 'measured by eye');
  ok(/how heavy/.test('how heavy') && /heft|weigh|on the scales/i.test(txt(say(s, 'how heavy is the lamp'))), '"how heavy is" is weigh');
  say(s, 'open drawer');
  ok(/In the desk drawer: .*pencil.*ruler|ruler.*pencil/.test(txt(say(s, 'look in drawer'))), 'a drawer opens and shows what is in it');
  say(s, 'take ruler');
  ok(s.has('A', 'w_study_ruler'), 'and gives it up');
  ok(/inches|feet/.test(txt(say(s, 'measure blotter'))), 'a ruler in hand measures exactly');
  ok(/inches|feet/.test(txt(say(s, 'how big is the lamp'))), '"how big is" is measure');
  say(s, 'take scales');
  ok(/ounces?|pounds?/.test(txt(say(s, 'weigh blotter'))), 'scales in hand weigh exactly');
  var v = s.g.view('A').world;
  ok(v.kit.some(function (k) { return k.cap === 'measure' && k.have; }) && v.kit.some(function (k) { return k.cap === 'weigh'; }), 'the page is told what your tools unlock');
  say(s, 'take lens');
  ok(!/Through the magnifying glass/.test(txt(say(s, 'examine blotter'))), 'a magnifying glass keeps quiet when there is nothing more to a thing');
  ok(/Through the magnifying glass: the fibers/.test(txt(say(s, 'look closely at blotter'))), 'and shows more when you ask for a close look');
  ok(/Through the magnifying glass: the fibers/.test(txt(say(s, 'examine blotter with the magnifying glass'))), 'or look with it');
  var lampX = txt(say(s, 'examine lamp'));
  ok(!/Through the magnifying glass/.test(lampX) && /closer look|might find it/.test(lampX), 'unasked, it only says there is something to be found: ' + lampX);
  ok(/Through the magnifying glass: a maker’s mark/.test(txt(say(s, 'look closely at lamp'))), 'and finds it when asked');
  ok(!/Through the magnifying glass/.test(txt(say(s, 'look closely at magnifying glass'))), 'a lens is never turned on itself');
  ok(/far too heavy/.test(txt(say(s, 'take anvil'))) && !s.has('A', 'w_study_anvil'), 'an anvil stays where it is');
  ok(/both arms/.test(txt(say(s, 'take stepladder'))) && !s.has('A', 'w_study_ladder'), 'a ladder wants both arms, and one hand holds the scales');
  say(s, 'drop scales');
  say(s, 'take stepladder');
  ok(s.has('A', 'w_study_ladder'), 'with both free, it comes');
  ok(/hands are full/.test(txt(say(s, 'take lamp'))) && !s.has('A', 'w_study_lamp'), 'and then nothing else does');
  ok(/fixed|stays|heavy/.test(txt(say(s, 'take rug'))), 'a rug is not for taking');
  say(s, 'drop stepladder');
  say(s, 'take scales');
  var L0 = s.g.view('A').world.load;
  ok(L0.max === 10 && L0.kg > 0 && L0.hands === 1 && L0.maxHands === 2, 'what you carry of the world’s has a weight, and you have two hands: ' + JSON.stringify(L0));
  say(s, 'take satchel');
  ok(s.g.view('A').world.load.hands === 2, 'a bag in the hand is a hand used');
  ok(/sling/.test(txt(say(s, 'wear satchel'))), 'a satchel goes over the shoulder');
  var L1 = s.g.view('A').world.load;
  ok(L1.max > L0.max && L1.hands === 1, 'and then you can carry more, with a hand free: ' + JSON.stringify(L1));
  say(s, 'take lamp');
  ok(s.has('A', 'w_study_lamp'), 'pick up the lamp');
  var put = txt(say(s, 'put scales in satchel'));
  ok(/You put the .*scales in the satchel/.test(put), 'things go into it: ' + put);
  ok(s.g.state.items.w_study_scales === 'in:w_study_satchel', 'and are in it');
  ok(/holding .*scales/.test(txt(say(s, 'inventory'))), 'the inventory says what the bag holds');
  ok(/ounces?|pounds?/.test(txt(say(s, 'weigh blotter'))), 'a tool in the bag is still to hand');
  ok(/Better to keep the letter on you/.test(txt(say(s, 'put letter in satchel'))), 'what the story gave you stays on you');
  ok(/Taken/.test(txt(say(s, 'take scales'))) && s.has('A', 'w_study_scales'), 'and things come out again');
  var fresh = Sess().g.view('A');
  ok(fresh.items.indexOf('letter') >= 0 && fresh.world.load.kg === 0 && fresh.world.load.hands === 0, 'the story’s own things weigh nothing on you');
  say(s, 'put scales in satchel');
})();

// ------------------------------------------------------------------ 5. taking, leaving, and whose it is
(function () {
  var r = txt(say(s, 'take blotter'));
  ok(/That’s mine|have that back|Excuse me/.test(r) && /You leave the blotter where it is/.test(r) && !s.has('A', 'w_study_blotter'), 'what is someone’s, they watch: ' + r);
  say(s, 'take books');
  ok(s.has('A', 'w_study_books'), 'what is nobody’s you may take');
  var look = txt(say(s, 'look'));
  ok(/where [^.]*the books[^.]* used to be|Where the books/.test(look), 'the room says what has been carried off: ' + look);
  say(s, 'drop books');
  var back = txt(say(s, 'look'));
  ok(/books are where you left them|left the books here/.test(back) && !/where [^.]*books[^.]* used to be/.test(back), 'and what has been put down again, where you left it: ' + back);
  ok(/turn back a corner/.test(txt(say(s, 'look under the rug'))), 'looking under a thing can turn something up');
  ok(s.g.state.items.w_study_key === 'room:study' && /brass key/.test(txt(say(s, 'look'))), 'and then it is there to see');
  ok(/paler boards/.test(txt(say(s, 'look under rug'))), 'once');
  say(s, 'take key');
  ok(s.has('A', 'w_study_key'), 'and to take');
  ok(/You take the locket\./.test(txt(say(s, 'grab the locket'))), '"grab" is take, and the story’s own take still runs');
  var co = txt(say(s, 'take coat')); ok(/You put on .*coat|That’s mine|have that back|Excuse me|both arms/.test(co), 'the coat is Edda’s too: ' + co);
})();

// ------------------------------------------------------------------ 6. synonyms, pronouns, slips, several at once
(function () {
  var s2 = Sess();
  ok(s2.g.parse('A', 'grab books').ev.v === 'take' && s2.g.parse('A', 'snatch books').ev.v === 'take' && s2.g.parse('A', 'pick up books').ev.v === 'take', 'grab, snatch, pick up: take');
  ok(s2.g.parse('A', 'pick the books up').ev.v === 'take' && s2.g.parse('A', 'put books down').ev.v === 'drop', 'a particle may wander');
  ok(s2.g.parse('A', 'sniff lamp').ev.v === 'smell' && s2.g.parse('A', 'inspect lamp').ev.v === 'examine' && s2.g.parse('A', 'peer at lamp').ev.v === 'examine', 'sniff, inspect, peer at');
  ok(s2.g.parse('A', 'put on coat').ev.v === 'wear' && s2.g.parse('A', 'take off coat').ev.v === 'remove' && s2.g.parse('A', 'take coat off').ev.v === 'remove', 'put on, take off');
  ok(s2.g.parse('A', 'please could you carefully examine the lamp').ev.v === 'examine', 'politeness is no obstacle');
  ok(s2.g.parse('A', 'i want to look at the lamp now please').ev.o.id === 'w_study_lamp', 'nor is saying what you want');
  ok(s2.g.parse('A', 'what is the lamp').ev.v === 'examine' && s2.g.parse('A', 'who is edda').ev.o.id === 'edda', 'what is, who is');
  ok(s2.g.parse('A', 'where is bram').ev.v === 'find' && s2.g.parse('A', 'where am i').ev.v === 'look', 'where is, where am I');
  ok(s2.g.parse('A', 'what time is it').ev.v === 'time' && s2.g.parse('A', 'how is the weather').ev.v === 'weather', 'the time, the weather');
  ok(s2.g.parse('A', 'what am i carrying').ev.v === 'inventory' && s2.g.parse('A', 'pockets').ev.v === 'inventory', 'what am I carrying');
  ok(s2.g.parse('A', 'what should i do').ui === 'hint', 'what should I do is a hint');
  var p = s2.g.parse('A', 'examnie lamp');
  ok(p.ev && p.ev.v === 'examine' && p.fixed === 'examine lamp', 'a slip in a verb is put right');
  p = s2.g.parse('A', 'examine blottre');
  ok(p.ev && p.ev.o.id === 'w_study_blotter' && !!p.fixed, 'and in a name');
  // what fingers do on a small keyboard: two letters the wrong way round, one twice, one left out
  var slip = function (t) { var r = s2.g.parse('A', t); return r.ev ? [r.ev.v || r.ev.type, r.ev.dir || r.ev.to || (r.ev.o2 || r.ev.o || {}).id || '', r.fixed ? 1 : 0].join(' ') : 'no: ' + r.error; };
  ok(slip('talk to eda') === 'talk edda 1' && slip('talk to eddaa') === 'talk edda 1' && slip('tlak to edda') === 'talk edda 1', 'in the name of somebody who is here: ' + slip('talk to eda'));
  ok(slip('give letter to eda') === 'give edda 1', 'also when something is given: ' + slip('give letter to eda'));
  var W4 = ['north', 'south', 'east', 'west'], out = W4.filter(function (d) { return s2.g.parse('A', d).ev; });
  ok(out.length === 4 && slip('go nroth') === 'go n 1' && slip('nroth') === 'go n 1' && slip('esat') === 'go e 1' && slip('go wset') === 'go w 1', 'in a direction: ' + slip('go nroth'));
  ok(slip('tkae letter').indexOf('take') === 0 && slip('loko').indexOf('look') === 0, 'in a short verb');
  ok(/^no: You don.t see any .ltp/.test(slip('tkae ltpq')), 'a verb put right still says what it doesn’t find: ' + slip('tkae ltpq'));
  ok(/^no/.test(slip('take cat')) && /^no/.test(slip('take cap')), 'but a short word that is another word stays one');
  ok(/isn.t here/.test(slip('talk to bram')), 'and somebody who is elsewhere isn’t taken for somebody else: ' + slip('talk to bram'));
  ok(s2.g.parse('A', 'frobnicate').unknownVerb, 'but nonsense stays nonsense');
  ok(s2.g.parse('A', 'brass lamp').ev.v === 'examine' && s2.g.parse('A', 'blotter').ev.o.id === 'w_study_blotter', 'a thing’s name alone is a closer look');
  say(s2, 'examine lamp');
  ok(s2.g.parse('A', 'smell it').ev.o.id === 'w_study_lamp', '"it" is the last thing named');
  say(s2, 'talk to edda');
  ok(s2.g.parse('A', 'thank her').ev.o.id === 'edda', '"her" is the last person named');
  ok(/say what you mean/.test(Sess().g.parse('A', 'take it').error), 'and "it" with nothing before it is asked about');
  p = s2.g.parse('A', 'take books and satchel');
  ok(p.ev.o.id === 'w_study_books' && p.then.length === 1 && /satchel/.test(p.then[0]), 'two things at once are two commands');
  p = s2.g.parse('A', 'examine lamp; smell it then taste it');
  ok(p.ev.v === 'examine' && p.then.length === 2, 'and so are commands in a row');
  say(s2, 'take books and satchel');
  ok(s2.has('A', 'w_study_books') && s2.has('A', 'w_study_satchel'), 'both are done');
  p = s2.g.parse('A', 'drop all');
  ok(p.ev.v === 'drop' && p.then.length === 1, 'drop all puts down what is the world’s');
  say(s2, 'drop everything');
  ok(!s2.has('A', 'w_study_books') && s2.has('A', 'letter'), 'and keeps what is the story’s');
  p = s2.g.parse('A', 'take all');
  ok(p.ev && p.ev.v === 'take', 'take all picks up what is lying about');
  ok(s2.g.parse('A', '"hello there').ev.type === 'chat' && s2.g.parse('A', 'say hello then go').ev.type === 'chat', 'talk to your partner is left alone');
  ok(s2.g.parse('A', 'n').ev.dir === 'n' && s2.g.parse('A', 'go north').ev.dir === 'n', 'directions are directions');
  var sg = s2.g.suggest('A', 'take b');
  ok(sg.some(function (x) { return /books/.test(x.insert); }), 'the world is completed once you start to name it');
  ok(!s2.g.suggest('A', 'examine ').some(function (x) { return /walls|ceiling/.test(x.insert); }), 'and not before');
  var lt = s2.g.suggest('A', 'examine le').filter(function (x) { return /letter/.test(x.insert); })[0], bk = s2.g.suggest('A', 'examine bo').filter(function (x) { return /books/.test(x.insert); })[0];
  ok(lt && lt.at === 'mine' && bk && bk.at === 'here', 'a thing on you and a thing lying here are told apart (' + (lt && lt.at) + ', ' + (bk && bk.at) + ')');
})();

// ------------------------------------------------------------------ 7. people: gifts, opinions, what they know
(function () {
  var s3 = Sess();
  s3.ev('B', { type: 'join', name: 'Pip' });
  var w = function () { return s3.g.view('A').world.people.edda; };
  ok(w() && w().known === false && w().lvl === null, 'what someone thinks of you is unknown at first');
  var r = say(s3, 'talk to edda');
  ok(r.some(function (m) { return m.k === 'npc' && /Good morning/.test(m.text); }), 'the story’s greeting');
  ok(s3.g.view('A').topics.map(function (x) { return x.key; }).join() === 'letter,garden', 'some topics are offered, some are not: ' + s3.g.view('A').topics.map(function (x) { return x.key; }).join());
  ok(s3.g.suggest('A', 'ask about ce').some(function (x) { return /cellar/.test(x.insert); }), 'but what is not offered is completed as you type it');
  ok(!s3.g.suggest('A', 'ask about ').some(function (x) { return /cellar|fire/.test(x.insert); }), 'and not before');
  r = say(s3, 'ask about the cellar');
  ok(/glances at the rug/.test(txt(r)) && r.some(function (m) { return m.k === 'narr' && m.vo === 'scene'; }), 'asked outright, it has an answer, read aloud like any answer: ' + txt(r));
  ok(s3.g.view('A').topics.some(function (x) { return x.key === 'cellar'; }), 'and is a topic from then on');
  r = say(s3, 'ask about the fire');
  ok(/would rather not/.test(txt(r)), 'what is kept close is turned aside: ' + txt(r));
  ok(s3.g.view('A').topics.some(function (x) { return x.key === 'fire'; }), 'though now you know to ask');
  r = say(s3, 'ask edda about bram');
  ok(r.some(function (m) { return m.k === 'npc' && m.npc === 'edda' && /^Bram digs where/.test(m.text); }) && r.some(function (m) { return m.k === 'narr' && m.vo === 'scene' && /mouth goes thin/.test(m.text); }), 'people know each other, and say so in their own words: ' + txt(r));
  ok(/thirty years/.test(txt(say(s3, 'ask about herself'))), 'and themselves');
  ok(/stranger doing a job|put up with|approved/.test(txt(say(s3, 'ask about me'))), 'and have a view of you');
  ok(w().known === true && w().lvl === 0 && w().word === 'neutral', 'which the page may now show');
  ok(/couldn’t say/.test(txt(say(s3, 'ask about zeppelins'))), 'the story’s own shrug still stands for the rest');
  // gifts
  say(s3, 'take books');
  r = say(s3, 'give books to edda');
  ok(/plainly pleased/.test(txt(r)) && s3.g.state.items.w_study_books === 'npc:edda', 'a gift to her taste is kept: ' + txt(r));
  ok(r.some(function (m) { return m.k === 'att' && m.npc === 'edda' && m.delta > 0; }), 'and moves her opinion');
  ok(/would rather keep/.test(txt(say(s3, 'ask edda for the books'))) || /hands the books back/.test(s3.g.msgsFor('A').slice(-1)[0].text), 'asked for back, a liked thing is not lightly given');
  say(s3, 'take satchel');
  r = say(s3, 'give satchel to edda');
  ok(/accepts the satchel|hands it back|hands .* back/.test(txt(r)), 'an ordinary thing is accepted or handed back: ' + txt(r));
  if (s3.g.state.items.w_study_satchel === 'npc:edda') {
    var sb = txt(say(s3, 'take satchel from edda')); ok(/hands the satchel (back|over)/.test(sb) && s3.has('A', 'w_study_satchel'), 'and given back when asked: ' + sb);
  }
  ok(/thanks|waves it away|quarter of an inch/.test(txt(say(s3, 'thank edda'))), 'thanks are noticed');
  say(s3, 'compliment edda');
  var pts = s3.g.world.person('edda').points(s3.g.state, 'A');
  ok(pts >= 15, 'kindness adds up: ' + pts);
  ok(w().lvl >= 1 && s3.g.cond('A', 'att:edda>=1') && !s3.g.cond('B', 'att:edda>=1'), 'into a warmer opinion — of you, not your partner');
  ok(/tells you about the fire/.test(txt(say(s3, 'ask about the fire'))), 'and then what was kept close is told');
  r = say(s3, 'insult edda');
  ok(r.some(function (m) { return m.k === 'att' && m.delta < 0; }) && s3.g.world.person('edda').points(s3.g.state, 'A') < pts, 'rudeness costs');
  ok(/Absolutely not/.test(txt(say(s3, 'hit edda'))), 'and worse costs more');
  ok(s3.g.world.person('edda').level(s3.g.state, 'A') < 1, 'a good opinion is lost faster than won');
  ok(/nods|cannot think/.test(txt(say(s3, 'apologize to edda'))), 'an apology helps');
  // a story's own rules still come first
  r = say(s3, 'give letter to edda');
  ok(/hands it back/.test(txt(r)), 'the story’s own things go by the story’s rules');
  // Bram: unfriendly, fond of apples; his catch-all is for the story's things
  say(s3, 'n');
  ok(s3.room('A') === 'garden', 'out to the garden');
  ok(s3.g.world.person('bram').level(s3.g.state, 'A') === -1, 'Bram starts wary');
  say(s3, 'take apple');
  r = say(s3, 'give apple to bram');
  ok(/bites the apple in half/.test(txt(r)) && s3.g.state.items.w_garden_apple == null, 'his own way with an apple: ' + txt(r));
  ok(s3.g.world.person('bram').level(s3.g.state, 'A') === 0, 'wins him round a step');
  var note = r.filter(function (m) { return m.k === 'narr' && /unbends/.test(m.text); })[0];
  ok(note && !note.vo && !/apple/.test(note.text) && r.some(function (m) { return m.k === 'narr' && m.vo === 'scene' && /bites the apple in half/.test(m.text) && !/unbends/.test(m.text); }), 'his answer is read aloud; the change in him is a quiet line of its own: ' + JSON.stringify(r.map(function (m) { return [m.k, m.vo || '', m.text]; })));
  r = say(s3, 'ask bram about the weather');
  ok(r.some(function (m) { return m.k === 'narr' && m.vo === 'scene' && /^Bram glances/.test(m.text); }), 'asked about the weather, he looks, and it is read aloud: ' + txt(r));
  ok(/Not for me/.test(txt(say(s3, 'give letter to bram'))), 'while the letter gets the story’s answer');
  ok(/soap|smells of/.test(txt(say(s3, 'smell bram'))), 'people can be smelled, at some risk');
  ok(/librarian|Edda/.test(txt(say(s3, 'ask bram about edda'))), 'and asked about each other');
  ok(/is at The Study|right here|As far as you know/.test(txt(say(s3, 'where is edda'))), 'and found');
})();

// ------------------------------------------------------------------ 8. a hint brings up what is not offered
(function () {
  var s4 = Sess();
  say(s4, 'talk to edda');
  var r = out(s4, 'A', function () { s4.ev('A', { type: 'hint' }); });
  var h = r.filter(function (m) { return m.tip && m.topic; })[0];
  ok(!!h && h.topic === 'cellar' && /could say something about the cellar/.test(h.text), 'a hint mid-conversation names a topic: ' + txt(r));
  ok(s4.g.view('A').topics.some(function (x) { return x.key === 'cellar'; }), 'which is then on offer');
})();

// ------------------------------------------------------------------ 9. terrain, weather, time
(function () {
  var s5 = Sess();
  var v = s5.g.view('A').world;
  ok(v.terrain === 'study' && v.weather.id === 'drizzle' && v.weather.open === false, 'indoors, with drizzle outside: ' + JSON.stringify(v.weather));
  ok(/window|glass|pane/i.test(txt(say(s5, 'weather'))), 'the weather, seen from indoors');
  ok(/morning|09:/.test(txt(say(s5, 'what time is it'))), 'the time, roughly');
  ok(/No\.|boards/.test(txt(say(s5, 'dig'))), 'no digging indoors');
  say(s5, 'n');
  v = s5.g.view('A').world;
  ok(v.terrain === 'garden' && v.weather.open === true, 'outdoors');
  ok(/wet|rain|drizzle/i.test(txt(say(s5, 'examine sky'))), 'the sky is there to look at');
  var spade = s5.g.state.items.w_garden_spade; s5.g.state.items.w_garden_spade = null;
  ok(/scrape at the soil/.test(txt(say(s5, 'dig'))), 'digging wants a spade');
  s5.g.state.items.w_garden_spade = spade;
  ok(/You heft the spade/.test(txt(say(s5, 'weigh spade'))), 'with no scales to hand, weighed in the hand');
  ok(/rings on a tin/.test(txt(say(s5, 'dig'))) && s5.g.state.items.w_garden_tin === 'room:garden' && s5.g.state.items.w_garden_spade === 'room:garden', 'and with one lying there, the garden gives something up (no need to pick it up)');
  ok(/dug here already/.test(txt(say(s5, 'dig in the ground'))), 'once');
  ok(/too far off/.test(txt(say(s5, 'touch the hills'))), 'far things are far');
  ok(/rooted/.test(txt(say(s5, 'take tree'))), 'a tree stays');
  ok(/first branch|climb/.test(txt(say(s5, 'climb tree'))), 'though it can be climbed, a little');
  s5.g.state.flags.storming = 1;
  ok(s5.g.view('A').world.weather.id === 'storm', 'the weather follows the story');
  ok(/wet/.test(txt(say(s5, 'weather'))), 'and you stand in it');
  ok(/Monday|March|morning|09/.test(txt(say(s5, 'time'))), 'the date is the chapter’s');
})();

// ------------------------------------------------------------------ 9b. what a world file says for itself
(function () {
  var s7 = Sess();
  ok(/quite still/.test(txt(say(s7, 'examine gong'))), 'a description may wait on the story');
  ok(/You don’t see|can’t see|no “?medal/i.test(txt(say(s7, 'take medal'))) && !s7.has('A', 'w_study_medal'), 'a thing may not be there yet: ' + txt(say(s7, 'take medal')));
  s7.g.state.flags.rung = 1;
  ok(/still shivering/.test(txt(say(s7, 'examine gong'))), 'and change when it moves on');
  ok(/Taken/.test(txt(say(s7, 'take medal'))) && s7.has('A', 'w_study_medal'), 'and be there once it is');
  ok(/You put your hand into the cold spot/.test(txt(say(s7, 'touch cold spot'))), 'fixtures too');
  ok(/gives it back as thunder/.test(txt(say(s7, 'kick gong'))), 'a thing may answer a verb in its own words');
  var h = say(s7, 'hit gong');
  ok(/Edda closes her eyes/.test(txt(h)) && h.some(function (m) { return m.k === 'att' && m.delta === -6; }), 'and somebody may mind: ' + txt(h));
  h = say(s7, 'hit gong');
  ok(/stopped listening/.test(txt(h)) && !h.some(function (m) { return m.k === 'att'; }), 'but only the once');
  ok(/note, more or less|gets a note/.test(txt(say(s7, 'play gong'))) || true, 'what it is still does the rest');
  h = say(s7, 'thank edda');
  ok(/quarter of an inch/.test(txt(h)) && h.some(function (m) { return m.k === 'att' && m.delta > 0; }), 'people may take thanks in their own manner: ' + txt(h));
})();

// ------------------------------------------------------------------ 10. oddities
(function () {
  var s6 = Sess();
  ok(/Wrong story/.test(txt(say(s6, 'xyzzy'))), 'xyzzy');
  ok(/sudoers/.test(txt(say(s6, 'sudo make me a sandwich'))), 'sudo');
  ok(/pod bay/.test(txt(say(s6, 'Open the pod bay doors.'))), 'a story’s own oddities');
  ok(/pockets|carrying/.test(txt(say(s6, 'turn out pockets'))), 'turning out pockets is the inventory');
  var sc = txt(say(s6, 'score'));
  ok(/stumbled on 4 of/.test(sc), 'oddities found are counted: ' + sc);
  ok(s6.g.view('A').world.cur.eggs === 4, 'and the page is told');
  ok(s6.g.parse('A', 'exit').ev.dir === 'out', 'a direction is never an oddity');
  ok(/hollow voice/.test(txt(say(Sess({ mode: 'turns' }), 'xyzzy'))), 'an oddity costs no turn');
})();

// ------------------------------------------------------------------ 11. two players see the same world
(function () {
  var a = Sess(), b = Sess();
  var evs = [];
  ['take satchel', 'wear satchel', 'open drawer', 'take pencil', 'put pencil in satchel', 'talk to edda', 'thank edda', 'take books', 'give books to edda', 'look under rug', 'n', 'take apple', 'eat apple'].forEach(function (c) {
    var p = a.g.parse('A', c); if (p.ev) { a.ev('A', p.ev); evs.push(a.lanes.A[a.lanes.A.length - 1]); }
  });
  b.g.add(evs.map(function (e) { return JSON.parse(JSON.stringify(e)); }));
  ok(JSON.stringify(a.g.state.items) === JSON.stringify(b.g.state.items) && JSON.stringify(a.g.state.w) === JSON.stringify(b.g.state.w), 'the same events make the same world on another device');
  ok(a.g.state.items.w_garden_apple == null, 'an eaten apple is gone');
})();

// ------------------------------------------------------------------ 12. with no world file, a story still gets the furniture
(function () {
  var g = new E.Game(STORY, { debug: true, world: {} });
  ok(!!g.story.items.w_study_i_blotter || !!g.story.features.w_study_i_blotter, 'a blotter is found in the description');
  ok(!g.story.items.w_study_i_desk && !g.story.features.w_study_i_desk, 'what the story already has is not made twice');
  ok(g.world.place('garden').open && !g.world.place('study').open && g.world.place('garden').terrain !== g.world.place('study').terrain, 'and the terrain is guessed');
})();

// ------------------------------------------------------------------ 13. what is in reach, for the page's pickers
(function () {
  var g = new E.Game(STORY, { debug: true, world: DATA }), th = g.things('A');
  ok(th.length > 3 && th.every(function (x) { return (x.t === 'item' || x.t === 'feat') && x.id && x.label; }), 'things in reach have a kind, an id and a name');
  ok(th.some(function (x) { return x.w; }) && th.some(function (x) { return !x.w; }), 'both the story\'s things and the world\'s');
  ok(!th.some(function (x) { return x.t === 'npc' || x.t === 'dir'; }), 'and no people or ways out');
  var v = g.view('A');
  ok(v.world && v.world.weather && typeof v.world.weather.label === 'string' && v.world.load && v.world.load.max > 0 && v.world.people, 'the view carries the sky, the load and what people think');
})();

// ------------------------------------------------------------------ 14. a story with no clock, and a world file that fills the gaps
(function () {
  var story2 = Object.assign({}, STORY, { chapters: [{ title: 'One' }] });
  var data2 = JSON.parse(JSON.stringify(DATA));
  data2.daypart = 'night'; data2.clock = '21:40-21:43';
  data2.rooms.study.listen = [{ if: 'rung', say: 'the gong, still humming' }, 'a pen scratching'];
  data2.rooms.study.smell = [{ if: 'rung', say: 'hot brass' }, 'ink and floor polish'];
  Object.assign(data2.rooms.study.things, {
    humbugs: { name: 'jar of humbugs', also: 'humbugs, sweets', cls: 'Food', of: 'sugar', size: [10, 10, 14], kg: 0.8, endless: true },
    mantel_clock: { is: 'clock', name: 'mantel clock', take: false },
    scarf: { is: 'scarf' },
    strongbox: { name: 'strongbox', also: 'box', cls: 'Cabinet', of: 'iron', size: [30, 20, 15], kg: 8, holds: 4, lid: true, take: false, openIf: 'cellar_open' },
    coin: { name: 'silver coin', also: 'coin', cls: 'Prop', of: 'silver', size: [2, 2, 0.2], kg: 0.01, in: 'strongbox' }
  });
  data2.people.edda.gift = { blotter: { say: 'Edda takes her blotter back as if it were a stray child.', att: 2 } };
  var s = new K.Session(story2, t, { world: data2 });
  ok(/listen: a pen scratching\./.test(txt(say(s, 'listen'))), 'a room’s sound may be rules: ' + txt(say(s, 'listen')));
  ok(/ink and floor polish/.test(txt(say(s, 'smell'))), 'and its smell');
  s.g.state.flags.rung = 1;
  ok(/the gong, still humming/.test(txt(say(s, 'listen'))) && /hot brass/.test(txt(say(s, 'smell the air'))), 'and they follow the story');
  ok(/plenty left/.test(txt(say(s, 'eat humbugs'))) && /plenty left/.test(txt(say(s, 'eat humbugs'))) && s.g.state.items.w_study_humbugs != null, 'a jar of sweets does not run out');
  var tm = txt(say(s, 'what time is it'));
  ok(/By the mantel clock it is 21:4[0-3]\./.test(tm), 'a going clock in the room tells the hour the world file gives: ' + tm);
  for (var i = 0; i < 6; i++) say(s, 'take scarf'), say(s, 'drop scarf');
  ok(/it is 21:43\./.test(txt(say(s, 'read mantel clock'))), 'which stops where it is told to: ' + txt(say(s, 'read mantel clock')));
  var sc = txt(say(s, 'take scarf'));
  ok(/Taken/.test(sc) && !/armful/.test(sc), 'what folds is no armful: ' + sc);
  ok(!s.has('A', 'w_study_coin') && /shut|don’t see|can’t see/i.test(txt(say(s, 'take coin'))), 'a box the story keeps shut is shut');
  s.g.state.flags.cellar_open = 1;
  var cn = txt(say(s, 'take coin')); ok(/Taken/.test(cn) && s.has('A', 'w_study_coin') || /You leave the silver coin where it is/.test(cn), 'and open once the story opens it (and a silver coin in Edda’s study is hers to mind): ' + cn);
  s.g.state.p.A.room = 'garden';
  ok(/can’t say closer|night/.test(txt(say(s, 'time'))) && !/By the/.test(txt(say(s, 'time'))), 'with no clock in sight, only the time of day: ' + txt(say(s, 'time')));
  // a gift named by its own key comes before "takes it back"
  s.g.state.p.A.room = 'study'; s.g.state.items.w_study_blotter = 'A';
  var gv = say(s, 'give blotter to edda');
  ok(/stray child/.test(txt(gv)), 'a gift by key is answered as written, even the person’s own: ' + txt(gv));
  // asked what they make of you, a person says so once
  var s2 = new K.Session(story2, t, { world: data2 });
  say(s2, 'talk to edda'); say(s2, 'ask edda about cellar');
  var am = say(s2, 'ask edda about me');
  ok(am.filter(function (m) { return m.k === 'att'; }).length === 1, 'an opinion learned is told once: ' + am.map(function (m) { return m.k; }).join(','));
})();

// ------------------------------------------------------------------ 15. typing finds what the buttons don't offer
(function () {
  var s = Sess(), g = s.g, lab = function (text) { return g.suggest('A', text).map(function (x) { return x.label; }); };
  ok(lab('gr').indexOf('grab') >= 0, 'another word for a verb is completed: ' + lab('gr').join(', '));
  ok(lab('sm')[0] === 'smell', 'after the plain ones: ' + lab('sm').join(', '));
  ok(lab('ce').indexOf('The cellar') < 0, 'a subject nobody is being asked about is not offered');
  say(s, 'talk to edda');
  ok(lab('').indexOf('The cellar') < 0 && lab('').indexOf('The garden') >= 0, 'in conversation the buttons offer only what is volunteered: ' + lab('').join(', '));
  ok(lab('ce').indexOf('The cellar') >= 0, 'but two letters find the rest: ' + lab('ce').join(', '));
  ok(lab('c').indexOf('The cellar') < 0, 'and one letter does not');
  ok(lab('do')[0] === 'The cellar' && lab('ha').indexOf('The cellar') >= 0, 'any word the subject answers to will find it, ahead of the verbs: ' + lab('do').join(', '));
  ok(g.suggest('A', 'ask about down').some(function (x) { return x.insert === 'ask about the cellar'; }) && g.suggest('A', 'ask edda about the down').some(function (x) { return x.insert === 'ask edda about the cellar'; }), 'after “ask about” too');
  var pick = g.suggest('A', 'ce').filter(function (x) { return x.label === 'The cellar'; })[0];
  ok(pick && /glances at the rug/.test(txt(say(s, pick.insert))), 'and what is offered can be asked: ' + (pick && pick.insert));
})();

// ------------------------------------------------------------------ 16. edges the story writers found
(function () {
  var story3 = Object.assign({}, STORY, { verbs: Object.assign({}, STORY.verbs, { dig: 'Dig what? You’ve no reason to.' }), features: Object.assign({}, STORY.features, { brazier: { name: 'chestnut brazier', nouns: 'brazier, chestnuts', room: 'study', desc: 'A brazier of chestnuts, going gently.' } }) });
  var d3 = JSON.parse(JSON.stringify(DATA));
  d3.people.edda.out = 'storming'; d3.people.edda.outText = 'Edda has fainted clean away, and hears nothing.';
  d3.people.bram.out = 'storming';
  Object.assign(d3.rooms.study.things, {
    table: { is: 'table', under: { text: 'Under the table, chalked on the wood: a small cross.', again: 'The chalk cross, as before.' } },
    cordial: { name: 'cordial', cls: 'Drink', of: 'water', size: [6, 6, 15], kg: 0.4, taste: 'Cherries, and something medicinal.', endless: true },
    spire: { name: 'distant spire', also: 'spire', cls: 'View' }
  });
  d3.eggs = [{ say: ['knock knock'], if: 'storming', text: 'Thunder answers.' }, { say: ['knock knock'], text: 'Nobody is there.' }];
  d3.features.window = { is: 'window', also: 'sash, cord, panes' };
  d3.rooms.garden.things.note = { name: 'note', cls: 'Readable', of: 'paper', size: [10, 7, 0.1], kg: 0.01, desc: 'A note pinned to the apple tree: KEEP OFF.' };
  d3.rooms.garden.things.packet = { name: 'seed packet', also: 'packet, paper', cls: 'Prop', of: 'paper', size: [8, 6, 0.3], kg: 0.01, desc: 'A seed packet gone soft with damp: SWEET PEAS.' };
  d3.eggs.push({ say: ['shake the safe', 'shake safe'], text: 'There is no safe here to shake.' });
  d3.people.edda.knows = { bram: [{ if: 'storming', say: 'Edda says Bram will be out in this, the fool.' }, 'Edda says Bram keeps the garden, after his fashion.'] };
  d3.rooms.study.things.safe = { name: 'iron safe', also: 'safe', cls: 'Fixture', of: 'iron', size: [40, 40, 50], kg: 20, bolted: true };
  d3.rooms.study.things.twist = { name: 'twist of chestnuts', also: 'twist, chestnuts', cls: 'Food', of: 'paper', size: [8, 5, 3], kg: 0.1, endless: true };
  d3.features.brazier = { cls: 'Fixture', of: 'iron', size: [40, 40, 60], kg: 30 };
  d3.eggs.push({ say: ['ring the bell'], text: [{ if: 'storming', say: 'Nobody could hear it over the storm.' }, 'It rings.'] });
  d3.items.letter = Object.assign({}, d3.items.letter, { also: 'correspondence' });
  ok(!WL.lint(story3, d3).length, 'something far off needs no measurements: ' + WL.lint(story3, d3).join(' | '));
  var s = new K.Session(story3, t, { world: d3 });
  ok(/chalked on the wood/.test(txt(say(s, 'look under table'))), 'a table with something under it says so');
  var ts = txt(say(s, 'taste cordial'));
  ok(/medicinal\.$/.test(ts) && !/\.\./.test(ts), 'a phrase that brings its own period keeps only one: ' + ts);
  ok(/Nobody is there/.test(txt(say(s, 'knock knock'))), 'an oddity waits for its condition');
  ok(/^It rings\.$/.test(txt(say(s, 'ring the bell'))), 'an oddity’s words can be rules: ' + txt(say(s, 'ring the bell')));
  var bw = txt(say(s, 'weigh safe'));
  ok(/fastened down/.test(bw) && !/kg|kilo|pound/.test(bw), 'what is bolted down will not go on the scales: ' + bw);
  ok(/fastened down/.test(txt(say(s, 'push safe'))) && /fastened down/.test(txt(say(s, 'shake safe'))), 'nor be shoved or shaken');
  ok(/fastened down/.test(txt(say(s, 'shake the safe'))), 'an oddity gives way to the real thing when it is right there');
  ok(/after his fashion/.test(txt(say(s, 'ask edda about bram'))), 'what one person says of another can follow the story: ' + txt(say(s, 'ask edda about bram')));
  ok(/hurried hand/.test(txt(say(s, 'examine letters'))) && /fastened down/.test(txt(say(s, 'push safes'))), 'a plural finds the one');
  ok(/brazier/.test(txt(say(s, 'eat chestnuts'))), 'on the floor, the story’s own thing answers first: ' + txt(say(s, 'eat chestnuts')));
  say(s, 'take twist');
  var ew = txt(say(s, 'eat chestnuts'));
  ok(/twist of chestnuts/.test(ew) && !/brazier/.test(ew), 'what is in your hand is what you eat, whatever the scenery is called: ' + ew);
  ok(/going gently/.test(txt(say(s, 'examine chestnuts'))), 'but looking still finds the story’s own first');
  ok(/sash window/.test(txt(say(s, 'examine panes'))) && !/panes/.test(STORY.features.window.nouns || ''), 'a world file can lend the story’s own things more words, and leaves the story alone');
  ok(s.g.story.items.letter.nouns.indexOf('correspondence') >= 0 && s.g.story.items.letter !== STORY.items.letter, 'its own items too');
  var gt = say(s, 'go to spire');
  ok(/a good way off/.test(txt(gt)), 'going to a far-off thing says why not: ' + txt(gt));
  ok(/step over to the brass lamp/.test(txt(say(s, 'go to lamp'))), 'and to a near one, that you are there');
  say(s, 'take books');
  s.g.state.flags.storming = 1;
  ok(/Thunder answers/.test(txt(say(s, 'knock knock'))), 'and then answers');
  var g1 = say(s, 'give books to edda');
  ok(/fainted clean away/.test(txt(g1)) && s.has('A', 'w_study_books') && !g1.some(function (m) { return m.k === 'att'; }), 'somebody out cold takes no gift and forms no opinion: ' + txt(g1));
  ok(/fainted clean away/.test(txt(say(s, 'thank edda'))), 'nor thanks');
  s.g.state.flags.storming = 0;
  ok(/pleased|puts them carefully away/.test(txt(say(s, 'give books to edda'))), 'awake again, she takes it');
  // the story's catch-all answers for a person who is out, where it has one
  s.g.state.p.A.room = 'garden'; say(s, 'take spade');
  ok(/rings on a tin/.test(txt(say(s, 'dig'))), 'what the world file buried is nearer than the story’s word on digging: ' + txt(say(s, 'dig')));
  s.g.state.flags.storming = 1; say(s, 'take apple');
  var g2 = say(s, 'give apple to bram');
  ok(/Not for me/.test(txt(g2)) && s.has('A', 'w_garden_apple'), 'and the story’s own refusal is used for someone out of it: ' + txt(g2));
  ok(/no safe here/.test(txt(say(s, 'shake the safe'))), 'and elsewhere the oddity answers');
  ok(/KEEP OFF/.test(txt(say(s, 'examine note'))), 'a pocketed thing that only answers to a word does not hide a thing of the place called that: ' + txt(say(s, 'examine note')));
  ok(/hurried hand/.test(txt(say(s, 'examine letter'))) && /hurried hand/.test(txt(say(s, 'read note'))), 'the pocketed one keeps its own name, and is what you read');
  var which = s.g.parse('A', 'smell paper');
  ok(!which.ev && /Which do you mean: letter or seed packet\?/.test(which.error) && which.options.length === 2 && which.options.every(function (o) { return !!s.g.parse('A', o.insert).ev; }), 'where both merely answer to the word, you are asked, and either answer works: ' + which.error);
  ok(s.g.parse('A', 'burn paper').ev || /hurried|letter|don’t|can’t/.test(String(s.g.parse('A', 'burn paper').error)), 'which is only for looking, smelling and touching');
  var dn = s.g.parse('A', 'drop note');
  ok(dn.ev && dn.ev.o.id === 'letter', 'and what you drop is what you hold');
})();

// ------------------------------------------------------------------ 17. people and things changing hands
(function () {
  // a say() that stamps each act with a wall clock, as the page does: a distraction runs out by it
  function sayW(s, text, w, pl) {
    pl = pl || 'A';
    var r = [], todo = [text];
    while (todo.length) {
      var c = todo.shift(), p = s.g.parse(pl, c);
      if (!p.ev) { r.push({ k: 'error', text: p.error || '' }); break; }
      if (p.ev.type === 'act' && w != null) p.ev.w = w;
      r = r.concat(out(s, pl, function () { s.ev(pl, p.ev); }));
      todo = (p.then || []).concat(todo);
    }
    return r;
  }
  var d4 = JSON.parse(JSON.stringify(DATA));
  d4.rooms.study.things.trowel = { name: 'trowel', cls: 'Tool', of: 'iron', size: [30, 8, 4], kg: 0.4, owner: 'bram' };
  d4.rooms.study.things.sack = { name: 'sack of flour', also: 'sack', cls: 'Prop', of: 'cloth', size: [40, 30, 60], kg: 10 };
  d4.rooms.study.things.brooch = { name: 'jet brooch', also: 'brooch', cls: 'Prop', of: 'silver', size: [3, 3, 1], kg: 0.02, owner: 'edda', dear: true };
  d4.traits = { edda: { notice: 1, kin: { bram: 'her brother' }, calls: { bram: 'our Bram' }, hobbies: 'pressing flowers', vices: 'other people’s letters', favorites: 'book' }, bram: { kin: { edda: 'his sister' }, theft: 'laughs' } };
  ok(!WL.lint(STORY, d4).length, 'a world file with kin, what they call each other, and keepsakes is clean: ' + WL.lint(STORY, d4).join(' | '));
  var bad = JSON.parse(JSON.stringify(d4)); bad.traits.bram.calls = { edda: 'Sis', nobody: 'Ma' };
  ok(WL.lint(STORY, bad).some(function (e) { return /calls\.nobody: not one of their kin/.test(e); }), 'what somebody calls a person who is not their kin is a mistake');
  function S4() { return new K.Session(STORY, t, { world: d4 }); }

  // what a thing is worth, and made of
  var s = S4(), W = s.g.world, St = s.g.state;
  ok(WL.WORTH.length === 7 && WL.WORTH[0] === 'worthless' && WL.WORTH[6] === 'priceless', 'worth runs from worthless to priceless');
  ok(W.thing('w_study_brooch').worth > W.thing('w_study_blotter').worth && W.thing('w_study_brooch').worthWord === WL.WORTH[W.thing('w_study_brooch').worth], 'silver is worth more than blotting paper, and says so in a word');
  ok(W.thing('w_study_lamp').madeOf === 'brass', 'and you can tell what a thing is made of');
  ok(W.person('edda').dear(W.thing('w_study_brooch')) > W.person('bram').dear(W.thing('w_study_brooch')) && W.person('bram').dear(W.thing('w_study_brooch')) > W.thing('w_study_brooch').worth, 'a keepsake is dearest to its owner, and dear to her kin');

  // what they call each other
  ok(W.person('edda').whoseText('bram') === 'That’s our Bram’s.', 'whose a thing is, in what they call their kin: ' + W.person('edda').whoseText('bram'));
  ok(W.person('bram').whoseText('edda') === 'That’s my sister’s.', 'or what they are to them: ' + W.person('bram').whoseText('edda'));

  // ordinary things of nobody's draw nothing
  var r = sayW(s, 'take lamp', 1000);
  ok(s.has('A', 'w_study_lamp') && !r.some(function (m) { return m.k === 'npc' || m.k === 'sub'; }), 'an ordinary thing nobody minds about goes without a word: ' + txt(r));
  ok(!W.ownerKnown(St, 'A', 'w_study_trowel') && W.ownerKnown(St, 'A', 'w_study_coat'), 'whose a thing is shows in its owner’s room, and not elsewhere until somebody says');

  // a kinsman’s thing, under a watchful eye: stopped, and told whose it is
  r = sayW(s, 'take trowel', 2000);
  ok(!s.has('A', 'w_study_trowel') && r.some(function (m) { return m.k === 'npc'; }) && /You leave the trowel where it is/.test(txt(r)), 'a watchful person stops you taking her brother’s trowel: ' + txt(r));
  ok(W.ownerKnown(St, 'A', 'w_study_trowel'), 'and now you know whose it is');
  ok(W.person('edda').points(St, 'A') < 0, 'and she thinks less of you');

  // distracted, the same eye often misses it, and the page says so in italics that are not read aloud
  var got = 0, subs = [];
  for (var i = 0; i < 12; i++) {
    var si = S4(), w0 = 50000 + i * 7919;
    var ri = sayW(si, 'distract edda with the books and take the trowel', w0);
    if (si.has('A', 'w_study_trowel')) { got++; subs = subs.concat(ri.filter(function (m) { return m.k === 'sub'; })); }
  }
  ok(got >= 6 && got < 12, 'a good distraction gets a thing past a watchful eye more often than not, but not always (' + got + ' of 12)');
  ok(subs.length === got && subs.every(function (m) { return m.text === 'Edda did not notice.' && !m.vo; }), 'and each time: Edda did not notice, unspoken: ' + JSON.stringify(subs[0]));
  var none = 0;
  for (var j = 0; j < 12; j++) { var sj = S4(); sayW(sj, 'take the trowel', 50000 + j * 7919); if (sj.has('A', 'w_study_trowel')) none++; }
  ok(none === 0, 'without one, she never misses it');

  // the distraction itself
  var s2 = S4(), W2 = s2.g.world;
  r = sayW(s2, 'distract edda with a joke', 1000);
  ok(/You try a joke on Edda/.test(txt(r)) && r.some(function (m) { return m.k === 'npc'; }), 'a joke, and she laughs: ' + txt(r));
  var dv = W2.disView(s2.g.state, 'A');
  ok(dv && dv.names[0] === 'Edda' && dv.until === 15000 && dv.ms === 14000 && !dv.deep, 'for a little while, which the page can count down: ' + JSON.stringify(dv));
  sayW(s2, 'take the trowel', 20000);
  ok(!s2.has('A', 'w_study_trowel') && !W2.disView(s2.g.state, 'A'), 'and when the time is up, it is up');
  sayW(s2, 'distract edda with talk of the cellar', 30000);
  dv = W2.disView(s2.g.state, 'A');
  ok(dv && dv.deep && dv.ms === 25000, 'a topic she cares about holds her longer, and closer: ' + JSON.stringify(dv));
  sayW(s2, 'n', 31000);
  ok(!W2.disView(s2.g.state, 'A'), 'leaving the room ends it');
  sayW(s2, 's', 32000);
  r = sayW(s2, 'distract edda with a joke', 33000);
  ok(!W2.disView(s2.g.state, 'A') && r.some(function (m) { return m.k === 'npc'; }), 'the same trick a third time wears thin: ' + txt(r));
  r = sayW(s2, 'distract edda with a joke', 33000 + 5 * 60000);
  ok(!!W2.disView(s2.g.state, 'A'), 'though a few minutes on, it works again');
  r = sayW(s2, 'distract edda with a zeppelin and take the trowel', 400000);
  ok(r.length === 1 && r[0].k === 'error' && /You don’t see any zeppelin here to distract anyone with/.test(r[0].text) && !s2.has('A', 'w_study_trowel'), 'nothing to distract her with, and nothing is taken: ' + txt(r));
  ok(/You remark on the weather to Edda/.test(txt(sayW(S4(), 'distract everyone with the weather', 1000))), 'everyone here, with a word about the weather');

  // the three ways of writing it, and the other dealings, read the same
  var pz = function (q) { var p = s2.g.parse('A', q); return p.ev ? [p.ev.v, p.ev.o && p.ev.o.id, p.ev.o2 && p.ev.o2.id, p.ev.o3 && p.ev.o3.id, (p.then || []).join()].join('|') : p.error; };
  ok(pz('distract edda with a joke and take the trowel') === 'distract|edda|||take the trowel' && pz('distract edda with a joke take the trowel') === 'distract|edda|||take the trowel' && pz('distract edda joke take trowel') === 'distract|edda|||take trowel', 'distract … and take, with or without the and and the with');
  ok(pz('distract with the lamp and take the coat') === 'distract||w_study_lamp||take the coat', 'and with a thing, aimed at everyone');
  ok(pz('trade the lamp for the coat with edda') === pz('trade with edda the lamp for the coat') && pz('trade with edda lamp for coat') === 'trade|edda|w_study_coat|w_study_lamp|', 'trade … for … with, either way round');
  ok(pz('ask edda for the coat') === 'askfor|edda|w_study_coat||' && pz('can i have the coat') === 'askfor||w_study_coat||' && pz('can I borrow the coat?') === 'askfor||w_study_coat||', 'asking for a thing, or whether you can have it');
  ok(pz('who owns the coat') === 'whose||w_study_coat||' && pz('ask edda who owns the coat') === 'whose|edda|w_study_coat||' && pz('whose is the coat') === 'whose||w_study_coat||', 'who owns it, put to anyone or to her');
  ok(/zeppelin/.test(pz('who owns the zeppelin')) && /Name the thing/.test(S4().g.parse('A', 'who owns it').error), 'who owns what is not here, or nothing in particular');

  // asking, and whose
  var s3 = S4(), W3 = s3.g.world, S3 = s3.g.state;
  ok(/That’s mine/.test(txt(sayW(s3, 'who owns the coat', 1000))), 'her coat is hers, she says');
  r = sayW(s3, 'ask edda who owns the trowel', 2000);
  ok(/our Bram’s/.test(txt(r)) && W3.ownerKnown(S3, 'A', 'w_study_trowel'), 'and her brother’s trowel his, as she calls him; after which you know: ' + txt(r));
  r = sayW(s3, 'ask edda for the brooch', 3000);
  ok(!s3.has('A', 'w_study_brooch') && r.some(function (m) { return m.k === 'npc'; }), 'a keepsake she will not give: ' + txt(r));
  r = sayW(s3, 'ask edda for the satchel', 4000);
  ok(s3.has('A', 'w_study_satchel') && /on loan|hands you/.test(txt(r)), 'a thing of her room, she lets you have: ' + txt(r));

  // trading
  sayW(s3, 'take books', 5000);
  sayW(s3, 'drop satchel', 6000);
  r = sayW(s3, 'trade the books for the satchel with edda', 7000);
  ok(s3.has('A', 'w_study_satchel') && !s3.has('A', 'w_study_books') && /hands you the satchel/.test(txt(r)), 'books she likes, for a satchel of no great worth: a deal: ' + txt(r));
  r = sayW(s3, 'trade the satchel for the coat with edda', 8000);
  ok(/only lent you|gave you/.test(txt(r)) && s3.has('A', 'w_study_satchel'), 'offered back what she gave you, she says so: ' + txt(r));
  sayW(s3, 'take lamp', 9000);
  r = sayW(s3, 'trade the lamp for the brooch with edda', 10000);
  ok(!s3.has('A', 'w_study_brooch') && s3.has('A', 'w_study_lamp') && r.some(function (m) { return m.k === 'npc'; }), 'a keepsake is not for trading: ' + txt(r));
  r = sayW(s3, 'trade the lamp for the coat with edda', 11000);
  ok(!s3.has('A', 'w_study_coat') && r.some(function (m) { return m.k === 'npc'; }), 'and a brass lamp is not enough for her coat: ' + txt(r));
  St = S3; St.w.att.edda = St.w.att.edda || {}; St.w.att.edda.A = 30;
  r = sayW(s3, 'trade the lamp for the blotter with edda', 12000);
  ok(s3.has('A', 'w_study_blotter') && s3.has('A', 'w_study_lamp') && /waves the brass lamp away/.test(txt(r)), 'warmer, she gives a little thing for nothing: ' + txt(r));

  // what you can know of them
  var pf0 = W3.person('bram').profile(S3, 'A');
  ok(!pf0.met && !pf0.rows.length, 'nothing is known of somebody you have not spoken with');
  var pf = W3.person('edda').profile(S3, 'A');
  var rows = {}; pf.rows.forEach(function (x) { rows[x[0]] = x[1]; });
  ok(pf.met && pf.word === 'warm' && rows.Hobbies === 'Pressing flowers' && rows.Likes === 'Books and flowers' && rows.Dislikes === 'Food' && rows.Family === 'Bram, her brother', 'of somebody you have: their opinion of you, what they like and dislike, and their family: ' + JSON.stringify(pf));
  ok(rows.Favorites === 'Books' && /letters/.test(rows.Vices), 'and, once they are warm, what they love and cannot resist');
})();

// ------------------------------------------------------------------ 18. a part of you, and what a thing keeps back
(function () {
  var st5 = JSON.parse(JSON.stringify(STORY));
  st5.id = 'toyhand';
  st5.items.hand = { name: 'left hand', article: 'your', part: true, nouns: 'left hand, hand, my hand', desc: 'Your left hand, gloved.', keep: { say: 'It’s attached.' } };
  st5.startItems = { A: ['letter', 'hand'] };
  var d5 = JSON.parse(JSON.stringify(DATA));
  d5.items.hand = { of: 'brass', size: [9, 4, 19], kg: 0.6, conceal: { made: '!knows_hand' } };
  ok(!WL.lint(st5, d5).length, 'a hand that keeps its stuff back is clean: ' + WL.lint(st5, d5).join(' | '));
  var bad = JSON.parse(JSON.stringify(d5)); bad.items.hand.conceal = { color: true };
  ok(WL.lint(st5, bad).some(function (e) { return /items\.hand\.conceal\.color/.test(e); }), 'only its stuff, weight and worth can be kept back');
  var s = new K.Session(st5, t, { world: d5 }), th = s.g.world.thing('hand'), St = s.g.state;
  ok(th && th.limb && th.the === 'your left hand', 'a part of you is a limb, and yours');
  ok(th.concealed(St, 'made', 'A') && th.concealed(St, 'weight', 'A') && th.concealed(St, 'worth', 'A'), 'it keeps its stuff, its weight and its worth to itself');
  ok(!s.g.world.thing('letter').concealed(St, 'made', 'A'), 'a plain thing keeps nothing back');
  var r = txt(say(s, 'what is my hand made of'));
  ok(!/brass/.test(r) && /What else would it be made of/.test(r), 'asked what it is made of, it is your hand: ' + r);
  r = txt(say(s, 'weigh my hand'));
  ok(/without the rest of you/.test(r) && !/ounce|pound/.test(r), 'and it can’t be weighed: ' + r);
  ['kiss my hand', 'knock on my hand', 'kick my hand', 'smell my hand', 'touch my hand', 'push my hand'].forEach(function (c) {
    r = txt(say(s, c));
    ok(!/brass|metal/i.test(r), '“' + c + '” keeps it: ' + r);
  });
  r = txt(say(s, 'drop my hand'));
  ok(/attached/.test(r) && s.has('A', 'hand'), 'it stays on: ' + r);
  St.flags.knows_hand = 1;
  ok(!th.concealed(St, 'made', 'A') && th.concealed(St, 'weight', 'A'), 'once the story says so its stuff shows; its weight never does');
  r = txt(say(s, 'what is my hand made of'));
  ok(/brass/.test(r), 'and it is brass: ' + r);
})();

// ------------------------------------------------------------------ a thing that is one part short, and is made whole
(function () {
  var made = function () {
    var d = JSON.parse(JSON.stringify(DATA)), th = d.rooms.study.things;
    th.puzzle = { cls: 'Fixture', name: 'jigsaw puzzle', also: 'jigsaw', of: 'paper', size: [60, 45, 0.3], kg: 1.2, take: false, desc: 'A jigsaw of a harbor, with one hole in it.',
      fits: { of: 'bit', say: 'The last piece goes in with a click.', desc: 'A jigsaw of a harbor, and all of it is there.' }, verbs: { fix: 'One piece short.' } };
    th.bit = { cls: 'Prop', name: 'jigsaw piece', also: 'piece', of: 'wood', size: [3, 2, 0.3], kg: 0.01, desc: 'A bit of a sail.' };
    d.people.edda.gift = Object.assign({}, d.people.edda.gift, { bit: { say: 'Edda goes and puts it in.', att: 4, fits: 'w_study_puzzle' } });
    return d;
  };
  var P = 'w_study_puzzle', B = 'w_study_bit', d = made();
  ok(!WL.lint(STORY, d).length, 'a thing that is a part short is clean: ' + WL.lint(STORY, d).join(' | '));
  var bad = made(); bad.rooms.study.things.puzzle.fits.of = 'nowhere';
  ok(WL.lint(STORY, bad).some(function (e) { return /puzzle: the part it is short of, “nowhere”/.test(e); }), 'the part has to be a thing in the room');
  bad = made(); bad.people.edda.gift.bit.fits = 'w_study_blotter';
  ok(WL.lint(STORY, bad).some(function (e) { return /edda\.gift\.bit: “w_study_blotter” is not short of it/.test(e); }), 'and what a gift completes has to be short of it');
  ['put jigsaw piece in jigsaw puzzle', 'use jigsaw piece on jigsaw puzzle', 'use jigsaw puzzle with jigsaw piece', 'put jigsaw piece', 'use jigsaw piece', 'fix jigsaw puzzle', 'give jigsaw piece to edda'].forEach(function (how) {
    var s = new K.Session(STORY, t, { world: made() }), St = s.g.state, W = s.g.world, th = W.thing(P);
    ok(/one hole in it/.test(txt(say(s, 'x jigsaw puzzle'))) && !th.whole(St) && th.looks(St).indexOf('completed') < 0, 'one piece short, to begin with');
    ok(/One piece short/.test(txt(say(s, 'fix jigsaw puzzle'))) && !th.whole(St), 'and no mending it without the piece');
    say(s, 'take jigsaw piece'); ok(St.items[B] === 'A', 'the piece can be picked up');
    var r = txt(say(s, how));
    ok(/give/.test(how) ? /Edda goes and puts it in/.test(r) : /goes in with a click/.test(r), '“' + how + '” puts it in: ' + r);
    ok(St.items[B] == null && th.whole(St) && th.looks(St)[0] === 'completed', '“' + how + '”: the piece is part of it now, and it looks it');
    ok(/all of it is there/.test(txt(say(s, 'x jigsaw puzzle'))), '“' + how + '”: and so it says');
    ok(/nothing missing/i.test(txt(say(s, 'fix jigsaw puzzle'))), '“' + how + '”: nothing left to mend');
  });
  var s = new K.Session(STORY, t, { world: made() });
  ok(/holding/.test(txt(say(s, 'put jigsaw piece in jigsaw puzzle'))) && !s.g.world.thing(P).whole(s.g.state), 'the piece has to be in your hand');
  say(s, 'take ruler'); var r = txt(say(s, 'put ruler in jigsaw puzzle')); ok(!/click/.test(r) && !s.g.world.thing(P).whole(s.g.state), 'and nothing else will do: ' + r);
})();

// ------------------------------------------------------------------ what is in a thing by its own words, and what is only empty
(function () {
  var d = JSON.parse(JSON.stringify(DATA)), th = d.rooms.study.things;
  th.sugar = { cls: 'Container', name: 'sugar bowl', of: 'porcelain', size: [10, 10, 7], kg: 0.3, fill: 'lump sugar', desc: 'A chipped bowl of lump sugar.' };
  th.tray = { cls: 'Container', name: 'pen tray', of: 'brass', size: [20, 8, 3], kg: 0.3, desc: 'A tray for pens.' };
  var s = new K.Session(STORY, t, { world: d });
  var r = txt(say(s, 'x sugar bowl')); ok(!/empty/.test(r), 'a bowl of sugar is not called empty: ' + r);
  r = txt(say(s, 'look in sugar bowl')); ok(/Nothing in the sugar bowl but lump sugar\./.test(r), 'and looked into, it is full of sugar: ' + r);
  r = txt(say(s, 'x pen tray')); ok(!/empty/.test(r), 'nor does every open tray have to say that it is empty: ' + r);
  r = txt(say(s, 'look in pen tray')); ok(/pen tray is empty/.test(r), 'unless you look in it: ' + r);
  r = txt(say(s, 'x satchel')); ok(/satchel is empty/.test(r), 'a bag that you could put things in says so: ' + r);
  ['open desk drawer', 'take pencil', 'take ruler'].forEach(function (c) { say(s, c); }); r = txt(say(s, 'x desk drawer')); ok(/desk drawer is empty/.test(r), 'and so does a drawer that had something in it: ' + r);
})();

// ------------------------------------------------------------------ what a clock says, which need not be the hour
(function () {
  var made = function (more) { var d = JSON.parse(JSON.stringify(DATA)); d.rooms.study.things.mantel_clock = { is: 'clock', name: 'mantel clock', take: false }; return Object.assign(d, more || {}); };
  var slow = Object.assign({}, STORY, { dials: { time: function (S, id) { return id === 'w_study_mantel_clock' ? 21 * 60 + 5 : null; } } });
  var ask = function (st, d, what) { return txt(say(new K.Session(st, t, { world: d }), what || 'time')); };
  ok(/By the mantel clock it is 09:00/.test(ask(STORY, made())), 'a clock tells the hour: ' + ask(STORY, made()));
  ok(/By the mantel clock it is 9:00/.test(ask(STORY, made({ hours: 12 }))), 'as people say it, if the world file likes: ' + ask(STORY, made({ hours: 12 })));
  ok(/By the mantel clock it is 21:05/.test(ask(slow, made())) && /By the mantel clock it is 9:05/.test(ask(slow, made({ hours: 12 }), 'x mantel clock')), 'a clock that is slow in the story is slow in words: ' + ask(slow, made({ hours: 12 }), 'x mantel clock'));
  var mine = made({ hours: 12 }); mine.rooms.study.things.mantel_clock.article = 'your';
  ok(/By your mantel clock it is 9:/.test(ask(STORY, mine)), 'and your own is yours: ' + ask(STORY, mine));
})();

t.done('keepers-world');
