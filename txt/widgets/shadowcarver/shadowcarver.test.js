// Shadow Carver: the rules and every commission, in node.  node txt/widgets/shadowcarver/shadowcarver.test.js
'use strict';
const G = require('./shadowcarver.js');
const D = require('./shadowcarver-levels.js');

let right = 0, wrong = 0;
function test(name, fn) {
  let ok = false, why = '';
  try { const r = fn(); ok = r === undefined || r === true; if (typeof r === 'string') why = r; } catch (e) { why = e && e.message; }
  if (ok) right++; else wrong++;
  console.log((ok ? 'right  ' : 'WRONG  ') + name + (ok ? '' : '  → ' + why));
}
const words = t => String(t || '').split(/\s+/).filter(Boolean).length;

// play a plan through the real rules: every stroke must be accepted
function play(L, strokes) {
  const st = G.start(L);
  for (const s of strokes) { const r = G.strike(st, s); if (r.why) return { st, bad: s, why: r.why }; }
  return { st };
}

const LEVELS = [];
D.chapters.forEach((c, ci) => c.levels.forEach(l => LEVELS.push(Object.assign({ ch: ci, no: LEVELS.length + 1 }, l))));

// ---- the rules on their own
test('a T carves out of a 5-block with the chisel', () => {
  const L = G.make({ n: 5, front: '#####/..#../..#../..#../..#..', side: '.###./.###./.###./.###./.###.', top: null, tools: 'c' }, 'a');
  if (L.loss) return 'loss ' + L.loss;
  const info = G.run(G.study(L)), p = play(L, info.plan);
  if (p.why) return p.why;
  return G.judge(p.st).ok || 'not judged true';
});
test('a stroke that would take gold is refused and changes nothing', () => {
  const L = G.make({ n: 5, front: '#####/#####/#####/#####/#####', side: '#####/#####/#####/#####/#####', top: null, cells: { '2,4,4': 'A' } }, 'g');
  const st = G.start(L), before = st.t.slice();
  const r = G.strike(st, { k: 's', i: G.idx(5, 2, 4, 4), f: 2 });
  return (r.why === 'gold' || r.why === 'closed') && st.t.every((v, i) => v === before[i]) || 'took ' + JSON.stringify(r);
});
test('undo puts every cube back', () => {
  const L = G.make({ n: 6, front: '..##../..##../######/######/######/######', side: '######/######/######/######/######/######', top: null }, 'u');
  const st = G.start(L), before = st.t.slice(), info = G.run(G.study(L));
  info.plan.slice(0, 5).forEach(s => G.strike(st, s));
  for (let k = 0; k < 5; k++) G.undo(st);
  return st.t.every((v, i) => v === before[i]) && st.strokes === 0 || 'differs after undo';
});
test('what nothing holds falls', () => {
  const L = G.make({ n: 5, front: '#####/#####/#####/#####/#####', side: '#####/#####/#####/#####/#####', top: null }, 'f');
  const st = G.start(L);
  const r = G.strike(st, { k: 's', i: G.idx(5, 0, 0, 0), f: 3 });   // saw the bottom layer away from below
  return r.why ? 'refused: ' + r.why : (G.count(st) === 0 || 'still ' + G.count(st));
});

// ---- the commissions
test('8 series of 15 and the last piece: ' + LEVELS.length + ' commissions', () => D.chapters.length === 8 && LEVELS.length === 121 && D.chapters.every((c, i) => c.levels.length === (i === 7 ? 16 : 15)) || D.chapters.map(c => c.levels.length).join(','));
test('every series opens and closes with pages, under 60 words each', () => {
  const bad = [];
  D.chapters.forEach((c, i) => { if (!c.intro || !c.intro.length || !c.outro || !c.outro.length) bad.push('series ' + (i + 1)); [...(c.intro || []), ...(c.outro || [])].forEach(p => { if (words(p.text) > 60) bad.push(p.text.slice(0, 30)); }); });
  return !bad.length || bad.join('; ');
});
test('every letter and note is under 60 words, and every sender exists', () => {
  const bad = [];
  LEVELS.forEach(l => {
    if (!l.letter || words(l.letter) > 60) bad.push(l.no + ' letter');
    if (l.after && words(l.after) > 60) bad.push(l.no + ' after');
    if (!D.people[l.who]) bad.push(l.no + ' who ' + l.who);
  });
  D.chapters.forEach(c => [...c.intro, ...c.outro].forEach(p => { if (p.who && p.who !== 'letter' && !D.people[p.who]) bad.push('page who ' + p.who); }));
  ['ask', 'plain', 'signed'].forEach(k => (D.ending[k] || []).forEach(p => { if (p.who && !D.people[p.who]) bad.push('ending who ' + p.who); if (words(p.text) > 60) bad.push('ending words'); }));
  return !bad.length || bad.join('; ');
});
test('the ending asks once and has both answers', () => D.ending && D.ending.ask.length > 0 && D.ending.plain.length > 0 && D.ending.signed.length > 0 && D.ending.ask.some(p => p.wall) || 'ending incomplete');
test('the Lamp orders eight pieces, the last one in the middle of the plinth', () => {
  const p = LEVELS.filter(l => l.patron);
  return p.length === 8 && p[7].no === 121 && !!p[7].finale || p.map(l => l.no).join(',');
});
test('no stock names in the story', () => {
  const all = JSON.stringify(D), banned = ['Elara', 'Thorne', 'Blackwood', 'Raven', 'Evergreen', 'Whispering', 'Lyra', 'Seraphina', 'Kael', 'Eldoria'];
  const hit = banned.filter(w => all.indexOf(w) >= 0);
  return !hit.length || hit.join(', ');
});

const t0 = Date.now();
let stars3 = 0;
LEVELS.forEach(l => {
  test('No. ' + l.no + ' ' + l.name + ' (' + l.n + '³): drawn shadows whole, carved through the rules', () => {
    const L = G.make(l, 'L' + l.no);
    if (L.loss) return 'the drawings lose ' + L.loss + ' cells';
    if (L.badGold) return 'gold that cannot stay';
    if (l.hang && L.anchor < 0) return 'no eye';
    const info = G.run(G.study(L));
    if (!info) return 'no plan';
    const p = play(L, info.plan);
    if (p.why) return 'stroke ' + JSON.stringify(p.bad) + ' refused: ' + p.why;
    const j = G.judge(p.st);
    if (!j.ok) return 'not true: ' + JSON.stringify(j);
    if (L.limited && info.plan.length > G.limitOf(info.par, 2)) return 'over the limit';
    let s = G.starsOf(p.st, info, 2);
    if (!(s & 4)) return 'par not met by its own plan';
    if (info.two === 'light' && info.lightSeq) {
      const q = play(L, info.plan.concat(info.lightSeq));
      if (q.why) return 'light stroke refused: ' + q.why;
      s |= G.starsOf(q.st, info, 2);
    } else if (info.two === 'piece') s |= 2;
    if (!(s & 2)) return 'second star out of reach';
    stars3++;
  });
});
test('all ' + LEVELS.length + ' commissions checked in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's, ' + stars3 + ' with all three stars reachable', () => stars3 === LEVELS.length);

// ---- made by the program
test('the daily: the same block all day, a new one the next', () => {
  const a = G.run(G.dailySpec(D.lib, '2027-03-04')), b = G.run(G.dailySpec(D.lib, '2027-03-04')), c = G.run(G.dailySpec(D.lib, '2027-03-05'));
  return a && JSON.stringify(a.spec) === JSON.stringify(b.spec) && JSON.stringify(a.spec) !== JSON.stringify(c.spec) || 'not repeatable';
});
test('a month of dailies can be carved', () => {
  for (let d = 1; d <= 30; d++) {
    const day = '2027-04-' + String(d).padStart(2, '0'), x = G.run(G.dailySpec(D.lib, day));
    if (!x) return day + ' made nothing';
    const L = G.make(x.spec, day), info = G.run(G.study(L));
    if (!info) return day + ' no plan';
    const p = play(L, info.plan);
    if (p.why || !G.judge(p.st).ok) return day + ' not carved';
  }
});
test('the quarry: blocks 1 to 40 can be carved', () => {
  for (let k = 1; k <= 40; k++) {
    const x = G.run(G.quarrySpec(D.lib, k));
    if (!x) return 'block ' + k + ' made nothing';
    const L = G.make(x.spec, 'q' + k), info = G.run(G.study(L));
    if (!info) return 'block ' + k + ' no plan';
    const p = play(L, info.plan);
    if (p.why || !G.judge(p.st).ok) return 'block ' + k + ' not carved';
  }
});
test('workshop codes go there and back', () => {
  const n = 7, rows = s => G.pic(s, n);
  const three = [rows('.......\n'.repeat(0) + '..###../.#####./#######/#######/#######/.#####./..###..'), rows('...#.../..###../.#####./#######/#######/#######/#######'), rows('#######/#######/#######/#######/#######/#######/#######')];
  const code = G.encodeDesign(n, three), back = G.decodeDesign(code);
  return back && back.n === n && back.three.every((r, p) => r.every((row, y) => row.every((v, x) => !!v === !!three[p][y][x]))) || 'differs';
});
test('broken workshop codes are refused without a crash', () => {
  const bad = ['', 'x', '3.AAAA', '11.AAAA', '7.', '7.***', null, undefined, 42, '7.' + 'A'.repeat(5000)];
  return bad.every(c => G.decodeDesign(c) === null) || 'accepted a broken code';
});
test('stored data: garbage is cleaned, not trusted', () => {
  const junk = [null, undefined, 'x', 7, [], { at: 'lots', st: { 1: 'x', abc: 7, 2: 99 }, w: { 3: '<script>' }, d: { tomorrow: 7 }, end: 'both' }, { at: 1e9, q: -5, st: [], seen: 'all' }];
  for (const j of junk) {
    const o = G.clean(j);
    if (!(o.at >= 1 && o.at <= 999) || o.q < 1 || typeof o.st !== 'object' || o.w[3] || o.d.tomorrow || (o.end && o.end !== 'plain' && o.end !== 'signed')) return 'kept junk from ' + JSON.stringify(j);
  }
});
test('stored data: two devices merge to the best of both', () => {
  const a = { at: 12, st: { 1: 7, 2: 1 }, sk: { 1: 30 }, d: { '2027-01-01': 1 } }, b = { at: 9, st: { 2: 5, 3: 1 }, sk: { 1: 22 }, d: { '2027-01-01': 3 } };
  const m = G.merge(a, b);
  return m.at === 12 && m.st[1] === 7 && m.st[2] === 5 && m.st[3] === 1 && m.sk[1] === 22 && m.d['2027-01-01'] === 3 || JSON.stringify(m);
});
test('stored data stays small with everything finished', () => {
  const full = { at: 121, st: {}, sk: {}, w: {}, seen: {}, d: {}, q: 500, end: 'signed' };
  LEVELS.forEach(l => { full.st[l.no] = 7; full.sk[l.no] = 99; full.w[l.no] = 'A'.repeat(300); full.seen['l' + l.no] = 1; });
  for (let d = 0; d < 730; d++) full.d[new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10)] = 7;
  const size = JSON.stringify(G.clean(full)).length;
  return size < 190000 || size + ' bytes';
});
test('a level made of broken data does not crash the rules', () => {
  const odd = [{ n: 5 }, { n: 6, front: '###', side: null, top: 7 }, { n: 5, front: '#####/#####/#####/#####/#####', side: '#####/#####/#####/#####/#####', layers: 'zzzzz', cells: { 'a,b,c': 'Q', '9,9,9': 'S' } }];
  for (const s of odd) { const L = G.make(s, 'odd'); G.judge(G.start(L)); }
});

console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
process.exitCode = wrong ? 1 : 0;
