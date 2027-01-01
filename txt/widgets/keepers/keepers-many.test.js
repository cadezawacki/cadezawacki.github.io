/* node keepers-many.test.js — the engine with three and four players: seats, who hears what, conditions and
 * actions by player, holds that need everybody, handing things over, votes, rooms and clocks of one's own. */
'use strict';
var K = require('./keepers-testkit.js'), E = K.E, t = K.tester(), ok = t.ok;

// ---------------------------------------------------------------- four in one house
var HOUSE = {
  id: 'house4', title: 'House', players: 4,
  seats: {
    A: { name: 'First', role: 'First Violin', line: 'Leads.' }, B: { name: 'Second', role: 'Second Violin', line: 'Listens.' },
    C: { name: 'Viola', role: 'Viola', line: 'Waits.' }, D: { name: 'Cello', role: 'Cello', line: 'Carries.', joins: '{me} sits down at the cello.' }
  },
  start: { A: 'hall', B: 'hall', C: 'attic', D: 'cellar' }, startItems: { A: ['bow'], D: ['candle'] },
  rooms: {
    hall: { name: 'Hall', pos: [0, 0], desc: 'A hall.', exits: { u: 'attic', d: 'cellar', e: { to: 'box', if: 'both.sat', fail: 'Not before everyone has sat.' } } },
    attic: { name: 'Attic', pos: [0, -1], desc: 'An attic.', exits: { d: 'hall' } },
    cellar: { name: 'Cellar', pos: [0, 1], desc: 'A cellar.', exits: { u: 'hall' } },
    box: { name: 'Box', pos: [1, 0], desc: 'A box.', exits: { w: 'hall' } }
  },
  items: {
    bow: { name: 'bow', nouns: 'stick', desc: 'A bow.' }, candle: { name: 'candle', desc: 'A candle.' },
    page: { name: 'page', at: 'room:hall', desc: 'A page with bars on it.' }, crown: { name: 'crown', desc: 'A crown.' }
  },
  features: { chair: { room: ['hall'], name: 'chair', desc: 'A chair.', verbs: { sit: [{ if: 'me.sat', say: 'You are sitting.' }, { say: 'You sit.', see: '{me} sits down.', do: 'pset:sat' }] } },
    rope: { room: ['hall', 'attic', 'cellar', 'box'], name: 'rope', desc: 'A rope.', verbs: { pull: [{ if: 'isA', do: 'hold:bell:a' }, { if: 'isB', do: 'hold:bell:b' }, { if: 'isC', do: 'hold:bell:c' }, { do: 'hold:bell:d' }] } } },
  npcs: { plum: { name: 'Plum', loc: 'hall', greet: '@plum: Evening.', topics: { night: { label: 'The night', say: '@plum: It is late, {me}.' }, fib: { label: 'The fib', say: '@plum: I was asleep.', lie: 'asleep', tell: 'His hands.' } } } },
  clues: { c1: { title: 'The page', kind: 'thing', text: 'A page.' }, lie_asleep: { title: 'Plum lied', kind: 'lie', text: 'He did.' } },
  notes: { n1: { title: 'A note', text: 'Words.' } },
  puzzles: { p1: { title: 'The lock', spec: { kind: 'answer', answer: 'x' }, solve: [{ all: 'It opens.' }] } },
  holds: { bell: { parts: ['a', 'b', 'c', 'd'], actor: 'c', all: 'The bell rings.', do: 'give:crown', wait: 'You hold it. The others have to hold theirs.' } },
  gather: [{ id: 'sit', if: 'ch=0', flag: 'sat', label: 'Take a chair' }],
  chapters: [{ title: 'One', clock: '21:00', until: '22:00' }, { title: { A: 'Two for A', any: 'Two' }, clock: '22:00', intro: { A: 'You first.', any: 'Then you.' } }],
  triggers: [{ id: 'two', if: 'ch=0 all.sat joined:all', do: 'ch:1' }],
  onJoin: [{ say: 'Welcome, {me}.' }],
  choices: { options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], done: [{ if: 'chose:yes', all: 'Yes it is.', do: 'end' }, { all: 'No it is.', do: 'end' }] },
  accuse: { suspects: ['plum'], reveal: [{ all: 'Everyone has said.' }] }
};
ok(E.lint(HOUSE).length === 0, 'the house has no errors: ' + E.lint(HOUSE).join('; '));
ok(E.lint(Object.assign({}, HOUSE, { seats: {} })).length >= 4, 'a seat without a role is an error');
ok(E.lanes(HOUSE).join('') === 'ABCD' && E.lanes({ players: 3 }).join('') === 'ABC' && E.lanes({}).join('') === 'AB' && E.lanes({ players: 1 }).join('') === 'AB', 'lanes by the number of players');

(function () {
  var s = new K.Session(HOUSE, t), S = function () { return s.g.state; };
  ok(!S().p.A.joined && !S().p.D.joined, 'nobody is in before they take a seat');
  ok(s.ev('B', { type: 'chat', text: 'hello' }) === false && !s.g.log.length, 'a seat nobody has taken does nothing');
  s.seat('A');
  ok(s.saw('A', /Welcome, Ann\./) && s.saw('A', /^Hall$/), 'the first is welcomed and told where they are');
  ok(s.g.log.every(function (m) { return m.to === 'A'; }), 'nobody else is told anything yet');
  s.seat('C', 'D');
  ok(s.saw('A', /Dan sits down at the cello\./) && s.saw('C', /Dan sits down at the cello\./) && !s.saw('D', /Dan sits down/), 'the others hear who joins');
  ok(s.ev('C', { type: 'join', name: 'Cleo the second', co: 'A' }) === false && S().p.C.name === 'Cleo the second' && S().p.C.co === 'A', 'a seat changes hands');
  s.ev('C', { type: 'join', name: 'Cleo' }); ok(S().p.C.co === null, 'and back');
  ok(s.g.cond('A', 'joined !joined:all joined:C !joined:B') && s.g.cond('A', 'isA !isC') && s.g.cond('D', 'isD'), 'joined, isA … isD');
  s.seat('B');
  ok(s.g.cond('A', 'joined:all apart near:B !near:C') && s.g.cond('C', 'B.in:hall !B.in:attic tin:cellar !tin:box'), 'who is where');

  // ---- who sees and hears what
  s.cmd('A', 'take page');
  ok(s.saw('B', /Ann picks up the page\./) && !s.saw('C', /picks up the page/) && !s.saw('D', /picks up the page/), 'only those in the room see it');
  ok(s.g.cond('B', 'thas:page held:page !has:page A.has:page !C.has:page'), 'who has it');
  s.cmd('C', 'down');
  ok(s.saw('A', /Cleo arrives from above\./) && s.saw('B', /Cleo arrives from above\./) && !s.saw('D', /Cleo arrives/), 'arriving is seen by all who are there');
  var here = s.g.msgsFor('C').filter(function (m) { return m.k === 'meta'; }).pop().text;
  ok(/Here: Ann \(First Violin\), Ben \(Second Violin\), and Plum\./.test(here), 'people are told with their parts: ' + here);
  s.cmd('B', 'watch plum'); s.cmd('A', 'talk to plum'); s.cmd('A', 'ask about night');
  ok(s.g.msgsFor('B').some(function (m) { return m.overheard && /It is late, Ann/.test(m.text); }) && s.g.msgsFor('C').some(function (m) { return m.overheard && /It is late, Ann/.test(m.text); }) && !s.saw('D', /It is late/), 'answers are heard by everyone in the room');
  s.cmd('A', 'ask about fib');
  ok(s.g.msgsFor('B').some(function (m) { return m.k === 'tell'; }) && !s.g.msgsFor('C').some(function (m) { return m.k === 'tell'; }) && s.clue('lie_asleep'), 'whoever watches sees the tell');
  ok(s.g.msgsFor('D').some(function (m) { return m.k === 'clue' && m.by === 'B'; }), 'a clue reaches everyone, with who found it');

  // ---- to one of several
  ok(s.cmd('A', 'give page to cleo') && s.has('C', 'page'), 'handing something to one of them');
  ok(s.saw('C', /Ann hands you the page/) && !s.saw('B', /hands you the page/), 'only they are told');
  ok(s.cmd('C', 'give page to the second violin') && s.has('B', 'page'), 'by their part');
  ok(s.cmd('B', 'send page to dan') && s.has('D', 'page') && s.saw('D', /from Ben/), 'sending to one who is elsewhere');
  ok(s.cmd('D', 'send page', true) === false && s.has('D', 'page') && /Send it to whom\? \(Ann, Ben, or Cleo\)/.test(s.last('D')), 'sending to nobody in particular asks: ' + s.last('D'));
  ok(s.cmd('D', 'give page to ann', true) === false && /isn’t here/.test(s.last('D')), 'not across the house');
  ok(s.cmd('B', 'show page to dan', true) === false, 'not what one has not');
  s.cmd('D', 'show candle to ben');
  ok(s.g.msgsFor('B').some(function (m) { return m.k === 'ping' && m.by === 'D' && m.target.id === 'candle'; }) && !s.g.msgsFor('A').some(function (m) { return m.k === 'ping'; }), 'showing something to one of them');
  ok(s.cmd('B', 'examine candle') && s.saw('B', /A candle\./), 'which they can then read');
  s.ev('A', { type: 'ping', what: 'here', to: 'D' });
  ok(s.g.msgsFor('D').filter(function (m) { return m.k === 'ping'; }).length === 1 && s.g.msgsFor('B').filter(function (m) { return m.k === 'ping'; }).length === 1, 'a ping to one');
  s.ev('A', { type: 'ping', what: 'wait' });
  ok(['B', 'C', 'D'].every(function (x) { return s.g.msgsFor(x).some(function (m) { return m.k === 'ping' && m.text === 'wait'; }); }), 'a ping to everybody');
  ok(!s.g.parse('A', 'give bow to partner').ev, '“partner” is nobody in particular among four');

  // ---- what the page shows
  var v = s.g.view('A');
  ok(v.others.length === 3 && v.others.map(function (o) { return o.lane; }).join('') === 'BCD' && v.others[0].same && !v.others[2].same && v.others[2].roomName === 'Cellar' && v.others[2].items.indexOf('page') >= 0, 'view: the others');
  ok(v.gather && v.gather.left.length === 4 && v.gather.label === 'Take a chair', 'view: what everyone has to do');
  ok(s.g.map('A').who.length === 3 && s.g.stats().D && s.g.stats().names.D === 'Dan', 'map and stats know all four');

  // ---- conditions and actions for everyone
  s.cmd('A', 'sit on chair'); s.cmd('B', 'sit on chair'); s.cmd('C', 'sit on chair');
  ok(s.g.cond('D', 'count.sat=3 !all.sat any.sat them.sat !me.sat A.sat') && S().ch === 0, 'three of four sit');
  ok(s.g.view('D').gather.left.join('') === 'D', 'view: whom they wait for');
  ok(s.cmd('A', 'east', true) === false && s.saw('A', /Not before everyone has sat/), 'the way is shut until all have');
  s.cmd('D', 'up'); s.cmd('D', 'sit on chair');
  ok(S().ch === 1 && s.saw('A', /You first\./) && s.saw('D', /Then you\./) && !s.saw('B', /You first/), 'the chapter turns for all, each with their own words');
  ok(s.g.msgsFor('A').some(function (m) { return m.k === 'chapter' && m.text === 'Two for A'; }) && s.g.msgsFor('C').some(function (m) { return m.k === 'chapter' && m.text === 'Two'; }), 'and their own title');
  ok(s.g.cond('A', 'together') && s.g.view('A').gather === null, 'together, and nothing more to wait for');

  // ---- a hold for all four, in different rooms
  s.cmd('D', 'down'); s.cmd('C', 'up'); s.cmd('A', 'pull rope'); s.cmd('B', 'pull rope'); s.cmd('C', 'pull rope');
  ok(s.g.cond('D', 'thold:bell:a thold:bell:c !hold:bell:d') && !S().items.crown, 'three hold; nothing yet');
  s.cmd('D', 'pull rope');
  ok(s.has('C', 'crown') && ['A', 'B', 'C', 'D'].every(function (x) { return s.saw(x, /The bell rings\./) && !S().p[x].hold; }), 'the fourth makes it ring, for the one whose part it is');

  // ---- actions by player
  var ctx = function (fn) { s.g._withCtx('A', { by: 'A', n: 999, t: s.t }, fn); };
  ctx(function (c) { c.act('lset:C:x tset:y bset:z move:D:attic hand:B:candle notefor:C:n1 bnote:n1'); });
  ok(s.g.cond('C', 'me.x me.y me.z') && s.g.cond('A', '!me.x !me.y me.z') && s.room('D') === 'attic' && s.has('B', 'candle') && Object.keys(S().notes).length === 4, 'lset, tset, bset, move, hand, notefor, bnote');
  ctx(function (c) { c.act('lclr:C:x bclr:z bothgo:cellar'); });
  ok(s.g.cond('C', '!me.x !me.z') && ['A', 'B', 'C', 'D'].every(function (x) { return s.room(x) === 'cellar'; }), 'lclr, bclr, bothgo');
  ctx(function (c) { c.say([{ say: 'You see {them}.', them: '{me} sees {them}.' }]); });
  ok(s.saw('A', /You see Ben, Cleo, and Dan\./) && s.saw('C', /Ann sees Cleo\./) && s.saw('D', /Ann sees Dan\./), 'who {them} is depends on who reads');

  // ---- accusing and choosing
  s.ev('A', { type: 'accuse', who: 'plum' }); s.ev('B', { type: 'accuse', who: 'plum' }); s.ev('C', { type: 'accuse', who: 'plum' });
  ok(!s.saw('A', /Everyone has said/) && /It needs Dan’s too/.test(s.g.msgsFor('C').pop().text), 'an accusation waits for the last');
  s.ev('D', { type: 'accuse', who: 'plum' });
  ok(s.saw('A', /Everyone has said/), 'and comes out when all have made theirs');
  s.ev('A', { type: 'choose', choice: 'yes' }); s.ev('B', { type: 'choose', choice: 'no' }); s.ev('C', { type: 'choose', choice: 'yes' });
  ok(!S().ended && /Still to say: Dan/.test(s.g.msgsFor('C').pop().text), 'a choice waits for everybody');
  s.ev('D', { type: 'choose', choice: 'no' });
  ok(!S().ended && s.saw('B', /It stands even: “Yes” \(Ann and Cleo\) and “No” \(Ben and Dan\)/), 'two against two settles nothing');
  s.ev('B', { type: 'choose', choice: 'yes' });
  ok(S().ended && s.flag('chose:yes') && s.saw('D', /Yes it is/), 'most of them decide');

  // ---- the same events in any order give the same game
  var g2 = new E.Game(HOUSE, { debug: true }); g2.add(s.all().slice().reverse());
  var g3 = new E.Game(HOUSE, { debug: true }); s.all().forEach(function (e) { g3.add([e]); });
  ok(JSON.stringify(g2.state) === JSON.stringify(g3.state) && JSON.stringify(g2.log) === JSON.stringify(g3.log), 'replayed in any order, the same game');
})();

// ---------------------------------------------------------------- two people, four parts: each of them has one voice
(function () {
  var s = new K.Session(HOUSE, t);
  s.ev('A', { type: 'join', name: 'Ann' }); s.ev('B', { type: 'join', name: 'Ben' }); s.ev('C', { type: 'join', name: 'Viola', co: 'A' }); s.ev('D', { type: 'join', name: 'Cello', co: 'B' });
  ok(s.g.state.p.C.co === 'A' && !s.g.state.p.A.co && s.g.view('A').others[1].co === 'A', 'a part says who plays it as well');
  s.ev('A', { type: 'accuse', who: 'plum' });
  ok(!s.saw('A', /Everyone has said/), 'one of the two has not accused yet');
  s.ev('B', { type: 'accuse', who: 'plum' });
  ok(s.saw('A', /Everyone has said/) && s.saw('D', /Everyone has said/), 'the parts played as well are not waited for');
  s.ev('A', { type: 'choose', choice: 'no' });
  ok(!s.g.state.ended, 'nor does one decide alone');
  s.ev('B', { type: 'choose', choice: 'yes' });
  ok(!s.g.state.ended, 'one against one is no majority');
  s.ev('A', { type: 'choose', choice: 'yes' });
  ok(s.g.state.ended && s.g.state.flags['chose:yes'], 'two voices are enough for four parts');
})();
(function () {
  var s = new K.Session(HOUSE, t); s.seat();
  var out = function (p) { return s.g.msgsFor(p).filter(function (m) { return m.k === 'ping' || m.k === 'pingout'; }); };
  s.ev('A', { type: 'ping', what: 'here', to: 'B' });
  ok(out('A')[0].whom === 'B' && out('B').length === 1 && !out('C').length && !out('D').length, 'asked of one, only that one hears, and you know whom you asked');
  s.ev('A', { type: 'chat', text: 'x' });
  s.cmd('B', 'take page'); s.cmd('B', 'give page to ann');
  var xs = function (p) { return s.g.msgsFor(p).filter(function (m) { return m.k === 'xfer'; }); };
  ok(xs('A').length === 1 && xs('B').length === 1 && xs('B')[0].whom === 'A' && xs('A')[0].by === 'B' && !xs('C').length, 'a thing handed over is noted once with each of the two, and nobody else');
  s.ev('A', { type: 'ping', what: 'here' });
  ok(out('A')[1].whom == null && out('B').length === 2 && out('C').length === 1 && out('D').length === 1, 'asked of all, all of them do');
})();

// ---------------------------------------------------------------- three, each in a place and a year of their own
var YEARS = {
  id: 'years3', title: 'Years', players: 3,
  seats: { A: { name: 'One', role: 'The clerk', line: 'In 1893.' }, B: { name: 'Two', role: 'The keeper', line: 'In 1936.' }, C: { name: 'Three', role: 'The operator', line: 'In 1974.' } },
  start: { A: 'a1', B: 'b1', C: 'c1' },
  rooms: {
    a1: { name: 'Salt Inn', of: 'A', pos: [0, 0], desc: 'An inn.', exits: { e: 'a2' } }, a2: { name: 'Hall', of: 'A', pos: [1, 0], desc: 'A hall.', exits: { w: 'a1' } },
    b1: { name: 'Kitchen', of: 'B', pos: [0, 0], desc: 'A kitchen.', exits: { e: 'b2' } }, b2: { name: 'Stair', of: 'B', pos: [1, 0], desc: 'A stair.', exits: { w: 'b1' } },
    c1: { name: 'Hut', of: 'C', pos: [0, 0], desc: 'A hut.', exits: {} }
  },
  items: { coin: { name: 'coin', at: 'room:a1', desc: 'A coin.' } }, features: {}, npcs: {}, clues: {}, puzzles: {},
  chapters: [{ title: 'Nine', clock: '21:00', date: { A: '1893-12-31', B: '1936-12-31', C: '1974-12-31' }, sub: { A: 'Hask', B: 'Fennick', C: 'Skarth' } }],
  chat: { if: 'heard', no: 'Nobody hears you.' },
  noSend: { if: 'joined', say: 'Nothing goes forward in time but what waits.' }, noShow: { if: 'joined', say: 'There is no showing it. Say it.' }
};
ok(E.lint(YEARS).length === 0, 'the years have no errors: ' + E.lint(YEARS).join('; '));
(function () {
  var s = new K.Session(YEARS, t, { world: { weather: [{ is: 'snow', if: 'isA' }, { is: 'storm', if: 'isB' }, { is: 'clear' }], rooms: {} } });
  s.seat(); s.cmd('A', 'east'); s.cmd('B', 'east');
  ok(s.g.map('A').rooms.map(function (r) { return r.id; }).join() === 'a1,a2' && s.g.map('B').rooms.map(function (r) { return r.id; }).join() === 'b1,b2', 'each has a map of their own place');
  ok(!s.g.map('A').who.length && !s.g.view('A').others[0].mine, 'the others are not on it');
  ok(s.g.parse('A', 'go to kitchen').ev == null && s.g.parse('A', 'go to salt inn').ev.to === 'a1', 'nobody walks into another year');
  ok(s.g.clock('A').date === '1893-12-31' && s.g.clock('B').day === 'Thursday' && s.g.clock('C').date === '1974-12-31' && s.g.clock('C').label === 'Skarth', 'each has their own date: ' + s.g.clock('B').day);
  ok(s.g.view('A').world.weather.id === 'snow' && s.g.view('B').world.weather.id === 'storm' && s.g.view('C').world.weather.id === 'clear', 'and their own sky');
  ok(s.ev('A', { type: 'chat', text: 'hello' }) === false && s.saw('A', /Nobody hears you/) && !s.saw('B', /hello/), 'nobody is heard until the story lets them');
  s.cmd('A', 'west'); s.cmd('A', 'take coin');
  ok(s.cmd('A', 'send coin to ben', true) === false && s.saw('A', /Nothing goes forward/) && s.has('A', 'coin'), 'nothing is sent');
  ok(s.cmd('A', 'show coin to ben', true) === false && s.saw('A', /Say it/), 'nor shown');
  s.g._withCtx('A', { by: 'A', n: 999, t: s.t }, function (c) { c.act('set:heard'); });
  s.ev('A', { type: 'chat', text: 'hello' });
  ok(s.saw('B', /hello/) && s.saw('C', /hello/), 'then everyone is');
})();

// ---------------------------------------------------------------- a player's own words, and voices that stop
var WORDS = Object.assign({}, YEARS, {
  id: 'words3', triggers: [{ id: 'hear', if: 'A.has:coin', do: 'set:heard' }, { id: 'hush', if: 'at:coin:a2', do: 'lset:A:still' }],
  chat: { if: 'heard !me.still', no: 'It lies still.', hear: '!me.still' },
  keeps: {
    word: { verbs: ['whisper', 'breathe'], if: 'isA heard', no: 'Nobody is near enough.', letters: true, min: 3, max: 14, short: 'One word. She will hold on to one.', say: 'You say it: {kept:word}.', all: { B: 'Far off, a whisper.' }, do: 'set:told' },
    line: { verbs: ['write'], if: 'isB heard', min: 2, max: 40, rules: [{ if: 'kept:word', say: 'You write: “{kept:line}”.' }, { say: 'You write. Nobody has said {kept:word} yet.' }] }
  },
  puzzles: {
    gate: { title: 'The gate', spec: { kind: 'keys', kept: true, ask: 'The word?', answer: '{kept:word}', near: { x: 'not {kept:word}' } } },
    plain: { title: 'Plain', spec: { kind: 'keys', answer: '{kept:word}' } }
  }
});
ok(E.lint(WORDS).length === 0, 'the words have no errors: ' + E.lint(WORDS).join('; '));
ok(E.lint(Object.assign({}, WORDS, { triggers: [{ id: 'x', if: 'kept:nothing', say: 'x' }] })).some(function (x) { return /nothing keeps nothing/.test(x); }), 'a word nobody keeps is an error');
(function () {
  var s = new K.Session(WORDS, t); s.seat();
  ok(s.cmd('A', 'whisper lantern', true) === false && s.saw('A', /Nobody is near enough/) && !s.g.cond('A', 'kept:word'), 'not before its time');
  s.cmd('A', 'take coin');
  s.cmd('B', 'write hello');
  ok(s.saw('B', /Nobody has said … yet/), 'what is not kept yet is left open');
  ok(s.g.parse('C', 'write hello').ev == null || s.g.parse('C', 'write hello').ev.v !== 'keep', 'and nobody else has the verb');
  ok(s.cmd('A', 'whisper', true) === false && s.saw('A', /One word\. She will/), 'nothing is no word');
  ok(s.cmd('A', 'whisper the old bell', true) === false && s.cmd('A', 'whisper ab', true) === false && s.cmd('A', 'whisper supercalifragilistic', true) === false && !s.g.state.kept.word, 'nor are three, nor two letters, nor twenty');
  s.cmd('A', 'whisper “Crème!”');
  ok(s.g.state.kept.word === 'creme' && s.saw('A', /You say it: creme\./) && s.saw('B', /Far off, a whisper/) && s.g.state.flags.told, 'a word is kept in plain letters: ' + s.g.state.kept.word);
  ok(s.g.puzzleSpec('B', 'gate').answer === 'creme' && s.g.puzzleSpec('B', 'gate').near.x === 'not creme' && WORDS.puzzles.gate.spec.answer === '{kept:word}', 'a puzzle can ask for it');
  ok(s.g.puzzleSpec('B', 'plain').answer === '{kept:word}', 'only one that says so');
  s.cmd('B', 'write @dorcas: [[a|b]] {me} *go* <b>It is a long line and it goes on</b>');
  ok(!/[\[\]{}*<>|@]/.test(s.g.state.kept.line) && s.g.state.kept.line.length <= 40, 'what is written is words and nothing else: ' + s.g.state.kept.line);
  s.ev('A', { type: 'chat', text: 'one' });
  s.cmd('A', 'east'); s.cmd('A', 'drop coin');
  ok(s.ev('A', { type: 'chat', text: 'two' }) === false && s.saw('A', /It lies still/), 'a voice can stop');
  s.ev('B', { type: 'chat', text: 'three' });
  ok(s.saw('B', /one/) && !s.saw('B', /^two$/) && s.saw('C', /three/) && !s.saw('A', /three/), 'and then hears nobody, while the others go on');
  // it all comes back from the moves alone
  var g2 = new E.Game(WORDS, { debug: true }); g2.add([].concat(s.lanes.C, s.lanes.B, s.lanes.A));
  ok(g2.state.kept.word === 'creme' && g2.state.kept.line === s.g.state.kept.line && g2.msgsFor('B').length === s.g.msgsFor('B').length, 'and the moves alone bring it all back');
})();
// ---------------------------------------------------------------- everybody has a beginning
(function () {
  var S0 = JSON.parse(JSON.stringify(YEARS, function (k, v) { return typeof v === 'function' ? undefined : v; }));
  S0.chapters = [{ title: 'Nine', intro: { A: 'The first beginning.', any: 'Another beginning, {me}.' } }, { title: 'Ten', intro: 'It is ten.' }];
  S0.onJoin = { say: 'Before it all.' }; S0.items.coin.verbs = { clean: { do: 'ch:1', say: 'Time goes.' } };
  var s = new K.Session(S0, t), said = function (x) { return s.g.msgsFor(x).filter(function (m) { return m.k === 'narr'; }).map(function (m) { return m.text; }); };
  s.seat('A', 'B');
  ok(said('A').slice(0, 2).join('|') === 'Before it all.|The first beginning.' && said('B').slice(0, 2).join('|') === 'Before it all.|Another beginning, Ben.', 'each has it on coming in: ' + said('B').slice(0, 2).join('|'));
  ok(said('A').filter(function (x) { return x === 'The first beginning.'; }).length === 1, 'and once');
  s.cmd('A', 'clean coin'); s.seat('C');
  ok(said('C').slice(0, 3).join('|') === 'Before it all.|Another beginning, Cleo.|It is ten.', 'who comes late hears both: ' + said('C').slice(0, 3).join('|'));
})();
t.done('keepers-many');
