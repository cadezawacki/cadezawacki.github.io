/* Last Edition without a page — run with: node txt/widgets/lastedition/lastedition.test.js
 * Line counting, the rules of a cut, and for every one of the 45 stories: an honest cut that fits exists (with and
 * without the source's call, with and without the archive's threads), the hurried cut misleads, every correction can be
 * triggered and names what it corrects, single cuts leave clean punctuation, a headline fits; then the season:
 * threads, trust and the four endings, and what two devices keep when they meet. */
'use strict';
const assert = require('assert');
const G = require('./lastedition.js');
const S = require('./lastedition-stories.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? '  (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };
const all = c => { const o = {}; Object.keys(S.clues).forEach(k => { o[k] = c; }); return o; };
const ctxs = s => { const out = []; [true, false].forEach(called => (s.vary ? [all(true), {}] : [{}]).forEach(clues => { if (!called && !s.call) return; out.push({ called, clues }); })); return out; };
const words = t => (t.toLowerCase().match(/[a-z][a-z'’-]{4,}/g) || []).map(w => w.replace(/[’']s$/, ''));
const STOP = new Set(['about', 'article', 'which', 'their', 'there', 'would', 'should', 'after', 'before', 'because', 'said', 'that', 'other', 'these', 'those', 'where', 'while', 'paper', 'front', 'page', 'stated', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);

test('type: words are wrapped the same everywhere', () => {
  assert.equal(G.wrap([5, 5, 5, 5], 11, 0).join(), '0,0,1,1');
  assert.equal(G.wrap([5, 5, 5], 11, 1.2).join(), '0,1,1');
  assert(G.wordWidth('mmm') > G.wordWidth('iii'));
  assert(G.headFits('Fire Guts Vacant Building') && !G.headFits('Three-Alarm Blaze Destroys Long-Vacant Elm Street Landmark Building Downtown'));
});

test('a cut, a qualifier, a rule', () => {
  const s = { id: 't1', over: 0, text: 'The man{q| allegedly} took {c|a red }bike.\n{p|He denied it.}', p: 'q q, c c1, p f1', h: ['Bike Taken'], r: [['q', '', 'He allegedly took it.'], ['p', 'q', 'He denied it.']] };
  const M = G.build(s);
  assert.deepEqual(G.printed(M, { cut: [] }).map(x => x.t), ['The man allegedly took a red bike.', 'He denied it.']);
  assert.deepEqual(G.printed(M, { cut: ['q', 'c'] }).map(x => x.t), ['The man took bike.', 'He denied it.']);
  let j = G.judge(M, { cut: ['q'], ch: { h: 0 } }); assert.deepEqual(j.fired, [0]);
  j = G.judge(M, { cut: ['p'], ch: { h: 0 } }); assert.deepEqual(j.fired, [1]); assert.equal(j.news, 0);
  j = G.judge(M, { cut: [], ch: {} }); assert.deepEqual(j.missing, ['h']); assert(j.honest);
  // nested: the outer cut takes the inner along
  const N = G.build({ id: 't2', over: 0, text: '{a|One {b|two} three.} Four.', p: 'a f2, b c1', h: ['x'] });
  assert.deepEqual(G.printed(N, { cut: ['a'] }).map(x => x.t), ['Four.']);
  assert.equal(G.judge(N, { cut: ['a'] }).charm, 0);
});

test('overset: the press cuts from the bottom, and a cut sentence is "mid-sentence"', () => {
  const long = Array.from({ length: 30 }, (x, i) => 'word' + i).join(' ');
  const M = G.build({ id: 't3', over: 1, text: long + '.\n{z|Last words that matter.}', p: 'z f3', h: ['x'], r: [['z', '', 'Lost the end.']] });
  const j = G.judge(M, { cut: [], ch: { h: 0 } });
  assert(j.over === 1 && j.lost.includes('z') && j.fired.includes(0));
  const fit = G.judge(M, { cut: ['z'], ch: { h: 0 } });
  assert(fit.over <= 0 && !fit.mid);
});

const report = [];
test('45 stories in 5 parts, ids unique, dates in order, every person and thread named', () => {
  assert.equal(S.stories.length, 45);
  const ids = new Set();
  S.stories.forEach((s, i) => {
    assert(!ids.has(s.id), 'twice: ' + s.id); ids.add(s.id);
    assert(/^\d{4}-\d\d-\d\d$/.test(s.date), s.id + ' date');
    if (i) assert(s.date > S.stories[i - 1].date, s.id + ': dates in order');
    assert(s.part >= 1 && s.part <= 5 && (!i || s.part >= S.stories[i - 1].part), s.id + ' part');
    assert(s.h && s.h.length === 3, s.id + ': three headlines');
    if (s.pic) assert(typeof s.pic === 'string');
    (s.pre || []).concat(s.post || []).forEach(x => { assert(Array.isArray(x) && x.length === 2, s.id + ' note'); assert(x[1].split(/\s+/).length <= 64, s.id + ': a note too long: ' + x[1].slice(0, 40)); });
    (s.mail || []).forEach(m => assert(m.length === 2 && m[1].split(/\s+/).length <= 90, s.id + ' letter'));
  });
  for (let p = 1; p <= 5; p++) assert.equal(S.stories.filter(s => s.part === p).length, 9, 'part ' + p);
  // every thread in the text is described, and every described thread is in some story
  const used = {};
  S.stories.forEach(s => Object.values(G.parseAttrs(s.p + ', ' + ((s.call && s.call.p) || ''))).forEach(a => { if (a.clue) used[a.clue] = s.id; }));
  Object.keys(used).forEach(c => assert(S.clues[c], 'thread without words: ' + c));
  Object.keys(S.clues).forEach(c => assert(used[c], 'thread in no story: ' + c));
  assert(Object.keys(S.clues).length >= G.CLUE_GOAL + 2);
  ['front', 'tribune', 'record', 'newsprint'].forEach(e => { const E = S.endings[e]; assert(E && E.title && E.head && E.text.length && E.lines.length, 'ending ' + e); E.lines.forEach(x => assert(x[1].split(/\s+/).length <= 64, e + ': note too long')); });
});

test('every story: an honest cut fits, the hurried cut misleads, the headlines', () => {
  let solved = 0;
  S.stories.forEach(s => ctxs(s).forEach(ctx => {
    const M = G.build(s, ctx), full = G.lineCount(M, () => false);
    assert(M.room > 8 && s.over >= 2, s.id + ': room');
    const b = G.solve(M);
    assert(b, s.id + ': no honest cut fits ' + JSON.stringify(ctx));
    const j = G.judge(M, { cut: b.cut, ch: b.ch });
    assert(j.fits && j.honest && !j.missing.length && !j.long.length, s.id + ': the best cut is honest and fits');
    const g = G.greedy(M);
    assert(g.judged.fits && g.judged.fired.length > 0, s.id + ': the hurried cut does not mislead');
    const gs = M.groups.h;
    assert(gs.some(o => !o.fits), s.id + ': one headline is too long');
    assert(gs.filter(o => o.fits).length >= 2, s.id + ': two headlines fit');
    ['h', 'b', 'cap'].forEach(gn => { if (M.groups[gn]) assert(G.choiceSets(M).some(c => c[gn] != null), s.id + ': an honest ' + gn); });
    if (ctx.called || !s.call) report.push(s.id + ' ' + full + '/' + M.room + ' n' + b.news + '/' + M.total.n + ' c' + b.charm + '/' + M.total.c);
    solved++;
  }));
  console.log('     ' + solved + ' versions solved');
});

test('every correction can be triggered, alone, and names what it corrects', () => {
  S.stories.forEach(s => ctxs(s).slice(0, 1).forEach(ctx => {
    const M = G.build(Object.assign({}, s, { over: -99 }), Object.assign({}, ctx, { called: true }));
    M.rules.forEach(r => {
      const ch = {};
      r.keep.forEach(k => { if (k.indexOf('.') > 0) ch[k.split('.')[0]] = +k.split('.')[1]; });
      r.cut.forEach(k => { if (k.indexOf('.') > 0) { const [g, i] = k.split('.'); ch[g] = +i ? 0 : 1; } });
      const cut = r.cut.filter(k => M.pieces[k]);
      const j = G.judge(M, { cut, ch });
      assert(j.fired.includes(r.i), s.id + ': rule ' + r.i + ' cannot be triggered');
      r.keep.concat(r.cut).forEach(k => assert(k.indexOf('.') > 0 ? M.groups[k.split('.')[0]] && M.groups[k.split('.')[0]][+k.split('.')[1]] : M.pieces[k], s.id + ': rule ' + r.i + ' names ' + k));
      const near = new Set(r.cut.concat(r.keep).flatMap(k => words(k.indexOf('.') > 0 ? (M.groups[k.split('.')[0]][+k.split('.')[1]].t || M.groups[k.split('.')[0]][+k.split('.')[1]].label) : M.pieces[k].text)).filter(w => !STOP.has(w))); if (r.keep.concat(r.cut).some(k => /^o\./.test(k))) near.add('paragraphs');
      assert(words(r.fix).some(w => near.has(w)) || r.cut.some(k => M.pieces[k] && r.fix.toLowerCase().includes(M.pieces[k].text.trim().toLowerCase())), s.id + ': correction ' + r.i + ' names nothing of what it corrects: ' + r.fix.slice(0, 60));
      assert(/^(A|An|The|Because|In|Due|On|Last|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/.test(r.fix), s.id + ': a correction starts like one: ' + r.fix.slice(0, 30));
      if (r.slip) assert(/^[^|]{3,60}\|[^|]{5,240}$/.test(r.slip), s.id + ': slip ' + r.i);
    });
  }));
});

test('single cuts, all cuts: clean punctuation, sentences start with capitals', () => {
  const bad = /\s[,.;:!?)]|[,;:]{2}|,\.|\.\.(?!\.)|\(\s|^\s*[a-z]|  /;
  S.stories.forEach(s => ctxs(s).forEach(ctx => {
    const M = G.build(s, ctx);
    const states = [[]].concat(M.order.map(id => [id]), [M.order.filter(id => !M.pieces[id].parent)]);
    states.forEach(cut => G.printed(M, { cut, ch: {} }, false).forEach(p => assert(!bad.test(p.t), s.id + ' with ' + cut.join(' ') + ': "' + (p.t.match(new RegExp('.{0,30}(' + bad.source + ').{0,20}')) || [p.t.slice(0, 50)])[0] + '"')));
    M.order.forEach(id => assert(M.pieces[id].text.trim().length > 1, s.id + ': empty piece ' + id));
  }));
});

test('the season: threads, trust, the four endings', () => {
  const list = S.stories, perfect = {}, sloppy = {}, quiet = {};
  list.forEach(s => {
    const M = G.build(s, { called: true, clues: all(true) }), b = G.solve(M), g = G.greedy(M);
    const rec = (st, clues) => { const j = G.judge(M, st); return G.cleanRecord({ u: 1, cut: st.cut, ch: st.ch, fx: j.fired, mid: j.mid, np: 90, cp: 50, st: 1, k: clues ? j.clues : [], lost: j.lost, called: 1 }); };
    perfect[s.id] = rec(b, true); sloppy[s.id] = rec(g, true); quiet[s.id] = rec(b, false);
  });
  const a = G.tally(perfect, list), z = G.tally(sloppy, list), q = G.tally(quiet, list);
  assert(Object.keys(a.clues).length >= G.CLUE_GOAL, 'the best cuts keep the threads: ' + Object.keys(a.clues).length);
  assert.equal(a.fixes, 0); assert(a.trust >= 90);
  assert(z.trust < G.TRUST_GOAL, 'hurried cuts lose trust: ' + z.trust);
  assert.equal(G.ending(a), 'front'); assert.equal(G.ending(q), 'record');
  const zc = Object.assign({}, z, { clues: a.clues }); assert.equal(G.ending(zc), 'tribune');
  assert.equal(G.ending(Object.assign({}, z, { clues: {} })), 'newsprint');
  // the hurried editor of every night loses threads too
  console.log('     hurried: trust ' + z.trust + ', ' + Object.keys(z.clues).length + ' threads; best: trust ' + a.trust + ', ' + Object.keys(a.clues).length + ' of ' + Object.keys(S.clues).length);
});

test('two devices: the newer night wins, a new season wins, nonsense is thrown out', () => {
  const a = G.clean({ s: 1, at: 3, arc: { m01: { u: 5, cut: ['c1'], fx: [0], np: 80, cp: 50, st: 1, k: [] }, m02: { u: 2, cut: [], fx: [], st: 3 } }, ends: { front: 1 }, daily: { '2026-12-28': 2 } });
  const b = G.clean({ s: 1, at: 2, arc: { m01: { u: 9, cut: ['c2'], fx: [], st: 3 }, 'bad id!': {} }, ends: { record: 1, '<x>': 1 }, daily: { '2026-12-28': 3, nope: 1 } });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(m, G.merge(m, a));
  assert.equal(m.at, 3); assert.deepEqual(m.arc.m01.cut, ['c2']); assert(m.arc.m02); assert.deepEqual(Object.keys(m.ends).sort(), ['front', 'record']); assert.equal(m.daily['2026-12-28'], 3);
  const c = G.clean({ s: 2, at: 0, arc: {} });
  assert.equal(G.merge(a, c).at, 0); assert.equal(G.merge(c, a).s, 2);
  assert.deepEqual(G.clean({}), { s: 1, at: 0, arc: {}, ends: {}, daily: {} });
  [null, 7, 'x', [], { arc: 5 }, { arc: { m01: 'x' } }, { at: -4, s: 'q' }].forEach(x => assert(G.clean(x).arc));
  assert.equal(G.tally({ m01: G.cleanRecord({ fx: [9, 9] }) }, S.stories).trust, G.TRUST0 - 10);
});

if (process.argv.includes('-v')) console.log(report.join('\n'));
console.log(n + ' right');
