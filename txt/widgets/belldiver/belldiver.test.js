/* Bell Diver without a page — run with: node txt/widgets/belldiver/belldiver.test.js
 * The wreck can be finished (every place, thing and ending reached by flood-filling with what you carry, then
 * played again with the real Use on each); every paper, call, item and place the story names exists; what a
 * broken save becomes; what two devices keep when they meet; and the rules: sonar, the listener's ears,
 * the late answer, air, breath, death and the way back. */
'use strict';
const assert = require('assert');
const G = require('./belldiver.js');
const WD = require('./belldiver-world.js');
const ST = require('./belldiver-story.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const W = G.World(WD);
const fresh = () => G.newRun(W, ST, G.freshRun(W), G.cleanMeta({}, ST), {});
const words = t => t.split(/\s+/).filter(Boolean).length;
const run = (R, sec, inp) => { for (let t = 0; t < sec; t += 0.05) R.step(0.05, inp); };
const events = R => R.out.splice(0);

test('a wreck of five levels and at least 40 named places', () => {
  assert.deepEqual(Object.keys(W.decks).sort(), ['br', 'lo', 'mn', 'sea', 'wx']);
  assert(W.areas.length >= 40, W.areas.length + ' places');
  const names = new Set(W.areas.map(a => a.name)); assert.equal(names.size, W.areas.length, 'names differ');
  W.areas.forEach(a => { const D = W.decks[a.deck]; assert(D, a.id); a.r.forEach(r => assert(r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= D.w && r[1] + r[3] <= D.h, a.id + ' inside its deck')); });
  Object.values(W.decks).forEach(D => { assert.equal(D.base.length, D.w * D.h, D.id + ' rows'); });
  ['br', 'wx', 'mn', 'lo'].forEach(d => assert(W.areas.filter(a => a.deck === d).length >= 7, d + ' has its rooms'));
});

test('every place you can stand is in a named place, and marks stand where they can be reached', () => {
  W.marks.forEach(m => { const D = W.decks[m.deck]; assert(m.x >= 0 && m.y >= 0 && m.x < D.w && m.y < D.h, m.id + ' inside'); });
  const ids = new Set(); W.marks.forEach(m => { assert(!ids.has(m.id + m.deck), 'one ' + m.id); ids.add(m.id + m.deck); });   // a net is cut from either side
  // things you pick up or read lie in water, not in walls
  W.marks.filter(m => m.t === 'item' || m.t === 'doc' || m.t === 'air' || m.t === 'bell').forEach(m => assert(!G.solid(W.decks[m.deck].base[m.y * W.decks[m.deck].w + m.x]), m.id + ' lies in the open'));
  W.marks.filter(m => m.t === 'item' || m.t === 'doc').forEach(m => { const D = W.decks[m.deck]; assert(D.area[m.y * D.w + m.x] >= 0, m.id + ' is in a named place'); });
});

test('links go both ways, and land in the open', () => {
  W.links.forEach(m => {
    const T = W.decks[m.to]; assert(T, m.id);
    assert(!G.solid(T.base[m.at[1] * T.w + m.at[0]]) || m.need, m.id + ' lands in water');
    assert(W.links.some(b => b.deck === m.to && b.to === m.deck && Math.hypot(b.x - m.at[0], b.y - m.at[1]) < 2), m.id + ' has a way back');
  });
});

const sol = G.reach(W, ST);
test('the wreck can be finished: every mark reached', () => {
  const miss = W.marks.filter(m => !sol.reached[m.id]).map(m => m.id);
  assert.deepEqual(miss, []);
  ['cutter', 'pump', 'horn', 'fork', 'wheel', 'weights', 'chartkey', 'keyring', 'strongbox', 'cylinders'].forEach(i => assert(sol.R.s.inv[i], i + ' found'));
  ['open:chartroom', 'open:company', 'open:locker', 'open:chapel_door', 'open:safe', 'open:hollow', 'cut:breach', 'cut:fiddley', 'cut:line', 'answered', 'collapsed'].forEach(f => assert(sol.order.indexOf(f) >= 0, f));
  // the locks come after their keys
  const at = x => sol.order.indexOf(x);
  assert(at('chartkey') < at('open:chartroom') && at('pump') < at('open:chapel_door') && at('horn') < at('open:safe') && at('open:safe') < at('open:company') && at('cutter') < at('cut:breach') && at('fork') < at('open:hollow') && at('weights') < at('answered'));
});

test('every ending can be reached', () => {
  const R = sol.R;
  R.s.inv.tag_lunde && R.s.inv.tag_brennan && R.s.inv.tag_howe || assert.fail('three tags');
  const ends = R.basket().map(o => o.end).sort();
  assert.deepEqual(ends, ['answer', 'deadline', 'recording']);
  R.s.f['cut:line'] = 0; assert(R.basket().some(o => o.end === 'salvage'), 'salvage before the wire is cut');
  R.s.f['cut:line'] = 1;
  const meta = R.meta; ['salvage', 'recording', 'deadline', 'answer'].forEach(e => R.finish(e));
  assert(meta.ends.salvage && meta.ends.recording && meta.ends.deadline && meta.ends.answer && meta.ends.tags, 'all four and the hidden one');
  Object.keys(ST.endings).forEach(e => { assert(ST.endings[e].t && ST.endings[e].p.length); ST.endings[e].p.forEach(p => assert(words(p) <= 60, e)); });
});

test('played again with the real Use: each thing in reach does what the solver said', () => {
  const R = fresh(), s = R.s; let used = 0;
  const open = (d, x, y) => !G.solid(R.tile(d, x, y));
  const stand = m => { for (let r = 0; r <= 2; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = m.x + i, y = m.y + j; if (open(m.deck, x, y) && Math.hypot(i, j) <= 1.3) return [x + 0.5, y + 0.5]; } return null; };
  const kinds = { item: 'take', lock: 'unlock', press: 'pump', cut: 'cut', safe: 'safe', cablehead: 'cablehead', shelf: 'shelf' };
  for (const step of sol.order) {
    const m = W.marks.find(k => (k.t === 'item' && k.item === step && !s.taken[k.id]) || ('open:' + k.id === step && k.t !== 'hollow') || ('cut:' + k.id === step) || (step === 'open:safe' && k.t === 'safe') || (step === 'cut:line' && k.t === 'cablehead') || (step === 'answered' && k.t === 'shelf'));
    if (!m || !kinds[m.t]) continue;
    const p = stand(m); assert(p, 'a place to stand by ' + m.id);
    s.deck = m.deck; s.x = p[0]; s.y = p[1]; s.air = R.airMax(); R.lod.mode = 'off';
    const nr = R.near(); assert(nr && nr.ok && nr.m === m, 'Use reaches ' + m.id + ' (' + (nr ? nr.label : 'nothing') + ')');
    R.use(); for (let t = 0; t < 8 && R.act; t += 0.05) R.step(0.05, {});
    if (m.t === 'shelf') { assert(events(R).some(e => e.e === 'rhythm'), 'the fork asks how'); R.answer('evensong'); }
    events(R); used++;
  }
  assert(used >= 30, used + ' uses');
  assert(R.has('answered'), 'answered'); assert(R.has('cut:line'), 'line'); assert(s.inv.strongbox, 'strongbox'); assert(s.inv.cylinders, 'cylinders');
});

test('every paper the story has lies somewhere, and every paper placed is in the story', () => {
  const placed = W.marks.filter(m => m.t === 'doc').map(m => m.id);
  placed.forEach(id => assert(ST.docs[id], 'paper ' + id + ' written'));
  const given = ['strongbox_ledger'];
  Object.keys(ST.docs).forEach(id => assert(placed.indexOf(id) >= 0 || given.indexOf(id) >= 0, 'paper ' + id + ' placed'));
  assert(Object.keys(ST.docs).length >= 50, Object.keys(ST.docs).length + ' papers');
  const qs = new Set(ST.questions.map(q => q.id));
  Object.entries(ST.docs).forEach(([id, d]) => {
    assert(d.t && d.k && d.n && d.p.length, id);
    d.q.forEach(q => assert(qs.has(q), id + ' bears on ' + q));
    d.p.forEach(p => assert(words(p) <= 60, id + ': ' + words(p) + ' words'));
  });
});

test('every call is set off by something that exists, and each question can be answered', () => {
  const areas = new Set(W.areas.map(a => a.id)), items = new Set(Object.keys(ST.items)), calls = new Set(ST.calls.map(c => c.id)), marks = new Set(W.marks.map(m => m.id));
  const evs = ['ping', 'firstbell', 'heard', 'answer', 'collapse', 'tide', 'engine', 'bellback', 'lowair', 'death'];
  const flags = f => /^(got|open|cut|heard|seen|read):/.test(f) || ['answered', 'collapsed', 'lodger'].indexOf(f) >= 0;
  const target = on => { if (on === 'start') return true; const [k, v] = [on.slice(0, on.indexOf(':')), on.slice(on.indexOf(':') + 1)];
    return k === 'area' ? areas.has(v) : k === 'item' ? items.has(v) : k === 'doc' ? !!ST.docs[v] : k === 'call' ? calls.has(v) : k === 'ev' ? evs.indexOf(v) >= 0 : k === 'flag' ? flags(v) : k === 'seen' ? marks.has(v) : false; };
  assert.equal(calls.size, ST.calls.length, 'call ids differ');
  ST.calls.forEach(c => {
    assert(target(c.on), c.id + ' set off by ' + c.on);
    if (c.after) assert(calls.has(c.after), c.id + ' after ' + c.after);
    if (c.need) String(c.need).split(',').forEach(f => { f = f.replace(/^!/, ''); const k = f.slice(0, f.indexOf(':')), v = f.slice(f.indexOf(':') + 1); assert(flags(f), c.id + ' needs ' + f); if (k === 'got') assert(items.has(v), c.id + ': item ' + v); if (k === 'seen') assert(marks.has(v), c.id + ': mark ' + v); if (k === 'read') assert(ST.docs[v], c.id + ': paper ' + v); });
    assert(ST.who[c.who], c.id + ' spoken by ' + c.who);
    c.l.forEach(l => assert(words(l) <= 60, c.id));
  });
  assert(ST.calls.length >= 40, ST.calls.length + ' calls');
  ST.questions.forEach(q => { const k = Object.keys(ST.docs).filter(d => ST.docs[d].q.indexOf(q.id) >= 0).length; assert(k >= q.need, q.id + ': ' + k + ' papers for ' + q.need); });
  W.marks.filter(m => m.t === 'item').forEach(m => assert(items.has(m.item), 'item ' + m.item));
  W.marks.filter(m => m.t === 'lock').forEach(m => assert(items.has(m.key), 'key ' + m.key));
});

test('the calls come in the right order while you play', () => {
  const R = fresh(); R.begin(); assert.deepEqual(R.s.callq, ['hello']);
  R.heard('hello'); R.ping(1); assert(R.s.callq.indexOf('firstping') >= 0, 'the first ping is answered on the line');
  const R2 = fresh(); R2.begin(); R2.ping(1); assert.deepEqual(R2.s.callq, ['hello', 'firstping'], 'queued after it');
  R2.heard('hello'); R2.heard('firstping'); assert.deepEqual(Object.keys(R2.s.calls), ['hello', 'firstping']); R2.ping(1); assert.equal(R2.s.callq.indexOf('firstping'), -1, 'each call once');
});

test('a broken save becomes a fresh one', () => {
  [null, undefined, 5, 'x', [], {}, { run: 7, meta: 'no' }, { run: { deck: 'moon', x: 1e9, y: -4, air: 'lots', inv: { cutter: 99, nope: 3 }, over: { mn: { 99999999: '#', 5: 'Z' } }, chart: { sea: '!!!' } } }].forEach(raw => {
    const a = G.cleanAll(raw, W, ST);
    assert(W.decks[a.run.deck]); const D = W.decks[a.run.deck];
    assert(a.run.x >= 0 && a.run.x < D.w && a.run.y >= 0 && a.run.y < D.h);
    assert(typeof a.run.air === 'number' && a.run.air >= 0);
    assert(!a.run.inv.nope && (a.run.inv.cutter || 0) <= 1, 'no more than there is');
    assert.deepEqual(a, G.cleanAll(JSON.parse(JSON.stringify(a)), W, ST), 'a clean save stays the same');
    const R = G.newRun(W, ST, a.run, a.meta, {}); R.begin(); run(R, 1, {}); R.ping(1); R.click();
  });
  const a = G.cleanAll({}, W, ST); assert.equal(a.run.deck, 'sea'); assert.deepEqual(a.meta.docs, {});
});

test('what two devices keep when they meet', () => {
  const A = G.cleanAll({}, W, ST), B = G.cleanAll({}, W, ST);
  A.run.u = 100; A.run.x = 30; A.meta.docs.penhale1 = 50; A.meta.ends.salvage = 70;
  B.run.u = 200; B.run.x = 20; B.meta.docs.penhale1 = 40; B.meta.docs.quaid_note = 60; B.meta.calls.hello = 10;
  const m = G.mergeAll(A, B);
  assert.deepEqual(m, G.mergeAll(B, A), 'either way round'); assert.deepEqual(m, G.mergeAll(m, A), 'again changes nothing');
  assert.equal(m.run.x, 20, 'the newer dive'); assert.deepEqual(m.meta.docs, { penhale1: 40, quaid_note: 60 }); assert.equal(m.meta.ends.salvage, 70); assert.equal(m.meta.calls.hello, 10);
});

test('a save after everything is found stays small', () => {
  const R = sol.R; Object.keys(W.decks).forEach(d => R.known[d].fill(1)); R.packChart();
  W.areas.forEach(a => { R.s.areas[a.id] = 1; }); W.marks.forEach(m => { R.s.seen[m.id] = 1; });
  Object.keys(ST.docs).forEach(id => { R.meta.docs[id] = 1e12; }); ST.calls.forEach(c => { R.meta.calls[c.id] = 1e12; });
  const size = JSON.stringify({ run: R.s, meta: R.meta }).length;
  assert(size < 60000, size + ' bytes');
  const back = G.cleanAll(JSON.parse(JSON.stringify({ run: R.s, meta: R.meta })), W, ST);
  assert.equal(G.unpackBits(back.run.chart.lo, W.decks.lo.w * W.decks.lo.h).every(Boolean), true, 'the chart comes back');
  const bits = new Uint8Array(77).map((_, i) => (i * 7) % 3 === 0); assert.deepEqual(G.unpackBits(G.packBits(bits), 77), bits);
});

test('sonar: a ping lights the walls around you, and draws them on the chart', () => {
  const R = fresh(), before = R.known.sea.reduce((a, b) => a + b, 0);
  R.ping(1); const p = R.pulses[R.pulses.length - 1];
  assert(p && p.hits.length > 50, 'echoes');
  p.hits.forEach(h => assert(h.t >= 0 && h.t <= p.rg + 0.01));
  assert(p.hits.some(h => h.m), 'materials answer');
  assert(R.known.sea.reduce((a, b) => a + b, 0) > before + 30, 'the chart grows');
  const c = fresh(); c.click(); assert(c.pulses[0].rg < p.rg, 'a click sees less than a ping');
});

test('it hears by loudness and distance, and goes to where the sound was', () => {
  const R = fresh(), L = R.lod; R.wakeLodger(); L.mode = 'roam'; L.deck = 'sea'; L.x = 34.5; L.y = 22.5; L.hidden = false;
  R.click(); events(R);
  assert(L.mode === 'roam', 'a click far off is not heard');
  R.ping(1); const ev = events(R);
  assert(ev.some(e => e.e === 'stir'), 'a full ping is');
  assert(['seek', 'go', 'hop'].indexOf(L.mode) >= 0, 'it comes');
  assert(Math.hypot(L.tx - R.s.x, L.ty - R.s.y) < 1.5, 'to where the ping was');
  // it goes to the sound, not to you
  const sx = R.s.x, sy = R.s.y; R.s.x += 3;
  run(R, 3, {}); assert(Math.hypot(L.tx - sx, L.ty - sy) < 1.5, 'it still heads for the place of the sound');
  assert(R.s.learn && Object.keys(R.s.learn).length, 'it learns where you make noise');
});

test('the late answer: a ping heard is answered about eleven seconds later', () => {
  const R = fresh(), L = R.lod; R.wakeLodger(); L.mode = 'roam'; L.deck = 'sea'; L.x = 34.5; L.y = 22.5; L.hidden = false;
  const b = W.marks.find(k => k.t === 'bell'); R.s.x = b.x + 0.5; R.s.y = b.y + 0.5; R.ping(1); events(R);   // from inside the bell, where it can't take you
  let t = 0, at = -1; while (t < 14) { R.step(0.05, {}); t += 0.05; if (events(R).some(e => e.e === 'snd' && e.n === 'answer')) { at = t; break; } }
  assert(at > 10 && at < 12.5, 'answered after ' + at.toFixed(1) + ' s');
});

test('air: it runs out, held breath stops the bubbles, the bell fills it again', () => {
  const R = fresh(), s = R.s; s.x = 20.5; s.y = 30.5;
  run(R, 5, {}); const bubs = events(R).filter(e => e.e === 'bub').length; assert(bubs >= 1, 'bubbles');
  R.breath(true); run(R, 5, {}); assert.equal(events(R).filter(e => e.e === 'bub').length, 0, 'none while held');
  run(R, R.holdMax(), {}); assert(!R.holding, 'you cannot hold it forever');
  assert(events(R).some(e => e.e === 'snd' && e.n === 'gasp'), 'and you gasp');
  s.air = 2; run(R, 3, {}); assert(R.dead && /air/i.test(R.dead.why), 'out of air');
  R.respawn(); assert(!R.dead && s.deck === 'sea' && Math.hypot(s.x - W.start.x, s.y - W.start.y) < 1 && s.air === R.airMax(), 'back at the bell with full air');
  s.air = 10; run(R, 1, {}); assert(s.air > 40, 'the bell refills');
});

test('caught: every death says why, and you come back at the last air', () => {
  const R = fresh(), L = R.lod, s = R.s; R.wakeLodger();
  const m = W.marks.find(k => k.id === 'air_crew'); s.deck = 'mn'; s.x = m.x + 0.5; s.y = m.y + 0.5; run(R, 0.2, {});
  assert.equal(s.respawn.id, 'air_crew', 'the pocket is a save');
  s.y += 4; run(R, 0.2, {}); L.deck = 'mn'; L.hidden = false; L.mode = 'seek'; L.x = s.x; L.y = s.y + 0.3; L.why = 'It heard your click, 3 m away.';
  run(R, 0.2, {}); assert(R.dead && /click/.test(R.dead.why), 'it says why: ' + (R.dead && R.dead.why));
  R.respawn(); assert(s.deck === 'mn' && Math.hypot(s.x - m.x - 0.5, s.y - m.y - 0.5) < 0.2, 'back in the pocket');
  assert(L.deck !== 'mn' || Math.hypot(L.x - s.x, L.y - s.y) > 6, 'it has gone elsewhere');
  const B = G.newRun(W, ST, G.freshRun(W), G.cleanMeta({}, ST), { save: 'bell' }); B.s.deck = 'mn'; B.s.x = m.x + 0.5; B.s.y = m.y + 0.5; run(B, 0.2, {}); assert.equal(B.s.respawn.id, 'bell', 'on “bell only”, pockets do not save');
});

test('in an air pocket it cannot take you', () => {
  const R = fresh(), L = R.lod, s = R.s; R.wakeLodger();
  const m = W.marks.find(k => k.id === 'air_wheel'); s.deck = 'br'; s.x = m.x + 0.5; s.y = m.y + 0.5;
  L.deck = 'br'; L.hidden = false; L.mode = 'seek'; L.x = s.x + 0.2; L.y = s.y; run(R, 1, {}); assert(!R.dead);
});

test('the wrong song brings it up the slope; the right one sends it away', () => {
  const R = fresh(), s = R.s, m = W.marks.find(k => k.t === 'shelf'); s.deck = 'sea'; s.x = m.x + 0.5; s.y = m.y - 0.5; s.inv.fork = 1;
  assert.equal(R.answer('quick'), false); assert.equal(R.lod.deck, 'sea'); assert(['seek', 'go'].indexOf(R.lod.mode) >= 0, 'it comes');
  assert.equal(R.answer('evensong'), true); assert(R.lod.gone && R.has('answered'));
  assert(G.RHYTHMS.some(r => r[0] === 'evensong') && G.RHYTHMS.length >= 4);
});

test('the shot thrown leads it away; the engine and tide cover sound', () => {
  const R = fresh(), L = R.lod, s = R.s; R.wakeLodger(); L.mode = 'roam'; L.deck = 'sea'; L.x = 34.5; L.y = 24.5; L.hidden = false; s.inv.shot = 1; s.hx = 0; s.hy = 1;
  assert(R.toss()); run(R, 2, {}); events(R);
  assert(['seek', 'go', 'hop'].indexOf(L.mode) >= 0 && Math.hypot(L.tx - s.x, L.ty - s.y) > 2, 'it goes to the shot, not to you');
  const lo = fresh(); lo.wakeLodger(); lo.lod.deck = 'lo'; lo.lod.mode = 'roam'; lo.lod.hidden = false; lo.lod.x = 15.5; lo.lod.y = 50.5; lo.s.deck = 'lo'; lo.s.x = 15.5; lo.s.y = 58.5; lo.s.engine = 60;
  lo.click(); events(lo); assert.equal(lo.lod.mode, 'roam', 'a click under the engine is not heard');
});

test('a listener of another kind: the young one in the hidden hold hears pings and follows light', () => {
  const R = fresh(), C = R.calf, s = R.s; s.deck = 'lo'; s.x = C.x + 3; s.y = C.y; C.mode = 'roam';
  R.click(); events(R); assert.notEqual(C.mode, 'seek', 'it does not answer a click');
  R.ping(1); events(R); assert.equal(C.mode, 'seek', 'but a ping');
});

console.log(n + ' right');
