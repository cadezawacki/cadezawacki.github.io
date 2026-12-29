/* Enemy Draft — you are the quartermaster both armies write to. Send the requesting army its squad from a common pool, one
 * figure at a time; whatever is left fights for you. Each send uncovers another strip of the sand table (river, hill, mud,
 * a gate, a sleeping bear, the weather), so what looked weak becomes strong. The battle runs by itself, the same every
 * time for the same squads and field: replays and "what if" are exact.
 * Rules, battle, drafting minds, run mode and dailies need no page: node txt/widgets/enemydraft/enemydraft.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;

  // =========================================================================
  // The figures. Tags: f foot, h horse, H heavy, l light, r ranged, F flies high, m swarm (flies low), b beast,
  // s siege, w swims, c climbs, L loud, X fire, k no weapon (does not fight). Wants: front, flank, mid, back.
  // =========================================================================
  //          name               label       tags   want     hp  atk  cd   rng  spd  arm  gold  three facts
  const ROSTER = {
    spear:      ['Spearman',      'Spear',     'f',    'front',  90,  9, 1.2,  5,  4.0, .20, 0, ['Beats horses', 'Stronger beside spears', 'Slow in mud']],
    shield:     ['Shieldbearer',  'Shield',    'fH',   'front', 150,  6, 1.4, 3.5, 3.2, .45, 0, ['Takes arrows for those behind', 'Very hard to hurt', 'Sinks in mud']],
    halberd:    ['Halberdier',    'Halberd',   'f',    'front', 100, 12, 1.6,  5,  3.6, .25, 0, ['Hits two at once', 'Good against horses', 'Slow swing']],
    swords:     ['Swordsman',     'Sword',     'f',    'front', 105, 11, 1.0, 3.5, 4.2, .25, 1, ['Steady: never runs', 'Quick on a road', 'Paid in coin']],
    recruit:    ['Recruit',       'Recruit',   'fl',   'front',  65,  7, 1.0, 3.5, 4.6, .10, 0, ['Green at first', 'Grows after his first kill', 'Quick']],
    veteran:    ['Veteran',       'Veteran',   'f',    'mid',   120, 12, 1.3, 3.5, 3.2, .30, 1, ['Nobody near him runs', 'Fights better to a drum', 'Slow']],
    duelist:    ['Duelist',       'Duelist',   'fl',   'flank',  80, 19, 1.0, 3.5, 5.0, .10, 1, ['Hunts the strongest enemy', 'Walks past the rest', 'Fragile']],
    coward:     ['Coward',        'Coward',    'fl',   'mid',    75, 10, 1.0, 3.5, 5.0, .10, 0, ['Runs when a friend falls', 'Takes a friend along', 'Brave to a drum']],
    twins:      ['The Twins',     'Twins',     'fl',   'flank',  50,  8, 0.9, 3.5, 4.6, .10, 0, ['Two of them', 'One falls, the other rages', 'Light']],
    giant:      ['Giant',         'Giant',     'HL',   'front', 280, 26, 2.2, 4.5, 2.6, .20, 0, ['Hits friends too', 'Tires without a cook', 'Breaks ice, wakes bears']],
    sapper:     ['Sapper',        'Sapper',    'fL',   'mid',    75,  8, 1.2, 3.5, 4.2, .10, 0, ['Blows open gates', 'First blow is a bomb', 'The bang wakes bears']],
    chaplain:   ['Chaplain',      'Chaplain',  'f',    'back',   85,  5, 1.5, 3.5, 3.5, .10, 0, ['Nobody runs', 'Allies harder to hurt', 'Won’t work beside a witch']],
    cook:       ['Cook',          'Cook',      'f',    'back',   75,  6, 1.4, 3.5, 3.5, .10, 0, ['Soup heals the hurt', 'Feeds the giant', 'Keeps all fit in snow or heat']],
    drummer:    ['Drummer',       'Drum',      'flL',  'back',   75,  6, 1.4, 3.5, 4.0, .00, 0, ['Allies march fast and never run', 'Keeps moths awake', 'Wakes bears; hates fiddles']],
    fiddler:    ['Fiddler',       'Fiddle',    'fl',   'back',   60,  4, 1.4, 3.5, 4.0, .00, 0, ['Enemies in his lane dance, slow', 'Clashes with a drum', 'Weak']],
    poet:       ['Poet',          'Poet',      'fl',   'back',   55,  3, 1.5, 3.5, 4.0, .00, 0, ['Useless in a fight', 'His fall enrages his side', 'Writes it all down']],
    taxman:     ['Tax Collector', 'Taxman',    'fl',   'back',   75,  5, 1.5, 3.5, 3.6, .10, 3, ['Takes a coin from the richest', 'Even from friends: they sulk', 'Arrests bandits']],
    bandit:     ['Bandit',        'Bandit',    'fl',   'flank',  75, 10, 1.0, 3.5, 5.2, .10, 0, ['Robs the rich as he hits', 'Hides in forest', 'Arrested by a tax collector']],
    knight:     ['Knight',        'Knight',    'hH',   'front', 150, 17, 1.4, 3.5, 6.0, .40, 3, ['Crushing charge', 'Sinks in mud, river, ice', 'Rich']],
    lancer:     ['Lancer',        'Lancer',    'h',    'flank', 110, 13, 1.1,  4,  7.5, .15, 1, ['Charge hits triple', 'Fast', 'Spears stop it']],
    horsearcher:['Horse Archer',  'Horse Bow', 'hr',   'flank',  85,  8, 1.2, 20,  6.5, .10, 1, ['Shoots and backs away', 'Fast', 'Stuck in mud']],
    wolves:     ['Wolfhounds',    'Hounds',    'b',    'flank',  85,  9, 0.8, 3.5, 8.0, .05, 0, ['Very fast', 'Fear bears, bees and fire', 'Go for sheep']],
    huntsman:   ['Huntsman',      'Hunter',    'r',    'back',   75, 10, 1.4, 22,  4.0, .10, 0, ['Double damage to beasts', 'Bow: poor in rain', 'Hounds fight better with him']],
    archer:     ['Archer',        'Archer',    'r',    'back',   65,  9, 1.2, 26,  4.0, .05, 0, ['Long range', 'Bow: poor in rain', 'Needs a clear view: trees block']],
    xbow:       ['Crossbowman',   'Crossbow',  'r',    'back',   75, 14, 2.2, 22,  3.6, .15, 0, ['Pierces armor', 'Fine in rain', 'Slow to reload']],
    slinger:    ['Slinger',       'Slinger',   'rl',   'mid',    60,  6, 0.9, 18,  4.8, .00, 0, ['Never minds rain', 'Quick throws', 'Stones bounce off armor']],
    catapult:   ['Catapult',      'Catapult',  's',    'back',  120, 19, 3.6, 40,  1.2, .30, 0, ['Hits from afar, over trees', 'Can’t hit up close', 'Splash hurts friends too']],
    snail:      ['Siege Snail',   'Snail',     'sHb',  'front', 250, 12, 2.0,  4,  2.2, .45, 0, ['Breaks gates', 'Fast in rain, dries on sand', 'Its slime speeds friends behind']],
    balloon:    ['Balloonist',    'Balloon',   'F',    'back',   75, 14, 2.4, 3.5, 3.5, .00, 0, ['Swords barely reach it', 'Wind carries it off', 'Arrows pop it']],
    falconer:   ['Falconer',      'Falconer',  'r',    'back',   65,  7, 1.2, 24,  4.0, .05, 0, ['Falcon hunts fliers', 'Sees over trees', 'Weak up close']],
    moths:      ['Moth Swarm',    'Moths',     'mb',   'mid',    95,  6, 0.5, 3.5, 6.0, .00, 0, ['Drawn to any lantern', 'Dozes by day', 'Fierce at night']],
    lantern:    ['Lantern Bearer','Lantern',   'fl',   'back',   60,  4, 1.4, 3.5, 4.0, .00, 0, ['His light beats night and fog', 'Draws every moth', 'Weak']],
    witch:      ['Hedge Witch',   'Witch',     'fl',   'back',   60,  4, 1.4, 3.5, 3.8, .00, 0, ['Curses the strongest enemy', 'Won’t work beside a chaplain', 'Weak']],
    rainmaker:  ['Rainmaker',     'Rainmaker', 'fl',   'back',   60,  4, 1.5, 3.5, 3.6, .00, 0, ['Brings rain after 8 seconds', 'Rain ruins bows, wakes snails', 'Weak']],
    fireworks:  ['Firework Man',  'Fireworks', 'rXL',  'back',   60, 12, 2.0, 20,  3.8, .00, 0, ['Sets trees and hay alight', 'Scares beasts and horses', 'Useless in rain']],
    beekeeper:  ['Beekeeper',     'Bees',      'f',    'back',   65,  3, 1.5, 3.5, 3.6, .00, 0, ['Bees sting a crowd', 'Beasts and horses flee bees', 'Bees stay home in rain']],
    beartamer:  ['Bear Tamer',    'Tamer',     'f',    'back',   75,  6, 1.4, 3.5, 3.8, .00, 0, ['Wakes a bear to fight for him', 'Without a bear: just a man', 'Calms wild bees? No']],
    cart:       ['Supply Cart',   'Cart',      'k',    'back',  160,  0, 1.0,  0,  3.0, .30, 2, ['Heals those near it', 'Its loss hurts his side', 'Stuck in mud, fast on roads']],
    smith:      ['Armorer',       'Armorer',   'f',    'back',   85,  7, 1.3, 3.5, 3.5, .20, 1, ['Allies harder to hurt', 'Heavy ones even more', 'Paid in coin']],
    brewer:     ['Brewer',        'Brewer',    'f',    'back',   75,  6, 1.3, 3.5, 3.6, .10, 1, ['Allies hit harder', 'Archers aim worse', 'A chaplain spoils it']],
    scarecrow:  ['Scarecrow',     'Scarecrow', 'k',    'front', 130,  0, 1.0,  0,  0.0, .00, 0, ['Archers shoot it first', 'Never moves', 'Burns']],
    stilts:     ['Stilt Walkers', 'Stilts',    'fl',   'mid',    75,  9, 1.0,  4,  4.6, .10, 0, ['Stride over mud and river', 'Wind topples them', 'Slip on ice']],
    swimmer:    ['River Swimmer', 'Swimmer',   'flw',  'flank',  75, 11, 1.0, 3.5, 4.4, .10, 0, ['Fast and hidden in rivers', 'Hits hard in the water', 'Dries out on sand']],
    goatrider:  ['Goat Rider',    'Goat',      'c',    'flank',  95, 12, 1.1, 3.5, 5.5, .15, 0, ['Climbs hills and ice', 'Strong on high ground', 'Not a horse: spears don’t care']],
    hermit:     ['Hermit',        'Hermit',    'f',    'flank', 115, 14, 1.2, 3.5, 3.8, .20, 0, ['Strong when alone', 'Sulks in company', 'Slow']],
    shepherd:   ['Shepherd',      'Shepherd',  'f',    'back',   60,  5, 1.4, 3.5, 3.8, .00, 0, ['Brings three sheep', 'Sheep stand in the way', 'Hounds go for sheep']],
    mirror:     ['Mirror Knight', 'Mirror',    'fH',   'front', 150, 12, 1.3, 3.5, 3.6, .35, 2, ['Sends arrows back', 'Blinds his lane in sunshine', 'Rich']],
    herald:     ['Herald',        'Herald',    'fl',   'mid',    60,  4, 1.4, 3.5, 4.5, .00, 0, ['Scares off enemy cowards', 'Makes generals agree', 'Allies start strong']],
    oldgen:     ['Old General',   'Old Gen.',  'f',    'back',  100,  8, 1.4, 3.5, 3.0, .30, 3, ['All allies hit harder', 'Won’t obey the young one', 'Rich']],
    younggen:   ['Young General', 'Young Gen.','f',    'mid',    90, 10, 1.2, 3.5, 4.5, .20, 3, ['All allies march faster', 'Won’t obey the old one', 'Rich']],
    gravedigger:['Gravedigger',   'Digger',    'f',    'back',   75,  7, 1.4, 3.5, 3.6, .10, 0, ['Props up the first friend to fall', 'Once', 'Patient']],
    turncoat:   ['Turncoat',      'Turncoat',  'fl',   'mid',    90, 11, 1.1, 3.5, 4.4, .15, 1, ['At 15 s joins whoever leads', 'Has served both sides', 'Paid in coin']],
    jester:     ['Jester',        'Jester',    'fl',   'mid',    60,  5, 1.0, 3.5, 5.0, .00, 0, ['Every 4 s an enemy stops to laugh', 'Quick', 'Weak']]
  };
  ROSTER.beartamer[11][2] = 'Bees don’t care for him';
  // the ones that come along with others, or live on the field
  const EXTRA = {
    sheep: ['Sheep', 'Sheep', 'bk', 'front', 30, 0, 1, 0, 3.0, 0, 0, ['Baa']],
    bear:  ['Bear', 'Bear', 'bHL', 'front', 230, 22, 1.5, 3.5, 4.6, .20, 0, ['Was asleep']]
  };
  const DEF = {};
  [ROSTER, EXTRA].forEach(T => Object.keys(T).forEach(id => {
    const r = T[id];
    DEF[id] = { id, name: r[0], label: r[1], tags: r[2], want: r[3], hp: r[4], atk: r[5], cd: r[6], rng: r[7], spd: r[8], arm: r[9], gold: r[10], facts: r[11],
      foot: r[2].includes('f'), horse: r[2].includes('h'), heavy: r[2].includes('H'), light: r[2].includes('l'), ranged: r[2].includes('r') || id === 'catapult',
      high: r[2].includes('F'), swarm: r[2].includes('m'), beast: r[2].includes('b'), loud: r[2].includes('L'), fire: r[2].includes('X'), unarmed: r[2].includes('k') };
  }));
  const UNITS = Object.keys(ROSTER);
  const BOWS = { archer: 1, huntsman: 1, horsearcher: 1 };

  // =========================================================================
  // The field: six strips between the camps (y 20 … 80) and the sky. y runs from your edge (0) to theirs (100).
  // =========================================================================
  const GROUNDS = ['meadow', 'road', 'river', 'hill', 'mud', 'forest', 'sand', 'ice'];
  const SKIES = ['clear', 'sun', 'rain', 'fog', 'wind', 'night', 'snow', 'heat'];
  const FEATS = ['gate', 'bear', 'bridge', 'hives', 'hay', 'shrine'];
  const GROUND_NAME = { meadow: 'Meadow', road: 'Road', river: 'River', hill: 'Hill', mud: 'Mud', forest: 'Forest', sand: 'Sand', ice: 'Ice', ash: 'Ashes' };
  const SKY_NAME = { clear: 'Clear sky', sun: 'Sun in the eyes', rain: 'Rain', fog: 'Fog', wind: 'Wind', night: 'Night', snow: 'Snow', heat: 'Heat' };
  const FEAT_NAME = { gate: 'Gate', bear: 'Sleeping bear', bridge: 'Bridge', hives: 'Wild bees', hay: 'Haystacks', shrine: 'Shrine' };
  const GROUND_FACT = {
    meadow: 'Open grass', road: 'Faster, carts fly', river: 'Slow; horses nearly stop', hill: 'Archers on it reach farther', mud: 'Very slow, worst for heavy and horses',
    forest: 'Blocks arrows across it', sand: 'Slow; dries snails', ice: 'Light ones slide; heavy ones break it', ash: 'Burnt'
  };
  const SKY_FACT = {
    clear: 'Moths doze after a while', sun: 'Shooters facing it aim badly', rain: 'Bows poor, mud deeper, no fire', fog: 'Short sight unless a lantern',
    wind: 'Shots with it fly farther', night: 'Short sight; moths fierce', snow: 'Slow; cold hurts without a cook', heat: 'Heavy ones tire without a cook'
  };
  const FEAT_FACT = { gate: 'A wall; sappers, snails, giants break it', bear: 'Wakes at noise; mauls anyone', bridge: 'Dry crossing in one lane', hives: 'Wake at noise or fire; sting all near', hay: 'Blocks a lane’s view; burns', shrine: 'Heals who stands by it' };
  const POW = 1.35, DT = 0.1, CAP = 60, LW = 8, Y0 = 20, SH = 10, NS = 6;
  const stripOf = y => (y < Y0 || y >= Y0 + SH * NS ? -1 : Math.floor((y - Y0) / SH));
  const laneOf = x => K.clamp(Math.round(x / LW), 0, 2);
  const mid = i => Y0 + SH * i + SH / 2;

  // a field: { strips: [{ g, f: { k, lane } | null } × 6], sky, from: the side the sun or wind comes from }
  function makeField(strips, sky, from) {
    return { strips: strips.map(s => (typeof s === 'string' ? { g: s, f: null } : !s || typeof s !== 'object' ? { g: 'meadow', f: null } : { g: s.g || s[0], f: s.f || (s[1] ? Object.assign({}, s[1]) : null) })), sky: sky || 'clear', from: from | 0 };
  }
  const cloneField = f => ({ strips: f.strips.map(s => ({ g: s.g, f: s.f ? Object.assign({}, s.f) : null })), sky: f.sky, from: f.from });
  // What a drafter knows: the strips seen, plain meadow for the rest.
  function seenField(f, shown) {
    const o = cloneField(f);
    o.strips.forEach((s, i) => { if (!shown.includes(i)) { s.g = 'meadow'; s.f = null; } });
    if (!shown.includes(NS)) o.sky = 'clear';
    return o;
  }

  // =========================================================================
  // Where figures stand: front row three lanes, a back row, the rest behind
  // =========================================================================
  const WANT = { front: 0, flank: 1, mid: 2, back: 3 };
  function formation(squad) {
    const list = squad.map((u, i) => ({ u, i, w: DEF[u] ? WANT[DEF[u].want] : 0 }));
    list.sort((a, b) => a.w - b.w || a.i - b.i);
    const out = [];
    for (let r = 0; r * 3 < list.length; r++) {
      const row = list.slice(r * 3, r * 3 + 3), free = [1, 0, 2];
      row.filter(x => x.w === 1).forEach(x => { const l = free.indexOf(0) >= 0 ? 0 : free.indexOf(2) >= 0 ? 2 : free[0]; free.splice(free.indexOf(l), 1); out.push({ u: x.u, i: x.i, row: r, lane: l }); });
      row.filter(x => x.w !== 1).forEach(x => { const l = free.shift(); out.push({ u: x.u, i: x.i, row: r, lane: l }); });
    }
    return out;
  }

  // =========================================================================
  // The battle. Same squads, same field, same options → the same battle, on every device.
  // opt: { rec: keep frames, boost: [{ hp, atk, arm } for each side], relics: [flags of side 0] }
  // → { win: 0 | 1, t, left: [standing, standing], frac: [hp share, hp share], notes, mvp, frames, events }
  // =========================================================================
  function battle(squads, field0, opt) {
    opt = opt || {};
    squads = [0, 1].map(k => (Array.isArray(squads && squads[k]) ? squads[k] : []).filter(u => DEF[u]));
    field0 = field0 && Array.isArray(field0.strips) && field0.strips.length === NS ? field0 : makeField((field0 && field0.strips || []).concat(Array(NS).fill('meadow')).slice(0, NS), field0 && field0.sky, field0 && field0.from);
    if (!SKY_NAME[field0.sky]) field0 = Object.assign({}, field0, { sky: 'clear' });
    if (field0.strips.some(s => !s || !GROUND_NAME[s.g] || (s.f && !FEAT_NAME[s.f.k]))) field0 = Object.assign({}, field0, { strips: field0.strips.map(s => (s && GROUND_NAME[s.g] ? { g: s.g, f: s.f && FEAT_NAME[s.f.k] ? s.f : null } : { g: 'meadow', f: null })) });
    const DT = opt.fast ? 0.2 : 0.1;
    const field = cloneField(field0), B = [], rec = !!opt.rec, frames = rec ? [] : null, events = rec ? [] : null;
    const relic = (opt.relics || []).reduce((o, r) => { o[r] = 1; return o; }, {});
    let t = 0, sky = field.sky;
    const notes = {};
    const note = (key, helps, w, a) => { let n = notes[key]; if (!n) { n = notes[key] = { key, helps, w: 0, a: a || {} }; if (rec) ev({ k: 'note', key, helps, a: n.a }); } n.w += w; };
    const ev = e => { if (rec) { e.t = t; events.push(e); } };
    const strips = field.strips.map((s, i) => ({ g: s.g, f: s.f, i, burn: 0, burnt: false, cracked: false }));
    let wall = null, bear = null, hive = null, hayLane = -1, hayStrip = -1, shrine = null;
    strips.forEach(s => {
      if (!s.f) return;
      const k = s.f.k, lane = s.f.lane | 0;
      if (k === 'gate') wall = { y: mid(s.i), hp: 300, max: 300, i: s.i };
      if (k === 'bear') bear = { x: lane * LW, y: mid(s.i), awake: false, i: s.i };
      if (k === 'hives') hive = { x: lane * LW, y: mid(s.i), t: 0, done: false, i: s.i };
      if (k === 'hay') { hayLane = lane; hayStrip = s.i; }
      if (k === 'shrine') shrine = { x: lane * LW, y: mid(s.i) };
    });
    const groundAt = (x, y) => {
      const i = stripOf(y); if (i < 0) return 'meadow';
      const s = strips[i];
      if (s.f && s.f.k === 'bridge' && laneOf(x) === (s.f.lane | 0) && s.g === 'river') return 'road';
      return s.burnt ? 'ash' : s.g;
    };
    const boost = opt.boost || [];
    const wounds = opt.wounds || [];
    function add(u, side, x, y, si) {
      const d = DEF[u], b0 = boost[side] || {};
      const hp = Math.round(d.hp * (b0.hp || 1)), w = si == null || !wounds[side] || wounds[side][si] == null ? 1 : K.clamp(wounds[side][si], 0.05, 1);
      const b = { k: B.length, u, d, side, home: side, si: si == null ? -1 : si, x, y, hp: Math.max(1, Math.round(hp * w)), max: hp, cd: 0.4 + (B.length % 7) * 0.09, alive: true, out: false, gone: 0, flee: 0, fleeing: false, sleep: false, stun: 0, sulk: 0, curse: 0,
        rage: false, blood: false, moved: 0, gold: d.gold, dmg: 0, kills: 0, lamp: false, mate: -1, timer: 0, used: false, arrested: false, hitT: -9, wake: 0, slipped: false, bombed: false, revive: 0, lastT: -1, still: d.spd === 0, atkB: b0.atk || 1, armB: b0.arm || 0, scared: 0 };
      B.push(b); return b;
    }
    squads.forEach((sq, side) => {
      formation(sq).forEach(p => {
        const x = p.lane * LW, y = side ? 86 + p.row * 7 : 14 - p.row * 7;
        if (p.u === 'twins') { const a = add('twins', side, x - 1.6, y, p.i), c = add('twins', side, x + 1.6, y - (side ? -0.8 : 0.8), p.i); a.mate = c.k; c.mate = a.k; }
        else if (p.u === 'scarecrow') add('scarecrow', side, x, side ? 79 : 21, p.i);
        else {
          add(p.u, side, x, y, p.i);
          if (p.u === 'shepherd') [0, 1, 2].forEach(l => add('sheep', side, l * LW + (l - 1) * 0.5, side ? 81 : 19));
        }
      });
    });
    if (relic.drill) B.forEach(b => { if (!b.side) b.cd = 0.1; });
    const N0 = B.length, total = [0, 0];
    B.forEach(b => { if (b.side < 2) total[b.side] += b.max; });
    const living = b => b.alive && !b.out;
    const has = (side, u) => B.some(b => b.side === side && b.u === u && living(b) && !b.arrested);
    const foeOf = (a, b) => a.side !== b.side;
    const dist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
    let aura = [{}, {}, {}], snails = [], fiddles = [], lamps = [];
    const AU = ['drummer', 'fiddler', 'chaplain', 'witch', 'cook', 'oldgen', 'younggen', 'herald', 'brewer', 'smith', 'beartamer', 'beekeeper', 'huntsman', 'taxman'];
    function auras() {
      const c = [{}, {}, {}];
      snails = []; fiddles = []; lamps = [];
      for (let i = 0; i < B.length; i++) {
        const b = B[i];
        if (!b.alive || b.out || b.arrested) continue;
        c[b.side][b.u] = 1;
        if (b.u === 'snail') snails.push(b); else if (b.u === 'fiddler') fiddles.push(b); else if (b.u === 'lantern') lamps.push(b);
      }
      aura = c.map(h => {
        const o = { drum: !!h.drummer, fid: !!h.fiddler, chap: !!h.chaplain, witch: !!h.witch, cook: !!h.cook, old: !!h.oldgen, young: !!h.younggen, herald: !!h.herald, brew: !!h.brewer, smith: !!h.smith, tamer: !!h.beartamer, keeper: !!h.beekeeper, hunt: !!h.huntsman, has: h };
        if (o.drum && o.fid) { o.drum = o.fid = false; o.clash = true; }
        if (o.chap && o.witch) { o.chap = o.witch = false; o.feud = true; }
        o.quarrel = o.old && o.young && !o.herald;
        if (o.chap) o.brew = false;
        return o;
      });
    }
    const lost = [{}, {}];                                   // what a side lost for good: cart, poet
    const lanterns = () => lamps;
    const lightNear = b => lamps.some(l => l.side === b.side && Math.abs(l.y - b.y) < 24 && Math.abs(l.x - b.x) <= LW + 1);
    // shooters facing the sun or against the wind
    function reach(b) {
      if (!b.d.ranged && b.u !== 'fireworks') return b.d.rng;
      let r = b.d.rng;
      if (groundAt(b.x, b.y) === 'hill') r += 5;
      if (sky === 'wind') r += b.side === field.from ? 6 : -6;
      if (relic.spyglass && b.side === 0) r += 3;
      if ((sky === 'fog' || sky === 'night') && !lightNear(b)) r = sky === 'fog' ? Math.min(r, 13) : Math.min(r * 0.6, 15);
      return r;
    }
    const stopAt = b => (b.d.ranged || b.u === 'fireworks' ? reach(b) : b.d.rng);
    function speed(b) {
      if (b.still) return 0;
      const d = b.d, g = groundAt(b.x, b.y), A = aura[b.side] || {};
      let k = 1;
      if (!d.high && !d.swarm) {
        if (g === 'road') k = b.u === 'cart' ? 1.8 : d.horse ? 1.4 : 1.3;
        else if (g === 'river') k = b.u === 'swimmer' ? 1.35 : b.u === 'stilts' ? 1 : d.horse ? 0.25 : d.heavy ? 0.35 : 0.45;
        else if (g === 'hill') k = b.u === 'goatrider' ? 1.25 : d.horse ? 0.6 : d.heavy ? 0.55 : 0.7;
        else if (g === 'mud') k = b.u === 'stilts' || b.u === 'snail' ? 1 : d.horse || b.u === 'cart' ? 0.2 : d.heavy ? 0.25 : d.light ? 0.6 : 0.5;
        else if (g === 'forest') k = d.horse ? 0.5 : b.u === 'cart' ? 0.4 : d.light ? 0.9 : 0.75;
        else if (g === 'sand') k = b.u === 'snail' ? 0.4 : b.u === 'swimmer' ? 0.6 : d.heavy ? 0.6 : d.horse ? 0.85 : 0.75;
        else if (g === 'ice') k = b.u === 'goatrider' ? 1.1 : d.light ? 1.3 : 0.9;
        if (sky === 'rain' && (g === 'mud' || g === 'river') && b.u !== 'swimmer' && b.u !== 'stilts' && b.u !== 'snail') k *= 0.7;
      }
      if (sky === 'snow' && !d.high) k *= 0.8;
      if (b.u === 'snail') { if (sky === 'rain') k *= 1.8; if (sky === 'heat') k *= 0.6; }
      if (A.drum && b.side < 2) k *= 1.15;
      if (A.young && !A.quarrel && b.side < 2) k *= 1.2;
      if (tired(b)) k *= 0.7;
      // slime: a friendly snail ahead in the lane
      if (b.u !== 'snail' && snails.length && snails.some(s => living(s) && s.side === b.side && Math.abs(s.x - b.x) < 4 && (b.side ? b.y - s.y : s.y - b.y) > 0 && (b.side ? b.y - s.y : s.y - b.y) < 16)) k *= 1.3;
      // a fiddle of the other side plays in this lane
      if (b.side < 2 && fiddles.length && fiddles.some(f => living(f) && f.side !== b.side && aura[f.side].fid && Math.abs(f.x - b.x) < 5 && Math.abs(f.y - b.y) < 32)) k *= 0.6;
      return d.spd * k;
    }
    const tired = b => (b.u === 'giant' && t > 15 && !aura[b.side].cook) || (sky === 'heat' && b.d.heavy && t > 8 && !(aura[b.side] || {}).cook && b.u !== 'bear');
    function power(b, tg) {
      const d = b.d, A = aura[b.side] || {}, g = groundAt(b.x, b.y);
      let m = b.atkB;
      if (b.side < 2) {
        if (A.old && !A.quarrel) m *= 1.2;
        if (A.young && !A.quarrel) m *= 1.1;
        if (A.quarrel) m *= 0.85;
        if (A.brew) m *= d.ranged ? 0.8 : 1.25;
        if (lost[b.side].poet) m *= 1.35;
        if (lost[b.side].cart) m *= 0.85;
        if (A.herald && t < 10) m *= 1.1;
        if (A.drum) m *= 1.08;
        if (relic.banner && b.side === 0 && t < 12) m *= 1.15;
      }
      m *= 1 - Math.min(0.4, b.sulk * 0.2);
      if (b.curse > 0) m *= 0.7;
      if (b.rage) m *= 2;
      if (b.blood) m *= 1.6;
      if (tired(b)) m *= b.u === 'giant' ? 0.6 : 0.7;
      if (b.u === 'hermit') m *= B.some(o => o !== b && o.side === b.side && living(o) && o.u !== 'sheep' && dist(o, b) < 11) ? 0.75 : 1.6;
      if (b.u === 'veteran' && A.drum) m *= 1.25;
      if (b.u === 'wolves' && A.hunt) m *= 1.3;
      if (b.u === 'bandit') m *= 1 + Math.min(3, b.kills + b.timer) * 0.1;
      if (b.u === 'goatrider' && g === 'hill') m *= 1.3;
      if (b.u === 'moths') { if (sky === 'night') m *= 1.8; if (sky === 'rain') m *= 0.5; }
      if (BOWS[b.u] && sky === 'rain') m *= 0.5;
      if (d.ranged && sky === 'sun' && b.side < 2 && b.side !== field.from) m *= 0.55;
      if (d.ranged && sky === 'sun' && B.some(k => k.u === 'mirror' && living(k) && k.side !== b.side && Math.abs(k.x - b.x) < 5)) m *= 0.6;
      if (d.ranged && g === 'hill') m *= 1.25;
      if (g === 'river' && !d.high && !d.swarm && b.u !== 'swimmer') m *= 0.8;
      if (tg) {
        if (tg.d.horse && (b.u === 'spear')) m *= 2.5;
        if (tg.d.horse && b.u === 'halberd') m *= 1.6;
        if (b.u === 'huntsman' && tg.d.beast) m *= 2;
        if (b.u === 'falconer' && (tg.d.high || tg.d.swarm)) m *= 3;
        if (b.u === 'swimmer' && groundAt(tg.x, tg.y) === 'river') m *= 1.5;
        if (tg.d.high) m *= d.ranged ? 1.5 : 0.5;
        if (!d.ranged && !d.high && groundAt(tg.x, tg.y) === 'hill' && g !== 'hill') m *= 0.8;
      }
      return d.atk * m * POW;
    }
    function guard(b, kind) {
      const A = aura[b.side] || {};
      let a = b.d.arm + b.armB;
      if (b.side < 2) {
        if (A.smith) a += b.d.heavy ? 0.2 : 0.1;
        if (A.chap) a += 0.1;
        if (relic.lead && b.side === 0 && b.y < 20) a += 0.1;
      }
      if (b.u === 'spear') { let n = 0; B.forEach(o => { if (o !== b && o.u === 'spear' && o.side === b.side && living(o) && Math.abs(o.x - b.x) <= LW + 1 && Math.abs(o.y - b.y) < 5) n++; }); a += Math.min(0.3, n * 0.15); }
      if (kind === 'shot' && groundAt(b.x, b.y) === 'forest') a += 0.2;
      return K.clamp(a, 0, 0.75);
    }
    // can a shooter see that far? Trees and hay between them block; catapults, falcons and rockets go over
    function view(a, b) {
      if (a.u === 'catapult' || a.u === 'falconer' || a.u === 'fireworks' || a.d.high) return true;
      const i = stripOf(a.y), j = stripOf(b.y), lo = Math.min(i < 0 ? (a.y < Y0 ? -1 : NS) : i, j < 0 ? (b.y < Y0 ? -1 : NS) : j), hi = Math.max(i < 0 ? (a.y < Y0 ? -1 : NS) : i, j < 0 ? (b.y < Y0 ? -1 : NS) : j);
      for (let s = lo + 1; s < hi; s++) if (strips[s].g === 'forest' && !strips[s].burnt) return false;
      if (hayStrip >= 0 && !strips[hayStrip].burnt && laneOf(a.x) === hayLane && laneOf(b.x) === hayLane && hayStrip > lo && hayStrip < hi) return false;
      return true;
    }
    const hidden = (b, from) => dist(b, from) > 7 && ((b.u === 'swimmer' && groundAt(b.x, b.y) === 'river') || (b.u === 'bandit' && groundAt(b.x, b.y) === 'forest'));
    const fights = b => living(b) && !b.d.unarmed && !b.arrested;
    function target(b) {
      const d = b.d, shooter = d.ranged || b.u === 'fireworks';
      let best = null, bs = 1e9;
      if (b.u === 'duelist') {
        B.forEach(o => { if (!living(o) || !foeOf(b, o) || o.d.high) return; const s = -power(o) * 100 + dist(b, o); if (s < bs) { bs = s; best = o; } });
        return best;
      }
      if (shooter) {
        const r = reach(b);
        B.forEach(o => {
          if (!living(o) || !foeOf(b, o) || hidden(o, b)) return;
          const dd = dist(b, o); if (dd > r || (b.u === 'catapult' && dd < 12) || !view(b, o)) return;
          let s = dd; if (o.u === 'scarecrow') s -= 100; if (b.u === 'falconer' && (o.d.high || o.d.swarm)) s -= 60;
          if (s < bs) { bs = s; best = o; }
        });
        if (best) return best;
      }
      B.forEach(o => {
        if (!living(o) || !foeOf(b, o)) return;
        if (o.d.high && !shooter && !d.high && !d.swarm && dist(b, o) > 4.5) return;
        if (b.u === 'wolves' && o.u === 'sheep') { const s = dist(b, o) - 30; if (s < bs) { bs = s; best = o; } return; }
        const s = Math.abs(o.y - b.y) + Math.abs(o.x - b.x) * 1.6;
        if (s < bs) { bs = s; best = o; }
      });
      return best;
    }
    const wallBetween = (b, y) => wall && wall.hp > 0 && !b.d.high && !b.d.swarm && ((b.y < wall.y && y > wall.y - 0.5) || (b.y > wall.y && y < wall.y + 0.5));
    function move(b, tx, ty, stop, k) {
      const dx = tx - b.x, dy = ty - b.y, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd <= stop) return 0;
      const go = Math.min(speed(b) * DT * (k || 1), dd - stop);
      if (go <= 0) return 0;
      let nx = b.x + dx / dd * go, ny = b.y + dy / dd * go;
      if (wallBetween(b, ny)) ny = b.y < wall.y ? Math.min(ny, wall.y - 1.5) : Math.max(ny, wall.y + 1.5);
      nx = K.clamp(nx, -2, 18);
      const was = groundAt(b.x, b.y), now = groundAt(nx, ny);
      b.moved += Math.abs(ny - b.y) + Math.abs(nx - b.x);
      b.x = nx; b.y = ny;
      if (now !== was) onGround(b, now);
      if (b.side < 2 && (b.d.horse || b.d.heavy) && (now === 'mud' || now === 'river' || (now === 'sand' && b.u === 'snail'))) note('sank', 1 - b.side, b.d.atk * DT * 0.6, { u: b.u, side: b.side, g: now });
      return go;
    }
    function onGround(b, g) {
      if (g === 'ice') {
        const s = strips[stripOf(b.y)];
        if ((b.d.heavy || b.d.horse || b.u === 'giant') && !s.cracked) {
          s.cracked = true; s.g = 'river';
          B.forEach(o => { if (living(o) && stripOf(o.y) === s.i && !o.d.high && !o.d.swarm) { hurt(o, o.max * 0.15, null, 'ice'); o.stun = Math.max(o.stun, 1.5); } });
          note('crack', 1 - (b.side & 1), b.max * 0.5, { u: b.u, side: b.side });
          ev({ k: 'crack', i: s.i });
        } else if (b.u === 'stilts' && !b.slipped) { b.slipped = true; b.stun = 2; hurt(b, 10, null, 'ice'); note('slip', 1 - b.side, 20, { side: b.side }); }
      }
    }
    const shots = [];
    function hit(a, tg, raw, kind) {
      if (!tg || !living(tg)) return;
      if (kind === 'shot' && a && a.side < 2) {
        // a shieldbearer of the target's side in front of it in the lane takes it, at half
        const dir = tg.side ? -1 : 1;
        const sh = B.find(s => s.u === 'shield' && s !== tg && living(s) && s.side === tg.side && Math.abs(s.x - tg.x) < 4 && (s.y - tg.y) * dir > 0 && (s.y - tg.y) * dir < 14);
        if (sh) { note('shield', sh.side, raw * 0.5, { side: sh.side }); tg = sh; raw *= 0.5; }
        if (tg.u === 'mirror' && a.u !== 'mirror' && a.u !== 'catapult') { const back = raw * 0.5 * (1 - guard(a, 'shot')); hurt(a, back, tg, 'mirror'); note('mirror', tg.side, back, { side: tg.side }); }
      }
      const dmg = raw * (1 - (kind === 'pierce' ? 0 : guard(tg, kind) * (a && a.u === 'slinger' ? 1.5 : 1)));
      hurt(tg, dmg, a, kind);
    }
    function hurt(b, dmg, by, kind) {
      if (!living(b) || dmg <= 0) return;
      if (kind === 'fire' && b.u === 'scarecrow') dmg *= 3;
      b.hp -= dmg; b.hitT = t;
      if (by && by.side < 2 && by !== b) { by.dmg += dmg; if (by.side === b.side) { note('friendly', 1 - by.side, dmg, { u: by.u, side: by.side }); } }
      if (b.sleep) { b.sleep = false; b.wake = t + 3; }
      if (b.u === 'coward' && sky === 'night' && !b.fleeing && !brave(b)) run(b, 'night');
      if (rec && kind !== 'tick') ev({ k: 'hit', b: b.k, by: by ? by.k : -1, v: Math.round(dmg), kind });
      if (b.hp <= 0) die(b, by);
    }
    const brave = b => { const A = aura[b.side] || {}; return A.drum || A.chap || relic.nerve && b.side === 0 || B.some(v => v.u === 'veteran' && living(v) && v.side === b.side && dist(v, b) < 11); };
    function run(b, why, along) {
      if (b.fleeing || b.d.unarmed || b.u === 'swords' || b.u === 'snail' || b.u === 'giant' || b.still || b.side > 1) return;
      b.fleeing = true;
      ev({ k: 'flee', b: b.k });
      if (b.u === 'coward') {
        const friend = B.filter(o => o !== b && o.side === b.side && living(o) && !o.fleeing && !o.d.unarmed && o.u !== 'swords' && o.u !== 'giant' && o.u !== 'snail' && !brave(o)).sort((p, q) => dist(p, b) - dist(q, b) || p.k - q.k)[0];
        let w = b.max * 0.6;
        if (friend) { friend.fleeing = true; ev({ k: 'flee', b: friend.k }); w += friend.hp; }
        note('coward', 1 - b.side, w, { side: b.side, with: friend ? friend.u : '' , why });
      }
    }
    function die(b, by) {
      b.alive = false; b.hp = 0; b.diedT = t;
      ev({ k: 'die', b: b.k });
      if (by) { by.kills++; if (by.u === 'recruit' && !by.blood) { by.blood = true; by.hp = Math.min(by.max + 30, by.hp + 30); by.max += 30; note('blood', by.side, 40, { side: by.side }); } if (by.u === 'wolves' && b.u === 'sheep') by.hp = Math.min(by.max, by.hp + 20); }
      if (b.side > 1) return;
      if (b.u === 'poet') { lost[b.side].poet = true; note('poet', b.side, 60, { side: b.side }); }
      if (b.u === 'cart') { lost[b.side].cart = true; note('cart', 1 - b.side, 40, { side: b.side }); }
      if (b.mate >= 0 && B[b.mate].alive) { B[b.mate].rage = true; note('twins', b.side, 30, { side: b.side }); }
      // the gravedigger props up the first one
      const g = B.find(o => o.u === 'gravedigger' && o.side === b.side && living(o) && !o.used && o !== b && dist(o, b) < 30);
      if (g && b.u !== 'sheep') { g.used = true; b.revive = t + 1.5; note('digger', b.side, b.max * 0.4, { side: b.side, u: b.u }); }
      if (b.u !== 'sheep') B.forEach(c => { if (c.u === 'coward' && c.side === b.side && living(c) && !c.fleeing && !brave(c)) run(c, 'fall'); });
    }
    function noise(x, y, r, what) {
      if (bear && !bear.awake && Math.abs(bear.y - y) < r) wakeBear(what);
      if (hive && !hive.t && !hive.done && Math.abs(hive.y - y) < Math.min(r, 16)) { hive.t = 10; ev({ k: 'hive' }); note('hive', -1, 30, { what }); }
    }
    function wakeBear(what) {
      if (!bear || bear.awake) return;
      bear.awake = true;
      const tamer = B.find(o => o.u === 'beartamer' && living(o));
      const side = tamer ? tamer.side : 2;
      const b = add('bear', side, bear.x, bear.y);
      b.cd = 1;
      bear.b = b;
      ev({ k: 'bear', b: b.k, side });
      note(tamer ? 'tamed' : 'bear', tamer ? side : -1, 120, { side, what });
    }
    function ignite(i, why) {
      const s = strips[i];
      if (!s || s.burn || s.burnt || sky === 'rain') return false;
      if (s.g !== 'forest' && !(hayStrip === i)) return false;
      s.burn = 8; ev({ k: 'fire', i });
      note('fire', -1, 40, { i, why });
      noise(0, mid(i), 14, 'fire');
      return true;
    }
    function shoot(a, tg) {
      const d = dist(a, tg), fly = a.u === 'catapult' ? 32 : a.u === 'fireworks' ? 40 : 65;
      const kind = a.u === 'xbow' ? 'pierce' : 'shot';
      shots.push({ a, tg, raw: power(a, tg), kind, t: d / fly, x: tg.x, y: tg.y });
      ev({ k: 'shot', a: a.k, b: tg.k, u: a.u, dur: d / fly });
      if (a.u === 'fireworks' && !a.bombed) { a.bombed = true; noise(a.x, a.y, 40, 'rocket'); }
    }
    function land(s) {
      const a = s.a;
      if (a.u === 'catapult' || a.u === 'fireworks') {
        const r = a.u === 'catapult' ? 4 : 3.5, X = living(s.tg) ? s.tg.x : s.x, Y = living(s.tg) ? s.tg.y : s.y;
        B.forEach(o => { if (!living(o) || o.d.high) return; const dd = Math.sqrt((o.x - X) * (o.x - X) + (o.y - Y) * (o.y - Y)); if (dd > r) return; hit(a, o, s.raw * (o === s.tg ? 1 : 0.6), 'shot'); if (a.u === 'fireworks' && (o.d.beast || o.d.horse) && living(o)) { o.flee = Math.max(o.flee, 2); o.scared++; } });
        ev({ k: 'boom', x: X, y: Y, r });
        if (a.u === 'fireworks') { const i = stripOf(Y); if (i >= 0 && (strips[i].g === 'forest' || i === hayStrip)) ignite(i, 'rocket'); }
        if (a.u === 'catapult' && wall && wall.hp > 0 && Math.abs(wall.y - Y) < 5) { wall.hp -= s.raw * 2; gate(a); }
        return;
      }
      if (living(s.tg)) hit(a, s.tg, s.raw, s.kind);
    }
    function gate(by) { if (wall.hp <= 0 && !wall.down) { wall.down = true; ev({ k: 'gate' }); note('gate', by.side, 80, { u: by.u, side: by.side }); } }
    function strike(b, tg) {
      const raw = power(b, tg);
      if (b.d.ranged || b.u === 'fireworks') { shoot(b, tg); return; }
      if (b.u === 'balloon') {
        B.forEach(o => { if (living(o) && foeOf(b, o) && Math.abs(o.x - tg.x) < 3 && Math.abs(o.y - tg.y) < 3 && !o.d.high) hit(b, o, raw * (o === tg ? 1 : 0.5), 'drop'); });
        ev({ k: 'boom', x: tg.x, y: tg.y, r: 3 }); return;
      }
      let k = raw;
      if (b.d.horse && b.moved >= 12) { const g = groundAt(b.x, b.y); if (g !== 'mud' && g !== 'river') { k *= b.u === 'lancer' ? 3 : 2.5; note('charge', b.side, k - raw, { u: b.u, side: b.side }); ev({ k: 'charge', b: b.k }); } }
      b.moved = 0;
      if (b.u === 'sapper' && !b.bombed) {
        b.bombed = true;
        B.forEach(o => { if (living(o) && o !== b && !o.d.high && dist(o, tg) < 6) hit(b, o, 28, 'bomb'); });
        ev({ k: 'boom', x: tg.x, y: tg.y, r: 6 }); noise(tg.x, tg.y, 30, 'bang');
        return;
      }
      if (b.u === 'bandit' && tg.gold > 0) { tg.gold--; tg.sulk++; b.timer++; note('robbed', b.side, 25, { side: b.side, u: tg.u }); ev({ k: 'coin', a: tg.k, b: b.k }); }
      hit(b, tg, k, 'melee');
      if (b.u === 'halberd') { const n = B.filter(o => living(o) && foeOf(b, o) && o !== tg && !o.d.high && dist(o, tg) < 5).sort((p, q) => dist(p, tg) - dist(q, tg) || p.k - q.k)[0]; if (n) hit(b, n, k * 0.7, 'melee'); }
      if (b.u === 'giant' || b.u === 'bear') {
        B.forEach(o => { if (o !== b && o !== tg && living(o) && !o.d.high && dist(o, tg) < 5) hit(b, o, k * 0.5, 'melee'); });
        if (b.u === 'giant') noise(b.x, b.y, 20, 'stomp');
      }
    }
    // the tax collector, the witch, the jester, the bees: things that come round again
    function habits(b) {
      b.timer += DT;
      const A = aura[b.side];
      if (b.u === 'taxman' && b.timer >= 4) {
        b.timer = 0;
        const rich = B.filter(o => o !== b && living(o) && o.gold > 0 && o.side < 2).sort((p, q) => q.gold - p.gold || p.k - q.k)[0];
        if (rich) { rich.gold--; rich.sulk++; b.hp = Math.min(b.max, b.hp + 10); ev({ k: 'coin', a: rich.k, b: b.k }); note(rich.side === b.side ? 'taxfriend' : 'tax', rich.side === b.side ? 1 - b.side : b.side, 30, { side: b.side, u: rich.u }); }
      }
      if (b.u === 'witch' && A.witch && b.timer >= 6) {
        b.timer = 0;
        const s = B.filter(o => living(o) && foeOf(b, o) && o.side < 2 && fights(o)).sort((p, q) => power(q) - power(p) || p.k - q.k)[0];
        if (s) { s.curse = 6; ev({ k: 'curse', b: s.k }); note('curse', b.side, power(s) * 1.5, { side: b.side, u: s.u }); }
      }
      if (b.u === 'jester' && b.timer >= 4) {
        b.timer = 0;
        const s = B.filter(o => living(o) && foeOf(b, o) && o.side < 2 && dist(o, b) < 26 && !o.still).sort((p, q) => dist(p, b) - dist(q, b) || p.k - q.k)[0];
        if (s) { s.stun = Math.max(s.stun, 2); ev({ k: 'laugh', b: s.k }); note('laugh', b.side, power(s) * 1.2, { side: b.side }); }
      }
      if (b.u === 'beekeeper' && b.timer >= 3 && sky !== 'rain') {
        b.timer = 0;
        const s = B.filter(o => living(o) && foeOf(b, o) && dist(o, b) < 26).sort((p, q) => dist(p, b) - dist(q, b) || p.k - q.k)[0];
        if (s) {
          let w = 0;
          B.forEach(o => { if (living(o) && foeOf(b, o) && dist(o, s) < 8) { hurt(o, 5, b, 'bees'); w += 5; if ((o.d.beast || o.d.horse) && living(o)) { o.flee = Math.max(o.flee, 2); w += 10; } } });
          ev({ k: 'bees', x: s.x, y: s.y }); note('bees', b.side, w, { side: b.side });
        }
      }
      if (b.u === 'cook') {
        let s = null;
        for (let i = 0; i < B.length; i++) { const o = B[i]; if (o.side === b.side && living(o) && o.hp < o.max && dist(o, b) < 22 && (!s || o.max - o.hp > s.max - s.hp)) s = o; }
        if (s) { const h = Math.min(s.max - s.hp, 5 * DT); s.hp += h; note('soup', b.side, h, { side: b.side }); }
      }
      if (b.u === 'cart') B.forEach(o => { if (o !== b && o.side === b.side && living(o) && o.hp < o.max && dist(o, b) < 16) { const h = Math.min(o.max - o.hp, 2 * DT); o.hp += h; note('cart+', b.side, h, { side: b.side }); } });
    }

    // ---- at the start
    auras();
    B.forEach(b => { if (b.u === 'bandit' && has(b.side, 'taxman')) { b.arrested = true; note('arrest', 1 - b.side, power(b) * 4, { side: b.side }); } });
    [0, 1].forEach(s => { if (aura[s].quarrel) note('quarrel', 1 - s, 70, { side: s }); if (aura[s].clash) note('clash', 1 - s, 40, { side: s }); if (aura[s].feud) note('feud', 1 - s, 40, { side: s }); if (aura[s].old && aura[s].young && aura[s].herald) note('agree', s, 50, { side: s }); });
    [0, 1].forEach(s => { if (aura[s].herald) B.forEach(c => { if (c.u === 'coward' && c.side !== s && living(c) && !brave(c)) { run(c, 'herald'); note('herald', s, 50, { side: s }); } }); });
    if (sky === 'wind') B.forEach(b => { if (b.u === 'stilts') { b.stun = 3; hurt(b, 15, null, 'wind'); note('topple', 1 - b.side, 40, { side: b.side }); } });
    if (B.some(b => b.u === 'drummer') && bear) bear.drumAt = 3;
    if (B.some(b => b.u === 'beartamer') && bear) bear.drumAt = Math.min(bear.drumAt || 9, 2);
    let rainedBy = -1;
    if (rec) frames.push(snap());

    // ---- the battle
    let win = -1, steps = Math.round(CAP / DT), n = 0;
    // a page plays it a few milliseconds at a time (opt.slice): step(ms) → the result once it is over, else null
    function advance(until) {
    while (n < steps && win < 0 && (!until || Date.now() < until)) {
      n++;
      t = n * DT;
      auras();
      if (rainedBy < 0 && t >= 8 && sky !== 'rain') { const r = B.find(b => b.u === 'rainmaker' && living(b)); if (r) { rainedBy = r.side; sky = 'rain'; ev({ k: 'sky', sky }); note('rain', r.side, 60, { side: r.side, was: field.sky }); } }
      if (bear && !bear.awake && bear.drumAt && t >= bear.drumAt) wakeBear(B.some(b => b.u === 'beartamer') ? 'tamer' : 'drum');
      if (bear && !bear.awake && B.some(b => living(b) && !b.d.high && Math.abs(b.y - bear.y) < 6 && Math.abs(b.x - bear.x) < 5)) wakeBear('near');
      if (hive && !hive.t && !hive.done && B.some(b => living(b) && !b.d.high && Math.abs(b.y - hive.y) < 4 && Math.abs(b.x - hive.x) < 4)) { hive.t = 10; ev({ k: 'hive' }); note('hive', -1, 30, { what: 'near' }); }
      if (hive && hive.t > 0) {
        hive.t -= DT; if (hive.t <= 0) hive.done = true;
        B.forEach(o => { if (living(o) && o.side < 2 && !aura[o.side].keeper && Math.abs(o.y - hive.y) < 11 && o.x > hive.x - 11 && o.x < hive.x + 11) { hurt(o, 3 * DT, null, 'tick'); if (o.d.beast || o.d.horse) o.flee = Math.max(o.flee, 0.5); } });
      }
      strips.forEach(s => {
        if (!s.burn) return;
        s.burn -= DT;
        B.forEach(o => { if (living(o) && stripOf(o.y) === s.i && !o.d.high && (s.g === 'forest' || laneOf(o.x) === hayLane)) { hurt(o, 5 * DT, null, 'fire'); if (o.d.beast || o.d.horse) o.flee = Math.max(o.flee, 1); } });
        if (s.burn <= 0) { s.burn = 0; s.burnt = true; ev({ k: 'ash', i: s.i }); }
      });
      if (shrine) B.forEach(o => { if (living(o) && Math.abs(o.x - shrine.x) < 5 && Math.abs(o.y - shrine.y) < 6 && o.hp < o.max) o.hp = Math.min(o.max, o.hp + 4 * DT); });
      if (sky === 'snow' && t > 6) B.forEach(o => { if (living(o) && o.side < 2 && !aura[o.side].cook && !o.d.unarmed) hurt(o, 0.7 * DT, null, 'tick'); });
      if (t >= 15 && t < 15 + DT / 2) B.forEach(b => {
        if (b.u !== 'turncoat' || !living(b)) return;
        const f = [0, 1].map(s => B.reduce((a, o) => a + (o.side === s && living(o) ? o.hp : 0), 0) / total[s]);
        const lead = f[0] > f[1] ? 0 : 1;
        if (lead !== b.side) { const was = b.side; b.side = lead; note('turn', lead, b.hp + 30, { side: was }); ev({ k: 'turn', b: b.k }); }
      });

      for (let i = 0; i < B.length; i++) {
        const b = B[i];
        if (b.revive && t >= b.revive && !b.alive) { b.alive = true; b.hp = b.max * 0.4; b.revive = 0; ev({ k: 'up', b: b.k }); }
        if (!living(b)) continue;
        b.cd -= DT;
        if (b.curse > 0) b.curse -= DT;
        if (b.side < 2) habits(b);
        if (b.stun > 0) { b.stun -= DT; continue; }
        if (b.arrested) continue;
        const d = b.d;
        // moths: lanterns first, sleep by day
        if (b.u === 'moths') {
          const ls = lanterns();
          if (ls.length) { const l = ls.sort((p, q) => dist(p, b) - dist(q, b) || p.k - q.k)[0]; if (!b.lamp) note('lamp', 1 - b.side, b.max + 40, { side: b.side, to: l.side }); b.lamp = true; const ang = (t * 3 + b.k) % 6.283; move(b, l.x + (ang < 3.14 ? 2 : -2), l.y + (ang % 3.14 < 1.57 ? 2 : -2), 0.5); continue; }
          b.lamp = false;
          if ((sky === 'clear' || sky === 'sun') && t >= (sky === 'sun' ? 6 : 8) && t > b.wake && !aura[b.side].drum) { if (!b.sleep) { b.sleep = true; ev({ k: 'sleep', b: b.k }); note('doze', 1 - b.side, Math.max(10, (CAP - t) * 6), { side: b.side }); } continue; }
          if ((sky === 'clear' || sky === 'sun') && t >= 8 && aura[b.side].drum && !b.awakeNoted) { b.awakeNoted = true; note('awake', b.side, 60, { side: b.side }); }
        }
        if (b.sleep) continue;
        // running away
        if (b.fleeing || b.flee > 0) {
          if (b.flee > 0) b.flee -= DT;
          const home = b.side === 1 ? 104 : b.side === 0 ? -4 : b.y;
          move(b, b.x, home, 0, 1.3);
          if (b.fleeing && (b.y <= -3 || b.y >= 103)) { b.out = true; ev({ k: 'out', b: b.k }); }
          continue;
        }
        // the balloon goes with the wind
        if (d.high && sky === 'wind') { b.y += (field.from === 0 ? 1 : -1) * 1.6 * DT; if (b.y < -2 || b.y > 102) { b.out = true; ev({ k: 'out', b: b.k }); note('blown', 1 - b.side, b.hp + 40, { side: b.side }); continue; } }
        if (d.unarmed) {
          if (b.still) continue;
          if (b.u === 'sheep') { const f = b.side ? -1 : 1; if (b.y * f < (b.side ? -60 : 40)) move(b, b.x, b.y + f * 3, 0, 0.6); continue; }
          // the cart follows its side's middle
          const fr = B.filter(o => o.side === b.side && living(o) && fights(o));
          if (fr.length) { const my = fr.reduce((a, o) => a + o.y, 0) / fr.length + (b.side ? 6 : -6), mx = fr.reduce((a, o) => a + o.x, 0) / fr.length; move(b, mx, my, 2); }
          continue;
        }
        const tg = target(b);
        if (!tg) { if (wall && wall.hp > 0 && !d.high) hitWall(b); continue; }
        const dd = dist(b, tg), r = stopAt(b), shooter = d.ranged || b.u === 'fireworks';
        // horse archers back off when someone comes too close, as far as their own camp
        if (b.u === 'horsearcher' && (b.side ? b.y < 92 : b.y > 8)) { const near = B.find(o => living(o) && foeOf(b, o) && !o.d.ranged && !o.d.high && dist(o, b) < 6); if (near) move(b, b.x, b.y + (b.side ? 3 : -3), 0, 0.8); }
        // too close for the catapult: its crew fights with sticks
        if (b.u === 'catapult' && dd < 12) { if (dd <= 4) { if (b.cd <= 0) { b.cd = 1.4; hit(b, tg, 7, 'melee'); } } else move(b, tg.x, tg.y, 3); continue; }
        const walled = wallBetween(b, tg.y);
        if (shooter) {
          if (dd <= r && view(b, tg)) { if (b.cd <= 0) { b.cd = d.cd; strike(b, tg); } continue; }
          if (dd <= r && b.side < 2) note('blocked', 1 - b.side, b.d.atk * DT / d.cd, { u: b.u, side: b.side });
          if (walled && Math.abs(b.y - wall.y) < r * 0.8) { hitWall(b, r); continue; }
          move(b, tg.x, tg.y, view(b, tg) ? Math.max(0.5, r * 0.9) : 1.5);
          continue;
        }
        if (walled && (dd <= r || Math.abs(b.y - wall.y) < 2.6)) { hitWall(b); continue; }
        if (dd <= r) { if (b.cd <= 0) { b.cd = d.cd; strike(b, tg); } continue; }
        move(b, tg.x, tg.y, Math.max(0.5, r * 0.9));
      }
      // shots in flight
      for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t -= DT; if (living(s.tg)) { s.x = s.tg.x; s.y = s.tg.y; } if (s.t <= 0) { shots.splice(i, 1); land(s); } }
      // friends don't stand in one spot
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const a = B[i], c = B[j];
        if (!living(a) || !living(c) || a.still || c.still || a.d.high !== c.d.high) continue;
        const dx = c.x - a.x, dy = c.y - a.y;
        if (Math.abs(dx) < 2.2 && Math.abs(dy) < 2.2) { const push = (2.2 - Math.abs(dx)) * 0.25 * (dx >= 0 ? 1 : -1); a.x = K.clamp(a.x - push, -2, 18); c.x = K.clamp(c.x + push, -2, 18); }
      }
      let u0 = false, u1 = false;
      for (let i = 0; i < B.length; i++) { const b = B[i]; if (!b.fleeing && fights(b)) { if (b.side === 0) u0 = true; else if (b.side === 1) u1 = true; } }
      if (!u0 || !u1) win = u0 ? 0 : 1;
      if (rec) frames.push(snap());
    }
    return n >= steps || win >= 0;
    }
    function hitWall(b, far) {
      if (!wall || wall.hp <= 0) return;
      if (Math.abs(b.y - wall.y) > (far || 2.6)) { move(b, b.x, wall.y + (b.y < wall.y ? -1.5 : 1.5), 0); return; }
      if (b.cd > 0) return;
      b.cd = b.d.cd;
      const k = b.u === 'snail' ? 6 : b.u === 'giant' ? 3 : b.u === 'sapper' ? 4 : b.u === 'bear' ? 2 : 1;
      if (b.u === 'sapper' && !b.bombed) { b.bombed = true; wall.hp -= 250; ev({ k: 'boom', x: b.x, y: wall.y, r: 6 }); noise(b.x, wall.y, 30, 'bang'); }
      else { wall.hp -= power(b) * k * (far ? 0.5 : 1); if (far) ev({ k: 'shotwall', a: b.k, y: wall.y }); }
      ev({ k: 'wallhit', b: b.k });
      note('stuckwall', -1, power(b) * DT, { side: b.side });
      gate(b);
    }
    function snap() { return B.map(b => [Math.round(b.x * 100) / 100, Math.round(b.y * 100) / 100, Math.max(0, Math.round(b.hp)), (b.alive ? 1 : 0) | (b.out ? 2 : 0) | (b.sleep ? 4 : 0) | (b.fleeing || b.flee > 0 ? 8 : 0) | (b.stun > 0 ? 16 : 0) | (b.lamp ? 32 : 0) | (b.curse > 0 ? 64 : 0) | (b.rage || b.blood ? 128 : 0) | (b.arrested ? 256 : 0), b.side, b.max]); }
    if (opt.slice) { let res = null; return { step: ms => res || (advance(Date.now() + ms) ? (res = finish()) : null) }; }
    advance(0);
    return finish();
    function finish() {
    const frac = [0, 1].map(s => B.reduce((a, o) => a + (o.side === s && living(o) && o.u !== 'sheep' ? o.hp : 0), 0) / total[s]);
    if (win < 0) win = frac[0] > frac[1] ? 0 : 1;
    const left = [0, 1].map(s => B.filter(o => o.side === s && living(o) && o.u !== 'sheep' && o.u !== 'bear').length);
    // stuck horses and heavy ones: how long they spent in deep ground
    const mvp = B.filter(b => b.side === win && b.side < 2).sort((p, q) => q.dmg - p.dmg || p.k - q.k)[0];
    return { win, t: Math.round(t * 10) / 10, left, frac, notes: Object.values(notes).sort((p, q) => q.w - p.w || (p.key < q.key ? -1 : 1)), mvp: mvp ? { u: mvp.u, side: mvp.side, dmg: Math.round(mvp.dmg) } : null,
      bodies: B.map(b => ({ k: b.k, u: b.u, side: b.side, home: b.home, si: b.si, max: b.max, hp: Math.max(0, b.hp), alive: b.alive, out: b.out })), n0: N0, frames, events, sky, rainedBy, field };
    }
  }

  // A measure for drafting minds: from side 0's view, -1 … 1
  function judge(you, foe, field, opt) {
    const r = battle([you, foe], field, opt);
    return r.win === 0 ? 0.4 + 0.6 * r.frac[0] : -0.4 - 0.6 * r.frac[1];
  }

  // =========================================================================
  // Drafting. A draft: the pool, who has what, what is uncovered. You send figures to the foe; in rival battles a second
  // quartermaster sends figures to you in turn. Each of your sends uncovers the next strip in the order (6 = the sky).
  // =========================================================================
  function newDraft(c) {
    const pool = c.pool.slice(), nf = c.foe || Math.floor(pool.length / 2), ny = pool.length - nf;
    const order = (c.order || [0, 1, 2, 3, 4, 5, 6]).slice(), shown = order.splice(0, c.shown == null ? 1 : c.shown);
    const s = { pool, nf, ny, rival: !!c.rival, first: c.first || 'you', foe: [], you: [], log: [], shown, order, field: c.field, seed: c.seed || 'x' };
    (c.give || []).forEach(i => { s.foe.push(i); });            // the requesting army insists on these
    (c.keep || []).forEach(i => { s.you.push(i); });
    return s;
  }
  const taken = s => s.foe.concat(s.you);
  const free = s => s.pool.map((u, i) => i).filter(i => !s.foe.includes(i) && !s.you.includes(i));
  const done = s => s.foe.length >= s.nf && (!s.rival || s.you.length >= s.ny);
  function turn(s) {
    if (done(s)) return null;
    if (!s.rival || s.you.length >= s.ny) return 'you';
    if (s.foe.length >= s.nf) return 'rival';
    const mine = s.log.filter(x => x[0] === 'you').length, theirs = s.log.filter(x => x[0] === 'rival').length;
    return s.first === 'rival' ? (theirs <= mine ? 'rival' : 'you') : (mine <= theirs ? 'you' : 'rival');
  }
  // → the item uncovered, or -1
  function give(s, i, who) {
    if (who === 'you') s.foe.push(i); else s.you.push(i);
    s.log.push([who, i]);
    if (who === 'you' && s.order.length) { const r = s.order.shift(); s.shown.push(r); return r; }
    return -1;
  }
  const copyDraft = s => Object.assign({}, s, { foe: s.foe.slice(), you: s.you.slice(), log: s.log.slice(), shown: s.shown.slice(), order: s.order.slice() });
  function squads(s) {
    const you = s.rival ? s.you : s.you.concat(free(s));
    return [you.map(i => s.pool[i]), s.foe.map(i => s.pool[i])];
  }
  // Finish a draft at random and fight it: how good is it for you, -1 … 1
  function rollout(s, field, r, opt) {
    const c = copyDraft(s);
    for (let w = turn(c); w; w = turn(c)) { const f = free(c); give(c, f[r.int(f.length)], w); }
    const q = squads(c);
    return judge(q[0], q[1], field, opt);
  }
  // A drafting mind: which figure to send now. who 'you' sends to the foe (best for you), 'rival' sends to you (worst for you).
  // o: { tries: rollouts each, full: knows the hidden strips, wild: share of random picks, opt: battle options }
  // → { step(ms) → true when done, pick, scores }; step(Infinity) does it all at once.
  function mind(s, who, o) {
    o = o || {};
    const cand = free(s), tries = o.tries || 2, r = K.rng(s.seed + ':' + s.log.length + ':' + who), field = o.full ? s.field : seenField(s.field, s.shown);
    const sum = cand.map(() => 0), opt = Object.assign({ fast: true }, o.opt || {});
    const M = { pick: -1, scores: sum, done: false };
    if (cand.length === 1 || (o.wild && r() < o.wild)) { M.pick = cand[cand.length === 1 ? 0 : r.int(cand.length)]; M.done = true; M.step = () => true; return M; }
    const jobs = [];
    for (let j = 0; j < tries; j++) cand.forEach((c, i) => jobs.push(i));
    let at = 0;
    const seeds = jobs.map(() => r());
    M.step = function (ms) {
      const t0 = Date.now();
      while (at < jobs.length && (ms === Infinity || Date.now() - t0 < ms)) {
        const i = jobs[at], c = copyDraft(s);
        give(c, cand[i], who);
        sum[i] += rollout(c, field, K.rng(seeds[at]), opt);
        at++;
      }
      if (at < jobs.length) return false;
      let best = 0;
      for (let i = 1; i < cand.length; i++) if (who === 'you' ? sum[i] > sum[best] : sum[i] < sum[best]) best = i;
      M.pick = cand[best]; M.done = true;
      return true;
    };
    return M;
  }
  const choose = (s, who, o) => { const m = mind(s, who, o); m.step(Infinity); return m.pick; };
  // How hard the rival is, and what else changes
  const LEVELS = {
    easy:   { tries: 1, wild: 0.45, foeHp: 0.9, more: 1 },
    normal: { tries: 2, wild: 0, foeHp: 1, more: 0 },
    hard:   { tries: 3, wild: 0, full: true, foeHp: 1.1, more: -1 }
  };

  // =========================================================================
  // What decided it: the notes of a battle, in words. names: [possessive of side 0, of side 1], e.g. ['Your', 'Their']
  // =========================================================================
  const low = u => (DEF[u] ? DEF[u].name : u).toLowerCase().replace(/^the /, '');
  const TEXT = {
    sank: (a, N) => `${N(a.side)} ${low(a.u)} sank in the ${a.g === 'sand' ? 'sand' : a.g}`,
    blocked: (a, N) => `${N(a.side)} ${low(a.u)} couldn’t see through the trees`,
    doze: (a, N) => `${N(a.side)} moths dozed off in the daylight`,
    awake: (a, N, n) => `The drummer kept ${n(a.side)} moths awake`,
    lamp: (a, N, n) => (a.to === a.side ? `${N(a.side)} moths circled their own lantern and forgot the war` : `${N(a.side)} moths flew off to ${n(a.to)} lantern`),
    quarrel: (a, N) => `${N(a.side)} two generals argued instead of leading`,
    agree: (a, N) => `${N(a.side)} herald made the two generals agree`,
    clash: (a, N) => `${N(a.side)} drum and fiddle played against each other`,
    feud: (a, N) => `${N(a.side)} chaplain and witch spent the day glaring at each other`,
    coward: (a, N) => `${N(a.side)} coward ran${a.with ? ' and took the ' + low(a.with) + ' with him' : ''}`,
    herald: (a, N) => `${N(a.side)} herald sent the other coward packing`,
    charge: (a, N) => `${N(a.side)} ${low(a.u)} charged through the line`,
    friendly: (a, N) => `${N(a.side)} ${low(a.u)} flattened its own side`,
    crack: (a, N) => `${N(a.side)} ${low(a.u)} broke the ice under everyone`,
    bear: (a) => (a.what === 'drum' ? 'The drum woke the bear, and it took no side' : 'The bear woke up and took no side'),
    tamed: (a, N) => `${N(a.side)} bear tamer brought a bear to the fight`,
    fire: (a) => 'The trees went up in flames',
    rain: (a, N) => `Rain came, as ${N(a.side).toLowerCase()} rainmaker promised`,
    tax: (a, N) => `${N(a.side)} tax collector taxed the other ${low(a.u)} into a sulk`,
    taxfriend: (a, N) => `${N(a.side)} tax collector taxed his own ${low(a.u)} into a sulk`,
    robbed: (a, N) => `${N(a.side)} bandit robbed the ${low(a.u)}`,
    arrest: (a, N) => `${N(a.side)} tax collector arrested his own bandit`,
    mirror: (a, N) => `${N(a.side)} mirror knight sent the arrows back`,
    shield: (a, N) => `${N(a.side)} shieldbearer took the arrows`,
    blood: (a, N) => `${N(a.side)} recruit found his nerve`,
    poet: (a, N) => `${N(a.side)} poet fell, and his side fought like poems`,
    cart: (a, N) => `${N(a.side)} supply cart was lost, and with it the mood`,
    twins: (a) => 'One twin fell; the other did not take it well',
    digger: (a, N) => `${N(a.side)} gravedigger propped the ${low(a.u)} back up`,
    laugh: (a, N) => `${N(a.side)} jester kept the other side laughing`,
    bees: (a, N) => `${N(a.side)} bees did more than anyone expected`,
    gate: (a, N) => `${N(a.side)} ${low(a.u)} opened the gate`,
    stuckwall: () => 'Everyone spent a long time at the gate',
    blown: (a, N) => `${N(a.side)} balloon blew away`,
    topple: (a, N, n) => `The wind knocked ${n(a.side)} stilt walkers flat`,
    slip: (a, N) => `${N(a.side)} stilt walkers slipped on the ice`,
    curse: (a, N) => `${N(a.side)} witch cursed the ${low(a.u)}`,
    turn: (a, N, n) => `The turncoat left ${n(a.side)} side at the worst moment`,
    soup: (a, N) => `${N(a.side)} cook kept the soup coming`,
    'cart+': (a, N) => `${N(a.side)} supply cart patched them up`,
    hive: () => 'The wild bees joined in'
  };
  function noteText(nt, names) {
    const N = s => (names[s] || 'The'), n = s => N(s).toLowerCase(), f = TEXT[nt.key];
    return f ? f(nt.a || {}, N, n) : '';
  }
  // → [the line that decided it, up to two more]
  function decided(r, names) {
    const out = [], mine = r.notes.filter(x => x.helps === r.win && TEXT[x.key]), wild = r.notes.filter(x => x.helps === -1 && TEXT[x.key]);
    mine.concat(wild).slice(0, 3).forEach(x => { const t = noteText(x, names); if (t && !out.includes(t)) out.push(t); });
    if (!out.length && r.mvp) out.push(`${names[r.mvp.side]} ${low(r.mvp.u)} did the most damage`);
    return out;
  }

  // =========================================================================
  // Made by chance, the same for everybody: fields, pools, the daily, run mode
  // =========================================================================
  const THEMES = [
    { g: { meadow: 4, road: 2, river: 3, hill: 2, forest: 1 }, sky: { clear: 4, sun: 2, rain: 1, wind: 1 }, f: { bridge: 3, shrine: 1, hay: 1 } },
    { g: { mud: 4, river: 2, meadow: 2, forest: 1, road: 1 }, sky: { fog: 3, rain: 2, night: 2, clear: 1 }, f: { bridge: 2, hay: 1, shrine: 1 } },
    { g: { forest: 4, meadow: 2, hill: 1, river: 1, mud: 1 }, sky: { night: 3, clear: 2, rain: 1, fog: 1, wind: 1 }, f: { bear: 3, hives: 2, hay: 1 } },
    { g: { sand: 4, road: 2, meadow: 1, hill: 1, river: 1 }, sky: { heat: 3, sun: 3, wind: 2 }, f: { shrine: 2, gate: 1, hay: 1 } },
    { g: { hill: 4, ice: 3, road: 1, forest: 1, meadow: 1 }, sky: { snow: 3, wind: 2, clear: 1, fog: 1 }, f: { gate: 3, shrine: 1, bear: 1 } },
    { g: { meadow: 2, road: 2, river: 2, hill: 2, mud: 2, forest: 2, sand: 1, ice: 1 }, sky: { clear: 1, sun: 1, rain: 1, fog: 1, wind: 1, night: 1, snow: 1, heat: 1 }, f: { gate: 1, bear: 1, bridge: 1, hives: 1, hay: 1, shrine: 1 } }
  ];
  const wpick = (r, w) => { const ks = Object.keys(w), tot = ks.reduce((a, k) => a + w[k], 0); let x = r() * tot; for (const k of ks) { x -= w[k]; if (x < 0) return k; } return ks[0]; };
  function randField(r, theme) {
    const T = THEMES[K.clamp(theme | 0, 0, 5)], strips = [];
    let feats = 0;
    for (let i = 0; i < NS; i++) {
      let g = wpick(r, T.g);
      for (let k = 0; k < 6 && strips.filter(x => x.g === g).length >= 2; k++) g = wpick(r, T.g);
      let f = null;
      if (feats < 2 && r() < 0.28) {
        const k = wpick(r, T.f);
        if (k === 'bridge' && g !== 'river') f = null;
        else if (k === 'gate' && strips.some(s => s.f && s.f.k === 'gate')) f = null;
        else f = { k, lane: r.int(3) };
        if (f) feats++;
      }
      strips.push({ g, f });
    }
    return makeField(strips, wpick(r, T.sky), r.int(2));
  }
  const LIKES = [
    { lancer: 2, knight: 2, spear: 2, archer: 2, swimmer: 2, cart: 1.5, stilts: 1.5 },
    { moths: 2.5, lantern: 2.5, stilts: 2, swimmer: 2, snail: 2, rainmaker: 1.5, knight: 1.5 },
    { bandit: 2, beartamer: 2.5, beekeeper: 2, fireworks: 2.5, moths: 2, lantern: 1.5, wolves: 2, huntsman: 2, archer: 1.5 },
    { snail: 2, mirror: 2.5, cook: 2, knight: 1.5, catapult: 1.5, taxman: 2, slinger: 1.5, rainmaker: 1.5 },
    { goatrider: 2.5, sapper: 2.5, catapult: 2, giant: 2, cook: 2, stilts: 1.5, snail: 1.5, xbow: 1.5 },
    {}
  ];
  function randPool(r, n, theme) {
    const L = LIKES[K.clamp(theme | 0, 0, 5)], w = {};
    UNITS.forEach(u => { w[u] = L[u] || 1; });
    const out = [];
    while (out.length < n) {
      const u = wpick(r, w);
      out.push(u);
      w[u] = out.filter(x => x === u).length >= 2 ? 0 : w[u] * 0.25;           // two at most, a second one now and then
    }
    return out;
  }
  // the day's pool and field: the same for everyone
  function daily(day) {
    const r = K.rng('enemydraft:day:' + day), theme = r.int(6);
    return { pool: randPool(r, 12, theme), field: randField(r, theme), foe: 6, shown: 1, seed: 'day:' + day, theme, rival: K.dayNo ? K.dayNo(day) % 3 === 0 : false };
  }

  // ---- run mode: twelve battles, three of them bosses; survivors stay with you, wounded; relics bend the rules
  const RUN_LEN = 12;
  const RELICS = {
    spyglass: ['Spyglass', 'Your shooters reach farther'],
    lead: ['Lead Paint', 'Your front row is harder to hurt'],
    banner: ['Silk Banner', 'Yours hit harder for the first 12 seconds'],
    nerve: ['Nerve Tonic', 'None of yours ever run'],
    drill: ['Drill Sergeant', 'Yours strike first'],
    map: ['Surveyor’s Map', 'One more strip uncovered at the start'],
    kettle: ['Soup Kettle', 'The wounded heal more between battles'],
    glue: ['Tin Glue', 'The first figure you lose each battle is mended'],
    coin: ['Lucky Coin', 'One more figure in every pool'],
    dice: ['Weighted Die', 'Shake up the pool once per battle']
  };
  const BOSSES = {
    3: { name: 'The Toll Bridge', add: ['giant'], theme: 0, hp: 1.1 },
    7: { name: 'The Iron Pair', add: ['knight', 'knight'], theme: 3, hp: 1.15 },
    11: { name: 'The Last Sand Table', add: ['snail', 'oldgen', 'catapult'], theme: 5, hp: 1.2 }
  };
  const rungOf = (run) => K.clamp(run.rung | 0, 1, 20);
  function runCfg(run) {
    const step = run.step | 0, rung = rungOf(run), r = K.rng(run.seed + ':' + step + ':' + (run.shake | 0)), boss = BOSSES[step];
    const theme = boss ? boss.theme : Math.min(5, Math.floor(step / 2));
    const n = (step === 0 ? 12 : 9) + (run.relics.includes('coin') ? 1 : 0) - (rung >= 18 && step ? 1 : 0);
    const nf = 6 + (rung >= 10 ? 1 : 0) - (step === 0 ? 0 : 0);
    const hp = (1 + 0.035 * step) * (1 + 0.025 * (rung - 1)) * (boss ? boss.hp + (rung >= 12 ? 0.1 : 0) : 1);
    const atk = 1 + 0.02 * (rung - 1) + 0.02 * step;
    const shown = Math.max(0, (rung >= 3 ? 0 : 1) + (run.relics.includes('map') ? 1 : 0));
    const order = rung >= 15 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
    return { pool: randPool(r, n, theme), field: randField(r, theme), foe: Math.min(nf, n - (step ? 1 : 6)), shown, order, seed: run.seed + ':' + step, rival: rung >= 5 && step % 3 === 2, theme,
      boost: [{}, { hp, atk }], extra: boss ? boss.add.slice() : [], boss: boss ? boss.name : '' };
  }
  function newRun(rung, seed) { return { rung: K.clamp(rung | 0, 1, 20), seed: String(seed), step: 0, company: [], relics: [], offer: null, over: '', shake: 0, log: [] }; }
  // After a battle: who is still with you, and how hurt. squad: what fought on your side (company first, then the new ones)
  function runAfter(run, cfg, squad, res, won) {
    const comp = [], cap = 8, rung = rungOf(run);
    squad.forEach((u, i) => {
      const bs = res.bodies.filter(b => b.home === 0 && b.si === i);
      const up = bs.filter(b => b.alive || b.out);
      if (!up.length) return;
      comp.push({ u, hp: K.clamp(up.reduce((a, b) => a + b.hp / b.max, 0) / bs.length, 0.05, 1) });
    });
    if (run.relics.includes('glue')) { const lost = squad.findIndex((u, i) => !res.bodies.some(b => b.home === 0 && b.si === i && (b.alive || b.out))); if (lost >= 0) comp.push({ u: squad[lost], hp: 0.3 }); }
    const heal = (rung >= 6 ? 0.1 : 0.2) + (run.relics.includes('kettle') ? 0.2 : 0);
    comp.forEach(c => { c.hp = Math.min(1, c.hp + heal); });
    const o = Object.assign({}, run, { company: comp.slice(0, cap), step: run.step + (won ? 1 : 0), shake: 0, log: run.log.concat([[cfg.boss || 'Battle ' + (run.step + 1), won ? 1 : 0, comp.length]]) });
    if (!won) o.over = 'lost';
    else if (o.step >= RUN_LEN) o.over = 'won';
    else if (!comp.length) o.over = 'lost';
    else { const rr = K.rng(run.seed + ':relic:' + run.step), left = Object.keys(RELICS).filter(k => !run.relics.includes(k)); o.offer = rr.shuffle(left).slice(0, 3); }
    return o;
  }

  // =========================================================================
  // What is kept on all devices: { camp: { path, done, read, end }, run: { best, wins }, daily, seen, stats }
  // =========================================================================
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const flags = (o, ok) => { const r = {}; if (isObj(o)) Object.keys(o).forEach(k => { if (ok(k) && o[k]) r[k] = 1; }); return r; };
  const word = k => /^[a-z0-9_-]{1,40}$/i.test(k);
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const c = isObj(raw.camp) ? raw.camp : {}, done = {};
    if (isObj(c.done)) Object.keys(c.done).forEach(k => { if (word(k)) { const v = c.done[k] | 0; if (v > 0) done[k] = K.clamp(v, 1, 3); } });
    const daily0 = {};
    if (isObj(raw.daily)) Object.keys(raw.daily).forEach(d => { const v = raw.daily[d]; if (/^\d{4}-\d\d-\d\d$/.test(d) && typeof v === 'number' && v >= 0 && v < 1e6) daily0[d] = Math.round(v); });
    const run = isObj(raw.run) ? raw.run : {}, st = isObj(raw.stats) ? raw.stats : {};
    return {
      camp: { path: Array.isArray(c.path) ? c.path.filter(x => typeof x === 'string' && word(x)).slice(0, 200) : [], done, read: flags(c.read, word), end: flags(c.end, word) },
      run: { best: K.clamp(run.best | 0, 1, 21), wins: Math.max(0, run.wins | 0) },
      daily: daily0, seen: flags(raw.seen, k => !!DEF[k]),
      stats: { fights: Math.max(0, st.fights | 0), wins: Math.max(0, st.wins | 0) }
    };
  }
  function merge(a, b) {
    const or = (x, y) => Object.assign({}, x, y), maxs = (x, y) => { const o = Object.assign({}, x); Object.keys(y).forEach(k => { o[k] = Math.max(o[k] || 0, y[k]); }); return o; };
    // the longer road wins; at equal length the one that sorts first, so (a, b) and (b, a) agree
    const pa = a.camp.path, pb = b.camp.path, path = pa.length !== pb.length ? (pa.length > pb.length ? pa : pb) : (pa.join() <= pb.join() ? pa : pb);
    return {
      camp: { path: path.slice(), done: maxs(a.camp.done, b.camp.done), read: or(a.camp.read, b.camp.read), end: or(a.camp.end, b.camp.end) },
      run: { best: Math.max(a.run.best, b.run.best), wins: Math.max(a.run.wins, b.run.wins) },
      daily: maxs(a.daily, b.daily), seen: or(a.seen, b.seen),
      stats: { fights: Math.max(a.stats.fights, b.stats.fights), wins: Math.max(a.stats.wins, b.stats.wins) }
    };
  }
  // stars: how many of yours still stand
  const starsOf = (r, n) => (r.win !== 0 ? 0 : r.left[0] >= Math.ceil(n * 0.6) ? 3 : r.left[0] >= Math.ceil(n * 0.3) ? 2 : 1);
  // the daily score: standing × 100 + share of hp, 0 when lost
  const dailyScore = r => (r.win === 0 ? r.left[0] * 100 + Math.round(r.frac[0] * 99) : 0);


  // =========================================================================
  // Campaign battles from the story's nodes: the same set-up for the page and the test
  // =========================================================================
  function parseStrip(t) {
    const m = /^([a-z]+)(?:\+([a-z]+)(\d)?)?$/.exec(String(t || ''));
    if (!m || !GROUND_NAME[m[1]]) return { g: 'meadow', f: null };
    return { g: m[1], f: m[2] && FEAT_NAME[m[2]] ? { k: m[2], lane: m[3] == null ? 1 : Math.min(2, +m[3]) } : null };
  }
  function nodeCfg(id, n) {
    const pool = String(n.pool || '').split(' ').filter(u => DEF[u]);
    const strips = (n.strips || []).slice(0, NS).map(parseStrip);
    while (strips.length < NS) strips.push({ g: 'meadow', f: null });
    return { pool, foe: Math.min(n.foe || 6, Math.max(1, pool.length - 1)), rival: !!n.rival, first: n.first, shown: n.shown == null ? 1 : n.shown, order: n.order,
      field: makeField(strips, SKY_NAME[n.sky] ? n.sky : 'clear', n.from || 0), seed: 'camp:' + id, boost: [{}, Object.assign({}, n.boost || {}, { hp: (n.boost && n.boost.hp || 1) * (1 + 0.025 * (n.land | 0)) })], goal: n.goal || null, give: n.give, keep: n.keep };
  }
  const level = name => LEVELS[name] || LEVELS.normal;
  function boostFor(cfg, lv) {
    const b = cfg.boost ? cfg.boost.map(x => Object.assign({}, x)) : [{}, {}];
    b[1] = Object.assign({}, b[1] || {});
    b[1].hp = (b[1].hp || 1) * lv.foeHp;
    return b;
  }
  function draftFor(cfg, lv, extraShown) {
    return newDraft({ pool: cfg.pool, foe: cfg.foe, rival: cfg.rival, first: cfg.first, shown: Math.max(0, cfg.shown + (extraShown ? lv.more : 0)), order: cfg.order, field: cfg.field, seed: cfg.seed, give: cfg.give, keep: cfg.keep });
  }
  const rivalPick = (s, cfg, lv) => choose(s, 'rival', { tries: lv.tries, wild: lv.wild, full: lv.full, opt: { boost: cfg.boost } });
  // play your picks through, the rival answering as it would at this level → { s, res } or null when a pick isn't possible
  function playPicks(cfg, picks, lvName, rec) {
    const lv = level(lvName), s = draftFor(cfg, lv, true);
    let k = 0;
    for (let w = turn(s); w; w = turn(s)) {
      if (w === 'you') { const i = picks[k++]; if (i == null || !free(s).includes(i)) return null; give(s, i, 'you'); }
      else give(s, rivalPick(s, cfg, lv), 'rival');
    }
    const res = battle(squads(s), cfg.field, { boost: boostFor(cfg, lv), rec: !!rec });
    return { s, res };
  }
  function goalMet(goal, r) {
    if (!goal) return true;
    if (goal.k === 'spare') return r.left[0] >= goal.n;
    if (goal.k === 'mercy') return r.bodies.filter(b => b.home === 1 && (b.alive || b.out) && b.u !== 'sheep' && b.u !== 'bear').length >= goal.n;
    if (goal.k === 'quick') return r.t <= goal.n;
    return true;
  }
  const goalText = goal => (!goal ? '' : goal.k === 'spare' ? 'Win with ' + goal.n + ' or more standing' : goal.k === 'mercy' ? 'Win, and let ' + goal.n + ' of theirs walk home' : goal.k === 'quick' ? 'Win within ' + goal.n + ' seconds' : '');

  const Game = { ROSTER, DEF, UNITS, GROUNDS, SKIES, FEATS, GROUND_NAME, SKY_NAME, FEAT_NAME, makeField, seenField, cloneField, formation, battle, judge, stripOf, NS, newDraft, free, done, turn, give, squads, rollout, mind, choose, LEVELS, copyDraft,
    TEXT, noteText, decided, THEMES, randField, randPool, daily, RUN_LEN, RELICS, BOSSES, runCfg, newRun, runAfter, clean, merge, starsOf, dailyScore, parseStrip, nodeCfg, level, boostFor, draftFor, rivalPick, playPicks, goalMet, goalText };
  if (NODE) {
    module.exports = Game;
    return;
  }
  // =========================================================================
  // The painted tin figures. A figure is drawn 10 units tall above its base; s is that height in pixels.
  // In the pool they are bare tin; sent or kept, they take the paint of their army.
  // =========================================================================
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
  const ID = 'enemydraft', STORY_URL = './txt/widgets/enemydraft/enemydraft-story.js';
  const ARMY = {
    duchy: { name: 'the Duchy', Name: 'The Duchy', pos: 'the Duchy’s', paint: 'blue', who: 'Marshal Ruy' },
    towns: { name: 'the Towns', Name: 'The Towns', pos: 'the Towns’', paint: 'red', who: 'Alderman Stoat' },
    you:   { name: 'you', Name: 'You', pos: 'your', paint: 'blue' },
    foe:   { name: 'them', Name: 'Them', pos: 'their', paint: 'red' },
    p1:    { name: 'Player 1', Name: 'Player 1', pos: 'Player 1’s', paint: 'blue' },
    p2:    { name: 'Player 2', Name: 'Player 2', pos: 'Player 2’s', paint: 'red' }
  };
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const WANT_NAME = { front: 'Front', flank: 'Flank', mid: 'Middle', back: 'Back' };
  const kind = d => [WANT_NAME[d.want], d.horse ? 'Horse' : d.high ? 'Flies' : d.swarm ? 'Swarm' : d.beast ? 'Beast' : d.id === 'catapult' || d.id === 'cart' ? 'Wheels' : 'Foot', d.heavy ? 'Heavy' : d.light ? 'Light' : '', d.ranged ? 'Shoots' : ''].filter(Boolean).join(' · ');

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: '🛡️ Enemy Draft', game: true, sound: true, size: [980, 720],
      html: `
        <div class="ck-stats ed-stats">
          <div class="ck-stat ed-where"><span class="ck-k ck-cut" data-k="where"></span><b class="ck-v ck-cut" data-v="title"></b></div>
          <div class="ck-stat"><span class="ck-k" data-k="count">Sent</span><b class="ck-v" data-v="count"></b></div>
        </div>
        <div class="ck-stage ed-stage"><canvas class="ck-hold" role="img"></canvas></div>
        <div class="ed-card"></div>
        <div class="ed-side"></div>
        <div class="ck-bar ed-bar"></div>`,
      head: [{ id: 'map', icon: 'route', title: 'Map', run: () => mapSheet() }, { id: 'set', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Campaign', icon: 'flag', run: () => goCamp() },
        { label: 'Run: twelve battles', icon: 'trophy', run: () => runSheet() },
        { label: D.state.daily[today] != null ? 'Daily pool: done' : 'Daily pool', icon: 'calendar', run: () => startDaily() },
        { label: 'Two players', icon: 'users', run: () => startDuel() },
        '-',
        { label: 'Journal', icon: 'book', run: () => journal() },
        { label: 'Figures', icon: 'grid', run: () => album() }],
      help: `<p>A requisition asks for figures. <b>Send</b> them one at a time from the pool; <b>what you don’t send fights for you</b>.</p>
        <p>Each send uncovers a strip of the field. Send what will be bad <b>there</b>: horses before a swamp, archers before a forest.</p>
        <p>Look for pairs that spoil each other: two generals, a drum and a fiddle, a tax collector and anyone rich.</p>
        <p>In some battles a rival quartermaster sends figures to you, the worst she can find.</p>
        <p>Then the battle runs by itself. Afterward you can replay it, or try <b>What if</b> with one pick swapped.</p>`,
      layout, save, keys, back: () => { if (sel >= 0) { select(-1); return true; } return false; },
      pause: () => { paused = true; }, resume: () => { paused = false; if (B && B.on) L.start(); }
    });
    if (!F) return;

    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => { hud(); });
    const P = K.prefs(ID, { game: null, run: null, speed: 1, diff: 'normal', labels: 0, safe: 0, music: 1, duel: '', last: 'camp' });
    const C = F.canvas(F.q('canvas')), L = F.loop(step, false), card = F.q('.ed-card'), side = F.q('.ed-side'), bar = F.q('.ed-bar');
    let S = null;                // the story, once loaded
    let G = null;                // the game at hand: { mode, key, cfg, draft, phase, res, swap }
    let sel = -1, hintAt = -1, paused = false, thinking = null, V = null, B = null, cursor = -1;
    let fx = [], flights = [], rising = {}, stripTap = -1, lastNote = '', mini = null;

    // ---------------------------------------------------------------------
    // games: campaign, run, daily, two players
    // ---------------------------------------------------------------------
    const node = id => S && S.nodes[id];
    function campCfg(id) {
      const n = node(id), c = Game.nodeCfg(id, n);
      return Object.assign(c, { mode: 'camp', key: id, title: n.name, where: S.lands[n.land].name + ' · ' + (n.no || ''), sides: n.favor === 'towns' ? ['towns', 'duchy'] : ['duchy', 'towns'], rivalName: n.rivalName || 'Mrs. Pruitt' });
    }
    function dailyCfg(day) { const c = Game.daily(day); return Object.assign(c, { mode: 'daily', key: day, title: 'Daily pool', where: new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), sides: ['you', 'foe'], rivalName: 'The rival' }); }
    function runCfg(run) {
      const c = Game.runCfg(run);
      return Object.assign(c, { mode: 'run', key: run.seed + ':' + run.step, title: c.boss || 'Battle ' + (run.step + 1), where: 'Run · rung ' + run.rung + ' · ' + (run.step + 1) + ' of ' + Game.RUN_LEN, sides: ['you', 'foe'], rivalName: 'The rival',
        company: run.company.map(x => x.u), wounds: run.company.map(x => x.hp) });
    }
    function duelCfg(seed) {
      const r = K.rng('duel:' + seed), theme = r.int(6);
      return { mode: 'duel', key: seed, title: 'Two players', where: 'Pass the device', pool: Game.randPool(r, 12, theme), field: Game.randField(r, theme), foe: 6, rival: true, shown: 1, seed: 'duel:' + seed, sides: ['p1', 'p2'] };
    }
    function cfgOf(mode, key) {
      if (mode === 'camp') return node(key) ? campCfg(key) : null;
      if (mode === 'daily') return dailyCfg(key);
      if (mode === 'run') return P.run && !P.run.over ? runCfg(P.run) : null;
      if (mode === 'duel') return duelCfg(key);
      return null;
    }
    // level: how much the rival thinks, and the foe's boost
    function diff() { return Game.LEVELS[P.diff] || Game.LEVELS.normal; }
    function setUp(mode, key, log, phase) {
      const cfg = cfgOf(mode, key);
      if (!cfg) return false;
      const lv = diff();
      if (mode !== 'duel' && mode !== 'daily') cfg.shown = Math.max(0, cfg.shown + lv.more);
      const draft = Game.newDraft({ pool: cfg.pool, foe: cfg.foe, rival: cfg.rival, first: cfg.first, shown: cfg.shown, order: cfg.order, field: cfg.field, seed: cfg.seed, give: cfg.give, keep: cfg.keep });
      G = { mode, key, cfg, draft, phase: 'draft', res: null, swap: null, names: cfg.sides.map(s => ARMY[s]) };
      (log || []).forEach(x => { if (x && Game.free(draft).includes(x[1])) Game.give(draft, x[1], x[0]); });
      sel = -1; hintAt = -1; thinking = null; B = null; fx = []; flights = []; rising = {}; stripTap = -1; lastNote = '';
      F.unsheet();
      if (Game.done(draft)) G.phase = phase === 'battle' || phase === 'done' ? 'ready' : 'ready';
      layout(); hud(); save();
      next();
      return true;
    }
    function save() {
      if (!G) return;
      if (G.phase === 'done' && G.mode === 'camp' && D.state.camp.done[G.key]) { P.set('game', null); return; }   // won: come back to the road ahead
      P.set('game', { mode: G.mode, key: G.key, log: G.draft.log, phase: G.phase === 'draft' ? 'draft' : 'ready' });
    }
    const keyOf = () => P.last;
    function goCamp() { if (!S) return; const at = campAt(); if (G && G.mode === 'camp' && G.key === at) { mapSheet(); return; } P.set('last', 'camp'); setUp('camp', at); preLetters(at); }
    function startDaily() { P.set('last', 'daily'); setUp('daily', today); }
    function startDuel() { const seed = String(Date.now() % 1e9); P.set('duel', seed); setUp('duel', seed); F.coach('Player 1 sends first; then pass the device', 'duel'); }

    // ---- the campaign road
    function campAt() {
      const path = D.state.camp.path, last = path[path.length - 1];
      if (!last) return S.start;
      if (!D.state.camp.done[last]) return last;
      const nx = nextOf(last).filter(x => !D.state.camp.done[x]);
      return nx.length === 1 ? nx[0] : last;
    }
    // where one may go from a won node: the next row of its land, or the next land's first row
    function nextOf(id) {
      const n = node(id); if (!n) return [];
      const land = S.lands[n.land], r = land.rows.findIndex(row => row.includes(id));
      if (r < land.rows.length - 1) return land.rows[r + 1].filter(x => open2(x));
      const nl = S.lands[n.land + 1];
      return nl ? nl.rows[0].filter(x => open2(x)) : [];
    }
    // some finales open only to a road that earned them
    function open2(id) { const n = node(id); return !n.need || needMet(n.need); }
    function lean() { return D.state.camp.path.reduce((a, id) => a + (D.state.camp.done[id] && node(id) ? (node(id).favor === 'duchy' ? 1 : node(id).favor === 'towns' ? -1 : 0) : 0), 0); }
    const tagCount = t => D.state.camp.path.filter(id => D.state.camp.done[id] && node(id) && node(id).tag === t).length;
    function needMet(need) {
      if (need === 'balance') return Math.abs(lean()) <= 2;
      if (need === 'letters') return tagCount('letters') >= 3;
      if (need === 'pruitt') return tagCount('pruitt') >= 3;
      return true;
    }
    function choose(id) {
      const path = D.state.camp.path.slice();
      if (!path.includes(id)) path.push(id);
      D.state.camp.path = path; D.save();
      P.set('last', 'camp');
      setUp('camp', id); preLetters(id);
    }

    // ---------------------------------------------------------------------
    // the draft: what the player does
    // ---------------------------------------------------------------------
    function whoNow() { return G && G.phase === 'draft' ? Game.turn(G.draft) : null; }
    function select(i) {
      if (!G || G.phase !== 'draft') return;
      if (i >= 0 && !Game.free(G.draft).includes(i)) return;
      sel = i; stripTap = -1;
      if (i >= 0) { F.play('pick'); D.state.seen[G.draft.pool[i]] = 1; D.saveSoon(); }
      hud(); draw();
    }
    function send(i) {
      const w = whoNow();
      if (i < 0 || !G || G.phase !== 'draft' || thinking) return;
      if (w === 'rival' && G.mode !== 'duel') return;
      if (!Game.free(G.draft).includes(i)) return;
      const from = trayPos(i);
      const rev = Game.give(G.draft, i, w);
      sel = -1; hintAt = -1; F.coach.done();
      F.play('card'); F.buzz(8);
      fly(i, from, w === 'you' ? 1 : 0);
      if (rev >= 0) F.later(() => reveal(rev), K.still() ? 0 : 260);
      save(); hud(); next();
    }
    function fly(i, from, side) {
      const to = campSpot(side, i);
      const f = { i, from, to, t: 0, dur: K.still() ? 0 : 0.3, side };
      flights.push(f); L.start();
    }
    function reveal(item) {
      rising[item] = { t: 0 };
      F.play(item === 6 ? 'flip' : 'slide', { up: item === 6 ? 2 : 0 });
      const f = G.cfg.field, txt = item === 6 ? Game.SKY_NAME[f.sky] : Game.GROUND_NAME[f.strips[item].g] + (f.strips[item].f ? ' · ' + Game.FEAT_NAME[f.strips[item].f.k] : '');
      F.say('Uncovered: ' + txt);
      if (K.still()) rising[item].t = 1;
      L.start(); hud();
    }
    // after every move: the rival's turn, or the end of the draft
    function next() {
      if (!G || G.phase !== 'draft') return;
      const w = whoNow();
      if (!w) { G.phase = 'ready'; teach(); F.later(() => { flights = flights.concat(Game.free(G.draft).length && !G.cfg.rival ? Game.free(G.draft).map(i => ({ i, from: trayPos(i), to: campSpot(0, i), t: 0, dur: K.still() ? 0 : 0.3, side: 0 })) : []); L.start(); hud(); save(); F.play('go'); }, 380); hud(); return; }
      if (w === 'rival' && G.mode !== 'duel') think();
      teach();
    }
    // the first battle teaches, one line at a time
    function teach() {
      if (!G || G.mode !== 'camp') return;
      const k = G.draft.foe.length;
      if (G.key === S.start) {
        if (G.phase === 'ready') F.coach('Squads are set. The battle runs by itself', 'battle');
        else if (k === 0) F.coach('Tap a figure, then Send. What you don’t send fights for you', 'first');
        else if (k === 1) F.coach('Each send uncovers a strip. Tap a strip to read it', 'strip');
        else if (k === 3) F.coach('Send them what does badly there: horses to the mud', 'bad');
      } else if (G.cfg.rival && G.draft.you.length === 0 && k <= 1) F.coach(G.cfg.rivalName + ' sends you figures in turn, the worst on the shelf', 'rival');
    }
    function think() {
      const lv = diff(), m = Game.mind(G.draft, 'rival', { tries: lv.tries, wild: lv.wild, full: lv.full, opt: { boost: G.cfg.boost } });
      const t0 = Date.now(), g0 = G;
      thinking = { m, t: 0 }; hud(); L.start();
      const go = () => {
        if (G !== g0 || !F.open) return;
        const doneNow = m.step(8);
        if (!doneNow || Date.now() - t0 < 650) { F.later(go, 16); return; }
        thinking = null;
        const i = m.pick, from = trayPos(i);
        Game.give(G.draft, i, 'rival');
        F.play('card', { up: -3 });
        fly(i, from, 0); save(); hud(); next();
      };
      F.later(go, 30);
    }
    function hint() {
      if (!G || G.phase !== 'draft' || whoNow() !== 'you' || thinking) return;
      const m = Game.mind(G.draft, 'you', { tries: 2, opt: { boost: G.cfg.boost } }), g0 = G;
      card.innerHTML = '<p class="ed-line">The clerk checks the ledger…</p>';
      const go = () => { if (G !== g0 || !F.open) return; if (!m.step(8)) { F.later(go, 16); return; } hintAt = m.pick; sel = m.pick; F.play('tap'); hud(); draw(); };
      F.later(go, 20);
    }

    // ---------------------------------------------------------------------
    // the battle
    // ---------------------------------------------------------------------
    function sides() {
      const q = Game.squads(G.draft);
      if (G.mode === 'run') q[0] = G.cfg.company.concat(q[0]);
      if (G.cfg.extra) q[1] = q[1].concat(G.cfg.extra);
      return q;
    }
    function battleOpt() {
      const lv = diff(), b = G.mode === 'camp' || G.mode === 'run' ? Game.boostFor(G.cfg, lv) : G.cfg.boost || null;
      const o = { boost: b, rec: true };
      if (G.mode === 'run') { o.relics = P.run.relics; o.wounds = [G.cfg.wounds.concat(q0len().map(() => 1)), []]; }
      return o;
    }
    const q0len = () => (G.mode === 'run' ? Array(Game.squads(G.draft)[0].length).fill(0) : []);
    // the rules run a few milliseconds at a time, so the page never stalls
    function simulate(q, opt, then) {
      const job = Game.battle(q, G.cfg.field, Object.assign(opt, { slice: true })), g0 = G;
      const go = () => { if (G !== g0 || !F.open) return; const r = job.step(8); if (r) then(r); else F.later(go, 0); };
      go();
    }
    function fight(squadsOver, kind) {
      if (!G || G.busy) return;
      const q = squadsOver || sides();
      G.busy = true;
      F.unsheet();
      simulate(q, battleOpt(), res => { G.busy = false; start(q, res, kind || ''); });
    }
    function start(q, res, kind) {
      if (kind !== 'what') { G.res = res; G.q = q; }
      G.phase = 'battle';
      B = { r: res, pt: 0, ev: 0, on: true, dead: {}, notes: [], over: false, kind, q };
      layout();
      fx = []; flights = []; rising = {}; lastNote = ''; sel = -1;
      F.unsheet(); F.coach.done();
      F.play('go'); F.awake(true);
      hud(); L.start();
      if (P.music && F.soundOn) drums(true);
    }
    function skip() { if (!B || B.over) return; B.pt = B.r.frames.length * 0.1; B.skipped = true; }
    function ended() {
      if (!B || B.over) return;
      B.over = true; B.on = false; F.awake(false); drums(false);
      const r = B.r, won = r.win === 0, g = G;
      G.phase = 'done';
      if (B.kind === 'what') {
        F.play(won ? 'win' : 'lose');
        const lines = Game.decided(r, G.names.map(a => cap(a.pos)));
        F.result({ title: 'What if: ' + (won ? 'won' : 'lost'), rows: [['Standing', String(r.left[0])], ['Before', G.res.win === 0 ? G.res.left[0] + ' standing' : 'lost']], html: '<ul class="ed-why">' + lines.map(t => '<li>' + K.esc(t) + '</li>').join('') + '</ul>',
          buttons: [{ label: 'What if', icon: 'swap', run: () => { whatIf(); return false; } }, { label: 'Back', icon: 'prev', go: true, run: () => { afterSheet(); return false; } }] });
        hud(); return;
      }
      const again = B.kind === 'replay';
      if (again && G.sheetArgs) { F.play(won ? 'win' : 'lose'); F.result(G.sheetArgs); hud(); return; }
      F.play(won ? 'win' : 'lose');
      if (!again) { D.state.stats.fights++; if (won) D.state.stats.wins++; }
      const lines = Game.decided(r, G.names.map(a => cap(a.pos)));
      let title = won ? 'Won' : 'Lost', stars = null, rows = [['Standing', r.left[0] + ' of ' + r.bodies.filter(b => b.home === 0 && b.u !== 'sheep').length], ['Time', K.clock(r.t * 1000)]], buttons = [], extra = '';
      const goal = G.cfg.goal, ok = won && goalMet(goal, r);
      if (G.mode === 'duel') { title = (won ? 'Player 1' : 'Player 2') + ' wins'; buttons = [{ label: 'Again', icon: 'restart', run: () => { startDuel(); return false; } }]; }
      else if (G.mode === 'camp') {
        if (goal && won && !ok) title = 'Won, but…';
        stars = ok ? Game.starsOf(r, G.q[0].length) : 0;
        if (ok) {
          const was = D.state.camp.done[G.key] || 0;
          D.state.camp.done[G.key] = Math.max(was, stars);
          if (!D.state.camp.path.includes(G.key)) D.state.camp.path.push(G.key);
          D.save();
          buttons = [{ label: 'Go on', icon: 'next', go: true, run: () => { postLetters(g.key); return false; } }];
        } else buttons = [{ label: 'Try again', icon: 'restart', go: true, run: () => { setUp('camp', g.key); return false; } }];
        if (goal) extra = '<p class="ed-goal' + (ok ? ' ok' : '') + '">' + K.esc(goalText(goal)) + '</p>';
      } else if (G.mode === 'daily') {
        const sc = Game.dailyScore(r), best = D.state.daily[G.key];
        if (best == null || sc > best) { D.state.daily[G.key] = sc; D.save(); }
        if (G.key === K.dayKey()) K.daily(ID, won ? r.left[0] + ' standing' : 'lost', { failed: !won });
        stars = won ? Game.starsOf(r, G.q[0].length) : 0;
        buttons = [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Enemy Draft ' + G.key + ': ' + (won ? r.left[0] + ' of my figures standing ' + '★'.repeat(stars) : 'lost') }); return false; } }, { label: 'Again', icon: 'restart', run: () => { setUp('daily', g.key); return false; } }];
      } else if (G.mode === 'run') {
        const run = Game.runAfter(P.run, G.cfg, G.q[0], r, won);
        P.set('run', run);
        if (run.over === 'won') { D.state.run.best = Math.max(D.state.run.best, Math.min(21, run.rung + 1)); D.state.run.wins++; D.save(); title = 'The run is won'; }
        if (run.over === 'lost') title = won ? 'Nobody left' : 'The run ends here';
        stars = won ? Game.starsOf(r, G.q[0].length) : null;
        buttons = run.over ? [{ label: 'New run', icon: 'restart', go: true, run: () => { runSheet(); return false; } }] : [{ label: 'Go on', icon: 'next', go: true, run: () => { relicSheet(); return false; } }];
        rows.push(['Company', K.plural(run.company.length, 'figure')]);
      }
      D.save();
      const html = '<ul class="ed-why">' + lines.map(t => '<li>' + K.esc(t) + '</li>').join('') + '</ul>' + extra;
      G.lines = lines;
      G.sheetArgs = { title, stars, rows, html, buttons: [{ label: 'Replay', icon: 'restart', run: () => { replay(); return false; } }, { label: 'What if', icon: 'swap', run: () => { whatIf(); return false; } }].concat(buttons) };
      F.result(Object.assign({ party: won && G.mode !== 'duel' && (stars || 0) >= 2 }, G.sheetArgs));
      hud(); save();
    }
    const goalMet = Game.goalMet, goalText = Game.goalText;
    // back from a what-if: the real battle's last moment, and its result
    function afterSheet() {
      const r = G.res, dead = {};
      r.events.forEach(e => { if (e.k === 'die') dead[e.b] = e.t; else if (e.k === 'up') delete dead[e.b]; });
      B = { r, pt: (r.frames.length - 1) * 0.1, ev: r.events.length, on: false, dead, notes: [], over: true, kind: '', q: G.q };
      G.phase = 'done'; draw(); hud();
      if (G.sheetArgs) F.result(G.sheetArgs);
    }
    function replay() {
      if (!G || !G.res) return;
      const q = G.q;
      F.unsheet(); fight(q, 'replay');
    }
    // swap one sent figure for one kept, and fight it again
    function whatIf() {
      if (!G || !G.res) return;
      const d = G.draft, sent = d.foe.slice(), kept = (d.rival ? d.you : d.you.concat(Game.free(d))).slice();
      let a = -1, b = -1;
      const row = (list, id) => '<div class="ed-pick" data-row="' + id + '">' + list.map(i => '<button class="ed-fig" data-i="' + i + '" aria-pressed="false"><canvas width="44" height="52"></canvas><span>' + K.esc(Game.DEF[d.pool[i]].label) + '</span></button>').join('') + '</div>';
      const sh = F.sheet({ title: 'What if', html: '<p class="ck-p">One you sent</p>' + row(sent, 'a') + '<p class="ck-p">for one you kept</p>' + row(kept, 'b') + '<p class="ed-line" data-out></p>',
        buttons: [{ label: 'Watch it', icon: 'play', go: true, run: () => { if (a < 0 || b < 0) return false; const q = swapped(a, b); fight(q, 'what'); } }] });
      sh.qa('.ed-fig canvas').forEach(cv => { const i = +cv.parentNode.dataset.i, g = cv.getContext('2d'), k = Math.min(3, window.devicePixelRatio || 1); cv.width = 44 * k; cv.height = 52 * k; cv.style.width = '44px'; cv.style.height = '52px'; g.scale(k, k); art(g, d.pool[i], 22, 48, 34, sent.includes(i) ? G.names[1].paint : G.names[0].paint, { square: sent.includes(i), pattern: P.safe }); });
      const out = sh.q('[data-out]');
      const go = () => {
        sh.qa('.ed-fig').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.i === a || +x.dataset.i === b)));
        if (a < 0 || b < 0) { out.textContent = ''; return; }
        const q = swapped(a, b), was = G.res, a0 = a, b0 = b;
        out.textContent = '…';
        simulate(q, Object.assign(battleOpt(), { rec: false }), r => {
          if (a !== a0 || b !== b0) return;
            out.textContent = 'Keeping the ' + Game.DEF[d.pool[a]].label.toLowerCase() + ' and sending the ' + Game.DEF[d.pool[b]].label.toLowerCase() + ': ' + (r.win === 0 ? 'won, ' + r.left[0] + ' standing' : 'lost') + ' (was ' + (was.win === 0 ? 'won, ' + was.left[0] : 'lost') + ').';
        });
      };
      sh.body.addEventListener('click', e => { const x = e.target.closest('.ed-fig'); if (!x) return; const i = +x.dataset.i; if (x.parentNode.dataset.row === 'a') a = i; else b = i; F.play('tap'); go(); });
    }
    function swapped(a, b) {
      const d = G.draft, foe = d.foe.map(i => (i === a ? b : i)), mine = (d.rival ? d.you : d.you.concat(Game.free(d))).map(i => (i === b ? a : i));
      const q = [mine.map(i => d.pool[i]), foe.map(i => d.pool[i])];
      if (G.mode === 'run') q[0] = G.cfg.company.concat(q[0]);
      if (G.cfg.extra) q[1] = q[1].concat(G.cfg.extra);
      return q;
    }

    // ---------------------------------------------------------------------
    // run mode
    // ---------------------------------------------------------------------
    function runSheet() {
      const best = D.state.run.best, cur = P.run && !P.run.over ? P.run : null;
      let rung = Math.min(best, cur ? cur.rung : best);
      const html = `<p class="ck-p">Twelve battles. What you keep stays with you, wounded. Bosses at 4, 8 and 12; a relic after each win.</p>
        <div class="ed-rung"><span class="ck-k">Rung</span><span data-st></span></div>
        ${cur ? '<p class="ed-line">Under way: rung ' + cur.rung + ', battle ' + (cur.step + 1) + ' · ' + K.plural(cur.company.length, 'figure') + (cur.relics.length ? ' · ' + cur.relics.map(r => Game.RELICS[r][0]).join(', ') : '') + '</p>' : ''}
        <p class="ck-p">Highest rung reached: ${Math.min(20, best)} · runs won: ${D.state.run.wins}</p>`;
      const sh = F.sheet({ title: 'Run', html, buttons: (cur ? [{ label: 'Go on', icon: 'next', run: () => { P.set('last', 'run'); setUp('run', cur.seed); } }] : []).concat([{ label: 'New run', icon: 'play', go: !cur, run: () => { P.set('run', Game.newRun(rung, Date.now() % 1e9)); P.set('last', 'run'); setUp('run', P.run.seed); F.coach('Survivors stay with you, wounded', 'run'); } }]) });
      const st = K.stepper({ value: rung, min: 1, max: Math.min(20, best), show: v => 'Rung ' + v, onChange: v => { rung = v; } });
      sh.q('[data-st]').append(st);
    }
    function relicSheet() {
      const run = P.run;
      if (!run || run.over) { runSheet(); return; }
      const offer = run.offer || [];
      if (!offer.length) { setUp('run', run.seed); return; }
      const sh = F.sheet({ title: 'Choose a relic', stay: true, html: '<div class="ck-list">' + offer.map(k => '<button class="ck-row ed-relic" data-r="' + k + '"><span class="main"><b>' + K.esc(Game.RELICS[k][0]) + '</b></span><span class="sub">' + K.esc(Game.RELICS[k][1]) + '</span></button>').join('') + '</div>' + companyHtml(run) });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; const r = Object.assign({}, P.run, { relics: P.run.relics.concat([b.dataset.r]), offer: null }); P.set('run', r); F.play('coin'); sh.close(); setUp('run', r.seed); });
    }
    const companyHtml = run => '<p class="ck-p">Your company</p><div class="ed-company">' + run.company.map(c => '<span class="ck-chip">' + K.esc(Game.DEF[c.u].label) + ' ' + Math.round(c.hp * 100) + '%</span>').join('') + (run.company.length ? '' : '<span class="ck-dim">nobody yet</span>') + '</div>';
    function shake() {
      const run = P.run;
      if (!G || G.mode !== 'run' || !run.relics.includes('dice') || run.shook === run.step || G.draft.log.length) return;
      P.set('run', Object.assign({}, run, { shake: (run.shake | 0) + 1, shook: run.step }));
      setUp('run', run.seed); F.play('roll');
    }

    // ---------------------------------------------------------------------
    // story: letters, the map, the journal, endings
    // ---------------------------------------------------------------------
    function letters(ids, then, title) {
      ids = (ids || []).filter(id => S.letters[id]);
      if (!ids.length) { if (then) then(); return; }
      let i = 0;
      ids.forEach(id => { D.state.camp.read[id] = 1; }); D.save();
      const sh = F.sheet({ title: title || 'Dispatches', html: '<div class="ed-letter"></div>', buttons: [{ label: 'Next', icon: 'next', go: true, run: () => { if (i < ids.length - 1) { i++; show(); return false; } } }], closed: () => { if (then) then(); } });
      const show = () => {
        const l = S.letters[ids[i]], who = S.people[l.from] || { name: l.from, role: '' };
        sh.q('.ed-letter').innerHTML = '<div class="ed-from"><b>' + K.esc(who.name) + '</b><span>' + K.esc(who.role) + '</span></div><p>' + K.esc(l.text).replace(/\n/g, '</p><p>') + '</p>' + (ids.length > 1 ? '<span class="ed-n">' + (i + 1) + ' / ' + ids.length + '</span>' : '');
        sh.go.querySelector('span').textContent = i < ids.length - 1 ? 'Next' : 'To the table';
        F.play('card');
      };
      show();
    }
    function preLetters(id) { if (id === S.start) return; const n = node(id); if (n && n.pre && n.pre.some(x => !D.state.camp.read[x])) letters(n.pre); }
    function postLetters(id) {
      const n = node(id);
      const after = () => {
        if (n.ending) { endingSheet(n.ending); return; }
        const nx = nextOf(id);
        if (nx.length === 1 && !nx.some(x => D.state.camp.done[x])) { choose(nx[0]); return; }
        mapSheet();
      };
      letters(n.post, after, 'Afterward');
    }
    function endingSheet(eid) {
      const e = S.endings[eid];
      D.state.camp.end[eid] = 1; D.save();
      letters(e.letters, () => {
        F.result({ title: e.name, html: '<p class="ck-p">' + K.esc(e.line) + '</p><p class="ck-p">Endings found: ' + Object.keys(D.state.camp.end).length + ' of ' + Object.keys(S.endings).length + '</p>', party: true,
          buttons: [{ label: 'Map', icon: 'route', go: true, run: () => { mapSheet(); return false; } }] });
      }, e.name);
    }
    function mapSheet() {
      if (!S) { K.load(STORY_URL).then(() => { S = window.__enemydraftStory; mapSheet(); }); return; }
      const path = D.state.camp.path, done = D.state.camp.done, here = G && G.mode === 'camp' ? G.key : '';
      const last = path.filter(x => done[x]).pop(), front = last ? nextOf(last) : [S.start];
      const landOf = id => (node(id) ? node(id).land : 0);
      let show = landOf(here || campAt());
      const html = '<div class="ck-seg tabs ed-lands">' + S.lands.map((l, i) => '<button data-land="' + i + '"' + (i === show ? ' aria-pressed="true"' : '') + (S.lands[i].rows[0].some(id => path.includes(id)) || i === 0 ? '' : ' disabled') + '>' + (i + 1) + '</button>').join('') + '</div><div class="ed-map"></div>';
      const sh = F.sheet({ title: 'The road', full: true, html });
      const paint = () => {
        const L0 = S.lands[show];
        sh.q('.ed-map').innerHTML = '<h3 class="ed-land">' + K.esc(L0.name) + '</h3><p class="ck-p">' + K.esc(L0.blurb) + '</p>' + L0.rows.map(row => '<div class="ed-row">' + row.map(id => {
          const n = node(id), st = done[id], can = front.includes(id) && open2(id), onPath = path.includes(id), locked = !st && !can && id !== here;
          const fav = n.favor === 'duchy' ? 'For the Duchy' : n.favor === 'towns' ? 'For the Towns' : 'For both';
          return '<button class="ed-node ' + (n.favor || '') + (onPath ? ' path' : '') + (id === here ? ' here' : '') + '" data-id="' + id + '"' + (locked ? ' disabled' : '') + '><b>' + K.esc(n.name) + '</b><span>' + fav + (n.rival ? ' · rival' : '') + (n.tag === 'letters' ? ' · letters' : n.tag === 'pruitt' ? ' · Pruitt' : '') + '</span>' + (st ? K.stars(st) : can ? '<em>open</em>' : n.need && !open2(id) ? '<em>' + K.esc(S.needs[n.need]) + '</em>' : '') + '</button>';
        }).join('') + '</div>').join('') + '<p class="ck-p ed-lean">' + leanText() + '</p>';
      };
      paint();
      sh.body.addEventListener('click', e => {
        const t = e.target.closest('[data-land]'); if (t) { show = +t.dataset.land; sh.qa('[data-land]').forEach(x => x.setAttribute('aria-pressed', String(x === t))); paint(); return; }
        const b = e.target.closest('[data-id]'); if (!b) return;
        const id = b.dataset.id;
        sh.close();
        if (done[id] || id === here) { P.set('last', 'camp'); setUp('camp', id); preLetters(id); } else choose(id);
      });
      const h = sh.q('.ed-node.here') || sh.q('.ed-node:not([disabled]) em'); if (h) h.scrollIntoView({ block: 'center' });
    }
    function leanText() {
      const l = lean();
      return 'The ledger leans ' + (l > 0 ? 'toward the Duchy by ' + l : l < 0 ? 'toward the Towns by ' + -l : 'nowhere: even') + ' · letters carried: ' + tagCount('letters') + ' · Pruitt: ' + tagCount('pruitt');
    }
    function journal() {
      if (!S) { K.load(STORY_URL).then(() => { S = window.__enemydraftStory; journal(); }); return; }
      const read = D.state.camp.read, ends = D.state.camp.end;
      const items = S.order.filter(id => read[id]).map(id => { const l = S.letters[id], who = S.people[l.from] || { name: l.from }; return '<button class="ck-row" data-l="' + id + '"><span class="main">' + K.esc(who.name) + '</span><span class="sub ck-cut">' + K.esc(l.text.slice(0, 70)) + '…</span></button>'; });
      const sh = F.sheet({ title: 'Journal', full: true, html: '<p class="ck-p">Letters: ' + items.length + ' of ' + S.order.length + ' · endings: ' + Object.keys(ends).length + ' of ' + Object.keys(S.endings).length + (Object.keys(ends).length ? ' (' + Object.keys(ends).map(e => K.esc(S.endings[e].name)).join(', ') + ')' : '') + '</p><div class="ck-list">' + (items.reverse().join('') || '<p class="ck-empty">No letters yet</p>') + '</div>' });
      sh.body.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) letters([b.dataset.l], null, 'Journal'); });
    }
    function album() {
      const seen = D.state.seen;
      const sh = F.sheet({ title: 'Figures', full: true, html: '<div class="ed-album">' + Game.UNITS.map(u => { const d = Game.DEF[u], s = seen[u]; return '<div class="ed-a' + (s ? '' : ' unseen') + '"><canvas data-u="' + u + '"></canvas><div><b>' + (s ? K.esc(d.name) : '?') + '</b><span class="ck-dim">' + (s ? K.esc(kind(d)) : '') + '</span>' + (s ? '<ul>' + d.facts.map(f => '<li>' + K.esc(f) + '</li>').join('') + '</ul>' : '') + '</div></div>'; }).join('') + '</div>' });
      sh.qa('canvas[data-u]').forEach(cv => { const k = Math.min(3, window.devicePixelRatio || 1); cv.width = 56 * k; cv.height = 64 * k; cv.style.width = '56px'; cv.style.height = '64px'; const g = cv.getContext('2d'); g.scale(k, k); art(g, cv.dataset.u, 28, 58, 40, seen[cv.dataset.u] ? 'blue' : 'tin', { pattern: P.safe }); });
    }

    // ---------------------------------------------------------------------
    // settings
    // ---------------------------------------------------------------------
    function settings() {
      const node0 = K.el('div', { class: 'ed-set' });
      const row = (label, el) => { node0.append(K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), el])); };
      node0.append(K.toggle({ label: 'Sound', value: F.soundOn, onChange: v => { F.setSound(v); drums(!!(v && B && B.on)); } }));
      node0.append(K.toggle({ label: 'Drums during battles (with sound)', value: !!P.music, onChange: v => { P.set('music', v ? 1 : 0); drums(!!(v && B && B.on)); } }));
      row('Battle speed', K.seg({ options: [[1, 'Calm'], [2, 'Brisk'], [4, 'Fast']], value: P.speed, onChange: v => { P.set('speed', +v); hud(); } }));
      row('Difficulty', K.seg({ options: [['easy', 'Relaxed'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); } }));
      node0.append(K.toggle({ label: 'Names on the field, always', value: !!P.labels, onChange: v => { P.set('labels', v ? 1 : 0); draw(); } }));
      node0.append(K.toggle({ label: 'Color-safe sides: stripes and square bases', value: !!P.safe, onChange: v => { P.set('safe', v ? 1 : 0); draw(); } }));
      const sh = F.sheet({ title: 'Settings', node: node0, buttons: [{ label: 'Start over', icon: 'trash', no: true, run: () => { F.confirm({ title: 'Start over?', text: 'The campaign, letters, run records and dailies are cleared on all your devices.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state = Game.clean({}); D.save(); P.set('game', null); P.set('run', null); setUp('camp', S.start); }); return false; } }, { label: 'Done', go: true }] });
      return sh;
    }

    // ---------------------------------------------------------------------
    // sound: battle drums made in code
    // ---------------------------------------------------------------------
    let drumT = 0;
    function drums(on) {
      if (drumT) { F.stop(drumT); drumT = 0; }
      if (!on || !F.soundOn || !P.music) return;
      let n = 0;
      drumT = F.every(() => {
        if (!B || !B.on || paused) return;
        const a = K.audio(); if (!a) return;
        const beat = n++ % 8, t = a.currentTime + 0.01;
        if (beat === 0 || beat === 3 || beat === 4 || beat === 6) tone(a, t, beat === 0 ? 92 : 120, 0.18, beat === 0 ? 0.11 : 0.06);
        if (beat % 2 === 1) noiseHit(a, t, 0.05);
      }, 240);
    }
    function tone(a, t, f, d, v) { try { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.02); } catch (e) {} }
    function noiseHit(a, t, v) { K.sound('tick', { loud: v * 4 }); }

    // ---------------------------------------------------------------------
    // the words around the board
    // ---------------------------------------------------------------------
    function hud() {
      if (!G) return;
      const d = G.draft, w = whoNow(), c = G.cfg, nm = G.names;
      F.q('[data-k="where"]').textContent = c.where;
      F.q('[data-v="title"]').textContent = c.title;
      F.q('[data-k="count"]').textContent = G.phase === 'battle' || G.phase === 'done' ? 'Standing' : 'Sent';
      F.q('[data-v="count"]').textContent = G.phase === 'battle' || G.phase === 'done' ? standing() : d.foe.length + ' / ' + d.nf;
      // the card
      let h = '';
      if (G.phase === 'draft') {
        if (thinking) h = '<p class="ed-line ed-think"><b>' + K.esc(c.rivalName) + '</b> is choosing a figure for you…</p>';
        else if (sel >= 0) { const u = d.pool[sel], df = Game.DEF[u]; h = '<div class="ed-unit"><div><b>' + K.esc(df.name) + '</b><span class="ed-kind">' + K.esc(kind(df)) + '</span></div><ul>' + df.facts.map(f => '<li>' + K.esc(f) + '</li>').join('') + '</ul></div>'; }
        else if (stripTap >= 0) h = stripCard(stripTap);
        else h = '<p class="ed-line">' + K.esc(turnLine(w)) + '</p>' + knownLine();
      } else if (G.phase === 'ready') h = stripTap >= 0 ? stripCard(stripTap) : '<p class="ed-line">' + K.esc(readyLine()) + '</p>' + knownLine();
      else if (G.phase === 'battle') h = '<p class="ed-line ed-tick">' + K.esc(lastNote || 'The figures advance') + '</p>';
      else if (G.phase === 'done') h = '<p class="ed-line">' + K.esc((G.lines && G.lines[0]) || '') + '</p>';
      if (card.innerHTML !== h) card.innerHTML = h;
      // beside the table on wide screens: the field so far, or the battle's log
      let sd = '';
      if (G.phase === 'draft' || G.phase === 'ready') {
        const f = c.field, rows = [6, 5, 4, 3, 2, 1, 0].filter(i => d.shown.includes(i)).map(i => i === 6 ? '<li><b>' + Game.SKY_NAME[f.sky] + '</b>' + K.esc(SKYF[f.sky]) + '</li>' : '<li><b>' + Game.GROUND_NAME[f.strips[i].g] + (f.strips[i].f ? ' · ' + Game.FEAT_NAME[f.strips[i].f.k] : '') + '</b>' + K.esc(GF[f.strips[i].g] + (f.strips[i].f ? '. ' + FF[f.strips[i].f.k] : '')) + '</li>');
        sd = '<p class="ck-k">The field, far to near</p><ul>' + rows.join('') + '</ul>' + (c.goal ? '<p class="ed-sub">' + K.esc(goalText(c.goal)) + '</p>' : '');
      } else if (B) sd = '<p class="ck-k">What happened</p><ul>' + B.notes.slice(-7).map(t => '<li>' + K.esc(t) + '</li>').join('') + '</ul>';
      if (side.innerHTML !== sd) side.innerHTML = sd;
      // the bar
      let b = '';
      if (G.phase === 'draft') {
        const sendLabel = G.mode === 'duel' ? (w === 'rival' ? 'P2 gives' : 'P1 sends') : 'Send';
        b = (G.mode === 'camp' ? tool('letter', 'book', 'Letter') : G.mode === 'run' && P.run && P.run.relics.includes('dice') && !d.log.length && P.run.shook !== P.run.step ? tool('shake', 'dice', 'Shake') : tool('field', 'eye', 'Field')) +
          tool('hint', 'hint', 'Hint', G.mode === 'duel' || w !== 'you' || !!thinking) + '<button class="ck-tool go ed-send" data-act="send"' + (sel < 0 || thinking || (w === 'rival' && G.mode !== 'duel') ? ' disabled' : '') + '>' + K.icon('next') + sendLabel + '</button>';
      } else if (G.phase === 'ready') b = (G.mode === 'camp' ? tool('letter', 'book', 'Letter') : tool('field', 'eye', 'Field')) + '<button class="ck-tool go ed-send" data-act="fight">' + K.icon('play') + 'To battle</button>';
      else if (G.phase === 'battle') b = tool('speed', 'timer', speedName()) + tool('skip', 'next', 'Skip');
      else b = tool('replay', 'restart', 'Replay') + tool('whatif', 'swap', 'What if') + '<button class="ck-tool go ed-send" data-act="onward">' + K.icon('next') + onwardLabel() + '</button>';
      if (bar.dataset.h !== b) { bar.innerHTML = b; bar.dataset.h = b; }
      const st = F.q('.ck-stage');
      if (V && (st.clientHeight !== V.h || st.clientWidth !== V.w)) layout();
      C.el.setAttribute('aria-label', ariaText());
    }
    const tool = (act, icon, label, off) => '<button class="ck-tool" data-act="' + act + '"' + (off ? ' disabled' : '') + '>' + K.icon(icon) + label + '</button>';
    const speedName = () => ({ 1: 'Calm', 2: 'Brisk', 4: 'Fast' })[P.speed] || 'Calm';
    function onwardLabel() { if (!G.res) return 'Again'; if (G.mode === 'camp') return G.res.win === 0 && goalMet(G.cfg.goal, G.res) ? 'Go on' : 'Try again'; if (G.mode === 'run') return P.run && P.run.over ? 'New run' : 'Go on'; return 'Again'; }
    function standing() { if (!B) return ''; const f = B.r.frames[Math.min(B.r.frames.length - 1, Math.floor(B.pt / 0.1))]; let a = 0, b = 0; f.forEach((x, k) => { const bd = B.r.bodies[k]; if (!(x[3] & 1) || x[3] & 2 || bd.u === 'sheep' || bd.u === 'bear') return; if (x[4] === 0) a++; else if (x[4] === 1) b++; }); return a + ' : ' + b; }
    function turnLine(w) {
      const c = G.cfg, nm = G.names, left = G.draft.nf - G.draft.foe.length;
      if (G.mode === 'duel') return w === 'rival' ? 'Player 2: give Player 1 a figure' : 'Player 1: send Player 2 a figure';
      if (w === 'rival') return c.rivalName + ' sends you one';
      return 'Send ' + nm[1].name + ' ' + K.plural(left, 'more figure') + (c.goal ? ' · ' + goalText(c.goal) : '');
    }
    function readyLine() { return G.mode === 'duel' ? 'Both squads are full' : 'Squads are set. ' + cap(G.names[1].name) + ' got what you sent; the rest fights for ' + (G.names[0].name === 'you' ? 'you' : G.names[0].name) + '.'; }
    function knownLine() {
      const d = G.draft, f = G.cfg.field, hid = 7 - d.shown.length;
      return '<p class="ed-sub">' + (hid > 0 ? K.plural(hid, 'strip') + ' still covered' : 'All uncovered') + (d.shown.includes(6) ? ' · ' + Game.SKY_NAME[f.sky] : '') + '</p>';
    }
    function stripCard(i) {
      const f = G.cfg.field, seen = G.draft.shown.includes(i) || G.phase !== 'draft' && G.phase !== 'ready';
      if (!seen) return '<p class="ed-line">Covered. Every send uncovers one more strip.</p>';
      if (i === 6) return '<div class="ed-unit"><div><b>' + Game.SKY_NAME[f.sky] + '</b></div><ul><li>' + K.esc(SKYF[f.sky]) + '</li></ul></div>';
      const s = f.strips[i];
      return '<div class="ed-unit"><div><b>' + Game.GROUND_NAME[s.g] + (s.f ? ' · ' + Game.FEAT_NAME[s.f.k] : '') + '</b></div><ul><li>' + K.esc(GF[s.g]) + '</li>' + (s.f ? '<li>' + K.esc(FF[s.f.k]) + '</li>' : '') + '</ul></div>';
    }
    function ariaText() {
      if (!G) return '';
      const d = G.draft;
      if (G.phase === 'draft' || G.phase === 'ready') return 'Pool: ' + Game.free(d).map(i => Game.DEF[d.pool[i]].name).join(', ') + '. Sent: ' + d.foe.map(i => Game.DEF[d.pool[i]].name).join(', ') + '.';
      return 'Battle';
    }

    // ---------------------------------------------------------------------
    // input
    // ---------------------------------------------------------------------
    const acts = {
      send: () => send(sel), fight: () => fight(), hint, shake,
      letter: () => { if (G && G.mode === 'camp') letters(node(G.key).pre, null, 'Dispatches'); },
      field: () => fieldSheet(),
      speed: () => { const s = { 1: 2, 2: 4, 4: 1 }[P.speed] || 1; P.set('speed', s); hud(); },
      skip, replay, whatif: whatIf,
      onward: () => { if (!G || !G.res) return; if (G.mode === 'camp') { if (G.res.win === 0 && goalMet(G.cfg.goal, G.res)) postLetters(G.key); else setUp('camp', G.key); } else if (G.mode === 'run') { if (P.run && P.run.over) runSheet(); else relicSheet(); } else if (G.mode === 'daily') setUp('daily', G.key); else startDuel(); }
    };
    F.acts(acts);
    function fieldSheet() {
      const f = G.cfg.field, d = G.draft, rows = [6, 5, 4, 3, 2, 1, 0].map(i => { const seen = d.shown.includes(i) || G.phase === 'battle' || G.phase === 'done'; if (!seen) return '<div class="ck-row"><span class="main ck-dim">Covered</span></div>'; if (i === 6) return '<div class="ck-row"><span class="main">' + Game.SKY_NAME[f.sky] + '</span><span class="sub">' + K.esc(SKYF[f.sky]) + '</span></div>'; const s = f.strips[i]; return '<div class="ck-row"><span class="main">' + Game.GROUND_NAME[s.g] + (s.f ? ' · ' + Game.FEAT_NAME[s.f.k] : '') + '</span><span class="sub">' + K.esc(GF[s.g] + (s.f ? '. ' + FF[s.f.k] : '')) + '</span></div>'; });
      F.sheet({ title: 'The field, far to near', html: '<div class="ck-list">' + rows.join('') + '</div>' });
    }
    function keys(k) {
      if (!G) return false;
      if (G.phase === 'draft') {
        const fr = Game.free(G.draft);
        if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowDown' || k === 'ArrowUp') { if (!fr.length) return true; const j = fr.indexOf(sel); const step2 = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : k === 'ArrowDown' ? V.cols : -V.cols; let n = j < 0 ? 0 : K.clamp(j + step2, 0, fr.length - 1); select(fr[n]); return true; }
        if ((k === 'Enter' || k === ' ' || k === 's') && sel >= 0) { send(sel); return true; }
        if (k === 'h') { hint(); return true; }
        if (/^[1-9]$/.test(k)) { const i = fr[+k - 1]; if (i != null) select(i); return true; }
      }
      if (G.phase === 'ready' && (k === 'Enter' || k === ' ')) { fight(); return true; }
      if (G.phase === 'battle') { if (k === ' ' || k === 'Enter') { skip(); return true; } if (k === 'f') { acts.speed(); return true; } }
      if (G.phase === 'done' && (k === 'r')) { replay(); return true; }
      return false;
    }
    F.off(K.drag(C.el, {
      down(p) { return true; },
      up(p) {
        if (!G || !V) return;
        const i = trayAt(p.x, p.y);
        if (G.phase === 'draft' && i >= 0) {
          if (p.moved && p.y < V.fy + V.fh && sel === i) { send(i); return; }
          if (sel === i && !p.moved) { send(i); return; }
          select(i); return;
        }
        const s = stripAt(p.x, p.y);
        if (s >= 0 && !p.moved) { stripTap = s; sel = -1; F.play('tap'); F.coach.done(); hud(); draw(); return; }
        if (!p.moved && sel >= 0) select(-1);
      },
      move(p) { drag = p.moved && sel >= 0 && G && G.phase === 'draft' ? p : null; if (drag) draw(); },
      cancel() { drag = null; draw(); }
    }));
    let drag = null;

    // ---------------------------------------------------------------------
    // where everything is on the canvas
    // ---------------------------------------------------------------------
    function layout() {
      if (!G) return;
      const st = F.q('.ck-stage'), w = st.clientWidth, h = st.clientHeight;
      if (!w || !h) return;
      C.size(w, h);
      const n = G.draft.pool.length, wide = st.parentNode.classList.contains('ck-wide');
      V = { w, h, wide };
      if (wide) {
        // the tray beside the table: as many columns as make the figures biggest
        let best = null;
        [3, 4].forEach(cols => {
          const rows = Math.ceil(n / cols), tw = Math.min(w * 0.36, cols * 92), cw = tw / cols, ch = Math.min((h - 8) / rows, cw * 1.35, 112), sz = Math.min(ch - 24, cw * 0.8);
          if (!best || sz > best.sz + 2) best = { cols, rows, tw, cw, ch, sz };
        });
        const fw = Math.min(w - best.tw - 14, (h - 4) * 0.82);
        V.fx = Math.max(4, Math.round((w - best.tw - fw - 12) / 2)); V.fw = fw; V.skyH = Math.round(h * 0.09); V.fy = V.skyH + 2; V.fh = h - V.fy - 2;
        V.tx = V.fx + fw + 12; V.ty = 2; V.tw = best.tw; V.th = h - 4; V.cols = best.cols; V.rows = best.rows; V.cw = best.cw; V.ch = best.ch;
      } else {
        const cols = n > 12 ? 7 : 6, rows = Math.ceil(n / cols), cw = (w - 8) / cols;
        let ch = K.clamp(cw * 1.2, 60, 96);
        if (rows * ch + 8 > h * 0.38) ch = Math.max(48, (h * 0.38 - 8) / rows);
        let th = Math.round(rows * ch + 8);
        if (G.phase === 'battle' || G.phase === 'done') th = Math.round(Math.min(th, Math.max(84, h * 0.22)));   // the ledger needs less than the pool
        const fh = h - th - 6;
        V.fw = Math.min(w, fh * 1.05); V.fx = Math.round((w - V.fw) / 2); V.skyH = Math.round(fh * 0.09); V.fy = V.skyH; V.fh = fh - V.skyH;
        V.tx = 4; V.ty = fh + 6; V.tw = w - 8; V.th = th; V.cols = cols; V.rows = rows; V.cw = cw; V.ch = ch;
      }
      V.s = Math.max(20, Math.min(V.fh * 0.075, V.fw / 3 * 0.34));         // figure height on the field
      V.ts = Math.max(18, Math.min(V.ch - 24, V.cw * 0.8, 64));             // in the tray
      draw();
    }
    const X = x => V.fx + V.fw * (1 / 6 + x / 24);
    const Y = y => V.fy + V.fh * (1 - y / 100);
    // the base of figure i in the tray (its label sits just under it)
    function trayPos(i) {
      const c = i % V.cols, r = Math.floor(i / V.cols);
      return [V.tx + V.cw * (c + 0.5), V.ty + 4 + V.ch * r + V.ch - 21];
    }
    function trayAt(x, y) {
      if (!V || x < V.tx || x > V.tx + V.tw || y < V.ty || y > V.ty + V.th) return -1;
      const c = Math.floor((x - V.tx) / V.cw), r = Math.floor((y - V.ty - 4) / V.ch), i = r * V.cols + c;
      return c < V.cols && i >= 0 && i < G.draft.pool.length && Game.free(G.draft).includes(i) ? i : -1;
    }
    function stripAt(x, y) {
      if (!V || x < V.fx || x > V.fx + V.fw) return -1;
      if (y >= 0 && y < V.fy) return 6;
      for (let i = 0; i < 6; i++) if (y <= Y(20 + i * 10) && y > Y(30 + i * 10)) return i;
      return -1;
    }
    // where a sent or kept figure stands in its camp during the draft
    function campSpot(side, i) {
      const d = G.draft, list = side ? d.foe : (G.cfg.rival ? d.you : d.you.concat(G.phase === 'draft' ? [] : Game.free(d)));
      let all = list.slice();
      if (!all.includes(i)) all.push(i);
      if (side === 0 && G.mode === 'run') all = all.concat([]);
      const fm = Game.formation(all.map(k => d.pool[k])), p = fm.find(x => all[x.i] === i) || fm[0];
      const y = side ? 86 + p.row * 7 : 14 - p.row * 7;
      return [X(p.lane * 8), Y(y)];
    }

    // ---------------------------------------------------------------------
    // moving pictures
    // ---------------------------------------------------------------------
    function step(dt) {
      if (paused) return;
      let busy = false;
      flights.forEach(f => { f.t += dt; if (f.t < f.dur) busy = true; });
      if (flights.length && flights.every(f => f.t >= f.dur)) flights = [];
      Object.keys(rising).forEach(k => { const r = rising[k]; if (r.t < 1) { r.t = Math.min(1, r.t + dt / 0.3); busy = true; } });
      if (thinking) busy = true;
      if (B && B.on) {
        const before = B.pt;
        B.pt += dt * (P.speed || 1);
        const end = (B.r.frames.length - 1) * 0.1;
        while (B.ev < B.r.events.length && B.r.events[B.ev].t <= B.pt + 1e-6) { onEvent(B.r.events[B.ev], B.skipped); B.ev++; }
        if (B.pt >= end) { B.pt = end; if (!B.over && !B.endAt) B.endAt = B.pt + 0.6; }
        if (B.endAt && B.pt + 0.0001 >= B.endAt - 0.6) { B.hold = (B.hold || 0) + dt; if (B.hold > 0.7) ended(); }
        if (Math.floor(before) !== Math.floor(B.pt)) hud();
        busy = !B.over || busy;
      }
      fx = fx.filter(e => { e.t += dt; return e.t < e.life; });
      if (fx.length) busy = true;
      draw();
      if (!busy) L.stop();
    }
    function onEvent(e, quiet) {
      const bd = k => B.r.bodies[k], pos = k => bodyAt(k);
      if (e.k === 'hit' && !quiet) { const p = pos(e.b); if (p) { fx.push({ k: 'burst', x: p[0], y: p[1] - V.s * 0.55, t: 0, life: 0.45, r: e.v, rot: (e.b * 37 % 10) / 10 * 6.28, side: bd(e.b).side }); if (fx.length < 60 && e.v >= 1) fx.push({ k: 'num', x: p[0] + 6, y: p[1] - V.s * 1.1, t: 0, life: 0.7, text: String(e.v) }); } if ((e.b + Math.round(e.t * 10)) % 3 === 0) F.play('hit', { up: bd(e.b).side ? 2 : -2, loud: 0.5 }); }
      else if (e.k === 'shot' && !quiet) { fx.push({ k: 'shot', a: e.a, b: e.b, t: 0, life: Math.max(0.12, e.dur), u: e.u }); }
      else if (e.k === 'boom' && !quiet) { fx.push({ k: 'boom', x: X(e.x), y: Y(e.y), t: 0, life: 0.6, r: e.r }); F.play('thud'); }
      else if (e.k === 'die') { B.dead[e.b] = e.t; if (!quiet) F.play('pop', { up: -4 }); }
      else if (e.k === 'up') { delete B.dead[e.b]; }
      else if (e.k === 'note') { const t = Game.noteText({ key: e.key, a: e.a }, G.names.map(a => cap(a.pos))); if (t) { lastNote = t; if (B.notes[B.notes.length - 1] !== t) B.notes.push(t); hud(); if (!quiet && BIG[e.key]) F.flash(t, 1600, 0.12); } }
      else if (e.k === 'coin' && !quiet) { F.play('coin', { loud: 0.6 }); }
      else if (e.k === 'fire' && !quiet) F.play('pour', { up: -5 });
      else if (e.k === 'bear' && !quiet) F.play('thud', { up: -6, loud: 1.4 });
      else if (e.k === 'gate' && !quiet) F.play('clear', { up: -5 });
      else if (e.k === 'crack' && !quiet) F.play('flip', { up: -6 });
      else if (e.k === 'sky') { if (!quiet) F.play('pour'); }
    }
    const BIG = { bear: 1, tamed: 1, fire: 1, gate: 1, rain: 1, quarrel: 1, coward: 1, lamp: 1, doze: 1, turn: 1, crack: 1, blown: 1, arrest: 1, poet: 1, herald: 1 };
    // a body's place on screen at the playback time
    function bodyAt(k) {
      const fr = B.r.frames, i = Math.min(fr.length - 1, Math.floor(B.pt / 0.1)), j = Math.min(fr.length - 1, i + 1), a = (B.pt - i * 0.1) / 0.1;
      const p = fr[i][k], q = fr[j][k];
      if (!p) return q ? [X(q[0]), Y(q[1])] : null;
      if (!q) return [X(p[0]), Y(p[1])];
      return [X(p[0] + (q[0] - p[0]) * a), Y(p[1] + (q[1] - p[1]) * a)];
    }

    // ---------------------------------------------------------------------
    // drawing
    // ---------------------------------------------------------------------
    const SKYF = { clear: 'Moths doze after a while', sun: 'Shooters facing it aim badly; mirrors dazzle', rain: 'Bows poor, mud deeper, no fire, snails quick', fog: 'Short sight unless a lantern is near', wind: 'Shots with it fly farther; balloons drift', night: 'Short sight; moths fierce; cowards jumpy', snow: 'Slow; the cold hurts without a cook', heat: 'Heavy ones tire without a cook' };
    const GF = { meadow: 'Open grass', road: 'Faster; carts fly along', river: 'Slow; horses nearly stop; swimmers hide', hill: 'Shooters on it reach farther; climbing is slow', mud: 'Very slow, worst for heavy ones and horses', forest: 'Blocks arrows across it; bandits hide', sand: 'Slow; dries out snails', ice: 'Light ones slide; heavy ones break it' };
    const FF = { gate: 'A wall across; sappers, snails and giants break it', bear: 'Wakes at noise; mauls whoever is near', bridge: 'A dry crossing in one lane', hives: 'Wake at noise or fire; sting everyone near', hay: 'Blocks one lane’s view; burns', shrine: 'Heals whoever stands by it' };
    function draw() {
      if (!G || !V) return;
      const g = C.clear(), col = K.colors();
      table(g, col);
      sky(g);
      for (let i = 0; i < 6; i++) strip(g, i);
      camps(g);
      if (G.phase === 'battle' || G.phase === 'done') { if (B) drawBattle(g, col); } else drawDraft(g, col);
      fx.forEach(e => effect(g, e));
    }
    // the sand table: a wooden frame, sand in the camps
    function table(g, col) {
      const x0 = V.fx - 5, y0 = 1, w = V.fw + 10, h = V.fy + V.fh + 3;
      g.fillStyle = '#5c3d25'; K.rr(g, x0, y0, w, h, 8); g.fill();
      g.fillStyle = '#7a5434'; K.rr(g, x0 + 2, y0 + 2, w - 4, h - 4, 7); g.fill();
      g.save(); K.rr(g, V.fx, 4, V.fw, V.fy + V.fh - 5, 4); g.clip();
      g.fillStyle = '#d8c39a'; g.fillRect(V.fx, 0, V.fw, V.fy + V.fh);
      // grains of sand
      const r = K.rng('sand'); g.fillStyle = 'rgba(120,90,50,.18)';
      for (let i = 0; i < 260; i++) g.fillRect(V.fx + r() * V.fw, r() * (V.fy + V.fh), 1.2, 1.2);
      g.restore();
    }
    function sky(g) {
      const f = G.cfg.field, shown = isShown(6), x = V.fx, y = 4, w = V.fw, h = V.fy - 6;
      if (h < 6) return;
      g.save(); K.rr(g, x, y, w, h, 4); g.clip();
      if (shown) {
        const k = riseK(6);
        g.save(); g.translate(0, (1 - k) * h);
        paintSky(g, f.sky, x, y, w, h, f.from);
        g.restore();
        if (k < 1) cloth(g, x, y - k * h, w, h, 6, 1 - k);
      } else cloth(g, x, y, w, h, 6, 1);
      g.restore();
    }
    const isShown = i => G.phase === 'battle' || G.phase === 'done' || G.draft.shown.includes(i);
    const riseK = i => { const r = rising[i]; if (!r) return 1; const t = r.t; return 1 - Math.pow(1 - t, 3) * (1 + 0.0 * t); };
    function paintSky(g, s, x, y, w, h, from) {
      const grad = g.createLinearGradient(0, y, 0, y + h), C2 = { clear: ['#9cc9ea', '#d6ebf6'], sun: ['#f3c25b', '#fbe7a8'], rain: ['#6f7f8e', '#a8b4bf'], fog: ['#c4c7c4', '#e3e4df'], wind: ['#a9c6d9', '#dbe8ef'], night: ['#1d2547', '#3a4570'], snow: ['#c9d6e2', '#eef3f7'], heat: ['#f0a25a', '#f7d39b'] }[s] || ['#9cc9ea', '#d6ebf6'];
      grad.addColorStop(0, C2[0]); grad.addColorStop(1, C2[1]); g.fillStyle = grad; g.fillRect(x, y, w, h);
      const cx = x + w / 2, cy = y + h / 2, u = h;
      g.strokeStyle = 'rgba(40,30,20,.55)'; g.lineWidth = 1.4;
      const cloud = (px, py, s2, c) => { g.fillStyle = c || '#f6f4ee'; g.beginPath(); g.arc(px, py, s2 * 0.5, 0, 7); g.arc(px + s2 * 0.5, py - s2 * 0.2, s2 * 0.55, 0, 7); g.arc(px + s2, py, s2 * 0.45, 0, 7); g.fill(); g.stroke(); };
      if (s === 'clear') { cloud(x + w * 0.18, cy, u * 0.4); cloud(x + w * 0.66, cy - u * 0.08, u * 0.32); }
      if (s === 'sun' || s === 'heat') { const sx = from === 1 ? x + w * 0.82 : x + w * 0.18; g.fillStyle = s === 'sun' ? '#fff3b0' : '#ffd27a'; g.beginPath(); g.arc(sx, cy, u * 0.28, 0, 7); g.fill(); g.stroke(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.beginPath(); g.moveTo(sx + Math.cos(a) * u * 0.36, cy + Math.sin(a) * u * 0.36); g.lineTo(sx + Math.cos(a) * u * 0.5, cy + Math.sin(a) * u * 0.5); g.stroke(); } if (s === 'heat') { for (let j = 0; j < 3; j++) { g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(x + w * 0.35 + i * w * 0.04, cy - u * 0.2 + j * u * 0.2 + (i % 2 ? -2 : 2)); g.stroke(); } } }
      if (s === 'rain') { cloud(x + w * 0.15, cy - u * 0.12, u * 0.42, '#d5dbe0'); cloud(x + w * 0.58, cy - u * 0.15, u * 0.48, '#d5dbe0'); g.strokeStyle = '#3c6fa8'; for (let i = 0; i < 18; i++) { const px = x + (i + 0.5) * w / 18; g.beginPath(); g.moveTo(px, cy + u * 0.12 + (i % 3) * 3); g.lineTo(px - 3, cy + u * 0.38 + (i % 3) * 3); g.stroke(); } }
      if (s === 'fog') { g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 3; i++) { K.rr(g, x + w * (0.05 + i * 0.12), y + h * (0.2 + i * 0.25), w * 0.6, h * 0.16, h * 0.08); g.fill(); } }
      if (s === 'wind') { g.strokeStyle = 'rgba(40,60,80,.7)'; g.lineWidth = 2; const dir = from === 0 ? -1 : 1; for (let i = 0; i < 3; i++) { const yy = y + h * (0.3 + i * 0.22), x1 = x + w * (0.2 + i * 0.15); g.beginPath(); g.moveTo(x1, yy); g.bezierCurveTo(x1 + w * 0.2, yy - 6, x1 + w * 0.35, yy + 6, x1 + w * 0.5, yy); g.arc(x1 + w * 0.5, yy - 5, 5, 1.57, -1.57, true); g.stroke(); } g.fillStyle = 'rgba(40,60,80,.85)'; g.font = '700 ' + Math.round(Math.min(14, h * 0.32)) + 'px ' + K.colors().font; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(from === 0 ? 'blows toward them' : 'blows toward you', x + w - 8, y + h * 0.5); }
      if (s === 'night') { g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(x + w * 0.8, cy, u * 0.26, 0, 7); g.fill(); g.fillStyle = '#26305a'; g.beginPath(); g.arc(x + w * 0.8 + u * 0.12, cy - u * 0.06, u * 0.24, 0, 7); g.fill(); g.fillStyle = '#fff6cf'; for (let i = 0; i < 14; i++) { const r2 = K.rng('st' + i); g.fillRect(x + r2() * w * 0.7, y + r2() * h, 1.6, 1.6); } }
      if (s === 'snow') { g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(80,100,120,.7)'; g.lineWidth = 1; for (let i = 0; i < 16; i++) { const px = x + (i + 0.5) * w / 16, py = y + h * (0.25 + (i % 3) * 0.25); g.beginPath(); g.arc(px, py, 2.4, 0, 7); g.fill(); g.stroke(); } }
      g.lineWidth = 1;
    }
    // canvas cloth over what is still hidden
    function cloth(g, x, y, w, h, i, a) {
      g.save(); g.globalAlpha = Math.min(1, a * 1.4);
      g.fillStyle = '#b9a47c'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(80,60,30,.22)'; g.lineWidth = 1;
      for (let xx = x; xx < x + w; xx += 4) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
      for (let yy = y; yy < y + h; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
      g.fillStyle = 'rgba(60,40,20,.25)'; g.fillRect(x, y + h - 3, w, 3);
      g.fillStyle = 'rgba(60,40,20,.55)'; g.font = '700 ' + Math.round(Math.min(16, h * 0.42)) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(i === 6 ? 'sky ?' : '?', x + w / 2, y + h / 2 + 1);
      g.restore();
    }
    function strip(g, i) {
      const y0 = Y(30 + i * 10), y1 = Y(20 + i * 10), h = y1 - y0, x = V.fx, w = V.fw, shown = isShown(i);
      g.save(); g.beginPath(); g.rect(x, y0, w, h); g.clip();
      if (shown) {
        const k = riseK(i);
        g.save(); g.translate(0, (1 - k) * h * 0.9); paintGround(g, i, x, y0, w, h); g.restore();
        if (k < 1) { cloth(g, x, y0 - k * h, w, h, i, 1 - k); }
      } else cloth(g, x, y0, w, h, i, 1);
      if (stripTap === i) { g.strokeStyle = K.colors().accent; g.lineWidth = 3; g.strokeRect(x + 1.5, y0 + 1.5, w - 3, h - 3); }
      g.restore();
    }
    const groundNow = i => { const s = G.cfg.field.strips[i]; if (B && B.r) { const fire = B.r.events.find(e => e.k === 'ash' && e.i === i && e.t <= B.pt); const crack = B.r.events.find(e => e.k === 'crack' && e.i === i && e.t <= B.pt); if (fire) return 'ash'; if (crack) return 'river'; } return s.g; };
    function paintGround(g, i, x, y, w, h) {
      const s = G.cfg.field.strips[i], gr = groundNow(i), r = K.rng('g' + i + gr);
      const ink = 'rgba(40,30,20,.5)';
      const base = { meadow: '#9cc27a', road: '#c9b48c', river: '#6aa6cf', hill: '#8fb26a', mud: '#7b6046', forest: '#5d8a4e', sand: '#e6cf98', ice: '#d4e8f2', ash: '#6d6a66' }[gr];
      g.fillStyle = base; g.fillRect(x, y, w, h);
      g.strokeStyle = ink; g.lineWidth = 1;
      if (gr === 'meadow') { g.strokeStyle = 'rgba(50,90,30,.55)'; for (let j = 0; j < 26; j++) { const px = x + r() * w, py = y + 4 + r() * (h - 8); g.beginPath(); g.moveTo(px - 2, py + 2); g.lineTo(px, py - 2); g.lineTo(px + 2, py + 2); g.stroke(); } }
      if (gr === 'road') { g.fillStyle = '#b39c74'; g.fillRect(x, y + h * 0.3, w, h * 0.4); g.strokeStyle = 'rgba(80,60,30,.4)'; for (let j = 0; j < 30; j++) { const px = x + (j + r() * 0.5) * w / 30; g.strokeRect(px, y + h * 0.33 + r() * h * 0.2, w / 40, h * 0.12); } }
      if (gr === 'river') { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.6; for (let j = 0; j < 3; j++) { g.beginPath(); const yy = y + h * (0.25 + j * 0.25); for (let q = 0; q <= 24; q++) g.lineTo(x + q * w / 24, yy + (q % 2 ? -2 : 2)); g.stroke(); } g.fillStyle = '#c9b48c'; g.fillRect(x, y, w, 2); g.fillRect(x, y + h - 2, w, 2); }
      if (gr === 'hill') { g.fillStyle = '#7ea25b'; g.beginPath(); g.moveTo(x, y + h); for (let q = 0; q <= 6; q++) g.quadraticCurveTo(x + (q + 0.5) * w / 6, y + h * 0.05, x + (q + 1) * w / 6, y + h * 0.8); g.lineTo(x + w, y + h); g.fill(); g.strokeStyle = 'rgba(40,60,20,.45)'; g.stroke(); g.beginPath(); for (let q = 0; q < 6; q++) { g.moveTo(x + q * w / 6 + w * 0.05, y + h * 0.7); g.quadraticCurveTo(x + (q + 0.5) * w / 6, y + h * 0.35, x + (q + 1) * w / 6 - w * 0.05, y + h * 0.7); } g.stroke(); }
      if (gr === 'mud') { g.fillStyle = '#5e4632'; for (let j = 0; j < 10; j++) { g.beginPath(); g.ellipse(x + r() * w, y + h * 0.2 + r() * h * 0.6, 6 + r() * 10, 2 + r() * 3, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.25)'; for (let j = 0; j < 8; j++) { g.beginPath(); g.arc(x + r() * w, y + r() * h, 1.5, 0, 7); g.fill(); } }
      if (gr === 'forest') { for (let j = 0; j < 14; j++) { const px = x + (j + 0.3 + r() * 0.4) * w / 14, py = y + h * 0.92, th = h * (0.7 + r() * 0.2); g.fillStyle = '#6b4a2e'; g.fillRect(px - 1.5, py - th * 0.25, 3, th * 0.25); g.fillStyle = j % 2 ? '#3f6d3a' : '#4d7d43'; g.beginPath(); g.moveTo(px, py - th); g.lineTo(px + th * 0.3, py - th * 0.2); g.lineTo(px - th * 0.3, py - th * 0.2); g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,40,15,.6)'; g.stroke(); } }
      if (gr === 'sand') { g.strokeStyle = 'rgba(140,100,50,.45)'; for (let j = 0; j < 4; j++) { g.beginPath(); const yy = y + h * (0.2 + j * 0.2); g.moveTo(x, yy); for (let q = 0; q <= 8; q++) g.quadraticCurveTo(x + (q + 0.5) * w / 8, yy - 4, x + (q + 1) * w / 8, yy); g.stroke(); } }
      if (gr === 'ice') { g.strokeStyle = 'rgba(80,120,150,.55)'; for (let j = 0; j < 7; j++) { let px = x + r() * w, py = y + r() * h; g.beginPath(); g.moveTo(px, py); for (let q = 0; q < 3; q++) { px += (r() - 0.5) * 30; py += (r() - 0.5) * h * 0.6; g.lineTo(px, py); } g.stroke(); } g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, y + h * 0.15, w, 2); }
      if (gr === 'ash') { g.fillStyle = '#4b4845'; for (let j = 0; j < 12; j++) { const px = x + (j + 0.5) * w / 12; g.fillRect(px - 1.5, y + h * 0.5, 3, h * 0.4); } }
      // what stands on it
      if (s.f && !(gr === 'ash' && s.f.k === 'hay')) {
        const fx0 = X((s.f.lane | 0) * 8), cy = y + h / 2;
        feature(g, s.f.k, fx0, cy, h, i);
      }
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, y + h - 1.5, w, 1.5);
      // the name painted on the flat
      g.font = '600 ' + Math.max(11, Math.min(12, h * 0.33)) + 'px ' + K.colors().font; g.textAlign = 'left'; g.textBaseline = 'top';
      const label = Game.GROUND_NAME[gr] + (s.f ? ' · ' + Game.FEAT_NAME[s.f.k] : '');
      g.fillStyle = 'rgba(255,255,255,.72)'; const tw = g.measureText(label).width; K.rr(g, x + 3, y + 2, tw + 8, 15, 4); g.fill();
      g.fillStyle = '#2b2119'; g.fillText(label, x + 7, y + 3.5);
    }
    function feature(g, k, x, y, h, i) {
      const s = h * 0.8;
      g.save(); g.lineWidth = 1.2; g.strokeStyle = '#2b2119';
      if (k === 'gate') {
        const down = B && B.r && B.r.events.some(e => e.k === 'gate' && e.t <= B.pt);
        g.fillStyle = down ? '#8d8172' : '#a39581';
        for (let q = 0; q < 12; q++) { const bx = V.fx + q * V.fw / 12; if (down && q % 3 === 1) continue; g.fillRect(bx, y - s * 0.35, V.fw / 12 - 1, s * (down ? 0.25 : 0.7)); g.strokeRect(bx, y - s * 0.35, V.fw / 12 - 1, s * (down ? 0.25 : 0.7)); }
        if (!down) { g.fillStyle = '#6b4a2e'; g.fillRect(x - s * 0.5, y - s * 0.4, s, s * 0.8); g.strokeRect(x - s * 0.5, y - s * 0.4, s, s * 0.8); g.beginPath(); g.moveTo(x, y - s * 0.4); g.lineTo(x, y + s * 0.4); g.stroke(); }
      } else if (k === 'bear') {
        const awake = B && B.r && B.r.events.some(e => e.k === 'bear' && e.t <= B.pt);
        if (!awake) { art(g, 'bear', x, y + s * 0.45, s * 0.85, 'wild', { nobase: true }); g.fillStyle = '#2b2119'; g.font = '700 12px ' + K.colors().font; g.fillText('z', x + s * 0.55, y - s * 0.45); g.fillText('z', x + s * 0.75, y - s * 0.7); }
      } else if (k === 'bridge') {
        g.fillStyle = '#9b7148'; g.fillRect(x - V.fw / 9, y - h * 0.5, V.fw / 4.5, h); g.strokeRect(x - V.fw / 9, y - h * 0.5, V.fw / 4.5, h);
        g.strokeStyle = 'rgba(40,25,10,.5)'; for (let q = 1; q < 6; q++) { g.beginPath(); g.moveTo(x - V.fw / 9, y - h * 0.5 + q * h / 6); g.lineTo(x + V.fw / 9, y - h * 0.5 + q * h / 6); g.stroke(); }
      } else if (k === 'hives') {
        for (let q = -1; q <= 1; q++) { g.fillStyle = '#d7b65e'; g.beginPath(); g.ellipse(x + q * s * 0.55, y + s * 0.1, s * 0.22, s * 0.3, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + q * s * 0.55 - s * 0.2, y + s * 0.05); g.lineTo(x + q * s * 0.55 + s * 0.2, y + s * 0.05); g.stroke(); }
      } else if (k === 'hay') {
        for (let q = -1; q <= 1; q++) { g.fillStyle = '#e2c467'; g.beginPath(); g.moveTo(x + q * s * 0.6 - s * 0.3, y + s * 0.4); g.quadraticCurveTo(x + q * s * 0.6, y - s * 0.7, x + q * s * 0.6 + s * 0.3, y + s * 0.4); g.closePath(); g.fill(); g.stroke(); }
      } else if (k === 'shrine') {
        g.fillStyle = '#e8e2d2'; g.fillRect(x - s * 0.25, y - s * 0.2, s * 0.5, s * 0.6); g.strokeRect(x - s * 0.25, y - s * 0.2, s * 0.5, s * 0.6);
        g.fillStyle = '#b44a3a'; g.beginPath(); g.moveTo(x - s * 0.4, y - s * 0.2); g.lineTo(x, y - s * 0.55); g.lineTo(x + s * 0.4, y - s * 0.2); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ffd75e'; g.beginPath(); g.arc(x, y + s * 0.05, s * 0.09, 0, 7); g.fill();
      }
      g.restore();
    }
    function camps(g) {
      // the two camps: their tent line at the top, yours at the bottom
      const top = Y(100), mid0 = Y(80), low0 = Y(20), bot = Y(0), nm = G.names;
      g.save();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(V.fx, top, V.fw, mid0 - top);
      g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(V.fx, low0, V.fw, bot - low0);
      const flag = (x, y, paint, right) => { const pc = PAINT[paint]; g.strokeStyle = '#2b2119'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 18); g.stroke(); g.fillStyle = pc.coat; g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + (right ? 13 : -13), y - 14); g.lineTo(x, y - 10); g.closePath(); g.fill(); g.stroke(); if (P.safe) { g.fillStyle = pc.trim; g.beginPath(); g.arc(x + (right ? 5 : -5), y - 14, 2, 0, 7); g.fill(); } };
      flag(V.fx + 12, top + 22, nm[1].paint, true); flag(V.fx + V.fw - 12, bot - 4, nm[0].paint, false);
      g.font = '700 12px ' + K.colors().font; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(43,33,25,.8)'; g.textAlign = 'left'; g.fillText(cap(nm[1].name), V.fx + 30, top + 10);
      g.textAlign = 'right'; g.fillText(cap(nm[0].name === 'you' ? 'You' : nm[0].name), V.fx + V.fw - 30, bot - 12);
      g.restore();
    }
    const paintSide = side => G.names[side].paint;
    function drawDraft(g, col) {
      const d = G.draft, fly0 = {};
      flights.forEach(f => { fly0[f.i] = f; });
      // figures in the camps
      const placed = [];
      d.foe.forEach(i => placed.push([i, 1]));
      (G.cfg.rival ? d.you : d.you.concat(G.phase === 'ready' ? Game.free(d) : [])).forEach(i => placed.push([i, 0]));
      if (G.mode === 'run' && G.cfg.company.length) companyGhosts(g);
      placed.sort((a, b) => campSpot(a[1], a[0])[1] - campSpot(b[1], b[0])[1]).forEach(([i, side]) => {
        const f = fly0[i];
        if (f && f.t < f.dur) return;
        const p = campSpot(side, i);
        art(g, d.pool[i], p[0], p[1], V.s, paintSide(side), { square: side === 1, face: side ? -1 : 1, pattern: P.safe });
        if (P.labels) label(g, Game.DEF[d.pool[i]].label, p[0], p[1] + 9);
      });
      if (G.phase === 'ready' && !flights.length) { rosters(g, col); return; }
      // the tray
      g.save();
      g.fillStyle = col.dark ? '#3b2a1c' : '#7a5434'; K.rr(g, V.tx + 2, V.ty, V.tw - 4, V.th, 8); g.fill();
      g.fillStyle = col.dark ? '#4a3524' : '#8d6440'; for (let r = 0; r < V.rows; r++) { K.rr(g, V.tx + 6, V.ty + 4 + V.ch * (r + 1) - 24, V.tw - 12, 8, 3); g.fill(); }
      g.restore();
      const fr = Game.free(d), w = whoNow();
      d.pool.forEach((u, i) => {
        if (!fr.includes(i) || fly0[i]) return;
        let p = trayPos(i);
        const lifted = i === sel;
        if (lifted && drag) p = [drag.x, drag.y - V.ts * 0.9];
        if (lifted) { g.fillStyle = K.alpha(col.accent, 0.3); g.beginPath(); g.ellipse(trayPos(i)[0], trayPos(i)[1], V.cw * 0.42, V.ts * 0.2, 0, 0, 7); g.fill(); }
        if (i === hintAt) { const beat = 1; g.strokeStyle = K.alpha(col.accent, beat); g.lineWidth = 3; g.beginPath(); g.ellipse(p[0], p[1] - V.ts * 0.4, V.cw * 0.46, V.ts * 0.62, 0, 0, 7); g.stroke(); }
        if (i === cursor && !lifted) { g.strokeStyle = col.accent; g.lineWidth = 2; g.strokeRect(p[0] - V.cw / 2 + 3, p[1] - V.ch * 0.74, V.cw - 6, V.ch - 2); }
        art(g, u, p[0], p[1] - (lifted && !drag ? 8 : 0), V.ts, 'tin', { tilt: 0 });
        label(g, Game.DEF[u].label, trayPos(i)[0], trayPos(i)[1] + 11, lifted ? col.accent : null, V.cw - 4);
      });
      // figures in flight
      flights.forEach(f => {
        const k = f.dur ? K.clamp(f.t / f.dur, 0, 1) : 1, e = 1 - Math.pow(1 - k, 3), x = f.from[0] + (f.to[0] - f.from[0]) * e, y = f.from[1] + (f.to[1] - f.from[1]) * e - Math.sin(k * Math.PI) * 40;
        art(g, d.pool[f.i], x, y, V.s + (V.ts - V.s) * (1 - e), k < 0.5 ? 'tin' : paintSide(f.side), { square: f.side === 1, face: f.side ? -1 : 1, pattern: P.safe });
      });
      if (thinking) { const p = [V.tx + V.tw / 2, V.ty + 14], t = performance.now() / 300; g.fillStyle = col.accent; for (let j = 0; j < 3; j++) { g.globalAlpha = 0.35 + 0.65 * ((Math.floor(t) + j) % 3 === 0 ? 1 : 0.2); g.beginPath(); g.arc(p[0] - 10 + j * 10, p[1], 3, 0, 7); g.fill(); } g.globalAlpha = 1; }
    }
    // the draft is over: both squads, named, where the pool was
    function rosters(g, col) {
      g.save();
      g.fillStyle = col.dark ? '#3b2a1c' : '#7a5434'; K.rr(g, V.tx + 2, V.ty, V.tw - 4, V.th, 8); g.fill();
      const q = sides(), rowH = Math.min(V.th / 2, 120);
      [1, 0].forEach((side, ri) => {
        const list = q[side], n = list.length, perRow = Math.max(1, Math.min(n, Math.floor((V.tw - 12) / 46))), lines = Math.ceil(n / perRow);
        const cw = (V.tw - 12) / perRow, lh = (rowH - 22) / lines, s = Math.max(16, Math.min(lh - 18, cw * 0.8, 56)), top = V.ty + ri * rowH;
        g.font = '600 12px ' + col.font; g.fillStyle = '#f2e6cf'; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(side ? 'Sent to ' + G.names[1].name : (G.names[0].name === 'you' ? 'Yours' : 'Kept for ' + G.names[0].name), V.tx + 10, top + 5);
        list.forEach((u, j) => {
          const x = V.tx + 6 + cw * (j % perRow + 0.5), y = top + 20 + lh * (Math.floor(j / perRow) + 1) - 16;
          art(g, u, x, y, s, paintSide(side), { square: side === 1, face: 1, pattern: P.safe });
          label(g, Game.DEF[u].label, x, y + 9, null, cw - 2);
        });
      });
      g.restore();
    }
    function companyGhosts(g) {
      // the run's veterans, already standing in your camp, with their wounds
      const comp = G.cfg.company, fm = Game.formation(comp);
      fm.forEach(p => { const x = X(p.lane * 8) + (p.row > 1 ? 10 : 0), y = Y(14 - Math.min(p.row, 1) * 7) - (p.row > 1 ? 0 : 0); art(g, comp[p.i], x - 12 + (p.i % 2) * 24, y + 4, V.s * 0.8, paintSide(0), { face: 1, dim: 0.9, pattern: P.safe }); hpBar(g, x - 12 + (p.i % 2) * 24, y - V.s * 0.95, G.cfg.wounds[p.i], 0); });
    }
    function label(g, t, x, y, colr, maxw) {
      g.font = '600 12px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
      let txt = t; if (maxw) while (txt.length > 3 && g.measureText(txt).width > maxw) txt = txt.slice(0, -2) + '.';
      const w = g.measureText(txt).width + 8;
      g.fillStyle = colr || 'rgba(255,250,240,.88)'; K.rr(g, x - w / 2, y - 8, w, 16, 5); g.fill();
      g.fillStyle = colr ? '#fff' : '#2b2119'; g.fillText(txt, x, y + 0.5);
    }
    function hpBar(g, x, y, f, side) {
      const w = V.s * 0.8;
      g.fillStyle = 'rgba(20,15,10,.55)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
      g.fillStyle = side ? '#e8604f' : '#4fb35b'; g.fillRect(x - w / 2, y, w * K.clamp(f, 0, 1), 3);
    }
    function drawBattle(g, col) {
      const r = B.r, fr = r.frames, i = Math.min(fr.length - 1, Math.floor(B.pt / 0.1));
      const order = r.bodies.map((b, k) => k).filter(k => fr[i][k]).sort((a, b) => bodyAt(b)[1] - bodyAt(a)[1] < 0 ? 1 : -1);
      order.sort((a, b) => bodyAt(a)[1] - bodyAt(b)[1]);
      order.forEach(k => {
        const b = r.bodies[k], f = fr[i][k], p = bodyAt(k);
        if (f[3] & 2) return;
        const dead = !(f[3] & 1), side = f[4];
        const paint = side === 2 ? 'wild' : paintSide(side);
        const s = b.u === 'bear' ? V.s * 1.1 : b.u === 'sheep' ? V.s * 0.6 : b.u === 'giant' ? V.s * 1.1 : V.s;
        let tilt = 0, dim = 1;
        if (dead) { const t = B.pt - (B.dead[k] || B.pt); tilt = (side ? -1 : 1) * Math.min(1.45, t * 5); dim = 0.55; }
        const y = p[1] + (b.d && b.d.high ? 0 : 0) - (b.u === 'balloon' ? V.s * 0.6 : 0);
        const hop = !dead && !K.still() && (f[3] & 8) ? Math.abs(Math.sin(B.pt * 14 + k)) * 3 : 0;
        art(g, b.u, p[0], y - hop, s, paint, { square: side === 1, face: side === 1 ? -1 : 1, tilt, dim, pattern: P.safe });
        if (dead) return;
        if (f[2] < f[5]) hpBar(g, p[0], y - s * 1.12, f[2] / f[5], side);
        const tag = f[3] & 4 ? 'z z' : f[3] & 8 ? '!' : f[3] & 16 ? '✶' : f[3] & 256 ? '⛓' : f[3] & 64 ? '☾' : '';
        if (tag) { g.font = '700 12px ' + col.font; g.textAlign = 'center'; g.fillStyle = '#2b2119'; g.fillText(tag, p[0] + s * 0.4, y - s * 1.2); }
        if (P.labels && b.u !== 'sheep') label(g, b.u === 'bear' ? 'Bear' : Game.DEF[b.u].label, p[0], y + 9);
      });
      if (G.phase === 'done') return;
      // the ledger under the table: who stands
      ledger(g, col, fr[i]);
    }
    function ledger(g, col, f) {
      g.save();
      g.fillStyle = col.dark ? '#3b2a1c' : '#7a5434'; K.rr(g, V.tx + 2, V.ty, V.tw - 4, V.th, 8); g.fill();
      const r = B.r, rowH = Math.min(V.th / 2, 96), s = Math.max(18, Math.min(V.ts * 0.8, rowH - 34));
      [1, 0].forEach((side, ri) => {
        const list = r.bodies.map((b, k) => [b, k]).filter(x => x[0].home === side && x[0].u !== 'sheep' && x[0].u !== 'bear');
        const n = list.length, cw = Math.min((V.tw - 16) / Math.max(n, 1), s * 1.25), top = V.ty + ri * rowH, y = top + rowH - 8;
        g.font = '600 12px ' + col.font; g.fillStyle = '#f2e6cf'; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(cap(G.names[side].name === 'you' ? 'You' : G.names[side].name), V.tx + 10, top + 5);
        list.forEach(([b, k], j) => {
          const x = V.tx + V.tw / 2 + (j - (n - 1) / 2) * cw, q = f[k];
          const up = q && (q[3] & 1) && !(q[3] & 2);
          art(g, b.u, x, y, s * 0.8, up ? paintSide(q[4] < 2 ? q[4] : side) : 'tin', { square: side === 1, face: 1, dim: up ? 1 : 0.35, tilt: up ? 0 : 1.2 * (side ? -1 : 1), nobase: !up });
        });
      });
      g.restore();
    }
    function effect(g, e) {
      const k = e.t / e.life;
      if (e.k === 'burst') {
        const r = (5 + Math.min(10, e.r * 0.4)) * (0.6 + k * 0.8);
        g.save(); g.translate(e.x, e.y); g.rotate(e.rot); g.globalAlpha = 1 - k;
        g.fillStyle = '#fbf5e6'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.2;
        g.beginPath(); for (let q = 0; q < 16; q++) { const rr2 = q % 2 ? r * 0.45 : r; const a = q / 16 * 6.283; g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.closePath(); g.fill(); g.stroke();
        g.fillStyle = e.side ? '#e8604f' : '#4f87d6'; [0, 2, 4].forEach(q => { const a = q * 1.1 + 0.3; g.fillRect(Math.cos(a) * r * (1.1 + k), Math.sin(a) * r * (1.1 + k), 3, 2); });
        g.restore();
      } else if (e.k === 'num') {
        g.save(); g.globalAlpha = 1 - k; g.font = '700 12px ' + K.colors().font; g.textAlign = 'center'; g.fillStyle = '#2b2119'; g.strokeStyle = 'rgba(255,250,240,.9)'; g.lineWidth = 3; g.strokeText(e.text, e.x, e.y - k * 14); g.fillText(e.text, e.x, e.y - k * 14); g.restore();
      } else if (e.k === 'shot') {
        const a = bodyAt(e.a), b = bodyAt(e.b); if (!a || !b) return;
        const x = a[0] + (b[0] - a[0]) * k, y = a[1] - V.s * 0.6 + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * (e.u === 'catapult' || e.u === 'fireworks' ? 40 : 10);
        g.save();
        if (e.u === 'catapult') { g.fillStyle = '#6d7276'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
        else if (e.u === 'fireworks') { g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.fillStyle = '#d8473a'; g.fillRect(x - 1, y + 2, 2, 6); }
        else if (e.u === 'slinger') { g.fillStyle = '#8a8f93'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
        else if (e.u === 'falconer') { g.fillStyle = '#7b5a3a'; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x, y - 3); g.lineTo(x + 5, y); g.lineTo(x, y + 1); g.fill(); }
        else { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1; g.strokeStyle = '#2b2119'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - dx / l * 7, y - dy / l * 7); g.lineTo(x, y); g.stroke(); }
        g.restore();
      } else if (e.k === 'boom') {
        const r = e.r * V.fw / 24 * (0.4 + k);
        g.save(); g.globalAlpha = (1 - k) * 0.9; g.fillStyle = '#fbf5e6'; g.strokeStyle = '#2b2119'; g.lineWidth = 1.4;
        g.beginPath(); for (let q = 0; q < 20; q++) { const rr2 = q % 2 ? r * 0.55 : r; const a = q / 20 * 6.283; g.lineTo(e.x + Math.cos(a) * rr2, e.y + Math.sin(a) * rr2 * 0.6); } g.closePath(); g.fill(); g.stroke();
        g.restore();
      }
    }
    F.onTheme(() => draw());

    F.peek = () => ({ G, sel, thinking: !!thinking, B: B ? { pt: B.pt, over: B.over, win: B.r.win, end: B.r.frames.length * 0.1 } : null, phase: G && G.phase,
      tray: i => { const r = C.el.getBoundingClientRect(); const p = trayPos(i); return [r.left + p[0], r.top + p[1] - V.ts * 0.4]; },
      strip: i => { const r = C.el.getBoundingClientRect(); return [r.left + V.fx + V.fw / 2, r.top + (i === 6 ? V.fy / 2 : (Y(20 + i * 10) + Y(30 + i * 10)) / 2)]; },
      free: () => Game.free(G.draft), story: () => !!S, choose: (s, w) => Game.choose(s, w, { tries: 2 }) });

    // ---- go on where it was left
    K.load(STORY_URL).then(() => {
      if (!F.open) return;
      S = window.__enemydraftStory;
      const was = P.game;
      if (was && was.mode && setUp(was.mode, was.key, was.log, was.phase)) return;
      const at = campAt();
      if (!D.state.camp.path.includes(at)) choose(at);
      else { setUp('camp', at); if (D.state.camp.done[at] && nextOf(at).length > 1) mapSheet(); }
    }, () => { if (F.open) setUp('daily', today); });
  }

  Cade.registerWidget({
    name: 'Enemy Draft',
    description: 'Pick the enemy’s squad from a common pool; the leftovers fight for you on a sand table that uncovers itself pick by pick — 51 battles in 6 lands, a run mode, a daily and two players',
    icon: '🛡️',
    tags: 'game,strategy,auto battler,draft,units,roguelike,ai,story,tin soldiers,sand table,campaign,daily,two players',
    open
  });
})();
