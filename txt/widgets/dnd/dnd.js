/* DnD Encyclopedia 5e — the SRD 5.1 (2014) and SRD 5.2.1 (2024) at the table: one search over spells, creatures,
 * items and rules with stat blocks whose numbers roll when tapped; characters made step by step and kept on a
 * reference card; campaign notes; and the Dungeon Master's tools (initiative, encounters, random tables, a screen).
 * The data are in dnd-*.js beside this file (built from the SRDs, CC BY 4.0) and load when a page needs them.
 * Rules without a page (dice, characters, encounters, search, the fight): node txt/widgets/dnd/dnd.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // Numbers of the game
  // =========================================================================
  const AB = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const ABN = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
  const abOf = name => AB.find(a => ABN[a].toLowerCase() === String(name).trim().toLowerCase()) || null;
  const mod = s => Math.floor((s - 10) / 2);
  const sg = n => (n < 0 ? '−' + -n : '+' + n);                       // what is read: +3, −1
  const pbOf = lvl => 2 + Math.floor((K.clamp(lvl, 1, 20) - 1) / 4);
  const pbCR = cr => (cr < 1 ? 2 : 2 + Math.floor((cr - 1) / 4));
  const crText = cr => (cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr));
  const XP_CR = { 0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
  const ORD = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  // =========================================================================
  // Dice: "2d6+3", "d20", "4d6kh3", "4d6dl1", "2d20kl1", "1d8+1d6+2", "d%", "3d6 - 1"
  // =========================================================================
  function parseDice(f) {
    const s = String(f || '').toLowerCase().replace(/\s+/g, '').replace(/−/g, '-');
    if (!s || s.length > 80) return null;
    const terms = []; let add = 0, i = 0;
    const re = /([+-]?)(?:(\d*)d(\d+|%)(?:(k|d)(h|l)?(\d+))?|(\d+))/y;
    while (i < s.length) {
      re.lastIndex = i;
      const m = re.exec(s);
      if (!m || m[0] === '' || (i > 0 && !m[1])) return null;
      const neg = m[1] === '-' ? -1 : 1;
      if (m[7] != null) add += neg * +m[7];
      else {
        const n = m[2] === '' ? 1 : +m[2], sides = m[3] === '%' ? 100 : +m[3];
        if (n < 1 || n > 100 || sides < 2 || sides > 1000) return null;
        const t = { n, s: sides, sign: neg };
        if (m[4]) { const keep = +m[6], high = m[4] === 'k' ? m[5] !== 'l' : m[5] === 'l'; t.keep = m[4] === 'k' ? keep : n - keep; t.high = high; if (t.keep < 1 || t.keep > n) return null; }
        terms.push(t);
      }
      i = re.lastIndex;
    }
    if (!terms.length && !add && s !== '0') return terms.length || add ? { terms, add } : null;
    return { terms, add };
  }
  // → { f, total, terms: [{ n, s, rolls, kept: [indexes], sum }], add, nat (the d20 kept, when one d20 was rolled), crit, fumble }
  // o.adv: 1 advantage, -1 disadvantage (a lone d20 becomes 2d20 keep one)
  function roll(f, rnd, o) {
    const p = parseDice(f); if (!p) return null;
    rnd = rnd || Math.random; o = o || {};
    const d20s = p.terms.filter(t => t.s === 20 && t.n === 1 && !t.keep);
    if (o.adv && d20s.length) { d20s[0].n = 2; d20s[0].keep = 1; d20s[0].high = o.adv > 0; }
    let total = p.add, nat = null;
    const terms = p.terms.map(t => {
      const rolls = Array.from({ length: t.n }, () => 1 + Math.floor(rnd() * t.s));
      let kept = rolls.map((v, i) => i);
      if (t.keep) kept = kept.slice().sort((a, b) => (t.high ? rolls[b] - rolls[a] : rolls[a] - rolls[b]) || a - b).slice(0, t.keep).sort((a, b) => a - b);
      const sum = kept.reduce((m, i) => m + rolls[i], 0) * t.sign;
      total += sum;
      if (t.s === 20 && t.keep === 1 && t.n === 2 || t.s === 20 && t.n === 1) nat = rolls[kept[0]];
      return { n: t.n, s: t.s, sign: t.sign, rolls, kept, sum };
    });
    const one20 = p.terms.filter(t => t.s === 20).length === 1 && nat != null;
    return { f: String(f), total, terms, add: p.add, nat: one20 ? nat : null, crit: one20 && nat === 20, fumble: one20 && nat === 1, adv: o.adv || 0 };
  }
  // A critical hit: the dice twice, the number once ("2d6+3" → "4d6+3")
  const critOf = f => { const p = parseDice(f); if (!p) return f; return p.terms.map((t, i) => (t.sign < 0 ? '-' : i ? '+' : '') + (t.n * 2) + 'd' + t.s).join('') + (p.add ? (p.add > 0 ? '+' : '-') + Math.abs(p.add) : ''); };
  const avgOf = f => { const p = parseDice(f); if (!p) return 0; return Math.floor(p.terms.reduce((m, t) => m + t.sign * (t.keep || t.n) * (t.s + 1) / 2, 0) + p.add); };
  const diceText = r => r.terms.map((t, i) => (t.sign < 0 ? ' − ' : i ? ' + ' : '') + t.n + 'd' + t.s + ' [' + t.rolls.map((v, j) => (t.kept.includes(j) ? v : '(' + v + ')')).join(', ') + ']').join('') + (r.add ? (r.add > 0 ? ' + ' : ' − ') + Math.abs(r.add) : '');

  // =========================================================================
  // Abilities at creation
  // =========================================================================
  const STD = [15, 14, 13, 12, 10, 8];
  const BUY = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
  const BUDGET = 27;
  const buyCost = scores => scores.reduce((m, s) => m + (BUY[s] == null ? 99 : BUY[s]), 0);
  // 4d6, the lowest one dropped, six times
  const rollScores = rnd => Array.from({ length: 6 }, () => roll('4d6kh3', rnd).total);

  // =========================================================================
  // The classes: what the tables in the data don't say plainly (checked against the SRD texts)
  // =========================================================================
  // cast: full, half, pact; prep: 'col' (the table's Prepared Spells or Spells Known column) or [ability, 'level' | 'half']
  const CL = {
    Barbarian: { prim: ['str'], ud: 'con' },
    Bard: { prim: ['cha'], cast: 'full', sa: 'cha', prep: { 14: 'col', 24: 'col' } },
    Cleric: { prim: ['wis'], cast: 'full', sa: 'wis', prep: { 14: ['wis', 'level'], 24: 'col' } },
    Druid: { prim: ['wis'], cast: 'full', sa: 'wis', prep: { 14: ['wis', 'level'], 24: 'col' } },
    Fighter: { prim: ['str', 'dex'], any: true, style: { 14: 1, 24: 1 } },
    Monk: { prim: ['dex', 'wis'], ud: 'wis', noShield: true },
    Paladin: { prim: ['str', 'cha'], cast: 'half', sa: 'cha', prep: { 14: ['cha', 'half'], 24: 'col' }, style: { 14: 2, 24: 2 } },
    Ranger: { prim: ['dex', 'wis'], cast: 'half', sa: 'wis', prep: { 14: 'col', 24: 'col' }, style: { 14: 2, 24: 2 } },
    Rogue: { prim: ['dex'] },
    Sorcerer: { prim: ['cha'], cast: 'full', sa: 'cha', prep: { 14: 'col', 24: 'col' } },
    Warlock: { prim: ['cha'], cast: 'pact', sa: 'cha', prep: { 14: 'col', 24: 'col' } },
    Wizard: { prim: ['int'], cast: 'full', sa: 'int', prep: { 14: ['int', 'level'], 24: 'col' } }
  };
  // The Multiclass Spellcaster table (the same as a full caster's): slots of levels 1–9 for caster levels 1–20
  const MC = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
  const SLOTCOLS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
  const MULTI_PRE = { Barbarian: [['str']], Bard: [['cha']], Cleric: [['wis']], Druid: [['wis']], Fighter: [['str'], ['dex']], Monk: [['dex', 'wis']], Paladin: [['str', 'cha']], Ranger: [['dex', 'wis']], Rogue: [['dex']], Sorcerer: [['cha']], Warlock: [['cha']], Wizard: [['int']] };
  // can a character with these scores take a level in this class (as a second class)? 2024: 13 in the primary ability; 2014: the table
  function canMulti(ed, cls, scores) {
    const ok = alts => alts.some(all => all.every(a => scores[AB.indexOf(a)] >= 13));
    if (ed === '24') { const p = CL[cls].prim; return CL[cls].any ? p.some(a => scores[AB.indexOf(a)] >= 13) : p.every(a => scores[AB.indexOf(a)] >= 13); }
    return ok(MULTI_PRE[cls]);
  }

  const cell = (R, cls, col, lvl) => { const c = R.classes.find(x => x.n === cls); const v = c && c.tab[col] ? c.tab[col][lvl - 1] : ''; return v == null ? '' : String(v); };
  const cellN = (R, cls, col, lvl) => parseInt(cell(R, cls, col, lvl), 10) || 0;
  const classOf = (R, n) => R.classes.find(x => x.n === n && !x.of);
  const subsOf = (R, n) => { const c = classOf(R, n); return c ? R.classes.filter(x => x.of === c.id) : []; };
  // the level at which the class picks its subclass: the first level a subclass feature comes at
  function subLevel(R, n) { let lo = 99; subsOf(R, n).forEach(s => s.f.forEach(f => { if (f.lv[0] && f.lv[0] < lo) lo = f.lv[0]; })); return lo === 99 ? 3 : lo; }
  const asiLevels = (R, n) => { const c = classOf(R, n), f = c && c.f.find(x => /^Ability Score Improvement$/.test(x.n)); return f ? f.lv : [4, 8, 12, 16, 19]; };

  // The class's own traits, read from its core text: skills to choose, armor and weapons
  function coreOf(R, n) {
    const c = classOf(R, n); if (!c) return null;
    const t = c.core || '', row = k => { const m = new RegExp('\\|' + k + '\\|([^|]*)\\|', 'i').exec(t) || new RegExp('\\*\\*' + k + ':\\*\\*\\s*([^\\n]*)', 'i').exec(t); return m ? m[1].trim() : ''; };
    const sk = row('Skill Proficiencies') || row('Skills');
    const words = { one: 1, two: 2, three: 3, four: 4 };
    const cm = /choose\s+(?:any\s+)?(\d|one|two|three|four)\b/i.exec(sk), count = cm ? (+cm[1] || words[cm[1].toLowerCase()]) : 2;
    const skills = /choose any/i.test(sk) ? null : R.skills.map(s => s.n).filter(s => new RegExp('\\b' + s.replace(/ /g, '\\s*') + '\\b', 'i').test(sk.replace(/In sight/g, 'Insight')));
    const ar = (row('Armor Training') || row('Armor')).toLowerCase(), wp = (row('Weapon Proficiencies') || row('Weapons')).toLowerCase();
    const armor = /all armor/.test(ar) ? ['light', 'medium', 'heavy'] : ['light', 'medium', 'heavy'].filter(k => new RegExp('\\b' + k + '\\b').test(ar));
    const weapons = { simple: /simple/.test(wp), martial: /martial/.test(wp) && !/martial weapons that have/.test(wp), martialIf: /martial weapons that have the finesse or light/.test(wp) ? ['Finesse', 'Light'] : /martial weapons that have the light/.test(wp) ? ['Light'] : null, list: wp.split(/,|\band\b/).map(s => s.trim().replace(/s$/, '')).filter(s => s && !/simple|martial|none/.test(s)) };
    return { count, skills, armor, shield: /shield/.test(ar), weapons, tools: row('Tool Proficiencies') || row('Tools'), equip: row('Starting Equipment'), text: t };
  }

  // =========================================================================
  // A character: kept as choices, computed into numbers
  // =========================================================================
  // ch = { id, u, o, ed, name, ini, hue, cls: [{ c, l, sub }], sp, ssp, bg, base: [6], bonus: [6], skills: [], exp: [], style: [], feats: [],
  //        hpRoll: [gains after level 1, by character level], armor, shield, weapons: [], inv: [{ id, n, q, w }], coins: {pp, gp, ep, sp, cp},
  //        spells: [names], prep: [names], cur: { hp, temp, ds: [ok, bad], slots: [used 1..9], pact, res: {}, cond: [], exh, conc, insp, hd: { 8: used } } }
  function newChar(ed) {
    return { id: K.uid ? K.uid() : String(Date.now()), u: Date.now(), o: 0, ed: ed || '24', name: '', ini: '', hue: 0, cls: [], sp: '', ssp: '', bg: '', base: STD.slice(), method: 'std', bonus: [0, 0, 0, 0, 0, 0], skills: [], exp: [], style: [], feats: [], hpRoll: [], hpMode: 'avg',
      armor: '', shield: 0, weapons: [], inv: [], coins: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 }, spells: [], prep: [], lang: '', notes: '', cur: { hp: null, temp: 0, ds: [0, 0], slots: [0, 0, 0, 0, 0, 0, 0, 0, 0], pact: 0, res: {}, cond: [], exh: 0, conc: '', insp: 0, hd: {} } };
  }
  const levelOf = ch => ch.cls.reduce((m, c) => m + (c.l | 0), 0);
  const speciesOf = (R, ch) => R.species.find(s => s.id === ch.sp) || null;
  const subspeciesOf = (R, ch) => (ch.ssp ? R.species.find(s => s.id === ch.ssp) : null);
  const traitOf = (sp, name) => { const t = sp && sp.t.find(x => x[0] === name); return t ? t[1] : ''; };
  // 2014: "Your Strength score increases by 2, and your Charisma score increases by 1." → fixed bonuses and how many free +1 there are
  function speciesBonus(R, ch) {
    const out = [0, 0, 0, 0, 0, 0]; let free = 0;
    [speciesOf(R, ch), subspeciesOf(R, ch)].forEach(sp => {
      const t = traitOf(sp, 'Ability Score Increase'); if (!t) return;
      if (/scores each increase by (\d)/i.test(t)) { const n = +RegExp.$1; AB.forEach((a, i) => { out[i] += n; }); return; }
      const re = /(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) score increases by (\d)/gi; let m;
      while ((m = re.exec(t))) out[AB.indexOf(abOf(m[1]))] += +m[2];
      const fm = /(\w+) other ability scores of your choice increase by 1/i.exec(t); if (fm) free += { one: 1, two: 2, three: 3 }[fm[1].toLowerCase()] || 0;
    });
    return { fixed: out, free };
  }
  // what the species gives in skills: fixed ones and a choice
  function speciesSkills(R, ch) {
    const fixed = [], pick = { n: 0, from: null };
    [speciesOf(R, ch), subspeciesOf(R, ch)].forEach(sp => (sp ? sp.t : []).forEach(([n, x]) => {
      let m = /proficiency in the ([A-Z][a-z]+(?: [A-Za-z]+)*) skill\b/.exec(x);
      if (m && !/,| or /.test(m[1])) { fixed.push(m[1]); return; }
      m = /proficiency in the ((?:[A-Z][a-z]+, )+(?:or )?[A-Z][a-z]+(?:, or [A-Z][a-z]+)?) skill/.exec(x);
      if (m) { pick.n += 1; pick.from = m[1].split(/, or |, | or /).map(s => s.trim()); return; }
      m = /proficiency in (one|two) skills? of your choice/i.exec(x);
      if (m) pick.n += m[1] === 'one' ? 1 : 2;
    }));
    return { fixed, pick };
  }
  function backgroundOf(R, ch) { return R.backgrounds.find(b => b.id === ch.bg) || null; }
  const benefit = (bg, type) => { const b = bg && bg.b.find(x => x[2] === type); return b ? b[1] : ''; };
  function backgroundSkills(R, ch) {
    const t = benefit(backgroundOf(R, ch), 'skill_proficiency');
    return R.skills.map(s => s.n).filter(s => new RegExp('\\b' + s + '\\b').test(t));
  }
  const backgroundAbilities = (R, ch) => benefit(backgroundOf(R, ch), 'ability_score').split(/,\s*/).map(abOf).filter(Boolean);
  const backgroundFeat = (R, ch) => benefit(backgroundOf(R, ch), 'feat').replace(/\s*\(.*\)$/, '');

  function scoresOf(R, ch) {
    const sb = ch.ed === '14' ? speciesBonus(R, ch).fixed : [0, 0, 0, 0, 0, 0];
    return AB.map((a, i) => Math.min(ch.ed === '24' ? 20 : 20, (ch.base[i] | 0) + sb[i] + (ch.bonus[i] | 0)));
  }
  // the classes' spellcasting → the slots
  function slotsOf(R, ch) {
    const casters = ch.cls.filter(c => CL[c.c] && (CL[c.c].cast === 'full' || CL[c.c].cast === 'half'));
    let slots = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (casters.length === 1 && ch.cls.filter(c => CL[c.c] && CL[c.c].cast && CL[c.c].cast !== 'pact').length === 1) {
      const c = casters[0];
      if (CL[c.c].cast === 'full') (MC[c.l - 1] || []).forEach((v, i) => { slots[i] = v; });
      else slots = SLOTCOLS.map(k => cellN(R, c.c, k, c.l));
    } else if (casters.length) {
      const lvl = casters.reduce((m, c) => m + (CL[c.c].cast === 'full' ? c.l : ch.ed === '24' ? Math.ceil(c.l / 2) : Math.floor(c.l / 2)), 0);
      if (lvl > 0) (MC[Math.min(20, lvl) - 1] || []).forEach((v, i) => { slots[i] = v; });
    }
    const w = ch.cls.find(c => c.c === 'Warlock');
    const pact = w ? { n: cellN(R, 'Warlock', 'Spell Slots', w.l), lvl: parseInt(cell(R, 'Warlock', 'Slot Level', w.l), 10) || 1 } : null;
    return { slots, pact };
  }
  // the class resources of a character: { id, n, max, reset: 'short' | 'long' | 'one' (one back on a short rest, all on a long), die }
  function resourcesOf(R, ch, mods) {
    const out = [], e = ch.ed, add = (id, n, max, reset, more) => { if (max > 0) out.push(Object.assign({ id, n, max, reset }, more || {})); };
    ch.cls.forEach(({ c, l, sub }) => {
      if (c === 'Barbarian') { const v = cell(R, c, 'Rages', l); add('rage', 'Rage', /unlim/i.test(v) ? 99 : +v || 0, e === '24' ? 'one' : 'long', { die: cell(R, c, 'Rage Damage', l) }); }
      if (c === 'Bard') add('insp', 'Bardic Inspiration', Math.max(1, mods[5]), l >= 5 ? 'short' : 'long', { die: e === '24' ? cell(R, c, 'Bardic Die', l).toLowerCase() : 'd' + (l >= 15 ? 12 : l >= 10 ? 10 : l >= 5 ? 8 : 6) });
      if (c === 'Cleric') add('cd', 'Channel Divinity', e === '24' ? cellN(R, c, 'Channel Divinity', l) : l >= 18 ? 3 : l >= 6 ? 2 : l >= 2 ? 1 : 0, e === '24' ? 'one' : 'short');
      if (c === 'Druid' && l >= 2) add('ws', 'Wild Shape', e === '24' ? (l >= 17 ? 4 : l >= 6 ? 3 : 2) : 2, e === '24' ? 'one' : 'short');
      if (c === 'Fighter') {
        add('sw', 'Second Wind', e === '24' ? cellN(R, c, 'Second Wind', l) : 1, e === '24' ? 'one' : 'short', { roll: '1d10+' + l });
        add('as', 'Action Surge', l >= 17 ? 2 : l >= 2 ? 1 : 0, 'short');
        add('ind', 'Indomitable', l >= 17 ? 3 : l >= 13 ? 2 : l >= 9 ? 1 : 0, 'long');
      }
      if (c === 'Monk') add('ki', e === '24' ? 'Focus Points' : 'Ki Points', cellN(R, c, e === '24' ? 'Focus Points' : 'Ki Points', l), 'short');
      if (c === 'Paladin') {
        add('loh', 'Lay on Hands', 5 * l, 'long', { pool: 1 });
        if (e === '14') add('ds', 'Divine Sense', 1 + mods[5], 'long');
        add('cdp', 'Channel Divinity', e === '24' ? cellN(R, c, 'Channel Divinity', l) : l >= 3 ? 1 : 0, e === '24' ? 'one' : 'short');
      }
      if (c === 'Ranger' && e === '24') add('fe', "Favored Enemy (Hunter's Mark)", cellN(R, c, 'Favored Enemy', l), 'long');
      if (c === 'Sorcerer') { add('sp', 'Sorcery Points', cellN(R, c, 'Sorcery Points', l), 'long', { pool: 1 }); if (e === '24') add('is', 'Innate Sorcery', 2, 'long'); }
      if (c === 'Wizard') add('ar', 'Arcane Recovery', 1, 'long');
    });
    return out;
  }
  function armorOf(R, name) { return R.armor.find(a => a.n === name) || null; }
  function weaponOf(R, name) { return R.weapons.find(w => w.n === name) || null; }
  const isProfWeapon = (core, w) => !!core && (core.weapons.simple && w.simple || core.weapons.martial && !w.simple || core.weapons.martialIf && !w.simple && w.p.some(p => core.weapons.martialIf.some(k => p.startsWith(k))) ||
    core.weapons.list.some(x => w.n.toLowerCase().startsWith(x) || x.startsWith(w.n.toLowerCase().replace(/,.*$/, ''))));

  // Everything on the sheet
  function compute(R, ch) {
    const lvl = Math.max(1, levelOf(ch)), pb = pbOf(lvl), sc = scoresOf(R, ch), m = sc.map(mod), e = ch.ed;
    const first = ch.cls[0] ? ch.cls[0].c : '', core = first ? coreOf(R, first) : null, cores = ch.cls.map(c => coreOf(R, c.c)).filter(Boolean);
    const has = (cls, sub) => ch.cls.some(c => c.c === cls && (!sub || c.sub === sub));
    const lvIn = cls => (ch.cls.find(c => c.c === cls) || {}).l || 0;
    const feats = ch.feats.concat(e === '24' && backgroundFeat(R, ch) ? [backgroundFeat(R, ch)] : []);
    // saves: the first class's
    const fc = classOf(R, first), saveProf = fc ? fc.sv : [];
    const saves = AB.map((a, i) => ({ a, prof: saveProf.includes(a), v: m[i] + (saveProf.includes(a) ? pb : 0) }));
    // skills
    const sp = speciesSkills(R, ch), profs = new Set([].concat(ch.skills, backgroundSkills(R, ch), sp.fixed));
    const jack = has('Bard') && lvIn('Bard') >= 2, athlete = e === '14' && has('Fighter', 'Champion') && lvIn('Fighter') >= 7;
    const skills = R.skills.map(s => {
      const i = AB.indexOf(s.a), p = profs.has(s.n), x = p && ch.exp.includes(s.n);
      let v = m[i] + (x ? 2 * pb : p ? pb : 0);
      if (!p && jack) v += Math.floor(pb / 2); else if (!p && athlete && i < 3) v += Math.ceil(pb / 2);
      return { n: s.n, a: s.a, prof: x ? 2 : p ? 1 : 0, v };
    });
    const perc = skills.find(s => s.n === 'Perception');
    let init = m[1] + (jack && e === '14' ? Math.floor(pb / 2) : 0) + (feats.includes('Alert') ? (e === '24' ? pb : 5) : 0);
    // armor class
    const arm = armorOf(R, ch.armor), shield = ch.shield ? 2 : 0;
    let ac, acNote;
    if (arm) { ac = arm.b + (arm.dex ? (arm.cap != null ? Math.min(arm.cap, m[1]) : m[1]) : 0); acNote = arm.n; }
    else {
      ac = 10 + m[1]; acNote = 'Unarmored';
      const opts = [];
      if (has('Barbarian')) opts.push([10 + m[1] + m[2], 'Unarmored Defense']);
      if (has('Monk') && !ch.shield) opts.push([10 + m[1] + m[4], 'Unarmored Defense']);
      if (has('Sorcerer', 'Draconic Bloodline')) opts.push([13 + m[1], 'Draconic Resilience']);
      if (has('Sorcerer', 'Draconic Sorcery') && lvIn('Sorcerer') >= 3) opts.push([10 + m[1] + m[5], 'Draconic Resilience']);
      opts.forEach(o => { if (o[0] > ac) { ac = o[0]; acNote = o[1]; } });
    }
    ac += shield; if (shield) acNote += ', Shield';
    if (arm && ch.style.includes('Defense')) { ac += 1; acNote += ', Defense'; }
    // hit points: the first level's die at its most, then the average (or what was rolled) each level, Constitution each level
    let hp = 0; const hd = {};
    let n = 0;
    ch.cls.forEach((c, ci) => { const cc = classOf(R, c.c); if (!cc) return; for (let i = 0; i < c.l; i++) { const first1 = ci === 0 && i === 0; const gain = first1 ? cc.hd : ch.hpMode === 'roll' && ch.hpRoll[n - 1] ? ch.hpRoll[n - 1] : cc.hd / 2 + 1; hp += Math.max(1, gain + m[2]); hd[cc.hd] = (hd[cc.hd] || 0) + 1; n++; } });
    const dwarf = (subspeciesOf(R, ch) && traitOf(subspeciesOf(R, ch), 'Dwarven Toughness')) || traitOf(speciesOf(R, ch), 'Dwarven Toughness');
    if (dwarf) hp += lvl;
    if (has('Sorcerer', 'Draconic Bloodline')) hp += lvIn('Sorcerer');
    if (has('Sorcerer', 'Draconic Sorcery') && lvIn('Sorcerer') >= 3) hp += lvIn('Sorcerer');
    // speed
    const spc = speciesOf(R, ch); let speed = parseInt((/(\d+)\s*feet/.exec(traitOf(spc, 'Speed')) || [0, 30])[1], 10);
    const monk = lvIn('Monk'); if (monk && !arm && !ch.shield) speed += parseInt(cell(R, 'Monk', e === '24' ? 'Unarmoed Movement' : 'Unarmored Movement', monk), 10) || 0;
    if (has('Barbarian') && lvIn('Barbarian') >= 5 && !(arm && arm.c === 'heavy')) speed += 10;
    if (arm && arm.str && sc[0] < arm.str && !(spc && /Dwarf/.test(spc.n) && e === '14')) speed -= 10;
    // attacks
    const style = ch.style, attacks = [];
    const weapons = ch.weapons.map(n => weaponOf(R, n)).filter(Boolean);
    const monkWeapon = w => !!monk && (e === '24' ? (w.simple && !w.ranged || !w.simple && !w.ranged && w.p.some(p => p.startsWith('Light'))) : (w.n === 'Shortsword' || w.simple && !w.ranged && !w.p.some(p => /^(Two-Handed|Heavy)/.test(p))));
    weapons.forEach(w => {
      const fin = w.p.some(p => p.startsWith('Finesse')), ranged = w.ranged, mk = monkWeapon(w) && !arm && !ch.shield;
      const ai = ranged ? 1 : fin || mk ? (m[1] > m[0] ? 1 : 0) : 0, prof = cores.some(c => isProfWeapon(c, w)) || mk;
      let hit = m[ai] + (prof ? pb : 0) + (ranged && style.includes('Archery') ? 2 : 0);
      let die = w.d; if (mk) { const ma = cell(R, 'Monk', 'Martial Arts', monk); if (avgOf(ma) > avgOf(die)) die = ma; }
      const two = !ranged && !w.p.some(p => /^(Two-Handed|Versatile)/.test(p)) && style.includes('Dueling') ? 2 : 0;
      const dm = m[ai] + two, ver = (w.p.find(p => p.startsWith('Versatile')) || '').replace(/^.*\((.*)\).*$/, '$1');
      attacks.push({ n: w.n, hit, dmg: die + (dm ? (dm > 0 ? '+' : '') + dm : ''), two: ver && ver !== w.p.find(p => p.startsWith('Versatile')) ? ver + (dm ? (dm > 0 ? '+' : '') + dm : '') : '', type: w.dt, ms: e === '24' ? w.ms || '' : '', rg: w.rg, prof, p: w.p });
    });
    if (monk) { const ma = cell(R, 'Monk', 'Martial Arts', monk), ai = m[1] > m[0] ? 1 : 0; attacks.push({ n: 'Unarmed Strike', hit: m[ai] + pb, dmg: ma + (m[ai] ? (m[ai] > 0 ? '+' : '') + m[ai] : ''), type: 'Bludgeoning', prof: true, p: [] }); }
    else attacks.push({ n: 'Unarmed Strike', hit: m[0] + pb, dmg: String(Math.max(e === '24' ? 1 + m[0] : 1 + m[0], 0) || 1), type: 'Bludgeoning', prof: true, p: [], flat: 1 });
    // spellcasting, class by class
    const casting = ch.cls.filter(c => CL[c.c] && CL[c.c].sa).map(c => {
      const k = CL[c.c], ai = AB.indexOf(k.sa), how = k.prep[e];
      let prepared = 0, known = false;
      if (how === 'col') { prepared = cellN(R, c.c, e === '24' ? 'Prepared Spells' : 'Spells Known', c.l); known = e === '14'; }
      else prepared = Math.max(1, m[ai] + (how[1] === 'half' ? Math.floor(c.l / 2) : c.l));
      const cantrips = cellN(R, c.c, e === '24' ? 'Cantrips' : 'Cantrips Known', c.l);
      const starts = c.c === 'Paladin' || c.c === 'Ranger' ? (e === '24' ? 1 : 2) : 1;
      return { c: c.c, l: c.l, a: k.sa, dc: 8 + pb + m[ai], atk: pb + m[ai], prepared: c.l >= starts ? prepared : 0, known, cantrips, max: maxSpellLevel(R, ch, c) };
    });
    const { slots, pact } = slotsOf(R, ch);
    const res = resourcesOf(R, ch, m);
    // features up to each class level
    const features = [];
    ch.cls.forEach(c => {
      const cc = classOf(R, c.c); if (!cc) return;
      cc.f.forEach(f => { const at = f.lv.filter(x => x <= c.l); if (at.length && !/^(Ability Score Improvement|.* Subclass|Epic Boon)$/.test(f.n)) features.push({ n: f.n, src: c.c, lv: at[0], x: f.x }); });
      const sub = c.sub && R.classes.find(x => x.of === cc.id && x.n === c.sub);
      if (sub) sub.f.forEach(f => { const at = f.lv.filter(x => x <= c.l); if (at.length) features.push({ n: f.n, src: sub.n, lv: at[0], x: f.x }); });
    });
    [speciesOf(R, ch), subspeciesOf(R, ch)].forEach(s => s && s.t.forEach(([n, x]) => { if (!/^(Ability Score Increase|Age|Alignment|Size|Speed|Languages|Creature Type)$/.test(n)) features.push({ n, src: s.n, lv: 0, x }); }));
    feats.forEach(fn => { const f = R.feats.find(x => x.n === fn); if (f) features.push({ n: f.n, src: 'Feat', lv: 0, x: [f.x].concat(f.b).filter(Boolean).join('\n\n') }); });
    // what can be carried
    const big = spc && traitOf(spc, 'Powerful Build') ? 2 : 1, carry = sc[0] * 15 * big;
    const weight = ch.inv.reduce((s, it) => s + (+it.w || 0) * (+it.q || 0), 0) + (arm ? arm.w : 0) + (ch.shield ? 6 : 0) + weapons.reduce((s, w) => s + (w.w || 0), 0) + Object.values(ch.coins).reduce((s, v) => s + (+v || 0), 0) / 50;
    const prof = { armor: [], weapons: [], tools: [] };
    cores.forEach((c, i) => { if (i === 0) { prof.armor = c.armor.slice(); if (c.shield) prof.armor.push('shields'); } });
    if (core) { if (core.weapons.simple) prof.weapons.push('Simple'); if (core.weapons.martial) prof.weapons.push('Martial'); if (core.weapons.martialIf) prof.weapons.push('Martial (Finesse or Light)'); prof.weapons.push(...core.weapons.list.map(s => s[0].toUpperCase() + s.slice(1))); if (core.tools && !/^none$/i.test(core.tools)) prof.tools.push(core.tools); }
    return { lvl, pb, sc, m, saves, skills, passive: 10 + (perc ? perc.v : m[4]), init, ac, acNote, hp: Math.max(1, hp), hd, speed, attacks, casting, slots, pact, res, features, carry, weight: Math.round(weight * 10) / 10, prof, feats };
  }
  // the highest spell level a class can learn or prepare at its level
  function maxSpellLevel(R, ch, c) {
    if (CL[c.c].cast === 'pact') return parseInt(cell(R, 'Warlock', 'Slot Level', c.l), 10) || 1;
    if (CL[c.c].cast === 'full') return (MC[c.l - 1] || []).length;
    return SLOTCOLS.filter(k => cellN(R, c.c, k, c.l) > 0).length;
  }
  // spells a class may choose from: its list, up to that level
  const spellList = (S, cls, max) => S.filter(s => s.c.includes(cls) && s.l <= max);

  // Rests: what comes back
  function rest(R, ch, kind, sheet) {
    const c = ch.cur, out = [];
    if (kind === 'long') {
      c.hp = sheet.hp; c.temp = 0; c.ds = [0, 0]; c.slots = [0, 0, 0, 0, 0, 0, 0, 0, 0]; c.pact = 0;
      sheet.res.forEach(r => { c.res[r.id] = 0; });
      // half of the Hit Dice back (at least one); 2024: all of them
      const total = Object.values(sheet.hd).reduce((a, b) => a + b, 0), back = ch.ed === '24' ? total : Math.max(1, Math.floor(total / 2));
      let left = back; Object.keys(c.hd).sort((a, b) => b - a).forEach(d => { const g = Math.min(left, c.hd[d] || 0); c.hd[d] -= g; left -= g; });
      if (c.exh > 0) c.exh -= 1;
      c.conc = '';
      out.push('All Hit Points', 'All spell slots');
    } else {
      c.pact = 0;
      sheet.res.forEach(r => { if (r.reset === 'short') c.res[r.id] = 0; else if (r.reset === 'one' && c.res[r.id] > 0) c.res[r.id] -= 1; });
      if (sheet.pact) out.push('Pact slots');
    }
    return out;
  }
  // a hit die spent on a short rest: → hit points gained
  function spendHitDie(ch, sheet, die, rnd) {
    const c = ch.cur, have = (sheet.hd[die] || 0) - (c.hd[die] || 0);
    if (have <= 0) return null;
    const r = roll('1d' + die, rnd), gain = Math.max(0, r.total + sheet.m[2]);
    c.hd[die] = (c.hd[die] || 0) + 1; c.hp = Math.min(sheet.hp, (c.hp == null ? sheet.hp : c.hp) + gain);
    return { r, gain };
  }
  // Damage to a character: temporary hit points first; at 0 the death saves begin; a big hit kills outright
  function hurt(ch, sheet, n) {
    const c = ch.cur; if (c.hp == null) c.hp = sheet.hp;
    let left = n; const t = Math.min(c.temp, left); c.temp -= t; left -= t;
    const was = c.hp; c.hp = Math.max(0, c.hp - left);
    const over = left - was;
    if (was === 0 && left > 0) c.ds[1] = Math.min(3, c.ds[1] + 1);
    return { dead: c.hp === 0 && over >= sheet.hp, down: was > 0 && c.hp === 0, conc: c.conc ? Math.max(10, Math.floor(n / 2)) : 0 };
  }
  function heal(ch, sheet, n) { const c = ch.cur; if (c.hp == null) c.hp = sheet.hp; if (c.hp === 0) c.ds = [0, 0]; c.hp = Math.min(sheet.hp, c.hp + n); }

  // =========================================================================
  // Encounters: the XP budget of SRD 5.2.1 (SRD 5.1 has no such table)
  // =========================================================================
  // party: [levels]; xp: monsters' XP → { total, budget: [low, moderate, high], rating: 0 trivial … 4 beyond high }
  function encounter(budgetTable, party, monsters) {
    const b = [0, 0, 0];
    party.forEach(l => { const row = budgetTable[K.clamp(l | 0, 1, 20) - 1]; if (row) row.forEach((v, i) => { b[i] += v; }); });
    const total = monsters.reduce((s, x) => s + (x.xp || 0) * (x.n || 1), 0);
    const rating = !total ? 0 : total > b[2] ? 4 : total > b[1] ? 3 : total > b[0] ? 2 : total >= b[0] * 0.5 ? 1 : 0;
    return { total, budget: b, rating };
  }
  const RATING = ['Trivial', 'Low', 'Moderate', 'High', 'Beyond high'];

  // =========================================================================
  // Search over everything: forgiving with typos
  // =========================================================================
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9+/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // distance of two short words, stopping early past `max`
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (x, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) { const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); cur.push(v); if (v < low) low = v; }
      if (low > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  // items: [{ n (name), k (kind), t (tags text), … }] → an index
  function makeIndex(items) { return items.map((x, i) => ({ i, x, n: norm(x.n), w: norm(x.n).split(' '), t: x.t ? norm(x.t) : '' })); }
  // one word against an entry: 0 nothing … 100 the whole name
  function wordScore(q, e, whole) {
    if (e.n === whole) return 100;
    if (e.n.startsWith(whole)) return 80;
    let best = 0;
    for (const w of e.w) {
      if (w === q) best = Math.max(best, 60);
      else if (w.startsWith(q)) best = Math.max(best, q.length > 2 ? 50 : 30);
      else if (q.length >= 4 && w.length >= 4) { const d = lev(q, w.slice(0, Math.max(q.length, Math.min(w.length, q.length + 1))), q.length >= 7 ? 2 : 1); if (d <= (q.length >= 7 ? 2 : 1)) best = Math.max(best, 30 - d * 6); }
    }
    if (!best && e.n.includes(q)) best = 25;
    if (!best && e.t && q.length > 2 && (' ' + e.t + ' ').includes(' ' + q)) best = 15;
    return best;
  }
  function search(index, query, filter, limit) {
    const q = norm(query), words = q ? q.split(' ') : [];
    const out = [];
    for (const e of index) {
      if (filter && !filter(e.x)) continue;
      if (!words.length) { out.push([0, e]); continue; }
      let s = 0, ok = true;
      for (const w of words) { const v = wordScore(w, e, q); if (!v) { ok = false; break; } s += v; }
      if (ok) out.push([s + (words.length === 1 && e.w.length === 1 ? 5 : 0) - e.n.length * 0.05, e]);
    }
    if (words.length) out.sort((a, b) => b[0] - a[0] || (a[1].n < b[1].n ? -1 : 1));
    return out.slice(0, limit || 200).map(x => x[1].x);
  }

  // =========================================================================
  // The text of an entry → HTML: paragraphs, **bold**, *italic*, lists, tables, and what rolls
  // =========================================================================
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // feet → meters where it is wanted (5 feet = 1.5 meters, as the game counts squares)
  const meters = ft => { const v = ft * 0.3; return (Math.round(v * 10) / 10).toString(); };
  function units(s, metric) {
    if (!metric) return s;
    return s.replace(/(\d[\d,]*)(-| )(foot|feet|ft\.)( [A-Z]|$)?/g, (m, n, sep, u, next) => meters(+n.replace(/,/g, '')) + (sep === '-' ? '-meter' : ' m') + (next != null && u === 'ft.' ? '.' + next : next || '')).replace(/(\d[\d,]*)(-| )(miles?|mile)\b/g, (m, n, sep) => (Math.round(+n.replace(/,/g, '') * 16) / 10) + (sep === '-' ? '-kilometer' : ' km'));
  }
  // what in a text rolls: an attack bonus, a damage formula, a DC, dice (in the text between tags, never inside a button)
  const RR = /([+−-]\d+) to hit|(Attack Roll|Attack): ([+−-]\d+)|(\d+) \((\d+d\d+(?: ?[+−-] ?\d+)?)\)|\bDC (\d+)|(^|[^\w])(\d*d(?:100|20|12|10|8|6|4)(?: ?[+−] ?\d+)?)(?!\w)/g;
  const fx = s => s.replace(/ /g, '').replace(/−/g, '-');
  const rbtn = (f, label, kind) => '<button type="button" class="dn-r ' + kind + '" data-roll="' + esc(f) + '">' + label + '</button>';
  function rollable(h) {
    let inBtn = 0;
    return h.split(/(<[^>]+>)/).map(part => {
      if (part[0] === '<') { if (/^<button\b/.test(part)) inBtn++; else if (/^<\/button>/.test(part)) inBtn = Math.max(0, inBtn - 1); return part; }
      if (inBtn) return part;
      return part.replace(RR, (m, h1, a, h2, avg, f, dc, pre, d) => {
        if (h1) return rbtn('1d20' + fx(h1), h1.replace('-', '−') + ' to hit', 'hit');
        if (a) return a + ': ' + rbtn('1d20' + fx(h2), h2.replace('-', '−'), 'hit');
        if (avg) return rbtn(fx(f), avg + ' (' + f + ')', 'dmg');
        if (dc) return '<button type="button" class="dn-r dc" data-dc="' + dc + '">DC ' + dc + '</button>';
        return pre + rbtn(fx(d), d, 'dice');
      });
    }).join('');
  }
  // the inline parts of one line of text
  function inline(s, ctx, asList) {
    let h = esc(s);
    h = h.replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(“"])_(\S.*?)_(?=$|[\s).,;:!?”"])/g, '$1<i>$2</i>').replace(/(^|[^\w*])\*(\S[^*]*?)\*(?!\w)/g, '$1<i>$2</i>');
    if (ctx && ctx.metric) h = units(h, true);
    if (ctx && ctx.link) h = (asList && ctx.linkList ? ctx.linkList : ctx.link)(h);
    if (!ctx || ctx.rolls !== false) h = rollable(h);
    return h;
  }
  function md(text, ctx) {
    const lines = String(text || '').replace(/\r/g, '').split('\n'), out = [];
    let list = null, table = null;
    const flush = () => {
      if (list) { out.push('<ul>' + list.map(x => '<li>' + inline(x, ctx, /^(\*\*)?(At Will|Cantrips|\d+\/Day|\d+(st|nd|rd|th) level)/i.test(x)) + '</li>').join('') + '</ul>'); list = null; }
      if (table) {
        const rows = table.filter(r => !/^\|?\s*:?-{2,}/.test(r.replace(/\s/g, '') ? r.trim() : r)).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
        const head = rows.length > 1 && /^\|?[\s|:-]+\|?$/.test((table[1] || '').trim()) ? rows.shift() : null;
        if (head && head.every(c => !c)) rows.length; // a table without a head
        out.push('<div class="dn-tw"><table>' + (head && head.some(Boolean) ? '<thead><tr>' + head.map(c => '<th>' + inline(c, ctx) + '</th>').join('') + '</tr></thead>' : '') + '<tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + inline(c, ctx) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
        table = null;
      }
    };
    for (const raw of lines) {
      const l = raw.trim();
      if (/^\|.*\|$/.test(l)) { if (list) flush(); (table = table || []).push(l); continue; }
      if (table) flush();
      const li = /^(?:[-*•]|\d+\.)\s+(.*)$/.exec(l);
      if (li && !/^\*\*/.test(l) || /^[-•] /.test(l)) { (list = list || []).push(li ? li[1] : l.slice(2)); continue; }
      flush();
      if (!l) continue;
      const hm = /^(#{1,6})\s*(.+)$/.exec(l);
      if (hm) { out.push('<h4>' + inline(hm[2].replace(/\*+/g, ''), Object.assign({}, ctx, { rolls: false })) + '</h4>'); continue; }
      if (/^\*\*Table[:.]?/i.test(l) || /^Table: /.test(l)) { out.push('<p class="dn-cap">' + inline(l.replace(/^\*\*|\*\*$/g, ''), ctx) + '</p>'); continue; }
      out.push('<p>' + inline(l, ctx) + '</p>');
    }
    flush();
    return out.join('');
  }

  // =========================================================================
  // The fight: combatants in initiative order
  // =========================================================================
  // fight = { round, turn (index), list: [{ id, n, init, dex, hp, max, temp, ac, pc, ref, conds: [{ n, left }], conc, la: [max, used], gone }] }
  function sortFight(f) {
    const cur = f.list[f.turn] && f.list[f.turn].id;
    f.list.sort((a, b) => b.init - a.init || b.dex - a.dex || (a.pc ? -1 : 0) - (b.pc ? -1 : 0) || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0));
    if (cur) f.turn = Math.max(0, f.list.findIndex(x => x.id === cur));
    return f;
  }
  // the next one's turn: conditions with a duration count down at the start of their owner's turn; legendary actions come back
  function nextTurn(f) {
    if (!f.list.length) return f;
    let tries = 0;
    do {
      f.turn += 1;
      if (f.turn >= f.list.length) { f.turn = 0; f.round += 1; }
      tries++;
    } while (f.list[f.turn].gone && tries <= f.list.length);
    const c = f.list[f.turn];
    c.conds = (c.conds || []).map(x => (x.left > 0 ? Object.assign({}, x, { left: x.left - 1 }) : x)).filter(x => x.left !== 0 || x.left == null || x.left < 0);
    c.conds = c.conds.filter(x => !(x.left === 0));
    if (c.la) c.la[1] = 0;
    return f;
  }
  function prevTurn(f) {
    if (!f.list.length) return f;
    f.turn -= 1; if (f.turn < 0) { if (f.round > 1) { f.turn = f.list.length - 1; f.round -= 1; } else f.turn = 0; }
    return f;
  }
  // HP of a creature from its data: the average, or its Hit Dice rolled
  const hpOf = (cr, how, rnd) => (how === 'roll' && cr.hd && parseDice(cr.hd) ? Math.max(1, roll(cr.hd, rnd).total) : cr.hp);
  function damage(c, n) {
    const t = Math.min(c.temp || 0, n); c.temp = (c.temp || 0) - t; c.hp = Math.max(0, c.hp - (n - t));
    return c.conc && n > 0 ? Math.max(10, Math.floor(n / 2)) : 0;            // the Constitution save to keep concentrating
  }

  // =========================================================================
  // What is kept, cleaned and merged
  // =========================================================================
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n || 200);
  const nums = (a, n, lo, hi, d) => Array.from({ length: n }, (x, i) => { const v = Array.isArray(a) ? +a[i] : NaN; return isFinite(v) ? K.clamp(Math.round(v), lo, hi) : d; });
  const strs = (a, n, len) => (Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, n).map(x => x.slice(0, len || 80)) : []);
  function cleanChar(c) {
    if (!isObj(c) || !c.id) return null;
    const x = newChar(c.ed === '14' ? '14' : '24');
    Object.assign(x, { id: str(c.id, 40), u: +c.u || 0, o: +c.o || 0, name: str(c.name, 60), ini: str(c.ini, 3), hue: K.clamp(c.hue | 0, 0, 11), sp: str(c.sp, 60), ssp: str(c.ssp, 60), bg: str(c.bg, 60), method: ['std', 'buy', 'roll', 'free'].includes(c.method) ? c.method : 'std',
      base: nums(c.base, 6, 1, 30, 10), bonus: nums(c.bonus, 6, -5, 10, 0), skills: strs(c.skills, 30), exp: strs(c.exp, 12), style: strs(c.style, 4), feats: strs(c.feats, 30), hpRoll: nums(c.hpRoll, Math.min(20, Array.isArray(c.hpRoll) ? c.hpRoll.length : 0), 1, 12, 1), hpMode: c.hpMode === 'roll' ? 'roll' : 'avg',
      armor: str(c.armor, 60), shield: c.shield ? 1 : 0, weapons: strs(c.weapons, 12), spells: strs(c.spells, 120), prep: strs(c.prep, 120), lang: str(c.lang, 300), notes: str(c.notes, 4000) });
    x.cls = (Array.isArray(c.cls) ? c.cls : []).filter(k => isObj(k) && CL[k.c]).slice(0, 12).map(k => ({ c: k.c, l: K.clamp(k.l | 0, 1, 20), sub: str(k.sub, 60) }));
    while (levelOf(x) > 20) { const last = x.cls[x.cls.length - 1]; last.l -= 1; if (!last.l) x.cls.pop(); }
    x.inv = (Array.isArray(c.inv) ? c.inv : []).filter(isObj).slice(0, 200).map(it => ({ id: str(it.id || K.uid(), 40), n: str(it.n, 80), q: K.clamp(+it.q || 0, 0, 99999), w: K.clamp(+it.w || 0, 0, 9999) }));
    const co = isObj(c.coins) ? c.coins : {}; ['pp', 'gp', 'ep', 'sp', 'cp'].forEach(k => { x.coins[k] = K.clamp(Math.floor(+co[k] || 0), 0, 9999999); });
    const cu = isObj(c.cur) ? c.cur : {};
    x.cur = { hp: cu.hp == null ? null : K.clamp(+cu.hp || 0, 0, 9999), temp: K.clamp(+cu.temp || 0, 0, 9999), ds: nums(cu.ds, 2, 0, 3, 0), slots: nums(cu.slots, 9, 0, 9, 0), pact: K.clamp(+cu.pact || 0, 0, 9), res: {}, cond: strs(cu.cond, 20, 30), exh: K.clamp(cu.exh | 0, 0, 6), conc: str(cu.conc, 80), insp: cu.insp ? 1 : 0, hd: {} };
    if (isObj(cu.res)) Object.keys(cu.res).slice(0, 30).forEach(k => { x.cur.res[str(k, 20)] = K.clamp(+cu.res[k] || 0, 0, 999); });
    if (isObj(cu.hd)) Object.keys(cu.hd).forEach(k => { if (/^(6|8|10|12)$/.test(k)) x.cur.hd[k] = K.clamp(+cu.hd[k] || 0, 0, 20); });
    return x;
  }
  const rowsOf = (raw, fn) => (Array.isArray(raw) ? raw.map(fn).filter(Boolean) : []);
  const gone = raw => { const g = {}; if (isObj(raw)) Object.keys(raw).forEach(k => { if (+raw[k]) g[k] = +raw[k]; }); return g; };
  const KINDS = ['spell', 'beast', 'magic', 'gear'];
  function cleanOwn(x) {                     // an entry of one's own (homebrew), or a favorite
    if (!isObj(x) || !x.id) return null;
    const o = { id: str(x.id, 60), u: +x.u || 0, o: +x.o || 0 };
    if (x.fav) { o.fav = str(x.fav, 120); return o; }
    o.k = KINDS.includes(x.k) ? x.k : 'spell'; o.ed = x.ed === '14' ? '14' : '24';
    if (!isObj(x.d) || !x.d.n) return null;
    o.d = JSON.parse(JSON.stringify(x.d, (k, v) => (typeof v === 'string' ? v.slice(0, 6000) : v)));
    o.d.n = str(o.d.n, 80);
    return o;
  }
  function cleanNote(x) {
    if (!isObj(x) || !x.id) return null;
    const kinds = ['camp', 'session', 'person', 'place', 'quest', 'loot', 'note'];
    return { id: str(x.id, 40), u: +x.u || 0, o: +x.o || 0, k: kinds.includes(x.k) ? x.k : 'note', c: str(x.c, 40), t: str(x.t, 120), d: /^\d{4}-\d\d-\d\d$/.test(x.d) ? x.d : '', x: str(x.x, 20000), done: x.done ? 1 : 0 };
  }
  const store = fn => ({ clean: raw => ({ rows: rowsOf(raw.rows, fn), gone: gone(raw.gone) }), merge: (a, b) => { const r = K.mergeRows(a.rows, b.rows, a.gone, b.gone); return { rows: r.rows, gone: r.gone }; } });
  const STORES = { own: store(cleanOwn), chars: store(cleanChar), notes: store(cleanNote) };
  function cleanFight(f) {
    if (!isObj(f)) return null;
    const list = (Array.isArray(f.list) ? f.list : []).filter(isObj).slice(0, 60).map(c => ({ id: str(c.id || K.uid(), 40), n: str(c.n, 60), init: K.clamp(+c.init || 0, -20, 60), dex: K.clamp(+c.dex || 0, -10, 20), hp: K.clamp(+c.hp || 0, 0, 99999), max: K.clamp(+c.max || 0, 0, 99999), temp: K.clamp(+c.temp || 0, 0, 9999),
      ac: K.clamp(+c.ac || 0, 0, 60), pc: c.pc ? 1 : 0, ref: str(c.ref, 120), grp: str(c.grp, 60), conds: (Array.isArray(c.conds) ? c.conds : []).filter(isObj).slice(0, 12).map(x => ({ n: str(x.n, 40), left: x.left == null ? null : K.clamp(x.left | 0, -1, 999) })), conc: str(c.conc, 60), la: Array.isArray(c.la) ? nums(c.la, 2, 0, 9, 0) : null, gone: c.gone ? 1 : 0, note: str(c.note, 300) }));
    return { round: K.clamp(f.round | 0 || 1, 1, 9999), turn: K.clamp(f.turn | 0, 0, Math.max(0, list.length - 1)), list, on: f.on ? 1 : 0 };
  }

  const LICENSE = [
    'This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.',
    'This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.'
  ];

  const Model = { LICENSE, AB, ABN, mod, sg, pbOf, pbCR, crText, XP_CR, ORD, parseDice, roll, critOf, avgOf, diceText, STD, BUY, BUDGET, buyCost, rollScores, CL, MC, canMulti, classOf, subsOf, subLevel, asiLevels, coreOf, cell, cellN,
    newChar, levelOf, speciesBonus, speciesSkills, backgroundSkills, backgroundAbilities, backgroundFeat, scoresOf, slotsOf, resourcesOf, compute, maxSpellLevel, spellList, rest, spendHitDie, hurt, heal,
    encounter, RATING, norm, lev, makeIndex, search, esc, md, inline, units, rollable, sortFight, nextTurn, prevTurn, hpOf, damage, cleanChar, cleanOwn, cleanNote, cleanFight, STORES };
  if (NODE) { module.exports = Model; return; }
  if (typeof window.Cade === 'undefined') return;
  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('dnd.css');
  const BASE = './txt/widgets/dnd/';
  const EDN = { 14: '2014', 24: '2024' };
  const KIND = { spell: 'Spell', beast: 'Creature', magic: 'Magic item', gear: 'Equipment', rule: 'Rule', opt: 'Character option' };
  const CONDS = ['Blinded', 'Charmed', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious'];
  const COND_RE = new RegExp('\\b(' + CONDS.join('|') + ')\\b', 'gi');
  const SCHOOLS = ['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation'];
  const CLASSES = Object.keys(CL);
  const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];
  const RARE = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact'];
  const CRS = [0, 0.125, 0.25, 0.5].concat(Array.from({ length: 30 }, (x, i) => i + 1));
  const lvText = (l, ed) => (l === 0 ? 'Cantrip' : ed === '14' ? ORD(l) + '-level' : 'Level ' + l);
  const cap = s => String(s || '').replace(/^./, c => c.toUpperCase());
  const el = K.el;
  const ico = n => K.icon(n);

  // ---- the data of an edition, loaded when first wanted
  const DB = {};
  let TABLES = null;
  function need(ed) {
    const d = DB[ed];
    if (d && d.ready) return Promise.resolve(d);
    if (d && d.p) return d.p;
    const o = DB[ed] = { ed };
    o.p = ['rules', 'text', 'spells', 'beasts', 'magic'].reduce((pr, f) => pr.then(() => K.load(BASE + 'dnd-' + f + '-' + ed + '.js')), Promise.resolve()).then(() => {
      o.R = window['__dnd_rules' + ed]; o.T = window['__dnd_text' + ed]; o.S = window['__dnd_spells' + ed]; o.B = window['__dnd_beasts' + ed]; o.M = window['__dnd_magic' + ed];
      o.spellBy = new Map(o.S.map(s => [s.n.toLowerCase(), s]));
      o.ready = true;
      return o;
    });
    o.p.catch(() => { DB[ed] = null; });
    return o.p;
  }
  const needTables = () => (TABLES ? Promise.resolve(TABLES) : K.load(BASE + 'dnd-tables.js').then(() => (TABLES = window.__dnd_tables)));

  // every entry of an edition (and one's own) as one list: { key, k, n, sub, t, o, own }
  function entriesOf(d, own) {
    const out = [], add = (k, n, sub, t, o, extra) => out.push(Object.assign({ key: k + ':' + n, k, n, sub, t, o }, extra || {}));
    d.S.forEach(s => add('spell', s.n, lvText(s.l, d.ed) + ' ' + s.s.toLowerCase() + (s.ri ? ' · ritual' : '') + ' · ' + s.c.join(', '), [s.s, s.c.join(' '), s.l ? 'level ' + s.l : 'cantrip', s.ri ? 'ritual' : '', /^Concentration/i.test(s.d) ? 'concentration' : ''].join(' '), s));
    d.B.forEach(b => add('beast', b.n, 'CR ' + crText(b.cr) + ' · ' + b.sz + ' ' + b.tp, [b.tp, b.sz, b.sub || '', (b.env || []).join(' ')].join(' '), b));
    d.M.items.forEach(m => add('magic', m.n, m.c + ' · ' + m.r + (m.at ? ' · attunement' : ''), m.c + ' ' + m.r, m));
    d.R.weapons.forEach(w => add('gear', w.n, (w.simple ? 'Simple' : 'Martial') + (w.ranged ? ' ranged' : ' melee') + ' weapon · ' + w.d + ' ' + w.dt.toLowerCase(), 'weapon', w, { g: 'weapon' }));
    d.R.armor.forEach(a => add('gear', a.n, a.c === 'shield' ? 'Shield · +2 AC' : cap(a.c) + ' armor · AC ' + a.b + (a.dex ? ' + Dex' + (a.cap != null ? ' (max ' + a.cap + ')' : '') : ''), 'armor', a, { g: 'armor' }));
    d.R.gear.forEach(g => add('gear', g.n, g.c + (g.g ? ' · ' + K.num(g.g) + ' gp' : ''), g.c, g, { g: 'gear' }));
    (d.R.services || []).forEach(s => add('gear', s.n, 'Service', 'service', s, { g: 'service' }));
    d.R.conds.forEach(c => add('rule', c.n, 'Condition', 'condition', c, { g: 'cond' }));
    d.R.props.forEach(p => add('rule', p.n, 'Weapon property' + (p.m ? ' · mastery' : ''), 'weapon property', p, { g: 'prop' }));
    (d.T.glossary || []).forEach(g => add('rule', g.n, g.tag ? g.tag : 'Rules glossary', 'glossary ' + (g.tag || ''), g, { g: 'gloss' }));
    d.T.rules.forEach(r => {
      add('rule', r.n, 'Rules', 'rules chapter', r, { g: 'chapter' });
      r.p.forEach(p => { if (p[2] <= 4 && p[1].length > 60) out.push({ key: 'rule:' + r.n + ' › ' + p[0], k: 'rule', n: p[0], sub: r.n, t: r.n, o: { n: p[0], x: p[1], of: r.n }, g: 'part' }); });
    });
    d.R.classes.forEach(c => add('opt', c.n, c.of ? 'Subclass · ' + (d.R.classes.find(x => x.id === c.of) || {}).n : 'Class · d' + c.hd + ' hit die', 'class', c, { g: 'class' }));
    d.R.species.forEach(s => add('opt', s.n, s.of ? 'Subrace · ' + (d.R.species.find(x => x.id === s.of) || {}).n : d.ed === '14' ? 'Race' : 'Species', 'species race', s, { g: 'species' }));
    d.R.backgrounds.forEach(b => add('opt', b.n, 'Background', 'background', b, { g: 'bg' }));
    d.R.feats.forEach(f => add('opt', f.n, cap(f.t.toLowerCase()) + ' feat', 'feat', f, { g: 'feat' }));
    (own || []).forEach(x => { if (x.d && x.ed === d.ed) out.push({ key: 'own:' + x.id, k: x.k, n: x.d.n, sub: 'Mine · ' + (KIND[x.k] || ''), t: 'mine homebrew', o: x.d, own: x }); });
    return out;
  }

  // =========================================================================
  function open() {
    const P = K.prefs('dnd', { tab: 'look', ed: '24', metric: 0, anim: 'full', big: 0, adv: 0, recent: [], hist: [], fight: null, lk: null, chOpen: '', chSub: 'rolls', ntCamp: '', ntOpen: '', ntKind: '', dmSub: 'fight', party: [3, 3, 3, 3], enc: [], timer: null, tblG: 'people', tblLast: [], draft: null, sc: null });
    const Own = K.data('dnd-own', STORES.own), Chars = K.data('dnd-chars', STORES.chars), Notes = K.data('dnd-notes', STORES.notes);
    const lk = Object.assign({ q: '', kind: 'all', open: '', f: {} }, isObj(P.lk) ? P.lk : {});
    if (!isObj(lk.f)) lk.f = {};
    let fight = cleanFight(P.fight) || { round: 1, turn: 0, list: [], on: 0 };
    const sc = isObj(P.sc) ? P.sc : {};
    let tab = ['look', 'chars', 'notes', 'dm'].includes(P.tab) ? P.tab : 'look';
    let ed = P.ed === '14' ? '14' : '24';
    let D = null, idx = null, entries = null;        // the edition's data, its search index

    const help = '<p><b>Look up</b> searches spells, creatures, items and rules at once. Numbers in an entry roll when tapped: attacks, damage, checks.</p>' +
      '<p><b>Characters</b> are made step by step; the card keeps hit points, slots, conditions and rests during play.</p>' +
      '<p><b>Notes</b> keep a campaign: sessions, people, places, quests. Write @Name to link to a note.</p>' +
      '<p><b>DM</b> runs the fight in initiative order, weighs encounters, rolls on random tables and has the screen.</p>' +
      '<p>The dice at the top roll any formula, like 2d6+3 or 4d6kh3. The gear has edition, units and the dice animation.</p>' +
      '<p>Encounter budgets follow SRD 5.2.1 in both editions.</p>' +
      '<p>Keys: <kbd>/</kbd> search, <kbd>1</kbd>–<kbd>4</kbd> pages, <kbd>D</kbd> dice, <kbd>N</kbd> next turn.</p>' +
      '<p class="dn-lic">' + LICENSE.map(esc).join('</p><p class="dn-lic">') + '</p>';

    const F = K.panel({
      id: 'dnd', title: '🐉 DnD Encyclopedia 5e', size: [980, 720], sound: true, help, helpTitle: 'How it works',
      html: '<div class="dn-page ck-scroll" data-page></div><div class="ck-bar dn-tabs" role="tablist">' +
        [['look', 'book', 'Look up'], ['chars', 'user', 'Characters'], ['notes', 'edit', 'Notes'], ['dm', 'target', 'DM']].map(t => '<button type="button" class="ck-tool" role="tab" data-tab="' + t[0] + '">' + ico(t[1]) + '<span>' + t[2] + '</span></button>').join('') + '</div>',
      head: [{ id: 'dice', icon: 'dice', title: 'Dice (D)', run: () => diceSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [{ label: 'Quick note', icon: 'edit', run: () => quickNote() }, { label: 'License', icon: 'info', run: () => license() }],
      keys(k) {
        if (k === '/') { if (tab !== 'look') go('look'); const s = F.q('.dn-search input'); if (s) { s.focus(); s.select(); } return true; }
        if (/^[1-4]$/.test(k)) { go(['look', 'chars', 'notes', 'dm'][+k - 1]); return true; }
        if (k === 'd') { diceSheet(); return true; }
        if (k === 'n' && tab === 'dm' && P.dmSub === 'fight') { turn(1); return true; }
        if (k === 'p' && tab === 'dm' && P.dmSub === 'fight') { turn(-1); return true; }
        return false;
      },
      back() { return back(); },
      layout(w) { F.root.classList.toggle('dn-split', w >= 720); if (wasSplit !== (w >= 720)) { wasSplit = w >= 720; render(); } },
      save() { keep(); },
      close() { keep(); }
    });
    if (!F) return;
    let wasSplit = F.w >= 720;
    F.root.classList.toggle('dn-split', wasSplit);
    F.root.classList.toggle('dn-big', !!P.big);
    const page = F.q('[data-page]');
    F.follow(Own, () => { entries = null; if (tab === 'look') render(); });
    F.follow(Chars, () => { if (tab === 'chars') render(); });
    F.follow(Notes, () => { if (tab === 'notes') render(); });

    function keep() {
      sc[tab + (tab === 'look' ? (lk.open ? ':e' : ':l') : '')] = page.scrollTop;
      const list = F.q('.dn-list-pane'); if (list) sc[tab + ':pane'] = list.scrollTop;
      P.set('sc', sc); P.set('lk', lk); P.set('fight', fight); P.set('tab', tab);
    }
    function go(t) {
      if (t === tab) { if (t === 'look' && lk.open) { lk.open = ''; render(); } return; }
      keep(); tab = t; P.set('tab', t); F.play('tap'); render(true);
    }
    function back() {
      if (diceCard && diceCard.isConnected) { hideRoll(); return true; }
      if (tab === 'look' && lk.open && !wasSplit) { lk.open = ''; render(); return true; }
      if (tab === 'chars' && (P.chOpen || P.draft && P.draft.on)) { if (P.draft && P.draft.on) { P.draft.on = 0; P.set('draft', P.draft); } else P.set('chOpen', ''); render(); return true; }
      if (tab === 'notes' && P.ntOpen) { P.set('ntOpen', ''); render(); return true; }
      return false;
    }
    F.on(F.q('.dn-tabs'), 'click', e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });

    // ---- the edition's data, then the page
    function withData(e) {
      if (D && D.ed === e) return Promise.resolve(D);
      return need(e).then(d => { if (e === ed) { D = d; entries = null; idx = null; } return d; });
    }
    function index() {
      if (!entries) { entries = entriesOf(D, Own.state.rows.filter(x => x.d)); idx = makeIndex(entries); }
      return idx;
    }
    let token = 0;
    function render(fresh) {
      F.qa('.dn-tabs [data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.setAttribute('aria-pressed', on); b.setAttribute('aria-selected', on); });
      F.root.dataset.tab = tab;
      const my = ++token;
      if (!D || D.ed !== ed) {
        page.innerHTML = '<div class="ck-empty dn-wait">' + ico('book') + '<span>Opening the ' + EDN[ed] + ' rules…</span></div>';
        withData(ed).then(() => { if (my === token && F.open) render(fresh); }, () => { if (my === token) page.innerHTML = '<div class="ck-empty">' + ico('info') + '<b>The rules could not be loaded</b><button type="button" class="ck-b" data-act="retry">Try again</button></div>'; });
        return;
      }
      page.classList.toggle('dn-pad', tab !== 'look');
      if (tab === 'look') renderLook(fresh);
      else if (tab === 'chars') renderChars(fresh);
      else if (tab === 'notes') renderNotes(fresh);
      else renderDM(fresh);
    }
    function restoreScroll(key, node) { const n = node || page, v = sc[key]; n.scrollTop = v || 0; }

    // ---- what is shared: text of entries, with links and rolls
    function linker(opts) {
      const spellBy = D.spellBy, condOn = !opts || opts.conds !== false;
      return h => h.split(/(<[^>]+>)/).map((part, i, all) => {
        if (part[0] === '<') return part;
        const prev = all[i - 1] || '';
        if (/^<(button|a)\b/.test(prev)) return part;
        if (prev === '<i>' && spellBy.has(part.toLowerCase())) return '<button type="button" class="dn-l" data-go="spell:' + esc(spellBy.get(part.toLowerCase()).n) + '">' + part + '</button>';
        if (opts && opts.list) part = part.replace(/(^|: |, |; )([A-Za-z][A-Za-z' /-]+?)(?=$|,|;| \(|\*)/g, (m, a, n) => { const s = spellBy.get(n.trim().toLowerCase()); return s ? a + '<button type="button" class="dn-l" data-go="spell:' + esc(s.n) + '">' + n + '</button>' : m; });
        if (condOn) part = part.replace(COND_RE, (m, n) => '<button type="button" class="dn-l dn-c" data-go="rule:' + cap(n.toLowerCase()) + '">' + m + '</button>');
        return part;
      }).join('');
    }
    // md() with this edition's links; spell lists in stat blocks link every name
    function text(x, opts) {
      const ctx = { metric: !!P.metric, link: linker(opts) };
      return md(String(x || '').split('\n').map(l => l).join('\n'), Object.assign(ctx, { linkList: linker(Object.assign({}, opts, { list: true })) }));
    }

    // ---- the dice: a short roll drawn in code, then the numbers
    let diceCard = null, diceLoop = null;
    const hist = Array.isArray(P.hist) ? P.hist.filter(h => isObj(h) && typeof h.f === 'string').slice(0, 40) : [];
    function rollIt(f, o) {
      F.coach.done();
      o = o || {};
      const adv = o.adv != null ? o.adv : 0;
      const formula = o.crit ? critOf(f) : f;
      const r = roll(formula, Math.random, { adv });
      if (!r) { F.flash('Not a roll: ' + f); return null; }
      hist.unshift({ f: formula, t: r.total, w: o.what || '', d: diceText(r), at: Date.now(), c: r.crit ? 1 : r.fumble ? -1 : 0 }); hist.length = Math.min(hist.length, 40); P.set('hist', hist);
      showRoll(r, Object.assign({}, o, { f }));
      return r;
    }
    function hideRoll() { if (diceLoop) diceLoop.stop(); if (diceCard) { const c = diceCard; diceCard = null; c.classList.add('out'); F.later(() => c.remove(), 160); } }
    function showRoll(r, o) {
      if (diceLoop) diceLoop.stop();
      if (diceCard) diceCard.remove();
      const card = diceCard = el('div', { class: 'dn-roll', role: 'status' });
      const mode = P.anim, dur = K.still() || mode === 'off' ? 0 : mode === 'quick' ? 260 : 820;
      const kept = r.terms.reduce((n, t) => n + t.n, 0), drawn = Math.min(kept, 10);
      const head = (o.what ? '<b class="dn-rw">' + esc(o.what) + '</b>' : '') + (r.adv ? '<span class="dn-rtag">' + (r.adv > 0 ? 'Advantage' : 'Disadvantage') + '</span>' : '') + (o.crit ? '<span class="dn-rtag">Critical damage</span>' : '');
      const sum = esc(r.f.replace(/([+-])/g, ' $1 ').replace(/-/g, '−').replace(/\s+/g, ' ').trim());
      const verdict = o.dc ? (r.total >= o.dc ? '<span class="dn-ok">' + ico('check') + 'Success against DC ' + o.dc + '</span>' : '<span class="dn-bad">' + ico('x') + 'Failure against DC ' + o.dc + '</span>') : '';
      const crit = r.crit ? '<span class="dn-crit">' + ico('starred') + 'Natural 20</span>' : r.fumble ? '<span class="dn-fum">' + ico('x') + 'Natural 1</span>' : '';
      card.innerHTML = '<div class="dn-rhead">' + head + '<button type="button" class="dn-rx" aria-label="Close">' + ico('x') + '</button></div>' +
        (drawn ? '<canvas class="dn-rc" aria-hidden="true"></canvas>' : '') +
        '<div class="dn-rline"><span class="dn-rf">' + sum + '</span><span class="dn-req">=</span><b class="dn-rt">' + r.total + '</b></div>' +
        '<div class="dn-rd">' + esc(diceText(r)) + '</div>' + (crit || verdict ? '<div class="dn-rv">' + crit + verdict + '</div>' : '') +
        '<div class="dn-racts"></div>';
      const acts = card.querySelector('.dn-racts');
      const btn = (label, fn, cls) => { const b = el('button', { type: 'button', class: 'ck-b sm' + (cls ? ' ' + cls : ''), html: label }); b.addEventListener('click', fn); acts.append(b); };
      if (r.nat != null || /d20/.test(o.f)) {
        btn('Adv', () => rollIt(o.f, Object.assign({}, o, { adv: 1, crit: 0 })), r.adv > 0 ? 'soft' : '');
        btn('Dis', () => rollIt(o.f, Object.assign({}, o, { adv: -1, crit: 0 })), r.adv < 0 ? 'soft' : '');
      }
      (o.dmg || []).forEach(d => btn((r.crit ? 'Crit ' : 'Damage ') + esc(d.replace(/-/g, '−')), () => rollIt(d, { what: (o.what || 'Damage').replace(/ · .*$/, '') + ' · damage', crit: r.crit ? 1 : 0 }), 'go'));
      btn(ico('refresh') + '<span>Again</span>', () => rollIt(o.f, Object.assign({}, o, { crit: o.crit })));
      card.querySelector('.dn-rx').addEventListener('click', hideRoll);
      F.root.append(card);
      F.play('roll');
      F.say((o.what ? o.what + ': ' : '') + r.f + ' = ' + r.total + (r.crit ? ', natural 20' : r.fumble ? ', natural 1' : ''));
      const cv = card.querySelector('canvas');
      if (!cv) { land(); return; }
      const C = F.canvas(cv), dice = [];
      r.terms.forEach(t => t.rolls.forEach((v, j) => { if (dice.length < drawn) dice.push({ s: t.s, v, drop: !t.kept.includes(j), x0: Math.random() }); }));
      const W = Math.max(120, card.clientWidth - 24), H = 58; C.size(W, H);
      const step = Math.min(56, (W - 8) / dice.length);
      let t = 0;
      const draw = k => {
        const g = C.clear(), col = getComputedStyle(F.root);
        const ink = col.getPropertyValue('--text').trim() || '#222', face = col.getPropertyValue('--surface').trim() || '#fff', line = col.getPropertyValue('--dn-red').trim() || '#8a1c1c';
        dice.forEach((d, i) => {
          const e = 1 - Math.pow(1 - k, 3), cx = 4 + step * i + step / 2, x = cx - (1 - e) * (W * 0.5 + d.x0 * 40), y = H / 2 - Math.abs(Math.sin(e * Math.PI * 2.2)) * (1 - e) * 16;
          const rot = (1 - e) * (6 + d.x0 * 6), v = k >= 1 ? d.v : 1 + Math.floor(Math.random() * d.s);
          diePath(g, d.s, x, y, Math.min(24, step * 0.44), rot);
          g.fillStyle = face; g.fill(); g.lineWidth = 1.6; g.strokeStyle = d.drop && k >= 1 ? K.alpha(ink, 0.35) : line; g.stroke();
          g.fillStyle = d.drop && k >= 1 ? K.alpha(ink, 0.4) : ink; g.font = '700 ' + (d.s === 100 ? 12 : 15) + 'px ' + (col.getPropertyValue('--font-body') || 'sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(v), x, y + (d.s === 4 ? 3 : 1));
          if (d.drop && k >= 1) { g.strokeStyle = K.alpha(ink, 0.5); g.beginPath(); g.moveTo(x - 12, y + 12); g.lineTo(x + 12, y - 12); g.stroke(); }
        });
      };
      function land() { card.classList.add('done'); if (r.crit) F.play('star'); else if (r.fumble) F.play('bad'); else F.play('thud'); }
      if (!dur) { draw(1); land(); return; }
      card.classList.add('rolling');
      diceLoop = F.loop(dt => { t += dt * 1000; const k = Math.min(1, t / dur); draw(k); if (k >= 1) { diceLoop.stop(); card.classList.remove('rolling'); land(); } });
    }
    function diePath(g, s, x, y, r, rot) {
      const n = { 4: 3, 6: 4, 8: 4, 10: 5, 12: 5, 20: 6, 100: 5 }[s] || 6, a0 = rot + (s === 6 ? Math.PI / 4 : -Math.PI / 2);
      g.beginPath();
      for (let i = 0; i < n; i++) { const a = a0 + i * 2 * Math.PI / n, rr = s === 10 && i % 2 ? r * 0.8 : r * (s === 8 ? 1.05 : 1); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr * (s === 8 ? 1.2 : 1)); }
      g.closePath();
    }
    // a tap on something that rolls, anywhere in the widget
    F.on(F.root, 'click', e => {
      const b = e.target.closest('[data-roll], [data-dc], [data-go]');
      if (!b || !F.root.contains(b)) return;
      if (b.dataset.go) { e.preventDefault(); openKey(b.dataset.go, b); return; }
      if (b.dataset.dc) { rollIt('1d20', { what: 'Against DC ' + b.dataset.dc, dc: +b.dataset.dc }); return; }
      const block = b.closest('p, li, .dn-act, tr, .dn-rowroll'), what = b.dataset.what || whatOf(b, block);
      const dmg = b.classList.contains('hit') && block ? [...block.querySelectorAll('.dn-r.dmg, .dn-r.dice')].map(x => x.dataset.roll) : [];
      rollIt(b.dataset.roll, { what, dmg });
    });
    function whatOf(b, block) {
      if (b.dataset.label) return b.dataset.label;
      const t = block && block.querySelector('b, strong');
      const title = F.q('.dn-entry h2');
      return (t ? t.textContent.replace(/[.:]\s*$/, '') : '') || (title ? title.textContent : '');
    }

    // ---- the dice roller
    function diceSheet() {
      const node = el('div', { class: 'dn-dice' });
      node.innerHTML = '<div class="dn-dq">' + [4, 6, 8, 10, 12, 20, 100].map(s => '<button type="button" class="ck-b" data-d="' + s + '">d' + s + '</button>').join('') + '</div>' +
        '<div class="dn-df"><input class="ck-in" inputmode="text" autocomplete="off" spellcheck="false" placeholder="2d6+3, 4d6kh3, d20+5" aria-label="Formula"><button type="button" class="ck-b go" data-roll-f>' + ico('dice') + '<span>Roll</span></button></div>' +
        '<div class="dn-dadv"></div><div class="dn-dh"></div>';
      const inp = node.querySelector('input');
      const advSeg = K.seg({ options: [[-1, 'Disadvantage'], [0, 'Normal'], [1, 'Advantage']], value: P.adv | 0, label: 'Advantage', onChange: v => P.set('adv', v) });
      node.querySelector('.dn-dadv').append(advSeg);
      const fill = () => {
        node.querySelector('.dn-dh').innerHTML = hist.length ? '<div class="ck-k">History</div><div class="ck-list">' + hist.slice(0, 20).map((h, i) => '<button type="button" class="ck-row dn-hrow" data-h="' + i + '"><span class="main"><span>' + (h.w ? '<b>' + esc(h.w) + '</b> · ' : '') + esc(h.f) + '</span><span class="sub">' + esc(h.d) + ' · ' + esc(K.ago(h.at)) + '</span></span><b class="dn-ht">' + (h.c > 0 ? '★ ' : '') + h.t + '</b></button>').join('') + '</div>' : '';
      };
      fill();
      const go2 = f => { if (!parseDice(f)) { F.flash('Try a formula like 2d6+3'); return; } s.close(); rollIt(f, { adv: P.adv | 0, what: '' }); };
      node.addEventListener('click', e => {
        const d = e.target.closest('[data-d]'), h = e.target.closest('[data-h]');
        if (d) { go2('1d' + d.dataset.d); return; }
        if (h) { go2(hist[+h.dataset.h].f); return; }
        if (e.target.closest('[data-roll-f]')) go2(inp.value.trim() || '1d20');
      });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go2(inp.value.trim() || '1d20'); } });
      const s = F.sheet({ title: 'Dice', node });
      if (!F.touch) inp.focus();
    }

    // ---- settings
    function settings() {
      const node = el('div', { class: 'dn-set' });
      const row = (label, ctl) => { const r = el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, label), ctl]); node.append(r); };
      row('Edition', K.seg({ options: [['14', '2014 (SRD 5.1)'], ['24', '2024 (SRD 5.2.1)']], value: ed, label: 'Edition', onChange: v => setEd(v) }));
      row('Distances', K.seg({ options: [[0, 'Feet'], [1, 'Meters']], value: P.metric ? 1 : 0, label: 'Distances', onChange: v => { P.set('metric', v); render(); } }));
      row('Dice', K.seg({ options: [['full', 'Rolling'], ['quick', 'Quick'], ['off', 'Numbers']], value: P.anim, label: 'Dice', onChange: v => P.set('anim', v) }));
      node.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => F.setSound(on) }));
      node.append(K.toggle({ label: 'Larger text', value: !!P.big, onChange: on => { P.set('big', on ? 1 : 0); F.root.classList.toggle('dn-big', on); } }));
      const over = el('button', { type: 'button', class: 'ck-b no full', html: ico('restart') + '<span>Start over</span>' });
      over.addEventListener('click', () => F.confirm({ title: 'Start over?', text: 'Characters, notes, your own entries, the fight and the settings of this widget are removed on all devices.', ok: 'Start over', no: true }).then(yes => { if (yes) startOver(); }));
      node.append(over);
      F.sheet({ title: 'Settings', node });
    }
    function setEd(v) {
      if (v === ed) return;
      keep(); ed = v; P.set('ed', v); lk.open = ''; D = null; entries = null; idx = null; render(true);
    }
    function startOver() {
      const now = Date.now(), wipe = S => { const g = Object.assign({}, S.state.gone); S.state.rows.forEach(r => { g[r.id] = now; }); S.state = { rows: [], gone: g }; S.save(); };
      wipe(Own); wipe(Chars); wipe(Notes);
      ['recent', 'hist', 'enc', 'tblLast'].forEach(k => P.set(k, []));
      ['fight', 'lk', 'draft', 'timer', 'sc'].forEach(k => P.set(k, null));
      P.set('chOpen', ''); P.set('ntOpen', ''); P.set('ntCamp', ''); P.set('tab', 'look');
      fight = { round: 1, turn: 0, list: [], on: 0 }; hist.length = 0;
      Object.assign(lk, { q: '', kind: 'all', open: '', f: {} }); Object.keys(sc).forEach(k => delete sc[k]);
      tab = 'look'; entries = null; F.unsheet(); render(true); F.flash('A fresh start');
    }
    function license() {
      F.sheet({ title: 'License', html: '<div class="ck-help">' + LICENSE.map(t => '<p>' + esc(t) + '</p>').join('') + '<p>The random tables are written for this widget.</p></div>', buttons: [{ label: 'Done', go: true }] });
    }
    // into the note that is open in the editor
    function insert(textMd) {
      const ed2 = Cade.editor;
      if (!ed2 || !ed2.state || ed2.state.readOnly) { K.copy(textMd, 'Copied'); return; }
      ed2.dispatch(ed2.state.replaceSelection(textMd), { userEvent: 'input', scrollIntoView: true });
      K.toast('Put into the note', 'success', 1400);
    }
    // =====================================================================
    // Look up
    // =====================================================================
    const KINDS2 = [['all', 'All'], ['spell', 'Spells'], ['beast', 'Creatures'], ['magic', 'Magic items'], ['gear', 'Equipment'], ['rule', 'Rules'], ['opt', 'Classes & more'], ['mine', 'Mine']];
    const favs = () => Own.state.rows.filter(r => r.fav).map(r => r.fav);
    const isFav = key => favs().includes(ed + '|' + key);
    function resolve(key) {
      index();
      let e = entries.find(x => x.key === key);
      if (e) return e;
      const i = key.indexOf(':'), k = key.slice(0, i), n = key.slice(i + 1).toLowerCase();
      return entries.find(x => x.k === k && x.g === 'cond' && x.n.toLowerCase() === n) || entries.find(x => x.k === k && x.n.toLowerCase() === n) || entries.find(x => x.n.toLowerCase() === n) || null;
    }
    function filterOf(kind) {
      const f = lk.f[kind] || {};
      if (kind === 'spell') return x => (!f.l || !f.l.length || f.l.includes(x.o.l)) && (!f.s || !f.s.length || f.s.includes(x.o.s)) && (!f.c || !f.c.length || f.c.some(c => x.o.c.includes(c))) &&
        (!f.conc || /^Concentration/i.test(x.o.d)) && (!f.rit || x.o.ri) && (!f.t || !f.t.length || f.t.includes(castKind(x.o.t)));
      if (kind === 'beast') return x => (f.lo == null || f.lo === '' || x.o.cr >= +f.lo) && (f.hi == null || f.hi === '' || x.o.cr <= +f.hi) && (!f.tp || !f.tp.length || f.tp.includes(x.o.tp)) && (!f.sz || !f.sz.length || f.sz.includes(x.o.sz)) && (!f.env || !f.env.length || (x.o.env || []).some(e => f.env.includes(e)));
      if (kind === 'magic') return x => (!f.r || !f.r.length || f.r.includes(x.o.r)) && (!f.at || (f.at === 'yes' ? !!x.o.at : !x.o.at)) && (!f.c || !f.c.length || f.c.includes(x.o.c)) && (!f.var || !/\((?:\+\d|[A-Z][a-z]+(?: [A-Z][a-z]+)*)\)$/.test(x.n) || /^Potion|^Ammunition/.test(x.n));
      return null;
    }
    const castKind = t => (/^1 action$|^Action$/i.test(t) ? 'Action' : /bonus/i.test(t) ? 'Bonus Action' : /reaction/i.test(t) ? 'Reaction' : 'Longer');
    const filterCount = kind => { const f = lk.f[kind] || {}; return Object.keys(f).reduce((n, k) => n + (Array.isArray(f[k]) ? f[k].length : f[k] !== '' && f[k] != null && f[k] !== 0 ? 1 : 0), 0); };
    function results() {
      const kind = lk.kind, f = filterOf(kind), fav = favs();
      const want = kind === 'all' ? null : kind === 'mine' ? (x => !!x.own || fav.includes(ed + '|' + x.key)) : (x => x.k === kind && (!f || f(x)));
      let list = search(index(), lk.q, want, 300);
      if (!lk.q.trim()) list = list.slice().sort((a, b) => (kind === 'beast' && (lk.f.beast || {}).byCr ? a.o.cr - b.o.cr : 0) || (kind === 'spell' && (lk.f.spell || {}).byLv ? a.o.l - b.o.l : 0) || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0));
      if (kind === 'all' && !lk.q.trim()) return [];
      return list;
    }
    const rowHTML = (x, showKind) => '<button type="button" class="ck-row dn-hit' + (x.key === lk.open ? ' on' : '') + '" data-open="' + esc(x.key) + '"' + (x.key === lk.open ? ' aria-current="true"' : '') + '><span class="main"><span class="dn-n">' + esc(x.n) + (x.own ? ' <span class="dn-tag">Mine</span>' : '') + '</span><span class="sub ck-cut">' + esc(x.sub) + '</span></span>' + (showKind ? '<span class="dn-kind">' + esc(x.k === 'beast' ? 'CR ' + crText(x.o.cr) : x.k === 'spell' ? (x.o.l ? 'Lv ' + x.o.l : 'Cantrip') : KIND[x.k].split(' ')[0]) + '</span>' : '') + '</button>';
    let shown = 120;
    function listHTML() {
      const q = lk.q.trim(), kind = lk.kind;
      if (kind === 'all' && !q) {
        const rec = (Array.isArray(P.recent) ? P.recent : []).filter(r => r.startsWith(ed + '|')).map(r => resolve(r.slice(3))).filter(Boolean).slice(0, 8);
        const fv = favs().filter(r => r.startsWith(ed + '|')).map(r => resolve(r.slice(3))).filter(Boolean);
        const count = k => entries.filter(x => x.k === k).length;
        return (fv.length ? '<div class="dn-sec">' + ico('starred') + 'Favorites</div><div class="ck-list">' + fv.map(x => rowHTML(x, true)).join('') + '</div>' : '') +
          (rec.length ? '<div class="dn-sec">' + ico('clock') + 'Last seen</div><div class="ck-list">' + rec.map(x => rowHTML(x, true)).join('') + '</div>' : '') +
          '<div class="dn-sec">' + ico('book') + 'The ' + EDN[ed] + ' rules</div><div class="dn-browse">' +
          [['spell', 'Spells', 'flame'], ['beast', 'Creatures', 'eye'], ['magic', 'Magic items', 'star'], ['gear', 'Equipment', 'bag'], ['rule', 'Rules', 'book'], ['opt', 'Classes & more', 'user']].map(b => '<button type="button" class="dn-card" data-kind="' + b[0] + '">' + ico(b[2]) + '<b>' + b[1] + '</b><span>' + K.num(count(b[0])) + '</span></button>').join('') + '</div>' +
          '<div class="dn-sec">' + ico('edit') + 'Your own entries</div><div class="ck-btns dn-newown"><button type="button" class="ck-b" data-own="spell">' + ico('plus') + '<span>Spell</span></button><button type="button" class="ck-b" data-own="beast">' + ico('plus') + '<span>Creature</span></button><button type="button" class="ck-b" data-own="magic">' + ico('plus') + '<span>Item</span></button></div>';
      }
      const list = results();
      if (!list.length) return '<div class="ck-empty">' + ico('search') + '<b>Nothing found</b><span>' + (filterCount(kind) ? 'Some filters are on.' : 'Try fewer letters.') + '</span></div>';
      const head = '<div class="dn-count">' + K.plural(list.length, 'result') + (list.length >= 300 ? '+' : '') + '</div>';
      return head + '<div class="ck-list">' + list.slice(0, shown).map(x => rowHTML(x, kind === 'all' || kind === 'mine')).join('') + '</div>' + (list.length > shown ? '<button type="button" class="ck-b full dn-more" data-more>Show more</button>' : '');
    }
    function lookTop() {
      const fc = filterCount(lk.kind), hasF = ['spell', 'beast', 'magic'].includes(lk.kind);
      return '<div class="dn-look-top"><div class="dn-search">' + ico('search') + '<input class="ck-in" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Search ' + EDN[ed] + ' spells, creatures, rules" aria-label="Search" value="' + esc(lk.q) + '"></div>' +
        (hasF ? '<button type="button" class="ck-b sq dn-fb" data-act="filters" aria-label="Filters"' + (fc ? ' aria-pressed="true"' : '') + '>' + ico('filter') + (fc ? '<sup>' + fc + '</sup>' : '') + '</button>' : '') +
        '<button type="button" class="ck-b dn-edb" data-act="edition" aria-label="Edition ' + EDN[ed] + ', switch">' + EDN[ed] + '</button></div>' +
        '<div class="ck-chips line dn-kinds">' + KINDS2.map(k => '<button type="button" class="ck-chip" data-kind="' + k[0] + '" aria-pressed="' + (lk.kind === k[0]) + '">' + k[1] + '</button>').join('') + '</div>';
    }
    function renderLook(fresh) {
      index();
      if (lk.open && !resolve(lk.open)) lk.open = '';
      shown = 120;
      const split = wasSplit;
      page.classList.toggle('dn-two', split);
      if (split) {
        page.innerHTML = '<div class="dn-list-pane">' + lookTop() + '<div class="dn-results">' + listHTML() + '</div></div><div class="dn-entry-pane">' + (lk.open ? entryView(resolve(lk.open)) : emptyEntry()) + '</div>';
        restoreScroll('look:pane', F.q('.dn-list-pane'));
        const ep = F.q('.dn-entry-pane'); if (ep) ep.scrollTop = fresh ? sc['look:e'] || 0 : 0;
      } else if (lk.open) {
        page.innerHTML = entryView(resolve(lk.open));
        page.scrollTop = fresh ? sc['look:e'] || 0 : 0;
      } else {
        page.innerHTML = lookTop() + '<div class="dn-results">' + listHTML() + '</div>';
        restoreScroll('look:l');
      }
      wireLook();
      if (lk.open) F.coach('Tap any number in an entry to roll it');
    }
    function emptyEntry() { return '<div class="ck-empty">' + ico('book') + '<span>Pick an entry on the left, or search above.</span></div>'; }
    function refreshList() {
      const r = F.q('.dn-results'); if (!r) return;
      r.innerHTML = listHTML();
      const top = F.q('.dn-look-top .dn-fb'); if (top) { const fc = filterCount(lk.kind); top.setAttribute('aria-pressed', !!fc); top.innerHTML = ico('filter') + (fc ? '<sup>' + fc + '</sup>' : ''); }
      F.qa('.dn-kinds [data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === lk.kind));
    }
    let typing = 0;
    function wireLook() {
      const inp = F.q('.dn-search input');
      if (inp) {
        inp.addEventListener('input', () => { lk.q = inp.value; shown = 120; if (!typing) typing = F.later(() => { typing = 0; refreshList(); const sp = wasSplit ? F.q('.dn-list-pane') : page; if (sp) sp.scrollTop = 0; }); });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const first = F.q('.dn-results [data-open]'); if (first) { e.preventDefault(); openEntry(first.dataset.open); } } if (e.key === 'ArrowDown') { const first = F.q('.dn-results [data-open]'); if (first) { e.preventDefault(); first.focus(); } } });
      }
    }
    F.on(page, 'click', e => {
      if (tab !== 'look') return;
      const t = e.target;
      const o = t.closest('[data-open]'); if (o) { openEntry(o.dataset.open); return; }
      const k = t.closest('[data-kind]'); if (k) { lk.kind = k.dataset.kind; shown = 120; refreshList(); const top = F.q('.dn-look-top'); if (top) { const fresh2 = el('div', { html: lookTop() }); top.replaceWith(fresh2.firstChild); F.q('.dn-kinds').replaceWith(fresh2.firstChild); wireLook(); } F.play('tap'); return; }
      if (t.closest('[data-more]')) { shown += 200; refreshList(); return; }
      const ow = t.closest('[data-own]'); if (ow) { ownEditor(ow.dataset.own, null, null); return; }
      const a = t.closest('[data-ea]'); if (a) { entryAct(a.dataset.ea, a); return; }
    });
    F.on(page, 'keydown', e => {
      if (tab !== 'look') return;
      const row = e.target.closest && e.target.closest('[data-open]');
      if (row && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); e.stopPropagation(); const all = F.qa('.dn-results [data-open]'), i = all.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1); if (all[i]) all[i].focus(); else if (i < 0) { const s = F.q('.dn-search input'); if (s) s.focus(); } }
    });
    F.acts({
      retry: () => { DB[ed] = null; render(true); },
      filters: () => filterSheet(),
      edition: () => setEd(ed === '24' ? '14' : '24')
    });
    function openEntry(key, from) {
      const e = resolve(key); if (!e) return;
      if (lk.open && lk.open !== e.key && from) { lk.trail = (lk.trail || []).concat(lk.open).slice(-12); } else if (!from) lk.trail = [];
      lk.open = e.key;
      const r = (Array.isArray(P.recent) ? P.recent : []).filter(x => x !== ed + '|' + e.key); r.unshift(ed + '|' + e.key); P.set('recent', r.slice(0, 30));
      F.coach('Tap any number in an entry to roll it');
      if (wasSplit) {
        F.qa('.dn-results .dn-hit').forEach(b => { const on = b.dataset.open === e.key; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
        const ep = F.q('.dn-entry-pane'); ep.innerHTML = entryView(e); ep.scrollTop = 0;
      } else { keep(); page.innerHTML = entryView(e); page.scrollTop = 0; }
      F.play('flip');
    }
    // a link from anywhere: in Look up it opens there; elsewhere in a sheet, so nothing is lost
    function openKey(key, btn) {
      const e = resolve(key);
      if (!e) { F.flash('Not in the ' + EDN[ed] + ' rules'); return; }
      const inSheet = btn && btn.closest('.ck-sheet');
      if (tab === 'look' && !inSheet) { openEntry(e.key, true); return; }
      F.sheet({ title: KIND[e.k], html: '<div class="dn-entry dn-insheet">' + article(e) + '</div>', full: !F.touch ? false : true, cls: 'dn-esheet' });
    }

    // ---- one entry, set like a book
    function entryView(e) {
      if (!e) return emptyEntry();
      const fav = isFav(e.key), trail = (lk.trail || []).length;
      const bar = '<div class="dn-ebar">' + (!wasSplit || trail ? '<button type="button" class="ck-b bare dn-back" data-ea="back">' + ico('prev') + '<span>' + (trail ? 'Back' : 'All') + '</span></button>' : '') +
        '<span class="dn-ek">' + esc(KIND[e.k]) + ' · ' + EDN[ed] + (e.own ? ' · mine' : '') + '</span>' +
        '<button type="button" class="ck-b sq bare" data-ea="fav" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Remove from favorites' : 'Add to favorites') + '">' + ico(fav ? 'starred' : 'star') + '</button>' +
        '<button type="button" class="ck-b sq bare" data-ea="more" aria-label="More for this entry">' + ico('more') + '</button></div>';
      return '<div class="dn-entry">' + bar + article(e) + '</div>';
    }
    function article(e) {
      const o = e.o, k = e.k;
      if (k === 'spell') return spellHTML(o);
      if (k === 'beast') return beastHTML(o);
      if (k === 'magic') return '<article class="dn-book"><h2>' + esc(o.n) + '</h2><p class="dn-meta"><i>' + esc(o.c + ', ' + o.r.toLowerCase() + (o.at ? ' (requires attunement' + (typeof o.at === 'string' && o.at.length > 1 && !/^requires attunement$/i.test(o.at) ? ' ' + o.at.replace(/^\(?requires attunement\s*/i, '').replace(/\)$/, '') : '') + ')' : '')) + '</i></p><hr class="dn-rule">' + text(o.x != null && typeof o.x === 'number' ? D.M.texts[o.x] : o.x) + '</article>';
      if (k === 'gear') return gearHTML(e);
      if (k === 'rule') return ruleHTML(e);
      return optHTML(e);
    }
    function spellHTML(s) {
      const meta = D.ed === '14' || s.e14 ? (s.l ? ORD(s.l) + '-level ' + s.s.toLowerCase() : s.s.toLowerCase() + ' cantrip') + (s.ri ? ' (ritual)' : '') : (s.l ? 'Level ' + s.l + ' ' + s.s : s.s + ' Cantrip') + ' (' + s.c.join(', ') + ')';
      const row = (n, v) => '<div><dt>' + n + '</dt><dd>' + inline(v, { metric: !!P.metric, link: linker() }) + '</dd></div>';
      return '<article class="dn-book"><h2>' + esc(s.n) + '</h2><p class="dn-meta"><i>' + esc(meta) + '</i></p><dl class="dn-props">' + row('Casting Time', s.t + (s.ri && ed === '24' ? ' or Ritual' : '')) + row('Range', s.r) + row('Components', s.m) + row('Duration', s.d) + '</dl><hr class="dn-rule">' +
        text(s.x) + (s.h ? '<p><b><i>' + (ed === '14' ? 'At Higher Levels.' : (s.l ? 'Using a Higher-Level Spell Slot.' : 'Cantrip Upgrade.')) + '</i></b> ' + inline(s.h, { metric: !!P.metric, link: linker() }) + '</p>' : '') +
        (ed === '14' ? '<p class="dn-foot">' + esc(s.c.join(', ')) + '</p>' : '') + '</article>';
    }
    // the 2024 stat blocks set their labels in italics, as the book does
    const labels = x => x.replace(/^([A-Z][a-z]+ Saving Throw):/, '*$1:*').replace(/(^|[.:] )(Hit or Miss|Hit|Miss|Failure or Success|First Failure|Second Failure|Failure|Success|Trigger|Response):/g, '$1*$2:*');
    function beastHTML(b) {
      const m = b.ab.map(mod), pb = pbCR(b.cr), saveOf = a => (b.sv && b.sv[a] != null && b.sv[a] !== m[AB.indexOf(a)] ? b.sv[a] : null);
      const rb = (f, label, what) => '<button type="button" class="dn-r" data-roll="' + esc(f) + '" data-label="' + esc(b.n + ' · ' + what) + '">' + label + '</button>';
      const line = (n, v) => (v ? '<p class="dn-l1"><b>' + n + '</b> ' + v + '</p>' : '');
      const two4 = ed === '24' && !b.e14;
      const abil = '<table class="dn-abil' + (two4 ? ' w' : '') + '"><thead><tr>' + (two4 ? '<th></th><th></th><th>Mod</th><th>Save</th><th></th><th></th><th>Mod</th><th>Save</th>' : AB.map(a => '<th>' + a.toUpperCase() + '</th>').join('')) + '</tr></thead><tbody>' +
        (two4 ? [0, 1, 2].map(r => '<tr>' + [r, r + 3].map(i => { const a = AB[i], sv = b.sv && b.sv[a] != null && b.sv[a] !== 0 ? b.sv[a] : m[i]; return '<th>' + a.toUpperCase().slice(0, 1) + a.slice(1) + '</th><td>' + b.ab[i] + '</td><td>' + rb('1d20' + (m[i] < 0 ? m[i] : '+' + m[i]), sg(m[i]), ABN[a] + ' check') + '</td><td>' + rb('1d20' + (sv < 0 ? sv : '+' + sv), sg(sv), ABN[a] + ' save') + '</td>'; }).join('') + '</tr>').join('')
          : '<tr>' + AB.map((a, i) => '<td>' + b.ab[i] + ' (' + rb('1d20' + (m[i] < 0 ? m[i] : '+' + m[i]), sg(m[i]), ABN[a] + ' check') + ')</td>').join('') + '</tr>') + '</tbody></table>';
      const saves = !two4 && b.sv ? AB.filter(a => saveOf(a) != null).map(a => rb('1d20' + (saveOf(a) < 0 ? saveOf(a) : '+' + saveOf(a)), cap(a) + ' ' + sg(saveOf(a)), ABN[a] + ' save')).join(', ') : '';
      const skills = b.sk ? Object.keys(b.sk).map(s => rb('1d20' + (b.sk[s] < 0 ? b.sk[s] : '+' + b.sk[s]), esc(s.replace(/(^|_| )(\w)/g, (x, p, c) => (p ? ' ' : '') + c.toUpperCase())) + ' ' + sg(b.sk[s]), cap(s))).join(', ') : '';
      const u = v => esc(P.metric ? units(v, true) : v);
      const acts = (title, list, pre) => (list && list.length ? (title ? '<h3>' + title + '</h3>' : '') + (pre ? '<p class="dn-pre">' + esc(pre) + '</p>' : '') + list.map(([n, x]) => '<div class="dn-act">' + text('***' + n.replace(/\*/g, '') + '.*** ' + (two4 ? labels(x) : x), { list: true }) + '</div>').join('') : '');
      const hd = b.hd ? ' (' + rb(b.hd.replace(/\s/g, ''), esc(b.hd.replace(/([+-])/g, ' $1 ')), 'hit points') + ')' : '';
      const crLine = (b.cr != null ? crText(b.cr) + ' (' + K.num(b.xp || XP_CR[b.cr] || 0) + ' XP' + (two4 ? '; PB ' + sg(pb) : '') + ')' : '') + (!two4 ? '' : '');
      const leg = b.la && b.la.length ? (two4 ? 'Legendary Action Uses: 3. Immediately after another creature’s turn, ' + 'the ' + b.n.toLowerCase() + ' can expend a use to take one of the following actions. It regains all expended uses at the start of each of its turns.' : 'The ' + b.n.toLowerCase() + ' can take 3 legendary actions, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature’s turn. The ' + b.n.toLowerCase() + ' regains spent legendary actions at the start of its turn.') : '';
      return '<article class="dn-book dn-stat"><h2>' + esc(b.n) + '</h2><p class="dn-meta"><i>' + esc(b.sz + ' ' + b.tp + (b.sub ? ' (' + b.sub + ')' : '') + (b.al ? ', ' + b.al : '')) + '</i></p><hr class="dn-rule">' +
        (two4 ? '<p class="dn-l1"><b>AC</b> ' + b.ac + '<span class="dn-gap"></span><b>Initiative</b> ' + rb('1d20' + ((b.in != null ? b.in : m[1]) < 0 ? (b.in != null ? b.in : m[1]) : '+' + (b.in != null ? b.in : m[1])), sg(b.in != null ? b.in : m[1]) + ' (' + (10 + (b.in != null ? b.in : m[1])) + ')', 'initiative') + '</p>' : line('Armor Class', b.ac + (b.acd ? ' (' + esc(b.acd) + ')' : ''))) +
        line(two4 ? 'HP' : 'Hit Points', b.hp + hd) + line('Speed', u(b.sp)) + '<hr class="dn-rule">' + abil + '<hr class="dn-rule">' +
        line('Saving Throws', saves) + line('Skills', skills) + line(two4 ? 'Vulnerabilities' : 'Damage Vulnerabilities', esc(b.vu || '')) + line(two4 ? 'Resistances' : 'Damage Resistances', esc(b.re || '')) +
        (two4 ? line('Immunities', esc([b.im, b.ci].filter(Boolean).join('; '))) : line('Damage Immunities', esc(b.im || '')) + line('Condition Immunities', linker()(esc(b.ci || '')))) +
        line('Senses', u(b.se || '')) + line('Languages', esc(b.lg || '—')) + line(two4 ? 'CR' : 'Challenge', crLine + (two4 ? '' : '<span class="dn-gap"></span><b>Proficiency Bonus</b> ' + sg(pb))) + '<hr class="dn-rule">' +
        (b.body ? text(b.body, { list: true }) : acts(two4 ? 'Traits' : '', b.tr) + acts('Actions', b.a) + acts('Bonus Actions', b.b) + acts('Reactions', b.r) + acts('Legendary Actions', b.la, leg)) +
        (b.env && b.env.length ? '<p class="dn-foot">Found in: ' + esc(b.env.join(', ')) + '</p>' : '') + '</article>';
    }
    function gearHTML(e) {
      const o = e.o, rows = [];
      const cost = g => (g == null ? '—' : g >= 1 ? K.num(g) + ' gp' : g >= 0.1 ? K.num(Math.round(g * 10)) + ' sp' : K.num(Math.round(g * 100)) + ' cp');
      const wt = w => (w == null || w === 0 ? '—' : P.metric ? K.num(Math.round(w * 0.45 * 10) / 10) + ' kg' : K.num(w) + ' lb.');
      if (e.g === 'weapon') {
        rows.push(['Damage', rbtn(o.d, o.d, 'dice') + ' ' + esc(o.dt.toLowerCase())], ['Properties', o.p.length ? o.p.map(p => { const pn = p.replace(/ \(.*$/, ''); return '<button type="button" class="dn-l" data-go="rule:' + esc(pn) + '">' + esc(P.metric ? units(p.replace(/(\d+)\/(\d+)/, (m, a, b) => a + ' ft./' + b + ' ft.'), true) : p) + '</button>'; }).join(', ') : '—']);
        if (o.ms) rows.push(['Mastery', '<button type="button" class="dn-l" data-go="rule:' + esc(o.ms) + '">' + esc(o.ms) + '</button>']);
        rows.push(['Category', (o.simple ? 'Simple' : 'Martial') + ' ' + (o.ranged ? 'ranged' : 'melee')], ['Weight', wt(o.w)], ['Cost', cost(o.g)]);
      } else if (e.g === 'armor') {
        rows.push(['Armor Class', o.c === 'shield' ? '+2' : o.b + (o.dex ? ' + Dex modifier' + (o.cap != null ? ' (max ' + o.cap + ')' : '') : '')], ['Category', cap(o.c)]);
        if (o.str) rows.push(['Strength', 'Str ' + o.str]);
        rows.push(['Stealth', o.st ? 'Disadvantage' : '—'], ['Weight', wt(o.w)], ['Cost', cost(o.g)]);
      } else rows.push(['Category', esc(o.c || 'Service')], ['Weight', wt(o.w)], ['Cost', cost(o.g)]);
      return '<article class="dn-book"><h2>' + esc(o.n) + '</h2><dl class="dn-props">' + rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('') + '</dl>' + (o.x ? '<hr class="dn-rule">' + text(o.x) : '') + '</article>';
    }
    function ruleHTML(e) {
      const o = e.o;
      if (e.g === 'chapter') return '<article class="dn-book"><h2>' + esc(o.n) + '</h2>' + text(o.x) + o.p.map(p => '<h' + Math.min(4, Math.max(3, p[2])) + ' id="' + esc('p-' + p[0]) + '">' + esc(p[0]) + '</h' + Math.min(4, Math.max(3, p[2])) + '>' + text(p[1])).join('') + '</article>';
      const meta = e.g === 'part' ? '<p class="dn-meta"><button type="button" class="dn-l" data-go="rule:' + esc(o.of) + '">' + esc(o.of) + '</button></p>' : e.g === 'gloss' && o.tag ? '<p class="dn-meta"><i>' + esc(o.tag) + '</i></p>' : e.g === 'cond' ? '<p class="dn-meta"><i>Condition</i></p>' : '';
      return '<article class="dn-book"><h2>' + esc(o.n) + '</h2>' + meta + text(o.x, { conds: e.g !== 'cond' }) + '</article>';
    }
    function optHTML(e) {
      const o = e.o;
      if (e.g === 'class') {
        let h = '<article class="dn-book"><h2>' + esc(o.n) + '</h2>';
        if (o.of) h += '<p class="dn-meta"><i>' + esc(e.sub) + '</i></p>';
        if (o.x) h += text(o.x);
        if (o.core) h += text(o.core);
        const cols = Object.keys(o.tab || {}).filter(c => c !== 'Proficiency Bonus');
        if (!o.of && cols.length) {
          const sl = cols.filter(c => SLOTCOLS.includes(c)), oth = cols.filter(c => !SLOTCOLS.includes(c));
          h += '<h3>The ' + esc(o.n) + ' table</h3><div class="dn-tw"><table class="dn-ctab"><thead><tr><th>Lv</th><th>PB</th>' + oth.map(c => '<th>' + esc(c.replace('Unarmoed', 'Unarmored')) + '</th>').join('') + sl.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
            Array.from({ length: 20 }, (x, i) => '<tr><td>' + (i + 1) + '</td><td>+' + pbOf(i + 1) + '</td>' + oth.concat(sl).map(c => '<td>' + esc(o.tab[c][i] || '—') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
        }
        o.f.forEach(f => { h += '<h3>' + esc(f.n) + (f.lv.length ? ' <span class="dn-lv">' + (f.lv.length > 3 ? 'Levels ' + f.lv[0] + '+' : 'Level ' + f.lv.join(', ')) + '</span>' : '') + '</h3>' + text(f.x, { list: /Spell/.test(f.n) }); });
        if (!o.of) { const subs = D.R.classes.filter(x => x.of === o.id); if (subs.length) h += '<p class="dn-foot">Subclass: ' + subs.map(s => '<button type="button" class="dn-l" data-go="opt:' + esc(s.n) + '">' + esc(s.n) + '</button>').join(', ') + '</p>'; }
        return h + '</article>';
      }
      if (e.g === 'species') return '<article class="dn-book"><h2>' + esc(o.n) + '</h2><p class="dn-meta"><i>' + esc(e.sub) + '</i></p>' + (o.x ? text(o.x) : '') + o.t.map(t => text('***' + t[0] + '.*** ' + t[1])).join('') + '</article>';
      if (e.g === 'bg') return '<article class="dn-book"><h2>' + esc(o.n) + '</h2><p class="dn-meta"><i>Background</i></p>' + (o.x ? text(o.x) : '') + o.b.map(b => text('***' + b[0] + '.*** ' + b[1])).join('') + '</article>';
      return '<article class="dn-book"><h2>' + esc(o.n) + '</h2><p class="dn-meta"><i>' + esc(cap(o.t.toLowerCase()) + ' feat' + (o.pre ? ' (prerequisite: ' + o.pre + ')' : '')) + '</i></p>' + text(o.x) + (o.b.length ? '<ul>' + o.b.map(b => '<li>' + inline(b, { metric: !!P.metric, link: linker() }) + '</li>').join('') + '</ul>' : '') + '</article>';
    }

    // ---- what can be done with an entry
    function entryAct(a, btn) {
      const e = resolve(lk.open); if (!e) return;
      if (a === 'back') { const t = lk.trail || []; if (t.length) { const prev = t.pop(); lk.trail = t; lk.open = ''; openEntry(prev, false); lk.trail = t; } else { lk.open = ''; render(); } return; }
      if (a === 'fav') { toggleFav(e); btn.setAttribute('aria-pressed', isFav(e.key)); btn.innerHTML = ico(isFav(e.key) ? 'starred' : 'star'); F.play(isFav(e.key) ? 'star' : 'tap'); if (wasSplit) refreshList(); return; }
      if (a === 'more') {
        const items = [];
        if (e.k === 'beast') items.push({ label: 'Add to the fight', icon: 'plus', run: () => addMonstersSheet(e) }, { label: 'Add to the encounter', icon: 'scale', run: () => { addToEncounter(e.n, 1); F.flash('In the encounter: ' + e.n); } });
        if (e.k === 'spell' && Chars.state.rows.some(c => c.ed === ed)) items.push({ label: 'Give to a character', icon: 'user', run: () => giveSpell(e.o) });
        if (['spell', 'beast', 'magic'].includes(e.k)) items.push({ label: e.own ? 'Change' : 'Copy and change', icon: 'edit', run: () => ownEditor(e.k, e.own ? e.own : null, e.own ? null : e.o) });
        if (e.own) items.push({ label: 'Delete', icon: 'trash', danger: true, run: () => F.confirm({ title: 'Delete ' + e.n + '?', ok: 'Delete', no: true }).then(y => { if (y) { removeRow(Own, e.own.id); entries = null; lk.open = ''; render(); } }) });
        items.push('-', { label: 'Put into the note', icon: 'edit', run: () => insert(entryMd(e)) }, { label: 'Copy text', icon: 'copy', run: () => K.copy(entryMd(e), 'Copied') });
        F.menu(btn, items);
      }
    }
    function toggleFav(e) {
      const id = 'fav:' + ed + '|' + e.key, row = Own.state.rows.find(r => r.id === id);
      if (row) removeRow(Own, id);
      else { Own.state.rows.push({ id, u: Date.now(), o: 0, fav: ed + '|' + e.key }); Own.save(); }
    }
    function removeRow(S, id) { S.state.rows = S.state.rows.filter(r => r.id !== id); S.state.gone = Object.assign({}, S.state.gone, { [id]: Date.now() }); S.save(); }
    function putRow(S, row) { row.u = Date.now(); const i = S.state.rows.findIndex(r => r.id === row.id); if (i >= 0) S.state.rows[i] = row; else S.state.rows.push(row); S.save(); }
    // an entry as plain text with markdown, for a note
    function entryMd(e) {
      const tmp = el('div', { html: article(e) });
      tmp.querySelectorAll('h2').forEach(h => { h.textContent = '## ' + h.textContent + '\n'; });
      tmp.querySelectorAll('h3, h4').forEach(h => { h.textContent = '\n### ' + h.textContent + '\n'; });
      tmp.querySelectorAll('p, li, tr, dl > div, .dn-act').forEach(p => { p.append('\n'); });
      tmp.querySelectorAll('td, th, dt').forEach(c => { c.append(' '); });
      return tmp.textContent.replace(/\n{3,}/g, '\n\n').trim() + '\n';
    }

    // ---- the filters of a kind
    function filterSheet() {
      const kind = lk.kind, f = lk.f[kind] = Object.assign({}, lk.f[kind] || {}), node = el('div', { class: 'dn-filters' });
      const chips = (key, label, opts, single) => {
        const box = el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, label)]), row = el('div', { class: 'ck-chips' });
        opts.forEach(([v, t]) => { const on = single ? f[key] === v : (f[key] || []).includes(v); const b = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': on, html: esc(t) }); b.addEventListener('click', () => { if (single) f[key] = f[key] === v ? '' : v; else { const a = (f[key] || []).slice(), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); f[key] = a; } [...row.children].forEach((c, j) => c.setAttribute('aria-pressed', single ? f[key] === opts[j][0] : (f[key] || []).includes(opts[j][0]))); apply(); }); row.append(b); });
        box.append(row); node.append(box);
      };
      const toggle = (key, label) => node.append(K.toggle({ label, value: !!f[key], onChange: on => { f[key] = on ? 1 : 0; apply(); } }));
      const count = el('div', { class: 'dn-fcount' });
      const apply = () => { lk.f[kind] = f; refreshList(); count.textContent = K.plural(results().length, 'match', 'matches'); };
      if (kind === 'spell') {
        chips('l', 'Level', [[0, 'Cantrip']].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => [l, String(l)])));
        chips('c', 'Class', CLASSES.filter(c => D.S.some(s => s.c.includes(c))).map(c => [c, c]));
        chips('s', 'School', SCHOOLS.map(s => [s, s]));
        chips('t', 'Casting time', [['Action', 'Action'], ['Bonus Action', 'Bonus action'], ['Reaction', 'Reaction'], ['Longer', 'Longer']]);
        toggle('conc', 'Concentration only'); toggle('rit', 'Rituals only'); toggle('byLv', 'Sort by level');
      } else if (kind === 'beast') {
        const crs = CRS.map(c => [String(c), crText(c)]);
        const sel = (key, label) => { const s = el('select', { class: 'ck-in', 'aria-label': label }); s.innerHTML = '<option value="">Any</option>' + crs.map(c => '<option value="' + c[0] + '"' + (String(f[key]) === c[0] ? ' selected' : '') + '>' + c[1] + '</option>').join(''); s.addEventListener('change', () => { f[key] = s.value; apply(); }); return el('label', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, label), s]); };
        node.append(el('div', { class: 'ck-fields' }, [sel('lo', 'CR from'), sel('hi', 'CR to')]));
        chips('tp', 'Type', [...new Set(D.B.map(b => b.tp))].sort().map(t => [t, t]));
        chips('sz', 'Size', SIZES.map(s => [s, s]));
        chips('env', 'Where', [...new Set([].concat(...D.B.map(b => b.env || [])))].sort().map(t => [t, t]));
        toggle('byCr', 'Sort by challenge');
      } else if (kind === 'magic') {
        chips('r', 'Rarity', RARE.filter(r => D.M.items.some(i => i.r === r)).map(r => [r, r]));
        chips('at', 'Attunement', [['yes', 'Needs attunement'], ['no', 'No attunement']], true);
        chips('c', 'Kind', [...new Set(D.M.items.map(i => i.c))].sort().map(c => [c, c]));
        toggle('var', 'Hide variants (+1, +2, armor types)');
      }
      node.append(count);
      apply();
      F.sheet({ title: 'Filters', node, buttons: [{ label: 'Clear', run: () => { lk.f[kind] = {}; refreshList(); } }, { label: 'Show', go: true }] });
    }

    // ---- one's own entries: write new, or copy and change
    function ownEditor(kind, row, from) {
      const d = row ? JSON.parse(JSON.stringify(row.d)) : from ? JSON.parse(JSON.stringify(from)) : null;
      const node = el('div', { class: 'dn-form' });
      const field = (key, label, val, o) => { o = o || {}; const inp = el(o.area ? 'textarea' : 'input', { class: 'ck-in', rows: o.area || null, value: o.area ? null : val == null ? '' : String(val), inputmode: o.num ? 'numeric' : null, 'aria-label': label, placeholder: o.ph || null }); if (o.area) inp.value = val || ''; inp.dataset.k = key; node.append(el('label', { class: 'ck-field' + (o.half ? ' half' : '') }, [el('span', { class: 'ck-k' }, label), inp])); return inp; };
      const pick = (key, label, opts, val) => { const s = el('select', { class: 'ck-in', 'aria-label': label }); s.innerHTML = opts.map(v => '<option' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(v) + '</option>').join(''); s.dataset.k = key; node.append(el('label', { class: 'ck-field half' }, [el('span', { class: 'ck-k' }, label), s])); return s; };
      if (kind === 'spell') {
        const s = d || { n: '', l: 1, s: 'Evocation', c: [], t: ed === '14' ? '1 action' : 'Action', r: '60 feet', m: 'V, S', d: 'Instantaneous', x: '', h: '' };
        field('n', 'Name', s.n === (from && from.n) ? s.n + ' (mine)' : s.n);
        pick('l', 'Level', ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], s.l); pick('s', 'School', SCHOOLS, s.s);
        field('t', 'Casting time', s.t, { half: 1 }); field('r', 'Range', s.r, { half: 1 }); field('m', 'Components', s.m, { half: 1 }); field('d', 'Duration', s.d, { half: 1 });
        field('c', 'Classes', s.c.join(', '), { ph: 'Wizard, Sorcerer' });
        field('x', 'Text', s.x, { area: 8 }); field('h', 'At higher levels', s.h || '', { area: 3 });
      } else if (kind === 'beast') {
        const b = d || { n: '', sz: 'Medium', tp: 'Humanoid', al: 'neutral', ac: 12, hp: 11, hd: '2d8+2', sp: '30 ft.', ab: [10, 10, 10, 10, 10, 10], cr: 1, se: 'Passive Perception 10', lg: 'Common' };
        if (!b.body) b.body = [['Traits', b.tr], ['Actions', b.a], ['Bonus Actions', b.b], ['Reactions', b.r], ['Legendary Actions', b.la]].filter(x => x[1] && x[1].length).map(([t, l]) => '### ' + t + '\n' + l.map(([n, x]) => '***' + n + '.*** ' + x).join('\n\n')).join('\n\n') || '### Actions\n***Club.*** Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Bludgeoning damage.';
        field('n', 'Name', b.n === (from && from.n) ? b.n + ' (mine)' : b.n);
        pick('sz', 'Size', SIZES, b.sz); field('tp', 'Type', b.tp, { half: 1 }); field('al', 'Alignment', b.al, { half: 1 });
        field('ac', 'Armor class', b.ac, { half: 1, num: 1 }); field('hp', 'Hit points', b.hp, { half: 1, num: 1 }); field('hd', 'Hit dice', b.hd, { half: 1 }); field('sp', 'Speed', b.sp, { half: 1 });
        const ab = el('div', { class: 'dn-ab6' }); AB.forEach((a, i) => { const inp = el('input', { class: 'ck-in', value: String(b.ab[i]), inputmode: 'numeric', 'aria-label': ABN[a] }); inp.dataset.ab = i; ab.append(el('label', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, a.toUpperCase()), inp])); }); node.append(ab);
        pick('cr', 'Challenge', CRS.map(crText), crText(b.cr)); field('se', 'Senses', b.se, { half: 1 }); field('lg', 'Languages', b.lg, { half: 1 });
        field('body', 'Traits and actions', b.body, { area: 10 });
        Object.assign(d || {}, b);
      } else {
        const m = d || { n: '', c: 'Wondrous Item', r: 'Uncommon', x: '' };
        field('n', 'Name', m.n === (from && from.n) ? m.n + ' (mine)' : m.n);
        field('c', 'Kind', m.c, { half: 1 }); pick('r', 'Rarity', RARE, m.r);
        field('at', 'Attunement', m.at ? (typeof m.at === 'string' ? m.at : 'requires attunement') : '', { ph: 'empty: none' });
        field('x', 'Text', typeof m.x === 'number' ? D.M.texts[m.x] : m.x, { area: 9 });
      }
      F.sheet({ title: row ? 'Change ' + KIND[kind].toLowerCase() : 'New ' + KIND[kind].toLowerCase(), node, full: true, buttons: [{ label: 'Cancel' }, { label: 'Keep', go: true, run: () => {
        const v = {}; node.querySelectorAll('[data-k]').forEach(i => { v[i.dataset.k] = i.value.trim(); });
        if (!v.n) { F.flash('It needs a name'); return false; }
        let out;
        if (kind === 'spell') out = { n: v.n, l: +v.l || 0, s: v.s, c: v.c.split(/,\s*/).filter(Boolean).map(cap), t: v.t, r: v.r, m: v.m, d: v.d, x: v.x, h: v.h };
        else if (kind === 'beast') { const crv = CRS[CRS.map(crText).indexOf(v.cr)] || 0; out = { n: v.n, sz: v.sz, tp: v.tp, al: v.al, ac: +v.ac || 10, hp: +v.hp || 1, hd: v.hd, sp: v.sp, ab: [...node.querySelectorAll('[data-ab]')].map(i => K.clamp(+i.value || 10, 1, 30)), cr: crv, xp: XP_CR[crv] || 0, se: v.se, lg: v.lg, body: v.body }; }
        else out = { n: v.n, c: v.c || 'Wondrous Item', r: v.r, at: v.at ? v.at : undefined, x: v.x };
        const r = row ? Object.assign({}, row, { d: out }) : { id: K.uid(), o: 0, k: kind, ed, d: out };
        putRow(Own, r); entries = null;
        lk.kind = 'mine'; lk.q = ''; lk.open = 'own:' + r.id; render(); F.flash('Kept: ' + v.n);
        return true;
      } }] });
    }
    // =====================================================================
    // Characters
    // =====================================================================
    const chars = () => Chars.state.rows.slice().sort((a, b) => (b.u || 0) - (a.u || 0));
    const charById = id => Chars.state.rows.find(c => c.id === id) || null;
    const dataFor = e => (DB[e] && DB[e].ready ? DB[e] : null);
    const initials = ch => (ch.ini || (ch.name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2)).toUpperCase();
    const portrait = (ch, big) => '<span class="dn-pic' + (big ? ' big' : '') + '" style="--h:' + K.hues[ch.hue | 0] + '" aria-hidden="true">' + esc(initials(ch)) + '</span>';
    function classLine(ch, d) {
      const R = d.R, sp = speciesOf(R, ch), ss = subspeciesOf(R, ch);
      return ch.cls.map(c => c.c + ' ' + c.l + (c.sub ? ' (' + c.sub + ')' : '')).join(' / ') + (sp ? ' · ' + (ss ? ss.n : sp.n) : '');
    }
    function saveChar(ch) { putRow(Chars, ch); }
    function renderChars(fresh) {
      const dr = isObj(P.draft) && P.draft.on && isObj(P.draft.ch) ? P.draft : null;
      if (dr) {
        const de = dr.ch.ed === '14' ? '14' : '24';
        if (!dataFor(de)) { page.innerHTML = '<div class="ck-empty">' + ico('book') + '<span>Opening the ' + EDN[de] + ' rules…</span></div>'; need(de).then(() => { if (tab === 'chars' && F.open) renderChars(fresh); }); return; }
        creator(dr); return;
      }
      const ch = P.chOpen && charById(P.chOpen);
      if (ch && !dataFor(ch.ed)) { page.innerHTML = '<div class="ck-empty">' + ico('book') + '<span>Opening the ' + EDN[ch.ed] + ' rules…</span></div>'; need(ch.ed).then(() => { if (tab === 'chars' && F.open) renderChars(fresh); }); return; }
      page.classList.toggle('dn-two', wasSplit && !!ch);
      if (ch && wasSplit) { page.innerHTML = '<div class="dn-list-pane">' + charList() + '</div><div class="dn-entry-pane dn-cardpane">' + cardHTML(ch) + '</div>'; }
      else if (ch) page.innerHTML = cardHTML(ch);
      else { page.classList.remove('dn-two'); page.innerHTML = charList(); }
      if (fresh) restoreScroll('chars');
    }
    function charList() {
      const list = chars();
      const rows = list.map(c => { const d = dataFor(c.ed); let sub = 'Level ' + levelOf(c) + ' · ' + EDN[c.ed]; let hp = '';
        if (d) { try { const s = compute(d.R, c); sub = classLine(c, d) + ' · ' + EDN[c.ed]; const cur = c.cur.hp == null ? s.hp : c.cur.hp; hp = '<span class="dn-hpm" aria-label="Hit points ' + cur + ' of ' + s.hp + '"><i style="width:' + Math.round(100 * cur / s.hp) + '%"></i></span><span class="dn-hpn">' + cur + '/' + s.hp + '</span>'; } catch (e) {} }
        return '<button type="button" class="ck-row dn-crow' + (c.id === P.chOpen ? ' on' : '') + '" data-ch="' + esc(c.id) + '">' + portrait(c) + '<span class="main"><b class="dn-n">' + esc(c.name || 'Unnamed') + '</b><span class="sub ck-cut">' + esc(sub) + '</span></span><span class="dn-crt">' + hp + '</span></button>'; }).join('');
      list.forEach(c => { if (!dataFor(c.ed)) need(c.ed).then(() => { if (tab === 'chars' && !P.chOpen && F.open) renderChars(); }); });
      return '<div class="dn-chars">' + (list.length ? '<div class="ck-list">' + rows + '</div>' : '<div class="ck-empty">' + ico('user') + '<b>No characters yet</b><span>Make one step by step; the card keeps everything during play.</span></div>') +
        '<button type="button" class="ck-b go full dn-newch" data-ca="new">' + ico('plus') + '<span>New character</span></button></div>';
    }
    F.on(page, 'click', e => {
      if (tab !== 'chars') return;
      const t = e.target, r = t.closest('[data-ch]');
      if (r) { P.set('chOpen', r.dataset.ch); P.set('chSub', P.chSub || 'rolls'); renderChars(); page.scrollTop = 0; F.play('flip'); return; }
      const a = t.closest('[data-ca]'); if (a) charAct(a.dataset.ca, a, e);
    });

    // ---- the reference card
    let cardCh = null, cardS = null;
    function cardHTML(ch) {
      const d = dataFor(ch.ed), R = d.R;
      let s;
      try { s = compute(R, ch); } catch (err) { console.error(err); return '<div class="ck-empty">' + ico('info') + '<b>This character could not be read</b></div>'; }
      cardCh = ch; cardS = s;
      const c = ch.cur, hp = c.hp == null ? s.hp : c.hp, sub = ['rolls', 'spells', 'gear', 'feat'].includes(P.chSub) ? P.chSub : 'rolls';
      const has = s.casting.length > 0;
      const conds = c.cond.map(n => '<button type="button" class="ck-chip on" data-go="rule:' + esc(n) + '">' + esc(n) + '</button>').join('') + (c.exh ? '<button type="button" class="ck-chip on" data-ca="exh">Exhaustion ' + c.exh + '</button>' : '') + (c.conc ? '<button type="button" class="ck-chip on dn-conc" data-ca="conc">' + ico('target') + 'Concentrating: ' + esc(c.conc) + '</button>' : '');
      const stat = (k, v, act, lab) => '<button type="button" class="dn-cst" ' + act + (lab ? ' aria-label="' + esc(lab) + '"' : '') + '><span class="ck-k">' + k + '</span><b>' + v + '</b></button>';
      const hd = Object.keys(s.hd).map(dd => (s.hd[dd] - (c.hd[dd] || 0)) + '/' + s.hd[dd] + ' d' + dd).join(', ');
      const ds = hp === 0 ? '<div class="dn-ds"><span class="ck-k">Death saves</span><span class="dn-pips" aria-label="Successes ' + c.ds[0] + '">' + [0, 1, 2].map(i => '<i class="' + (i < c.ds[0] ? 'ok' : '') + '">' + (i < c.ds[0] ? ico('check') : '') + '</i>').join('') + '</span><span class="dn-pips bad" aria-label="Failures ' + c.ds[1] + '">' + [0, 1, 2].map(i => '<i class="' + (i < c.ds[1] ? 'no' : '') + '">' + (i < c.ds[1] ? ico('x') : '') + '</i>').join('') + '</span><button type="button" class="ck-b sm" data-ca="dsroll">' + ico('dice') + '<span>Roll</span></button></div>' : '';
      const tabs = [['rolls', 'Rolls'], has ? ['spells', 'Spells'] : null, ['gear', 'Gear'], ['feat', 'Features']].filter(Boolean);
      return '<div class="dn-card2" data-cid="' + esc(ch.id) + '">' + (!wasSplit ? '<div class="dn-ebar"><button type="button" class="ck-b bare dn-back" data-ca="list">' + ico('prev') + '<span>Characters</span></button><span class="dn-ek"></span><button type="button" class="ck-b sq bare" data-ca="more" aria-label="More for this character">' + ico('more') + '</button></div>' : '<div class="dn-ebar"><span class="dn-ek">' + EDN[ch.ed] + '</span><button type="button" class="ck-b sq bare" data-ca="more" aria-label="More for this character">' + ico('more') + '</button></div>') +
        '<div class="dn-chead">' + portrait(ch, true) + '<div class="dn-cname"><h2>' + esc(ch.name || 'Unnamed') + '</h2><span>' + esc(classLine(ch, d)) + '</span></div><button type="button" class="ck-b sq bare dn-insp" data-ca="insp" aria-pressed="' + !!c.insp + '" aria-label="' + (ed === '14' ? 'Inspiration' : 'Heroic Inspiration') + (c.insp ? ', on' : ', off') + '">' + ico(c.insp ? 'starred' : 'star') + '</button></div>' +
        '<div class="dn-cstats"><button type="button" class="dn-hpbox' + (hp === 0 ? ' down' : hp <= s.hp / 2 ? ' low' : '') + '" data-ca="hp" aria-label="Hit points ' + hp + ' of ' + s.hp + (c.temp ? ', ' + c.temp + ' temporary' : '') + '"><span class="ck-k">Hit points</span><b>' + hp + '<small>/' + s.hp + '</small>' + (c.temp ? '<em>+' + c.temp + '</em>' : '') + '</b><span class="dn-hpm"><i style="width:' + Math.round(100 * hp / s.hp) + '%"></i></span></button>' +
        stat('AC', s.ac, 'data-ca="ac"', 'Armor class ' + s.ac + ', ' + s.acNote) + stat('Init', sg(s.init), 'data-roll="1d20' + (s.init < 0 ? s.init : '+' + s.init) + '" data-label="' + esc((ch.name || 'Initiative') + ' · initiative') + '"') + stat('Speed', esc(P.metric ? meters(s.speed) + ' m' : s.speed + ' ft.'), 'data-ca="none"') + stat('Prof', sg(s.pb), 'data-ca="none"') + stat('Passive', s.passive, 'data-ca="none"', 'Passive Perception ' + s.passive) + '</div>' +
        ds + '<div class="ck-chips dn-conds">' + conds + '<button type="button" class="ck-chip" data-ca="cond">' + ico('plus') + 'Condition</button></div>' +
        '<div class="dn-csub" data-sub></div><div class="dn-cbody">' + cardBody(ch, s, d, sub) + '</div>' +
        '<div class="ck-btns dn-cfoot"><button type="button" class="ck-b" data-ca="short">' + ico('clock') + '<span>Short rest</span></button><button type="button" class="ck-b" data-ca="long">' + ico('moon') + '<span>Long rest</span></button><button type="button" class="ck-b" data-ca="lvl"' + (levelOf(ch) >= 20 ? ' disabled' : '') + '>' + ico('up') + '<span>Level up</span></button></div>' +
        '<p class="dn-hdl">Hit dice ' + esc(hd) + '</p></div>' + subTabsLater(tabs, sub);
    }
    // the sub tabs are made as nodes after the HTML is in place
    let subPending = null;
    function subTabsLater(tabs, sub) { subPending = { tabs, sub }; F.later(placeSub, 0); return ''; }
    function placeSub() {
      const box = F.q('[data-sub]'); if (!box || !subPending) return;
      const { tabs, sub } = subPending; subPending = null;
      box.innerHTML = ''; box.append(K.seg({ cls: 'tabs dn-subtabs', options: tabs, value: sub, label: 'Card', onChange: v => { P.set('chSub', v); const b = F.q('.dn-cbody'), ch = cardCh; if (b && ch) b.innerHTML = cardBody(ch, cardS, dataFor(ch.ed), v); F.play('tap'); } }));
    }
    function cardBody(ch, s, d, sub) {
      const R = d.R, c = ch.cur, rb = (mod2, label, what, cls) => '<button type="button" class="dn-r ' + (cls || '') + '" data-roll="1d20' + (mod2 < 0 ? mod2 : '+' + mod2) + '" data-label="' + esc((ch.name || '') + ' · ' + what) + '">' + label + '</button>';
      if (sub === 'rolls') {
        const ab = '<div class="dn-abs">' + AB.map((a, i) => '<div class="dn-ab"><span class="ck-k">' + ABN[a] + '</span><b>' + s.sc[i] + '</b>' + rb(s.m[i], sg(s.m[i]), ABN[a] + ' check', 'big') + rb(s.saves[i].v, (s.saves[i].prof ? '● ' : '') + 'Save ' + sg(s.saves[i].v), ABN[a] + ' save', 'sv') + '</div>').join('') + '</div>';
        const sk = '<div class="dn-sks">' + s.skills.map(k => '<div class="dn-sk dn-rowroll">' + '<span class="dn-pm" aria-label="' + (k.prof === 2 ? 'Expertise' : k.prof ? 'Proficient' : 'Not proficient') + '">' + (k.prof === 2 ? '◆' : k.prof ? '●' : '○') + '</span><span class="dn-skn">' + esc(k.n) + ' <small>' + k.a.toUpperCase() + '</small></span>' + rb(k.v, sg(k.v), k.n) + '</div>').join('') + '</div>';
        const at = '<div class="ck-list dn-atks">' + s.attacks.map(a => '<div class="ck-row dn-act dn-rowroll"><span class="main"><b>' + esc(a.n) + '</b><span class="sub">' + esc([a.type, a.rg ? (P.metric ? meters(a.rg[0]) + '/' + meters(a.rg[1]) + ' m' : a.rg[0] + '/' + a.rg[1] + ' ft.') : '', a.ms ? 'Mastery: ' + a.ms : '', a.two ? 'Two hands: ' + a.two : ''].filter(Boolean).join(' · ')) + '</span></span>' +
          '<button type="button" class="dn-r hit" data-roll="1d20' + (a.hit < 0 ? a.hit : '+' + a.hit) + '" data-label="' + esc(a.n) + '">' + sg(a.hit) + '</button>' + (a.flat ? '<span class="dn-flat">' + esc(a.dmg) + '</span>' : '<button type="button" class="dn-r dmg" data-roll="' + esc(a.dmg) + '" data-label="' + esc(a.n + ' · damage') + '">' + esc(a.dmg.replace(/([+-])/g, ' $1 ').replace(/-/g, '−')) + '</button>') + '</div>').join('') + '</div>';
        return '<div class="dn-sec">' + ico('dice') + 'Abilities and saves</div>' + ab + '<div class="dn-sec">' + ico('target') + 'Attacks</div>' + at + '<div class="dn-sec">' + ico('list') + 'Skills</div>' + sk +
          '<p class="dn-small">Proficiencies: ' + esc([s.prof.armor.length ? cap(s.prof.armor.join(', ')) + ' armor' : '', s.prof.weapons.join(', ') + (s.prof.weapons.length ? ' weapons' : ''), s.prof.tools.join(', '), ch.lang].filter(Boolean).join('; ')) + '</p>';
      }
      if (sub === 'spells') {
        let h = s.casting.map(k => '<div class="dn-cast"><b>' + esc(k.c) + '</b><span>Save DC <b>' + k.dc + '</b></span><span>Attack ' + rb(k.atk, sg(k.atk), k.c + ' spell attack') + '</span><span>' + (k.known ? 'Known ' : 'Prepared ') + '<b>' + ch.spells.filter(n => { const sp = d.spellBy.get(n.toLowerCase()); return sp && sp.l > 0 && sp.c.includes(k.c); }).length + '/' + k.prepared + '</b></span>' + (k.cantrips ? '<span>Cantrips <b>' + ch.spells.filter(n => { const sp = d.spellBy.get(n.toLowerCase()); return sp && sp.l === 0 && sp.c.includes(k.c); }).length + '/' + k.cantrips + '</b></span>' : '') + '</div>').join('');
        const slots = s.slots.map((n, i) => (n ? '<div class="dn-slot"><span class="ck-k">' + (ch.ed === '14' ? ORD(i + 1) : 'Level ' + (i + 1)) + '</span><span class="dn-pips">' + Array.from({ length: n }, (x, j) => '<button type="button" data-slot="' + i + '" data-j="' + j + '" class="' + (j < c.slots[i] ? 'used' : '') + '" aria-label="' + (ch.ed === '14' ? ORD(i + 1) : 'Level ' + (i + 1)) + ' slot ' + (j + 1) + (j < c.slots[i] ? ', used' : ', ready') + '">' + (j < c.slots[i] ? ico('x') : '') + '</button>').join('') + '</span></div>' : '')).join('');
        const pact = s.pact && s.pact.n ? '<div class="dn-slot"><span class="ck-k">Pact · level ' + s.pact.lvl + '</span><span class="dn-pips">' + Array.from({ length: s.pact.n }, (x, j) => '<button type="button" data-pact="' + j + '" class="' + (j < c.pact ? 'used' : '') + '" aria-label="Pact slot ' + (j + 1) + (j < c.pact ? ', used' : ', ready') + '">' + (j < c.pact ? ico('x') : '') + '</button>').join('') + '</span></div>' : '';
        h += (slots || pact ? '<div class="dn-sec">' + ico('flame') + 'Spell slots</div><div class="dn-slots">' + slots + pact + '</div>' : '');
        const mine = ch.spells.map(n => d.spellBy.get(n.toLowerCase())).filter(Boolean).sort((a, b) => a.l - b.l || (a.n < b.n ? -1 : 1));
        const groups = {}; mine.forEach(sp => { (groups[sp.l] = groups[sp.l] || []).push(sp); });
        h += '<div class="dn-sec">' + ico('book') + 'Spells<button type="button" class="ck-b sm dn-secb" data-ca="spells">' + ico('edit') + '<span>Choose</span></button></div>';
        h += mine.length ? Object.keys(groups).map(l => '<div class="dn-lvh">' + lvText(+l, ch.ed) + '</div><div class="ck-list">' + groups[l].map(sp => '<div class="ck-row dn-sprow"><button type="button" class="main dn-l2" data-go="spell:' + esc(sp.n) + '"><b>' + esc(sp.n) + '</b><span class="sub">' + esc([sp.t, sp.r, /^Concentration/i.test(sp.d) ? 'Concentration' : '', sp.ri ? 'Ritual' : ''].filter(Boolean).join(' · ')) + '</span></button>' + (sp.l > 0 ? '<button type="button" class="ck-b sm" data-cast="' + esc(sp.n) + '">Cast</button>' : '') + '</div>').join('') + '</div>').join('') : '<p class="dn-small">No spells chosen yet.</p>';
        return h;
      }
      if (sub === 'gear') {
        const wt = w => (P.metric ? K.num(Math.round(w * 4.5) / 10) + ' kg' : K.num(w) + ' lb.');
        let h = '<div class="dn-sec">' + ico('bag') + 'Worn and wielded<button type="button" class="ck-b sm dn-secb" data-ca="gearedit">' + ico('edit') + '<span>Change</span></button></div><p class="dn-small">' + esc([ch.armor || 'No armor', ch.shield ? 'Shield' : '', ch.weapons.join(', ')].filter(Boolean).join(' · ')) + '</p>';
        h += '<div class="dn-sec">' + ico('list') + 'Inventory<button type="button" class="ck-b sm dn-secb" data-ca="additem">' + ico('plus') + '<span>Add</span></button></div>';
        h += ch.inv.length ? '<div class="ck-list">' + ch.inv.map(it => '<div class="ck-row dn-inv"><span class="main"><span>' + esc(it.n) + '</span><span class="sub">' + (it.w ? wt(it.w) + ' each' : '') + '</span></span><button type="button" class="ck-b sq sm" data-inv="-" data-id="' + esc(it.id) + '" aria-label="One less">' + ico('minus') + '</button><b class="dn-q">' + it.q + '</b><button type="button" class="ck-b sq sm" data-inv="+" data-id="' + esc(it.id) + '" aria-label="One more">' + ico('plus') + '</button></div>').join('') + '</div>' : '<p class="dn-small">Nothing carried yet.</p>';
        h += '<div class="dn-sec">' + ico('tag') + 'Coins</div><div class="dn-coins">' + ['pp', 'gp', 'ep', 'sp', 'cp'].map(k => '<label class="ck-field"><span class="ck-k">' + k.toUpperCase() + '</span><input class="ck-in" inputmode="numeric" data-coin="' + k + '" value="' + ch.coins[k] + '" aria-label="' + k + '"></label>').join('') + '</div>';
        h += '<p class="dn-carry"><span class="dn-hpm' + (s.weight > s.carry ? ' over' : '') + '"><i style="width:' + Math.min(100, Math.round(100 * s.weight / s.carry)) + '%"></i></span>Carrying ' + wt(s.weight) + ' of ' + wt(s.carry) + (s.weight > s.carry ? ' — over the limit' : '') + '</p>';
        return h;
      }
      // features: resources first
      const res = s.res.map(r => { const used = c.res[r.id] || 0, left = Math.max(0, r.max - used);
        const ctl = r.pool || r.max > 8 ? '<button type="button" class="ck-b sq sm" data-res="-" data-rid="' + r.id + '" aria-label="Use one">' + ico('minus') + '</button><b class="dn-q">' + left + '<small>/' + (r.max === 99 ? '∞' : r.max) + '</small></b><button type="button" class="ck-b sq sm" data-res="+" data-rid="' + r.id + '" aria-label="Get one back">' + ico('plus') + '</button>'
          : '<span class="dn-pips">' + Array.from({ length: r.max }, (x, j) => '<button type="button" data-res="t" data-rid="' + r.id + '" data-j="' + j + '" class="' + (j < used ? 'used' : '') + '" aria-label="' + esc(r.n) + ' ' + (j + 1) + (j < used ? ', used' : ', ready') + '">' + (j < used ? ico('x') : '') + '</button>').join('') + '</span>';
        return '<div class="ck-row dn-res"><span class="main"><b>' + esc(r.n) + '</b><span class="sub">' + esc([r.die ? r.die : '', r.reset === 'short' ? 'back on a short rest' : r.reset === 'one' ? 'one back on a short rest' : 'back on a long rest'].filter(Boolean).join(' · ')) + '</span></span>' + (r.roll ? '<button type="button" class="dn-r dmg" data-roll="' + r.roll + '" data-label="' + esc(r.n) + '">' + r.roll + '</button>' : '') + ctl + '</div>'; }).join('');
      const feats = s.features.map(f => '<details class="dn-feat"><summary><b>' + esc(f.n) + '</b><span>' + esc(f.src + (f.lv ? ' ' + f.lv : '')) + '</span></summary>' + text(f.x) + '</details>').join('');
      return (res ? '<div class="dn-sec">' + ico('bolt') + 'Resources</div><div class="ck-list">' + res + '</div>' : '') + '<div class="dn-sec">' + ico('book') + 'Features and traits</div>' + feats + (ch.notes ? '<div class="dn-sec">' + ico('file') + 'Notes</div>' + text(ch.notes) : '');
    }
    function redrawCard() {
      const ch = cardCh && charById(cardCh.id); if (!ch) { renderChars(); return; }
      const box = wasSplit ? F.q('.dn-cardpane') : page, top = box.scrollTop;
      if (wasSplit) { box.innerHTML = cardHTML(ch); const lp = F.q('.dn-list-pane'); if (lp) { const t2 = lp.scrollTop; lp.innerHTML = charList(); lp.scrollTop = t2; } } else page.innerHTML = cardHTML(ch);
      box.scrollTop = top;
    }
    function changed(ch) { saveChar(ch); redrawCard(); }
    F.on(page, 'click', e => {
      if (tab !== 'chars' || !cardCh) return;
      const t = e.target, ch = charById(cardCh.id); if (!ch) return;
      const sl = t.closest('[data-slot]'); if (sl) { const i = +sl.dataset.slot, j = +sl.dataset.j; ch.cur.slots[i] = j < ch.cur.slots[i] ? j : j + 1; F.play(j < ch.cur.slots[i] ? 'pop' : 'tap'); changed(ch); return; }
      const pc = t.closest('[data-pact]'); if (pc) { const j = +pc.dataset.pact; ch.cur.pact = j < ch.cur.pact ? j : j + 1; changed(ch); return; }
      const rs = t.closest('[data-res]'); if (rs) { const r = cardS.res.find(x => x.id === rs.dataset.rid); if (!r) return; const u = ch.cur.res[r.id] || 0; ch.cur.res[r.id] = rs.dataset.res === 't' ? (+rs.dataset.j < u ? +rs.dataset.j : +rs.dataset.j + 1) : K.clamp(u + (rs.dataset.res === '-' ? 1 : -1), 0, r.max); F.play('tap'); changed(ch); return; }
      const iv = t.closest('[data-inv]'); if (iv) { const it = ch.inv.find(x => x.id === iv.dataset.id); if (!it) return; it.q += iv.dataset.inv === '+' ? 1 : -1; if (it.q <= 0) { const was = ch.inv.slice(); ch.inv = ch.inv.filter(x => x !== it); changed(ch); F.snack(it.n + ' removed', 'Undo', () => { ch.inv = was; it.q = 1; changed(ch); }); return; } changed(ch); return; }
      const cs = t.closest('[data-cast]'); if (cs) { castSpell(ch, cs.dataset.cast); return; }
    });
    F.on(page, 'change', e => {
      const t = e.target; if (tab !== 'chars' || !cardCh || !t.dataset.coin) return;
      const ch = charById(cardCh.id); if (!ch) return; ch.coins[t.dataset.coin] = K.clamp(Math.floor(+t.value || 0), 0, 9999999); changed(ch);
    });
    function charAct(a, btn) {
      if (a === 'new') { P.set('draft', { on: 1, step: 0, ch: newChar(ed), lv: 1 }); renderChars(); page.scrollTop = 0; return; }
      if (a === 'list') { P.set('chOpen', ''); renderChars(); restoreScroll('chars'); return; }
      const ch = cardCh && charById(cardCh.id); if (!ch) return;
      const s = cardS, d = dataFor(ch.ed);
      if (a === 'hp') return hpSheet(ch, s);
      if (a === 'insp') { ch.cur.insp = ch.cur.insp ? 0 : 1; F.play(ch.cur.insp ? 'star' : 'tap'); changed(ch); return; }
      if (a === 'ac') { F.flash('AC ' + s.ac + ': ' + s.acNote); return; }
      if (a === 'cond') return condSheet(ch);
      if (a === 'exh') return condSheet(ch);
      if (a === 'conc') { F.confirm({ title: 'End concentration on ' + ch.cur.conc + '?', ok: 'End it' }).then(y => { if (y) { ch.cur.conc = ''; changed(ch); } }); return; }
      if (a === 'dsroll') { const r = rollIt('1d20', { what: (ch.name || '') + ' · death save' }); if (!r) return; if (r.total === 20) { ch.cur.hp = 1; ch.cur.ds = [0, 0]; F.flash('Natural 20: back up with 1 hit point'); } else if (r.total === 1) ch.cur.ds[1] = Math.min(3, ch.cur.ds[1] + 2); else if (r.total >= 10) ch.cur.ds[0] = Math.min(3, ch.cur.ds[0] + 1); else ch.cur.ds[1] = Math.min(3, ch.cur.ds[1] + 1); if (ch.cur.ds[0] >= 3) { F.flash('Stable'); } if (ch.cur.ds[1] >= 3) F.flash('Three failures: dead'); changed(ch); return; }
      if (a === 'short') return shortRest(ch, s);
      if (a === 'long') { F.confirm({ title: 'Long rest?', text: 'Hit points, spell slots and long-rest features come back' + (ch.ed === '24' ? ', and all hit dice.' : ', and half of the hit dice.'), ok: 'Rest' }).then(y => { if (y) { rest(d.R, ch, 'long', s); F.play('win'); changed(ch); F.flash('Rested'); } }); return; }
      if (a === 'lvl') return levelUp(ch);
      if (a === 'spells') return spellPicker(ch, () => changed(ch));
      if (a === 'gearedit') return gearSheet(ch, () => changed(ch));
      if (a === 'additem') return addItem(ch);
      if (a === 'more') {
        F.menu(btn, [{ label: 'Name and color', icon: 'palette', run: () => nameSheet(ch) }, { label: 'Change gear', icon: 'bag', run: () => gearSheet(ch, () => changed(ch)) }, s.casting.length ? { label: 'Choose spells', icon: 'book', run: () => spellPicker(ch, () => changed(ch)) } : null, { label: 'Notes on the character', icon: 'edit', run: () => charNotes(ch) }, '-',
          { label: 'Print', icon: 'file', run: () => printChar(ch) }, { label: 'Put into the note', icon: 'edit', run: () => insert(charMd(ch)) }, { label: 'Copy as text', icon: 'copy', run: () => K.copy(charMd(ch), 'Copied') }, { label: 'Duplicate', icon: 'copy', run: () => { const c2 = JSON.parse(JSON.stringify(ch)); c2.id = K.uid(); c2.name = (ch.name || 'Unnamed') + ' (copy)'; saveChar(c2); P.set('chOpen', c2.id); renderChars(); } },
          '-', { label: 'Delete', icon: 'trash', danger: true, run: () => F.confirm({ title: 'Delete ' + (ch.name || 'this character') + '?', text: 'The character is removed on all devices.', ok: 'Delete', no: true }).then(y => { if (y) { removeRow(Chars, ch.id); P.set('chOpen', ''); cardCh = null; renderChars(); } }) }]);
      }
    }
    function hpSheet(ch, s) {
      const c = ch.cur, node = el('div', { class: 'dn-hps' });
      node.innerHTML = '<div class="dn-hpbig"><b>' + (c.hp == null ? s.hp : c.hp) + '</b><span>of ' + s.hp + (c.temp ? ' · +' + c.temp + ' temporary' : '') + '</span></div><input class="ck-in dn-hpin" inputmode="numeric" placeholder="Amount" aria-label="Amount"><div class="dn-quick">' + [1, 2, 5, 10].map(n => '<button type="button" class="ck-chip" data-n="' + n + '">' + n + '</button>').join('') + '</div>';
      const inp = node.querySelector('input'), amt = () => Math.max(0, Math.floor(+inp.value || 0));
      node.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { inp.value = (+inp.value || 0) + +b.dataset.n; F.play('tap'); } });
      const sh = F.sheet({ title: ch.name || 'Hit points', node, buttons: [
        { label: 'Damage', no: true, run: () => { const n = amt(); if (!n) return false; const r = hurt(ch, s, n); F.play('hit'); if (r.dead) F.flash('A blow that kills outright'); else if (r.down) F.flash('Down: death saves begin'); else if (r.conc) F.flash('Concentration: Constitution save, DC ' + r.conc); changed(ch); } },
        { label: 'Temp', run: () => { const n = amt(); if (!n) return false; ch.cur.temp = Math.max(ch.cur.temp, n); changed(ch); } },
        { label: 'Heal', go: true, run: () => { const n = amt(); if (!n) return false; heal(ch, s, n); F.play('coin'); changed(ch); } }] });
      if (!F.touch) inp.focus();
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sh.go.click(); } });
    }
    function condSheet(ch) {
      const d = dataFor(ch.ed), node = el('div', { class: 'dn-condp' });
      const draw = () => {
        node.innerHTML = '<div class="ck-chips">' + CONDS.filter(n => n !== 'Exhaustion').map(n => '<button type="button" class="ck-chip" data-c="' + n + '" aria-pressed="' + ch.cur.cond.includes(n) + '">' + (ch.cur.cond.includes(n) ? ico('check') : '') + n + '</button>').join('') + '</div><div class="ck-field"><span class="ck-k">Exhaustion</span></div>';
        node.append(K.stepper({ value: ch.cur.exh, min: 0, max: 6, label: 'Exhaustion', onChange: v => { ch.cur.exh = v; saveChar(ch); } }));
        const sel = ch.cur.cond.concat(ch.cur.exh ? ['Exhaustion'] : []);
        node.append(el('div', { class: 'dn-condtx', html: sel.map(n => { const c = d.R.conds.find(x => x.n === n); return c ? '<h4>' + esc(n) + '</h4>' + md(c.x, { metric: !!P.metric }) : ''; }).join('') }));
      };
      node.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const n = b.dataset.c, i = ch.cur.cond.indexOf(n); if (i >= 0) ch.cur.cond.splice(i, 1); else ch.cur.cond.push(n); saveChar(ch); draw(); F.play('tap'); });
      draw();
      F.sheet({ title: 'Conditions', node, closed: () => redrawCard() });
    }
    function shortRest(ch, s) {
      const node = el('div', { class: 'dn-sr' }), d = dataFor(ch.ed);
      const draw = () => {
        const c = ch.cur, hp = c.hp == null ? s.hp : c.hp;
        node.innerHTML = '<p class="dn-small">Spend hit dice to heal; each heals its roll plus your Constitution modifier (' + sg(s.m[2]) + ').</p><div class="dn-hpbig"><b>' + hp + '</b><span>of ' + s.hp + '</span></div><div class="ck-btns">' + Object.keys(s.hd).map(dd => { const left = s.hd[dd] - (c.hd[dd] || 0); return '<button type="button" class="ck-b" data-hd="' + dd + '"' + (left > 0 && hp < s.hp ? '' : ' disabled') + '>' + ico('dice') + '<span>d' + dd + ' (' + left + ' left)</span></button>'; }).join('') + '</div>';
      };
      node.addEventListener('click', e => { const b = e.target.closest('[data-hd]'); if (!b) return; const r = spendHitDie(ch, s, +b.dataset.hd); if (r) { showRoll(r.r, { f: '1d' + b.dataset.hd, what: 'Hit die · +' + r.gain + ' HP' }); saveChar(ch); draw(); } });
      draw();
      F.sheet({ title: 'Short rest', node, buttons: [{ label: 'Cancel' }, { label: 'Finish the rest', go: true, run: () => { const back = rest(d.R, ch, 'short', s); F.play('pour'); changed(ch); F.flash('Rested' + (back.length ? ': ' + back.join(', ') : '')); } }], closed: () => redrawCard() });
    }
    function castSpell(ch, name) {
      const d = dataFor(ch.ed), sp = d.spellBy.get(name.toLowerCase()), s = cardS; if (!sp) return;
      const opts = s.slots.map((n, i) => ({ l: i + 1, left: n - ch.cur.slots[i] })).filter(o => o.l >= sp.l && o.left > 0);
      const pact = s.pact && s.pact.n - ch.cur.pact > 0 && s.pact.lvl >= sp.l && sp.c.includes('Warlock');
      if (!opts.length && !pact) { F.flash(sp.ri ? 'No slot left; it can still be cast as a ritual' : 'No slot left for ' + sp.n); return; }
      const node = el('div', { html: '<p class="dn-small">' + esc(sp.n + ' · ' + sp.t + ' · ' + sp.d) + '</p>' });
      const btns = opts.map(o => ({ label: (ch.ed === '14' ? ORD(o.l) : 'Level ' + o.l) + ' (' + o.left + ')', run: () => spend(o.l - 1) }));
      if (pact) btns.unshift({ label: 'Pact slot', go: true, run: () => spend(-1) });
      function spend(i) { if (i < 0) ch.cur.pact += 1; else ch.cur.slots[i] += 1; if (/^Concentration/i.test(sp.d)) { if (ch.cur.conc && ch.cur.conc !== sp.n) F.flash('Concentration moves from ' + ch.cur.conc + ' to ' + sp.n); ch.cur.conc = sp.n; } F.play('go'); changed(ch); }
      F.sheet({ title: 'Cast ' + sp.n, node, buttons: btns.slice(0, 4) });
    }
    function nameSheet(ch, after) {
      const node = el('div', { class: 'dn-form' });
      node.innerHTML = '<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-k="name" value="' + esc(ch.name) + '" placeholder="Name"></label><label class="ck-field"><span class="ck-k">Initials</span><input class="ck-in" data-k="ini" maxlength="3" value="' + esc(ch.ini) + '" placeholder="' + esc(initials(Object.assign({}, ch, { ini: '' }))) + '"></label><div class="ck-field"><span class="ck-k">Color</span><div class="dn-hues">' + K.hues.map((h, i) => '<button type="button" class="dn-hue" style="--h:' + h + '" data-hue="' + i + '" aria-pressed="' + ((ch.hue | 0) === i) + '" aria-label="Color ' + (i + 1) + '">' + ((ch.hue | 0) === i ? ico('check') : '') + '</button>').join('') + '</div></div><label class="ck-field"><span class="ck-k">Languages and other proficiencies</span><input class="ck-in" data-k="lang" value="' + esc(ch.lang) + '" placeholder="Common, Elvish"></label>';
      node.addEventListener('click', e => { const b = e.target.closest('[data-hue]'); if (!b) return; ch.hue = +b.dataset.hue; node.querySelectorAll('[data-hue]').forEach(x => { const on = +x.dataset.hue === ch.hue; x.setAttribute('aria-pressed', on); x.innerHTML = on ? ico('check') : ''; }); });
      F.sheet({ title: 'Name and color', node, buttons: [{ label: 'Keep', go: true, run: () => { node.querySelectorAll('[data-k]').forEach(i => { ch[i.dataset.k] = i.value.trim().slice(0, i.dataset.k === 'ini' ? 3 : 300); }); if (after) after(); else changed(ch); } }] });
    }
    function charNotes(ch) {
      const node = el('div', { class: 'dn-form', html: '<textarea class="ck-in" rows="10" aria-label="Notes" placeholder="Personality, bonds, backstory…"></textarea>' });
      node.querySelector('textarea').value = ch.notes || '';
      F.sheet({ title: 'Notes on ' + (ch.name || 'the character'), node, buttons: [{ label: 'Keep', go: true, run: () => { ch.notes = node.querySelector('textarea').value; changed(ch); } }] });
    }
    function addItem(ch) {
      const d = dataFor(ch.ed), node = el('div', { class: 'dn-form' });
      node.innerHTML = '<input class="ck-in" placeholder="Search equipment or write a name" aria-label="Item"><div class="ck-list dn-pickl"></div>';
      const inp = node.querySelector('input'), list = node.querySelector('.dn-pickl');
      const items = d.R.gear.map(g => ({ n: g.n, w: g.w || 0 })).concat(d.R.weapons.map(w => ({ n: w.n, w: w.w || 0 })), d.R.armor.map(a => ({ n: a.n, w: a.w || 0 })), d.M.items.map(m => ({ n: m.n, w: 0 })));
      const ix = makeIndex(items);
      const draw = () => { const q = inp.value.trim(); const r = q ? search(ix, q, null, 30) : items.slice(0, 30); list.innerHTML = (q && !r.some(x => x.n.toLowerCase() === q.toLowerCase()) ? '<button type="button" class="ck-row" data-add="' + esc(q) + '" data-w="0"><span class="main"><b>Add “' + esc(q) + '”</b></span>' + ico('plus') + '</button>' : '') + r.map(x => '<button type="button" class="ck-row" data-add="' + esc(x.n) + '" data-w="' + x.w + '"><span class="main"><span>' + esc(x.n) + '</span><span class="sub">' + (x.w ? x.w + ' lb.' : '') + '</span></span>' + ico('plus') + '</button>').join(''); };
      inp.addEventListener('input', draw); draw();
      list.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (!b) return; const ex = ch.inv.find(i => i.n === b.dataset.add); if (ex) ex.q += 1; else ch.inv.push({ id: K.uid(), n: b.dataset.add, q: 1, w: +b.dataset.w || 0 }); saveChar(ch); F.flash('Added: ' + b.dataset.add); F.play('put'); });
      F.sheet({ title: 'Add to the inventory', node, full: true, closed: () => redrawCard() });
      if (!F.touch) inp.focus();
    }
    function gearSheet(ch, after) {
      const d = dataFor(ch.ed), node = el('div', { class: 'dn-form' }), cores = ch.cls.map(c => coreOf(d.R, c.c)).filter(Boolean), core = cores[0];
      const prof = a => !core || a.c === 'shield' || core.armor.includes(a.c);
      const arm = d.R.armor.filter(a => a.c !== 'shield');
      node.innerHTML = '<label class="ck-field"><span class="ck-k">Armor</span><select class="ck-in" data-k="armor"><option value="">No armor</option>' + arm.map(a => '<option value="' + esc(a.n) + '"' + (ch.armor === a.n ? ' selected' : '') + '>' + esc(a.n + ' · AC ' + a.b + (a.dex ? a.cap != null ? ' + Dex (max ' + a.cap + ')' : ' + Dex' : '') + (prof(a) ? '' : ' · not trained')) + '</option>').join('') + '</select></label>';
      const sh = K.toggle({ label: 'Shield (+2 AC)' + (core && !core.shield ? ' · not trained' : ''), value: !!ch.shield, onChange: on => { ch.shield = on ? 1 : 0; } });
      node.append(sh, el('div', { class: 'ck-k' }, 'Weapons'));
      const wl = el('div', { class: 'ck-chips' });
      d.R.weapons.slice().sort((a, b) => (cores.some(c => isProfWeapon(c, b)) - cores.some(c => isProfWeapon(c, a))) || (a.n < b.n ? -1 : 1)).forEach(w => { const b = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': ch.weapons.includes(w.n), html: (ch.weapons.includes(w.n) ? ico('check') : '') + esc(w.n) }); b.addEventListener('click', () => { const i = ch.weapons.indexOf(w.n); if (i >= 0) ch.weapons.splice(i, 1); else if (ch.weapons.length < 12) ch.weapons.push(w.n); const on = ch.weapons.includes(w.n); b.setAttribute('aria-pressed', on); b.innerHTML = (on ? ico('check') : '') + esc(w.n); }); wl.append(b); });
      node.append(wl);
      if (core && core.equip) node.append(el('p', { class: 'dn-small', html: '<b>Starting equipment.</b> ' + esc(core.equip) }));
      const bg = backgroundOf(d.R, ch), be = bg && benefit(bg, 'equipment'); if (be) node.append(el('p', { class: 'dn-small', html: '<b>Background.</b> ' + inline(be) }));
      F.sheet({ title: 'Gear', node, full: true, buttons: [{ label: 'Keep', go: true, run: () => { ch.armor = node.querySelector('[data-k="armor"]').value; if (after) after(); } }] });
    }
    // which spells a character knows or prepares, class by class
    function spellPicker(ch, after, inNode) {
      const d = dataFor(ch.ed), s = compute(d.R, ch), node = inNode || el('div', { class: 'dn-spk' });
      let only = s.casting[0] ? s.casting[0].c : '', q = '', lvF = -1;
      const draw = () => {
        const k = s.casting.find(x => x.c === only) || s.casting[0]; if (!k) { node.innerHTML = '<p class="dn-small">No spellcasting yet.</p>'; return; }
        const list = spellList(d.S, k.c, k.max).filter(sp => (lvF < 0 || sp.l === lvF) && (!q || norm(sp.n).includes(norm(q))));
        const have = n => ch.spells.includes(n);
        const nC = ch.spells.filter(n => { const sp = d.spellBy.get(n.toLowerCase()); return sp && sp.l === 0 && sp.c.includes(k.c); }).length, nS = ch.spells.filter(n => { const sp = d.spellBy.get(n.toLowerCase()); return sp && sp.l > 0 && sp.c.includes(k.c); }).length;
        node.innerHTML = (s.casting.length > 1 ? '<div class="ck-chips">' + s.casting.map(c => '<button type="button" class="ck-chip" data-only="' + c.c + '" aria-pressed="' + (c.c === k.c) + '">' + c.c + '</button>').join('') + '</div>' : '') +
          '<div class="dn-spcount"><span>Cantrips <b>' + nC + '/' + k.cantrips + '</b></span><span>' + (k.known ? 'Known' : 'Prepared') + ' <b>' + nS + '/' + k.prepared + '</b></span><span>Up to ' + lvText(k.max, ch.ed).toLowerCase() + '</span></div>' +
          '<input class="ck-in" data-q placeholder="Search ' + esc(k.c) + ' spells" aria-label="Search spells" value="' + esc(q) + '"><div class="ck-chips line">' + [-1].concat(Array.from({ length: k.max + 1 }, (x, i) => i)).map(l => '<button type="button" class="ck-chip" data-lv="' + l + '" aria-pressed="' + (lvF === l) + '">' + (l < 0 ? 'All' : l ? 'Level ' + l : 'Cantrips') + '</button>').join('') + '</div>' +
          '<div class="ck-list">' + list.map(sp => '<div class="ck-row dn-sprow"><button type="button" class="main dn-l2" data-go="spell:' + esc(sp.n) + '"><b>' + esc(sp.n) + '</b><span class="sub">' + esc(lvText(sp.l, ch.ed) + ' · ' + sp.s + (/^Concentration/i.test(sp.d) ? ' · Concentration' : '')) + '</span></button><button type="button" class="ck-b sm' + (have(sp.n) ? ' soft' : '') + '" data-pick="' + esc(sp.n) + '" aria-pressed="' + have(sp.n) + '">' + (have(sp.n) ? ico('check') + '<span>Chosen</span>' : '<span>Choose</span>') + '</button></div>').join('') + '</div>';
        const qi = node.querySelector('[data-q]'); qi.addEventListener('input', () => { q = qi.value; const pos = qi.selectionStart; draw(); const n2 = node.querySelector('[data-q]'); n2.focus(); try { n2.setSelectionRange(pos, pos); } catch (e) {} });
      };
      node.addEventListener('click', e => {
        const t = e.target, p = t.closest('[data-pick]'), o = t.closest('[data-only]'), l = t.closest('[data-lv]');
        if (p) { const n = p.dataset.pick, i = ch.spells.indexOf(n); if (i >= 0) ch.spells.splice(i, 1); else ch.spells.push(n); F.play('tap'); draw(); }
        if (o) { only = o.dataset.only; draw(); }
        if (l) { lvF = +l.dataset.lv; draw(); }
      });
      draw();
      if (inNode) return node;
      F.sheet({ title: 'Spells', node, full: true, buttons: [{ label: 'Done', go: true }], closed: () => { if (after) after(); } });
      return node;
    }
    // ---- a level more
    function levelUp(ch) {
      const d = dataFor(ch.ed), R = d.R, s = compute(R, ch), node = el('div', { class: 'dn-lvl' });
      const st = { c: ch.cls[0].c, hp: 'avg', roll: 0, sub: '', asi: [], feat: '', exp: [] };
      const gain = () => { const cc = classOf(R, st.c); return st.hp === 'roll' && st.roll ? st.roll : cc.hd / 2 + 1; };
      const draw = () => {
        const cur = ch.cls.find(c => c.c === st.c), nl = (cur ? cur.l : 0) + 1, cc = classOf(R, st.c), subs = subsOf(R, st.c);
        const opts = CLASSES.filter(c => ch.cls.some(x => x.c === c) || ch.cls.every(x => canMulti(ch.ed, x.c, s.sc)) && canMulti(ch.ed, c, s.sc));
        const news = cc.f.filter(f => f.lv.includes(nl) && !/^(Ability Score Improvement|Epic Boon)$/.test(f.n));
        const sb = cur && cur.sub && R.classes.find(x => x.of === cc.id && x.n === cur.sub); if (sb) sb.f.filter(f => f.lv.includes(nl)).forEach(f => news.push(f));
        const needSub = subs.length && nl >= subLevel(R, st.c) && !(cur && cur.sub);
        const asi = asiLevels(R, st.c).includes(nl);
        const expN = (st.c === 'Rogue' && nl === 6) || (st.c === 'Bard' && nl === (ch.ed === '14' ? 10 : 9)) || (st.c === 'Ranger' && ch.ed === '24' && nl === 9) || (st.c === 'Bard' && ch.ed === '14' && nl === 3) || (st.c === 'Bard' && ch.ed === '24' && nl === 2) || (st.c === 'Rogue' && nl === 1) ? 2 : 0;
        const genFeats = R.feats.filter(f => /general/i.test(f.t) && f.n !== 'Ability Score Improvement' || (/epic/i.test(f.t) && levelOf(ch) + 1 >= 19));
        node.innerHTML = '<div class="ck-field"><span class="ck-k">Class</span><select class="ck-in" data-k="c">' + opts.map(c => '<option' + (c === st.c ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></div>' +
          '<p class="dn-lvto">' + esc(st.c) + ' ' + nl + ' · character level ' + (levelOf(ch) + 1) + '</p>' +
          '<div class="ck-field"><span class="ck-k">Hit points: +' + Math.max(1, gain() + s.m[2]) + '</span><div class="ck-btns"><button type="button" class="ck-b' + (st.hp === 'avg' ? ' soft' : '') + '" data-hp="avg">Average (' + (cc.hd / 2 + 1) + ')</button><button type="button" class="ck-b' + (st.hp === 'roll' ? ' soft' : '') + '" data-hp="roll">' + ico('dice') + '<span>' + (st.roll ? 'Rolled ' + st.roll : 'Roll d' + cc.hd) + '</span></button></div></div>' +
          (needSub ? '<div class="ck-field"><span class="ck-k">Subclass</span><div class="ck-chips">' + subs.map(x => '<button type="button" class="ck-chip" data-sub="' + esc(x.n) + '" aria-pressed="' + (st.sub === x.n) + '">' + esc(x.n) + '</button>').join('') + '</div></div>' : '') +
          (asi ? '<div class="ck-field"><span class="ck-k">Ability score improvement: two +1, or +2 to one' + (ch.ed === '24' ? ', or a feat' : '') + '</span><div class="ck-chips">' + AB.map((a, i) => '<button type="button" class="ck-chip" data-asi="' + i + '" aria-pressed="' + st.asi.includes(i) + '">' + a.toUpperCase() + ' ' + s.sc[i] + (st.asi.filter(x => x === i).length ? ' +' + st.asi.filter(x => x === i).length : '') + '</button>').join('') + '</div>' + (genFeats.length ? '<div class="ck-chips">' + genFeats.map(f => '<button type="button" class="ck-chip" data-feat="' + esc(f.n) + '" aria-pressed="' + (st.feat === f.n) + '">' + esc(f.n) + '</button>').join('') + '</div>' : '') + '</div>' : '') +
          (expN ? '<div class="ck-field"><span class="ck-k">Expertise: choose ' + expN + '</span><div class="ck-chips">' + s.skills.filter(k => k.prof === 1).map(k => '<button type="button" class="ck-chip" data-exp="' + esc(k.n) + '" aria-pressed="' + st.exp.includes(k.n) + '">' + esc(k.n) + '</button>').join('') + '</div></div>' : '') +
          (news.length ? '<div class="dn-sec">' + ico('star') + 'New at this level</div>' + news.map(f => '<details class="dn-feat"><summary><b>' + esc(f.n) + '</b></summary>' + text(f.x) + '</details>').join('') : '') +
          (CL[st.c].sa ? '<p class="dn-small">Spells can be chosen on the card afterwards.</p>' : '');
        node._need = { needSub, asi, expN };
      };
      node.addEventListener('change', e => { if (e.target.dataset.k === 'c') { st.c = e.target.value; st.sub = ''; st.asi = []; st.feat = ''; st.exp = []; st.roll = 0; draw(); } });
      node.addEventListener('click', e => {
        const t = e.target, h = t.closest('[data-hp]'), sb = t.closest('[data-sub]'), a = t.closest('[data-asi]'), f = t.closest('[data-feat]'), x = t.closest('[data-exp]');
        if (h) { st.hp = h.dataset.hp; if (st.hp === 'roll' && !st.roll) { const r = rollIt('1d' + classOf(R, st.c).hd, { what: 'Hit points' }); st.roll = r ? r.total : 0; } draw(); }
        if (sb) { st.sub = sb.dataset.sub; draw(); }
        if (a) { const i = +a.dataset.asi; st.feat = ''; if (st.asi.length >= 2) st.asi = []; if (s.sc[i] + st.asi.filter(v => v === i).length < 20) st.asi.push(i); draw(); }
        if (f) { st.feat = st.feat === f.dataset.feat ? '' : f.dataset.feat; if (st.feat) st.asi = []; draw(); }
        if (x) { const i = st.exp.indexOf(x.dataset.exp); if (i >= 0) st.exp.splice(i, 1); else if (st.exp.length < 2) st.exp.push(x.dataset.exp); draw(); }
      });
      draw();
      F.sheet({ title: 'Level up', node, full: true, buttons: [{ label: 'Cancel' }, { label: 'Level up', go: true, run: () => {
        const nd = node._need;
        if (nd.needSub && !st.sub) { F.flash('Choose a subclass'); return false; }
        if (nd.asi && st.asi.length < 2 && !st.feat) { F.flash('Choose two increases or a feat'); return false; }
        let cur = ch.cls.find(c => c.c === st.c);
        if (!cur) { cur = { c: st.c, l: 0, sub: '' }; ch.cls.push(cur); }
        cur.l += 1; if (st.sub) cur.sub = st.sub;
        const idx2 = levelOf(ch) - 2; ch.hpRoll[idx2] = st.hp === 'roll' && st.roll ? st.roll : 0; if (st.hp === 'roll' && st.roll) ch.hpMode = 'roll';
        if (ch.hpMode === 'roll') for (let i = 0; i <= idx2; i++) if (!ch.hpRoll[i]) ch.hpRoll[i] = classOf(R, st.c).hd / 2 + 1;
        st.asi.forEach(i => { ch.bonus[i] += 1; }); if (st.feat) ch.feats.push(st.feat);
        st.exp.forEach(n => { if (!ch.exp.includes(n)) ch.exp.push(n); });
        const s2 = compute(R, ch); if (ch.cur.hp != null) ch.cur.hp = Math.min(s2.hp, ch.cur.hp + (s2.hp - s.hp));
        F.play('win'); F.confetti(); changed(ch); F.flash((ch.name || 'Level') + ': level ' + levelOf(ch));
      } }] });
    }

    // ---- the creator, step by step
    const STEPS = [['ed', 'Edition'], ['class', 'Class'], ['species', 'Species'], ['bg', 'Background'], ['abil', 'Abilities'], ['skills', 'Skills'], ['gear', 'Equipment'], ['spells', 'Spells'], ['name', 'Name']];
    function stepsOf(dr) { const ch = dr.ch, cast = ch.cls[0] && CL[ch.cls[0].c].sa && (dr.lv >= (ch.cls[0].c === 'Paladin' || ch.cls[0].c === 'Ranger' ? (ch.ed === '24' ? 1 : 2) : 1)); return STEPS.filter(s => s[0] !== 'spells' || cast); }
    function creator(dr) {
      const ch = dr.ch, d = dataFor(ch.ed), R = d.R, steps = stepsOf(dr), si = K.clamp(dr.step | 0, 0, steps.length - 1), step = steps[si][0];
      page.classList.remove('dn-two');
      const sp = ch.ed === '14' ? 'Race' : 'Species';
      const head = '<div class="dn-mk"><div class="dn-ebar"><button type="button" class="ck-b bare dn-back" data-mk="quit">' + ico('x') + '<span>Stop</span></button><span class="dn-ek">New character · step ' + (si + 1) + ' of ' + steps.length + '</span></div><div class="dn-steps" aria-hidden="true">' + steps.map((s, i) => '<i class="' + (i < si ? 'done' : i === si ? 'now' : '') + '"></i>').join('') + '</div><h2 class="dn-mkh">' + (step === 'species' ? sp : steps[si][1]) + '</h2><div class="dn-mkb"></div>' +
        '<div class="ck-btns dn-mkf"><button type="button" class="ck-b" data-mk="prev"' + (si ? '' : ' disabled') + '>' + ico('prev') + '<span>Back</span></button><button type="button" class="ck-b go" data-mk="next">' + (si === steps.length - 1 ? ico('check') + '<span>Make the character</span>' : '<span>Next</span>' + ico('next')) + '</button></div></div>';
      page.innerHTML = head;
      const body = F.q('.dn-mkb');
      const keepDr = () => P.set('draft', dr);
      const redraw = () => { keepDr(); const top = page.scrollTop; creator(dr); page.scrollTop = top; };
      const pickList = (items, isOn, onPick, sub) => { const box = el('div', { class: 'ck-list dn-pickl' }); items.forEach(it => { const on = isOn(it); const b = el('div', { class: 'ck-row dn-pick' + (on ? ' on' : '') }); b.innerHTML = '<button type="button" class="main dn-pk" aria-pressed="' + on + '"><b>' + (on ? ico('check') : '') + esc(it.n) + '</b><span class="sub">' + esc(sub(it)) + '</span></button><button type="button" class="ck-b sq bare" data-go="opt:' + esc(it.n) + '" aria-label="About ' + esc(it.n) + '">' + ico('info') + '</button>'; b.querySelector('.dn-pk').addEventListener('click', () => { onPick(it); F.play('tap'); redraw(); }); box.append(b); }); return box; };
      if (step === 'ed') {
        body.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Rules'), K.seg({ options: [['24', '2024 · SRD 5.2.1'], ['14', '2014 · SRD 5.1']], value: ch.ed, label: 'Edition', onChange: v => { dr.ch = newChar(v); dr.ch.id = ch.id; keepDr(); need(v).then(() => redraw()); } })]));
        body.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Starting level'), K.stepper({ value: dr.lv, min: 1, max: 20, label: 'Starting level', onChange: v => { dr.lv = v; if (ch.cls[0]) ch.cls[0].l = v; keepDr(); } })]));
        body.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Hit points after level 1'), K.seg({ options: [['avg', 'Average'], ['roll', 'Rolled']], value: ch.hpMode, label: 'Hit points', onChange: v => { ch.hpMode = v; keepDr(); } })]));
      } else if (step === 'class') {
        body.append(pickList(R.classes.filter(c => !c.of), c => ch.cls[0] && ch.cls[0].c === c.n, c => { ch.cls = [{ c: c.n, l: dr.lv, sub: '' }]; ch.skills = []; ch.exp = []; ch.spells = []; ch.style = []; }, c => 'd' + c.hd + ' hit die · ' + CL[c.n].prim.map(a => ABN[a]).join(CL[c.n].any ? ' or ' : ' and ') + (CL[c.n].sa ? ' · spellcaster' : '')));
        if (ch.cls[0] && dr.lv >= subLevel(R, ch.cls[0].c)) { body.append(el('div', { class: 'dn-sec', html: ico('layers') + 'Subclass' })); body.append(pickList(subsOf(R, ch.cls[0].c), x => ch.cls[0].sub === x.n, x => { ch.cls[0].sub = x.n; }, () => 'From level ' + subLevel(R, ch.cls[0].c))); }
      } else if (step === 'species') {
        const top = R.species.filter(s => !s.of);
        body.append(pickList(top, s => ch.sp === s.id, s => { ch.sp = s.id; ch.ssp = ''; ch.bonus = [0, 0, 0, 0, 0, 0]; }, s => [traitOf(s, 'Size').replace(/^Your size is |\.$/g, '').replace(/^.*size is (\w+)\.?$/, '$1').slice(0, 40), (/(\d+)\s*feet/.exec(traitOf(s, 'Speed')) || [0, ''])[1] + ' ft.'].filter(Boolean).join(' · ')));
        const subs = ch.sp ? R.species.filter(s => s.of === ch.sp) : [];
        if (subs.length) { body.append(el('div', { class: 'dn-sec', html: ico('layers') + 'Subrace' })); body.append(pickList(subs, s => ch.ssp === s.id, s => { ch.ssp = s.id; }, s => s.t.map(t => t[0]).filter(n => n !== 'Ability Score Increase').slice(0, 3).join(', '))); }
      } else if (step === 'bg') {
        body.append(pickList(R.backgrounds, b => ch.bg === b.id, b => { ch.bg = b.id; if (ch.ed === '24') ch.bonus = [0, 0, 0, 0, 0, 0]; }, b => [benefit(b, 'skill_proficiency'), benefit(b, 'feat')].filter(Boolean).join(' · ')));
        const bonusPick = (label, allowed, total, maxEach) => {
          const box = el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, label + ' · ' + ch.bonus.reduce((a, b) => a + b, 0) + ' of ' + total)]), row = el('div', { class: 'ck-chips' });
          allowed.forEach(a => { const i = AB.indexOf(a), v = ch.bonus[i]; const b = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': v > 0, html: ABN[a] + (v ? ' +' + v : '') }); b.addEventListener('click', () => { const sum = ch.bonus.reduce((x, y) => x + y, 0); if (sum >= total || v >= maxEach) ch.bonus[i] = 0; else ch.bonus[i] += 1; if (ch.bonus.filter(x => x === 2).length && ch.bonus.reduce((x, y) => x + y, 0) > total) ch.bonus[i] = 0; redraw(); }); row.append(b); });
          box.append(row); body.append(box);
        };
        if (ch.ed === '24' && ch.bg) bonusPick('Ability scores: +2 and +1, or +1 to all three', backgroundAbilities(R, ch), 3, 2);
        if (ch.ed === '14') { const sb = speciesBonus(R, ch); if (sb.free) bonusPick('Your choice of +1', AB.filter(a => !sb.fixed[AB.indexOf(a)]), sb.free, 1); }
      } else if (step === 'abil') abilStep(dr, body, redraw);
      else if (step === 'skills') skillStep(dr, body, redraw);
      else if (step === 'gear') {
        const core = coreOf(R, ch.cls[0].c);
        body.append(el('p', { class: 'dn-small', html: '<b>Starting equipment.</b> ' + esc(core ? core.equip : '') }));
        const bg = backgroundOf(R, ch), be = bg && benefit(bg, 'equipment'); if (be) body.append(el('p', { class: 'dn-small', html: '<b>Background.</b> ' + inline(be) }));
        const b = el('button', { type: 'button', class: 'ck-b full', html: ico('bag') + '<span>' + esc(ch.armor || ch.weapons.length ? [ch.armor, ch.shield ? 'Shield' : '', ch.weapons.join(', ')].filter(Boolean).join(' · ') : 'Choose armor and weapons') + '</span>' });
        b.addEventListener('click', () => gearSheet(ch, redraw)); body.append(b);
        body.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Gold pieces'), K.stepper({ value: ch.coins.gp, min: 0, max: 99999, label: 'Gold', onChange: v => { ch.coins.gp = v; keepDr(); } })]));
        if (CL[ch.cls[0].c].style && dr.lv >= CL[ch.cls[0].c].style[ch.ed]) {
          const styles = ch.ed === '24' ? R.feats.filter(f => /fighting style/i.test(f.t)).map(f => f.n) : ['Archery', 'Defense', 'Dueling', 'Great Weapon Fighting', 'Protection', 'Two-Weapon Fighting'].filter(n => (classOf(R, ch.cls[0].c).f.find(f => f.n === 'Fighting Style') || { x: '' }).x.includes(n));
          const row = el('div', { class: 'ck-chips' });
          styles.forEach(n => { const b2 = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': ch.style.includes(n), html: esc(n) }); b2.addEventListener('click', () => { ch.style = ch.style[0] === n ? [] : [n]; redraw(); }); row.append(b2); });
          body.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Fighting style'), row]));
        }
      } else if (step === 'spells') {
        ch.cls[0].l = dr.lv;
        spellPicker(ch, null, body);
        body.addEventListener('click', () => keepDr());
      } else if (step === 'name') {
        const inp = el('input', { class: 'ck-in', value: ch.name, placeholder: 'Name', 'aria-label': 'Name', maxlength: 60 });
        inp.addEventListener('input', () => { ch.name = inp.value; keepDr(); const pb = body.querySelector('.dn-preview b'); if (pb) pb.textContent = ch.name || 'Unnamed'; const pc = body.querySelector('.dn-preview .dn-pic'); if (pc) pc.textContent = initials(ch); });
        body.append(el('label', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Name'), inp]));
        const hues = el('div', { class: 'dn-hues' });
        K.hues.forEach((h, i) => { const b = el('button', { type: 'button', class: 'dn-hue', style: '--h:' + h, 'aria-pressed': (ch.hue | 0) === i, 'aria-label': 'Color ' + (i + 1), html: (ch.hue | 0) === i ? ico('check') : '' }); b.addEventListener('click', () => { ch.hue = i; redraw(); }); hues.append(b); });
        body.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Color'), hues]));
        if (ch.ed === '24' && speciesOf(R, ch) && traitOf(speciesOf(R, ch), 'Versatile')) {
          const row = el('div', { class: 'ck-chips' });
          R.feats.filter(f => /origin/i.test(f.t) && f.n !== backgroundFeat(R, ch)).forEach(f => { const b = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': ch.feats.includes(f.n), html: esc(f.n) }); b.addEventListener('click', () => { ch.feats = ch.feats.includes(f.n) ? [] : [f.n]; redraw(); }); row.append(b); });
          body.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Origin feat (Versatile)'), row]));
        }
        try { const s = compute(R, ch); body.append(el('div', { class: 'dn-preview', html: portrait(ch, true) + '<div><b>' + esc(ch.name || 'Unnamed') + '</b><span>' + esc(classLine(ch, d)) + '</span><span>HP ' + s.hp + ' · AC ' + s.ac + ' · Initiative ' + sg(s.init) + ' · Speed ' + s.speed + ' ft.</span></div>' })); } catch (e) {}
        if (!F.touch) inp.focus();
      }
      page.querySelectorAll('[data-mk]').forEach(b => b.addEventListener('click', () => mkStep(b.dataset.mk, dr, steps, si)));
    }
    function mkStep(a, dr, steps, si) {
      const ch = dr.ch, R = dataFor(ch.ed).R, step = steps[si][0];
      if (a === 'quit') { F.confirm({ title: 'Stop making this character?', text: 'What was chosen is kept until a new one is started.', ok: 'Stop' }).then(y => { if (y) { dr.on = 0; P.set('draft', dr); renderChars(); } }); return; }
      if (a === 'prev') { dr.step = Math.max(0, si - 1); P.set('draft', dr); renderChars(); page.scrollTop = 0; return; }
      const miss = (() => {
        if (step === 'class') { if (!ch.cls[0]) return 'Choose a class'; if (dr.lv >= subLevel(R, ch.cls[0].c) && subsOf(R, ch.cls[0].c).length && !ch.cls[0].sub) return 'Choose a subclass'; }
        if (step === 'species' && !ch.sp) return 'Choose a ' + (ch.ed === '14' ? 'race' : 'species');
        if (step === 'species' && R.species.some(s => s.of === ch.sp) && !ch.ssp) return 'Choose a subrace';
        if (step === 'bg') { if (!ch.bg) return 'Choose a background'; if (ch.ed === '24' && ch.bonus.reduce((a2, b) => a2 + b, 0) !== 3) return 'Give the background’s three points'; const sb = ch.ed === '14' ? speciesBonus(R, ch) : null; if (sb && sb.free && ch.bonus.reduce((a2, b) => a2 + b, 0) !== sb.free) return 'Choose the free ability increases'; }
        if (step === 'abil') { if (ch.method === 'buy' && buyCost(ch.base) > BUDGET) return 'Over the point budget'; if ((ch.method === 'std' || ch.method === 'roll') && new Set(ch.base.map((v, i) => i + ':' + v)).size !== 6) return ''; }
        if (step === 'skills') { const core = coreOf(R, ch.cls[0].c); if (ch.skills.filter(s => (core.skills || R.skills.map(k => k.n)).includes(s)).length < core.count) return 'Choose ' + core.count + ' class skills'; }
        return '';
      })();
      if (miss) { F.flash(miss); F.play('bad'); return; }
      if (si < steps.length - 1) { dr.step = si + 1; P.set('draft', dr); renderChars(); page.scrollTop = 0; F.play('slide'); return; }
      // done: the first level's hit points, the rolled ones after
      ch.cls[0].l = dr.lv;
      const cc = classOf(R, ch.cls[0].c);
      ch.hpRoll = ch.hpMode === 'roll' ? Array.from({ length: dr.lv - 1 }, () => 1 + Math.floor(Math.random() * cc.hd)) : [];
      if (!ch.name.trim()) ch.name = 'Unnamed ' + ch.cls[0].c;
      ch.id = ch.id || K.uid(); ch.cur.hp = null;
      saveChar(ch);
      dr.on = 0; P.set('draft', null); P.set('chOpen', ch.id); P.set('chSub', 'rolls');
      F.play('win'); F.confetti(); renderChars(); page.scrollTop = 0; F.flash(ch.name + ' is ready');
    }
    function abilStep(dr, body, redraw) {
      const ch = dr.ch, R = dataFor(ch.ed).R;
      body.append(K.seg({ options: [['std', 'Standard'], ['buy', 'Point buy'], ['roll', 'Rolled'], ['free', 'Own']], value: ch.method, label: 'Method', onChange: v => { ch.method = v; ch.base = v === 'buy' ? [8, 8, 8, 8, 8, 8] : v === 'std' ? STD.slice() : v === 'roll' ? rollScores(Math.random) : ch.base.slice(); if (v === 'std' || v === 'roll') ch.base = arrangeFor(ch, ch.base); redraw(); } }));
      const sb = ch.ed === '14' ? speciesBonus(R, ch).fixed : [0, 0, 0, 0, 0, 0], sc = scoresOf(R, ch);
      if (ch.method === 'buy') body.append(el('div', { class: 'dn-budget', html: 'Points left <b>' + (BUDGET - buyCost(ch.base)) + '</b> of ' + BUDGET }));
      if (ch.method === 'roll') { const b = el('button', { type: 'button', class: 'ck-b full', html: ico('dice') + '<span>Roll 4d6 six times, the lowest die dropped</span>' }); b.addEventListener('click', () => { ch.base = arrangeFor(ch, rollScores(Math.random)); F.play('roll'); redraw(); }); body.append(b); }
      const grid = el('div', { class: 'dn-abset' });
      AB.forEach((a, i) => {
        const row = el('div', { class: 'dn-abr' });
        row.append(el('span', { class: 'dn-abn', html: '<b>' + ABN[a] + '</b>' + (CL[ch.cls[0].c].prim.includes(a) ? '<small>primary</small>' : '') }));
        if (ch.method === 'buy' || ch.method === 'free') row.append(K.stepper({ value: ch.base[i], min: ch.method === 'buy' ? 8 : 3, max: ch.method === 'buy' ? 15 : 20, label: ABN[a], onChange: v => { const was = ch.base[i]; ch.base[i] = v; if (ch.method === 'buy' && buyCost(ch.base) > BUDGET) { ch.base[i] = was; F.flash('Over the budget'); } redraw(); } }));
        else { const s = el('select', { class: 'ck-in', 'aria-label': ABN[a] }); s.innerHTML = ch.base.map((v, j) => '<option value="' + j + '"' + (j === i ? ' selected' : '') + '>' + v + '</option>').join(''); s.addEventListener('change', () => { const j = +s.value, t = ch.base[i]; ch.base[i] = ch.base[j]; ch.base[j] = t; redraw(); }); row.append(s); }
        const bonus = sb[i] + ch.bonus[i];
        row.append(el('span', { class: 'dn-abf', html: (bonus ? '<small>+' + bonus + '</small>' : '') + '<b>' + sc[i] + '</b><span>' + sg(mod(sc[i])) + '</span>' }));
        grid.append(row);
      });
      body.append(grid);
      const asis = asiLevels(R, ch.cls[0].c).filter(l => l <= dr.lv).length;
      if (asis) {
        const used = ch.bonus.reduce((a2, b) => a2 + b, 0) - (ch.ed === '24' ? 3 : speciesBonus(R, ch).free);
        const box = el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Ability score improvements: ' + Math.max(0, used) + ' of ' + asis * 2)]), row = el('div', { class: 'ck-chips' });
        AB.forEach((a, i) => { const b = el('button', { type: 'button', class: 'ck-chip', html: ico('plus') + a.toUpperCase() }); b.addEventListener('click', () => { if (used >= asis * 2 || sc[i] >= 20) { F.flash(sc[i] >= 20 ? 'At most 20' : 'All improvements given'); return; } ch.bonus[i] += 1; redraw(); }); row.append(b); });
        const clr = el('button', { type: 'button', class: 'ck-chip', html: 'Clear' }); clr.addEventListener('click', () => { const keepB = ch.ed === '24' ? backgroundAbilities(R, ch) : []; ch.bonus = ch.ed === '24' ? ch.bonus.map((v, i) => (keepB.includes(AB[i]) ? Math.min(v, 2) : 0)) : [0, 0, 0, 0, 0, 0]; redraw(); }); row.append(clr);
        box.append(row); body.append(box);
      }
    }
    // the best of a set of scores goes to the class's primary abilities, then Constitution
    function arrangeFor(ch, vals) {
      const order = CL[ch.cls[0].c].prim.concat(['con', 'dex', 'wis', 'str', 'cha', 'int'].filter(a => !CL[ch.cls[0].c].prim.includes(a)));
      const s = vals.slice().sort((a, b) => b - a), out = [0, 0, 0, 0, 0, 0];
      order.forEach((a, i) => { out[AB.indexOf(a)] = s[i]; });
      return out;
    }
    function skillStep(dr, body, redraw) {
      const ch = dr.ch, R = dataFor(ch.ed).R, core = coreOf(R, ch.cls[0].c), from = core.skills || R.skills.map(k => k.n);
      const fixed = new Set(backgroundSkills(R, ch).concat(speciesSkills(R, ch).fixed)), sp = speciesSkills(R, ch);
      const chosen = ch.skills.filter(s => from.includes(s) && !fixed.has(s));
      body.append(el('p', { class: 'dn-small', html: fixed.size ? 'From the background and ' + (ch.ed === '14' ? 'race' : 'species') + ': <b>' + esc([...fixed].join(', ')) + '</b>' : '' }));
      const box = el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, ch.cls[0].c + ': choose ' + core.count + ' · ' + chosen.length + ' chosen')]), row = el('div', { class: 'ck-chips' });
      from.forEach(n => { const on = ch.skills.includes(n), fx2 = fixed.has(n); const b = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': on || fx2, disabled: fx2 || null, html: (on || fx2 ? ico('check') : '') + esc(n) }); b.addEventListener('click', () => { const i = ch.skills.indexOf(n); if (i >= 0) ch.skills.splice(i, 1); else if (chosen.length < core.count) ch.skills.push(n); else { F.flash('Already ' + core.count); return; } redraw(); }); row.append(b); });
      box.append(row); body.append(box);
      if (sp.pick.n) {
        const pool = (sp.pick.from || R.skills.map(k => k.n)).filter(n => !from.includes(n) || !ch.skills.includes(n));
        const extra = ch.skills.filter(s => !from.includes(s) || ch.skills.indexOf(s) >= 0 && chosen.indexOf(s) < 0 && !fixed.has(s));
        const box2 = el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'From the ' + (ch.ed === '14' ? 'race' : 'species') + ': choose ' + sp.pick.n)]), row2 = el('div', { class: 'ck-chips' });
        pool.forEach(n => { if (fixed.has(n)) return; const on = extra.includes(n); const b = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': on, html: (on ? ico('check') : '') + esc(n) }); b.addEventListener('click', () => { const i = ch.skills.indexOf(n); if (i >= 0) ch.skills.splice(i, 1); else if (extra.length < sp.pick.n) ch.skills.push(n); else { F.flash('Already ' + sp.pick.n); return; } redraw(); }); row2.append(b); });
        box2.append(row2); body.append(box2);
      }
      const expN = ch.cls[0].c === 'Rogue' ? (dr.lv >= 6 ? 4 : 2) : ch.cls[0].c === 'Bard' && dr.lv >= (ch.ed === '14' ? 3 : 2) ? (dr.lv >= (ch.ed === '14' ? 10 : 9) ? 4 : 2) : 0;
      if (expN) {
        const profs = [...new Set(ch.skills.concat([...fixed]))];
        const box3 = el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Expertise: choose ' + expN)]), row3 = el('div', { class: 'ck-chips' });
        profs.forEach(n => { const on = ch.exp.includes(n); const b = el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': on, html: (on ? '◆ ' : '') + esc(n) }); b.addEventListener('click', () => { const i = ch.exp.indexOf(n); if (i >= 0) ch.exp.splice(i, 1); else if (ch.exp.length < expN) ch.exp.push(n); redraw(); }); row3.append(b); });
        box3.append(row3); body.append(box3);
      }
    }
    // ---- the card as text, and on paper
    function charMd(ch) {
      const d = dataFor(ch.ed), s = compute(d.R, ch);
      const lines = ['## ' + (ch.name || 'Unnamed'), classLine(ch, d) + ' · ' + EDN[ch.ed] + ' rules', '', 'HP ' + (ch.cur.hp == null ? s.hp : ch.cur.hp) + '/' + s.hp + ' · AC ' + s.ac + ' · Initiative ' + sg(s.init) + ' · Speed ' + s.speed + ' ft. · Proficiency ' + sg(s.pb) + ' · Passive Perception ' + s.passive, '',
        AB.map((a, i) => a.toUpperCase() + ' ' + s.sc[i] + ' (' + sg(s.m[i]) + ')').join(' · '), 'Saves: ' + s.saves.map(x => x.a.toUpperCase() + ' ' + sg(x.v)).join(', '),
        'Skills: ' + s.skills.filter(k => k.prof).map(k => k.n + ' ' + sg(k.v)).join(', '), '', 'Attacks:'].concat(s.attacks.map(a => '- ' + a.n + ': ' + sg(a.hit) + ' to hit, ' + a.dmg + ' ' + a.type.toLowerCase()));
      s.casting.forEach(k => lines.push('', k.c + ' spells: save DC ' + k.dc + ', attack ' + sg(k.atk)));
      if (s.slots.some(Boolean)) lines.push('Slots: ' + s.slots.map((n, i) => (n ? (i + 1) + ':' + n : '')).filter(Boolean).join(' '));
      if (ch.spells.length) lines.push('Spells: ' + ch.spells.join(', '));
      if (s.res.length) lines.push('', 'Resources: ' + s.res.map(r => r.n + ' ' + (r.max === 99 ? '∞' : r.max)).join(', '));
      lines.push('', 'Features: ' + s.features.map(f => f.n).join(', '));
      if (ch.inv.length) lines.push('', 'Inventory: ' + ch.inv.map(i => i.n + (i.q > 1 ? ' ×' + i.q : '')).join(', '));
      lines.push('Coins: ' + ['pp', 'gp', 'ep', 'sp', 'cp'].filter(k => ch.coins[k]).map(k => ch.coins[k] + ' ' + k).join(', '));
      return lines.join('\n') + '\n';
    }
    function printChar(ch) {
      const d = dataFor(ch.ed), s = compute(d.R, ch), e2 = esc;
      const html = '<!doctype html><html><head><meta charset="utf-8"><title>' + e2(ch.name) + '</title><style>body{font:11pt Georgia,serif;margin:16mm;color:#111}h1{font-size:20pt;margin:0}h2{font-size:12pt;border-bottom:1px solid #7a1f1f;color:#7a1f1f;margin:14pt 0 4pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:2pt 5pt;text-align:left;font-size:10pt}.r{display:flex;gap:14pt;flex-wrap:wrap}.b{border:1px solid #333;padding:4pt 8pt;text-align:center}.b b{display:block;font-size:15pt}p{margin:3pt 0}</style></head><body>' +
        '<h1>' + e2(ch.name || 'Unnamed') + '</h1><p>' + e2(classLine(ch, d)) + ' · ' + EDN[ch.ed] + ' rules</p>' +
        '<div class="r">' + [['Hit points', s.hp], ['Armor class', s.ac], ['Initiative', sg(s.init)], ['Speed', s.speed + ' ft.'], ['Proficiency', sg(s.pb)], ['Passive Perception', s.passive]].map(x => '<div class="b">' + x[0] + '<b>' + x[1] + '</b></div>').join('') + '</div>' +
        '<h2>Abilities</h2><table><tr>' + AB.map(a => '<th>' + ABN[a] + '</th>').join('') + '</tr><tr>' + AB.map((a, i) => '<td>' + s.sc[i] + ' (' + sg(s.m[i]) + ') · save ' + sg(s.saves[i].v) + (s.saves[i].prof ? ' ●' : '') + '</td>').join('') + '</tr></table>' +
        '<h2>Skills</h2><p>' + s.skills.map(k => e2(k.n) + ' ' + sg(k.v) + (k.prof === 2 ? ' ◆' : k.prof ? ' ●' : '')).join(' · ') + '</p>' +
        '<h2>Attacks</h2><table>' + s.attacks.map(a => '<tr><td>' + e2(a.n) + '</td><td>' + sg(a.hit) + '</td><td>' + e2(a.dmg + ' ' + a.type.toLowerCase()) + '</td></tr>').join('') + '</table>' +
        (s.casting.length ? '<h2>Spellcasting</h2>' + s.casting.map(k => '<p>' + e2(k.c) + ': save DC ' + k.dc + ', attack ' + sg(k.atk) + '</p>').join('') + '<p>Slots: ' + s.slots.map((n, i) => (n ? ORD(i + 1) + ' ' + n : '')).filter(Boolean).join(' · ') + (s.pact ? ' · Pact ' + s.pact.n + ' of level ' + s.pact.lvl : '') + '</p><p>' + e2(ch.spells.join(', ')) + '</p>' : '') +
        '<h2>Features</h2>' + s.res.map(r => '<p><b>' + e2(r.n) + '</b> ' + (r.max === 99 ? '∞' : r.max) + '</p>').join('') + '<p>' + s.features.map(f => e2(f.n)).join(' · ') + '</p>' +
        '<h2>Equipment</h2><p>' + e2([ch.armor, ch.shield ? 'Shield' : '', ch.weapons.join(', '), ch.inv.map(i => i.n + (i.q > 1 ? ' ×' + i.q : '')).join(', ')].filter(Boolean).join(' · ')) + '</p><p>' + ['pp', 'gp', 'ep', 'sp', 'cp'].map(k => ch.coins[k] + ' ' + k).join(' · ') + '</p>' +
        (ch.notes ? '<h2>Notes</h2><p>' + e2(ch.notes).replace(/\n/g, '<br>') + '</p>' : '') + '</body></html>';
      const fr = el('iframe', { style: 'position:fixed;right:0;bottom:0;width:0;height:0;border:0', 'aria-hidden': 'true', 'data-cade-layer': '' });
      document.body.append(fr);
      const w = fr.contentWindow; w.document.open(); w.document.write(html); w.document.close();
      F.later(() => { try { w.focus(); w.print(); } catch (e) { K.toast('Could not open printing', 'error'); } F.later(() => fr.remove(), 1500); }, 150);
    }
    function giveSpell(sp) {
      const list = Chars.state.rows.filter(c => c.ed === ed && c.cls.some(k => sp.c.includes(k.c)));
      if (!list.length) { F.flash('No character of a class with this spell'); return; }
      F.sheet({ title: 'Give ' + sp.n + ' to', html: '<div class="ck-list">' + list.map(c => '<button type="button" class="ck-row" data-give="' + esc(c.id) + '">' + portrait(c) + '<span class="main"><b>' + esc(c.name) + '</b></span>' + (c.spells.includes(sp.n) ? ico('check') : ico('plus')) + '</button>').join('') + '</div>' });
      F.later(() => { F.qa('[data-give]').forEach(b => b.addEventListener('click', () => { const c = charById(b.dataset.give); if (!c.spells.includes(sp.n)) c.spells.push(sp.n); saveChar(c); F.unsheet(); F.flash(sp.n + ' for ' + c.name); })); }, 0);
    }
    // =====================================================================
    // Notes
    // =====================================================================
    const NK = [['session', 'Session', 'calendar'], ['person', 'Person', 'user'], ['place', 'Place', 'pin'], ['quest', 'Quest', 'flag'], ['loot', 'Loot', 'bag'], ['note', 'Note', 'file']];
    const nkOf = k => NK.find(x => x[0] === k) || NK[5];
    const camps = () => Notes.state.rows.filter(r => r.k === 'camp').sort((a, b) => (a.o || 0) - (b.o || 0) || (a.u || 0) - (b.u || 0));
    const campNow = () => { const c = camps(); return c.find(x => x.id === P.ntCamp) || c[0] || null; };
    const notesIn = c => Notes.state.rows.filter(r => r.k !== 'camp' && r.c === (c ? c.id : ''));
    function newCamp(name) { const c = { id: K.uid(), u: Date.now(), o: camps().length, k: 'camp', c: '', t: name || 'Campaign', d: K.dayKey ? K.dayKey() : '', x: '', done: 0 }; putRow(Notes, c); P.set('ntCamp', c.id); return c; }
    function newNote(k, title, body) {
      const c = campNow() || newCamp('Campaign');
      const n = { id: K.uid(), u: Date.now(), o: 0, k, c: c.id, t: title || '', d: k === 'session' || k === 'note' ? K.dayKey() : '', x: body || '', done: 0 };
      if (k === 'session' && !title) n.t = 'Session ' + (notesIn(c).filter(x => x.k === 'session').length + 1);
      putRow(Notes, n); return n;
    }
    const mentionRe = /@([A-Z0-9][\w'’-]*(?: [A-Z][\w'’-]*)*)/g;
    function findByName(c, name) { const n = name.toLowerCase(), all = notesIn(c); return all.find(x => x.t.toLowerCase() === n) || all.find(x => x.t.toLowerCase().startsWith(n)) || null; }
    function noteText(note, c) {
      const h = md(note.x, { metric: !!P.metric, link: linker() });
      return h.replace(mentionRe, (m, name) => { const t = findByName(c, name); return '<button type="button" class="dn-l dn-at" data-note="' + (t ? esc(t.id) : '') + '" data-name="' + esc(name) + '">@' + esc(name) + '</button>'; });
    }
    function renderNotes(fresh) {
      page.classList.remove('dn-two');
      const c = campNow();
      if (!c) { page.innerHTML = '<div class="ck-empty">' + ico('file') + '<b>No campaign yet</b><span>Sessions, people, places, quests and loot, kept together.</span><button type="button" class="ck-b go" data-na="camp">' + ico('plus') + '<span>Start a campaign</span></button></div>'; return; }
      const open2 = P.ntOpen && Notes.state.rows.find(r => r.id === P.ntOpen && r.k !== 'camp');
      if (open2 && wasSplit) { page.classList.add('dn-two'); page.innerHTML = '<div class="dn-list-pane">' + noteList(c) + '</div><div class="dn-entry-pane">' + noteView(open2, c) + '</div>'; }
      else if (open2) page.innerHTML = noteView(open2, c);
      else page.innerHTML = noteList(c);
      wireNotes();
      if (fresh) restoreScroll('notes');
    }
    let ntQ = '';
    function noteList(c) {
      const kind = P.ntKind || '', q = norm(ntQ);
      let list = notesIn(c).filter(n => (!kind || n.k === kind) && (!q || norm(n.t + ' ' + n.x).includes(q)));
      list.sort((a, b) => (a.k === 'session' && b.k === 'session' ? (b.d || '').localeCompare(a.d || '') : 0) || (b.u || 0) - (a.u || 0));
      const counts = {}; notesIn(c).forEach(n => { counts[n.k] = (counts[n.k] || 0) + 1; });
      return '<div class="dn-nt"><div class="dn-nthead"><button type="button" class="ck-b dn-camp" data-na="camps">' + ico('folder') + '<span class="ck-cut">' + esc(c.t) + '</span>' + ico('down') + '</button><button type="button" class="ck-b go" data-na="add">' + ico('plus') + '<span>New</span></button></div>' +
        '<div class="dn-search">' + ico('search') + '<input class="ck-in" type="search" data-ntq placeholder="Search the campaign" aria-label="Search notes" value="' + esc(ntQ) + '"></div>' +
        '<div class="ck-chips line">' + [['', 'All']].concat(NK.map(k => [k[0], k[1] + (k[0] === 'person' ? 's' : k[0] === 'loot' ? '' : 's')])).map(k => '<button type="button" class="ck-chip" data-nk="' + k[0] + '" aria-pressed="' + (kind === k[0]) + '">' + k[1].replace('Persons', 'People') + (k[0] && counts[k[0]] ? ' ' + counts[k[0]] : '') + '</button>').join('') + '</div>' +
        (list.length ? '<div class="ck-list">' + list.map(n => { const k = nkOf(n.k); return '<button type="button" class="ck-row dn-nrow' + (n.id === P.ntOpen ? ' on' : '') + '" data-nopen="' + esc(n.id) + '">' + '<span class="dn-nic" aria-hidden="true">' + ico(k[2]) + '</span><span class="main"><b class="dn-n">' + esc(n.t || 'Untitled') + (n.k === 'quest' && n.done ? ' <span class="dn-tag">done</span>' : '') + '</b><span class="sub ck-cut">' + esc([k[1], n.d ? niceDate(n.d) : '', n.x.split('\n')[0].slice(0, 90)].filter(Boolean).join(' · ')) + '</span></span></button>'; }).join('') + '</div>'
          : '<div class="ck-empty">' + ico('file') + '<span>' + (q || kind ? 'Nothing here.' : 'Write the first session, or a person the party met.') + '</span></div>') + '</div>';
    }
    const niceDate = d => { const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
    let ntEdit = false;
    function noteView(n, c) {
      const k = nkOf(n.k), back = '<div class="dn-ebar">' + (!wasSplit ? '<button type="button" class="ck-b bare dn-back" data-na="list">' + ico('prev') + '<span>' + esc(c.t) + '</span></button>' : '') + '<span class="dn-ek">' + k[1] + '</span><button type="button" class="ck-b sm' + (ntEdit ? ' soft' : '') + '" data-na="edit" aria-pressed="' + ntEdit + '">' + ico(ntEdit ? 'check' : 'edit') + '<span>' + (ntEdit ? 'Done' : 'Edit') + '</span></button><button type="button" class="ck-b sq bare" data-na="nmore" aria-label="More for this note">' + ico('more') + '</button></div>';
      if (ntEdit || (!n.t && !n.x)) {
        ntEdit = true;
        return '<div class="dn-note">' + back.replace('aria-pressed="false"', 'aria-pressed="true"').replace(ico('edit') + '<span>Edit', ico('check') + '<span>Done') + '<div class="dn-form"><input class="ck-in dn-ntt" data-nf="t" placeholder="Title" aria-label="Title" value="' + esc(n.t) + '">' +
          '<div class="ck-fields"><label class="ck-field"><span class="ck-k">Kind</span><select class="ck-in" data-nf="k">' + NK.map(x => '<option value="' + x[0] + '"' + (x[0] === n.k ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label><label class="ck-field"><span class="ck-k">Date</span><input class="ck-in" type="date" data-nf="d" value="' + esc(n.d) + '"></label></div>' +
          '<textarea class="ck-in dn-ntx" data-nf="x" rows="12" placeholder="What happened. Write @Name to link a person, place or quest." aria-label="Text">' + esc(n.x) + '</textarea>' +
          (n.k === 'quest' ? '<button type="button" class="ck-switch" role="switch" data-na="done" aria-checked="' + !!n.done + '"><span>Done</span><i></i></button>' : '') + '</div></div>';
      }
      const back2 = notesIn(c).filter(x => x.id !== n.id && n.t && x.x.toLowerCase().includes('@' + n.t.toLowerCase().split(' ')[0]));
      return '<div class="dn-note">' + back + '<article class="dn-book"><h2>' + esc(n.t || 'Untitled') + '</h2><p class="dn-meta"><i>' + esc([k[1], n.d ? niceDate(n.d) : '', n.k === 'quest' ? (n.done ? 'done' : 'open') : ''].filter(Boolean).join(' · ')) + '</i></p>' + (n.x ? noteText(n, c) : '<p class="dn-small">Nothing written yet.</p>') + '</article>' +
        (back2.length ? '<div class="dn-sec">' + ico('link') + 'Mentioned in</div><div class="ck-list">' + back2.map(x => '<button type="button" class="ck-row" data-nopen="' + esc(x.id) + '"><span class="main"><b>' + esc(x.t || 'Untitled') + '</b><span class="sub">' + esc(nkOf(x.k)[1] + (x.d ? ' · ' + niceDate(x.d) : '')) + '</span></span></button>').join('') + '</div>' : '') + '</div>';
    }
    function wireNotes() {
      const q = F.q('[data-ntq]'); if (q) q.addEventListener('input', () => { ntQ = q.value; const box = q.closest('.dn-nt'), pos = q.selectionStart; const c = campNow(); box.outerHTML = noteList(c); wireNotes(); const q2 = F.q('[data-ntq]'); q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) {} });
      F.qa('[data-nf]').forEach(i => i.addEventListener('input', () => { const n = Notes.state.rows.find(r => r.id === P.ntOpen); if (!n) return; n[i.dataset.nf] = i.value; n.u = Date.now(); Notes.saveSoon(800); }));
      F.qa('select[data-nf]').forEach(i => i.addEventListener('change', () => { const n = Notes.state.rows.find(r => r.id === P.ntOpen); if (!n) return; n.k = i.value; n.u = Date.now(); Notes.save(); }));
    }
    F.on(page, 'click', e => {
      if (tab !== 'notes') return;
      const t = e.target, o = t.closest('[data-nopen]'), k = t.closest('[data-nk]'), a = t.closest('[data-na]'), at = t.closest('.dn-at');
      if (o) { Notes.save(); ntEdit = false; P.set('ntOpen', o.dataset.nopen); renderNotes(); page.scrollTop = 0; return; }
      if (at) { e.stopPropagation(); if (at.dataset.note) { ntEdit = false; P.set('ntOpen', at.dataset.note); renderNotes(); } else { const n = newNote('person', at.dataset.name, ''); ntEdit = true; P.set('ntOpen', n.id); renderNotes(); } return; }
      if (k) { P.set('ntKind', k.dataset.nk); renderNotes(); return; }
      if (a) noteAct(a.dataset.na, a);
    });
    function noteAct(a, btn) {
      const c = campNow(), n = Notes.state.rows.find(r => r.id === P.ntOpen);
      if (a === 'camp') { newCamp('Campaign'); renameCamp(); renderNotes(); return; }
      if (a === 'list') { Notes.save(); P.set('ntOpen', ''); ntEdit = false; renderNotes(true); return; }
      if (a === 'add') { F.menu(btn, NK.map(k => ({ label: k[1], icon: k[2], run: () => { const m = newNote(k[0], '', ''); ntEdit = true; P.set('ntOpen', m.id); renderNotes(); const ti = F.q('.dn-ntt'); if (ti && !F.touch) ti.focus(); } }))); return; }
      if (a === 'camps') { F.menu(btn, camps().map(x => ({ label: x.t, icon: 'folder', on: x.id === c.id, run: () => { P.set('ntCamp', x.id); P.set('ntOpen', ''); renderNotes(); } })).concat(['-', { label: 'New campaign', icon: 'plus', run: () => { newCamp('Campaign'); P.set('ntOpen', ''); renameCamp(); renderNotes(); } }, { label: 'Rename', icon: 'edit', run: () => renameCamp() }, camps().length > 1 ? { label: 'Delete this campaign', icon: 'trash', danger: true, run: () => F.confirm({ title: 'Delete ' + c.t + '?', text: 'Its ' + K.plural(notesIn(c).length, 'note') + ' go too, on all devices.', ok: 'Delete', no: true }).then(y => { if (!y) return; notesIn(c).forEach(x => removeRow(Notes, x.id)); removeRow(Notes, c.id); P.set('ntCamp', ''); P.set('ntOpen', ''); renderNotes(); }) } : null])); return; }
      if (!n) return;
      if (a === 'edit') { Notes.save(); ntEdit = !ntEdit; renderNotes(); if (ntEdit) { const x = F.q('.dn-ntx'); if (x && !F.touch) x.focus(); } return; }
      if (a === 'done') { n.done = n.done ? 0 : 1; n.u = Date.now(); Notes.save(); btn.setAttribute('aria-checked', !!n.done); F.play(n.done ? 'goal' : 'tap'); return; }
      if (a === 'nmore') F.menu(btn, [{ label: 'Put into the note', icon: 'edit', run: () => insert('## ' + (n.t || 'Untitled') + '\n' + (n.d ? '_' + niceDate(n.d) + '_\n\n' : '\n') + n.x + '\n') }, { label: 'Copy text', icon: 'copy', run: () => K.copy(n.t + '\n\n' + n.x, 'Copied') }, '-', { label: 'Delete', icon: 'trash', danger: true, run: () => { const was = JSON.parse(JSON.stringify(n)); removeRow(Notes, n.id); P.set('ntOpen', ''); ntEdit = false; renderNotes(); F.snack('Note deleted', 'Undo', () => { const g = Object.assign({}, Notes.state.gone); delete g[was.id]; Notes.state.gone = g; putRow(Notes, was); renderNotes(); }); } }]);
    }
    function renameCamp() {
      const c = campNow(); if (!c) return;
      const node = el('div', { class: 'dn-form', html: '<input class="ck-in" value="' + esc(c.t) + '" aria-label="Campaign name" maxlength="80">' });
      F.sheet({ title: 'Campaign name', node, buttons: [{ label: 'Keep', go: true, run: () => { c.t = node.querySelector('input').value.trim() || 'Campaign'; putRow(Notes, c); if (tab === 'notes') renderNotes(); } }] });
      const i = node.querySelector('input'); if (!F.touch) { i.focus(); i.select(); }
    }
    function quickNote(prefill) {
      const node = el('div', { class: 'dn-form', html: '<textarea class="ck-in" rows="6" placeholder="A quick note for ' + esc((campNow() || { t: 'the campaign' }).t) + '" aria-label="Quick note"></textarea>' });
      const ta = node.querySelector('textarea'); ta.value = prefill || '';
      F.sheet({ title: 'Quick note', node, buttons: [{ label: 'Keep', go: true, run: () => { const v = ta.value.trim(); if (!v) return; const first = v.split('\n')[0]; newNote('note', first.slice(0, 60), v.length > first.length || first.length > 60 ? v : ''); F.flash('Kept in Notes'); if (tab === 'notes') renderNotes(); } }] });
      if (!F.touch) ta.focus();
    }

    // =====================================================================
    // Dungeon Master
    // =====================================================================
    function renderDM(fresh) {
      page.classList.remove('dn-two');
      const sub = ['fight', 'enc', 'tables', 'screen'].includes(P.dmSub) ? P.dmSub : 'fight';
      page.innerHTML = '<div class="dn-dmtop"><div data-dmseg></div><button type="button" class="ck-b sm dn-timer" data-dm="timer" aria-label="Session timer">' + ico('timer') + '<span class="dn-tt">' + timerText() + '</span></button></div><div class="dn-dmb"></div>';
      const seg = K.seg({ cls: 'dn-dmseg', options: [['fight', 'Fight'], ['enc', 'Build'], ['tables', 'Tables'], ['screen', 'Screen']], value: sub, label: 'Dungeon Master', onChange: v => { P.set('dmSub', v); renderDM(); F.play('tap'); } });
      F.q('[data-dmseg]').append(seg);
      const b = F.q('.dn-dmb');
      if (sub === 'fight') b.innerHTML = fightHTML();
      else if (sub === 'enc') b.innerHTML = encHTML();
      else if (sub === 'tables') { b.innerHTML = '<div class="ck-empty">' + ico('dice') + '</div>'; needTables().then(() => { if (tab === 'dm' && P.dmSub === 'tables') { b.innerHTML = tablesHTML(); } }); }
      else b.innerHTML = screenHTML();
      if (fresh) restoreScroll('dm');
      tickTimer();
    }
    // ---- the session timer
    const timer = () => (isObj(P.timer) ? P.timer : { on: 0, at: 0, acc: 0 });
    const elapsed = () => { const t = timer(); return (t.acc || 0) + (t.on ? Date.now() - t.at : 0); };
    const timerText = () => { const s = Math.floor(elapsed() / 1000); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0'); };
    let tickT = 0;
    function tickTimer() { F.stop(tickT); const n = F.q('.dn-tt'); if (!n) return; n.textContent = timerText(); const b = n.closest('button'); b.setAttribute('aria-pressed', !!timer().on); b.classList.toggle('idle', !elapsed()); if (timer().on) tickT = F.later(tickTimer, 15000); }
    function timerMenu(btn) {
      const t = timer();
      F.menu(btn, [{ label: t.on ? 'Pause the session' : elapsed() ? 'Go on' : 'Start the session', icon: t.on ? 'pause' : 'play', run: () => { const x = timer(); if (x.on) P.set('timer', { on: 0, at: 0, acc: elapsed() }); else P.set('timer', { on: 1, at: Date.now(), acc: x.acc || 0 }); tickTimer(); } },
        { label: 'Back to 0:00', icon: 'restart', off: !elapsed(), run: () => { P.set('timer', { on: 0, at: 0, acc: 0 }); tickTimer(); } }]);
    }

    // ---- the fight
    function fightHTML() {
      const f = fight;
      if (!f.list.length) return '<div class="ck-empty">' + ico('target') + '<b>No fight yet</b><span>Add creatures and characters; initiative is rolled for them.</span><div class="ck-btns"><button type="button" class="ck-b go" data-fa="addm">' + ico('plus') + '<span>Creatures</span></button><button type="button" class="ck-b" data-fa="addp">' + ico('users') + '<span>Characters</span></button></div></div>';
      const cur = f.list[f.turn];
      const rows = f.list.map((c, i) => {
        const now = i === f.turn && f.on, pct = c.max ? Math.round(100 * c.hp / c.max) : 0, down = c.hp <= 0 && c.max > 0;
        const st = down ? (c.pc ? 'Down' : 'Defeated') : c.max && c.hp <= c.max / 2 ? 'Bloodied' : '';
        return '<div class="dn-fr' + (now ? ' now' : '') + (down ? ' down' : '') + (c.pc ? ' pc' : '') + '"' + (now ? ' aria-current="true"' : '') + ' data-fid="' + esc(c.id) + '">' +
          '<button type="button" class="dn-fi" data-fa="init" aria-label="Initiative ' + c.init + '">' + (now ? '<span class="dn-now" aria-hidden="true">▶</span>' : '') + c.init + '</button>' +
          '<div class="dn-fm"><button type="button" class="dn-fn" data-fa="row" aria-haspopup="menu">' + esc(c.n) + '</button>' +
          '<div class="dn-fc"><span class="dn-fac">AC ' + (c.ac || '—') + '</span>' + (c.pc ? '<span class="dn-tag">PC</span>' : '') + (now ? '<span class="dn-tag now">Turn</span>' : '') + (c.conds || []).map((x, j) => '<button type="button" class="ck-chip on sm" data-fa="cond-x" data-j="' + j + '">' + esc(x.n) + (x.left > 0 ? ' · ' + x.left : '') + ico('x') + '</button>').join('') + (c.conc ? '<span class="dn-tag conc">' + ico('target') + esc(c.conc) + '</span>' : '') +
          (c.la ? '<span class="dn-la" aria-label="Legendary actions ' + (c.la[0] - c.la[1]) + ' of ' + c.la[0] + '">' + Array.from({ length: c.la[0] }, (x, j) => '<button type="button" data-fa="la" data-j="' + j + '" class="' + (j < c.la[1] ? 'used' : '') + '" aria-label="Legendary action ' + (j + 1) + '">' + (j < c.la[1] ? ico('x') : 'L') + '</button>').join('') + '</span>' : '') + (st ? '<span class="dn-st">' + st + '</span>' : '') + '</div></div>' +
          '<button type="button" class="dn-fh" data-fa="hp" aria-label="Hit points ' + c.hp + ' of ' + c.max + '"><b>' + c.hp + (c.temp ? '<em>+' + c.temp + '</em>' : '') + '</b><span>/' + c.max + '</span><span class="dn-hpm"><i style="width:' + pct + '%"></i></span></button>' +
          '</div>';
      }).join('');
      return '<div class="dn-fhead"><div class="dn-round"><span class="ck-k">Round</span><b>' + f.round + '</b></div><div class="dn-fnow">' + (f.on && cur ? '<span class="ck-k">Now</span><b class="ck-cut">' + esc(cur.n) + '</b>' : '<span class="ck-k">Ready</span><b>' + K.plural(f.list.length, 'combatant') + '</b>') + '</div>' +
        '<button type="button" class="ck-b sq" data-fa="prev" aria-label="Previous turn (P)"' + (f.on ? '' : ' disabled') + '>' + ico('prev') + '</button><button type="button" class="ck-b go dn-next" data-fa="next">' + (f.on ? '<span>Next turn</span>' + ico('next') : ico('play') + '<span>Begin</span>') + '</button><button type="button" class="ck-b sq" data-fa="fmore" aria-label="More for the fight">' + ico('more') + '</button></div>' +
        '<div class="dn-fl">' + rows + '</div><div class="ck-btns dn-fadd"><button type="button" class="ck-b" data-fa="addm">' + ico('plus') + '<span>Creatures</span></button><button type="button" class="ck-b" data-fa="addp">' + ico('users') + '<span>Characters</span></button><button type="button" class="ck-b" data-fa="addo">' + ico('plus') + '<span>Other</span></button></div>';
    }
    const saveFight = () => { P.set('fight', fight); };
    function redrawFight() { if (tab !== 'dm' || P.dmSub !== 'fight') return; const b = F.q('.dn-dmb'); if (b) { const t = page.scrollTop; b.innerHTML = fightHTML(); page.scrollTop = t; } }
    function turn(d) {
      if (!fight.list.length) return;
      if (!fight.on) { sortFight(fight); fight.on = 1; fight.turn = 0; fight.round = 1; }
      else if (d > 0) nextTurn(fight); else prevTurn(fight);
      saveFight(); redrawFight(); F.play(d > 0 ? 'tick' : 'tock');
      const c = fight.list[fight.turn]; if (c) { F.say('Round ' + fight.round + ', ' + c.n); const row = F.q('.dn-fr.now'); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: K.still() ? 'auto' : 'smooth' }); }
    }
    function addCombatant(c) { fight.list.push(Object.assign({ id: K.uid(), init: 0, dex: 0, hp: 0, max: 0, temp: 0, ac: 0, pc: 0, ref: '', grp: '', conds: [], conc: '', la: null, gone: 0, note: '' }, c)); if (fight.on) sortFight(fight); }
    function addMonsters(b, n, how) {
      const mod2 = b.in != null ? b.in : mod(b.ab[1]), init = roll('1d20', Math.random).total + mod2;
      const same = fight.list.filter(c => c.ref === 'beast:' + b.n).length;
      for (let i = 0; i < n; i++) { const hp = hpOf(b, how, Math.random); addCombatant({ n: b.n + (n > 1 || same ? ' ' + (same + i + 1) : ''), init, dex: b.ab[1], hp, max: hp, ac: b.ac, ref: 'beast:' + b.n, grp: n > 1 ? b.n : '', la: b.la && b.la.length ? [3, 0] : null }); }
      sortFight(fight); saveFight();
    }
    function addMonstersSheet(e) {
      const node = el('div', { class: 'dn-addm' }); let pickB = e ? e.o : null, n = 1;
      const how = el('div'), cnt = K.stepper({ value: 1, min: 1, max: 20, label: 'How many', onChange: v => { n = v; } });
      const hs = K.seg({ options: [['avg', 'Average HP'], ['roll', 'Rolled HP']], value: P.hpHow || 'avg', label: 'Hit points', onChange: v => P.set('hpHow', v) });
      how.append(el('div', { class: 'ck-fields' }, [el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'How many'), cnt]), el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'Hit points'), hs])]));
      const list = el('div', { class: 'ck-list dn-pickl' }), inp = el('input', { class: 'ck-in', placeholder: 'Search creatures', 'aria-label': 'Search creatures' }), chosen = el('div', { class: 'dn-chosen' });
      const beasts = D.B.concat(Own.state.rows.filter(r => r.k === 'beast' && r.ed === ed && r.d).map(r => r.d)), bix = makeIndex(beasts.map(b => ({ n: b.n, t: b.tp, b })));
      const draw = () => { const q = inp.value.trim(); const r = search(bix, q, null, 40); list.innerHTML = r.map(x => '<button type="button" class="ck-row" data-b="' + esc(x.n) + '"><span class="main"><b>' + esc(x.n) + '</b><span class="sub">CR ' + crText(x.b.cr) + ' · ' + esc(x.b.sz + ' ' + x.b.tp) + ' · HP ' + x.b.hp + ' · AC ' + x.b.ac + '</span></span>' + (pickB && pickB.n === x.n ? ico('check') : '') + '</button>').join(''); chosen.textContent = pickB ? pickB.n + ' · CR ' + crText(pickB.cr) : ''; };
      list.addEventListener('click', ev => { const r = ev.target.closest('[data-b]'); if (!r) return; pickB = beasts.find(b => b.n === r.dataset.b); draw(); F.play('tap'); });
      inp.addEventListener('input', draw);
      if (!e) node.append(inp, list);
      node.append(chosen, how); draw();
      F.sheet({ title: e ? 'Add ' + e.n + ' to the fight' : 'Add creatures', node, full: !e, buttons: [{ label: 'Add', go: true, run: () => { if (!pickB) { F.flash('Choose a creature'); return false; } addMonsters(pickB, n, P.hpHow || 'avg'); F.play('put'); F.flash(n + ' × ' + pickB.n + ' in the fight'); redrawFight(); } }] });
      if (!e && !F.touch) inp.focus();
    }
    function addPlayersSheet() {
      const list = chars(); if (!list.length) { addOther(true); return; }
      const pick = new Set(list.filter(c => !fight.list.some(f => f.ref === 'ch:' + c.id)).map(c => c.id));
      const node = el('div', { class: 'ck-list' });
      const draw = () => { node.innerHTML = list.map(c => '<button type="button" class="ck-row" data-p="' + esc(c.id) + '" aria-pressed="' + pick.has(c.id) + '">' + portrait(c) + '<span class="main"><b>' + esc(c.name) + '</b><span class="sub">Level ' + levelOf(c) + '</span></span>' + (pick.has(c.id) ? ico('check') : '') + '</button>').join(''); };
      node.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; if (pick.has(b.dataset.p)) pick.delete(b.dataset.p); else pick.add(b.dataset.p); draw(); });
      draw();
      Promise.all([...new Set(list.map(c => c.ed))].map(need)).then(() => {
        F.sheet({ title: 'Characters in the fight', node, buttons: [{ label: 'Someone else', run: () => { F.later(() => addOther(true), 0); } }, { label: 'Add, roll initiative', go: true, run: () => {
          pick.forEach(id => { const c = charById(id), d = dataFor(c.ed), s = compute(d.R, c); if (fight.list.some(f => f.ref === 'ch:' + id)) return; addCombatant({ n: c.name || 'Unnamed', init: roll('1d20', Math.random).total + s.init, dex: s.sc[1], hp: c.cur.hp == null ? s.hp : c.cur.hp, max: s.hp, temp: c.cur.temp, ac: s.ac, pc: 1, ref: 'ch:' + id, conc: c.cur.conc }); });
          sortFight(fight); saveFight(); redrawFight(); F.play('roll');
        } }] });
      });
    }
    function addOther(pc) {
      const node = el('div', { class: 'dn-form', html: '<label class="ck-field"><span class="ck-k">Name</span><input class="ck-in" data-k="n" placeholder="' + (pc ? 'Player character' : 'Name') + '"></label><div class="ck-fields"><label class="ck-field"><span class="ck-k">Initiative</span><input class="ck-in" data-k="init" inputmode="numeric" placeholder="roll"></label><label class="ck-field"><span class="ck-k">Hit points</span><input class="ck-in" data-k="hp" inputmode="numeric" placeholder="10"></label><label class="ck-field"><span class="ck-k">AC</span><input class="ck-in" data-k="ac" inputmode="numeric" placeholder="12"></label></div>' });
      F.sheet({ title: pc ? 'A character' : 'Someone or something', node, buttons: [{ label: 'Add', go: true, run: () => { const v = {}; node.querySelectorAll('[data-k]').forEach(i => { v[i.dataset.k] = i.value.trim(); }); if (!v.n) { F.flash('It needs a name'); return false; } const hp = +v.hp || 10; addCombatant({ n: v.n, init: v.init === '' ? roll('1d20', Math.random).total : +v.init || 0, hp, max: hp, ac: +v.ac || 0, pc: pc ? 1 : 0 }); sortFight(fight); saveFight(); redrawFight(); } }] });
      const i = node.querySelector('input'); if (!F.touch) i.focus();
    }
    F.on(page, 'click', e => {
      if (tab !== 'dm') return;
      const t = e.target, a = t.closest('[data-fa]'), dm = t.closest('[data-dm]');
      if (dm) { dmAct(dm.dataset.dm, dm); return; }
      if (!a) return;
      const row = a.closest('[data-fid]'), c = row && fight.list.find(x => x.id === row.dataset.fid), k = a.dataset.fa;
      if (k === 'next') return turn(1);
      if (k === 'prev') return turn(-1);
      if (k === 'addm') return addMonstersSheet(null);
      if (k === 'addp') return addPlayersSheet();
      if (k === 'addo') return addOther(false);
      if (k === 'fmore') return F.menu(a, [{ label: 'Roll initiative again', icon: 'dice', run: () => { const g = {}; fight.list.forEach(x => { if (x.pc) return; const key = x.grp || x.id; if (g[key] == null) g[key] = roll('1d20', Math.random).total + mod(x.dex || 10); x.init = g[key]; }); sortFight(fight); fight.turn = 0; saveFight(); redrawFight(); F.play('roll'); } },
        { label: 'Remove the defeated', icon: 'trash', run: () => { const cur = fight.list[fight.turn]; fight.list = fight.list.filter(x => x.pc || x.hp > 0 || !x.max); fight.turn = Math.max(0, fight.list.indexOf(cur)); saveFight(); redrawFight(); } },
        '-', { label: 'End the fight', icon: 'stop', danger: true, run: () => F.confirm({ title: 'End the fight?', text: 'Everyone leaves the initiative order.', ok: 'End it', no: true }).then(y => { if (y) { fight = { round: 1, turn: 0, list: [], on: 0 }; saveFight(); redrawFight(); } }) }]);
      if (!c) return;
      if (k === 'hp') return fightHp(c);
      if (k === 'init') return initSheet(c);
      if (k === 'ref') { if (c.ref.startsWith('beast:')) openKey(c.ref, null); else if (c.ref.startsWith('ch:')) { P.set('chOpen', c.ref.slice(3)); go('chars'); } return; }
      if (k === 'la') { const j = +a.dataset.j; c.la[1] = j < c.la[1] ? j : j + 1; saveFight(); redrawFight(); F.play('tap'); return; }
      if (k === 'cond-x') { const j = +a.dataset.j; c.conds.splice(j, 1); saveFight(); redrawFight(); return; }
      if (k === 'row') F.menu(a, [c.ref ? { label: c.ref.startsWith('ch:') ? 'Open the character' : 'Open the stat block', icon: c.ref.startsWith('ch:') ? 'user' : 'book', run: () => { if (c.ref.startsWith('beast:')) openKey(c.ref, null); else { P.set('chOpen', c.ref.slice(3)); go('chars'); } } } : null, { label: 'Damage or heal', icon: 'flame', run: () => fightHp(c) }, { label: 'Condition', icon: 'flag', run: () => fightCond(c) }, { label: c.conc ? 'End concentration' : 'Concentrating', icon: 'target', run: () => { if (c.conc) c.conc = ''; else { concSheet(c); return; } saveFight(); redrawFight(); } }, { label: 'Initiative', icon: 'dice', run: () => initSheet(c) },
        { label: 'Copy', icon: 'copy', run: () => { const x = JSON.parse(JSON.stringify(c)); x.id = K.uid(); x.n = c.n.replace(/ \d+$/, '') + ' ' + (fight.list.filter(y => y.ref === c.ref).length + 1); if (!c.pc) x.hp = x.max; fight.list.push(x); sortFight(fight); saveFight(); redrawFight(); } },
        '-', { label: 'Remove', icon: 'trash', danger: true, run: () => { const cur = fight.list[fight.turn], i = fight.list.indexOf(c); fight.list.splice(i, 1); fight.turn = Math.max(0, cur === c ? Math.min(i, fight.list.length - 1) : fight.list.indexOf(cur)); saveFight(); redrawFight(); F.snack(c.n + ' removed', 'Undo', () => { fight.list.splice(i, 0, c); sortFight(fight); saveFight(); redrawFight(); }); } }]);
    });
    function fightHp(c) {
      const node = el('div', { class: 'dn-hps', html: '<div class="dn-hpbig"><b>' + c.hp + '</b><span>of ' + c.max + (c.temp ? ' · +' + c.temp + ' temporary' : '') + '</span></div><input class="ck-in dn-hpin" inputmode="numeric" placeholder="Amount" aria-label="Amount"><div class="dn-quick">' + [1, 2, 5, 10].map(n => '<button type="button" class="ck-chip" data-n="' + n + '">' + n + '</button>').join('') + '</div>' });
      const inp = node.querySelector('input'), amt = () => Math.max(0, Math.floor(+inp.value || 0));
      node.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) inp.value = (+inp.value || 0) + +b.dataset.n; });
      const ch = c.ref.startsWith('ch:') && charById(c.ref.slice(3));
      const sync = () => { if (!ch) return; const d = dataFor(ch.ed); if (!d) return; ch.cur.hp = c.hp; ch.cur.temp = c.temp; saveChar(ch); };
      const sh = F.sheet({ title: c.n, node, buttons: [
        { label: 'Damage', no: true, run: () => { const n = amt(); if (!n) return false; const dc = damage(c, n); F.play('hit'); if (dc) F.flash(c.n + ': Constitution save DC ' + dc + ' to keep concentrating'); else if (c.hp === 0) F.flash(c.n + (c.pc ? ' is down' : ' is defeated')); sync(); saveFight(); redrawFight(); } },
        { label: 'Temp', run: () => { const n = amt(); if (!n) return false; c.temp = Math.max(c.temp || 0, n); sync(); saveFight(); redrawFight(); } },
        { label: 'Heal', go: true, run: () => { const n = amt(); if (!n) return false; c.hp = Math.min(c.max, c.hp + n); F.play('coin'); sync(); saveFight(); redrawFight(); } }] });
      if (!F.touch) inp.focus();
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sh.go.click(); } });
    }
    function fightCond(c) {
      const node = el('div', { class: 'dn-condp' }); let pick = '', left = 0;
      const st = K.stepper({ value: 0, min: 0, max: 100, label: 'Rounds', show: v => (v ? v + ' rounds' : 'Until removed'), onChange: v => { left = v; } });
      node.innerHTML = '<div class="ck-chips">' + CONDS.map(n => '<button type="button" class="ck-chip" data-c="' + n + '">' + n + '</button>').join('') + '</div>';
      node.append(el('div', { class: 'ck-field' }, [el('span', { class: 'ck-k' }, 'How long'), st]));
      node.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; pick = b.dataset.c; node.querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === pick)); });
      F.sheet({ title: 'Condition for ' + c.n, node, buttons: [{ label: 'Add', go: true, run: () => { if (!pick) { F.flash('Choose a condition'); return false; } c.conds.push({ n: pick, left: left || null }); saveFight(); redrawFight(); } }] });
    }
    function concSheet(c) {
      const node = el('div', { class: 'dn-form', html: '<input class="ck-in" placeholder="Spell" aria-label="Spell">' });
      F.sheet({ title: c.n + ' concentrates on', node, buttons: [{ label: 'Keep', go: true, run: () => { c.conc = node.querySelector('input').value.trim() || 'a spell'; saveFight(); redrawFight(); } }] });
    }
    function initSheet(c) {
      const node = el('div', { class: 'dn-form', html: '<input class="ck-in" inputmode="numeric" aria-label="Initiative" value="' + c.init + '">' });
      F.sheet({ title: 'Initiative of ' + c.n, node, buttons: [{ label: 'Roll', run: () => { c.init = roll('1d20', Math.random).total + mod(c.dex || 10); sortFight(fight); saveFight(); redrawFight(); } }, { label: 'Keep', go: true, run: () => { c.init = Math.round(+node.querySelector('input').value || 0); sortFight(fight); saveFight(); redrawFight(); } }] });
      const i = node.querySelector('input'); if (!F.touch) { i.focus(); i.select(); }
    }

    // ---- the encounter
    const party = () => (Array.isArray(P.party) ? P.party.map(n => K.clamp(n | 0, 1, 20)).slice(0, 12) : [3, 3, 3, 3]);
    const enc = () => (Array.isArray(P.enc) ? P.enc.filter(x => isObj(x) && x.n).slice(0, 30) : []);
    function addToEncounter(n, k) { const e = enc(), x = e.find(y => y.n === n); if (x) x.c = (x.c || 1) + k; else e.push({ n, c: k }); P.set('enc', e.filter(y => y.c > 0)); }
    function encHTML() {
      const pl = party(), ms = enc().map(x => ({ x, b: D.B.find(b => b.n === x.n) || (Own.state.rows.find(r => r.k === 'beast' && r.d && r.d.n === x.n) || {}).d })).filter(y => y.b);
      const r = encounter(D.R.budget || window.__dnd_rules24 && window.__dnd_rules24.budget || [], pl, ms.map(y => ({ xp: y.b.xp || XP_CR[y.b.cr] || 0, n: y.x.c })));
      const max = Math.max(r.budget[2] * 1.25, r.total, 1);
      const mark = (v, label) => '<span class="dn-bm" style="left:' + (100 * v / max) + '%"><i></i><small>' + label + '<br>' + K.num(v) + '</small></span>';
      return '<div class="dn-enc"><div class="dn-sec">' + ico('users') + 'The party<button type="button" class="ck-b sm dn-secb" data-dm="pfrom"' + (chars().length ? '' : ' disabled') + '>' + ico('user') + '<span>From characters</span></button></div>' +
        '<div class="dn-party">' + pl.map((l, i) => '<div class="dn-pl"><span class="ck-k">Player ' + (i + 1) + '</span><div class="ck-stepper"><button type="button" data-dm="pl-" data-i="' + i + '" aria-label="Lower level">' + ico('minus') + '</button><output>' + l + '</output><button type="button" data-dm="pl+" data-i="' + i + '" aria-label="Higher level">' + ico('plus') + '</button></div></div>').join('') +
        '<div class="dn-pl add"><button type="button" class="ck-b sq" data-dm="padd" aria-label="One player more">' + ico('plus') + '</button><button type="button" class="ck-b sq" data-dm="prem" aria-label="One player fewer"' + (pl.length > 1 ? '' : ' disabled') + '>' + ico('minus') + '</button></div></div>' +
        '<div class="dn-sec">' + ico('eye') + 'Creatures<button type="button" class="ck-b sm dn-secb" data-dm="eadd">' + ico('plus') + '<span>Add</span></button></div>' +
        (ms.length ? '<div class="ck-list">' + ms.map(y => '<div class="ck-row"><button type="button" class="main dn-l2" data-go="beast:' + esc(y.b.n) + '"><b>' + esc(y.b.n) + '</b><span class="sub">CR ' + crText(y.b.cr) + ' · ' + K.num(y.b.xp || XP_CR[y.b.cr] || 0) + ' XP each</span></button><div class="ck-stepper"><button type="button" data-dm="e-" data-n="' + esc(y.x.n) + '" aria-label="One fewer">' + ico('minus') + '</button><output>' + y.x.c + '</output><button type="button" data-dm="e+" data-n="' + esc(y.x.n) + '" aria-label="One more">' + ico('plus') + '</button></div></div>').join('') + '</div>' : '<p class="dn-small">Add creatures to weigh the fight.</p>') +
        '<div class="dn-weigh"><div class="dn-wt"><span class="ck-k">Total</span><b>' + K.num(r.total) + ' XP</b><span class="dn-rate r' + r.rating + '">' + ico(r.rating >= 3 ? 'flame' : r.rating ? 'scale' : 'check') + RATING[r.rating] + '</span></div>' +
        '<div class="dn-bar" role="img" aria-label="' + K.num(r.total) + ' XP against budgets of ' + r.budget.map(K.num).join(', ') + '"><span class="dn-bf r' + r.rating + '" style="width:' + Math.min(100, 100 * r.total / max) + '%"></span>' + mark(r.budget[0], 'Low') + mark(r.budget[1], 'Moderate') + mark(r.budget[2], 'High') + '</div></div>' +
        '<div class="ck-btns"><button type="button" class="ck-b" data-dm="eclear"' + (ms.length ? '' : ' disabled') + '>' + ico('trash') + '<span>Clear</span></button><button type="button" class="ck-b go" data-dm="efight"' + (ms.length ? '' : ' disabled') + '>' + ico('target') + '<span>To the fight</span></button></div></div>';
    }
    function dmAct(a, btn) {
      const redraw = () => { const b = F.q('.dn-dmb'), t = page.scrollTop; if (b) b.innerHTML = P.dmSub === 'enc' ? encHTML() : P.dmSub === 'tables' ? tablesHTML() : b.innerHTML; page.scrollTop = t; };
      const pl = party(), i = +btn.dataset.i;
      if (a === 'timer') return timerMenu(btn);
      if (a === 'pl-' || a === 'pl+') { pl[i] = K.clamp(pl[i] + (a === 'pl+' ? 1 : -1), 1, 20); P.set('party', pl); return redraw(); }
      if (a === 'padd') { pl.push(pl[pl.length - 1] || 1); P.set('party', pl.slice(0, 12)); return redraw(); }
      if (a === 'prem') { pl.pop(); P.set('party', pl.length ? pl : [1]); return redraw(); }
      if (a === 'pfrom') { P.set('party', chars().slice(0, 12).map(levelOf).map(l => l || 1)); return redraw(); }
      if (a === 'e+' || a === 'e-') { addToEncounter(btn.dataset.n, a === 'e+' ? 1 : -1); return redraw(); }
      if (a === 'eclear') { P.set('enc', []); return redraw(); }
      if (a === 'eadd') return encAddSheet(redraw);
      if (a === 'efight') { enc().forEach(x => { const b = D.B.find(y => y.n === x.n) || (Own.state.rows.find(r => r.k === 'beast' && r.d && r.d.n === x.n) || {}).d; if (b) addMonsters(b, x.c, P.hpHow || 'avg'); }); P.set('dmSub', 'fight'); renderDM(); F.play('go'); F.flash('In the fight; add the characters'); return; }
      if (a === 'tg') { P.set('tblG', btn.dataset.g); return redraw(); }
      if (a === 'troll') { rollTable(btn.dataset.t); return redraw(); }
      if (a === 'tcopy') { const r = (P.tblLast || [])[0]; if (r) K.copy(r.t, 'Copied'); return; }
      if (a === 'tnote') { const r = (P.tblLast || [])[0]; if (r) quickNote(r.t); return; }
      if (a === 'tins') { const r = (P.tblLast || [])[0]; if (r) insert(r.t + '\n'); return; }
    }
    function encAddSheet(after) {
      const node = el('div', { class: 'dn-addm' }), inp = el('input', { class: 'ck-in', placeholder: 'Search creatures, or CR 3', 'aria-label': 'Search creatures' }), list = el('div', { class: 'ck-list dn-pickl' });
      const bix = makeIndex(D.B.map(b => ({ n: b.n, t: b.tp + ' cr ' + crText(b.cr), b })));
      const draw = () => { const q = inp.value.trim(), m = /^cr\s*([\d/.]+)$/i.exec(q); const r = m ? D.B.filter(b => crText(b.cr) === m[1]).map(b => ({ n: b.n, b })) : search(bix, q, null, 40); list.innerHTML = r.map(x => '<button type="button" class="ck-row" data-b="' + esc(x.n) + '"><span class="main"><b>' + esc(x.n) + '</b><span class="sub">CR ' + crText(x.b.cr) + ' · ' + K.num(x.b.xp || XP_CR[x.b.cr]) + ' XP · ' + esc(x.b.tp) + '</span></span><span class="dn-cnt">' + ((enc().find(y => y.n === x.n) || {}).c || '') + '</span>' + ico('plus') + '</button>').join(''); };
      list.addEventListener('click', e => { const r = e.target.closest('[data-b]'); if (!r) return; addToEncounter(r.dataset.b, 1); draw(); F.play('put'); });
      inp.addEventListener('input', draw); node.append(inp, list); draw();
      F.sheet({ title: 'Creatures for the encounter', node, full: true, closed: after, buttons: [{ label: 'Done', go: true }] });
      if (!F.touch) inp.focus();
    }

    // ---- random tables
    function fill(id, depth, plain) {
      const T = TABLES.tables.find(t => t.id === id); if (!T || depth > 7) return '';
      const row = T.rows[Math.floor(Math.random() * T.rows.length)];
      return expand(row, depth, plain);
    }
    function expand(row, depth, plain) {
      return row.replace(/\{(\w+)(?::([^}]+))?\}|\[([^\]]+)\]/g, (m, id, arg, dice) => {
        if (dice) { const r = roll(dice.replace(/×/g, '*').replace(/\s/g, ''), Math.random); return r ? String(r.total) : dice; }
        if (id === 'item' || id === 'beast' || id === 'rarity') {
          let name = arg;
          if (id === 'rarity') { const pool = D.M.items.filter(x => x.r === arg && !/\((?:\+\d|[A-Z][a-z]+(?: [A-Z][a-z]+)*)\)$/.test(x.n)); const pool2 = pool.length ? pool : D.M.items.filter(x => x.r === arg); name = pool2.length ? pool2[Math.floor(Math.random() * pool2.length)].n : arg.toLowerCase() + ' magic item'; }
          const key = (id === 'beast' ? 'beast:' : 'magic:') + name, e = resolve(key) || (id === 'item' ? resolve('gear:' + name) : null);
          return plain ? name : e ? '\u0001' + e.key + '\u0002' + name + '\u0003' : name;
        }
        return fill(id, depth + 1, plain);
      });
    }
    function rollTable(id) {
      const T = TABLES.tables.find(t => t.id === id); if (!T) return;
      const raw = fill(id, 0, false);
      const html = esc(raw).replace(/\u0001([^\u0002]*)\u0002([^\u0003]*)\u0003/g, (m, k, n) => '<button type="button" class="dn-l" data-go="' + k + '">' + n + '</button>');
      const plain = raw.replace(/\u0001[^\u0002]*\u0002([^\u0003]*)\u0003/g, '$1');
      const last = (Array.isArray(P.tblLast) ? P.tblLast : []).filter(isObj).slice(0, 11);
      last.unshift({ id, n: T.n, h: html, t: plain, at: Date.now() });
      P.set('tblLast', last); F.play('card');
    }
    function tablesHTML() {
      const g = TABLES.groups.find(x => x[0] === P.tblG) ? P.tblG : 'people';
      const last = (Array.isArray(P.tblLast) ? P.tblLast : []).filter(x => isObj(x) && typeof x.h === 'string');
      const top = last[0];
      return '<div class="dn-tbl">' + (top ? '<div class="dn-tres"><span class="ck-k">' + esc(top.n) + '</span><p>' + top.h + '</p><div class="ck-btns"><button type="button" class="ck-b sm" data-dm="troll" data-t="' + esc(top.id) + '">' + ico('refresh') + '<span>Again</span></button><button type="button" class="ck-b sm" data-dm="tnote">' + ico('file') + '<span>Keep as note</span></button><button type="button" class="ck-b sm" data-dm="tins">' + ico('download') + '<span>Into the note</span></button><button type="button" class="ck-b sm sq" data-dm="tcopy" aria-label="Copy">' + ico('copy') + '</button></div></div>' : '') +
        '<div class="ck-chips line">' + TABLES.groups.map(x => '<button type="button" class="ck-chip" data-dm="tg" data-g="' + x[0] + '" aria-pressed="' + (x[0] === g) + '">' + esc(x[1]) + '</button>').join('') + '</div>' +
        '<div class="dn-tlist">' + TABLES.tables.filter(t => t.g === g && !t.hide).map(t => '<button type="button" class="dn-tb" data-dm="troll" data-t="' + t.id + '">' + ico('dice') + '<span>' + esc(t.n) + '</span></button>').join('') + '</div>' +
        (last.length > 1 ? '<div class="dn-sec">' + ico('clock') + 'Rolled before</div><div class="ck-list">' + last.slice(1).map(x => '<div class="ck-row dn-told"><span class="main"><span class="sub">' + esc(x.n) + '</span><span>' + x.h + '</span></span></div>').join('') + '</div>' : '') + '</div>';
    }

    // ---- the screen
    function screenHTML() {
      const e = ed, m = !!P.metric, ft = n => (m ? meters(n) + ' m' : n + ' ft.'), mi = n => (m ? Math.round(n * 16) / 10 + ' km' : n + ' mi.');
      const link = (k, t) => '<button type="button" class="dn-l" data-go="' + esc(k) + '">' + esc(t) + '</button>';
      const card = (title, body, k) => '<section class="dn-sc"><h3>' + (k ? link(k, title) : esc(title)) + '</h3>' + body + '</section>';
      const tbl = rows => '<table class="dn-st2">' + rows.map(r => '<tr>' + r.map((c, i) => (i ? '<td>' : '<th>') + c + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</table>';
      const acts = e === '14' ? ['Attack', 'Cast a Spell', 'Dash', 'Disengage', 'Dodge', 'Help', 'Hide', 'Ready', 'Search', 'Use an Object'] : ['Attack', 'Dash', 'Disengage', 'Dodge', 'Help', 'Hide', 'Influence', 'Magic', 'Ready', 'Search', 'Study', 'Utilize'];
      const actKey = n => { const r = resolve('rule:' + n); return r ? r.key : 'rule:Actions in Combat'; };
      const exh = e === '14' ? tbl([['1', 'Disadvantage on ability checks'], ['2', 'Speed halved'], ['3', 'Disadvantage on attacks and saves'], ['4', 'Hit point maximum halved'], ['5', 'Speed 0'], ['6', 'Death']]) : '<p>Each level: d20 tests −2 per level, speed −5 ft. per level. Level 6: death. A long rest removes one level.</p>';
      return '<div class="dn-screen">' +
        card('Conditions', '<div class="ck-chips">' + CONDS.map(n => '<button type="button" class="ck-chip" data-go="rule:' + n + '">' + n + '</button>').join('') + '</div>') +
        card('Difficulty', tbl([['Very easy', 'DC 5'], ['Easy', 'DC 10'], ['Medium', 'DC 15'], ['Hard', 'DC 20'], ['Very hard', 'DC 25'], ['Nearly impossible', 'DC 30']])) +
        card('Cover', tbl([['Half', '+2 AC and Dexterity saves'], ['Three-quarters', '+5 AC and Dexterity saves'], ['Total', 'Can’t be targeted directly']]), 'rule:Cover') +
        card('Actions', '<div class="ck-chips">' + acts.map(n => '<button type="button" class="ck-chip" data-go="' + esc(actKey(n)) + '">' + n + '</button>').join('') + '</div>') +
        card('Travel pace', tbl([['', 'Minute', 'Hour', 'Day']].concat(e === '14' ? [['Fast', ft(400), mi(4), mi(30)], ['Normal', ft(300), mi(3), mi(24)], ['Slow', ft(200), mi(2), mi(18)]] : [['Fast', ft(400), mi(4), mi(30)], ['Normal', ft(300), mi(3), mi(24)], ['Slow', ft(200), mi(2), mi(18)]])) +
          (e === '14' ? '<p>Fast: −5 to passive Perception. Slow: able to use stealth.</p>' : '<p>Fast: disadvantage on Perception, Survival and Stealth. Normal: disadvantage on Stealth. Slow: advantage on Perception and Survival.</p>'), e === '14' ? 'rule:Travel Pace' : 'rule:Travel Pace') +
        card('Light', tbl([['Candle', ft(5) + ' bright', '+' + ft(5) + ' dim'], ['Torch', ft(20) + ' bright', '+' + ft(20) + ' dim'], ['Lamp', ft(15) + ' bright', '+' + ft(30) + ' dim'], ['Hooded lantern', ft(30) + ' bright', '+' + ft(30) + ' dim'], ['Bullseye lantern', ft(60) + ' cone', '+' + ft(60) + ' dim']]) + '<p>Dim light: lightly obscured. Darkness: heavily obscured.</p>') +
        card('Exhaustion', exh, 'rule:Exhaustion') +
        card('Hazards', '<p>Falling: ' + rbtn('1d6', '1d6', 'dice') + ' per ' + ft(10) + ', at most 20d6, then prone.</p><p>Holding breath: 1 + Constitution modifier minutes (at least 30 seconds).</p>', e === '14' ? 'rule:Falling' : 'rule:Falling') +
        '</div>';
    }

    render(true);
  }

  Cade.registerWidget({
    name: 'DnD Encyclopedia 5e',
    description: 'Spells, monsters, items and rules of 5e, characters with a reference card, notes and Dungeon Master tools',
    icon: '🐉',
    tags: 'dnd,5e,tabletop,rpg,spells,monsters,character,dungeon master,initiative,dice,srd,d20,stat block,encounter,campaign,notes,d&d,dungeons,dragons,roll',
    open
  });
})();
