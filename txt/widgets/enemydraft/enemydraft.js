/* Enemy Draft — give the enemy your rubbish. All your tin figures stand at your edge; drag the worst ones across to the
 * enemy. Each give pulls up one more strip of the ground, and the figures that love or hate it gain or lose strength at
 * once. When half are given, the battle runs by itself. Rules, battle, rival and levels need no page:
 * node txt/widgets/enemydraft/enemydraft.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The figures: strength (pips), toughness, the one thing each does, three words about it.
  // =========================================================================
  //            power hp  horse  thing     words
  const FIG = {
    recruit:   [1, 10, 0, '',        'Green. Weak.'],
    swords:    [3, 10, 0, '',        'Plain good soldier'],
    veteran:   [5, 12, 0, '',        'Old, tough, strong'],
    knight:    [5, 12, 1, 'mud-',    'Sinks in mud'],
    archer:    [3, 10, 0, 'rain-',   'Shoots first. Rain-shy.'],
    snail:     [2, 14, 0, 'rain+',   'Loves the rain'],
    goatrider: [2, 10, 0, 'hill+',   'Loves the hills'],
    swimmer:   [2, 10, 0, 'river+',  'Loves the river'],
    bandit:    [2, 10, 0, 'forest+', 'Loves the forest'],
    moths:     [1, 10, 0, 'night+',  'Wild at night'],
    balloon:   [4, 10, 0, 'wind-',   'Fears the wind'],
    spear:     [3, 10, 0, 'horse',   'Beats horses'],
    lancer:    [4, 10, 1, 'charge',  'Triple first blow'],
    fireworks: [2, 10, 0, 'scare',   'Scares enemy horses'],
    coward:    [4, 10, 0, 'runs',    'Runs when outnumbered'],
    hermit:    [1, 10, 0, 'alone',   'Fierce when alone'],
    cook:      [1, 10, 0, 'heal',    'Heals hurt friends'],
    drummer:   [1, 10, 0, 'drum',    'Friends hit harder'],
    giant:     [7, 16, 0, 'clumsy',  'Squashes friends too'],
    poet:      [0, 10, 0, 'poet',    'Falls, friends rage'],
    jester:    [0, 10, 0, 'joke',    'Makes his foe laugh'],
    scarecrow: [0, 20, 0, 'decoy',   'Draws every blow'],
    turncoat:  [3, 10, 0, 'turn',    'Joins whoever leads'],
    mirror:    [3, 12, 0, 'mirror',  'Arrows bounce back'],
    witch:     [2, 10, 0, 'curse',   'Curses their strongest'],
    wolves:    [3, 10, 0, 'pack',    'Love the huntsman'],
    huntsman:  [3, 10, 0, 'pack',    'Loves the hounds'],
    oldgen:    [4, 10, 0, 'feud',    'Hates the young general'],
    younggen:  [4, 10, 0, 'feud',    'Hates the old general']
  };
  const NAME = { recruit: 'Recruit', swords: 'Swordsman', veteran: 'Veteran', knight: 'Knight', archer: 'Archer', snail: 'Siege Snail', goatrider: 'Goat Rider', swimmer: 'Swimmer', bandit: 'Bandit', moths: 'Moths', balloon: 'Balloonist', spear: 'Spearman', lancer: 'Lancer', fireworks: 'Firework Man', coward: 'Coward', hermit: 'Hermit', cook: 'Cook', drummer: 'Drummer', giant: 'Giant', poet: 'Poet', jester: 'Jester', scarecrow: 'Scarecrow', turncoat: 'Turncoat', mirror: 'Mirror Knight', witch: 'Witch', wolves: 'Hounds', huntsman: 'Huntsman', oldgen: 'Old General', younggen: 'Young General' };
  const IDS = Object.keys(FIG);
  const D = {};
  IDS.forEach(id => { const r = FIG[id]; D[id] = { id, p: r[0], hp: r[1], horse: !!r[2], thing: r[3], words: r[4], name: NAME[id] }; });
  // the ground: what each strip does (who loves it, who hates it)
  const GROUNDS = ['meadow', 'mud', 'river', 'hill', 'forest', 'rain', 'night', 'wind'];
  const GROUND_NAME = { meadow: 'Meadow', mud: 'Mud', river: 'River', hill: 'Hills', forest: 'Forest', rain: 'Rain', night: 'Night', wind: 'Wind' };
  const LOVE = { 'rain+': 'rain', 'hill+': 'hill', 'river+': 'river', 'forest+': 'forest', 'night+': 'night' };
  const HATE = { 'mud-': 'mud', 'rain-': 'rain', 'wind-': 'wind' };
  const thingGround = t => LOVE[t] || HATE[t] || '';
  const ROUNDS = 12;
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);

  // =========================================================================
  // Strength before the fight: what the ground, the other side and friends do. The pips in the picture.
  // f: { strips: [ground], shown: n } → the grounds that count are those shown
  // =========================================================================
  function grounds(strips, shown) { const o = {}; strips.slice(0, shown == null ? strips.length : shown).forEach(g => { o[g] = 1; }); return o; }
  // armies: [ [ids of side 0], [ids of side 1] ]; opt.relic: { side: { boots, umbrella, flag, banner } } → [[power…], [power…]]
  function powers(armies, gr, opt) {
    opt = opt || {};
    const out = armies.map(a => a.map(u => D[u].p));
    const has = (s, u) => armies[s].includes(u), horses = s => armies[s].some(u => D[u].horse);
    armies.forEach((a, s) => {
      const rel = (opt.relics && opt.relics[s]) || {};
      a.forEach((u, i) => {
        const d = D[u]; let p = out[s][i];
        const love = LOVE[d.thing], hate = HATE[d.thing];
        if (love && gr[love]) p += 4;
        if (hate && gr[hate] && !(rel.boots && hate === 'mud') && !(rel.umbrella && hate === 'rain')) p = hate === 'mud' ? 1 : 0;
        if (d.thing === 'horse' && horses(1 - s)) p += 3;
        if (d.thing === 'pack' && has(s, u === 'wolves' ? 'huntsman' : 'wolves')) p += 3;
        if (d.thing === 'feud' && has(s, u === 'oldgen' ? 'younggen' : 'oldgen')) p = 0;
        out[s][i] = p;
      });
    });
    armies.forEach((a, s) => {
      const drums = a.filter(u => u === 'drummer').length;
      const banner = opt.relics && opt.relics[s] && opt.relics[s].banner ? 1 : 0;
      a.forEach((u, i) => { const b = drums - (u === 'drummer' ? 1 : 0) + banner; if (b > 0 && out[s][i] > 0) out[s][i] += b; });
      if (has(1 - s, 'fireworks')) a.forEach((u, i) => { if (D[u].horse) out[s][i] = Math.min(out[s][i], 1); });
    });
    armies.forEach((a, s) => {
      const curses = armies[1 - s].filter(u => u === 'witch').length;
      for (let c = 0; c < curses; c++) {
        let best = -1; a.forEach((u, i) => { if (best < 0 || out[s][i] > out[s][best]) best = i; });
        if (best >= 0) out[s][best] = Math.max(0, out[s][best] - 3);
      }
    });
    return out;
  }
  // gone before the fight: balloons in the wind
  const blownAway = (u, gr) => D[u].thing === 'wind-' && !!gr.wind;

  // =========================================================================
  // The battle: rounds; in each every standing figure strikes the enemy nearest across. Deterministic.
  // → { win: 0 you, 1 them, -1 draw, stand: [n0, n1], hp: [sum0, sum1], max: [m0, m1], margin, events: [round: [ev]], key }
  // =========================================================================
  function battle(armies, strips, opt) {
    opt = opt || {};
    const gr = grounds(strips), pw = powers(armies, gr, opt);
    const fs = [];
    armies.forEach((a, s) => a.forEach((u, i) => {
      const d = D[u], hp0 = opt.wounds && opt.wounds[s] && opt.wounds[s][i] != null ? opt.wounds[s][i] : d.hp;
      fs.push({ n: fs.length, s, s0: s, i, u, x: (i + 0.5) / a.length, p: pw[s][i], hp: hp0, max: d.hp, alive: true, gone: '', rage: 0, first: true });
    }));
    const flag = s => !!(opt.relics && opt.relics[s] && opt.relics[s].flag);
    const rounds = [], pre = [];
    fs.forEach(f => { if (blownAway(f.u, gr)) { f.alive = false; f.gone = 'blown'; pre.push({ k: 'blown', a: f.n }); } });
    const standing = s => fs.filter(f => f.alive && f.s === s);
    const total = s => standing(s).reduce((t, f) => t + f.hp, 0);
    const power = f => f.p + f.rage + (D[f.u].thing === 'alone' && standing(f.s).length === 1 ? 5 : 0);
    function target(f, side) {
      const foes = standing(side === undefined ? 1 - f.s : side);
      if (!foes.length) return null;
      const decoy = foes.find(x => x.u === 'scarecrow');
      if (decoy) return decoy;
      let best = null;
      foes.forEach(x => { if (!best || Math.abs(x.x - f.x) < Math.abs(best.x - f.x) - 1e-9) best = x; });
      return best;
    }
    function kill(f, ev, why) {
      f.alive = false; f.hp = Math.min(f.hp, 0);
      ev.push({ k: 'fall', a: f.n, why });
      if (f.u === 'poet') standing(f.s).forEach(x => { x.rage += 2; ev.push({ k: 'rage', a: x.n }); });
    }
    // the volley: bows shoot first
    const vol = [];
    fs.filter(f => f.alive && f.u === 'archer' && f.p > 0).forEach(f => {
      const t = target(f); if (!t) return;
      if (t.u === 'mirror') { vol.push({ k: 'shot', a: f.n, b: t.n, d: f.p, back: true }); f.hp -= f.p; }
      else { vol.push({ k: 'shot', a: f.n, b: t.n, d: f.p }); t.hp -= f.p; }
    });
    fs.filter(f => f.alive && f.hp <= 0).forEach(f => kill(f, vol, 'shot'));
    pre.push(...vol);
    let r = 0;
    while (r < ROUNDS && standing(0).length && standing(1).length) {
      r++;
      const ev = [];
      // the turncoat looks who leads, before the third round
      if (r === 3) fs.filter(f => f.alive && f.u === 'turncoat').forEach(f => {
        const mine = total(f.s), theirs = total(1 - f.s);
        if (theirs > mine) { f.s = 1 - f.s; ev.push({ k: 'turn', a: f.n }); }
      });
      // cowards run when their side has fewer standing
      fs.filter(f => f.alive && f.u === 'coward' && !flag(f.s)).forEach(f => {
        if (standing(f.s).length < standing(1 - f.s).length) { f.alive = false; f.gone = 'ran'; ev.push({ k: 'ran', a: f.n }); }
      });
      if (!standing(0).length || !standing(1).length) { rounds.push(ev); break; }
      // who laughs: the jester's foe
      const laugh = new Set();
      fs.filter(f => f.alive && f.u === 'jester').forEach(f => { const t = target(f); if (t) { laugh.add(t.n); ev.push({ k: 'joke', a: f.n, b: t.n }); } });
      const hits = [];
      fs.filter(f => f.alive).forEach(f => {
        const p = power(f);
        if (laugh.has(f.n)) { ev.push({ k: 'laugh', a: f.n }); return; }
        if (p > 0) { const t = target(f); if (t) { const dmg = f.u === 'lancer' && f.first ? p * 3 : p; hits.push([f, t, dmg]); ev.push({ k: 'hit', a: f.n, b: t.n, d: dmg }); } }
        f.first = false;
        if (f.u === 'giant') {
          let n = null; standing(f.s).forEach(x => { if (x !== f && (!n || Math.abs(x.x - f.x) < Math.abs(n.x - f.x))) n = x; });
          if (n) { hits.push([f, n, 2]); ev.push({ k: 'squash', a: f.n, b: n.n, d: 2 }); }
        }
      });
      hits.forEach(h => { h[1].hp -= h[2]; });
      // the cooks: the most hurt friend still standing
      fs.filter(f => f.alive && f.u === 'cook' && f.hp > 0).forEach(f => {
        let m = null; standing(f.s).forEach(x => { if (x !== f && x.hp > 0 && x.hp < x.max && (!m || x.max - x.hp > m.max - m.hp)) m = x; });
        if (m) { m.hp = Math.min(m.max, m.hp + 3); ev.push({ k: 'heal', a: f.n, b: m.n, d: 3 }); }
      });
      fs.filter(f => f.alive && f.hp <= 0).forEach(f => kill(f, ev, 'hit'));
      rounds.push(ev);
    }
    const stand = [standing(0).length, standing(1).length], hp = [total(0), total(1)];
    const win = stand[0] && !stand[1] ? 0 : stand[1] && !stand[0] ? 1 : hp[0] > hp[1] ? 0 : hp[1] > hp[0] ? 1 : -1;
    const all = armies[0].length + armies[1].length ? fs.reduce((t, f) => t + f.max, 0) : 1;
    const margin = (hp[0] - hp[1]) / all;
    return { win, stand, hp, margin, pre, rounds, fs, pw, key: keyOf(armies, strips, pw, fs, win, opt) };
  }
  // the one picture that says why: the figure whose ground or friend moved the fight most, on the losing side if it fell
  function keyOf(armies, strips, pw, fs, win, opt) {
    let best = null;
    const loser = win === 0 ? 1 : 0;
    fs.forEach(f => {
      const d = D[f.u], ch = pw[f.s] ? pw[f.s][f.i] - d.p : 0;
      let score = Math.abs(ch) + (f.gone ? 6 : 0) + (d.thing ? 0.5 : 0) + (f.s === loser && ch < 0 ? 2 : 0) + (f.s !== loser && ch > 0 ? 2 : 0);
      if (f.u === 'poet' && !f.alive) score += 4;
      if (f.u === 'turncoat') score += 1;
      if (!best || score > best.score) best = { score, n: f.n, u: f.u, s: f.s, ch, gone: f.gone };
    });
    return best && best.score >= 2 ? best : null;
  }
  // a short line for the key picture
  function why(k, strips) {
    if (!k) return '';
    const d = D[k.u], gr = grounds(strips);
    if (k.gone === 'blown') return d.name + ' blew away';
    if (k.gone === 'ran') return d.name + ' ran off';
    if (k.u === 'poet') return 'The poet’s fall';
    if (d.thing === 'mud-' && gr.mud) return d.name + ' sank in the mud';
    if (d.thing === 'rain-' && gr.rain) return 'Rain soaked the bows';
    if (LOVE[d.thing] && gr[LOVE[d.thing]]) return d.name + ' loved the ' + GROUND_NAME[LOVE[d.thing]].toLowerCase();
    if (d.thing === 'horse' && k.ch > 0) return 'Spears beat horses';
    if (d.horse && k.ch < 0) return d.name + ' took fright';
    if (d.thing === 'feud' && k.ch < 0) return 'The generals argued';
    if (d.thing === 'pack' && k.ch > 0) return 'Hounds and huntsman';
    return d.name + ': ' + d.words.toLowerCase().replace(/\.$/, '');
  }

  // =========================================================================
  // The draft. cfg: { pool: [ids], strips: [grounds], give: n (how many go to them), rival: bool (they give you too,
  // in turns), garrison: [ids] (theirs from the start), company: [ids] (yours from the start), relics }
  // s.side[i]: 0 in your hands, 1 given to them, 2 given to you (rival: locked)
  // =========================================================================
  function newDraft(cfg) {
    return { cfg, side: cfg.pool.map(() => 0), log: [] };
  }
  const given = s => s.side.filter(x => x === 1).length;
  const received = s => s.side.filter(x => x === 2).length;
  const keepN = s => s.cfg.pool.length - s.cfg.give;
  // whose turn: 0 you give to them, 1 they give to you (rival), -1 done
  function turn(s) {
    const g = given(s), r = received(s), need = s.cfg.give, keep = keepN(s);
    if (!s.cfg.rival) return g >= need ? -1 : 0;
    if (g >= need && r >= keep) return -1;
    if (g >= need) return 1;
    if (r >= keep) return 0;
    const first = s.cfg.first === 1 ? 1 : 0;
    return (s.log.length % 2 === 0) ? first : 1 - first;
  }
  const free = s => s.side.map((x, i) => (x === 0 ? i : -1)).filter(i => i >= 0);
  function give(s, i, who) {
    if (s.side[i] !== 0) return false;
    const t = turn(s);
    if (t < 0 || (who != null && who !== t)) return false;
    s.side[i] = t === 0 ? 1 : 2;
    s.log.push([t, i]);
    return true;
  }
  // how many strips one sees: one at the start, one more per give
  const shown = s => Math.min(s.cfg.strips.length, (s.cfg.spy ? s.cfg.strips.length : 1) + s.log.length);
  // the order in which given figures stand with them: as given, then any others
  function foeOrder(s) { const o = []; s.log.forEach(x => { if (s.side[x[1]] === 1 && !o.includes(x[1])) o.push(x[1]); }); s.side.forEach((x, i) => { if (x === 1 && !o.includes(i)) o.push(i); }); return o; }
  // the two armies as they will stand (in pool order); free ones count as yours in a solo draft
  function armies(s, done) {
    const c = s.cfg, mine = (c.company || []).slice(), theirs = (c.garrison || []).slice();
    c.pool.forEach((u, i) => { const x = s.side[i]; if (x === 2 || (x === 0 && !c.rival) || (x === 0 && done)) mine.push(u); });
    foeOrder(s).forEach(i => theirs.push(c.pool[i]));
    return [mine, theirs];
  }
  const done = s => turn(s) < 0;
  function fight(s) { return battle(armies(s), s.cfg.strips, { relics: s.cfg.relics, wounds: s.cfg.wounds ? [s.cfg.wounds, null] : null }); }
  // what the battle will be from here, on the ground known so far: completions of the free figures, sampled
  // → { avg, best, worst } of the margin (−1 … 1, yours positive)
  function outlook(s, n, seed) {
    const c = s.cfg, sh = shown(s), seen = c.strips.slice(0, sh), f = free(s), r = K.rng(seed || ('ol' + s.log.map(x => x.join('.')).join(',')));
    const needG = c.give - given(s), all = [];
    const combos = [];
    const pick = (start, left, acc) => { if (combos.length > 4000) return; if (!left) { combos.push(acc.slice()); return; } for (let i = start; i <= f.length - left; i++) { acc.push(f[i]); pick(i + 1, left - 1, acc); acc.pop(); } };
    pick(0, needG, []);
    let list = combos;
    if (list.length > (n || 48)) { list = r.shuffle(list.slice()).slice(0, n || 48); }
    list.forEach(cmb => {
      const side = s.side.slice(); f.forEach(i => { side[i] = cmb.includes(i) ? 1 : 2; });
      const t = { cfg: c, side, log: s.log };
      all.push(battle(armies(t), seen, { relics: c.relics }).margin);
    });
    if (!all.length) { const b = battle(armies(s, true), seen, { relics: c.relics }); all.push(b.margin); }
    return { avg: all.reduce((a, b) => a + b, 0) / all.length, best: Math.max(...all), worst: Math.min(...all), n: all.length };
  }
  // the rival's give: the free figure that is worst for you, on the ground it knows (mind: 0 careless … 1 sharp)
  function rivalPick(s, sharp) {
    const f = free(s); if (!f.length) return -1;
    const r = K.rng('rv' + s.log.length + ':' + f.join('.'));
    if (sharp < 1 && r() > sharp) return r.pick(f);
    let best = -1, bv = Infinity;
    f.forEach(i => {
      const t = { cfg: s.cfg, side: s.side.slice(), log: s.log.concat([[1, i]]) };
      t.side[i] = 2;
      const v = outlook(t, 24, 'rv' + i).avg;
      if (v < bv - 1e-9) { bv = v; best = i; }
    });
    return best;
  }
  // stars: a win; half of yours standing; nobody of yours lost (or as many standing as the best play keeps)
  function stars(res, n, top) {
    if (res.win !== 0) return 0;
    const st = res.stand[0], want = Math.min(n, top || n);
    return st >= want ? 3 : st >= Math.ceil(n / 2) ? 2 : 1;
  }

  // =========================================================================
  // The ladder: each battle one new figure or one new thought. strips[0] is seen from the start.
  // =========================================================================
  const L = (pool, strips, o) => { const l = Object.assign({ pool: pool.split(' '), strips: strips.split(' '), give: Math.floor(pool.split(' ').length / 2) }, o || {}); l.garrison = l.garrison ? l.garrison.split(' ') : []; return l; };
  const LEVELS = [
    L('recruit swords recruit veteran recruit swords', 'meadow meadow meadow meadow'),
    L('swords knight recruit swords veteran recruit', 'meadow mud meadow meadow'),
    L('spear recruit knight swords lancer recruit', 'meadow meadow meadow meadow'),
    L('archer recruit snail swords archer recruit', 'meadow rain meadow meadow', { garrison: 'swords' }),
    L('goatrider knight swords recruit goatrider spear', 'meadow meadow hill mud', { garrison: 'recruit' }),
    L('coward swords recruit coward veteran recruit', 'meadow meadow meadow meadow'),
    L('cook swords recruit veteran cook recruit', 'meadow river meadow meadow', { garrison: 'archer' }),
    L('wolves recruit swords huntsman swimmer recruit', 'meadow meadow river meadow'),
    L('giant recruit swords recruit swords veteran', 'meadow meadow meadow meadow'),
    L('swords veteran poet recruit recruit recruit', 'meadow meadow meadow meadow', { garrison: 'recruit recruit' }),
    L('jester veteran recruit knight swords recruit swords coward', 'meadow meadow meadow meadow mud', { garrison: 'recruit' }),
    L('scarecrow archer swords recruit archer veteran recruit swords', 'meadow meadow forest meadow meadow', { garrison: 'archer' }),
    L('turncoat swords recruit bandit veteran recruit spear knight', 'meadow meadow meadow forest meadow', { garrison: 'recruit recruit' }),
    L('moths archer swords moths recruit veteran knight recruit', 'meadow meadow night meadow mud', { garrison: 'recruit recruit' }),
    L('balloon swords goatrider balloon recruit veteran recruit spear', 'meadow hill meadow wind meadow', { garrison: 'recruit swords' }),
    L('witch veteran swords recruit giant recruit swords cook', 'meadow meadow meadow meadow meadow', { garrison: 'archer' }),
    L('mirror archer swords archer recruit veteran archer recruit', 'meadow meadow meadow rain meadow', { garrison: 'recruit recruit recruit' }),
    L('fireworks knight spear lancer swords recruit knight recruit', 'meadow meadow meadow mud meadow', { garrison: 'recruit swords' }),
    L('hermit swords recruit coward veteran recruit cook swords', 'meadow meadow meadow meadow meadow', { garrison: 'recruit' }),
    L('drummer recruit swords recruit drummer veteran swords coward', 'meadow meadow meadow meadow meadow', { garrison: 'recruit' }),
    L('oldgen younggen swords recruit veteran recruit spear knight', 'meadow meadow meadow meadow mud', { garrison: 'recruit swords' }),
    L('poet giant swords recruit jester veteran recruit scarecrow', 'meadow meadow meadow meadow meadow', { rival: true }),
    L('swimmer bandit goatrider snail moths knight archer balloon swords recruit', 'meadow river forest hill rain night', { garrison: 'veteran' }),
    L('wolves huntsman coward cook giant recruit spear lancer swords veteran', 'meadow meadow mud meadow meadow meadow', { garrison: 'swords' }),
    L('turncoat poet jester scarecrow witch mirror archer archer recruit swords', 'meadow rain meadow meadow forest meadow', { garrison: 'recruit recruit' }),
    L('oldgen younggen drummer fireworks knight lancer spear coward hermit recruit', 'meadow meadow meadow mud meadow meadow', { rival: true }),
    L('balloon balloon goatrider snail archer moths cook swords recruit veteran giant spear', 'meadow wind hill meadow rain night meadow', { garrison: 'recruit recruit veteran' }),
    L('knight knight lancer spear spear fireworks swimmer bandit recruit veteran coward drummer', 'meadow mud river forest meadow meadow meadow', { garrison: 'swords' }),
    L('poet jester turncoat scarecrow witch giant cook mirror archer wolves huntsman recruit', 'meadow meadow rain meadow night meadow meadow', { rival: true, garrison: 'archer' }),
    L('giant veteran knight lancer archer coward hermit oldgen younggen drummer moths balloon', 'meadow wind mud night rain hill meadow', { rival: true })
  ];
  // how many of yours the best play keeps standing (three stars); checked by the test
  const TOP = [3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 3, 2, 3, 4, 4, 3, 4, 3, 3, 4, 3, 2, 3, 4, 6, 4, 6, 6, 4, 4];
  LEVELS.forEach((l, i) => { l.id = 'L' + (i + 1); l.no = i + 1; l.top = TOP[i]; });
  // a figure is first met in the battle where it appears first
  const FIRST = {}; LEVELS.forEach(l => l.pool.forEach(u => { if (!FIRST[u]) FIRST[u] = l.no; }));

  // =========================================================================
  // The daily pool and the run
  // =========================================================================
  function randLevel(r, n, unlocked, o) {
    o = o || {};
    const ids = (unlocked && unlocked.length >= 6 ? unlocked : IDS).slice();
    const pool = []; for (let i = 0; i < n; i++) pool.push(r.pick(ids));
    const gs = GROUNDS.filter(g => g !== 'meadow'), strips = ['meadow'];
    const len = Math.floor(n / 2) + 1;
    for (let i = 1; i < len; i++) strips.push(r() < 0.45 ? 'meadow' : r.pick(gs));
    return Object.assign({ pool, strips, give: Math.floor(n / 2) }, o);
  }
  const daily = day => Object.assign(randLevel(K.rng('enemydraft-daily:' + day), 10, null), { id: 'daily', daily: day });
  const RUN_LEN = 8;
  const RELICS = {
    boots: ['Boots', 'Mud can’t hold yours'],
    umbrella: ['Umbrella', 'Rain can’t spoil your bows'],
    flag: ['Flag', 'Your cowards stay'],
    banner: ['Banner', 'Every one of yours +1'],
    spyglass: ['Spyglass', 'See the whole field at once']
  };
  // the run's next battle: pool 6, their garrison grows; battles 4 and 8 are bosses that give you figures too
  function runLevel(run) {
    const r = K.rng('run:' + run.seed + ':' + run.step), boss = run.step === 3 || run.step === 7;
    const lv = randLevel(r, boss ? 8 : 6, null, { rival: boss, first: 0 });
    const gar = [], gn = Math.max(0, Math.round(run.step * 0.6) + (boss ? 1 : 0) + Math.max(0, run.company.length - 3));
    for (let i = 0; i < gn; i++) gar.push(r.pick(['recruit', 'swords', 'swords', 'veteran', 'spear', 'archer', 'knight', 'coward', 'giant', 'bandit']));
    const rel = {}; run.relics.forEach(k => { rel[k] = 1; });
    return Object.assign(lv, { id: 'run', garrison: gar, company: run.company.map(c => c.u), wounds: run.company.map(c => c.hp), relics: [rel, {}], spy: !!rel.spyglass, boss });
  }
  function newRun(seed) { return { seed: String(seed), step: 0, company: [], relics: [], won: 0, over: false, offer: null }; }
  // after a battle of the run: survivors stay (healed a little), an offer of three, or the end
  function runAfter(run, res, won) {
    const o = JSON.parse(JSON.stringify(run));
    if (!won) { o.over = true; return o; }
    o.won++;
    const mine = res.fs.filter(f => f.s === 0 && f.alive).map(f => ({ u: f.u, hp: Math.min(D[f.u].hp, Math.max(1, f.hp) + 4) }));
    o.company = mine.slice(0, 6);
    o.step++;
    if (o.step >= RUN_LEN) { o.over = true; o.offer = null; return o; }
    const r = K.rng('offer:' + o.seed + ':' + o.step), list = [];
    const relicsLeft = Object.keys(RELICS).filter(k => !o.relics.includes(k));
    list.push({ k: 'fig', u: r.pick(IDS.filter(u => u !== 'recruit')) });
    list.push(relicsLeft.length ? { k: 'relic', r: r.pick(relicsLeft) } : { k: 'fig', u: r.pick(IDS) });
    list.push({ k: 'fig', u: r.pick(['veteran', 'giant', 'knight', 'spear', 'cook', 'drummer', 'archer', 'swords']) });
    o.offer = list;
    return o;
  }
  // a run kept on this device, made sound (an older version's run, or a broken one, is dropped)
  function cleanRun(r) {
    if (!isObj(r) || typeof r.seed !== 'string' || !Array.isArray(r.company) || !Array.isArray(r.relics)) return null;
    const step = r.step | 0, won = r.won | 0;
    if (step < 0 || step > RUN_LEN || won < 0 || won > RUN_LEN || r.rung != null) return null;
    const company = r.company.filter(c => isObj(c) && D[c.u]).slice(0, 6).map(c => ({ u: c.u, hp: K.clamp(+c.hp || D[c.u].hp, 1, D[c.u].hp) }));
    const relics = r.relics.filter(k => RELICS[k]);
    const offer = Array.isArray(r.offer) ? r.offer.filter(o => isObj(o) && ((o.k === 'fig' && D[o.u]) || (o.k === 'relic' && RELICS[o.r]))) : null;
    return { seed: r.seed, step, company, relics, won, over: !!r.over || step >= RUN_LEN, offer: offer && offer.length ? offer : null };
  }
  function runTake(run, i) {
    const o = JSON.parse(JSON.stringify(run)), x = o.offer && o.offer[i];
    if (!x) return o;
    if (x.k === 'relic') o.relics.push(x.r); else if (o.company.length < 6) o.company.push({ u: x.u, hp: D[x.u].hp });
    else { o.company.sort((a, b) => D[a.u].p - D[b.u].p); o.company[0] = { u: x.u, hp: D[x.u].hp }; }
    o.offer = null;
    return o;
  }

  // =========================================================================
  // What is kept on all devices: { lv: { L1: stars }, run: { best, runs }, daily: { day: stars }, seen: { id: 1 }, stats }
  // Older versions kept { camp, run: { best: rung }, daily: { day: score }, seen, stats }: the battles were others; days and seen stay.
  // =========================================================================
  const LV_IDS = {}; LEVELS.forEach(l => { LV_IDS[l.id] = 1; });
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const lv = {}, daily0 = {}, seen = {};
    if (isObj(raw.lv)) Object.keys(raw.lv).forEach(k => { const v = raw.lv[k] | 0; if (LV_IDS[k] && v > 0) lv[k] = K.clamp(v, 1, 3); });
    if (isObj(raw.daily)) Object.keys(raw.daily).forEach(d => { const v = raw.daily[d]; if (/^\d{4}-\d\d-\d\d$/.test(d) && typeof v === 'number' && isFinite(v) && v >= 0) daily0[d] = raw.lv ? K.clamp(Math.round(v), 0, 3) : (v > 0 ? 1 : 0); });
    if (isObj(raw.seen)) Object.keys(raw.seen).forEach(k => { if (D[k] && raw.seen[k]) seen[k] = 1; });
    const run = isObj(raw.run) && raw.lv ? raw.run : {}, st = isObj(raw.stats) ? raw.stats : {};
    const num = v => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
    return { lv, run: { best: Math.min(RUN_LEN, num(run.best)), runs: num(run.runs) }, daily: daily0, seen, stats: { fights: num(st.fights), wins: num(st.wins) } };
  }
  function merge(a, b) {
    const maxs = (x, y) => { const o = Object.assign({}, x); Object.keys(y).forEach(k => { o[k] = Math.max(o[k] || 0, y[k]); }); return o; };
    return { lv: maxs(a.lv, b.lv), run: { best: Math.max(a.run.best, b.run.best), runs: Math.max(a.run.runs, b.run.runs) }, daily: maxs(a.daily, b.daily), seen: Object.assign({}, a.seen, b.seen), stats: { fights: Math.max(a.stats.fights, b.stats.fights), wins: Math.max(a.stats.wins, b.stats.wins) } };
  }
  // the first battle not yet won, or the last
  function nextLevel(state) { const l = LEVELS.find(x => !state.lv[x.id]); return l ? l.no : LEVELS.length; }
  // levels open: all won ones and the next three after the last won
  function openUpTo(state) { let last = 0; LEVELS.forEach(l => { if (state.lv[l.id]) last = l.no; }); return Math.min(LEVELS.length, Math.max(last + 3, nextLevel(state))); }

  const Game = { FIG, D, IDS, NAME, GROUNDS, GROUND_NAME, LOVE, HATE, thingGround, grounds, powers, battle, why, newDraft, turn, free, foeOrder, give, shown, armies, done, fight, outlook, rivalPick, stars, given, received, LEVELS, FIRST, randLevel, daily, RUN_LEN, RELICS, runLevel, newRun, runAfter, runTake, cleanRun, clean, merge, nextLevel, openUpTo, ROUNDS };
  if (NODE) {
    module.exports = Game;
    return;
  }
  const PAINT = {
    tin:  { coat: '#9ea5ab', coat2: '#b8bec3', trim: '#d9dde0', pants: '#878e94', hat: '#737a80', skin: '#cfd2d4', metal: '#e6e9eb', wood: '#958a7c', ink: '#3a3f44', base: '#7c857a', baseTop: '#97a094', glow: '#f3e7b0' },
    blue: { coat: '#2f5ca9', coat2: '#4b7bc8', trim: '#f2cf68', pants: '#ede8db', hat: '#1d2843', skin: '#f2c9a2', metal: '#dfe4ea', wood: '#8b5a31', ink: '#121827', base: '#3b6a39', baseTop: '#4f8249', glow: '#ffd75e' },
    red:  { coat: '#b9382c', coat2: '#d65a4b', trim: '#f4eee0', pants: '#2c2825', hat: '#2a1f1a', skin: '#ecbf97', metal: '#dfe4ea', wood: '#7a4b29', ink: '#210f0b', base: '#3b6a39', baseTop: '#4f8249', glow: '#ffd75e' },
    wild: { coat: '#6b4a32', coat2: '#87613f', trim: '#c9a778', pants: '#4b3322', hat: '#3a281a', skin: '#d2a77d', metal: '#dfe4ea', wood: '#6b4a32', ink: '#1d130b', base: '#5b6b45', baseTop: '#6f8455', glow: '#ffd75e' }
  };
  // color-safe extra: a pattern on the coat
  function paintOf(side, look) { return side === 'tin' ? PAINT.tin : side === 'wild' ? PAINT.wild : PAINT[side]; }

  function art(g, u, x, y, s, side, o) {
    o = o || {};
    const P = paintOf(side, o), k = s / 10;
    g.save();
    g.translate(x, y);
    if (o.tilt) g.rotate(o.tilt);
    g.scale(k * (o.face < 0 ? -1 : 1), k);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = Math.max(0.8, k * 0.3) / k;
    const ink = P.ink;
    const F = (fill) => { g.fillStyle = fill; g.fill(); g.strokeStyle = ink; g.stroke(); };
    const poly = (pts, fill) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); F(fill); };
    const ell = (cx, cy, rx, ry, fill) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 6.2832); F(fill); };
    const rect = (x0, y0, w, h, fill) => { g.beginPath(); g.rect(x0, y0, w, h); F(fill); };
    const rr = (x0, y0, w, h, r, fill) => { K.rr(g, x0, y0, w, h, r); F(fill); };
    const line = (x0, y0, x1, y1, w, col) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = ink; g.lineWidth = w + 0.55; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; };
    const dot = (cx, cy, r, fill) => { g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fillStyle = fill; g.fill(); };
    const arcS = (cx, cy, r, a0, a1, w, col) => { g.beginPath(); g.arc(cx, cy, r, a0, a1); g.strokeStyle = ink; g.lineWidth = w + 0.55; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; };

    // ---- the base: round for the near army, square for the far one, plain for tin
    if (!o.nobase) {
      const sq = o.square;
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(0.5, 0.9, 3.9, 1.2, 0, 0, 6.2832); g.fill();
      if (sq) { rr(-3.4, -0.7, 6.8, 1.7, 0.4, P.base); rr(-3.4, -1.0, 6.8, 1.0, 0.4, P.baseTop); }
      else { ell(0, 0.25, 3.5, 1.15, P.base); ell(0, -0.1, 3.5, 1.0, P.baseTop); }
    }
    if (o.dim) g.globalAlpha *= o.dim;

    // ---- a person; returns nothing, draws in place. w: how they stand
    function man(m) {
      m = m || {};
      const sc = m.sc || 1, dx = m.dx || 0, dy = m.dy || 0;
      g.save(); g.translate(dx, dy); g.scale(sc, sc);
      const coat = m.coat || P.coat, long = m.robe;
      if (!m.nolegs) {
        if (long) poly([-1.7, -0.6, 1.7, -0.6, 1.25, -6.9, -1.25, -6.9], coat);
        else {
          rect(-1.25, -3.9, 1.05, 3.5, m.pants || P.pants); rect(0.2, -3.9, 1.05, 3.5, m.pants || P.pants);
          rect(-1.35, -1.0, 1.25, 0.75, P.ink); rect(0.15, -1.0, 1.25, 0.75, P.ink);
        }
      }
      // body
      if (!long) poly([-1.55, -3.4, 1.55, -3.4, 1.3, -7.0, -1.3, -7.0], coat);
      if (m.apron) poly([-1.2, -3.0, 1.2, -3.0, 1.05, -6.2, -1.05, -6.2], '#f1efe9');
      if (m.half) { g.save(); g.beginPath(); g.rect(0, -7.1, 2, 3.8); g.clip(); poly([-1.55, -3.4, 1.55, -3.4, 1.3, -7.0, -1.3, -7.0], m.half); g.restore(); }
      // the army's mark on the chest: a sash (near), crossbelts (far)
      if (!m.nomark && side !== 'tin' && side !== 'wild' && !long && !m.apron) {
        if (o.square) { line(-1.1, -6.7, 1.0, -3.8, 0.42, P.trim); line(1.1, -6.7, -1.0, -3.8, 0.42, P.trim); }
        else line(-1.1, -6.8, 1.1, -3.9, 0.6, P.trim);
      }
      if (o.pattern && side !== 'tin') { g.save(); g.globalAlpha *= 0.55; g.strokeStyle = o.square ? '#fff' : '#111'; g.lineWidth = 0.22; for (let i = -2; i < 3; i++) { g.beginPath(); if (o.square) { g.moveTo(-1.3, -3.6 - (i + 2) * 0.8); g.lineTo(1.3, -3.6 - (i + 2) * 0.8); } else { g.moveTo(i * 0.7, -3.5); g.lineTo(i * 0.7, -6.9); } g.stroke(); } g.restore(); }
      if (!long) rect(-1.45, -3.9, 2.9, 0.45, P.ink);
      // arms
      const arm = (sx, hx, hy) => { line(sx, -6.6, hx, hy, 0.85, coat); dot(hx, hy, 0.45, P.skin); };
      const L = m.left || [-1.9, -4.2], R = m.right || [1.9, -4.2];
      if (!m.noarms) { arm(-1.25, L[0], L[1]); arm(1.25, R[0], R[1]); }
      // head
      ell(0, -7.95, 0.95, 1.0, P.skin);
      if (m.beard) poly([-0.8, -7.7, 0.8, -7.7, 0.3, -5.9, -0.3, -5.9], m.beard);
      if (m.stache) { g.beginPath(); g.moveTo(-0.7, -7.5); g.quadraticCurveTo(0, -7.9, 0.7, -7.5); g.strokeStyle = P.ink; g.lineWidth = 0.3; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; }
      if (m.mask) rect(-0.95, -8.35, 1.9, 0.5, P.ink);
      hat(m.hat, m);
      g.restore();
    }
    function hat(h, m) {
      const H = m.hatc || P.hat;
      switch (h) {
        case 'shako': rect(-0.85, -10.6, 1.7, 1.75, H); rect(-1.05, -8.95, 2.1, 0.35, H); ell(0, -10.9, 0.38, 0.55, P.trim); dot(0, -9.8, 0.3, P.trim); break;
        case 'helm': g.beginPath(); g.arc(0, -8.3, 1.08, Math.PI, 0); g.closePath(); F(P.metal); line(-1.2, -8.3, 1.2, -8.3, 0.25, P.metal); poly([-0.2, -9.4, 0.2, -9.4, 0.15, -10.4, -0.15, -10.4], m.crest || P.coat2); break;
        case 'visor': g.beginPath(); g.arc(0, -8.2, 1.15, Math.PI, 0); g.lineTo(1.15, -7.3); g.lineTo(-1.15, -7.3); g.closePath(); F(P.metal); line(-0.9, -7.95, 0.9, -7.95, 0.22, P.ink); g.beginPath(); g.moveTo(0, -9.3); g.quadraticCurveTo(1.6, -10.6, 2.0, -9.2); g.lineTo(0.3, -9.2); g.closePath(); F(P.trim); break;
        case 'bicorne': g.beginPath(); g.moveTo(-1.9, -8.6); g.quadraticCurveTo(0, -11.2, 1.9, -8.6); g.quadraticCurveTo(0, -9.3, -1.9, -8.6); F(H); g.beginPath(); g.moveTo(0.2, -9.9); g.quadraticCurveTo(0.6, -11.5, 1.4, -11.0); g.quadraticCurveTo(1.0, -10.4, 0.5, -9.8); F(P.trim); break;
        case 'topper': rect(-0.8, -11.4, 1.6, 2.7, H); rect(-1.3, -8.85, 2.6, 0.4, H); rect(-0.8, -9.3, 1.6, 0.35, P.trim); break;
        case 'toque': rect(-0.85, -9.4, 1.7, 0.7, '#f4f2ec'); ell(0, -10.3, 1.35, 1.05, '#f4f2ec'); break;
        case 'hood': g.beginPath(); g.moveTo(-1.25, -7.2); g.quadraticCurveTo(-1.35, -9.6, 0.2, -10.1); g.quadraticCurveTo(1.4, -9.2, 1.25, -7.2); g.quadraticCurveTo(0, -8.7, -1.25, -7.2); F(m.hatc || P.coat2); break;
        case 'witch': g.beginPath(); g.ellipse(0, -8.75, 2.3, 0.45, 0, 0, 6.2832); F(H); g.beginPath(); g.moveTo(-0.95, -8.9); g.lineTo(0.6, -12.6); g.lineTo(1.0, -12.0); g.lineTo(0.95, -8.9); g.closePath(); F(H); break;
        case 'cap': g.beginPath(); g.moveTo(-1.0, -8.6); g.quadraticCurveTo(-0.9, -9.6, 0.2, -9.55); g.quadraticCurveTo(1.0, -9.5, 1.0, -8.6); g.lineTo(1.9, -8.45); g.lineTo(1.0, -8.3); g.lineTo(-1.0, -8.4); g.closePath(); F(H); break;
        case 'bigcap': g.beginPath(); g.arc(0.15, -8.4, 1.45, Math.PI * 1.05, -0.05); g.closePath(); F(P.metal); line(-1.4, -8.35, 1.8, -8.1, 0.3, P.metal); break;
        case 'bearskin': g.beginPath(); g.moveTo(-1.0, -8.5); g.quadraticCurveTo(-1.35, -11.8, 0, -12.1); g.quadraticCurveTo(1.35, -11.8, 1.0, -8.5); g.closePath(); F('#1b1714'); break;
        case 'feather': g.beginPath(); g.ellipse(0, -8.85, 1.35, 0.55, -0.12, 0, 6.2832); F(H); g.beginPath(); g.moveTo(0.6, -9.1); g.quadraticCurveTo(1.0, -11.6, 2.4, -11.3); g.quadraticCurveTo(1.4, -10.6, 1.0, -9.0); F(m.plume || P.trim); break;
        case 'cavalier': g.beginPath(); g.ellipse(0, -8.75, 2.2, 0.5, -0.1, 0, 6.2832); F(H); g.beginPath(); g.arc(0, -8.8, 0.95, Math.PI, 0); F(H); g.beginPath(); g.moveTo(-0.4, -9.4); g.quadraticCurveTo(-2.8, -10.8, -2.6, -8.7); g.quadraticCurveTo(-1.6, -9.6, -0.2, -9.0); F(P.trim); break;
        case 'jester': [[-1.9, -10.0], [0, -11.0], [1.9, -10.0]].forEach(p => { g.beginPath(); g.moveTo(-0.9, -8.6); g.quadraticCurveTo(p[0] * 0.5, -9.2, p[0], p[1]); g.quadraticCurveTo(p[0] * 0.3, -9.0, 0.9, -8.6); F(p[0] ? P.coat2 : P.trim); dot(p[0], p[1], 0.38, P.glow); }); break;
        case 'veil': g.beginPath(); g.ellipse(0, -8.9, 2.1, 0.45, 0, 0, 6.2832); F('#ece4cc'); g.beginPath(); g.arc(0, -9.0, 0.95, Math.PI, 0); F('#ece4cc'); g.strokeStyle = K.alpha(P.ink, 0.7); g.lineWidth = 0.18; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 0.32, -8.7); g.lineTo(i * 0.38, -6.9); g.stroke(); } g.lineWidth = Math.max(0.8, k * 0.3) / k; break;
        case 'fez': poly([-0.75, -8.6, 0.75, -8.6, 0.6, -10.0, -0.6, -10.0], '#a8322a'); line(0, -10, 0.9, -9.4, 0.18, P.ink); break;
        case 'kettle': g.beginPath(); g.ellipse(0, -8.6, 2.1, 0.5, 0, 0, 6.2832); F(P.metal); g.beginPath(); g.arc(0, -8.7, 1.0, Math.PI, 0); F(P.metal); break;
        case 'skull': g.beginPath(); g.arc(0, -8.55, 0.95, Math.PI, 0); F(P.hat); break;
        case 'band': line(-0.95, -8.45, 0.95, -8.45, 0.4, P.trim); line(-0.9, -8.4, -1.7, -7.6, 0.25, P.trim); break;
        case 'swimcap': g.beginPath(); g.arc(0, -8.15, 1.02, Math.PI * 1.02, -0.02); g.closePath(); F('#f0e6a8'); g.fillStyle = P.ink; dot(-0.35, -7.9, 0.25, '#7fc2d8'); dot(0.4, -7.9, 0.25, '#7fc2d8'); break;
        case 'beret': g.beginPath(); g.ellipse(-0.2, -8.9, 1.35, 0.55, -0.2, 0, 6.2832); F(H); line(0.4, -9.2, 1.6, -11.6, 0.22, '#f4f2ec'); break;
        case 'wide': g.beginPath(); g.ellipse(0, -8.8, 2.3, 0.42, 0, 0, 6.2832); F(H); g.beginPath(); g.arc(0, -8.85, 0.95, Math.PI, 0); F(H); break;
        case 'crown': poly([-0.9, -8.5, 0.9, -8.5, 1.0, -9.8, 0.5, -9.2, 0, -10.0, -0.5, -9.2, -1.0, -9.8], '#e8c24c'); break;
        default: break;
      }
    }
    // ---- things held
    const spear = (x0, top, wide) => { line(x0, -2.2, x0, top, 0.36, P.wood); poly([x0 - (wide || 0.5), top + 0.2, x0, top - 1.5, x0 + (wide || 0.5), top + 0.2], P.metal); };
    const bow = (x0, y0, h) => { g.beginPath(); g.moveTo(x0, y0 - h); g.quadraticCurveTo(x0 + h * 0.55, y0, x0, y0 + h); g.strokeStyle = P.ink; g.lineWidth = 0.75; g.stroke(); g.strokeStyle = P.wood; g.lineWidth = 0.42; g.stroke(); g.lineWidth = 0.14; g.strokeStyle = P.ink; g.beginPath(); g.moveTo(x0, y0 - h); g.lineTo(x0, y0 + h); g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; };
    const sword = (hx, hy, ex, ey) => { line(hx, hy, ex, ey, 0.42, P.metal); line(hx - (ey - hy) * 0.15, hy + (ex - hx) * 0.15, hx + (ey - hy) * 0.15, hy - (ex - hx) * 0.15, 0.3, P.trim); };
    const shieldT = (x0, y0, w, h, c) => { rr(x0, y0, w, h, 0.6, c || P.coat); g.strokeStyle = P.trim; g.lineWidth = 0.3; K.rr(g, x0 + 0.4, y0 + 0.4, w - 0.8, h - 0.8, 0.4); g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; ell(x0 + w / 2, y0 + h / 2, 0.55, 0.55, P.metal); };
    const glow = (cx, cy, r) => { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, K.alpha(P.glow, 0.55)); gr.addColorStop(1, K.alpha(P.glow, 0)); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fill(); };
    function horse(hx, coat, m) {
      m = m || {};
      // legs
      [[-2.6, 0], [-1.6, 0.3], [1.9, 0], [2.8, 0.3]].forEach(l => line(l[0], -3.4, l[0] + l[1], -0.5, 0.65, m.body || '#e9e2d3'));
      ell(0.1, -4.3, 3.6, 1.55, m.body || '#e9e2d3');
      // neck and head
      poly([2.2, -5.0, 3.0, -7.4, 4.1, -7.6, 4.9, -6.2, 4.3, -5.9, 3.6, -6.4, 3.3, -4.4], m.body || '#e9e2d3');
      poly([3.0, -7.5, 3.4, -8.3, 3.7, -7.5], m.body || '#e9e2d3');
      dot(4.0, -6.9, 0.22, P.ink);
      // tail
      g.beginPath(); g.moveTo(-3.4, -4.8); g.quadraticCurveTo(-4.8, -4.4, -4.5, -2.2); g.quadraticCurveTo(-4.0, -3.6, -3.3, -4.0); F(m.mane || '#5b4634');
      // the blanket in the army's paint
      poly([-1.9, -5.7, 1.9, -5.7, 2.3, -3.0, -2.3, -3.0], coat);
      if (side !== 'tin' && side !== 'wild') { g.strokeStyle = P.trim; g.lineWidth = 0.35; g.beginPath(); g.moveTo(-2.15, -3.4); g.lineTo(2.15, -3.4); g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; }
    }

    switch (u) {
      case 'spear': spear(2.0, -12.6); man({ hat: 'shako', right: [2.0, -5.6], left: [-1.7, -4.0] }); break;
      case 'shield': man({ hat: 'helm', right: [1.9, -4.4] }); shieldT(-1.0, -7.4, 3.6, 5.6); break;
      case 'halberd': line(2.1, -2.0, 2.1, -12.4, 0.36, P.wood); poly([2.1, -11.6, 3.7, -12.2, 3.9, -10.2, 2.1, -10.4], P.metal); poly([2.1, -12.4, 1.8, -13.6, 2.4, -12.4], P.metal); man({ hat: 'helm', right: [2.1, -5.8] }); break;
      case 'swords': man({ hat: 'shako', right: [2.2, -8.0] }); sword(2.2, -8.0, 3.2, -11.8); break;
      case 'recruit': man({ hat: 'bigcap', sc: 0.86, right: [1.8, -4.6], left: [-1.6, -4.0] }); line(1.6, -4.1, 2.4, -7.6, 0.45, P.wood); break;
      case 'veteran': man({ hat: 'bearskin', stache: 1, right: [1.8, -4.0] }); sword(1.8, -4.0, 3.4, -1.6); dot(-0.6, -6.0, 0.4, P.trim); break;
      case 'duelist': man({ hat: 'cavalier', right: [2.4, -6.2], left: [-1.8, -6.5] }); line(2.4, -6.2, 5.8, -7.4, 0.22, P.metal); poly([-1.4, -6.9, -2.6, -2.4, -1.0, -3.2], P.coat2); break;
      case 'coward': man({ hat: 'cap', right: [2.2, -6.8], left: [-1.7, -5.0], dx: -0.3 }); line(2.2, -6.8, 2.2, -11.5, 0.3, P.wood); poly([2.2, -11.5, 4.6, -11.0, 4.3, -9.6, 2.2, -10.0], '#f6f4ee'); break;
      case 'twins': man({ hat: 'cap', sc: 0.72, dx: -1.7, hatc: P.coat2, right: [1.8, -6.0] }); man({ hat: 'cap', sc: 0.72, dx: 1.7, hatc: P.coat2, left: [-1.8, -6.0] }); line(-0.4, -4.4, -0.1, -7.2, 0.3, P.metal); line(0.4, -4.4, 0.1, -7.2, 0.3, P.metal); break;
      case 'giant': man({ sc: 1.32, dy: 0, stache: 0, beard: '#6b4a2f', hat: 'band', right: [2.4, -5.8], left: [-2.1, -4.2], coat: P.coat }); g.save(); g.translate(0, 0); line(3.2, -7.6, 4.4, -14.2, 1.3, P.wood); ell(4.5, -14.2, 1.1, 1.3, P.wood); g.restore(); break;
      case 'sapper': man({ hat: 'cap', right: [2.1, -4.4], left: [-1.9, -5.6] }); line(-2.6, -2.4, -1.0, -8.6, 0.3, P.wood); poly([-2.9, -2.6, -2.2, -1.4, -2.0, -2.8], P.metal); ell(2.4, -4.2, 0.95, 0.95, '#26231f'); line(2.6, -5.1, 3.1, -6.0, 0.18, P.wood); dot(3.2, -6.2, 0.35, '#ffb43c'); break;
      case 'chaplain': man({ robe: 1, hat: 'skull', right: [1.2, -5.2], left: [-1.2, -5.2], coat: '#4a4038' === P.coat ? P.coat : P.coat }); rect(-1.1, -6.0, 2.2, 1.5, '#5b3a23'); line(0, -6.0, 0, -4.5, 0.18, P.trim); break;
      case 'cook': man({ hat: 'toque', apron: 1, right: [2.0, -5.6] }); line(2.0, -5.6, 2.4, -9.0, 0.3, P.wood); ell(2.45, -9.3, 0.6, 0.5, P.metal); ell(-2.3, -3.6, 1.2, 0.9, '#54504a'); break;
      case 'drummer': man({ hat: 'shako', right: [1.6, -6.0], left: [-1.6, -6.0] }); rect(-1.7, -5.7, 3.4, 2.0, P.trim); ell(0, -5.7, 1.7, 0.45, '#f0ece2'); g.strokeStyle = P.ink; g.lineWidth = 0.22; g.beginPath(); for (let i = 0; i < 5; i++) { g.lineTo(-1.6 + i * 0.8, i % 2 ? -3.9 : -5.4); } g.stroke(); line(1.6, -6.0, 0.4, -7.1, 0.22, P.wood); line(-1.6, -6.0, -0.4, -7.1, 0.22, P.wood); break;
      case 'fiddler': man({ hat: 'feather', right: [2.6, -7.4], left: [-1.4, -6.8] }); ell(-1.3, -7.0, 1.0, 0.55, P.wood); line(-0.6, -7.2, 0.9, -7.6, 0.25, '#3a2a1a'); line(1.4, -8.6, 3.4, -6.0, 0.15, P.ink); break;
      case 'poet': man({ hat: 'beret', right: [2.0, -6.6], left: [-1.9, -4.8] }); poly([1.7, -6.4, 2.3, -6.8, 3.6, -10.2, 3.0, -9.6], '#f4f2ec'); rr(-2.7, -5.4, 1.4, 2.0, 0.3, '#f4efdc'); break;
      case 'taxman': man({ hat: 'topper', stache: 1, right: [2.0, -4.6], left: [-1.9, -5.2] }); rect(-2.8, -6.2, 1.7, 2.0, '#5b3a23'); ell(2.3, -3.8, 0.95, 1.1, '#c7a64b'); line(1.9, -4.6, 2.3, -4.9, 0.2, P.ink); break;
      case 'bandit': man({ hat: 'hood', mask: 1, hatc: '#3b3a35', coat: P.coat, right: [2.1, -5.4], left: [-1.9, -4.0] }); line(2.1, -5.4, 2.9, -7.2, 0.32, P.metal); ell(-2.4, -3.4, 1.0, 1.2, '#8c7655'); break;
      case 'knight': spear(1.8, -13.8, 0.55); horse(0, P.coat); man({ hat: 'visor', sc: 0.78, dx: -0.4, dy: -3.2, nolegs: 1, right: [1.8, -6.8], left: [-1.6, -5.2], coat: P.metal }); break;
      case 'lancer': horse(0, P.coat, { body: '#8c5a35', mane: '#2a1c12' }); man({ hat: 'shako', sc: 0.74, dx: -0.6, dy: -3.4, nolegs: 1, right: [1.9, -5.6] }); g.save(); g.translate(-0.6, -3.4); g.scale(0.74, 0.74); line(-2.0, -9.4, 7.8, -5.0, 0.36, P.wood); poly([7.6, -5.3, 9.5, -4.6, 7.8, -4.6], P.metal); poly([-1.2, -9.0, 0.6, -8.0, -1.4, -7.7], P.trim); g.restore(); break;
      case 'horsearcher': horse(0, P.coat, { body: '#c9b08a', mane: '#5b4634' }); man({ hat: 'feather', sc: 0.74, dx: -0.4, dy: -3.4, nolegs: 1, right: [2.3, -6.4], left: [1.4, -6.6] }); g.save(); g.translate(-0.4, -3.4); g.scale(0.74, 0.74); bow(2.9, -6.6, 2.6); g.restore(); break;
      case 'wolves': [[-1.6, 0.85, 1], [1.4, 1, 0]].forEach(w => { g.save(); g.translate(w[0], 0); g.scale(w[1], w[1]); [-1.6, -0.9, 1.0, 1.7].forEach(lx => line(lx, -2.6, lx + 0.1, -0.5, 0.45, w[2] ? '#8d8a85' : '#a8a39b')); ell(0, -3.0, 2.2, 0.95, w[2] ? '#8d8a85' : '#a8a39b'); poly([1.8, -3.4, 2.6, -4.6, 3.8, -4.2, 3.9, -3.6, 2.6, -3.0], w[2] ? '#8d8a85' : '#a8a39b'); poly([2.5, -4.4, 2.7, -5.4, 3.1, -4.4], w[2] ? '#8d8a85' : '#a8a39b'); g.beginPath(); g.moveTo(-2.1, -3.3); g.quadraticCurveTo(-3.3, -4.6, -3.2, -3.0); g.strokeStyle = P.ink; g.lineWidth = 0.35; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; line(1.3, -3.8, 2.2, -3.6, 0.35, P.coat); g.restore(); }); break;
      case 'huntsman': man({ hat: 'feather', plume: '#5f8f4a', coat: P.coat, right: [2.0, -6.4], left: [-1.8, -4.6] }); bow(2.4, -6.4, 3.0); g.beginPath(); g.moveTo(-1.6, -4.6); g.quadraticCurveTo(-3.2, -4.4, -3.0, -6.0); g.strokeStyle = P.ink; g.lineWidth = 0.5; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; break;
      case 'archer': rect(-2.2, -8.6, 0.9, 3.0, P.wood); line(-1.9, -8.6, -2.2, -9.6, 0.15, '#f4f2ec'); line(-1.6, -8.6, -1.5, -9.7, 0.15, '#f4f2ec'); man({ hat: 'hood', right: [2.0, -6.0], left: [-1.6, -4.4] }); bow(2.2, -6.0, 4.0); break;
      case 'xbow': man({ hat: 'kettle', right: [2.0, -5.6], left: [1.0, -5.6] }); line(-0.2, -5.6, 3.4, -5.6, 0.5, P.wood); g.beginPath(); g.moveTo(3.0, -7.4); g.quadraticCurveTo(3.8, -5.6, 3.0, -3.8); g.strokeStyle = P.ink; g.lineWidth = 0.5; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; break;
      case 'slinger': man({ hat: 'band', right: [1.2, -9.4], left: [-1.8, -4.4] }); g.save(); g.setLineDash([0.6, 0.45]); arcS(1.4, -10.6, 1.4, 0, 6.28, 0.18, P.wood); g.setLineDash([]); g.restore(); dot(2.8, -10.6, 0.45, '#8a8f93'); break;
      case 'catapult': [-2.6, 2.6].forEach(wx => { ell(wx, -1.2, 1.15, 1.15, P.wood); dot(wx, -1.2, 0.3, P.ink); }); rect(-3.6, -2.9, 7.2, 1.0, P.wood); poly([-1.5, -2.9, -0.6, -6.8, 0.6, -6.8, 1.5, -2.9, 0.8, -2.9, 0, -5.8, -0.8, -2.9], P.wood); line(0, -6.4, -4.4, -9.8, 0.6, P.wood); g.beginPath(); g.arc(-4.6, -10.0, 1.0, 0, 3.14); F(P.wood); dot(-4.6, -10.4, 0.7, '#8a8f93'); rect(-3.4, -3.2, 1.5, 0.9, P.coat); rect(1.9, -3.2, 1.5, 0.9, P.coat); break;
      case 'snail': g.beginPath(); g.moveTo(-4.2, -0.6); g.quadraticCurveTo(-4.4, -2.2, -2.0, -2.0); g.lineTo(3.6, -2.0); g.quadraticCurveTo(4.6, -2.0, 4.6, -3.8); g.lineTo(5.0, -5.2); g.lineTo(4.0, -5.0); g.lineTo(3.8, -3.6); g.lineTo(3.0, -0.6); g.closePath(); F('#b9a27b'); line(4.6, -5.0, 4.9, -7.0, 0.25, '#b9a27b'); line(4.1, -4.8, 3.9, -6.6, 0.25, '#b9a27b'); dot(4.9, -7.1, 0.35, P.ink); dot(3.9, -6.7, 0.35, P.ink);
        ell(-0.4, -5.0, 3.6, 3.4, P.coat); g.beginPath(); g.moveTo(-0.4, -5.0); for (let a = 0; a < 12; a += 0.3) g.lineTo(-0.4 + Math.cos(a) * a * 0.27, -5.0 + Math.sin(a) * a * 0.26); g.strokeStyle = P.trim; g.lineWidth = 0.35; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; rect(-1.6, -10.6, 2.4, 2.4, P.wood); rect(-1.9, -11.2, 3.0, 0.7, P.wood); [-1.7, -0.6, 0.5].forEach(x0 => rect(x0, -11.9, 0.65, 0.7, P.wood)); break;
      case 'balloon': g.beginPath(); g.moveTo(-1.2, -3.9); g.lineTo(-2.4, -6.6); g.moveTo(1.2, -3.9); g.lineTo(2.4, -6.6); g.strokeStyle = P.ink; g.lineWidth = 0.16; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; ell(0, -10.2, 3.6, 4.2, P.coat); g.save(); g.beginPath(); g.ellipse(0, -10.2, 3.6, 4.2, 0, 0, 6.28); g.clip(); [-2.2, 0, 2.2].forEach(sx => { g.fillStyle = P.trim; g.beginPath(); g.ellipse(sx, -10.2, 0.5, 4.3, 0, 0, 6.28); g.fill(); }); g.restore(); g.beginPath(); g.ellipse(0, -10.2, 3.6, 4.2, 0, 0, 6.28); g.strokeStyle = P.ink; g.stroke(); man({ sc: 0.55, dy: -2.0, nolegs: 1, hat: 'cap', right: [2.0, -6.0] }); rect(-1.4, -3.9, 2.8, 2.2, P.wood); break;
      case 'falconer': man({ hat: 'cap', right: [2.2, -8.0], left: [-1.8, -4.4] }); g.beginPath(); g.moveTo(2.0, -8.3); g.quadraticCurveTo(2.6, -10.6, 3.6, -9.6); g.quadraticCurveTo(5.2, -10.8, 5.6, -8.6); g.quadraticCurveTo(4.0, -8.6, 3.0, -8.0); g.closePath(); F('#7b5a3a'); dot(3.3, -9.7, 0.2, P.ink); poly([3.0, -10.2, 2.7, -9.8, 3.3, -9.9], '#e8b54a'); break;
      case 'moths': [[-2.2, -6.2, 1], [1.8, -8.4, 0.9], [0.4, -4.4, 0.8], [-0.8, -10.0, 0.7]].forEach(m => { g.save(); g.translate(m[0], m[1]); g.scale(m[2], m[2]); poly([0, 0, -2.2, -1.4, -1.8, 0.9], P.coat2); poly([0, 0, 2.2, -1.4, 1.8, 0.9], P.coat2); ell(0, 0.2, 0.35, 0.9, P.coat); dot(-1.3, -0.2, 0.3, P.trim); dot(1.3, -0.2, 0.3, P.trim); g.restore(); }); line(0, -0.4, 0, -2.0, 0.2, P.wood); break;
      case 'lantern': man({ hat: 'cap', right: [2.1, -7.6], left: [-1.8, -4.4] }); line(2.1, -7.6, 2.4, -12.2, 0.3, P.wood); line(2.4, -12.2, 3.6, -12.2, 0.25, P.wood); glow(3.6, -10.6, 4.2); rect(3.0, -11.6, 1.2, 1.8, P.glow); rect(2.9, -11.95, 1.4, 0.4, P.ink); break;
      case 'witch': line(-2.4, -1.0, 2.0, -7.0, 0.32, P.wood); poly([-2.4, -1.0, -3.6, 0.0, -1.6, -0.2], '#b49a5c'); man({ hat: 'witch', coat: P.coat, robe: 1, right: [1.5, -5.6], left: [-0.8, -3.4], hatc: P.ink === PAINT.tin.ink ? P.hat : '#262229' }); break;
      case 'rainmaker': man({ hat: 'wide', right: [1.8, -7.0], left: [-1.8, -4.4] }); line(1.8, -7.0, 1.8, -11.6, 0.25, P.wood); g.beginPath(); g.moveTo(-1.6, -11.0); g.quadraticCurveTo(1.8, -15.0, 5.2, -11.0); g.quadraticCurveTo(4.4, -11.6, 3.5, -11.0); g.quadraticCurveTo(2.6, -11.6, 1.8, -11.0); g.quadraticCurveTo(1.0, -11.6, 0.1, -11.0); g.quadraticCurveTo(-0.7, -11.6, -1.6, -11.0); F(P.coat2); [[-1.0, -9.6], [0.6, -8.6], [4.2, -9.2]].forEach(d => { g.beginPath(); g.ellipse(d[0], d[1], 0.25, 0.42, 0, 0, 6.28); g.fillStyle = '#7fb4e6'; g.fill(); }); break;
      case 'fireworks': man({ hat: 'cap', right: [2.0, -7.0], left: [-1.8, -4.4] }); line(2.0, -4.0, 2.6, -12.0, 0.2, P.wood); poly([2.1, -9.2, 3.3, -9.2, 3.1, -11.8, 2.7, -12.8, 2.3, -11.8], '#d8473a'); poly([2.1, -9.2, 3.3, -9.2, 3.2, -8.6, 2.2, -8.6], P.trim); [0, 1, 2].forEach(i => dot(1.6 + i * 0.9, -13.6 - (i % 2) * 0.6, 0.3, '#ffcf4a')); break;
      case 'beekeeper': man({ hat: 'veil', right: [2.0, -5.6], left: [-1.8, -4.6] }); rect(-3.6, -5.4, 2.0, 2.4, '#d7b65e'); line(-3.6, -4.6, -1.6, -4.6, 0.12, P.ink); line(-3.6, -3.8, -1.6, -3.8, 0.12, P.ink); dot(3.2, -8.4, 0.35, '#f2c230'); dot(3.9, -7.3, 0.3, '#f2c230'); dot(2.6, -9.4, 0.3, '#f2c230'); rect(1.6, -6.4, 0.9, 1.4, P.metal); break;
      case 'beartamer': man({ hat: 'fez', stache: 1, right: [2.0, -7.6], left: [-1.8, -4.4] }); arcS(3.0, -9.0, 1.5, 0, 6.28, 0.3, '#e8c24c'); line(-1.8, -4.4, -3.4, -2.0, 0.15, '#9a9a9a'); break;
      case 'cart': ell(-1.0, -1.6, 1.6, 1.6, P.wood); dot(-1.0, -1.6, 0.4, P.ink); rect(-4.0, -5.6, 7.0, 3.2, P.wood); g.beginPath(); g.moveTo(-4.0, -5.6); g.quadraticCurveTo(-0.5, -10.0, 3.0, -5.6); g.closePath(); F('#efe6cf'); rect(-4.0, -5.6, 7.0, 0.7, P.coat); line(3.0, -3.4, 5.6, -2.0, 0.3, P.wood); ell(-2.6, -7.0, 0.01, 0.01, P.coat); break;
      case 'smith': man({ apron: 1, hat: 'cap', stache: 1, right: [2.1, -8.2], left: [-1.8, -4.4] }); line(2.1, -8.2, 2.9, -11.4, 0.35, P.wood); rect(2.1, -12.4, 2.0, 1.2, '#5b6066'); rect(-3.8, -2.4, 2.6, 1.0, '#4a4f55'); rect(-3.2, -1.4, 1.4, 1.0, '#4a4f55'); break;
      case 'brewer': man({ apron: 1, hat: 'wide', stache: 1, right: [2.0, -8.0], left: [-1.8, -4.4], sc: 1 }); rect(1.4, -9.6, 1.4, 1.7, '#c99a4a'); rect(1.4, -9.9, 1.4, 0.45, '#fbf6e7'); ell(-2.6, -2.2, 1.3, 1.9, P.wood); line(-3.8, -2.8, -1.4, -2.8, 0.2, P.ink); line(-3.8, -1.4, -1.4, -1.4, 0.2, P.ink); break;
      case 'scarecrow': line(0, -0.5, 0, -9.2, 0.55, P.wood); line(-3.8, -7.0, 3.8, -7.0, 0.5, P.wood); poly([-1.4, -7.6, 1.4, -7.6, 1.8, -3.6, 0.7, -4.4, 0, -3.4, -0.7, -4.4, -1.8, -3.6], '#a08a5a'); rect(0.2, -6.6, 0.8, 0.8, '#7b5a3a'); poly([-3.9, -7.2, -4.6, -6.2, -3.4, -6.6], '#e6cf7c'); poly([3.9, -7.2, 4.6, -6.2, 3.4, -6.6], '#e6cf7c'); ell(0, -8.6, 1.0, 1.0, '#e0cc96'); g.beginPath(); g.ellipse(0, -9.4, 2.1, 0.45, 0, 0, 6.28); F('#c9a85a'); g.beginPath(); g.arc(0, -9.5, 0.9, Math.PI, 0); F('#c9a85a'); line(-0.4, -8.8, -0.1, -8.6, 0.12, P.ink); line(0.4, -8.8, 0.1, -8.6, 0.12, P.ink); break;
      case 'stilts': line(-0.8, -0.4, -0.9, -6.6, 0.42, P.wood); line(0.9, -0.4, 0.8, -6.6, 0.42, P.wood); line(-1.6, -1.2, -0.85, -1.4, 0.3, P.wood); line(1.6, -1.2, 0.85, -1.4, 0.3, P.wood); man({ dy: -4.0, sc: 0.8, hat: 'feather', right: [2.2, -6.2], left: [-2.2, -6.2] }); break;
      case 'swimmer': g.beginPath(); g.moveTo(-4.2, -1.2); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(-4.2 + i * 1.05 - 0.5, i % 2 ? -0.4 : -2.0, -4.2 + i * 1.05, -1.2); g.lineTo(4.2, -0.4); g.lineTo(-4.2, -0.4); g.closePath(); F('#6fb0d4'); man({ hat: 'swimcap', nolegs: 1, dy: 1.6, right: [2.6, -8.8], left: [-2.6, -5.0], coat: P.coat }); poly([1.4, -0.8, 3.0, -1.6, 2.6, -0.6], '#3f7f5a'); break;
      case 'goatrider': [[-2.0], [-1.2], [1.6], [2.3]].forEach(l => line(l[0], -2.8, l[0], -0.5, 0.5, '#d9d2c2')); ell(0, -3.4, 2.9, 1.25, '#d9d2c2'); poly([2.0, -3.9, 3.0, -5.8, 4.0, -5.4, 3.8, -4.4], '#d9d2c2'); g.beginPath(); g.arc(2.9, -6.0, 0.9, 3.4, 0.4); g.strokeStyle = P.ink; g.lineWidth = 0.45; g.stroke(); g.strokeStyle = '#8b7353'; g.lineWidth = 0.3; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; poly([3.8, -4.6, 4.0, -3.6, 3.6, -4.1], '#d9d2c2'); poly([-1.6, -4.4, 1.6, -4.4, 1.9, -2.6, -1.9, -2.6], P.coat); man({ sc: 0.68, dx: -0.4, dy: -2.6, nolegs: 1, hat: 'band', right: [2.4, -7.4] }); line(1.2, -7.6, 1.9, -11.2, 0.3, P.wood); break;
      case 'hermit': man({ robe: 1, hat: 'hood', hatc: P.coat2, beard: '#e8e4da', right: [2.1, -6.8], left: [-1.4, -4.6] }); line(2.1, -0.6, 2.4, -10.6, 0.45, P.wood); ell(2.5, -10.8, 0.6, 0.5, P.wood); break;
      case 'shepherd': man({ hat: 'wide', right: [2.0, -6.6], left: [-1.8, -4.4] }); line(2.0, -1.0, 2.0, -10.4, 0.3, P.wood); arcS(2.9, -10.4, 0.9, 3.1416, 0, 0.3, P.wood); g.save(); g.translate(-2.6, 0); g.scale(0.55, 0.55); sheepD(); g.restore(); break;
      case 'mirror': man({ hat: 'visor', right: [1.9, -4.2], coat: P.coat }); ell(-0.3, -5.6, 2.2, 2.2, P.metal); g.save(); g.beginPath(); g.arc(-0.3, -5.6, 2.2, 0, 6.28); g.clip(); g.strokeStyle = '#ffffff'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-2.0, -5.8); g.lineTo(-0.4, -7.6); g.moveTo(-1.4, -4.4); g.lineTo(0.8, -6.8); g.stroke(); g.restore(); g.beginPath(); g.arc(-0.3, -5.6, 2.2, 0, 6.28); g.strokeStyle = P.trim; g.lineWidth = 0.4; g.stroke(); g.lineWidth = Math.max(0.8, k * 0.3) / k; break;
      case 'herald': man({ hat: 'feather', right: [1.8, -7.2], left: [1.0, -7.6] }); poly([0.9, -7.6, 4.2, -9.0, 4.6, -8.0, 0.9, -7.2], '#e8c24c'); poly([4.0, -9.6, 5.0, -10.2, 5.2, -7.0, 4.2, -7.6], '#e8c24c'); poly([1.8, -7.4, 3.8, -8.3, 3.8, -5.8, 2.8, -6.4, 1.8, -5.4], P.coat2); break;
      case 'oldgen': man({ hat: 'bicorne', stache: 1, right: [1.9, -4.0], left: [-1.8, -4.6] }); line(1.9, -4.0, 2.6, -0.5, 0.25, P.wood); ell(-1.45, -6.8, 0.65, 0.35, P.trim); ell(1.45, -6.8, 0.65, 0.35, P.trim); ell(0, -4.6, 1.75, 1.1, P.coat); break;
      case 'younggen': man({ hat: 'bicorne', right: [1.9, -7.8], left: [-1.8, -4.4] }); line(1.4, -7.8, 4.6, -9.2, 0.5, '#b08a3a'); line(4.0, -9.0, 4.8, -9.3, 0.62, '#8a6a2a'); ell(-1.45, -6.8, 0.6, 0.3, P.trim); ell(1.45, -6.8, 0.6, 0.3, P.trim); break;
      case 'gravedigger': man({ hat: 'cap', right: [2.0, -6.4], left: [1.0, -5.0], stache: 0 }); line(2.4, -11.0, 1.0, -2.0, 0.32, P.wood); poly([0.4, -2.6, 1.8, -2.0, 1.3, -0.6, 0.2, -1.0], P.metal); break;
      case 'turncoat': man({ hat: 'cap', half: side === 'blue' ? PAINT.red.coat : side === 'red' ? PAINT.blue.coat : P.coat2, right: [2.0, -4.8], nomark: 0 }); sword(2.0, -4.8, 3.0, -8.0); break;
      case 'jester': man({ hat: 'jester', half: P.trim, right: [2.0, -7.0], left: [-1.8, -4.4] }); line(2.0, -7.0, 2.3, -10.4, 0.25, P.wood); ell(2.35, -10.9, 0.65, 0.65, P.skin); dot(2.35, -11.6, 0.3, P.glow); break;
      case 'sheep': sheepD(); break;
      case 'bear': [-2.6, -1.4, 1.6, 2.8].forEach(lx => line(lx, -3.0, lx, -0.6, 1.0, '#5a3d26')); ell(0, -4.2, 4.0, 2.4, '#6b4a2e'); ell(3.6, -5.6, 1.6, 1.4, '#6b4a2e'); dot(3.3, -6.9, 0.55, '#6b4a2e'); dot(4.5, -6.6, 0.5, '#6b4a2e'); ell(4.8, -5.2, 0.7, 0.5, '#c9a67a'); dot(4.1, -5.9, 0.2, P.ink); dot(5.3, -5.3, 0.22, P.ink); break;
      default: man({});
    }
    function sheepD() { [-1.6, -0.6, 1.0, 1.9].forEach(lx => line(lx, -2.4, lx, -0.5, 0.45, '#2b2724')); [[-1.8, -3.4], [-0.6, -4.0], [0.8, -3.9], [1.8, -3.3], [0.2, -2.8], [-1.0, -2.8]].forEach(c => ell(c[0], c[1], 1.2, 1.0, '#f2efe6')); ell(2.9, -3.8, 0.75, 0.95, '#2b2724'); }
    g.restore();
  }

  // =========================================================================
  // The widget
  // =========================================================================
  if (typeof window.Cade === 'undefined') return;
  Cade.loadCSS('enemydraft.css');
  const ID = 'enemydraft';
  const TAU = Math.PI * 2;
  const ease = t => 1 - Math.pow(1 - K.clamp(t, 0, 1), 3);
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- the ground, painted in a rect; vertical: the strip runs up and down (sideways screens)
  const GROUND_LOOK = {
    meadow: ['#8fbf6a', '#7aad57'], mud: ['#8a6446', '#6f4f36'], river: ['#5aa3d6', '#3f88c0'], hill: ['#a3c46f', '#86a957'],
    forest: ['#4f8a4a', '#3d733b'], rain: ['#7f9e8a', '#6b8a78'], night: ['#2b3560', '#1f2849'], wind: ['#b9d39a', '#a6c486']
  };
  function noise(seed) { let x = seed * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
  function paintGround(g, kind, x, y, w, h, vert, seed) {
    const c = GROUND_LOOK[kind] || GROUND_LOOK.meadow, r = noise(seed || 1);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = c[0]; g.fillRect(x, y, w, h);
    const L = vert ? h : w, T = vert ? w : h;               // along, across
    const at = (a, b) => (vert ? [x + b, y + a] : [x + a, y + b]);
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (kind === 'meadow' || kind === 'wind' || kind === 'rain') {
      g.strokeStyle = c[1]; g.lineWidth = 1.5;
      for (let i = 0; i < L / 9; i++) { const p = at(r() * L, 4 + r() * (T - 8)); g.beginPath(); g.moveTo(p[0] - 2, p[1] + 2); g.lineTo(p[0], p[1] - 2); g.lineTo(p[0] + 2, p[1] + 2); g.stroke(); }
    }
    if (kind === 'mud') {
      for (let i = 0; i < L / 14; i++) { const p = at(r() * L, 4 + r() * (T - 8)); g.fillStyle = r() < 0.5 ? c[1] : '#9c7656'; g.beginPath(); g.ellipse(p[0], p[1], 4 + r() * 8, 2 + r() * 3, 0, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < L / 40; i++) { const p = at(r() * L, 4 + r() * (T - 8)); g.beginPath(); g.ellipse(p[0], p[1], 3, 1.2, 0, 0, TAU); g.fill(); }
    }
    if (kind === 'river') {
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
      const rows = Math.max(2, Math.floor(T / 12));
      for (let k = 0; k < rows; k++) { const b = (k + 0.5) * T / rows; g.beginPath(); for (let a = -10; a <= L + 10; a += 6) { const q = at(a, b + Math.sin(a / 9 + k * 2) * 2.5); if (a === -10) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); } g.stroke(); }
    }
    if (kind === 'hill') {
      for (let i = 0; i < L / 46 + 1; i++) {
        const a = (i + 0.2 + r() * 0.5) * 46, wd = 30 + r() * 20;
        g.fillStyle = c[1]; g.beginPath();
        if (vert) { g.moveTo(x + w, y + a - wd / 2); g.quadraticCurveTo(x + w * 0.15, y + a, x + w, y + a + wd / 2); }
        else { g.moveTo(x + a - wd / 2, y + h); g.quadraticCurveTo(x + a, y + h * 0.1, x + a + wd / 2, y + h); }
        g.fill();
      }
    }
    if (kind === 'forest') {
      for (let i = 0; i < L / 16; i++) {
        const p = at((i + 0.2 + r() * 0.6) * 16, T * (0.3 + r() * 0.5)), s = Math.min(T * 0.32, 9) * (0.8 + r() * 0.4);
        g.fillStyle = '#5b3d25'; g.fillRect(p[0] - 1, p[1], 2, s * 0.7);
        g.fillStyle = r() < 0.5 ? '#2f6a35' : '#3a7a3c'; g.beginPath(); g.arc(p[0], p[1] - s * 0.2, s * 0.8, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke();
      }
    }
    if (kind === 'rain') {
      g.strokeStyle = 'rgba(30,60,110,.55)'; g.lineWidth = 1.4;
      for (let i = 0; i < L * T / 260; i++) { const p = at(r() * L, r() * T); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] - 3, p[1] + 7); g.stroke(); }
    }
    if (kind === 'night') {
      g.fillStyle = '#fff3c4';
      for (let i = 0; i < L / 10; i++) { const p = at(r() * L, r() * T); g.globalAlpha = 0.4 + r() * 0.6; g.fillRect(p[0], p[1], 1.6, 1.6); }
      g.globalAlpha = 1;
      const m = at(L * 0.85, T * 0.5), mr = Math.min(T * 0.28, 11);
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(m[0], m[1], mr, 0, TAU); g.fill();
      g.fillStyle = c[0]; g.beginPath(); g.arc(m[0] + mr * 0.45, m[1] - mr * 0.25, mr * 0.85, 0, TAU); g.fill();
    }
    if (kind === 'wind') {
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
      for (let i = 0; i < L / 70 + 1; i++) {
        const a = (i + 0.3) * 70, b = T * (0.3 + (i % 2) * 0.35), q0 = at(a, b), q1 = at(a + 18, b - 4), q2 = at(a + 34, b + 4), q3 = at(a + 44, b);
        g.beginPath(); g.moveTo(q0[0], q0[1]); g.bezierCurveTo(q1[0], q1[1], q2[0], q2[1], q3[0], q3[1]); g.stroke();
        const e = at(a + 44, b - 5); g.beginPath(); g.arc(e[0], e[1], 5, vert ? 0 : 1.57, vert ? Math.PI : -1.57, !vert); g.stroke();
      }
    }
    g.restore();
  }
  // the cloth over a strip still hidden
  function paintCover(g, x, y, w, h, vert, peek) {
    g.save();
    g.fillStyle = '#c4ad82'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(90,64,30,.18)'; g.lineWidth = 1;
    for (let xx = x + 2; xx < x + w; xx += 5) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
    for (let yy = y + 2; yy < y + h; yy += 5) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    g.fillStyle = 'rgba(70,45,20,.3)'; if (vert) g.fillRect(x + w - 3, y, 3, h); else g.fillRect(x, y + h - 3, w, 3);
    if (peek) { g.globalAlpha = 0.45; paintGround(g, peek, x + (vert ? 0 : w * 0.45), y + (vert ? h * 0.45 : 0), vert ? w : w * 0.1, vert ? h * 0.1 : h, vert, 3); g.globalAlpha = 1; }
    g.fillStyle = 'rgba(70,45,20,.55)'; g.font = '700 ' + Math.round(K.clamp(Math.min(w, h) * 0.42, 12, 20)) + 'px ' + K.colors().font;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x + w / 2, y + h / 2 + 1);
    g.restore();
  }

  // ---- the badge on a figure's base: the one thing it does
  function badge(g, u, x, y, r, gr) {
    const d = Game.D[u], t = d.thing;
    if (!t) return;
    g.save(); g.translate(x, y);
    g.fillStyle = '#fbf6e8'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke();
    const k = r / 10; g.lineWidth = 1.6 * k + 0.4; g.lineCap = 'round'; g.lineJoin = 'round';
    const ground = Game.thingGround(t);
    if (ground) {
      g.save(); g.beginPath(); g.arc(0, 0, r - 1.2, 0, TAU); g.clip(); paintGround(g, ground, -r, -r, 2 * r, 2 * r, false, 7); g.restore();
      const up = !!Game.LOVE[t]; g.fillStyle = up ? '#f2c230' : '#3a2a20'; g.strokeStyle = up ? '#5a3d10' : '#fbf6e8'; g.lineWidth = 1.2;
      g.beginPath(); if (up) { g.moveTo(r * 0.55, -r * 1.25); g.lineTo(r * 1.15, -r * 0.35); g.lineTo(-r * 0.05, -r * 0.35); } else { g.moveTo(r * 0.55, r * 1.25); g.lineTo(r * 1.15, r * 0.35); g.lineTo(-r * 0.05, r * 0.35); }
      g.closePath(); g.fill(); g.stroke();
      g.restore(); return;
    }
    const ink = '#2b2119';
    g.strokeStyle = ink; g.fillStyle = ink;
    const S = (f) => { g.save(); g.scale(k, k); f(); g.restore(); };
    S(() => {
      g.lineWidth = 1.8;
      switch (t) {
        case 'horse': case 'scare':   // a horseshoe; the fireworks add a burst
          g.beginPath(); g.arc(0, -1, 5, 0.15 * Math.PI, 0.85 * Math.PI, true); g.strokeStyle = '#6d7680'; g.lineWidth = 3; g.stroke();
          if (t === 'scare') { g.strokeStyle = '#d8473a'; g.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 2, 1 + Math.sin(a) * 2); g.lineTo(Math.cos(a) * 4.5, 1 + Math.sin(a) * 4.5); g.stroke(); } }
          else { g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(0, 2); g.lineTo(3.5, 7); g.lineTo(-3.5, 7); g.closePath(); g.fill(); }
          break;
        case 'charge': for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(-2 + i * 3.4, -5); g.lineTo(2 + i * 3.4, 0); g.lineTo(-2 + i * 3.4, 5); g.stroke(); } break;
        case 'runs': g.beginPath(); g.moveTo(-4, 7); g.lineTo(-4, -7); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-4, -7); g.lineTo(6, -5); g.lineTo(-4, -1); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke(); break;
        case 'alone': g.beginPath(); g.arc(0, -3, 2.6, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-4.5, 6); g.quadraticCurveTo(0, -2, 4.5, 6); g.fill(); g.beginPath(); g.arc(0, 0, 8.2, 0, TAU); g.setLineDash([2, 2]); g.lineWidth = 1; g.stroke(); break;
        case 'heal': g.fillStyle = '#3f9a52'; g.fillRect(-2, -6, 4, 12); g.fillRect(-6, -2, 12, 4); break;
        case 'drum': g.strokeStyle = '#c4861f'; g.lineWidth = 2.2; [[-1, -2], [-1, 4]].forEach(p => { g.beginPath(); g.moveTo(-5, p[1] + 2); g.lineTo(0, p[1] - 3); g.lineTo(5, p[1] + 2); g.stroke(); }); break;
        case 'clumsy': g.fillStyle = '#e8a23a'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rr = i % 2 ? 3 : 7; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.lineWidth = 1; g.stroke(); break;
        case 'poet': g.fillStyle = '#d8473a'; g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(6, -1, 4, 4); g.quadraticCurveTo(2, 7, 0, 7); g.quadraticCurveTo(-5, 6, -4, 1); g.quadraticCurveTo(-3, -2, 0, -7); g.fill(); g.fillStyle = '#f2c230'; g.beginPath(); g.arc(0, 3.5, 2.2, 0, TAU); g.fill(); break;
        case 'joke': g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fillStyle = '#f2c230'; g.fill(); g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.arc(0, 0.5, 3.8, 0.1 * Math.PI, 0.9 * Math.PI); g.lineWidth = 1.6; g.stroke(); g.fillStyle = ink; g.fillRect(-3, -3, 1.6, 2); g.fillRect(1.4, -3, 1.6, 2); break;
        case 'decoy': g.lineWidth = 1.6; g.strokeStyle = '#d8473a'; [7, 4.3].forEach(rr => { g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke(); }); g.fillStyle = '#d8473a'; g.beginPath(); g.arc(0, 0, 1.8, 0, TAU); g.fill(); break;
        case 'turn': g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, 5.5, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(0, 0, 5.5, Math.PI + 0.2, TAU - 0.2); g.stroke(); g.beginPath(); g.moveTo(-6.8, 0.5); g.lineTo(-5.4, -2.2); g.lineTo(-3.4, 0.4); g.moveTo(6.8, -0.5); g.lineTo(5.4, 2.2); g.lineTo(3.4, -0.4); g.stroke(); break;
        case 'mirror': g.fillStyle = '#cfe3ee'; g.beginPath(); g.moveTo(0, -7); g.lineTo(6, 0); g.lineTo(0, 7); g.lineTo(-6, 0); g.closePath(); g.fill(); g.lineWidth = 1.2; g.stroke(); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, -6); g.lineTo(-1, 0); g.lineTo(-8, 5); g.stroke(); break;
        case 'curse': g.strokeStyle = '#7a3fa0'; g.lineWidth = 1.6; g.beginPath(); for (let a = 0; a < 13; a += 0.3) g.lineTo(Math.cos(a) * a * 0.55, Math.sin(a) * a * 0.55); g.stroke(); break;
        case 'pack': g.fillStyle = '#d8473a'; g.beginPath(); g.moveTo(0, 6.5); g.bezierCurveTo(-9, -1, -4, -8, 0, -3); g.bezierCurveTo(4, -8, 9, -1, 0, 6.5); g.fill(); break;
        case 'feud': g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(2, -8); g.lineTo(-4, 1); g.lineTo(0, 1); g.lineTo(-2, 8); g.lineTo(4, -1); g.lineTo(0, -1); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke(); break;
        default: break;
      }
    });
    g.restore();
  }

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🛡️ Enemy Draft', game: true, sound: true, size: [460, 760],
      html: `
        <div class="ck-stats ed-stats">
          <div class="ck-stat"><span class="ck-k" data-k="a">Battle</span><b class="ck-v" data-v="a">1</b></div>
          <div class="ck-stat ed-mid"><span class="ck-k" data-k="b"></span><b class="ck-v" data-v="b"></b></div>
          <div class="ck-stat ed-right"><span class="ck-k" data-k="c"></span><b class="ck-v" data-v="c"></b></div>
        </div>
        <div class="ck-stage ed-stage"><canvas class="ck-hold" role="img" aria-label="Board"></canvas><div class="ed-end" hidden></div></div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Battles', run: () => levels() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Run of eight', icon: 'trophy', run: () => runStart() },
        { label: D.state.daily[today] != null ? 'Daily pool: done' : 'Daily pool', icon: 'calendar', run: () => start('daily') },
        { label: 'Two players', icon: 'users', run: () => start('duel') },
        { label: 'Figures', icon: 'book', run: () => cabinet() }],
      help: `<p><b>Drag</b> your weakest figures up to the enemy (or tap twice). What you keep fights for you.</p>
        <p>Each give uncovers a strip of ground. Dots show strength: gold ones are won, hollow ones lost.</p>
        <p>The badge on a base is the one thing a figure does. Touch a figure to read it.</p>
        <p>The bar at the side leans to whoever is ahead.</p>
        <p>The battle runs by itself: tap to speed it up.</p>`,
      layout: () => layout(), save: () => save(), keys,
      back: () => { if (sel >= 0) { select(-1); return true; } return false; },
      pause: () => {}, resume: () => kick()
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => hud());
    const P = K.prefs(ID, { game: null, run: null, diff: 'normal', fast: 0, duelSeed: 1 });
    P.set('run', Game.cleanRun(P.run));
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false), endEl = F.q('.ed-end');
    let G = null;           // { mode, no, cfg, s, phase: 'draft' | 'battle' | 'end', res, stars }
    let V = null;           // where things are
    let figs = [];          // what stands on the board
    let fx = [];            // what flies: numbers, hats, dust, arrows, words
    let sel = -1, drag = null, bubble = null, gauge = { v: 0, to: 0, show: false }, reveal = null, peekStrip = -1;
    let B = null;           // the battle being shown
    let bg = null, bgKey = '';
    let lastT = 0, runOfGood = 0, rivalT = 0;

    // ---------------------------------------------------------------------
    // games
    // ---------------------------------------------------------------------
    const diff = () => (P.diff === 'easy' || P.diff === 'hard' ? P.diff : 'normal');
    function cfgOf(mode, no) {
      if (mode === 'ladder') { const l = Game.LEVELS[K.clamp(no | 0, 1, Game.LEVELS.length) - 1]; return Object.assign({}, l); }
      if (mode === 'daily') return Game.daily(today);
      if (mode === 'run') return P.run && !P.run.over ? Game.runLevel(P.run) : null;
      if (mode === 'duel') return Object.assign(Game.randLevel(K.rng('duel:' + P.duelSeed), 8, unlocked()), { rival: true, first: 0, duel: true });
      return null;
    }
    function unlocked() { return Game.IDS.filter(u => D.state.seen[u]); }
    function start(mode, no, log) {
      const cfg = cfgOf(mode, no);
      if (!cfg) return false;
      F.unsheet();
      const s = Game.newDraft(cfg);
      (log || []).forEach(x => { if (Array.isArray(x)) Game.give(s, x[1], x[0]); });
      G = { mode, no: no | 0, cfg, s, phase: 'draft', res: null, stars: 0 };
      cfg.pool.concat(cfg.garrison || [], cfg.company || []).forEach(u => { D.state.seen[u] = 1; });
      D.saveSoon();
      sel = -1; drag = null; bubble = null; B = null; fx = []; reveal = null; runOfGood = 0;
      endEl.hidden = true; endEl.innerHTML = '';
      makeFigs();
      layout();
      gauge.v = gauge.to = outlookNow(); gauge.show = showGauge();
      hud(); save();
      if (mode === 'ladder' && G.no === 1 && !G.s.log.length) F.coach('Drag your weakest figures to the enemy', 'drag', { at: 'top' });
      if (Game.done(G.s)) F.later(fight, 400); else rivalSoon();
      if (mode === 'run' && P.run && P.run.offer) F.later(offer, 60);
      kick();
      return true;
    }
    function save() {
      if (!G) return;
      if (G.phase === 'draft' && G.s.log.length && G.mode !== 'daily') P.set('game', { mode: G.mode, no: G.no, log: G.s.log });
      else P.set('game', { mode: G.mode, no: G.no, log: [] });
      D.flush && D.flush();
    }
    const showGauge = () => diff() !== 'hard' && G.mode !== 'duel';
    function outlookNow() { if (!G) return 0; try { return Game.outlook(G.s, 40).avg; } catch (e) { return 0; } }

    // ---------------------------------------------------------------------
    // figures on the board: company, pool, garrison
    // ---------------------------------------------------------------------
    function makeFigs() {
      const c = G.cfg; figs = [];
      (c.company || []).forEach((u, i) => figs.push({ k: 'c', i, u, side: 0, own: true }));
      c.pool.forEach((u, i) => figs.push({ k: 'p', i, u, side: 0 }));
      (c.garrison || []).forEach((u, i) => figs.push({ k: 'g', i, u, side: 1 }));
      figs.forEach(f => { f.x = f.y = null; f.hop = 0; f.shake = 0; f.cheer = 0; f.react = 0; f.alpha = 1; f.tilt = 0; f.flash = 0; });
    }
    const poolFig = i => figs.find(f => f.k === 'p' && f.i === i);
    // where a figure belongs in the draft
    function sideOf(f) { if (f.k === 'c') return 0; if (f.k === 'g') return 1; const x = G.s.side[f.i]; return x === 1 ? 1 : 0; }
    function tinOf(f) { return f.k === 'p' && G.cfg.rival && G.s.side[f.i] === 0; }
    function draftSpot(f) {
      if (sideOf(f) === 0) { const n = f.k === 'c' ? f.i : (G.cfg.company || []).length + f.i; return V.me[n]; }
      if (f.k === 'g') return V.foe[f.i];
      const ord = Game.foeOrder(G.s), n = (G.cfg.garrison || []).length + ord.indexOf(f.i);
      return V.foe[Math.max(0, n)];
    }

    // ---------------------------------------------------------------------
    // where things are: your zone, the field of strips, the enemy's zone. Upright on a phone; on a wide screen
    // you stand left, they right, and the strips run up and down between.
    // ---------------------------------------------------------------------
    function grid(n, lines, cap) { const per = Math.max(1, Math.ceil(n / lines)); return Math.min(cap, per); }
    function layout() {
      const st = F.q('.ck-stage'), W = st.clientWidth, H = st.clientHeight;
      if (!W || !H || !G) return;
      C.size(W, H);
      const c = G.cfg, nMe = (c.company || []).length + c.pool.length, nFoe = (c.garrison || []).length + c.give;
      const ns = c.strips.length, wide = W > H * 1.15;
      // lines of figures: up to 3 a line for 6, 4 for 8 …; two lines at most
      const across = wide ? H : W, deep = wide ? W : H;
      const gw = 16, minStrip = 30, rowK = wide ? 1.2 : 1.62, acK = wide ? 1.45 : 1.05, stripK = wide ? 0.95 : 0.66;
      // a figure of size s needs a cell of s*acK across and s*rowK deep (with its dots); their second line stands half
      // behind the first; the field takes what is left. The number of lines that makes the figures largest wins.
      const sizeFor = (lm, lf) => {
        const pm = Math.ceil(nMe / lm), pf = Math.max(1, Math.ceil(nFoe / lf)), per = Math.max(pm, pf, wide ? 2 : 3), foeK = 1 + 0.72 * (lf - 1);
        return { s: Math.min((across - 12) / per / acK, (deep - 12) / ((lm + foeK) * rowK + ns * stripK)), pm, pf, per, lm, lf, foeK };
      };
      let best = null;
      for (let lm = 1; lm <= 3; lm++) for (let lf = 1; lf <= 3; lf++) { const o = sizeFor(lm, lf); if (!best || o.s > best.s * 1.04) best = o; }
      const perMe = best.pm, linesMe = best.lm, perFoe = best.pf, linesFoe = best.lf, per = best.per, foeK = best.foeK;
      let s = best.s;
      s = K.clamp(s, 24, wide ? 64 : 82);
      const cellA = Math.min((across - 12) / per, s * (wide ? 1.7 : 1.5)), cellD = s * rowK;
      const zMe = linesMe * cellD, zFoe = foeK * cellD, room = deep - zMe - zFoe - 8;
      const stripD = Math.max(minStrip, Math.min(room / ns, s * 1.5)), fieldD = stripD * ns, spare = Math.max(0, room - fieldD);
      const pad = 4 + spare * 0.25, top = 4 + spare * 0.75;      // most of what is spare goes above them (the coach sits there)
      V = { W, H, wide, s, ns, cellA, cellD, stripD, me: [], foe: [], strips: [] };
      const box = (d0, d1) => (wide ? { x: d0, y: 0, w: d1 - d0, h: H } : { x: 0, y: H - d1, w: W, h: d1 - d0 });
      V.zoneMe = box(0, pad + zMe); V.field = box(pad + zMe, pad + zMe + fieldD); V.zoneFoe = box(pad + zMe + fieldD, deep);
      V.top = top;
      const pt = (a, d) => (wide ? [d, a] : [a, H - d]);
      V.pt = pt;
      const slots = (n, perL, d0, dir) => {
        const out = [];
        for (let i = 0; i < n; i++) {
          const line = Math.floor(i / perL), inLine = i % perL, m = Math.min(perL, n - line * perL);
          out.push(pt(across / 2 + (inLine - (m - 1) / 2) * cellA + (wide ? s * 0.62 : 0), d0 + dir * line * cellD));
        }
        return out;
      };
      // the base sits at the foot of its cell: yours under the field, theirs over it
      const footMe = pad + zMe - cellD + (wide ? cellD / 2 : s * 0.3), footFoe = pad + zMe + fieldD + (wide ? cellD / 2 : s * 0.3);
      V.me = slots(nMe, perMe, footMe, -1);
      V.foe = slots(Math.max(nFoe, 1) + 2, perFoe, footFoe, 0.72);
      for (let i = 0; i < ns; i++) {
        const d0 = pad + zMe + i * stripD;
        V.strips.push(wide ? { x: d0, y: 0, w: stripD, h: H } : { x: 0, y: H - d0 - stripD, w: W, h: stripD });
      }
      V.gauge = wide ? { x: V.field.x, y: H - gw - 4, w: V.field.w, h: gw } : { x: W - gw - 4, y: V.field.y, w: gw, h: V.field.h };
      bgKey = '';
      figs.forEach(f => { const p = G.phase === 'battle' || G.phase === 'end' ? null : draftSpot(f); if (p) { f.x = p[0]; f.y = p[1]; } });
      if (B) battleLines();
      draw();
    }

    // ---------------------------------------------------------------------
    // the draft
    // ---------------------------------------------------------------------
    const myTurn = () => G && G.phase === 'draft' && !reveal && Game.turn(G.s) === 0 || (G && G.cfg.duel && G.phase === 'draft' && !reveal && Game.turn(G.s) === 1);
    const canGive = i => G && G.phase === 'draft' && G.s.side[i] === 0 && myTurn();
    function select(i) { sel = i; bubble = i >= 0 ? { f: poolFig(i), t: 0 } : null; kick(); }
    function giveIt(i, how) {
      if (!canGive(i)) return false;
      const t = Game.turn(G.s), f = poolFig(i), from = [f.x, f.y];
      if (!Game.give(G.s, i, t)) return false;
      F.coach.done();
      sel = -1; bubble = null;
      const to = draftSpot(f);
      f.fly = { from: drag && drag.f === f ? [drag.x, drag.y] : from, to, t: 0, d: K.still() ? 0.01 : how === 'drag' ? 0.22 : 0.34 };
      drag = null;
      F.play(t === 0 ? 'put' : 'pick', { up: Math.min(10, G.s.log.length * 2) });
      afterGive();
      return true;
    }
    function afterGive() {
      const was = Game.shown({ cfg: G.cfg, side: G.s.side, log: G.s.log.slice(0, -1) }), now = Game.shown(G.s);
      if (now > was) reveal = { i: now - 1, t: 0 };
      else settle();
      save(); hud(); kick();
    }
    // after a strip came up (or none did): the gauge answers, the rival moves, or the fight starts
    function settle() {
      const v = outlookNow(), dv = v - gauge.to;
      gauge.to = v;
      if (gauge.show && Math.abs(dv) > 0.04) { if (dv > 0) { runOfGood++; F.play('coin', { up: Math.min(8, runOfGood * 2) }); } else { runOfGood = 0; F.play('bad', { loud: 0.5 }); } }
      if (Game.done(G.s)) { F.later(fight, 420); return; }
      if (G.cfg.duel) F.flash(Game.turn(G.s) === 0 ? 'Bottom gives' : 'Top gives', 900, 0.42);
      rivalSoon();
    }
    function rivalSoon() {
      if (!G || G.phase !== 'draft' || G.cfg.duel || Game.turn(G.s) !== 1) return;
      F.stop(rivalT);
      rivalT = F.later(() => {
        if (!G || G.phase !== 'draft' || Game.turn(G.s) !== 1 || reveal) return;
        const sharp = diff() === 'easy' ? 0.5 : diff() === 'hard' ? 1 : 0.85;
        const i = Game.rivalPick(G.s, sharp);
        if (i < 0) return;
        Game.give(G.s, i, 1);
        const f = poolFig(i); f.hop = 1; f.flash = 1; addFx({ k: 'ring', x: f.x, y: f.y - V.s * 0.5, t: 0, d: 0.5 });
        F.play('pop', { up: 3 });
        afterGive();
      }, 520);
    }
    // a strip has come up: everybody it touches reacts
    function reacted(i) {
      const g = G.cfg.strips[i];
      addFx({ k: 'word', text: Game.GROUND_NAME[g], x: V.strips[i].x + V.strips[i].w / 2, y: V.strips[i].y + V.strips[i].h / 2, t: 0, d: 1.1, big: true });
      let ups = 0, downs = 0;
      figs.forEach(f => {
        const t = Game.D[f.u].thing;
        if (Game.LOVE[t] === g) { f.cheer = 1; ups++; addFx({ k: 'arrow', up: true, f, t: 0, d: 0.9 }); }
        if (Game.HATE[t] === g) { f.react = 1; downs++; addFx({ k: 'arrow', up: false, f, t: 0, d: 0.9 }); }
      });
      if (ups) F.play('star', { up: 2 });
      if (downs) F.play('bad', { loud: 0.6, after: ups ? 0.08 : 0 });
      bgKey = '';
    }

    // ---------------------------------------------------------------------
    // the battle on the board
    // ---------------------------------------------------------------------
    function fight() {
      if (!G || G.phase !== 'draft' || !Game.done(G.s)) return;
      const arm = Game.armies(G.s, true);
      const res = Game.battle(arm, G.cfg.strips, { relics: G.cfg.relics, wounds: G.cfg.wounds ? [G.cfg.wounds, null] : null });
      G.res = res; G.phase = 'battle';
      P.set('game', { mode: G.mode, no: G.no, log: [] });
      // fighters → figures on the board
      const mine = figs.filter(f => sideOf(f) === 0 && !(f.k === 'p' && G.cfg.rival && G.s.side[f.i] === 0)).sort((a, b) => order(a) - order(b));
      const ord = Game.foeOrder(G.s), theirs = figs.filter(f => f.k === 'g').concat(ord.map(i => poolFig(i)));
      res.fs.forEach(x => { const f = x.s0 === 0 ? mine[x.i] : theirs[x.i]; if (f) { f.n = x.n; f.side = x.s0; f.hp = x.hp + 0; f.max = x.max; f.alive = true; f.gone = ''; f.p = x.p; } });
      // the hp each starts with (run: the wounded)
      res.fs.forEach(x => { const f = fig(x.n); if (f) f.hp = G.cfg.wounds && x.s0 === 0 && G.cfg.wounds[x.i] != null ? G.cfg.wounds[x.i] : Game.D[x.u].hp; });
      B = { t: 0, beats: beats(res), at: 0, speed: P.fast ? 2 : 1, lines: null, over: false, sideNow: {} };
      battleLines();
      F.play('go');
      kick();
    }
    const order = f => (f.k === 'c' ? f.i : 100 + f.i);
    const fig = n => figs.find(f => f.n === n);
    // each army in one line, evenly; first where it starts, then where it meets the other
    function battleLines() {
      if (!B || !G.res) return;
      const across = V.wide ? V.H : V.W, fd = V.wide ? V.field.w : V.field.h, f0 = V.wide ? V.field.x : V.H - V.field.y - V.field.h;
      const n = [0, 0]; G.res.fs.forEach(x => { n[x.s0]++; });
      B.lines = { across, f0, fd };
      G.res.fs.forEach(x => {
        const f = fig(x.n); if (!f) return;
        const a = across * 0.08 + across * 0.84 * (x.i + 0.5) / n[x.s0];
        f.ba = a; f.home = x.s0;
      });
    }
    // the depth (px from your edge) of a side's line at time k of the march (0 start, 1 met)
    function lineDepth(side, k) {
      const l = B.lines, start = side === 0 ? l.f0 + l.fd * 0.12 : l.f0 + l.fd * 0.88, meet = side === 0 ? l.f0 + l.fd * 0.5 - V.s * 0.55 : l.f0 + l.fd * 0.5 + V.s * 0.55;
      return lerp(start, meet, k);
    }
    // the story of the fight as beats in time: form up, march, the volley, the rounds, the end
    function beats(res) {
      const out = []; let t = 0;
      out.push({ k: 'form', t, d: 0.45 }); t += 0.45;
      out.push({ k: 'march', t, d: 0.8, ev: res.pre.filter(e => e.k === 'blown') }); t += 0.8;
      const shots = res.pre.filter(e => e.k !== 'blown');
      if (shots.length) { out.push({ k: 'volley', t, d: 0.75, ev: shots }); t += 0.75; }
      res.rounds.forEach((ev, r) => { const last = r === res.rounds.length - 1, d = last ? 1.6 : 1.0; out.push({ k: 'round', t, d, ev, r, last }); t += d; });
      out.push({ k: 'end', t, d: 0.5 }); t += 0.5;
      return out;
    }
    function battleStep(dt) {
      const sp = B.speed * (B.stop > 0 ? 0 : 1) * (B.slow ? 0.55 : 1);
      if (B.stop > 0) B.stop -= dt;
      B.t += dt * sp;
      while (B.at < B.beats.length && B.t >= B.beats[B.at].t + B.beats[B.at].d) { finish(B.beats[B.at]); B.at++; }
      const b = B.beats[B.at];
      if (b && !b.started) { b.started = true; begin(b); }
      if (b && b.k === 'round' && !b.hit && B.t >= b.t + b.d * 0.32) { b.hit = true; strike(b); }
      if (B.at >= B.beats.length && !B.over) { B.over = true; ended(); }
    }
    function begin(b) {
      if (b.k === 'march') { F.play('roll', { loud: 0.6 }); (b.ev || []).forEach(e => { const f = fig(e.a); if (f) { f.gone = 'blown'; f.alive = false; f.goneT = 0; F.play('slide', { up: 5 }); } }); }
      if (b.k === 'volley') { b.ev.forEach(e => { if (e.k === 'shot') { const a = fig(e.a), z = fig(e.back ? e.a : e.b), src = fig(e.b); addFx({ k: 'shot', a, b: e.back ? src : z, back: e.back, t: 0, d: 0.5 }); } }); F.play('slide', { up: 8 }); }
      if (b.k === 'round') { b.ev.forEach(e => { if (e.k === 'turn') { const f = fig(e.a); if (f) { f.side = 1 - f.side; addFx({ k: 'word', text: 'Turns!', x: f.x, y: f.y - V.s * 1.4, t: 0, d: 0.9 }); } } if (e.k === 'ran') { const f = fig(e.a); if (f) { f.gone = 'ran'; f.alive = false; f.goneT = 0; addFx({ k: 'word', text: 'Runs!', x: f.x, y: f.y - V.s * 1.4, t: 0, d: 0.9 }); F.play('slide', { up: -3 }); } } if (e.k === 'joke') { const f = fig(e.b); if (f) addFx({ k: 'word', text: 'Ha!', x: f.x, y: f.y - V.s * 1.3, t: 0, d: 0.8 }); } }); }
    }
    function strike(b) {
      let hits = 0, falls = 0;
      b.ev.forEach(e => {
        const a = fig(e.a), z = fig(e.b);
        if (e.k === 'hit' || e.k === 'squash') { if (z) { z.hp -= e.d; z.shake = 1; addFx({ k: 'num', text: '−' + e.d, x: z.x, y: z.y - V.s * 1.1, t: 0, d: 0.8, bad: true }); hits++; } }
        if (e.k === 'heal' && z) { z.hp = Math.min(z.max, z.hp + e.d); addFx({ k: 'num', text: '+' + e.d, x: z.x, y: z.y - V.s * 1.1, t: 0, d: 0.8 }); }
        if (e.k === 'rage' && a) { a.cheer = 1; addFx({ k: 'arrow', up: true, f: a, t: 0, d: 0.9 }); }
        if (e.k === 'fall' && a) { a.alive = false; a.goneT = 0; falls++; addFx({ k: 'hat', x: a.x, y: a.y - V.s, vx: (a.side ? 1 : -1) * (30 + Math.random() * 40), vy: -160, t: 0, d: 0.9, u: a.u }); }
      });
      if (hits) { F.play('hit', { up: Math.min(8, b.r) }); addFx({ k: 'dust', t: 0, d: 0.5, b }); }
      if (falls) { B.stop = 0.06; F.play('thud', { after: 0.05 }); shakeAll(falls); }
      if (b.last && B.speed < 3 && !K.still()) B.slow = true;
    }
    function finish(b) {
      if (b.k === 'round' && !b.hit) strike(b);
      if (b.k === 'volley') b.ev.forEach(e => { const f = fig(e.back ? e.a : e.b); if (f && e.k === 'shot') { f.hp -= e.d; f.shake = 1; addFx({ k: 'num', text: '−' + e.d, x: f.x, y: f.y - V.s * 1.1, t: 0, d: 0.8, bad: true }); } if (e.k === 'fall') { const a = fig(e.a); if (a) { a.alive = false; a.goneT = 0; } } });
      if (b.k === 'round' && b.last) B.slow = false;
    }
    let quake = 0;
    function shakeAll(n) { if (!K.still()) quake = Math.min(1, 0.4 + n * 0.25); }
    // the end: stars, the reason, Next
    function ended() {
      const res = G.res, won = res.win === 0, n = res.fs.filter(f => f.s0 === 0).length;
      const lv = G.mode === 'ladder' ? Game.LEVELS[G.no - 1] : null;
      G.stars = Game.stars(res, n, lv && lv.top);
      G.phase = 'end';
      const st = D.state;
      st.stats.fights++; if (won) st.stats.wins++;
      let rows = '';
      if (G.mode === 'ladder' && won) { const id = 'L' + G.no, was = st.lv[id] || 0; st.lv[id] = Math.max(was, G.stars); }
      if (G.mode === 'daily') { const was = st.daily[today]; st.daily[today] = Math.max(was || 0, G.stars); if (was == null) K.daily(ID, G.stars + '★', won ? {} : { failed: true }); }
      if (G.mode === 'run') {
        const r = Game.runAfter(P.run, res, won);
        P.set('run', r);
        if (r.over) { st.run.best = Math.max(st.run.best, r.won); st.run.runs++; }
      }
      D.save();
      const key = res.key ? fig(res.key.n) : null;
      if (key) { key.spot = 1; }
      const why = Game.why(res.key, G.cfg.strips);
      F.play(won ? 'win' : 'lose');
      if (won && G.stars === 3 && G.mode !== 'duel') F.later(() => F.confetti(), 200);
      showEnd(won, why, res);
      hud(); save(); kick();
    }
    function showEnd(won, why, res) {
      const m = G.mode, last = m === 'ladder' && G.no >= Game.LEVELS.length;
      let title = won ? 'Won' : res.win === 1 ? 'Lost' : 'Draw', btns = '';
      if (m === 'duel') title = res.win === 0 ? 'Bottom wins' : res.win === 1 ? 'Top wins' : 'Draw';
      if (m === 'ladder') btns = won && !last ? '<button class="ck-b soft" data-act="again">Again</button><button class="ck-b go" data-act="next">Next</button>' : '<button class="ck-b go" data-act="again">Again</button>' + (won ? '<button class="ck-b soft" data-act="levels">Battles</button>' : '');
      if (m === 'daily') btns = '<button class="ck-b soft" data-act="again">Again</button><button class="ck-b go" data-act="ladder">Battles</button>';
      if (m === 'duel') btns = '<button class="ck-b go" data-act="duel">Again</button><button class="ck-b soft" data-act="ladder">Battles</button>';
      if (m === 'run') {
        const r = P.run;
        if (r.over) { title = won ? 'Run won!' : 'Run over'; btns = '<button class="ck-b soft" data-act="ladder">Battles</button><button class="ck-b go" data-act="newrun">New run</button>'; }
        else btns = '<button class="ck-b go" data-act="offer">Go on</button>';
      }
      const stars = m === 'ladder' || m === 'daily' ? K.stars(G.stars) : '';
      const sub = m === 'run' && P.run ? '<span class="ed-sub">' + P.run.won + ' of ' + Game.RUN_LEN + ' won' + (P.run.over && D.state.run.best ? ' · best ' + D.state.run.best : '') + '</span>' : '';
      endEl.innerHTML = '<div class="ed-endtop"><b>' + K.esc(title) + '</b>' + stars + '</div>' + (why ? '<p class="ed-why">' + K.esc(why) + '</p>' : '') + sub + '<div class="ck-btns">' + btns + '</div>';
      endEl.hidden = false;
      const go = endEl.querySelector('.go'); if (go && !F.touch) go.focus({ preventScroll: true });
    }
    F.acts({
      again: () => restart(),
      next: () => { if (G.no < Game.LEVELS.length) start('ladder', G.no + 1); },
      levels: () => levels(),
      ladder: () => start('ladder', Game.nextLevel(D.state)),
      duel: () => { P.set('duelSeed', (P.duelSeed | 0) + 1); start('duel'); },
      newrun: () => runStart(true),
      offer: () => offer()
    });
    function restart() { if (!G) return; if (G.mode === 'run' && P.run && P.run.over) return runStart(true); start(G.mode, G.no); }

    // ---------------------------------------------------------------------
    // the run: eight battles; the survivors stay; one of three after each
    // ---------------------------------------------------------------------
    function runStart(fresh) {
      if (!fresh && P.run && !P.run.over) { if (P.run.offer) return offer(); return start('run'); }
      P.set('run', Game.newRun(Date.now().toString(36)));
      start('run');
    }
    function offer() {
      const r = P.run; if (!r || !r.offer) return start('run');
      const s = F.sheet({ title: 'Take one', stay: true, html: '<div class="ed-offer">' + r.offer.map((o, i) => '<button class="ed-pick" data-i="' + i + '">' + (o.k === 'fig' ? '<canvas data-u="' + o.u + '"></canvas><b>' + K.esc(Game.NAME[o.u]) + '</b><span>' + K.esc(Game.D[o.u].words) + '</span>' : '<i class="ed-relic">' + K.icon(o.r === 'spyglass' ? 'eye' : o.r === 'flag' ? 'flag' : o.r === 'banner' ? 'trophy' : o.r === 'boots' ? 'up' : 'clock') + '</i><b>' + K.esc(Game.RELICS[o.r][0]) + '</b><span>' + K.esc(Game.RELICS[o.r][1]) + '</span>') + '</button>').join('') + '</div>' });
      s.qa('canvas[data-u]').forEach(cv => mini(cv, cv.dataset.u, 'blue', 64, 72));
      s.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; P.set('run', Game.runTake(P.run, +b.dataset.i)); F.play('star'); s.close(); start('run'); });
    }
    function mini(cv, u, paint, w, h) {
      const k = Math.min(3, window.devicePixelRatio || 1); cv.width = w * k; cv.height = h * k; cv.style.width = w + 'px'; cv.style.height = h + 'px';
      const g = cv.getContext('2d'); g.scale(k, k); art(g, u, w / 2, h - 8, h * 0.62, paint, {}); badge(g, u, w / 2 + h * 0.3, h - 12, 9);
    }

    // ---------------------------------------------------------------------
    // sheets: battles, settings, figures
    // ---------------------------------------------------------------------
    function levels() {
      const st = D.state, upTo = Game.openUpTo(st), cur = G && G.mode === 'ladder' ? G.no : 0;
      const run = P.run && !P.run.over ? 'Run: battle ' + (P.run.step + 1) : 'Run of eight' + (st.run.best ? ' · best ' + st.run.best : '');
      const s = F.sheet({ title: 'Battles', html: '<div class="ck-btns ed-modes"><button class="ck-b soft" data-m="run">' + K.icon('trophy') + K.esc(run) + '</button><button class="ck-b soft" data-m="daily">' + K.icon('calendar') + (st.daily[today] != null ? 'Daily ' + K.stars(st.daily[today]) : 'Daily') + '</button><button class="ck-b soft" data-m="duel">' + K.icon('users') + 'Two</button></div>' +
        '<div class="ck-cells">' + Game.LEVELS.map(l => { const sv = st.lv[l.id], locked = l.no > upTo; return '<button class="ck-cell' + (sv ? ' done' : '') + '" data-n="' + l.no + '"' + (l.no === cur ? ' aria-current="true"' : '') + (locked ? ' disabled' : '') + ' aria-label="Battle ' + l.no + '">' + l.no + (sv ? K.stars(sv) : locked ? K.icon('lock') : '') + '</button>'; }).join('') + '</div>' +
        '<div class="ck-btns"><button class="ck-b bare" data-m="figs">' + K.icon('book') + 'Figures</button></div>' });
      s.body.addEventListener('click', e => {
        const b = e.target.closest('[data-n]'); if (b && !b.disabled) { start('ladder', +b.dataset.n); return; }
        const m = e.target.closest('[data-m]'); if (!m) return;
        if (m.dataset.m === 'run') runStart(); else if (m.dataset.m === 'figs') cabinet(); else if (m.dataset.m === 'duel') { P.set('duelSeed', (P.duelSeed | 0) + 1); start('duel'); } else start(m.dataset.m);
      });
      const here = s.q('[aria-current]'); if (here) here.scrollIntoView({ block: 'center' });
    }
    function settings() {
      const s = F.sheet({ title: 'Settings', html: '<div class="ck-fields ed-set"></div>', buttons: [{ label: 'Start over', no: true, run: () => { startOver(); return false; } }, { label: 'Done', go: true }] });
      const box = s.q('.ed-set');
      box.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => F.setSound(v) }));
      const lab = K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, 'Difficulty'), K.seg({ options: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], value: diff(), onChange: v => { P.set('diff', v); if (G) { gauge.show = showGauge(); bgKey = ''; kick(); } } })]);
      box.append(lab);
      box.append(K.toggle({ label: 'Fast battles', value: !!P.fast, onChange: v => P.set('fast', v ? 1 : 0) }));
    }
    async function startOver() {
      if (!(await F.confirm({ title: 'Start over?', text: 'All stars, runs and figures met are wiped.', ok: 'Start over', no: true }))) return;
      D.state = Game.clean({ lv: {} }); D.save(); P.set('run', null); P.set('game', null);
      F.unsheet(); start('ladder', 1);
    }
    function cabinet() {
      const seen = D.state.seen;
      const s = F.sheet({ title: 'Figures', full: true, html: '<div class="ed-cab">' + Game.IDS.map(u => '<div class="ed-tin' + (seen[u] ? '' : ' off') + '"><canvas data-u="' + u + '"></canvas><b>' + (seen[u] ? K.esc(Game.NAME[u]) : 'Battle ' + (Game.FIRST[u] || '?')) + '</b>' + (seen[u] ? '<span>' + K.esc(Game.D[u].words) + '</span>' : '') + '</div>').join('') + '</div>' });
      s.qa('canvas[data-u]').forEach(cv => mini(cv, cv.dataset.u, seen[cv.dataset.u] ? 'blue' : 'tin', 64, 72));
    }

    // ---------------------------------------------------------------------
    // the bar on top
    // ---------------------------------------------------------------------
    function hud() {
      if (!G) return;
      const set = (k, a, b) => { F.q('[data-k="' + k + '"]').textContent = a; F.q('[data-v="' + k + '"]').innerHTML = b; };
      const m = G.mode, st = D.state;
      if (m === 'ladder') { set('a', 'Battle', String(G.no)); set('b', '', ''); set('c', 'Best', st.lv['L' + G.no] ? K.stars(st.lv['L' + G.no]) : '—'); }
      if (m === 'daily') { set('a', 'Daily', new Date(today + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })); set('b', '', ''); set('c', 'Best', st.daily[today] ? K.stars(st.daily[today]) : '—'); }
      if (m === 'run' && P.run) { set('a', 'Run', (Math.min(P.run.step + 1, Game.RUN_LEN)) + ' of ' + Game.RUN_LEN); set('b', G.cfg.boss ? 'Boss' : '', G.cfg.boss ? 'They give too' : ''); set('c', 'Best', String(st.run.best || '—')); }
      if (m === 'duel') { const t = G.phase === 'draft' ? Game.turn(G.s) : -1; set('a', '', 'Two players'); set('b', '', ''); set('c', t < 0 ? '' : 'Gives now', t === 0 ? 'Bottom' : t === 1 ? 'Top' : ''); }
      C.el.setAttribute('aria-label', describe());
    }
    function describe() {
      if (!G) return 'Board';
      const sh = Game.shown(G.s), arm = Game.armies(G.s);
      return 'Ground: ' + G.cfg.strips.slice(0, sh).map(g => Game.GROUND_NAME[g]).join(', ') + (sh < G.cfg.strips.length ? ', and ' + (G.cfg.strips.length - sh) + ' hidden' : '') + '. Yours: ' + arm[0].map(u => Game.NAME[u]).join(', ') + '. Theirs: ' + (arm[1].map(u => Game.NAME[u]).join(', ') || 'none') + '.';
    }

    // ---------------------------------------------------------------------
    // the finger and the keys
    // ---------------------------------------------------------------------
    function hitFig(x, y, any) {
      let best = null, bd = 1e9;
      figs.forEach(f => {
        if (f.x == null || (!any && (f.k !== 'p' || G.s.side[f.i] !== 0))) return;
        const dx = x - f.x, dy = y - (f.y - V.s * 0.55);
        if (Math.abs(dx) < Math.max(22, V.cellA * 0.5) && Math.abs(dy) < Math.max(28, V.s * 0.85)) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = f; } }
      });
      return best;
    }
    const inFoe = (x, y) => (V.wide ? x > V.field.x + V.field.w * 0.55 : y < V.field.y + V.field.h * 0.45);
    K.drag(C.el, {
      down(p) {
        if (!G) return;
        if (G.phase === 'battle' && B) { if (B.speed < 3) B.speed = 3; else skipBattle(); kick(); return; }
        if (G.phase !== 'draft') return;
        const f = hitFig(p.x, p.y);
        if (f) { drag = { f, x: f.x, y: f.y, ox: p.x - f.x, oy: p.y - f.y, was: sel === f.i }; bubble = { f, t: 0 }; F.play('pick', { loud: 0.6 }); kick(); return; }
        if (sel >= 0 && inFoe(p.x, p.y)) { giveIt(sel, 'tap'); return; }
        const o = hitFig(p.x, p.y, true);
        sel = -1; bubble = o ? { f: o, t: 0 } : null; kick();
      },
      move(p) {
        if (!drag) return;
        if (p.moved) { drag.x = p.x - drag.ox; drag.y = p.y - drag.oy; drag.moving = true; }
        kick();
      },
      up(p) {
        if (!drag) return;
        const d = drag, i = d.f.i;
        if (d.moving) {
          if (inFoe(p.x, p.y) && canGive(i)) { giveIt(i, 'drag'); return; }
          // back to its place, a little bounce
          d.f.fly = { from: [d.x, d.y], to: draftSpot(d.f), t: 0, d: 0.18 };
          drag = null; select(i); return;
        }
        drag = null;
        if (d.was && canGive(i)) giveIt(i, 'tap'); else select(i);
      },
      cancel() { if (drag) { drag.f.fly = { from: [drag.x, drag.y], to: draftSpot(drag.f), t: 0, d: 0.18 }; drag = null; kick(); } }
    });
    function skipBattle() {
      if (!B) return;
      while (B.at < B.beats.length) { const b = B.beats[B.at]; if (!b.started) { b.started = true; begin(b); } if (b.k === 'round' && !b.hit) { b.hit = true; strike(b); } finish(b); B.at++; }
      B.t = B.beats.length ? B.beats[B.beats.length - 1].t + 1 : 0; B.stop = 0; fx = fx.filter(e => e.k === 'hat');
      figs.forEach(f => { if (f.gone || f.alive === false) f.goneT = 9; });
      if (!B.over) { B.over = true; ended(); }
    }
    function keys(k) {
      if (!G) return false;
      if (G.phase === 'battle') { if (k === ' ' || k === 'Enter') { if (B.speed < 3) B.speed = 3; else skipBattle(); return true; } return false; }
      if (G.phase === 'end') { if (k === 'Enter') { const b = endEl.querySelector('.go'); if (b) b.click(); return true; } if (k === 'r') { restart(); return true; } return false; }
      const fr = Game.free(G.s);
      if (!fr.length) return false;
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
        const pos = fr.indexOf(sel), dir = k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1;
        select(fr[pos < 0 ? 0 : (pos + dir + fr.length) % fr.length]); return true;
      }
      if ((k === 'Enter' || k === ' ') && sel >= 0) { giveIt(sel, 'tap'); return true; }
      return false;
    }

    // ---------------------------------------------------------------------
    // the picture
    // ---------------------------------------------------------------------
    function addFx(e) { fx.push(e); kick(); }
    function kick() { L.start(); }
    function step(dt) {
      let busy = false;
      if (gauge.show && Math.abs(gauge.to - gauge.v) > 0.002) { gauge.v += (gauge.to - gauge.v) * Math.min(1, dt * 7); busy = true; }
      if (reveal) { reveal.t += dt / (K.still() ? 0.01 : 0.32); busy = true; if (reveal.t >= 1) { const i = reveal.i; reveal = null; bgKey = ''; reacted(i); settle(); } }
      figs.forEach(f => {
        if (f.fly) { f.fly.t += dt / f.fly.d; busy = true; if (f.fly.t >= 1) { f.fly = null; f.hop = 0.6; F.play('tock', { loud: 0.5 }); } }
        ['hop', 'shake', 'cheer', 'react', 'flash'].forEach(k => { if (f[k] > 0) { f[k] = Math.max(0, f[k] - dt * (k === 'hop' ? 3 : 1.6)); busy = true; } });
        if (f.goneT != null && f.goneT < 2) { f.goneT += dt * (B ? B.speed : 1); busy = true; }
        if (f.spot) { f.spot += dt; if (f.spot < 2.6) busy = true; }
      });
      if (bubble) { bubble.t += dt; busy = true; }
      if (B && G.phase === 'battle') { battleStep(dt); busy = true; }
      if (quake > 0) { quake = Math.max(0, quake - dt * 4); busy = true; }
      fx = fx.filter(e => { e.t += dt * (B && G.phase === 'battle' ? Math.min(2, B.speed) : 1) / e.d; return e.t < 1; });
      if (fx.length || drag) busy = true;
      draw();
      if (!busy) L.stop();
    }

    function background() {
      const sh = G ? Game.shown(G.s) : 0, key = [V.W, V.H, sh, reveal ? reveal.i : -1, diff(), C.k].join(':');
      if (bg && bgKey === key) return bg;
      const k = C.k;
      if (!bg) bg = document.createElement('canvas');
      bg.width = Math.round(V.W * k); bg.height = Math.round(V.H * k);
      const g = bg.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      // the table: sand at both ends
      g.fillStyle = '#d9c39a'; g.fillRect(0, 0, V.W, V.H);
      const zone = (z, col) => { g.fillStyle = col; g.fillRect(z.x, z.y, z.w, z.h); };
      zone(V.zoneMe, '#d6c096'); zone(V.zoneFoe, '#cdb48a');
      g.fillStyle = 'rgba(80,50,20,.08)'; for (let i = 0; i < 120; i++) { const r = noise(i + 11); g.fillRect(r() * V.W, r() * V.H, 2, 2); }
      G.cfg.strips.forEach((kind, i) => {
        const r = V.strips[i];
        if (i < sh || (reveal && reveal.i === i)) paintGround(g, kind, r.x, r.y, r.w, r.h, V.wide, i * 7 + 3);
        else paintCover(g, r.x, r.y, r.w, r.h, V.wide, diff() === 'easy' && i === sh ? kind : null);
        g.fillStyle = 'rgba(40,25,10,.25)'; if (V.wide) g.fillRect(r.x + r.w - 1, r.y, 1, r.h); else g.fillRect(r.x, r.y, r.w, 1);
      });
      // the edges of the field: a darker rim
      g.strokeStyle = 'rgba(60,40,20,.35)'; g.lineWidth = 2; g.strokeRect(V.field.x + 1, V.field.y + 1, V.field.w - 2, V.field.h - 2);
      // the camps' marks: a round base (yours), a square one (theirs)
      bgKey = key;
      return bg;
    }

    function draw() {
      if (!G || !V) return;
      const g = C.clear(), s = V.s;
      g.save();
      if (quake > 0) g.translate((Math.random() - 0.5) * 6 * quake, (Math.random() - 0.5) * 6 * quake);
      g.drawImage(background(), 0, 0, V.W, V.H);
      // a strip being pulled up: the cloth rolls away toward them
      if (reveal) {
        const r = V.strips[reveal.i], k = ease(reveal.t);
        g.save(); g.beginPath();
        if (V.wide) g.rect(r.x, r.y + r.h * k, r.w, r.h * (1 - k)); else g.rect(r.x, r.y, r.w, r.h * (1 - k));
        g.clip(); paintCover(g, r.x, r.y, r.w, r.h, V.wide, null); g.restore();
        g.fillStyle = 'rgba(70,45,20,.6)'; if (V.wide) g.fillRect(r.x, r.y + r.h * k - 3, r.w, 3); else g.fillRect(r.x, r.y + r.h * (1 - k), r.w, 3);
      }
      // the drop zone glows while a figure is dragged
      if (drag && drag.moving) {
        const z = V.zoneFoe, on = inFoe(drag.x + drag.ox, drag.y + drag.oy);
        g.fillStyle = on ? 'rgba(216,71,58,.28)' : 'rgba(216,71,58,.12)'; g.fillRect(z.x, z.y, z.w, z.h);
        g.strokeStyle = 'rgba(216,71,58,.7)'; g.setLineDash([6, 5]); g.lineWidth = 2; g.strokeRect(z.x + 3, z.y + 3, z.w - 6, z.h - 6); g.setLineDash([]);
      }
      drawGauge(g);
      drawLinks(g);
      // figures, far ones first
      const list = figs.slice().filter(f => f.x != null);
      if (B && G.phase !== 'draft') placeBattle();
      list.sort((a, b) => (V.wide ? a.x - b.x : a.y - b.y));
      list.forEach(f => { if (f !== (drag && drag.f)) drawFig(g, f); });
      if (drag) drawFig(g, drag.f, true);
      fx.forEach(e => drawFx(g, e));
      if (bubble && bubble.f && G.phase === 'draft') drawBubble(g, bubble.f);
      g.restore();
    }
    // the tug: the bar leans to whoever is ahead
    function drawGauge(g) {
      if (!gauge.show || G.phase !== 'draft' || !V.gauge) return;
      const r = V.gauge, v = K.clamp(gauge.v * 2.2, -1, 1);
      g.save();
      K.rr(g, r.x, r.y, r.w, r.h, r.w / 2 > r.h / 2 ? r.h / 2 : r.w / 2); g.fillStyle = 'rgba(30,20,10,.35)'; g.fill();
      // yours from your end, theirs from theirs; the knot where they meet
      if (V.wide) {
        const mx = r.x + r.w * (0.5 + v * 0.5);
        g.fillStyle = '#3f6fb8'; K.rr(g, r.x + 2, r.y + 2, mx - r.x - 2, r.h - 4, (r.h - 4) / 2); g.fill();
        g.fillStyle = '#c4453a'; K.rr(g, mx, r.y + 2, r.x + r.w - mx - 2, r.h - 4, (r.h - 4) / 2); g.fill();
        knot(g, mx, r.y + r.h / 2, r.h);
      } else {
        const my = r.y + r.h * (0.5 - v * 0.5);
        g.fillStyle = '#c4453a'; K.rr(g, r.x + 2, r.y + 2, r.w - 4, my - r.y - 2, (r.w - 4) / 2); g.fill();
        g.fillStyle = '#3f6fb8'; K.rr(g, r.x + 2, my, r.w - 4, r.y + r.h - my - 2, (r.w - 4) / 2); g.fill();
        knot(g, r.x + r.w / 2, my, r.w);
        // the ends: a square (theirs), a circle (yours)
        g.fillStyle = '#fbf6e8'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.2;
        g.fillRect(r.x + r.w / 2 - 3.5, r.y + 5, 7, 7); g.strokeRect(r.x + r.w / 2 - 3.5, r.y + 5, 7, 7);
        g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h - 9, 4, 0, TAU); g.fill(); g.stroke();
      }
      g.restore();
    }
    function star(g, x, y, r) { g.fillStyle = '#f2c230'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
    function knot(g, x, y, w) { g.fillStyle = '#f2c230'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, w * 0.62, 0, TAU); g.fill(); g.stroke(); }
    // friends and feuds on the same side: a line between them
    function drawLinks(g) {
      if (G.phase !== 'draft') return;
      const pairs = [['wolves', 'huntsman', true], ['oldgen', 'younggen', false]];
      pairs.forEach(p => {
        [0, 1].forEach(side => {
          const a = figs.find(f => f.u === p[0] && sideOf(f) === side && !tinOf(f) && f.x != null), b = figs.find(f => f.u === p[1] && sideOf(f) === side && !tinOf(f) && f.x != null);
          if (!a || !b) return;
          const ay = a.y - V.s * 0.5, by = b.y - V.s * 0.5;
          g.save(); g.strokeStyle = p[2] ? 'rgba(216,71,58,.85)' : 'rgba(242,194,48,.95)'; g.lineWidth = 3; if (!p[2]) g.setLineDash([5, 4]);
          g.beginPath(); g.moveTo(a.x, ay); g.quadraticCurveTo((a.x + b.x) / 2, (ay + by) / 2 - V.s * 0.5, b.x, by); g.stroke(); g.restore();
        });
      });
    }
    // where a figure stands during the battle
    function placeBattle() {
      const b = B.beats[Math.min(B.at, B.beats.length - 1)];
      const prog = b ? K.clamp((B.t - b.t) / b.d, 0, 1) : 1;
      figs.forEach(f => {
        if (f.n == null) return;
        let k = 1;
        if (b && b.k === 'form') k = 0;
        if (b && b.k === 'march') k = ease(prog);
        const d = lineDepth(f.side, k);
        let lunge = 0;
        if (b && b.k === 'round' && f.alive !== false) { const hit = b.ev.find(e => e.k === 'hit' && e.a === f.n); if (hit) { const q = prog / 0.32; lunge = q < 1 ? Math.sin(q * Math.PI / 2) : Math.max(0, 1 - (prog - 0.32) / 0.25); } }
        const dd = d + (f.side === 0 ? 1 : -1) * lunge * V.s * 0.4;
        let p = V.pt(f.ba, dd);
        if (b && b.k === 'form') { const q = ease(prog); if (f.fx0 == null) { f.fx0 = f.x; f.fy0 = f.y; } p = [lerp(f.fx0, p[0], q), lerp(f.fy0, p[1], q)]; }
        if (f.gone === 'ran') { const q = K.clamp(f.goneT / 1.2, 0, 1); const back = V.pt(f.ba + V.s * 0.4, (f.side === 0 ? -V.s * 2 : (V.wide ? V.W : V.H) + V.s * 2)); p = [lerp(p[0], back[0], q), lerp(p[1], back[1], q)]; }
        if (f.gone === 'blown') { const q = K.clamp(f.goneT / 1.5, 0, 1); p = [p[0] + q * V.s * 2, p[1] - q * q * V.H]; }
        f.x = p[0]; f.y = p[1];
      });
    }
    function drawFig(g, f, held) {
      const s = V.s, t = lastT;
      let x = f.x, y = f.y, tilt = 0, alpha = 1;
      if (f.fly) { const k = ease(f.fly.t); x = lerp(f.fly.from[0], f.fly.to[0], k); y = lerp(f.fly.from[1], f.fly.to[1], k) - Math.sin(k * Math.PI) * s * 0.6; if (f.fly.t >= 1) { f.x = f.fly.to[0]; f.y = f.fly.to[1]; } else { f.x = x; f.y = y; } }
      if (held) { x = drag.x; y = drag.y - s * 0.15; f.x = x; f.y = y + s * 0.15; }
      if (!f.fly && !held && G.phase === 'draft') { const p = draftSpot(f); if (p) { f.x = p[0]; f.y = p[1]; x = f.x; y = f.y; } }
      if (f.hop > 0) y -= Math.sin(f.hop * Math.PI) * s * 0.18;
      if (f.cheer > 0) y -= Math.abs(Math.sin(f.cheer * Math.PI * 3)) * s * 0.22;
      if (f.react > 0) x += Math.sin(f.react * 40) * 2.5 * f.react;
      if (f.shake > 0) x += Math.sin(f.shake * 30) * 3 * f.shake;
      if (f.alive === false && !f.gone) { const q = K.clamp((f.goneT || 0) / 0.35, 0, 1); tilt = (f.side === 0 ? -1 : 1) * q * 1.45; alpha = 1 - K.clamp(((f.goneT || 0) - 0.9) / 0.8, 0, 0.55); }
      if (f.gone === 'blown') alpha = 1 - K.clamp((f.goneT || 0) / 1.6, 0, 1);
      if (f.gone === 'ran') alpha = 1 - K.clamp(((f.goneT || 0) - 0.8) / 0.6, 0, 1);
      if (f.spot && G.phase === 'end' && !f.gone) alpha = 1;
      if (alpha <= 0.01) return;
      const theirs = G.phase === 'draft' ? sideOf(f) === 1 : f.side === 1;
      const tin = G.phase === 'draft' && tinOf(f);
      const paint = tin ? 'tin' : theirs ? 'red' : 'blue';
      const lifted = held || (sel === f.i && f.k === 'p' && G.phase === 'draft' && sideOf(f) === 0);
      g.save(); g.globalAlpha = alpha;
      if (lifted) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + 2, s * 0.42, s * 0.12, 0, 0, TAU); g.fill(); y -= s * 0.12; }
      if (f.spot && G.phase === 'end') { const pulse = 0.5 + 0.5 * Math.sin(f.spot * 5); g.strokeStyle = 'rgba(242,194,48,' + (0.6 + 0.4 * pulse) + ')'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - s * 0.45, s * 0.62 + pulse * 3, s * 0.85 + pulse * 3, 0, 0, TAU); g.stroke(); }
      if (f.flash > 0) { g.fillStyle = 'rgba(255,240,180,' + f.flash * 0.7 + ')'; g.beginPath(); g.arc(x, y - s * 0.5, s * 0.7, 0, TAU); g.fill(); }
      const mark = tin ? '' : groundMark(f);
      if (mark === 'love') { const gl = g.createRadialGradient(x, y, 2, x, y, s * 0.6); gl.addColorStop(0, 'rgba(255,214,90,.75)'); gl.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = gl; g.beginPath(); g.ellipse(x, y, s * 0.6, s * 0.24, 0, 0, TAU); g.fill(); }
      if (mark === 'mud') { g.save(); g.beginPath(); g.rect(x - s, y - s * 2, s * 2, s * 2 + s * 0.02); g.clip(); art(g, f.u, x, y + s * 0.22, s * (held ? 1.08 : 1), paint, { square: theirs, face: theirs ? -1 : 1, tilt, pattern: true }); g.restore(); mud(g, x, y, s); }
      else art(g, f.u, x, y, s * (held ? 1.08 : 1), paint, { square: theirs, face: theirs ? -1 : 1, tilt, pattern: true });
      if (mark === 'rain') cloud(g, x, y - s * 1.45, s);
      // its badge and its strength
      if (G.phase === 'draft' || (f.alive !== false && !f.gone)) {
        if (G.phase === 'draft') badge(g, f.u, x + s * 0.42, y - s * 0.12, K.clamp(s * 0.16, 7, 12));
        if (G.phase === 'draft' && f.k === 'c') star(g, x - s * 0.42, y - s * 0.1, K.clamp(s * 0.13, 6, 10));
        if (G.phase === 'draft') pips(g, f, x, y + s * 0.2);
        else hpBar(g, f, x, y - s * 1.32);
      }
      g.restore();
    }
    // what the ground does to it, to be seen on the figure: sunk in mud, a cloud over a soaked bow, a glow where it is happy
    function groundMark(f) {
      if (f.alive === false || f.gone) return '';
      const t = Game.D[f.u].thing, gr = Game.grounds(G.cfg.strips, G.phase === 'draft' ? Game.shown(G.s) : null);
      const rel = G.cfg.relics && G.cfg.relics[G.phase === 'draft' ? sideOf(f) : f.side] || {};
      if (Game.LOVE[t] && gr[Game.LOVE[t]]) return 'love';
      if (t === 'mud-' && gr.mud && !rel.boots) return 'mud';
      if (t === 'rain-' && gr.rain && !rel.umbrella) return 'rain';
      return '';
    }
    function mud(g, x, y, s) {
      g.fillStyle = '#6f4f36'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(x, y + s * 0.02, s * 0.5, s * 0.16, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#8a6446'; [[-0.3, -0.06, 0.09], [0.22, -0.1, 0.07], [0.02, -0.04, 0.06]].forEach(b => { g.beginPath(); g.arc(x + b[0] * s, y + b[1] * s, b[2] * s, 0, TAU); g.fill(); });
    }
    function cloud(g, x, y, s) {
      const r = s * 0.16; g.fillStyle = '#8d99a3'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.1;
      g.beginPath(); g.arc(x - r, y, r, 0, TAU); g.arc(x + r * 0.2, y - r * 0.5, r * 1.15, 0, TAU); g.arc(x + r * 1.2, y, r * 0.9, 0, TAU); g.fill();
      g.strokeStyle = '#3c6fa8'; g.lineWidth = 1.5; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * r, y + r * 1.1); g.lineTo(x + i * r - 2, y + r * 2); g.stroke(); }
    }
    // strength as dots: plain, gold (won from ground or friends), hollow (lost)
    function strengthNow(f) {
      const arm = Game.armies(G.s, false), side = sideOf(f), list = arm[side];
      const gr = Game.grounds(G.cfg.strips, Game.shown(G.s));
      // tin figures of a rival draft: as if on your side
      const armies = tinOf(f) ? [arm[0].concat([f.u]), arm[1]] : arm;
      const idx = tinOf(f) ? armies[0].length - 1 : indexIn(f, side);
      if (idx < 0) return Game.D[f.u].p;
      const pw = Game.powers(armies, gr, { relics: G.cfg.relics });
      return pw[tinOf(f) ? 0 : side][idx];
    }
    function indexIn(f, side) {
      const c = G.cfg;
      if (side === 0) {
        if (f.k === 'c') return f.i;
        let n = (c.company || []).length; for (let i = 0; i < f.i; i++) if (c.pool && (G.s.side[i] === 2 || (G.s.side[i] === 0 && !c.rival))) n++;
        return n;
      }
      if (f.k === 'g') return f.i;
      return (c.garrison || []).length + Game.foeOrder(G.s).indexOf(f.i);
    }
    function pips(g, f, x, y) {
      const base = Game.D[f.u].p, now = strengthNow(f), n = Math.max(base, now), r = K.clamp(V.s * 0.055, 2.2, 3.6), gap = r * 2.5;
      if (n === 0) { g.fillStyle = 'rgba(40,25,10,.55)'; g.font = '600 ' + Math.round(r * 3.6) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0', x, y + r); return; }
      const w = (n - 1) * gap;
      for (let i = 0; i < n; i++) {
        const cx = x - w / 2 + i * gap, cy = y + r;
        g.beginPath(); g.arc(cx, cy, r, 0, TAU);
        if (i < Math.min(base, now)) { g.fillStyle = '#2b2119'; g.fill(); }
        else if (i < now) { g.fillStyle = '#f2c230'; g.fill(); g.strokeStyle = '#5a3d10'; g.lineWidth = 1; g.stroke(); }
        else { g.strokeStyle = 'rgba(43,33,25,.75)'; g.lineWidth = 1.2; g.stroke(); }
      }
    }
    function hpBar(g, f, x, y) {
      const w = Math.max(22, V.s * 0.6), h = 5, k = K.clamp(f.hp / (f.max || 10), 0, 1);
      g.fillStyle = 'rgba(30,20,10,.55)'; K.rr(g, x - w / 2 - 1, y - 1, w + 2, h + 2, 3); g.fill();
      g.fillStyle = f.side === 1 ? '#e0685c' : '#6c9be0'; K.rr(g, x - w / 2, y, w * k, h, 2.5); g.fill();
    }
    function drawBubble(g, f) {
      const d = Game.D[f.u], text = d.words, fs = 14;
      g.save(); g.font = '600 ' + fs + 'px ' + K.colors().font;
      const name = d.name, tw = Math.max(g.measureText(text).width, g.measureText(name).width) + 20, th = fs * 2 + 16;
      let bx = f.x - tw / 2, by = f.y - V.s * 1.45 - th - 6;
      if (drag && drag.f === f) by = drag.y - V.s * 1.6 - th;
      bx = K.clamp(bx, 4, V.W - tw - 4); by = Math.max(4, by);
      const a = Math.min(1, bubble.t * 8);
      g.globalAlpha = a; g.fillStyle = 'rgba(251,246,232,.97)'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.2; K.rr(g, bx, by, tw, th, 9); g.fill(); g.stroke();
      g.fillStyle = '#2b2119'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.font = '700 ' + fs + 'px ' + K.colors().font; g.fillText(name, bx + 10, by + 7);
      g.font = '500 ' + fs + 'px ' + K.colors().font; g.fillText(text, bx + 10, by + 9 + fs);
      g.restore();
    }
    function drawFx(g, e) {
      const k = e.t, s = V.s, font = K.colors().font;
      g.save();
      if (e.k === 'num' || e.k === 'word') {
        g.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4; g.font = '800 ' + (e.big ? 22 : e.k === 'num' ? 16 : 15) + 'px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle';
        const y = e.y - (e.big ? 0 : ease(k) * 18), sc = e.big ? 1 + (1 - ease(Math.min(1, k * 3))) * 0.6 : 1;
        g.translate(e.x, y); g.scale(sc, sc);
        g.lineWidth = 4; g.strokeStyle = 'rgba(30,20,10,.85)'; g.strokeText(e.text, 0, 0);
        g.fillStyle = e.k === 'num' ? (e.bad ? '#ffb0a6' : '#b6f0b0') : '#fff6d8'; g.fillText(e.text, 0, 0);
      }
      if (e.k === 'arrow' && e.f) {
        const f = e.f, y = f.y - s * 1.35 - ease(k) * 10; g.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
        g.fillStyle = e.up ? '#f2c230' : '#3a2a20'; g.strokeStyle = e.up ? '#5a3d10' : '#fbf6e8'; g.lineWidth = 1.5;
        const w = 9; g.beginPath(); if (e.up) { g.moveTo(f.x, y - w); g.lineTo(f.x + w, y + w * 0.6); g.lineTo(f.x - w, y + w * 0.6); } else { g.moveTo(f.x, y + w); g.lineTo(f.x + w, y - w * 0.6); g.lineTo(f.x - w, y - w * 0.6); }
        g.closePath(); g.fill(); g.stroke();
      }
      if (e.k === 'ring') { g.globalAlpha = 1 - k; g.strokeStyle = '#f2c230'; g.lineWidth = 3; g.beginPath(); g.arc(e.x, e.y, s * (0.3 + k * 0.6), 0, TAU); g.stroke(); }
      if (e.k === 'hat') { const x = e.x + e.vx * k, y = e.y + e.vy * k + 420 * k * k; g.globalAlpha = 1 - k; g.translate(x, y); g.rotate(k * 9 * (e.vx > 0 ? 1 : -1)); g.fillStyle = '#2a2420'; g.strokeStyle = '#fbf6e8'; g.lineWidth = 1; g.fillRect(-s * 0.1, -s * 0.08, s * 0.2, s * 0.13); g.fillRect(-s * 0.14, s * 0.04, s * 0.28, s * 0.04); }
      if (e.k === 'shot' && e.a && e.b) {
        const ax = e.a.x, ay = e.a.y - s * 0.6, bx = e.b.x, by = e.b.y - s * 0.6, q = ease(k);
        const x = lerp(ax, bx, q), y = lerp(ay, by, q) - Math.sin(q * Math.PI) * s * 0.8, ang = Math.atan2((by - ay) - Math.cos(q * Math.PI) * s * 0.8 * Math.PI, bx - ax);
        g.translate(x, y); g.rotate(ang); g.strokeStyle = '#2b2119'; g.lineWidth = 2; g.beginPath(); g.moveTo(-9, 0); g.lineTo(5, 0); g.stroke(); g.fillStyle = '#2b2119'; g.beginPath(); g.moveTo(7, 0); g.lineTo(3, -3); g.lineTo(3, 3); g.fill();
      }
      if (e.k === 'dust' && e.b) {
        const hits = e.b.ev.filter(x => x.k === 'hit'); g.globalAlpha = 0.6 * (1 - k); g.fillStyle = '#efe3c6';
        hits.forEach((h, i) => { const a = fig(h.a), z = fig(h.b); if (!a || !z) return; const x = (a.x + z.x) / 2, y = (a.y + z.y) / 2; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + Math.cos(j * 2.1 + i) * k * 16, y + Math.sin(j * 2.1 + i) * k * 8, 3 + k * 6, 0, TAU); g.fill(); } });
      }
      g.restore();
    }

    // ---------------------------------------------------------------------
    // tests may look
    // ---------------------------------------------------------------------
    F.peek = () => ({
      G, phase: G && G.phase, mode: G && G.mode, no: G && G.no, sel, gauge: gauge.v, busy: !!(reveal || (G && G.cfg.rival && !G.cfg.duel && Game.turn(G.s) === 1 && G.phase === 'draft')),
      free: () => (G ? Game.free(G.s) : []), turn: () => (G ? Game.turn(G.s) : -1),
      at: i => { const f = poolFig(i), r = C.el.getBoundingClientRect(); return f ? [r.left + f.x, r.top + f.y - V.s * 0.5] : null; },
      foe: () => { const r = C.el.getBoundingClientRect(); return [r.left + V.zoneFoe.x + V.zoneFoe.w / 2, r.top + V.zoneFoe.y + V.zoneFoe.h / 2]; },
      res: () => G && G.res && { win: G.res.win, stand: G.res.stand, stars: G.stars },
      V: () => V
    });
    F.onTheme(() => draw());

    // ---- go on where it was left
    const was = P.game;
    lastT = 0;
    if (!(was && was.mode && was.mode !== 'daily' && start(was.mode, was.no, was.log))) start('ladder', Game.nextLevel(D.state));
  }

  Cade.registerWidget({
    name: 'Enemy Draft',
    description: 'Give the enemy your worst tin soldiers from your own pool; each give uncovers more of the ground, then the rest fight for you',
    icon: '🛡️',
    tags: 'game,strategy,auto battler,draft,tin soldiers,puzzle,daily,two players',
    open
  });
})();
