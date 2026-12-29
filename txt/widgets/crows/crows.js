/* Crows: draw your crow's flight, three squares in one stroke; everybody flies at once.
 * Crows that bump into each other swap what they carry, so a rotten egg rammed into the leader
 * can be worth more than a diamond of your own. Bring loot home to your nest.
 * Rules, rivals, boards and the solver need no page: node txt/widgets/crows/crows.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  // =========================================================================
  // The rules. A board is a grid of one-letter cells; crows and things are plain records,
  // so a game is a JSON value that can be kept and played on anywhere.
  // =========================================================================
  //  .  roof   N  nest   T  tree (nobody bumps in it)   C  chimney (lifts you one square further)
  //  #  steeple (no way)   S  scarecrow (no way; next to it you drop what you carry)
  //  A  where you start when not at home · X Y Z  where rival 1, 2, 3 starts
  //  O  pipe (in one, out of the other)   W  wire (sitting on it you see every plan)   L  lantern (light at night)
  const DIRS = [[0, 0], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];   // stay, N, NE, E, SE, S, SW, W, NW
  const VAL = { b: 1, r: 3, d: 6, e: -4 };
  const WIND = { '^': 1, '>': 3, 'v': 5, '<': 7 };
  const HABITS = ['home', 'grab', 'bully', 'copy', 'magpie'];
  const NAMES = { home: 'Nestor', grab: 'Grabby', bully: 'Brute', copy: 'Echo', magpie: 'Magpie' };
  const cheb = (S, a, b) => Math.max(Math.abs(a % S.w - b % S.w), Math.abs(((a / S.w) | 0) - ((b / S.w) | 0)));
  const eucl = (S, a, b) => Math.hypot(a % S.w - b % S.w, ((a / S.w) | 0) - ((b / S.w) | 0));
  const xy = (S, i) => [i % S.w, (i / S.w) | 0];

  // map: rows of letters. 1 … 4 nests (1 is yours) · 5 your second crow · M magpie · K cat · b r d e things
  function build(lv, o) {
    o = o || {};
    const rows = lv.map, h = rows.length, w = rows[0].length, humans = o.humans || 1;
    const S = { id: lv.id || 'x', w, h, t: [], birds: [], items: [], sides: [], nestOf: {}, pipes: [], round: 0, rounds: lv.rounds || 5, keep: lv.keep || 0,
      drop: lv.drop || '', dropN: 0, seed: String(o.seed != null ? o.seed : lv.id || 'x'), wind: lv.wind || '', cat: null, night: !!lv.night, last: null, over: false, nid: 0 };
    const rivals = lv.rivals || [], nests = [], extra = [], starts = {};
    let mag = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || '.', i = y * w + x;
      if (ch >= '1' && ch <= '4') { S.t.push('N'); nests[+ch - 1] = i; }
      else if (VAL[ch]) { S.t.push('.'); S.items.push({ id: S.nid++, k: ch, at: i }); }
      else if (ch === '5') { S.t.push('.'); extra.push(i); }
      else if (ch === 'M') { S.t.push('.'); mag = i; }
      else if (ch === 'A' || ch === 'X' || ch === 'Y' || ch === 'Z') { S.t.push('.'); starts[ch === 'A' ? 0 : ch.charCodeAt(0) - 87] = i; }
      else if (ch === 'K') { S.t.push('.'); S.cat = { at: i, wake: lv.wake || 3 }; }
      else { S.t.push('.TC#SOWL'.indexOf(ch) >= 0 ? ch : '.'); if (ch === 'O') S.pipes.push(i); }
    }
    const n = 1 + rivals.length;
    for (let s = 0; s < n; s++) {
      const human = s < humans;
      S.sides.push({ nest: nests[s], score: 0, bank: '', human, habit: human ? '' : rivals[s - 1] });
      S.nestOf[nests[s]] = s;
      S.birds.push({ side: s, at: starts[s] != null ? starts[s] : nests[s], carry: null });
      if (s === 0) extra.forEach(at => S.birds.push({ side: 0, at, carry: null }));
    }
    if (mag >= 0) { S.sides.push({ nest: -1, score: 0, bank: '', human: false, habit: 'magpie', neutral: true }); S.birds.push({ side: S.sides.length - 1, at: mag, carry: null }); }
    const carry = lv.carry || {};
    Object.keys(carry).forEach(k => { const b = S.birds[+k]; if (b) b.carry = { id: S.nid++, k: carry[k] }; });
    S.plans = think(S);
    return S;
  }
  const blocked = (S, i) => S.t[i] === '#' || S.t[i] === 'S' || (S.cat && S.cat.at === i);
  function nb(S, at, d) {
    if (!d) return at;
    const x = at % S.w + DIRS[d][0], y = ((at / S.w) | 0) + DIRS[d][1];
    if (x < 0 || y < 0 || x >= S.w || y >= S.h) return at;
    const i = y * S.w + x;
    return blocked(S, i) ? at : i;
  }
  const twin = (S, i) => { const k = S.pipes.indexOf(i); return k < 0 ? i : S.pipes[k ^ 1] != null ? S.pipes[k ^ 1] : i; };
  // where one step in direction d ends: { to, via (the chimney or pipe passed), kind }
  function dest(S, at, d, plain) {
    const a = nb(S, at, d);
    if (a === at || plain) return { to: a, via: -1, kind: '' };
    if (S.t[a] === 'C') { const b = nb(S, a, d); return b === a ? { to: a, via: -1, kind: '' } : { to: b, via: a, kind: 'C' }; }
    if (S.t[a] === 'O') { const b = twin(S, a); return b === a ? { to: a, via: -1, kind: '' } : { to: b, via: a, kind: 'O' }; }
    return { to: a, via: -1, kind: '' };
  }
  const catAwake = S => !!S.cat && S.round >= S.cat.wake - 1;
  function scary(S, i) {
    const [x, y] = xy(S, i);
    for (let d = 1; d <= 8; d++) {
      const X = x + DIRS[d][0], Y = y + DIRS[d][1];
      if (X < 0 || Y < 0 || X >= S.w || Y >= S.h) continue;
      const j = Y * S.w + X;
      if (S.t[j] === 'S' && d % 2) return true;                        // the scarecrow's arms reach the four sides
      if (catAwake(S) && S.cat.at === j) return true;                  // an awake cat all around
    }
    return false;
  }
  const windOf = (S, r) => WIND[S.wind[r == null ? S.round : r]] || 0;
  const itemsAt = (S, i) => S.items.filter(it => it.at === i);
  function bestAt(S, i, noEgg) {
    let best = null;
    for (const it of S.items) if (it.at === i && !(noEgg && it.k === 'e') && (!best || VAL[it.k] > VAL[best.k])) best = it;
    return best;
  }
  const snap = S => ({ birds: S.birds.map(b => ({ at: b.at, carry: b.carry ? { id: b.carry.id, k: b.carry.k } : null })), items: S.items.map(it => ({ id: it.id, k: it.k, at: it.at })),
    score: S.sides.map(s => s.score), bank: S.sides.map(s => s.bank), cat: S.cat ? S.cat.at : -1, round: S.round });

  // One step for everybody at once: dirs[i] for bird i. Bumps first, then the scare, the nest, the pick.
  function step(S, dirs, kind) {
    const from = S.birds.map(b => b.at), mv = S.birds.map((b, i) => dest(S, b.at, dirs[i] || 0, kind === 'wind'));
    S.birds.forEach((b, i) => { b.at = mv[i].to; });
    const ev = { kind: kind || 'fly', from, mv, meets: [], drops: [], banks: [], picks: [], scat: [] }, met = {};
    const r = K.rng(S.seed + ':' + S.round + ':' + (kind || 'fly') + ':' + ev.from.join(','));
    const meet = (ids, cell, air) => {
      ids.forEach(i => { met[i] = 1; });
      if (ids.length === 2) {
        const a = S.birds[ids[0]], b = S.birds[ids[1]], t = a.carry; a.carry = b.carry; b.carry = t;
        ev.meets.push({ ids, cell, air, swap: !!(a.carry || b.carry) });
      } else {
        ev.meets.push({ ids, cell, air, swap: false, squabble: true });
        const around = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8].map(d => nb(S, cell, d)).filter(j => j !== cell && S.t[j] !== 'N' && S.t[j] !== 'O'));
        around.sort((p, q) => itemsAt(S, p).length - itemsAt(S, q).length);
        let k = 0;
        ids.forEach(i => { const b = S.birds[i]; if (!b.carry) return; const to = around.length ? around[k++ % around.length] : cell; S.items.push({ id: b.carry.id, k: b.carry.k, at: to }); ev.scat.push({ id: b.carry.id, k: b.carry.k, from: cell, to }); b.carry = null; });
      }
    };
    const by = {};
    S.birds.forEach((b, i) => { if (S.t[b.at] !== 'T') (by[b.at] = by[b.at] || []).push(i); });
    Object.keys(by).forEach(c => { if (by[c].length > 1) meet(by[c], +c, false); });
    for (let i = 0; i < S.birds.length; i++) for (let j = i + 1; j < S.birds.length; j++) {
      if (met[i] || met[j] || mv[i].via >= 0 || mv[j].via >= 0) continue;
      if (from[i] !== mv[i].to && from[i] === mv[j].to && from[j] === mv[i].to && S.t[from[i]] !== 'T' && S.t[from[j]] !== 'T') meet([i, j], -1, true);
    }
    const scared = {};
    S.birds.forEach((b, i) => {
      if (!scary(S, b.at)) return;
      scared[i] = 1;
      if (b.carry) { S.items.push({ id: b.carry.id, k: b.carry.k, at: b.at }); ev.drops.push({ i, id: b.carry.id, k: b.carry.k, at: b.at }); b.carry = null; }
    });
    S.birds.forEach((b, i) => {
      const sd = S.sides[b.side];
      if (b.carry && !sd.neutral && sd.nest === b.at) { const v = VAL[b.carry.k]; sd.score += v; sd.bank = (sd.bank + b.carry.k).slice(-12); ev.banks.push({ i, side: b.side, id: b.carry.id, k: b.carry.k, v }); b.carry = null; }
    });
    const want = {};
    S.birds.forEach((b, i) => { if (!b.carry && !scared[i] && !(S.sides[b.side].nest === b.at)) (want[b.at] = want[b.at] || []).push(i); });
    Object.keys(want).forEach(c => {
      const ids = want[c].sort((p, q) => S.sides[S.birds[p].side].score - S.sides[S.birds[q].side].score || p - q);
      ids.forEach(i => {
        const b = S.birds[i], it = bestAt(S, +c, S.sides[b.side].neutral);
        if (!it) return;
        S.items.splice(S.items.indexOf(it), 1); b.carry = { id: it.id, k: it.k }; ev.picks.push({ i, id: it.id, k: it.k, at: +c });
      });
    });
    return ev;
  }

  // A whole round: three steps with everybody's plan, then the wind, the cat and new things from the sky.
  // plans: { birdIndex: [d, d, d] } for the people; the others fly what they decided at the start of the round (S.plans).
  function play(S, plans) {
    const all = Object.assign({}, S.plans || think(S), plans || {}), snaps = [snap(S)], evs = [];
    S.birds.forEach((b, i) => { if (!all[i]) all[i] = [0, 0, 0]; });
    for (let k = 0; k < 3; k++) { evs.push(step(S, S.birds.map((b, i) => all[i][k] | 0), 'fly')); snaps.push(snap(S)); }
    const wd = windOf(S);
    if (wd) { evs.push(step(S, S.birds.map(() => wd), 'wind')); snaps.push(snap(S)); }
    const end = { kind: 'end', cat: null, drops: [], penalty: [] };
    if (S.cat && catAwake(S)) {
      let tgt = -1, bv = -99;
      S.birds.forEach(b => { const v = (b.carry ? VAL[b.carry.k] : 0) * 10 - cheb(S, b.at, S.cat.at); if (v > bv) { bv = v; tgt = b.at; } });
      const from = S.cat.at; let best = from, bd = cheb(S, from, tgt) + eucl(S, from, tgt) / 10;
      for (let d = 1; d <= 8; d++) {
        const j = nb(S, from, d);
        if (j === from || S.t[j] === 'N' || S.t[j] === 'O' || S.birds.some(b => b.at === j)) continue;
        const v = cheb(S, j, tgt) + eucl(S, j, tgt) / 10;
        if (v < bd - 1e-9) { bd = v; best = j; }
      }
      S.cat.at = best; end.cat = { from, to: best };
    }
    const humanBird = S.birds.findIndex(b => S.sides[b.side].human);
    S.last = humanBird >= 0 && all[humanBird] ? all[humanBird].slice(0, 3) : null;
    S.round++;
    refill(S, end);
    if (S.round >= S.rounds) {
      S.over = true;
      S.birds.forEach((b, i) => { const sd = S.sides[b.side]; if (b.carry && b.carry.k === 'e' && !sd.neutral) { sd.score += VAL.e; end.penalty.push({ i, side: b.side }); } });
    }
    evs.push(end); snaps.push(snap(S));
    S.plans = S.over ? {} : think(S);
    return { snaps, evs, plans: all };
  }
  function refill(S, end) {
    if (S.over) return;
    const r = K.rng(S.seed + ':drop:' + S.round);
    const free = [];
    for (let i = 0; i < S.t.length; i++) if (S.t[i] === '.' || S.t[i] === 'W' || S.t[i] === 'L' || S.t[i] === 'T') if (!S.items.some(it => it.at === i) && !S.birds.some(b => b.at === i) && !(S.cat && S.cat.at === i)) free.push(i);
    r.shuffle(free);
    while (S.items.length < S.keep && S.dropN < S.drop.length && free.length) {
      const k = S.drop[S.dropN++], at = free.pop();
      if (!VAL[k]) continue;
      const it = { id: S.nid++, k, at }; S.items.push(it); end.drops.push({ id: it.id, k, at });
    }
  }

  // ---- the rivals: each decides at the start of a round, by its habit, without knowing yours
  function goal(S, i, at, carry, k) {
    const b = S.birds[i], sd = S.sides[b.side], hab = sd.habit;
    const others = S.birds.map((x, j) => j).filter(j => j !== i && !S.sides[S.birds[j].side].neutral && S.birds[j].side !== b.side);
    const nearestBird = () => { let best = -1, bd = 99; others.forEach(j => { const d = cheb(S, at, S.birds[j].at); if (d < bd) { bd = d; best = j; } }); return best; };
    const leaderBird = () => {
      let best = -1, bv = -1e9;
      others.forEach(j => { const o = S.birds[j], v = S.sides[o.side].score * 10 + (o.carry ? Math.max(0, VAL[o.carry.k]) : 0) * 5 + (S.sides[o.side].human ? 1 : 0) - cheb(S, at, o.at) * 0.1; if (v > bv) { bv = v; best = j; } });
      return best;
    };
    const items = S.items.filter(it => VAL[it.k] > 0);
    const nearestItem = cost => { let best = null, bc = 1e9; items.forEach(it => { const c = cost(it); if (c < bc - 1e-9) { bc = c; best = it; } }); return best; };
    if (hab === 'magpie') {
      if (carry) return { flee: true };
      let best = -1, bv = 0;
      S.birds.forEach((o, j) => { if (j !== i && o.carry && VAL[o.carry.k] >= 3 && VAL[o.carry.k] * 2 - cheb(S, at, o.at) > bv) { bv = VAL[o.carry.k] * 2 - cheb(S, at, o.at); best = j; } });
      if (best >= 0) return { bird: best, at: S.birds[best].at };
      const it = nearestItem(x => cheb(S, at, x.at) * 2 - VAL[x.k]);
      return it ? { item: it.id, at: it.at } : null;
    }
    if (carry && carry.k === 'e') {
      const v = hab === 'bully' || hab === 'home' ? leaderBird() : nearestBird();
      return v >= 0 ? { bird: v, at: S.birds[v].at } : null;
    }
    if (carry) return { nest: true, at: sd.nest };
    if (hab === 'bully') {
      let best = -1, bv = 0;
      others.forEach(j => { const o = S.birds[j]; if (o.carry && VAL[o.carry.k] >= 3) { const v = VAL[o.carry.k] * 3 + S.sides[o.side].score - cheb(S, at, o.at); if (best < 0 || v > bv) { bv = v; best = j; } } });
      if (best >= 0) {
        const o = S.birds[best], home = S.sides[o.side].nest;
        let p = o.at;                                                    // where the victim will be on its way home
        for (let q = 0; q <= k; q++) p = dest(S, p, toward(S, p, home)).to;
        return { bird: best, at: p };
      }
    }
    const it = hab === 'home' ? nearestItem(x => cheb(S, at, x.at) + cheb(S, x.at, sd.nest) - VAL[x.k] * 0.01)
      : nearestItem(x => cheb(S, at, x.at) - VAL[x.k] * 0.35);
    if (it) return { item: it.id, at: it.at };
    return at === sd.nest ? null : { nest: true, at: sd.nest };
  }
  // the plain way from a to b: the step that brings it closest (straight lines first)
  function toward(S, a, b) {
    let best = 0, bd = cheb(S, a, b) * 10 + eucl(S, a, b);
    for (let d = 1; d <= 8; d++) { const j = dest(S, a, d).to; if (j === a) continue; const v = cheb(S, j, b) * 10 + eucl(S, j, b); if (v < bd - 1e-9) { bd = v; best = d; } }
    return best;
  }
  function stepFor(S, i, at, g, carry) {
    if (!g) return 0;
    if (g.flee) {
      let best = 0, bv = -1;
      for (let d = 0; d <= 8; d++) { const j = dest(S, at, d).to; let v = 99; S.birds.forEach((o, q) => { if (q !== i) v = Math.min(v, cheb(S, j, o.at)); }); v -= S.items.some(it => it.at === j) ? 0.5 : 0; if (v > bv) { bv = v; best = d; } }
      return best;
    }
    let best = 0, bd = 1e9;
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 8], sh = i % 8;
    for (let q = 0; q < 9; q++) {
      const d = q === 0 ? 0 : order[1 + ((q - 1 + sh) % 8)], m = dest(S, at, d), j = m.to;
      if (d && j === at) continue;
      let v = cheb(S, j, g.at) * 10 + eucl(S, j, g.at);
      if (!carry && j !== g.at && S.items.some(it => it.at === j && it.k === 'e')) v += 25;      // an empty beak steps around eggs
      if (carry && VAL[carry.k] > 0 && scary(S, j)) v += 25;
      if (S.t[j] === 'N' && S.nestOf[j] !== S.birds[i].side && j !== g.at) v += 3;
      if (carry && carry.k === 'e' && j === S.sides[S.birds[i].side].nest) v += 40;          // nobody brings an egg home
      if (!d) v += 0.5;
      if (v < bd - 1e-9) { bd = v; best = d; }
    }
    return best;
  }
  function planOf(S, i) {
    const b = S.birds[i], sd = S.sides[b.side];
    if (sd.habit === 'copy' && S.last) return S.last.slice(0, 3);
    let at = b.at, carry = b.carry;
    const dirs = [], goals = [];
    const gone = {};
    for (let k = 0; k < 3; k++) {
      const g = goal(Object.assign({}, S, { items: S.items.filter(it => !gone[it.id]) }), i, at, carry, k);
      goals.push(g);
      const d = stepFor(S, i, at, g, carry);
      dirs.push(d);
      at = dest(S, at, d).to;
      if (carry && at === sd.nest && !sd.neutral) carry = null;
      else if (!carry) { const it = S.items.find(x => x.at === at && !gone[x.id] && !(sd.neutral && x.k === 'e') && VAL[x.k] === Math.max(...S.items.filter(y => y.at === at && !gone[y.id]).map(y => VAL[y.k]))); if (it) { carry = it; gone[it.id] = 1; } }
    }
    return dirs;
  }
  function think(S) {
    const out = {};
    S.birds.forEach((b, i) => { if (!S.sides[b.side].human) out[i] = planOf(S, i); });
    return out;
  }
  // what a rival wants first (for its look and its bubble)
  function wish(S, i) { const b = S.birds[i]; return goal(S, i, b.at, b.carry, 0); }
  // the cells a plan flies over, step by step, on its own
  function path(S, at, dirs) { const out = []; for (const d of dirs) { const m = dest(S, at, d); out.push(m); at = m.to; } return out; }

  const copy = S => JSON.parse(JSON.stringify(S));
  const humanBirds = S => S.birds.map((b, i) => i).filter(i => S.sides[S.birds[i].side].human);
  function standing(S) {                                                  // → { win, mine, best (rival), place }
    const mine = S.sides[0].score;
    let best = -1e9;
    S.sides.forEach((sd, s) => { if (s && !sd.neutral) best = Math.max(best, sd.score); });
    return { mine, best, win: mine > best };
  }
  function stars(lv, S) {
    const st = standing(S);
    if (!st.win) return 0;
    const t = lv.s || [99, 99];
    return st.mine >= t[1] ? 3 : st.mine >= t[0] ? 2 : 1;
  }

  // ---- a strong player, for the stars and the tests: beam search over our own plans, round by round
  function plansFor(S, i) {                                               // all different flights of one crow
    const seen = {}, out = [];
    for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) for (let c = 0; c < 9; c++) {
      const p = path(S, S.birds[i].at, [a, b, c]), key = p.map(m => m.to).join(',');
      if (!seen[key]) { seen[key] = 1; out.push([a, b, c]); }
    }
    return out;
  }
  function value(S) {
    const st = standing(S);
    let v = st.mine * 3 - st.best * 1.5 + (st.win ? 2 : 0);
    S.birds.forEach(b => {
      if (!b.carry) return;
      const sd = S.sides[b.side], x = VAL[b.carry.k], far = sd.neutral ? 9 : cheb(S, b.at, sd.nest);
      if (b.side === 0) v += x > 0 ? x * (2.2 - far * 0.25) : x * 2.5;
      else if (!sd.neutral) v -= x > 0 ? x * (1 - far * 0.12) : 0;
    });
    return v;
  }
  function solve(lv, o) {
    o = o || {};
    const width = o.width || 6;
    let beam = [{ S: build(lv), sol: [] }];
    while (!beam[0].S.over) {
      const next = [];
      for (const n of beam) {
        const mine = humanBirds(n.S);
        let options;
        if (mine.length === 1) options = plansFor(n.S, mine[0]).map(p => ({ [mine[0]]: p }));
        else {                                                            // two crows: each one's best few, then the pairs
          const lists = mine.map(i => plansFor(n.S, i).map(p => { const T = copy(n.S); play(T, { [i]: p }); return { p, v: value(T) }; }).sort((a, b) => b.v - a.v).slice(0, o.pair || 14));
          options = [];
          lists[0].forEach(a => lists[1].forEach(b => options.push({ [mine[0]]: a.p, [mine[1]]: b.p })));
        }
        for (const pl of options) { const T = copy(n.S); play(T, pl); next.push({ S: T, sol: n.sol.concat([mine.map(i => pl[i].join('')).join('')]), v: T.over ? (standing(T).win ? 1000 : 0) + T.sides[0].score * 10 - standing(T).best : value(T) }); }
      }
      next.sort((a, b) => b.v - a.v);
      const seen = {};
      beam = next.filter(n => { const k = JSON.stringify(snap(n.S)); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, width);
    }
    const best = beam[0];
    return { sol: best.sol, score: best.S.sides[0].score, win: standing(best.S).win, rival: standing(best.S).best };
  }
  // plays stored moves through the real rules
  function replay(lv, sol) {
    const S = build(lv), mine = humanBirds(S);
    for (const r of sol) { if (S.over) break; const pl = {}; mine.forEach((i, k) => { pl[i] = r.slice(k * 3, k * 3 + 3).split('').map(Number); }); play(S, pl); }
    return S;
  }
  // =========================================================================
  // The boards: each one brings one new thing. s: the loot for two and three stars (from the solver),
  // sol: a winning flight for each round (tests). show: how much of the rivals' plans is shown at least.
  // =========================================================================
  const LEVELS = [
    { id: 'l1', name: 'First flight', rivals: ['home'], rounds: 3, show: 3, coach: 'draw', map: [
      '....2',
      '..r..',
      '.....',
      '.d.b.',
      '1....'] },
    { id: 'l2', name: 'Bump', rivals: ['grab'], rounds: 3, show: 3, carry: { 1: 'd' }, coach: 'bump', map: [
      'X...b',
      '.....',
      '.....',
      'b....',
      '1...2'] },
    { id: 'l3', name: 'Rotten egg', rivals: ['home'], rounds: 3, show: 3, carry: { 0: 'e' }, coach: 'egg', map: [
      '....2',
      '.....',
      '.r...',
      '.....',
      '1...b'] },
    { id: 'l4', name: 'Three’s a crowd', rivals: ['home', 'grab'], rounds: 4, show: 2, keep: 3, drop: 'brbrdb', map: [
      '3...2',
      '.b...',
      '...r.',
      '.d...',
      '1...b'] },
    { id: 'l5', name: 'Full house', rivals: ['home', 'grab', 'grab'], rounds: 5, keep: 4, drop: 'brbdrbebrd', map: [
      '3...2',
      '..b..',
      '.r.d.',
      '..e..',
      '1...4'] },
    { id: 'l6', name: 'Brute', rivals: ['bully', 'home'], rounds: 4, keep: 3, drop: 'brdbrb', coach: 'bully', map: [
      '3...2',
      '.....',
      '.d.r.',
      '.....',
      '1.b..'] },
    { id: 'l7', name: 'Echo', rivals: ['copy', 'grab'], rounds: 4, keep: 3, drop: 'rbdbrb', coach: 'copy', map: [
      '3...2',
      '..r..',
      '.b.d.',
      '.....',
      '1...b'] },
    { id: 'l8', name: 'Keep away', rivals: ['bully', 'grab', 'home'], rounds: 4, carry: { 0: 'd' }, keep: 3, drop: 'bbrbe', map: [
      '3...2',
      '.r...',
      '..A.b',
      '.....',
      '1...4'] },
    { id: 'l9', name: 'Egg relay', rivals: ['home', 'grab', 'bully'], rounds: 4, carry: { 0: 'e' }, keep: 3, drop: 'ebrbd', map: [
      '3...2',
      '..d..',
      '.....',
      '...e.',
      '1...4'] },
    { id: 'l10', name: 'Tree', rivals: ['bully', 'grab', 'home'], rounds: 5, keep: 3, drop: 'brdbrbe', coach: 'tree', map: [
      '3...2',
      '.T.b.',
      '..d..',
      '.r.T.',
      '1...4'] },
    { id: 'l11', name: 'Chimneys', rivals: ['grab', 'home', 'grab'], rounds: 5, keep: 4, drop: 'brdbrbeb', coach: 'chimney', map: [
      '3...2',
      '.C..b',
      '..d..',
      'r..C.',
      '1...4'] },
    { id: 'l12', name: 'Wind', rivals: ['home', 'grab', 'bully'], rounds: 5, keep: 3, drop: 'brdbrb', wind: '>>v<^', coach: 'wind', map: [
      '3...2',
      '..b..',
      '.d.r.',
      '.....',
      '1...4'] },
    { id: 'l13', name: 'Scarecrow', rivals: ['grab', 'bully', 'home'], rounds: 5, keep: 3, drop: 'rbdbrbe', coach: 'scare', map: [
      '3...2',
      '.r...',
      '..S..',
      '...d.',
      '1...4'] },
    { id: 'l14', name: 'Pipes', rivals: ['home', 'grab', 'grab'], rounds: 5, keep: 3, drop: 'brdbrbd', coach: 'pipe', map: [
      '3...2',
      'O..d.',
      '.....',
      '.b..O',
      '1...4'] },
    { id: 'l15', name: 'Wires', rivals: ['bully', 'grab', 'home'], rounds: 5, keep: 3, hide: true, drop: 'brdbrbe', coach: 'wire', map: [
      '3...2',
      '.WWW.',
      '..d..',
      '.r..b',
      '1...4'] },
    { id: 'l16', name: 'The cat', rivals: ['grab', 'home', 'bully'], rounds: 5, keep: 3, drop: 'brdrbd', wake: 3, coach: 'cat', map: [
      '3...2',
      '..b..',
      '.dK..',
      '...r.',
      '1...4'] },
    { id: 'l17', name: 'Magpie', rivals: ['home', 'grab'], rounds: 5, keep: 3, drop: 'drbrdb', coach: 'magpie', map: [
      '3...2',
      '..M..',
      '.d.b.',
      '..r..',
      '1....'] },
    { id: 'l18', name: 'Night', rivals: ['grab', 'home', 'bully'], rounds: 5, night: true, keep: 3, drop: 'brdbre', coach: 'night', map: [
      '3...2',
      '.L.b.',
      '..d..',
      '.r.L.',
      '1...4'] },
    { id: 'l19', name: 'Two crows', rivals: ['grab', 'home'], rounds: 4, keep: 3, drop: 'brdbrb', coach: 'two', map: [
      '3...2',
      '..b..',
      '5d.r.',
      '.....',
      '1...b'] },
    { id: 'l20', name: 'Pincer', rivals: ['grab', 'grab', 'home'], rounds: 5, carry: { 2: 'd' }, keep: 3, drop: 'brbrd', map: [
      '3...2',
      '.....',
      '..X..',
      '5...b',
      '1...4'] },
    { id: 'l21', name: 'Rooftops', rivals: ['grab', 'bully', 'home'], rounds: 5, keep: 4, drop: 'brdbrbedr', map: [
      '3....2',
      '.b..T.',
      '..d#..',
      '..#r..',
      '.T..b.',
      '1....4'] },
    { id: 'l22', name: 'Updraft', rivals: ['home', 'bully', 'grab'], rounds: 5, keep: 4, drop: 'drbrebdb', map: [
      '3....2',
      '..C...',
      '.b..d.',
      '.r..e.',
      '...C..',
      '1....4'] },
    { id: 'l23', name: 'Gale', rivals: ['grab', 'copy', 'bully'], rounds: 5, keep: 4, drop: 'rbdbrebd', wind: '<v>^v', map: [
      '3....2',
      '...b..',
      '.d..r.',
      '..T...',
      '.e..b.',
      '1....4'] },
    { id: 'l24', name: 'Fields', rivals: ['bully', 'grab', 'bully'], rounds: 5, keep: 4, drop: 'brdbrbdre', map: [
      '3....2',
      '.r....',
      '..S.d.',
      '.d.S..',
      '....b.',
      '1....4'] },
    { id: 'l25', name: 'Plumbing', rivals: ['grab', 'grab', 'bully'], rounds: 5, keep: 4, drop: 'drbrdbeb', map: [
      '3....2',
      '.O..b.',
      '..d...',
      '...r..',
      '.e..O.',
      '1....4'] },
    { id: 'l26', name: 'Cat nap', rivals: ['home', 'grab', 'copy'], rounds: 6, keep: 4, drop: 'rbdbrdbe', wake: 3, map: [
      '3....2',
      '...b..',
      '.r..d.',
      '..K...',
      '.d..b.',
      '1....4'] },
    { id: 'l27', name: 'Thieves', rivals: ['bully', 'bully'], rounds: 6, keep: 4, drop: 'drdbrbd', map: [
      '3....2',
      '...M..',
      '.d....',
      '...r..',
      '.b..e.',
      '1.....'] },
    { id: 'l28', name: 'Blackout', rivals: ['grab', 'bully', 'copy'], rounds: 6, night: true, keep: 4, drop: 'drbrebd', map: [
      '3....2',
      '.L..b.',
      '..d...',
      '...r..',
      '.e..L.',
      '1....4'] },
    { id: 'l29', name: 'Flock', rivals: ['bully', 'grab', 'bully'], rounds: 6, keep: 4, drop: 'drbrdebd', map: [
      '3....2',
      '..b...',
      '5.d.r.',
      '..T...',
      '.e..d.',
      '1....4'] },
    { id: 'l30', name: 'Everything', rivals: ['bully', 'bully', 'grab'], rounds: 6, keep: 4, drop: 'drebdrbd', wind: '.>.<.v', wake: 4, map: [
      '3....2',
      '.C..b.',
      '..d.K.',
      '.r..T.',
      '5..e..',
      '1....4'] }
  ];
  // the solver's flights and the loot for two and three stars (made by tune.js)
  const TUNE = { l1: { s: [5, 7], sol: '262 246 077' }, l2: { s: [5, 7], sol: '226 615 000' }, l3: { s: [2, 3], sol: '102 366 015' }, l4: { s: [9, 13], sol: '261 362 367 026' }, l5: { s: [8, 12], sol: '222 267 656 023 166' }, l6: { s: [8, 12], sol: '125 602 236 166' }, l7: { s: [5, 7], sol: '221 246 667 026' }, l8: { s: [6, 9], sol: '661 225 661 111' }, l9: { s: [8, 12], sol: '222 266 663 267' }, l10: { s: [11, 15], sol: '226 611 365 234 777' }, l11: { s: [8, 11], sol: '124 166 152 156 136' }, l12: { s: [9, 13], sol: '126 006 328 067 000' }, l13: { s: [8, 11], sol: '023 672 626 233 677' }, l14: { s: [9, 13], sol: '262 477 224 086 006' }, l15: { s: [8, 12], sol: '226 624 167 002 244' }, l16: { s: [7, 10], sol: '120 561 524 377 700' }, l17: { s: [11, 15], sol: '001 471 025 611 046' }, l18: { s: [11, 15], sol: '261 146 220 657 026' }, l19: { s: [11, 16], sol: '122356 566232 247667 711037' }, l20: { s: [9, 13], sol: '002002 416004 071166 155257 000000' }, l21: { s: [11, 15], sol: '012 226 656 114 637' }, l22: { s: [7, 10], sol: '125 612 246 672 006' }, l23: { s: [11, 15], sol: '322 567 153 184 066' }, l24: { s: [13, 18], sol: '126 511 046 236 007' }, l25: { s: [6, 9], sol: '322 146 767 223 676' }, l26: { s: [11, 15], sol: '011 462 478 052 266 000' }, l27: { s: [11, 16], sol: '001 146 026 261 256 000' }, l28: { s: [6, 9], sol: '111 246 563 226 586 100' }, l29: { s: [17, 24], sol: '032245 225661 676146 721123 603661 570305' }, l30: { s: [13, 18], sol: '123256 548151 760118 161445 121072 565750' } };
  LEVELS.forEach(l => { const t = TUNE[l.id]; if (t) { l.s = t.s; l.sol = t.sol.split(' '); } });

  // ---- a board of chance, for the daily and the free game
  function gen(seed, o) {
    o = o || {};
    const r = K.rng('crows-gen:' + seed), n = r() < 0.5 ? 5 : 6, rows = [];
    for (let y = 0; y < n; y++) rows.push(Array(n).fill('.'));
    rows[n - 1][0] = '1'; rows[0][n - 1] = '2'; rows[0][0] = '3'; rows[n - 1][n - 1] = '4';
    const free = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (rows[y][x] === '.' && !(x <= 1 && y >= n - 2) && !(x >= n - 2 && y <= 1) && !(x <= 1 && y <= 1) && !(x >= n - 2 && y >= n - 2)) free.push([x, y]);
    const inner = r.shuffle(free.slice()), put = ch => { const c = inner.pop(); if (c) rows[c[1]][c[0]] = ch; return c; };
    const twist = o.twist || r.pick(['', 'T', 'C', 'wind', 'S', 'O', 'K', 'M', 'night', 'W']);
    const lv = { id: 'g:' + seed, name: o.name || 'Free game', rivals: [], rounds: 5, keep: 4, drop: '' };
    for (let k = 0; k < 3; k++) lv.rivals.push(r.pick(['home', 'grab', 'grab', 'bully', 'copy']));
    if (twist === 'T' || twist === 'C' || twist === 'S') { put(twist); put(twist); }
    else if (twist === 'O') { put('O'); put('O'); }
    else if (twist === 'K') { put('K'); lv.wake = 2 + r.int(2); }
    else if (twist === 'M') { put('M'); }
    else if (twist === 'night') { lv.night = true; put('L'); put('L'); }
    else if (twist === 'W') { const y = 1 + r.int(n - 2); for (let x = 1; x < n - 1; x++) if (rows[y][x] === '.') rows[y][x] = 'W'; }
    else if (twist === 'wind') lv.wind = Array.from({ length: 5 }, () => r.pick(['.', '^', '>', 'v', '<'])).join('');
    ['d', 'r', 'b', 'b', 'e'].forEach(put);
    const bag = 'bbbbrrrdde';
    for (let k = 0; k < 12; k++) lv.drop += bag[r.int(bag.length)];
    lv.map = rows.map(x => x.join(''));
    lv.twist = twist;
    return lv;
  }
  const dailyLevel = day => gen('day:' + day, { name: 'Daily' });

  // =========================================================================
  // What is kept on all devices: stars per board, the dailies, the best free game
  // =========================================================================
  const IDS = {};
  LEVELS.forEach((l, i) => { IDS[l.id] = i; });
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { v: 2, st: {}, d: {}, free: 0 };
    if (raw.st && typeof raw.st === 'object') Object.keys(raw.st).forEach(k => { const v = Math.floor(raw.st[k]); if (IDS[k] != null && v >= 1 && v <= 3) o.st[k] = v; });
    if (raw.v === 2 && raw.d && typeof raw.d === 'object') Object.keys(raw.d).forEach(k => { const v = Math.floor(raw.d[k]); if (/^\d{4}-\d\d-\d\d$/.test(k) && v > -100 && v < 1000) o.d[k] = v; });
    const f = Math.floor(raw.free);
    if (raw.v === 2 && f > 0 && f < 1000) o.free = f;
    return o;
  }
  function merge(a, b) {
    a = clean(a); b = clean(b);
    const o = clean({});
    ['st', 'd'].forEach(f => { o[f] = Object.assign({}, a[f]); Object.keys(b[f]).forEach(k => { o[f][k] = o[f][k] == null ? b[f][k] : Math.max(o[f][k], b[f][k]); }); });
    o.free = Math.max(a.free, b.free);
    return o;
  }
  const unlocked = st => { let n = 0; while (n < LEVELS.length && st[LEVELS[n].id]) n++; return Math.min(LEVELS.length - 1, n); };   // the first board not won yet
  // a kept game: whatever it is, a game that can go on, or nothing
  function cleanGame(g) {
    try {
      if (!g || typeof g !== 'object' || g.v !== 2 || !g.S || typeof g.S !== 'object') return null;
      const S = g.S;
      if (!Array.isArray(S.t) || !Array.isArray(S.birds) || !Array.isArray(S.items) || !Array.isArray(S.sides) || S.t.length !== S.w * S.h || !(S.w >= 4 && S.w <= 8 && S.h >= 4 && S.h <= 8)) return null;
      if (S.sides.length < 1 || S.sides.length > 6 || S.birds.some(b => !b || !(b.at >= 0 && b.at < S.t.length) || !(b.side >= 0 && b.side < S.sides.length) || (b.carry && !VAL[b.carry.k]))) return null;
      if (S.items.some(it => !it || !VAL[it.k] || !(it.at >= 0 && it.at < S.t.length))) return null;
      if (S.over || !(S.round >= 0 && S.round < S.rounds)) return null;
      if (g.mode === 'level' && LEVELS[g.idx] == null) return null;
      if (g.mode !== 'level' && g.mode !== 'daily' && g.mode !== 'free') return null;
      if (!S.plans || typeof S.plans !== 'object') S.plans = think(S);
      return { v: 2, mode: g.mode, idx: g.idx | 0, day: typeof g.day === 'string' ? g.day : '', lv: g.lv && Array.isArray(g.lv.map) ? g.lv : null, S };
    } catch (e) { return null; }
  }

  const Game = { DIRS, VAL, HABITS, NAMES, LEVELS, build, step, play, think, planOf, wish, path, dest, scary, solve, replay, standing, stars, snap, copy, humanBirds, plansFor, gen, dailyLevel, clean, merge, unlocked, cleanGame, catAwake, windOf, cheb };
  if (NODE) { module.exports = Game; return; }
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // The page
  // =========================================================================
  Cade.loadCSS('crows.css');
  const ID = 'crows';
  const COL = ['#f4b942', '#3fc6b5', '#f07390', '#93b1ff'], MAG = '#eef2f8', SHAPES = ['circle', 'triangle', 'square', 'hex'];
  const INK = '#0c0b13', SHEEN = '#55689f';
  const PARTY = ['Gold', 'Teal', 'Rose', 'Sky'];
  const COACH = {
    draw: 'Drag from your crow to fly',
    home: 'Fly it home to your nest',
    bump: 'Fly into a crow to swap beaks',
    egg: 'Ram your rotten egg into a rival',
    bully: 'Brute hunts whoever carries the best',
    copy: 'Echo copies your last flight',
    tree: 'Nobody bumps you in a tree',
    chimney: 'Chimneys lift you one square further',
    wind: 'The wind pushes everybody after each round',
    scare: 'Next to the scarecrow you drop things',
    pipe: 'In one pipe, out of the other',
    wire: 'Sit on a wire to see their flights',
    cat: 'The cat wakes up in round three',
    magpie: 'The magpie steals from the richest beak',
    night: 'Lanterns show what lies in the dark',
    two: 'Draw a flight for each of your crows'
  };
  const HELP = `<p><b>Drag from your crow</b> up to three squares and let go: everybody flies at once. Rest your finger to wait a square; let go beside the board to take it back. Keys: Q W E A D Z X C, S waits, Enter flies.</p>
    <p>Land on loot to pick it up, bring it home to your nest: button 1, ring 3, diamond 6, rotten egg −4.</p>
    <p>Crows that bump into each other <b>swap what they carry</b>. Three at once drop everything.</p>
    <p>A bubble shows what each rival wants, a dashed trail where it flies. Each one has a habit.</p>
    <p>Most loot after the last round wins. An egg still in your beak at the end costs 4.</p>`;

  function open() {
    const today = K.dayKey();
    const F = K.panel({
      id: ID, title: 'Council of Crows', game: true, sound: true, size: [560, 760], cls: 'cr',
      html: `<div class="cr-top"><b class="cr-name"></b><span class="cr-pips" aria-label="Rounds"></span><span class="cr-hint" aria-hidden="true"></span></div>
        <div class="ck-stage cr-stage"><canvas class="ck-hold" role="img" aria-label="The rooftops"></canvas></div>`,
      head: [{ id: 'levels', icon: 'grid', title: 'Boards', run: () => boards() }, { id: 'gear', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: D.state.d[today] != null ? 'Daily (best ' + D.state.d[today] + ')' : 'Daily', icon: 'calendar', run: () => startDaily() },
        { label: 'Free game', icon: 'dice', run: () => startFree() },
        { label: 'Start this board again', icon: 'undo', off: !G || !!anim, run: () => again() }],
      help: HELP,
      layout: () => layout(), save: () => save(),
      back: () => { if (draft && draft.cells.length) { draft = null; draw(); return true; } return false; },
      keys
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => {});
    const P = K.prefs(ID, { diff: 1, fast: 0, players: 1, cur: null, game: null });
    if (P.game) P.set('game', null);                                  // a game of the old version: let go
    const C = F.canvas(F.q('canvas')), L = F.loop(tick, false), stage = F.q('.cr-stage');
    let FONT = K.colors().font;
    let G = null, lay = null, bg = null, bgKey = '', draft = null, anim = null, fx = [], idle = 0, streak = 0, endT = 0, shake = 0;
    const face = {};

    // ================================================================ games
    function setUp(mode, lv, o) {
      o = o || {};
      F.unsheet(); F.stop(endT); coachDone();
      const humans = mode === 'free' ? K.clamp(P.players | 0, 1, 4) : 1;
      const S = o.S || Game.build(lv, { humans, seed: o.seed });
      G = { mode, lv, idx: o.idx == null ? -1 : o.idx, day: o.day || '', S, plans: {}, done: false };
      draft = null; anim = null; fx = []; streak = 0; bgKey = '';
      Object.keys(face).forEach(k => delete face[k]);
      S.birds.forEach((b, i) => { face[i] = b.at % S.w < S.w / 2 ? 1 : -1; });
      lookAround();
      layout(); top(); save();
      coachNow();
      kick();
    }
    function startLevel(i) { i = K.clamp(i | 0, 0, LEVELS.length - 1); setUp('level', LEVELS[i], { idx: i }); }
    function startDaily() { setUp('daily', Game.dailyLevel(today), { day: today }); }
    function startFree() { const lv = Game.gen('free:' + Date.now().toString(36)); setUp('free', lv); }
    function again() { if (!G) return; if (G.mode === 'level') startLevel(G.idx); else if (G.mode === 'daily') startDaily(); else setUp('free', G.lv); }
    function save() {
      if (!G || G.done || G.S.over) { P.set('cur', null); return; }
      P.set('cur', { v: 2, mode: G.mode, idx: G.idx, day: G.day, lv: G.mode === 'free' ? G.lv : null, S: G.S });
    }
    const mine = () => Game.humanBirds(G.S);
    const drawer = () => mine().find(i => !G.plans[i]);                // whose flight is drawn now
    const showN = () => {
      const S = G.S;
      if (mine().some(i => S.t[S.birds[i].at] === 'W')) return 3;
      if (G.lv.hide) return 0;
      return Math.max(G.lv.show || 0, [3, 1, 0][K.clamp(P.diff | 0, 0, 2)]);
    };
    function lookAround() { const S = G.S; S.birds.forEach((b, i) => { const p = S.plans[i]; if (p) { const d = p.find(x => x) || 0; if (d && Game.DIRS[d][0]) face[i] = Game.DIRS[d][0] > 0 ? 1 : -1; } }); }
    function coachNow() {
      if (G.mode !== 'level') return;
      const c = G.lv.coach;
      if (c && COACH[c]) coach(COACH[c], c);
    }
    // the kit's line of help; on a wide screen it is shown beside the board instead of over it
    function coach(text, key) { F.coach(text, key, { at: 'top' }); hintSync(); }
    function hintSync() { const c = F.q('.ck-coach'); F.q('.cr-hint').textContent = c ? c.textContent : ''; }
    function coachDone() { F.coach.done(); hintSync(); }
    function top() {
      const S = G.S;
      F.q('.cr-name').textContent = G.mode === 'level' ? (G.idx + 1) + ' · ' + G.lv.name : G.mode === 'daily' ? 'Daily' : G.S.sides.filter(s => s.human).length > 1 ? 'Party' : 'Free game';
      const r = Math.min(S.round, S.rounds - 1);
      F.q('.cr-pips').innerHTML = Array.from({ length: S.rounds }, (x, k) => '<i class="' + (k < S.round ? 'done' : k === r && !S.over ? 'now' : '') + '"></i>').join('');
      F.q('.cr-pips').setAttribute('aria-label', 'Round ' + (r + 1) + ' of ' + S.rounds);
    }

    // ================================================================ drawing a flight with the finger
    function cellAt(x, y, near) {                                      // near: only close to the middle of a square (a diagonal stroke passes the corners)
      if (!lay) return -1;
      const S = G.S, fx = (x - lay.ox) / lay.cs, fy = (y - lay.oy) / lay.cs, cx = Math.floor(fx), cy = Math.floor(fy);
      if (cx < 0 || cy < 0 || cx >= S.w || cy >= S.h) return -1;
      if (near && Math.hypot(fx - cx - 0.5, fy - cy - 0.5) > 0.4) return -1;
      return cy * S.w + cx;
    }
    function birdAt(i) { const S = G.S; return mine().find(b => S.birds[b].at === i && !G.plans[b]); }
    function extend(c) {                                               // the finger is over square c: one step more
      const S = G.S, d = draft, end = d.cells.length ? d.cells[d.cells.length - 1].to : S.birds[d.bird].at;
      if (c < 0 || c === end) return;
      const last = d.cells[d.cells.length - 1];
      if (last && c === last.via) return;
      if (d.cells.length >= 3 || Game.cheb(S, c, end) !== 1) return;
      const dx = c % S.w - end % S.w, dy = ((c / S.w) | 0) - ((end / S.w) | 0);
      const dir = Game.DIRS.findIndex(v => v[0] === dx && v[1] === dy);
      const m = Game.dest(S, end, dir);
      if (m.to === end) return;
      d.cells.push({ d: dir, to: m.to, via: m.via, kind: m.kind });
      d.still = 0;
      if (dx) face[d.bird] = dx > 0 ? 1 : -1;
      F.play('tick', { up: d.cells.length * 3, loud: 0.7 });
    }
    function wait() {                                                  // the finger rests on the end of the flight: a step in place
      const S = G.S, d = draft, end = d.cells.length ? d.cells[d.cells.length - 1].to : S.birds[d.bird].at;
      if (d.cells.length >= 3 || cellAt(d.fx, d.fy, true) !== end) return;
      d.cells.push({ d: 0, to: end, via: -1, kind: 'wait' }); d.still = 0;
      F.play('tock', { loud: 0.6 });
    }
    function along(x0, y0, x1, y1) {                                   // a fast finger: every cell on the way
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (lay.cs * 0.12)));
      for (let k = 1; k <= n; k++) extend(cellAt(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, true));
    }
    let lastPt = null;
    K.drag(C.el, {
      down(p) {
        if (!G || F.busy) return;
        if (anim) { anim.fast = 4; return; }
        if (G.S.over) return;
        const c = cellAt(p.x, p.y), b = birdAt(c);
        if (b == null) { const d = drawer(); if (d != null) pulse(d); return; }
        draft = { bird: b, cells: [], fx: p.x, fy: p.y, still: 0, held: true }; lastPt = [p.x, p.y]; F.play('pick', { loud: 0.6 }); kick();
      },
      move(p) {
        if (!draft || !lastPt) return;
        if (Math.hypot(p.x - lastPt[0], p.y - lastPt[1]) > 3) draft.still = 0;
        along(lastPt[0], lastPt[1], p.x, p.y); lastPt = [p.x, p.y]; draft.fx = p.x; draft.fy = p.y; kick();
      },
      up(p) {
        if (!draft) return;
        const d = draft; draft = null; lastPt = null;
        const off = cellAt(p.x, p.y) < 0;
        if (off || (!d.cells.length && p.moved)) { F.play('slide', { loud: 0.4 }); draw(); return; }   // let go beside the board: no flight
        commit(d.bird, d.cells.map(c => c.d));
      },
      cancel() { draft = null; lastPt = null; draw(); }
    });
    F.on(C.el, 'pointermove', e => { if (F.touch || draft || anim || !G || !lay) return; const c = cellAt(e.offsetX, e.offsetY); C.el.style.cursor = birdAt(c) != null ? 'grab' : ''; });
    function commit(bird, dirs) {
      dirs = dirs.concat([0, 0, 0]).slice(0, 3);
      G.plans[bird] = dirs;
      coachDone();
      const next = drawer();
      if (next == null) return fly();
      const S = G.S, sd = S.birds[next].side;
      if (S.birds[bird].side !== sd) F.flash(PARTY[sd] + ', your turn', 1100, 0.12);
      pulse(next); draw();
    }
    function pulse(i) { fx.push({ kind: 'ring', i, t: 0 }); kick(); }

    // ================================================================ keys: Q W E / A S D / Z X C, arrows; Enter flies
    const KEYDIR = { q: 8, w: 1, e: 2, a: 7, s: 0, d: 3, z: 6, x: 5, c: 4, ArrowUp: 1, ArrowRight: 3, ArrowDown: 5, ArrowLeft: 7 };
    function keys(k) {
      if (!G) return false;
      if (anim) { if (k === ' ' || k === 'Enter') { anim.fast = 4; return true; } return false; }
      if (G.S.over) { if (k === 'Enter' || k === ' ') { finish(); return true; } return false; }
      const b = drawer(); if (b == null) return false;
      if (KEYDIR[k] != null) {
        if (!draft || draft.bird !== b) draft = { bird: b, cells: [] };
        const S = G.S, d = KEYDIR[k], end = draft.cells.length ? draft.cells[draft.cells.length - 1].to : S.birds[b].at;
        if (draft.cells.length < 3) {
          if (!d) { draft.cells.push({ d: 0, to: end, via: -1, kind: 'wait' }); F.play('tock', { loud: 0.6 }); }
          else { const x = end % S.w + Game.DIRS[d][0], y = ((end / S.w) | 0) + Game.DIRS[d][1]; if (x >= 0 && y >= 0 && x < S.w && y < S.h) extend(y * S.w + x); }
        }
        if (draft.cells.length >= 3) { const dirs = draft.cells.map(c => c.d); draft = null; commit(b, dirs); return true; }
        kick(); return true;
      }
      if (k === 'Backspace' && draft && draft.cells.length) { draft.cells.pop(); draw(); return true; }
      if (k === 'Enter' || k === ' ') { const dirs = draft && draft.bird === b ? draft.cells.map(c => c.d) : []; draft = null; commit(b, dirs); return true; }
      return false;
    }

    // ================================================================ the flight
    const STEP = 0.42, WINDT = 0.34, ENDT = 0.42;
    function fly() {
      const S = G.S, before = S.sides.map(s => s.score);
      const res = Game.play(S, G.plans);
      G.plans = {};
      const segs = res.evs.map((ev, k) => {
        const big = ev.meets && ev.meets.some(m => m.ids.some(i => S.sides[S.birds[i].side].human));
        return { ev, a: res.snaps[k], b: res.snaps[k + 1], dur: ev.kind === 'fly' ? STEP * (big ? 1.7 : 1) : ev.kind === 'wind' ? WINDT : (ev.drops.length || ev.cat || ev.penalty.length ? ENDT : 0.05), big, hit: {} };
      });
      anim = { segs, k: 0, t: 0, fast: P.fast ? 1.6 : 1, plans: res.plans, before, stop: 0 };
      wings(0.8);
      top(); kick();
    }
    function segDone(sg) {
      const S = G.S, ev = sg.ev;
      if (ev.kind === 'end') {
        ev.penalty.forEach(p => { const pos = birdXY(sg.b, p.i); pop(pos[0], pos[1] - lay.cs * 0.5, '−4', '#e2785c'); F.play('bad'); });
      }
    }
    function moments(sg, p0, p1) {                                     // what happens between two moments of a step: sounds, feathers, numbers
      const S = G.S, ev = sg.ev, cs = lay.cs;
      if (ev.kind !== 'fly' && ev.kind !== 'wind') {
        if (ev.drops.length && p0 <= 0.75 && p1 > 0.75) F.play('tick', { loud: 0.5 });
        return;
      }
      (ev.meets || []).forEach((m, q) => {
        const at = m.air ? 0.42 : 0.72;
        if (!(p0 <= at && p1 > at)) return;
        const pos = m.air ? mid(sg, m.ids[0], m.ids[1]) : cellXY(m.cell);
        feathers(pos[0], pos[1] - cs * 0.15, m.squabble ? 22 : 12);
        screech(m.squabble ? 1.3 : 1);
        const me = m.ids.some(i => S.sides[S.birds[i].side].human);
        if (me && !K.still()) { shake = 0.18; anim.stop = 0.06; }
        if (me && m.swap) {
          const gain = m.ids.reduce((a, i) => a + (S.sides[S.birds[i].side].human ? 1 : -1) * ((sg.b.birds[i].carry ? Game.VAL[sg.b.birds[i].carry.k] : 0)), 0);
          if (gain > 0) { streak++; F.play('combo', { up: Math.min(12, streak) }); pop(pos[0], pos[1] - cs * 0.55, 'Swap!', '#ffe08a'); }
          else if (gain < 0) pop(pos[0], pos[1] - cs * 0.55, 'Robbed!', '#f6a0a0');
        }
        if (m.squabble) pop(pos[0], pos[1] - cs * 0.55, 'Squabble!', '#ffe08a');
      });
      if (p0 <= 0.75 && p1 > 0.75) {
        ev.picks.forEach(pk => { if (S.sides[S.birds[pk.i].side].human) { if (Game.VAL[pk.k] > 0) { streak++; F.play('pop', { up: Math.min(12, streak) }); } else F.play('bad', { loud: 0.7 }); } });
        ev.drops.forEach(dr => { const pos = cellXY(dr.at); pop(pos[0], pos[1] - cs * 0.5, 'Eek!', '#f6a0a0'); F.play('slide', { loud: 0.6 }); });
        ev.banks.forEach(bk => {
          const pos = cellXY(S.sides[bk.side].nest), human = S.sides[bk.side].human;
          pop(pos[0], pos[1] - cs * 0.42, (bk.v > 0 ? '+' : '−') + Math.abs(bk.v), bk.v > 0 ? (human ? '#ffe08a' : '#d8d4e8') : '#e2785c', true);
          if (human) { if (bk.v > 0) { streak++; F.play('coin', { up: Math.min(12, streak) }); } else F.play('lose', { loud: 0.6 }); }
          else F.play('tick', { loud: 0.4, up: -4 });
        });
      }
    }
    function tick(dt) {
      let busy = false;
      if (anim) {
        busy = true;
        if (anim.stop > 0) anim.stop -= dt;
        else {
          let sg = anim.segs[anim.k];
          const p0 = anim.t / sg.dur;
          anim.t += dt * anim.fast;
          const p1 = Math.min(1, anim.t / sg.dur);
          moments(sg, p0, p1);
          if (anim.t >= sg.dur) {
            segDone(sg);
            anim.t = 0; anim.k++;
            if (anim.k >= anim.segs.length) { anim = null; landed(); }
          }
        }
      }
      fx.forEach(e => { e.t += dt; }); fx = fx.filter(e => e.t < (e.life || 1));
      if (shake > 0) shake = Math.max(0, shake - dt);
      if (fx.length || shake) busy = true;
      if (idle > 0) { idle -= dt; busy = true; }
      if (draft) { busy = true; if (draft.held) { draft.still += dt; if (draft.still > (draft.cells.length ? 0.55 : 0.8)) wait(); } }
      draw();
      if (!busy) L.stop();
    }
    const kick = () => { idle = Math.max(idle, 0.3); if (K.still()) { if (anim) { while (anim) { const sg = anim.segs[anim.k]; moments(sg, 0, 1); segDone(sg); anim.k++; if (anim.k >= anim.segs.length) { anim = null; landed(); } } } draw(); } else L.start(); };
    function landed() {
      const S = G.S;
      lookAround(); top(); save();
      if (S.over) { G.done = true; endT = F.later(finish, K.still() ? 100 : 650); }
      else {
        const d = drawer(); if (d != null) pulse(d);
        if (G.mode === 'level' && G.idx === 0 && mine().some(i => S.birds[i].carry && Game.VAL[S.birds[i].carry.k] > 0)) coach(COACH.home, 'home');
      }
    }

    // ================================================================ the end of a game
    function finish() {
      F.stop(endT);
      if (!G || !G.S.over || F.busy) return;
      const S = G.S, st = Game.standing(S);
      const party = S.sides.filter(s => s.human).length > 1;
      if (party) {
        let best = -1e9, who = [];
        S.sides.forEach((sd, s) => { if (sd.neutral) return; if (sd.score > best) { best = sd.score; who = [s]; } else if (sd.score === best) who.push(s); });
        const names = who.map(s => S.sides[s].human ? PARTY[s] : Game.NAMES[S.sides[s].habit]);
        F.play(who.some(s => S.sides[s].human) ? 'win' : 'lose');
        F.result({ title: names.join(' and ') + (who.length > 1 ? ' tie' : ' wins'), rows: S.sides.filter(sd => !sd.neutral).map((sd, s) => [sd.human ? PARTY[s] : Game.NAMES[sd.habit], String(sd.score)]),
          buttons: [{ label: 'Again', go: true, run: () => { startFree(); } }], party: who.some(s => S.sides[s].human) });
        return;
      }
      const rows = [['Your loot', String(st.mine)], ['Best rival', String(st.best)]];
      if (G.mode === 'level') {
        const lv = G.lv, n = Game.stars(lv, S), was = D.state.st[lv.id] || 0;
        if (n > was) { D.state.st[lv.id] = n; D.save(); }
        F.play(n ? 'win' : 'lose');
        const last = G.idx >= LEVELS.length - 1;
        const next = { label: last ? 'Free game' : 'Next', icon: 'next', go: !!n, run: () => { if (last) startFree(); else startLevel(G.idx + 1); } };
        const re = { label: 'Again', icon: 'undo', go: !n, run: () => startLevel(G.idx) };
        if (n && n < 3) rows.push(['For ' + (n + 1) + ' stars', String(lv.s[n - 1])]);
        F.result({ title: n ? (n === 3 ? 'Perfect!' : 'You win!') : st.mine === st.best ? 'A tie: not enough' : loser(S) + ' wins', stars: n, rows, buttons: n ? [re, next] : (G.idx < Game.unlocked(D.state.st) ? [next, re] : [re]), party: n === 3 });
      } else if (G.mode === 'daily') {
        const was = D.state.d[G.day];
        if (was == null || st.mine > was) { D.state.d[G.day] = st.mine; D.save(); }
        K.daily(ID, st.mine + ' loot', st.win ? undefined : { failed: true });
        F.play(st.win ? 'win' : 'lose');
        rows[0].push(was != null && st.mine > was);
        F.result({ title: st.win ? 'Daily won' : loser(S) + ' wins', stars: st.win ? 1 + (st.mine >= st.best + 5) + (st.mine >= st.best * 2 + 6) : 0, rows, buttons: [{ label: 'Again', icon: 'undo', go: true, run: () => startDaily() }] });
      } else {
        const nb = st.mine > D.state.free;
        if (st.win && nb) { D.state.free = st.mine; D.save(); }
        rows[0].push(st.win && nb);
        F.play(st.win ? 'win' : 'lose');
        F.result({ title: st.win ? 'You win!' : loser(S) + ' wins', rows, buttons: [{ label: 'New board', icon: 'dice', go: true, run: () => startFree() }] });
      }
    }
    const loser = S => { let best = -1e9, w = ''; S.sides.forEach((sd, s) => { if (s && !sd.neutral && sd.score > best) { best = sd.score; w = Game.NAMES[sd.habit]; } }); return w; };

    // ================================================================ sheets
    function boards() {
      const st = D.state.st, open = Game.unlocked(st), total = LEVELS.reduce((a, l) => a + (st[l.id] || 0), 0);
      const cells = LEVELS.map((l, i) => '<button class="ck-cell' + (st[l.id] ? ' done' : '') + '" data-n="' + (i + 1) + '"' + (G && G.mode === 'level' && G.idx === i ? ' aria-current="true"' : '') + (i > open ? ' disabled' : '') + '><b>' + (i + 1) + '</b><small>' + K.esc(l.name) + '</small>' + K.stars(st[l.id] || 0) + '</button>').join('');
      const sh = F.sheet({ title: 'Boards · ' + total + ' of ' + LEVELS.length * 3 + ' stars', html: '<div class="ck-btns cr-modes"><button class="ck-b soft" data-m="daily">' + K.icon('calendar') + 'Daily</button><button class="ck-b soft" data-m="free">' + K.icon('dice') + 'Free game</button></div><div class="ck-cells cr-cells">' + cells + '</div>' });
      sh.body.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.n) { sh.close(); startLevel(+b.dataset.n - 1); }
        else if (b.dataset.m === 'daily') { sh.close(); startDaily(); }
        else if (b.dataset.m === 'free') { sh.close(); startFree(); }
      });
    }
    function settings() {
      const box = K.el('div', { class: 'cr-set' });
      const row = (label, node) => box.append(K.el('div', { class: 'ck-field' }, [K.el('label', {}, label), node]));
      row('Difficulty', K.seg({ options: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); draw(); } }));
      row('Players in a free game', K.seg({ options: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], value: P.players, onChange: v => P.set('players', v) }));
      box.append(K.toggle({ label: 'Quick flights', value: !!P.fast, onChange: v => P.set('fast', v ? 1 : 0) }));
      box.append(K.el('button', { class: 'ck-b no full cr-over', type: 'button', onclick: async () => {
        if (!(await F.confirm({ title: 'Start over?', text: 'All stars and bests are lost.', ok: 'Start over', no: true }))) return;
        D.state = Game.clean({}); D.save(); P.set('cur', null); F.unsheet(); startLevel(0);
      } }, 'Start over'));
      F.sheet({ title: 'Settings', node: box });
    }

    // ================================================================ where things are
    function layout() {
      if (!G) return;
      const S = G.S, W = stage.clientWidth, H = stage.clientHeight;
      if (!W || !H) return;
      C.size(W, H); FONT = K.colors().font;
      const room = F.root.classList.contains('ck-wide') ? 0 : 44, pad = 6;
      const cs = Math.floor(Math.min((W - pad * 2) / S.w, (H - pad * 2 - room) / S.h, 120));
      const bw = cs * S.w, bh = cs * S.h;
      lay = { W, H, cs, ox: Math.round((W - bw) / 2), oy: Math.round(room + (H - room - bh) / 2), bw, bh };
      if (H - room - bh > 160) lay.oy = Math.round(room + (H - room - bh) * 0.4);
      bgKey = ''; draw();
    }
    const cellXY = i => [lay.ox + (i % G.S.w + 0.5) * lay.cs, lay.oy + (((i / G.S.w) | 0) + 0.5) * lay.cs];

    // a crow's place when it sits: several on one square stand side by side
    function birdXY(sn, i) {
      const at = sn.birds[i].at, p = cellXY(at), same = sn.birds.map((b, j) => j).filter(j => sn.birds[j].at === at);
      if (same.length > 1) { const k = same.indexOf(i); p[0] += (k - (same.length - 1) / 2) * lay.cs * 0.34; }
      return p;
    }
    function mid(sg, i, j) { const a = cellXY(sg.a.birds[i].at), b = cellXY(sg.a.birds[j].at); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
    const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    // where crow i is at moment p of a step, how high it hops, and its wings
    function flying(sg, i, p) {
      const ev = sg.ev, a = birdXY(sg.a, i), b = birdXY(sg.b, i), cs = lay.cs;
      if (ev.kind === 'end') return { x: a[0], y: a[1], lift: 0, wing: 0 };
      const m = ev.mv[i], moved = m.to !== ev.from[i];
      if (!moved) {
        const w = ev.kind === 'fly' && sg.ev.mv.some(x => x.to !== x.from) ? 0 : 0;
        return { x: a[0] + (b[0] - a[0]) * ease(Math.min(1, p / 0.75)), y: a[1] + (b[1] - a[1]) * ease(Math.min(1, p / 0.75)), lift: 0, wing: w };
      }
      const q = Math.min(1, p / 0.75);
      if (m.via >= 0) {
        const v = cellXY(m.via);
        if (m.kind === 'O') {
          if (q < 0.45) { const e = ease(q / 0.45); return { x: a[0] + (v[0] - a[0]) * e, y: a[1] + (v[1] - a[1]) * e, lift: Math.sin(e * Math.PI) * cs * 0.2, wing: 0.8, scale: 1 - e * 0.8 }; }
          const e = ease((q - 0.45) / 0.55); return { x: v[0] + (b[0] - v[0]) * e, y: v[1] + (b[1] - v[1]) * e, lift: Math.sin(e * Math.PI) * cs * 0.2, wing: 0.8, scale: 0.2 + e * 0.8, dark: 1 - e };
        }
        const e = ease(q), x = q < 0.5 ? a[0] + (v[0] - a[0]) * (q * 2) : v[0] + (b[0] - v[0]) * (q * 2 - 1), y = q < 0.5 ? a[1] + (v[1] - a[1]) * (q * 2) : v[1] + (b[1] - v[1]) * (q * 2 - 1);
        return { x, y, lift: Math.sin(e * Math.PI) * cs * 0.55, wing: 0.5 + 0.5 * Math.sin(p * 40) };
      }
      let e = ease(q);
      if (ev.kind === 'fly') {                                           // two who swap places bounce off each other in the middle
        const air = ev.meets.find(mm => mm.air && mm.ids.includes(i));
        if (air) { const t = q < 0.42 ? q / 0.42 * 0.5 : 0.5 + (q - 0.42) / 0.58 * 0.5; e = ease(t); }
      }
      const hop = ev.kind === 'wind' ? 0.12 : 0.32;
      return { x: a[0] + (b[0] - a[0]) * e, y: a[1] + (b[1] - a[1]) * e, lift: Math.sin(e * Math.PI) * cs * hop, wing: 0.5 + 0.5 * Math.sin(p * 38 + i) };
    }
    function carryAt(sg, i, p) {
      const ev = sg.ev;
      if (ev.kind === 'end') return p < 0.9 ? sg.a.birds[i].carry : sg.b.birds[i].carry;
      const air = ev.meets && ev.meets.find(m => m.air && m.ids.includes(i));
      return p < (air ? 0.42 : 0.72) ? sg.a.birds[i].carry : sg.b.birds[i].carry;
    }

    // ---------------------------------------------------------------- the rooftops, painted once
    function paintBg() {
      const S = G.S, cs = lay.cs, key = [lay.W, lay.H, cs, G.lv.id, S.cat ? 1 : 0, S.night ? 1 : 0, C.k].join(':');
      if (bgKey === key && bg) return;
      bgKey = key;
      if (!bg) bg = document.createElement('canvas');
      bg.width = Math.round(lay.W * C.k); bg.height = Math.round(lay.H * C.k);
      const g = bg.getContext('2d'); g.setTransform(C.k, 0, 0, C.k, 0, 0);
      const sky = g.createLinearGradient(0, 0, 0, lay.H); sky.addColorStop(0, '#2a2547'); sky.addColorStop(1, '#171528');
      g.fillStyle = sky; g.fillRect(0, 0, lay.W, lay.H);
      const r = K.rng('roof:' + G.lv.id);
      for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(255,248,220,' + (0.15 + r() * 0.4) + ')'; g.fillRect(r() * lay.W, r() * lay.H, 1.2, 1.2); }
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 18; g.fillStyle = '#2c2f47'; K.rr(g, lay.ox - 4, lay.oy - 4, lay.bw + 8, lay.bh + 8, 10); g.fill(); g.restore();
      for (let i = 0; i < S.t.length; i++) {
        const x = lay.ox + (i % S.w) * cs, y = lay.oy + ((i / S.w) | 0) * cs, odd = ((i % S.w) + ((i / S.w) | 0)) % 2;
        g.fillStyle = odd ? '#4a4f72' : '#53597f'; g.fillRect(x, y, cs, cs);
        g.strokeStyle = 'rgba(20,18,36,.35)'; g.lineWidth = 1;
        for (let q = 1; q < 4; q++) { g.beginPath(); g.moveTo(x, y + q * cs / 4); g.lineTo(x + cs, y + q * cs / 4); g.stroke(); }
        for (let q = 0; q < 4; q++) { const sx = x + (q % 2 ? cs * 0.5 : cs * 0.25) ; g.beginPath(); g.moveTo(sx, y + q * cs / 4); g.lineTo(sx, y + (q + 1) * cs / 4); g.stroke(); }
        g.strokeStyle = 'rgba(255,255,255,.05)'; g.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
        const t = S.t[i], cx = x + cs / 2, cy = y + cs / 2;
        if (t === 'N') nest(g, cx, cy, cs, S.nestOf[i]);
        else if (t === 'T') tree(g, cx, cy, cs);
        else if (t === 'C') chimney(g, cx, cy, cs);
        else if (t === '#') steeple(g, cx, cy, cs);
        else if (t === 'S') scarecrow(g, cx, cy, cs);
        else if (t === 'O') pipe(g, cx, cy, cs, S.pipes.indexOf(i) >> 1);
        else if (t === 'W') wire(g, x, cy, cs, i);
        else if (t === 'L') lantern(g, cx, cy, cs);
      }
      for (let i = 0; i < S.t.length; i++) if (S.t[i] === 'S') {                       // where the scarecrow frightens
        [1, 3, 5, 7].forEach(d => { const x = i % S.w + Game.DIRS[d][0], y = ((i / S.w) | 0) + Game.DIRS[d][1]; if (x < 0 || y < 0 || x >= S.w || y >= S.h) return; const j = y * S.w + x; if (S.t[j] === '#' || S.t[j] === 'S') return; hatch(g, lay.ox + x * cs, lay.oy + y * cs, cs, 'rgba(240,120,100,.22)'); });
      }
    }
    function hatch(g, x, y, cs, col) {
      g.save(); g.beginPath(); g.rect(x + 2, y + 2, cs - 4, cs - 4); g.clip(); g.strokeStyle = col; g.lineWidth = 2;
      for (let q = -cs; q < cs; q += cs / 5) { g.beginPath(); g.moveTo(x + q, y + cs); g.lineTo(x + q + cs, y); g.stroke(); }
      g.restore();
    }
    function nest(g, x, y, cs, s) {
      const col = s == null ? '#888' : COL[s] || '#888';
      g.save(); g.translate(x, y + cs * 0.16);
      g.fillStyle = K.alpha(col, 0.22); g.beginPath(); g.ellipse(0, 0, cs * 0.44, cs * 0.24, 0, 0, 7); g.fill();
      g.strokeStyle = '#7a5a36'; g.lineCap = 'round';
      const r = K.rng('nest' + s);
      for (let q = 0; q < 16; q++) { const a = r() * 6.28, l = cs * (0.12 + r() * 0.14); g.lineWidth = 1.5 + r() * 1.5; g.strokeStyle = r() < 0.5 ? '#8a6a40' : '#5f4426'; g.beginPath(); g.moveTo(Math.cos(a) * cs * 0.36, Math.sin(a) * cs * 0.18); g.lineTo(Math.cos(a) * cs * 0.36 + Math.cos(a + 1.6) * l, Math.sin(a) * cs * 0.18 + Math.sin(a + 1.6) * l * 0.5); g.stroke(); }
      g.strokeStyle = col; g.lineWidth = Math.max(2, cs * 0.04); g.beginPath(); g.ellipse(0, 0, cs * 0.42, cs * 0.22, 0, 0, 7); g.stroke();
      g.restore();
    }
    function tree(g, x, y, cs) {
      g.fillStyle = '#3d2a1c'; g.fillRect(x - cs * 0.05, y + cs * 0.05, cs * 0.1, cs * 0.38);
      g.fillStyle = '#24452f'; [[-0.2, 0, 0.24], [0.2, 0, 0.24], [0, -0.18, 0.28], [0, 0.08, 0.26]].forEach(([a, b, r]) => { g.beginPath(); g.arc(x + a * cs, y + b * cs, r * cs, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(120,180,120,.18)'; g.beginPath(); g.arc(x - cs * 0.08, y - cs * 0.24, cs * 0.14, 0, 7); g.fill();
    }
    function chimney(g, x, y, cs) {
      g.fillStyle = '#7d3f34'; g.fillRect(x - cs * 0.22, y - cs * 0.18, cs * 0.44, cs * 0.5);
      g.fillStyle = '#5b2b24'; g.fillRect(x - cs * 0.27, y - cs * 0.26, cs * 0.54, cs * 0.11);
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(x - cs * 0.22, y + q * cs * 0.13); g.lineTo(x + cs * 0.22, y + q * cs * 0.13); g.stroke(); }
      g.strokeStyle = 'rgba(220,220,235,.35)'; g.lineWidth = cs * 0.05; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y - cs * 0.3); g.quadraticCurveTo(x - cs * 0.12, y - cs * 0.38, x, y - cs * 0.44); g.quadraticCurveTo(x + cs * 0.1, y - cs * 0.48, x + cs * 0.02, y - cs * 0.5); g.stroke();
    }
    function steeple(g, x, y, cs) {
      g.fillStyle = '#1f2034'; g.beginPath(); g.moveTo(x - cs * 0.32, y + cs * 0.42); g.lineTo(x - cs * 0.32, y - cs * 0.02); g.lineTo(x, y - cs * 0.44); g.lineTo(x + cs * 0.32, y - cs * 0.02); g.lineTo(x + cs * 0.32, y + cs * 0.42); g.fill();
      g.fillStyle = '#f2c86a'; g.fillRect(x - cs * 0.06, y + cs * 0.06, cs * 0.12, cs * 0.16);
    }
    function scarecrow(g, x, y, cs) {
      g.strokeStyle = '#6b4a2a'; g.lineWidth = cs * 0.07; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y + cs * 0.42); g.lineTo(x, y - cs * 0.2); g.moveTo(x - cs * 0.38, y - cs * 0.06); g.lineTo(x + cs * 0.38, y - cs * 0.06); g.stroke();
      g.fillStyle = '#b55a3c'; g.fillRect(x - cs * 0.17, y - cs * 0.12, cs * 0.34, cs * 0.34);
      g.fillStyle = '#e1c27a'; g.beginPath(); g.arc(x, y - cs * 0.26, cs * 0.13, 0, 7); g.fill();
      g.fillStyle = '#2d2a22'; g.beginPath(); g.ellipse(x, y - cs * 0.36, cs * 0.22, cs * 0.05, 0, 0, 7); g.fill(); g.fillRect(x - cs * 0.1, y - cs * 0.5, cs * 0.2, cs * 0.14);
      g.strokeStyle = '#2d2a22'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - cs * 0.06, y - cs * 0.28); g.lineTo(x - cs * 0.02, y - cs * 0.24); g.moveTo(x + cs * 0.06, y - cs * 0.28); g.lineTo(x + cs * 0.02, y - cs * 0.24); g.stroke();
    }
    function pipe(g, x, y, cs, n) {
      g.fillStyle = '#6f7a8a'; g.beginPath(); g.ellipse(x, y + cs * 0.06, cs * 0.34, cs * 0.24, 0, 0, 7); g.fill();
      g.fillStyle = '#0d0c16'; g.beginPath(); g.ellipse(x, y + cs * 0.06, cs * 0.25, cs * 0.16, 0, 0, 7); g.fill();
      g.strokeStyle = ['#9fe2ff', '#ffd27a', '#c4a6ff'][n % 3]; g.lineWidth = Math.max(2, cs * 0.04); g.beginPath(); g.ellipse(x, y + cs * 0.06, cs * 0.34, cs * 0.24, 0, 0, 7); g.stroke();
    }
    function wire(g, x, y, cs, i) {
      const S = G.S, l = i % S.w > 0 && S.t[i - 1] === 'W', r = i % S.w < S.w - 1 && S.t[i + 1] === 'W';
      g.strokeStyle = '#1a1a26'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y - cs * 0.06); g.quadraticCurveTo(x + cs / 2, y + cs * 0.06, x + cs, y - cs * 0.06); g.stroke();
      g.beginPath(); g.moveTo(x, y + cs * 0.06); g.quadraticCurveTo(x + cs / 2, y + cs * 0.18, x + cs, y + cs * 0.06); g.stroke();
      g.fillStyle = '#3a3a48';
      if (!l) g.fillRect(x + cs * 0.06, y - cs * 0.3, cs * 0.06, cs * 0.7);
      if (!r) g.fillRect(x + cs * 0.88, y - cs * 0.3, cs * 0.06, cs * 0.7);
    }
    function lantern(g, x, y, cs) {
      const gl = g.createRadialGradient(x, y, 0, x, y, cs * 0.9); gl.addColorStop(0, 'rgba(255,210,120,.35)'); gl.addColorStop(1, 'rgba(255,210,120,0)');
      g.fillStyle = gl; g.fillRect(x - cs, y - cs, cs * 2, cs * 2);
      g.fillStyle = '#2b2a34'; g.fillRect(x - cs * 0.03, y - cs * 0.05, cs * 0.06, cs * 0.45);
      g.fillStyle = '#ffd27a'; g.strokeStyle = '#2b2a34'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - cs * 0.12, y - cs * 0.06); g.lineTo(x + cs * 0.12, y - cs * 0.06); g.lineTo(x + cs * 0.09, y - cs * 0.3); g.lineTo(x - cs * 0.09, y - cs * 0.3); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#2b2a34'; g.beginPath(); g.moveTo(x - cs * 0.13, y - cs * 0.3); g.lineTo(x, y - cs * 0.4); g.lineTo(x + cs * 0.13, y - cs * 0.3); g.fill();
    }

    // ---------------------------------------------------------------- loot
    function thing(g, k, x, y, r) {
      g.save(); g.translate(x, y);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(r * 0.1, r * 0.95, r * 0.9, r * 0.28, 0, 0, 7); g.fill();
      g.lineWidth = Math.max(1, r * 0.13); g.strokeStyle = 'rgba(20,14,10,.85)';
      if (k === 'b') {
        g.fillStyle = '#d0904e'; g.beginPath(); g.arc(0, 0, r * 0.85, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(0, 0, r * 0.6, 0, 7); g.stroke();
        g.fillStyle = '#3b2412'; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { g.beginPath(); g.arc(a * r * 0.22, b * r * 0.22, r * 0.11, 0, 7); g.fill(); });
      } else if (k === 'r') {
        g.strokeStyle = '#7d5a12'; g.lineWidth = Math.max(3, r * 0.42); g.beginPath(); g.ellipse(0, r * 0.25, r * 0.72, r * 0.58, 0, 0, 7); g.stroke();
        g.strokeStyle = '#f0cb5c'; g.lineWidth = Math.max(2, r * 0.26); g.beginPath(); g.ellipse(0, r * 0.25, r * 0.72, r * 0.58, 0, 0, 7); g.stroke();
        g.fillStyle = '#ff7d9a'; g.strokeStyle = '#6e1f33'; g.lineWidth = Math.max(1, r * 0.1); g.beginPath(); g.moveTo(0, -r * 0.85); g.lineTo(r * 0.34, -r * 0.48); g.lineTo(0, -r * 0.14); g.lineTo(-r * 0.34, -r * 0.48); g.closePath(); g.fill(); g.stroke();
      } else if (k === 'd') {
        g.fillStyle = '#9fe6ff'; g.strokeStyle = '#1b4f6e'; g.lineWidth = Math.max(1.2, r * 0.1);
        g.beginPath(); g.moveTo(-r, -r * 0.25); g.lineTo(-r * 0.55, -r * 0.75); g.lineTo(r * 0.55, -r * 0.75); g.lineTo(r, -r * 0.25); g.lineTo(0, r); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#e6faff'; g.beginPath(); g.moveTo(-r * 0.55, -r * 0.75); g.lineTo(-r * 0.2, -r * 0.25); g.lineTo(r * 0.2, -r * 0.25); g.lineTo(r * 0.55, -r * 0.75); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(27,79,110,.6)'; g.beginPath(); g.moveTo(-r, -r * 0.25); g.lineTo(r, -r * 0.25); g.moveTo(-r * 0.2, -r * 0.25); g.lineTo(0, r); g.lineTo(r * 0.2, -r * 0.25); g.stroke();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(-r * 0.5, -r * 0.5, r * 0.09, 0, 7); g.fill();
      } else if (k === 'e') {
        g.fillStyle = '#b7b98a'; g.beginPath(); g.ellipse(0, r * 0.05, r * 0.68, r * 0.9, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#7f8a52'; [[-0.25, -0.3, 0.14], [0.2, 0.1, 0.18], [-0.15, 0.45, 0.11], [0.3, -0.45, 0.08]].forEach(([a, b, s]) => { g.beginPath(); g.arc(a * r, b * r, s * r, 0, 7); g.fill(); });
        g.strokeStyle = '#3a3f1c'; g.lineWidth = Math.max(1, r * 0.08); g.beginPath(); g.moveTo(-r * 0.45, -r * 0.1); g.lineTo(-r * 0.2, r * 0.05); g.lineTo(0, -r * 0.12); g.lineTo(r * 0.2, r * 0.04); g.stroke();
        g.strokeStyle = 'rgba(170,200,90,.8)'; g.lineWidth = Math.max(1.2, r * 0.1); g.lineCap = 'round';
        [-0.4, 0, 0.4].forEach(a => { g.beginPath(); g.moveTo(a * r, -r * 1.05); g.quadraticCurveTo(a * r - r * 0.18, -r * 1.3, a * r, -r * 1.5); g.quadraticCurveTo(a * r + r * 0.15, -r * 1.65, a * r, -r * 1.8); g.stroke(); });
      }
      g.restore();
    }
    // the loot banked in a nest, as a heap, and its number
    function heap(g, s, sc, bank, lead) {
      const S = G.S, sd = S.sides[s]; if (sd.neutral || sd.nest == null) return;
      const p = cellXY(sd.nest), cs = lay.cs, ks = (bank || '').replace(/e/g, '').slice(-7);
      for (let q = 0; q < ks.length; q++) { const a = q * 2.4, rr = q ? cs * 0.07 + q * cs * 0.025 : 0; thing(g, ks[q], p[0] + Math.cos(a) * rr * 1.4, p[1] + cs * 0.12 - q * cs * 0.025 + Math.sin(a) * rr * 0.5, cs * 0.1); }
      const tx = p[0] + (sd.nest % S.w < S.w / 2 ? -1 : 1) * cs * 0.18, ty = p[1] + (sd.nest < S.w ? 1 : -1) * cs * 0.0 - cs * 0.28;
      const txt = String(sc), w = Math.max(cs * 0.4, g.measureText(txt).width + 12);
      g.font = '800 ' + Math.round(Math.max(14, cs * 0.26)) + 'px ' + FONT;
      const tw = Math.max(cs * 0.36, g.measureText(txt).width + 12), th = Math.max(20, cs * 0.3);
      g.fillStyle = s < 4 ? COL[s] : MAG; K.rr(g, tx - tw / 2, ty - th / 2, tw, th, th / 2); g.fill();
      g.fillStyle = '#16131f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, tx, ty + 1);
      badge(g, tx - tw / 2 - 1, ty - th / 2 + 1, Math.max(4, cs * 0.06), SHAPES[s] || 'circle', s < 4 ? COL[s] : MAG);
      if (lead) crown(g, tx, ty - th / 2 - cs * 0.05, cs * 0.12);
      void w;
    }
    function crown(g, x, y, r) {
      g.fillStyle = '#ffd34d'; g.strokeStyle = '#6b4a0a'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r, y - r * 0.9); g.lineTo(x - r * 0.45, y - r * 0.4); g.lineTo(x, y - r * 1.1); g.lineTo(x + r * 0.45, y - r * 0.4); g.lineTo(x + r, y - r * 0.9); g.lineTo(x + r, y); g.closePath(); g.fill(); g.stroke();
    }
    function badge(g, x, y, r, shape, col) {
      g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = Math.max(1, r * 0.3);
      g.beginPath();
      if (shape === 'circle') g.arc(x, y, r, 0, 7);
      else if (shape === 'triangle') { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.05, y + r * 0.75); g.lineTo(x - r * 1.05, y + r * 0.75); g.closePath(); }
      else if (shape === 'square') g.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
      else { for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; g.lineTo(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08); } g.closePath(); }
      g.fill(); g.stroke();
    }

    // ---------------------------------------------------------------- a crow, side on: x, y the feet; u about half its length
    function crow(g, x, y, u, o) {
      o = o || {};
      const f = o.f || 1, wing = o.wing || 0, look = o.look || '', mag = look === 'magpie';
      g.save(); g.translate(x, y - u * 0.62); g.scale(f * u, u);
      if (wing > 0.05) { g.fillStyle = '#05050a'; wingPath(g, wing * 0.85, -0.12); g.fill(); }
      g.fillStyle = INK; g.beginPath(); g.moveTo(-0.38, -0.02); g.lineTo(mag ? -1.35 : -1.02, mag ? 0.12 : 0.24); g.lineTo(mag ? -1.3 : -0.96, mag ? 0.3 : 0.4); g.lineTo(-0.34, 0.24); g.closePath(); g.fill();
      g.strokeStyle = '#2a2933'; g.lineWidth = 0.075; g.lineCap = 'round';
      if (o.air) { g.beginPath(); g.moveTo(-0.02, 0.3); g.lineTo(-0.3, 0.46); g.stroke(); }
      else { g.beginPath(); g.moveTo(-0.02, 0.3); g.lineTo(-0.06, 0.62); g.lineTo(0.06, 0.64); g.moveTo(0.16, 0.28); g.lineTo(0.18, 0.62); g.lineTo(0.3, 0.64); g.stroke(); }
      g.fillStyle = INK; g.beginPath(); g.ellipse(-0.02, 0.06, 0.52, 0.32, -0.18, 0, 7); g.fill();
      g.beginPath(); g.moveTo(0.18, -0.18); g.quadraticCurveTo(0.38, -0.12, 0.42, 0.1); g.lineTo(0.12, 0.2); g.fill();
      g.beginPath(); g.arc(0.5, -0.3, 0.24, 0, 7); g.fill();
      if (mag) { g.fillStyle = '#f1f3f8'; g.beginPath(); g.ellipse(0.02, 0.14, 0.32, 0.17, -0.2, 0, 7); g.fill(); g.fillStyle = '#2f4f9a'; g.beginPath(); g.ellipse(-0.2, -0.02, 0.3, 0.1, -0.25, 0, 7); g.fill(); }
      if (o.band) { g.strokeStyle = o.band; g.lineWidth = 0.12; g.beginPath(); g.moveTo(0.3, -0.12); g.quadraticCurveTo(0.42, 0.02, 0.6, -0.08); g.stroke(); }
      const open = o.beak || 0;
      g.fillStyle = '#16151c';
      g.beginPath(); g.moveTo(0.66, -0.4); g.quadraticCurveTo(0.98, -0.37 - open * 0.12, 1.08, -0.26 - open * 0.14); g.quadraticCurveTo(0.9, -0.24, 0.68, -0.22); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(0.68, -0.22); g.quadraticCurveTo(0.9, -0.2 + open * 0.1, 1.02, -0.18 + open * 0.14); g.quadraticCurveTo(0.86, -0.14, 0.66, -0.16); g.closePath(); g.fill();
      g.strokeStyle = SHEEN; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.36, -0.46); g.quadraticCurveTo(0.1, -0.24, -0.4, -0.1); g.stroke();
      g.fillStyle = mag ? '#15151c' : '#14131d';
      if (wing > 0.05) { wingPath(g, wing, 0.02); g.fill(); g.strokeStyle = 'rgba(85,104,159,.55)'; g.lineWidth = 0.035; g.stroke(); }
      else { g.beginPath(); g.moveTo(0.3, -0.12); g.quadraticCurveTo(-0.1, -0.16, -0.62, 0.16); g.quadraticCurveTo(-0.1, 0.22, 0.28, 0.12); g.closePath(); g.fill(); g.strokeStyle = 'rgba(85,104,159,.5)'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.26, -0.08); g.quadraticCurveTo(-0.1, -0.1, -0.56, 0.15); g.stroke(); if (mag) { g.fillStyle = '#eef2f8'; g.beginPath(); g.ellipse(0.0, -0.04, 0.16, 0.07, -0.25, 0, 7); g.fill(); } }
      g.fillStyle = '#e9e4da'; g.beginPath(); g.arc(0.56, -0.34, 0.08, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0.585, -0.34, 0.045, 0, 7); g.fill();
      habitLook(g, look, o.band);
      g.restore();
    }
    function wingPath(g, k, dy) {
      const tipX = -0.55 + 0.25 * (1 - k), tipY = -1.05 * k + 0.25 * (1 - k) + dy;
      g.beginPath(); g.moveTo(0.28, -0.12 + dy);
      g.quadraticCurveTo(0.1, -0.6 * k + dy, tipX + 0.25, tipY);
      for (let q = 0; q < 4; q++) { const a = q / 3; g.lineTo(tipX - 0.08 * q, tipY + 0.1 + a * 0.18 * (1 + k)); g.lineTo(tipX + 0.05 - 0.08 * q, tipY + 0.18 + a * 0.2 * (1 + k)); }
      g.quadraticCurveTo(-0.3, 0.05 + dy, -0.1, 0.1 + dy); g.closePath();
    }
    function habitLook(g, look, col) {
      g.lineCap = 'round';
      if (look === 'home') {                                             // a knitted nightcap
        g.fillStyle = col || '#3fc6b5'; g.beginPath(); g.moveTo(0.3, -0.42); g.quadraticCurveTo(0.5, -0.72, 0.74, -0.44); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(0.36, -0.56); g.quadraticCurveTo(0.2, -0.8, 0.06, -0.62); g.lineTo(0.42, -0.5); g.fill();
        g.fillStyle = '#f4f0e6'; g.beginPath(); g.arc(0.06, -0.62, 0.07, 0, 7); g.fill();
      } else if (look === 'grab') {                                      // greedy wide eyes
        g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(0.56, -0.34, 0.11, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0.6, -0.34, 0.06, 0, 7); g.fill();
        g.fillStyle = INK; g.beginPath(); g.moveTo(0.42, -0.5); g.lineTo(0.36, -0.72); g.lineTo(0.5, -0.54); g.lineTo(0.56, -0.76); g.lineTo(0.6, -0.52); g.fill();
      } else if (look === 'bully') {                                     // a scowl and a scar
        g.strokeStyle = '#0a0a10'; g.lineWidth = 0.09; g.beginPath(); g.moveTo(0.42, -0.5); g.lineTo(0.72, -0.4); g.stroke();
        g.strokeStyle = 'rgba(230,140,140,.8)'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.36, -0.42); g.lineTo(0.48, -0.18); g.stroke();
      } else if (look === 'copy') {                                      // round spectacles
        g.strokeStyle = '#d9c38a'; g.lineWidth = 0.04; g.beginPath(); g.arc(0.58, -0.34, 0.12, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0.46, -0.36); g.lineTo(0.32, -0.4); g.stroke();
      } else if (look === 'you') {                                       // a red scarf
        g.fillStyle = '#d0453a'; g.beginPath(); g.ellipse(0.34, -0.08, 0.15, 0.07, 0.5, 0, 7); g.fill(); g.strokeStyle = '#d0453a'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(0.26, -0.04); g.lineTo(0.1, 0.2); g.stroke();
      }
    }
    const lookOf = s => { const sd = G.S.sides[s]; return sd.human ? 'you' : sd.habit; };
    const colOf = s => G.S.sides[s].neutral ? MAG : COL[s] || MAG;

    // ---------------------------------------------------------------- every frame
    function draw() {
      if (!G || !lay) return;
      paintBg();
      const g = C.g, S = G.S, cs = lay.cs, sg = anim ? anim.segs[anim.k] : null, p = sg ? Math.min(1, anim.t / sg.dur) : 0;
      g.setTransform(C.k, 0, 0, C.k, 0, 0);
      g.clearRect(0, 0, lay.W, lay.H);
      g.save();
      if (shake > 0) g.translate((Math.random() - 0.5) * shake * 30, (Math.random() - 0.5) * shake * 20);
      g.drawImage(bg, 0, 0, lay.W, lay.H);
      const sn = sg ? (p < 0.75 ? sg.a : sg.b) : Game.snap(S);
      // the wind of this round
      const wd = anim ? 0 : Game.windOf(S);
      if (wd && !S.over) windMarks(g, wd);
      // heaps and numbers
      const scores = sg ? (p < 0.9 ? sg.a.score : sg.b.score) : sn.score, banks = sg ? (p < 0.9 ? sg.a.bank : sg.b.bank) : sn.bank;
      let lead = -1, top = 0;
      scores.forEach((v, s) => { if (S.sides[s].neutral) return; if (v > top) { top = v; lead = s; } else if (v === top) lead = -1; });
      // loot on the roofs
      const ground = sg ? ((p < 0.75 ? sg.a.items : sg.b.items)) : S.items;
      const fresh = sg && p >= 0.75 ? {} : null;
      if (fresh) sg.a.items.forEach(it => { fresh[it.id] = 1; });
      const per = {};
      ground.forEach(it => {
        (per[it.at] = per[it.at] || 0); const n = per[it.at]++;
        let [x, y] = cellXY(it.at); x += n * cs * 0.16; y += n * cs * 0.06;
        if (fresh && !fresh[it.id]) {                                     // dropped from the sky or scattered
          const sc = sg.ev.scat && sg.ev.scat.find(z => z.id === it.id), q = Math.min(1, (p - 0.75) / 0.25);
          if (sc) { const f0 = cellXY(sc.from); x = f0[0] + (x - f0[0]) * q; y = f0[1] + (y - f0[1]) * q - Math.sin(q * Math.PI) * cs * 0.4; }
          else if (sg.ev.kind === 'end') { y -= (1 - q) * lay.oy * 0.8 + (1 - q) * cs; }
        }
        thing(g, it.k, x, y + cs * 0.08, cs * 0.21);
      });
      if (sg && sg.ev.kind === 'end' && sg.ev.drops.length && p < 0.75) sg.ev.drops.forEach(dr => { const [x, y] = cellXY(dr.at), q = p / 0.75; thing(g, dr.k, x, y + cs * 0.12 - (1 - q) * (lay.oy + cs * 2), cs * 0.17); });
      S.sides.forEach((sd, s) => heap(g, s, scores[s], banks[s], s === lead));
      if (!anim && !S.over) mine().forEach(i => { const b = S.birds[i]; if (b.carry && Game.VAL[b.carry.k] > 0 && b.at !== S.sides[b.side].nest) homeGlow(g, S.sides[b.side].nest, colOf(b.side)); });
      // the cat
      if (S.cat) { let at = cellXY(sn.cat >= 0 ? sn.cat : S.cat.at); if (sg && sg.ev.kind === 'end' && sg.ev.cat) { const a = cellXY(sg.ev.cat.from), b = cellXY(sg.ev.cat.to), q = ease(p); at = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; } cat(g, at[0], at[1], cs, Game.catAwake(S)); }
      // rivals' intentions and your flight
      if (!anim && !S.over) { plans(g); if (draft) mineDraft(g); else planned(g); }
      // night: only what is lit shows
      if (S.night) darkness(g, sn);
      // the crows
      const order = S.birds.map((b, i) => i).sort((a, b) => (sn.birds[a].at / S.w | 0) - (sn.birds[b].at / S.w | 0));
      order.forEach(i => {
        const b = S.birds[i], s = b.side;
        let pos, carry;
        if (sg) { pos = flying(sg, i, p); carry = carryAt(sg, i, p); }
        else { const q = birdXY(sn, i); pos = { x: q[0], y: q[1], lift: 0, wing: 0 }; carry = sn.birds[i].carry; }
        const u = cs * 0.37 * (pos.scale || 1), feet = pos.y + cs * 0.3;
        const ring = fx.find(e => e.kind === 'ring' && e.i === i);
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(pos.x, feet, cs * 0.24, cs * 0.07, 0, 0, 7); g.fill();
        g.strokeStyle = colOf(s); g.lineWidth = Math.max(2, cs * 0.04); g.beginPath(); g.ellipse(pos.x, feet, cs * 0.24, cs * 0.07, 0, 0, 7); g.stroke();
        if (ring) { const q = ring.t; g.strokeStyle = K.alpha(colOf(s), 1 - q); g.lineWidth = 3; g.beginPath(); g.ellipse(pos.x, feet, cs * (0.24 + q * 0.3), cs * (0.07 + q * 0.1), 0, 0, 7); g.stroke(); }
        const mineNow = !anim && !S.over && S.sides[s].human && !G.plans[i];
        const f = face[i] || 1;
        if (pos.dark != null) g.globalAlpha = 1 - pos.dark * 0.6;
        crow(g, pos.x, feet - pos.lift, u, { f, wing: pos.wing, look: lookOf(s), band: colOf(s), air: pos.lift > 2, beak: carry ? 0.5 : 0 });
        g.globalAlpha = 1;
        badge(g, pos.x - f * cs * 0.2, feet - pos.lift - cs * 0.02, Math.max(3.5, cs * 0.055), SHAPES[s] || 'circle', colOf(s));
        if (carry) thing(g, carry.k, pos.x + f * u * 1.0, feet - pos.lift - u * 0.62 - u * 0.12, cs * 0.14);
        if (mineNow && G.plans[i] == null && !draft && drawer() === i) hint(g, pos.x, feet, cs);
      });
      // what flies about: feathers, numbers
      fx.forEach(e => {
        if (e.kind === 'feather') {
          const q = e.t / e.life, x = e.x + e.vx * e.t, y = e.y + e.vy * e.t + 60 * e.t * e.t;
          g.save(); g.translate(x, y); g.rotate(e.a + e.t * e.s); g.globalAlpha = 1 - q; g.fillStyle = e.c; g.beginPath(); g.ellipse(0, 0, cs * 0.07, cs * 0.022, 0, 0, 7); g.fill(); g.restore();
        } else if (e.kind === 'pop') {
          const q = e.t / e.life, y = e.y - q * cs * 0.6;
          g.globalAlpha = q < 0.8 ? 1 : (1 - q) * 5;
          g.font = '800 ' + Math.round(Math.max(15, cs * (e.big ? 0.3 : 0.22)) * (q < 0.12 ? 0.7 + q * 2.5 : 1)) + 'px ' + FONT;
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(14,12,24,.85)'; g.strokeText(e.text, e.x, y); g.fillStyle = e.c; g.fillText(e.text, e.x, y);
          g.globalAlpha = 1;
        }
      });
      g.restore();
    }
    function homeGlow(g, at, col) {                                     // your nest calls while you carry loot
      const [x, y] = cellXY(at), cs = lay.cs;
      g.save(); g.strokeStyle = col; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.ellipse(x, y + cs * 0.16, cs * 0.48, cs * 0.3, 0, 0, 7); g.stroke(); g.restore();
    }
    function hint(g, x, feet, cs) {                                       // your crow waits for its flight: a soft glow
      g.strokeStyle = 'rgba(255,230,150,.55)'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.ellipse(x, feet, cs * 0.34, cs * 0.12, 0, 0, 7); g.stroke(); g.setLineDash([]);
    }
    function windMarks(g, d) {
      const S = G.S, cs = lay.cs, [dx, dy] = Game.DIRS[d];
      g.save(); g.strokeStyle = 'rgba(210,230,255,.28)'; g.lineWidth = Math.max(2, cs * 0.03); g.lineCap = 'round';
      for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
        if ((x + y) % 2) continue;
        const cx = lay.ox + (x + 0.5) * cs, cy = lay.oy + (y + 0.5) * cs, l = cs * 0.22;
        g.beginPath(); g.moveTo(cx - dx * l - dy * cs * 0.1, cy - dy * l + dx * cs * 0.1); g.lineTo(cx + dx * l - dy * cs * 0.1, cy + dy * l + dx * cs * 0.1);
        g.moveTo(cx + dx * l - dy * cs * 0.1 - dx * cs * 0.08 - dy * cs * 0.06, cy + dy * l + dx * cs * 0.1 - dy * cs * 0.08 + dx * cs * 0.06); g.lineTo(cx + dx * l - dy * cs * 0.1, cy + dy * l + dx * cs * 0.1); g.stroke();
      }
      g.restore();
    }
    function cat(g, x, y, cs, awake) {
      g.save(); g.translate(x, y + cs * 0.12);
      const c = '#1c1a24';
      g.fillStyle = c; g.beginPath(); g.ellipse(0, cs * 0.06, cs * 0.26, cs * 0.2, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(0, -cs * 0.17, cs * 0.15, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-cs * 0.14, -cs * 0.24); g.lineTo(-cs * 0.1, -cs * 0.38); g.lineTo(-cs * 0.02, -cs * 0.29); g.fill();
      g.beginPath(); g.moveTo(cs * 0.14, -cs * 0.24); g.lineTo(cs * 0.1, -cs * 0.38); g.lineTo(cs * 0.02, -cs * 0.29); g.fill();
      g.strokeStyle = c; g.lineWidth = cs * 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(cs * 0.22, cs * 0.14); g.quadraticCurveTo(cs * 0.42, cs * 0.12, cs * 0.36, -cs * 0.1); g.stroke();
      if (awake) {
        g.fillStyle = '#c6f25a'; [-1, 1].forEach(s => { g.beginPath(); g.ellipse(s * cs * 0.06, -cs * 0.18, cs * 0.035, cs * 0.028, 0, 0, 7); g.fill(); });
        g.fillStyle = '#111'; [-1, 1].forEach(s => { g.fillRect(s * cs * 0.06 - 1, -cs * 0.2, 2, cs * 0.045); });
      } else {
        g.strokeStyle = '#8f8aa8'; g.lineWidth = 1.5; [-1, 1].forEach(s => { g.beginPath(); g.arc(s * cs * 0.06, -cs * 0.19, cs * 0.03, 0.2, Math.PI - 0.2); g.stroke(); });
        g.fillStyle = '#cfcbe6'; g.font = '700 ' + Math.round(Math.max(12, cs * 0.18)) + 'px ' + FONT; g.textAlign = 'left'; g.fillText('z', cs * 0.16, -cs * 0.36); g.font = '700 ' + Math.round(Math.max(12, cs * 0.13)) + 'px ' + FONT; g.fillText('z', cs * 0.3, -cs * 0.48);
      }
      g.restore();
      if (awake) { const S = G.S, at = S.cat.at; for (let d = 1; d <= 8; d++) { const X = at % S.w + Game.DIRS[d][0], Y = ((at / S.w) | 0) + Game.DIRS[d][1]; if (X < 0 || Y < 0 || X >= S.w || Y >= S.h) continue; hatch(g, lay.ox + X * cs, lay.oy + Y * cs, cs, 'rgba(198,242,90,.16)'); } }
    }
    let nightCv = null;
    function darkness(g, sn) {
      const S = G.S, cs = lay.cs;
      if (!nightCv) nightCv = document.createElement('canvas');
      const W = Math.ceil(lay.W / 2), H = Math.ceil(lay.H / 2);                // the dark is soft: half the pixels will do
      if (nightCv.width !== W || nightCv.height !== H) { nightCv.width = W; nightCv.height = H; }
      const n = nightCv.getContext('2d');
      n.setTransform(0.5, 0, 0, 0.5, 0, 0); n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, lay.W, lay.H);
      n.fillStyle = 'rgba(6,6,16,.88)'; n.fillRect(lay.ox - 4, lay.oy - 4, lay.bw + 8, lay.bh + 8);
      n.globalCompositeOperation = 'destination-out';
      const lights = [];
      for (let i = 0; i < S.t.length; i++) if (S.t[i] === 'L') lights.push(i);
      sn.birds.forEach((b, i) => { if (S.sides[S.birds[i].side].human) lights.push(b.at); });
      lights.forEach(i => { const [x, y] = cellXY(i), gr = n.createRadialGradient(x, y, cs * 0.75, x, y, cs * 1.5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = gr; n.fillRect(x - cs * 1.6, y - cs * 1.6, cs * 3.2, cs * 3.2); });
      g.drawImage(nightCv, 0, 0, lay.W, lay.H);
      S.sides.forEach((sd, s) => { if (!sd.neutral) heap(g, s, sn.score[s], '', false); });      // the numbers stay readable
    }

    // the rivals: a bubble with what each wants, and as much of its flight as the difficulty shows
    function plans(g) {
      const S = G.S, n = showN(), hard = P.diff === 2 && !(G.lv.show > 0);
      S.birds.forEach((b, i) => {
        const pl = S.plans[i]; if (!pl) return;
        const s = b.side, col = colOf(s);
        if (n > 0) {
          const pts = [cellXY(b.at)];
          Game.path(S, b.at, pl.slice(0, n)).forEach(m => { if (m.via >= 0) pts.push(cellXY(m.via)); pts.push(cellXY(m.to)); });
          if (pts.length > 1) trail(g, pts, col, i);
        }
        if (!hard) bubble(g, i);
      });
    }
    function trail(g, pts, col, i) {
      const cs = lay.cs, off = ((i % 4) - 1.5) * cs * 0.05;
      g.save(); g.strokeStyle = K.alpha(col, 0.9); g.lineWidth = Math.max(3, cs * 0.06); g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([cs * 0.1, cs * 0.1]);
      g.beginPath(); pts.forEach((q, k) => { if (k) g.lineTo(q[0] + off, q[1] + off); else g.moveTo(q[0] + off, q[1] + off); }); g.stroke(); g.setLineDash([]);
      for (let k = 1; k < pts.length; k++) { if (pts[k][0] === pts[k - 1][0] && pts[k][1] === pts[k - 1][1]) continue; feather(g, pts[k][0] + off, pts[k][1] + off, Math.atan2(pts[k][1] - pts[k - 1][1], pts[k][0] - pts[k - 1][0]), cs * 0.2, col); }
      g.restore();
    }
    function feather(g, x, y, a, l, col) {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = K.alpha(col, 0.9); g.beginPath(); g.moveTo(l * 0.5, 0); g.quadraticCurveTo(0, -l * 0.34, -l * 0.6, 0); g.quadraticCurveTo(0, l * 0.34, l * 0.5, 0); g.fill();
      g.strokeStyle = 'rgba(10,10,20,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(l * 0.5, 0); g.lineTo(-l * 0.75, 0); g.stroke();
      g.restore();
    }
    function bubble(g, i) {
      const S = G.S, cs = lay.cs, b = S.birds[i], w = Game.wish(S, i), [x0, y0] = birdXY(Game.snap(S), i);
      if (!w) return;
      const up = ((b.at / S.w) | 0) === 0 ? 1 : -1, x = x0 + (face[i] || 1) * cs * 0.12, y = y0 + up * cs * (up > 0 ? 0.62 : 0.5) - (up > 0 ? 0 : cs * 0.08), r = Math.max(13, cs * 0.17);
      if (S.night && !lit(S.birds[i].at)) return;
      g.save();
      g.fillStyle = 'rgba(250,246,236,.95)'; g.strokeStyle = 'rgba(20,18,30,.6)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(x - (face[i] || 1) * r * 0.5, y - up * r * 1.15, r * 0.22, 0, 7); g.fill(); g.stroke();
      if (w.item != null) { const it = S.items.find(z => z.id === w.item); if (it) thing(g, it.k, x, y + r * 0.08, r * 0.55); }
      else if (w.nest) { nestIcon(g, x, y, r, colOf(b.side)); }
      else if (w.bird != null) { const o = S.birds[w.bird]; badge(g, x, y, r * 0.42, SHAPES[o.side] || 'circle', colOf(o.side)); if (b.carry && b.carry.k === 'e') thing(g, 'e', x + r * 0.5, y + r * 0.35, r * 0.3); }
      else if (w.flee) { g.fillStyle = '#16131f'; g.font = '900 ' + Math.round(r * 1.2) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x, y + 1); }
      g.restore();
    }
    function nestIcon(g, x, y, r, col) {
      g.strokeStyle = '#7a5a36'; g.lineWidth = r * 0.22; g.beginPath(); g.ellipse(x, y + r * 0.1, r * 0.6, r * 0.32, 0, 0, Math.PI); g.stroke();
      g.strokeStyle = col; g.lineWidth = r * 0.14; g.beginPath(); g.ellipse(x, y + r * 0.02, r * 0.62, r * 0.3, 0, 0, 7); g.stroke();
    }
    const lit = at => { const S = G.S; if (!S.night) return true; for (let i = 0; i < S.t.length; i++) if (S.t[i] === 'L' && Game.cheb(S, i, at) <= 1) return true; return Game.humanBirds(S).some(j => Game.cheb(S, S.birds[j].at, at) <= 1); };
    // your flight while you draw it: a bold line, numbered stops, and a spark where you will bump somebody
    function mineDraft(g) {
      const S = G.S, d = draft, cs = lay.cs, col = colOf(S.birds[d.bird].side), at0 = S.birds[d.bird].at;
      const pts = [cellXY(at0)];
      d.cells.forEach(c => { if (c.via >= 0) pts.push(cellXY(c.via)); pts.push(cellXY(c.to)); });
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(10,8,20,.55)'; g.lineWidth = Math.max(7, cs * 0.13); g.beginPath(); pts.forEach((q, k) => k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke();
      g.strokeStyle = col; g.lineWidth = Math.max(4, cs * 0.08); g.stroke();
      if (d.fx != null && d.cells.length < 3) { const e = pts[pts.length - 1]; g.strokeStyle = K.alpha(col, 0.35); g.setLineDash([5, 6]); g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(d.fx, d.fy); g.stroke(); g.setLineDash([]); }
      g.restore();
      stops(g, d.bird, d.cells.map(c => c.to), col);
    }
    function planned(g) {                                                // flights already drawn (two crows of your own)
      const S = G.S;
      Object.keys(G.plans).forEach(k => {
        const i = +k, sd = S.sides[S.birds[i].side];
        if (S.sides.filter(s => s.human).length > 1 && sd !== S.sides[S.birds[drawer() == null ? i : drawer()].side]) return;   // in a party the others' flights stay secret
        const ps = Game.path(S, S.birds[i].at, G.plans[i]), pts = [cellXY(S.birds[i].at)];
        ps.forEach(m => { if (m.via >= 0) pts.push(cellXY(m.via)); pts.push(cellXY(m.to)); });
        g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = K.alpha(colOf(S.birds[i].side), 0.7); g.lineWidth = Math.max(4, lay.cs * 0.07);
        g.beginPath(); pts.forEach((q, n) => n ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.restore();
        stops(g, i, ps.map(m => m.to), colOf(S.birds[i].side));
      });
    }
    function stops(g, bird, cells, col) {
      const S = G.S, cs = lay.cs, n = showN();
      const rivals = {};
      S.birds.forEach((b, i) => { if (S.plans[i]) { let at = b.at; Game.path(S, at, S.plans[i]).forEach((m, k) => { if (k < n) (rivals[k] = rivals[k] || []).push({ i, to: m.to, from: at }); at = m.to; }); } });
      let prev = S.birds[bird].at;
      const seen = {};
      cells.forEach((c, k) => {
        const r = Math.max(10, cs * 0.13), n = seen[c] = (seen[c] || 0) + 1, [x0, y0] = cellXY(c), x = x0 + (n - 1) * r * 1.5, y = y0 - (n - 1) * r * 0.5;
        const bump = (rivals[k] || []).some(o => (o.to === c && S.t[c] !== 'T') || (o.to === prev && o.from === c));
        g.fillStyle = col; g.strokeStyle = 'rgba(10,8,20,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#16131f'; g.font = '800 ' + Math.round(r * 1.25) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c === prev ? '‖' : String(k + 1), x, y + 1);
        if (bump) spark(g, x + r * 1.1, y - r * 1.1, r * 0.9);
        prev = c;
      });
    }
    function spark(g, x, y, r) {
      g.fillStyle = '#ffe14d'; g.strokeStyle = '#3a2a00'; g.lineWidth = 1.5; g.beginPath();
      for (let q = 0; q < 16; q++) { const a = q * Math.PI / 8, rr = q % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill(); g.stroke();
    }

    // ---------------------------------------------------------------- feathers, numbers, sounds
    function feathers(x, y, n) {
      if (K.still()) return;
      for (let q = 0; q < n; q++) { const a = Math.random() * 6.28, v = 40 + Math.random() * 120; fx.push({ kind: 'feather', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, a: Math.random() * 6, s: (Math.random() - 0.5) * 10, life: 0.7 + Math.random() * 0.5, t: 0, c: q % 4 ? '#14131d' : '#55689f' }); }
    }
    function pop(x, y, text, c, big) { fx.push({ kind: 'pop', x, y, text, c, big, t: 0, life: 1.1 }); F.say(text); }
    function screech(loud) {
      if (!F.soundOn) return;
      const a = K.audio(); if (!a) return;
      const t0 = a.currentTime + 0.005;
      [[620, 0], [760, 0.03]].forEach(([f0, dt]) => {
        try {
          const o = a.createOscillator(), bp = a.createBiquadFilter(), gn = a.createGain(), t = t0 + dt;
          o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 1.3, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + 0.22);
          bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 1.8;
          gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.12 * loud, t + 0.015); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
          o.connect(bp); bp.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + 0.26);
        } catch (e) {}
      });
      F.play('hit', { loud: 0.6 });
    }
    function wings(loud) { for (let q = 0; q < 3; q++) F.play('card', { after: q * 0.08, loud: loud * 1.2, up: -6 }); }
    F.onTheme(() => { bgKey = ''; draw(); });

    // ================================================================ start: the game that was left, or the first board not won
    const was = Game.cleanGame(P.cur);
    if (was && was.mode === 'level') setUp('level', LEVELS[was.idx], { idx: was.idx, S: was.S });
    else if (was && was.mode === 'daily' && was.day === today) setUp('daily', Game.dailyLevel(today), { day: today, S: was.S });
    else if (was && was.mode === 'free' && was.lv) setUp('free', was.lv, { S: was.S });
    else startLevel(Game.unlocked(D.state.st));
    F.peek = () => ({ G, lay, anim: !!anim, draft, cell: i => { const [x, y] = cellXY(i); const r = C.el.getBoundingClientRect(); return [r.left + x, r.top + y]; }, startLevel, startDaily, startFree, finish, flyNow: () => fly(), drawMs: () => { const a = performance.now(); draw(); return performance.now() - a; }, setDraft: (bird, dirs) => { draft = { bird, cells: [] }; Game.path(G.S, G.S.birds[bird].at, dirs).forEach((m, k) => draft.cells.push({ d: dirs[k], to: m.to, via: m.via, kind: m.kind })); draw(); }, boards, settings, fx: fx.length });
  }

  Cade.registerWidget({
    name: 'Council of Crows',
    description: 'Draw your crow’s flight and everybody flies at once: crows that bump into each other swap what they carry, so ram your rotten egg into the leader',
    icon: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M21 7.5L17.5 6c-2.5-1-4.5.5-5 3C9 9.5 6.5 12 5 15l-2.5 2.5 4.5-1c2 .5 5 .5 7-1s3-4.5 2.8-6.5z'/><path d='M10 17v3.5M13.2 16.6l1 3.9'/><circle cx='16' cy='7.6' r='.4'/></svg>",
    tags: 'game,board game,strategy,simultaneous,birds,crows,party,hot seat,daily,trading,puzzle',
    open
  });
})();
