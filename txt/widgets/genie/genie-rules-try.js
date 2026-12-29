/* 20 Questions Genie: think of something and a genie of smoke finds it with yes-or-no questions;
 * or it thinks of something and you ask until the number of what it still could be falls to one.
 * The mind (questions, chances, guessing, learning) is genie-mind.js; what it knows is in eleven parts
 * (genie-animals.js …), the drawings of things in genie-art.js.
 * Rules without a page: node txt/widgets/genie/genie.test.js
 */
(function () {
  'use strict';
  const NODE = typeof module === 'object' && !!module.exports;
  const K = NODE ? require('../../core/widget-kit.js') : window.CadeKit;
  let M = NODE ? require('./genie-mind.js') : window.__genieMind || null;
  const PARTS = ['animals', 'nature', 'food', 'home', 'gear', 'places', 'people', 'stars', 'figures', 'legends', 'culture'];
  const POPW = [0, 1, 2, 4, 8, 16];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // =========================================================================
  // The genie asks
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
    const top = G.top(80), live = KB.at('living'); let some = 0, real = 0, gone = 0;
    top.forEach(x => { const e = KB.ents[x.e]; if (e.kind === 'person' || e.kind === 'character') some += x.p; if (e.kind === 'person') { real += x.p; if (live != null && KB.val(x.e, live) <= M.SOFT) gone += x.p; } });
    return some < 0.5 ? 0 : real > 0.45 && gone > real * 0.7 ? 2 : 1;
  }
  // the four answers on the screen → the mind's five (yes, probably, don't know, probably not, no)
  const ANSWERS = [['yes', 'Yes', 0], ['no', 'No', 4], ['sort', 'Sort of', 1], ['dunno', 'Don\u2019t know', 2]];
  // the first question, there before the mind is read (a question of the core every part shares)
  const FIRST = { tag: 'face', text: 'Does it have a face?' };

  // =========================================================================
  // You guess: it has something in mind, you ask, the number of what it could be falls
  // =========================================================================
  // an honest reply: 'yes' | 'no' | 'partly' | 'open' (what genie-mind.js answers)
  const fits = (v, r) => v === M.OPEN || v === M.PART || r === 'open' || r === 'partly' || (v === M.YES) === (r === 'yes');
  function hunt(KB, e, o) {
    o = o || {};
    const H = {
      e, limit: o.limit || 20, asked: [], wrong: [], won: false, over: false,
      cand: KB.ents.map((x, i) => i).filter(i => !KB.ents[i].own || i === e),
      get used() { return H.asked.length + H.wrong.length; },
      get left() { return H.limit - H.used; },
      can: q => !H.over && !H.asked.some(a => a.q === q),
      ask(q) {
        if (!H.can(q) || H.left <= 0) return null;
        const r = M.reply(KB, e, q), off = q * KB.N; H.asked.push({ q, r });
        H.cand = H.cand.filter(i => fits(KB.V[off + i], r));
        if (H.left <= 0) H.over = true;
        return r;
      },
      guess(x) {
        if (H.over) return null;
        if (x === e || (x != null && KB.ents[x] && KB.ents[x].id === KB.ents[e].id)) { H.won = H.over = true; return 'right'; }
        H.wrong.push(x); H.cand = H.cand.filter(i => i !== x); if (H.left <= 0) H.over = true; return 'wrong';
      },
      give() { H.over = true; }
    };
    (o.replay || []).forEach(s => { if (s[0] === 'q') { const q = KB.at(s[1]); if (q != null) H.ask(q); } else { const x = KB.of(s[1]); if (x != null) H.guess(x); } });
    return H;
  }
  const replayOf = (KB, H) => H.asked.map(a => ['q', KB.qs[a.q].tag]).concat(H.wrong.map(x => ['g', KB.ents[x].id]));   // (order of guesses among questions does not change what is possible)
  const weights = (KB, cand) => { const w = new Float64Array(cand.length); let T = 0; cand.forEach((i, k) => { w[k] = POPW[KB.ents[i].pop] || 1; T += w[k]; }); w.T = T; return w; };
  // what one question would do to the set: share of yes (by weight), and the bits it tells
  function split(KB, q, cand, w) {
    const off = q * KB.N, V = KB.V; let y = 0, n = 0, m = 0;
    for (let k = 0; k < cand.length; k++) { const v = V[off + cand[k]], x = w[k]; if (v === M.YES) y += x; else if (v <= M.SOFT) n += x; else m += x; }
    const T = y + n + m; if (!(T > 0)) return { py: 0, g: 0 };
    const L = x => (x > 0 ? Math.log2(x) : 0);
    return { py: (y + m / 2) / T, g: L(T) - ((y / T) * L(y + m) + (n / T) * L(n + m) + (m / T) * L(T)) };
  }
  // six questions to choose from: four that split the set well, two daring ones; all from different groups
  function* choosing(KB, H, rnd, n) {
    n = n || 6; rnd = rnd || Math.random;
    const cand = H.cand, w = weights(KB, cand), all = [];
    for (let q = 0; q < KB.qs.length; q++) {
      if (q % 60 === 59) yield;
      if (!H.can(q) || (KB.qs[q].late && H.asked.length < 8) || KB.qs[q].own) continue;
      const s = split(KB, q, cand, w); if (s.g > 0.01 && s.py > 0.005 && s.py < 0.995) all.push({ q, g: s.g, py: s.py });
    }
    all.sort((a, b) => b.g - a.g || a.q - b.q);
    const out = [], groups = new Set(), take = x => { out.push(x.q); groups.add(KB.qs[x.q].group); };
    const fresh = x => !out.includes(x.q) && !groups.has(KB.qs[x.q].group);
    // the good ones: from the best twelve, a little shuffled
    const good = all.slice(0, 12).filter(fresh);
    for (let i = 0; i < good.length && out.length < n - 2; i++) { const j = i + Math.floor(rnd() * Math.min(2, good.length - i)); const x = good[j]; good[j] = good[i]; good[i] = x; if (fresh(good[i])) take(good[i]); }
    // the daring ones: a yes would be a jump
    all.filter(x => x.py < 0.22 && x.py > 0.02).slice(0, 10).forEach(x => { if (out.length < n && fresh(x) && rnd() < 0.8) take(x); });
    all.forEach(x => { if (out.length < n && fresh(x)) take(x); });
    all.forEach(x => { if (out.length < n && !out.includes(x.q)) take(x); });
    return out;
  }
  // the most likely of what is left, best first
  const likely = (KB, H, n) => H.cand.slice().sort((a, b) => KB.ents[b].pop - KB.ents[a].pop || a - b).slice(0, n || 12);
  // A simple player: always the best split, guesses the most likely when few are left (for the test, and to set the stars)
  function* playing(KB, H) {
    while (!H.over) {
      const c = H.cand;
      if (c.length <= 2 || H.left <= 1) { const x = likely(KB, H, 1)[0]; if (x == null) { H.give(); break; } H.guess(x); continue; }
      const w = weights(KB, c); let best = -1, bq = -1;
      for (let q = 0; q < KB.qs.length; q++) { if (q % 60 === 59) yield; if (!H.can(q) || KB.qs[q].own) continue; const s = split(KB, q, c, w); if (s.g > best) { best = s.g; bq = q; } }
      if (bq < 0 || best < 0.02) { const x = likely(KB, H, 1)[0]; H.guess(x); continue; }
      H.ask(bq);
    }
    return H;
  }
  // stars for you: by questions and wrong guesses together
  const stars = used => (used <= 11 ? 3 : used <= 15 ? 2 : 1);
  // the thing for today, the same for everybody; and one to play now
  const popular = (KB, min) => KB.ents.map((e, i) => i).filter(i => !KB.ents[i].own && KB.ents[i].pop >= (min || 4));
  function dailyThing(KB, day) { const list = popular(KB, 4); return list.length ? list[K.hash('genie-daily:' + day) % list.length] : null; }
  function freeThing(KB, seed) { const list = popular(KB, 4); return list.length ? list[K.rng('genie-free:' + seed).int(list.length)] : null; }
  // the row of marks to share: one per question, a star at the end
  const marks = (H) => H.asked.map(a => (a.r === 'yes' ? '\u25CF' : a.r === 'no' ? '\u25CB' : '\u25D0')).join('') + H.wrong.map(() => '\u2715').join('') + (H.won ? '\u2605' : '');

  // =========================================================================
  // Learning, and what is kept
  // =========================================================================
  // a new thing from a lost game: the answers given ([tag, a] with a 0..4), the telling question
  function teach(own, KB, o) {
    const ANS = [M.YES, M.YES, -1, M.NO, M.NO], says = {};
    (o.answers || []).forEach(([tag, a]) => { if (ANS[a] >= 0) says[tag] = ANS[a]; });
    Object.assign(says, o.more || {});
    const id = M.slug(o.name), now = Date.now();
    own.things = own.things.filter(t => t.id !== id); delete own.gone[id];
    own.things.push({ id, name: o.name.trim().slice(0, 60), kind: o.kind || 'thing', says, u: now });
    if (o.ask && o.ask.text) {
      const text = o.ask.text.trim().slice(0, 139).replace(/\s*\??$/, '?');
      const qid = 'u' + K.hash(text.toLowerCase() + id).toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8), s = {};
      s[id] = o.ask.mine ? 4 : 0; if (o.ask.other) s[o.ask.other] = o.ask.theirs ? 4 : 0;
      const was = own.asks.find(a => a.id === qid);
      if (was) Object.assign(was.says, s); else own.asks.push({ id: qid, text, says: s, u: now });
    }
    while (own.things.length > 400) own.things.shift();
    return own;
  }
  // it lost to a thing it knows: the answers against it count; two make a maybe, four turn it round (the mind's rule)
  function fix(own, id, tag, yes) { const f = own.fixes[id] = own.fixes[id] || {}; f[tag] = K.clamp((f[tag] || 0) + (yes ? 2 : -2), -6, 6); return own; }
  function forget(own) { const now = Date.now(); own.things.forEach(t => { own.gone[t.id] = now; }); own.asks.forEach(a => { own.gone[a.id] = now; }); own.things = []; own.asks = []; own.fixes = {}; return own; }

  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d || 0);
  const str = (x, n) => (typeof x === 'string' ? x.slice(0, n || 80) : '');
  const tagOk = t => typeof t === 'string' && /^[a-z0-9.]{1,40}$/i.test(t);
  const KINDS = ['animal', 'plant', 'food', 'thing', 'place', 'person', 'character', 'idea', 'work', 'body'];
  const slugOf = n => (M ? M.slug(String(n)) : String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  function cleanOwn(o) {
    o = isObj(o) ? o : {};
    const things = (Array.isArray(o.things) ? o.things : []).filter(t => isObj(t) && str(t.name).trim()).slice(-400).map(t => {
      const says = {}; if (isObj(t.says)) Object.keys(t.says).forEach(k => { const v = t.says[k]; if (tagOk(k) && [0, 1, 2, 3, 4].includes(v)) says[k] = v; });
      return { id: str(t.id) || slugOf(t.name), name: str(t.name, 60).trim(), kind: KINDS.includes(t.kind) ? t.kind : 'thing', says, u: num(t.u) };
    });
    const asks = (Array.isArray(o.asks) ? o.asks : []).filter(a => isObj(a) && tagOk(a.id) && str(a.text, 140).trim()).slice(-200).map(a => {
      const says = {}; if (isObj(a.says)) Object.keys(a.says).forEach(k => { if ([0, 4].includes(a.says[k]) && k.length < 80) says[k] = a.says[k]; });
      return { id: a.id, text: str(a.text, 140).trim().replace(/\s*\??$/, '?'), says, u: num(a.u) };
    });
    const fixes = {}; if (isObj(o.fixes)) Object.keys(o.fixes).slice(0, 600).forEach(id => { const f = o.fixes[id]; if (!isObj(f)) return; const g = {}; Object.keys(f).forEach(t => { if (tagOk(t) && typeof f[t] === 'number' && isFinite(f[t])) g[t] = K.clamp(Math.round(f[t]), -6, 6); }); if (Object.keys(g).length) fixes[id] = g; });
    const gone = {}; if (isObj(o.gone)) Object.keys(o.gone).forEach(k => { if (typeof o.gone[k] === 'number' && isFinite(o.gone[k])) gone[k] = o.gone[k]; });
    return { things, asks, fixes, gone };
  }
  // kept: what it learned, how often each thing was thought of, the tally, your finds, the dailies.
  // (An older version kept a cabinet and a shelf: they are not read any more; its counts carry over.)
  function clean(raw) {
    raw = isObj(raw) ? raw : {};
    const o = { own: cleanOwn(raw.own), known: {}, tally: { genie: 0, you: 0, streak: 0, best: 0 }, hunt: { n: 0, won: 0, qs: 0, best: 0 }, days: {} };
    if (isObj(raw.known)) Object.keys(raw.known).slice(0, 2000).forEach(id => { const n = num(raw.known[id]) | 0; if (n > 0) o.known[id] = Math.min(n, 99); });
    const t = isObj(raw.tally) ? raw.tally : isObj(raw.stats) ? { genie: raw.stats.won, you: raw.stats.lost } : {};
    ['genie', 'you', 'streak', 'best'].forEach(k => { o.tally[k] = Math.max(0, num(t[k]) | 0); });
    o.tally.best = Math.max(o.tally.best, o.tally.streak);
    if (isObj(raw.hunt)) ['n', 'won', 'qs', 'best'].forEach(k => { o.hunt[k] = Math.max(0, num(raw.hunt[k]) | 0); });
    o.hunt.won = Math.min(o.hunt.won, o.hunt.n);
    if (isObj(raw.days)) Object.keys(raw.days).forEach(d => { const v = raw.days[d]; if (/^\d{4}-\d\d-\d\d$/.test(d) && isObj(v)) o.days[d] = { q: Math.max(0, num(v.q) | 0), won: !!v.won, marks: str(v.marks, 60) }; });
    return o;
  }
  function merge(a, b) {
    const o = clean(JSON.parse(JSON.stringify(a))); b = clean(b);
    Object.keys(b.known).forEach(id => { o.known[id] = Math.max(o.known[id] || 0, b.known[id]); });
    ['genie', 'you', 'streak', 'best'].forEach(k => { o.tally[k] = Math.max(o.tally[k], b.tally[k]); });
    if (b.hunt.n > o.hunt.n) { const best = o.hunt.best && b.hunt.best ? Math.min(o.hunt.best, b.hunt.best) : o.hunt.best || b.hunt.best; o.hunt = Object.assign({}, b.hunt, { best }); }
    else if (b.hunt.best && (!o.hunt.best || b.hunt.best < o.hunt.best) && b.hunt.n === o.hunt.n) o.hunt.best = b.hunt.best;
    Object.keys(b.days).forEach(d => { const x = o.days[d], y = b.days[d]; o.days[d] = !x ? y : x.won && y.won ? (x.q <= y.q ? x : y) : x.won ? x : y.won ? y : x.q >= y.q ? x : y; });
    // what it was taught: the newer of each, removed stays removed
    const gone = Object.assign({}, o.own.gone); Object.keys(b.own.gone).forEach(k => { gone[k] = Math.max(gone[k] || 0, b.own.gone[k]); });
    const rows = (x, y) => { const m = new Map(); x.concat(y).forEach(r => { const w = m.get(r.id); if (!w || r.u > w.u) m.set(r.id, r); }); return [...m.values()].filter(r => !(gone[r.id] >= r.u)).sort((p, q) => p.u - q.u || (p.id < q.id ? -1 : 1)); };
    o.own.things = rows(o.own.things, b.own.things); o.own.asks = rows(o.own.asks, b.own.asks); o.own.gone = gone;
    Object.keys(b.own.fixes).forEach(id => { const f = o.own.fixes[id] = o.own.fixes[id] || {}; Object.keys(b.own.fixes[id]).forEach(t => { const v = b.own.fixes[id][t]; if (Math.abs(v) > Math.abs(f[t] || 0) || (Math.abs(v) === Math.abs(f[t] || 0) && v > (f[t] || 0))) f[t] = v; }); });
    return o;
  }
  // what the mind gets of it
  const ownFor = own => ({ things: own.things.map(t => ({ name: t.name, kind: t.kind, says: t.says })), asks: own.asks, fixes: own.fixes });

  const Game = { PARTS, TOPICS, TOPIC_KINDS, ANSWERS, FIRST, kindsOf, startGame, whoOf, hunt, replayOf, weights, split, choosing, likely, playing, stars, dailyThing, freeThing, marks, teach, fix, forget, clean, merge, cleanOwn, ownFor, cap, setMind: m => { M = m; } };
  if (NODE) { module.exports = Game; return; }
  window.__genieGame = Game;

})();
