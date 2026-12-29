/* On Camera without a page — run with: node txt/widgets/oncamera/oncamera.test.js
 * A robot photographer plays every assignment through the real rules: the wanted moment is there, it can be
 * reached in time from where the camera starts, and its best frame makes the front page. The picture nobody
 * asked for and the woman in the back can be caught too. Every name the events and the story use exists,
 * the letters arrive, every ending can be reached, and broken kept data does not crash. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const G = require('./oncamera.js');
const EV = require('./oncamera-events.js');
const ST = require('./oncamera-story.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const words = s => String(s).trim().split(/\s+/).length;

// the drawing file runs in a page; read its tables in a small sandbox
const box = { window: { __OnCameraRules: G }, Math, document: { createElement: () => ({ getContext: () => ({}) }) } };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'oncamera-art.js'), 'utf8'), box);
const ART = box.window.__OnCameraArt;

const built = {};
const S0 = E => built[E.id] || (built[E.id] = G.build(E, 0, 1));

test('48 assignments in 6 parts, every part with its paper and editor', () => {
  assert(EV.list.length >= 45, EV.list.length);
  assert.equal(EV.parts.length, 6);
  EV.parts.forEach((p, i) => { assert(p.paper && p.editor, 'part ' + (i + 1)); assert(EV.list.filter(E => E.part === i + 1).length >= 6, 'part ' + (i + 1)); });
  assert.equal(new Set(EV.list.map(E => E.id)).size, EV.list.length);
  assert.equal(EV.list.filter(E => E.final).length, 1);
  assert(EV.list[EV.list.length - 1].final);
});

test('every name an assignment uses is in its cast, and every thing can be drawn', () => {
  EV.list.forEach(E => {
    const S = S0(E), ids = new Set(S.cast.map(A => A.id)), mo = new Set(S.moments.map(m => m.id));
    const has = (i, w) => assert(ids.has(i), E.id + ': ' + w + ' ' + i);
    assert(S.want && mo.has(S.want.m), E.id + ': want moment');
    (S.want.in || []).forEach(i => has(i, 'want'));
    (S.want.face || []).forEach(i => has(i, 'face'));
    (S.want.not || []).forEach(i => has(i, 'not'));
    assert(S.scoop && mo.has(S.scoop.m), E.id + ': scoop moment');
    S.scoop.in.forEach(i => has(i, 'scoop'));
    assert(S.clue && ids.has(S.clue.who) && mo.has(S.clue.m) && S.clue.note, E.id + ': clue');
    S.moments.forEach(m => (m.who || []).forEach(i => has(i, 'moment ' + m.id)));
    S.cast.forEach(A => { assert(ART.KIND[A.k] || G.PEOPLE[A.k], E.id + ': no drawing for ' + A.k); assert(G.DIMS[A.k] || G.PEOPLE[A.k], E.id + ': no size for ' + A.k); });
    (S.set || []).forEach(s => assert(ART.SET[s[0]], E.id + ': no drawing for set ' + s[0]));
  });
});

test('each event: a brief, the editor’s three verdicts, a scoop line, headlines that fit', () => {
  EV.list.forEach(E => {
    assert(E.title && E.place && E.brief && words(E.brief) <= 60, E.id + ': brief');
    ['front', 'inside', 'spike', 'scoop'].forEach(k => assert(E.say && E.say[k] && words(E.say[k]) <= 60, E.id + ': say ' + k));
    assert(E.heads.length >= 3 && E.heads[E.heads.length - 1][0] === '', E.id + ': a headline that always fits');
    assert(E.heads.some(h => /\bscoop\b/.test(h[0])), E.id + ': a headline for the scoop');
    E.heads.forEach(h => assert(h[1] && h[2] && h[1].length <= 48, E.id + ': ' + h[1]));
  });
});

const front = j => j.verdict === 'front' && j.marks.met;
const tries = [];
test('the robot gets each wanted moment on the front page, in reach from the start (seed 0)', () => {
  EV.list.forEach(E => {
    const S = S0(E); S.allFl = [];
    const b = G.robot(S); assert(b && front(b.j), E.id + ': ' + (b ? b.j.total + ' ' + b.j.verdict : 'nothing'));
    const r = G.reach(S, b.shot); assert(r.need < r.have, E.id + ': needs ' + r.need.toFixed(1) + 's, has ' + r.have.toFixed(1));
    tries.push([E, b.shot]);
  });
});

test('… and with other crowds and timings (seeds 1 and 2)', () => {
  tries.forEach(([E, shot]) => [1, 2].forEach(seed => {
    const S = G.build(E, seed, 1); S.allFl = [];
    // the same lens, speed and film, aimed again at this run’s moment; the full robot if that is not enough
    const sS = shot.hc ? G.lift(S) : S, m = S.mo[S.want.m], a = G.aim(sS, S.want, m.t, shot.L, 0);
    let j = null;
    if (a) { const sh = Object.assign({}, shot, { t: m.t, x: a.x, y: a.y, z: a.z, f: a.f, vx: shot.vx ? a.vx : 0 }); sS.fl = shot.fl ? [{ t: m.t, x: a.x }] : []; j = G.judge(sS, sh); sS.fl = []; }
    if (!j || !front(j)) j = G.robot(S).j;
    assert(front(j), E.id + ' seed ' + seed + ': ' + j.total + ' ' + j.verdict);
  }));
});

test('the picture nobody asked for can be caught, and the woman in the back can be found (a quicker robot first)', () => {
  EV.list.forEach(E => {
    const S = S0(E);
    const sc = G.robot(S, { scoop: true, quick: 1 }) || {}; if (!sc.j || !sc.j.story) Object.assign(sc, G.robot(S, { scoop: true })); assert(sc && sc.j.story, E.id + ': scoop');
    const cl = G.robot(S, { clue: true, quick: 1 }) || {}; if (!cl.j || !cl.j.clue) Object.assign(cl, G.robot(S, { clue: true })); assert(cl && cl.j.clue, E.id + ': clue');
  });
});

test('gear grows part by part and is never taken away', () => {
  let prev = [];
  EV.parts.forEach((p, i) => {
    const g = S0(EV.list.find(E => E.part === i + 1)).gear;
    prev.forEach(k => assert(g.includes(k), 'part ' + (i + 1) + ' lost ' + k));
    prev = g;
  });
  assert(prev.length >= 7);
});

test('letters: every one is short, comes from someone, and is sent by something', () => {
  Object.keys(ST.letters).forEach(k => {
    const l = ST.letters[k]; assert(l.from && Array.isArray(l.text) && l.text.length, k);
    l.text.forEach(p => assert(words(p) <= 60, k + ': ' + words(p) + ' words'));
  });
  // a whole career where every picture is perfect: every letter mail() can send arrives
  const st = G.clean({}), got = new Set();
  EV.list.forEach(E => {
    st.clues[E.id] = 1; st.done[E.id] = { v: 'front', tk: 'scoop clue' };
    ST.mail(st, EV, E.id, { verdict: 'front', story: true, clue: true }).forEach(k => { assert(ST.letters[k], 'unknown letter ' + k); got.add(k); st.letters[k] = 1; });
  });
  ST.sends().forEach(k => { if (k !== 'hearing_unclear') assert(got.has(k), 'never sent: ' + k); });
  // the same career without the frame at the alarm box
  const st2 = G.clean({}); let unclear = false;
  EV.list.forEach(E => { ST.mail(st2, EV, E.id, { verdict: 'front', story: false, clue: false }).forEach(k => { st2.letters[k] = 1; if (k === 'hearing_unclear') unclear = true; }); });
  assert(unclear);
  assert(!st2.letters.bakery_frame && !st2.letters.hearing_cleared);
});

test('four endings, each reached by its own way of playing', () => {
  const end = (clues, choice) => { const st = G.clean({ clues, choice }); return ST.ending(st, EV).id; };
  const all = {}; EV.list.forEach(E => { all[E.id] = 1; });
  assert.equal(end(all, 'expose'), 'expose');
  assert.equal(end(all, 'print'), 'keep');
  assert.equal(end({ bakery: 1 }, 'print'), 'cleared');
  assert.equal(end({ ribbon: 1, pumpkin: 1 }, 'print'), 'never');
  ['expose', 'keep', 'cleared', 'never'].forEach(k => { assert(ST.letters['end_' + k]); ST.endings[k].text.forEach(p => assert(words(p) <= 60, k)); });
});

test('the journal and the notes follow what was found', () => {
  const st = G.clean({ clues: { bakery: 1, ribbon: 1 }, done: { ribbon: { v: 'front', tk: 'clue' }, bakery: { v: 'inside', roll: [] } } });
  const j = ST.journal(st, EV, id => S0(EV.list.find(E => E.id === id)).clue.note);
  assert.equal(j.length, 3); assert(/mustard/.test(j[1][1] + j[2][1]));
  assert.equal(ST.journal(G.clean({}), EV).length, 1);
  assert(ST.notes(st, EV).length >= 2);
  EV.list.forEach(E => { const p = EV.parts[E.part - 1]; assert(ST.dateline(E, p)); assert.equal(ST.others(E, p).length, 2); });
  [1, 2, 3, 4, 5, 6].forEach(p => ['front', 'inside', 'spike'].forEach(v => assert(ST.verdict(p, v))));
});

test('the same seed makes the same scene; another seed moves the crowd', () => {
  const E = EV.list[2], a = G.build(E, 5, 1), b = G.build(E, 5, 1), c = G.build(E, 6, 1);
  assert.deepEqual(JSON.stringify(a.cast), JSON.stringify(b.cast));
  assert.notEqual(JSON.stringify(a.cast), JSON.stringify(c.cast));
});

test('a blurred, mistimed, empty frame is spiked', () => {
  const S = G.build(EV.list[0], 0, 1); S.allFl = [];
  const j = G.judge(S, { t: 0.5, x: S.start.x + 900, y: -300, z: 1, f: 0.9, s: 0, L: 'kit', iso: 0, fl: 0, vx: 0, vy: 0 });
  assert.equal(j.verdict, 'spike');
});

test('broken kept data does not crash, and two devices agree', () => {
  [null, 3, 'x', [], { at: 'no', done: { ribbon: 5, '../x': {} }, clues: { bakery: 'y', 'bad key!': 1 }, letters: [] }, { done: { ribbon: { roll: [null, { t: 'a' }, { x: 1e9 }], v: 'gold' } } }]
    .forEach(raw => { const o = G.clean(raw); assert(o && typeof o.done === 'object'); JSON.stringify(o); });
  const a = G.clean({ at: 4, done: { ribbon: { st: 2, v: 'front', sc: 80, roll: [{ t: 1 }] } }, clues: { ribbon: 5 }, letters: { p1_start: 3 }, u: 10 });
  const b = G.clean({ at: 9, done: { ribbon: { st: 3, v: 'front', sc: 90, roll: [{ t: 2 }] }, pumpkin: { st: 1, v: 'inside', roll: [] } }, clues: { pumpkin: 7 }, choice: 'print', u: 20 });
  const ab = G.merge(a, b), ba = G.merge(b, a);
  assert.deepEqual(ab, ba);
  assert.equal(ab.at, 9); assert.equal(ab.done.ribbon.st, 3); assert(ab.clues.ribbon && ab.clues.pumpkin); assert.equal(ab.choice, 'print');
  assert(JSON.stringify(ab).length < 190000);
});

test('a full career of kept rolls fits in the space it is given', () => {
  const st = G.clean({});
  EV.list.forEach(E => { st.done[E.id] = { st: 3, v: 'front', sc: 99, pick: 0, seed: 1, diff: 1, roll: Array.from({ length: 36 }, (_, i) => ({ t: i, x: 1000.123, y: -20.5, z: 2.4, f: 0.3, s: 3, L: 'long', iso: 2, fl: 1, vx: 12.5, vy: 0 })), fl: [], tk: 'scoop clue dot' }; });
  const kept = JSON.stringify(G.clean(JSON.parse(JSON.stringify(st))));
  assert(kept.length < 190000, kept.length);
});

console.log(n + ' right');
