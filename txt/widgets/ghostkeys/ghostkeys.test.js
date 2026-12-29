// Ghost Keys, the rules in node: every level is won by its stored tapes through the real rules, the story points
// only at things that exist, kept data that is broken does no harm.   node txt/widgets/ghostkeys/ghostkeys.test.js
const G = require('./ghostkeys.js'), L = require('./ghostkeys-levels.js'), ST = require('./ghostkeys-story.js');
let right = 0, wrong = 0;
function t(name, f) {
  try { const r = f(); if (r === false) throw new Error('false'); right++; console.log('ok   ' + name); }
  catch (e) { wrong++; console.log('FAIL ' + name + ' — ' + (e && e.message)); }
}
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); };
const byId = {}; L.levels.forEach(d => { byId[d.id] = d; });
const tapeOk = s => typeof s === 'string' && /^[URDLWX]*$/.test(s);

t('seven chapters, at least 70 levels, ten or more in each', () => {
  eq(L.chapters.length, 7, 'chapters'); if (L.levels.length < 70) throw new Error(L.levels.length + ' levels');
  L.chapters.forEach(c => { if (c.ids.length < 10) throw new Error(c.name + ' has ' + c.ids.length); });
});
t('every id once, and every chapter id is a level', () => {
  const seen = new Set(); L.levels.concat(L.night).forEach(d => { if (seen.has(d.id)) throw new Error('twice: ' + d.id); seen.add(d.id); });
  L.chapters.forEach(c => c.ids.forEach(id => { if (!byId[id]) throw new Error('missing ' + id); }));
  eq(L.chapters.reduce((s, c) => s + c.ids.length, 0), L.levels.length, 'levels in chapters');
});
t('every level and night shift reads (maps, legend, @ in each room)', () => { L.levels.concat(L.night).forEach(d => G.parse(d)); });
t('rooms fit a phone (at most 13 × 9 cells, at most 3 rooms)', () => {
  L.levels.concat(L.night).forEach(d => { if (d.rooms.length > 3) throw new Error(d.id); d.rooms.forEach(r => { if (r.map.length > 9 || Math.max(...r.map.map(x => x.length)) > 13) throw new Error(d.id + ' room too big'); }); });
});

// the stored way through, played by the real rules, at the level's own tape length and at the hard one
function wins(d, sol, diff) {
  const lv = G.parse(d), cap = G.capOf(lv, d, diff);
  if (!Array.isArray(sol) || sol.length !== lv.rooms.length || !sol.every(tapeOk)) throw new Error(d.id + ': bad stored tapes');
  const c = G.check(lv, sol, cap);
  if (!c.won) throw new Error(d.id + ' not won at ' + cap + ' beats: ' + JSON.stringify(c.fail));
  return c;
}
let slow = 0;
L.chapters.forEach((c, ci) => t('chapter ' + (ci + 1) + ' (' + c.name + '): every level won by its stored tapes, at par', () => {
  c.ids.forEach(id => {
    const d = byId[id], w = wins(d, d.sol, 1);
    if (!d.fixed) wins(d, d.sol, 2);
    eq([w.beats, w.keys], d.par, id + ' par');
    if (!d.fixed && d.beats < d.par[0]) throw new Error(id + ' tape shorter than par');
    d.sol.forEach((s, r) => { if (d.rooms[r].tape || d.rooms[r].echo) { if (s) throw new Error(id + ': a tape for a locked room'); } });
  });
}));
t('night shifts: every one won by its stored tapes', () => { if (L.night.length < 20) throw new Error(L.night.length + ' shifts'); L.night.forEach(d => { const w = wins(d, d.sol, 1); eq([w.beats, w.keys], d.par, d.id); }); });
t('the search finds the same par on the early levels', () => {
  ['1-2', '1-3', '2-3', '3-1'].forEach(id => { const d = byId[id], r = G.solve(G.parse(d), { beats: d.beats }); if (!r) throw new Error(id + ' unsolved'); eq([r.beats, r.keys], d.par, id); });
});
t('a level gets harder without its plates (1-2 with plate a made floor has no way through)', () => {
  const d = JSON.parse(JSON.stringify(byId['1-2'])); d.rooms.forEach(r => { r.map = r.map.map(x => x.replace(/a/g, '.')); });
  if (G.solve(G.parse(d), { beats: 30 })) throw new Error('still solvable');
});
t('the first level needs the found tape: alone, TTY2 cannot get through the gate', () => {
  const d = byId['1-1'], lv = G.parse(d);
  if (!lv.rooms[0].tape) throw new Error('no found tape');
  const d2 = JSON.parse(JSON.stringify(d)); d2.rooms[0].tape = ''; d2.rooms[0].map = d2.rooms[0].map.map(x => x.replace('$', '.'));
  const lv2 = G.parse(d2); lv2.live = [1]; if (G.solve(lv2, { beats: d.beats })) throw new Error('solvable without it');
});

// rules, one at a time
const one = (map, legend, keys, extra) => { const d = Object.assign({ id: 'x', legend: legend || {}, beats: 30, rooms: map.map(m => ({ map: m })) }, extra || {}); return { lv: G.parse(d), d }; };
t('a plate opens its gate in another room, and the gate holds while stood in', () => {
  const { lv } = one([['#####', '#@a.#', '#####'], ['######', '#@A.$#', '######']]);
  const c = G.check(lv, ['RL', 'WRRR'], 10); if (!c.won) throw new Error(JSON.stringify(c.fail));
  const c2 = G.check(lv, ['WR', 'RRRR'], 10); if (c2.won) throw new Error('walked through a shut gate');
});
t('a lever holds only while Use is pressed each beat', () => {
  const { lv } = one([['#####', '#@1.#', '#####'], ['######', '#@A.$#', '######']], { '1': { t: 'lever', ch: 'a' } });
  if (!G.check(lv, ['RX', 'WWRRR'], 10).won) throw new Error('lever');
  if (G.check(lv, ['RXW', 'WWWRRR'], 10).won) throw new Error('lever stayed down');
});
t('a beam stops at a crate, and a beam in your path ends the night', () => {
  const { lv } = one([['#######', '#..1..#', '#.o...#', '#@...$#', '#######']], { '1': { t: 'laser', d: 'D' } });
  const c = G.check(lv, ['RRRR'], 10); if (c.won || !c.fail || c.fail.why !== 'zapped') throw new Error('not zapped');
  if (!G.check(lv, ['URDRRR'], 10).won) throw new Error('crate did not block');
});
t('a mirrored echo walks left when you walk right', () => {
  const { lv } = one([['#####', '#@.$#', '#####'], ['#####', '#$.@#', '#####']], {}, null, null);
  lv.rooms[1].echo = { of: 0, mode: 'mirror' }; lv.live = [0];
  if (!G.check(lv, ['RR', ''], 5).won) throw new Error('echo');
});
t('two consoles latch only on the same beat', () => {
  const { lv } = one([['#######', '#@=E$.#', '#######'], ['#####', '#@=.#', '#####']]);
  if (!G.check(lv, ['RXRR', 'RX'], 10).won) throw new Error('same beat');
  if (G.check(lv, ['RXRR', 'RWX'], 10).won) throw new Error('latched apart');
});
t('a patrol catches you', () => {
  const { lv } = one([['#######', '#@..&$#', '#######']]);
  const c = G.check(lv, ['RRRR'], 8); if (c.won || !c.fail || c.fail.why !== 'caught') throw new Error(JSON.stringify(c.fail));
});

// the backwards tapes: the search can't, the stored tapes do
t('backwards levels are fixed length and carry their tapes', () => {
  const rev = L.levels.filter(d => G.parse(d).rev); if (rev.length < 3) throw new Error(rev.length + ' backwards levels');
  rev.forEach(d => { if (!d.fixed) throw new Error(d.id + ' not fixed'); if (G.solve(G.parse(d), {}) !== null) throw new Error('search answered'); wins(d, d.sol, 1); });
});
// the last level: two endings
const fin = L.levels.find(d => d.ending != null);
t('the last level has two endings: the loop and the open gate', () => {
  if (!fin) throw new Error('no ending level');
  const lv = G.parse(fin), a = G.check(lv, fin.sol, lv.beats), b = G.check(lv, fin.solB, lv.beats);
  if (!a.won || a.S.av[fin.ending].out >= 0) throw new Error('ending A');
  if (!b.won || b.S.av[fin.ending].out < 0) throw new Error('ending B');
  eq(fin.sol[0], byId['1-1'].rooms[0].tape, 'the found tape is the tape you record');
});
t('both endings hold whatever tape you played on the first night', () => {
  const won1 = [];
  for (let k = 1; k <= 17; k += 4) { const tp = 'W'.repeat(k) + 'RRRRDDLLLL'; if (G.check(G.parse(byId['1-1']), ['', tp], 40).won) won1.push(tp); }
  if (won1.length < 3) throw new Error('only ' + won1.length + ' first-night tapes');
  won1.forEach(tp => {
    const d = JSON.parse(JSON.stringify(fin)); d.rooms.forEach(r => { if (r.from) r.tape = tp; });
    const lv = G.parse(d); if (!G.check(lv, fin.sol, lv.beats).won || !G.check(lv, fin.solB, lv.beats).won) throw new Error('fails with ' + tp);
  });
});

// the story
const kinds = new Set(['text', 'note', 'memo', 'mail', 'log', 'chat', 'src', 'phone']);
const scenes = []; Object.keys(ST.levels).forEach(id => ['pre', 'post', 'posta', 'postb'].forEach(w => { if (ST.levels[id][w]) scenes.push([id, w, ST.levels[id][w]]); }));
t('every scene belongs to a level that exists, and its cards are of known kinds', () => {
  scenes.forEach(([id, w, cards]) => {
    if (!byId[id]) throw new Error('no level ' + id);
    Object.keys(ST.levels[id]).forEach(k => { if (!/^(pre|post|posta|postb)$/.test(k)) throw new Error(id + ' ' + k); });
    if (!Array.isArray(cards) || !cards.length) throw new Error(id + ' ' + w + ' empty');
    cards.forEach(c => { if (!kinds.has(c.k)) throw new Error(id + ' kind ' + c.k); if (/log|chat|phone/.test(c.k) ? !Array.isArray(c.lines) || !c.lines.length : typeof c.text !== 'string' || !c.text) throw new Error(id + ' ' + c.k + ' has nothing'); });
  });
});
t('the two endings are written, on the level that has them', () => { const x = ST.levels[fin.id]; if (!x.posta || !x.postb) throw new Error('endings'); });
t('every chapter has story, and no card runs past about 60 words', () => {
  L.chapters.forEach(c => { if (!c.ids.some(id => ST.levels[id])) throw new Error(c.name + ' has none'); });
  scenes.forEach(([id, w, cards]) => cards.forEach(c => { const n = (c.text || (c.lines || []).join(' ')).split(/\s+/).filter(Boolean).length; if (n > 64) throw new Error(id + ' ' + w + ' ' + n + ' words'); }));
});
t('the story is long enough to matter (at least 3000 words)', () => {
  let n = 0; scenes.forEach(([, , cards]) => cards.forEach(c => { n += (c.text || (c.lines || []).join(' ')).split(/\s+/).filter(Boolean).length; }));
  if (n < 3000) throw new Error(n + ' words'); console.log('       ' + n + ' words in ' + scenes.length + ' scenes');
});
t('glitches name real rooms', () => { L.levels.forEach(d => { if (d.glitch && !(d.glitch.r >= 0 && d.glitch.r < d.rooms.length)) throw new Error(d.id); }); });

// kept data
t('broken kept data comes back clean', () => {
  [undefined, null, 7, 'x', [], { lv: 3 }, { lv: { '1-1': 'x', '1-2': { s: 9, b: -1, k: 'q' } }, read: [1], end: 5, d: { x: 'y' }, nights: 'many', first: 12 },
    { lv: { __proto__: { s: 3 } }, first: 'RRRR<script>' + 'R'.repeat(200) }].forEach(raw => {
    const o = G.clean(raw);
    if (!o || typeof o.lv !== 'object' || typeof o.read !== 'object' || typeof o.end !== 'object' || typeof o.d !== 'object' || typeof o.nights !== 'number' || typeof o.first !== 'string') throw new Error('shape for ' + JSON.stringify(raw));
    if (!/^[URDLWX]*$/.test(o.first) || o.first.length > 60) throw new Error('first tape not cleaned');
    Object.keys(o.lv).forEach(id => { const v = o.lv[id]; if (!(v.s >= 1 && v.s <= 3)) throw new Error('stars ' + JSON.stringify(v)); });
    JSON.stringify(o);
  });
});
t('merging two devices keeps the best of each', () => {
  const a = G.clean({ lv: { '1-1': { s: 1, b: 30, k: 12 } }, nights: 2, read: { '1-1:pre': 1 } }), b = G.clean({ lv: { '1-1': { s: 3, b: 27, k: 10 }, '1-2': { s: 2, b: 11, k: 13 } }, nights: 5, end: { a: 1 } });
  const m = G.merge(a, b), m2 = G.merge(b, a);
  eq(m.lv['1-1'].s, 3); eq(m.lv['1-1'].b, 27); eq(!!m.lv['1-2'], true); eq(m.nights, 5); eq(m.read['1-1:pre'], 1); eq(m.end.a, 1);
  eq(m.lv, m2.lv, 'both ways');
});
t('medals: one for winning, one each for beats and keys at par', () => { eq(G.medal(10, 12, [10, 12]), 3); eq(G.medal(11, 12, [10, 12]), 2); eq(G.medal(14, 20, [10, 12]), 1); });
t('the levels and story files are small', () => {
  const fs = require('fs'), kb = f => fs.statSync(require.resolve(f)).size / 1024;
  if (kb('./ghostkeys-levels.js') > 190) throw new Error('levels ' + kb('./ghostkeys-levels.js'));
});

console.log((wrong ? wrong + ' wrong, ' : '') + right + ' right');
process.exitCode = wrong ? 1 : 0;
