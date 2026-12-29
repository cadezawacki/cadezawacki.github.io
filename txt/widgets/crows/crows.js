/* Council of Crows — plot three legs for every crow at once; then all fly, turn by turn. Birds that meet
 * on a roof or swap places trade what they carry; three or more squabble and drop it all. Bring shiny things
 * home to the nest. Six seasons of sittings before the Council (crows-story.js), free fields, hot seat, a daily.
 * Rules, the council's minds and the field maker need no page: node txt/widgets/crows/crows.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const WORKER = !NODE && typeof window === 'undefined' && typeof importScripts === 'function';
  // The rules need nothing from the page, so that this file can also be the council's worker:
  // chance that repeats (the kit's own, number for number) and a clamp.
  const R = {
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; },
    rng(seed) {
      let a = typeof seed === 'number' ? seed >>> 0 : R.hash(seed);
      const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      r.int = n => Math.floor(r() * n); r.pick = l => l[r.int(l.length)];
      r.shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = r.int(i + 1), t = l[i]; l[i] = l[j]; l[j] = t; } return l; };
      return r;
    }
  };

  // =========================================================================
  // The rules. A field is a grid of one-letter cells; birds and things are plain records,
  // so a game is a JSON value that can be kept, copied and played on anywhere.
  // =========================================================================
  //  .  roof      #  steeple (no way)   T  tree (no meetings, hides)   W  wire (look out: see rivals' first legs)
  //  C  chimney (lifts you one cell further; warm)   ^ > v <  wind (pushes one cell, also when you wait)
  //  S  scarecrow (no way; what it looks at frightens)   L  lighthouse (no way; its beam dazzles)
  //  =  railway (the train bumps)   V  vent (out of its twin)   G  grave with a candle   H  window sill   N  nest   ~  water (no landing)
  const DIRS = [[0, 0], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];   // wait, N, NE, E, SE, S, SW, W, NW
  const rot = (d, k) => (d ? (((d - 1 + k) % 8) + 8) % 8 + 1 : 0);                            // k eighths of a turn, clockwise
  const KINDS = ['button', 'cap', 'spoon', 'thimble', 'key', 'coin', 'ring', 'eye'];
  const WORTH = { button: 1, cap: 1, spoon: 2, thimble: 2, key: 3, coin: 3, ring: 4, eye: 5 };
  const ITEM_CH = { b: 'button', p: 'cap', s: 'spoon', t: 'thimble', k: 'key', o: 'coin', r: 'ring', e: 'eye' };
  const KIND_CH = { button: 'b', cap: 'p', spoon: 's', thimble: 't', key: 'k', coin: 'o', ring: 'r', eye: 'e' };
  const WIND = { '^': 1, '>': 3, 'v': 5, '<': 7 };
  const SET = 3, SET_BONUS = 3;
  const cheb = (S, a, b) => Math.max(Math.abs(a % S.w - b % S.w), Math.abs(((a / S.w) | 0) - ((b / S.w) | 0)));

  // The people of the council: who they are lives in the story file; here only how they fly.
  const KIN = {
    you: ['Tuck', 'Hob', 'Pim'], gorse: ['Gorse', 'Bailey', 'Usher'], sedge: ['Sedge', 'Moss', 'Burr'], pocket: ['Pocket', 'Penny', 'Pinch'],
    cinder: ['Cinder', 'Ash', 'Soot'], mae: ['Mae', 'June', 'Dot'], tarbuck: ['Tarbuck', 'Bosun', 'Cork'], echo: ['Echo', 'Again', 'Twice'],
    pell: ['Pell', 'Lace', 'Hush'], twins: ['Fennel', 'Fig', 'Fern'], mortlake: ['Mortlake', 'Yew', 'Vesper'], smudge: ['Smudge', 'Scuff', 'Nick'],
    quill: ['Quill', 'Ink', 'Nib'], glister: ['Glister'], p1: ['Ruby', 'Rust', 'Rook'], p2: ['Teal', 'Tansy', 'Tide'], p3: ['Rose', 'Rue', 'Reed'], p4: ['Sky', 'Slate', 'Sloe']
  };
  const COUNCIL = ['gorse', 'sedge', 'pocket', 'cinder', 'mae', 'tarbuck', 'echo', 'pell', 'twins', 'mortlake', 'smudge', 'quill'];

  const START = { A: 0, B: 1, D: 2, E: 3 };                      // where a bird of side 1, 2, 3, 4 starts (C is a chimney)
  function parse(lv) {
    const rows = lv.map, h = rows.length, w = rows[0].length, t = [], items = [], nests = {}, vents = [], graves = [], sills = [], scare = [], lamp = [], track = [], starts = {};
    let catAt = -1;
    const thing = (kind, at, lost) => items.push({ id: items.length, kind, at, by: -1, bank: -1, gone: 0, lost: lost ? 1 : 0 });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || '.', i = y * w + x;
      if (ITEM_CH[ch]) { t.push('.'); thing(ITEM_CH[ch], i); }
      else if (ch === 'x') { t.push('.'); thing(lv.lost ? lv.lost.kind : 'button', i, true); }
      else if (ch >= '1' && ch <= '4') { t.push('N'); nests[+ch - 1] = i; }
      else if (ch === 'M') { t.push('N'); nests.m = i; }
      else if (ch === 'c') { t.push('.'); catAt = i; }
      else if (START[ch] != null) { t.push('.'); (starts[START[ch]] = starts[START[ch]] || []).push(i); }
      else { t.push(ch); if (ch === 'V') vents.push(i); if (ch === 'G') graves.push(i); if (ch === 'H') sills.push(i); if (ch === 'S') scare.push(i); if (ch === 'L') lamp.push(i); if (ch === '=') track.push(i); }
    }
    return { w, h, t, items, nests, vents, graves, sills, scare, lamp, track, catAt, starts };
  }

  // A level → a game. o: { seed, human: [side indexes] }
  function build(lv, o) {
    o = o || {};
    const m = parse(lv), S = {
      v: 1, w: m.w, h: m.h, t: m.t, seed: String(o.seed || lv.id || 'field'), round: 0, turn: 0, rounds: lv.rounds || 8,
      rain: (lv.rain || []).slice(), cold: !!lv.cold, shift: !!lv.shift, sides: [], birds: [], items: m.items,
      vents: m.vents, sills: m.sills, scare: m.scare.map(at => ({ at, f: lv.face || 5 })), lamp: m.lamp.map(at => ({ at, f: lv.beam || 1 })),
      cat: null, train: null, candles: [], task: Object.assign({ kind: 'most' }, lv.task || {}), prize: -1, last: {}, lastDirs: {}, over: false, ret: 0, log: []
    };
    (lv.graves || '').split('').forEach((ch, k) => { const at = m.graves[k]; if (at == null) return; const kind = ch === 'x' ? (lv.lost ? lv.lost.kind : 'ring') : ITEM_CH[ch]; if (kind) S.items.push({ id: S.items.length, kind, at, by: -1, bank: -1, gone: 0, lost: ch === 'x' ? 1 : 0 }); });
    S.candles = m.graves.map((at, k) => ({ at, out: (lv.candles || [])[k] || 99 }));
    if (m.catAt >= 0 && lv.cat) {
      const path = [m.catAt]; let at = m.catAt;
      for (const c of lv.cat) { const d = { N: 1, E: 3, S: 5, W: 7 }[c]; at = at + DIRS[d][0] + DIRS[d][1] * m.w; path.push(at); }
      if (path[path.length - 1] === path[0]) path.pop();
      S.cat = path;
    }
    if (m.track.length && lv.train) S.train = { cells: m.track.sort((a, b) => a - b), rounds: lv.train.slice(), turn: lv.trainTurn == null ? 1 : lv.trainTurn };
    (lv.sides || []).forEach((sd, s) => {
      const who = sd.who || 'quill', neutral = who === 'glister', nest = neutral ? m.nests.m : m.nests[s];
      const side = { who, team: sd.team == null ? s : sd.team, human: sd.who === 'you' || (o.human || []).indexOf(s) >= 0, neutral, nest, str: sd.str, name: sd.name || null };
      S.sides.push(side);
      const kin = KIN[sd.kin || who] || KIN.quill;
      for (let k = 0; k < (sd.n || 2); k++) S.birds.push({ id: S.birds.length, side: s, at: (m.starts[s] && m.starts[s][k] != null) ? m.starts[s][k] : nest, carry: -1, lost: 0, warm: 1, name: kin[k % kin.length] });
    });
    let lost = S.items.find(it => it.lost);
    if (!lost && (S.task.kind === 'keep' || (S.task.kind === 'steal' && S.task.held != null))) { lost = { id: S.items.length, kind: lv.lost && ITEM_CH[KIND_CH[lv.lost.kind]] ? lv.lost.kind : 'ring', at: -1, by: -1, bank: -1, gone: 0, lost: 1 }; S.items.push(lost); }
    if (lost && /steal|keep|return/.test(S.task.kind)) {
      S.prize = lost.id;
      if (S.task.kind === 'keep') { const b = S.birds.find(x => x.side === 0); if (b) { lost.by = b.id; lost.at = -1; b.carry = lost.id; } }
      if (S.task.kind === 'steal' && S.task.held != null) { const b = S.birds.find(x => x.side === S.task.held); if (b) { lost.by = b.id; lost.at = -1; b.carry = lost.id; } }
    }
    S.birds.forEach(b => { S.last[b.id] = [b.at]; });
    return S;
  }

  const passable = (S, x, y) => x >= 0 && y >= 0 && x < S.w && y < S.h && '#SL~'.indexOf(S.t[y * S.w + x]) < 0;
  const windAt = (S, at) => { const d = WIND[S.t[at]]; return d ? (S.shift ? rot(d, 2 * S.round) : d) : 0; };
  const twin = (S, at) => { const k = S.vents.indexOf(at); return k < 0 ? at : (S.vents[k ^ 1] == null ? at : S.vents[k ^ 1]); };
  const legsOf = S => (S.rain.indexOf(S.round + 1) >= 0 ? 2 : 3);
  const stepNo = (S, k) => S.round * 3 + (k == null ? S.turn : k);
  const lit = (S, at) => S.candles.some(c => c.at === at && S.round + 1 < c.out);

  // Where one bird gets to with one leg, on its own: → { at, via: cells on the way, tag }
  function fly(S, from, d) {
    const w = S.w; let at = from, tag = '';
    const via = [];
    if (d) {
      const nx = from % w + DIRS[d][0], ny = ((from / w) | 0) + DIRS[d][1];
      if (passable(S, nx, ny)) {
        at = ny * w + nx;
        if (S.t[at] === 'C') { const x2 = nx + DIRS[d][0], y2 = ny + DIRS[d][1]; if (passable(S, x2, y2)) { via.push(at); at = y2 * w + x2; tag = 'lift'; } }
        if (S.t[at] === 'V') { const o = twin(S, at); if (o !== at) { via.push(at); at = o; tag = 'vent'; } }
      } else tag = 'bonk';
    }
    const wd = windAt(S, at);
    if (wd) { const x = at % w + DIRS[wd][0], y = ((at / w) | 0) + DIRS[wd][1]; if (passable(S, x, y)) { via.push(at); at = y * w + x; tag = tag || 'gust'; } }
    return { at, via, tag };
  }
  // What frightens, dazzles or bumps in step k of this round
  const catAt = (S, g) => (S.cat ? S.cat[((g % S.cat.length) + S.cat.length) % S.cat.length] : -1);
  function scareCells(S) {
    const out = [];
    S.scare.forEach(sc => { const f = rot(sc.f, 2 * S.round), x = sc.at % S.w, y = (sc.at / S.w) | 0; [f, rot(f, -1), rot(f, 1)].forEach(d => { const nx = x + DIRS[d][0], ny = y + DIRS[d][1]; if (passable(S, nx, ny)) out.push(ny * S.w + nx); }); });
    return out;
  }
  function beamCells(S, k) {
    const out = [];
    S.lamp.forEach(l => { const d = rot(l.f, stepNo(S, k)); let x = l.at % S.w, y = (l.at / S.w) | 0; for (let n = 0; n < 4; n++) { x += DIRS[d][0]; y += DIRS[d][1]; if (!passable(S, x, y)) break; out.push(y * S.w + x); } });
    return out;
  }
  const trainNow = (S, k) => !!(S.train && S.train.rounds.indexOf(S.round + 1) >= 0 && S.train.turn === k);
  const safe = (S, at) => S.t[at] === 'T' || (S.t[at] === 'N' && S.task.kind !== 'keep');      // when the council searches, nests are no shelter

  // Marginal worth of a thing to a side: a third of a kind completes a set
  function setCount(S, s, kind) { let n = 0; for (const it of S.items) if (it.bank === s && it.kind === kind) n++; return n; }
  function score(S, s) {
    const c = {}; let v = 0;
    for (const it of S.items) if (it.bank === s) { v += WORTH[it.kind]; c[it.kind] = (c[it.kind] || 0) + 1; }
    for (const k in c) v += SET_BONUS * Math.floor(c[k] / SET);
    return v;
  }
  const teamScore = (S, team) => S.sides.reduce((a, sd, s) => a + (sd.team === team && !sd.neutral ? score(S, s) : 0), 0);

  // One turn for everybody at once. plans: { birdId: [d, d, d] }. → what happened (for the film), or null when quick
  function step(S, plans, quiet) {
    const k = S.turn, g = stepNo(S), rainy = legsOf(S) < 3 && k === 2, B = S.birds, n = B.length;
    const pre = new Array(n), dest = new Array(n), busy = new Array(n).fill(0), ev = quiet ? null : { k, moves: [], frights: [], dazzles: [], bumps: [], meets: [], squabbles: [], picks: [], banks: [], returns: [], drops: [], rests: [], train: false, cat: null, beam: null };
    for (let i = 0; i < n; i++) {
      const b = B[i]; pre[i] = b.at;
      let d = ((plans && plans[b.id]) || [])[k] | 0;
      if (d < 0 || d > 8) d = 0;
      if (b.lost > 0) { d = 0; b.lost--; if (ev) ev.rests.push(b.id); }
      if (rainy) d = 0;
      const f = fly(S, b.at, d);
      dest[i] = f.at;
      if (ev) ev.moves.push({ id: b.id, from: b.at, via: f.via, to: f.at, tag: f.tag, d });
    }
    // what frightens: the cat's next place, what the scarecrow looks at
    const drop = (b, at) => { if (b.carry >= 0) { const it = S.items[b.carry]; it.by = -1; it.at = at; b.carry = -1; if (ev) ev.drops.push([b.id, it.id, at]); } };
    const c0 = catAt(S, g), c1 = catAt(S, g + 1), scare = S.scare.length ? scareCells(S) : null, beam = S.lamp.length ? beamCells(S, k) : null, train = trainNow(S, k);
    if (ev) { ev.cat = S.cat ? [c0, c1] : null; ev.beam = beam; ev.train = train; }
    for (let i = 0; i < n; i++) {
      const b = B[i], at = dest[i];
      const fright = (S.cat && (at === c1 || (pre[i] === c1 && at === c0))) || (scare && scare.indexOf(at) >= 0 && S.t[at] !== 'T');
      if (fright) { drop(b, at); dest[i] = pre[i] === c1 ? at : pre[i]; busy[i] = 1; if (ev) ev.frights.push(b.id); continue; }
      if (train && S.t[at] === '=') {
        drop(b, at); busy[i] = 1;
        const x = at % S.w, y = (at / S.w) | 0, up = passable(S, x, y - 1) && S.t[at - S.w] !== '=' ? at - S.w : passable(S, x, y + 1) && S.t[at + S.w] !== '=' ? at + S.w : at;
        dest[i] = up; if (ev) ev.bumps.push(b.id);
        continue;
      }
      if (beam && beam.indexOf(at) >= 0 && !safe(S, at)) { b.lost = Math.max(b.lost, 1); if (ev) ev.dazzles.push(b.id); }
    }
    if (train) { const end = S.train.cells[S.train.cells.length - 1]; for (const it of S.items) if (it.at >= 0 && it.by < 0 && S.t[it.at] === '=') it.at = end; }
    for (let i = 0; i < n; i++) B[i].at = dest[i];
    // meetings: one cell or swapped places, not in trees or nests; each group is one meeting
    const up = Array.from({ length: n }, (x, i) => i), find = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
    const meet = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (busy[i] || safe(S, dest[i])) continue;
      for (let j = i + 1; j < n; j++) {
        if (busy[j] || safe(S, dest[j])) continue;
        if (dest[i] === dest[j] || (pre[i] === dest[j] && pre[j] === dest[i] && pre[i] !== dest[i])) { up[find(i)] = find(j); meet[i] = meet[j] = 1; }
      }
    }
    const groups = {};
    for (let i = 0; i < n; i++) if (meet[i]) (groups[find(i)] = groups[find(i)] || []).push(i);
    for (const r in groups) {
      const gr = groups[r];
      if (gr.length === 2) {
        const a = B[gr[0]], b = B[gr[1]], ca = a.carry, cb = b.carry;
        a.carry = cb; b.carry = ca;
        if (ca >= 0) S.items[ca].by = b.id;
        if (cb >= 0) S.items[cb].by = a.id;
        if (ev) ev.meets.push([a.id, b.id, ca, cb]);
        if (S.stats) { S.stats.m[a.side]++; S.stats.m[b.side]++; if (ca < 0 && cb >= 0) S.stats.gain[a.side] += WORTH[S.items[cb].kind]; if (cb < 0 && ca >= 0) S.stats.gain[b.side] += WORTH[S.items[ca].kind]; }
      } else {
        // a squabble: everyone drops what they carry and is chased off, back where they came from (or a square homeward)
        const where = dest[gr[0]];
        gr.forEach(i => { drop(B[i], dest[i]); if (S.stats) S.stats.m[B[i].side]++; });
        if (ev) ev.scuffles = (ev.scuffles || []).concat([where]);
        gr.forEach(i => { busy[i] = 1; dest[i] = pre[i] !== dest[i] ? pre[i] : homeward(S, B[i].side, dest[i]); B[i].at = dest[i]; });
        if (ev) ev.squabbles.push(gr.map(i => B[i].id));
      }
    }
    // an empty beak takes the best thing where it is (not under a lit candle): alone, or the one that was there first
    const want = {};
    for (let i = 0; i < n; i++) if (!busy[i] && B[i].carry < 0) (want[dest[i]] = want[dest[i]] || []).push(i);
    for (const c in want) {
      if (want[c].length !== 1) { const first = want[c].filter(i => pre[i] === dest[i]); if (first.length !== 1) continue; want[c] = first; }
      const at = +c; if (lit(S, at)) continue;
      let best = -1;
      for (const it of S.items) if (it.at === at && it.by < 0 && it.bank < 0 && !it.gone && (best < 0 || WORTH[it.kind] > WORTH[S.items[best].kind])) best = it.id;
      if (best >= 0) { const b = B[want[c][0]], it = S.items[best]; it.at = -1; it.by = b.id; b.carry = best; if (ev) ev.picks.push([b.id, best]); }
    }
    // home: a full beak on its own nest; a thing that was asked for, on a sill
    for (let i = 0; i < n; i++) {
      const b = B[i]; if (b.carry < 0) continue;
      const it = S.items[b.carry];
      if (dest[i] === S.sides[b.side].nest && !(S.task.kind === 'keep' && it.id === S.prize)) { it.by = -1; it.bank = b.side; b.carry = -1; if (ev) ev.banks.push([b.id, it.id, WORTH[it.kind]]); }
      else if (S.t[dest[i]] === 'H' && S.task.kind === 'return' && it.id === S.prize && S.sides[b.side].team === S.sides[0].team) { it.by = -1; it.gone = 1; b.carry = -1; S.ret++; if (ev) ev.returns.push([b.id, it.id]); }
    }
    if (S.cold) for (let i = 0; i < n; i++) if (warmAt(S, B[i])) B[i].warm = 1;
    if (!quiet) for (let i = 0; i < n; i++) (S.trail = S.trail || {}, S.trail[B[i].id] = S.trail[B[i].id] || [pre[i]]).push(dest[i]);
    S.turn++;
    if (S.turn >= 3) endRound(S, plans, ev, quiet);
    return ev;
  }
  // one square nearer the own nest (the first such, in compass order), or stay
  function homeward(S, s, at) {
    const d = distFrom(S, S.sides[s].nest), x = at % S.w, y = (at / S.w) | 0;
    let best = at;
    for (let k = 1; k <= 8; k++) { const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (!passable(S, nx, ny)) continue; const j = ny * S.w + nx; if (d[j] < d[best]) best = j; }
    return best;
  }
  function warmAt(S, b) {
    if (b.at === S.sides[b.side].nest) return true;
    const x = b.at % S.w, y = (b.at / S.w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < S.w && ny < S.h && S.t[ny * S.w + nx] === 'C') return true; }
    return false;
  }
  function endRound(S, plans, ev, quiet) {
    if (S.cold) S.birds.forEach(b => { if (!b.warm) { b.lost = Math.max(b.lost, 1); if (ev) (ev.cold = ev.cold || []).push(b.id); } b.warm = warmAt(S, b) ? 1 : 0; });
    if (!quiet) { S.birds.forEach(b => { S.last[b.id] = (S.trail && S.trail[b.id]) || [b.at]; S.lastDirs[b.id] = ((plans && plans[b.id]) || [0, 0, 0]).slice(0, 3).map(d => d | 0); }); S.trail = {}; }
    S.turn = 0; S.round++;
    if (finished(S)) S.over = true;
  }
  // A whole round: three turns. → the three turns' events
  function round(S, plans) { const out = []; for (let k = 0; k < 3 && !S.over; k++) out.push(step(S, plans)); return out; }

  // ---- has it ended, and how did it go for side 0 (the one who plays the task)
  function hasSet(S, s, kind) { const c = {}; for (const it of S.items) if (it.bank === s) c[it.kind] = (c[it.kind] || 0) + 1; return kind ? (c[kind] || 0) >= SET : Object.keys(c).some(k => c[k] >= SET); }
  function decided(S) {                                  // → 1 won, -1 lost, 0 not yet
    const T = S.task, lost = S.prize >= 0 ? S.items[S.prize] : null, mine = lost && lost.bank >= 0 && S.sides[lost.bank].team === S.sides[0].team;
    if (T.kind === 'reach' && score(S, 0) >= T.n) return 1;
    if (T.kind === 'set' && hasSet(S, 0, T.of)) return 1;
    if (T.kind === 'steal' && lost) { if (mine) return 1; if (lost.bank >= 0) return -1; }
    if (T.kind === 'keep' && lost && lost.bank >= 0 && !mine) return -1;
    if (T.kind === 'return' && S.ret >= (T.n || 1)) return 1;
    if (T.kind === 'return' && lost && lost.bank >= 0) return -1;
    return 0;
  }
  const finished = S => S.round >= S.rounds || decided(S) !== 0;
  // The best side(s) on shine, without the magpie: → [side indexes]
  function leaders(S) {
    let best = -1, out = [];
    S.sides.forEach((sd, s) => { if (sd.neutral) return; const v = score(S, s); if (v > best) { best = v; out = [s]; } else if (v === best) out.push(s); });
    return out;
  }
  function outcome(S) {
    const T = S.task, d = decided(S), lost = S.prize >= 0 ? S.items[S.prize] : S.items.find(it => it.lost);
    let win;
    if (T.kind === 'most') { const l = leaders(S); win = l.length === 1 && l[0] === 0; }
    else if (T.kind === 'team') { const mine = teamScore(S, S.sides[0].team); win = S.sides.every((sd, s) => sd.neutral || sd.team === S.sides[0].team || teamScore(S, sd.team) < mine); }
    else if (T.kind === 'keep') { const b = lost && lost.by >= 0 ? S.birds[lost.by] : null; win = d >= 0 && !!(b && S.sides[b.side].team === S.sides[0].team); }
    else win = d === 1;
    const me = score(S, 0), rivals = S.sides.map((sd, s) => (s && !sd.neutral && sd.team !== S.sides[0].team ? score(S, s) : -1)).filter(v => v >= 0);
    const top = rivals.length ? Math.max.apply(null, rivals) : 0, found = !!(lost && lost.lost && ((lost.bank >= 0 && S.sides[lost.bank].team === S.sides[0].team) || (lost.gone && S.task.kind === 'return') || (T.kind === 'keep' && win)));
    const ahead = T.kind === 'most' ? me >= top + 4 : T.kind === 'team' ? win && teamScore(S, S.sides[0].team) >= top + 4 : me > top;
    const stars = win ? 1 + (ahead ? 1 : 0) + (found ? 1 : 0) : 0;
    return { win, stars, me, top, found, scores: S.sides.map((sd, s) => score(S, s)) };
  }

  // =========================================================================
  // The council's minds. Every flight of one bird is tried on its own, the best few are then flown
  // against a handful of guesses of what everybody else does; the mean of the outcomes decides.
  // A persona narrows the flights it would fly or adds what it cares about.
  // =========================================================================
  const STR = [{ n: 4, m: 1, pick: 4, riv: 0 }, { n: 8, m: 2, pick: 2, riv: 0 }, { n: 14, m: 3, pick: 1, riv: 0.2 }, { n: 22, m: 5, pick: 1, riv: 0.35 }, { n: 30, m: 7, pick: 1, riv: 0.5 }];
  const near = (a, b) => a && b && (a === b || rot(a, 1) === b || rot(a, -1) === b);
  const PERSONA = {
    gorse: { ok: d => d.every(x => x % 2 === 1 || x === 0) },                     // only straight lines: the law is straight
    sedge: { ok: d => d[0] === 0 },                                                // rests first, always
    pocket: { greed: 1.4, blind: true },                                           // the shiniest, and never mind who is in the way
    cinder: { ok: d => !(d.length > 2 && d[1] && d[2] && near(d[1], d[2])) },     // the last leg breaks away
    mae: { ok: d => !(d.length > 2 && d[1] && d[2] !== rot(d[1], -2)) },          // the third leg turns left
    tarbuck: { hunt: 2.4 },                                                        // after the fullest beak
    echo: { copy: 9 },                                                             // flies what you flew
    pell: { shy: 7 },                                                              // never meets anybody
    twins: { sets: 2 },                                                            // three of a kind
    mortlake: { perch: 1.6 },                                                      // waits in trees and on wires
    smudge: { hunt: 1.2, thief: 1.5 },                                             // an empty beak and somebody else's spoon
    quill: {},
    glister: { greed: 1.2, shy: 4, carryShy: true },
    you: {}
  };
  const persona = who => PERSONA[who] || PERSONA.quill;

  // Distances on the field from every nest (king moves round the steeples): cached for each field
  const DIST = new Map();
  function distFrom(S, from) {
    const key = S.t.join('') + '|' + S.w + '|' + from;
    let d = DIST.get(key);
    if (d) return d;
    d = new Array(S.t.length).fill(99); d[from] = 0;
    const q = [from];
    for (let i = 0; i < q.length; i++) { const a = q[i], x = a % S.w, y = (a / S.w) | 0; for (let k = 1; k <= 8; k++) { const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (!passable(S, nx, ny)) continue; const b = ny * S.w + nx; if (d[b] > d[a] + 1) { d[b] = d[a] + 1; q.push(b); } } }
    if (DIST.size > 400) DIST.clear();
    DIST.set(key, d);
    return d;
  }
  const homeDist = (S, s, at) => distFrom(S, S.sides[s].nest)[at];

  function valueOf(S, s, id, P) {
    const it = S.items[id]; let v = WORTH[it.kind] * (P.greed || 1);
    const have = setCount(S, s, it.kind) % SET;
    if (have === SET - 1) v += SET_BONUS * (P.sets || 1); else if (P.sets && have) v += P.sets;
    if (id === S.prize) v *= S.task.kind === 'keep' ? 4 : S.sides[s].team === S.sides[0].team ? 3 : 1.5;
    if (S.task.kind === 'set' && S.task.of === it.kind && s === 0) v += 2;
    return v;
  }
  const lying = (S, it) => it.at >= 0 && it.by < 0 && it.bank < 0 && !it.gone;
  // How good a game is for side s: shine at home, and what is on the way home
  function worth(S, s, P) {
    const sd = S.sides[s], left = (S.rounds - S.round) * 3 - S.turn;
    let v = 12 * score(S, s);
    if (S.task.kind === 'set' && sd.team === S.sides[0].team) { let n = 0; for (const it of S.items) if (it.bank === s && it.kind === S.task.of) n++; v += 16 * Math.min(SET, n); }
    if (S.task.kind === 'return' && sd.team === S.sides[0].team) v += 60 * S.ret;
    for (const b of S.birds) {
      if (b.side !== s) continue;
      if (b.carry >= 0) {
        const it = S.items[b.carry];
        if (S.task.kind === 'return' && it.id === S.prize && sd.team === S.sides[0].team && S.sills.length) { const dn = Math.min.apply(null, S.sills.map(h => cheb(S, b.at, h))); v += dn <= left ? 40 - dn * 2 : 0; continue; }
        if (S.task.kind === 'keep' && it.id === S.prize && sd.team === S.sides[0].team) {   // the one who keeps it: far from beaks
          let dn = 9; for (const o of S.birds) if (S.sides[o.side].team !== sd.team) dn = Math.min(dn, cheb(S, b.at, o.at));
          v += 60 + Math.min(dn, 4) * 8; continue;
        }
        if (S.task.kind === 'steal' && it.id === S.prize && sd.team === S.sides[0].team) v += 80;
        const dn = homeDist(S, s, b.at);
        v += dn <= left ? valueOf(S, s, b.carry, P) * (8 - 0.5 * dn) : 0.3;
        if (P.carryShy) v -= 0;
      } else {
        let best = 0;
        for (const it of S.items) {
          if (!lying(S, it) || lit(S, it.at)) continue;
          const db = cheb(S, b.at, it.at), dn = homeDist(S, s, it.at);
          if (db + dn > left + 1) continue;
          const val = valueOf(S, s, it.id, P) * 4 / (1 + db);
          if (val > best) best = val;
        }
        const chase = S.task.kind === 'steal' && sd.team === S.sides[0].team;
        if (P.hunt || P.thief || chase || (S.task.kind === 'keep' && s !== 0 && sd.team !== S.sides[0].team)) {
          for (const o of S.birds) {
            if (o.carry < 0 || S.sides[o.side].team === sd.team) continue;
            if (chase && !P.hunt && !P.thief && o.carry !== S.prize) continue;
            const keep = (S.task.kind === 'keep' && s !== 0) || chase ? o.carry === S.prize : false;
            const run = keep && S.task.kind === 'steal' ? Math.min(1, homeDist(S, o.side, o.at) / 3) : 1;   // nearly home: as good as banked
            const val = (valueOf(S, s, o.carry, P) * (P.hunt || 1) + (keep ? 30 : 0)) * 2.4 * run / (1 + cheb(S, b.at, o.at));
            if (val > best) best = val;
          }
        }
        v += best;
      }
      if (P.perch && (S.t[b.at] === 'T' || S.t[b.at] === 'W')) v += P.perch;
    }
    return v;
  }
  function judge(S2, s, P, riv) {
    let v = worth(S2, s, P);
    const sd = S2.sides[s];
    S2.sides.forEach((o, j) => { if (j === s) return; if (o.team === sd.team && !o.neutral) v += worth(S2, j, PERSONA.quill) * 0.8; else if (riv && !o.neutral) v -= riv * worth(S2, j, PERSONA.quill) / Math.max(1, S2.sides.length - 1); });
    if (S2.stats) { if (P.shy) v -= P.shy * S2.stats.m[s]; if (P.thief) v += P.thief * S2.stats.gain[s]; }
    return v;
  }
  // A light copy: what a step changes
  function copy(S) {
    const o = Object.assign({}, S);
    o.birds = S.birds.map(b => Object.assign({}, b)); o.items = S.items.map(it => Object.assign({}, it)); o.task = S.task;
    o.stats = { m: S.sides.map(() => 0), gain: S.sides.map(() => 0) };
    return o;
  }
  function simulate(S, plans) { const o = copy(S); for (let k = 0; k < 3 && !o.over; k++) step(o, plans, true); return o; }

  // Every flight one bird could fly this round (persona's way), each tried alone
  function solo(S, b, dirs) {
    const out = []; let at = b.at, lost = b.lost, carry = b.carry;
    for (let k = 0; k < dirs.length; k++) {
      let d = dirs[k];
      if (lost > 0) { d = 0; lost--; }
      if (legsOf(S) < 3 && k === 2) d = 0;
      const f = fly(S, at, d), g = stepNo(S, k), c1 = catAt(S, g + 1), c0 = catAt(S, g);
      let to = f.at, scared = false, dazzled = false;
      if ((S.cat && (to === c1 || (at === c1 && to === c0))) || (S.scare.length && S.t[to] !== 'T' && scareCells(S).indexOf(to) >= 0)) { scared = true; to = at === c1 ? to : at; }
      else if (trainNow(S, k) && S.t[to] === '=') { scared = true; }
      else if (S.lamp.length && !safe(S, to) && beamCells(S, k).indexOf(to) >= 0) { dazzled = true; lost = Math.max(lost, 1); }
      out.push({ at: to, via: f.via, tag: f.tag, scared, dazzled, from: at });
      at = to;
    }
    return out;
  }
  function allDirs(S, b, P) {
    const L = legsOf(S), out = [], ok = P.ok;
    const go = (pre) => { if (pre.length === 3) { if (!ok || ok(pre)) out.push(pre); return; } const k = pre.length; if (k < b.lost || k >= L) { go(pre.concat(0)); return; } for (let d = 0; d <= 8; d++) go(pre.concat(d)); };
    go([]);
    if (!out.length) out.push([0, 0, 0]);
    return out;
  }
  function guess(S, b, P, path, taken) {
    let c = b.carry, v = 0;
    const s = b.side, nest = S.sides[s].nest;
    path.forEach(p => {
      if (p.scared && c >= 0) { v -= valueOf(S, s, c, P) * 4; c = -1; }
      if (c < 0 && !p.scared && !lit(S, p.at)) {
        let best = -1;
        for (const it of S.items) if (it.at === p.at && lying(S, it) && !taken[it.id] && (best < 0 || WORTH[it.kind] > WORTH[S.items[best].kind])) best = it.id;
        if (best >= 0) { c = best; v += valueOf(S, s, best, P) * 5; }
      }
      const ret = c >= 0 && c === S.prize && S.task.kind === 'return' && S.sides[s].team === S.sides[0].team;
      if (ret && S.t[p.at] === 'H') { v += 150; c = -1; }
      else if (c >= 0 && p.at === nest && !ret && !(S.task.kind === 'keep' && c === S.prize)) { v += valueOf(S, s, c, P) * 12; c = -1; }
      if (p.dazzled) v -= 2;
    });
    const end = path[path.length - 1].at, team = S.sides[s].team, T = S.task;
    if (c >= 0 && T.kind === 'keep' && c === S.prize) {                 // hold it: shelter in trees, away from beaks
      let dn = 9; for (const o of S.birds) if (S.sides[o.side].team !== team) dn = Math.min(dn, cheb(S, end, o.at));
      v += 30 + (S.t[end] === 'T' ? 14 : 0) + Math.min(dn, 4) * 5;
    } else if (c >= 0 && c === S.prize && T.kind === 'return' && team === S.sides[0].team && S.sills.length) {
      v += 60 - 4 * Math.min.apply(null, S.sills.map(h => cheb(S, end, h)));
    } else if (c >= 0) v += valueOf(S, s, c, P) * (6 - 0.7 * homeDist(S, s, end));
    else {
      const chase = (T.kind === 'steal' && team === S.sides[0].team) || (T.kind === 'keep' && team !== S.sides[0].team);
      if (chase && S.prize >= 0) { const h = S.items[S.prize].by; if (h >= 0 && S.sides[S.birds[h].side].team !== team) v += 40 / (1 + cheb(S, end, S.birds[h].at)); }
      let best = 0;
      for (const it of S.items) if (lying(S, it) && !taken[it.id] && !lit(S, it.at)) { const val = valueOf(S, s, it.id, P) * 4 / (1 + cheb(S, end, it.at)); if (val > best) best = val; }
      if (P.hunt || P.thief) for (const o of S.birds) if (o.carry >= 0 && S.sides[o.side].team !== S.sides[s].team) { const val = valueOf(S, s, o.carry, P) * (P.hunt || 1) * 2 / (1 + cheb(S, end, o.at)); if (val > best) best = val; }
      v += best;
    }
    if (P.perch && (S.t[end] === 'T' || S.t[end] === 'W')) v += P.perch * 2;
    return v;
  }
  // → the n best flights of a bird by itself, different in where they lead: [{ dirs, v, path }]
  const TOPS = new Map();
  const sig = S => S.seed + '|' + S.round + '|' + S.turn + '|' + S.birds.map(b => b.at + ',' + b.carry + ',' + b.lost).join(';') + '|' + S.items.map(it => it.at + ',' + it.by + ',' + it.bank + ',' + it.gone).join(';');
  function tops(S, b, P, n, taken) {
    const sg = sig(S);
    let cache = TOPS.get(sg);
    if (!cache) { if (TOPS.size > 40) TOPS.clear(); cache = {}; TOPS.set(sg, cache); }
    const key = b.id + ':' + n + ':' + (P.ok ? 'p' : '') + Object.keys(taken || {}).join(',');
    if (cache[key]) return cache[key];
    const seen = {}, list = [];
    for (const dirs of allDirs(S, b, P)) {
      const path = solo(S, b, dirs), k = path.map(p => p.at).join(',');
      const v = guess(S, b, P, path, taken || {}) - dirs.filter(d => d).length * 0.01;
      if (seen[k] != null && list[seen[k]].v >= v) continue;
      if (seen[k] != null) list[seen[k]] = { dirs, v, path }; else { seen[k] = list.length; list.push({ dirs, v, path }); }
    }
    list.sort((a, c) => c.v - a.v);
    return (cache[key] = list.slice(0, n));
  }
  // What another bird will likely do: → [{ dirs, w }]
  function foresee(S, b) {
    const sd = S.sides[b.side], P = sd.human ? PERSONA.quill : persona(sd.who), t = tops(S, b, P, 2, null), out = [];
    if (t[0]) out.push({ dirs: t[0].dirs, w: 0.45 });
    if (t[1]) out.push({ dirs: t[1].dirs, w: 0.22 });
    out.push({ dirs: [0, 0, 0], w: 0.12 });
    const last = S.lastDirs[b.id];
    if (sd.human && last && last.some(d => d)) out.push({ dirs: last, w: 0.21 }); else if (t[2]) out.push({ dirs: t[2].dirs, w: 0.21 });
    return out;
  }
  function echoOf(S, s, b) {
    const own = S.birds.filter(x => x.side === s), k = own.indexOf(b), you = S.birds.filter(x => S.sides[x.side].human && S.sides[x.side].team !== S.sides[s].team);
    if (!you.length) return null;
    const v = you[k % you.length], last = S.lastDirs[v.id];
    return last && last.some(d => d) ? last.slice() : null;
  }
  // The plans of side s for this round: { birdId: [d, d, d] }. Repeatable: the same game gives the same plans.
  function think(S, s, strength) {
    const sd = S.sides[s], P = persona(sd.who), cfg = STR[R.clamp(strength | 0, 0, 4)], r = R.rng(S.seed + ':' + S.round + ':' + s);
    const own = S.birds.filter(b => b.side === s), others = S.birds.filter(b => b.side !== s), m = P.blind ? 1 : cfg.m;
    const fore = {}; others.forEach(b => { fore[b.id] = foresee(S, b); });
    const worlds = [];
    for (let k = 0; k < m; k++) {
      const wd = {};
      others.forEach(b => { const f = fore[b.id]; if (!k) { wd[b.id] = f[0].dirs; return; } let x = r(), i = 0; while (i < f.length - 1 && x > f[i].w) { x -= f[i].w; i++; } wd[b.id] = f[i].dirs; });
      worlds.push(wd);
    }
    const plan = {}, cands = {};
    own.forEach(b => {
      const c = tops(S, b, P, cfg.n, null).slice(), e = P.copy ? echoOf(S, s, b) : null;
      if (e && (!P.ok || P.ok(e))) c.unshift({ dirs: e, v: 0, copy: true });
      cands[b.id] = c; plan[b.id] = c[0] ? c[0].dirs : [0, 0, 0];
    });
    own.slice().sort((a, b) => (b.carry >= 0) - (a.carry >= 0) || a.id - b.id).forEach(b => {
      const list = cands[b.id].map(c => {
        let sum = 0;
        for (const wd of worlds) { const pl = Object.assign({}, wd, plan); pl[b.id] = c.dirs; sum += judge(simulate(S, pl), s, P, cfg.riv); }
        return { dirs: c.dirs, v: sum / worlds.length + (c.copy ? P.copy : 0) };
      });
      list.sort((a, c) => c.v - a.v);
      const pick = list[Math.min(list.length - 1, cfg.pick > 1 ? r.int(Math.min(cfg.pick, list.length)) : 0)];
      plan[b.id] = pick ? pick.dirs : [0, 0, 0];
    });
    return plan;
  }
  // Knowing what everybody else does, the best answer for side s (the tests' sure hand; also "Suggest")
  function answer(S, s, plans, n, riv) {
    const own = S.birds.filter(b => b.side === s), P = PERSONA.quill, plan = Object.assign({}, plans);
    own.forEach(b => { const t = tops(S, b, P, 1, null); plan[b.id] = t[0] ? t[0].dirs : [0, 0, 0]; });
    for (let pass = 0; pass < 2; pass++) own.forEach(b => {
      let best = null, bv = -1e9;
      tops(S, b, P, n || 30, null).concat([{ dirs: [0, 0, 0] }]).forEach(c => { const pl = Object.assign({}, plan); pl[b.id] = c.dirs; const S2 = simulate(S, pl), d = decided(S2); const v = judge(S2, s, P, riv == null ? 0.6 : riv) + (d > 0 ? 500 : d < 0 ? -500 : 0); if (v > bv) { bv = v; best = c.dirs; } });
      plan[b.id] = best;
    });
    const out = {}; own.forEach(b => { out[b.id] = plan[b.id]; });
    return out;
  }
  // Everyone the program plays for, this round
  function councilPlans(S, strengths) {
    const plans = {};
    S.sides.forEach((sd, s) => { if (sd.human) return; Object.assign(plans, think(S, s, strengths ? strengths[s] : 2)); });
    return plans;
  }

  // =========================================================================
  // Fields made by the program: rotationally fair, the dull ones thrown away
  // =========================================================================
  const TWISTS = ['trees', 'wind', 'shift', 'wires', 'chimneys', 'cold', 'rain', 'cat', 'scare', 'lamp', 'train', 'vents', 'candles'];
  function gen(seed, o) {
    o = Object.assign({ size: 9, sides: 2, crows: 2, rounds: 8, twists: ['trees'] }, o);
    let best = null, bv = -1e9;
    for (let k = 0; k < 8; k++) { const lv = genOne(seed + ':' + k, o), q = quality(lv); if (q > bv) { bv = q; best = lv; } }
    best.q = Math.round(bv * 10) / 10;
    return best;
  }
  function genOne(seed, o) {
    const r = R.rng('crows-field:' + seed), n = o.size | 1, c = (n - 1) / 2, g = Array.from({ length: n }, () => Array(n).fill('.')), tw = {};
    o.twists.forEach(t => { tw[t] = 1; });
    const four = o.sides > 2;
    const turnsOf = (x, y) => four ? [[x, y], [n - 1 - y, x], [n - 1 - x, n - 1 - y], [y, n - 1 - x]] : [[x, y], [n - 1 - x, n - 1 - y]];
    const nests = [[1, 1], [n - 2, n - 2], [n - 2, 1], [1, n - 2]];
    const order = four ? [0, 2, 1, 3] : [0, 1];               // around the field, so that 90° turns carry one nest to the next
    const free = (x, y) => x >= 0 && y >= 0 && x < n && y < n && g[y][x] === '.' && !nests.some(p => Math.abs(p[0] - x) <= 1 && Math.abs(p[1] - y) <= 1) && !(x === c && y === c);
    const put = (x, y, ch, d) => { const all = turnsOf(x, y); if (!all.every(p => free(p[0], p[1]))) return false; all.forEach((p, i) => { g[p[1]][p[0]] = d ? '^>v<'[((('^>v<'.indexOf(ch) + i * (four ? 1 : 2)) % 4) + 4) % 4] : ch; }); return true; };
    const some = (ch, count, d) => { let left = count, tries = 0; while (left > 0 && tries++ < 200) { if (put(r.int(n), r.int(n), ch, d)) left--; } };
    const lv = { id: 'gen:' + seed, map: null, rounds: o.rounds, sides: [], task: { kind: 'most' }, gen: true };
    nests.forEach((p, i) => { const s = order.indexOf(i); if (s >= 0 && s < o.sides) g[p[1]][p[0]] = String(s + 1); });
    if (tw.lamp && n % 2) g[c][c] = 'L';
    else if (tw.scare && n % 2) g[c][c] = 'S';
    if (tw.train && n % 2) { for (let x = 0; x < n; x++) if (g[c][x] === '.') g[c][x] = '='; lv.train = [2, 4, 6, 8, 10].filter(x => x <= o.rounds); lv.trainTurn = 1; }
    if (tw.cat && n % 2) {
      const d = 2; lv.cat = 'E'.repeat(d) + 'S'.repeat(2 * d) + 'W'.repeat(2 * d) + 'N'.repeat(2 * d) + 'E'.repeat(d);
      const cx = c, cy = c - d; if (g[cy][cx] === '.') g[cy][cx] = 'c'; else delete lv.cat;
    }
    some('#', 1 + r.int(2));
    if (tw.trees) some('T', 2 + r.int(2));
    if (tw.wind || tw.shift) { const ch = r.pick(['^', '>', 'v', '<']); let x = 2 + r.int(n - 4), y = r.int(c); const len = 2 + r.int(2); for (let i = 0; i < len; i++) put(x + (ch === '^' || ch === 'v' ? 0 : i), y + (ch === '^' || ch === 'v' ? i : 0), ch, true); if (tw.shift) lv.shift = true; }
    if (tw.wires) { const y = 1 + r.int(c - 1), x = 2 + r.int(Math.max(1, n - 6)); for (let i = 0; i < 3; i++) put(x + i, y, 'W'); }
    if (tw.chimneys || tw.cold) some('C', 2 + r.int(2));
    if (tw.cold) lv.cold = true;
    if (tw.vents) { let tries = 0; while (tries++ < 60) { const x = r.int(n), y = r.int(c); if (put(x, y, 'V')) break; } }
    if (tw.candles) { some('G', 2); }
    if (tw.rain) lv.rain = [3, 6, 9].filter(x => x <= o.rounds);
    // things: an orbit at a time, the shiniest nearer the middle
    const count = Math.round(n * n / (four ? 6.5 : 8));
    let placed = 0, tries = 0;
    if (n % 2 && g[c][c] === '.') { g[c][c] = r.pick(['r', 'e', 'o']); placed++; }
    while (placed < count && tries++ < 400) {
      const x = r.int(n), y = r.int(n), mid = Math.max(Math.abs(x - c), Math.abs(y - c)) / c;
      const ch = mid < 0.35 ? (r() < 0.3 ? r.pick(['r', 'e']) : r.pick(['k', 'o', 's', 't'])) : mid < 0.7 ? r.pick(['k', 'o', 's', 't', 'b', 'p']) : r.pick(['b', 'p', 's', 't', 'b', 'p', 'k']);
      if (put(x, y, ch)) placed += four ? 4 : 2;
    }
    // graves get what lies on them, each candle a little later
    const gr = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (g[y][x] === 'G') gr.push(r.pick(['r', 'k', 'o', 'e']));
    if (gr.length) { lv.graves = gr.join(''); lv.candles = gr.map((x, i) => 2 + (i % 4) * 2); }
    lv.map = g.map(row => row.join(''));
    const who = (o.who || []).slice();
    for (let s = 0; s < o.sides; s++) lv.sides.push({ who: who[s] || (s === 0 ? 'you' : COUNCIL[r.int(COUNCIL.length)]), n: o.crows });
    if (o.magpie) {
      const m = lv.map.map(x => x.split('')); let done = false;
      for (const p of [[c, 0], [c, n - 1], [0, c], [n - 1, c]]) if (!done && m[p[1]][p[0]] === '.') { m[p[1]][p[0]] = 'M'; done = true; }
      if (done) { lv.map = m.map(x => x.join('')); lv.sides.push({ who: 'glister', n: 1 }); }
    }
    return lv;
  }
  // What makes a field good: things for which the nests are near-equal (decisions), some near and some far,
  // all reachable; trouble on the way but not a wall.
  function quality(lv) {
    const S = build(lv, { seed: lv.id });
    let contested = 0, far = 0, nearN = 0, unreach = 0, spread = 0;
    const nests = S.sides.filter(sd => !sd.neutral).map(sd => distFrom(S, sd.nest));
    S.items.forEach(it => {
      const d = nests.map(x => x[it.at]).sort((a, b) => a - b);
      if (d[0] >= 99) unreach++;
      if (d[1] - d[0] <= 1) contested++;
      if (d[0] >= 4) far++;
      if (d[0] <= 1) nearN++;
      spread += d[0];
    });
    const blocks = S.t.filter(x => x === '#').length;
    return contested * 2 + Math.min(far, 4) + (S.items.length ? spread / S.items.length : 0) - unreach * 20 - Math.max(0, nearN - 2) * 3 - Math.max(0, blocks - 6);
  }
  // The daily field, the same for everybody
  function dailyField(day) {
    const r = R.rng('crows-daily:' + day), pool = TWISTS.filter(t => t !== 'cold' || true);
    const twists = ['trees'].concat(r.shuffle(pool.slice()).slice(0, 2));
    const foes = r.shuffle(COUNCIL.slice()).slice(0, 2);
    const lv = gen('daily:' + day, { size: 9, sides: 3, crows: 2, rounds: 8, twists, who: ['you'].concat(foes) });
    lv.id = 'daily:' + day; lv.name = 'The daily field'; lv.twists = twists;
    return lv;
  }

  // =========================================================================
  // What is kept on all devices: the campaign, the things found, what was read
  // =========================================================================
  function clean(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const o = { at: Math.max(0, Math.floor(raw.at) || 0), st: {}, found: {}, read: {}, ch: {}, end: {}, met: {}, d: {}, wins: {} };
    const keyed = (src, ok) => { const out = {}; if (src && typeof src === 'object') Object.keys(src).forEach(k => { if (/^[\w:.-]{1,40}$/.test(k) && ok(src[k])) out[k] = src[k]; }); return out; };
    o.st = keyed(raw.st, v => v >= 0 && v <= 3); Object.keys(o.st).forEach(k => { o.st[k] = R.clamp(o.st[k] | 0, 0, 3); });
    o.found = keyed(raw.found, v => v === 1); o.read = keyed(raw.read, v => v === 1); o.end = keyed(raw.end, v => v === 1); o.met = keyed(raw.met, v => v === 1);
    o.ch = keyed(raw.ch, v => Array.isArray(v) && (v[0] === 'keep' || v[0] === 'return') && v[1] > 0);
    Object.keys(raw.d || {}).forEach(k => { if (/^\d{4}-\d\d-\d\d$/.test(k) && raw.d[k] >= 0 && raw.d[k] < 1000) o.d[k] = raw.d[k] | 0; });
    o.wins = keyed(raw.wins, v => v >= 0 && v < 1e6); Object.keys(o.wins).forEach(k => { o.wins[k] = o.wins[k] | 0; });
    return o;
  }
  function merge(a, b) {
    const o = clean({});
    o.at = Math.max(a.at, b.at);
    ['st', 'd', 'wins'].forEach(f => { o[f] = Object.assign({}, a[f]); Object.keys(b[f]).forEach(k => { o[f][k] = Math.max(o[f][k] || 0, b[f][k]); }); });
    ['found', 'read', 'end', 'met'].forEach(f => { o[f] = Object.assign({}, a[f], b[f]); });
    o.ch = Object.assign({}, a.ch); Object.keys(b.ch).forEach(k => { const x = o.ch[k], y = b.ch[k]; if (!x || y[1] > x[1] || (y[1] === x[1] && y[0] < x[0])) o.ch[k] = y; });
    return o;
  }
  // A kept game: whatever it is, a game that can go on or nothing
  function cleanGame(g) {
    try {
      if (!g || typeof g !== 'object' || !g.S || !Array.isArray(g.S.t) || !Array.isArray(g.S.birds) || !Array.isArray(g.S.items) || !Array.isArray(g.S.sides)) return null;
      const S = g.S;
      if (S.t.length !== S.w * S.h || !(S.w > 3 && S.w < 20) || S.sides.length < 1 || S.sides.length > 6) return null;
      if (S.birds.some(b => !(b.at >= 0 && b.at < S.t.length) || !(b.side >= 0 && b.side < S.sides.length) || !(b.carry >= -1 && b.carry < S.items.length))) return null;
      if (S.items.some(it => !WORTH[it.kind])) return null;
      ['rain', 'vents', 'sills', 'scare', 'lamp', 'candles'].forEach(k => { if (!Array.isArray(S[k])) S[k] = []; });
      if (!S.task || typeof S.task !== 'object') S.task = { kind: 'most' };
      S.last = S.last && typeof S.last === 'object' ? S.last : {}; S.lastDirs = S.lastDirs && typeof S.lastDirs === 'object' ? S.lastDirs : {};
      S.round = Math.max(0, S.round | 0); S.turn = 0; S.rounds = R.clamp(S.rounds | 0, 1, 30);
      const plans = {};
      if (g.plans && typeof g.plans === 'object') Object.keys(g.plans).forEach(id => { const p = g.plans[id]; if (Array.isArray(p)) plans[id] = p.slice(0, 3).map(d => R.clamp(d | 0, 0, 8)); });
      return Object.assign({}, g, { S, plans });
    } catch (e) { return null; }
  }

  const Game = { DIRS, rot, KINDS, WORTH, KIN, COUNCIL, TWISTS, PERSONA, STR, build, parse, fly, step, round, score, teamScore, decided, finished, outcome, leaders, legsOf,
    think, answer, councilPlans, tops, solo, simulate, copy, gen, quality, dailyField, clean, merge, cleanGame, scareCells, beamCells, catAt, trainNow, windAt, lit, homeDist, cheb, stepNo, judge, worth };
  if (NODE) { module.exports = Game; return; }
  // As the council's worker: { id, S, str: [strength by side] } → { id, plans }
  if (WORKER) {
    self.onmessage = e => { const m = e.data || {}; let out; try { out = { id: m.id, plans: councilPlans(m.S, m.str) }; } catch (err) { out = { id: m.id, error: String((err && err.message) || err) }; } self.postMessage(out); };
    return;
  }
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  const K = window.CadeKit;
  const WORKER_URL = Cade.asset('crows.js');
  Cade.loadCSS('crows.css');
  const ID = 'crows', STORY_URL = './txt/widgets/crows/crows-story.js';
  const SIDE_COL = ['#f4b942', '#3fc6b5', '#f07390', '#93b1ff'], MAG_COL = '#eef2f8', SHAPES = ['circle', 'triangle', 'square', 'diamond'];
  const INK = '#0c0b13', SHEEN = '#55689f', GLINT = '#fff4c8';
  // dusk by season: sky top, middle, horizon, sun, roofs (three), street
  const SKY = [
    ['#2a2347', '#7a3e62', '#f08a52', '#ffd27a', ['#3d3e60', '#47466c', '#524a70'], '#1b1929'],
    ['#24264a', '#6c4a78', '#f2a65e', '#ffe09a', ['#40405f', '#4b4468', '#55496b'], '#1c1a2b'],
    ['#192840', '#465a7e', '#e9936a', '#ffd0a0', ['#37455f', '#3f4c68', '#4a506e'], '#151d2b'],
    ['#1f2440', '#59608a', '#d9a1a8', '#fff0d8', ['#5a5f82', '#676c90', '#71739a'], '#22263c'],
    ['#2b2448', '#80507c', '#f59a7a', '#ffe2a8', ['#433f62', '#4e476c', '#584c70'], '#1d1a2c'],
    ['#181429', '#5e2f55', '#e06a4a', '#ffc070', ['#3a3354', '#44395c', '#4f3d60'], '#161322']
  ];
  const sideCol = (S, s) => (S.sides[s] && S.sides[s].neutral ? MAG_COL : SIDE_COL[s % 4]);
  const sideShape = (S, s) => (S.sides[s] && S.sides[s].neutral ? 'star' : SHAPES[s % 4]);
  const shapeSvg = (shape, col) => {
    const d = { circle: '<circle cx="8" cy="8" r="5.5"/>', triangle: '<path d="M8 2.2 14 13H2z"/>', square: '<rect x="2.8" y="2.8" width="10.4" height="10.4" rx="1.5"/>', diamond: '<path d="M8 1.5 14.5 8 8 14.5 1.5 8z"/>', star: '<path d="m8 1.5 1.9 4.2 4.6.5-3.4 3.1 1 4.5L8 11.5 3.9 13.8l1-4.5L1.5 6.2l4.6-.5z"/>' }[shape];
    return '<svg class="cr-shape" viewBox="0 0 16 16" aria-hidden="true"><g fill="' + col + '" stroke="rgba(0,0,0,.55)" stroke-width="1">' + d + '</g></svg>';
  };
  const HELP = `<p>Each round, plot three legs for every crow: <b>drag from a crow</b> across the roofs, or tap it and then the squares next to its path. <b>Wait</b> stays put for a leg.</p>
    <p>Then everybody flies at once, leg by leg. An empty beak on a shiny thing picks it up; a full beak on its own nest banks it.</p>
    <p>Birds that land on one square or swap places <b>trade what they carry</b>. Three or more squabble and drop everything. Nobody meets in a tree or a nest.</p>
    <p>Chimneys lift you a square further, wind pushes, wires let you see the rivals' first legs next round, the cat and the scarecrow frighten (you drop it), the lighthouse beam dazzles (you lose a leg), the train bumps.</p>
    <p>Worth: button and cap 1, spoon and thimble 2, key and coin 3, ring 4, glass eye 5; three of a kind 3 more.</p>`;

  let STORY = null;
  const story = () => (STORY ? Promise.resolve(STORY) : K.load(STORY_URL).then(() => { STORY = window.__crowsStory; return STORY; }));

  function open() {
    const today = K.dayKey();
    let C = null, L = null;
    const F = K.panel({
      id: ID, title: 'Council of Crows', game: true, sound: true, size: [980, 760], cls: 'cr',
      html: `
        <div class="cr-hud"><div class="cr-chips"></div><div class="cr-round"></div></div>
        <div class="cr-task ck-cut"></div>
        <div class="cr-roll"></div>
        <div class="ck-stage cr-stage"><canvas class="ck-hold" role="img" aria-label="The field"></canvas>
          <div class="cr-tale" hidden><canvas class="cr-face" width="56" height="56" aria-hidden="true"></canvas><div class="cr-says"><b class="cr-who"></b><p class="cr-line"></p></div><button class="cr-skip" type="button" aria-label="Skip">${K.icon('next')}</button></div>
          <div class="cr-think" hidden>The council is deciding…</div></div>
        <div class="ck-bar">
          <button class="ck-tool" data-act="undo">${K.icon('undo')}Undo</button>
          <button class="ck-tool" data-act="wait">${K.icon('pause')}Wait</button>
          <button class="ck-tool" data-act="clear">${K.icon('x')}Clear</button>
          <button class="ck-tool cr-fly" data-act="fly">${K.icon('play')}<span>Fly</span></button>
        </div>`,
      head: [{ id: 'journal', icon: 'book', title: 'Journal', run: () => journal() }, { id: 'gear', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Sittings', icon: 'grid', run: () => sittings() },
        { label: 'Free game', icon: 'dice', run: () => freeSheet() },
        { label: 'Hot seat', icon: 'users', run: () => hotSheet() },
        { label: D.state.d[today] != null ? 'Daily field: done' : 'Daily field', icon: 'calendar', off: D.state.d[today] != null && !(G && G.mode === 'daily'), run: () => startDaily() },
        G && G.mode !== 'camp' ? { label: 'Back to the sittings', icon: 'left', run: () => startCamp(D.state.at) } : null,
        '-', { label: 'Settings', icon: 'sliders', run: () => settings() }],
      help: HELP,
      layout: () => layout(), save: () => save(), pause: () => amb(false), resume: () => amb(), close: () => { amb(false); if (worker) try { worker.terminate(); } catch (e) {} },
      back: () => { if (G && G.sel >= 0 && !G.film) { G.sel = -1; draw(); return true; } return false; },
      keys
    });
    if (!F) return;
    const D = F.follow(K.data(ID, { clean: Game.clean, merge: Game.merge }), () => { hud(); });
    const P = K.prefs(ID, { str: 1, speed: 1, reach: 1, traces: 1, amb: 1, large: 0, game: null, free: null, hot: null });
    C = F.canvas(F.q('canvas'));
    L = F.loop(step, false);
    const stage = F.q('.cr-stage'), taleEl = F.q('.cr-tale'), thinkEl = F.q('.cr-think');
    let G = null, gid = 0, worker = null, reqId = 0, pending = null;
    let lay = null, staticCv = null, staticKey = '', pops = [], fx = [], dragging = null, idle = 0, cursor = -1;
    const face = {};                                  // which way each bird looks: 1 right, -1 left

    // ================================================================ games
    const strengths = () => G.S.sides.map(sd => (sd.human ? 0 : K.clamp((sd.str != null ? sd.str : G.lv.str != null ? G.lv.str : 2) + (P.str - 1), 0, 4)));
    function setUp(mode, lv, o) {
      o = o || {};
      const S = o.S || Game.build(lv, { seed: (lv.id || 'f') + ':' + (o.seed || ''), human: o.human });
      G = { gid: ++gid, mode, lv, idx: o.idx == null ? -1 : o.idx, day: o.day || '', S, plans: o.plans || {}, plot: 0, hot: o.hot || null, sel: -1, ai: null, film: null, flyWanted: false };
      G.plot = firstHuman();
      if (mode === 'hot') G.hotAt = o.hotAt || 0;
      Object.keys(face).forEach(k => delete face[k]);
      S.birds.forEach(b => { face[b.id] = b.at % S.w < S.w / 2 ? 1 : -1; });
      pops = []; fx = []; staticKey = '';
      F.unsheet(); hideTale(); layout(); hud(); askCouncil(); selectFirst();
      if (S.sides.length) S.sides.forEach(sd => { if (sd.who && !sd.human && STORY && STORY.CREW[sd.who] && !D.state.met[sd.who]) { D.state.met[sd.who] = 1; D.save(); } });
      if (mode === 'hot' && !o.S) passTo(G.plot);
      if (!o.later) coachNow();
      kick();
    }
    const firstHuman = () => { const i = G.S.sides.findIndex(sd => sd.human); return i < 0 ? 0 : i; };
    function startCamp(i, fromSave) {
      story().then(St => {
        i = K.clamp(i | 0, 0, St.SITTINGS.length - 1);
        const lv = St.SITTINGS[i], saved = fromSave && fromSave.idx === i ? fromSave : null;
        const fresh = !saved && !D.state.read[lv.id + ':b'] && lv.before;
        setUp('camp', lv, { idx: i, S: saved ? saved.S : null, plans: saved ? saved.plans : null, later: fresh });
        if (!saved) { P.set('game', null); save(); }
        if (fresh) tale(lv.before, () => { D.state.read[lv.id + ':b'] = 1; D.save(); coachNow(); });
      });
    }
    function startFree(cfg, saved) {
      cfg = cfg || freeCfg();
      const lv = saved ? saved.lv : Game.gen('free:' + Date.now().toString(36), { size: cfg.size, sides: cfg.sides, crows: cfg.crows, rounds: cfg.rounds, twists: cfg.twists, who: ['you'].concat(cfg.who), magpie: cfg.magpie });
      lv.name = 'Free game'; lv.str = 2;
      setUp('free', lv, saved ? { S: saved.S, plans: saved.plans } : {});
      save();
    }
    function startHot(cfg, saved) {
      cfg = cfg || hotCfg();
      const lv = saved ? saved.lv : Game.gen('hot:' + Date.now().toString(36), { size: cfg.size, sides: cfg.players, crows: cfg.crows, rounds: cfg.rounds, twists: cfg.twists, who: ['p1', 'p2', 'p3', 'p4'] });
      if (!saved) lv.sides.forEach((sd, s) => { sd.who = 'p' + (s + 1); sd.name = PLAYER[s]; });
      lv.name = 'Hot seat';
      setUp('hot', lv, saved ? { S: saved.S, plans: saved.plans, hotAt: saved.hotAt } : { human: lv.sides.map((x, s) => s) });
      save();
    }
    function startDaily(saved) {
      const lv = Game.dailyField(today);
      setUp('daily', lv, { day: today, S: saved ? saved.S : null, plans: saved ? saved.plans : null });
      save();
    }
    const PLAYER = ['Ruby', 'Teal', 'Rose', 'Sky'];
    function save() {
      if (!G) return;
      if (G.S.over) { P.set('game', null); return; }
      const keep = { mode: G.mode, idx: G.idx, day: G.day, S: G.S, plans: G.plans, hotAt: G.hotAt || 0 };
      if (G.mode === 'free' || G.mode === 'hot') keep.lv = G.lv;
      P.set('game', keep);
    }
    const freeCfg = () => Object.assign({ size: P.large ? 11 : 9, sides: 3, crows: 2, rounds: 8, twists: ['trees', 'wind'], who: ['quill', 'pocket'], magpie: 0 }, P.free || {});
    const hotCfg = () => Object.assign({ size: P.large ? 11 : 9, players: 2, crows: 2, rounds: 8, twists: ['trees', 'wind', 'chimneys'] }, P.hot || {});

    // ---- the council thinks while you plot (in a worker when there is one)
    function askCouncil() {
      const S = G.S;
      G.ai = null;
      if (S.over || !S.sides.some(sd => !sd.human)) { G.ai = { plans: {} }; return; }
      const id = ++reqId, str = strengths(), mine = G.gid, rnd = S.round;
      pending = { id, gid: mine, round: rnd };
      const done = plans => { if (!G || G.gid !== mine || G.S.round !== rnd || !pending || pending.id !== id) return; pending = null; G.ai = { plans }; thinkEl.hidden = true; if (G.flyWanted) { G.flyWanted = false; fly(); } else draw(); };
      if (!worker && typeof Worker === 'function' && !F.noWorker) {
        try { worker = new Worker(WORKER_URL); worker.onmessage = e => { const m = e.data || {}; if (pending && m.id === pending.id && m.plans) pending.done(m.plans); }; worker.onerror = () => { F.noWorker = true; try { worker.terminate(); } catch (x) {} worker = null; if (pending) local(pending); }; } catch (e) { worker = null; F.noWorker = true; }
      }
      pending.done = done; pending.S = JSON.parse(JSON.stringify(S)); pending.str = str;
      if (worker) { try { worker.postMessage({ id, S: pending.S, str }); return; } catch (e) { F.noWorker = true; } }
      local(pending);
    }
    // without a worker: one side at a time, after a picture
    function local(p) {
      const out = {}, sides = p.S.sides.map((sd, s) => s).filter(s => !p.S.sides[s].human);
      const next = () => { if (!pending || pending.id !== p.id) return; const s = sides.shift(); if (s == null) { p.done(out); return; } Object.assign(out, Game.think(p.S, s, p.str[s])); F.later(next, 16); };
      F.later(next, 30);
    }

    // ================================================================ plotting
    const plotSide = () => G.plot;
    const ownBirds = () => G.S.birds.filter(b => b.side === plotSide());
    const legsMax = () => Game.legsOf(G.S);
    const planOf = id => G.plans[id] || [];
    function ghost(b) { const dirs = planOf(b.id); return dirs.length ? Game.solo(G.S, b, dirs) : []; }
    const endOf = b => { const g = ghost(b); return g.length ? g[g.length - 1].at : b.at; };
    function selectFirst() { const own = ownBirds(); const b = own.find(x => planOf(x.id).length < legsMax()) || own[0]; G.sel = b ? b.id : -1; }
    function addLeg(b, d) {
      const p = planOf(b.id).slice();
      if (p.length >= legsMax()) return false;
      p.push(d); G.plans[b.id] = p; G.lastEdit = b.id;
      F.play('tap', { up: p.length * 2 });
      F.coach.done(); idleKick();
      return true;
    }
    function popLeg(b) { const p = planOf(b.id).slice(); if (!p.length) return false; p.pop(); G.plans[b.id] = p; F.play('move'); return true; }
    const dirTo = (a, b) => { const S = G.S, dx = Math.sign(b % S.w - a % S.w), dy = Math.sign(((b / S.w) | 0) - ((a / S.w) | 0)); return Game.DIRS.findIndex(v => v[0] === dx && v[1] === dy); };
    function afterEdit(b) {
      if (b && planOf(b.id).length >= legsMax()) { const nx = ownBirds().find(x => planOf(x.id).length === 0 && x.id !== b.id); if (nx && !dragging) G.sel = nx.id; }
      hud(); save(); draw(); coachNow();
    }
    const acts = {
      undo() { if (!G || G.film) return; const b = G.S.birds[G.sel] && planOf(G.sel).length ? G.S.birds[G.sel] : G.S.birds[G.lastEdit]; if (b && b.side === plotSide() && popLeg(b)) { G.sel = b.id; afterEdit(); } },
      wait() { if (!G || G.film) return; const b = G.S.birds[G.sel]; if (b && b.side === plotSide() && addLeg(b, 0)) afterEdit(b); },
      clear() {
        if (!G || G.film) return; const was = JSON.parse(JSON.stringify(G.plans)), mine = ownBirds();
        if (!mine.some(b => planOf(b.id).length)) return;
        mine.forEach(b => { delete G.plans[b.id]; }); selectFirst(); afterEdit();
        F.snack('Flights cleared', 'Undo', () => { if (G) { G.plans = was; afterEdit(); } });
      },
      fly() { fly(); }
    };
    F.acts(acts);

    function cellAt(x, y) { if (!lay) return -1; const cx = Math.floor((x - lay.ox) / lay.cs), cy = Math.floor((y - lay.oy) / lay.cs); return cx < 0 || cy < 0 || cx >= G.S.w || cy >= G.S.h ? -1 : cy * G.S.w + cx; }
    F.off(K.drag(C.el, {
      down(p) {
        if (!G || G.film || G.S.over || !taleEl.hidden) { if (!taleEl.hidden) nextLine(); return false; }
        amb();
        const at = cellAt(p.x, p.y); if (at < 0) return false;
        const own = ownBirds(), here = own.filter(b => b.at === at), sel = G.S.birds[G.sel];
        p.at = at; p.was = G.sel; p.mode = '';
        // back over the crow's own roof: that is the next leg, not picking it again
        if (sel && sel.side === plotSide() && planOf(sel.id).length && planOf(sel.id).length < legsMax() && Game.cheb(G.S, endOf(sel), at) === 1 && here.every(x => x.id === sel.id)) { p.mode = 'next'; p.bird = sel.id; p.last = endOf(sel); return true; }
        if (here.length) {
          const b = here.find(x => x.id === G.sel && planOf(x.id).length === 0) || here.find(x => planOf(x.id).length === 0) || here.find(x => x.id === G.sel) || here[0];
          if (b.id !== G.sel || planOf(b.id).length) { p.fresh = planOf(b.id).slice(); }
          G.sel = b.id; p.mode = 'bird'; p.bird = b.id; p.last = at;
          F.play('pick'); draw(); return true;
        }
        const tip = own.find(b => planOf(b.id).length && endOf(b) === at && b.id === G.sel) || own.find(b => planOf(b.id).length && endOf(b) === at);
        if (tip) { G.sel = tip.id; p.mode = 'tip'; p.bird = tip.id; p.last = at; draw(); return true; }
        if (sel && sel.side === plotSide() && Game.cheb(G.S, endOf(sel), at) === 1) { p.mode = 'next'; p.bird = sel.id; p.last = endOf(sel); return true; }
        return true;
      },
      move(p) {
        if (!p.mode || !G) return;
        const b = G.S.birds[p.bird], at = cellAt(p.x, p.y);
        if (!p.moved && Math.hypot(p.dx, p.dy) < 6) return;
        if (p.mode === 'bird' && p.fresh && !p.cleared) { G.plans[b.id] = []; p.cleared = true; }
        dragging = { x: p.x, y: p.y, bird: b.id };
        if (at >= 0 && at !== p.last) {
          for (let guard = 0; guard < 4; guard++) {
            const g = ghost(b), end = g.length ? g[g.length - 1].at : b.at, back = g.length > 1 ? g[g.length - 2].at : b.at;
            if (at === end) break;
            if (g.length && at === back) { popLeg(b); break; }
            if (planOf(b.id).length >= legsMax()) break;
            const d = dirTo(end, at); if (d <= 0) break;
            addLeg(b, d);
            if (Game.cheb(G.S, endOf(b), at) === 0) break;
          }
          p.last = at;
        }
        draw();
      },
      up(p) {
        const b = G && G.S.birds[p.bird];
        dragging = null;
        if (!b) { draw(); return; }
        if (!p.moved || Math.hypot(p.dx, p.dy) < 6) {
          const at = cellAt(p.x, p.y);
          if (p.mode === 'next') addLeg(b, dirTo(endOf(b), at));
          else if ((p.mode === 'tip' || p.mode === 'bird') && p.was === b.id && endOf(b) === at && planOf(b.id).length) addLeg(b, 0);   // tapping the crow itself only picks it; Wait waits
        }
        afterEdit(b);
      },
      cancel() { dragging = null; draw(); }
    }));

    function keys(k) {
      if (!G || G.film) return false;
      if (!taleEl.hidden) { if (k === 'Enter' || k === ' ' || k === 'ArrowRight') { nextLine(); return true; } if (k === 'Escape') return false; }
      const own = ownBirds();
      if (/^[1-3]$/.test(k) && own[+k - 1]) { G.sel = own[+k - 1].id; draw(); return true; }
      if (k === 'Tab') { const i = own.findIndex(b => b.id === G.sel); G.sel = own[(i + 1) % own.length].id; draw(); return true; }
      const map = { ArrowUp: 1, ArrowRight: 3, ArrowDown: 5, ArrowLeft: 7, w: 1, d: 3, s: 5, a: 7, e: 2, c: 4, z: 6, q: 8, '.': 0, x: 0 };
      const b = G.S.birds[G.sel];
      if (map[k] != null && b && b.side === plotSide()) { if (addLeg(b, map[k])) afterEdit(b); return true; }
      if (k === 'Backspace' || k === 'undo') { acts.undo(); return true; }
      if (k === 'Enter') { fly(); return true; }
      return false;
    }

    // ================================================================ flying
    function fly() {
      if (!G || G.film || G.S.over) return;
      hideTale();
      if (G.mode === 'hot') {
        const humans = G.S.sides.map((sd, s) => s).filter(s => G.S.sides[s].human), i = humans.indexOf(G.plot);
        if (i < humans.length - 1) { G.plot = humans[i + 1]; G.sel = -1; selectFirst(); save(); passTo(G.plot); return; }
      }
      if (!G.ai) { G.flyWanted = true; thinkEl.hidden = false; return; }
      F.coach.done();
      const S = G.S, plans = Object.assign({}, G.ai.plans);
      S.birds.forEach(b => { if (S.sides[b.side].human) plans[b.id] = planOf(b.id).concat([0, 0, 0]).slice(0, 3); });
      const steps = [];
      for (let k = 0; k < 3 && !S.over; k++) { const pre = snap(S), ev = Game.step(S, plans), post = snap(S); steps.push({ pre, post, ev }); }
      G.film = { steps, i: 0, t: 0, phase: 0, plans };
      G.plans = {}; G.sel = -1; G.ai = null;
      if (G.mode === 'hot') G.plot = firstHuman();
      F.play('slide'); wings(0.2);
      if (K.still()) { G.film = null; roundDone(steps); return; }
      fx = []; L.start();
      for (const st of steps) for (const m of st.ev.moves) { const dx = Math.sign(m.to % S.w - m.from % S.w); if (dx) face[m.id] = dx; }
    }
    const snap = S => ({ birds: S.birds.map(b => [b.at, b.carry]), items: S.items.map(it => [it.at, it.by, it.bank, it.gone]), round: S.round, turn: S.turn, scores: S.sides.map((x, s) => Game.score(S, s)) });
    const speed = () => [1.55, 1, 0.62][P.speed] || 1;
    function filmStep(dt) {
      const f = G.film, st = f.steps[f.i];
      if (!st) return false;
      const ev = st.ev, busy = ev.meets.length || ev.squabbles.length, swap = ev.picks.length || ev.banks.length || ev.drops.length || ev.returns.length || busy;
      const dA = 0.56 * speed(), dB = swap ? (busy ? 1.05 : 0.42) * speed() : 0, gap = 0.08;
      const t0 = f.t; f.t += dt;
      if (t0 === 0) onPhase(st, 'a');
      if (t0 < dA && f.t >= dA) onPhase(st, 'b');
      if (f.t >= dA + dB + gap) { f.i++; f.t = 0; if (f.i >= f.steps.length) return false; }
      return true;
    }
    function onPhase(st, ph) {
      const ev = st.ev, S = G.S;
      if (ph === 'a') { if (ev.moves.some(m => m.from !== m.to)) wings(0.35); if (ev.train) F.play('roll'); return; }
      if (ev.meets.length || ev.squabbles.length) {
        const ids = ev.meets.length ? ev.meets[0] : ev.squabbles[0]; caw(S.sides[S.birds[ids[0]].side].who, 1); F.later(() => caw(S.sides[S.birds[ids[1]].side].who, 1), 160);
        ev.meets.forEach(m => fx.push({ kind: 'meet', at: st.post.birds[m[0]][0], t: 0 }));
        ev.squabbles.forEach((g, q) => fx.push({ kind: 'squabble', at: (ev.scuffles || [])[q] != null ? ev.scuffles[q] : st.post.birds[g[0]][0], t: 0 }));
      }
      if (ev.picks.length) F.play('coin', { up: ev.picks.length > 1 ? 3 : 0 });
      ev.banks.forEach(([id, it, w], k) => { const s = S.birds[id].side; pops.push({ at: S.sides[s].nest, text: '+' + (st.post.scores[s] - st.pre.scores[s] || w), col: sideCol(S, s), t: 0 }); F.later(() => F.play(S.sides[s].human ? 'star' : 'put'), k * 90); });
      ev.returns.forEach(([id]) => { pops.push({ at: S.birds[id].at, text: 'returned', col: GLINT, t: 0 }); F.play('ring'); });
      if (ev.frights.length || ev.bumps.length) F.play('bad');
      ev.frights.forEach(id => fx.push({ kind: 'fright', at: st.post.birds[id][0], t: 0 }));
      if (ev.dazzles.length) { F.play('flash'); ev.dazzles.forEach(id => fx.push({ kind: 'dazzle', at: st.post.birds[id][0], t: 0 })); }
      if (ev.cold && ev.cold.length) fx.push({ kind: 'cold', t: 0 });
    }
    function roundDone() {
      G.film = null; fx = []; staticKey = '';
      const S = G.S;
      if (S.over) { save(); hud(); draw(); finish(); return; }
      selectFirst(); askCouncil(); save(); hud(); draw(); coachNow();
      if (G.mode === 'hot') passTo(G.plot);
      idleKick();
    }

    // ================================================================ the end of a sitting
    function finish() {
      const S = G.S, out = Game.outcome(S), lv = G.lv;
      P.set('game', null);
      if (G.mode === 'camp') {
        const St = STORY, i = G.idx, key = lv.id;
        const had = D.state.st[key] || 0;
        if (out.win) { D.state.st[key] = Math.max(had, out.stars); if (i + 1 > D.state.at) D.state.at = Math.min(St.SITTINGS.length - 1, i + 1); if (out.found && lv.lost) D.state.found[key] = 1; if (i + 1 >= St.SITTINGS.length) D.state.end[endingOf()] = 1; }
        D.save();
        const line = (out.win ? lv.after : lv.lose) || [], said = line.length ? line[line.length - 1] : null, crew = said ? St.CREW[said[0]] : null;
        const thing = out.found && lv.lost ? `<div class="cr-found">${thingSvg(lv.lost.kind)}<div><b>${K.esc(lv.lost.name)}</b><p>${K.esc(lv.lost.text)}</p></div></div>` : '';
        const html = (said ? `<p class="cr-quote">${crew && crew.title ? '<b>' + K.esc(crew.title) + '</b> ' : ''}${K.esc(said[1])}</p>` : '') + thing;
        const next = i + 1 < St.SITTINGS.length;
        const choice = out.win && St.CHOICES[key] && !D.state.ch[St.CHOICES[key].id];
        const go = () => { if (choice) choose(St.CHOICES[key], () => goOn()); else goOn(); };
        const goOn = () => { if (i + 1 >= St.SITTINGS.length) ending(); else startCamp(i + 1); };
        F.play(out.win ? 'win' : 'lose');
        const told = out.win && (lv.after || []).length > 1 && !D.state.read[key + ':a'];
        if (told) { tale(lv.after.slice(0, -1), () => { D.state.read[key + ':a'] = 1; D.save(); result(); }); return; }
        result();
        function result() { F.result({ title: out.win ? lv.name + ': won' : lv.name + ': not this time', stars: out.win ? out.stars : 0, html, party: out.win && out.stars === 3,
          rows: rowsOf(S),
          buttons: out.win ? [{ label: 'Again', icon: 'restart', run: () => { startCamp(i); return false; } }, { label: next ? 'Next sitting' : 'The vote', icon: 'next', go: true, run: () => { go(); return false; } }]
            : [{ label: 'Sittings', icon: 'grid', run: () => { sittings(); return false; } }, { label: 'Try again', icon: 'restart', go: true, run: () => { startCamp(i); return false; } }] }); }
        return;
      }
      const lead = Game.leaders(S), rows = rowsOf(S);
      if (G.mode === 'daily') {
        const v = out.me, best = D.state.d[G.day];
        if (best == null || v > best) D.state.d[G.day] = v; D.save();
        K.daily(ID, v + ' shine' + (out.win ? ', won' : ''), { day: G.day, failed: !out.win });
        F.play(out.win ? 'win' : 'lose');
        F.result({ title: out.win ? 'The daily field: won' : 'The daily field', stars: out.win ? out.stars : 0, rows, party: out.win, buttons: [{ label: 'Share', icon: 'share', run: () => { K.share({ text: 'Council of Crows, ' + G.day + ': ' + v + ' shine' + (out.win ? ', won' : '') }); return false; } }, { label: 'Sittings', go: true, run: () => startCamp(D.state.at) }] });
        return;
      }
      const name = s => (G.mode === 'hot' ? PLAYER[s] : s === 0 ? 'You' : crewName(S.sides[s].who));
      const title = lead.length === 1 ? (G.mode === 'hot' ? name(lead[0]) + ' wins' : lead[0] === 0 ? 'You win' : name(lead[0]) + ' wins') : 'A tie';
      if (G.mode === 'free' && lead.length === 1 && lead[0] === 0) { D.state.wins.free = (D.state.wins.free || 0) + 1; D.save(); }
      F.play(lead[0] === 0 || G.mode === 'hot' ? 'win' : 'lose');
      F.result({ title, rows, party: lead.length === 1 && (G.mode === 'hot' || lead[0] === 0), buttons: [{ label: 'Sittings', run: () => startCamp(D.state.at) }, { label: 'Again', icon: 'restart', go: true, run: () => { if (G.mode === 'hot') startHot(); else startFree(); return false; } }] });
    }
    const crewName = who => (STORY && STORY.CREW[who] ? STORY.CREW[who].name : who);
    function rowsOf(S) {
      return S.sides.map((sd, s) => [G.mode === 'hot' ? PLAYER[s] : sd.human ? 'You' : crewName(sd.who), Game.score(S, s) + ' shine']);
    }

    // ================================================================ the story between sittings
    let lines = [], lineDone = null;
    function tale(list, done) { lines = list.slice(); lineDone = done || null; nextLine(); }
    function nextLine() {
      const x = lines.shift();
      if (!x) { hideTale(); const d = lineDone; lineDone = null; if (d) d(); return; }
      const St = STORY, crew = St && St.CREW[x[0]];
      taleEl.hidden = false; taleEl.classList.toggle('narr', !crew || !crew.title);
      F.q('.cr-who').textContent = crew && crew.title ? crew.title : '';
      F.q('.cr-line').textContent = x[1];
      paintFace(F.q('.cr-face'), x[0]);
      if (crew && crew.voice) caw(x[0], 0.7);
      F.say((crew && crew.title ? crew.title + ': ' : '') + x[1]);
    }
    function hideTale() { taleEl.hidden = true; }
    F.on(taleEl, 'click', e => { if (e.target.closest('.cr-skip')) { lines = []; } nextLine(); });

    function choose(ch, done) {
      const s = F.sheet({ title: ch.title, stay: true, html: `<p class="cr-quote">${K.esc(ch.text)}</p>`, buttons: [
        { label: ch.keep, run: () => { D.state.ch[ch.id] = ['keep', Date.now()]; D.save(); F.later(done, 50); } },
        { label: ch.ret, go: true, run: () => { D.state.ch[ch.id] = ['return', Date.now()]; D.save(); F.later(done, 50); } }] });
      return s;
    }
    function endingOf() {
      const St = STORY, ch = Object.keys(D.state.ch).map(k => D.state.ch[k][0]), keep = ch.filter(x => x === 'keep').length, ret = ch.length - keep;
      const found = Object.keys(D.state.found).length;
      if (found >= (St.ENDINGS.wise ? St.ENDINGS.wise.found : 36) && keep && ret) return 'wise';
      return ret > keep ? 'sill' : 'ledger';
    }
    function ending() {
      const St = STORY, e = St.ENDINGS[endingOf()];
      if (!e) { sittings(); return; }
      D.state.end[endingOf()] = 1; D.save();
      tale(e.lines, () => { F.result({ title: e.title, html: `<p class="cr-quote">${K.esc(e.last)}</p>`, party: true, buttons: [{ label: 'Journal', run: () => { journal('story'); return false; } }, { label: 'Free game', go: true, run: () => { freeSheet(); return false; } }] }); });
    }

    // ================================================================ the top: shine, round, task
    function hud() {
      if (!G) return;
      const S = G.S, chips = S.sides.map((sd, s) => `<span class="cr-chip${G.mode === 'hot' && s === G.plot && !G.film ? ' on' : ''}" title="${K.esc(sideName(s))}">${shapeSvg(sideShape(S, s), sideCol(S, s))}<i>${K.esc(shortName(s))}</i><b>${Game.score(S, s)}</b></span>`).join('');
      F.q('.cr-chips').innerHTML = chips; F.q('.cr-chips').classList.toggle('many', S.sides.length > 3);
      // beside the field, when there is room: who sits at this table, and their habit
      F.q('.cr-roll').innerHTML = S.sides.map((sd, s) => { const c = STORY && STORY.CREW[sd.who], habit = G.mode === 'hot' || sd.human ? (G.mode === 'hot' ? '' : (S.task.kind === 'team' ? 'Your partner flies its own way.' : '')) : (c && c.habit) || ''; return `<div class="cr-rollrow${G.mode === 'hot' && s === G.plot && !G.film ? ' on' : ''}">${shapeSvg(sideShape(S, s), sideCol(S, s))}<div><span>${K.esc(sideName(s))}${S.task.kind === 'team' && s && !sd.neutral && sd.team === S.sides[0].team ? ' · with you' : ''}</span>${habit && !sd.human ? `<small>${K.esc(habit)}</small>` : ''}</div><b>${Game.score(S, s)}</b></div>`; }).join('');
      F.q('.cr-round').innerHTML = `<span class="ck-k">Round</span><b>${Math.min(S.round + 1, S.rounds)}<small>/${S.rounds}</small></b>`;
      F.q('.cr-task').textContent = taskText();
      const fl = F.q('[data-act="fly"] span'), humans = S.sides.filter(sd => sd.human).length;
      fl.textContent = G.mode === 'hot' && S.sides.map((sd, s) => s).filter(s => S.sides[s].human).indexOf(G.plot) < humans - 1 ? 'Done' : 'Fly';
      const anyPlan = ownBirds().some(b => planOf(b.id).length);
      F.q('[data-act="undo"]').disabled = !anyPlan; F.q('[data-act="clear"]').disabled = !anyPlan;
      F.q('[data-act="wait"]').disabled = !(G.S.birds[G.sel] && planOf(G.sel).length < legsMax());
      C.el.setAttribute('aria-label', describe());
    }
    const sideName = s => (G.mode === 'hot' ? PLAYER[s] : G.S.sides[s].human ? 'You' : (STORY && STORY.CREW[G.S.sides[s].who] ? STORY.CREW[G.S.sides[s].who].title : 'Rival'));
    const shortName = s => (G.mode === 'hot' ? PLAYER[s] : G.S.sides[s].human ? 'You' : crewName(G.S.sides[s].who).split(' ')[0]);
    function taskText() {
      const S = G.S, T = S.task, lost = S.prize >= 0 ? S.items[S.prize] : null, lname = G.lv.lost ? G.lv.lost.name.replace(/^An? /, 'the ').replace(/^The /, 'the ') : 'the lost thing';
      if (G.mode === 'hot') return PLAYER[G.plot] + ' plots · most shine at sunset wins';
      if (G.mode !== 'camp') return 'Most shine when the sun goes down';
      const rain = Game.legsOf(S) < 3 ? ' · rain: two legs' : '';
      const t = { most: 'Bank more shine than every rival', reach: 'Bank ' + T.n + ' shine', set: 'Bank three of a kind' + (T.of ? ' (' + T.of + 's)' : ''), steal: 'Take ' + lname + ' and bank it', keep: 'Keep ' + lname + ' in a beak until sunset', return: 'Return ' + lname + ' to the lit window', team: 'Your side and your partner\u2019s, more shine than theirs' }[T.kind] || '';
      return (lost && lost.gone && T.kind === 'return' ? 'Returned · ' : '') + t + rain;
    }
    function describe() {
      const S = G.S; return S.birds.map(b => (S.sides[b.side].human ? 'Your ' : sideName(b.side) + '\u2019s ') + b.name + ' at ' + (b.at % S.w + 1) + ',' + (((b.at / S.w) | 0) + 1) + (b.carry >= 0 ? ' with a ' + S.items[b.carry].kind : '')).join('. ');
    }

    // ================================================================ one line of help, at the right moment
    function coachNow() {
      if (!G || G.mode !== 'camp' || !taleEl.hidden) return;
      const S = G.S, lv = G.lv, own = ownBirds(), planned = own.filter(b => planOf(b.id).length);
      if (lv.coach === 'first') {
        if (S.round === 0 && !planned.length) F.coach('Drag from your crow across the roofs: three legs', 'draw');
        else if (S.round === 0 && planned.length) F.coach('Then tap Fly: everybody flies at once', 'fly');
        else if (S.birds[0].carry >= 0) F.coach('Full beak: bring it to your nest', 'home');
        else if (S.round >= 1) F.coach('Land on a shiny thing to pick it up', 'pick');
      } else if (lv.coach === 'trade') { if (S.round === 0) F.coach('Meet Sedge on one square, or swap places with her, to trade beaks', 'trade'); }
      else if (lv.coach === 'two') { if (S.round === 0 && planned.length < 2) F.coach('Plot both crows before you fly. 1 and 2 pick one on a keyboard', 'two'); }
      else if (lv.coach) F.coach(lv.coach, 'lv-' + lv.id);
    }

    // ================================================================ sizes
    function layout() {
      if (!G) return;
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      C.size(w, h);
      const S = G.S, cs = Math.max(14, Math.floor(Math.min(w / (S.w + 0.3), h / (S.h + 0.9), 76)));
      const bw = cs * S.w, bh = cs * S.h, ox = Math.round((w - bw) / 2), oy = Math.round(Math.max(cs * 0.55, h - bh - Math.max(6, (h - bh) * 0.18)));
      lay = { w, h, cs, ox, oy, bw, bh };
      staticKey = ''; draw();
    }

    // ================================================================ pictures
    const hsh = (a, b) => { let x = (a * 374761393 + b * 668265263) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
    const cx = i => lay.ox + (i % G.S.w + 0.5) * lay.cs, cy = i => lay.oy + (((i / G.S.w) | 0) + 0.5) * lay.cs;
    const skyOf = () => SKY[G.mode === 'camp' ? (G.lv.season || 0) : (K.hash(G.lv.id || 'x') % 6)];
    // a cloud cut from paper: puffs on a flat foot, a lit rim on top
    function cloud(g, x, y, w, h, col, rim, q) {
      const n = Math.max(2, Math.round(w / (h * 2.4)));
      const shape = dy => { g.beginPath(); for (let i = 0; i < n; i++) { const cx0 = x + h + (i + 0.5) * (w - 2 * h) / n, r = h * (0.75 + hsh(i + q * 7, 51) * 0.55) * (1 - Math.abs(i - (n - 1) / 2) / n * 0.5); g.moveTo(cx0 + r, y + dy); g.arc(cx0, y + dy, r, 0, 7); } K.rr(g, x, y + dy - h * 0.1, w, h * 0.7, h * 0.35); };
      g.fillStyle = K.alpha(rim, 0.45); shape(-1.5); g.fill();
      g.fillStyle = K.alpha(col, 0.92); shape(0); g.fill();
    }
    // one far building that says where we are: courthouse, clock tower, lighthouse, water tower, theater, the council's steeple
    function landmark(g, kind, x, base, h, col, sk) {
      g.fillStyle = col; g.beginPath();
      const w = h * 0.32;
      if (kind === 0 || kind === 5) {          // courthouse: a pediment, a tower, a weathervane
        g.rect(x - w * 1.3, base - h * 0.36, w * 2.6, h * 0.36); g.moveTo(x - w * 1.45, base - h * 0.36); g.lineTo(x, base - h * 0.52); g.lineTo(x + w * 1.45, base - h * 0.36);
        g.rect(x - w * 0.32, base - h * 0.82, w * 0.64, h * 0.4); g.moveTo(x - w * 0.4, base - h * 0.82); g.lineTo(x, base - h * 0.95); g.lineTo(x + w * 0.4, base - h * 0.82); g.fill();
        g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, base - h * 0.95); g.lineTo(x, base - h); g.moveTo(x - w * 0.22, base - h * 0.985); g.lineTo(x + w * 0.22, base - h * 0.985); g.stroke();
        if (kind === 5) { g.fillStyle = K.alpha(sk[3], 0.7); g.beginPath(); g.arc(x, base - h * 0.66, w * 0.18, 0, 7); g.fill(); }
      } else if (kind === 1) {                 // the clock tower, Mrs. Glister's
        g.rect(x - w * 0.42, base - h * 0.8, w * 0.84, h * 0.8); g.moveTo(x - w * 0.55, base - h * 0.8); g.lineTo(x, base - h); g.lineTo(x + w * 0.55, base - h * 0.8); g.fill();
        g.fillStyle = K.alpha(sk[3], 0.8); g.beginPath(); g.arc(x, base - h * 0.66, w * 0.26, 0, 7); g.fill();
        g.strokeStyle = col; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, base - h * 0.66); g.lineTo(x, base - h * 0.75); g.moveTo(x, base - h * 0.66); g.lineTo(x + w * 0.14, base - h * 0.64); g.stroke();
        g.fillStyle = col; g.beginPath(); g.rect(x + w * 0.9, base - h * 0.22, w * 1.8, h * 0.22); g.moveTo(x + w * 0.8, base - h * 0.22); g.lineTo(x + w * 1.8, base - h * 0.34); g.lineTo(x + w * 2.8, base - h * 0.22); g.fill();
      } else if (kind === 2) {                 // the lighthouse, lit
        g.moveTo(x - w * 0.45, base); g.lineTo(x - w * 0.26, base - h * 0.78); g.lineTo(x + w * 0.26, base - h * 0.78); g.lineTo(x + w * 0.45, base); g.rect(x - w * 0.34, base - h * 0.92, w * 0.68, h * 0.14); g.moveTo(x - w * 0.4, base - h * 0.92); g.lineTo(x, base - h); g.lineTo(x + w * 0.4, base - h * 0.92); g.fill();
        g.fillStyle = K.alpha(sk[3], 0.9); g.fillRect(x - w * 0.2, base - h * 0.9, w * 0.4, h * 0.09);
        const beam = g.createLinearGradient(x, 0, x + h * 1.4, 0); beam.addColorStop(0, K.alpha(sk[3], 0.35)); beam.addColorStop(1, K.alpha(sk[3], 0));
        g.fillStyle = beam; g.beginPath(); g.moveTo(x, base - h * 0.86); g.lineTo(x + h * 1.4, base - h * 1.05); g.lineTo(x + h * 1.4, base - h * 0.7); g.fill();
        g.fillStyle = col; g.beginPath(); g.moveTo(x + w * 2, base); g.lineTo(x + w * 2.1, base - h * 0.5); g.lineTo(x + w * 2.2, base); g.moveTo(x + w * 2.12, base - h * 0.45); g.lineTo(x + w * 3, base - h * 0.2); g.lineTo(x + w * 2.12, base - h * 0.2); g.fill();
      } else if (kind === 3) {                 // the water tower over the railway yard, smoke going sideways
        g.rect(x - w * 0.55, base - h * 0.78, w * 1.1, h * 0.3); g.moveTo(x - w * 0.62, base - h * 0.78); g.lineTo(x, base - h * 0.9); g.lineTo(x + w * 0.62, base - h * 0.78); g.fill();
        g.strokeStyle = col; g.lineWidth = Math.max(1.5, w * 0.08); g.beginPath(); g.moveTo(x - w * 0.45, base - h * 0.48); g.lineTo(x - w * 0.55, base); g.moveTo(x + w * 0.45, base - h * 0.48); g.lineTo(x + w * 0.55, base); g.moveTo(x - w * 0.5, base - h * 0.25); g.lineTo(x + w * 0.5, base - h * 0.25); g.stroke();
        g.fillStyle = col; g.fillRect(x + w * 1.4, base - h * 0.62, w * 0.3, h * 0.62);
        g.fillStyle = K.alpha(sk[2], 0.5); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + w * (1.7 + i * 0.55), base - h * (0.68 + i * 0.05), w * (0.18 + i * 0.07), 0, 7); g.fill(); }
      } else {                                 // the Lyric's dome and the church
        g.rect(x - w * 1.1, base - h * 0.4, w * 2.2, h * 0.4); g.moveTo(x + w * 0.8, base - h * 0.4); g.arc(x, base - h * 0.4, w * 0.8, 0, Math.PI, true); g.rect(x - w * 0.06, base - h * 0.76, w * 0.12, h * 0.1); g.fill();
        g.beginPath(); g.moveTo(x + w * 1.8, base); g.lineTo(x + w * 1.8, base - h * 0.55); g.lineTo(x + w * 2.1, base - h); g.lineTo(x + w * 2.4, base - h * 0.55); g.lineTo(x + w * 2.4, base); g.fill();
      }
    }
    function paintStatic() {
      const S = G.S, key = [lay.w, lay.h, lay.cs, S.round, G.mode, G.lv.id, C.k].join('|');
      if (key === staticKey && staticCv) return;
      staticKey = key;
      if (!staticCv) staticCv = document.createElement('canvas');
      const k = C.k; staticCv.width = Math.round(lay.w * k); staticCv.height = Math.round(lay.h * k);
      const g = staticCv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      const sk = skyOf(), late = S.rounds > 1 ? Math.min(1, S.round / (S.rounds - 1)) : 0, cs = lay.cs;
      const hz = lay.ox > cs * 1.2 ? lay.oy + lay.bh * 0.72 : lay.oy;     // with room at the sides, the town stands beside the roofs
      // the sky goes down with the sun
      const gr = g.createLinearGradient(0, 0, 0, hz + cs);
      gr.addColorStop(0, K.mix(sk[0], '#0a0816', late * 0.45)); gr.addColorStop(0.55, K.mix(sk[1], sk[0], late * 0.4)); gr.addColorStop(1, K.mix(sk[2], sk[1], late * 0.55));
      g.fillStyle = gr; g.fillRect(0, 0, lay.w, lay.h);
      if (late > 0.5) { g.fillStyle = 'rgba(255,248,220,' + (late - 0.5) * 1.4 + ')'; for (let i = 0; i < 26; i++) { const x = hsh(i, 7) * lay.w, y = hsh(i, 9) * hz * 0.8; g.fillRect(x, y, 1.4, 1.4); } }
      const sunR = Math.max(12, Math.min(cs * 0.85, hz * 0.26, 46)), sx = hz > lay.oy ? lay.ox + lay.bw + (lay.w - lay.ox - lay.bw) * 0.5 : lay.w * 0.72, sy = hz * 0.28 + (hz - cs * 0.1 - hz * 0.28) * late;
      const halo = g.createRadialGradient(sx, sy, sunR * 0.6, sx, sy, sunR * 3.4); halo.addColorStop(0, K.alpha(sk[3], 0.42)); halo.addColorStop(1, K.alpha(sk[3], 0));
      g.fillStyle = halo; g.fillRect(0, 0, lay.w, hz + cs);
      g.fillStyle = K.mix(sk[3], sk[2], 0.35); g.beginPath(); g.arc(sx, sy, sunR * 1.16, 0, 7); g.fill();
      g.fillStyle = sk[3]; g.beginPath(); g.arc(sx, sy, sunR, 0, 7); g.fill();
      // paper clouds, a far flock, and the town's landmark for the season
      const tall = hz > cs * 1.6 && (hz === lay.oy || lay.ox > cs * 2.5), season = G.mode === 'camp' ? (G.lv.season || 0) : (K.hash(G.lv.id || 'x') % 6);
      const cloudAt = [[sx - lay.w * 0.2, sy + sunR * 0.55, lay.w * 0.36], [lay.w * 0.2, hz * 0.3, lay.w * 0.3], [lay.w * 0.52, hz * 0.56, lay.w * 0.24]];
      cloudAt.forEach(([x, y, w], q) => { if (q && !tall) return; cloud(g, x, y, w, Math.max(5, Math.min(14, hz * 0.055)), K.mix(K.mix(sk[1], sk[2], 0.2 + q * 0.15), sk[0], 0.25), K.mix(sk[3], sk[2], 0.45), q); });
      if (tall) { g.strokeStyle = K.alpha(INK, 0.75); g.lineWidth = 1.3; g.lineCap = 'round'; for (let q = 0; q < 5; q++) { const x = lay.w * 0.18 + hsh(q, 41) * lay.w * 0.3, y = hz * (0.16 + hsh(q, 43) * 0.22), w = 3 + hsh(q, 47) * 3; g.beginPath(); g.moveTo(x - w, y - w * 0.4); g.quadraticCurveTo(x - w * 0.4, y - w * 0.6, x, y); g.quadraticCurveTo(x + w * 0.4, y - w * 0.6, x + w, y - w * 0.4); g.stroke(); } }
      landmark(g, season, hz > lay.oy ? lay.ox * 0.45 : lay.w * (season % 2 ? 0.2 : 0.14), hz + 1, Math.min(hz * 0.62, cs * 3.4), K.mix(sk[1], sk[0], 0.62), sk);
      // two rows of far roofs, cut from paper
      [[0.42, K.mix(sk[1], sk[0], 0.5), 11], [0.22, K.mix(sk[0], INK, 0.55), 23]].forEach(([hh, col, sd]) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, hz + 2); let x = 0;
        while (x < lay.w) { const ww = cs * (0.8 + hsh(x | 0, sd) * 1.6), top = hz - cs * hh * (0.5 + hsh(sd, x | 0) * 1.2); g.lineTo(x, top); if (hsh(x | 0, sd + 1) > 0.6) { g.lineTo(x + ww / 2, top - cs * 0.35); } g.lineTo(x + ww, top); if (hsh(x | 0, sd + 2) > 0.7) { g.lineTo(x + ww, top - cs * 0.5); g.lineTo(x + ww + cs * 0.12, top - cs * 0.5); g.lineTo(x + ww + cs * 0.12, top); } x += ww; }
        g.lineTo(lay.w, hz + 2); g.closePath(); g.fill();
        if (sd === 23) { g.fillStyle = 'rgba(255,205,120,.75)'; for (let q = 0; q < 14; q++) { const x = hsh(q, 31) * lay.w, y = hz - cs * (0.06 + hsh(q, 37) * 0.12); g.fillRect(x, y, Math.max(2, cs * 0.06), Math.max(2, cs * 0.07)); } }
      });
      g.fillStyle = K.mix(sk[5], sk[0], 0.25); g.fillRect(0, hz, lay.w, lay.h - hz);
      // the board: a sheet of roofs, with a paper shadow
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(lay.ox + 3, lay.oy + 4, lay.bw, lay.bh);
      g.fillStyle = sk[5]; g.fillRect(lay.ox, lay.oy, lay.bw, lay.bh);
      const roofs = sk[4];
      for (let i = 0; i < S.t.length; i++) {
        const x = lay.ox + (i % S.w) * cs, y = lay.oy + ((i / S.w) | 0) * cs, t = S.t[i], hx = (i % S.w) >> 1, hy = ((i / S.w) | 0) >> 1, r = hsh(hx * 3 + 1, hy * 5 + 2);
        if (t === '=') { trackCell(g, x, y, cs); continue; }
        if (t === '~') { waterCell(g, x, y, cs, i); continue; }
        const col = roofs[Math.floor(r * 3) % 3], pad = Math.max(1, cs * 0.04);
        g.fillStyle = col; K.rr(g, x + pad, y + pad, cs - pad * 2, cs - pad * 2, cs * 0.08); g.fill();
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + pad, y + pad, cs - pad * 2, Math.max(1, cs * 0.06));
        g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1;
        const lean = hsh(i, 3) > 0.5;
        for (let q = 1; q < 4; q++) { g.beginPath(); if (lean) { g.moveTo(x + pad * 2, y + cs * q / 4); g.lineTo(x + cs - pad * 2, y + cs * q / 4); } else { g.moveTo(x + cs * q / 4, y + pad * 2); g.lineTo(x + cs * q / 4, y + cs - pad * 2); } g.stroke(); }
        if (G.mode === 'camp' && G.lv.season === 3 || S.cold) { g.fillStyle = 'rgba(240,244,255,.55)'; g.beginPath(); g.ellipse(x + cs * (0.3 + hsh(i, 5) * 0.4), y + cs * 0.3, cs * 0.28, cs * 0.11, 0, 0, 7); g.fill(); }
        if (WINDS[t]) windCell(g, x, y, cs, Game.windAt(S, i));
        if (t === 'V') ventCell(g, x, y, cs, S.vents.indexOf(i));
        if (t === 'N') nestCell(g, x, y, cs, S, i);
      }
      // standing pieces, row by row, so the near ones overlap the far ones
      for (let i = 0; i < S.t.length; i++) {
        const x = lay.ox + (i % S.w + 0.5) * cs, y = lay.oy + (((i / S.w) | 0) + 1) * cs, t = S.t[i];
        if (t === '#') steeple(g, x, y, cs, i);
        else if (t === 'T') tree(g, x, y, cs, i, false);
        else if (t === 'C') chimney(g, x, y, cs);
        else if (t === 'S') scarecrow(g, x, y, cs);
        else if (t === 'L') lighthouse(g, x, y, cs);
        else if (t === 'G') grave(g, x, y, cs);
        else if (t === 'H') sill(g, x, y, cs);
      }
      wires(g, S, cs);
      // the paper edge
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.strokeRect(lay.ox + 0.5, lay.oy + 0.5, lay.bw - 1, lay.bh - 1);
    }
    const WINDS = { '^': 1, '>': 1, 'v': 1, '<': 1 };
    function trackCell(g, x, y, cs) {
      g.fillStyle = '#2a2524'; g.fillRect(x, y + cs * 0.12, cs, cs * 0.76);
      g.fillStyle = '#5b4636'; for (let q = 0; q < 4; q++) g.fillRect(x + cs * (q + 0.3) / 4, y + cs * 0.2, cs * 0.09, cs * 0.6);
      g.fillStyle = '#a9adb8'; g.fillRect(x, y + cs * 0.3, cs, Math.max(1.5, cs * 0.05)); g.fillRect(x, y + cs * 0.65, cs, Math.max(1.5, cs * 0.05));
    }
    function waterCell(g, x, y, cs, i) {
      const sk = skyOf();
      g.fillStyle = K.mix('#1d3550', sk[1], 0.25); g.fillRect(x, y, cs, cs);
      g.strokeStyle = K.alpha(K.mix(sk[2], '#ffffff', 0.3), 0.45); g.lineWidth = Math.max(1, cs * 0.04); g.lineCap = 'round';
      for (let q = 0; q < 2; q++) { const yy = y + cs * (0.32 + q * 0.38) + hsh(i, q) * cs * 0.08, xx = x + cs * (0.15 + hsh(q, i) * 0.3); g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + cs * 0.12, yy - cs * 0.08, xx + cs * 0.24, yy); g.quadraticCurveTo(xx + cs * 0.36, yy + cs * 0.08, xx + cs * 0.48, yy); g.stroke(); }
    }
    function windCell(g, x, y, cs, d) {
      const v = Game.DIRS[d]; if (!v) return;
      g.save(); g.translate(x + cs / 2, y + cs / 2); g.rotate(Math.atan2(v[1], v[0]));
      g.strokeStyle = 'rgba(235,240,255,.55)'; g.lineWidth = Math.max(1.3, cs * 0.045); g.lineCap = 'round';
      [-0.22, 0.04, 0.26].forEach((o, q) => { g.beginPath(); g.moveTo(-cs * 0.36, cs * o); g.bezierCurveTo(-cs * 0.12, cs * (o - 0.12), cs * 0.05, cs * (o + 0.1), cs * (0.2 - q * 0.05), cs * o); g.stroke(); });
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1.6, cs * 0.06); g.beginPath(); g.moveTo(cs * 0.18, -cs * 0.16); g.lineTo(cs * 0.36, 0); g.lineTo(cs * 0.18, cs * 0.16); g.stroke();
      g.restore();
    }
    function ventCell(g, x, y, cs, k) {
      const r = cs * 0.3, X = x + cs / 2, Y = y + cs / 2;
      g.fillStyle = '#16151f'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill();
      g.strokeStyle = '#8b8fa6'; g.lineWidth = Math.max(1, cs * 0.04); g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke();
      for (let q = -2; q <= 2; q++) { g.beginPath(); g.moveTo(X - r * 0.8, Y + q * r * 0.3); g.lineTo(X + r * 0.8, Y + q * r * 0.3); g.stroke(); }
      g.fillStyle = '#e8dcc0'; g.font = '700 ' + Math.max(12, cs * 0.3) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(k >> 1 ? 'B' : 'A', X + r * 0.95, Y - r * 0.95);
    }
    function nestCell(g, x, y, cs, S, i) {
      const s = S.sides.findIndex(sd => sd.nest === i), col = s >= 0 ? sideCol(S, s) : '#999', X = x + cs / 2, Y = y + cs * 0.62;
      g.fillStyle = K.alpha(col, 0.25); g.beginPath(); g.arc(X, y + cs / 2, cs * 0.46, 0, 7); g.fill();
      g.strokeStyle = '#6b4a2a'; g.lineWidth = Math.max(1.2, cs * 0.045); g.lineCap = 'round';
      for (let q = 0; q < 9; q++) { const a = -0.3 + q * 0.37, b = hsh(i, q); g.beginPath(); g.moveTo(X - cs * 0.38, Y - cs * 0.05 + b * cs * 0.12); g.quadraticCurveTo(X, Y + cs * (0.16 + b * 0.1), X + cs * 0.38, Y - cs * 0.07 + hsh(q, i) * cs * 0.12); g.stroke(); if (a > 9) break; }
      g.strokeStyle = '#9a7244'; g.beginPath(); g.ellipse(X, Y - cs * 0.04, cs * 0.36, cs * 0.12, 0, 0, Math.PI * 2); g.stroke();
      if (s >= 0) badge(g, X + cs * 0.33, y + cs * 0.17, cs * 0.13, sideShape(S, s), col);
    }
    function steeple(g, x, y, cs, i) {
      const w = cs * 0.56, base = cs * 0.5;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - w / 2 + 3, y - base - cs * 0.06 + 3, w, base);
      g.fillStyle = INK; g.fillRect(x - w / 2, y - base - cs * 0.06, w, base);
      g.beginPath(); g.moveTo(x - w / 2 - cs * 0.05, y - base - cs * 0.06); g.lineTo(x, y - base - cs * 1.05); g.lineTo(x + w / 2 + cs * 0.05, y - base - cs * 0.06); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = Math.max(1.4, cs * 0.05); g.beginPath(); g.moveTo(x, y - base - cs * 1.05); g.lineTo(x, y - base - cs * 1.3); g.moveTo(x - cs * 0.09, y - base - cs * 1.2); g.lineTo(x + cs * 0.09, y - base - cs * 1.2); g.stroke();
      g.fillStyle = '#ffcf7a'; K.rr(g, x - cs * 0.07, y - base + cs * 0.06, cs * 0.14, cs * 0.2, cs * 0.07); g.fill();
      g.fillStyle = 'rgba(255,207,122,.5)'; g.beginPath(); g.arc(x, y - base - cs * 0.42, cs * 0.06, 0, 7); g.fill();
    }
    function tree(g, x, y, cs, i, front) {
      const r = cs * 0.3, top = y - cs * 0.5;
      if (!front) { g.fillStyle = '#20150f'; g.fillRect(x - cs * 0.05, y - cs * 0.36, cs * 0.1, cs * 0.3); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + 3, y - cs * 0.12, cs * 0.42, cs * 0.12, 0, 0, 7); g.fill(); }
      const blobs = [[-0.2, 0.05, 0.9], [0.2, 0.08, 0.85], [0, -0.22, 1], [-0.05, 0.2, 0.8]];
      g.fillStyle = front ? 'rgba(14,22,20,.88)' : '#101a18';
      blobs.forEach(([bx, by, br], q) => { if (front && q === 2) return; g.beginPath(); g.arc(x + bx * cs, top + by * cs, r * br, 0, 7); g.fill(); });
      if (!front) { g.strokeStyle = '#2f4a40'; g.lineWidth = Math.max(1, cs * 0.04); g.beginPath(); g.arc(x, top - cs * 0.22, r, Math.PI * 1.1, Math.PI * 1.7); g.stroke(); g.beginPath(); g.arc(x - cs * 0.2, top + cs * 0.05, r * 0.9, Math.PI * 1.05, Math.PI * 1.5); g.stroke(); }
    }
    function chimney(g, x, y, cs) {
      const w = cs * 0.38, h = cs * 0.62, X = x - w / 2, Y = y - cs * 0.18 - h;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + 3, Y + 3, w, h);
      g.fillStyle = '#6a3329'; g.fillRect(X, Y, w, h);
      g.strokeStyle = '#3e1d18'; g.lineWidth = 1;
      for (let q = 1; q < 5; q++) { g.beginPath(); g.moveTo(X, Y + h * q / 5); g.lineTo(X + w, Y + h * q / 5); g.stroke(); const off = q % 2 ? 0.35 : 0.65; g.beginPath(); g.moveTo(X + w * off, Y + h * (q - 1) / 5); g.lineTo(X + w * off, Y + h * q / 5); g.stroke(); }
      g.fillStyle = '#2a1714'; g.fillRect(X - cs * 0.05, Y - cs * 0.08, w + cs * 0.1, cs * 0.1);
      const glow = g.createRadialGradient(x, Y - cs * 0.04, 1, x, Y - cs * 0.04, cs * 0.4); glow.addColorStop(0, 'rgba(255,170,80,.75)'); glow.addColorStop(1, 'rgba(255,140,60,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(x, Y - cs * 0.04, cs * 0.4, 0, 7); g.fill();
      g.strokeStyle = 'rgba(220,210,230,.45)'; g.lineWidth = Math.max(1.4, cs * 0.06); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, Y - cs * 0.1); g.bezierCurveTo(x + cs * 0.2, Y - cs * 0.3, x - cs * 0.15, Y - cs * 0.45, x + cs * 0.12, Y - cs * 0.62); g.stroke();
    }
    function scarecrow(g, x, y, cs) {
      g.strokeStyle = '#2b1d12'; g.lineWidth = Math.max(2, cs * 0.07); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y - cs * 0.1); g.lineTo(x, y - cs * 1.05); g.moveTo(x - cs * 0.42, y - cs * 0.78); g.lineTo(x + cs * 0.42, y - cs * 0.78); g.stroke();
      g.fillStyle = '#3c2c45'; g.beginPath(); g.moveTo(x - cs * 0.26, y - cs * 0.82); g.lineTo(x + cs * 0.26, y - cs * 0.82); g.lineTo(x + cs * 0.2, y - cs * 0.32); g.lineTo(x + cs * 0.08, y - cs * 0.38); g.lineTo(x - cs * 0.02, y - cs * 0.3); g.lineTo(x - cs * 0.12, y - cs * 0.37); g.lineTo(x - cs * 0.22, y - cs * 0.3); g.closePath(); g.fill();
      g.strokeStyle = '#e3c56a'; g.lineWidth = Math.max(1, cs * 0.035); [[-0.42, -0.78], [0.42, -0.78]].forEach(([a, b]) => { for (let q = -1; q <= 1; q++) { g.beginPath(); g.moveTo(x + a * cs, y + b * cs); g.lineTo(x + (a * 1.18) * cs, y + (b + q * 0.07) * cs); g.stroke(); } });
      g.fillStyle = '#d8c79a'; g.beginPath(); g.arc(x, y - cs * 0.95, cs * 0.14, 0, 7); g.fill();
      g.fillStyle = INK; g.fillRect(x - cs * 0.24, y - cs * 1.07, cs * 0.48, cs * 0.05); g.fillRect(x - cs * 0.12, y - cs * 1.26, cs * 0.24, cs * 0.2);
      g.fillRect(x - cs * 0.07, y - cs * 0.98, cs * 0.04, cs * 0.04); g.fillRect(x + cs * 0.03, y - cs * 0.98, cs * 0.04, cs * 0.04);
    }
    function lighthouse(g, x, y, cs) {
      const b = cs * 0.46, t = cs * 0.28, h = cs * 1.15, Y = y - cs * 0.12;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(x - b / 2 + 3, Y + 3); g.lineTo(x - t / 2 + 3, Y - h + 3); g.lineTo(x + t / 2 + 3, Y - h + 3); g.lineTo(x + b / 2 + 3, Y + 3); g.fill();
      for (let q = 0; q < 4; q++) { const y0 = Y - h * q / 4, y1 = Y - h * (q + 1) / 4, w0 = b + (t - b) * q / 4, w1 = b + (t - b) * (q + 1) / 4; g.fillStyle = q % 2 ? '#e8e2d6' : '#b33a3a'; g.beginPath(); g.moveTo(x - w0 / 2, y0); g.lineTo(x - w1 / 2, y1); g.lineTo(x + w1 / 2, y1); g.lineTo(x + w0 / 2, y0); g.fill(); }
      g.fillStyle = '#ffe28a'; g.fillRect(x - t * 0.45, Y - h - cs * 0.2, t * 0.9, cs * 0.2);
      g.fillStyle = INK; g.beginPath(); g.moveTo(x - t * 0.65, Y - h - cs * 0.2); g.lineTo(x, Y - h - cs * 0.42); g.lineTo(x + t * 0.65, Y - h - cs * 0.2); g.fill(); g.fillRect(x - t * 0.6, Y - h - cs * 0.02, t * 1.2, cs * 0.05);
    }
    function grave(g, x, y, cs) {
      const w = cs * 0.46, h = cs * 0.5, Y = y - cs * 0.16;
      g.fillStyle = 'rgba(0,0,0,.35)'; K.rr(g, x - w / 2 + 3, Y - h + 3, w, h, w * 0.5); g.fill();
      g.fillStyle = '#6f6c80'; g.beginPath(); g.moveTo(x - w / 2, Y); g.lineTo(x - w / 2, Y - h + w / 2); g.arc(x, Y - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w / 2, Y); g.closePath(); g.fill();
      g.strokeStyle = '#4b4859'; g.lineWidth = Math.max(1, cs * 0.04); g.beginPath(); g.moveTo(x, Y - h * 0.7); g.lineTo(x, Y - h * 0.25); g.moveTo(x - w * 0.18, Y - h * 0.55); g.lineTo(x + w * 0.18, Y - h * 0.55); g.stroke();
    }
    function sill(g, x, y, cs) {
      const w = cs * 0.62, h = cs * 0.5, X = x - w / 2, Y = y - cs * 0.2 - h;
      g.fillStyle = '#2a1e16'; g.fillRect(X - cs * 0.04, Y - cs * 0.04, w + cs * 0.08, h + cs * 0.08);
      const glow = g.createLinearGradient(0, Y, 0, Y + h); glow.addColorStop(0, '#ffe7a6'); glow.addColorStop(1, '#f6b45a');
      g.fillStyle = glow; g.fillRect(X, Y, w, h);
      g.strokeStyle = '#2a1e16'; g.lineWidth = Math.max(1.4, cs * 0.05); g.beginPath(); g.moveTo(x, Y); g.lineTo(x, Y + h); g.moveTo(X, Y + h / 2); g.lineTo(X + w, Y + h / 2); g.stroke();
      g.fillStyle = '#c9b59a'; g.fillRect(X - cs * 0.08, Y + h + cs * 0.02, w + cs * 0.16, cs * 0.07);
      g.fillStyle = '#8c4a32'; g.fillRect(X + w * 0.62, Y + h - cs * 0.12, cs * 0.14, cs * 0.14); g.fillStyle = '#d36c7c'; g.beginPath(); g.arc(X + w * 0.62 + cs * 0.07, Y + h - cs * 0.16, cs * 0.06, 0, 7); g.fill();
    }
    function wires(g, S, cs) {
      for (let y = 0; y < S.h; y++) {
        let x = 0;
        while (x < S.w) {
          if (S.t[y * S.w + x] !== 'W') { x++; continue; }
          let e = x; while (e + 1 < S.w && S.t[y * S.w + e + 1] === 'W') e++;
          const X0 = lay.ox + x * cs + cs * 0.08, X1 = lay.ox + (e + 1) * cs - cs * 0.08, Y = lay.oy + y * cs + cs * 0.62;
          g.strokeStyle = '#1a1410'; g.lineWidth = Math.max(2, cs * 0.07); g.lineCap = 'round';
          [X0, X1].forEach(X => { g.beginPath(); g.moveTo(X, Y + cs * 0.3); g.lineTo(X, Y - cs * 0.55); g.moveTo(X - cs * 0.14, Y - cs * 0.42); g.lineTo(X + cs * 0.14, Y - cs * 0.42); g.stroke(); });
          g.strokeStyle = INK; g.lineWidth = Math.max(1.2, cs * 0.035);
          for (const o of [-0.42, 0]) { g.beginPath(); g.moveTo(X0, Y + o * cs); g.quadraticCurveTo((X0 + X1) / 2, Y + o * cs + cs * 0.22 * (e - x + 1) * 0.4, X1, Y + o * cs); g.stroke(); }
          x = e + 1;
        }
      }
    }
    function badge(g, x, y, r, shape, col) {
      g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = Math.max(1, r * 0.25);
      g.beginPath();
      if (shape === 'circle') g.arc(x, y, r, 0, 7);
      else if (shape === 'triangle') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r, y + r * 0.75); g.lineTo(x - r, y + r * 0.75); g.closePath(); }
      else if (shape === 'square') g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
      else if (shape === 'diamond') { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.15, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r * 1.15, y); g.closePath(); }
      else { for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q * Math.PI / 5, rr = q % 2 ? r * 0.5 : r * 1.15; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
      g.fill(); g.stroke();
    }

    // ---- the shiny things, drawn small and sharp: r is about a fifth of a square
    function thing(g, kind, x, y, r, lost, glint) {
      g.save(); g.translate(x, y);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(r * 0.15, r * 0.95, r * 0.9, r * 0.3, 0, 0, 7); g.fill();
      const lw = Math.max(1, r * 0.14);
      g.lineWidth = lw; g.strokeStyle = 'rgba(20,14,10,.85)';
      if (kind === 'button') { g.fillStyle = '#c98a4b'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); g.stroke(); g.fillStyle = '#3b2412'; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { g.beginPath(); g.arc(a * r * 0.27, b * r * 0.27, r * 0.13, 0, 7); g.fill(); }); }
      else if (kind === 'cap') { g.fillStyle = '#c94b3f'; g.beginPath(); for (let q = 0; q < 21; q++) { const a = q / 21 * Math.PI * 2, rr = q % 2 ? r * 0.86 : r * 1.05; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#f1d9a8'; g.beginPath(); g.arc(0, 0, r * 0.5, 0, 7); g.fill(); }
      else if (kind === 'spoon') { g.rotate(-0.7); g.fillStyle = '#d7dbe6'; g.fillRect(-r * 0.12, -r * 0.2, r * 0.24, r * 1.35); g.strokeRect(-r * 0.12, -r * 0.2, r * 0.24, r * 1.35); g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.45, r * 0.62, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(80,90,120,.35)'; g.beginPath(); g.ellipse(r * 0.08, -r * 0.5, r * 0.22, r * 0.36, 0, 0, 7); g.fill(); }
      else if (kind === 'thimble') { g.fillStyle = '#c9ccd6'; g.beginPath(); g.moveTo(-r * 0.8, r * 0.75); g.lineTo(-r * 0.6, -r * 0.6); g.quadraticCurveTo(0, -r * 1.15, r * 0.6, -r * 0.6); g.lineTo(r * 0.8, r * 0.75); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(40,40,60,.55)'; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { g.beginPath(); g.arc((a - 1) * r * 0.36, (b - 0.6) * r * 0.36, r * 0.08, 0, 7); g.fill(); } g.fillStyle = '#9fa3b2'; g.fillRect(-r * 0.82, r * 0.58, r * 1.64, r * 0.22); }
      else if (kind === 'key') { g.rotate(-0.6); g.fillStyle = '#d8b04a'; g.strokeStyle = '#6a4d12'; g.beginPath(); g.arc(-r * 0.6, 0, r * 0.45, 0, 7); g.arc(-r * 0.6, 0, r * 0.2, 0, 7, true); g.fill('evenodd'); g.stroke(); g.fillRect(-r * 0.2, -r * 0.13, r * 1.35, r * 0.26); g.strokeRect(-r * 0.2, -r * 0.13, r * 1.35, r * 0.26); g.fillRect(r * 0.72, r * 0.1, r * 0.18, r * 0.36); g.fillRect(r * 0.98, r * 0.1, r * 0.17, r * 0.26); }
      else if (kind === 'coin') { g.fillStyle = '#e3bf55'; g.strokeStyle = '#7d5a12'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 0, r * 0.72, 0, 7); g.stroke(); g.fillStyle = '#9b7420'; g.font = '700 ' + Math.max(8, r * 1.05) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', 0, r * 0.06); }
      else if (kind === 'ring') { g.strokeStyle = '#e8c35a'; g.lineWidth = Math.max(1.8, r * 0.32); g.beginPath(); g.ellipse(0, r * 0.2, r * 0.75, r * 0.6, 0, 0, 7); g.stroke(); g.strokeStyle = '#7d5a12'; g.lineWidth = Math.max(0.8, r * 0.08); g.beginPath(); g.ellipse(0, r * 0.2, r * 0.92, r * 0.77, 0, 0, 7); g.stroke(); g.fillStyle = '#8fd6ff'; g.strokeStyle = '#1d4d6e'; g.beginPath(); g.moveTo(0, -r * 0.95); g.lineTo(r * 0.36, -r * 0.55); g.lineTo(0, -r * 0.2); g.lineTo(-r * 0.36, -r * 0.55); g.closePath(); g.fill(); g.stroke(); }
      else if (kind === 'eye') { g.fillStyle = '#f2efe8'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3d8fb0'; g.beginPath(); g.arc(r * 0.2, -r * 0.05, r * 0.5, 0, 7); g.fill(); g.fillStyle = '#0c0b13'; g.beginPath(); g.arc(r * 0.25, -r * 0.05, r * 0.24, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.05, -r * 0.3, r * 0.14, 0, 7); g.fill(); g.strokeStyle = 'rgba(190,60,60,.5)'; g.lineWidth = Math.max(0.6, r * 0.06); g.beginPath(); g.moveTo(-r * 0.9, r * 0.2); g.lineTo(-r * 0.5, r * 0.05); g.stroke(); }
      g.restore();
      if (lost) { g.save(); g.translate(x + r * 0.9, y - r * 0.9); g.rotate(0.4); g.fillStyle = '#efe4c8'; g.strokeStyle = '#6a5a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -r * 0.3); g.lineTo(r * 0.75, -r * 0.3); g.lineTo(r * 0.75, r * 0.3); g.lineTo(0, r * 0.3); g.lineTo(-r * 0.22, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#b4423a'; g.beginPath(); g.arc(-r * 0.02, 0, r * 0.08, 0, 7); g.fill(); g.restore(); }
      if (glint > 0) { const s = r * 0.9 * glint; g.fillStyle = K.alpha(GLINT, glint); g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.5 - s); g.lineTo(x - r * 0.5 + s * 0.2, y - r * 0.5 - s * 0.2); g.lineTo(x - r * 0.5 + s, y - r * 0.5); g.lineTo(x - r * 0.5 + s * 0.2, y - r * 0.5 + s * 0.2); g.lineTo(x - r * 0.5, y - r * 0.5 + s); g.lineTo(x - r * 0.5 - s * 0.2, y - r * 0.5 + s * 0.2); g.lineTo(x - r * 0.5 - s, y - r * 0.5); g.lineTo(x - r * 0.5 - s * 0.2, y - r * 0.5 - s * 0.2); g.closePath(); g.fill(); }
    }
    function thingSvg(kind) {
      const c = document.createElement('canvas'), k = 2; c.width = c.height = 44 * k; const g = c.getContext('2d'); g.scale(k, k); thing(g, kind, 22, 21, 11, false, 0);
      return '<img class="cr-thing" alt="" src="' + c.toDataURL() + '">';
    }

    // ---- a crow, side on: x, y the feet; u about half its length; f 1 looking right; wing 0 folded … 1 up
    function crow(g, x, y, u, o) {
      o = o || {};
      const f = o.f || 1, wing = o.wing || 0, look = o.look || '', mag = look === 'glister';
      g.save(); g.translate(x, y - u * 0.62); g.scale(f * u, u);
      const body = mag ? '#101016' : INK;
      if (o.shadow !== false) { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0.12, 0.66, 0.7, 0.16, 0, 0, 7); g.fill(); }
      // far wing, behind
      if (wing > 0.05) { g.fillStyle = '#05050a'; wingPath(g, wing * 0.85, -0.12); g.fill(); }
      // tail
      g.fillStyle = body; g.beginPath(); g.moveTo(-0.38, -0.02); g.lineTo(mag ? -1.35 : -1.02, mag ? 0.12 : 0.24); g.lineTo(mag ? -1.3 : -0.96, mag ? 0.3 : 0.4); g.lineTo(-0.34, 0.24); g.closePath(); g.fill();
      // legs
      g.strokeStyle = '#1b1a22'; g.lineWidth = 0.075; g.lineCap = 'round';
      if (o.air) { g.beginPath(); g.moveTo(-0.02, 0.3); g.lineTo(-0.3, 0.46); g.stroke(); }
      else { g.beginPath(); g.moveTo(-0.02, 0.3); g.lineTo(-0.06, 0.62); g.lineTo(0.06, 0.64); g.moveTo(0.16, 0.28); g.lineTo(0.18, 0.62); g.lineTo(0.3, 0.64); g.stroke(); }
      if (o.band) { g.strokeStyle = o.band; g.lineWidth = 0.13; g.beginPath(); g.moveTo(0.11, 0.42); g.lineTo(0.25, 0.42); g.stroke(); }
      // body and head
      g.fillStyle = body; g.beginPath(); g.ellipse(-0.02, 0.06, 0.52, 0.32, -0.18, 0, 7); g.fill();
      g.beginPath(); g.moveTo(0.18, -0.18); g.quadraticCurveTo(0.38, -0.12, 0.42, 0.1); g.lineTo(0.12, 0.2); g.fill();
      g.beginPath(); g.arc(0.5, -0.3, 0.24, 0, 7); g.fill();
      if (mag) { g.fillStyle = '#f1f3f8'; g.beginPath(); g.ellipse(0.02, 0.14, 0.32, 0.17, -0.2, 0, 7); g.fill(); g.fillStyle = '#2f4f9a'; g.beginPath(); g.ellipse(-0.2, -0.02, 0.3, 0.1, -0.25, 0, 7); g.fill(); }
      // beak: heavy, a little hooked
      g.fillStyle = mag ? '#1a1a22' : '#16151c'; g.beginPath(); g.moveTo(0.66, -0.4); g.quadraticCurveTo(0.98, -0.37, 1.08, -0.24); g.quadraticCurveTo(0.9, -0.2, 0.68, -0.2); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(120,130,170,.5)'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.7, -0.29); g.lineTo(1.0, -0.27); g.stroke();
      // the sheen along the back
      g.strokeStyle = SHEEN; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.36, -0.46); g.quadraticCurveTo(0.1, -0.24, -0.4, -0.1); g.stroke();
      // near wing
      g.fillStyle = mag ? '#15151c' : '#14131d';
      if (wing > 0.05) { wingPath(g, wing, 0.02); g.fill(); g.strokeStyle = 'rgba(85,104,159,.55)'; g.lineWidth = 0.035; g.stroke(); if (mag) { g.fillStyle = '#eef2f8'; g.beginPath(); g.ellipse(-0.1, -0.25 - wing * 0.25, 0.14, 0.07, -0.4, 0, 7); g.fill(); } }
      else { g.beginPath(); g.moveTo(0.3, -0.12); g.quadraticCurveTo(-0.1, -0.16, -0.62, 0.16); g.quadraticCurveTo(-0.1, 0.22, 0.28, 0.12); g.closePath(); g.fill(); g.strokeStyle = 'rgba(85,104,159,.5)'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.26, -0.08); g.quadraticCurveTo(-0.1, -0.1, -0.56, 0.15); g.stroke(); if (mag) { g.fillStyle = '#eef2f8'; g.beginPath(); g.ellipse(0.0, -0.04, 0.16, 0.07, -0.25, 0, 7); g.fill(); } }
      // eye
      g.fillStyle = '#e9e4da'; g.beginPath(); g.arc(0.56, -0.34, 0.075, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0.58, -0.34, 0.042, 0, 7); g.fill();
      accessory(g, look);
      g.restore();
    }
    function wingPath(g, k, dy) {                      // k: 0 folded … 1 raised; the feathers spread at the tip
      const tipX = -0.55 + 0.25 * (1 - k), tipY = -1.05 * k + 0.25 * (1 - k) + dy;
      g.beginPath(); g.moveTo(0.28, -0.12 + dy);
      g.quadraticCurveTo(0.1, -0.6 * k + dy, tipX + 0.25, tipY);
      for (let q = 0; q < 4; q++) { const a = q / 3; g.lineTo(tipX - 0.08 * q, tipY + 0.1 + a * 0.18 * (1 + k)); g.lineTo(tipX + 0.05 - 0.08 * q, tipY + 0.18 + a * 0.2 * (1 + k)); }
      g.quadraticCurveTo(-0.3, 0.05 + dy, -0.1, 0.1 + dy); g.closePath();
    }
    function accessory(g, look) {
      g.lineCap = 'round';
      if (look === 'gorse') { g.fillStyle = '#efe9dc'; g.beginPath(); for (let q = 0; q < 7; q++) { const a = 0.3 + q * 0.32; g.lineTo(0.36 + Math.cos(a) * 0.22, -0.08 + Math.sin(a) * 0.08 + (q % 2 ? 0.08 : 0)); } g.lineTo(0.2, -0.12); g.closePath(); g.fill(); }
      else if (look === 'sedge') { g.fillStyle = '#7d7a86'; g.beginPath(); g.ellipse(0.48, -0.12, 0.14, 0.1, 0.3, 0, 7); g.fill(); g.strokeStyle = '#d9c38a'; g.lineWidth = 0.035; g.beginPath(); g.arc(0.58, -0.34, 0.1, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0.48, -0.36); g.lineTo(0.36, -0.4); g.stroke(); }
      else if (look === 'pocket') { g.fillStyle = INK; g.beginPath(); g.moveTo(0.44, -0.5); g.lineTo(0.36, -0.74); g.lineTo(0.52, -0.54); g.lineTo(0.56, -0.78); g.lineTo(0.6, -0.52); g.fill(); }
      else if (look === 'cinder') { g.fillStyle = 'rgba(120,110,120,.75)'; g.beginPath(); g.ellipse(0.1, 0.0, 0.18, 0.08, 0.4, 0, 7); g.fill(); g.fillStyle = '#ff9a4a'; g.beginPath(); g.arc(0.56, -0.34, 0.03, 0, 7); g.fill(); }
      else if (look === 'mae') { g.fillStyle = '#f3c84a'; for (let q = 0; q < 5; q++) { const a = q * 1.26; g.beginPath(); g.arc(0.38 + Math.cos(a) * 0.07, -0.5 + Math.sin(a) * 0.07, 0.05, 0, 7); g.fill(); } g.fillStyle = '#b45a2a'; g.beginPath(); g.arc(0.38, -0.5, 0.035, 0, 7); g.fill(); }
      else if (look === 'tarbuck') { g.fillStyle = '#1e2a4a'; g.beginPath(); g.ellipse(0.48, -0.52, 0.2, 0.07, 0, 0, 7); g.fill(); g.fillRect(0.34, -0.66, 0.26, 0.14); g.fillStyle = '#d8b04a'; g.fillRect(0.4, -0.61, 0.1, 0.05); }
      else if (look === 'echo') { g.strokeStyle = 'rgba(200,210,240,.55)'; g.lineWidth = 0.04; g.beginPath(); g.arc(0.5, -0.3, 0.33, -2.2, 0.4); g.stroke(); g.beginPath(); g.arc(0.5, -0.3, 0.42, -2.0, 0.2); g.stroke(); }
      else if (look === 'pell') { g.strokeStyle = 'rgba(235,235,245,.7)'; g.lineWidth = 0.025; for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(0.3 + q * 0.08, -0.52); g.lineTo(0.42 + q * 0.08, -0.14); g.stroke(); } g.beginPath(); g.arc(0.5, -0.3, 0.27, -2.6, -0.4); g.stroke(); }
      else if (look === 'twins') { g.strokeStyle = '#7fbf6a'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.46, -0.52); g.quadraticCurveTo(0.4, -0.72, 0.28, -0.76); g.stroke(); g.fillStyle = '#7fbf6a'; g.beginPath(); g.ellipse(0.32, -0.7, 0.07, 0.035, 0.6, 0, 7); g.fill(); }
      else if (look === 'mortlake') { g.fillStyle = '#05050a'; g.beginPath(); g.moveTo(0.26, -0.3); g.quadraticCurveTo(0.4, -0.75, 0.74, -0.5); g.quadraticCurveTo(0.6, -0.5, 0.5, -0.44); g.closePath(); g.fill(); }
      else if (look === 'smudge') { g.fillStyle = INK; for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(0.3 + q * 0.1, -0.46 + q * 0.02); g.lineTo(0.22 + q * 0.1, -0.68 + q * 0.04); g.lineTo(0.4 + q * 0.1, -0.5); g.fill(); } }
      else if (look === 'quill') { g.strokeStyle = '#efe7d2'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.38, -0.36); g.lineTo(0.02, -0.82); g.stroke(); g.strokeStyle = 'rgba(239,231,210,.7)'; g.lineWidth = 0.03; for (let q = 1; q < 6; q++) { g.beginPath(); g.moveTo(0.38 - q * 0.06, -0.36 - q * 0.08); g.lineTo(0.3 - q * 0.06, -0.3 - q * 0.08); g.stroke(); } }
      else if (look === 'tuck') { g.fillStyle = '#c4423a'; g.beginPath(); g.ellipse(0.34, -0.08, 0.14, 0.06, 0.5, 0, 7); g.fill(); g.strokeStyle = '#c4423a'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.28, -0.04); g.lineTo(0.14, 0.18); g.stroke(); }
      else if (look === 'pim') { g.fillStyle = INK; g.beginPath(); g.arc(0.48, -0.56, 0.06, 0, 7); g.fill(); }
    }
    const lookOf = (S, b) => { const sd = S.sides[b.side]; if (sd.who === 'you') return ['tuck', 'hob', 'pim'][S.birds.filter(x => x.side === b.side).indexOf(b)] || ''; return sd.who; };
    function paintFace(cv, who) {
      const g = cv.getContext('2d'), k = 2; cv.width = cv.height = 56 * k; g.setTransform(k, 0, 0, k, 0, 0);
      const look = who === 'you' ? 'tuck' : who, St = STORY, crew = St && St.CREW[who];
      g.clearRect(0, 0, 56, 56);
      if (!crew || !crew.title) return;
      const sk = SKY[G && G.mode === 'camp' ? G.lv.season || 0 : 0];
      const gr = g.createLinearGradient(0, 0, 0, 56); gr.addColorStop(0, sk[1]); gr.addColorStop(1, sk[2]); g.fillStyle = gr; g.beginPath(); g.arc(28, 28, 27, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(28, 28, 27, 0, 7); g.clip();
      crow(g, 22, 66, 34, { f: 1, look, shadow: false });
      g.restore();
    }

    // ---- what moves: drawn every frame from the kept picture of the roofs
    function draw(tnow) {
      if (!G || !lay) return;
      paintStatic();
      const S = G.S, g = C.g, cs = lay.cs, f = G.film, now = tnow || performance.now();
      g.setTransform(C.k, 0, 0, C.k, 0, 0);
      g.clearRect(0, 0, lay.w, lay.h);
      // the slow motion of a meeting: closer to it for a moment
      let zoom = 1, zx = 0, zy = 0;
      const st = f && f.steps[f.i], dA = 0.56 * speed();
      if (st && (st.ev.meets.length || st.ev.squabbles.length) && f.t > dA * 0.7) { const k = Math.min(1, (f.t - dA * 0.7) / 0.25) * (1 - Math.max(0, (f.t - dA - 0.8 * speed()) / 0.3)); const at = (st.ev.meets[0] || st.ev.squabbles[0])[0], zc = st.ev.meets.length || !st.ev.scuffles ? st.post.birds[at][0] : st.ev.scuffles[0]; zoom = 1 + 0.09 * Math.max(0, k); zx = cx(zc); zy = cy(zc); }
      if (zoom !== 1) { g.translate(zx, zy); g.scale(zoom, zoom); g.translate(-zx, -zy); }
      g.drawImage(staticCv, 0, 0, lay.w, lay.h);
      const ks = f ? stepK(f) : 0;
      hazards(g, S, f, st);
      if (!f) { if (P.traces) traces(g, S); if (P.reach && G.mode !== 'hot') reach(g, S); }
      // things lying, nests' piles
      const sn = st ? (f.t < dA ? st.pre : st.post) : null;
      piles(g, S, sn);
      S.items.forEach((it, i) => {
        const v = sn ? sn.items[i] : [it.at, it.by, it.bank, it.gone];
        if (st && f.t >= dA) { itemTween(g, S, st, i, Math.min(1, (f.t - dA) / Math.max(0.01, (st.ev.meets.length || st.ev.squabbles.length ? 1.05 : 0.42) * speed()))); return; }
        if (v[0] >= 0 && v[1] < 0 && v[2] < 0 && !v[3]) thing(g, it.kind, cx(v[0]), cy(v[0]) + cs * 0.08, cs * 0.19, it.lost, glintOf(i, now));
      });
      if (!f) plans(g, S);
      birds(g, S, f, st, ks, now);
      // trees in front of those sitting in them
      S.birds.forEach((b, i) => { const at = st ? (f.t < dA ? -1 : st.post.birds[i][0]) : b.at; if (at >= 0 && S.t[at] === 'T') tree(g, cx(at), cy(at) + cs / 2, cs, at, true); });
      if (!f) reveal(g, S);
      effects(g, S, now);
      if (zoom !== 1) g.setTransform(C.k, 0, 0, C.k, 0, 0);
      if (dragging) bubble(g, S);
      if (f) { g.fillStyle = 'rgba(12,11,19,.72)'; K.rr(g, lay.ox + 6, lay.oy - 30, 92, 24, 12); g.fill(); g.fillStyle = '#f4ecd8'; g.font = '700 13px ' + K.colors().font; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Leg ' + (Math.min(2, f.i) + 1) + ' of 3', lay.ox + 16, lay.oy - 18); }
    }
    const stepK = f => f.t;
    const glintOf = (i, now) => { if (!idle) return 0; const ph = ((now / 1000 + i * 0.83) % 3.1) / 3.1; return ph < 0.12 ? Math.sin(ph / 0.12 * Math.PI) : 0; };
    function piles(g, S, sn) {
      S.sides.forEach((sd, s) => {
        const ids = S.items.filter((it, i) => (sn ? sn.items[i][2] : it.bank) === s);
        if (!ids.length) return;
        const X = cx(sd.nest), Y = cy(sd.nest) + lay.cs * 0.06;
        ids.slice(-4).forEach((it, k) => thing(g, it.kind, X - lay.cs * 0.2 + k * lay.cs * 0.13, Y - k * lay.cs * 0.04, lay.cs * 0.12, false, 0));
        g.fillStyle = 'rgba(12,11,19,.78)'; const tw = ids.length > 9 ? 22 : 16; K.rr(g, X - lay.cs * 0.48, Y + lay.cs * 0.1, tw, 15, 7); g.fill();
        g.fillStyle = '#f4ecd8'; g.font = '700 12px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ids.length, X - lay.cs * 0.48 + tw / 2, Y + lay.cs * 0.1 + 7.5);
      });
    }
    function itemTween(g, S, st, i, k) {
      const it = S.items[i], a = locOf(S, st.pre, i, st.post), b = locOf(S, st.post, i, st.post);
      if (!a && !b) return;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, p = !a ? b : !b ? a : { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e - Math.sin(Math.PI * e) * lay.cs * 0.45 * (a.x !== b.x || a.y !== b.y ? 1 : 0), r: a.r + (b.r - a.r) * e };
      if (b && b.hide && k >= 1) return;
      if (!a && b.hide) return;
      const v = st.post.items[i];
      if (v[1] >= 0 && k >= 1) return;                  // in a beak now: drawn with the bird
      if (a && a.beak && b && b.beak && a.x === b.x && a.y === b.y) return;
      g.globalAlpha = b && b.gone ? 1 - e * 0.8 : 1;
      thing(g, it.kind, p.x, p.y, p.r, it.lost, 0);
      g.globalAlpha = 1;
    }
    function locOf(S, sn, i, post) {
      const v = sn.items[i], cs = lay.cs;
      if (v[3]) return sn === post ? { x: cx(S.items[i].at >= 0 ? S.items[i].at : 0), y: cy(0), r: cs * 0.16, gone: true, hide: true } : null;
      if (v[1] >= 0) { const at = post.birds[v[1]][0], bp = birdPos(S, v[1], at, post); return { x: bp.x + face[v[1]] * cs * 0.3, y: bp.y - cs * 0.34, r: cs * 0.14, beak: true }; }
      if (v[2] >= 0) return { x: cx(S.sides[v[2]].nest), y: cy(S.sides[v[2]].nest), r: cs * 0.12, hide: true };
      if (v[0] >= 0) return { x: cx(v[0]), y: cy(v[0]) + cs * 0.08, r: cs * 0.19 };
      return null;
    }
    // where a bird stands in its square: two or more share it side by side
    function birdPos(S, id, at, sn) {
      const here = []; S.birds.forEach((b, i) => { if ((sn ? sn.birds[i][0] : b.at) === at) here.push(i); });
      const k = here.indexOf(id), n = here.length, cs = lay.cs, off = n > 1 ? (k - (n - 1) / 2) * cs * (n > 2 ? 0.26 : 0.32) : 0;
      return { x: cx(at) + off, y: cy(at) + cs * 0.36 - (n > 2 && k % 2 ? cs * 0.1 : 0), n };
    }
    function birds(g, S, f, st, t, now) {
      const cs = lay.cs, dA = 0.56 * speed(), list = S.birds.map((b, i) => i);
      const pos = list.map(i => {
        const b = S.birds[i];
        if (!st) { const p = birdPos(S, i, b.at, null); return { x: p.x, y: p.y, lift: 0, carry: b.carry, n: p.n, at: b.at }; }
        const m = st.ev.moves[i], end = st.post.birds[i][0];
        if (t >= dA) { const p = birdPos(S, i, end, st.post); return { x: p.x, y: p.y, lift: 0, carry: st.post.birds[i][1], n: p.n, at: end }; }
        // along the flight: from, the cells it was carried through, where it meant to go, back if frightened
        const pts = [m.from].concat(m.via, [m.to]); if (m.to !== end) pts.push(end);
        const k = t / dA, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, seg = Math.min(pts.length - 2, Math.floor(e * (pts.length - 1))), sk = e * (pts.length - 1) - seg;
        const a = pts[seg], z = pts[Math.max(0, Math.min(pts.length - 1, seg + 1))];
        const pa = birdPos(S, i, a, st.pre), pz = seg + 1 === pts.length - 1 ? birdPos(S, i, z, st.post) : { x: cx(z), y: cy(z) + cs * 0.36 };
        const moving = pts.some(x => x !== m.from);
        return { x: pa.x + (pz.x - pa.x) * sk, y: pa.y + (pz.y - pa.y) * sk, lift: moving ? Math.sin(Math.PI * e) * cs * 0.32 : 0, carry: st.pre.birds[i][1], n: 1, at: z, flying: moving };
      });
      // sort by height on the screen so lower ones overlap
      list.sort((a, b) => pos[a].y - pos[b].y).forEach(i => {
        const b = S.birds[i], p = pos[i], sd = S.sides[b.side], col = sideCol(S, b.side), shape = sideShape(S, b.side);
        const inTree = S.t[p.at] === 'T' && !p.flying, u = cs * (p.n > 2 ? 0.29 : p.n > 1 ? 0.33 : 0.41) * (inTree ? 0.85 : 1);
        const hop = !p.flying && idle ? Math.max(0, Math.sin(now / 1000 * 2.1 + i * 2.4) - 0.92) * cs * 0.8 : 0;
        const fl = p.flying ? (Math.sin(now / 1000 * 22 + i) + 1) / 2 : 0;
        // the stand: the side's color and shape
        if (!p.flying) { g.fillStyle = K.alpha(col, 0.9); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(p.x, p.y - cs * 0.02, u * 0.78, u * 0.26, 0, 0, 7); g.fill(); g.stroke(); }
        const sel = !G.film && b.id === G.sel && b.side === plotSide();
        if (sel) { g.strokeStyle = '#fff4c8'; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y - cs * 0.02, u * 0.98, u * 0.36, 0, 0, 7); g.stroke(); }
        crow(g, p.x, p.y - p.lift - hop, u, { f: face[b.id] || 1, wing: p.flying ? 0.25 + fl * 0.75 : hop > 1 ? 0.35 : 0, look: lookOf(S, b), band: col, air: p.flying, shadow: !p.flying });
        if (p.flying) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(p.x, p.y, u * 0.6, u * 0.15, 0, 0, 7); g.fill(); }
        badge(g, p.x - (face[b.id] || 1) * u * 0.62, p.y - p.lift - hop - u * 1.38, Math.max(4, u * 0.2), shape, col);
        if (p.carry >= 0) { const it = S.items[p.carry]; thing(g, it.kind, p.x + (face[b.id] || 1) * u * 0.95, p.y - p.lift - hop - u * 0.93, Math.max(4, cs * 0.12), it.lost, 0); }
        if (b.lost > 0 && !G.film) { g.fillStyle = '#d9ecff'; g.font = '700 12px ' + K.colors().font; g.textAlign = 'center'; g.fillText('rests', p.x, p.y + 12); }
      });
    }
    function hazards(g, S, f, st) {
      const cs = lay.cs, k = f ? Math.min(2, f.i) : 0;
      // the scarecrow's look this round
      if (S.scare.length) Game.scareCells(S).forEach(at => { g.fillStyle = 'rgba(255,226,140,.2)'; g.fillRect(lay.ox + (at % S.w) * cs + 2, lay.oy + ((at / S.w) | 0) * cs + 2, cs - 4, cs - 4); g.strokeStyle = 'rgba(255,226,140,.6)'; g.setLineDash([3, 3]); g.lineWidth = 1.2; g.strokeRect(lay.ox + (at % S.w) * cs + 3, lay.oy + ((at / S.w) | 0) * cs + 3, cs - 6, cs - 6); g.setLineDash([]); });
      // the beam: this leg bright, the next ones as outlines with their number
      if (S.lamp.length) for (let q = f ? k : 0; q < (f ? k + 1 : 3); q++) {
        const cells = f ? (st ? st.ev.beam || [] : []) : Game.beamCells(S, q);
        cells.forEach(at => { const x = lay.ox + (at % S.w) * cs, y = lay.oy + ((at / S.w) | 0) * cs; if (!q || f) { g.fillStyle = 'rgba(255,236,150,.34)'; g.fillRect(x, y, cs, cs); } else { g.strokeStyle = 'rgba(255,236,150,.55)'; g.lineWidth = 1.2; g.setLineDash([2, 3]); g.strokeRect(x + 2 + q * 2, y + 2 + q * 2, cs - 4 - q * 4, cs - 4 - q * 4); g.setLineDash([]); } });
        const c0 = cells[cells.length - 1]; if (c0 != null && !f) label(g, lay.ox + (c0 % S.w + 0.85) * cs, lay.oy + (((c0 / S.w) | 0) + 0.2) * cs, String(q + 1), '#ffe9a0');
      }
      // the cat, and where it walks next
      if (S.cat) {
        const g0 = Game.stepNo(S, f ? f.i : 0), now = f && st ? st.ev.cat : null;
        if (!f) for (let q = 1; q <= 3; q++) { const at = Game.catAt(S, Game.stepNo(S, 0) + q); paw(g, cx(at), cy(at), cs, q); }
        let at = Game.catAt(S, g0), x = cx(at), y = cy(at);
        if (now && f.t < 0.56 * speed()) { const e = Math.min(1, f.t / (0.56 * speed())); x = cx(now[0]) + (cx(now[1]) - cx(now[0])) * e; y = cy(now[0]) + (cy(now[1]) - cy(now[0])) * e; }
        else if (now) { x = cx(now[1]); y = cy(now[1]); }
        cat(g, x, y + cs * 0.3, cs);
      }
      // the train, when it is due this round
      if (S.train && S.train.rounds.indexOf(S.round + (f ? 0 : 1)) >= 0) {
        const row = (S.train.cells[0] / S.w) | 0, y = lay.oy + row * cs;
        if (f && st && st.ev.train) { const e = Math.min(1, f.t / (0.56 * speed())); train(g, lay.ox - lay.bw * 0.6 + e * lay.bw * 1.7, y, cs); }
        else if (!f) { g.fillStyle = 'rgba(255,120,80,.16)'; g.fillRect(lay.ox, y, lay.bw, cs); label(g, lay.ox + cs * 0.5, y + cs * 0.2, 'train leg ' + (S.train.turn + 1), '#ffb08a'); }
      }
      // candles: lit ones keep what lies on their grave; the number is how many rounds they burn
      S.candles.forEach(c => { const x = cx(c.at), y = cy(c.at) + cs / 2 - cs * 0.16 - cs * 0.5; const on = S.round + 1 < c.out; g.fillStyle = '#efe6d2'; g.fillRect(x + cs * 0.14, y - cs * 0.2, cs * 0.07, cs * 0.2); if (on) { g.fillStyle = '#ffcf5a'; g.beginPath(); g.ellipse(x + cs * 0.175, y - cs * 0.27, cs * 0.045, cs * 0.08, 0, 0, 7); g.fill(); const gl = g.createRadialGradient(x + cs * 0.175, y - cs * 0.26, 1, x + cs * 0.175, y - cs * 0.26, cs * 0.35); gl.addColorStop(0, 'rgba(255,200,90,.45)'); gl.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x + cs * 0.175, y - cs * 0.26, cs * 0.35, 0, 7); g.fill(); label(g, x - cs * 0.3, y + cs * 0.55, String(c.out - S.round - 1), '#ffd98a'); } });
      // rain
      if (Game.legsOf(S) < 3 || (f && st && S.rain.indexOf(st.pre.round + 1) >= 0)) { g.strokeStyle = 'rgba(190,210,255,.35)'; g.lineWidth = 1; for (let q = 0; q < 70; q++) { const x = lay.ox + hsh(q, 1) * lay.bw, y = lay.oy - cs + ((hsh(q, 2) * (lay.bh + cs) + performance.now() * 0.25 * (f ? 1 : 0)) % (lay.bh + cs)); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 9); g.stroke(); } }
    }
    function label(g, x, y, text, col) {
      g.font = '700 12px ' + K.colors().font; const w = g.measureText(text).width + 8;
      g.fillStyle = 'rgba(12,11,19,.78)'; K.rr(g, x - w / 2, y - 8, w, 16, 8); g.fill(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 0.5);
    }
    function paw(g, x, y, cs, q) {
      g.fillStyle = 'rgba(240,220,190,' + (0.55 - q * 0.1) + ')';
      g.beginPath(); g.ellipse(x, y + cs * 0.06, cs * 0.09, cs * 0.075, 0, 0, 7); g.fill();
      [[-0.1, -0.06], [-0.035, -0.11], [0.035, -0.11], [0.1, -0.06]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a * cs, y + b * cs, cs * 0.035, 0, 7); g.fill(); });
      label(g, x + cs * 0.28, y - cs * 0.28, String(q), '#f2dcc0');
    }
    function cat(g, x, y, cs) {
      g.fillStyle = '#0a0a0e'; g.strokeStyle = '#0a0a0e'; g.lineWidth = Math.max(2, cs * 0.07); g.lineCap = 'round';
      g.beginPath(); g.ellipse(x - cs * 0.05, y - cs * 0.17, cs * 0.24, cs * 0.15, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(x + cs * 0.2, y - cs * 0.34, cs * 0.13, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x + cs * 0.11, y - cs * 0.42); g.lineTo(x + cs * 0.14, y - cs * 0.56); g.lineTo(x + cs * 0.2, y - cs * 0.45); g.lineTo(x + cs * 0.27, y - cs * 0.56); g.lineTo(x + cs * 0.3, y - cs * 0.41); g.fill();
      g.beginPath(); g.moveTo(x - cs * 0.27, y - cs * 0.2); g.quadraticCurveTo(x - cs * 0.48, y - cs * 0.3, x - cs * 0.4, y - cs * 0.56); g.stroke();
      [[-0.18], [-0.02], [0.08]].forEach(([a]) => { g.beginPath(); g.moveTo(x + a * cs, y - cs * 0.1); g.lineTo(x + a * cs, y); g.stroke(); });
      g.fillStyle = '#d7f05a'; g.beginPath(); g.arc(x + cs * 0.23, y - cs * 0.36, cs * 0.03, 0, 7); g.fill();
    }
    function train(g, x, y, cs) {
      g.fillStyle = INK; K.rr(g, x, y + cs * 0.1, cs * 1.6, cs * 0.62, cs * 0.08); g.fill(); g.fillRect(x + cs * 1.1, y - cs * 0.25, cs * 0.24, cs * 0.4);
      g.fillStyle = '#ffcf6a'; g.fillRect(x + cs * 1.45, y + cs * 0.25, cs * 0.12, cs * 0.14);
      for (let q = 1; q < 3; q++) { g.fillStyle = '#1e1c26'; K.rr(g, x - q * cs * 1.5, y + cs * 0.16, cs * 1.4, cs * 0.54, cs * 0.06); g.fill(); }
      g.fillStyle = 'rgba(220,210,230,.5)'; g.beginPath(); g.arc(x + cs * 1.2, y - cs * 0.45, cs * 0.2, 0, 7); g.arc(x + cs * 0.9, y - cs * 0.6, cs * 0.24, 0, 7); g.fill();
    }
    function traces(g, S) {
      S.birds.forEach(b => {
        if (S.sides[b.side].team === S.sides[plotSide()].team && !S.sides[b.side].neutral && G.mode !== 'hot') return;
        if (G.mode === 'hot' && b.side === plotSide()) return;
        const path = S.last[b.id]; if (!path || path.length < 2) return;
        g.strokeStyle = K.alpha(sideCol(S, b.side), 0.55); g.lineWidth = 1.5; g.setLineDash([2, 4]); g.beginPath();
        path.forEach((at, k) => { const x = cx(at) + (b.side - 1.5) * 2, y = cy(at) + (b.side - 1.5) * 2; if (!k) g.moveTo(x, y); else g.lineTo(x, y); });
        g.stroke(); g.setLineDash([]);
      });
    }
    // where each rival can be after this round: small marks in their shape, one corner each
    let reachKey = '', reachMap = null;
    function reach(g, S) {
      const key = S.round + ':' + S.birds.map(b => b.at).join(',');
      if (key !== reachKey) {
        reachKey = key; reachMap = {};
        S.birds.forEach(b => { if (S.sides[b.side].human) return; const seen = {}; Game.tops(S, b, Game.PERSONA[S.sides[b.side].who] || {}, 999, null).forEach(c => c.path.forEach(p => { seen[p.at] = 1; })); Object.keys(seen).forEach(at => { (reachMap[at] = reachMap[at] || {})[b.side] = 1; }); });
      }
      const cs = lay.cs;
      Object.keys(reachMap).forEach(at => {
        const x = lay.ox + (at % S.w) * cs, y = lay.oy + ((at / S.w) | 0) * cs;
        Object.keys(reachMap[at]).forEach(s => { const c = [[0.16, 0.16], [0.84, 0.16], [0.16, 0.84], [0.84, 0.84]][s % 4]; g.globalAlpha = 0.75; badge(g, x + c[0] * cs, y + c[1] * cs, Math.max(2.4, cs * 0.06), sideShape(S, +s), sideCol(S, +s)); g.globalAlpha = 1; });
      });
    }
    function plans(g, S) {
      const cs = lay.cs;
      ownBirds().forEach(b => {
        const path = ghost(b); if (!path.length) return;
        const col = sideCol(S, b.side), sel = b.id === G.sel;
        g.strokeStyle = K.alpha(col, sel ? 0.95 : 0.6); g.lineWidth = sel ? 3 : 2; g.lineCap = 'round'; g.lineJoin = 'round';
        let from = b.at;
        path.forEach((p, k) => {
          g.beginPath(); g.moveTo(cx(from), cy(from));
          [].concat(p.via, [p.at]).forEach(at => g.lineTo(cx(at), cy(at)));
          if (p.at !== from || p.via.length) g.stroke();
          from = p.at;
        });
        path.forEach((p, k) => {
          const x = cx(p.at), y = cy(p.at);
          g.globalAlpha = 0.42; crow(g, x + (k - 1) * 3, y + cs * 0.36, cs * 0.3, { f: face[b.id] || 1, look: lookOf(S, b), shadow: false }); g.globalAlpha = 1;
          const d = planOf(b.id)[k];
          g.fillStyle = col; g.beginPath(); g.arc(x + cs * 0.3, y - cs * 0.28, Math.max(8, cs * 0.17), 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.2; g.stroke();
          g.fillStyle = INK; g.font = '800 ' + Math.max(12, cs * 0.22) + 'px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(d === 0 ? 'z' : String(k + 1), x + cs * 0.3, y - cs * 0.27);
          if (p.scared) label(g, x - cs * 0.25, y - cs * 0.3, '!', '#ff9a8a');
          if (p.tag === 'gust' || p.tag === 'lift' || p.tag === 'vent') label(g, x - cs * 0.25, y + cs * 0.3, p.tag === 'lift' ? 'lift' : p.tag === 'vent' ? 'vent' : 'wind', '#cfe2ff');
        });
      });
    }
    // from a wire you see the rivals' first legs
    function reveal(g, S) {
      if (!G.ai || !ownBirds().some(b => S.t[b.at] === 'W')) return;
      S.birds.forEach(b => {
        if (S.sides[b.side].human) return;
        const d = (G.ai.plans[b.id] || [])[0] | 0, p = Game.solo(S, b, [d])[0];
        g.strokeStyle = K.alpha(sideCol(S, b.side), 0.95); g.lineWidth = 2.5; g.setLineDash([5, 3]);
        g.beginPath(); g.moveTo(cx(b.at), cy(b.at)); g.lineTo(cx(p.at), cy(p.at)); g.stroke(); g.setLineDash([]);
        label(g, cx(p.at), cy(p.at) - lay.cs * 0.38, d ? 'leg 1' : 'waits', '#fff4c8');
      });
    }
    function bubble(g, S) {
      const b = S.birds[dragging.bird]; if (!b) return;
      const n = planOf(b.id).length, x = K.clamp(dragging.x, 40, lay.w - 40), y = Math.max(36, dragging.y - 78);
      g.fillStyle = 'rgba(12,11,19,.86)'; g.beginPath(); g.arc(x, y, 32, 0, 7); g.fill(); g.strokeStyle = sideCol(S, b.side); g.lineWidth = 2; g.stroke();
      crow(g, x - 6, y + 14, 15, { f: face[b.id] || 1, look: lookOf(S, b), shadow: false });
      g.fillStyle = '#f4ecd8'; g.font = '800 13px ' + K.colors().font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n + '/' + legsMax(), x + 14, y - 15);
    }
    function effects(g, S, now) {
      const cs = lay.cs;
      fx.forEach(e => {
        if (e.kind === 'meet' || e.kind === 'squabble') {
          const k = Math.min(1, e.t / 0.9), x = cx(e.at), y = cy(e.at);
          g.strokeStyle = K.alpha(e.kind === 'meet' ? GLINT : '#ff9a8a', 1 - k); g.lineWidth = 3; g.beginPath(); g.arc(x, y, cs * (0.3 + k * 0.5), 0, 7); g.stroke();
          if (e.kind === 'squabble') { g.fillStyle = K.alpha('#15141d', 1 - k); for (let q = 0; q < 7; q++) { const a = q * 0.9; g.beginPath(); g.ellipse(x + Math.cos(a) * cs * k * 0.7, y + Math.sin(a) * cs * k * 0.5, cs * 0.08, cs * 0.03, a, 0, 7); g.fill(); } }
          label(g, x, y - cs * 0.62, e.kind === 'meet' ? 'trade' : 'squabble', e.kind === 'meet' ? GLINT : '#ffb0a0');
        } else if (e.kind === 'fright' || e.kind === 'dazzle') label(g, cx(e.at), cy(e.at) - cs * 0.6, e.kind === 'fright' ? 'fright!' : 'dazzled', e.kind === 'fright' ? '#ff9a8a' : '#ffe9a0');
        else if (e.kind === 'cold') { g.fillStyle = 'rgba(200,225,255,' + (0.25 * (1 - Math.min(1, e.t))) + ')'; g.fillRect(lay.ox, lay.oy, lay.bw, lay.bh); }
      });
      pops.forEach(p => { const k = Math.min(1, p.t / 1.1); g.globalAlpha = 1 - k * k; label(g, cx(p.at), cy(p.at) - cs * (0.4 + k * 0.6), p.text, p.col); g.globalAlpha = 1; });
    }

    // ---- the loop: runs while something moves, then rests
    function idleKick() { idle = 2.6; kick(); }
    const kick = () => { if (!K.still()) L.start(); else draw(); };
    function step(dt) {
      let busy = false;
      if (G && G.film) { if (!filmStep(dt)) { const f = G.film; roundDone(f.steps); } busy = true; }
      fx.forEach(e => { e.t += dt; }); fx = fx.filter(e => e.t < 1.2); pops.forEach(p => { p.t += dt; }); pops = pops.filter(p => p.t < 1.1);
      if (fx.length || pops.length) busy = true;
      if (idle > 0) { idle -= dt; busy = true; }
      if (Game.legsOf(G.S) < 3 && G.film) busy = true;
      draw();
      if (!busy) { idle = 0; draw(); L.stop(); }
    }
    F.onTheme(() => { staticKey = ''; draw(); });

    // ================================================================ sound: caws by voice, wings, the wind
    function caw(who, loud) {
      if (!F.soundOn) return;
      const a = K.audio(); if (!a) return;
      const v = (STORY && STORY.CREW[who] && STORY.CREW[who].voice) || [460, 1], t0 = a.currentTime + 0.01;
      for (let q = 0; q < Math.min(2, v[1]); q++) {
        const t = t0 + q * 0.24, o = a.createOscillator(), f1 = a.createBiquadFilter(), gn = a.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(v[0] * 1.2, t); o.frequency.exponentialRampToValueAtTime(v[0] * 0.78, t + 0.2);
        f1.type = 'bandpass'; f1.frequency.value = 1300 + v[0]; f1.Q.value = 2.2;
        gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.11 * (loud || 1), t + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(f1); f1.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + 0.25);
      }
    }
    function wings(loud) { if (!F.soundOn) return; for (let q = 0; q < 3; q++) K.sound('card', { after: q * 0.09, loud: loud * 1.4, up: -6 }); }
    let ambNodes = null;
    function amb(on) {
      const want = on !== false && P.amb && F.soundOn && F.open && !F.min;
      if (!want) { if (ambNodes) { try { ambNodes.g.gain.setTargetAtTime(0.0001, ambNodes.a.currentTime, 0.3); const n = ambNodes; F.later(() => { try { n.src.stop(); } catch (e) {} }, 900); } catch (e) {} ambNodes = null; } return; }
      if (ambNodes) return;
      const a = K.audio(); if (!a) return;
      try {
        const buf = a.createBuffer(1, a.sampleRate * 3, a.sampleRate), d = buf.getChannelData(0); let last = 0; const nz = K.rng("crows-wind");
        for (let i = 0; i < d.length; i++) { last = last * 0.985 + (nz() * 2 - 1) * 0.06; d[i] = last; }
        const src = a.createBufferSource(), lp = a.createBiquadFilter(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
        src.buffer = buf; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 520; g.gain.value = 0.0001;
        lfo.frequency.value = 0.09; lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency);
        src.connect(lp); lp.connect(g); g.connect(a.destination); src.start(); lfo.start();
        g.gain.setTargetAtTime(0.16, a.currentTime, 1.2);
        ambNodes = { a, src, g, lfo };
        F.off(() => { try { src.stop(); lfo.stop(); } catch (e) {} });
      } catch (e) { ambNodes = null; }
    }

    // ================================================================ sheets
    function settings() {
      const box = K.el('div', { class: 'cr-set' });
      const field = (label, node) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]);
      box.append(
        K.toggle({ label: 'Sound: caws, wings', value: F.soundOn, onChange: v => { F.setSound(v); amb(); } }),
        K.toggle({ label: 'Wind over the roofs', value: !!P.amb, onChange: v => { P.set('amb', v ? 1 : 0); amb(); } }),
        field('The council flies', K.seg({ options: [[0, 'Relaxed'], [1, 'Normal'], [2, 'Hard']], value: P.str, onChange: v => { P.set('str', v); if (G && !G.film) askCouncil(); } })),
        field('Flight speed', K.seg({ options: [[0, 'Slow'], [1, 'Normal'], [2, 'Quick']], value: P.speed, onChange: v => P.set('speed', v) })),
        K.toggle({ label: 'Show where rivals can reach', value: !!P.reach, onChange: v => { P.set('reach', v ? 1 : 0); draw(); } }),
        K.toggle({ label: 'Show rivals\u2019 last flights', value: !!P.traces, onChange: v => { P.set('traces', v ? 1 : 0); draw(); } }),
        field('Free, hot seat and daily fields', K.seg({ options: [[0, 'Regular'], [1, 'Large']], value: P.large, onChange: v => P.set('large', v) })),
        K.el('button', { type: 'button', class: 'ck-b no full cr-over', onclick: () => { F.confirm({ title: 'Start over?', text: 'Sittings, stars, the lost things and the journal go. Settings stay.', ok: 'Start over', no: true }).then(yes => { if (!yes) return; D.state = Game.clean({}); D.save(); P.set('game', null); F.unsheet(); startCamp(0); }); } }, 'Start over')
      );
      F.sheet({ title: 'Settings', node: box });
    }
    function sittings() {
      story().then(St => {
        const html = St.SEASONS.map((se, s) => {
          const list = St.SITTINGS.map((x, i) => [x, i]).filter(([x]) => x.season === s);
          const stars = list.reduce((a, [x]) => a + (D.state.st[x.id] || 0), 0);
          return `<h3 class="cr-sec">${K.esc(se.name)} <span>${K.esc(se.title)} · ${stars}/${list.length * 3}</span></h3><div class="ck-cells cr-cells">` + list.map(([x, i]) => {
            const st = D.state.st[x.id] || 0, locked = i > D.state.at;
            return `<button class="ck-cell${st ? ' done' : ''}" data-i="${i}"${G && G.mode === 'camp' && G.idx === i ? ' aria-current="true"' : ''}${locked ? ' disabled' : ''} aria-label="${K.esc(x.name)}"><b>${i + 1}</b><small>${locked ? '' : K.esc(x.name)}</small>${st ? K.stars(st) : locked ? K.icon('lock') : ''}</button>`;
          }).join('') + '</div>';
        }).join('');
        const s = F.sheet({ title: 'Sittings', html, full: true });
        s.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) startCamp(+b.dataset.i); });
        const here = s.q('[aria-current]') || s.q('[data-i="' + D.state.at + '"]'); if (here) here.scrollIntoView({ block: 'center' });
      });
    }
    function journal(tab) {
      story().then(St => {
        const box = K.el('div', { class: 'cr-journal' }), body = K.el('div', { class: 'cr-jbody' });
        const pages = {
          story() {
            const out = St.SITTINGS.map((x, i) => {
              const lines = [].concat(D.state.read[x.id + ':b'] ? x.before || [] : [], D.state.st[x.id] ? x.after || [] : []);
              if (!lines.length) return '';
              return `<div class="cr-entry"><h4>${i + 1}. ${K.esc(x.name)}</h4>` + lines.map(l => `<p><b>${K.esc((St.CREW[l[0]] && St.CREW[l[0]].title) || '')}</b> ${K.esc(l[1])}</p>`).join('') + '</div>';
            }).join('');
            const ends = Object.keys(D.state.end).filter(k => St.ENDINGS[k]).map(k => `<div class="cr-entry"><h4>${K.esc(St.ENDINGS[k].title)}</h4>` + St.ENDINGS[k].lines.map(l => `<p><b>${K.esc((St.CREW[l[0]] && St.CREW[l[0]].title) || '')}</b> ${K.esc(l[1])}</p>`).join('') + `<p><i>${K.esc(St.ENDINGS[k].last)}</i></p></div>`).join('');
            return (out + ends) || '<p class="ck-empty">Nothing yet. The first sitting is waiting.</p>';
          },
          things() {
            const list = St.SITTINGS.filter(x => x.lost);
            const n = list.filter(x => D.state.found[x.id]).length;
            return `<p class="ck-p">${n} of ${list.length} found. Bring a sitting\u2019s lost thing home to find it.</p><div class="cr-things">` + list.map(x => D.state.found[x.id] ? `<div class="cr-found">${thingSvg(x.lost.kind)}<div><b>${K.esc(x.lost.name)}</b><p>${K.esc(x.lost.text)}</p></div></div>` : `<div class="cr-found off"><span class="cr-q">?</span><div><b>${K.esc(x.name)}</b><p>Still lost.</p></div></div>`).join('') + '</div>';
          },
          council() {
            return '<div class="cr-crew">' + Game.COUNCIL.concat(['glister']).map(w => { const c = St.CREW[w], met = D.state.met[w]; return `<div class="cr-member${met ? '' : ' off'}"><canvas data-face="${w}" width="56" height="56"></canvas><div><b>${met ? K.esc(c.title) : 'Not met yet'}</b>${met ? `<p>${K.esc(c.bio)}</p><p class="cr-habit">${K.esc(c.habit)}</p>` : ''}</div></div>`; }).join('') + '</div>';
          }
        };
        const show = t => { body.innerHTML = pages[t](); body.querySelectorAll('canvas[data-face]').forEach(c => { if (D.state.met[c.dataset.face]) paintFace(c, c.dataset.face); }); };
        box.append(K.seg({ cls: 'tabs', options: [['story', 'Story'], ['things', 'Lost things'], ['council', 'Council']], value: tab || 'story', onChange: show }), body);
        show(tab || 'story');
        F.sheet({ title: 'Journal', node: box, full: true });
      });
    }
    function twistChips(chosen, on) {
      const names = { trees: 'Trees', wind: 'Wind', shift: 'Shifting wind', wires: 'Wires', chimneys: 'Chimneys', cold: 'Cold', rain: 'Rain', cat: 'Cat', scare: 'Scarecrow', lamp: 'Lighthouse', train: 'Train', vents: 'Vents', candles: 'Candles' };
      const box = K.el('div', { class: 'ck-chips' });
      Game.TWISTS.forEach(t => { const b = K.el('button', { type: 'button', class: 'ck-chip', 'aria-pressed': chosen.indexOf(t) >= 0 ? 'true' : 'false', onclick: () => { const i = chosen.indexOf(t); if (i >= 0) chosen.splice(i, 1); else chosen.push(t); b.setAttribute('aria-pressed', i >= 0 ? 'false' : 'true'); on(chosen); } }, names[t]); box.append(b); });
      return box;
    }
    function freeSheet() {
      story().then(St => {
        const cfg = freeCfg(), box = K.el('div', { class: 'cr-set' }), field = (label, node) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]);
        const keep = () => P.set('free', cfg);
        const pool = Game.COUNCIL.filter(w => D.state.met[w]).length >= 2 ? Game.COUNCIL.filter(w => D.state.met[w]) : Game.COUNCIL;
        const rivals = K.el('div', { class: 'ck-chips' });
        const paintRivals = () => { rivals.innerHTML = ''; cfg.who = cfg.who.slice(0, cfg.sides - 1); while (cfg.who.length < cfg.sides - 1) cfg.who.push(pool[(cfg.who.length * 5 + 3) % pool.length]); cfg.who.forEach((w, k) => { const b = K.el('button', { type: 'button', class: 'ck-chip', onclick: () => { cfg.who[k] = pool[(pool.indexOf(w) + 1) % pool.length]; keep(); paintRivals(); } }, St.CREW[w].title); rivals.append(b); }); };
        box.append(field('Field', K.seg({ options: [[7, 'Small'], [9, 'Regular'], [11, 'Large']], value: cfg.size, onChange: v => { cfg.size = v; keep(); } })),
          field('Sides', K.seg({ options: [[2, 'Two'], [3, 'Three'], [4, 'Four']], value: cfg.sides, onChange: v => { cfg.sides = v; keep(); paintRivals(); } })),
          field('Rivals (tap to change)', rivals),
          field('Crows each', K.seg({ options: [[2, 'Two'], [3, 'Three']], value: cfg.crows, onChange: v => { cfg.crows = v; keep(); } })),
          field('Rounds', K.stepper({ value: cfg.rounds, min: 4, max: 14, onChange: v => { cfg.rounds = v; keep(); } })),
          field('On the roofs', twistChips(cfg.twists, t => { cfg.twists = t; keep(); })),
          K.toggle({ label: 'Mrs. Glister the magpie', value: !!cfg.magpie, onChange: v => { cfg.magpie = v ? 1 : 0; keep(); } }));
        paintRivals();
        F.sheet({ title: 'Free game', node: box, buttons: [{ label: 'Fly', icon: 'play', go: true, run: () => { keep(); startFree(cfg); } }] });
      });
    }
    function hotSheet() {
      const cfg = hotCfg(), box = K.el('div', { class: 'cr-set' }), field = (label, node) => K.el('div', { class: 'ck-field' }, [K.el('span', { class: 'ck-k' }, label), node]);
      const keep = () => P.set('hot', cfg);
      box.append(field('Players on this device', K.seg({ options: [[2, 'Two'], [3, 'Three'], [4, 'Four']], value: cfg.players, onChange: v => { cfg.players = v; keep(); } })),
        field('Field', K.seg({ options: [[7, 'Small'], [9, 'Regular'], [11, 'Large']], value: cfg.size, onChange: v => { cfg.size = v; keep(); } })),
        field('Crows each', K.seg({ options: [[2, 'Two'], [3, 'Three']], value: cfg.crows, onChange: v => { cfg.crows = v; keep(); } })),
        field('Rounds', K.stepper({ value: cfg.rounds, min: 4, max: 14, onChange: v => { cfg.rounds = v; keep(); } })),
        field('On the roofs', twistChips(cfg.twists, t => { cfg.twists = t; keep(); })));
      F.sheet({ title: 'Hot seat', node: box, buttons: [{ label: 'Start', icon: 'play', go: true, run: () => { keep(); startHot(cfg); } }] });
    }
    // hot seat: the screen is covered until the next player says it is them
    function passTo(s) {
      hud(); draw();
      F.sheet({ title: 'Pass to ' + PLAYER[s], stay: true, mid: true, cls: 'cr-pass', html: `<p class="cr-quote">${shapeSvg(SHAPES[s % 4], SIDE_COL[s % 4])} The others look away. Your flights stay hidden until everybody flies.</p>`, buttons: [{ label: 'I\u2019m ' + PLAYER[s], go: true, run: () => { hud(); draw(); } }] });
    }

    F.peek = () => ({ G, lay, ready: !!(G && G.ai), film: !!(G && G.film), cell: i => { const r = C.el.getBoundingClientRect(); return [r.left + cx(i), r.top + cy(i)]; }, startCamp, settings, sittings, journal, freeSheet, hotSheet, ending, choose, finish });

    // ---- go on where it was left
    story().then(() => {
      const was = Game.cleanGame(P.game);
      if (was && was.mode === 'camp' && was.idx >= 0 && was.idx <= D.state.at) startCamp(was.idx, was);
      else if (was && was.mode === 'free' && was.lv) startFree(null, was);
      else if (was && was.mode === 'hot' && was.lv) startHot(null, was);
      else if (was && was.mode === 'daily' && was.day === today) startDaily(was);
      else startCamp(D.state.at);
    }, () => { F.q('.cr-task').textContent = 'The story could not load. It needs one visit online.'; });
  }

  Cade.registerWidget({
    name: 'Council of Crows',
    description: 'Plot every crow\u2019s three legs at once, then all fly: birds that meet trade what they carry. 48 sittings in six seasons before the Council, twelve rivals with habits, hot seat and a daily field',
    icon: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M21 7.5L17.5 6c-2.5-1-4.5.5-5 3C9 9.5 6.5 12 5 15l-2.5 2.5 4.5-1c2 .5 5 .5 7-1s3-4.5 2.8-6.5z'/><path d='M10 17v3.5M13.2 16.6l1 3.9'/><circle cx='16' cy='7.6' r='.4'/></svg>",
    tags: 'game,board game,strategy,simultaneous,birds,ai,story,crows,campaign,hot seat,daily,trading,dusk',
    open
  });
})();
