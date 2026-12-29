/* Prerequisite Trail without a page — run with: node txt/widgets/prereq/prereq.test.js
 * The ready-made trails, the map's layout, circles, what two devices keep when they meet,
 * which lessons are next, the changes that touch many rows, and the ways in and out. */
'use strict';
const assert = require('assert');
const M = require('./prereq.js');
const LIB = require('./prereq-trails.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const TODAY = '2026-12-29';
const fresh = () => M.clean({});
// a trail from lines: "Goal\n  Need\n    Need of need"
function make(text, st, now) { st = st || fresh(); const r = M.absorb(st, M.parseOutline(text), now || 1000); return { st, tr: st.trails.find(t => t.id === r.trail), r }; }
const id = (st, name) => M.findName(st, name).id;
const overlap = (a, b, gap) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

// ---- the ready-made trails
test('there are at least 24 ready-made trails, each with 25 to 60 skills, in known groups', () => {
  assert(LIB.length >= 24, LIB.length);
  const cats = new Set(['Music', 'Math & code', 'Kitchen', 'Art', 'Body', 'Games & words', 'Making & home', 'Life']), ids = new Set();
  LIB.forEach(L => { const g = M.libTrail(L); assert(g.nodes.length >= 25 && g.nodes.length <= 60, L.id + ' ' + g.nodes.length); assert(cats.has(L.cat), L.id); assert(!ids.has(L.id)); ids.add(L.id); assert(L.name && L.name.length <= 40); });
});

test('every ready-made trail is sound: each need exists, one goal, no circle, no dead end, hours and words', () => {
  LIB.forEach(L => {
    const g = M.libTrail(L);
    assert.deepEqual(g.bad, [], L.id + ': ' + JSON.stringify(g.bad));
    const names = new Set(); g.nodes.forEach(x => { assert(!names.has(M.norm(x.name)), L.id + ' twice: ' + x.name); names.add(M.norm(x.name)); assert(x.h > 0 && x.h <= 200, L.id + ' hours ' + x.name); assert(x.about && x.about.length >= 8 && x.about.length <= 160, L.id + ' about ' + x.name); });
    const needed = new Set(g.links.map(l => l[1]));
    const tops = g.nodes.map((x, i) => i).filter(i => !needed.has(i));
    assert.deepEqual(tops, [0], L.id + ' goals: ' + tops.map(i => g.nodes[i].name).join(', '));   // only the goal is needed by nobody: no dead ends
    const st = fresh(), r = M.absorb(st, g, 1, { lib: L.id }), tr = st.trails[0];
    assert.equal(r.refused, 0, L.id + ' has a circle');
    const G = M.graph(st); assert.equal(M.members(G, tr).length, g.nodes.length, L.id + ': everything leads to the goal');
    assert.equal(M.order(G, M.members(G, tr)).length, g.nodes.length);
  });
});

test('no American-English slips or stray marks in the ready-made words', () => {
  const bad = /\b(colour|favour|honour|behaviour|centre|metre|litre|organise|realise|recognise|practise|analyse|grey|cheque|tyre|aluminium|programme|catalogue|defence|licence|travelling|modelling|labelled|jewellery)\b/i;
  LIB.forEach(L => { assert(!bad.test(L.text) && !bad.test(L.name), L.id + ': ' + (L.text.match(bad) || [])[0]); assert(!/[\u{1F300}-\u{1FAFF}]/u.test(L.text), L.id + ' emoji'); });
});

test('all ready-made trails copied together: shared skills are one, no circle, each trail exactly itself, within the size', () => {
  const st = fresh(); let t = 1;
  LIB.forEach(L => { const r = M.absorb(st, M.libTrail(L), t++, { lib: L.id }); assert.equal(r.refused, 0, L.id); });
  const G = M.graph(st);
  st.trails.forEach(tr => { const L = LIB.find(x => x.id === tr.lib); assert.equal(M.members(G, tr).length, M.libTrail(L).nodes.length, L.id + ' grew'); });
  const total = LIB.reduce((s, L) => s + M.libTrail(L).nodes.length, 0);
  assert(st.skills.length < total, 'some skills are shared'); assert(JSON.stringify(st).length < M.LIMIT, 'fits: ' + JSON.stringify(st).length);
  assert.deepEqual(M.clean(JSON.parse(JSON.stringify(st))).edges.length, st.edges.length, 'clean keeps it all');
});

// ---- the layout
test('the layout of every ready-made trail: no two skills overlap, prerequisites below (or to the left), both directions', () => {
  LIB.forEach(L => {
    const st = fresh(); M.absorb(st, M.libTrail(L), 1, { lib: L.id }); const G = M.graph(st), tr = st.trails[0], ids = M.members(G, tr);
    [false, true].forEach(lr => {
      const Y = M.layout(ids, G, { goal: tr.g, lr, w: 128, h: 50, gw: 150 }), list = [...Y.nodes.values()];
      assert.equal(list.length, ids.length);
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) assert(!overlap(list[i], list[j], 4), L.id + (lr ? ' lr' : ' tb') + ' overlap');
      list.forEach(b => { assert(isFinite(b.x) && isFinite(b.y) && b.x >= -1 && b.y >= -1 && b.x + b.w <= Y.W + 1 && b.y + b.h <= Y.H + 1, L.id + ' inside'); });
      st.edges.forEach(e => { const [a, b] = e.id.split('>'); const A = Y.nodes.get(a), B = Y.nodes.get(b); if (!A || !B) return; assert(lr ? B.x < A.x : B.y > A.y, L.id + ' a need comes after (' + G.sk.get(a).n + ' > ' + G.sk.get(b).n + ')'); });
      assert.equal(Y.edges.length, st.edges.filter(e => ids.includes(e.id.split('>')[0])).length);
      Y.edges.forEach(e => e.pts.forEach(p => assert(isFinite(p[0]) && isFinite(p[1]))));
    });
  });
});

test('the layout keeps crossings few: a tree has none, a ladder has none', () => {
  const { st, tr } = make('Top\n  A\n    A1\n    A2\n  B\n    B1\n    B2\n  C\n    C1\n');
  const G = M.graph(st); assert.equal(M.layout(M.members(G, tr), G, { goal: tr.g }).cross, 0);
  const s2 = make('Goal\n  L3\n    L2\n      L1\n  R3\n    R2\n      R1\n');
  const G2 = M.graph(s2.st); assert.equal(M.layout(M.members(G2, s2.tr), G2, { goal: s2.tr.g }).cross, 0);
  const one = make('Alone'); const G3 = M.graph(one.st), Y = M.layout(M.members(G3, one.tr), G3, { goal: one.tr.g }); assert.equal(Y.nodes.size, 1); assert.equal(Y.edges.length, 0);
});

test('a line along its curve: begins at the prerequisite, ends at what needs it', () => {
  const { st, tr } = make('Top\n  Mid\n    Low\n  Low\n');
  const G = M.graph(st), Y = M.layout(M.members(G, tr), G, { goal: tr.g });
  Y.edges.forEach(e => { const a = M.along(e.pts, Y.lr, 0), z = M.along(e.pts, Y.lr, 1); assert(Math.hypot(a[0] - e.pts[0][0], a[1] - e.pts[0][1]) < 0.01); const L = e.pts[e.pts.length - 1]; assert(Math.hypot(z[0] - L[0], z[1] - L[1]) < 0.01); });
});

// ---- circles
test('a circle is refused, with the way around it', () => {
  const { st } = make('Calculus\n  Derivatives\n    Limits\n      Functions\n');
  const G = M.graph(st), f = id(st, 'Functions'), c = id(st, 'Calculus'), d = id(st, 'Derivatives');
  const r = M.canLink(G, f, c); assert.equal(r.ok, false); assert.equal(r.why, 'circle');
  assert.deepEqual(r.way.map(v => G.sk.get(v).n), ['Calculus', 'Derivatives', 'Limits', 'Functions']);
  assert.equal(M.canLink(G, f, f).why, 'self'); assert.equal(M.canLink(G, c, d).why, 'have');
  assert.equal(M.link(st, f, c, 2000).ok, false); assert.equal(st.edges.length, 3);
  assert.equal(M.link(st, c, f, 2000).ok, true); assert.equal(st.edges.length, 4);   // a shortcut is no circle
});

test('two devices each adding half a circle: the newer connection goes, the same in both orders', () => {
  const { st } = make('A\n  B\n'); const a = id(st, 'A'), b = id(st, 'B'), c = M.addSkill(st, 'C', 1500).id;
  const one = JSON.parse(JSON.stringify(st)), two = JSON.parse(JSON.stringify(st));
  M.link(one, b, c, 2000); M.link(two, c, a, 2100);
  const x = M.clean(M.merge(one, two)), y = M.clean(M.merge(two, one));
  assert.deepEqual(x, y); assert(x.edges.some(e => e.id === b + '>' + c)); assert(!x.edges.some(e => e.id === c + '>' + a));
});

// ---- two devices
test('merging is the same in both orders and twice is once', () => {
  const base = make('Bread\n  Kneading\n  Proofing\n').st;
  const one = JSON.parse(JSON.stringify(base)), two = JSON.parse(JSON.stringify(base));
  const kn = id(one, 'Kneading'), pr = id(one, 'Proofing');
  one.skills.find(s => s.id === kn).k = TODAY; one.skills.find(s => s.id === kn).u = 3000;
  M.addSkill(one, 'Shaping', 3100); M.removeSkill(two, pr, 3200); two.skills.find(s => s.n === 'Bread').no = 'weekend'; two.skills.find(s => s.n === 'Bread').u = 3300;
  const x = M.merge(one, two), y = M.merge(two, one);
  assert.deepEqual(M.clean(x), M.clean(y)); assert.deepEqual(M.clean(M.merge(x, y)), M.clean(x)); assert.deepEqual(M.clean(M.merge(x, x)), M.clean(x));
  const G = M.graph(M.clean(x));
  assert(G.sk.get(kn).k); assert(!G.sk.has(pr), 'deleted stays deleted'); assert(M.findName(x, 'Shaping')); assert.equal(M.findName(x, 'Bread').no, 'weekend');
  assert(!x.edges.some(e => e.id.includes(pr)), 'its connections went with it');
});

test('a deletion does not come back from an older copy', () => {
  const st = make('Run\n  Walk\n').st, old = JSON.parse(JSON.stringify(st)), w = id(st, 'Walk');
  M.removeSkill(st, w, 5000);
  const x = M.clean(M.merge(st, old)), y = M.clean(M.merge(old, st));
  assert(!M.findName(x, 'Walk') && !M.findName(y, 'Walk'));
});

// ---- next lessons
test('next: everything it needs is known; known ones and locked ones are not next', () => {
  const { st, tr } = make('Integrals\n  Derivatives\n    Limits\n  Area\n');
  let G = M.graph(st); const s = n2 => M.status(G, id(st, n2), TODAY);
  assert.deepEqual(['Integrals', 'Derivatives', 'Limits', 'Area'].map(s), ['locked', 'locked', 'next', 'next']);
  st.skills.find(x => x.n === 'Limits').k = TODAY; G = M.graph(st);
  assert.deepEqual(['Integrals', 'Derivatives', 'Limits', 'Area'].map(s), ['locked', 'next', 'known', 'next']);
  const u = M.unlocks(G, M.members(G, tr), TODAY); assert.equal(G.sk.get(u[0].id).n, 'Derivatives'); assert.equal(u[0].leads, 1); assert.equal(u[0].opens, 0);
  st.skills.find(x => x.n === 'Area').k = TODAY; G = M.graph(st);
  assert.equal(M.unlocks(G, M.members(G, tr), TODAY)[0].opens, 1, 'Derivatives would open Integrals now');
});

test('a skill to refresh: known, then due again after its time, later each time', () => {
  const { st } = make('Knots\n'); const s = st.skills[0]; s.k = '2026-11-01'; s.rv = 30;
  let G = M.graph(st); assert.equal(M.status(G, s.id, '2026-11-30'), 'known'); assert.equal(M.status(G, s.id, '2026-12-01'), 'refresh');
  M.refreshed(s, '2026-12-01'); assert.equal(s.rv, 45); G = M.graph(st); assert.equal(M.status(G, s.id, '2027-01-14'), 'known'); assert.equal(M.status(G, s.id, '2027-01-15'), 'refresh');
});

test('the way to a skill: what is left, in an order that can be learned, with the hours', () => {
  const st = fresh(); M.absorb(st, M.libTrail(LIB.find(L => L.id === 'calculus')), 1, { lib: 'calculus' });
  const G = M.graph(st), tr = st.trails[0], w = M.wayTo(G, tr.g);
  assert.equal(w.left.length, M.members(G, tr).length); assert(w.hours > 50); assert.equal(w.guess, 0);
  const at = new Map(w.left.map((v, i) => [v, i])); w.left.forEach(v => G.need.get(v).forEach(b => assert(at.get(b) < at.get(v), 'needs first')));
  const lim = id(st, 'Limits'); const w2 = M.wayTo(G, lim); assert(w2.left.length < w.left.length && w2.left[w2.left.length - 1] === lim);
});

// ---- changes of many rows
test('insert a step between: a needs m needs b, never a circle', () => {
  const { st } = make('Cake\n  Oven\n'); const c = id(st, 'Cake'), o = id(st, 'Oven');
  const r = M.insertBetween(st, c, o, 'Batter', 2000); assert(r.ok && r.made);
  const G = M.graph(st); assert.deepEqual(G.need.get(c).map(v => G.sk.get(v).n), ['Batter']); assert.deepEqual(G.need.get(r.id).map(v => G.sk.get(v).n), ['Oven']);
  assert.equal(M.insertBetween(st, c, r.id, 'Cake', 2100).why, 'self');
  const s2 = make('X\n  Y\n  Z\n    Y\n').st;    // X needs Y and Z, Z needs Y: Z between X and Y is allowed, Y between X and Z is not
  assert.equal(M.insertBetween(JSON.parse(JSON.stringify(s2)), id(s2, 'X'), id(s2, 'Z'), 'Y', 3000).why, 'circle');
  assert.equal(M.insertBetween(s2, id(s2, 'X'), id(s2, 'Y'), 'Z', 3000).ok, true);
  const s3 = make('P\n  Q\n    R\n  R\n').st; assert.equal(M.insertBetween(s3, id(s3, 'Q'), id(s3, 'R'), 'P', 3000).ok, false);
});

test('merge two skills: connections, notes and being known move over; a circle it would make is left out', () => {
  const { st, tr } = make('Song\n  Chords\n    Frets\n  Strumming\n  Chord shapes\n    Fingers\n');
  const a = id(st, 'Chords'), b = id(st, 'Chord shapes');
  st.skills.find(s => s.id === b).k = '2026-01-02'; st.skills.find(s => s.id === b).no = 'C G D';
  const r = M.mergeSkills(st, a, b, 4000); assert.equal(r.skipped, 0);
  const G = M.graph(st); assert(!G.sk.has(b)); assert.equal(G.sk.get(a).k, '2026-01-02'); assert.equal(G.sk.get(a).no, 'C G D');
  assert.deepEqual(G.need.get(a).map(v => G.sk.get(v).n).sort(), ['Fingers', 'Frets']);
  assert.equal(M.members(G, tr).length, 5);
  const s2 = make('A\n  B\n    C\n').st; const r2 = M.mergeSkills(s2, id(s2, 'A'), id(s2, 'B'), 5000); assert(r2); assert.deepEqual(M.graph(s2).need.get(id(s2, 'A')).map(v => M.graph(s2).sk.get(v).n), ['C']);
});

test('deleting a trail keeps the skills other trails use', () => {
  const st = fresh();
  M.absorb(st, M.libTrail(LIB.find(L => L.id === 'web')), 1, { lib: 'web' }); M.absorb(st, M.libTrail(LIB.find(L => L.id === 'python')), 2, { lib: 'python' });
  const web = st.trails.find(t => t.lib === 'web'), py = st.trails.find(t => t.lib === 'python'), before = M.members(M.graph(st), py).length;
  const gone = M.removeTrail(st, web.id, 9000); assert(gone > 10);
  assert(M.findName(st, 'Git basics'), 'shared skill stays'); assert.equal(M.members(M.graph(st), py).length, before); assert.equal(st.trails.length, 1);
  assert(st.gone[web.id]);
});

test('undo brings the rows back as new edits, and what was added since goes', () => {
  const { st } = make('Swim\n  Float\n'); const was = JSON.parse(JSON.stringify(st));
  const f = id(st, 'Float'); M.removeSkill(st, f, 6000); M.addSkill(st, 'Kick', 6001);
  const back = M.restore(st, was, 7000);
  assert(M.findName(back, 'Float') && !M.findName(back, 'Kick')); assert.equal(back.skills.find(s => s.id === f).u, 7000);
  assert(!back.gone[f]); assert(back.gone[M.findName(st, 'Kick').id]);
  assert(M.findName(M.merge(back, st), 'Float'), 'another device takes the undo too');
});

test('a large note: its beginning in the synced copy, the whole on the device', () => {
  const { st } = make('Novel\n  Outline\n'); st.skills[0].no = 'word '.repeat(50000);
  const r = M.spill(st, 20000); assert(JSON.stringify(r.state).length <= 20000); assert.equal(r.out[st.skills[0].id], st.skills[0].no);
  assert(r.state.skills[0].nb && r.state.skills[0].no.length < 300); assert(!r.full); assert(st.skills[0].no.length > 200000, 'the original is untouched');
  assert.equal(M.spill(make('Small').st).out && Object.keys(M.spill(make('Small').st).out).length, 0);
});

// ---- in and out
test('an outline: indentation, checkboxes, notes, repeats; and back out the same', () => {
  const g = M.parseOutline('# Guitar\n- Songs — the goal\n  - [x] Chords\n    * Frets\n  - [ ] Strumming\n  - Frets (see above)\n');
  assert.equal(g.title, 'Guitar'); assert.deepEqual(g.nodes.map(x => x.name), ['Songs', 'Chords', 'Frets', 'Strumming']); assert(g.nodes[1].known && !g.nodes[3].known); assert.equal(g.nodes[0].note, 'the goal');
  assert.equal(g.links.length, 4);
  const st = fresh(), r = M.absorb(st, g, 1); const G = M.graph(st), tr = st.trails.find(t => t.id === r.trail);
  const out = M.toOutline(G, tr), g2 = M.parseOutline(out);
  assert.deepEqual(g2.nodes.map(x => x.name).sort(), g.nodes.map(x => x.name).sort()); assert.equal(g2.links.length, 4); assert(g2.nodes.find(x => x.name === 'Chords').known);
  assert(/^# Guitar/.test(out) && /- \[x\] Chords/.test(out));
});

test('Mermaid and JSON go out and come back the same', () => {
  const st = fresh(); M.absorb(st, M.libTrail(LIB.find(L => L.id === 'bread')), 1, { lib: 'bread' }); st.skills[3].k = TODAY; st.skills[2].no = 'Use "strong" flour [1]';
  const G = M.graph(st), tr = st.trails[0], ids = M.members(G, tr);
  const mm = M.fromMermaid(M.toMermaid(G, tr)); assert.equal(mm.nodes.length, ids.length); assert.equal(mm.links.length, st.edges.length);
  assert.deepEqual(mm.nodes.map(x => x.name).sort(), ids.map(v => G.sk.get(v).n).sort());
  const js = JSON.parse(JSON.stringify(M.toJSON(G, [tr]))), back = M.fromJSON(js);
  assert.equal(back.length, 1); assert.equal(back[0].nodes.length, ids.length);
  const s2 = fresh(), r = M.absorb(s2, back[0], 5); assert.equal(r.added, ids.length); assert.equal(s2.edges.length, st.edges.length); assert.equal(M.findName(s2, st.skills[2].n).no, st.skills[2].no); assert(M.findName(s2, st.skills[3].n).k);
  assert.deepEqual(M.fromJSON({ nonsense: 1 }), []); assert.deepEqual(M.fromJSON(null), []);
});

test('an import adds to what is there and never overwrites it', () => {
  const { st } = make('Chess\n  Openings\n'); const op = M.findName(st, 'Openings'); op.no = 'mine'; op.h = 9;
  const r = M.absorb(st, { title: 'Chess too', nodes: [{ name: 'Openings', note: 'theirs', h: 2, known: true }, { name: 'Tactics' }], links: [[0, 1]] }, 2000);
  assert.equal(r.added, 1); assert.equal(op.no, 'mine'); assert.equal(op.h, 9); assert(op.k, 'known comes along'); assert.equal(st.trails.length, 2);
  assert.equal(M.graph(st).need.get(op.id).length, 1);
  const before = JSON.stringify(st), r2 = M.absorb(st, M.parseOutline('Tactics\n  Openings\n'), 3000); assert.equal(r2.refused, 1, 'a circle from a file is left out'); assert(JSON.stringify(st) !== before);
});

// ---- broken data
test('broken data: cleaned without a crash, nothing invented', () => {
  const junk = [null, 7, 'x', [], { skills: 'no' }, { skills: [null, 1, { id: 5 }, { id: 'a', n: '' }, { id: 'a', n: 'dup' }, { id: 'b', n: 'B', k: 'yesterday', h: -3, s: 9, st: [['ok', 1], 'bad', [5]], ln: ['https://x.org', 4], rv: 'often' }], edges: [{ id: 'a>b' }, { id: 'b>a' }, { id: 'a>a' }, { id: 'a>zz' }, { id: 5 }, null], trails: [{ id: 't', g: 'zz' }, { id: 'u', g: 'a', name: 7 }], gone: { a: 9, q: 'x', r: 4 } }];
  junk.forEach(j => { const c = M.clean(j); assert(Array.isArray(c.skills) && Array.isArray(c.edges) && Array.isArray(c.trails)); const G = M.graph(c); c.trails.forEach(t => { M.members(G, t); M.layout(M.members(G, t), G, { goal: t.g }); }); M.merge(c, M.clean(j)); M.spill(c); });
  const c = M.clean(junk[5]);
  assert.deepEqual(c.skills.map(s => s.n), ['Untitled', 'B']); assert.equal(c.edges.length, 1, 'a circle in stored data is broken'); assert.equal(c.trails.length, 1); assert.equal(c.trails[0].name, '7');
  const b = c.skills[1]; assert(!b.k && !(b.h < 0) && !(b.s > 3)); assert.deepEqual(b.st[0], ['ok', 1]); assert(b.st.every(x => Array.isArray(x) && typeof x[0] === 'string' && (x[1] === 0 || x[1] === 1))); assert.deepEqual(b.ln, ['https://x.org']); assert.deepEqual(Object.keys(c.gone), ['r']);
  ['', '   ', '\n\n', '- [x]\n', 'graph TD\n', '# only a title'].forEach(t => { M.parseOutline(t); M.fromMermaid(t); });
  assert.equal(M.absorb(fresh(), M.parseOutline(''), 1).added, 0);
});

console.log(n + ' right');
