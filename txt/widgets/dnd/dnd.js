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
    ch.cls.forEach((c, ci) => { const cc = classOf(R, c.c); if (!cc) return; for (let i = 0; i < c.l; i++) { const first1 = ci === 0 && i === 0; const gain = first1 ? cc.hd : ch.hpMode === 'roll' && ch.hpRoll[n] ? ch.hpRoll[n] : cc.hd / 2 + 1; hp += Math.max(1, gain + m[2]); hd[cc.hd] = (hd[cc.hd] || 0) + 1; n++; } });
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
//__PAGE__
})();
