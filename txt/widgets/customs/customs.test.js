/* Customs at Dawn without a page — run with: node txt/widgets/customs/customs.test.js
 * Thousands of ships from every day and difficulty, endless and daily: the judge, who knows nothing of how a
 * ship was made, finds exactly the faults that were put in, by the rules of that hour; clean ships are clean;
 * every fault can be shown as two facts on papers that are on the desk. Then the story: every page is spoken
 * by someone who exists, every condition can come true, every ending can be reached by some way of playing,
 * and what is kept survives broken data and two devices. */
'use strict';
const assert = require('assert');
const G = require('./customs.js'), W = require('./customs-world.js'), S = require('./customs-story.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const SPECIAL = ['money', 'poor', 'standing', 'low', 'owed'];
const soft = (f, c) => f.soft && ((f.kind === 'crewshort' && c.dis) || (f.kind === 'landed' && c.lnd));
function ids(c, R, view) {
  const out = new Set();
  G.papers(c, R, view).concat(G.books(R)).forEach(d => {
    (d.rows || []).concat(d.rows2 || []).forEach(r => out.add(r.id));
    if (d.table) { d.table.rows.forEach(rr => rr.forEach(r => out.add(r.id))); (d.table.foot || []).forEach(r => out.add(r.id)); (d.table.sub || []).forEach(rr => rr.forEach(r => out.add(r.id))); }
    if (d.stamp) out.add(d.stamp.id); if (d.sig) out.add(d.sig.id);
    (d.groups || []).forEach(g => { out.add(g.head.id); g.rows.forEach(r => out.add(r.id)); });
  });
  return out;
}
// one ship, checked against what was put in it
function check(c, R, where, seen) {
  const t = G.truth(c, R);
  const got = [...new Set(t.faults.filter(f => !soft(f, c)).map(f => f.kind))].sort();
  const put = c.kinds.filter(k => !((k === 'crewshort' && c.dis) || (k === 'landed' && c.lnd)));
  const want = [...new Set(put.concat(put.includes('holdextra') ? ['draft'] : []))].sort();
  assert.deepStrictEqual(got, want, where + ': put in ' + want + ', the judge found ' + got);
  if (!want.length) assert.strictEqual(t.rem, 'clear', where + ': a clean ship is cleared');
  else assert.notStrictEqual(t.rem, 'clear', where + ': a ship with faults is not cleared');
  // every fault: two facts on the desk at that hour (the hold once inspected, asked papers once asked)
  const on = ids(c, R, { dis: 1, lnd: 1, hol: 1 }), plain = ids(c, R, {});
  t.faults.forEach(f => {
    assert(f.pairs.length && f.pairs.some(p => on.has(p[0]) && on.has(p[1])), where + ': ' + f.kind + ' can be shown');
    if (!['holdextra'].includes(f.kind) && !f.soft) assert(f.pairs.some(p => plain.has(p[0]) && plain.has(p[1])), where + ': ' + f.kind + ' is seen without the hold');
    assert(G.REM.includes(f.rem) && typeof f.say === 'string' && f.say.length > 10, where + ': ' + f.kind + ' has a remedy and a notice');
  });
  c.kinds.forEach(k => { seen[k] = (seen[k] || 0) + 1; });
  return t;
}

test('dates: the formats of six countries, no shift on a Sunday', () => {
  const d = G.dn(1931, 10, 15);
  assert.strictEqual(G.fmtDate(d, 'od'), '15 Oct 1931');
  assert.strictEqual(G.fmtDate(d, 'be'), '15·X·1931');
  assert.strictEqual(G.fmtDate(d, 'ca'), 'Oct 15, 1931');
  assert.strictEqual(G.fmtDate(d, 'tu'), '1931-10-15');
  assert.strictEqual(G.fmtDate(d, 'as'), '15/10/31');
  assert.strictEqual(G.weekday(d), 'Thursday');
  for (let day = 1; day <= 36; day++) assert.notStrictEqual(G.weekday(G.storyDate(day)), 'Sunday');
  assert.strictEqual(G.fmtDate(G.storyDate(36), 'od'), '25 Nov 1931');
});

const seen = {};
let ships = 0, clean = 0, double = 0;
test('every story day, three difficulties: the judge finds what was put in, and nothing else', () => {
  for (let day = 1; day <= 36; day++) for (let diff = 0; diff < 3; diff++) for (let rep = 0; rep < 6; rep++) {
    const sh = G.shiftOf(day, diff);
    sh.ships.forEach(s => { if (rep) { s.seed += ':' + rep; s.set = null; } });
    for (let i = 0; i < sh.ships.length; i++) {
      const { c, R } = G.caseOf(sh, i, diff);
      const t = check(c, R, 'day ' + day + ' ship ' + i + ' diff ' + diff + ' rep ' + rep, seen);
      ships++; if (!c.kinds.length) clean++; if (c.kinds.length > 1) double++;
      c.kinds.forEach(k => assert(G.KIND_DAY[k] <= day, k + ' is not known on day ' + day));
      void t;
    }
  }
  assert(ships > 4500, ships + ' ships');
});
test('endless and daily ships, with bulletins every few ships', () => {
  for (let k = 0; k < 4; k++) {
    const sh = G.endlessShift('t' + k, 9 + k * 5, 100);
    for (let i = 0; i < sh.ships.length; i++) { const { c, R } = G.caseOf(sh, i, k % 3, true); check(c, R, 'endless ' + k + ':' + i, seen); ships++; if (!c.kinds.length) clean++; }
  }
  for (let d = 1; d <= 30; d++) { const sh = G.dailyShift('2027-01-' + String(d).padStart(2, '0')); for (let i = 0; i < sh.ships.length; i++) { const { c, R } = G.caseOf(sh, i, 1, true); check(c, R, 'daily ' + d + ':' + i, seen); ships++; } }
  console.log('     ' + ships + ' ships, ' + clean + ' clean, ' + double + ' with two faults or more');
});
test('all ' + G.KINDS.length + ' kinds of fault occur', () => {
  assert(G.KINDS.length >= 30);
  const never = G.KINDS.filter(k => !seen[k]);
  assert.deepStrictEqual(never, []);
  assert(G.KINDS.every(k => seen[k] >= 5), 'each kind is common enough: ' + G.KINDS.map(k => k + ' ' + seen[k]).join(', '));
});
test('the same seed makes the same ship; the daily is the same for everyone', () => {
  const a = G.dailyShift('2027-03-04'), b = G.dailyShift('2027-03-04'), c = G.dailyShift('2027-03-05');
  assert.deepStrictEqual(a, b);
  const ship = (sh, i) => JSON.stringify(G.caseOf(sh, i, 1, true).c);
  assert.strictEqual(ship(a, 3), ship(b, 3));
  assert.notStrictEqual(ship(a, 3), ship(c, 3));
  assert.strictEqual(JSON.stringify(G.caseOf(G.shiftOf(12, 1), 2, 1).c), JSON.stringify(G.caseOf(G.shiftOf(12, 1), 2, 1).c));
});
test('difficulty is real: Relaxed has no clock, Hard comes faster', () => {
  assert.strictEqual(G.DIFF[0].clock, 0);
  assert(G.DIFF[2].clock < G.DIFF[1].clock && G.DIFF[2].fraud > G.DIFF[0].fraud);
});
test('bulletins: the later one of a topic counts; a lower office cannot overrule the Ministry; a revoked one is gone', () => {
  const date = G.storyDate(10);
  const R = G.inForce(10, date, [
    { id: 'a', topic: 'x', from: 'ministry', eff: { ban: { good: 'rye' } } },
    { id: 'b', topic: 'x', from: 'board', eff: { ban: { good: 'oats' } } },
    { id: 'c', topic: 'y', from: 'board', eff: { sanDays: 7 } },
    { id: 'd', topic: 'y', from: 'ministry', eff: { revoke: 1 } }]);
  assert.deepStrictEqual(R.ban.map(b => b.good), ['rye']);
  assert.strictEqual(R.sanDays, 10);
  assert.deepStrictEqual(R.bull.map(b => b.id), ['a']);
});
test('a bulletin between two ships counts from the next ship on', () => {
  let found = 0;
  for (let day = 1; day <= 36; day++) {
    const sh = G.shiftOf(day, 1);
    sh.bulletins.filter(b => b.day === day).forEach(b => {
      if (b.after < 0 || b.after >= sh.ships.length - 1) return;
      const before = G.rulesAt(sh, b.after, 0), after = G.rulesAt(sh, b.after + 1, 0);
      assert(!before.allBull.some(x => x.id === b.id) && after.allBull.some(x => x.id === b.id), 'day ' + day + ' ' + b.id);
      found++;
    });
  }
  assert(found >= 12, found + ' bulletins mid-shift');
});

// ---- the story
const pages = [];
S.days.forEach((d, i) => ['morning', 'evening'].forEach(k => (d[k] || []).forEach(function rec(p) { pages.push([i + 1, k, p]); (p.choose || []).forEach(o => (o.then || []).forEach(rec)); })));
Object.keys(S.endings).forEach(id => S.endings[id].pages.forEach(p => pages.push(['end', id, p])));
(S.after || []).forEach(p => pages.push(['end', 'after', p]));
test('36 days in 6 parts, ' + S.endingOrder.length + ' endings', () => {
  assert.strictEqual(S.days.length, 36);
  assert.strictEqual(S.parts.length, 6);
  assert(S.endingOrder.length >= 5);
  S.endingOrder.forEach(id => assert(S.endings[id] && S.endings[id].title && S.endings[id].pages.length, id));
  S.days.forEach((d, i) => { assert(d.t && d.ships >= 3 && d.ships <= 12, 'day ' + (i + 1)); });
});
test('every page is spoken by someone in the cast, and short', () => {
  let words = 0;
  pages.forEach(([d, k, p]) => {
    assert(S.cast[p.w], d + ' ' + k + ': who is ' + p.w);
    const w = p.t.split(/\s+/).length; words += w;
    assert(w <= 60, d + ' ' + k + ': ' + w + ' words: ' + p.t.slice(0, 40));
    assert(!/[\u{1F300}-\u{1FAFF}]/u.test(p.t), 'no emojis');
    if (p.choose) p.choose.forEach(o => assert(o.l && o.l.length <= 48, 'a choice has a short label'));
  });
  S.days.forEach(d => (d.set || []).forEach(s => ['hello', 'plea'].forEach(k => { if (s[k]) words += s[k].split(/\s+/).length; })));
  console.log('     ' + pages.length + ' pages, ' + words + ' words of story');
});
test('every condition can come true: each flag it asks for is set somewhere', () => {
  const set = new Set(), used = [];
  const fx = o => o && Object.keys(o).forEach(k => set.add(k.replace(/^\+/, '')));
  const wh = (o, where) => o && Object.keys(o).forEach(k => used.push([k.replace(/^!/, ''), where]));
  S.days.forEach((d, i) => {
    (d.fx || []).forEach(x => { fx(x.fx); wh(x.when, 'day ' + (i + 1)); });
    (d.set || []).forEach(s => { if (s.offer) { fx(s.offer.fx); fx(s.offer.no); } Object.values(s.onStamp || {}).forEach(fx); fx(s.onInspect); });
  });
  pages.forEach(([d, k, p]) => { wh(p.when, d + ' ' + k); (p.choose || []).forEach(o => { fx(o.fx); wh(o.when, d + ' ' + k); }); });
  Object.keys(S.endings).forEach(id => wh(S.endings[id].when, id));
  used.forEach(([k, where]) => assert(SPECIAL.includes(k) || set.has(k), where + ': ' + k + ' is never set'));
});
test('set encounters: the ship, its people and its faults are as written', () => {
  const cast = new Set(Object.keys(S.cast)), goods = new Set(W.goods.map(g => g.id)), ports = new Set(W.ports.map(p => p.id)), ids2 = new Set();
  S.days.forEach((d, i) => (d.set || []).forEach(s => {
    assert(!ids2.has(s.id), 'one id once: ' + s.id); ids2.add(s.id);
    assert(cast.has(s.who), s.id + ': ' + s.who);
    assert(s.at < d.ships, s.id + ' comes in the day');
    const f = s.force || {};
    (f.goods || []).forEach(g => assert(goods.has(g), s.id + ': ' + g));
    if (f.origin) assert(ports.has(f.origin), s.id + ': ' + f.origin);
    Object.keys(s.onStamp || {}).forEach(r => assert(G.REM.includes(r), s.id + ': ' + r));
    for (let diff = 0; diff < 3; diff++) {
      const sh = G.shiftOf(i + 1, diff), { c, R } = G.caseOf(sh, s.at, diff);
      if (f.ship) assert.strictEqual(c.ship, f.ship, s.id);
      if (f.kinds) { const t = G.truth(c, R); assert.deepStrictEqual([...new Set(t.faults.filter(x => !soft(x, c)).map(x => x.kind))].filter(k => k !== 'draft' || !f.kinds.includes('holdextra')).sort(), f.kinds.slice().sort(), s.id + ' diff ' + diff); }
    }
  }));
  assert(ids2.size >= 30, ids2.size + ' set encounters');
});
test('bulletins of the story: known goods, ports, offices and remedies; one id once', () => {
  const goods = new Set(W.goods.map(g => g.id).concat('*')), ports = new Set(W.ports.map(p => p.id)), offices = new Set(W.offices.map(o => o.id)), seenId = new Set();
  S.days.forEach((d, i) => (d.bulletins || []).forEach(b => {
    assert(!seenId.has(b.id), b.id); seenId.add(b.id);
    assert(b.text && b.topic && ['ministry', 'board', 'office'].includes(b.from), b.id);
    const e = b.eff || {};
    if (e.ban) { assert(goods.has(e.ban.good), b.id); (e.ban.except || []).forEach(g => assert(goods.has(g), b.id)); }
    if (e.quar) assert(ports.has(e.quar.port), b.id);
    if (e.close) assert(offices.has(e.close), b.id);
    if (e.visaShut) assert(offices.has(e.visaShut), b.id);
    if (e.remedy) assert(G.REM.includes(e.remedy.to) && (e.remedy.from === '*' || G.REM.includes(e.remedy.from)), b.id);
    if (e.need) assert(G.DOCNAME[e.need.doc], b.id);
  }));
  assert(seenId.size >= 15, seenId.size + ' bulletins');
});

// a whole story, played by a policy: choose(page, options) → index, offer(set) → take?, stamp(set) → remedy, acc: share of ships right
function play(pol) {
  const st = G.clean({});
  for (let day = 1; day <= 36; day++) {
    const d = S.days[day - 1];
    (d.fx || []).forEach(x => { if (G.holds(x.when, st)) G.applyFx(x.fx, st); });
    const read = list => (list || []).forEach(function rec(p) {
      if (!G.holds(p.when, st)) return;
      if (!p.choose) return;
      const opts = p.choose.filter(o => G.holds(o.when, st)); if (!opts.length) return;
      const o = opts[pol.choose(p, opts, day) % opts.length];
      G.applyFx(o.fx, st); (o.then || []).forEach(rec);
    });
    read(d.morning);
    (d.set || []).forEach(s => {
      if (s.offer) G.applyFx(pol.offer(s, day) ? s.offer.fx : s.offer.no, st);
      if (s.onInspect && pol.inspect(s, day)) G.applyFx(s.onInspect, st);
      const r = pol.stamp(s, day); if (s.onStamp && s.onStamp[r]) G.applyFx(s.onStamp[r], st);
    });
    const ok = Math.round(d.ships * pol.acc(day));
    G.closeDay(st, day, { ok, n: d.ships, held: 0, complaints: 0 });
    read(d.evening);
    const broke = G.brokeOff(st);
    if (broke) return { end: broke, st, day };
  }
  return { end: G.endingFor(st, true), st, day: 36 };
}
test('every ending can be reached, and every stamp of the last crate means something', () => {
  const got = {}, K = require('../../core/widget-kit.js');
  for (let k = 0; k < 1500; k++) {
    const r = K.rng('pol' + k), acc = [1, 0.95, 0.85, 0.7, 0.5, 0.3][k % 6], bias = r(), take = r(), insp = r();
    const res = play({
      choose: (p, opts) => (r() < bias ? 0 : r.int(opts.length)),
      offer: () => r() < take,
      inspect: () => r() < insp,
      stamp: s => (s.onStamp ? r.pick(Object.keys(s.onStamp).concat(G.REM)) : r.pick(G.REM)),
      acc: () => acc
    });
    got[res.end] = (got[res.end] || 0) + 1;
  }
  console.log('     ' + S.endingOrder.map(id => id + ' ' + (got[id] || 0)).join(', '));
  assert.deepStrictEqual(S.endingOrder.filter(id => !got[id]), []);
});
test('an inspector who plays straight and well reaches the end of the story', () => {
  const res = play({ choose: () => 0, offer: () => false, inspect: () => true, stamp: () => 'seize', acc: () => 0.9 });
  assert.strictEqual(res.day, 36);
  assert(res.st.money > 0 && res.st.owed === 0, 'money ' + res.st.money);
  assert(!['evicted', 'inland'].includes(res.end), res.end);
});
test('three days owing ends it early; so does standing lost', () => {
  assert.strictEqual(play({ choose: () => 0, offer: () => false, inspect: () => false, stamp: () => 'clear', acc: () => 0.2 }).end, 'evicted');
  const st = G.clean({ day: 9, standing: 8, done: { 8: { ok: 1, n: 5 } } }); assert.strictEqual(G.brokeOff(st), 'inland');
});

// ---- what is kept
test('broken kept data does not crash and comes out sound', () => {
  const junk = [null, undefined, 5, 'x', [], { day: 'abc' }, { day: 99, money: 'lots', flags: { a: 'x', 'b c': 1, ok: 2 }, log: [1, null, { s: 5 }, { s: 'Gull', r: 'zap', k: ['nope', 'wsum'] }], done: { x: 1, 3: 'y', 2: { ok: 'q' } }, endings: { nope: 1, venn: 1 }, d: { 'bad': 3, '2027-01-01': 50, '2027-01-02': 7 }, owed: -4, standing: 400 }];
  junk.forEach(j => {
    const o = G.clean(j);
    assert(o.day >= 1 && o.day <= 37 && Number.isFinite(o.money) && o.standing >= 0 && o.standing <= 100 && o.owed >= 0);
    assert(Array.isArray(o.log) && o.log.every(x => typeof x.s === 'string' && G.REM.includes(x.r)));
    assert.deepStrictEqual(G.clean(JSON.parse(JSON.stringify(o))), o, 'clean twice is clean once');
  });
  const o = G.clean(junk[6]);
  assert.deepStrictEqual(o.flags, { ok: 2 });
  assert.deepStrictEqual(Object.keys(o.endings), ['venn']);
  assert.deepStrictEqual(o.d, { '2027-01-02': 7 });
  assert.deepStrictEqual(o.log[0].k, ['wsum']);
});
test('two devices: the one further along keeps the story; endings, best and dailies are joined; the same either way', () => {
  const a = G.clean({ day: 5, money: 30, done: { 1: { ok: 4, n: 4 }, 2: {}, 3: {}, 4: {} }, endings: { venn: 1 }, best: 12, d: { '2027-01-01': 6 } });
  const b = G.clean({ day: 2, money: 10, done: { 1: { ok: 2, n: 4 } }, endings: { across: 1 }, best: 20, d: { '2027-01-01': 8, '2027-01-02': 3 } });
  const m1 = G.merge(a, b), m2 = G.merge(b, a);
  assert.deepStrictEqual(m1, m2);
  assert.strictEqual(m1.day, 5); assert.strictEqual(m1.money, 30); assert.strictEqual(m1.best, 20);
  assert.deepStrictEqual(Object.keys(m1.endings).sort(), ['across', 'venn']);
  assert.deepStrictEqual(m1.d, { '2027-01-01': 8, '2027-01-02': 3 });
  assert(JSON.stringify(G.clean({ log: Array.from({ length: 900 }, (x, i) => ({ d: 9, s: 'Ship ' + i, r: 'fine', t: 'seize', k: ['wsum', 'tariff'], x: 'Stamped “Fine”; it should have been “Seize”. '.repeat(5) })) })).length < 100000, 'kept data stays small');
});
test('a day closed: wages, rent, standing, the next day', () => {
  const st = G.clean({});
  const rows = G.closeDay(st, 1, { ok: 3, n: 4, held: 1, complaints: 1 });
  assert.strictEqual(st.day, 2);
  assert.strictEqual(st.money, 20 + 3 * G.PAY.ok + G.PAY.wrong + G.PAY.held - 13);
  assert(rows.length >= 4 && st.done[1].st === 2);
  const s2 = G.clean({}); G.closeDay(s2, 1, { ok: 3, n: 4, held: 0, soft: true }); assert.strictEqual(s2.money, 20 + 3 * G.PAY.ok + G.PAY.soft - 13, 'Relaxed docks less');
});
console.log(n + ' right');
