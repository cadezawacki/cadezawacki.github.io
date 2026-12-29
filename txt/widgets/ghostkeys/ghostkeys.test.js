// Ghost Keys, the rules in node: every level, Rush room and daily room is won by its stored way through the real rules at
// its par, par is the fewest beats, a careless player doesn't win the later levels, kept data that is old or broken does no
// harm.   node txt/widgets/ghostkeys/ghostkeys.test.js
const G = require('./ghostkeys.js'), L = require('./ghostkeys-levels.js');
let right = 0, wrong = 0;
function t(name, f) {
  try { const r = f(); if (r === false) throw new Error('false'); right++; console.log('ok   ' + name); }
  catch (e) { wrong++; console.log('FAIL ' + name + ' — ' + (e && e.message)); }
}
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); };
const byId = {}; L.levels.forEach(d => { byId[d.id] = d; });
const ids = new Set(L.levels.map(d => d.id));
const all = L.levels.concat(L.rush, L.daily);
const tag = (d, i) => d.id || 'room ' + i;

t('groups hold every level once, in order', () => {
  const g = [].concat(...L.groups.map(x => x.ids));
  eq(g, L.levels.map(d => d.id), 'order');
  if (ids.size !== L.levels.length) throw new Error('an id twice');
});
t('every level reads, has an @ and a $ in its rooms, fits a phone (13 × 9 cells, 3 rooms)', () => all.forEach((d, i) => {
  const lv = G.parse(d);
  if (lv.rooms.length < 2 || lv.rooms.length > 3) throw new Error(tag(d, i) + ': rooms');
  lv.rooms.forEach(R => { if (R.w > 13 || R.h > 9) throw new Error(tag(d, i) + ': too big'); });
  if (!lv.need.some(x => x)) throw new Error(tag(d, i) + ': no $');
}));
t('every coach line has 8 words at most', () => L.levels.forEach(d => [d.coach, d.coach2].forEach(c => { if (c && c.split(/\s+/).length > 8) throw new Error(d.id + ': ' + c); })));
t('the first five are quick (par 10 beats at most), none is longer than 40', () => L.levels.forEach((d, i) => { if ((i < 5 && d.par > 10) || d.par > 40) throw new Error(d.id + ' par ' + d.par); }));

// the stored way through, played by the real rules
function wins(d, i) {
  const lv = G.parse(d), c = G.check(lv, d.sol);
  if (!c.won) throw new Error(tag(d, i) + ' not won: ' + JSON.stringify(c.fail));
  eq(c.beats, d.par, tag(d, i) + ' beats');
}
t('every level is won by its stored tapes, at its par', () => L.levels.forEach(wins));
t('every Rush room and daily room too', () => L.rush.concat(L.daily).forEach(wins));
t('par is the fewest beats (no way through one beat quicker)', () => L.levels.forEach(d => { if (G.solve(G.parse(d), { beats: d.par - 1, max: 400000 })) throw new Error(d.id + ' can be done quicker'); }));

// the careless player: each room in turn by its own shortest way, the others as recorded so far
function careless(d) {
  const lv = G.parse(d), n = lv.rooms.length, fixed = {};
  for (let r0 = 0; r0 < n; r0++) {
    const r = (lv.first + r0) % n;
    if (!lv.need[r]) { fixed[r] = ''; continue; }
    const others = {}; for (let q = 0; q < n; q++) if (q !== r) others[q] = fixed[q] || '';
    const s = G.solve(lv, { beats: 40, max: 60000, fixed: others, goal: S => S.av[r].out >= 0 });
    if (!s) return false;
    fixed[r] = s.tapes[r];
  }
  return G.check(lv, lv.rooms.map((R, r) => fixed[r] || '')).won;
}
t('a careless player wins the first level, but none from level 6 on', () => {
  if (!careless(L.levels[0])) throw new Error('level 1 should be plain walking');
  const won = L.levels.slice(5).filter(careless).map(d => d.id);
  if (won.length) throw new Error('won carelessly: ' + won.join(' '));
});
t('a crash is a crash: walking into a guard ends it', () => {
  const lv = G.parse({ rooms: [{ map: ['#####', '#@.&#', '#####'] }, { map: ['#####', '#@.$#', '#####'] }] });
  const c = G.check(lv, ['RR', '']); if (!c.fail || c.fail.why !== 'caught') throw new Error('not caught');
});
t('a gate stays open while somebody stands in it', () => {
  const lv = G.parse({ rooms: [{ map: ['######', '#@a.$#', '######'] }, { map: ['######', '#@A.$#', '######'] }] });
  const c = G.check(lv, ['RRR', 'WRRR']); if (!c.won) throw new Error('not held');
});
t('a toggle flips when walked onto, and stays', () => {
  const lv = G.parse({ legend: { 1: { t: 'toggle', ch: 'a' } }, rooms: [{ map: ['#####', '#@1.#', '#####'] }, { map: ['######', '#@A.$#', '######'] }] });
  const s = G.run(lv, ['RR', ''], 2); if (!(s[1].tg & 1) || !(s[2].tg & 1)) throw new Error('not on');
  const s2 = G.run(lv, ['RRL', ''], 3); if (s2[3].tg & 1) throw new Error('not off again');
});
t('a key sent through a slot opens the lock in the other room', () => {
  const lv = G.parse({ rooms: [{ map: ['######', '#@ks.#', '######'] }, { map: ['#######', '#@s.L$#', '#######'] }] });
  const c = G.check(lv, ['RR', 'RWRRR']); if (!c.won) throw new Error(JSON.stringify(c.S.av));
});
t('consoles latch only when both are stood on in the same beat', () => {
  const d = { legend: { 1: { t: 'gate', ch: 'z' } }, rooms: [{ map: ['######', '#@=1$#', '######'] }, { map: ['######', '#@=1$#', '######'] }] };
  if (!G.check(G.parse(d), ['RRR', 'RRR']).won) throw new Error('together');
  if (G.check(G.parse(d), ['RRR', 'WRRR']).won) throw new Error('apart');
});
t('ice slides to the end in one beat', () => {
  const lv = G.parse({ rooms: [{ map: ['#######', '#@~~~.#', '#######'] }, { map: ['#####', '#@.$#', '#####'] }] });
  eq(G.run(lv, ['R', ''], 1)[1].av[0].p, 12, 'cell');
});

// what is kept
t('kept data: nothing, junk and the old version become a sound state', () => {
  eq(G.clean(null, ids), { lv: {}, rush: 0, d: {} });
  eq(G.clean('x', ids), { lv: {}, rush: 0, d: {} });
  eq(G.clean({ lv: 5, rush: 'a', d: [] }, ids), { lv: {}, rush: 0, d: {} });
  const old = { lv: { '1-1': { s: 3, b: 27, k: 10 }, '2-4': { s: 2, b: 9, k: 13 } }, read: { '1-1:pre': 1 }, end: { a: 1 }, d: { '2026-12-28': 14, bad: 3 }, nights: 3, first: 'RRDD' };
  eq(G.clean(old, ids), { lv: {}, rush: 0, d: { '2026-12-28': 14 } }, 'old levels fall away, the daily stays');
  const id = L.levels[2].id;
  eq(G.clean({ lv: { [id]: { s: 9, b: -4 }, zz: { s: 2, b: 3 } }, rush: 12 }, ids).lv, { [id]: { s: 3, b: 1 } }, 'clamped');
});
t('two devices merge the same both ways, the better of both', () => {
  const a = G.clean({ lv: { [L.levels[0].id]: { s: 1, b: 9 }, [L.levels[1].id]: { s: 3, b: 5 } }, rush: 4, d: { '2026-12-01': 20 } }, ids);
  const b = G.clean({ lv: { [L.levels[0].id]: { s: 2, b: 12 } }, rush: 7, d: { '2026-12-01': 15, '2026-12-02': 9 } }, ids);
  eq(G.merge(a, b), G.merge(b, a));
  eq(G.merge(a, b).lv[L.levels[0].id], { s: 2, b: 9 }); eq(G.merge(a, b).rush, 7); eq(G.merge(a, b).d['2026-12-01'], 15);
});
t('stars: solved, few beats, a clean take', () => {
  eq(G.medal(10, 10, true, 1), 3); eq(G.medal(11, 10, true, 1), 3); eq(G.medal(12, 10, true, 1), 2); eq(G.medal(12, 10, false, 1), 1);
  eq(G.medal(11, 10, true, 2), 2); eq(G.medal(14, 10, false, 0), 2);
});

console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : ''));
if (wrong) process.exitCode = 1;
