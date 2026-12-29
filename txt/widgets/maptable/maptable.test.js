/* Map Table without a page — run with: node txt/widgets/maptable/maptable.test.js
 * Sight through walls and doors, what may go to the table (nothing hidden), the generator's maps,
 * the ready-made maps and every name they use, links, merging, broken kept data, dice and distances. */
'use strict';
const assert = require('assert');
const M = require('./maptable.js');
const { MAPS, SAMPLE } = require('./maptable-maps.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const scene = rows => M.fromMap({ name: 'Test', map: rows.join('\n') });
const idx = (sc, x, y) => y * sc.w + x;

// ---- sight
test('sight: walls and closed doors block it, open doors and water let it through', () => {
  const sc = scene([
    '###########',
    '#....#....#',
    '#....+....#',
    '#....#....#',
    '###########']);
  assert.equal(sc.c[idx(sc, 5, 2)], M.DOOR);
  assert(M.sees(sc, 2.5, 2.5, 4, 2), 'own room');
  assert(!M.sees(sc, 2.5, 2.5, 7, 2), 'closed door');
  assert(!M.sees(sc, 2.5, 1.5, 8, 1), 'wall');
  sc.c[idx(sc, 5, 2)] = M.OPEN;
  assert(M.sees(sc, 2.5, 2.5, 7, 2), 'open door');
  assert(M.sees(sc, 2.5, 2.5, 9, 2), 'straight through');
  sc.c[idx(sc, 3, 2)] = M.WATER; assert(M.sees(sc, 1.5, 2.5, 4, 2), 'over water');
  sc.c[idx(sc, 3, 2)] = M.TREE; sc.c[idx(sc, 3, 1)] = M.TREE; sc.c[idx(sc, 3, 3)] = M.TREE; assert(!M.sees(sc, 1.5, 2.5, 4, 2), 'not through a row of trees');
});

test('sight: a secret door blocks like a wall and is never told to the table', () => {
  const sc = scene(['#######', '#..S..#', '#######']);
  assert(!M.sees(sc, 1.5, 1.5, 5, 1));
  sc.f.fill(1);
  const v = M.tableView(sc, {}), cells = M.unrle(v.c, v.w * v.h, ' ');
  assert(!cells.includes(M.SECRET)); assert.equal(cells[idx(sc, 3, 1)], M.WALL);
});

test('light: a torch shows what is near, the dim rim further, nothing behind walls', () => {
  const rows = ['###################', '#.................#', '#.................#', '#.................#', '#########+#########', '#.................#', '###################'];
  const sc = scene(rows);
  sc.tk.push(M.cleanToken({ n: 'Ada', k: 'pc', x: 2.5, y: 2.5, li: 'torch' }, sc));
  const l = M.lit(sc);
  assert.equal(l[idx(sc, 3, 2)], 2, 'bright near');
  assert.equal(l[idx(sc, 7, 2)], 1, 'dim further');
  assert.equal(l[idx(sc, 15, 2)], 0, 'dark far');
  assert.equal(l[idx(sc, 3, 5)], 0, 'nothing behind the wall');
  sc.tk[0].li = 'none'; assert.equal(M.lit(sc).filter(Boolean).length, 1, 'without light: only where one stands');
  sc.day = 1; assert.equal(M.lit(sc)[idx(sc, 15, 2)], 2, 'by day: far');
  sc.day = 0; sc.mk.push({ id: 'f', k: 'fire', x: 15, y: 2 });
  const lf = M.lit(sc); assert(lf[idx(sc, 15, 2)] > 0 && lf[idx(sc, 15, 3)] > 0, 'a fire one can see lights its place');
  assert.equal(lf[idx(sc, 15, 5)], 0, 'not through a wall');
});

test('fog: a room uncovers to its doors and walls, not beyond', () => {
  const sc = scene(['###########', '#....#....#', '#....+....#', '#....#....#', '###########']);
  const r = M.region(sc, 2, 2), set = new Set(r);
  assert(set.has(idx(sc, 1, 1)) && set.has(idx(sc, 4, 3)) && set.has(idx(sc, 5, 2)) && set.has(idx(sc, 0, 0)));
  assert(!set.has(idx(sc, 6, 2)), 'not the next room');
  assert.equal(M.setFog(sc, r, 1), r.length); assert.equal(M.setFog(sc, r, 1), 0, 'twice: nothing new');
  assert(M.disc(sc, 5, 2, 1.5).length >= 9);
  assert.deepEqual(M.poly(sc, [[1, 1], [3, 1], [3, 3], [1, 3]]).sort((a, b) => a - b), [idx(sc, 1, 1), idx(sc, 2, 1), idx(sc, 1, 2), idx(sc, 2, 2)].sort((a, b) => a - b));
});

// ---- what goes to the table
test('the table gets nothing hidden: notes, traps, secret doors, hidden tokens, dark cells — whatever map', () => {
  const defs = MAPS.concat(M.GEN.map(g => ({ gen: g[0] })));
  defs.forEach(d => {
    const sc = d.gen ? M.generate({ kind: d.gen, size: 'M', seed: 'secret' }) : M.fromMap(d);
    sc.tk.forEach((t, i) => { if (i % 3 === 0) { t.hid = 1; t.n = 'Zzhidden' + i; } t.note = 'Zznote ' + i; });
    sc.rm.forEach(r => { r.t = 'Zzroom ' + r.t; });
    sc.mk.forEach(k => { if (k.k === 'trap' || k.k === 'note') k.t = 'Zztrap ' + (k.t || ''); });
    // half of it uncovered
    for (let i = 0; i < sc.f.length; i++) sc.f[i] = i % 2;
    sc.auto = 0;
    ['all', 'pc', 'off'].forEach(hp => {
      const v = M.tableView(sc, { hp }), s = JSON.stringify(v);
      assert(!/Zz/.test(s), (d.name || d.gen) + ': a secret got out: ' + (s.match(/Zz\w+/) || [])[0]);
      assert(!/"note"|"t":"|"rm"|"trap"|"link"/.test(s), (d.name || d.gen) + ': keeper marks got out');
      const cells = M.unrle(v.c, v.w * v.h, ' ');
      cells.forEach((c, i) => { if (!sc.f[i]) assert.equal(c, M.ROCK, 'a dark cell went out'); assert.notEqual(c, M.SECRET); });
      v.tk.forEach(t => { const o = sc.tk.find(x => x.id === t.id); assert(!o.hid, 'a hidden token went out'); assert(o.k === 'pc' || sc.f[M.cellAt(sc, o.x, o.y)], 'a token in the dark went out'); assert(!('note' in t) && !('hid' in t)); });
      (v.mk || []).forEach(k => assert(M.DECOR.includes(k[2]) && sc.f[idx(sc, k[0], k[1])], 'a thing in the dark'));
      if (hp === 'off') v.tk.forEach(t => assert(!('hp' in t)));
    });
  });
  // blacked out: only that
  assert.deepEqual(M.tableView(M.fromMap(MAPS[0]), { blackout: true }), { v: 1, bo: 1 });
});

test('the table: names and hit points only as the keeper says, the turn without hidden ones', () => {
  const sc = M.fromMap(MAPS[0]); sc.f.fill(1); sc.auto = 0;
  const mon = sc.tk.find(t => t.k === 'mon') || sc.tk[sc.tk.length - 1]; mon.hid = 1;
  sc.turn = { ids: sc.tk.map(t => t.id), at: 0, round: 2 };
  const v = M.tableView(sc, { names: false, hp: 'pc' });
  assert(v.tk.every(t => !t.n));
  assert(v.tk.every(t => !('hp' in t) || sc.tk.find(x => x.id === t.id).k === 'pc'));
  assert(!v.turn.list.some(t => t.id === mon.id)); assert.equal(v.turn.r, 2);
  const w = M.tableView(sc, { names: true, hp: 'all' }); assert(w.tk.some(t => t.n));
  assert(!w.tk.some(t => t.cd && t.cd.includes('inv')));
});

test('the table: sight uncovers what the heroes see, and keeps it explored', () => {
  const sc = M.fromMap(MAPS[0]); sc.f.fill(0); sc.auto = 1;
  const v = M.tableView(sc, {}), seen = M.bytesIn(v.f, sc.w * sc.h), lit = M.bytesIn(v.l, sc.w * sc.h);
  assert(seen.some(Boolean)); lit.forEach((l, i) => { if (l) assert(seen[i]); });
  assert(sc.f.some(Boolean), 'kept as explored');
});

test('a picture map sends only the tiles of what was uncovered', () => {
  const sc = M.newScene({ w: 20, h: 12, fill: M.FLOOR, pic: { key: 'p1', pw: 1000, ph: 600, cs: 50, ox: 0, oy: 0 } }); sc.auto = 0;
  sc.f[idx(sc, 1, 1)] = 1; sc.f[idx(sc, 13, 9)] = 1;
  const v = M.tableView(sc, {});
  assert.deepEqual(v.pic.tiles.sort(), ['0,0', '3,2']);
});

// ---- maps
test('the generator: every kind and size is connected, with rooms, and the same from the same seed', () => {
  M.GEN.forEach(g => Object.keys(M.SIZES).forEach(size => {
    for (let s = 0; s < 12; s++) {
      const sc = M.generate({ kind: g[0], size, seed: 'gen' + s });
      assert(M.connected(sc), g[0] + ' ' + size + ' seed ' + s + ' is not connected');
      assert(sc.rm.length >= 3, g[0] + ' ' + size + ' has few places');
      assert(sc.tk.filter(t => t.k === 'pc').length === 4);
      sc.tk.forEach(t => assert(M.walk(sc.c[M.cellAt(sc, t.x, t.y)]), g[0] + ': a token in a wall'));
      assert.equal(sc.w, M.SIZES[size][0]); assert.equal(sc.h, M.SIZES[size][1]);
    }
    const a = M.generate({ kind: g[0], size, seed: 'same' }), b = M.generate({ kind: g[0], size, seed: 'same' });
    assert.equal(a.c.join(''), b.c.join('')); assert.deepEqual(a.rm.map(r => r.n), b.rm.map(r => r.n));
  }));
});

test('ready-made maps: at least 16, each 5–12 rooms, connected, every name they use exists', () => {
  assert(MAPS.length >= 16);
  const ids = new Set();
  MAPS.forEach(d => {
    assert(!ids.has(d.id), 'twice: ' + d.id); ids.add(d.id);
    const rows = d.map.replace(/^\n/, '').split('\n'), text = rows.join('');
    const sc = M.fromMap(d);
    assert(sc.w <= M.MAXW && sc.h <= M.MAXH, d.id + ' too big');
    assert(sc.rm.length >= 5 && sc.rm.length <= 12, d.id + ' has ' + sc.rm.length + ' rooms');
    assert(M.connected(sc), d.id + ' is not connected');
    sc.rm.forEach(r => { assert(d.rooms[r.l], d.id + ': room ' + r.l + ' has no words'); assert(r.t.length > 20, d.id + ': room ' + r.l + ' says little'); });
    Object.keys(d.rooms).forEach(l => assert(text.includes(l), d.id + ': room ' + l + ' is not on the map'));
    Object.keys(d.who || {}).forEach(l => assert(text.includes(l), d.id + ': ' + l + ' is not on the map'));
    const traps = (text.match(/\^/g) || []).length; assert(traps <= (d.traps || []).length, d.id + ': a trap without words');
    M.placeParty(sc); assert(sc.tk.filter(t => t.k === 'pc').length >= 2, d.id + ': no party');
    assert(sc.tk.some(t => t.k !== 'pc'), d.id + ': nobody else');
    sc.tk.forEach(t => assert(M.walk(sc.c[M.cellAt(sc, t.x, t.y)]), d.id + ': ' + t.n + ' stands in a wall'));
    sc.mk.forEach(k => assert(M.walk(sc.c[idx(sc, k.x, k.y)]), d.id + ': a mark in a wall'));
  });
  SAMPLE.maps.forEach(id => assert(ids.has(id), 'the sample needs ' + id));
});

test('the sample adventure: its stairs lead both ways between its maps', () => {
  const scenes = SAMPLE.maps.map(id => M.fromMap(MAPS.find(d => d.id === id)));
  M.linkStairs(scenes);
  const byId = new Map(scenes.map(s => [s.id, s])); let links = 0;
  scenes.forEach(s => s.mk.filter(k => k.k === 'link').forEach(k => {
    links++;
    const to = byId.get(k.to); assert(to, 'a way to nowhere');
    assert([M.UP, M.DOWN].includes(s.c[idx(s, k.x, k.y)]), 'a way not on stairs');
    assert(to.mk.some(b => b.k === 'link' && b.to === s.id && b.x === k.tx && b.y === k.ty), 'no way back');
  }));
  assert(links >= 4);
});

// ---- links, merging, kept data
test('the table link: this browser and other devices', () => {
  const l = M.tableLink('https://example.org/txt.html?widget=maptable#x', 'abc123def456');
  assert.equal(l, 'https://example.org/txt.html?widget=maptable#table=abc123def456');
  assert.equal(M.readTable('#table=abc123def456'), 'abc123def456');
  assert.equal(M.readTable('#party=maptable.x'), null); assert.equal(M.readTable('#table=<script>'), null);
  const PN = require('../partynet/partynet.js'), party = PN.newParty({ game: 'maptable', db: 'local' }), url = PN.joinUrl(party, 'https://example.org/txt.html');
  assert(/\?widget=maptable#party=maptable\./.test(url));
  assert.equal(PN.decodeLink(url, 'maptable').id, party.id);
  assert.equal(PN.decodeLink(url, 'quiznight'), null);
  // what the table gets stays under PartyNet's limits
  const big = M.generate({ kind: 'cave', size: 'L', seed: 'big' }); big.f.fill(1);
  assert(JSON.stringify(M.tableView(big, {})).length < 256000);
});

test('scenes of another adventure join this one with new ids, stairs still pointing at their own maps', () => {
  const a = { id: 'a', u: 1, o: 1, n: 'A', sc: [M.fromMap(MAPS[3])], at: '' };
  const other = SAMPLE.maps.map(id => M.fromMap(MAPS.find(d => d.id === id))); M.linkStairs(other);
  const before = new Set(other.map(s => s.id)), added = M.mergeScenes(a, other);
  assert.equal(a.sc.length, 1 + other.length);
  const ids = new Set(a.sc.map(s => s.id)); assert.equal(ids.size, a.sc.length);
  added.forEach(s => { assert(!before.has(s.id)); s.mk.filter(k => k.k === 'link').forEach(k => assert(ids.has(k.to) && added.some(x => x.id === k.to))); });
  const kept = M.clean({ advs: [M.packAdv(a)] }); assert.equal(kept.advs[0].sc.length, a.sc.length);
});

test('kept data of two devices merge: newest adventure wins, removed stays removed, rolls are joined', () => {
  const adv = (id, u, name) => M.packAdv({ id, u, o: 1, n: name, sc: [M.newScene({ n: name })], at: '' });
  const a = M.clean({ advs: [adv('x', 5, 'Old'), adv('y', 1, 'Y')], log: [{ e: '1d20', t: 4, at: 10 }] });
  const b = M.clean({ advs: [adv('x', 9, 'New')], gone: { y: 3 }, log: [{ e: '2d6', t: 7, at: 11 }, { e: '1d20', t: 4, at: 10 }] });
  const m1 = M.merge(a, b), m2 = M.merge(b, a);
  assert.deepEqual(m1.advs.map(x => x.n), ['New']); assert.equal(JSON.stringify(m1), JSON.stringify(m2));
  assert.equal(m1.log.length, 2);
});

test('broken kept data does not break it', () => {
  const junk = [null, 7, 'x', [], { advs: 'no' }, { advs: [null, 3, { id: 'a', sc: 'x' }, { id: 'b', sc: [{ w: 'q', h: -4, c: 99, f: null, tk: [{ x: 'nan', k: 'dragon', s: 99, cd: ['zzz', 'poi'] }], mk: [{ k: 'bomb' }, { k: 'trap', x: 9e9, y: -1 }], rm: [7, { l: 'A', x: 2, y: 2 }], tp: [{ k: 'circle', r: 'big' }], turn: { ids: ['no'] }, pic: { key: 5 } }] }] }, { log: [{ e: 3 }, { e: '1d6', t: 'x' }] }, { gone: { a: 'x', b: 4 } }];
  junk.forEach(j => {
    const s = M.clean(j && typeof j === 'object' && !Array.isArray(j) ? j : {});
    assert(Array.isArray(s.advs) && Array.isArray(s.log));
    s.advs.forEach(a => { const c = M.cleanAdv(a); assert(c.sc.length >= 1); c.sc.forEach(sc => { assert.equal(sc.c.length, sc.w * sc.h); assert.equal(sc.f.length, sc.w * sc.h); M.tableView(sc, {}); M.lit(sc); M.region(sc, 1, 1); }); });
  });
  const c = M.cleanAdv({ id: 'b', sc: [{ w: 'q', h: -4, tk: [{ x: 'nan', k: 'dragon', s: 99, cd: ['zzz', 'poi'] }] }] });
  const t = c.sc[0].tk[0]; assert.equal(t.k, 'mon'); assert.equal(t.s, 4); assert.deepEqual(t.cd, ['poi']); assert(isFinite(t.x));
  assert.equal(M.unrle('3.x2#', 6, ' ').join(''), '...x##'); assert.equal(M.unrle('999999999.', 4, ' ').length, 4);
  // a packed scene comes back the same
  const sc = M.fromMap(MAPS[5]); sc.f[3] = 1; sc.f[40] = 2;
  const back = M.cleanScene(JSON.parse(JSON.stringify(M.packScene(sc))));
  assert.equal(back.c.join(''), sc.c.join('')); assert.deepEqual(Array.from(back.f), Array.from(sc.f)); assert.equal(back.tk.length, sc.tk.length);
});

// ---- dice and distances
test('dice: expressions, keep highest or lowest, totals in range, nonsense refused', () => {
  const r = require('../../core/widget-kit.js').rng('dice');
  for (let i = 0; i < 300; i++) { const x = M.roll('3d6+2', r); assert(x.total >= 5 && x.total <= 20 && x.dice.length === 3); }
  for (let i = 0; i < 200; i++) { const x = M.roll('2d20kh1', r), kept = x.dice.filter(d => !d.off); assert.equal(kept.length, 1); assert.equal(kept[0].v, Math.max(...x.dice.map(d => d.v))); }
  for (let i = 0; i < 200; i++) { const x = M.roll('2d20kl1', r); assert.equal(x.total, Math.min(...x.dice.map(d => d.v))); }
  assert(M.roll('d%', r).total <= 100); assert.equal(M.roll('5', r).total, 5); assert.equal(M.roll('1d4-10', r).total < 0, true);
  ['', 'banana', '2d', 'd0x', '1d6+', '3d6;alert(1)'].forEach(e => assert.equal(M.roll(e, r), null, e));
  const hi = { v: 0 }; for (let i = 0; i < 400 && !hi.v; i++) if (M.roll('1d20', r).crit === 'hi') hi.v = 1; assert(hi.v, 'a natural 20 is told');
});

test('distances: 5-5-5, 5-10-5, hexes, in feet, meters, squares', () => {
  const path = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 3]];
  assert.equal(M.steps(path, '555'), 4); assert.equal(M.steps(path, '5105'), 5);
  assert.equal(M.say(4, 'ft'), '20 ft'); assert.equal(M.say(4, 'm'), '6 m'); assert.equal(M.say(4, 'sq'), '4 sq');
  assert.equal(M.hexSteps([[0, 0], [1, 0], [2, 0]]), 2);
  assert.equal(M.initials('Sister Ama', 'pc'), 'SA'); assert.equal(M.initials('', 'mon'), '?');
});

test('every face part a creature list or map uses exists', () => {
  M.BEASTS.forEach(b => { assert(typeof b[0] === 'string' && b[1] > 0); assert(b[2] >= 0 && b[2] < M.FACE.b); assert(b[3] >= 0 && b[3] < 12); });
  MAPS.forEach(d => M.fromMap(d).tk.forEach(t => { if (t.f) Object.keys(M.FACE).forEach(k => assert(t.f[k] >= 0 && t.f[k] < M.FACE[k], d.id + ' ' + t.n + ' ' + k)); }));
});

console.log(n + ' right');
