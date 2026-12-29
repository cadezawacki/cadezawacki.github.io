/* 20 Questions Genie: you think of something and a genie of smoke finds it with yes-or-no questions; or it has
 * something in mind and you ask, drawer by drawer, through the 84 drawers of its Cabinet of Lost Things.
 * The mind (questions, chances, guessing, learning) is genie-mind.js; what it knows is in eleven parts
 * (genie-animals.js …), the story in genie-story.js, the drawings of things in genie-art.js.
 * Rules without a page: node txt/widgets/genie/genie.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  let M = NODE ? require('./genie-mind.js') : window.__genieMind || null;
  const PARTS = ['animals', 'nature', 'food', 'home', 'gear', 'places', 'people', 'stars', 'figures', 'legends', 'culture'];
  const POPW = [0, 1, 2, 4, 8, 16];
  const NAME = 'azimuth';                              // the genie's own; never shown before the player says it

  // =========================================================================
  // The genie asks: topics, who it is about, what it knows in words
  // =========================================================================
  const TOPICS = [['all', 'Anything'], ['person', 'People'], ['character', 'Characters'], ['animal', 'Animals'], ['thing', 'Things'], ['food', 'Food'], ['place', 'Places'], ['work', 'Arts and brands']];
  const TOPIC_KINDS = { person: ['person'], character: ['character'], animal: ['animal'], thing: ['thing', 'body'], food: ['food', 'plant'], place: ['place'], work: ['work', 'idea'] };
  // game() filters by kind alone; "Arts and brands" also takes brands of any kind. includes() is asked once per entry, in order.
  function kindsOf(KB, topic) {
    const ks = TOPIC_KINDS[topic]; if (!ks) return null;
    if (topic !== 'work') return ks;
    const brand = KB.at('brand'); let i = 0;
    return { includes: k => { const e = i++; return ks.includes(k) || (brand != null && KB.val(e, brand) === M.YES); } };
  }
  function startGame(KB, o, rnd) {
    return M.game(KB, { kinds: kindsOf(KB, o.topic), limit: o.limit || 20, known: o.known || null, common: !!o.common }, rnd);
  }
  // "it", "they", or "they" in the past: by the chances of somebody, and of somebody alive
  function whoOf(KB, G) {
    const top = G.top(80), live = KB.at('living'); let some = 0, gone = 0, real = 0;
    top.forEach(x => { const e = KB.ents[x.e]; if (e.kind === 'person' || e.kind === 'character') some += x.p; if (e.kind === 'person') { real += x.p; if (live != null && KB.val(x.e, live) <= M.SOFT) gone += x.p; } });
    return some < 0.5 ? 0 : real > 0.45 && gone > real * 0.7 ? 2 : 1;
  }
  // "{Does} have a tail?" → "It has a tail."
  const VERB3 = { have: 'has', do: 'does', go: 'goes', fly: 'flies', carry: 'carries', cry: 'cries', try: 'tries', wash: 'washes', catch: 'catches', touch: 'touches', match: 'matches', fix: 'fixes', mix: 'mixes', buzz: 'buzzes', reach: 'reaches', teach: 'teaches', watch: 'watches' };
  const verb3 = w => VERB3[w] || (/(s|sh|ch|x|z|o)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's');
  function statement(q, no) {
    let t = q.text.replace(/\?$/, '').trim(), m;
    const neg = no ? ' not' : '';
    if ((m = /^\{(Is|Was|Can|Has)\}\s+(.*)$/.exec(t))) return cap('it ' + { Is: 'is', Was: 'was', Can: 'can', Has: 'has' }[m[1]] + neg + ' ' + m[2]).replace(/\{(\w+)\}/g, (x, k) => ({ it: 'it', its: 'its', they: 'it', itself: 'itself' }[k] || k)) + '.';
    if ((m = /^\{Does\}\s+(\w+)\s*(.*)$/.exec(t))) return ('It ' + (no ? 'does not ' + m[1] : verb3(m[1])) + (m[2] ? ' ' + m[2] : '')).replace(/\{(\w+)\}/g, (x, k) => ({ it: 'it', its: 'its', they: 'it', itself: 'itself' }[k] || k)) + '.';
    t = t.replace(/\{(\w+)\}/g, (x, k) => ({ it: 'it', its: 'its', they: 'it', itself: 'itself', Is: 'Is it', Does: 'Does it', Can: 'Can it', Has: 'Has it', Was: 'Was it' }[k] || k));
    if ((m = /^(Do|Would|Could|Can) (people|you|most people) (.*)$/.exec(t))) return cap(m[2] + ' ' + (m[1] === 'Do' ? (no ? 'do not ' : '') : m[1].toLowerCase() + neg + ' ') + m[3]) + '.';
    if ((m = /^Does (its name|it) (\w+)(.*)$/.exec(t))) return cap(m[1] + ' ' + (no ? 'does not ' + m[2] : verb3(m[2])) + m[3]) + '.';
    if ((m = /^Is (.+?) (one of .*)$/.exec(t))) return cap(m[1] + ' is' + neg + ' ' + m[2]) + '.';
    if ((m = /^(Is|Was|Has|Can) (there|its name|it) (.*)$/.exec(t))) return cap(m[2] + ' ' + m[1].toLowerCase() + neg + ' ' + m[3]) + '.';
    return t + (no ? ' No.' : ' Yes.');
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // =========================================================================
  // You ask: a drawer (or the daily, or free play) under one of seven rules
  // =========================================================================
  // rule: plain · lie (one answer in it is false) · pairs (two things) · static (some answers are swallowed) ·
  //       rations (questions per group, or "no"s) · moving (the thing is whatever still fits, until late) · mail (three to a letter)
  const DIFF = { relaxed: { limit: 25, tunes: 5, per: 3, noes: 15, mail: 30 }, normal: { limit: 20, tunes: 4, per: 2, noes: 12, mail: 26 }, hard: { limit: 15, tunes: 2, per: 2, noes: 9, mail: 18 } };
  const EXTRA = { plain: 0, lie: 6, pairs: 14, static: 6, rations: 3, moving: 3, mail: 0 };
  function limits(rule, diff, sub) {
    const d = DIFF[diff] || DIFF.normal;
    return { limit: rule === 'mail' ? d.mail : d.limit + (EXTRA[rule] || 0), tunes: d.tunes, per: d.per, noes: sub === 'no' ? d.noes : 0 };
  }
  const yn = r => (r === 'yes' ? 1 : r === 'no' ? 0 : -1);
  function both(a, b) {
    const x = yn(a), y = yn(b);
    if (x === 1 && y === 1) return 'both'; if (x === 0 && y === 0) return 'neither'; if (x >= 0 && y >= 0) return 'one';
    return a === 'partly' || b === 'partly' ? 'partly' : 'open';
  }
  // spec: { rule, ids: [entry], seed, pool, keep, sub: 'group' | 'no' }, lim from limits()
  function round(KB, spec, lim) {
    const rnd = K.rng(String(spec.seed) + ':round'), rule = spec.rule || 'plain';
    const R = {
      rule, sub: spec.sub || '', ids: (spec.ids || []).slice(), keep: spec.keep, limit: lim.limit, used: 0, asked: [], found: [], wrong: [], over: false, won: false,
      tunes: rule === 'static' ? lim.tunes : 0, per: lim.per, noes: 0, maxNo: lim.noes, letter: [], lied: false, lieAt: 1 + rnd.int(4),
      surv: rule === 'moving' ? new Set(spec.pool) : null, fixed: rule !== 'moving', staticAt: [], log: [],
      get left() { return R.limit - R.used; }
    };
    for (let i = 0; i < 80; i++) R.staticAt.push(rnd() < 0.32);
    R.truth = q => {
      if (R.rule === 'pairs') { const rest = R.ids.filter(e => !R.found.includes(e)); return rest.length === 1 ? M.reply(KB, rest[0], q) : both(M.reply(KB, R.ids[0], q), M.reply(KB, R.ids[1], q)); }
      return M.reply(KB, R.ids[0], q);
    };
    function group(q) { return KB.qs[q].group; }
    R.groupLeft = q => (R.rule === 'rations' && R.sub === 'group' ? R.per - R.asked.filter(a => group(a.q) === group(q)).length : 99);
    R.can = q => !R.over && R.left > 0 && !R.asked.some(a => a.q === q) && !R.letter.includes(q) && R.groupLeft(q) > 0;
    // the moving thing: the answer that keeps the most still possible; her thing stays if it costs little
    function dodge(q) {
      const Y = [], N = [], Mid = [], off = q * KB.N;
      R.surv.forEach(i => { const v = KB.V[off + i]; (v === M.YES ? Y : v <= M.SOFT ? N : Mid).push(i); });
      if (!Y.length && !N.length) return Mid.some(i => KB.V[off + i] === M.PART) ? 'partly' : 'open';
      let a = Y.concat(Mid), b = N.concat(Mid), say = 'yes';
      const big = a.length >= b.length ? a : b, small = big === a ? b : a, keepSmall = small.includes(R.keep) && (spec.strict || small.length >= big.length * 0.25);   // her last thing never slips away: it holds a letter
      const pick = keepSmall ? small : big; if (pick === b) say = 'no';
      R.surv = new Set(pick);
      return say;
    }
    function settle() {
      if (R.fixed || !(R.surv.size <= 3 || R.left <= Math.ceil(R.limit * 0.4))) return;   // late in the drawer it must stand still
      const list = [...R.surv]; R.ids = [list.includes(R.keep) ? R.keep : list[Math.floor(rnd() * list.length)]]; R.fixed = true;
    }
    function answer(q) {
      const a = { q, say: '', pair: R.rule === 'pairs' && R.found.length === 0 };
      a.say = R.rule === 'moving' && !R.fixed ? dodge(q) : R.truth(q);
      if (R.rule === 'lie' && !R.lied && R.asked.length >= R.lieAt && (a.say === 'yes' || a.say === 'no')) { a.lie = true; a.true = a.say; a.say = a.say === 'yes' ? 'no' : 'yes'; R.lied = true; }
      if (R.rule === 'static' && R.staticAt[R.asked.length % 80]) a.stat = true;
      R.used++; R.asked.push(a);
      if (R.rule === 'rations' && R.sub === 'no' && a.say === 'no') { R.noes++; if (R.noes >= R.maxNo) { R.over = true; a.last = true; } }
      if (R.rule === 'moving') settle();
      return a;
    }
    R.ask = q => {
      if (!R.can(q)) return null;
      R.log.push(['a', KB.qs[q].tag]);
      if (R.rule === 'mail') { R.letter.push(q); return { queued: R.letter.length }; }
      return answer(q);
    };
    R.unqueue = q => { const i = R.letter.indexOf(q); if (i >= 0) { R.letter.splice(i, 1); const k = R.log.map(x => x[1]).lastIndexOf(KB.qs[q].tag); if (k >= 0) R.log.splice(k, 1); } };
    R.send = () => { if (!R.letter.length) return []; R.log.push(['s']); const out = R.letter.splice(0).map(q => answer(q)); return out; };
    R.tune = i => { const a = R.asked[i]; if (!a || !a.stat || R.tunes <= 0) return null; R.log.push(['t', i]); a.stat = false; a.tuned = true; R.tunes--; return a; };
    // one answer in a drawer of the magician's is false: name it
    R.accuse = i => {
      const a = R.asked[i]; if (!a || a.caught || a.cleared || R.rule !== 'lie' || R.over) return null;
      R.log.push(['x', i]);
      if (a.lie) { a.caught = true; a.say = a.true; R.used = Math.max(0, R.used - 1); return true; }
      a.cleared = true; R.used++; if (R.used > R.limit) R.over = true; return false;
    };
    // → 'found' | 'won' | 'wrong' | 'slipped' (she moved away) | null
    R.guess = e => {
      if (R.over || R.left < 0) return null;
      R.log.push(['g', KB.ents[e].id]);
      if (R.rule === 'moving' && !R.fixed && R.surv.has(e)) {
        if (R.surv.size > 1) { R.surv.delete(e); R.wrong.push(e); R.used++; settle(); if (R.used > R.limit) R.over = true; return 'slipped'; }
        R.ids = [e]; R.fixed = true;
      }
      if (R.ids.includes(e) && !R.found.includes(e)) { R.found.push(e); if (R.found.length >= R.ids.length) { R.won = true; R.over = true; return 'won'; } return 'found'; }
      R.wrong.push(e); R.used++; if (R.used > R.limit) R.over = true; return 'wrong';
    };
    R.shown = a => (a.stat ? 'static' : a.say);
    // What the player can know to be still possible
    R.possible = () => {
      const all = [], gone = new Set(R.wrong.concat(R.found));
      if (R.rule === 'moving' && !R.fixed) { R.surv.forEach(i => all.push(i)); return all; }
      let seen = R.asked.filter(a => !a.stat);
      if (R.rule === 'pairs' && R.found.length === 1) { const f = R.found[0]; seen = seen.map(a => { if (!a.pair) return a; const mine = M.reply(KB, f, a.q), y = yn(mine); const say = a.say === 'both' ? 'yes' : a.say === 'neither' ? 'no' : a.say === 'one' && y >= 0 ? (y ? 'no' : 'yes') : 'open'; return { q: a.q, say }; }); }
      const fits = (i, list) => list.every(a => {
        const v = KB.val(i, a.q), s = a.say;
        if (v === M.OPEN || v === M.PART || s === 'open' || s === 'partly' || s === 'one') return true;
        if (a.pair) return s === 'both' ? v === M.YES : v <= M.SOFT;
        return (v === M.YES) === (s === 'yes');
      });
      if (R.rule === 'lie' && !seen.some(a => a.caught)) {
        const flips = [null].concat(seen.map((a, k) => (a.say === 'yes' || a.say === 'no') && !a.cleared ? k : -1).filter(k => k >= 0));
        const keep = new Uint8Array(KB.N);
        flips.forEach(k => { const list = k == null ? seen : seen.map((a, j) => (j === k ? Object.assign({}, a, { say: a.say === 'yes' ? 'no' : 'yes' }) : a)); for (let i = 0; i < KB.N; i++) if (!keep[i] && fits(i, list)) keep[i] = 1; });
        for (let i = 0; i < KB.N; i++) if (keep[i] && !gone.has(i)) all.push(i);
        return all;
      }
      if (spec.pool) { spec.pool.forEach(i => { if (!gone.has(i) && fits(i, seen)) all.push(i); }); return all; }   // the chess girl's thing moves among things like hers
      for (let i = 0; i < KB.N; i++) if (!gone.has(i) && fits(i, seen)) all.push(i);
      return all;
    };
    // replays a log of what was done (to come back where one was)
    R.replay = log => { (log || []).forEach(x => { if (x[0] === 'a') { const q = KB.at(x[1]); if (q != null) R.ask(q); } else if (x[0] === 's') R.send(); else if (x[0] === 't') R.tune(x[1]); else if (x[0] === 'x') R.accuse(x[1]); else if (x[0] === 'g') { const e = KB.of(x[1]); if (e != null) R.guess(e); } }); return R; };
    return R;
  }

  // How much a question tells about a weighted set: bits, by what would still be possible after each answer
  function gain(KB, q, cand, w, T) {
    const off = q * KB.N, V = KB.V; let y = 0, n = 0, m = 0;
    for (let k = 0; k < cand.length; k++) { const i = cand[k], v = V[off + i], x = w ? w[k] : 1; if (v === M.YES) y += x; else if (v <= M.SOFT) n += x; else m += x; }
    if (T == null) T = y + n + m; if (!(T > 0)) return 0;
    const L = x => (x > 0 ? Math.log2(x) : 0);
    return L(T) - ((y / T) * L(y + m) + (n / T) * L(n + m) + (m / T) * L(T));
  }
  // with two things in the drawer: "both" and "neither" narrow it, "one of them" hardly
  function gainPair(KB, q, cand, w, T) {
    const off = q * KB.N, V = KB.V; let y = 0, n = 0, m = 0;
    for (let k = 0; k < cand.length; k++) { const v = V[off + cand[k]], x = w[k]; if (v === M.YES) y += x; else if (v <= M.SOFT) n += x; else m += x; }
    if (!(T > 0)) return 0; const L = x => (x > 0 ? Math.log2(x) : 0), py = y / T, pn = n / T;
    return L(T) - (py * py * L(y + m) + pn * pn * L(n + m) + (1 - py * py - pn * pn) * L(T));
  }
  const weights = (KB, cand) => { const w = new Float64Array(cand.length); let T = 0; cand.forEach((i, k) => { w[k] = POPW[KB.ents[i].pop] || 1; T += w[k]; }); w.T = T; return w; };
  // the questions worth asking now, best first: [{ q, g }]
  function* ranking(KB, R, cand, o) {
    o = o || {}; const w = weights(KB, cand), out = [];
    for (let q = 0; q < KB.qs.length; q++) {
      if (q % 40 === 39) yield;
      if (!R.can(q) || (KB.qs[q].late && R.asked.length < 10)) continue;
      const g = o.pairs ? gainPair(KB, q, cand, w, w.T) : gain(KB, q, cand, w, w.T); if (g > (o.min || 0.004)) out.push({ q, g });
    }
    out.sort((a, b) => b.g - a.g || a.q - b.q);
    return out;
  }
  const rank = (KB, R, cand, o) => M.run(ranking(KB, R, cand, o));

  // A simple asker: the engine playing a round by itself (for the test and to measure the par of a drawer)
  function* asking(KB, R, rnd) {
    rnd = rnd || K.rng('asker');
    let guard = 0;
    while (!R.over && guard++ < 200) {
      if (R.rule === 'static') { const i = R.asked.findIndex(a => a.stat); if (i >= 0 && R.tunes > 0) { R.tune(i); continue; } }
      let cand = R.possible(); yield;
      if (R.rule === 'pairs' && R.found.length === 0) {     // two things: by how likely each is to be one of them
        const pw = pairWeights(KB, R, cand), top = cand.map((e, k) => [pw[k], e]).sort((x, y) => y[0] - x[0]);
        if (top.length && (top[0][0] >= (R.left > R.limit * 0.5 ? 0.3 : 0.12) || R.left <= 0 || cand.length <= 2)) { R.guess(top[0][1]); continue; }
        let pickQ = -1, best = 0;
        for (let q = 0; q < KB.qs.length; q++) {
          if (q % 60 === 59) yield;
          if (!R.can(q) || KB.qs[q].late) continue;
          let p = 0; const off = q * KB.N; for (let k = 0; k < cand.length; k++) { const v = KB.V[off + cand[k]]; p += pw[k] * (v === M.YES ? 1 : v <= M.SOFT ? 0 : 0.5); }
          const h = -[p * p, 2 * p * (1 - p), (1 - p) * (1 - p)].reduce((x, y) => x + (y > 0 ? y * Math.log2(y) : 0), 0);
          if (h > best) { best = h; pickQ = q; }
        }
        if (pickQ < 0) { R.guess(top[0][1]); continue; }
        R.ask(pickQ); continue;
      }
      const byPop = () => cand.slice().sort((a, b) => KB.ents[b].pop - KB.ents[a].pop || a - b)[0];
      if (!cand.length) break;                         // nothing fits what was heard: it gives up, and that counts as lost
      if (R.rule !== 'pairs' || R.found.length) { if (cand.length === 1 || R.left <= 0 || (cand.length <= 2 && R.left <= 2)) { R.guess(byPop()); continue; } }
      else if (R.left <= 0) { R.guess(byPop()); continue; }
      const pairMode = R.rule === 'pairs' && R.found.length === 0;
      const list = yield* ranking(KB, R, cand, { pairs: pairMode });
      if (!list.length) { R.guess(byPop()); continue; }
      let pickQ = list[0].q;
      if (pairMode && cand.length <= 60) {                 // few enough: by the pairs that are left, exactly
        const pairs = pairsLeft(KB, R, cand); let best = -1;
        for (const x of list.slice(0, 120)) { const c = {}; pairs.forEach(([a, b]) => { const k = both(M.reply(KB, a, x.q), M.reply(KB, b, x.q)); c[k] = (c[k] || 0) + 1; }); let h = 0; Object.values(c).forEach(n => { const p = n / pairs.length; h -= p * Math.log2(p); }); if (h > best) { best = h; pickQ = x.q; } }
      }
      if (R.rule === 'rations' && R.sub === 'no') {         // "no"s are scarce: lean to questions that will likely be "yes"
        const left = R.maxNo - R.noes, noOf = q => cand.filter(i => KB.val(i, q) <= M.SOFT).length / cand.length;
        if (left <= 1) { R.guess(byPop()); continue; }
        const lam = 2.2 / left; let best = -1e9;
        list.slice(0, 60).forEach(x => { const v = x.g - lam * noOf(x.q); if (v > best) { best = v; pickQ = x.q; } });
      }
      if (R.rule === 'mail') {
        const picks = [pickQ]; for (const x of list.slice(1, 60)) { if (picks.length >= Math.min(3, R.left)) break; if (picks.every(p => overlap(KB, p, x.q, cand) < 0.8)) picks.push(x.q); }
        picks.forEach(q => R.ask(q)); R.send(); continue;
      }
      R.ask(pickQ);
    }
    return R;
  }
  // how alike two questions answer over a set (0 unalike, 1 the same)
  function overlap(KB, a, b, cand) { let s = 0; cand.forEach(i => { if ((KB.val(i, a) === M.YES) === (KB.val(i, b) === M.YES)) s++; }); return cand.length ? Math.abs(s / cand.length - 0.5) * 2 : 1; }
  // With two things in a drawer: how likely each entry is one of them, after "both", "one of them", "neither"
  function pairWeights(KB, R, cand) {
    const w = new Float64Array(cand.length); let T = 0;
    cand.forEach((e, k) => { w[k] = POPW[KB.ents[e].pop] || 1; T += w[k]; });
    R.asked.forEach(a => {
      if (a.stat || !a.pair) return;
      const off = a.q * KB.N; let p = 0; for (let k = 0; k < cand.length; k++) { const v = KB.V[off + cand[k]]; p += w[k] / T * (v === M.YES ? 1 : v <= M.SOFT ? 0 : 0.5); }
      T = 0;
      for (let k = 0; k < cand.length; k++) {
        const v = KB.V[off + cand[k]], y = v === M.YES ? 1 : v <= M.SOFT ? 0 : 0.5;
        const L = a.say === 'both' ? y * p : a.say === 'neither' ? (1 - y) * (1 - p) : a.say === 'one' ? y * (1 - p) + (1 - y) * p : 0.5;
        w[k] *= L + 0.002; T += w[k];
      }
    });
    if (T > 0) for (let k = 0; k < w.length; k++) w[k] /= T;
    return w;
  }
  function pairsLeft(KB, R, cand) {
    const list = R.asked.filter(a => !a.stat && a.pair), out = [];
    for (let x = 0; x < cand.length; x++) for (let y = x + 1; y < cand.length; y++) { const a = cand[x], b = cand[y]; if (list.every(q => both(M.reply(KB, a, q.q), M.reply(KB, b, q.q)) === q.say)) out.push([a, b]); }
    return out;
  }
  // Stars: by how many questions it took against the par of the drawer
  const stars = (used, par) => (used <= par + 3 ? 3 : used <= par + 7 ? 2 : 1);

  // =========================================================================
  // The cabinet: 84 drawers in seven chapters and the last one
  // =========================================================================
  const RULES = ['plain', 'lie', 'pairs', 'static', 'rations', 'moving', 'mail'];
  // the things of a drawer, as entries of what it knows (null: not known)
  const thingOf = (KB, name) => { if (!name) return null; const id = M.slug(name); let e = KB.of(id); if (e == null) { const f = M.findName(KB, name, 1)[0]; if (f != null && [KB.ents[f].name].concat(KB.ents[f].also || []).some(n => M.slug(n) === id)) e = f; } return e == null ? null : e; };
  function drawers(S) { const out = []; S.owners.forEach((o, c) => o.drawers.forEach((d, k) => out.push(Object.assign({ no: c * 12 + k + 1, ch: c, k, rule: RULES[c], owner: o }, d)))); return out; }
  // what lies in drawer no, and how it is asked
  function drawerSpec(KB, S, no, diff) {
    const D = drawers(S)[no - 1]; if (!D) return null;
    const a = thingOf(KB, D.thing), b = D.with ? thingOf(KB, D.with) : null, sub = D.ch === 4 ? (D.k % 2 ? 'no' : 'group') : '';
    if (a == null || (D.with && b == null)) return { D, missing: true };
    const spec = { rule: D.rule, ids: D.with ? [a, b] : [a], seed: 'drawer:' + no, sub, keep: a };
    if (D.rule === 'moving') { spec.pool = nearest(KB, a, 40); spec.ids = []; spec.strict = !!D.last; }
    return { D, spec, lim: limits(D.rule, diff, sub) };
  }
  // the entries most like one: the room in which the chess girl's thing may move
  function nearest(KB, e, n) {
    const d = [], Q = KB.qs.length;
    for (let i = 0; i < KB.N; i++) { if (i === e || KB.ents[i].pop < 3) continue; let s = 0; for (let q = 0; q < Q; q++) { const a = KB.V[q * KB.N + e], b = KB.V[q * KB.N + i]; if ((a === M.YES && b <= M.SOFT) || (b === M.YES && a <= M.SOFT)) s++; } d.push([s, i]); }
    d.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    return [e].concat(d.slice(0, n - 1).map(x => x[1]));
  }
  // the daily riddle: the same well-known thing for everybody on a day
  function dailyThing(KB, day) {
    const list = KB.ents.map((e, i) => i).filter(i => KB.ents[i].pop >= 4 && !KB.ents[i].own).sort((a, b) => (KB.ents[a].id < KB.ents[b].id ? -1 : 1));
    return list.length ? list[K.rng('genie-day:' + day).int(list.length)] : null;
  }
  function freeThing(KB, topic, common, seed) {
    const ks = TOPIC_KINDS[topic], list = KB.ents.map((e, i) => i).filter(i => { const e = KB.ents[i]; return !e.own && e.pop >= (common ? 4 : 3) && (!ks || ks.includes(e.kind)); });
    return list.length ? list[K.rng(seed).int(list.length)] : null;
  }

  // =========================================================================
  // Learning: what you taught it, corrections, kept data
  // =========================================================================
  const ANS = [M ? M.YES : 4, M ? M.YES : 4, -1, M ? M.NO : 0, M ? M.NO : 0];   // yes, probably, don't know, probably not, no → what is kept
  // a new thing from a lost game: the answers given, the telling question, the quick ones
  function teach(own, KB, o) {
    const says = {}; (o.answers || []).forEach(([tag, a]) => { if (ANS[a] >= 0) says[tag] = ANS[a]; });
    Object.assign(says, o.more || {});
    const id = M.slug(o.name), now = Date.now();
    own.things = own.things.filter(t => t.id !== id); delete own.gone[id];
    own.things.push({ id, name: o.name.trim().slice(0, 60), kind: o.kind || 'thing', says, u: now });
    if (o.ask && o.ask.text) {
      const qid = 'u' + K.hash(o.ask.text.toLowerCase() + id).toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8), s = {};
      s[id] = o.ask.mine ? 4 : 0; if (o.ask.other) s[o.ask.other] = o.ask.theirs ? 4 : 0;
      const was = own.asks.find(a => a.id === qid);
      if (was) Object.assign(was.says, s); else own.asks.push({ id: qid, text: o.ask.text.trim().slice(0, 139).replace(/\s*\??$/, '?'), says: s, u: now });
    }
    while (own.things.length > 400) own.things.shift();
    return own;
  }
  // "you were wrong": two corrections make a maybe, four turn it round (the engine's rule)
  function fix(own, id, tag, yes) { const f = own.fixes[id] = own.fixes[id] || {}; f[tag] = K.clamp((f[tag] || 0) + (yes ? 2 : -2), -6, 6); return own; }

  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d || 0);
  const str = (x, n) => (typeof x === 'string' ? x.slice(0, n || 80) : '');
  const tagOk = t => typeof t === 'string' && /^[a-z0-9.]{1,40}$/i.test(t);
  function cleanOwn(o) {
    o = isObj(o) ? o : {};
    const things = (Array.isArray(o.things) ? o.things : []).filter(t => isObj(t) && str(t.name).trim()).slice(-400).map(t => {
      const says = {}; if (isObj(t.says)) Object.keys(t.says).forEach(k => { const v = t.says[k]; if (tagOk(k) && [0, 1, 2, 3, 4].includes(v)) says[k] = v; });
      return { id: str(t.id) || slugOf(t.name), name: str(t.name, 60).trim(), kind: ['animal', 'plant', 'food', 'thing', 'place', 'person', 'character', 'idea', 'work', 'body'].includes(t.kind) ? t.kind : 'thing', says, u: num(t.u) };
    });
    const asks = (Array.isArray(o.asks) ? o.asks : []).filter(a => isObj(a) && tagOk(a.id) && str(a.text, 140).trim()).slice(-200).map(a => {
      const says = {}; if (isObj(a.says)) Object.keys(a.says).forEach(k => { if ([0, 4].includes(a.says[k]) && typeof k === 'string' && k.length < 80) says[k] = a.says[k]; });
      return { id: a.id, text: str(a.text, 140).trim().replace(/\s*\??$/, '?'), says, u: num(a.u) };
    });
    const fixes = {}; if (isObj(o.fixes)) Object.keys(o.fixes).slice(0, 600).forEach(id => { const f = o.fixes[id]; if (!isObj(f)) return; const g = {}; Object.keys(f).forEach(t => { if (tagOk(t) && typeof f[t] === 'number') g[t] = K.clamp(Math.round(f[t]), -6, 6); }); if (Object.keys(g).length) fixes[id] = g; });
    const gone = {}; if (isObj(o.gone)) Object.keys(o.gone).forEach(k => { if (typeof o.gone[k] === 'number') gone[k] = o.gone[k]; });
    return { things, asks, fixes, gone };
  }
  const slugOf = n => (M ? M.slug(String(n)) : String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const o = { shelf: {}, hard: {}, known: {}, stats: { won: 0, lost: 0, qs: 0 }, own: cleanOwn(raw.own), cab: { st: {}, at: 1, end: '', endT: 0, newName: '', read: {} }, days: {}, free: { won: 0, lost: 0 }, duel: { won: 0, lost: 0 } };
    if (isObj(raw.shelf)) Object.keys(raw.shelf).slice(0, 1500).forEach(id => { const s = raw.shelf[id]; if (isObj(s) && str(s.name)) o.shelf[id] = { name: str(s.name, 60), kind: str(s.kind, 12) || 'thing', n: Math.max(1, num(s.n, 1) | 0), q: K.clamp(num(s.q, 20) | 0, 1, 40), t: num(s.t) }; });
    if (isObj(raw.hard)) Object.keys(raw.hard).slice(0, 400).forEach(id => { const s = raw.hard[id]; if (isObj(s) && str(s.name)) o.hard[id] = { name: str(s.name, 60), n: Math.max(1, num(s.n, 1) | 0), q: num(s.q) | 0 }; });
    if (isObj(raw.known)) Object.keys(raw.known).slice(0, 2000).forEach(id => { const n = num(raw.known[id]) | 0; if (n > 0) o.known[id] = Math.min(n, 99); });
    if (isObj(raw.stats)) ['won', 'lost', 'qs'].forEach(k => { o.stats[k] = Math.max(0, num(raw.stats[k]) | 0); });
    if (isObj(raw.cab)) {
      const c = raw.cab;
      if (isObj(c.st)) Object.keys(c.st).forEach(n => { if (/^\d+$/.test(n) && +n >= 1 && +n <= 84) o.cab.st[n] = K.clamp(num(c.st[n]) | 0, 1, 3); });
      o.cab.at = K.clamp(num(c.at, 1) | 0, 1, 85);
      o.cab.end = ['free', 'keep', 'rename'].includes(c.end) ? c.end : ''; o.cab.endT = num(c.endT); o.cab.newName = str(c.newName, 24).trim();
      if (isObj(c.read)) Object.keys(c.read).forEach(k => { if (/^[a-z0-9:-]{1,24}$/.test(k) && c.read[k]) o.cab.read[k] = 1; });
    }
    if (isObj(raw.days)) Object.keys(raw.days).forEach(d => { const v = raw.days[d]; if (/^\d{4}-\d\d-\d\d$/.test(d) && isObj(v)) o.days[d] = { q: num(v.q) | 0, won: !!v.won }; });
    ['free', 'duel'].forEach(k => { if (isObj(raw[k])) { o[k].won = Math.max(0, num(raw[k].won) | 0); o[k].lost = Math.max(0, num(raw[k].lost) | 0); } });
    return o;
  }
  function merge(a, b) {
    const o = clean(JSON.parse(JSON.stringify(a)));
    Object.keys(b.shelf).forEach(id => { const x = o.shelf[id], y = b.shelf[id]; o.shelf[id] = !x ? y : { name: x.name, kind: x.kind, n: Math.max(x.n, y.n), q: Math.min(x.q, y.q), t: Math.max(x.t, y.t) }; });
    Object.keys(b.hard).forEach(id => { const x = o.hard[id], y = b.hard[id]; o.hard[id] = !x ? y : { name: x.name, n: Math.max(x.n, y.n), q: Math.max(x.q, y.q) }; });
    Object.keys(b.known).forEach(id => { o.known[id] = Math.max(o.known[id] || 0, b.known[id]); });
    ['won', 'lost', 'qs'].forEach(k => { o.stats[k] = Math.max(o.stats[k], b.stats[k]); });
    ['free', 'duel'].forEach(k => ['won', 'lost'].forEach(n => { o[k][n] = Math.max(o[k][n], b[k][n]); }));
    Object.keys(b.cab.st).forEach(n => { o.cab.st[n] = Math.max(o.cab.st[n] || 0, b.cab.st[n]); });
    o.cab.at = Math.max(o.cab.at, b.cab.at); Object.assign(o.cab.read, b.cab.read);
    if (b.cab.endT > o.cab.endT) { o.cab.end = b.cab.end; o.cab.endT = b.cab.endT; o.cab.newName = b.cab.newName; }
    Object.keys(b.days).forEach(d => { const x = o.days[d], y = b.days[d]; o.days[d] = !x ? y : { q: x.won && y.won ? Math.min(x.q, y.q) : x.won ? x.q : y.q, won: x.won || y.won }; });
    // what it was taught: the newer of each, removed stays removed
    const gone = Object.assign({}, o.own.gone); Object.keys(b.own.gone).forEach(k => { gone[k] = Math.max(gone[k] || 0, b.own.gone[k]); });
    const rows = (x, y) => { const m = new Map(); x.concat(y).forEach(r => { const w = m.get(r.id); if (!w || r.u > w.u) m.set(r.id, r); }); return [...m.values()].filter(r => !(gone[r.id] >= r.u)).sort((p, q) => p.u - q.u); };
    o.own.things = rows(o.own.things, b.own.things); o.own.asks = rows(o.own.asks, b.own.asks); o.own.gone = gone;
    Object.keys(b.own.fixes).forEach(id => { const f = o.own.fixes[id] = o.own.fixes[id] || {}; Object.keys(b.own.fixes[id]).forEach(t => { const v = b.own.fixes[id][t]; if (Math.abs(v) > Math.abs(f[t] || 0)) f[t] = v; }); });
    return o;
  }
  // what the mind gets of it
  const ownFor = own => ({ things: own.things.map(t => ({ name: t.name, kind: t.kind, says: t.says })), asks: own.asks, fixes: own.fixes });

  // the name at the end: as it is typed, letters only
  const nameOk = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '') === NAME;

  const Game = { PARTS, NAME, TOPICS, TOPIC_KINDS, kindsOf, startGame, whoOf, statement, DIFF, limits, both, round, gain, weights, ranking, rank, asking, pairsLeft, stars, pairWeights, RULES, thingOf, drawers, drawerSpec, nearest, dailyThing, freeThing, teach, fix, clean, merge, cleanOwn, ownFor, nameOk, setMind: m => { M = m; } };
  if (NODE) { module.exports = Game; return; }
  window.__genieGame = Game;

  // =========================================================================
  // The genie of smoke, the lamp and the attic, on a 2D canvas
  // =========================================================================
  const Fig = (function () {
    'use strict';
    const TAU = Math.PI * 2, lerp = (a, b, k) => a + (b - a) * k, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
    const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    // ---- soft sprites, one per color
    const SPR = {};
    function sprite(rgb, hard) {
      const key = rgb.join(',') + (hard ? 'h' : '');
      if (SPR[key]) return SPR[key];
      const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
      const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      for (let i = 0; i <= 10; i++) { const k = i / 10, a = hard ? Math.pow(1 - k, 1.4) : Math.exp(-k * k * 3.6) * (1 - k * k); gr.addColorStop(k, 'rgba(' + rgb.join(',') + ',' + a.toFixed(3) + ')'); }
      g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
      return (SPR[key] = c);
    }
    const C = { deep: [38, 30, 104], mid: [92, 80, 206], light: [150, 136, 255], pale: [214, 206, 255], glow: [130, 214, 255], eye: [236, 250, 255], warm: [255, 214, 160] };
    const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';

    // ---- the line of the body, from the spout (s = 0) to the top of the head (s = 1): x, y in units (up is minus), half width w
    const KEYS = [[0, 0, 0, .012], [.07, -.035, -.06, .035], [.16, -.095, -.14, .062], [.26, -.06, -.245, .08], [.36, .045, -.33, .088], [.46, .05, -.44, .105],
      [.56, 0, -.55, .14], [.65, 0, -.66, .185], [.73, 0, -.76, .215], [.79, 0, -.845, .21], [.845, 0, -.92, .07], [.9, 0, -1.0, .14], [.95, 0, -1.085, .158], [1, 0, -1.21, .065]];
    function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
    function base(s) {
      let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < s) i++;
      const a = KEYS[Math.max(0, i - 1)], b = KEYS[i], c = KEYS[i + 1], d = KEYS[Math.min(KEYS.length - 1, i + 2)], k = cl((s - b[0]) / (c[0] - b[0]), 0, 1);
      return [cr(a[1], b[1], c[1], d[1], k), cr(a[2], b[2], c[2], d[2], k), Math.max(0.006, cr(a[3], b[3], c[3], d[3], k))];
    }

    // ---- moods: brows [inner, outer] up (+) or down (−) for left and right, lids, smile, mouth open, head tilt, lean, the hands
    const MOODS = {
      calm: { bl: [0, 0], br: [0, 0], lid: .12, smile: .25, o: 0, tilt: 0, lean: 0, arms: 'rest' },
      curious: { bl: [.2, .45], br: [-.05, .05], lid: 0, smile: .15, o: .05, tilt: -.1, lean: .08, arms: 'chin' },
      sure: { bl: [-.2, .05], br: [-.2, .05], lid: .28, smile: .45, o: 0, tilt: .03, lean: .04, arms: 'point' },
      puzzled: { bl: [.35, .1], br: [-.3, -.15], lid: .05, smile: -.15, o: .1, tilt: .16, lean: -.02, arms: 'chin' },
      smug: { bl: [-.25, .15], br: [-.1, .35], lid: .45, smile: .55, o: 0, tilt: -.07, lean: -.05, arms: 'hips' },
      caught: { bl: [.55, .5], br: [.55, .5], lid: -.15, smile: -.1, o: .6, tilt: 0, lean: -.1, arms: 'face' },
      sad: { bl: [.45, -.2], br: [.45, -.2], lid: .35, smile: -.5, o: 0, tilt: .1, lean: .02, arms: 'low' },
      delighted: { bl: [.4, .45], br: [.4, .45], lid: .0, smile: 1, o: .35, tilt: -.04, lean: 0, arms: 'open', glad: 1 },
      count: { bl: [.1, .2], br: [.05, .1], lid: .05, smile: .2, o: 0, tilt: -.05, lean: .05, arms: 'count' },
      present: { bl: [.25, .3], br: [.25, .3], lid: 0, smile: .5, o: .15, tilt: -.06, lean: .1, arms: 'present' }
    };
    // where the hands are: [elbow x, y, wrist x, y, hand angle, fingers open 0..1] from the shoulder, for the left hand (the right one is mirrored unless given)
    const ARMS = {
      rest: { l: [-.06, .16, .07, .29, .9, .35], r: [.06, .16, -.07, .29, -.9, .35] },
      low: { l: [-.04, .18, .02, .33, 1.5, .2], r: [.04, .18, -.02, .33, -1.5, .2] },
      chin: { l: [-.06, .16, .07, .29, .9, .35], r: [.07, .13, -.15, -.08, -2.4, .3] },
      point: { l: [-.06, .16, .07, .29, .9, .35], r: [.13, .02, .2, -.2, -2.9, 1, 1] },
      hips: { l: [-.15, .1, -.04, .27, 2.2, .1], r: [.15, .1, .04, .27, -2.2, .1] },
      face: { l: [-.04, .15, .1, -.06, -.5, .9], r: [.04, .15, -.1, -.06, .5, .9] },
      open: { l: [-.16, -.04, -.27, -.2, -1.1, 1], r: [.16, -.04, .27, -.2, 1.1, 1] },
      count: { l: [-.08, .12, .06, -.06, -.15, 1, 1], r: [.06, .16, -.07, .29, -.9, .35] },
      present: { l: [-.06, .16, .07, .29, .9, .35], r: [.15, .06, .3, -.02, -1.75, 1] }
    };
    const KEYSET = ['bl0', 'bl1', 'br0', 'br1', 'lid', 'smile', 'o', 'tilt', 'lean', 'glad'];

    function make(seed) {
      let a = seed >>> 0 || 7; const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
      const puffs = [], fil = [], wisps = [];
      for (let i = 0; i < 120; i++) { const s = i < 46 ? r() * .56 : .56 + r() * .44; puffs.push({ s, u: (r() * 2 - 1), z: r(), ph: r() * TAU, sp: .6 + r() * .8, k: .7 + r() * .7 }); }
      for (let i = 0; i < 9; i++) fil.push({ u: [-.9, -.55, -.2, .2, .55, .85, -.8, .7, 0][i], a: [.5, .54, .57, .6, .54, .5, .02, .05, .1][i], b: [.8, .76, .72, .74, .78, .8, .52, .5, .55][i], ph: r() * TAU, sp: .5 + r() * .6, w: .7 + r() * .8 });
      return { r, puffs, fil, wisps, t: 0, cur: Object.assign({}, flat(MOODS.calm)), arm: clone(ARMS.rest), want: 'calm', blink: 0, nextBlink: 2.5, gaze: [0, 0], wantGaze: [0, 0], emit: 0, fingers: 0 };
    }
    const clone = o => JSON.parse(JSON.stringify(o));
    const flat = m => ({ bl0: m.bl[0], bl1: m.bl[1], br0: m.br[0], br1: m.br[1], lid: m.lid, smile: m.smile, o: m.o, tilt: m.tilt, lean: m.lean, glad: m.glad || 0 });

    // dt in seconds; returns true while something still changes much
    function step(F, dt, still) {
      F.t += dt;
      const m = MOODS[F.want] || MOODS.calm, goal = flat(m), k = still ? 1 : 1 - Math.exp(-dt * 7);
      KEYSET.forEach(n => { F.cur[n] = lerp(F.cur[n], goal[n], k); });
      const A = ARMS[F.arms || m.arms] || ARMS.rest, ka = still ? 1 : 1 - Math.exp(-dt * 6);
      ['l', 'r'].forEach(h => { for (let i = 0; i < 6; i++) F.arm[h][i] = lerp(F.arm[h][i], A[h][i], ka); F.arm[h][6] = A[h][6] || 0; });
      F.nextBlink -= dt; if (F.nextBlink <= 0) { F.blink = .16; F.nextBlink = 2.5 + F.r() * 4; } F.blink = Math.max(0, F.blink - dt);
      F.gaze[0] = lerp(F.gaze[0], F.wantGaze[0], k); F.gaze[1] = lerp(F.gaze[1], F.wantGaze[1], k);
      // wisps that come loose and rise
      if (!still) {
        F.emit += dt * 9;
        while (F.emit > 1) { F.emit--; const s = .55 + F.r() * .45, side = F.r() < .5 ? -1 : 1; F.wisps.push({ s, side, t: 0, life: 1.6 + F.r() * 1.6, vx: side * (.02 + F.r() * .05), vy: -.05 - F.r() * .08, rr: .02 + F.r() * .035, x: 0, y: 0, set: false }); }
        F.wisps.forEach(w => { w.t += dt; }); F.wisps = F.wisps.filter(w => w.t < w.life);
      }
    }

    // the body point at s, with time and pose; → [x, y, w, angle of the line]
    function spine(F, s) {
      const t = F.t, c = F.cur;
      let [x, y, w] = base(s);
      const low = cl(1 - s / .6, 0, 1);
      x += Math.sin(t * 1.1 + s * 6.5) * .028 * low + Math.sin(t * .53 + s * 3) * .018 * low;
      w *= 1 + Math.sin(t * 1.7 + s * 9) * .05;
      if (s > .5) {                                       // lean from the waist, tilt the head from the neck
        const W = base(.5), a = c.lean + Math.sin(t * .8) * .025, dx = x - W[0], dy = y - W[1];
        x = W[0] + dx * Math.cos(a) - dy * Math.sin(a); y = W[1] + dx * Math.sin(a) + dy * Math.cos(a);
      }
      y += Math.sin(t * 1.3) * .012 * cl((s - .3) * 3, 0, 1);       // breathing
      return [x, y, w];
    }
    function headFrame(F) {
      const n = spine(F, .845), h = spine(F, .95), a = Math.atan2(h[0] - n[0], -(h[1] - n[1])) + F.cur.tilt;
      return { x: h[0], y: h[1], a, n };
    }

    // ---- drawing: g a 2D context; x, y the spout in px; U px per unit; rise 0..1 how far it has come out
    function draw(g, F, x, y, U, o) {
      o = o || {};
      const rise = o.rise == null ? 1 : o.rise, alpha = o.alpha == null ? 1 : o.alpha, top = rise * 1.02;
      if (rise <= 0.001 || alpha <= 0) return;
      g.save(); g.translate(x, y);
      const P = (px, py) => [px * U, py * U];
      const dot = (spr, px, py, r, a) => { if (a <= 0.003 || r <= 0) return; g.globalAlpha = a * alpha; g.drawImage(spr, px * U - r * U, py * U - r * U, r * 2 * U, r * 2 * U); };
      const S = { deep: sprite(C.deep), mid: sprite(C.mid), light: sprite(C.light), pale: sprite(C.pale), glow: sprite(C.glow), eye: sprite(C.eye, true), warm: sprite(C.warm) };
      const vis = s => cl((top - s) / .08, 0, 1);
      const t = F.t, chest = spine(F, .73), H = headFrame(F);

      // the glow behind
      g.globalCompositeOperation = 'lighter';
      dot(S.mid, chest[0], chest[1], .62, .16 * vis(.7));
      dot(S.glow, H.x, H.y, .32, .08 * vis(.95));
      g.globalCompositeOperation = 'source-over';

      // the body: puffs
      const pts = F.puffs.map(p => {
        let s = p.s;
        if (s < .56) s = (p.s + t * .045 * p.sp) % .56;                    // the tail streams up out of the lamp
        const [px, py, w] = spine(F, s), u = p.u + Math.sin(t * p.sp * 1.3 + p.ph) * .22;
        const fade = s < .56 ? Math.min(1, s / .05) * (s > .5 ? 1 : 1) : 1;
        return { s, x: px + u * w * .78 + Math.sin(t * .9 + p.ph) * .012, y: py + Math.cos(t * .7 + p.ph) * .014, r: w * p.k * (s < .56 ? 1.0 : .62) + .012, z: p.z, fade, u };
      });
      // shadow side (right, away from the window) and the body itself
      g.globalCompositeOperation = 'source-over';
      pts.forEach(p => dot(S.deep, p.x + .025, p.y + .02, p.r * 1.4, .5 * p.fade * vis(p.s)));
      pts.forEach(p => dot(S.mid, p.x, p.y, p.r * 1.12, .36 * p.fade * vis(p.s)));
      g.globalCompositeOperation = 'lighter';
      pts.forEach(p => dot(S.light, p.x - p.r * .22, p.y - p.r * .2, p.r * .85, (.05 + .06 * (1 - p.u) * .5) * p.fade * vis(p.s)));
      pts.forEach(p => { if (p.u < -.2 && p.s > .55) dot(S.pale, p.x - p.r * .3, p.y - p.r * .25, p.r * .45, .07 * vis(p.s)); });

      // a soft core of light, and the curl of smoke at the top of the head
      for (let s = .6; s < Math.min(.99, top); s += .045) { const q = spine(F, s); dot(S.light, q[0] - .01, q[1], q[2] * .55, .07); }
      if (top > .98) {
        const ca = Math.cos(H.a), sa = Math.sin(H.a), sway = Math.sin(t * 1.2) * .015, at = (dx, dy) => [H.x + dx * ca - dy * sa, H.y + dx * sa + dy * ca];
        const curl = [[0, -.07], [.006 + sway, -.15], [.03 + sway, -.205], [.07 + sway * 1.5, -.228], [.104 + sway * 2, -.21], [.11 + sway * 2, -.18], [.09 + sway * 2, -.165]];
        const n = 26, pt = q => { const f = q * (curl.length - 1), i = Math.min(curl.length - 2, Math.floor(f)), k = f - i; return at(lerp(curl[i][0], curl[i + 1][0], k), lerp(curl[i][1], curl[i + 1][1], k)); };
        for (let i = 0; i <= n; i++) { const q = pt(i / n), r = lerp(.05, .011, i / n); g.globalCompositeOperation = 'source-over'; dot(S.mid, q[0], q[1], r * 1.3, .3); }
        g.globalCompositeOperation = 'lighter'; for (let i = 0; i <= n; i += 2) { const q = pt(i / n), r = lerp(.04, .009, i / n); dot(S.light, q[0] - r * .3, q[1] - r * .3, r, .12); }
      }
      // the chin apart from the chest, a rounder head
      if (top > .95) { g.globalCompositeOperation = 'source-over'; const ch = spine(F, .875); dot(S.deep, ch[0] + .01, ch[1] + .015, .085, .28); g.globalCompositeOperation = 'lighter'; dot(S.light, H.x - .035, H.y - .04, .13, .1); dot(S.pale, H.x - .07, H.y - .06, .05, .08); }
      // filaments: thin lines that run along the smoke
      g.lineCap = 'round';
      F.fil.forEach((f, i) => {
        const a = f.a, b = Math.min(f.b, top - .02); if (b <= a + .03) return;
        g.beginPath();
        for (let k = 0; k <= 22; k++) {
          const s = a + (b - a) * k / 22, [px, py, w] = spine(F, s), u = f.u + Math.sin(t * f.sp + s * 11 + f.ph) * .28;
          const q = P(px + u * w * .9, py); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]);
        }
        const gr = g.createLinearGradient(0, spine(F, a)[1] * U, 0, spine(F, b)[1] * U);
        gr.addColorStop(0, rgba(C.pale, 0)); gr.addColorStop(.35, rgba(C.pale, .32 * alpha)); gr.addColorStop(.75, rgba(C.pale, .22 * alpha)); gr.addColorStop(1, rgba(C.pale, 0));
        g.strokeStyle = gr; g.lineWidth = Math.max(.8, U * .006 * f.w); g.globalAlpha = 1; g.stroke();
      });

      // the arms and hands
      if (rise > .85) arms(g, F, U, dot, S, cl((rise - .85) / .15, 0, 1) * alpha);
      // loose wisps
      F.wisps.forEach(w => {
        const k = w.t / w.life, [px, py, ww] = spine(F, w.s);
        dot(S.light, px + w.side * ww * .9 + w.vx * w.t * 2, py + w.vy * w.t * 2, w.rr * (1 + k * 1.5), .22 * Math.sin(k * Math.PI) * vis(w.s));
      });
      g.globalCompositeOperation = 'source-over';
      // the face
      if (rise > .92) face(g, F, U, H, dot, S, cl((rise - .92) / .08, 0, 1) * alpha);
      g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }

    function arms(g, F, U, dot, S, a) {
      const sh = spine(F, .8), lean = F.cur.lean;
      ['l', 'r'].forEach((h, i) => {
        const A = F.arm[h], side = i ? 1 : -1, sx = sh[0] + side * sh[2] * .92, sy = sh[1] + .01;
        const wob = Math.sin(F.t * 1.4 + i * 2) * .012;
        const ex = sx + A[0], ey = sy + A[1] + wob, hx = sx + A[2], hy = sy + A[3] + wob * 1.5;
        // the arm: puffs along a bend
        for (let k = 0; k <= 14; k++) {
          const q = k / 14, x = (1 - q) * (1 - q) * sx + 2 * (1 - q) * q * ex + q * q * hx, y = (1 - q) * (1 - q) * sy + 2 * (1 - q) * q * ey + q * q * hy, r = lerp(.072, .04, q);
          g.globalCompositeOperation = 'source-over'; dot(S.deep, x + .012, y + .012, r * 1.4, .4 * a); dot(S.mid, x, y, r * 1.15, .46 * a);
          g.globalCompositeOperation = 'lighter'; dot(S.light, x - r * .2, y - r * .25, r * .8, .12 * a);
        }
        hand(g, F, U, hx, hy, A[4], A[5], A[6], side, dot, S, a);
      });
    }
    // a hand: palm and fingers as soft strokes. ang: where the fingers point (0 = up), open 0..1, up: fingers to count (count pose)
    function hand(g, F, U, x, y, ang, open, count, side, dot, S, a) {
      g.globalCompositeOperation = 'source-over'; dot(S.mid, x, y, .062, .6 * a);
      g.globalCompositeOperation = 'lighter'; dot(S.light, x, y - .005, .045, .3 * a);
      const n = count ? Math.max(0, Math.min(5, F.fingers)) : -1;
      const fingers = [[-.55, .056], [-.18, .07], [.12, .072], [.4, .06]], thumb = [side * -1.25, .05];
      const line = (bx, by, an, len, w1, w2) => {
        const ex = bx + Math.sin(an) * len, ey = by - Math.cos(an) * len, mx = bx + Math.sin(an + .12 * side) * len * .55, my = by - Math.cos(an + .12 * side) * len * .55;
        g.beginPath(); g.moveTo(bx * U, by * U); g.quadraticCurveTo(mx * U, my * U, ex * U, ey * U);
        g.globalCompositeOperation = 'source-over'; g.strokeStyle = rgba(C.mid, .55 * a); g.lineWidth = w1 * U; g.stroke();
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(C.pale, .55 * a); g.lineWidth = w2 * U; g.stroke();
      };
      g.lineCap = 'round';
      fingers.forEach((f, k) => {
        const up = n < 0 ? 1 : k < n - (n >= 5 ? 1 : 0) || (n >= 1 && k === 1 && n === 1) ? 1 : 0;
        const ext = n < 0 ? lerp(.45, 1, open) : (n === 1 ? (k === 1 ? 1 : .35) : up ? 1 : .35);
        const an = ang + f[0] * side * lerp(.5, 1, open) * .5, bx = x + Math.sin(ang + f[0] * side * 1.2) * .028, by = y - Math.cos(ang + f[0] * side * 1.2) * .028;
        line(bx, by, an + (1 - ext) * side * .9, f[1] * ext, .026, .012);
      });
      const tOpen = n < 0 ? open : n >= 5 ? 1 : .2;
      line(x + Math.sin(ang + thumb[0] * .8) * .03, y - Math.cos(ang + thumb[0] * .8) * .03, ang + thumb[0] * lerp(.45, 1, tOpen), thumb[1], .028, .013);
    }

    function face(g, F, U, H, dot, S, a) {
      const c = F.cur, glad = c.glad, ca = Math.cos(H.a), sa = Math.sin(H.a);
      const at = (dx, dy) => [H.x + dx * ca - dy * sa, H.y + dx * sa + dy * ca];
      const blink = F.blink > 0 ? Math.sin(F.blink / .16 * Math.PI) : 0;
      g.save();
      [-1, 1].forEach(side => {
        const [ex, ey] = at(side * .058, -.008), w = .036, open = cl(1 - c.lid - blink, .06, 1.15);
        g.globalCompositeOperation = 'lighter'; dot(S.glow, ex, ey, .07, .38 * a); dot(S.eye, ex, ey, .03, .5 * a);
        g.globalCompositeOperation = 'source-over';
        g.save(); g.translate(ex * U, ey * U); g.rotate(H.a);
        g.beginPath();
        if (glad > .5 && blink < .3) {                    // smiling eyes: arcs
          g.moveTo(-w * U, .004 * U); g.quadraticCurveTo(0, -.03 * U, w * U, .004 * U); g.quadraticCurveTo(0, -.012 * U, -w * U, .004 * U);
        } else {
          const hU = .021 * open * U, hD = .015 * Math.min(open, 1) * U;
          g.moveTo(-w * U, 0); g.quadraticCurveTo(0, -hU * 2, w * U, side * .002 * U); g.quadraticCurveTo(0, hD * 2, -w * U, 0);
        }
        g.fillStyle = rgba(C.eye, .97 * a); g.fill();
        if (!(glad > .5) && open > .25) {                 // the pupil looks where it looks
          g.beginPath(); g.ellipse((F.gaze[0] * .008) * U, (F.gaze[1] * .005 + .002) * U, .0095 * U, .0095 * U * Math.min(1, open * 1.3), 0, 0, TAU);
          g.fillStyle = rgba([60, 48, 150], .9 * a); g.fill();
          g.beginPath(); g.arc((F.gaze[0] * .008 - .004) * U, (F.gaze[1] * .005 - .003) * U, .0032 * U, 0, TAU); g.fillStyle = rgba([255, 255, 255], .9 * a); g.fill();
        }
        g.restore();
        // the brow
        const b = side < 0 ? [c.bl0, c.bl1] : [c.br0, c.br1], bi = at(side * .024, -.05 - b[0] * .022), bo = at(side * .082, -.046 - b[1] * .022), bm = at(side * .053, -.06 - (b[0] + b[1]) * .013);
        g.beginPath(); g.moveTo(bi[0] * U, bi[1] * U); g.quadraticCurveTo(bm[0] * U, bm[1] * U, bo[0] * U, bo[1] * U);
        g.lineCap = 'round'; g.strokeStyle = rgba(C.pale, .75 * a); g.lineWidth = .013 * U; g.stroke();
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(C.glow, .25 * a); g.lineWidth = .028 * U; g.stroke(); g.globalCompositeOperation = 'source-over';
      });
      // the mouth: a soft line, or an o
      const m = at(0, .062), sm = c.smile, w = .03 + Math.max(0, sm) * .012;
      g.save(); g.translate(m[0] * U, m[1] * U); g.rotate(H.a);
      if (c.o > .3) { g.beginPath(); g.ellipse(0, .004 * U, .012 * U * (.6 + c.o * .5), .014 * U * c.o + .004 * U, 0, 0, TAU); g.fillStyle = rgba(C.deep, .65 * a); g.fill(); g.strokeStyle = rgba(C.pale, .55 * a); g.lineWidth = .006 * U; g.stroke(); }
      else { g.beginPath(); g.moveTo(-w * U, -sm * .006 * U); g.quadraticCurveTo(0, sm * .024 * U, w * U, -sm * .006 * U + (c.tilt < -.05 && sm > .4 ? -.006 * U : 0)); g.strokeStyle = rgba(C.pale, .62 * a); g.lineWidth = .009 * U; g.lineCap = 'round'; g.stroke(); }
      g.restore();
      g.restore();
    }

    // ---- the lamp, its spout tip at (x, y); size U
    function lamp(g, x, y, U, o) {
      o = o || {}; const k = U * 1;
      g.save(); g.translate(x, y); g.scale(k, k);
      const ink = '#2c1a0c', lw = 1 / k * Math.max(1.2, U * .008);
      const brass = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#ffe7a6'); gr.addColorStop(.35, '#e2ad55'); gr.addColorStop(.75, '#a86d24'); gr.addColorStop(1, '#6b4114'); return gr; };
      g.lineJoin = 'round'; g.lineCap = 'round';
      // shadow on the floor
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(-.24, .2, .26, .035, 0, 0, TAU); g.fill();
      // spout
      g.beginPath(); g.moveTo(-.1, .07); g.quadraticCurveTo(-.02, .06, .0, .0); g.lineTo(.03, -.01); g.quadraticCurveTo(.0, .09, -.08, .12); g.closePath();
      g.fillStyle = brass(-.01, .12); g.fill(); g.strokeStyle = ink; g.lineWidth = lw; g.stroke();
      // handle
      g.beginPath(); g.moveTo(-.4, .06); g.bezierCurveTo(-.56, .0, -.56, .17, -.42, .15); g.strokeStyle = ink; g.lineWidth = lw * 5.5; g.stroke(); g.strokeStyle = '#b97d31'; g.lineWidth = lw * 3.2; g.stroke();
      // foot
      g.beginPath(); g.moveTo(-.3, .15); g.lineTo(-.18, .15); g.lineTo(-.15, .2); g.lineTo(-.33, .2); g.closePath(); g.fillStyle = brass(.15, .2); g.fill(); g.strokeStyle = ink; g.lineWidth = lw; g.stroke();
      // body
      g.beginPath(); g.ellipse(-.24, .1, .18, .065, 0, 0, TAU); g.fillStyle = brass(.035, .165); g.fill(); g.strokeStyle = ink; g.lineWidth = lw; g.stroke();
      // lid and knob
      g.beginPath(); g.moveTo(-.33, .055); g.quadraticCurveTo(-.24, -.04, -.15, .055); g.closePath(); g.fillStyle = brass(-.02, .06); g.fill(); g.stroke();
      g.beginPath(); g.arc(-.24, .0, .018, 0, TAU); g.fillStyle = '#f3cf7a'; g.fill(); g.stroke();
      // the band and the light on it
      g.beginPath(); g.ellipse(-.24, .09, .17, .035, 0, .1, Math.PI - .1); g.strokeStyle = 'rgba(60,30,8,.55)'; g.lineWidth = lw * .9; g.stroke();
      g.beginPath(); g.ellipse(-.3, .075, .05, .016, -.25, 0, TAU); g.fillStyle = 'rgba(255,250,225,.65)'; g.fill();
      if (o.glow) { g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(0, 0, 0, 0, 0, .25); gr.addColorStop(0, 'rgba(150,130,255,' + (.5 * o.glow) + ')'); gr.addColorStop(1, 'rgba(150,130,255,0)'); g.fillStyle = gr; g.fillRect(-.3, -.3, .6, .6); }
      g.restore();
    }

    // ---- the attic at dusk, tinted by the time of the chapter: a picture made once per size
    const TINTS = [
      { name: 'dusk', light: [255, 196, 140], sky: [70, 44, 80], air: [44, 30, 46] },
      { name: 'oil lamp', light: [255, 178, 92], sky: [64, 44, 40], air: [42, 30, 24] },
      { name: 'limelight', light: [214, 255, 196], sky: [42, 56, 48], air: [26, 34, 30] },
      { name: 'projector', light: [220, 232, 255], sky: [40, 44, 62], air: [26, 28, 40] },
      { name: 'tubes', light: [255, 150, 70], sky: [58, 36, 30], air: [36, 24, 20] },
      { name: 'ship', light: [255, 120, 96], sky: [30, 42, 60], air: [20, 28, 40] },
      { name: 'arcade', light: [255, 110, 220], sky: [40, 26, 66], air: [24, 18, 44] },
      { name: 'neon', light: [110, 230, 255], sky: [26, 36, 64], air: [18, 22, 42] }
    ];
    function attic(w, h, tint, seed) {
      const c = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext('2d'); g.scale(k, k);
      const T = TINTS[tint] || TINTS[0], rgb = (a, m) => 'rgb(' + a.map(x => Math.round(x * (m || 1))).join(',') + ')';
      let s = seed || 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      // air
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, rgb(T.sky)); gr.addColorStop(.62, rgb(T.air)); gr.addColorStop(1, rgb(T.air, .55));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const floor = h * .8, V = [w * .5, h * .46], gl = w * .12, gr2 = w * .88, eave = h * .36, peak = -h * .05;
      const out = (x, y) => { const dx = x - V[0], dy = y - V[1], k = 6; return [V[0] + dx * k, V[1] + dy * k]; };
      // the slopes of the roof, beyond the gable wall
      g.fillStyle = rgb(T.air, .7); g.fillRect(0, 0, w, floor);
      g.strokeStyle = rgb(T.air, .42); g.lineWidth = Math.max(3, w * .012);
      for (let i = 0; i <= 12; i++) {                    // rafters run toward us from the edge of the gable
        const q = i / 12, side = q < .5, k2 = side ? q * 2 : (q - .5) * 2, x = side ? lerp(gl, w * .5, k2) : lerp(w * .5, gr2, k2), y = side ? lerp(eave, peak, k2) : lerp(peak, eave, k2), e = out(x, y);
        g.beginPath(); g.moveTo(x, y); g.lineTo(e[0], e[1]); g.stroke();
      }
      g.save(); g.strokeStyle = rgb(T.sky, 1.2); g.globalAlpha = .22; g.lineWidth = 1;
      for (let i = 0; i <= 12; i++) { const q = i / 12, side = q < .5, k2 = side ? q * 2 : (q - .5) * 2, x = side ? lerp(gl, w * .5, k2) : lerp(w * .5, gr2, k2), y = side ? lerp(eave, peak, k2) : lerp(peak, eave, k2), e = out(x, y); g.beginPath(); g.moveTo(x + 3, y); g.lineTo(e[0] + 3, e[1]); g.stroke(); }
      g.restore();
      // the low walls on both sides
      g.fillStyle = rgb(T.air, .62); g.beginPath(); g.moveTo(gl, eave); g.lineTo(gl, floor); g.lineTo(-w, h * 1.4); g.lineTo(-w, out(gl, eave)[1]); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(gr2, eave); g.lineTo(gr2, floor); g.lineTo(w * 2, h * 1.4); g.lineTo(w * 2, out(gr2, eave)[1]); g.closePath(); g.fill();
      // the gable wall: boards
      g.save(); g.beginPath(); g.moveTo(gl, floor); g.lineTo(gl, eave); g.lineTo(w * .5, peak); g.lineTo(gr2, eave); g.lineTo(gr2, floor); g.closePath();
      const wg = g.createLinearGradient(0, peak, 0, floor); wg.addColorStop(0, rgb(T.sky, 1.05)); wg.addColorStop(1, rgb(T.air, 1.1)); g.fillStyle = wg; g.fill(); g.clip();
      g.strokeStyle = rgb(T.air, .7); g.lineWidth = 1; g.globalAlpha = .55;
      for (let x = gl + 7; x < gr2; x += Math.max(9, w * .032)) { g.beginPath(); g.moveTo(x + (r() - .5) * 2, peak); g.lineTo(x, floor); g.stroke(); }
      g.globalAlpha = 1; g.restore();
      g.strokeStyle = rgb(T.air, .45); g.lineWidth = Math.max(4, w * .018); g.beginPath(); g.moveTo(gl, floor); g.lineTo(gl, eave); g.lineTo(w * .5, peak); g.lineTo(gr2, eave); g.lineTo(gr2, floor); g.stroke();
      // the collar beam across, and a post
      g.fillStyle = rgb(T.air, .42); g.fillRect(-10, h * .24, w + 20, h * .04); g.fillStyle = rgb(T.sky, 1.35); g.globalAlpha = .3; g.fillRect(-10, h * .24, w + 20, 1.5); g.globalAlpha = 1;
      g.fillStyle = rgb(T.air, .45); g.fillRect(w * .835, h * .24, w * .04, floor - h * .24);
      // the round window, high in the gable, and the dusk outside it
      const wr = Math.max(17, w * .065), wx = w * .3, wy = h * .2;
      const sky = g.createLinearGradient(0, wy - wr, 0, wy + wr); sky.addColorStop(0, '#f6b77c'); sky.addColorStop(.55, '#c4607a'); sky.addColorStop(1, '#4b3266');
      g.beginPath(); g.arc(wx, wy, wr, 0, TAU); g.fillStyle = sky; g.fill();
      g.strokeStyle = rgb(T.air, .4); g.lineWidth = Math.max(3, wr * .22); g.stroke();
      g.lineWidth = Math.max(1.5, wr * .1); g.beginPath(); g.moveTo(wx - wr, wy); g.lineTo(wx + wr, wy); g.moveTo(wx, wy - wr); g.lineTo(wx, wy + wr); g.stroke();
      // floor boards toward us
      const fg = g.createLinearGradient(0, floor, 0, h); fg.addColorStop(0, rgb(T.air, 1.2)); fg.addColorStop(1, rgb(T.air, .55)); g.fillStyle = fg; g.fillRect(0, floor, w, h - floor);
      g.strokeStyle = rgb(T.air, .5); g.lineWidth = 1;
      for (let i = -10; i <= 10; i++) { const x0 = lerp(gl, gr2, (i + 10) / 20), e = out(x0, floor); g.beginPath(); g.moveTo(x0, floor); g.lineTo(e[0], e[1]); g.stroke(); }
      g.fillStyle = rgb(T.sky, 1.4); g.globalAlpha = .18; g.fillRect(gl, floor, gr2 - gl, 1.5); g.globalAlpha = 1;
      // old things in the dark: a trunk, a chair under a sheet, frames against the wall
      g.fillStyle = rgb(T.air, .42); K_rr(g, w * .03, floor - h * .1, w * .21, h * .13, 4); g.fill();
      g.fillStyle = rgb(T.air, .58); g.fillRect(w * .03, floor - h * .07, w * .21, 2.5);
      g.fillStyle = rgb(T.air, .5); g.beginPath(); g.moveTo(w * .72, floor + 2); g.quadraticCurveTo(w * .7, floor - h * .2, w * .76, floor - h * .27); g.quadraticCurveTo(w * .8, floor - h * .3, w * .84, floor - h * .26); g.quadraticCurveTo(w * .88, floor - h * .16, w * .9, floor + 2); g.closePath(); g.fill();
      g.fillStyle = rgb(T.air, .55); g.save(); g.translate(w * .62, floor); g.rotate(-.12); g.fillRect(0, -h * .18, w * .07, h * .18); g.restore();
      const wx2 = wx, wy2 = wy;
      // vignette
      const vg = g.createRadialGradient(w * .5, h * .55, Math.min(w, h) * .2, w * .5, h * .55, Math.max(w, h) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
      c.win = { x: wx2, y: wy2, w: wr * 2 }; c.tint = T; c.floor = floor;
      return c;
    }
    function K_rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    // the slanted light and the dust in it, drawn every frame over the attic
    function beam(g, bg, w, h, t, o) {
      const W = bg.win, T = bg.tint, L = T.light, flick = o && o.flicker ? .75 + .25 * Math.sin(t * 23) * Math.sin(t * 7.3) : 1;
      g.save(); g.globalCompositeOperation = 'lighter';
      const tx = W.x + w * .55, ty = bg.floor + h * .05;
      const gr = g.createLinearGradient(W.x, W.y, tx, ty); gr.addColorStop(0, 'rgba(' + L.join(',') + ',' + (.2 * flick) + ')'); gr.addColorStop(1, 'rgba(' + L.join(',') + ',0)');
      g.beginPath(); g.moveTo(W.x - W.w * .5, W.y - W.w * .3); g.lineTo(W.x + W.w * .5, W.y - W.w * .4); g.lineTo(tx + w * .2, ty); g.lineTo(tx - w * .12, ty); g.closePath(); g.fillStyle = gr; g.fill();
      // a pool of light on the floor
      const pg = g.createRadialGradient(tx + w * .04, ty - h * .02, 0, tx + w * .04, ty - h * .02, w * .22); pg.addColorStop(0, 'rgba(' + L.join(',') + ',' + (.12 * flick) + ')'); pg.addColorStop(1, 'rgba(' + L.join(',') + ',0)');
      g.fillStyle = pg; g.beginPath(); g.ellipse(tx + w * .04, ty - h * .02, w * .22, h * .05, 0, 0, TAU); g.fill();
      // dust
      for (let i = 0; i < 34; i++) {
        const q = (i * 0.618 + t * .012 * (1 + i % 3)) % 1, side = ((i * 0.37) % 1) - .5;
        const x = lerp(W.x, tx, q) + side * lerp(W.w, w * .3, q) + Math.sin(t * .6 + i) * 6, y = lerp(W.y, ty, q) + Math.cos(t * .5 + i * 1.7) * 5;
        g.globalAlpha = (.25 + .5 * ((i * .13) % 1)) * Math.sin(q * Math.PI) * flick; g.fillStyle = 'rgb(' + L.join(',') + ')'; g.beginPath(); g.arc(x, y, .6 + (i % 4) * .35, 0, TAU); g.fill();
      }
      g.restore();
    }

    return { make, step, draw, lamp, attic, beam, spine, headFrame, MOODS, ARMS, TINTS, sprite, C };
  })();

  // =========================================================================
  // The page
  // =========================================================================
  if (typeof window.Cade === 'undefined') return;
  Cade.loadCSS('genie.css');
  const ID = 'genie', DIR = './txt/widgets/genie/';
  const SAYS = { yes: 'Yes.', no: 'No.', partly: 'Sometimes.', open: 'Hard to say.', both: 'Both.', one: 'One of them.', neither: 'Neither.', static: 'Kssshhh…' };
  const PILL = { yes: 'yes', no: 'no', partly: 'sometimes', open: 'hard to say', both: 'both', one: 'one of them', neither: 'neither', static: 'static' };
  const ANSW = ['Yes', 'Probably', 'Don\u2019t know', 'Probably not', 'No'];
  const KIND_WORD = { animal: 'an animal', plant: 'a plant', food: 'something to eat', thing: 'a thing', place: 'a place', person: 'a person', character: 'a character', idea: 'an idea', work: 'a work', body: 'a part of the body' };
  const CH_TINT = [1, 2, 3, 4, 5, 6, 7];

  // What it knows, kept while the app runs: built once, again only when what you taught it changes
  let KB = null, KBkey = '', building = null, Story = null, Art = null;
  const loaded = {};
  function loadPart(name) {
    if (name in loaded) return Promise.resolve(loaded[name]);
    // read as text and run in a box: a part that is missing or broken is left out without an error on the page
    return fetch(DIR + 'genie-' + name + '.js').then(r => (r.ok ? r.text() : null)).then(t => {
      if (!t) return (loaded[name] = null);
      const box = { __genie: [] };
      try { new Function('window', 'module', t)(box, undefined); } catch (e) { return (loaded[name] = null); }
      const P = box.__genie[0];
      return (loaded[name] = P && typeof P.qs === 'string' && typeof P.ents === 'string' ? P : null);
    }).catch(() => (loaded[name] = null));
  }
  const ownKey = own => K.hash(JSON.stringify(Game.ownFor(own))) + ':' + own.things.length;
  function needMind() { return M ? Promise.resolve(M) : K.load(DIR + 'genie-mind.js').then(() => { M = window.__genieMind; Game.setMind(M); return M; }); }
  function needStory() { return Story ? Promise.resolve(Story) : K.load(DIR + 'genie-story.js').then(() => (Story = window.__genieStory)).catch(() => null); }
  function needArt() { return Art ? Promise.resolve(Art) : K.load(DIR + 'genie-art.js').then(() => (Art = window.__genieArt)).catch(() => null); }
  function needKB(own) {
    const key = ownKey(own);
    if (KB && KBkey === key) return Promise.resolve(KB);
    if (building && building.key === key) return building;
    const b = needMind().then(() => Promise.all(PARTS.map(loadPart))).then(ps => M.slices(M.building(ps.filter(Boolean), Game.ownFor(own)), 7)).then(kb => { if (building === b) building = null; KB = kb; KBkey = key; return kb; });
    b.key = key; building = b;
    return b;
  }

  // ---- sounds, made on the spot
  const Snd = {
    on: false,
    tone(f0, f1, dur, type, vol, at) { const a = K.audio(); if (!a || !this.on) return; try { const t = a.currentTime + (at || 0) + 0.005, o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + Math.min(0.03, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02); } catch (e) {} },
    noise(f0, f1, dur, vol, at, q) { const a = K.audio(); if (!a || !this.on) return; try { const t = a.currentTime + (at || 0) + 0.005, n = Math.ceil(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; f.type = 'bandpass'; f.Q.value = q || 0.9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); } catch (e) {} },
    smoke() { this.noise(300, 1400, 1.2, 0.05, 0, 0.6); this.noise(500, 2200, 0.9, 0.03, 0.25, 0.8); },
    lamp() { this.tone(1760, 1740, 0.9, 'sine', 0.04); this.tone(2630, 2600, 0.6, 'sine', 0.02, 0.01); this.tone(3960, 3900, 0.3, 'sine', 0.01, 0.01); },
    drawer() { this.noise(900, 400, 0.32, 0.06, 0, 1.4); this.tone(140, 80, 0.12, 'sine', 0.1, 0.3); },
    blip(a) { const base = [784, 659, 523, 440, 330][a] || 523; this.tone(base, base * (a <= 1 ? 1.26 : a >= 3 ? 0.8 : 1.06), 0.14, 'triangle', 0.05); },
    say(w) { if (w === 'yes' || w === 'both') { this.tone(587, 784, 0.12, 'triangle', 0.05); } else if (w === 'no' || w === 'neither') { this.tone(440, 330, 0.16, 'triangle', 0.05); } else if (w === 'static') { this.noise(2400, 3000, 0.4, 0.05, 0, 0.5); } else { this.tone(523, 554, 0.1, 'triangle', 0.04); this.tone(554, 523, 0.1, 'triangle', 0.04, 0.1); } },
    theme(ch) {
      const T = [[[392, 0], [440, .3], [494, .6], [392, .9], [587, 1.3]], [[523, 0], [659, .2], [784, .4], [740, .6], [784, .8], [1047, 1.1]], [[330, 0], [392, .25], [440, .5], [523, .75], [494, 1.1]], [[262, 0], [330, .2], [392, .4], [349, .6], [330, .8], [262, 1.1]], [[294, 0], [370, .35], [440, .7], [370, 1.05]], [[523, 0], [659, .12], [784, .24], [1047, .36], [988, .6], [784, .8]], [[392, 0], [523, .3], [494, .6], [440, .9], [392, 1.2]]][ch] || [];
      T.forEach(([f, at]) => this.tone(f, f, 0.4, 'triangle', 0.035, at));
    },
    party() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f * 1.01, 0.3, 'triangle', 0.045, i * 0.08)); }
  };
  // a slow pad of air under the attic, off with the sound
  function makePad() {
    let nodes = null;
    return {
      set(on, ch) {
        const a = K.audio(); if (!a) return;
        if (!on) { if (nodes) { const n = nodes; nodes = null; try { n.g.gain.setTargetAtTime(0.0001, a.currentTime, 0.4); setTimeout(() => n.o.forEach(o => { try { o.stop(); } catch (e) {} }), 1800); } catch (e) {} } return; }
        const root = [110, 98, 116.5, 92.5, 87.3, 103.8, 123.5, 98][ch || 0] || 110;
        if (nodes) { nodes.o.forEach((o, i) => o.frequency.setTargetAtTime(root * [1, 1.5, 2.003][i], a.currentTime, 1.2)); return; }
        try {
          const g = a.createGain(), f = a.createBiquadFilter(), lfo = a.createOscillator(), lg = a.createGain();
          f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 0.7; g.gain.value = 0.0001; g.gain.setTargetAtTime(0.028, a.currentTime, 1.5);
          lfo.frequency.value = 0.07; lg.gain.value = 240; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
          const o = [1, 1.5, 2.003].map(k => { const x = a.createOscillator(); x.type = 'sawtooth'; x.frequency.value = root * k; x.detune.value = (Math.random() - 0.5) * 12; x.connect(f); x.start(); return x; });
          f.connect(g); g.connect(a.destination); nodes = { g, o: o.concat([lfo]) };
        } catch (e) {}
      }
    };
  }
  // reading aloud, quietly missing where there is no voice
  const Voice = {
    on: false,
    say(text) {
      const S2 = window.speechSynthesis; if (!this.on || !S2 || !window.SpeechSynthesisUtterance) return;
      try { S2.cancel(); const u = new SpeechSynthesisUtterance(String(text).replace(/[*_]/g, '')); u.rate = 0.94; u.pitch = 0.92; const v = S2.getVoices().filter(x => /^en[-_]US/i.test(x.lang)); if (v.length) u.voice = v.find(x => /samantha|aria|jenny|google us/i.test(x.name)) || v[0]; S2.speak(u); } catch (e) {}
    },
    stop() { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {} }
  };

  function open() {
    const today = K.dayKey();
    const P = K.prefs(ID, { view: 'think', topic: 'all', ftopic: 'all', diff: 'normal', strength: 'normal', music: 0, speak: 0, common: 0, remarks: 1, gg: null, pr: null, du: null, cabX: -1, gone: 0, back: 0 });
    const D0 = K.data(ID, { clean, merge });
    const nameNow = () => (D0.state.cab.end === 'rename' && D0.state.cab.newName ? D0.state.cab.newName : D0.state.cab.end === 'free' ? 'Azimuth' : 'Genie');
    const F = K.panel({
      id: ID, title: '\u{1F9DE} ' + nameNow(), size: [940, 700], sound: true,
      html: `
        <div class="ck-stage g-stage"><canvas class="ck-hold" role="img" aria-label="The attic"></canvas><div class="g-bubble" aria-live="polite"></div></div>
        <div class="g-pane"></div>
        <div class="ck-bar g-modes">
          <button class="ck-tool" data-mode="think">${lampIcon()}<span>Think</span></button>
          <button class="ck-tool" data-mode="cab">${K.icon('grid')}<span>Cabinet</span></button>
          <button class="ck-tool" data-mode="daily">${K.icon('calendar')}<span>Daily</span></button>
          <button class="ck-tool" data-mode="free">${K.icon('dice')}<span>Free play</span></button>
          <button class="ck-tool" data-mode="duel">${K.icon('swap')}<span>Duel</span></button>
        </div>`,
      head: [{ id: 'gear', icon: 'sliders', title: 'Settings', run: () => settings() }],
      more: () => [
        { label: 'Journal', icon: 'book', run: () => journal() },
        { label: 'Shelf', icon: 'layers', run: () => shelf() },
        { label: 'What you taught it', icon: 'edit', run: () => taught() },
        { label: 'Statistics', icon: 'chart', run: () => statsSheet() }],
      help: `<p><b>Think:</b> think of something, pick a topic if you like, tap <b>I have it</b> and answer. It has twenty questions and three guesses.</p>
        <p><b>Cabinet:</b> it has something in mind, one drawer at a time. Ask by typing a few words, from the suggestions, or from the list of all questions; guess whenever you like. A wrong guess costs a question.</p>
        <p>Every owner of the lamp left a rule behind. The first line of each chapter says it.</p>
        <p><b>Daily</b> is the same riddle for everybody. <b>Duel:</b> you both think of something and take turns.</p>
        <p>Keys: <kbd>Y</kbd> <kbd>U</kbd> <kbd>?</kbd> <kbd>J</kbd> <kbd>N</kbd> or <kbd>1</kbd>–<kbd>5</kbd> to answer, <kbd>A</kbd> to ask, <kbd>G</kbd> to guess, <kbd>Z</kbd> to undo.</p>`,
      layout, save: saveState, back,
      keys(k) {
        if (view === 'ask' && GG && GG.q != null) { const i = { y: 0, u: 1, '?': 2, j: 3, n: 4, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 }[k]; if (i != null) { genieAnswer(i); return true; } }
        if (view === 'guess' && GG && GG.e != null) { if (k === 'y' || k === '1') { genieRight(); return true; } if (k === 'n' || k === '5') { genieWrong(); return true; } }
        if ((view === 'ask' || view === 'guess') && (k === 'z' || k === 'undo')) { genieUndo(); return true; }
        if (view === 'play' && PR) { if (k === 'a' || k === '/') { askSheet(); return true; } if (k === 'g') { guessSheet(); return true; } }
        if (view === 'think' && k === 'Enter') { genieStart(P.topic); return true; }
        if (view === 'cab' && k === 'Enter') { openDrawer(D.state.cab.at); return true; }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(D0, () => { if (view === 'cab' || view === 'finale') render(); });
    const C = F.canvas(F.q('canvas')), stage = F.q('.g-stage'), pane = F.q('.g-pane'), bubble = F.q('.g-bubble');
    const Fg = Fig.make(K.hash('genie') & 0xffff), pad = makePad();
    Snd.on = F.soundOn; Voice.on = !!P.speak;
    F.off(() => { pad.set(false); Voice.stop(); });

    let view = 'think', GG = null, PR = null, DU = null, ready = false, W = 0, H = 0, bg = null, bgKey = '';
    const look = { x: 0, y: 0, u: 0, rise: 0, alpha: 1, lampGlow: 0, shape: null, open: 0, flash: 0, leave: 0 };   // what the picture moves toward
    const sm = { x: 0, y: 0, u: 0 };                                                                           // where it is now
    let idle = 0, still = K.still(), panX = 0, panGo = null, sparks = [];

    // ---- loading: the first screen is there at once; what it knows is read behind it
    function whenReady(fn) { needKB(D.state.own).then(kb => { if (F.open) { ready = true; fn(kb); } }).catch(e => { console.error(e); }); }
    needStory(); needArt().then(() => { if (F.open) { shapeCache.clear(); render(); } });

    // ======================================================================
    // Views
    // ======================================================================
    function go(v) { view = v; P.set('view', ['think', 'cab', 'free', 'duel'].includes(v) ? v : P.view); render(); }
    function modeBar() { F.qa('.g-modes [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === modeOf()))); }
    const modeOf = () => (view === 'ask' || view === 'guess' ? (DU ? 'duel' : 'think') : view === 'play' ? (PR ? { cab: 'cab', daily: 'daily', free: 'free', duel: 'duel' }[PR.kind] : 'cab') : view === 'finale' ? 'cab' : view);
    function render() {
      F.root.dataset.view = view; modeBar();
      const h = { think: paneThink, ask: paneAsk, guess: paneGuess, cab: paneCab, play: panePlay, free: paneFree, duel: paneDuel, finale: paneFinale }[view];
      pane.innerHTML = h ? h() : '';
      after(); place(); wake();
    }
    function after() {
      if (view === 'think') { const b = pane.querySelector('[data-topic="' + P.topic + '"]'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }
      if (view === 'play') { const l = pane.querySelector('.g-known'); if (l) l.scrollTop = 0; }
      if (view === 'free') pane.querySelector('.g-diffseg').replaceWith(diffSeg());
      if (view === 'duel') pane.querySelector('.g-strseg').replaceWith(K.seg({ cls: 'g-strseg', options: [['easy', 'Gentle'], ['normal', 'Fair'], ['hard', 'Sly']], value: P.strength, onChange: v => P.set('strength', v) }));
    }
    const diffSeg = () => K.seg({ cls: 'g-diffseg', options: [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['hard', 'Hard']], value: P.diff, onChange: v => { P.set('diff', v); if (view === 'play') render(); } });

    // ---- it guesses: the start
    function paneThink() {
      const back = P.back && GG == null ? '<p class="g-say g-small">' + K.esc(P.back) + '</p>' : '';
      return `<p class="g-say">${GG && GG.over === false ? 'Still thinking of it?' : 'Think of something.'}</p>${back}
        <div class="ck-chips line g-topics" role="radiogroup" aria-label="Topic">${TOPICS.map(([v, l]) => `<button class="ck-chip" data-topic="${v}" role="radio" aria-checked="${P.topic === v}" aria-pressed="${P.topic === v}">${l}</button>`).join('')}</div>
        <button class="ck-b go g-big" data-act="have">I have it</button>`;
    }
    // ---- it asks
    function paneAsk() {
      if (!GG || GG.q == null) return `<p class="g-q g-wait">${DU ? 'Its turn.' : ''}<span class="g-dots"><i></i><i></i><i></i></span></p>`;
      const q = KB.qs[GG.q], n = GG.G.log.filter(x => x.q != null).length + 1;
      return `<div class="g-qhead"><span class="ck-k">${DU ? 'Its question ' + n : 'Question ' + n}</span>${DU ? '' : `<button class="ck-b bare sm g-undo" data-act="undo" ${GG.G.log.length ? '' : 'disabled'} aria-label="Undo">${K.icon('undo')}<span>Undo</span></button>`}</div>
        <p class="g-q">${K.esc(M.say(q, GG.who))}</p>
        <div class="g-ans"><button class="ck-b" data-a="1">Probably</button><button class="ck-b" data-a="2">Don\u2019t know</button><button class="ck-b" data-a="3">Probably not</button></div>
        <div class="g-ans2"><button class="ck-b g-yes" data-a="0">${K.icon('check')}Yes</button><button class="ck-b g-no" data-a="4">${K.icon('x')}No</button></div>`;
    }
    function paneGuess() {
      const e = KB.ents[GG.e];
      return `<div class="g-qhead"><span class="ck-k">${DU ? 'Its guess' : 'Guess ' + (GG.guesses + 1) + ' of 3'}</span>${DU ? '' : `<button class="ck-b bare sm g-undo" data-act="undo" aria-label="Undo">${K.icon('undo')}<span>Undo</span></button>`}</div>
        <p class="g-q g-is">Is it \u2026 <b>${K.esc(e.name)}</b>?</p>
        <div class="g-ans2"><button class="ck-b g-yes" data-act="right">${K.icon('check')}Yes</button><button class="ck-b g-no" data-act="wrong">${K.icon('x')}No</button></div>`;
    }
    // ---- the cabinet
    function paneCab() {
      const at = D.state.cab.at, done = Object.keys(D.state.cab.st).length;
      if (!Story) return '<p class="g-say g-small">\u2026</p>';
      if (at >= 85 && D.state.cab.end) { const e = Story.finale.ends[D.state.cab.end]; return `<p class="g-chap"><b>The cabinet is open</b><span>${done} of 84, and the last</span></p><p class="g-say g-small">${D.state.cab.end === 'keep' ? 'Its name stays between the two of you.' : D.state.cab.end === 'rename' ? 'You call it ' + K.esc(D.state.cab.newName) + ' now.' : 'Its name is said, and it is free.'} Tap any drawer to read it again.</p><button class="ck-b g-big" data-act="ending">${K.icon('book')}Read “${K.esc(e.title)}” again</button>`; }
      if (at >= 85) return `<p class="g-chap"><b>The last drawer</b><span>${done} of 84 open</span></p><button class="ck-b go g-big" data-act="finale">Open the last drawer</button>`;
      const d = Game.drawers(Story)[at - 1], o = d.owner;
      return `<p class="g-chap"><b>${o.year} \u00b7 ${K.esc(o.title)}</b><span>${done} of 84 open</span></p>
        <p class="g-rule">${K.esc(o.rule)}</p>
        <button class="ck-b go g-big" data-act="drawer">Open drawer ${at}</button>`;
    }
    // ---- you ask
    function panePlay() {
      if (!PR || !PR.R) return '<p class="g-say g-small">\u2026</p>';
      const R = PR.R, d = PR.D, rows = [];
      R.asked.forEach((a, i) => rows.unshift(knownRow(a, i)));
      const extra = [];
      if (R.rule === 'static') extra.push(`<span class="g-tag">${K.icon('bolt')}${K.plural(R.tunes, 'tuning')} left</span>`);
      if (R.rule === 'rations' && R.sub === 'no') extra.push(`<span class="g-tag">${K.plural(R.maxNo - R.noes, '\u201cno\u201d', '\u201cno\u201ds')} left</span>`);
      if (R.rule === 'rations' && R.sub === 'group') extra.push(`<span class="g-tag">${R.per} per group</span>`);
      if (R.rule === 'pairs') extra.push(`<span class="g-tag">${R.found.length} of 2 found</span>`);
      if (P.diff === 'relaxed' && PR.count != null) extra.push(`<span class="g-tag g-count">${K.num(PR.count)} possible</span>`);
      const title = PR.kind === 'cab' ? 'Drawer ' + PR.no : PR.kind === 'daily' ? 'Daily riddle' : PR.kind === 'duel' ? 'Your turn' : 'Free play';
      const label = PR.kind === 'cab' && d ? `<p class="g-label">\u201c${K.esc(d.label)}\u201d</p>` : PR.kind === 'free' ? `<p class="g-label">${K.esc((TOPICS.find(t => t[0] === PR.topic) || TOPICS[0])[1])}</p>` : '';
      const letter = R.rule === 'mail' ? `<div class="g-letter"><span>${R.letter.length ? K.plural(R.letter.length, 'question') + ' in the letter' : 'A letter holds three questions'}</span><button class="ck-b sm ${R.letter.length ? 'go' : ''}" data-act="send" ${R.letter.length ? '' : 'disabled'}>${K.icon('upload')}Send</button></div>` + (R.letter.length ? '<div class="g-queued">' + R.letter.map(q => `<button class="ck-chip on" data-unq="${q}">${K.esc(M.say(KB.qs[q], PR.who))} ${K.icon('x')}</button>`).join('') + '</div>' : '') : '';
      const sugg = P.diff === 'hard' ? `<button class="ck-chip" data-act="browse">${K.icon('list')}All questions</button>` : (PR.sugg || []).map(q => `<button class="ck-chip" data-ask="${q}">${K.esc(M.say(KB.qs[q], PR.who))}</button>`).join('') + `<button class="ck-chip" data-act="browse">${K.icon('list')}All</button>`;
      return `<div class="g-status"><b>${title}</b><span class="g-left">${PR.kind === 'duel' ? 'you have asked <b>' + R.used + '</b>' + (GG && GG.G ? ', it has asked <b>' + GG.G.log.filter(x => x.q != null).length + '</b>' : '') : '<b>' + Math.max(0, R.left) + '</b> ' + (R.left === 1 ? 'question' : 'questions') + ' left'}</span></div>${label}
        ${extra.length ? '<div class="g-tags">' + extra.join('') + '</div>' : ''}
        <ul class="g-known ck-scroll" aria-label="What you know">${rows.join('') || `<li class="g-none">${R.rule === 'pairs' ? 'Two things lie in this drawer.' : 'Nothing asked yet.'}</li>`}</ul>
        ${letter}
        <div class="ck-chips line g-sugg">${sugg}</div>
        <div class="g-askrow"><button class="g-askbtn" data-act="ask">${K.icon('search')}<span>Ask anything\u2026</span></button><button class="ck-b go g-guessbtn" data-act="guess">Guess</button></div>`;
    }
    function knownRow(a, i) {
      const q = KB.qs[a.q], s = PR.R.shown(a), cls = s === 'yes' || s === 'both' ? 'y' : s === 'no' || s === 'neither' ? 'n' : s === 'static' ? 's' : 'm';
      const act = (PR.R.rule === 'lie' && !a.caught && !a.cleared && (s === 'yes' || s === 'no')) || (a.stat && PR.R.tunes > 0) ? ` data-row="${i}" role="button" tabindex="0"` : '';
      const mark = a.caught ? '<em>caught</em>' : a.cleared ? '<em>true</em>' : a.tuned ? '<em>tuned</em>' : '';
      return `<li class="g-row"${act}><span class="g-rq">${K.esc(M.say(q, PR.who))}</span><span class="g-pill g-${cls}">${PILL[s]}</span>${mark}</li>`;
    }
    function paneFree() {
      return `<p class="g-say">I have something in mind.</p>
        <div class="ck-chips line g-topics" role="radiogroup" aria-label="Topic">${TOPICS.map(([v, l]) => `<button class="ck-chip" data-ftopic="${v}" role="radio" aria-checked="${P.ftopic === v}" aria-pressed="${P.ftopic === v}">${l}</button>`).join('')}</div>
        <div class="g-diffseg"></div>
        <button class="ck-b go g-big" data-act="freego">Find it</button>`;
    }
    function paneDuel() {
      const d = D.state.duel;
      return `<p class="g-say">You think of something. So do I.</p><p class="g-small g-mid">${d.won || d.lost ? 'You ' + d.won + ' \u00b7 it ' + d.lost : 'Turn by turn. Whoever names the other\u2019s first wins.'}</p>
        <div class="g-strseg"></div>
        <button class="ck-b go g-big" data-act="duelgo">I have one</button>`;
    }
    function paneFinale() {
      return `<p class="g-chap"><b>The last drawer</b><span>no label</span></p>
        <p class="g-rule">It opens to a name.</p>
        <div class="g-namerow"><input class="ck-in g-name" placeholder="Its name" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" data-esc="back"><button class="ck-b go" data-act="name">Say it</button></div>`;
    }

    // ======================================================================
    // It guesses
    // ======================================================================
    let thinkNo = 0;
    function genieStart(topic, restore) {
      Fg.want = 'curious'; Snd.smoke();
      GG = { topic, seed: restore ? restore.seed : 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), log: [], guesses: 0, moreUsed: false, q: null, e: null, who: 0, over: false };
      F.coach.done(); bubbleSay(''); go('ask');
      whenReady(kb => {
        GG.G = Game.startGame(kb, { topic, known: D.state.known, common: !!P.common, limit: 20 }, K.rng(GG.seed));
        if (restore) {
          GG.moreUsed = !!restore.moreUsed; if (GG.moreUsed) GG.G.more = 5;
          (restore.log || []).forEach(x => { if (x[0] === 'a') { const q = kb.at(x[1]); if (q != null) { GG.G.answer(q, x[2]); GG.log.push(x); } } else if (x[0] === 'w') { const e = kb.of(x[1]); if (e != null) { GG.G.wrong(e); GG.log.push(x); GG.guesses++; } } });
        }
        genieNext();
      });
    }
    function genieNext() {
      if (!GG || !GG.G) return;
      const my = ++thinkNo; GG.q = null; GG.e = null;
      if (view !== 'ask') go('ask'); else render();
      Fg.want = GG.G.log.length < 3 ? 'curious' : 'count'; Fg.fingers = Math.min(5, Math.max(1, Math.round(GG.G.size > 1000 ? 4 : GG.G.size > 100 ? 3 : GG.G.size > 12 ? 2 : 1)));
      const t0 = Date.now();
      M.slices(GG.G.thinking(), 7).then(r => {
        if (my !== thinkNo || !GG || !F.open) return;
        const wait = Math.max(0, (still ? 0 : 320) - (Date.now() - t0));
        F.later(() => {
          if (my !== thinkNo || !GG) return;
          if (r.lost || (r.guess == null && r.ask == null)) { genieLost(); return; }
          GG.who = Game.whoOf(KB, GG.G);
          if (r.ask != null) { GG.q = r.ask; Fg.want = moodAsk(); go('ask'); Voice.say(M.say(KB.qs[GG.q], GG.who)); }
          else { GG.e = r.guess; GG.p = r.p; Fg.want = 'present'; setShape(KB.ents[r.guess], r.p); Snd.smoke(); go('guess'); Voice.say('Is it ' + KB.ents[r.guess].name + '?'); }
          saveState();
        }, wait);
      });
    }
    function moodAsk() { const t = GG.G.top(1)[0]; return !t ? 'curious' : t.p > 0.6 ? 'sure' : GG.G.log.length > 14 ? 'puzzled' : GG.G.log.length % 4 === 3 ? 'count' : 'curious'; }
    function genieAnswer(a) {
      if (!GG || GG.q == null) return;
      const q = GG.q; GG.G.answer(q, a); GG.log.push(['a', KB.qs[q].tag, a]); Snd.blip(a); F.coach.done();
      Fg.wantGaze = [a <= 1 ? -0.4 : a >= 3 ? 0.4 : 0, 0.3];
      if (a === 2) Fg.want = 'puzzled';
      if (DU) { DU.turn = 'you'; GG.q = null; duelTurn(); return; }
      genieNext();
    }
    function genieUndo() {
      if (!GG || !GG.G || !GG.G.log.length) return;
      ++thinkNo; let x;
      do { x = GG.G.undo(); GG.log.pop(); if (x && x.guess != null) GG.guesses = Math.max(0, GG.guesses - 1); } while (x && x.q == null && GG.G.log.length);
      GG.e = null; shapeOff(); Snd.blip(2);
      if (x && x.q != null) { GG.q = x.q; GG.who = Game.whoOf(KB, GG.G); Fg.want = 'curious'; go('ask'); saveState(); } else genieNext();
    }
    function genieRight() {
      if (!GG || GG.e == null) return;
      const e = GG.e; GG.G.right(e);
      if (DU) { duelEnd('it'); return; }
      const ent = KB.ents[e], qn = GG.G.log.filter(x => x.q != null).length, s = D.state;
      s.stats.won++; s.stats.qs += qn; s.known[ent.id] = (s.known[ent.id] || 0) + 1;
      const was = s.shelf[ent.id]; s.shelf[ent.id] = { name: ent.name, kind: ent.kind, n: (was ? was.n : 0) + 1, q: Math.min(was ? was.q : 99, qn), t: Date.now() };
      D.save(); GG.over = true; const before = was ? was.n : 0; GG = null; P.set('gg', null);
      Fg.want = 'delighted'; Snd.party(); burst();
      const line = pick(Story && Story.genie.won, before);
      const s2 = F.result({ title: 'Found in ' + qn, party: true, html: `<canvas class="g-thing" width="160" height="120" aria-hidden="true"></canvas><p class="g-name1">${K.esc(cap(ent.name))}</p><p class="g-line">${K.esc(line)}</p>`,
        rows: [['Questions', qn], ['Guessed before', before ? K.plural(before, 'time') : 'never']], buttons: [{ label: 'Shelf', icon: 'layers', run: () => { shelf(); } }, { label: 'Again', go: true, icon: 'restart' }], closed: () => { go('think'); } });
      thingInto(s2.q('canvas'), ent);
      shapeOff();
    }
    function genieWrong() {
      if (!GG || GG.e == null) return;
      const e = GG.e; GG.G.wrong(e); GG.log.push(['w', KB.ents[e].id]); GG.guesses++; GG.e = null; shapeOff(); Snd.say('no');
      Fg.want = 'puzzled';
      if (DU) { DU.turn = 'you'; duelTurn(); return; }
      if (GG.guesses >= 3) { genieLost(); return; }
      if (GG.G.left <= 0) {
        if (GG.moreUsed) { genieLost(); return; }
        F.sheet({ mid: true, title: 'Five more?', html: '<p class="ck-p">That was the twentieth. Five more questions, and I\u2019ll find it.</p>', buttons: [{ label: 'No, I won', run: () => { genieLost(); } }, { label: 'Five more', go: true, run: () => { GG.moreUsed = true; GG.G.more = 5; genieNext(); } }] });
        return;
      }
      genieNext();
    }
    // It lost: what was it? Known: where it went wrong. Unknown: teach it.
    function genieLost() {
      if (!GG) return;
      const G = GG.G, s = D.state; s.stats.lost++; D.save(); Fg.want = 'sad'; GG.over = true; P.set('gg', null);
      const best = G.top(1)[0];
      const sh = F.sheet({ title: 'You won. What was it?', html: `<input class="ck-in g-find" placeholder="Its name" autocomplete="off" spellcheck="false" data-esc="back"><div class="g-found ck-list"></div>`,
        buttons: [{ label: 'Something it doesn\u2019t know', icon: 'plus', run: () => { teachSheet(G, sh.q('.g-find').value, best ? best.e : null); } }], closed: how => { if (!how) { GG = null; go('think'); } } });
      const inp = sh.q('.g-find'), out = sh.q('.g-found');
      const list = () => { const ids = inp.value.trim() ? M.findName(KB, inp.value, 6) : []; out.innerHTML = ids.map(i => `<button class="ck-row" data-e="${i}"><span class="main"><span>${K.esc(cap(KB.ents[i].name))}</span><span class="sub">${KIND_WORD[KB.ents[i].kind] || ''}</span></span>${K.icon('next')}</button>`).join(''); };
      inp.addEventListener('input', list);
      out.addEventListener('click', ev => { const b = ev.target.closest('[data-e]'); if (!b) return; const e = +b.dataset.e; sh.close('picked'); strayed(G, e); });
      if (!F.touch) inp.focus();
    }
    function strayed(G, e) {
      const ent = KB.ents[e], s = D.state; s.known[ent.id] = (s.known[ent.id] || 0) + 1; const h = s.hard[ent.id]; s.hard[ent.id] = { name: ent.name, n: (h ? h.n : 0) + 1, q: G.log.length }; D.save();
      const bad = G.against(e).slice(0, 8), word = v => (v === M.YES ? 'Yes' : v === M.PART ? 'Sometimes' : v === M.OPEN ? 'Can\u2019t say' : 'No');
      const html = bad.length ? `<p class="ck-p">${K.esc(cap(ent.name))}. These led me astray:</p><div class="g-astray">` + bad.map((x, k) => `<div class="g-ast" data-k="${k}"><p>${K.esc(M.say(KB.qs[x.q], Game.whoOf(KB, G)))}</p><div class="g-astrow"><span>You: <b>${ANSW[x.a]}</b></span><span>I believed: <b>${word(KB.val(e, x.q))}</b></span></div><div class="ck-seg g-who" role="radiogroup"><button type="button" role="radio" aria-checked="false" data-w="me">I was wrong</button><button type="button" role="radio" aria-checked="false" data-w="it">You were wrong</button></div></div>`).join('') + '</div>'
        : `<p class="ck-p">${K.esc(cap(ent.name))}. Nothing you said spoke against it; I simply ran out of questions. I\u2019ll think of it sooner next time.</p>`;
      const sh = F.sheet({ title: 'It was ' + ent.name, html, buttons: [{ label: 'Done', go: true, run: () => {
        sh.qa('.g-ast').forEach(n => { const k = +n.dataset.k, w = n.querySelector('[aria-checked="true"]'); if (w && w.dataset.w === 'it') { const x = bad[k]; Game.fix(D.state.own, ent.id, KB.qs[x.q].tag, x.a <= 1); } });
        D.save(); relearn();
      } }], closed: () => { GG = null; go('think'); } });
      sh.body.addEventListener('click', ev => { const b = ev.target.closest('[data-w]'); if (!b) return; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === b))); });
    }
    // Teaching: name, kind, one telling question, five quick ones
    function teachSheet(G, typed, other) {
      const o = other != null ? KB.ents[other] : null, kinds = ['animal', 'plant', 'food', 'thing', 'place', 'person', 'character', 'idea', 'work'];
      const st = { name: String(typed || '').trim(), kind: o ? o.kind : 'thing', mine: null, theirs: null, text: '', quick: {}, k: 0 };
      const cand = G.top(160).map(x => x.e), asked = new Set(G.log.filter(x => x.q != null).map(x => x.q));
      const quick = M.run(Game.ranking(KB, { can: q => !asked.has(q) && !KB.qs[q].late && !KB.qs[q].own, asked: [] }, cand)).slice(0, 5).map(x => x.q);
      let sh = null;
      const step1 = () => `<label class="ck-field"><span class="ck-k">Its name</span><input class="ck-in g-tname" value="${K.esc(st.name)}" placeholder="a lighthouse, Marie Curie \u2026" maxlength="60" autocomplete="off"></label>
        <div class="ck-field"><span class="ck-k">It is</span><div class="ck-chips g-kinds">${kinds.map(k => `<button class="ck-chip" data-kind="${k}" aria-pressed="${st.kind === k}">${KIND_WORD[k]}</button>`).join('')}</div></div>
        ${o ? `<label class="ck-field"><span class="ck-k">A question that tells it from ${K.esc(o.name)}</span><input class="ck-in g-tq" value="${K.esc(st.text)}" placeholder="Does it \u2026?" maxlength="120" autocomplete="off"></label>
        <div class="g-tans"><span>${'Yours'}</span><div class="ck-seg" data-who="mine"><button type="button" role="radio" aria-checked="${st.mine === true}" data-v="1">Yes</button><button type="button" role="radio" aria-checked="${st.mine === false}" data-v="0">No</button></div></div>
        <div class="g-tans"><span>${K.esc(cap(M.strip(o.name)))}</span><div class="ck-seg" data-who="theirs"><button type="button" role="radio" aria-checked="${st.theirs === true}" data-v="1">Yes</button><button type="button" role="radio" aria-checked="${st.theirs === false}" data-v="0">No</button></div></div>` : ''}`;
      const step2 = () => { const q = quick[st.k]; return q == null ? '<p class="ck-p">That is all.</p>' : `<p class="ck-k">Quick one, ${st.k + 1} of ${quick.length}</p><p class="g-q">${K.esc(M.say(KB.qs[q], ['person', 'character'].includes(st.kind) ? 1 : 0))}</p><div class="ck-btns"><button class="ck-b" data-quick="0">Yes</button><button class="ck-b" data-quick="4">No</button><button class="ck-b bare" data-quick="2">Skip</button></div>`; };
      const finish = () => {
        if (!st.name) return;
        const more = {}; Object.keys(st.quick).forEach(t => { more[t] = st.quick[t]; });
        Game.teach(D.state.own, KB, { name: st.name, kind: st.kind, answers: GG && GG.log ? GG.log.filter(x => x[0] === 'a').map(x => [x[1], x[2]]) : [], more, ask: o && st.text.length > 3 && st.mine != null ? { text: st.text.replace(/\s*\??$/, '?'), mine: st.mine, other: o.id, theirs: st.theirs == null ? !st.mine : st.theirs } : null });
        D.save(); relearn(); F.snack('It knows ' + st.name + ' now', 'Undo', () => { D.state.own.things = D.state.own.things.filter(t => t.id !== M.slug(st.name)); D.save(); relearn(); });
        Fg.want = 'delighted';
      };
      sh = F.sheet({ title: 'Teach it', html: '<div class="g-teach">' + step1() + '</div>', buttons: [{ label: 'Next', go: true, run: s => {
        const v = s.q('.g-tname'); if (v) { st.name = v.value.trim(); const t = s.q('.g-tq'); if (t) st.text = t.value.trim(); }
        if (!st.name) { s.q('.g-tname').focus(); return false; }
        if (st.k >= quick.length || s.q('.g-quickdone')) { finish(); return true; }
        s.q('.g-teach').innerHTML = step2(); s.q('.g-teach').classList.add('g-quickstep'); s.el.querySelector('.ck-sheet-foot .go span').textContent = 'Save'; return false;
      } }], closed: () => { GG = null; go('think'); } });
      sh.body.addEventListener('click', ev => {
        const k = ev.target.closest('[data-kind]'); if (k) { st.kind = k.dataset.kind; sh.qa('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b === k))); return; }
        const v = ev.target.closest('[data-v]'); if (v) { st[v.parentNode.dataset.who] = v.dataset.v === '1'; v.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b === v))); return; }
        const qb = ev.target.closest('[data-quick]'); if (qb) { const q = quick[st.k], a = +qb.dataset.quick; if (a !== 2) st.quick[KB.qs[q].tag] = a === 0 ? M.YES : M.NO; st.k++; if (st.k >= quick.length) { finish(); sh.close('done'); } else sh.q('.g-teach').innerHTML = step2(); }
      });
    }
    function relearn() { needKB(D.state.own).then(() => {}); }

    // ======================================================================
    // You guess: a drawer, the daily, free play
    // ======================================================================
    function roundStart(kind, arg, restore) {
      const my = { kind, no: kind === 'cab' ? arg : 0, day: kind === 'daily' ? today : '', topic: kind === 'free' ? arg : '', seed: restore ? restore.seed : kind + ':' + (kind === 'daily' ? today : Date.now().toString(36)), R: null, sugg: [], count: null, who: 0, par: null };
      PR = my; DU = kind === 'duel' ? DU : null; go('play'); bubbleSay('');
      whenReady(kb => {
        if (PR !== my) return;
        let spec, lim;
        if (kind === 'cab') {
          if (!Story) { needStory().then(() => roundStart(kind, arg, restore)); return; }
          const x = Game.drawerSpec(kb, Story, arg, P.diff);
          if (!x || x.missing) { F.snack('This drawer is stuck. Its thing is not known yet.'); PR = null; go('cab'); return; }
          spec = x.spec; lim = x.lim; my.D = x.D; my.ch = x.D.ch;
        } else if (kind === 'daily') {
          const e = Game.dailyThing(kb, today); if (e == null) return; spec = { rule: 'plain', ids: [e], seed: 'daily:' + today }; lim = Game.limits('plain', 'normal');
        } else if (kind === 'free') {
          const e = Game.freeThing(kb, arg, !!P.common, my.seed); if (e == null) return; spec = { rule: 'plain', ids: [e], seed: my.seed }; lim = Game.limits('plain', P.diff);
        } else if (kind === 'duel') { spec = { rule: 'plain', ids: [DU.mine], seed: my.seed }; lim = { limit: 40, tunes: 0, per: 99, noes: 0 }; }
        my.spec = spec; my.lim = lim; my.R = Game.round(kb, spec, lim);
        if (restore && restore.log) my.R.replay(restore.log);
        if (kind === 'cab' && !restore && my.R.asked.length === 0) Snd.drawer();
        Fg.want = 'smug'; render(); afterAsk(null, true);
        if (kind === 'cab') parOf(my);
        coachRule();
      });
    }
    function coachRule() {
      if (!PR || !PR.R) return;
      const r = PR.R.rule;
      if (PR.kind === 'cab' && PR.no === 1) F.coach('Type a few words, or tap a question below', 'ask');
      else if (r === 'lie') F.coach('Tap an answer you think was a lie', 'lie');
      else if (r === 'static') F.coach('Tap a crackling answer to tune it in', 'static');
      else if (r === 'mail') F.coach('Pick three questions, then send the letter', 'mail');
      else if (r === 'pairs') F.coach('Two things: name both to open it', 'pairs');
    }
    function doAsk(q) {
      if (!PR || !PR.R || PR.R.over || q == null) return;
      if (DU && DU.turn !== 'you') return;
      const R = PR.R;
      if (!R.can(q)) { if (R.groupLeft(q) <= 0) F.flash('That group is used up'); return; }
      const a = R.ask(q); F.coach.done();
      if (!a) return;
      if (a.queued) { Snd.blip(1); render(); saveState(); if (a.queued >= 3 || R.letter.length >= R.left) F.later(() => doSend(), 280); return; }
      afterAsk([a]);
    }
    function doSend() { if (!PR || !PR.R || !PR.R.letter.length) return; Snd.noise(1800, 900, 0.25, 0.05); const out = PR.R.send(); afterAsk(out); }
    // what follows an answer: the words, the face, what is still possible, the end
    function afterAsk(list, quiet) {
      const R = PR.R;
      if (list && list.length) {
        const last = list[list.length - 1], s = R.shown(last), words = list.length > 1 ? list.map(a => SAYS[R.shown(a)].replace('.', '')).join(', ') + '.' : SAYS[s];
        Snd.say(s); bubbleSay(words + remark(s, last), true); Voice.say(words);
        if (s === 'yes' || s === 'both') Fg.want = 'sure'; else if (s === 'no' || s === 'neither') Fg.want = 'smug'; else Fg.want = s === 'static' ? 'caught' : 'puzzled';
        if (DU) { render(); F.later(() => { if (DU) { DU.turn = 'it'; duelTurn(); } }, still ? 0 : 900); saveState(); return; }
      }
      if (R.over) { roundEnd(); return; }
      const my = PR;
      F.later(() => {
        if (PR !== my) return;
        const cand = R.possible(); my.count = cand.length; my.who = whoFor(cand);
        if (P.diff !== 'hard') {
          const go2 = R.rule === 'pairs' && R.found.length === 0 ? Game.ranking(KB, R, cand, { pairs: true }) : Game.ranking(KB, R, cand);
          M.slices(go2, 6).then(list2 => {
            if (PR !== my) return;
            const rnd = K.rng(my.seed + ':' + R.asked.length);
            if (P.diff === 'relaxed') my.sugg = list2.slice(0, 4).map(x => x.q);
            else { const pool = list2.slice(0, 40).filter(x => x.g > list2[0].g * 0.35); my.sugg = rnd.shuffle(pool.slice()).slice(0, 3).map(x => x.q); }
            my.rank = list2;
            if (view === 'play') render();
          });
        } else if (view === 'play') render();
        if (cand.length <= 3 && R.asked.length > 2) Fg.want = 'caught'; else if (cand.length <= 25 && R.asked.length > 2) Fg.want = 'puzzled';
      }, quiet ? 0 : 30);
      render(); saveState();
    }
    const whoFor = cand => { if (!cand.length) return 0; let s = 0; cand.forEach(i => { if (KB.ents[i].kind === 'person' || KB.ents[i].kind === 'character') s++; }); return s / cand.length > 0.6 ? 1 : 0; };
    function remark(s, a) {
      if (!P.remarks || !Story || !Story.genie) return '';
      const G2 = Story.genie, r = K.rng((PR ? PR.seed : '') + ':rm:' + (PR ? PR.R.asked.length : 0));
      if (r() > 0.34) return '';
      let pool = (G2.say[s] || []).slice();
      if (PR && PR.kind === 'cab' && Story.owners[PR.ch] && Story.owners[PR.ch].remarks) pool = pool.concat(Story.owners[PR.ch].remarks);
      return pool.length ? ' ' + r.pick(pool) : '';
    }
    function doGuess(e) {
      if (!PR || !PR.R || PR.R.over) return;
      if (DU && DU.turn !== 'you') return;
      const R = PR.R, r = R.guess(e), name = KB.ents[e].name;
      F.coach.done();
      if (r === 'won' || r === 'found') {
        if (DU) { duelEnd('you'); return; }
        if (r === 'found') { Snd.say('yes'); bubbleSay('Yes. ' + cap(name) + ' is one of them.', true); Fg.want = 'caught'; afterAsk(null); return; }
        roundEnd(); return;
      }
      Snd.say('no'); Fg.want = 'smug';
      bubbleSay(r === 'slipped' ? 'No. Not anymore.' : 'No. Not ' + name + '.', true);
      if (DU) { render(); F.later(() => { if (DU) { DU.turn = 'it'; duelTurn(); } }, still ? 0 : 900); saveState(); return; }
      afterAsk(null);
    }
    function doTune(i) { if (!PR) return; const a = PR.R.tune(i); if (!a) return; Snd.noise(800, 3000, 0.35, 0.04); Snd.say(a.say); bubbleSay('\u2026' + SAYS[a.say], true); afterAsk(null); }
    function doAccuse(i) {
      if (!PR) return; const r = PR.R.accuse(i); if (r == null) return;
      if (r) { Snd.party(); bubbleSay('Caught. That one was the lie. You get the question back.', true); Fg.want = 'caught'; }
      else { Snd.say('no'); bubbleSay('That one was true. It cost you a question.', true); Fg.want = 'smug'; }
      afterAsk(null);
    }
    // the par of a drawer: how many the engine itself needs (measured in slices, kept)
    function parOf(my) {
      const key = 'par:' + my.no + ':' + P.diff + ':' + KB.N, kept = P[key];
      if (kept) { my.par = kept; return; }
      const R2 = Game.round(KB, my.spec, my.lim);
      M.slices(Game.asking(KB, R2, K.rng('par')), 5).then(() => { const par = Math.max(R2.won ? R2.used : my.lim.limit - 3, Math.round(my.lim.limit * 0.45)); my.par = par; P.set(key, par); });   // at least about half: the engine knows more than a player can
    }
    function roundEnd() {
      const R = PR.R, my = PR, s = D.state;
      saveState();
      if (my.kind === 'cab') {
        if (R.won) {
          const par = my.par || Math.round(R.limit * 0.6), st = Game.stars(R.used, par), first = !s.cab.st[my.no];
          s.cab.st[my.no] = Math.max(s.cab.st[my.no] || 0, st); if (my.no >= s.cab.at) s.cab.at = my.no + 1; D.save();
          Fg.want = 'delighted'; look.open = 0; Snd.drawer(); F.later(() => Snd.party(), 350); burst();
          F.tween(700, k => { look.open = k; wake(); });
          F.later(() => foundSheet(my, st, first), still ? 0 : 750);
        } else {
          Fg.want = 'smug'; Snd.say('no');
          F.sheet({ mid: true, title: 'The drawer stays shut', html: `<p class="ck-p">${R.asked.some(a => a.last) ? 'Out of \u201cno\u201ds.' : 'Out of questions.'} It will wait.</p>`, buttons: [{ label: 'Cabinet', run: () => { PR = null; P.set('pr', null); go('cab'); } }, { label: 'Try again', go: true, run: () => { roundStart('cab', my.no); } }] });
        }
        return;
      }
      if (my.kind === 'daily') {
        const was = s.days[today]; s.days[today] = { q: R.used, won: R.won || !!(was && was.won) }; D.save();
        K.daily(ID, R.won ? R.used + ' questions' : 'X', R.won ? {} : { failed: true });
      } else if (my.kind === 'free') { s.free[R.won ? 'won' : 'lost']++; D.save(); }
      const e = R.ids[0], ent = KB.ents[e];
      if (R.won) { Fg.want = 'delighted'; Snd.party(); burst(); } else { Fg.want = 'smug'; }
      const sh = F.result({ title: R.won ? 'Found in ' + R.used : 'It was ' + ent.name, party: R.won, html: `<canvas class="g-thing" width="160" height="120" aria-hidden="true"></canvas>${R.won ? '<p class="g-name1">' + K.esc(cap(ent.name)) + '</p>' : ''}`,
        rows: my.kind === 'daily' ? [['Questions', R.won ? R.used : '\u2013'], ['Streak', K.plural(K.streak(Object.fromEntries(Object.entries(s.days).filter(x => x[1].won).map(x => [x[0], 1])), today).cur, 'day')]] : [['Questions', R.used], ['Possible at the end', PR.count != null ? K.num(PR.count) : '\u2013']],
        buttons: my.kind === 'daily' ? [{ label: 'Share', icon: 'share', run: () => { K.share({ text: '20 Questions Genie, daily ' + today + ': ' + (R.won ? 'found in ' + R.used : 'not found') }); return false; } }, { label: 'Done', go: true }] : [{ label: 'Done' }, { label: 'Another', go: true, run: () => { F.later(() => roundStart('free', my.topic), 10); } }],
        closed: () => { if (PR === my) { PR = null; P.set('pr', null); go(my.kind === 'free' ? 'free' : 'think'); } } });
      thingInto(sh.q('canvas'), ent);
    }
    function foundSheet(my, st, first) {
      const d = my.D, o = d.owner, R = my.R, moved = R.rule === 'moving' && my.spec.keep != null && R.ids[0] !== my.spec.keep, things = R.ids.map(e => KB.ents[e]).concat(moved ? [KB.ents[my.spec.keep]] : []);
      const notes = (d.note || '').split('\n\n');
      const html = `<div class="g-found2">${things.map(() => '<canvas class="g-thing" width="160" height="120" aria-hidden="true"></canvas>').join('')}</div>
        <p class="g-name1">${moved ? K.esc(cap(things[0].name)) : things.map(t => K.esc(cap(t.name))).join(' & ')}</p>${moved ? '<p class="g-line">It had slipped into ' + K.esc(things[0].name) + '. What Nora left in the drawer is ' + K.esc(things[1].name) + '.</p>' : ''}
        <div class="g-note g-form-${o.form || 'note'}">${notes.map(p => '<p>' + K.esc(p) + '</p>').join('')}<p class="g-sign">\u2014 ${K.esc(d.sign || o.sign || o.name)}</p></div>`;
      const last = d.k === 11, sh = F.result({ title: 'Drawer ' + my.no, stars: st, html, rows: [['Questions', R.used], ['Par', my.par || '\u2013']],
        buttons: [{ label: 'Cabinet', icon: 'grid', run: () => { PR = null; P.set('pr', null); go('cab'); } }, { label: last ? 'Read on' : 'Next drawer', go: true, run: () => { PR = null; P.set('pr', null); if (last) chapterEnd(d.ch); else openDrawer(my.no + 1); } }],
        closed: how => { if (!how && PR === my) { PR = null; P.set('pr', null); go('cab'); } } });
      sh.qa('canvas').forEach((c, i) => thingInto(c, things[i]));
      Voice.say(d.note || '');
      if (first) { D.state.cab.read['d' + my.no] = 1; D.save(); }
    }
    // story pages: one sheet, page after page
    function pages(title, list, done, o) {
      list = (list || []).filter(Boolean); if (!list.length) { if (done) done(); return; }
      let i = 0;
      const show = p => `<div class="g-page g-form-${(o && o.form) || p.form || 'note'}">${(p.head ? '<p class="g-phead">' + K.esc(p.head) + '</p>' : '') + String(p.text || p).split('\n\n').map(x => '<p>' + K.esc(x) + '</p>').join('') + (p.sign ? '<p class="g-sign">\u2014 ' + K.esc(p.sign) + '</p>' : '')}</div>`;
      const sh = F.sheet({ title, html: show(list[0]), buttons: [{ label: list.length > 1 ? 'On' : 'Close', go: true, run: s => { i++; if (i >= list.length) return true; s.body.innerHTML = show(list[i]); s.body.scrollTop = 0; Voice.say(list[i].text || list[i]); if (i === list.length - 1) s.el.querySelector('.ck-sheet-foot .go span').textContent = 'Close'; return false; } }], closed: () => { Voice.stop(); if (done) done(); } });
      Voice.say(list[0].text || list[0]);
      return sh;
    }
    function openDrawer(no) {
      if (!Story) { needStory().then(() => openDrawer(no)); return; }
      if (no >= 85) { go('finale'); return; }
      if (no > D.state.cab.at) return;
      const d = Game.drawers(Story)[no - 1], o = d.owner, s = D.state;
      const begin = () => { roundStart('cab', no); };
      if (!s.cab.read.prologue) { s.cab.read.prologue = 1; D.save(); pages('The lamp', Story.prologue, () => openDrawer(no)); return; }
      if (d.k === 0 && !s.cab.read['i' + d.ch]) { s.cab.read['i' + d.ch] = 1; D.save(); Snd.theme(d.ch); pages(o.year + ' \u00b7 ' + o.title, o.intro, begin, { form: o.form }); return; }
      begin();
    }
    function chapterEnd(ch) {
      const o = Story.owners[ch], s = D.state; s.cab.read['o' + ch] = 1; D.save(); Snd.theme(ch);
      pages(o.year + ' \u00b7 The third wish', o.outro, () => { if (ch < 6) openDrawer(ch * 12 + 13); else go('finale'); }, { form: o.form });
    }
    function sayName() {
      const inp = pane.querySelector('.g-name'), v = inp ? inp.value : '';
      if (!v.trim()) { if (inp) inp.focus(); return; }
      if (!Game.nameOk(v)) { Fg.want = 'sad'; Snd.say('no'); bubbleSay(pick(Story.finale.wrong, K.hash(v)), true); return; }
      Fg.want = 'caught'; Snd.party(); burst(); look.open = 0; F.tween(900, k => { look.open = k; wake(); });
      F.later(() => pages('Its name', Story.finale.said, endings), still ? 0 : 900);
    }
    function endings() {
      const sh = F.sheet({ mid: true, stay: true, title: 'What will you do with it?', html: '<div class="g-ends">' + Story.finale.choices.map(c => `<button class="ck-b g-end" data-end="${c.id}"><b>${K.esc(c.label)}</b><span>${K.esc(c.sub)}</span></button>`).join('') + '</div>' });
      sh.body.addEventListener('click', ev => {
        const b = ev.target.closest('[data-end]'); if (!b) return; const id = b.dataset.end;
        if (id === 'rename') { sh.body.innerHTML = '<label class="ck-field"><span class="ck-k">A new name</span><input class="ck-in g-newname" maxlength="20" autocomplete="off"></label><button class="ck-b go" data-end="named">Give it</button>'; if (!F.touch) sh.q('.g-newname').focus(); return; }
        if (id === 'named') { const n = (sh.q('.g-newname').value || '').trim().replace(/\s+/g, ' ').slice(0, 20); if (!n) return; D.state.cab.newName = n; }
        const end = id === 'named' ? 'rename' : id; sh.close('end'); bubbleSay('');
        D.state.cab.end = end; D.state.cab.endT = Date.now(); D.state.cab.at = 85; D.save();
        if (end === 'free') { P.set('gone', Date.now()); look.leave = 0; F.tween(2400, k => { look.leave = k; wake(); }); }
        const title = F.panel.querySelector('.cade-panel-title'); if (title) title.textContent = '\u{1F9DE} ' + nameNow();
        pages(Story.finale.ends[end].title, Story.finale.ends[end].pages.map(p => ({ text: String(p).replace(/\{name\}/g, D.state.cab.newName || 'you') })), () => { go(end === 'free' ? 'think' : 'cab'); if (end !== 'free') Fg.want = 'delighted'; });
      });
    }

    // ======================================================================
    // Duel: turn by turn
    // ======================================================================
    function duelStart() {
      whenReady(kb => {
        const st = P.strength, rnd = K.rng('duel:' + Date.now()), list = kb.ents.map((e, i) => i).filter(i => !kb.ents[i].own && (st === 'easy' ? kb.ents[i].pop >= 5 : st === 'hard' ? kb.ents[i].pop === 3 : kb.ents[i].pop >= 4));
        DU = { strength: st, mine: list[rnd.int(list.length)], turn: 'it', seed: 'd' + Date.now().toString(36) };
        GG = { topic: 'all', seed: DU.seed, log: [], guesses: 0, moreUsed: true, q: null, e: null, who: 0, over: false };
        GG.G = Game.startGame(kb, { topic: 'all', limit: 40 }, K.rng(DU.seed));
        roundStart('duel'); duelTurn();
      });
    }
    function duelTurn() {
      if (!DU) return;
      if (DU.turn === 'you') { view = 'play'; bubbleSay('Your turn.', true); Fg.want = 'smug'; render(); saveState(); return; }
      if (GG.G.left <= 0 && PR.R.left <= 0) { duelEnd('none'); return; }
      const my = ++thinkNo; GG.q = null; GG.e = null; view = 'ask'; render();
      M.slices(GG.G.thinking(), 7).then(r => {
        if (my !== thinkNo || !DU) return;
        F.later(() => {
          if (my !== thinkNo || !DU) return;
          GG.who = Game.whoOf(KB, GG.G);
          if (r.guess != null && (DU.strength !== 'easy' || r.p > 0.9 || GG.G.left <= 1)) { GG.e = r.guess; Fg.want = 'present'; setShape(KB.ents[r.guess], r.p); view = 'guess'; render(); return; }
          let q = r.ask;
          if (q == null || (DU.strength === 'easy' && K.rng(DU.seed + GG.G.log.length)() < 0.5)) {     // a gentle opponent asks what comes to mind
            let best = 0; const cand = []; for (let k = 0; k < KB.qs.length; k++) { if (GG.G.log.some(x => x.q === k) || KB.qs[k].late) continue; const g = GG.G.gain(k); if (g > best) best = g; cand.push([g, k]); }
            const ok = cand.filter(x => x[0] >= best * 0.45); if (ok.length) q = ok[K.rng(DU.seed + ':' + GG.G.log.length).int(ok.length)][1];
          }
          if (q == null) { duelEnd('none'); return; }
          GG.q = q; Fg.want = 'curious'; view = 'ask'; render(); Voice.say(M.say(KB.qs[q], GG.who)); saveState();
        }, still ? 0 : 450);
      });
    }
    function duelEnd(who) {
      const s = D.state, mine = KB.ents[DU.mine];
      if (who === 'you') { s.duel.won++; Snd.party(); burst(); Fg.want = 'caught'; } else if (who === 'it') { s.duel.lost++; Fg.want = 'delighted'; Snd.party(); }
      D.save(); const was = DU; DU = null; GG = null; PR = null; P.set('du', null); P.set('pr', null); P.set('gg', null); shapeOff();
      const sh = F.result({ title: who === 'you' ? 'You named it first' : who === 'it' ? 'It named yours first' : 'Nobody named it', party: who === 'you', html: `<canvas class="g-thing" width="160" height="120" aria-hidden="true"></canvas><p class="g-line">It had ${K.esc(mine.name)} in mind.</p>`, rows: [['You', s.duel.won], ['It', s.duel.lost]], buttons: [{ label: 'Done' }, { label: 'Again', go: true, run: () => { F.later(duelStart, 10); } }], closed: () => { if (!DU) go('duel'); } });
      thingInto(sh.q('canvas'), mine);
      void was;
    }

    // ======================================================================
    // Sheets: asking, guessing, settings, journal, shelf, taught, statistics
    // ======================================================================
    function askSheet(browse) {
      if (!PR || !PR.R || PR.R.over) return;
      const R = PR.R, rank = new Map((PR.rank || []).map((x, i) => [x.q, i]));
      const sh = F.sheet({ title: R.rule === 'mail' ? 'Questions for the letter' : 'Ask', full: true, cls: 'g-asksheet', html: `<input class="ck-in g-askin" placeholder="Ask anything\u2026 (a few words)" autocomplete="off" spellcheck="false" enterkeyhint="search" data-esc="back"><div class="g-asklist"></div>` });
      const inp = sh.q('.g-askin'), out = sh.q('.g-asklist');
      const row = q => { const ok = R.can(q), dull = P.diff === 'relaxed' && PR.rank && !rank.has(q); const asked = R.asked.find(a => a.q === q); return `<button class="g-arow${dull ? ' dull' : ''}" data-q="${q}" ${ok ? '' : 'disabled'}><span>${K.esc(M.say(KB.qs[q], PR.who))}</span>${asked ? '<em>' + PILL[R.shown(asked)] + '</em>' : R.letter.includes(q) ? '<em>in the letter</em>' : R.groupLeft(q) <= 0 ? '<em>used up</em>' : ''}</button>`; };
      const groups = () => {
        const by = new Map(); KB.qs.forEach((q, i) => { if (q.late && R.asked.length < 10) return; const g = q.group || 'More'; if (!by.has(g)) by.set(g, []); by.get(g).push(i); });
        const score = list => { let b = 1e9; list.forEach(q => { if (rank.has(q)) b = Math.min(b, rank.get(q)); }); return b; };
        const order = [...by.entries()].sort((a, b) => (P.diff === 'hard' ? 0 : score(a[1]) - score(b[1])));
        const top = P.diff !== 'hard' && PR.sugg && PR.sugg.length ? `<p class="ck-k">Suggested</p><div class="g-sugrows">${PR.sugg.map(row).join('')}</div>` : '';
        return top + order.map(([g, list], gi) => `<details class="g-group"${gi < (P.diff === 'hard' ? 0 : 2) ? ' open' : ''}><summary><span>${K.esc(g)}</span><em>${list.filter(q => R.asked.some(a => a.q === q)).length ? K.icon('check') : ''}${list.length}</em></summary>${list.map(row).join('')}</details>`).join('');
      };
      const fill = () => { const t = inp.value.trim(); out.innerHTML = t ? (M.findAsk(KB, t, 8).map(row).join('') || '<p class="g-none">No question with these words. Try fewer, or other ones.</p>') : groups(); };
      fill(); inp.addEventListener('input', fill);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = out.querySelector('[data-q]:not([disabled])'); if (b) b.click(); } });
      out.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b || b.disabled) return; const q = +b.dataset.q; if (R.rule === 'mail') { doAsk(q); if (!PR || !PR.R || !PR.R.letter.length || PR.R.letter.length >= 3) sh.close('asked'); else { inp.value = ''; fill(); } return; } sh.close('asked'); doAsk(q); });
      if (!browse) inp.focus();                      // in the tap itself: a phone opens its keyboard only then
    }
    function guessSheet() {
      if (!PR || !PR.R || PR.R.over) return;
      const R = PR.R;
      const sh = F.sheet({ title: R.rule === 'pairs' ? 'Name one of them' : 'Your guess', html: `<input class="ck-in g-gin" placeholder="Its name" autocomplete="off" spellcheck="false" data-esc="back"><div class="g-glist ck-list"></div><p class="g-small g-mid">A wrong guess costs a question.</p>` });
      const inp = sh.q('.g-gin'), out = sh.q('.g-glist');
      const fill = () => { const t = inp.value.trim(), ids = t ? M.findName(KB, t, 7) : []; out.innerHTML = ids.map(i => `<button class="ck-row" data-e="${i}" ${R.wrong.includes(i) || R.found.includes(i) ? 'disabled' : ''}><span class="main"><span>${K.esc(cap(KB.ents[i].name))}</span><span class="sub">${KIND_WORD[KB.ents[i].kind] || ''}${KB.ents[i].also && KB.ents[i].also.length ? ' \u00b7 ' + K.esc(KB.ents[i].also.slice(0, 2).join(', ')) : ''}</span></span>${K.icon('next')}</button>`).join(''); };
      inp.addEventListener('input', fill);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = out.querySelector('[data-e]:not([disabled])'); if (b) b.click(); } });
      out.addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (!b || b.disabled) return; sh.close('guessed'); doGuess(+b.dataset.e); });
      inp.focus();
    }
    function settings() {
      const box = K.el('div', { class: 'g-set' });
      const add = n => box.append(n), tg = (label, v, fn) => add(K.toggle({ label, value: v, onChange: fn }));
      add(K.el('p', { class: 'ck-k' }, 'When you ask')); add(diffSeg());
      tg('Sound', F.soundOn, on => { F.setSound(on); Snd.on = on; pad.set(on && !!P.music, tint()); });
      tg('Music', !!P.music, on => { P.set('music', on ? 1 : 0); pad.set(on && F.soundOn, tint()); });
      tg('Read aloud', !!P.speak, on => { P.set('speak', on ? 1 : 0); Voice.on = on; if (on) Voice.say('I will read to you.'); else Voice.stop(); });
      tg('Well-known things only', !!P.common, on => P.set('common', on ? 1 : 0));
      tg('Its remarks', !!P.remarks, on => P.set('remarks', on ? 1 : 0));
      add(K.el('p', { class: 'ck-k' }, 'Start over'));
      const b1 = K.el('button', { type: 'button', class: 'ck-b no full', onclick: () => { F.confirm({ title: 'Start the story over?', text: 'All drawers close again and the journal empties. What it learned stays.', ok: 'Start over', no: true }).then(y => { if (!y) return; D.state.cab = { st: {}, at: 1, end: '', endT: Date.now(), newName: '', read: {} }; D.save(); P.set('gone', 0); F.unsheet(); go('cab'); }); } }, 'The story');
      const b2 = K.el('button', { type: 'button', class: 'ck-b no full', onclick: () => { F.confirm({ title: 'Forget what it learned?', text: 'Everything you taught it and every correction goes.', ok: 'Forget', no: true }).then(y => { if (!y) return; const gone = {}; D.state.own.things.concat(D.state.own.asks).forEach(t => { gone[t.id] = Date.now(); }); D.state.own = { things: [], asks: [], fixes: {}, gone }; D.state.known = {}; D.save(); relearn(); F.unsheet(); }); } }, 'What it learned');
      add(K.el('div', { class: 'ck-btns' }, [b1, b2]));
      F.sheet({ title: 'Settings', node: box });
    }
    function journal() {
      if (!Story) { needStory().then(journal); return; }
      const s = D.state.cab, list = [];
      if (s.read.prologue) list.push(['The lamp', Story.prologue.map(p => p.text || p).join('\n\n')]);
      Story.owners.forEach((o, ch) => {
        const parts2 = [];
        if (s.read['i' + ch]) parts2.push(o.intro.map(p => p.text || p).join('\n\n'));
        o.drawers.forEach((d, k) => { const no = ch * 12 + k + 1; if (s.st[no]) parts2.push('Drawer ' + no + ', ' + d.thing + (d.with ? ' and ' + d.with : '') + '\n\n' + d.note); });
        if (s.read['o' + ch]) parts2.push(o.outro.map(p => p.text || p).join('\n\n'));
        if (parts2.length) list.push([o.year + ' \u00b7 ' + o.title, parts2.join('\n\n\u2042\n\n')]);
      });
      if (s.end) list.push(['Its name', Story.finale.ends[s.end].pages.join('\n\n').replace(/\{name\}/g, s.newName || 'you')]);
      const html = list.length ? '<div class="g-journal">' + list.map(([t, x], i) => `<details${i === list.length - 1 ? ' open' : ''}><summary>${K.esc(t)}</summary>${x.split('\n\n').map(p => '<p>' + K.esc(p) + '</p>').join('')}</details>`).join('') + '</div>' : '<div class="ck-empty">' + K.icon('book') + '<b>Empty yet</b><span>What the owners left in the drawers is kept here.</span></div>';
      F.sheet({ title: 'Journal', full: true, html });
    }
    function shelf() {
      const s = D.state, items = Object.entries(s.shelf), by = {};
      items.forEach(([id, x]) => { const k = ({ person: 'People', character: 'Characters', animal: 'Animals', food: 'Food', plant: 'Food', place: 'Places', work: 'Arts and brands', idea: 'Arts and brands' })[x.kind] || 'Things'; (by[k] = by[k] || []).push([id, x]); });
      const html = items.length ? Object.keys(by).sort().map(k => `<p class="ck-k">${k} \u00b7 ${by[k].length}</p><div class="g-shelf">${by[k].sort((a, b) => b[1].t - a[1].t).map(([id, x]) => `<button class="g-shelfitem" data-id="${K.esc(id)}"><canvas width="72" height="56" data-id="${K.esc(id)}" data-kind="${x.kind}" aria-hidden="true"></canvas><span>${K.esc(cap(M ? M.strip(x.name) : x.name))}</span>${x.n > 1 ? '<em>\u00d7' + x.n + '</em>' : ''}</button>`).join('')}</div>`).join('')
        : '<div class="ck-empty">' + K.icon('layers') + '<b>Nothing yet</b><span>What it finds for you stands here.</span></div>';
      const sh = F.sheet({ title: 'Shelf', full: true, html });
      sh.qa('canvas').forEach(c => thingInto(c, { id: c.dataset.id, kind: c.dataset.kind }));
      sh.body.addEventListener('click', ev => { const b = ev.target.closest('.g-shelfitem'); if (!b || !KB) return; const e = KB.of(b.dataset.id); if (e == null) return; knowsSheet(e); });
    }
    function knowsSheet(e) {
      const ent = KB.ents[e], facts = [];
      KB.qs.forEach((q, i) => { if (q.part === 'own' || q.late) return; const v = KB.val(e, i); if (v === M.YES) facts.push(Game.statement(q)); });
      const x = D.state.shelf[ent.id];
      const sh = F.sheet({ title: cap(ent.name), html: `<canvas class="g-thing" width="160" height="120" aria-hidden="true"></canvas>${x ? '<p class="g-small g-mid">Found ' + K.plural(x.n, 'time') + ', at best in ' + x.q + '</p>' : ''}<ul class="g-facts">${facts.slice(0, 40).map(f => '<li>' + K.esc(f) + '</li>').join('')}</ul>` });
      thingInto(sh.q('canvas'), ent);
    }
    function taught() {
      const own = D.state.own;
      const draw = () => own.things.length || own.asks.length ? `${own.things.length ? '<p class="ck-k">Things \u00b7 ' + own.things.length + '</p><div class="ck-list">' + own.things.slice().reverse().map(t => `<div class="ck-row"><span class="main"><span>${K.esc(t.name)}</span><span class="sub">${KIND_WORD[t.kind]} \u00b7 ${K.plural(Object.keys(t.says).length, 'answer')}</span></span><button class="ck-b sq bare" data-ren="${K.esc(t.id)}" aria-label="Rename">${K.icon('edit')}</button><button class="ck-b sq bare" data-del="${K.esc(t.id)}" aria-label="Remove">${K.icon('trash')}</button></div>`).join('') + '</div>' : ''}
        ${own.asks.length ? '<p class="ck-k">Questions \u00b7 ' + own.asks.length + '</p><div class="ck-list">' + own.asks.slice().reverse().map(a => `<div class="ck-row"><span class="main"><span>${K.esc(a.text)}</span></span><button class="ck-b sq bare" data-delq="${K.esc(a.id)}" aria-label="Remove">${K.icon('trash')}</button></div>`).join('') + '</div>' : ''}`
        : '<div class="ck-empty">' + K.icon('edit') + '<b>Nothing yet</b><span>When it cannot find what you thought of, you can teach it.</span></div>';
      const sh = F.sheet({ title: 'What you taught it', full: true, html: draw() });
      sh.body.addEventListener('click', ev => {
        const d = ev.target.closest('[data-del]'), dq = ev.target.closest('[data-delq]'), rn = ev.target.closest('[data-ren]');
        if (d) { const id = d.dataset.del, t = own.things.find(x => x.id === id); own.things = own.things.filter(x => x.id !== id); own.gone[id] = Date.now(); D.save(); relearn(); sh.body.innerHTML = draw(); F.snack(t.name + ' forgotten', 'Undo', () => { delete own.gone[id]; t.u = Date.now(); own.things.push(t); D.save(); relearn(); if (sh.open) sh.body.innerHTML = draw(); }); }
        if (dq) { const id = dq.dataset.delq, a = own.asks.find(x => x.id === id); own.asks = own.asks.filter(x => x.id !== id); own.gone[id] = Date.now(); D.save(); relearn(); sh.body.innerHTML = draw(); F.snack('Question removed', 'Undo', () => { delete own.gone[id]; a.u = Date.now(); own.asks.push(a); D.save(); relearn(); if (sh.open) sh.body.innerHTML = draw(); }); }
        if (rn) { const t = own.things.find(x => x.id === rn.dataset.ren); if (!t) return; const row = rn.closest('.ck-row'); row.innerHTML = `<input class="ck-in g-rename" value="${K.esc(t.name)}" maxlength="60"><button class="ck-b go sm" data-save="1">Save</button>`; const inp = row.querySelector('input'); inp.focus(); row.querySelector('[data-save]').onclick = () => { const n = inp.value.trim(); if (n) { own.gone[t.id] = Date.now(); t.name = n; t.id = M.slug(n); delete own.gone[t.id]; t.u = Date.now() + 1; D.save(); relearn(); } sh.body.innerHTML = draw(); }; }
      });
    }
    function statsSheet() {
      const s = D.state, st = s.stats, hard = Object.values(s.hard).sort((a, b) => b.n - a.n || b.q - a.q).slice(0, 6), cab = Object.values(s.cab.st), three = cab.filter(x => x === 3).length, days = Object.values(s.days);
      const html = `<p class="ck-k">It guessed</p><div class="ck-stats g-st"><div class="ck-stat"><span class="ck-k">Found</span><b class="ck-v">${st.won}</b></div><div class="ck-stat"><span class="ck-k">Lost</span><b class="ck-v">${st.lost}</b></div><div class="ck-stat"><span class="ck-k">Questions</span><b class="ck-v">${st.won ? (st.qs / st.won).toFixed(1) : '\u2013'}</b></div></div>
        ${hard.length ? '<p class="ck-k">Hardest finds</p><div class="ck-list">' + hard.map(h => `<div class="ck-row"><span class="main">${K.esc(cap(h.name))}</span><span class="ck-dim">${h.n > 1 ? 'lost ' + h.n + '\u00d7' : 'lost once'}</span></div>`).join('') + '</div>' : ''}
        <p class="ck-k">You guessed</p><div class="ck-stats g-st"><div class="ck-stat"><span class="ck-k">Drawers</span><b class="ck-v">${cab.length}/84</b></div><div class="ck-stat"><span class="ck-k">Three stars</span><b class="ck-v">${three}</b></div><div class="ck-stat"><span class="ck-k">Dailies</span><b class="ck-v">${days.filter(d => d.won).length}/${days.length}</b></div></div>
        <div class="ck-stats g-st"><div class="ck-stat"><span class="ck-k">Free play</span><b class="ck-v">${s.free.won}\u2013${s.free.lost}</b></div><div class="ck-stat"><span class="ck-k">Duels</span><b class="ck-v">${s.duel.won}\u2013${s.duel.lost}</b></div><div class="ck-stat"><span class="ck-k">It knows</span><b class="ck-v">${KB ? K.num(KB.N) : '\u2026'}</b></div></div>`;
      F.sheet({ title: 'Statistics', html });
    }

    // ======================================================================
    // Clicks
    // ======================================================================
    F.on(F.root, 'click', ev => {
      const t = ev.target;
      const m = t.closest('[data-mode]'); if (m) { modeTap(m.dataset.mode); return; }
      const tp = t.closest('[data-topic]'); if (tp) { P.set('topic', tp.dataset.topic); pane.querySelectorAll('[data-topic]').forEach(b => { b.setAttribute('aria-pressed', String(b === tp)); b.setAttribute('aria-checked', String(b === tp)); }); Snd.blip(1); return; }
      const ft = t.closest('[data-ftopic]'); if (ft) { P.set('ftopic', ft.dataset.ftopic); pane.querySelectorAll('[data-ftopic]').forEach(b => { b.setAttribute('aria-pressed', String(b === ft)); b.setAttribute('aria-checked', String(b === ft)); }); return; }
      const a = t.closest('[data-a]'); if (a && view === 'ask') { genieAnswer(+a.dataset.a); return; }
      const ak = t.closest('[data-ask]'); if (ak) { doAsk(+ak.dataset.ask); return; }
      const uq = t.closest('[data-unq]'); if (uq && PR) { PR.R.unqueue(+uq.dataset.unq); render(); saveState(); return; }
      const rw = t.closest('[data-row]'); if (rw && PR) { rowTap(+rw.dataset.row, rw); return; }
    });
    F.on(F.root, 'keydown', ev => { const rw = ev.target.closest && ev.target.closest('[data-row]'); if (rw && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); rowTap(+rw.dataset.row, rw); } });
    function rowTap(i, el) {
      const a = PR.R.asked[i]; if (!a) return;
      if (a.stat) { doTune(i); return; }
      if (PR.R.rule === 'lie') F.menu(el, [{ label: 'That was a lie', icon: 'flag', run: () => doAccuse(i) }]);
    }
    F.acts({
      have: () => genieStart(P.topic), undo: () => genieUndo(), right: () => genieRight(), wrong: () => genieWrong(),
      ask: () => askSheet(), browse: () => askSheet(true), guess: () => guessSheet(), send: () => doSend(),
      drawer: () => openDrawer(D.state.cab.at), finale: () => go('finale'), ending: () => { const end = D.state.cab.end, e = Story && Story.finale.ends[end]; if (e) pages(e.title, e.pages.map(p => ({ text: String(p).replace(/\{name\}/g, D.state.cab.newName || 'you') }))); }, name: () => sayName(),
      freego: () => roundStart('free', P.ftopic), duelgo: () => duelStart()
    });
    F.on(pane, 'keydown', ev => { if (ev.key === 'Enter' && ev.target.classList.contains('g-name')) { ev.preventDefault(); sayName(); } });
    function modeTap(m) {
      Snd.blip(1);
      if (m === 'think') { if (GG && !DU && !GG.over) go(GG.e != null ? 'guess' : 'ask'); else { GG = DU ? null : GG; DU = null; go('think'); } return; }
      if (m === 'cab') { if (PR && PR.kind === 'cab') { go('play'); return; } go(D.state.cab.at >= 85 && !D.state.cab.end ? 'finale' : 'cab'); scrollToDrawer(); return; }
      if (m === 'daily') {
        const d = D.state.days[today];
        if (PR && PR.kind === 'daily') { go('play'); return; }
        if (d && (d.won || d.q)) { F.sheet({ mid: true, title: 'Today\u2019s riddle', html: `<p class="ck-p">${d.won ? 'Found in ' + d.q + '. A new one tomorrow.' : 'Not found today. A new one tomorrow.'}</p>`, buttons: [{ label: 'OK', go: true }] }); return; }
        roundStart('daily'); return;
      }
      if (m === 'free') { if (PR && PR.kind === 'free') { go('play'); return; } go('free'); return; }
      if (m === 'duel') { if (DU) { go(DU.turn === 'you' ? 'play' : GG && GG.e != null ? 'guess' : 'ask'); return; } go('duel'); }
    }
    function back() {
      if (view === 'ask' || view === 'guess' || view === 'play' || view === 'finale') { if (DU) return false; go(view === 'play' && PR && PR.kind === 'cab' ? 'cab' : view === 'play' && PR && PR.kind === 'free' ? 'free' : view === 'finale' ? 'cab' : 'think'); return true; }
      return false;
    }

    // keeps what is going on, to come back to it
    function saveState() {
      if (GG && GG.G && !GG.over && !DU) P.set('gg', { topic: GG.topic, seed: GG.seed, log: GG.log, moreUsed: GG.moreUsed }); else if (!GG) P.set('gg', null);
      if (PR && PR.R && !PR.R.over && !DU) P.set('pr', { kind: PR.kind, no: PR.no, topic: PR.topic, seed: PR.seed, log: PR.R.log, day: PR.day }); else if (!PR) P.set('pr', null);
      P.set('view', view === 'ask' || view === 'guess' ? (DU ? 'duel' : 'think') : view === 'play' ? (PR && PR.kind === 'cab' ? 'cab' : PR && PR.kind) || 'cab' : view);
      P.set('cabX', panX);
    }

    // ======================================================================
    // The picture
    // ======================================================================
    const tint = () => (view === 'play' || view === 'cab') && PR && PR.kind === 'cab' && PR.ch != null ? CH_TINT[PR.ch] : view === 'cab' ? CH_TINT[Math.min(6, Math.floor((D.state.cab.at - 1) / 12))] : view === 'finale' ? 0 : 0;
    function layout() {
      const r = stage.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height);
      if (!W || !H) return;
      C.size(W, H); bgKey = ''; place(); draw(); wake();
    }
    // where the genie stands in each view
    function place() {
      if (!W) return;
      const low = H < 230, v = view;
      let x = W * 0.5, y = H * 0.93, u = Math.min(H * 0.68, W * 0.78);
      if (v === 'think' || v === 'duel' || v === 'free') { u = Math.min(H * 0.66, W * 0.8); x = W * 0.54; y = H * 0.93; }
      if (v === 'ask') { u = Math.min(H * 0.6, W * 0.7); x = W * 0.54; y = H * 0.91; }
      if (v === 'guess') { u = Math.min(H * 0.62, W * 0.55); x = W * (W > H ? 0.34 : 0.36); y = H * 0.95; }
      if (v === 'play') { u = Math.min(H * 0.7, W * 0.5); x = W * 0.74; y = H * 0.95; }
      if (v === 'cab') { const gq = cabGeom(), room = W - (gq.x0 + gq.width); if (room > gq.ch * 2.2) { u = Math.min(room * 1.5, H * 0.62); x = W - room / 2; y = H * 0.97; } else { u = 0; x = W * 0.9; y = H; } }
      if (v === 'finale') { u = Math.min(H * 0.46, W * 0.4); x = W * 0.78; y = H * 0.97; }
      if (low) u *= 1.05;
      look.x = x; look.y = y; look.u = u;
      if (!sm.u) { sm.x = x; sm.y = y; sm.u = u; }
      if (bubble.textContent) seatBubble();
    }
    function wake() { idle = 0; L.start(); }
    const L = F.loop((dt, t) => {
      idle += dt;
      const k = still ? 1 : 1 - Math.exp(-dt * 5);
      sm.x += (look.x - sm.x) * k; sm.y += (look.y - sm.y) * k; sm.u += (look.u - sm.u) * k;
      if (look.rise < 1) look.rise = still ? 1 : Math.min(1, look.rise + dt / 1.8);
      if (shapeT) shapeT.k = Math.min(1, shapeT.k + dt / 1.2);
      Fig.step(Fg, idle > 30 ? 0 : dt, still);
      sparks = sparks.filter(s => { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt; return s.t > 0; });
      if (panGo) { panX += (panGo - panX) * Math.min(1, dt * 8); if (Math.abs(panGo - panX) < 0.5) { panX = panGo; panGo = null; } }
      // alive while something happens; after a while only breathing, slower; then still
      if (idle < 12 || (idle < 40 && Math.floor(t * 20) % 2 === 0)) draw();
      if (idle > 40 && !panGo && !sparks.length) L.stop();
    }, true);
    F.on(F.root, 'pointerdown', () => wake(), { passive: true });
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { const r = stage.getBoundingClientRect(); if (Math.round(r.width) !== W || Math.round(r.height) !== H) layout(); }); ro.observe(stage); F.off(() => ro.disconnect()); }
    // the attic answers to fingers: the cabinet slides and its drawers open; the genie looks up when touched
    let drag0 = null;
    F.off(K.drag(C.el, {
      down: p => { drag0 = panX; panGo = null; },
      move: p => { if (view === 'cab' && p.moved && cab) { panX = K.clamp(drag0 - p.dx, 0, cab.max); wake(); } },
      up: p => {
        if (p.moved || p.lost) { if (view === 'cab' && cab && Math.abs(p.vx) > 200) { panGo = K.clamp(panX - p.vx * 0.35, 0, cab.max); wake(); } P.set('cabX', panX); return; }
        if (view === 'cab' || view === 'finale') { const no = drawerAt(p.x, p.y); if (no) drawerTap(no); return; }
        const head = Fig.headFrame(Fg), hx = sm.x + head.x * sm.u, hy = sm.y + head.y * sm.u;
        if (Math.hypot(p.x - hx, p.y - hy) < sm.u * 0.35) { Fg.want = 'delighted'; Snd.blip(0); wake(); F.later(() => { if (Fg.want === 'delighted') Fg.want = 'calm'; }, 1400); }
      }
    }));
    F.on(C.el, 'wheel', e => { if (view !== 'cab' || !cab) return; e.preventDefault(); panX = K.clamp(panX + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY), 0, cab.max); panGo = null; wake(); }, { passive: false });
    function drawerAt(x, y) {
      if (!cab) return 0;
      const gq = cab, lx = x - (gq.x0 - K.clamp(panX, 0, gq.max)), cx = gq.side + gq.cw * 6;
      if (y < gq.y0 && Math.abs(lx - cx) < gq.cw * 1.9) return 85;
      const col = Math.floor((lx - gq.side) / gq.cw), row = Math.floor((y - gq.y0 - 4) / gq.ch);
      return col >= 0 && col < 12 && row >= 0 && row < 7 ? row * 12 + col + 1 : 0;
    }
    function drawerTap(no) {
      const s = D.state.cab;
      if (no === 85) { if (s.at >= 85) go('finale'); else { F.flash('The last drawer has no label. ' + (84 - Object.keys(s.st).length) + ' to go.'); } return; }
      if (s.st[no]) { readDrawer(no); return; }
      if (no === s.at) { openDrawer(no); return; }
      Snd.say('no'); F.flash('Locked. Drawer ' + s.at + ' first.');
    }
    function readDrawer(no) {
      if (!Story || !KB) return;
      const d = Game.drawers(Story)[no - 1], o = d.owner, things = [d.thing].concat(d.with ? [d.with] : []).map(n => { const e = Game.thingOf(KB, n); return e == null ? { id: M.slug(n), kind: 'thing', name: n } : KB.ents[e]; });
      Snd.drawer();
      const sh = F.sheet({ title: 'Drawer ' + no + ' \u00b7 ' + o.year, html: `<div class="g-found2">${things.map(() => '<canvas class="g-thing" width="140" height="110" aria-hidden="true"></canvas>').join('')}</div><p class="g-name1">${things.map(t => K.esc(cap(t.name))).join(' & ')}</p>${K.stars(D.state.cab.st[no] || 0)}<div class="g-note g-form-${o.form}">${d.note.split('\n\n').map(p => '<p>' + K.esc(p) + '</p>').join('')}<p class="g-sign">\u2014 ${K.esc(o.sign)}</p></div>`, buttons: [{ label: 'Play it again', run: () => { roundStart('cab', no); } }, { label: 'Close', go: true }] });
      sh.qa('canvas').forEach((c, i) => thingInto(c, things[i]));
      Voice.say(d.note);
    }
    F.onTheme(() => { bgKey = ''; draw(); });

    function draw() {
      if (!W || !H) return;
      const g = C.clear(), t = Fg.t, ti = tint(), key = W + 'x' + H + ':' + ti;
      if (bgKey !== key) { bg = Fig.attic(W, H, ti, 5); bgKey = key; }
      g.drawImage(bg, 0, 0, W, H);
      Fig.beam(g, bg, W, H, t, { flicker: ti === 3 });
      if (view === 'cab' || view === 'finale') cabinet(g, t);
      if (view === 'play' && PR && PR.kind === 'cab') drawerFront(g, t);
      if (view === 'play' && PR && PR.kind !== 'cab') box(g, t);
      if (view === 'ask' && GG && GG.G) garland(g, t);
      const lx = sm.x, ly = sm.y, u = sm.u, gone = Math.max(look.leave, P.gone && !GG && !DU && !PR && ['think', 'cab', 'free', 'duel', 'finale'].includes(view) ? 1 : 0);
      if (look.u < 8) { sm.u = 0; } else {
      if (gone < 1) Fig.draw(g, Fg, lx, ly, u, { rise: look.rise, alpha: 1 - gone });
      if (gone > 0 && gone < 1) for (let i = 0; i < 6; i++) { const s = Fig.sprite(Fig.C.light); g.globalAlpha = (1 - gone) * 0.3; g.drawImage(s, lx - u * 0.2 + i * u * 0.07, ly - u * (0.6 + gone * 0.8) - i * u * 0.05, u * 0.2, u * 0.2); g.globalAlpha = 1; }
      Fig.lamp(g, lx, ly, u, { glow: look.rise < 1 ? 1 - look.rise : 0.35 + 0.15 * Math.sin(t * 2) });
      }
      if (shapeT && view === 'guess') smokeShape(g, t);
      sparks.forEach(s => { g.globalAlpha = Math.min(1, s.t * 2); g.fillStyle = s.c; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); }); g.globalAlpha = 1;
      if (bubble.textContent) seatBubble();
    }
    // the string of twenty little lamps across the beam: one goes out with each question
    function garland(g, t) {
      const G = GG.G, n = G.limit + (G.more || 0), lit = Math.max(0, G.left), x0 = W * 0.06, x1 = W * 0.94, y0 = Math.max(16, H * 0.07), sag = Math.min(H * 0.08, 30);
      const at = q => [x0 + (x1 - x0) * q, y0 + Math.sin(q * Math.PI) * sag];
      g.strokeStyle = 'rgba(30,20,14,.9)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 30; i++) { const p = at(i / 30); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke();
      const r = Math.max(3.2, Math.min(6, (x1 - x0) / n * 0.24));
      for (let i = 0; i < n; i++) {
        const p = at((i + 0.5) / n), on = i >= n - lit, x = p[0], y = p[1] + r * 1.6;
        g.strokeStyle = 'rgba(30,20,14,.9)'; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(x, y - r); g.stroke();
        if (on) { const s = Fig.sprite([255, 196, 110]); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 + 0.12 * Math.sin(t * 3 + i); g.drawImage(s, x - r * 3, y - r * 3.4, r * 6, r * 6); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
        g.fillStyle = on ? '#e9b45c' : '#6b4a2a'; g.beginPath(); g.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2c1a0c'; g.lineWidth = 1; g.stroke();
        if (on) { g.fillStyle = '#fff4cf'; g.beginPath(); g.ellipse(x, y - r * 1.05, r * 0.3, r * 0.55, 0, 0, Math.PI * 2); g.fill(); }
      }
    }
    // ---- the cabinet: seven rows of twelve, the last drawer on top
    let cab = null;
    function cabGeom() {
      const top = 8, rows = 7, crown = 1.15, foot = 0.35, hAvail = H - top - 6;
      let ch = Math.min(64, hAvail / (rows + crown + foot)), cw = ch * 1.18;
      const side = cw * 0.95, width = cw * 12 + side + 14, x0 = Math.max(10, (W - width) / 2);
      return { top, rows, ch, cw, side, width, x0, y0: top + ch * crown, max: Math.max(0, width + 20 - W) };
    }
    function scrollToDrawer() {
      if (!W) return; const gq = cabGeom(), at = Math.min(84, D.state.cab.at), col = (at - 1) % 12;
      panGo = K.clamp(gq.side + col * gq.cw - W * 0.42, 0, gq.max); wake();
    }
    function cabinet(g, t) {
      const gq = cab = cabGeom(), s = D.state.cab, at = s.at, px = Math.round(-K.clamp(panX, 0, gq.max));
      g.save(); g.translate(px + gq.x0, 0);
      const { ch, cw, side, y0 } = gq, bodyW = side + cw * 12 + 8, bodyH = ch * 7 + 8;
      // body and crown
      const wood = g.createLinearGradient(0, y0, 0, y0 + bodyH); wood.addColorStop(0, '#5a3820'); wood.addColorStop(1, '#3a2213');
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(6, y0 + bodyH + 2, bodyW, ch * 0.3);
      g.fillStyle = wood; K.rr(g, 0, y0 - 4, bodyW, bodyH + 8, 6); g.fill(); g.strokeStyle = '#21130a'; g.lineWidth = 2; g.stroke();
      const cx = side + cw * 6, cwid = cw * 3.4;
      g.fillStyle = '#4a2c18'; K.rr(g, cx - cwid / 2 - 10, gq.top, cwid + 20, y0 - gq.top + 2, 8); g.fill(); g.strokeStyle = '#21130a'; g.stroke();
      // the last drawer, its seven plates
      const lx = cx - cwid / 2, ly = gq.top + 6, lw = cwid, lh = y0 - gq.top - 12, lastOpen = !!s.end;
      g.fillStyle = at >= 85 ? '#6d4426' : '#55331c'; K.rr(g, lx, ly, lw, lh, 4); g.fill(); g.strokeStyle = at >= 85 ? 'rgba(255,210,140,' + (0.5 + 0.4 * Math.sin(t * 2.5)) + ')' : '#21130a'; g.lineWidth = at >= 85 ? 2 : 1.4; g.stroke();
      for (let i = 0; i < 7; i++) { const found = !!s.st[(i + 1) * 12], w2 = lw / 9.5, x = lx + lw / 2 + (i - 3) * w2 * 1.2 - w2 / 2, y = ly + lh * 0.28; g.fillStyle = found ? '#e6be6c' : '#7a5a3a'; K.rr(g, x, y, w2, lh * 0.44, 2); g.fill(); g.strokeStyle = '#2c1a0c'; g.lineWidth = 1; g.stroke(); }
      if (lastOpen && Art) { /* open: a soft light out of it */ const s2 = Fig.sprite([255, 220, 160]); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4; g.drawImage(s2, cx - cwid * 0.6, ly - lh, cwid * 1.2, lh * 2.4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      // the years down the side
      g.font = '600 12px ' + (K.colors().font || 'sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle';
      Story && Story.owners.forEach((o, r) => { const y = y0 + 4 + r * ch + ch / 2; g.fillStyle = '#2a180c'; K.rr(g, 5, y - 9, side - 10, 18, 3); g.fill(); g.fillStyle = s.st[r * 12 + 1] || at > r * 12 + 1 ? '#e7c27a' : '#8a6a48'; g.fillText(String(o.year), side / 2, y + 0.5); });
      // the drawers
      for (let r = 0; r < 7; r++) for (let c = 0; c < 12; c++) {
        const no = r * 12 + c + 1, x = side + c * cw + 2, y = y0 + 4 + r * ch + 2, w = cw - 4, h = ch - 4, st = s.st[no], cur = no === at, locked = no > at;
        if (x + px + gq.x0 > W + cw || x + px + gq.x0 < -cw) continue;
        if (st) {                                       // open: pulled out a little, its thing in sight
          g.fillStyle = '#1b0f07'; K.rr(g, x, y, w, h, 3); g.fill();
          const ent = thingFor(no); if (ent) drawThing(g, ent, x + w / 2, y + h * 0.42, Math.min(w, h) * 0.8);
          g.fillStyle = '#6b4325'; K.rr(g, x - 1, y + h * 0.62, w + 2, h * 0.42, 3); g.fill(); g.strokeStyle = '#21130a'; g.lineWidth = 1; g.stroke();
          stars(g, x + w / 2, y + h * 0.83, st, Math.max(3, w * 0.07));
          continue;
        }
        const face = g.createLinearGradient(0, y, 0, y + h); face.addColorStop(0, locked ? '#4b2d18' : '#7a4c2a'); face.addColorStop(1, locked ? '#3c2414' : '#5e391f');
        g.fillStyle = face; K.rr(g, x, y, w, h, 3); g.fill(); g.strokeStyle = cur ? 'rgba(255,214,140,' + (0.55 + 0.4 * Math.sin(t * 3)) + ')' : '#21130a'; g.lineWidth = cur ? 2.2 : 1; g.stroke();
        // brass label with the number, and the knob
        const pw = Math.min(w * 0.6, 34), ph = Math.max(14, h * 0.3);
        g.fillStyle = locked ? '#8f7247' : '#d9ad5d'; K.rr(g, x + w / 2 - pw / 2, y + h * 0.16, pw, ph, 2); g.fill(); g.strokeStyle = '#3b2410'; g.lineWidth = 0.8; g.stroke();
        g.fillStyle = '#2a1708'; g.font = '700 12px ' + (K.colors().font || 'sans-serif'); g.fillText(String(no), x + w / 2, y + h * 0.16 + ph / 2 + 0.5);
        g.fillStyle = locked ? '#7d6240' : '#e6be6c'; g.beginPath(); g.arc(x + w / 2, y + h * 0.74, Math.max(2.5, h * 0.07), 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2c1a0c'; g.stroke();
        if (cur) { const s2 = Fig.sprite([255, 214, 140]); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 + 0.15 * Math.sin(t * 3); g.drawImage(s2, x - w * 0.3, y - h * 0.3, w * 1.6, h * 1.6); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      }
      g.restore();
      // the finds on a shelf (the last drawer)
      if (view === 'finale') finds(g);
    }
    function stars(g, x, y, n, r) { for (let i = 0; i < 3; i++) { const cx = x + (i - 1) * r * 2.6; g.fillStyle = i < n ? '#f0b43c' : 'rgba(255,255,255,.18)'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); } }
    function finds(g) {
      if (!Story || !KB) return;
      const n = 7, w = Math.min(W * 0.92, 520), cell = w / n, x0 = (W - w) / 2, two = cell < 74, y = Math.max(cell * 0.75 + 14, H * 0.2), sh = y + cell * 0.55;
      g.fillStyle = 'rgba(8,5,3,.55)'; g.fillRect(0, 0, W, H);   // the cabinet steps back: the seven finds come forward
      g.fillStyle = 'rgba(20,12,6,.9)'; K.rr(g, x0 - 8, y - cell * 0.7, w + 16, cell * 1.25 + (two ? 40 : 24), 8); g.fill();
      g.fillStyle = '#5a3820'; g.fillRect(x0 - 8, sh, w + 16, 6); g.fillStyle = 'rgba(255,220,160,.2)'; g.fillRect(x0 - 8, sh, w + 16, 1.5);
      g.font = '600 12px ' + (K.colors().font || 'sans-serif'); g.textAlign = 'center'; g.textBaseline = 'top';
      for (let i = 0; i < n; i++) {
        const no = (i + 1) * 12, ent = thingFor(no), x = x0 + cell * (i + 0.5);
        if (ent && D.state.cab.st[no]) { drawThing(g, ent, x, y, cell * 0.86); g.fillStyle = '#f3dfb8'; g.fillText(cap(M.strip(ent.name)), x, sh + 9 + (two && i % 2 ? 16 : 0), two ? cell * 1.9 : cell - 2); }
        else { g.fillStyle = 'rgba(255,255,255,.15)'; g.fillText('?', x, y - 6); }
      }
    }
    function thingFor(no) { if (!KB || !Story) return null; const d = Game.drawers(Story)[no - 1]; if (!d) return null; const e = Game.thingOf(KB, d.thing); return e == null ? { id: M.slug(d.thing), kind: 'thing' } : KB.ents[e]; }
    // ---- the drawer you ask about, with its brass label; open when found
    function drawerFront(g, t) {
      const R = PR.R, w = Math.min(W * 0.44, 230), h = w * 0.52, x = W * 0.05, y = H * 0.5 - h * 0.2, open = R && R.won ? look.open : 0;
      // the cabinet behind it, dim
      g.fillStyle = 'rgba(40,24,12,.8)'; K.rr(g, x - 10, y - h * 1.3, w + 20, h * 2.9, 6); g.fill();
      for (let r = -1; r <= 1; r++) if (r) { g.fillStyle = '#3b2313'; K.rr(g, x, y + r * (h + 6), w, h, 4); g.fill(); }
      g.fillStyle = '#120a05'; K.rr(g, x, y, w, h, 4); g.fill();
      if (open > 0) { R.ids.forEach((e, i) => { const n = R.ids.length; drawThing(g, KB.ents[e], x + w * (n > 1 ? 0.3 + i * 0.4 : 0.5), y - open * h * 0.5, Math.min(w * (n > 1 ? 0.5 : 0.7), h * 1.5) * (0.6 + open * 0.4)); }); }
      const dy = open * h * 0.42, face = g.createLinearGradient(0, y, 0, y + h); face.addColorStop(0, '#8a5630'); face.addColorStop(1, '#623c20');
      g.save(); g.translate(0, dy);
      g.fillStyle = face; K.rr(g, x, y, w, h, 4); g.fill(); g.strokeStyle = '#21130a'; g.lineWidth = 1.5; g.stroke();
      const pw = w * 0.42, ph = h * 0.3; g.fillStyle = '#d9ad5d'; K.rr(g, x + w / 2 - pw / 2, y + h * 0.15, pw, ph, 3); g.fill(); g.strokeStyle = '#3b2410'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#2a1708'; g.font = '700 ' + Math.max(12, Math.round(ph * 0.55)) + 'px ' + (K.colors().font || 'sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(PR.no), x + w / 2, y + h * 0.15 + ph / 2 + 1);
      g.fillStyle = '#e6be6c'; g.beginPath(); g.arc(x + w / 2, y + h * 0.72, Math.max(4, h * 0.08), 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2c1a0c'; g.stroke();
      g.restore();
      // static: the dial of the old set
      if (R && R.rule === 'static') { const cx = x + w * 0.86, cy = y + h * 1.75, r = Math.min(26, w * 0.14); g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(cx, cy, r + 4, 0, 7); g.fill(); g.fillStyle = '#e9d29a'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); const a = -2.4 + (R.tunes / 5) * 4.8; g.strokeStyle = '#7a1e10'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85); g.stroke(); }
    }
    // a plain box in the attic: the daily, free play and the duel
    function box(g) {
      const w = Math.min(W * 0.36, 170), h = w * 0.62, x = W * 0.08, y = H * 0.78 - h, R = PR && PR.R;
      g.fillStyle = '#5a3820'; K.rr(g, x, y, w, h, 5); g.fill(); g.strokeStyle = '#21130a'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#6d4426'; K.rr(g, x - 4, y - h * 0.22, w + 8, h * 0.28, 4); g.fill(); g.stroke();
      g.fillStyle = '#d9ad5d'; K.rr(g, x + w * 0.42, y + h * 0.1, w * 0.16, h * 0.22, 2); g.fill();
      if (R && R.won && R.ids[0] != null) drawThing(g, KB.ents[R.ids[0]], x + w / 2, y - h * 0.55, w * 0.75);
    }

    // ---- things in pictures: the drawing of the thing, or of its kind
    function drawThing(g, ent, x, y, size) { if (Art && Art.draw(g, ent.id, x, y, size, ent.kind)) return; g.fillStyle = 'rgba(255,240,210,.25)'; g.beginPath(); g.arc(x, y, size * 0.25, 0, 7); g.fill(); }
    function thingInto(cv, ent) {
      if (!cv || !ent) return;
      const go2 = () => { const k = Math.min(3, window.devicePixelRatio || 1), w = +cv.getAttribute('width'), h = +cv.getAttribute('height'); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * k; cv.height = h * k; const g = cv.getContext('2d'); g.scale(k, k); drawThing(g, ent, w / 2, h / 2, Math.min(w, h) * 0.95); };
      if (Art) go2(); else needArt().then(go2);
    }
    // ---- the smoke gathers into the shape of what it means to guess
    const shapeCache = new Map(); let shapeT = null;
    function shapePoints(ent) {
      const key = ent.id; if (shapeCache.has(key)) return shapeCache.get(key);
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      let ok = false; try { ok = drawThingRaw(g, ent, 32, 32, 60); } catch (e) { ok = false; }
      const d = g.getImageData(0, 0, 64, 64).data, pts = [];
      for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) if (d[(y * 64 + x) * 4 + 3] > 90) pts.push([x / 64 - 0.5, y / 64 - 0.5]);
      const rnd = K.rng(key), out = rnd.shuffle(pts).slice(0, 150);
      shapeCache.set(key, { pts: out, ok });
      return shapeCache.get(key);
    }
    function drawThingRaw(g, ent, x, y, size) { return !!(Art && Art.draw(g, ent.id, x, y, size, ent.kind)); }
    function setShape(ent, p) { shapeT = { ent, p: p || 0.5, k: 0, pts: shapePoints(ent).pts }; wake(); }
    function shapeOff() { shapeT = null; }
    function smokeShape(g, t) {
      const S = shapeT, size = Math.min(W * 0.4, H * 0.48), cx = W * (W > H ? 0.66 : 0.7), cy = H * 0.38, clear = Math.min(1, 0.25 + S.p * 0.85) * S.k;
      const src = [sm.x + sm.u * 0.3, sm.y - sm.u * 0.9], spr = Fig.sprite(Fig.C.light), pale = Fig.sprite(Fig.C.pale);
      g.save(); g.globalCompositeOperation = 'lighter';
      S.pts.forEach((p, i) => {
        const k = Math.min(1, S.k * 1.4 - (i % 20) * 0.02), e = k <= 0 ? 0 : 1 - Math.pow(1 - k, 3), j = (1 - clear) * 0.12;
        const x = src[0] + (cx + p[0] * size + Math.sin(t * 1.3 + i) * size * j - src[0]) * e, y = src[1] + (cy + p[1] * size + Math.cos(t * 1.1 + i * 1.7) * size * j - src[1]) * e;
        g.globalAlpha = 0.16 * e; g.drawImage(spr, x - size * 0.06, y - size * 0.06, size * 0.12, size * 0.12);
      });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      if (clear > 0.1 && Art) { g.globalAlpha = clear * 0.85; drawThing(g, S.ent, cx, cy, size * 0.95); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 * clear; g.drawImage(pale, cx - size * 0.7, cy - size * 0.7, size * 1.4, size * 1.4); g.globalAlpha = 1; }
      g.restore();
    }
    function burst() { if (still || !W) return; for (let i = 0; i < 40; i++) sparks.push({ x: sm.x, y: sm.y - sm.u * 0.9, vx: (Math.random() - 0.5) * 220, vy: -40 - Math.random() * 160, t: 0.8 + Math.random() * 0.8, r: 1.5 + Math.random() * 2.5, c: ['#cfc6ff', '#9fe8ff', '#ffd98a', '#ffffff'][i % 4] }); wake(); }

    // ---- the speech bubble near its head
    function bubbleSay(text, pop) {
      bubble.textContent = text || ''; bubble.classList.toggle('on', !!text);
      if (pop && text) { bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop'); }
      seatBubble();
    }
    function seatBubble() {
      if (!W || !bubble.textContent) return;
      const head = Fig.headFrame(Fg), hx = sm.x + head.x * sm.u, hy = sm.y + head.y * sm.u, bw = Math.min(W * 0.62, 280);
      bubble.style.maxWidth = bw + 'px';
      const left = hx > W * 0.5, x = left ? Math.max(8, hx - sm.u * 0.2 - bubble.offsetWidth) : Math.min(W - bubble.offsetWidth - 8, hx + sm.u * 0.2), y = Math.max(6, Math.min(H - bubble.offsetHeight - 6, hy - sm.u * 0.25));
      bubble.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      bubble.classList.toggle('left', left);
    }

    F.peek = () => ({ view, ready: !!KB && ready, gg: GG && { q: GG.q, e: GG.e, asked: GG.G ? GG.G.log.length : 0, guesses: GG.guesses, left: GG.G && GG.G.left, name: GG.e != null ? KB.ents[GG.e].name : '' }, pr: PR && PR.R && { kind: PR.kind, no: PR.no, used: PR.R.used, left: PR.R.left, won: PR.R.won, over: PR.R.over, ids: PR.R.ids.map(e => KB.ents[e].name), rule: PR.R.rule, count: PR.count, asked: PR.R.asked.length, sugg: PR.sugg }, cab: D.state.cab, kb: KB && KB.N, shelf: Object.keys(D.state.shelf).length, du: DU && { turn: DU.turn } });
    F.test = { KB: () => KB, Game, M: () => M, PR: () => PR, GG: () => GG, D, P, doAsk, doGuess, genieAnswer, openDrawer, roundStart };

    // ---- come back where it was left
    Fg.want = 'calm'; look.rise = still ? 1 : 0; Snd.smoke();
    const pv = P.view, comeBack = () => {
      const gg = P.gg, pr = P.pr;
      if (pr && pr.kind && (pv === pr.kind || (pv === 'cab' && pr.kind === 'cab'))) { if (pr.kind === 'daily' && pr.day !== today) { P.set('pr', null); go('think'); return; } roundStart(pr.kind, pr.kind === 'cab' ? pr.no : pr.topic, pr); return; }
      if (gg && gg.log && pv === 'think') { genieStart(gg.topic, gg); return; }
      if (pv === 'cab') { go(D.state.cab.at >= 85 && !D.state.cab.end ? 'finale' : 'cab'); panX = P.cabX >= 0 ? P.cabX : 0; if (P.cabX < 0) F.later(scrollToDrawer, 50); return; }
      if (pv === 'free' || pv === 'duel') { go(pv); return; }
      go('think');
      if (P.gone && D.state.cab.end === 'free' && Story) { const line = pick(Story.finale.back, Date.now() >> 16); bubbleSay(line, true); }
      F.coach('Think of something, then tap I have it', 'think');
    };
    go('think'); if (pv !== 'think' || P.gg) needStory().then(comeBack); else { needStory().then(() => { if (view === 'think' && P.gone && D.state.cab.end === 'free' && Story) bubbleSay(pick(Story.finale.back, Date.now() >> 16), true); }); F.coach('Think of something, then tap I have it', 'think'); }
    needKB(D.state.own).then(() => { ready = true; if (F.open && view === 'cab') render(); }).catch(() => {});
    if (F.soundOn && P.music) pad.set(true, tint());
  }
  const pick = (list, n) => (list && list.length ? list[Math.abs(n | 0) % list.length] : '');
  function lampIcon() { return '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 13.5h11c-.5 2.4-2.8 4-5.5 4s-5-1.6-5.5-4zM14.5 13.5c1.6 0 2.6-1 3.4-2.4.6-1 1.5-1.6 3.1-1.6M6 13.5c.3-1.6 1.6-2.6 3-2.6s2.7 1 3 2.6M9 10.9V9.6M7 19.5h4M3.5 13.5c-1.6-.2-2-1.6-1-2.6"/><path d="M9 3.5c1 1 1 2-.2 3" opacity=".6"/></svg>'; }

  Cade.registerWidget({
    name: '20 Questions Genie',
    description: 'Think of something and a genie of smoke finds it in twenty questions; then open the 84 drawers of its Cabinet of Lost Things by asking yes or no, a century of owners, offline',
    icon: '\u{1F9DE}',
    tags: 'game,20 questions,genie,guess,riddle,yes or no,story,mystery,trivia,party,offline,daily,teach,cabinet',
    open
  });
})();
