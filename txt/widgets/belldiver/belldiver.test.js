/* Bell Diver without a page: node txt/widgets/belldiver/belldiver.test.js
 * Every dive can be won through the real rules by a careful diver (a bot that knows the map, swims slow, hides and throws);
 * a careless one (fast, loud) does not win the later ones; salvage wrecks are sound; old and broken kept data is taken. */
'use strict';
const assert = require('assert');
const G = require('./belldiver.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

// ---- a careful diver: the shortest way, slow; into a locker when it comes near; a bottle thrown away from the way
function careful(D, o) {
  o = o || {};
  const M = D.M, s = D.s, w = M.w, dt = 0.05, find = D.items.find(i => i.k === 'find');
  let hide = null, waited = 0;
  const pathTo = (gx, gy, ok) => {        // next waypoint toward a goal, over what the diver can pass
    D.flood(D.idx(gx, gy), 999, ok || (c => c !== 1));
    const here = D.idx(s.x, s.y); if (D.dist[here] <= 0) return [gx, gy];
    let best = here; const x = here % w;
    for (const j of [here - 1, here + 1, here - w, here + w]) { if (j < 0 || j >= w * M.h || (j === here - 1 && x === 0) || (j === here + 1 && x === w - 1)) continue; if (D.dist[j] >= 0 && D.dist[j] < D.dist[best] && (o.lockers || M.cell[j] !== 2 || D.dist[j] === 0)) best = j; }
    // into the middle of a cell before turning
    const cx = here % w + 0.5, cy = ((here / w) | 0) + 0.5, bx = best % w + 0.5, by = ((best / w) | 0) + 0.5;
    if (bx !== cx && Math.abs(s.y - cy) > 0.12) return [cx, cy];
    if (by !== cy && Math.abs(s.x - cx) > 0.12) return [cx, cy];
    return [best % w + 0.5, ((best / w) | 0) + 0.5];
  };
  const pd = Q => { D.flood(D.idx(s.x, s.y), 30, c => c !== 1); const d = D.dist[D.idx(Q.x, Q.y)]; return d < 0 ? 99 : d; };
  for (let t = 0; t < (o.max || 400) && !s.won && !s.dead; t += dt) {
    const awake = D.preds.filter(Q => Q.mode !== 'sleep'), near = awake.map(pd), close = Math.min.apply(null, near.concat([99]));
    // the way back the map wants (the long way round), if a dive has one
    while (s.has && o.back && o.back.length && Math.hypot(o.back[0][0] - s.x, o.back[0][1] - s.y) < 0.6) o.back.shift();
    const goal = s.has ? (o.back && o.back.length ? { x: o.back[0][0], y: o.back[0][1] } : M.bell) : find;
    let tx = null, ty = null, f = 0.5;
    const locker = r => { D.flood(D.idx(s.x, s.y), r, c => c !== 1); let li = -1, ld = 99; for (let i = 0; i < w * M.h; i++) if (M.cell[i] === 2 && D.dist[i] >= 0 && D.dist[i] < ld) { ld = D.dist[i]; li = i; } return li < 0 ? null : [li % w + 0.5, ((li / w) | 0) + 0.5]; };
    // with a bottle: hide first, then throw it far from the way
    if (s.bottles && close < 8 && !hide) { const l = locker(4); if (l) { hide = l; waited = 0; } }
    if (s.bottles && s.hidden && close < 10) {
      let best = null, bd = -1;
      for (let k = 0; k < 288; k++) { const a = (k % 48) / 48 * 6.283, rr = 3 + ((k / 48) | 0), x = s.x + Math.cos(a) * rr, y = s.y + Math.sin(a) * rr; if (D.at(x, y) !== 0 || !D.clear(s.x, s.y, x, y)) continue; const g = Math.hypot(x - goal.x, y - goal.y); if (g > bd) { bd = g; best = [x, y]; } }
      if (best && D.throwTo(best[0], best[1])) waited = -1.5;
    }
    if (hide) {
      if (close > 5.5 && (waited += dt) > 1.2) hide = null; else { tx = hide[0]; ty = hide[1]; }
    } else if (close < 4.5) {
      const l = locker(4);
      if (l) { hide = l; waited = 0; tx = hide[0]; ty = hide[1]; }
      else {
        // no locker near: back away from it, the way that keeps it farthest
        const Q = awake[near.indexOf(close)]; D.flood(D.idx(Q.x, Q.y), 40, c => c === 0);
        const here = D.idx(s.x, s.y), x = here % w; let best = here, bv = D.dist[here];
        for (const j of [here - 1, here + 1, here - w, here + w]) { if (j < 0 || j >= w * M.h || (j === here - 1 && x === 0) || (j === here + 1 && x === w - 1) || M.cell[j] === 1) continue; const v = D.dist[j] < 0 ? 99 : D.dist[j]; if (v > bv) { bv = v; best = j; } }
        tx = best % w + 0.5; ty = ((best / w) | 0) + 0.5;
      }
    }
    let mx = 0, my = 0;
    if (tx == null) { const p = pathTo(goal.x, goal.y); tx = p[0]; ty = p[1]; }
    if (hide && Math.hypot(tx - s.x, ty - s.y) < 0.15) { mx = 0; my = 0; }
    else if (tx != null) { const p = hide ? pathTo(tx, ty, c => c !== 1) : [tx, ty], dx = p[0] - s.x, dy = p[1] - s.y, d = Math.hypot(dx, dy) || 1; mx = dx / d * f; my = dy / d * f; }
    D.step(dt, { mx, my });
  }
  return { won: s.won, t: s.t, dead: s.dead, heard: s.heard, stars: D.stars() };
}
// ---- a careless one: straight for it, fast, a big ping now and then
function careless(D) {
  const M = D.M, s = D.s, w = M.w, dt = 0.05, find = D.items.find(i => i.k === 'find');
  for (let t = 0; t < 300 && !s.won && !s.dead; t += dt) {
    const goal = s.has ? M.bell : find;
    D.flood(D.idx(goal.x, goal.y), 999, c => c !== 1);
    const here = D.idx(s.x, s.y); let best = here; const x = here % w;
    for (const j of [here - 1, here + 1, here - w, here + w]) { if (j < 0 || j >= w * M.h || (j === here - 1 && x === 0) || (j === here + 1 && x === w - 1)) continue; if (D.dist[j] >= 0 && D.dist[j] < D.dist[best]) best = j; }
    const dx = best % w + 0.5 - s.x, dy = ((best / w) | 0) + 0.5 - s.y, d = Math.hypot(dx, dy) || 1;
    if (Math.round(t / dt) % 60 === 0) D.ping(1);
    D.step(dt, best === here ? { mx: (goal.x - s.x), my: (goal.y - s.y) } : { mx: dx / d, my: dy / d });
  }
  return { won: s.won, dead: s.dead };
}

test('twelve dives, each with a bell, one find, and every find, glint and bottle in reach', () => {
  assert.equal(G.LEVELS.length, 12);
  G.LEVELS.forEach((L, i) => {
    const M = G.parse(L), D = G.Dive(M, {});
    assert(M.bell, 'L' + (i + 1) + ' bell'); assert.equal(M.items.filter(t => t.k === 'find').length, 1, 'L' + (i + 1) + ' one find');
    D.flood(D.idx(M.bell.x, M.bell.y), 999, c => c !== 1);
    M.items.forEach(t => assert(D.dist[D.idx(t.x, t.y)] >= 0, 'L' + (i + 1) + ' ' + t.k + ' reached'));
    assert(L.find[1].split(' ').length + L.find[2].split(' ').length <= 16, 'L' + (i + 1) + ' the find says little');
    assert(L.radio.split(' ').length <= 10, 'L' + (i + 1) + ' the radio line is short');
  });
});

test('new things come early: the click by 2, the wave by 3, it wakes by 5, lockers by 6, bottles by 7, the knocking that moves by 8', () => {
  const has = (n, c) => G.LEVELS[n - 1].map.some(r => r.includes(c));
  assert(!G.LEVELS.slice(0, 4).some(L => L.map.some(r => /[PZ]/.test(r))), 'nothing hunts in 1-4');
  assert(has(5, 'Z') && has(6, 'L') && has(7, 'b') && G.LEVELS[7].mimic && !G.LEVELS[6].mimic);
});

const times = [];
const BACK = { 7: [[17.5, 8.5], [10.5, 9.5], [1.5, 9.5]] };   // the long way round, where the short one is guarded
test('a careful diver wins every dive (Normal and Hard), within three tries', () => {
  G.LEVELS.forEach((L, i) => {
    [1, 2].forEach(diff => {
      let r = null, k = 0;
      for (; k < 3; k++) { r = careful(G.Dive(G.parse(L), { diff, seed: (i + 1) + ':' + k }), { back: (BACK[i + 1] || []).map(p => p.slice()) }); if (r.won) break; }
      assert(r.won, 'L' + (i + 1) + ' diff ' + diff + ' not won: ' + r.dead + ' at ' + r.t.toFixed(1) + ' s');
      if (diff === 1) times.push('L' + (i + 1) + ' ' + r.t.toFixed(0) + 's' + (k ? '(' + (k + 1) + ' tries)' : ''));
    });
  });
  console.log('     ' + times.join(' · '));
});

test('a careless diver (fast, loud) is caught in the later dives', () => {
  let lost = 0; const late = G.LEVELS.slice(5);
  late.forEach((L, i) => { const r = careless(G.Dive(G.parse(L), { diff: 1, seed: 'x' + i })); if (!r.won) lost++; });
  assert(lost >= late.length - 1, 'caught in ' + lost + ' of ' + late.length);
  [0, 1, 2].forEach(i => assert(careless(G.Dive(G.parse(G.LEVELS[i]), {})).won, 'but dive ' + (i + 1) + ' forgives it'));
});

test('a loud ping wakes the sleeper; a click does not; it goes to where the sound was', () => {
  const D = G.Dive(G.parse(G.LEVELS[4]), {}), Q = D.preds[0];
  D.s.x = 8.5; D.s.y = 5.5;
  D.ping(0); for (let t = 0; t < 1; t += 0.05) D.step(0.05, {});
  assert.equal(Q.mode, 'sleep', 'a click in the hall');
  D.ping(1); D.step(0.05, {});
  assert.equal(Q.mode, 'hunt'); const last = Q.path[Q.path.length - 1];
  assert(Math.hypot(last[0] - D.s.x, last[1] - D.s.y) < 1.5, 'it comes to where the ping was');
});

test('in a locker it passes you by; in the open it takes you; back at the bell in one go', () => {
  const D = G.Dive(G.parse(G.LEVELS[5]), {}), Q = D.preds[0];
  const lk = D.M.cell.findIndex(c => c === 2), w = D.M.w;
  D.s.x = lk % w + 0.5; D.s.y = ((lk / w) | 0) + 0.5; D.step(0.05, {}); assert(D.s.hidden, 'hidden');
  Q.x = D.s.x + 0.3; Q.y = D.s.y; Q.mode = 'hunt'; D.step(0.05, {}); assert(!D.s.dead, 'not taken in a locker');
  D.s.x += 1; D.s.hidden = false; Q.x = D.s.x; Q.y = D.s.y + 0.2; D.step(0.05, {}); D.step(0.05, {});
  assert.equal(D.s.dead, 'caught');
  const again = G.Dive(D.M, { seen: D.seen }); assert(Math.hypot(again.s.x - D.M.bell.x, again.s.y - D.M.bell.y) < 0.01 && again.seen === D.seen, 'the next try: at the bell, the chalk kept');
});

test('fast is heard, slow is not; a bottle draws it away', () => {
  const D = G.Dive(G.parse(G.LEVELS[5]), {});
  for (let t = 0; t < 1; t += 0.05) D.step(0.05, { mx: 0.5, my: 0 });
  assert(!D.out.some(e => e.e === 'noise' && e.kind === 'swim'), 'slow is quiet');
  for (let t = 0; t < 1; t += 0.05) D.step(0.05, { mx: 1, my: 0 });
  assert(D.out.some(e => e.e === 'noise' && e.kind === 'swim'), 'fast is heard');
  const E = G.Dive(G.parse(G.LEVELS[6]), {}), Q = E.preds[0];
  E.s.bottles = 1; E.s.x = 7.5; E.s.y = 6.5;
  assert(E.throwTo(1.5, 5.5)); for (let t = 0; t < 1; t += 0.05) E.step(0.05, {});
  assert.equal(Q.mode, 'hunt'); const end = Q.path[Q.path.length - 1] || [Q.x, Q.y];
  assert(Math.hypot(end[0] - 2, end[1] - 5.5) < 1.5, 'it goes to the bottle');
  for (let t = 0; t < 6; t += 0.05) E.step(0.05, {}); assert(!E.s.dead, 'and passes the locker by');
});

test('air: the ring closes, the bell fills it; stars ask for the glint and for never being heard', () => {
  const D = G.Dive(G.parse(G.LEVELS[1]), {});
  D.s.x = 2.5; D.s.y = 4.5; for (let t = 0; t < 3; t += 0.05) D.step(0.05, {}); assert(D.s.air < D.s.airMax - 2.5);
  D.s.x = D.M.bell.x; D.s.y = D.M.bell.y; for (let t = 0; t < 2; t += 0.05) D.step(0.05, {}); assert(D.s.air > D.s.airMax - 0.01);
  D.s.air = 0.01; D.s.x = 2.5; D.s.y = 4.5; D.step(0.05, {}); assert.equal(D.s.dead, 'air');
  const E = G.Dive(G.parse(G.LEVELS[0]), {}); E.s.has = true; E.step(0.05, {}); assert(E.s.won && E.stars() === 2, 'no glint: two stars');
});

test('salvage: sound wrecks, carry three, bank at the bell, air ends the run with what was banked', () => {
  for (let k = 0; k < 40; k++) {
    const M = G.salvageMap('t' + k), D = G.Dive(M, {});
    D.flood(D.idx(M.bell.x, M.bell.y), 999, c => c !== 1);
    M.items.forEach(t => assert(D.dist[D.idx(t.x, t.y)] >= 0, 'wreck ' + k + ' ' + t.k));
    assert(M.items.filter(t => t.k === 'loot').length >= 4, 'wreck ' + k + ' has loot');
    assert(M.preds.length >= 1);
  }
  const a = G.salvageMap('day2026-12-29'), b = G.salvageMap('day2026-12-29'); assert(Buffer.from(a.cell).equals(Buffer.from(b.cell)), 'the daily is the same for all');
  const D = G.Dive(G.salvageMap('x'), {}), loot = D.items.filter(i => i.k === 'loot');
  D.preds.forEach(Q => { Q.mode = 'sleep'; Q.x = 0.5; Q.y = 0.5; });
  loot.slice(0, 4).forEach(it => { D.s.x = it.x; D.s.y = it.y; D.step(0.05, {}); });
  assert.equal(D.s.carry.length, 3, 'three at most');
  const v = D.s.carry.reduce((x, y) => x + y, 0);
  D.s.x = D.M.bell.x; D.s.y = D.M.bell.y; D.step(0.05, {}); assert.equal(D.s.score, v);
  D.s.air = 0.01; D.step(0.05, {}); assert.equal(D.s.over, 'air'); assert.equal(D.s.score, v);
});

test('kept data: old saves, broken saves, two devices', () => {
  const fresh = G.clean({}); assert.deepEqual(fresh, { v: 2, st: {}, at: 1, best: 0, runs: 0, d: {} });
  [null, 7, 'x', [], { v: 1, run: { deck: 'sea' }, meta: { docs: { a: 1 }, dives: 4 } }].forEach(r => assert.deepEqual(G.clean(r), fresh));
  const c = G.clean({ v: 2, st: { 1: 3, 2: 9, 13: 3, x: 1, '05': 2, 4: -1 }, at: 'z', best: 1e9, d: { '2026-12-29': 40, bad: 3, '2026-12-28': 'q' } });
  assert.deepEqual(c.st, { 1: 3, 2: 3 }); assert.equal(c.at, 3); assert.equal(c.best, 1e6); assert.deepEqual(c.d, { '2026-12-29': 40 });
  const m = G.merge({ v: 2, st: { 1: 1, 2: 3 }, best: 50 }, { v: 2, st: { 1: 3 }, at: 5, best: 20, d: { '2026-12-29': 5 } });
  assert.deepEqual(m.st, { 1: 3, 2: 3 }); assert.equal(m.at, 5); assert.equal(m.best, 50);
  assert.deepEqual(G.merge(m, fresh), G.merge(fresh, m));
});

console.log(n + ' right');
