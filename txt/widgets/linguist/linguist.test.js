/* Pocket Linguist — rules, grammars, solver and story, in node:  node txt/widgets/linguist/linguist.test.js */
'use strict';
const assert = require('assert');
const K = require('../../core/widget-kit.js');
const G = require('./linguist.js');
const S = require('./linguist-story.js');

let n = 0, bad = 0;
function test(name, fn) {
  try { fn(); n++; console.log('ok   ' + name); }
  catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + (e && e.message || e)); }
}
const toks = s => s.split(' ');
const langs = Object.keys(S.L);
const byLang = l => S.scenes.filter(sc => sc.lang === l);
// the words a player has seen acted out by the time of each scene (lines are heard, not acted: they teach nothing)
const known = {};
S.scenes.forEach(sc => { const k = known[sc.lang] = known[sc.lang] || []; (sc.demos || []).forEach(d => toks(d).forEach(t => { if (k.indexOf(t) < 0) k.push(t); })); sc._known = k.slice(); });

test('75 scenes in six chapters, one people each, a finale closing every chapter', () => {
  assert(S.scenes.length >= 70, S.scenes.length + ' scenes');
  assert.strictEqual(langs.length, 6);
  assert.strictEqual(S.chapters.length, 6);
  const order = []; S.scenes.forEach(sc => { if (order[order.length - 1] !== sc.lang) order.push(sc.lang); });
  assert.deepStrictEqual(order, langs, 'each chapter is one run of scenes');
  langs.forEach(l => { const list = byLang(l); assert(list.length >= 11, l); assert(list[list.length - 1].finale, l + ' ends in a finale'); assert.strictEqual(list.filter(sc => sc.finale).length, 1, l); });
  const ids = S.scenes.map(sc => sc.id); assert.strictEqual(new Set(ids).size, ids.length, 'ids are unique');
});

test('six grammars that really differ', () => {
  const keys = ['order', 'adj', 'dest', 'pl', 'neg', 'base', 'pol', 'before', 'again'];
  for (let i = 0; i < langs.length; i++) for (let j = i + 1; j < langs.length; j++) {
    const a = S.L[langs[i]].g, b = S.L[langs[j]].g, diff = keys.filter(k => String(a[k]) !== String(b[k]));
    assert(diff.length >= 2, langs[i] + ' and ' + langs[j] + ' differ only in ' + diff.join(','));
  }
  assert.strictEqual(new Set(langs.map(l => S.L[l].g.order)).size, 6, 'six word orders');
});

test('every word of every demonstration and line is in its lexicon', () => {
  S.scenes.forEach(sc => { const L = S.L[sc.lang]; (sc.demos || []).concat((sc.lines || []).map(x => x[1])).forEach(d => toks(d).forEach(t => assert(L.w[t], sc.id + ': ' + t))); });
});

test('story references exist: goal ids, places, line speakers, spots in range', () => {
  S.scenes.forEach(sc => {
    const W = G.world(sc, 0), places = W.land.filter(Boolean);
    assert(sc.title && sc.ask && sc.text, sc.id + ' has title, ask, text');
    (sc.goals || [sc.goal]).concat(sc.wish ? [sc.wish] : []).forEach(goal => G.preds(goal).forEach(p => {
      const w = p.replace(/^!/, '').split(/\s+/);
      if (['at', 'on', 'has', 'awake', 'asleep', 'free', 'sunk'].indexOf(w[0]) >= 0) assert(W.ents[w[1]], sc.id + ': no ' + w[1]);
      if ((w[0] === 'at' || w[0] === 'on') && !/^#\d+$/.test(w[2])) assert(W.ents[w[2]] || places.indexOf(w[2]) >= 0, sc.id + ': no ' + w[2]);
      if (w[0] === 'count') assert(places.indexOf(w[2]) >= 0, sc.id + ': no ' + w[2]);
      if (/^#\d+$/.test(w[2] || '')) assert(+w[2].slice(1) < W.n, sc.id + ': spot out of range');
    }));
    (sc.lines || []).forEach(l => assert(W.ents[l[0]] && W.ents[l[0]].cls === 'folk', sc.id + ': speaker ' + l[0]));
    for (let v = 0; v < G.variants(sc); v++) Object.values(G.world(sc, v).ents).forEach(e => assert(e.pos >= 0 && e.pos < W.n, sc.id + ': ' + e.id + ' off the map'));
    Object.values(W.ents).forEach(e => assert(e.cls === 'folk' || G.THINGS[e.kind], sc.id + ': kind ' + e.kind));
    W.land.forEach(l => assert(!l || G.PLACES.indexOf(l) >= 0, sc.id + ': place ' + l));
  });
});

test('no scene starts already won', () => {
  S.scenes.forEach(sc => { for (let v = 0; v < G.variants(sc); v++) assert(!G.reached(G.world(sc, v), G.goalOf(sc, v)), sc.id); });
});

const sols = {};
let slow = 0;
test('every scene can be won with the words seen so far (solver, played back for real)', () => {
  const t0 = Date.now();
  S.scenes.forEach(sc => {
    const t = Date.now(), r = G.solve(S.L[sc.lang], sc, sc._known, { depth: sc.finale ? 4 : 3, width: 30 });
    slow = Math.max(slow, Date.now() - t);
    assert(r.toks, sc.id + ' ' + sc.title + ': no sentence found');
    assert(r.toks.every(t2 => sc._known.indexOf(t2) >= 0), sc.id + ': uses an unseen word');
    assert(G.trySentence(S.L[sc.lang], sc, r.toks).ok, sc.id + ': the found sentence fails when played');
    sols[sc.id] = r.toks.join(' ');
  });
  assert(Date.now() - t0 < 20000, 'solving took ' + (Date.now() - t0) + ' ms');
});

test('every stored hint sentence wins its scene and uses only words shown by then', () => {
  S.scenes.forEach(sc => { assert(sc.sol, sc.id + ' has a hint'); assert(toks(sc.sol).every(t => sc._known.indexOf(t) >= 0), sc.id); assert(G.trySentence(S.L[sc.lang], sc, toks(sc.sol)).ok, sc.id + ': hint fails'); });
});

test('finales: nobody demonstrated them; no sentence heard in that language wins one', () => {
  S.scenes.filter(sc => sc.finale).forEach(sc => {
    const heard = S.scenes.filter(x => x.lang === sc.lang && x !== sc).reduce((a, x) => a.concat(x.demos || [], (x.lines || []).map(l => l[1])), []);
    assert(!(sc.demos || []).length, sc.id + ' shows no demonstration');
    heard.forEach(d => assert(!G.trySentence(S.L[sc.lang], sc, toks(d)).ok, sc.id + ' is won by "' + d + '"'));
    assert(heard.indexOf(sols[sc.id]) < 0, sc.id);
  });
});

test('every finale wish can be done along with the rescue, and is asked for in the language', () => {
  S.scenes.filter(sc => sc.finale).forEach(sc => {
    assert(sc.wish && (sc.lines || []).length, sc.id + ' has a wish and a line asking for it');
    assert(sc._known.length && toks(sc.lines[sc.lines.length - 1][1]).every(t => sc._known.indexOf(t) >= 0 || S.L[sc.lang].w[t][0] === 'X'), sc.id + ': the wish uses words never shown');
    const L = S.L[sc.lang], and = Object.keys(L.w).find(t => L.w[t] === 'P:and'), line = sc.lines[sc.lines.length - 1][1];
    // the rescue, then what was asked, said as it was heard; at most one more order of known words between them
    const tryIt = mid => G.trySentence(L, sc, toks(sols[sc.id] + ' ' + and + ' ' + (mid ? mid + ' ' + and + ' ' : '') + line)).wish;
    let ok = tryIt('');
    if (!ok) {
      const W = G.world(sc, 0);
      ok = G.candidates(L, sc, sc._known, W).filter(c => !c.neg2 && !c.cond).some(c => { let t; try { t = G.say(L, [c]); } catch (e) { return false; } return t.every(x => sc._known.indexOf(x) >= 0) && tryIt(t.join(' ')); });
    }
    assert(ok, sc.id + ': the overheard line, said after the rescue, does not do the wish');
  });
});

test('the demonstrations of each chapter rule out rival grammars', () => {
  // the parser is lenient about where the verb stands; what changes meaning is who comes first, where describing
  // words go and which side of its place "to" stands on
  const flips = { order: ['SVO', 'OVS'], adj: ['after', 'before'], dest: ['pre', 'post'] };
  const soFirst = o => o.indexOf('S') < o.indexOf('O');
  const sig = (L, g, sc, d) => { const W = G.world(sc, 0), cs = G.parse(L, toks(d), g); return JSON.stringify(G.act(W, cs, L).steps.map(s => [s.k, s.who])); };
  langs.forEach(l => {
    const L = S.L[l], demos = []; byLang(l).forEach(sc => (sc.demos || []).forEach(d => demos.push([sc, d])));
    Object.keys(flips).forEach(k => {
      if (L.g[k] === 'free' || (k === 'dest' && L.g.dest === 'case') || (k === 'adj' && L.g.adj === 'agree')) return;
      flips[k].filter(v => (k === 'order' ? soFirst(v) !== soFirst(L.g.order) : v !== L.g[k])).forEach(v => {
        const g2 = Object.assign({}, L.g, { [k]: v });
        assert(demos.some(([sc, d]) => sig(L, L.g, sc, d) !== sig(L, g2, sc, d)), l + ': nothing shown tells ' + k + '=' + L.g[k] + ' from ' + v);
      });
    });
  });
});

test('Pomfret’s notebook has exactly one lie in it, and it is about “not”', () => {
  const lies = [];
  langs.forEach(l => { const L = S.L[l]; Object.keys(L.pom || {}).forEach(t => { assert(L.w[t], l + ': note on unknown word ' + t); if (L.w[t][0] !== 'X' && !/^see /.test(L.pom[t]) && !G.right(L, t, { t: L.pom[t] })) lies.push(l + ' ' + t); }); });
  assert.deepStrictEqual(lies, ['tup ki']);
  assert(S.L.tup.w.ki === 'P:not');
});

test('the same token sequence acts out the same way every time', () => {
  S.scenes.slice(0, 20).forEach(sc => { const a = JSON.stringify(G.trySentence(S.L[sc.lang], sc, toks(sols[sc.id])).runs.map(r => r.steps.map(s => s.k))); assert.strictEqual(a, JSON.stringify(G.trySentence(S.L[sc.lang], sc, toks(sols[sc.id])).runs.map(r => r.steps.map(s => s.k)))); });
});

test('wrong sentences give a reaction, not silence: 4000 random tile strings never crash', () => {
  const r = K.rng('linguist-fuzz');
  let reacted = 0, total = 0;
  S.scenes.forEach(sc => {
    const L = S.L[sc.lang], words = sc._known.length ? sc._known : Object.keys(L.w);
    for (let i = 0; i < 55; i++) {
      const len = 1 + r.int(9), s = []; for (let j = 0; j < len; j++) s.push(r.pick(words));
      const out = G.trySentence(L, sc, s); total++;
      out.runs.forEach(run => { assert(Array.isArray(run.steps)); run.steps.forEach(st => assert(st.k && st.snap && Array.isArray(st.who))); });
      if (out.runs[0].steps.length) reacted++;
    }
  });
  assert(reacted / total > 0.9, 'only ' + reacted + ' of ' + total + ' got a reaction');
});

test('junk tokens and broken scenes do not crash the parser or the world', () => {
  const L = S.L.tup;
  [[], [''], ['zzz'], ['e', 'e', 'e'], ['ki'], ['na', 'na'], ['lo', 'lo', 'hob'], ['__proto__', 'constructor']].forEach(t => G.trySentence(L, S.scenes[0], t));
  G.trySentence(L, { id: 'x', lang: 'tup', set: 'hut', ents: '', goal: '' }, toks('nib sor lo hob'));
  G.trySentence(L, { id: 'x', lang: 'tup', set: 'hut . well', ents: 'a folk @9; b basket', goal: 'at a well' }, toks('nib bam kob'));
  G.trySentence(S.L.hol, S.scenes.find(sc => sc.id === 'h6'), toks('ama ama ro ro osa ne -ta -ta'));
  G.trySentence(S.L.ash, S.scenes.find(sc => sc.id === 'a3'), toks('-ka -mo -ri -i -o -an kha'));
  G.trySentence(S.L.mbe, S.scenes.find(sc => sc.id === 'm4'), toks('mbe mbe mbe pi pi ko ko so'));
});

test('clean() keeps good data and drops junk; merge() keeps the furthest of two devices', () => {
  assert.deepStrictEqual(G.clean(null), G.clean({}));
  const c = G.clean({ at: '7', st: { t1: 3, t2: 9, 'bad key!': 2 }, wish: { t13: 1, w13: 0 }, gl: { tup: { nib: { t: 'folk', k: 'folk', u: 3 }, x: 5 }, '../': {} }, end: 'speak', junk: 1 });
  assert.strictEqual(c.at, 7); assert.strictEqual(c.st.t2, 3); assert(!c.st['bad key!']); assert.deepStrictEqual(c.wish, { t13: 1 });
  assert.strictEqual(c.gl.tup.nib.t, 'folk'); assert(!('junk' in c)); assert(!c.gl['../']);
  [undefined, 5, 'x', [], { at: -4 }, { at: 'NaN' }, { st: 'x' }, { gl: { tup: 'x' } }, { gl: { tup: { nib: { t: 'x'.repeat(500) } } } }].forEach(j => { const o = G.clean(j); assert(o.at >= 0 && typeof o.st === 'object'); });
  const big = G.clean({ gl: { tup: { nib: { t: 'y'.repeat(500) } } } }); assert(big.gl.tup.nib.t.length <= 40);
  const m = G.merge(G.clean({ at: 3, st: { t1: 2 }, wish: {} }), G.clean({ at: 9, st: { t1: 3, t2: 1 }, wish: { t13: 1 } }));
  assert.strictEqual(m.at, 9); assert.strictEqual(m.st.t1, 3); assert.strictEqual(m.st.t2, 1); assert.strictEqual(m.wish.t13, 1);
  // everything at once stays far under the kit's ~190 KB
  const all = { at: 74, st: {}, wish: {}, gl: {} }; S.scenes.forEach(sc => { all.st[sc.id] = 3; }); langs.forEach(l => { all.gl[l] = {}; Object.keys(S.L[l].w).forEach(t => { all.gl[l][t] = { t: 'a fairly long guess here', k: 'folk', u: 1 }; }); });
  assert(JSON.stringify(G.clean(all)).length < 60000);
});

test('the notebook checks guesses kindly: synonyms, stickers, numbers', () => {
  const R = (l, t, g) => G.right(S.L[l], t, { t: g });
  assert(R('tup', 'nib', 'folk')); assert(R('tup', 'hob', 'a house')); assert(R('tup', 'sor', 'walks'));
  assert(!R('tup', 'hob', 'well')); assert(R('mbe', 'tu', '2')); assert(R('mbe', 'tu', 'two')); assert(R('mbe', 'mbe', 'hand'));
  assert(R('tup', 'ki', 'not')); assert(!R('tup', 'ki', 'please')); assert(G.right(S.L.tup, 'pim', { k: 'lamb' }));
});

test('the errand of the day is always winnable, and the same all day', () => {
  ['2026-12-29', '2027-01-01', '2027-02-14', '2027-06-30', '2027-11-11', '2028-02-29'].forEach(day => {
    const e = G.errand(S, day, langs), e2 = G.errand(S, day, langs);
    assert.strictEqual(JSON.stringify(e), JSON.stringify(e2));
    assert(e.sol && G.trySentence(S.L[e.lang], e, toks(e.sol)).ok, day + ' ' + e.lang);
  });
});

test('story texts are short, American, and free of stock names', () => {
  const texts = []; S.chapters.forEach(c => texts.push(c.text)); S.scenes.forEach(sc => { texts.push(sc.text); if (sc.after) texts.push(sc.after); }); Object.values(S.endings).forEach(a => a.forEach(t => texts.push(t)));
  texts.filter(Boolean).forEach(t => {
    assert(t.split(/\s+/).length <= 60, 'too long: ' + t.slice(0, 40));
    assert(!/colour|grey|favour|neighbour|travell|honour|\bcentre\b/i.test(t), 'British spelling: ' + t.slice(0, 40));
    assert(!/\b(Elara|Lyra|Kael|Thorne|Aria|Seraphina)\b/.test(t), 'stock name: ' + t.slice(0, 40));
  });
  ['quiet', 'home', 'speak'].forEach(k => assert(S.endings[k].length >= 2, k));
});

console.log(n + ' right' + (bad ? ', ' + bad + ' wrong' : '') + '   (slowest solve ' + slow + ' ms)');
if (bad) process.exitCode = 1;
