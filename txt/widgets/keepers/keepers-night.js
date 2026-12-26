/* The Night Desk: three small cases every night, the same for everybody, made up from the date
 * (a UMD script: window.__KeepersNight; the cases in keepers-night-bank.js; tested by keepers-night.test.js).
 *
 *   make('2026-12-25', level 0 | 1 | 2) → a case:
 *     { id: '2026-12-25/0', no, date, level, name (the thing), set, setting, brief, ask, at (where it was), hour,
 *       who: [cast], spec (for the 'alibi' puzzle: who was where, hour by hour), thief (an id), why, hints: [3], worth, liar }
 *   Everyone tells the truth at Dusk and at Midnight; in the Small Hours the one who took it lies, about everything.
 *   There is one way to fill in the evening, and one person was alone with the thing at the hour it went.
 *   screen(K, date) the desk, open(K, case) one case (K: the kit keepers.js hands to its rooms)
 *   tonight(now) → the date of the night it is; addDays(date, n); moon(date) → 0 new … .5 full … 1
 */
(function (root) {
  'use strict';
  // ------------------------------------------------------------------ the regulars
  var CAST = [
    { id: 'abbot', name: 'Miss Abbot', p: 'she', fig: { c: '#6c5a86', cut: 'bun', hair: '#8a8178', specs: 1, collar: 1 } },
    { id: 'tull', name: 'Mr. Tull', p: 'he', fig: { c: '#4c5a4a', vest: '#8b6b3f', shirt: '#f3efe4', tie: '#8b3440', cut: 'bald', hair: '#b9b2a8', beard: 'mustache' } },
    { id: 'osei', name: 'Dr. Osei', p: 'she', fig: { c: '#e4e9ea', skin: '#8d5a3b', hair: '#26211f', cut: 'afro', specs: 1, shirt: '#9cc3c9' } },
    { id: 'sorrel', name: 'Captain Sorrel', p: 'she', fig: { c: '#2f4d59', skin: '#c98f6b', hair: '#2a211c', hat: 'scarf', hatc: '#a63d40', earring: 1, buttons: 2 } },
    { id: 'batts', name: 'Colonel Batts', p: 'he', fig: { c: '#7b6a4a', buttons: 2, hair: '#d8d4cc', beard: 'full', build: 'stout', skin: '#e0ab8c' } },
    { id: 'lettie', name: 'Aunt Lettie', p: 'she', fig: { c: '#b86f7a', hair: '#e5e1da', cut: 'curly', scarf: '#f0dfb4', earring: 1 } },
    { id: 'tibbs', name: 'Young Tibbs', p: 'he', fig: { c: '#5f7f92', hat: 'cap', hatc: '#6b5a40', hair: '#b5643a', scarf: '#c9a24a' } },
    { id: 'quigg', name: 'Mrs. Quigg', p: 'she', fig: { c: '#7c8f6a', apron: 1, cut: 'bun', hair: '#5a4030', build: 'stout' } },
    { id: 'bligh', name: 'Sergeant Bligh', p: 'he', fig: { c: '#2f3f55', buttons: 1, hat: 'peaked', hatc: '#2f3f55', beard: 'mustache', hair: '#4a382c' } },
    { id: 'valli', name: 'Maestro Valli', p: 'he', fig: { c: '#33263a', tie: 'bow', shirt: '#f3efe4', cut: 'slick', hair: '#1f1a18', beard: 'goatee', skin: '#d8a27c' } },
    { id: 'dunn', name: 'Nurse Dunn', p: 'she', fig: { c: '#cfdfe6', collar: 1, hat: 'pillbox', hatc: '#f6f4ee', band: '#b8474f', hair: '#d9b36a' } },
    { id: 'burr', name: 'Old Burr', p: 'he', fig: { c: '#6a5a45', hat: 'wide', hatc: '#8a7448', beard: 'full', beardc: '#c9c2b6', hair: '#c9c2b6', scarf: '#6d7f5a' } },
    { id: 'ito', name: 'Ms. Ito', p: 'she', fig: { c: '#26282b', coat: 1, shirt: '#dfe6e8', skin: '#e3b78f', hair: '#1d1a1a', cut: 'long' } },
    { id: 'adebayo', name: 'Mr. Adebayo', p: 'he', fig: { c: '#8b3440', vest: '#3c4a44', shirt: '#f3efe4', tie: 'bow', skin: '#6f452c', hair: '#1f1a18', specs: 1 } }
  ];
  var PRO = { she: ['she', 'her', 'her'], he: ['he', 'him', 'his'], they: ['they', 'them', 'their'] };

  // ------------------------------------------------------------------ the places: [id, short, 'in the …'], log: what
  // was watching when nobody was (it never lies)
  // and what goes missing from them: [name, where it was, why it went]. {N} the thief, {s} {h} {p}: she her her.
  var SETS = [
    { id: 'museum', log: 'The night guard', name: 'the Harbor Museum', at: [['hall', 'Rotunda', 'in the rotunda'], ['whale', 'Whale room', 'in the whale room'], ['maps', 'Map room', 'in the map room'], ['cellar', 'Cellar', 'in the cellar']], things: [
      ['the harbormaster’s barometer', 'hall', 'It had said FAIR through eleven storms, and {N} could not hear it lie again. It is in pieces on {p} kitchen table, learning to tell the truth.'],
      ['the smallest ship in a bottle', 'maps', '{N}’s grandfather sailed on the real one. {S} wanted to look through the cabin window with a good lamp, and see whether he was in.'],
      ['the whale’s glass eye', 'whale', 'The children said it followed them round the room. {N} turned it the other way for a week, so they could have a turn at watching the whale.']] },
    { id: 'hotel', log: 'The porter’s log', name: 'the Grand Hotel', at: [['lobby', 'Lobby', 'in the lobby'], ['kitchen', 'Kitchen', 'in the kitchen'], ['ball', 'Ballroom', 'in the ballroom'], ['linen', 'Linen room', 'in the linen room']], things: [
      ['the brass desk bell', 'lobby', 'Eighty rings a day, and nobody ever says thank you to it. {N} took it out on the lake, where it was quiet, and let it ring once for itself.'],
      ['the top tier of the wedding cake', 'kitchen', 'The wedding was off by supper. {N} thought somebody ought to eat it with {p} eyes shut and make the wish anyway.'],
      ['the lost-property umbrella', 'linen', 'It had waited nine years for its owner. {N} is the owner. {S} was too embarrassed to say so.']] },
    { id: 'puppets', log: 'The prompt book', name: 'the Puppet Theater', at: [['stage', 'Stage', 'on the stage'], ['shop', 'Workshop', 'in the workshop'], ['box', 'Box office', 'in the box office'], ['attic', 'Attic', 'in the attic']], things: [
      ['the puppet king’s crown', 'shop', 'The king has worn it since 1911 and never once been asked. {N} lent him a hat with a feather. He looks ten years younger.'],
      ['the spare moon', 'attic', '{N}’s window faces a wall. For one night it had a moon in it, on a hook, with a bulb inside.'],
      ['the wolf', 'stage', 'He has been the villain at two shows a day for thirty years. {N} took him home, and gave him a chair by the fire and a grandmother’s shawl.']] },
    { id: 'ferry', log: 'The ship’s log', name: 'the night ferry', at: [['wheel', 'Wheelhouse', 'in the wheelhouse'], ['galley', 'Galley', 'in the galley'], ['deck', 'Car deck', 'on the car deck'], ['saloon', 'Saloon', 'in the saloon']], things: [
      ['the captain’s good teapot', 'galley', 'It drips. It has always dripped, and the captain has always pretended not to mind. {N} had it soldered in secret and got the time of its return wrong by a day.'],
      ['the wooden parrot', 'saloon', 'Every child on the crossing asks it a question. {N} was only fetching the answers: they were in {p} coat, on forty-one slips of paper.'],
      ['the fog whistle', 'wheel', 'A clear night, and the whole town asleep. {N} walked to the end of the pier to find out whether it could be blown softly. It can.']] },
    { id: 'library', log: 'The door counter', name: 'the public library', at: [['reading', 'Reading room', 'in the reading room'], ['stacks', 'Stacks', 'in the stacks'], ['bindery', 'Bindery', 'in the bindery'], ['steps', 'Front steps', 'on the front steps']], things: [
      ['Volume M of the encyclopedia', 'reading', 'Between Magnet and Mahogany there is a pressed flower, and between the flower and the page a letter. {N} put them there at seventeen and has now taken one of them back.'],
      ['the library cat’s cushion', 'stacks', 'The cat had moved to the radiator and could not say so. {N} speaks cat, a little, and carried it over.'],
      ['the oldest overdue notice', 'bindery', 'It was addressed to {N}’s mother. {S} has returned the book, paid the fine in dimes, and asked to keep the notice, as it has her name on it.']] },
    { id: 'dome', log: 'The visitors’ slate', name: 'the observatory', at: [['dome', 'Dome', 'in the dome'], ['clocks', 'Clock room', 'in the clock room'], ['kitchen', 'Kitchen', 'in the kitchen'], ['terrace', 'Terrace', 'on the terrace']], things: [
      ['the comet logbook', 'dome', 'The comet of 1910 is down as “faint, disappointing.” {N} was held up to see it, at four years old, and has written in the margin: it was not.'],
      ['the little brass moon from the orrery', 'clocks', '{N} dropped it, and it rolled under the stove, and {s} went on {p} knees with a candle for two hours sooner than tell anyone the moon was lost.'],
      ['the good telescope', 'terrace', 'Pointed at a lit window across the valley, where a lamp goes on at ten and off at eleven. {N} only wanted to be sure somebody was still home.']] },
    { id: 'fair', log: 'The ticket stubs', name: 'the winter fair', at: [['horses', 'Carousel', 'at the carousel'], ['tent', 'Lantern tent', 'in the lantern tent'], ['booth', 'Ticket booth', 'in the ticket booth'], ['rink', 'Ice rink', 'on the ice rink']], things: [
      ['the tail of the white horse', 'horses', 'Forty winters of small hands had worn it to a string. {N} is braiding a new one, out of {p} own best scarf.'],
      ['the biggest lantern', 'tent', 'The path home goes past the old mill, and {N} is afraid of it and has never told a soul. {S} would like it kept that way.'],
      ['the ticket punch', 'booth', 'It makes a star. {N} has punched a star in every leaf of the hedge outside the hospital, on the side that faces the windows.']] },
    { id: 'garden', log: 'The gate counter', name: 'the botanical garden', at: [['palms', 'Palm house', 'in the palm house'], ['shed', 'Potting shed', 'in the potting shed'], ['vault', 'Seed vault', 'in the seed vault'], ['pond', 'Pond', 'by the pond']], things: [
      ['the last blue poppy seed', 'vault', 'It had been last for sixty years, in a drawer, in the dark. {N} thought it might like to be first of something. There is a pot on {p} windowsill.'],
      ['the cactus that flowers one night a year', 'palms', 'This was the night. {N} took it to a neighbor who has not been able to climb down her stairs since spring.'],
      ['the head gardener’s hat', 'shed', 'A wren had started a nest in it. {N} moved the hat to a higher shelf and stood guard, and could not get the words out when they came asking.']] },
    { id: 'clocks', log: 'The punch cards', name: 'the clock factory', at: [['floor', 'Assembly', 'on the assembly floor'], ['dials', 'Dial room', 'in the dial room'], ['packing', 'Packing room', 'in the packing room'], ['office', 'Office', 'in the office']], things: [
      ['the box of sevens', 'dials', 'Two hundred brass sevens. {N}’s daughter is seven today, and there was a cake to be decorated.'],
      ['the cuckoo', 'floor', 'It was due to be fitted at noon. {N} wanted it to see the woods first, and they went on the early bus.'],
      ['the master key', 'office', 'It winds every clock in the building. {N} let all of them run down, only the once, to hear what the place sounds like when it isn’t being told the time.']] },
    { id: 'school', log: 'The caretaker’s list', name: 'the county school', at: [['music', 'Music room', 'in the music room'], ['gym', 'Gym', 'in the gym'], ['lab', 'Science lab', 'in the science lab'], ['staff', 'Staff room', 'in the staff room']], things: [
      ['the skeleton', 'lab', 'He has stood in that corner through every party the school ever gave. {N} wheeled him to the dance, and he was asked to waltz twice.'],
      ['the last piano key', 'music', 'The top C has stuck since the flood. {N} has filed it, waxed it, and played it four hundred times to be sure, on a piano with nothing else wrong with it.'],
      ['the detention book', 'staff', '{N}’s name is in it sixty-one times. {S} is the principal now, and the inspector was coming in the morning.']] },
    { id: 'bakery', log: 'The flour on the floor', name: 'the all-night bakery', at: [['shop', 'Shop', 'in the shop'], ['ovens', 'Oven room', 'in the oven room'], ['loft', 'Flour loft', 'in the flour loft'], ['alley', 'Alley', 'in the alley']], things: [
      ['the sourdough starter', 'ovens', 'It is ninety-one years old, and nobody had taken it to see the sea. {N} had it back by five, and the bread rose like a tide.'],
      ['the rolling pin with the dent', 'loft', 'The dent is from {N}’s head, a long time ago, and it is a funny story now. {S} wanted to be the one to tell it at the retirement party.'],
      ['the bell over the door', 'shop', 'A customer’s baby had fallen asleep for the first time in three days. {N} took the bell off its hook, and then forgot which pocket.']] },
    { id: 'post', log: 'The duty sheet', name: 'the post office', at: [['sorting', 'Sorting room', 'in the sorting room'], ['counter', 'Counter', 'at the counter'], ['wires', 'Telegraph room', 'in the telegraph room'], ['yard', 'Yard', 'in the yard']], things: [
      ['the letter with no address', 'sorting', 'It said only “To whoever needs it.” {N} has read it, and says it was meant for {h}, and will put it back in the box on Thursday for the next one.'],
      ['the date stamp', 'counter', '{N} set it back one day and stamped a birthday card, for a friend whose brother always forgets.'],
      ['the postmaster’s bicycle', 'yard', 'There was one parcel left, and nine miles, and it ticked in a way that suggested a puppy. It was a clock. {N} rode the nine miles all the same.']] }
  ];
  var HOURS = [['nine', 'nine', '9:00'], ['ten', 'ten', '10:00'], ['eleven', 'eleven', '11:00'], ['twelve', 'midnight', '12:00']];
  var LEVELS = [{ id: 'dusk', name: 'Dusk', who: 3, at: 3, worth: 15 }, { id: 'midnight', name: 'Midnight', who: 4, at: 4, worth: 25 }, { id: 'small', name: 'The Small Hours', who: 4, at: 3, worth: 40, liar: true }];

  // ------------------------------------------------------------------ chance that is the same everywhere
  function rng(seed) {
    var h = 2166136261, s = String(seed);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    var a = h >>> 0;
    var f = function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.of = function (n) { return Math.floor(f() * n); };
    f.pick = function (l) { return l[f.of(l.length)]; };
    f.mix = function (l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = f.of(i + 1), t = l[i]; l[i] = l[j]; l[j] = t; } return l; };
    return f;
  }
  function dayNo(date) { var p = String(date).split('-').map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5); }

  // ------------------------------------------------------------------ what was said
  // The cases themselves are found beforehand (tools/keepers-night/make.js) and kept in keepers-night-bank.js, a list
  // for each level: people, hours and places are numbers there, and the night gives them faces. A line of it:
  // '100002210 12 0s12 0a01 …': where each was, hour by hour; who took it and when; what is said, and by whom.
  function bank() { return root.__KeepersNightBank || (typeof module !== 'undefined' && module.exports ? require('./keepers-night-bank.js') : null); }
  var NUM = ['nobody', 'one person', 'two people', 'three people', 'four people'];
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function the(p) { return 'the ' + p.at.replace(/^\S+ the /, ''); }   // 'in the lobby' → 'the lobby'
  // a code and what it means: { text, is: a rule of the 'alibi' puzzle (keepers-games.js) }
  function said(code, me, C, r) {
    var k = code[0], x = code.slice(1).split('').map(Number), T = C.when, P = C.where, W = C.who, m = me && me.id;
    var at = function (i) { return 'at ' + T[i].said; }, pick = function () { return arguments[r.of(arguments.length)]; }, o = W[x[0]], t = T[x[0]], p = P[x[0]];
    if (k === 'a') return { text: 'I was ' + P[x[1]].at + ' ' + at(x[0]) + '.', is: ['at', m, t.id, P[x[1]].id] };
    if (k === 'n') return { text: cap(at(x[0])) + ' I was not ' + P[x[1]].at + '.', is: ['not', m, t.id, P[x[1]].id] };
    if (k === 'o') return { text: pick('I was alone ' + P[x[1]].at + ' ' + at(x[0]) + '.', cap(at(x[0])) + ' I was ' + P[x[1]].at + ', all by myself.'), is: ['only', m, t.id, P[x[1]].id] };
    if (k === 'l') return { text: pick(cap(at(x[0])) + ' I was by myself.', 'I had no company ' + at(x[0]) + '.'), is: ['alone', m, t.id] };
    if (k === 'h') return { text: 'I was ' + p.at + ' the whole time.', is: ['all', T.map(function (q) { return ['at', m, q.id, p.id]; })] };
    if (k === 'v') return { text: pick('I never went near ' + the(p) + '.', 'I was never ' + p.at + ' at all.'), is: ['never', m, p.id] };
    if (k === 's') return { text: x[1] - x[0] === 1 ? pick('I stayed where I was from ' + T[x[0]].said + ' to ' + T[x[1]].said + '.', 'Between ' + T[x[0]].said + ' and ' + T[x[1]].said + ' I didn’t stir.') : 'I was in the same place at ' + T[x[0]].said + ' and at ' + T[x[1]].said + '.', is: ['stay', m, T[x[0]].id, T[x[1]].id] };
    if (k === 'r') return { text: 'I never spent two hours running in the same place.', is: ['all', [['moved', m, T[0].id, T[1].id], ['moved', m, T[1].id, T[2].id]]] };
    if (k === 'w') return { text: pick(o.name + ' was with me ' + at(x[1]) + '.', cap(at(x[1])) + ' I was with ' + o.name + '.'), is: ['with', m, o.id, T[x[1]].id] };
    if (k === 'W') return { text: o.name + ' was with me ' + at(x[1]) + ', and ' + at(x[2]) + ' too.', is: ['all', [['with', m, o.id, T[x[1]].id], ['with', m, o.id, T[x[2]].id]]] };
    if (k === 'x') return { text: cap(at(x[1])) + ' I wasn’t with ' + o.name + '.', is: ['apart', m, o.id, T[x[1]].id] };
    if (k === 'm') return { text: pick('I didn’t run into ' + o.name + ' all evening.', o.name + ' and I never crossed paths.'), is: ['nomeet', m, o.id] };
    if (k === 'b') return { text: 'I was ' + p.at + ', and later on ' + P[x[1]].at + '.', is: ['before', m, p.id, P[x[1]].id] };
    if (k === 'e') return { text: cap(at(x[1])) + ', nobody ' + p.at + '.', is: ['empty', p.id, T[x[1]].id] };
    if (k === 'c') return { text: cap(at(x[1])) + ', ' + NUM[x[2]] + ' ' + p.at + '.', is: ['count', p.id, T[x[1]].id, x[2]] };
    throw new Error('keepers-night: ' + code);
  }
  function parse(line) {
    var x = line.split(' ');
    return { g: x[0].split('').map(Number), thief: +x[1][0], hour: +x[1][1], say: x.slice(2).map(function (q) { return { who: q[0] === '-' ? -1 : +q[0], code: q.slice(1) }; }) };
  }

  function make(date, level) {
    var L = LEVELS[level], day = dayNo(date), n = SETS.length, list = bank()[level], r = rng(date + '/' + level);
    // no place comes round again before the others have; the three cases of a night are in three places. No case comes
    // back before all the others of its level have been, and then it has other people in it
    var set = rng('sets' + Math.floor(day / n)).mix(SETS)[(day + level * 4) % n], c = parse(rng('bank' + level + '.' + Math.floor(day / list.length)).mix(list)[day % list.length]);
    var th = r.pick(set.things), who = r.mix(CAST).slice(0, L.who), from = r.of(2), spot = c.g[c.thief * 3 + c.hour];
    var T = HOURS.slice(from, from + 3).map(function (h) { return { id: h[0], said: h[1], name: h[2] }; });
    // the place it went from is the thing's own; the others are dealt out
    var others = r.mix(set.at.filter(function (p) { return p[0] !== th[1]; })), P = [];
    for (var i = 0; i < L.at; i++) { var p = i === spot ? set.at.filter(function (q) { return q[0] === th[1]; })[0] : others.shift(); P.push({ id: p[0], name: p[1], short: p[1], at: p[2] }); }
    var C = { who: who, when: T, where: P }, thief = who[c.thief], g = {};
    who.forEach(function (w, a) { T.forEach(function (t, b) { g[w.id + '@' + t.id] = P[c.g[a * 3 + b]].id; }); });
    var notes = c.say.map(function (q) { var me = q.who < 0 ? null : who[q.who], x = said(q.code, me, C, r); return me ? { who: me.id, by: me.name, text: x.text, is: x.is } : { by: set.log + ':', text: x.text, is: x.is }; });
    var spec = {
      kind: 'alibi', who: who.map(function (w) { return { id: w.id, name: w.name }; }), when: T.map(function (t) { return { id: t.id, name: t.name }; }),
      // the places in the order the house has them, not in the order of the case
      where: set.at.filter(function (q) { return P.some(function (x) { return x.id === q[0]; }); }).map(function (q) { return { id: q[0], name: q[1], short: q[1] }; }),
      notes: notes, answer: g
    };
    if (L.liar) spec.liar = true;
    var pr = PRO[thief.p], where = P[spot], hour = T[c.hour];
    var say = function (t) { return t.replace(/\{N\}/g, thief.name).replace(/\{s\}/g, pr[0]).replace(/\{S\}/g, cap(pr[0])).replace(/\{h\}/g, pr[1]).replace(/\{p\}/g, pr[2]); };
    var square = function (a, b) { return who[a].name + ' was ' + P[c.g[a * 3 + b]].at + ' at ' + T[b].said + '.'; };
    var free = r.mix(who.map(function (w, a) { return a; }).filter(function (a) { return a !== c.thief; }));
    return {
      id: date + '/' + level, no: day * 3 + level - 61000, date: date, level: level, name: cap(th[0]), set: set.id, setting: cap(set.name), thief: thief.id, liar: !!L.liar, worth: L.worth,
      hour: hour.said, at: where.at, who: who, spec: spec, why: say(th[2]),
      brief: cap(th[0]) + ' has gone from ' + set.name + '. At ' + hour.said + ' one of these ' + (L.who === 3 ? 'three' : 'four') + ' was alone ' + where.at + ', and left with it.' + (L.liar ? ' That one lies about everything. The others don’t lie at all.' : ''),
      ask: 'Who was alone ' + where.at + ' at ' + hour.said + '?',
      hints: [L.liar ? who[free[0]].name + ' is telling the truth.' : square(free[0], r.of(3)), square(free[1], (c.hour + 1) % 3), square(free[L.liar ? 0 : free.length - 1], c.hour)]
    };
  }

  function addDays(date, n) { var p = String(date).split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]) + n * 864e5); return d.toISOString().slice(0, 10); }
  // the night it is: before six in the morning it is still the one that began yesterday
  function tonight(now) { var d = new Date(+(now || Date.now()) - 6 * 36e5), z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  // how much of the moon there is: 0 new, .5 full
  function moon(date) { var x = (dayNo(date) + 0.5 - 10962.76) / 29.530588; return x - Math.floor(x); }

  // ------------------------------------------------------------------ the desk (K: the kit of keepers.js)
  function face(K, w, size) {
    var I = K.Img(), S = root.__KeepersScene, key = I && I.person('night', w.id);
    if (key && I.has(key)) return '<img class="kp-fill" alt="" src="' + K.esc(I.url(key)) + '" decoding="async">';
    return S ? '<svg viewBox="5 -5 30 34" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' + S.figure(Object.assign({}, w.fig, { pose: 'behind' })) + '</svg>' : '<b>' + K.esc(w.name.split(' ').pop().charAt(0)) + '</b>';
  }
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function wday(date) { return DAYS[(dayNo(date) + 4) % 7]; }
  var NOTES = ['Three in tonight. The kettle’s on.', 'Biscuit has eaten the blotter. Mind the ink.', 'Nobody has rung. I think they’re shy.', 'Quiet night. I don’t trust it.', 'Back at six. There’s soup.', 'The clock’s fast. Don’t let it hurry you.', 'If the phone rings, it’s my sister. Be out.', 'One of them has a very honest face. Watch that one.',
    'I’ve sharpened all the pencils. You’re welcome.', 'Snow by two, they say. Draw the curtain.', 'Left you the good chair.', 'Somebody returned the umbrella. Wrong umbrella.', 'The lamp hums. It means well.', 'Everything lost is somewhere.'];
  function keyOf(c) { return 'night:' + (c.id || c); }
  function screen(K, date) {
    var L = K.L(), el = L && L.el, esc = K.esc, bag = K.purse(), now = tonight(); if (!el) return;
    if (!date || dayNo(date) > dayNo(now)) date = now;
    var won = function (d, i) { return !!bag && bag.won('night:' + d + '/' + i) != null; };
    var cases = [0, 1, 2].map(function (i) { return make(date, i); }), all = [0, 1, 2].every(function (i) { return won(date, i); });
    var nights = []; for (var i = 6; i >= 0; i--) nights.push(addDays(now, -i));
    if (nights.indexOf(date) < 0) nights[0] = date;
    L.screen = 'night'; L.at = date;
    el.className = 'kp kp-night-screen';
    el.innerHTML = K.topBar(K.ib('lobby', 'back', 'Back to the stories'), '<b>The Night Desk</b>', K.jar('cabinet') + K.ib('close', 'close', 'Close')) +
      '<div class="kp-canvas"><div class="kp-night"><div class="kp-night-w">' + deskPic(date) + '<div class="kp-night-note" aria-hidden="true">' + esc(NOTES[dayNo(date) % NOTES.length]) + '<i>M.</i></div></div>' +
      '<div class="kp-files">' + cases.map(function (c, i) {
        var done = won(date, i), th = c.who.filter(function (w) { return w.id === c.thief; })[0];
        return '<button type="button" class="kp-file is-' + LEVELS[i].id + (done ? ' is-done' : '') + '" data-a="case" data-i="' + i + '"><span class="kp-file-tab">' + LEVEL_IC[i] + esc(LEVELS[i].name) + '</span>' +
          '<span class="kp-file-b"><span class="kp-file-no">No. ' + c.no + '</span><b>' + esc(c.name) + '</b><span class="kp-file-s">' + esc(c.setting) + '</span></span>' +
          (done ? '<span class="kp-file-face">' + face(K, th) + '</span><span class="kp-stamp" aria-label="Solved">Solved</span>' : '<span class="kp-file-who">' + c.who.map(function (w) { return '<i>' + face(K, w) + '</i>'; }).join('') + '</span><span class="kp-file-pay">' + K.buttonIc(15) + '<b>' + (bag ? bag.worth(keyOf(c), c.worth) : c.worth) + '</b></span>') + '</button>';
      }).join('') + '</div>' +
      '<div class="kp-cold" role="group" aria-label="Nights">' + nights.map(function (d) {
        return '<button type="button" class="kp-leaf' + (d === date ? ' is-on' : '') + '" data-a="date" data-d="' + d + '" aria-pressed="' + (d === date) + '" aria-label="' + (d === now ? 'Tonight' : wday(d) + ' ' + +d.slice(8)) + '"><span class="kp-leaf-w">' + (d === now ? 'Tonight' : wday(d)) + '</span><b>' + +d.slice(8) + '</b><span class="kp-leaf-d">' + [0, 1, 2].map(function (i) { return '<i class="' + (won(d, i) ? 'is-on' : '') + '"></i>'; }).join('') + '</span></button>';
      }).join('') + '</div></div></div>';
    el.classList.toggle('is-closed', all);
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || b.closest('.kp-sheet-wrap')) return;
      var a = b.getAttribute('data-a');
      if (a === 'lobby') K.openLobby();
      else if (a === 'close') K.closeAll();
      else if (a === 'cabinet') K.openCabinet();
      else if (a === 'date') { K.sfx('page'); screen(K, b.getAttribute('data-d')); }
      else if (a === 'case') { K.sfx('folder'); open(K, cases[+b.getAttribute('data-i')]); }
    };
    return cases;
  }

  function open(K, c) {
    var esc = K.esc, spec = Object.assign({}, c.spec, { who: c.spec.who.map(function (w, i) { return { id: w.id, name: w.name, short: w.name.split(' ').pop(), face: face(K, c.who[i]) }; }) });
    var hour = Object.keys(c.spec.answer).map(function (k) { return k.split('@')[1]; }).filter(function (t) { return HOURS.some(function (h) { return h[0] === t && h[1] === c.hour; }); })[0];
    var placeOf = function (id) { var set = SETS.filter(function (s) { return s.id === c.set; })[0], p = c.spec.answer[id + '@' + hour]; return set.at.filter(function (q) { return q[0] === p; })[0][2]; };
    var thief = c.who.filter(function (w) { return w.id === c.thief; })[0], bag = K.purse();
    K.puzzleSheet({
      id: keyOf(c), base: c.worth, spec: spec, title: c.name, kicker: LEVELS[c.level].name + ' · No. ' + c.no, cls: 'is-night', hints: c.hints, sfx: 'stamp',
      intro: '<p class="kp-case-s">' + esc(c.brief).replace(/(That one lies about everything\.)/, '<b>$1</b>') + '</p>',
      // the evening is filled in: now point at the one
      then: function (box, next, layer) {
        box.innerHTML = '<div class="kp-point"><b>' + esc(c.ask) + '</b><div class="kp-point-r">' + c.who.map(function (w) { return '<button type="button" class="kp-point-b" data-w="' + w.id + '"><i>' + face(K, w) + '</i><span>' + esc(w.name) + '</span></button>'; }).join('') + '</div><p class="kp-point-s" aria-live="polite"></p></div>';
        setTimeout(function () { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 80);
        box.addEventListener('click', function (e) {
          var b = e.target.closest('[data-w]'); if (!b || b.disabled) return;
          var id = b.getAttribute('data-w');
          if (id === c.thief) { b.classList.add('is-it'); K.vibrate(20); box.querySelectorAll('button').forEach(function (x) { x.disabled = true; }); setTimeout(next, 450); return; }
          b.disabled = true; b.classList.add('is-not'); K.sfx('fail'); layer.wrong();
          var said = box.querySelector('.kp-point-s');
          setTimeout(function () { said.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 30);
          said.textContent = c.who.filter(function (w) { return w.id === id; })[0].name + ' was ' + placeOf(id) + ' at ' + c.hour + (placeOf(id) === c.at ? ', but not alone.' : '.');
        });
      },
      end: function () { return '<div class="kp-why"><span class="kp-why-f">' + face(K, thief) + '</span><div><span class="kp-micro">' + esc(thief.name) + '</span><p>' + esc(c.why) + '</p></div></div>'; },
      won: function () {
        if (bag && [0, 1, 2].every(function (i) { return bag.won('night:' + c.date + '/' + i) != null; }) && bag.won('night:' + c.date + '/all') == null) { bag.earn('night:' + c.date + '/all', 20); setTimeout(function () { K.toast('All three in one night: 20 more buttons', 'success'); }, 1400); }
      },
      onClose: function () { var L = K.L(); if (L && L.screen === 'night') screen(K, L.at); }
    });
  }
  var LEVEL_IC = [
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 17h18M7 17a5 5 0 0 1 10 0M12 5v3M4.5 9.5l2 1.6M19.5 9.5l-2 1.6M7 21h10"/></svg>',
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/></svg>',
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4l3 2.5h8L19 4v9a7 7 0 0 1-14 0z"/><circle cx="9.3" cy="11" r="1.6"/><circle cx="14.7" cy="11" r="1.6"/><path d="M12 13.5v1.5"/></svg>'
  ];
  // the window over the desk, with the moon there is on that night; drawn wider than it is shown, so a wide
  // box has the shelf with the old case books in it, and Biscuit
  function deskPic(date) {
    var M = root.__KeepersLobby, r = rng('sky' + date), snow = '', stars = '', x = moon(date), m = +date.slice(5, 7), i;
    for (i = 0; i < 26; i++) stars += '<circle cx="' + (70 + r() * 220).toFixed(1) + '" cy="' + (14 + r() * 78).toFixed(1) + '" r="' + (0.4 + r() * 0.8).toFixed(2) + '" opacity="' + (0.35 + r() * 0.6).toFixed(2) + '"/>';
    if (m === 12 || m < 3) for (i = 0; i < 22; i++) snow += '<circle class="kp-flake" style="--d:' + (r() * -9).toFixed(1) + 's;--t:' + (6 + r() * 5).toFixed(1) + 's" cx="' + (72 + r() * 216).toFixed(1) + '" cy="10" r="' + (0.7 + r() * 0.9).toFixed(2) + '"/>';
    var tone = ['#7a3440', '#3f5f6f', '#8a6a35', '#4f6b52', '#5a4a72', '#9a5a38'], shelf = '<path d="M-134 78H34v5H-134z" fill="#5c4331"/><path d="M-122 83v8M22 83v8" stroke="#4a3526" stroke-width="4"/>', bx = -128;
    for (i = 0; i < 13; i++) { var bw = 6 + (i * 7) % 5, bh = 26 + (i * 11) % 13; if (i === 9) { shelf += '<g transform="translate(' + (bx + 12) + ' 78)"><path d="M-7 0h14l-3-4h-8z" fill="#8a6a35"/><circle cy="-17" r="13" fill="#5f8f9a"/><path d="M-8-24q6-5 11 0t2 8-8 3zM3-10q5-2 6 2l-5 4z" fill="#8fae6f"/><path d="M-13-17A13 13 0 0 0 5-5" fill="none" stroke="#8a6a35" stroke-width="1.6"/></g>'; bx += 28; } else { shelf += '<rect x="' + bx + '" y="' + (78 - bh) + '" width="' + bw + '" height="' + bh + '" rx="1" fill="' + tone[i % 6] + '"/><path d="M' + bx + ' ' + (78 - bh + 6) + 'h' + bw + '" stroke="#e8d3a2" stroke-width="1.2" opacity=".6"/>'; bx += bw + 1; } }
    // the office dog, with his chin on the desk
    var biscuit = '<g transform="translate(408 104)"><path d="M-22 30q-6-26 6-34 16-8 32 0 12 8 6 34z" fill="#b98a55"/><path d="M-17-3q-13 2-12 22 0 6 5 6 7-1 8-14zM17-3q13 2 12 22 0 6-5 6-7-1-8-14z" fill="#8a6038"/><path d="M-11 12q11-6 22 0 5 12-2 18H-9q-7-6-2-18z" fill="#e3c79a"/><ellipse cy="13" rx="5" ry="3.6" fill="#2c2320"/><path d="M0 17v4M-5 23q5 3 10 0" fill="none" stroke="#2c2320" stroke-width="1.4" stroke-linecap="round"/><g class="kp-blink"><circle cx="-9" cy="4" r="2.3" fill="#2c2320"/><circle cx="9" cy="4" r="2.3" fill="#2c2320"/></g><path d="M-13-1q3-3 7-2M13-1q-3-3-7-2" fill="none" stroke="#8a6038" stroke-width="1.6" stroke-linecap="round"/></g>';
    var paws = '<g transform="translate(408 128)" fill="#b98a55"><rect x="-30" y="-4" width="18" height="10" rx="5"/><rect x="12" y="-4" width="18" height="10" rx="5"/><path d="M-26 1v4M-21 1v4M17 1v4M22 1v4" stroke="#8a6038" stroke-width="1.2" stroke-linecap="round"/></g>';
    var roofs = 'M70 104V88l10-7 10 7v5h12V80l14-10 14 10v14h16V84l9-6 9 6v8h18V78l12-9 12 9v13h15v-9l11-7 11 7v7h13V84l10-7 10 7v20z';
    return '<svg class="kp-desk-pic" viewBox="0 0 360 170" preserveAspectRatio="xMidYMax meet" overflow="visible" aria-hidden="true"><rect x="-400" y="-60" width="1160" height="230" fill="#3a4a44"/>' +
      '<g opacity=".22" stroke="#22302b" stroke-width="1">' + [-148, -124, -100, -76, -52, -28, -4, 20, 44, 316, 340, 364, 388, 412, 436, 460, 484, 508].map(function (q) { return '<path d="M' + q + ' -60V128"/>'; }).join('') + '</g>' + shelf + biscuit +
      '<rect x="62" y="4" width="236" height="106" rx="2" fill="#5c4331"/><rect x="69" y="10" width="222" height="94" fill="#16222f"/><rect x="69" y="70" width="222" height="34" fill="#22354a" opacity=".6"/>' +
      '<g fill="#f3ecd3">' + stars + '</g><g transform="translate(' + (110 + 140 * r()).toFixed(1) + ' 38)"><circle r="24" fill="#f4ecd2" opacity=".08"/>' + (M ? M.moon(x, 14) : '<circle r="14" fill="#f4ecd2"/>') + '</g>' +
      '<path d="' + roofs + '" fill="#0f1822"/><g fill="#f0c766">' + [[82, 92], [115, 82], [121, 90], [158, 90], [196, 84], [203, 92], [237, 88], [266, 90]].filter(function () { return r() < 0.6; }).map(function (p) { return '<rect x="' + p[0] + '" y="' + p[1] + '" width="3" height="4"/>'; }).join('') + '</g>' +
      '<g fill="#fff" opacity=".85">' + snow + '</g><path d="M180 10v94M69 56h222" stroke="#5c4331" stroke-width="4"/><path d="M58 110h244v6H58z" fill="#6f523c"/>' +
      '<path d="M-400 128H760v42H-400z" fill="#6b4a33"/><path d="M-400 128H760v3H-400z" fill="#875f42"/>' + paws +
      // the lamp, and what it lights
      '<path d="M286 96h44l34 74H232z" fill="#f6d987" opacity=".2"/><path d="M280 98q28-30 56 0z" fill="#3f7d62"/><path d="M280 98h56v3h-56z" fill="#2c5a46"/><path d="M308 101v36" stroke="#c9a24a" stroke-width="3"/><path d="M292 141q16-9 32 0z" fill="#c9a24a"/><circle cx="308" cy="80" r="2.5" fill="#c9a24a"/>' +
      // a cup that is still warm
      '<g transform="translate(40 118)"><path d="M0 0h20v11q0 6-6 6H6q-6 0-6-6z" fill="#e8e2d2"/><path d="M20 3h3q4 0 4 4t-4 4h-3" fill="none" stroke="#e8e2d2" stroke-width="2.5"/><g class="kp-steam" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".4"><path d="M6-4q-3-4 0-8t0-8"/><path d="M13-4q3-4 0-8t0-8"/></g></g></svg>';
  }

  var api = { make: make, said: said, parse: parse, CAST: CAST, SETS: SETS, LEVELS: LEVELS, bank: bank, dayNo: dayNo, addDays: addDays, tonight: tonight, moon: moon, screen: screen, open: open, face: face };
  root.__KeepersNight = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
