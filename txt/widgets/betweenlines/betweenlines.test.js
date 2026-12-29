/* Between the Lines without a page — run with: node txt/widgets/betweenlines/betweenlines.test.js
 * The type is set the same every time; the creature rides its word, is refused when a reflow would crush it;
 * bold, italics, semicolons, quotation marks and the eraser do what the rules say; every one of the 84 pages
 * is won by its stored shortest way, played through the rules, and the solver finds no shorter one;
 * every missing letter can be fetched on the way; the book refers only to what exists; kept data survives nonsense. */
'use strict';
const assert = require('assert');
const R = require('./betweenlines.js'), BOOK = require('./betweenlines-book.js'), LEVELS = require('./betweenlines-levels.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 900 ? '  (' + ((Date.now() - t) / 1000).toFixed(1) + 's)' : '')); };
const PAGES = R.flatPages(BOOK);
const levOf = (p, lv) => { const d = LEVELS[p.id]; return { L: { s: d.L[0], t: d.L[1], m: d.L[2] }, range: d.R, start: d.st, goal: R.goalOf(lv, p), par: d.par, er: d.er || null }; };
const V0 = () => ({ ch: {}, lo: {}, semi: {} });

test('the type: whole numbers, the same lines every time, wider at a larger size', () => {
  const lv = R.page({ id: 't', text: 'The ferry at Lusk Crossing ran on a cable older than anyone who rode it. Otto Brandvold had kept it for thirty-one years.' });
  const a = R.world(lv, { s: 0, t: 0, m: 0 }, V0()), b = R.world(lv, { s: 0, t: 0, m: 0 }, V0()), c = R.world(lv, { s: 5, t: 0, m: 0 }, V0());
  assert.deepEqual(a.flows[0].items.map(i => [i.x0, i.x1, i.y]), b.flows[0].items.map(i => [i.x0, i.x1, i.y]));
  a.flows[0].items.forEach(i => { assert(Number.isInteger(i.x0) && Number.isInteger(i.x1)); });
  assert(c.flows[0].rows.filter(r => r.items.length).length > a.flows[0].rows.filter(r => r.items.length).length);
  assert.deepEqual(R.hyphens('absentmindedly'), R.hyphens('absentmindedly'));
  assert(R.hyphens('absentmindedly').length > 0 && !R.hyphens('ferry').length);
});

test('markup: italic, bold, changing words, loose words, footnotes, missing letters, quotes', () => {
  const w = R.parse('a *b c* **d** {lost|found} [only] note^ wo<r>ld “Hi,” she said; {read them,|nothing} / x');
  assert.deepEqual(w.map(x => x.st), [0, 1, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(w[4].t, 'lost'); assert.equal(w[4].alt, 'found'); assert(w[5].loose); assert(w[6].fn); assert.equal(w[7].miss, 2); assert.equal(w[7].t, 'world');
  assert(w[8].qo && w[8].qc); assert(w[10].semi); assert.equal(w[11].t, 'read\u00a0them,'); assert(w[12].nl);
});

test('the creature rides the word under its feet; a reflow that would crush it is refused', () => {
  const p = PAGES[0], lv = R.page(p), lev = levOf(p, lv), G = R.Game(lv, lev);
  const s = { L: Object.assign({}, lev.L), V: V0(), at: lev.start.slice(), home: [false], moves: 0 };
  const W1 = G.W(s.L, s.V), key = s.at[0], w = +key.split(':')[1];
  const st = R.leverSteps(lev, s.L)[0], r = R.reflow(G, s, R.stepL(lev.L, st));
  assert.equal(r, true);
  const W2 = G.W(s.L, s.V), a = W1.spots.get(key), b = W2.spots.get(key);
  assert.equal(a.w, w); assert.equal(b.w, w); assert.equal(b.it.w, w);                 // the same word, wherever it went
  // somewhere on some page there is a reflow that would crush it, and nothing changes then
  let found = 0;
  for (const q of PAGES.slice(0, 30)) {
    const lq = R.page(q), lvq = levOf(q, lq), Gq = R.Game(lq, lvq);
    for (let si = 0; si < 5 && !found; si++) {
      const Wa = Gq.W({ s: si, t: 0, m: 0 }, V0()), Wb = Gq.W({ s: si + 1, t: 0, m: 0 }, V0());
      for (const [k] of Wa.spots) if (!Wb.spots.get(k) && !Wb.flows[0].over) { const t = { L: { s: si, t: 0, m: 0 }, V: V0(), at: [k], home: [false] }; assert.equal(R.reflow(Gq, t, { s: si + 1, t: 0, m: 0 }), 'crushed'); assert.equal(t.L.s, si); found++; break; }
    }
    if (found) break;
  }
  assert(found, 'a crushing reflow exists');
});

test('bold is a wall, italics slide one way, a semicolon lets through once', () => {
  const bold = R.page({ id: 'b', text: 'aaa **wall** bbb ccc ddd eee fff ggg hhh iii jjj kkk lll mmm nnn ooo ppp qqq rrr sss ttt uuu vvv www.' });
  const W = R.world(bold, { s: 2, t: 0, m: 0 }, V0()), it = W.flows[0].items.find(i => i.st === 2), lane = W.segs.filter(g => g.lane === 0);
  assert(!lane.some(g => g.x0 < it.x1 && g.x1 > it.x0), 'nothing walkable above the bold word');
  assert(!W.spots.get('0:1:0'), 'no standing on it');
  const it2 = R.page({ id: 'i', text: 'aaa bbb *slope* ccc ddd eee fff ggg hhh iii jjj kkk lll mmm nnn ooo ppp qqq rrr sss ttt uuu.' });
  const Wi = R.world(it2, { s: 2, t: 0, m: 0 }, V0()), L0 = Wi.segs.filter(g => g.lane === 0).sort((a, b) => a.x0 - b.x0);
  const slide = Wi.adj[L0[0].id].find(e => e[1] === 2);
  assert(slide, 'a slide to the right'); assert(!Wi.adj[slide[0]].some(e => e[0] === L0[0].id), 'and not back');
  const semi = R.page({ id: 's', ch: 5, text: 'One two three four five six seven eight nine; ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty.' });
  const Ws = R.world(semi, { s: 1, t: 0, m: 0 }, V0());
  assert(Ws.doors.length >= 1, 'a gate after the semicolon');
  const id = Ws.doors[0].id, Wu = R.world(semi, { s: 1, t: 0, m: 0 }, { ch: {}, lo: {}, semi: { [id]: 1 } });
  assert.equal(Wu.doors.filter(d => d.id === id).length, 0, 'shut once used');
});

test('quotation marks lead to each other (from chapter 4 on); footnote marks lead to their note', () => {
  const q = { id: 'q', ch: 3, text: '“Hello there,” said Otto to the river, which did not answer, as rivers mostly do not, though this one sometimes hummed along the cable.' };
  const lv = R.page(q), W = R.world(lv, { s: 1, t: 0, m: 0 }, V0()), a = W.spots.get('0:0:0'), b = W.spots.get('0:1:0');
  assert(a && b && W.adj[a.seg].some(e => e[0] === b.seg && e[1] === 4));
  const early = R.page(Object.assign({}, q, { ch: 1 })), We = R.world(early, { s: 1, t: 0, m: 0 }, V0());
  assert(!We.adj[We.spots.get('0:0:0').seg].some(e => e[1] === 4), 'not before chapter 4');
  const p = PAGES.find(x => x.note), lp = R.page(p), Wp = R.world(lp, levOf(p, lp).L, V0()), mark = lp.flows[0].words.findIndex(w => w.fn), sm = Wp.spots.get('0:' + mark + ':0'), sn = [...Wp.spots.values()].find(x => x.fl === 1);
  assert(sm && sn && Wp.adj[sm.seg].some(e => e[0] === sn.seg && e[1] === 5));
});

test('the eraser rubs a stride closer with every reflow and is never allowed to reach the creature', () => {
  const p = PAGES.find(x => x.o && x.o.eraser), lv = R.page(p), lev = levOf(p, lv);
  assert(lev.er, 'it has a place');
  const r = R.play(lv, lev, LEVELS[p.id].sol);
  assert(r.won);
  const W = R.world(lv, lev.L, V0()), far = [0, 0], step = R.chase(far, W, lev.start[0]);
  assert(Math.abs(Math.sqrt(step[0] * step[0] + step[1] * step[1]) - R.STRIDE) < 2);
  const sp = W.spots.get(lev.start[0]); assert.equal(R.chase([sp.x + 3000, W.segs[sp.seg].y], W, lev.start[0]), null);
});

test('all 84 pages: the stored shortest way wins, played through the rules', () => {
  assert.equal(PAGES.length, 84);
  let reflows = 0;
  PAGES.forEach(p => {
    const lv = R.page(p), lev = levOf(p, lv), d = LEVELS[p.id];
    assert(d, 'levels for ' + p.id);
    const W = R.world(lv, lev.L, V0());
    assert(!W.flows.some(f => f.over), p.id + ' fits');
    lev.start.forEach(k => assert(W.spots.get(k), p.id + ' start ' + k));
    lev.goal.forEach(g => assert(g[1] === 'foot' || lv.flows[g[0]].words[g[1]], p.id + ' goal'));
    const r = R.play(lv, lev, d.sol);
    assert(r.won, p.id + ': ' + (r.err || 'not won'));
    assert.equal(r.s.moves, d.par, p.id + ' par');
    assert(d.par >= 1, p.id + ' needs at least one reflow');
    reflows += d.par;
  });
  console.log('     ' + reflows + ' reflows in all, ' + (reflows / 84).toFixed(1) + ' a page');
});

test('the solver finds no shorter way on any page', () => {
  PAGES.forEach(p => { const lv = R.page(p), lev = levOf(p, lv), r = R.solve(lv, lev, { cap: 200000 }); assert.equal(r.cost, LEVELS[p.id].par, p.id); });
});

test('every missing letter can be fetched on the way, and they spell the name', () => {
  const found = [];
  PAGES.forEach(p => {
    const lv = R.page(p), lw = lv.flows[0].words.find(w => w.miss != null), d = LEVELS[p.id];
    if (!lw) { assert(!d.lt, p.id); return; }
    assert(d.lt && d.ltc === lw.letter, p.id);
    const r = R.play(lv, levOf(p, lv), d.lts);
    assert(r.won && r.s.got, p.id + ' letter: ' + r.err);
    found.push(lw.letter.toUpperCase());
  });
  assert.equal(found.join(''), BOOK.word);
});

test('the book: every page, chapter, note and ending is there and refers to what exists', () => {
  const ids = PAGES.map(p => p.id);
  assert.deepEqual(ids, PAGES.map((p, i) => 'p' + (i + 1)));
  assert.equal(BOOK.chapters.length, 8);
  BOOK.chapters.forEach((c, i) => { assert(c.title && c.open && c.close, 'chapter ' + (i + 1)); assert(c.pages.length >= 10); [].concat(c.open, c.close).forEach(t => assert(t.split(' ').length <= 60, 'short notes')); });
  Object.keys(LEVELS).forEach(k => assert(ids.includes(k), 'a level for a page that exists: ' + k));
  assert(BOOK.endings.stop && BOOK.endings.home);
  Object.values(BOOK.endings).forEach(e => e.lines.forEach(t => assert(t.split(' ').length <= 60)));
  PAGES.forEach(p => {
    const words = R.parse(p.text);
    assert(/[.!?”]$/.test(words[words.length - 1].t.replace(/\u00a0/g, '')) || words[words.length - 1].alt || (p.o && p.o.letter), p.id + ' ends a sentence');
    if (p.note) assert(words.some(w => w.fn), p.id + ' has its mark');
    if (p.margin) assert(p.margin.split(' ').length <= 40);
    assert(!/[\u{1F300}-\u{1FAFF}]/u.test(p.text), 'no pictures in the words');
  });
  const all = PAGES.map(p => p.text + ' ' + (p.facing || '')).join(' ').split(/\s+/).length;
  console.log('     ' + all + ' words on the pages');
});

test('kept data: nonsense is thrown out, two devices keep the best of both', () => {
  assert.deepEqual(R.clean({}), { at: 0, st: {}, mv: {}, lt: {}, end: {}, notes: {} });
  const a = R.clean({ at: 7, st: { p1: 3, p2: 1, x: 2, p3: 9 }, mv: { p1: 2, p2: -1 }, lt: { p7: 1, nope: 1 }, end: { stop: 1, 'bad key': 1 }, notes: { j0: 1, p20: 1, '<b>': 1 } });
  assert.deepEqual(a.st, { p1: 3, p2: 1, p3: 3 }); assert.deepEqual(a.mv, { p1: 2 }); assert.deepEqual(a.lt, { p7: 1 }); assert.deepEqual(a.end, { stop: 1 }); assert.deepEqual(a.notes, { j0: 1, p20: 1 });
  const b = R.clean({ at: 3, st: { p2: 3 }, mv: { p1: 1, p2: 4 }, lt: { p19: 1 }, notes: { j1: 1 } });
  const m = R.merge(a, b);
  assert.deepEqual(m, R.merge(b, a));
  assert.deepEqual(m, { at: 7, st: { p1: 3, p2: 3, p3: 3 }, mv: { p1: 1, p2: 4 }, lt: { p7: 1, p19: 1 }, end: { stop: 1 }, notes: { j0: 1, j1: 1, p20: 1 } });
  assert.deepEqual(R.clean({ at: 'x', st: 'y', mv: null, lt: [], end: 5, notes: 'z' }), R.clean({}));
  assert.deepEqual(R.clean(null), R.clean({})); assert.deepEqual(R.clean('junk'), R.clean({}));
  assert.equal(R.stars(3, 3), 3); assert.equal(R.stars(5, 3), 2); assert.equal(R.stars(9, 3), 1); assert.equal(R.stars(4, 3, true), 2); assert.equal(R.stars(5, 3, true), 1);
});

console.log(n + ' right');
