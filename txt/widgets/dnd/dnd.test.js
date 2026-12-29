/* DnD Encyclopedia 5e without a page — run with: node txt/widgets/dnd/dnd.test.js
 * Dice, the rules math against worked examples (armor class, hit points, slots, multiclassing, point buy,
 * encounter budgets), the soundness of the data of both editions, the search, and broken kept data. */
'use strict';
const assert = require('assert');
const M = require('./dnd.js');
const load = n => require('./dnd-' + n + '.js');
const D = {};
for (const e of ['14', '24']) D[e] = { R: load('rules-' + e), S: load('spells-' + e), B: load('beasts-' + e), M: load('magic-' + e), T: load('text-' + e) };
const TABLES = load('tables');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const seq = vals => { let i = 0; return () => vals[i++ % vals.length]; };     // a fixed "random": values in [0, 1)
const face = (v, s) => (v - 0.5) / s;                                          // the random number that rolls v on a d(s)
const char = (ed, o) => Object.assign(M.newChar(ed), o);
const sheet = (ed, o) => M.compute(D[ed].R, char(ed, o));

// ---------------------------------------------------------------- dice
test('dice: formulas are read, nonsense is refused', () => {
  assert.deepEqual(M.parseDice('2d6+3'), { terms: [{ n: 2, s: 6, sign: 1 }], add: 3 });
  assert.equal(M.parseDice('4d6kh3').terms[0].keep, 3);
  assert.equal(M.parseDice('d%').terms[0].s, 100);
  assert.equal(M.parseDice('1d8 + 2d6 − 1').add, -1);
  for (const bad of ['', 'abc', '2d', 'd1', '200d6', '3d6k4', 'x'.repeat(90)]) assert.equal(M.parseDice(bad), null, bad);
});
test('dice: 1d20 + 5 = 18, kept dice, advantage, crits', () => {
  const r = M.roll('1d20+5', seq([face(13, 20)]));
  assert.equal(r.total, 18); assert.equal(r.nat, 13); assert(!r.crit);
  assert.equal(M.roll('4d6kh3', seq([face(1, 6), face(5, 6), face(3, 6), face(6, 6)])).total, 14);
  const a = M.roll('1d20+2', seq([face(4, 20), face(17, 20)]), { adv: 1 }); assert.equal(a.total, 19); assert.equal(a.terms[0].rolls.length, 2);
  const d = M.roll('1d20+2', seq([face(4, 20), face(17, 20)]), { adv: -1 }); assert.equal(d.total, 6);
  assert(M.roll('1d20', seq([face(20, 20)])).crit); assert(M.roll('1d20', seq([face(1, 20)])).fumble);
  assert.equal(M.critOf('2d6+3'), '4d6+3'); assert.equal(M.avgOf('2d6+3'), 10); assert.equal(M.avgOf('19d12+133'), 256);
  for (let i = 0; i < 300; i++) { const t = M.roll('3d6').total; assert(t >= 3 && t <= 18); }
});

// ---------------------------------------------------------------- ability scores
test('modifiers and point buy (27 points)', () => {
  assert.deepEqual([1, 3, 8, 9, 10, 11, 15, 20, 30].map(M.mod), [-5, -4, -1, -1, 0, 0, 2, 5, 10]);
  assert.equal(M.buyCost([15, 15, 15, 8, 8, 8]), 27);
  assert.equal(M.buyCost(M.STD), 27);
  assert.equal(M.buyCost([8, 8, 8, 8, 8, 8]), 0);
  assert.equal(M.buyCost([13, 13, 13, 12, 12, 12]), 27);
  assert(M.buyCost([16, 8, 8, 8, 8, 8]) > M.BUDGET);
  const s = M.rollScores(Math.random); assert.equal(s.length, 6); s.forEach(v => assert(v >= 3 && v <= 18));
});
test('proficiency bonus by level and by challenge rating', () => {
  assert.deepEqual([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(M.pbOf), [2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  assert.deepEqual([0, 4, 5, 17, 30].map(M.pbCR), [2, 2, 3, 6, 9]);
  assert.equal(M.crText(0.125), '1/8'); assert.equal(M.crText(0.5), '1/2');
});

// ---------------------------------------------------------------- armor class
test('armor class: armor, shield, Dexterity caps, Unarmored Defense, Defense style', () => {
  for (const ed of ['14', '24']) {
    assert.equal(sheet(ed, { cls: [{ c: 'Fighter', l: 1 }], base: [16, 10, 14, 10, 10, 10], armor: 'Chain Mail', shield: 1, style: ['Defense'] }).ac, 19, ed + ' chain mail + shield + Defense');
    assert.equal(sheet(ed, { cls: [{ c: 'Rogue', l: 1 }], base: [10, 18, 12, 10, 10, 10], armor: ed === '14' ? 'Studded Leather' : 'Studded Leather Armor' }).ac, 16, ed + ' studded leather');
    assert.equal(sheet(ed, { cls: [{ c: 'Ranger', l: 1 }], base: [10, 18, 12, 10, 10, 10], armor: 'Breastplate' }).ac, 16, ed + ' medium: at most +2');
    assert.equal(sheet(ed, { cls: [{ c: 'Fighter', l: 1 }], base: [15, 18, 12, 10, 10, 10], armor: ed === '14' ? 'Plate' : 'Plate Armor' }).ac, 18, ed + ' heavy: no Dexterity');
    assert.equal(sheet(ed, { cls: [{ c: 'Barbarian', l: 1 }], base: [15, 14, 16, 8, 10, 10] }).ac, 15, ed + ' barbarian: 10 + Dex + Con');
    assert.equal(sheet(ed, { cls: [{ c: 'Monk', l: 1 }], base: [10, 16, 12, 10, 15, 8] }).ac, 15, ed + ' monk: 10 + Dex + Wis');
    assert.equal(sheet(ed, { cls: [{ c: 'Wizard', l: 1 }], base: [8, 14, 12, 16, 10, 10] }).ac, 12, ed + ' no armor: 10 + Dex');
  }
});

// ---------------------------------------------------------------- hit points
test('hit points: the first level in full, then the average, Constitution each level', () => {
  for (const ed of ['14', '24']) {
    assert.equal(sheet(ed, { cls: [{ c: 'Wizard', l: 5 }], base: [8, 14, 13, 16, 12, 10] }).hp, 6 + 4 * 4 + 5 * 1, ed + ' wizard 5');
    assert.equal(sheet(ed, { cls: [{ c: 'Barbarian', l: 1 }], base: [15, 14, 16, 8, 10, 10] }).hp, 15, ed + ' barbarian 1');
    assert.equal(sheet(ed, { cls: [{ c: 'Fighter', l: 3 }, { c: 'Paladin', l: 2 }], base: [15, 13, 14, 8, 10, 13] }).hp, 12 + 4 * 8, ed + ' fighter 3 / paladin 2');
    assert.equal(sheet(ed, { cls: [{ c: 'Fighter', l: 4 }], base: [15, 13, 14, 8, 10, 13], hpMode: 'roll', hpRoll: [1, 10, 4] }).hp, 12 + 3 + 12 + 6, ed + ' rolled');
  }
  assert.equal(sheet('24', { cls: [{ c: 'Fighter', l: 1 }], base: [15, 13, 14, 8, 10, 12], sp: D['24'].R.species.find(s => s.n === 'Dwarf').id }).hp, 13, 'dwarven toughness');
});

// ---------------------------------------------------------------- spell slots and multiclassing
test('spell slots: single classes', () => {
  const sl = (ed, cls) => sheet(ed, { cls, base: [10, 10, 10, 10, 10, 10] }).slots.join('');
  for (const ed of ['14', '24']) {
    assert.equal(sl(ed, [{ c: 'Wizard', l: 1 }]), '200000000');
    assert.equal(sl(ed, [{ c: 'Wizard', l: 5 }]), '432000000');
    assert.equal(sl(ed, [{ c: 'Cleric', l: 20 }]), '433332211');
    assert.equal(sl(ed, [{ c: 'Paladin', l: 5 }]), '420000000');
    assert.equal(sl(ed, [{ c: 'Ranger', l: 9 }]), '432000000');
    assert.equal(sl(ed, [{ c: 'Fighter', l: 10 }]), '000000000');
  }
  assert.equal(sl('14', [{ c: 'Paladin', l: 1 }]), '000000000', '2014 paladin 1 has no slots');
  assert.equal(sl('24', [{ c: 'Paladin', l: 1 }]), '200000000', '2024 paladin 1 has two');
  const w = sheet('24', { cls: [{ c: 'Warlock', l: 5 }], base: [8, 14, 14, 10, 10, 16] });
  assert.deepEqual(w.pact, { n: 2, lvl: 3 }); assert.equal(w.slots.join(''), '000000000');
});
test('multiclassing: caster levels add up; half casters round down (2014) or up (2024); pact magic apart', () => {
  const sl = (ed, cls) => sheet(ed, { cls, base: [13, 13, 13, 13, 13, 13] });
  assert.equal(sl('14', [{ c: 'Wizard', l: 3 }, { c: 'Cleric', l: 2 }]).slots.join(''), '432000000');
  assert.equal(sl('14', [{ c: 'Paladin', l: 3 }, { c: 'Sorcerer', l: 3 }]).slots.join(''), '430000000');   // 1 + 3 = caster level 4
  assert.equal(sl('24', [{ c: 'Paladin', l: 3 }, { c: 'Sorcerer', l: 3 }]).slots.join(''), '432000000');   // 2 + 3 = 5
  assert.equal(sl('14', [{ c: 'Paladin', l: 1 }, { c: 'Sorcerer', l: 1 }]).slots.join(''), '200000000');
  assert.equal(sl('24', [{ c: 'Paladin', l: 1 }, { c: 'Sorcerer', l: 1 }]).slots.join(''), '300000000');
  assert.equal(sl('14', [{ c: 'Fighter', l: 3 }, { c: 'Paladin', l: 2 }]).slots.join(''), '200000000');
  const ws = sl('24', [{ c: 'Warlock', l: 5 }, { c: 'Sorcerer', l: 3 }]);
  assert.equal(ws.slots.join(''), '420000000'); assert.deepEqual(ws.pact, { n: 2, lvl: 3 });
  assert.equal(sl('14', [{ c: 'Wizard', l: 3 }, { c: 'Cleric', l: 2 }]).pb, 3);
  // the prerequisites: 13 in the ability
  assert(M.canMulti('14', 'Wizard', [10, 10, 10, 13, 10, 10])); assert(!M.canMulti('14', 'Wizard', [10, 10, 10, 12, 10, 10]));
  assert(!M.canMulti('24', 'Monk', [10, 13, 10, 10, 12, 10])); assert(M.canMulti('24', 'Monk', [10, 13, 10, 10, 13, 10]));
  assert(M.canMulti('24', 'Fighter', [8, 13, 10, 10, 10, 10]));
});
test('the whole sheet: saves, skills, spellcasting, attacks', () => {
  const s = sheet('24', { cls: [{ c: 'Fighter', l: 5 }], base: [16, 14, 14, 10, 12, 8], skills: ['Athletics', 'Perception'], weapons: ['Longsword', 'Longbow'], style: ['Archery'] });
  assert.equal(s.pb, 3); assert.deepEqual(s.saves.filter(x => x.prof).map(x => x.a), ['str', 'con']);
  assert.equal(s.skills.find(k => k.n === 'Athletics').v, 6); assert.equal(s.passive, 14);
  const ls = s.attacks.find(a => a.n === 'Longsword'), lb = s.attacks.find(a => a.n === 'Longbow');
  assert.equal(ls.hit, 6); assert.equal(ls.dmg, '1d8+3'); assert.equal(lb.hit, 7, 'Archery +2');
  const w = sheet('14', { cls: [{ c: 'Wizard', l: 5 }], base: [8, 14, 13, 16, 12, 10] }).casting[0];
  assert.equal(w.dc, 14); assert.equal(w.atk, 6); assert.equal(w.prepared, 8); assert.equal(w.cantrips, 4); assert.equal(w.max, 3);
  assert.equal(sheet('14', { cls: [{ c: 'Monk', l: 5 }], base: [10, 16, 14, 10, 15, 8] }).speed, 40);
});
test('rest and damage: temporary hit points first, death saves, concentration, long rest', () => {
  const ch = char('24', { cls: [{ c: 'Fighter', l: 5 }], base: [16, 14, 14, 10, 12, 8] }), s = M.compute(D['24'].R, ch);
  ch.cur.temp = 5; ch.cur.conc = 'Bless';
  let r = M.hurt(ch, s, 12); assert.equal(ch.cur.temp, 0); assert.equal(ch.cur.hp, s.hp - 7); assert.equal(r.conc, 10);
  r = M.hurt(ch, s, 200); assert(r.dead, 'massive damage kills');
  ch.cur.hp = 0; M.hurt(ch, s, 1); assert.equal(ch.cur.ds[1], 1);
  M.heal(ch, s, 4); assert.equal(ch.cur.hp, 4); assert.deepEqual(ch.cur.ds, [0, 0]);
  ch.cur.slots = [1, 0, 0, 0, 0, 0, 0, 0, 0]; ch.cur.exh = 2; M.rest(D['24'].R, ch, 'long', s);
  assert.equal(ch.cur.hp, s.hp); assert.equal(ch.cur.exh, 1); assert.equal(ch.cur.slots[0], 0);
});

// ---------------------------------------------------------------- encounters
test('encounter budgets (SRD 5.2.1): four level-3 characters', () => {
  const b = D['24'].R.budget;
  assert.equal(b.length, 20); assert.deepEqual(b[0], [50, 75, 100]); assert.deepEqual(b[19], [6400, 13200, 22000]);
  const e = M.encounter(b, [3, 3, 3, 3], [{ xp: 200, n: 4 }]);
  assert.deepEqual(e.budget, [600, 900, 1600]); assert.equal(e.total, 800); assert.equal(M.RATING[e.rating], 'Moderate');
  assert.equal(M.RATING[M.encounter(b, [3, 3, 3, 3], [{ xp: 1800, n: 1 }]).rating], 'Beyond high');
  assert.equal(M.RATING[M.encounter(b, [3, 3, 3, 3], []).rating], 'Trivial');
  assert.equal(M.RATING[M.encounter(b, [1], [{ xp: 50 }]).rating], 'Low');
});
test('the fight: initiative order, turns, rounds, durations, legendary actions', () => {
  const f = M.sortFight({ round: 1, turn: 0, list: [{ id: 'a', n: 'A', init: 10, dex: 10, conds: [] }, { id: 'b', n: 'B', init: 18, dex: 10, conds: [{ n: 'Prone', left: 1 }], la: [3, 2] }, { id: 'c', n: 'C', init: 10, dex: 14, conds: [] }] });
  assert.deepEqual(f.list.map(x => x.id), ['b', 'c', 'a']); assert.equal(f.turn, 2, 'whose turn it was stays');
  f.turn = 0;
  M.nextTurn(f); M.nextTurn(f); assert.equal(f.turn, 2);
  M.nextTurn(f); assert.equal(f.round, 2); assert.equal(f.list[0].conds.length, 0); assert.equal(f.list[0].la[1], 0);
  M.prevTurn(f); assert.equal(f.round, 1);
  const c = { hp: 10, temp: 3, conc: 'Hold Person' }; assert.equal(M.damage(c, 24), 12); assert.equal(c.hp, 0);
});

// ---------------------------------------------------------------- the data
test('data: counts of both editions', () => {
  const c = e => [D[e].S.length, D[e].B.length, D[e].M.items.length, D[e].R.classes.filter(x => !x.of).length, D[e].R.classes.filter(x => x.of).length];
  assert.deepEqual(c('14'), [319, 325, 499, 12, 12]);
  assert.deepEqual(c('24'), [339, 331, 760, 12, 12]);
  for (const e of ['14', '24']) { assert.equal(D[e].R.conds.length >= 14, true); assert(D[e].R.weapons.length >= 37); assert(D[e].R.backgrounds.length >= 1); }
});
test('data: entries checked against the SRD texts', () => {
  const sp = (e, n) => D[e].S.find(x => x.n === n), be = (e, n) => D[e].B.find(x => x.n === n);
  assert.deepEqual([sp('24', 'Fireball').l, sp('24', 'Fireball').s, sp('24', 'Fireball').r], [3, 'Evocation', '150 feet']);
  assert.equal(sp('14', 'Magic Missile').l, 1); assert(sp('14', 'Wish').l === 9 && sp('24', 'Wish').l === 9);
  assert(sp('14', 'Plane Shift').c.includes('Druid'));
  assert.deepEqual([be('14', 'Adult Red Dragon').ac, be('14', 'Adult Red Dragon').hp, be('14', 'Adult Red Dragon').cr], [19, 256, 17]);
  assert.deepEqual([be('24', 'Adult Red Dragon').ac, be('24', 'Adult Red Dragon').hp, be('24', 'Adult Red Dragon').cr], [19, 256, 17]);
  assert.deepEqual([be('14', 'Goblin').hp, be('14', 'Goblin').ac], [7, 15]);
  assert.deepEqual(be('24', 'Aboleth').ab, [21, 9, 15, 18, 15, 18]);
  assert.deepEqual([be('24', 'Goblin Warrior').ac, be('24', 'Goblin Warrior').hp, be('24', 'Goblin Warrior').hd], [15, 10, '3d6']);
  assert.equal(be('24', 'Goblin Warrior').a[0][1], 'Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Slashing damage, plus 2 (1d4) Slashing damage if the attack roll had Advantage.');
  assert.equal(sp('14', 'Cure Wounds').r, 'Touch'); assert.equal(D['24'].M.items.find(i => i.n === 'Bag of Holding').r, 'Uncommon');
  const fighter = D['24'].R.classes.find(x => x.n === 'Fighter'); assert.deepEqual(fighter.sv.map(x => x.toLowerCase()).sort(), ['con', 'str']);
  assert.equal(D['24'].R.classes.find(x => x.n === 'Wizard').hd, 6);
  assert.equal(D['14'].R.armor.find(x => x.n === 'Plate Armor' || x.n === 'Plate').b, 18);
});
test('data: every reference exists', () => {
  for (const e of ['14', '24']) {
    const R = D[e].R, cls = new Set(R.classes.filter(x => !x.of).map(x => x.n));
    D[e].S.forEach(s => { assert(s.c.length, s.n + ' has classes'); s.c.forEach(c => assert(cls.has(c), e + ' ' + s.n + ': ' + c)); assert(s.l >= 0 && s.l <= 9); });
    R.classes.filter(x => x.of).forEach(x => assert(R.classes.some(p => p.id === x.of && !p.of), e + ' subclass ' + x.n));
    R.species.filter(x => x.of).forEach(x => assert(R.species.some(p => p.id === x.of), e + ' subrace ' + x.n));
    D[e].M.items.forEach(it => assert(typeof D[e].M.texts[it.x] === 'string', e + ' item text ' + it.n));
    D[e].B.forEach(b => { assert(b.ab.length === 6 && b.hp > 0 && b.ac > 0, e + ' ' + b.n); assert(M.XP_CR[b.cr] != null, e + ' CR ' + b.cr); });
    R.classes.filter(x => !x.of).forEach(c => { assert(M.CL[c.n], c.n); assert(M.coreOf(R, c.n), e + ' core of ' + c.n); });
    const names = new Set(D[e].S.map(s => s.n)); assert.equal(names.size, D[e].S.length, 'no spell twice');
  }
  const ids = new Set(TABLES.tables.map(t => t.id)), groups = new Set(TABLES.groups.map(g => g[0]));
  TABLES.tables.forEach(t => { assert(groups.has(t.g), t.id); assert(t.rows.length >= 1, t.id); t.rows.forEach(r => (r.match(/\{(\w+)\}/g) || []).forEach(m => assert(ids.has(m.slice(1, -1)), t.id + ' → ' + m))); });
  const rarities = new Set(D['24'].M.items.map(x => x.r));
  TABLES.tables.forEach(t => t.rows.forEach(r => (r.match(/\{rarity:([^}]+)\}/g) || []).forEach(m => assert(rarities.has(m.slice(8, -1)), m))));
  TABLES.tables.forEach(t => t.rows.forEach(r => (r.match(/\[([^\]]+)\]/g) || []).forEach(m => assert(M.parseDice(m.slice(1, -1)), t.id + ' dice ' + m))));
});
test('data: nothing from outside the two SRDs', () => {
  // (Beholder and Tiamat are named in the SRD itself: the Deck of Illusions, the Dragon Orb)
  const foreign = /\b(Tasha|Xanathar|Mordenkainen|Bigby|Melf|Otiluke|Leomund|Rary|Tenser|Drawmij|Evard|Nystul|Mind Flayer|Illithid|Githyanki|Githzerai|Yuan-ti|Displacer Beast|Kuo-toa|Carrion Crawler|Umber Hulk|Slaad|Strahd|Vecna|Forgotten Realms|Faer[uû]n|Eberron|Greyhawk)\b/i;
  for (const e of ['14', '24']) {
    const all = [D[e].S.map(s => s.n + ' ' + s.x), D[e].B.map(b => b.n), D[e].M.items.map(i => i.n), D[e].M.texts, D[e].R.classes.map(c => c.n), D[e].R.feats.map(f => f.n), D[e].R.species.map(s => s.n)].flat();
    all.forEach(t => assert(!foreign.test(t), e + ': ' + String(t).slice(0, 80)));
  }
  TABLES.tables.forEach(t => t.rows.forEach(r => assert(!foreign.test(r), r)));
  assert(/SRD 5\.1/.test(M.LICENSE[0]) && /SRD 5\.2\.1/.test(M.LICENSE[1]) && M.LICENSE.every(l => /Creative Commons Attribution 4\.0/.test(l)));
});

// ---------------------------------------------------------------- search
test('search finds what it should, forgiving typos, in under 30 ms', () => {
  for (const e of ['14', '24']) {
    const items = [].concat(D[e].S.map(s => ({ n: s.n, t: s.s })), D[e].B.map(b => ({ n: b.n, t: b.tp })), D[e].M.items.map(i => ({ n: i.n })), D[e].R.gear.map(g => ({ n: g.n })), D[e].R.classes.map(c => ({ n: c.n })));
    const ix = M.makeIndex(items);
    const first = q => (M.search(ix, q, null, 10)[0] || {}).n;
    assert.equal(first('firebal'), 'Fireball'); assert.equal(first('fireball'), 'Fireball');
    assert.equal(first('magic missle'), 'Magic Missile'); assert.equal(first('Cure Wonds'), 'Cure Wounds');
    assert.equal(first('adult red'), 'Adult Red Dragon'); assert.equal(first('bag of holding'), 'Bag of Holding');
    assert.equal(first('wizard'), 'Wizard'); assert.equal(M.search(ix, 'zzzqqq', null, 10).length, 0);
    for (const q of ['f', 'fi', 'fir', 'fireb', 'dragon', 'cure wounds', 'long sword', 'xx', 'potion heal']) {
      const t = process.hrtime.bigint(); M.search(ix, q, null, 200); const ms = Number(process.hrtime.bigint() - t) / 1e6;
      assert(ms < 30, e + ' "' + q + '": ' + ms.toFixed(1) + ' ms');
    }
  }
});
test('entries become HTML where numbers roll and nothing escapes', () => {
  const h = M.md('**Bite.** Melee Attack Roll: +14, reach 10 ft. *Hit:* 19 (2d10 + 8) Piercing damage. DC 21 <script>x</script>', {});
  assert(h.includes('data-roll="1d20+14"') || h.includes('data-roll="1d20 + 14"'), h);
  assert(/data-roll="2d10 ?\+ ?8"/.test(h)); assert(h.includes('data-dc="21"')); assert(!h.includes('<script>'));
  assert(!/<button[^>]*>[^<]*<button/.test(M.md('The spell deals 8d6 fire damage, 1d6 more per level.', {})));
  assert.equal(M.units('a 20-foot radius, 60 feet away, 3 miles. Range 30 ft. The end', 1), 'a 6-meter radius, 18 m away, 4.8 km. Range 9 m. The end'); assert.equal(M.units('60 feet', 0), '60 feet');
});

// ---------------------------------------------------------------- kept data
test('broken kept data does not crash', () => {
  const junk = [null, 7, 'x', [], {}, { rows: 'no' }, { rows: [null, 3, 'a', {}, { id: 1 }, { id: 'x', cls: 'Wizard', base: 'big', cur: 9, coins: [1], inv: [null, { n: 5, q: 'lots' }] }], gone: [1] }];
  for (const j of junk) for (const k of ['own', 'chars', 'notes']) {
    const st = M.STORES[k].clean(j && typeof j === 'object' && !Array.isArray(j) ? j : {});
    assert(Array.isArray(st.rows));
    if (k === 'chars') st.rows.forEach(ch => { for (const e of ['14', '24']) { const s = M.compute(D[e].R, Object.assign({}, ch, { ed: e })); assert(s.hp >= 1 && isFinite(s.ac)); } });
  }
  const weird = M.cleanChar({ id: 'w', ed: '24', cls: [{ c: 'Wizard', l: 50 }, { c: 'Nobody', l: 3 }, { c: 'Fighter', l: 19 }], base: [99, -4, 'x', 10], cur: { hp: -5, slots: [99] } });
  assert(M.levelOf(weird) <= 20); weird.base.forEach(v => assert(v >= 1 && v <= 30)); assert.equal(weird.cur.hp, 0);
  M.compute(D['24'].R, weird); M.compute(D['24'].R, M.cleanChar({ id: 'e', cls: [] }));
  assert.equal(M.cleanFight('x'), null);
  const f = M.cleanFight({ turn: 99, list: [{ n: 'A', hp: 'x', conds: 'y' }, null, 4] }); assert.equal(f.list.length, 1); assert.equal(f.turn, 0); assert.equal(f.round, 1);
  const merged = M.STORES.notes.merge({ rows: [{ id: 'a', u: 1, t: 'old' }], gone: {} }, { rows: [{ id: 'a', u: 2, t: 'new' }, { id: 'b', u: 1 }], gone: {} });
  assert.equal(merged.rows.find(r => r.id === 'a').t, 'new'); assert.equal(merged.rows.length, 2);
});

console.log(n + ' right');
