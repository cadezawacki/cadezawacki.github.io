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
    return { strips: strips.map(s => (typeof s === 'string' ? { g: s, f: null } : { g: s.g || s[0], f: s.f || (s[1] ? Object.assign({}, s[1]) : null) })), sky: sky || 'clear', from: from | 0 };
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
    const list = squad.map((u, i) => ({ u, i, w: WANT[DEF[u].want] }));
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
    let win = -1, steps = Math.round(CAP / DT);
    for (let n = 1; n <= steps && win < 0; n++) {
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
    const frac = [0, 1].map(s => B.reduce((a, o) => a + (o.side === s && living(o) && o.u !== 'sheep' ? o.hp : 0), 0) / total[s]);
    if (win < 0) win = frac[0] > frac[1] ? 0 : 1;
    const left = [0, 1].map(s => B.filter(o => o.side === s && living(o) && o.u !== 'sheep' && o.u !== 'bear').length);
    // stuck horses and heavy ones: how long they spent in deep ground
    const mvp = B.filter(b => b.side === win && b.side < 2).sort((p, q) => q.dmg - p.dmg || p.k - q.k)[0];
    return { win, t: Math.round(t * 10) / 10, left, frac, notes: Object.values(notes).sort((p, q) => q.w - p.w || (p.key < q.key ? -1 : 1)), mvp: mvp ? { u: mvp.u, side: mvp.side, dmg: Math.round(mvp.dmg) } : null,
      bodies: B.map(b => ({ k: b.k, u: b.u, side: b.side, home: b.home, si: b.si, max: b.max, hp: Math.max(0, b.hp), alive: b.alive, out: b.out })), n0: N0, frames, events, sky, rainedBy, field };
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

  if (NODE) {
    module.exports = { ROSTER, DEF, UNITS, GROUNDS, SKIES, FEATS, makeField, seenField, formation, battle, judge, stripOf, NS, newDraft, free, done, turn, give, squads, rollout, mind, choose, LEVELS, copyDraft };
    return;
  }
})();
