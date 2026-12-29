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
  //  =  railway (the train bumps)   V  vent (out of its twin)   G  grave with a candle   H  window sill   N  nest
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
    const lost = S.items.find(it => it.lost);
    if (lost && /steal|keep|return/.test(S.task.kind)) {
      S.prize = lost.id;
      if (S.task.kind === 'keep') { const b = S.birds.find(x => x.side === 0); if (b) { lost.by = b.id; lost.at = -1; b.carry = lost.id; } }
      if (S.task.kind === 'steal' && S.task.held != null) { const b = S.birds.find(x => x.side === S.task.held); if (b) { lost.by = b.id; lost.at = -1; b.carry = lost.id; } }
    }
    S.birds.forEach(b => { S.last[b.id] = [b.at]; });
    return S;
  }

  const open = (S, x, y) => x >= 0 && y >= 0 && x < S.w && y < S.h && '#SL'.indexOf(S.t[y * S.w + x]) < 0;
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
      if (open(S, nx, ny)) {
        at = ny * w + nx;
        if (S.t[at] === 'C') { const x2 = nx + DIRS[d][0], y2 = ny + DIRS[d][1]; if (open(S, x2, y2)) { via.push(at); at = y2 * w + x2; tag = 'lift'; } }
        if (S.t[at] === 'V') { const o = twin(S, at); if (o !== at) { via.push(at); at = o; tag = 'vent'; } }
      } else tag = 'bonk';
    }
    const wd = windAt(S, at);
    if (wd) { const x = at % w + DIRS[wd][0], y = ((at / w) | 0) + DIRS[wd][1]; if (open(S, x, y)) { via.push(at); at = y * w + x; tag = tag || 'gust'; } }
    return { at, via, tag };
  }
  // What frightens, dazzles or bumps in step k of this round
  const catAt = (S, g) => (S.cat ? S.cat[((g % S.cat.length) + S.cat.length) % S.cat.length] : -1);
  function scareCells(S) {
    const out = [];
    S.scare.forEach(sc => { const f = rot(sc.f, 2 * S.round), x = sc.at % S.w, y = (sc.at / S.w) | 0; [f, rot(f, -1), rot(f, 1)].forEach(d => { const nx = x + DIRS[d][0], ny = y + DIRS[d][1]; if (open(S, nx, ny)) out.push(ny * S.w + nx); }); });
    return out;
  }
  function beamCells(S, k) {
    const out = [];
    S.lamp.forEach(l => { const d = rot(l.f, stepNo(S, k)); let x = l.at % S.w, y = (l.at / S.w) | 0; for (let n = 0; n < 4; n++) { x += DIRS[d][0]; y += DIRS[d][1]; if (!open(S, x, y)) break; out.push(y * S.w + x); } });
    return out;
  }
  const trainNow = (S, k) => !!(S.train && S.train.rounds.indexOf(S.round + 1) >= 0 && S.train.turn === k);
  const safe = (S, at) => S.t[at] === 'T' || S.t[at] === 'N';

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
        const x = at % S.w, y = (at / S.w) | 0, up = open(S, x, y - 1) && S.t[at - S.w] !== '=' ? at - S.w : open(S, x, y + 1) && S.t[at + S.w] !== '=' ? at + S.w : at;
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
        gr.forEach(i => { drop(B[i], dest[i]); if (S.stats) S.stats.m[B[i].side]++; });
        if (ev) ev.squabbles.push(gr.map(i => B[i].id));
      }
    }
    // a lone empty beak takes the best thing where it is (not under a lit candle)
    const want = {};
    for (let i = 0; i < n; i++) if (!busy[i] && !meet[i] && B[i].carry < 0) (want[dest[i]] = want[dest[i]] || []).push(i);
    for (const c in want) {
      if (want[c].length !== 1) continue;
      const at = +c; if (lit(S, at)) continue;
      let best = -1;
      for (const it of S.items) if (it.at === at && it.by < 0 && it.bank < 0 && !it.gone && (best < 0 || WORTH[it.kind] > WORTH[S.items[best].kind])) best = it.id;
      if (best >= 0) { const b = B[want[c][0]], it = S.items[best]; it.at = -1; it.by = b.id; b.carry = best; if (ev) ev.picks.push([b.id, best]); }
    }
    // home: a full beak on its own nest; a thing that was asked for, on a sill
    for (let i = 0; i < n; i++) {
      const b = B[i]; if (b.carry < 0) continue;
      const it = S.items[b.carry];
      if (dest[i] === S.sides[b.side].nest) { it.by = -1; it.bank = b.side; b.carry = -1; if (ev) ev.banks.push([b.id, it.id, WORTH[it.kind]]); }
      else if (S.t[dest[i]] === 'H' && S.task.kind === 'return' && it.id === S.prize && S.sides[b.side].team === S.sides[0].team) { it.by = -1; it.gone = 1; b.carry = -1; S.ret++; if (ev) ev.returns.push([b.id, it.id]); }
    }
    if (S.cold) for (let i = 0; i < n; i++) if (warmAt(S, B[i])) B[i].warm = 1;
    if (!quiet) for (let i = 0; i < n; i++) (S.trail = S.trail || {}, S.trail[B[i].id] = S.trail[B[i].id] || [pre[i]]).push(dest[i]);
    S.turn++;
    if (S.turn >= 3) endRound(S, plans, ev, quiet);
    return ev;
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
    else if (T.kind === 'keep') { const b = lost && lost.by >= 0 ? S.birds[lost.by] : null; win = d >= 0 && !!((b && S.sides[b.side].team === S.sides[0].team) || (lost && lost.bank >= 0 && S.sides[lost.bank].team === S.sides[0].team)); }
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
    for (let i = 0; i < q.length; i++) { const a = q[i], x = a % S.w, y = (a / S.w) | 0; for (let k = 1; k <= 8; k++) { const nx = x + DIRS[k][0], ny = y + DIRS[k][1]; if (!open(S, nx, ny)) continue; const b = ny * S.w + nx; if (d[b] > d[a] + 1) { d[b] = d[a] + 1; q.push(b); } } }
    if (DIST.size > 400) DIST.clear();
    DIST.set(key, d);
    return d;
  }
  const homeDist = (S, s, at) => distFrom(S, S.sides[s].nest)[at];

  function valueOf(S, s, id, P) {
    const it = S.items[id]; let v = WORTH[it.kind] * (P.greed || 1);
    const have = setCount(S, s, it.kind) % SET;
    if (have === SET - 1) v += SET_BONUS * (P.sets || 1); else if (P.sets && have) v += P.sets;
    if (id === S.prize) v *= (S.task.kind === 'keep' ? 4 : 3);
    if (S.task.kind === 'set' && S.task.of === it.kind && s === 0) v += 2;
    return v;
  }
  const lying = (S, it) => it.at >= 0 && it.by < 0 && it.bank < 0 && !it.gone;
  // How good a game is for side s: shine at home, and what is on the way home
  function worth(S, s, P) {
    const sd = S.sides[s], left = (S.rounds - S.round) * 3 - S.turn;
    let v = 12 * score(S, s);
    if (S.task.kind === 'return' && sd.team === S.sides[0].team) v += 60 * S.ret;
    for (const b of S.birds) {
      if (b.side !== s) continue;
      if (b.carry >= 0) {
        const it = S.items[b.carry];
        if (S.task.kind === 'return' && it.id === S.prize && sd.team === S.sides[0].team && S.sills.length) { const dn = Math.min.apply(null, S.sills.map(h => cheb(S, b.at, h))); v += dn <= left ? 40 - dn * 2 : 0; continue; }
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
        if (P.hunt || P.thief || (S.task.kind === 'keep' && s !== 0 && sd.team !== S.sides[0].team)) {
          for (const o of S.birds) {
            if (o.carry < 0 || S.sides[o.side].team === sd.team) continue;
            const keep = S.task.kind === 'keep' && o.carry === S.prize && s !== 0;
            const val = (valueOf(S, s, o.carry, P) * (P.hunt || 1) + (keep ? 30 : 0)) * 2.4 / (1 + cheb(S, b.at, o.at));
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
      if (c >= 0 && p.at === nest) { v += valueOf(S, s, c, P) * 12; c = -1; }
      if (p.dazzled) v -= 2;
    });
    const end = path[path.length - 1].at;
    if (c >= 0) v += valueOf(S, s, c, P) * (6 - 0.7 * homeDist(S, s, end));
    else {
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
  function answer(S, s, plans, n) {
    const own = S.birds.filter(b => b.side === s), P = PERSONA.quill, plan = Object.assign({}, plans);
    own.forEach(b => { const t = tops(S, b, P, 1, null); plan[b.id] = t[0] ? t[0].dirs : [0, 0, 0]; });
    for (let pass = 0; pass < 2; pass++) own.forEach(b => {
      let best = null, bv = -1e9;
      tops(S, b, P, n || 30, null).concat([{ dirs: [0, 0, 0] }]).forEach(c => { const pl = Object.assign({}, plan); pl[b.id] = c.dirs; const S2 = simulate(S, pl), d = decided(S2); const v = judge(S2, s, P, 0.6) + (d > 0 ? 500 : d < 0 ? -500 : 0); if (v > bv) { bv = v; best = c.dirs; } });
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
      const ch = mid < 0.35 ? r.pick(['r', 'e', 'k', 'o']) : mid < 0.7 ? r.pick(['k', 'o', 's', 't', 'b']) : r.pick(['b', 'p', 's', 't', 'b', 'p']);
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
    think, answer, councilPlans, tops, solo, simulate, copy, gen, quality, dailyField, clean, merge, cleanGame, scareCells, beamCells, catAt, trainNow, windAt, lit, homeDist, cheb, stepNo };
  if (NODE) { module.exports = Game; return; }
  // As the council's worker: { id, S, str: [strength by side] } → { id, plans }
  if (WORKER) {
    self.onmessage = e => { const m = e.data || {}; let out; try { out = { id: m.id, plans: councilPlans(m.S, m.str) }; } catch (err) { out = { id: m.id, error: String((err && err.message) || err) }; } self.postMessage(out); };
    return;
  }
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  const K = window.CadeKit;
  const WORKER_URL = Cade.asset('crows.js');
})();
