// node txt/widgets/whoknows/whoknows.test.js
const assert = require('assert');
const M = require('./whoknows.js');
const S = require('./whoknows-sample.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

// ---- a small cast for the dialogue snippets
const CAST = [
  { id: 'r', name: 'Reader', reader: 1 },
  { id: 'anna', name: 'Anna', al: ['Anna Vole', 'Mrs. Vole'], pr: 'she' },
  { id: 'ben', name: 'Ben', al: ['Benjamin'], pr: 'he' },
  { id: 'carl', name: 'Carl', al: ['Dr. Carl Ost', 'the doctor'], pr: 'he' },
  { id: 'dana', name: 'Dana', pr: 'she' }
];
const FACTS = [
  { id: 'gold', text: 'The gold is in the well', keys: ['the gold', 'in the well'] },
  { id: 'heir', text: 'Ben is the heir', keys: ['heir', 'inherit*'] },
  { id: 'dead', text: 'The judge is dead', keys: ['judge is dead', 'killed the judge'] }
];
const proj = (o = {}) => Object.assign({ chars: CAST.map(c => Object.assign({ al: [], pr: '' }, c)), facts: FACTS, events: [], scenes: [], marks: [] }, o);
const names = { anna: 'Anna', ben: 'Ben', carl: 'Carl', dana: 'Dana', me: 'Me' };
// the speakers of each line, in order; '?' for no one, or the unknown name found
function speakers(text, opts = {}, P = proj()) {
  const R = M.run(text, P, opts);
  return R.lines.map(l => (l.c ? names[l.c] || l.c : l.name ? '+' + l.name : '?')).join(' ');
}

// ---- dialogue and speakers: 60+ snippets
const SNIPS = [
  // tags after the line, straight and curly quotes
  ['"Come in," said Anna.', 'Anna'],
  ['“Come in,” said Anna.', 'Anna'],
  ['"Come in," Anna said.', 'Anna'],
  ['“Where?” asked Ben.', 'Ben'],
  ['"Nowhere," Ben replied quietly.', 'Ben'],
  ['"I know," whispered Dana.', 'Dana'],
  ['"Stop!" Carl shouted.', 'Carl'],
  ['“Fine,” muttered Mrs. Vole.', 'Anna'],
  ['"Sit," said Dr. Carl Ost.', 'Carl'],
  ['"Later," the doctor said.', 'Carl'],
  ['"Not now," said Benjamin.', 'Ben'],
  // tags before the line
  ['Anna said, "Come in."', 'Anna'],
  ['Ben asked: “Why?”', 'Ben'],
  ['Then Dana whispered, "Look."', 'Dana'],
  // tag in the middle of a line
  ['"Well," said Anna, "that is that."', 'Anna'],
  ['“If you go,” Ben said, “I go too.”', 'Ben'],
  // pronoun tags
  ['Anna came in.\n\n"Cold out," she said.', 'Anna'],
  ['Ben sat down.\n\n"I am tired," he said.', 'Ben'],
  ['Anna looked at Ben.\n\n"You lied," he said.', 'Ben'],
  ['Ben looked at Anna.\n\n"You lied," she said.', 'Anna'],
  ['Carl and Dana waited.\n\n"Well?" she asked.', 'Dana'],
  // beats: action in the same paragraph
  ['Anna set down her cup. "It is late."', 'Anna'],
  ['Carl rubbed his eyes. "Again?"', 'Carl'],
  ['"Again?" Carl rubbed his eyes.', 'Carl'],
  ['At the door, Dana stopped. "Wait."', 'Dana'],
  ['She shook her head. "No."', '?'],
  ['Anna nodded. She shook her head. "No."', 'Anna'],
  // turns: no tags after the first two
  ['"Hello," said Anna.\n\n"Hi," said Ben.\n\n"How are you?"\n\n"Fine."', 'Anna Ben Anna Ben'],
  ['"One," said Carl.\n\n"Two," said Dana.\n\n"Three."\n\n"Four."\n\n"Five."', 'Carl Dana Carl Dana Carl'],
  ['Ben walked in. "Morning."\n\nAnna did not look up. "Is it?"\n\n"It was."', 'Ben Anna Ben'],
  // turns reset after a long stretch of narration
  ['"Yes," said Anna.\n\n"No," said Ben.\n\nThe rain went on for hours and hours, and the gutters filled and spilled, and the street went dark, and the lamps came on one by one along the long road down to the harbor where the boats knocked against each other all night long without anyone to hear them at all.\n\nDana came in. "Who is hungry?"', 'Anna Ben Dana'],
  // continued speech over paragraphs (no closing quote)
  ['"I went to the well," said Anna. "It was dark.\n\n"Then I heard a voice."', 'Anna Anna'],
  ['“First,” said Ben, “we wait.\n\n“Then we run.”\n\n“Where?” asked Dana.', 'Ben Ben Dana'],
  // two lines in one paragraph by one speaker
  ['"Go," said Carl. "Now."', 'Carl'],
  // single quotes (British style)
  ["'Come in,' said Anna.", 'Anna'],
  ["'Where?' asked Ben. 'Here?'", 'Ben'],
  ["'Don't,' said Dana. 'It's not ours.'", 'Dana'],
  ["Ben's hat fell. 'Oh no,' he said.", 'Ben'],
  // apostrophes are not quotes
  ["Anna's dog barked at Ben's cat, and the cats' bowls rattled.", ''],
  // dashes (European style)
  ['— Come in, said Anna.\n— Thank you, said Ben.', 'Anna Ben'],
  ['— Where is it? asked Carl.\n— In the well, Dana said.\n— Are you sure?', 'Carl Dana Carl'],
  ['– Who is there?\n– Me, said Ben.', '? Ben'],
  // narrator "I"
  ['"Come in," I said.', 'Me', { narr: 'me' }],
  ['I put down the cup. "It is late."', 'Me', { narr: 'me' }],
  ['"Come in," I said.\n\n"Thanks," said Anna.\n\n"Tea?"', 'Me Anna Me', { narr: 'me' }],
  // names not in the cast are found and offered
  ['"Hello," said Edgar.', '+Edgar'],
  ['"Hello," Mabel whispered.', '+Mabel'],
  ['"Fine," said Mabel.\n\n"Good," said Anna.\n\n"Is it?"', '+Mabel Anna +Mabel'],
  // a name inside the speech is not its speaker
  ['"Anna, come here," said Ben.', 'Ben'],
  ['"Ben did it," Anna said.', 'Anna'],
  ['Dana pointed. "Ask Carl," she said.', 'Dana'],
  // verbs of saying of many kinds
  ['"Yes," Anna agreed.', 'Anna'],
  ['"No!" Ben snapped.', 'Ben'],
  ['"Maybe," Carl admitted.', 'Carl'],
  ['"Run," Dana breathed.', 'Dana'],
  ['"Please," begged Anna.', 'Anna'],
  ['"Ha," laughed Ben.', 'Ben'],
  // said + adverb + name order
  ['"Sorry," said Anna softly.', 'Anna'],
  ['"Sorry," Anna said softly to Ben.', 'Anna'],
  // a quote in a heading or a blockquote is not dialogue
  ['# "The Gold"\n\n"Mine," said Ben.', 'Ben'],
  ['> "To be or not to be."\n\n"Hamlet," said Carl.', 'Carl'],
  // several speakers in a scene with interruptions
  ['"Who took it?" asked Anna.\n\nNobody spoke.\n\n"I did," said Carl.\n\n"You?" Dana laughed.', 'Anna Carl Dana'],
  // nested quotes
  ['"He said \'run\' and ran," said Ben.', 'Ben'],
  ['“She wrote ‘come home’ on the card,” said Anna.', 'Anna'],
  // a tag that points to the previous speaker by pronoun after two speakers
  ['"Hi," said Ben.\n\n"Hi," said Anna.\n\n"Nice day," he said.', 'Ben Anna Ben'],
  // asked + "the doctor"
  ['"Pain?" the doctor asked.\n\n"Some," said Dana.', 'Carl Dana']
];

test('dialogue and speakers: ' + SNIPS.length + ' snippets', () => {
  const bad = [];
  SNIPS.forEach(([text, want, o]) => {
    let P = proj();
    if (o && o.narr) P = proj({ chars: P.chars.concat([{ id: 'me', name: 'Ines', al: [], pr: 'she', narr: 1 }]) });
    const got = speakers(text, {}, P);
    if (got !== want) bad.push(JSON.stringify(text.slice(0, 60)) + ' → ' + got + ' (want ' + want + ')');
  });
  assert(SNIPS.length >= 60, 'at least 60 snippets');
  assert(!bad.length, bad.join('\n'));
});

test('quote styles are told apart', () => {
  assert.strictEqual(M.quoteStyle('"Hi," she said. "Bye."'), 'double');
  assert.strictEqual(M.quoteStyle("'Hi,' she said. 'Bye.' 'Yes.'"), 'single');
  assert.strictEqual(M.quoteStyle('— Hi, she said.\n— Bye.\n— Yes.'), 'dash');
  assert.strictEqual(M.quoteStyle("It's Anna's. Don't."), 'double');
});

test('fact touches: stems, prefixes, near misses, negation, questions', () => {
  const P = proj();
  const R = M.run('"He inherits all of it," said Anna.\n\n"The heirs are gone," said Ben.\n\n"Not the gold," said Carl.\n\n"The judge is dead?" asked Dana.\n\n"The gld is in the well," said Anna.', P, {});
  const t = R.touches;
  const of = (f, i) => t.filter(x => x.f === f && x.from >= R.lines[i].from && x.to <= R.lines[i].to + 1);
  assert(of('heir', 0).length, 'inherit* matches inherits');
  assert(of('heir', 1).length, 'heir matches heirs');
  assert(of('gold', 2).length && of('gold', 2)[0].neg, 'negation seen');
  assert(of('dead', 3).length && of('dead', 3)[0].ask, 'question seen');
  assert(of('gold', 4).length, 'the well still found');
});

test('scenes split by headings, rules and by hand', () => {
  const t = '# Book\n\n## One\n\nA b c.\n\n***\n\nD e f.\n\n## Two\n\nG h.\n\n---\n\nI j.';
  assert.strictEqual(M.scenesOf(t, 'auto').length, 4);
  assert.strictEqual(M.scenesOf(t, 'headings').length, 2);
  assert.strictEqual(M.scenesOf('A.\n\n***\n\nB.\n\n* * *\n\nC.', 'rules').length, 3);
  const plain = 'Para one.\n\nPara two.\n\nPara three.';
  assert.strictEqual(M.scenesOf(plain, 'auto').length, 1);
  assert.strictEqual(M.scenesOf(plain, 'hand', [{ pos: plain.indexOf('Para two'), j: 0 }]).length, 2);
  const joined = M.scenesOf(t, 'auto', [{ pos: t.indexOf('***'), j: 1 }]);
  assert.strictEqual(joined.length, 3, 'a join removes a break');
  assert.strictEqual(M.scenesOf('', 'auto').length, 1);
  assert(M.scenesOf('Chapter 1\n\nText.\n\nChapter 2\n\nMore.', 'auto').length === 2, 'Chapter lines');
});

// ---- the sample
const st0 = M.clean(M.fromSample(S, 'sample', 1));
const P0 = M.project(st0, 'sample');
const R0 = M.run(S.text, P0, {});
const m0 = M.matchScenes(S.text, R0.scenes, P0.scenes);
const rows0 = m0.rows.map(id => P0.scenes.find(r => r.id === id));
const slips = (opts, P = P0, R = R0, rows = rows0) => M.check(R, P, rows, opts).flags;
const fid = k => 'sample-f' + k, cid = k => 'sample-' + k;

test('sample: about 1,500 words, 9 scenes, all found again', () => {
  const words = S.text.split(/\s+/).filter(Boolean).length;
  assert(words > 1300 && words < 1700, words + ' words');
  assert.strictEqual(R0.scenes.length, 9);
  assert.deepStrictEqual(m0.lost, []);
  assert(m0.rows.every((id, i) => id === 'sample-s' + (i + 1)));
});

test('sample: every reference exists', () => {
  const C = new Set(S.cast.map(c => c.k).concat(['reader'])), F = new Set(S.facts.map(f => f.k));
  S.events.forEach(e => { assert(C.has(e[0]), 'char ' + e[0]); assert(F.has(e[1]), 'fact ' + e[1]); assert(e[2] >= 0 && e[2] <= 9, 'scene ' + e[2]); assert(M.STATES.includes(e[3]), e[3]); if (e[4]) assert(M.HOWS.includes(e[4]), e[4]); if (e[5]) assert(C.has(e[5]), 'by ' + e[5]); });
  const ids = new Set(); ['chars', 'facts', 'scenes', 'events'].forEach(t => st0[t].forEach(r => { assert(!ids.has(r.id), 'unique ' + r.id); ids.add(r.id); }));
  assert.strictEqual(st0.events.length, S.events.length, 'clean keeps every event');
  Object.keys(S.scenes).forEach(k => { const m = S.scenes[k]; if (m.pov) assert(C.has(m.pov)); });
});

test('sample: the three planted slips are found, and nothing else', () => {
  const f = slips({ strict: 'normal' });
  const got = f.map(x => x.kind + ' S' + (x.sc + 1) + ' ' + x.c.slice(7) + ' ' + x.f.slice(8) + ' ' + x.grade).sort();
  assert.deepStrictEqual(got, ['slip S2 mara B sure', 'slip S3 tom A sure', 'slip S6 mara E likely']);
  assert.deepStrictEqual(slips({ strict: 'normal', thoughts: true }).map(x => x.k).sort(), f.map(x => x.k).sort(), 'thoughts add nothing');
  assert.strictEqual(slips({ strict: 'relaxed' }).length, 2, 'relaxed keeps the sure ones');
  assert(slips({ strict: 'thorough' }).length >= 3);
});

test('sample: flag words name the scene and when they learn it', () => {
  const f = slips({ strict: 'normal' }).find(x => x.sc === 2);
  const w = M.sayFlag(f, P0, R0.scenes, rows0, S.text);
  assert.strictEqual(w.head, 'Tom says');
  assert(/new will/.test(w.line));
  assert.strictEqual(w.then, 'Tom learns it in scene 5.');
});

test('sample: Dot is offered as a character', () => {
  assert.deepStrictEqual(M.suggest(R0, P0).map(s => s[0]), ['Dot']);
});

test('answers: knows it, not meant', () => {
  const f = slips({ strict: 'normal' }).find(x => x.sc === 1);
  const st = M.clean(JSON.parse(JSON.stringify(st0)));
  st.events.push({ id: 'x1', u: 2, o: 99, p: 'sample', c: f.c, f: f.f, s: rows0[1].id, st: 'knows', how: '', by: '', note: '', a: M.anchor(S.text, f.from, f.from + 40) });
  const P = M.project(M.clean(st), 'sample');
  assert.strictEqual(slips({ strict: 'normal' }, P).length, 2, 'knowing from that line on removes it');
  const st2 = M.clean(JSON.parse(JSON.stringify(st0)));
  st2.marks.push({ id: 'm1', u: 2, o: 1, p: 'sample', k: f.k, v: 'no' });
  assert.strictEqual(slips({ strict: 'normal' }, M.project(M.clean(st2), 'sample')).length, 2, 'not meant');
  st2.marks[0].v = 'later';
  const l = slips({ strict: 'normal' }, M.project(M.clean(st2), 'sample'));
  assert.strictEqual(l.length, 3); assert(l.find(x => x.k === f.k).later);
});

test('a flag keeps its key after unrelated edits', () => {
  const f = slips({ strict: 'normal' });
  const t2 = 'A new first line.\n\n' + S.text.replace('Closing Time', 'Closing Time Again');
  const R = M.run(t2, P0, {}), m = M.matchScenes(t2, R.scenes, P0.scenes), rows = m.rows.map(id => P0.scenes.find(r => r.id === id) || { id, t: null });
  const g = M.check(R, P0, rows, { strict: 'normal' }).flags;
  assert.deepStrictEqual(g.map(x => x.k).sort(), f.map(x => x.k).sort());
});

test('removing the slip from the text removes the flag', () => {
  const t2 = S.text.replace("They were your father's clocks.", 'They were old clocks.');
  const R = M.run(t2, P0, {}), m = M.matchScenes(t2, R.scenes, P0.scenes), rows = m.rows.map(id => P0.scenes.find(r => r.id === id) || { id, t: null });
  assert.strictEqual(M.check(R, P0, rows, { strict: 'normal' }).flags.length, 2);
});

// ---- matrix logic
test('matrix: states by scene, the Reader in reading order', () => {
  const T = M.timeline(P0, rows0);
  assert.strictEqual(T.after(cid('mara'), fid('B'), 5).st, 'unknown');
  assert.strictEqual(T.after(cid('mara'), fid('B'), 6).st, 'knows');
  assert.strictEqual(T.after(cid('tom'), fid('B'), 4).st, 'suspects');
  assert.strictEqual(T.after(cid('tom'), fid('B'), 8).st, 'knows');
  assert.strictEqual(T.after(cid('arno'), fid('A'), -1).st, 'knows', 'always knew');
  assert.strictEqual(T.after('sample-reader', fid('D'), 0).st, 'suspects');
  assert.strictEqual(T.after('sample-reader', fid('D'), 7).st, 'knows');
  assert.strictEqual(T.learns(cid('mara'), fid('E'), 5), 7);
  assert.strictEqual(T.learns(cid('mara'), fid('E'), 8), -1);
});

test('matrix: a flashback counts in story time', () => {
  // scene 4 (index 3) happens before scene 1: what Ines learns there she knows in scene 1
  const T = M.timeline(P0, rows0);
  assert(rows0[3].t != null && rows0[3].t < 1);
  assert.strictEqual(T.after(cid('ines'), fid('E'), 0).st, 'knows');
  assert(T.after(cid('ines'), fid('E'), 0).late, 'marked as learned later in the reading');
  // ... but the Reader only learns it when reading scene 4
  assert.strictEqual(T.after('sample-reader', fid('A'), 2).st, 'suspects');
  assert.strictEqual(T.after('sample-reader', fid('A'), 3).st, 'knows');
  // without the flashback time, Ines's "safe key" in scene 2 is a slip
  const st = JSON.parse(JSON.stringify(st0)); st.scenes.find(s => s.id === 'sample-s4').t = null;
  const P = M.project(M.clean(st), 'sample'), rows = m0.rows.map(id => P.scenes.find(r => r.id === id));
  const f = M.check(R0, P, rows, { strict: 'normal' }).flags;
  assert(f.some(x => x.c === cid('ines') && x.f === fid('E') && x.sc === 1), 'flagged without the flashback');
});

test('matrix: forgets and pretends, at a place in a scene', () => {
  const P = proj({ events: [
    { id: 'e1', c: 'anna', f: 'gold', s: 's1', st: 'knows', o: 1 },
    { id: 'e2', c: 'anna', f: 'gold', s: 's3', st: 'forgets', o: 2 },
    { id: 'e3', c: 'ben', f: 'gold', s: 's2', st: 'pretends', o: 3, a: { q: 'x' } }
  ] });
  const rows = [{ id: 's1', t: null }, { id: 's2', t: null }, { id: 's3', t: null }];
  const T = M.timeline(P, rows, e => (e.a ? 50 : null));
  assert.strictEqual(T.after('anna', 'gold', 1).st, 'knows');
  assert.strictEqual(T.after('anna', 'gold', 2).st, 'forgets');
  assert.strictEqual(T.at('ben', 'gold', 1, 40).st, 'unknown');
  assert.strictEqual(T.at('ben', 'gold', 1, 60).st, 'pretends');
  assert(M.knowing('pretends') && !M.knowing('suspects'));
});

test('flags: knowledge from someone who could not have it, and facts nobody learns', () => {
  const P = proj({ events: [{ id: 'e1', c: 'anna', f: 'gold', s: 's1', st: 'knows', how: 'told', by: 'ben', o: 1 }] });
  const R = M.run('## One\n\n"Hello," said Anna.', P, {});
  const rows = [{ id: 's1', t: null }];
  const f = M.check(R, P, rows, { strict: 'normal' }).flags;
  assert(f.some(x => x.kind === 'source' && x.c === 'anna'), 'source');
  assert(f.some(x => x.kind === 'nobody' && x.f === 'heir'), 'nobody');
});

test('flags: a point of view slip in narration (option)', () => {
  const P = proj({ pov: 'anna' });
  const text = '## One\n\nAnna walked to the yard. She thought of the gold in the well and smiled.\n\n"Nice day," said Ben.\n\n## Two\n\n"The gold is in the well," Ben told her.';
  const R = M.run(text, P, { thoughts: true });
  P.events = [{ id: 'e', c: 'anna', f: 'gold', s: 'b', st: 'knows', o: 1 }];
  const rows = [{ id: 'a', t: null }, { id: 'b', t: null }];
  const on = M.check(R, P, rows, { strict: 'normal', thoughts: true }).flags.filter(x => x.kind === 'pov');
  const off = M.check(M.run(text, P, {}), P, rows, { strict: 'normal' }).flags.filter(x => x.kind === 'pov');
  assert(on.length >= 1 && on[0].c === 'anna', 'found with the option');
  assert.strictEqual(off.length, 0, 'not without it');
});

// ---- anchors
test('anchors find their place after edits', () => {
  const t = 'One two three. The safe key is behind the dial, she said. Four five six. The safe key again.';
  const from = t.indexOf('The safe key'), to = from + 'The safe key is behind the dial'.length;
  const a = M.anchor(t, from, to);
  assert.deepStrictEqual(M.resolve(t, a), { from, to });
  const t2 = 'NEW TEXT AT THE START. ' + t;
  assert.deepStrictEqual(M.resolve(t2, a), { from: from + 23, to: to + 23 });
  const t3 = t.replace('One two three.', 'One.');
  assert.strictEqual(t3.slice(M.resolve(t3, a).from, M.resolve(t3, a).to), 'The safe key is behind the dial');
  const t4 = t.replace('behind the dial', 'behind the old dial');
  const r4 = M.resolve(t4, a);
  assert(r4 && t4.slice(r4.from, r4.from + 12) === 'The safe key', 'a changed phrase is found by its start');
  assert.strictEqual(M.resolve('Nothing like it here at all.', a), null);
  assert.strictEqual(M.resolve(t, null), null);
  const twice = 'x said "go". y said "go". z said "go".', b = M.anchor(twice, twice.indexOf('y said'), twice.indexOf('y said') + 11);
  assert.strictEqual(M.resolve('AA ' + twice, b).from, twice.indexOf('y said') + 3, 'the right one of several');
});

test('scene rows follow their scenes after edits', () => {
  const t2 = S.text.replace('## Inventory', '## Inventory\n\nA new paragraph added here.\n\n## A New Scene\n\nIt was quiet.');
  const R = M.run(t2, P0, {}), m = M.matchScenes(t2, R.scenes, P0.scenes);
  assert.strictEqual(R.scenes.length, 10);
  assert.strictEqual(m.rows[2], 'sample-s3'); assert.strictEqual(m.rows[3], null); assert.strictEqual(m.rows[4], 'sample-s4');
  const t3 = S.text.replace(/## Dot's[\s\S]*?(?=## The Safe)/, '');
  const m3 = M.matchScenes(t3, M.run(t3, P0, {}).scenes, P0.scenes);
  assert.deepStrictEqual(m3.lost, ['sample-s5']);
});

// ---- kept data
test('clean: broken and strange data does not crash', () => {
  [undefined, null, 5, 'x', [], { projects: 'no' }, { projects: [null, 1, { id: 'p' }], chars: [{ id: 'c', p: 'p', hue: 99, pr: 'xx' }], facts: [{ id: 'f', p: 'p', keys: 'no' }], events: [{ id: 'e', p: 'p', c: 'c', f: 'f', st: 'flying' }, { id: 'e2', p: 'p', c: 'zz', f: 'f' }], scenes: [{ id: 's', p: 'p', t: 'abc', a: { q: 5 } }], marks: [{ id: 'm', p: 'q' }], gone: { x: 'y', z: 3 } }].forEach(raw => {
    const s = M.clean(raw);
    assert(Array.isArray(s.projects) && Array.isArray(s.events) && typeof s.gone === 'object');
    s.projects.forEach(p => { const P = M.project(s, p.id); M.check(M.run('"Hi," said Anna.', P, {}), P, [], {}); });
  });
  const s = M.clean({ projects: [{ id: 'p' }], chars: [{ id: 'c', p: 'p', hue: 99, pr: 'xx' }], facts: [{ id: 'f', p: 'p', keys: 'no' }], events: [{ id: 'e', p: 'p', c: 'c', f: 'f', st: 'flying' }, { id: 'e2', p: 'p', c: 'zz', f: 'f' }], scenes: [{ id: 's', p: 'p', t: 'abc' }], marks: [{ id: 'm', p: 'q' }], gone: { x: 'y', z: 3 } });
  assert.strictEqual(s.chars.find(c => c.id === 'c').hue, 11); assert.strictEqual(s.chars.find(c => c.id === 'c').pr, '');
  assert(s.chars.some(c => c.reader && c.id === 'p-reader'), 'a Reader is added');
  assert.deepStrictEqual(s.events.map(e => e.st), ['knows'], 'unknown char dropped, unknown state fixed');
  assert.strictEqual(s.scenes[0].t, null); assert.strictEqual(s.marks.length, 0); assert.deepStrictEqual(s.gone, { z: 3 });
  assert.deepStrictEqual(M.clean(M.clean(st0)), M.clean(st0), 'clean twice is clean once');
});

test('merge: both orders give the same, deletions win over old edits', () => {
  const a = M.clean(JSON.parse(JSON.stringify(st0))), b = M.clean(JSON.parse(JSON.stringify(st0)));
  a.events.push({ id: 'ea', u: 10, o: 50, p: 'sample', c: cid('tom'), f: fid('E'), s: 'sample-s2', st: 'suspects', how: '', by: '', note: '' });
  b.facts.find(f => f.id === fid('D')).text = 'Tom takes from the till'; b.facts.find(f => f.id === fid('D')).u = 20;
  b.events = b.events.filter(e => e.id !== 'sample-e0'); b.gone['sample-e0'] = 30;
  a.events.find(e => e.id === 'sample-e1').note = 'older edit'; a.events.find(e => e.id === 'sample-e1').u = 5;
  const ab = M.clean(M.merge(a, b)), ba = M.clean(M.merge(b, a));
  const sort = s => { const x = JSON.parse(JSON.stringify(s)); ['projects', 'chars', 'facts', 'scenes', 'events', 'marks'].forEach(t => x[t].sort((p, q) => (p.id < q.id ? -1 : 1))); return x; };
  assert.deepStrictEqual(sort(ab), sort(ba));
  assert(ab.events.some(e => e.id === 'ea'));
  assert(!ab.events.some(e => e.id === 'sample-e0'));
  assert.strictEqual(ab.facts.find(f => f.id === fid('D')).text, 'Tom takes from the till');
  assert.strictEqual(ab.events.find(e => e.id === 'sample-e1').note, 'older edit');
  assert.deepStrictEqual(sort(M.clean(M.merge(ab, ab))), sort(ab), 'merging with itself changes nothing');
});

test('two devices adding the sample agree', () => {
  assert.deepStrictEqual(M.fromSample(S, 'sample', 1), M.fromSample(S, 'sample', 1));
});

test('size: the sample is far under the sync room', () => {
  assert(JSON.stringify(st0).length < 30000, JSON.stringify(st0).length + ' bytes');
});

test('JSON out and back in', () => {
  const J = M.exportJSON(st0, 'sample');
  assert.strictEqual(J.app, 'whoknows');
  const s = M.clean({ projects: [], chars: [], facts: [], scenes: [], events: [], marks: [], gone: {} });
  let k = 0; const pid = M.importJSON(s, JSON.parse(JSON.stringify(J)), () => 'n' + k++, 5);
  const P = M.project(M.clean(s), pid);
  assert.strictEqual(P.chars.length, P0.chars.length); assert.strictEqual(P.facts.length, 5); assert.strictEqual(P.events.length, P0.events.length);
  assert(P.events.every(e => P.chars.some(c => c.id === e.c) && P.facts.some(f => f.id === e.f)));
  assert(P.chars.find(c => c.reader).id === pid + '-reader');
  const rows = M.matchScenes(S.text, R0.scenes, P.scenes).rows.map(id => P.scenes.find(r => r.id === id));
  assert.strictEqual(M.check(M.run(S.text, P, {}), P, rows, { strict: 'normal' }).flags.length, 3, 'the same slips after the round trip');
  assert.throws(() => M.importJSON(s, { app: 'other' }, () => 'x', 1));
});

test('reports: per character, matrix and per scene', () => {
  const T = M.timeline(P0, rows0);
  const r = M.reportChar(P0, T, R0.scenes, rows0, cid('mara'), 8);
  assert(/### What Mara knows by scene 9/.test(r));
  assert(/Ines is Arno’s daughter \| ● knows \| Scene 7 \| told \(Ines\)/.test(r), r);
  const mx = M.reportMatrix(P0, T, R0.scenes, 3);
  assert.strictEqual(mx.split('\n').filter(l => /^\| (Reader|Mara|Tom|Ines|Ruth|Arno) \|/.test(l)).length, 6);
  const sc = M.reportScenes(P0, T, R0.scenes, rows0);
  assert(/Three Weeks Earlier \(earlier\)/.test(sc) && /Before the story/.test(sc));
});

// ---- speed
test('speed: a 100,000-word manuscript in about a second', () => {
  const r = M.STATES && require('./whoknows.js');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = a => a[Math.floor(rnd() * a.length)];
  const nm = ['Anna', 'Ben', 'Carl', 'Dana', 'she', 'he'], vb = ['said', 'asked', 'whispered', 'replied'];
  const wd = 'the a house went dark night door window under over gold well river quiet slowly said nothing heir judge cold morning bread stone letter road'.split(' ');
  const sent = k => { let s = []; for (let i = 0; i < k; i++) s.push(pick(wd)); s[0] = s[0][0].toUpperCase() + s[0].slice(1); return s.join(' ') + '.'; };
  let parts = [], words = 0, ch = 1;
  while (words < 100000) {
    if (words / 4000 >= ch) { parts.push('## Chapter ' + ch); ch++; }
    if (rnd() < 0.55) { const p = '"' + sent(6 + (rnd() * 10 | 0)) + '" ' + pick(nm) + ' ' + pick(vb) + '.'; parts.push(p); words += p.split(' ').length; }
    else { const p = sent(10 + (rnd() * 20 | 0)) + ' ' + sent(8 + (rnd() * 12 | 0)); parts.push(p); words += p.split(' ').length; }
  }
  const text = parts.join('\n\n'), P = proj();
  P.events = [{ id: 'e', c: 'ben', f: 'heir', s: '', st: 'knows', o: 1 }];
  const t0 = Date.now();
  const g = M.read(text, P, {}); let x, longest = 0, steps = 0;
  do { const a = Date.now(); x = g.next(); longest = Math.max(longest, Date.now() - a); steps++; } while (!x.done);
  const R = x.value, rows = R.scenes.map((s, i) => ({ id: 's' + i, t: null }));
  const C = M.check(R, P, rows, { strict: 'normal' });
  const ms = Date.now() - t0;
  console.log('     ' + words + ' words, ' + R.lines.length + ' lines, ' + R.scenes.length + ' scenes, ' + C.flags.length + ' flags in ' + ms + ' ms, longest slice ' + longest + ' ms');
  assert(ms < 2500, ms + ' ms');
  assert(longest < 40, 'slices stay short: ' + longest + ' ms');
  assert(R.lines.length > 2000 && steps > 2, steps + ' slices');   // one about every 8 ms: a fast machine needs few
});

console.log(n + ' right');
