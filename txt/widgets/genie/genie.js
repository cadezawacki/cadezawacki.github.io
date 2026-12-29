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
    return M.game(KB, { kinds: kindsOf(KB, o.topic), limit: o.limit || 20, known: o.known || null, common: !!o.common, guesses: o.guesses == null ? 3 : o.guesses }, rnd);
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
  // The first question is there before the mind is read: one of these
  const FIRST = [['face', 'Does it have a face?'], ['someone', 'Is it somebody, with a name of its own?'], ['moves', 'Does it move by itself?'], ['hand', 'Can you lift it with one hand?'], ['madeup', 'Is it made up, from a story or a legend?']].map(x => ({ tag: x[0], text: x[1] }));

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
  const stars = used => (used <= 12 ? 3 : used <= 16 ? 2 : 1);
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
    const best = o.hunt.best && b.hunt.best ? Math.min(o.hunt.best, b.hunt.best) : o.hunt.best || b.hunt.best;
    if (b.hunt.n > o.hunt.n || (b.hunt.n === o.hunt.n && (b.hunt.won > o.hunt.won || (b.hunt.won === o.hunt.won && b.hunt.qs < o.hunt.qs)))) o.hunt = Object.assign({}, b.hunt);
    o.hunt.best = best;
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

    // ---- the attic at dusk, a picture made once per size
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
  const WORD = { yes: 'Yes.', no: 'No.', partly: 'Sometimes.', open: 'Nobody can say.' };
  const PILL = { yes: 'yes', no: 'no', partly: 'sometimes', open: 'can\u2019t say' };

  // What it knows, kept while the app runs: built once, again only when what you taught it changes
  let KB = null, KBkey = '', building = null, Art = null;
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
    noise(f0, f1, dur, vol, at, q) { const a = K.audio(); if (!a || !this.on) return; try { const t = a.currentTime + (at || 0) + 0.005, n = Math.ceil(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; f.type = 'bandpass'; f.Q.value = q || 0.9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + Math.min(0.05, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); s.stop(t + dur + 0.02); } catch (e) {} },
    smoke() { this.noise(300, 1400, 1.0, 0.05, 0, 0.6); this.noise(500, 2200, 0.8, 0.03, 0.2, 0.8); },
    // an answer: the pitch climbs a little with every question of the round
    tap(a, n) { const up = Math.pow(1.03, Math.min(20, n || 0)), base = ([659, 494, 587, 523][a] || 523) * up; this.tone(base, base * (a === 1 ? 0.84 : 1.12), 0.12, 'triangle', 0.05); this.noise(1600, 3200, 0.08, 0.015, 0, 1.2); },
    yes() { this.tone(587, 784, 0.12, 'triangle', 0.05); },
    no() { this.tone(440, 330, 0.16, 'triangle', 0.05); },
    maybe() { this.tone(523, 554, 0.1, 'triangle', 0.04); this.tone(554, 523, 0.1, 'triangle', 0.04, 0.1); },
    drum() { for (let i = 0; i < 14; i++) this.noise(180, 120, 0.06, 0.05 + i * 0.004, i * 0.065, 1.5); this.tone(98, 60, 0.4, 'sine', 0.09, 0.95); this.noise(2400, 5000, 0.5, 0.04, 0.95, 0.7); },
    grumble() { this.tone(160, 110, 0.28, 'sawtooth', 0.025); this.tone(130, 95, 0.32, 'sawtooth', 0.02, 0.16); },
    bow() { [523, 466, 392, 330].forEach((f, i) => this.tone(f, f * 0.98, 0.22, 'triangle', 0.04, i * 0.12)); },
    party() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f * 1.01, 0.3, 'triangle', 0.045, i * 0.07)); },
    out() { this.noise(900, 300, 0.25, 0.03, 0, 2); }
  };
  // reading aloud, quietly missing where there is no voice
  const Voice = {
    on: false,
    say(text) {
      const S2 = window.speechSynthesis; if (!this.on || !S2 || !window.SpeechSynthesisUtterance) return;
      try { S2.cancel(); const u = new SpeechSynthesisUtterance(String(text)); u.rate = 1; u.pitch = 0.9; const v = S2.getVoices().filter(x => /^en[-_]US/i.test(x.lang)); if (v.length) u.voice = v[0]; S2.speak(u); } catch (e) {}
    },
    stop() { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {} }
  };
  const lampIcon = () => '<svg class="ck-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 13.5h11c-.5 2.4-2.8 4-5.5 4s-5-1.6-5.5-4zM14.5 13.5c1.6 0 2.6-1 3.4-2.4.6-1 1.5-1.6 3.1-1.6M6 13.5c.3-1.6 1.6-2.6 3-2.6s2.7 1 3 2.6M9 10.9V9.6M7 19.5h4M3.5 13.5c-1.6-.2-2-1.6-1-2.6"/><path d="M9 3.5c1 1 1 2-.2 3" opacity=".6"/></svg>';

  function open() {
    const today = K.dayKey();
    const P = K.prefs(ID, { tab: 'genie', topic: 'all', limit: 20, speak: 0, gg: null, hu: null });
    const D0 = K.data(ID, { clean, merge });
    const F = K.panel({
      id: ID, title: '\u{1F9DE} Genie', size: [900, 700], sound: true,
      html: `
        <div class="ck-stage g-stage"><canvas class="ck-hold" role="img" aria-label="A genie of smoke over its lamp"></canvas><div class="g-bubble" aria-live="polite"></div></div>
        <div class="g-pane"></div>
        <div class="ck-bar g-tabs" role="tablist">
          <button class="ck-tool" role="tab" data-tab="genie">${lampIcon()}<span>Genie guesses</span></button>
          <button class="ck-tool" role="tab" data-tab="you">${K.icon('search')}<span>You guess</span></button>
          <button class="ck-tool" role="tab" data-tab="daily">${K.icon('calendar')}<span>Daily</span></button>
        </div>`,
      head: [{ id: 'gear', icon: 'sliders', title: 'Settings', run: () => settings() }],
      help: `<p><b>Genie guesses:</b> think of anything and answer. It has twenty questions and three guesses.</p>
        <p>If it loses, tell it what it was: it learns.</p>
        <p><b>You guess:</b> it thinks of something. Ask until the number is small, then tap a card or type a name. A wrong guess costs a question.</p>
        <p><b>Daily:</b> the same one for everybody, once a day.</p>
        <p>Keys: <kbd>Y</kbd> <kbd>N</kbd> <kbd>S</kbd> <kbd>D</kbd>, <kbd>Backspace</kbd> to go back; <kbd>1</kbd>–<kbd>6</kbd> to ask, <kbd>/</kbd> to type.</p>`,
      layout, save: saveState,
      keys(k, e) {
        if (tab === 'genie' && GG) {
          if (GG.phase === 'ask') { const i = { y: 0, n: 4, s: 1, d: 2 }[k]; if (i != null) { answer(i); return true; } }
          if (GG.phase === 'guess') { if (k === 'y') { right(); return true; } if (k === 'n') { wrong(); return true; } }
          if ((GG.phase === 'ask' || GG.phase === 'guess') && (k === 'Backspace' || k === 'z')) { undo(); return true; }
          if (GG.phase === 'drum' && (k === 'Enter' || k === ' ')) { reveal(); return true; }
          if ((GG.phase === 'won' || GG.phase === 'done') && k === 'Enter') { genieStart(); return true; }
        }
        if (tab !== 'genie' && HU) {
          if (!HU.H.over) { const i = '123456'.indexOf(k); if (i >= 0 && HU.six[i] != null) { ask(HU.six[i]); return true; } if (k === '/' || k === 'a' || k === 'g') { search(); return true; } }
          else if (k === 'Enter' && HU.kind === 'free') { youStart(); return true; }
        }
        return false;
      }
    });
    if (!F) return;
    const D = F.follow(D0, () => {});
    const C = F.canvas(F.q('canvas')), stage = F.q('.g-stage'), pane = F.q('.g-pane'), bubble = F.q('.g-bubble');
    const Fg = Fig.make(K.hash('genie') & 0xffff);
    Snd.on = F.soundOn; Voice.on = !!P.speak;
    F.off(() => Voice.stop());

    let tab = 'genie', GG = null, HU = null, W = 0, H = 0, bg = null, bgKey = '', thinkNo = 0;
    const look = { x: 0, y: 0, u: 0, rise: 0, riseT: 1, sure: 0, sureT: 0 };      // what the picture moves toward
    const sm = { x: 0, y: 0, u: 0 };                                               // where it is now
    const gest = { kind: '', t: 9 };                                               // a nod, a shake
    let idle = 0, still = K.still(), sparks = [], shown = null, ghosts = [], ghostT = 0;
    needArt().then(() => { shapeCache.clear(); if (F.open) draw(); });

    // ======================================================================
    // The genie guesses
    // ======================================================================
    // GG.phase: ask · drum (the second before the guess) · guess · won · lost (what was it?) · teach · done
    function genieStart(restore) {
      ++thinkNo; shown = null; ghosts = [];
      GG = { topic: restore ? restore.topic : P.topic, seed: restore ? restore.seed : 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), log: [], phase: 'ask', q: null, e: null, pre: null, G: null };
      look.riseT = 1; look.sureT = 0; Fg.want = 'curious'; bubbleSay(restore ? '' : 'Think of something.', true);
      if (!restore && !KB && GG.topic === 'all') GG.pre = Object.assign({}, Game.FIRST[Math.floor(Math.random() * Game.FIRST.length)]);                // the first question is there before the mind is read
      render();
      needKB(D.state.own).then(kb => {
        if (!GG || !F.open) return;
        GG.G = Game.startGame(kb, { topic: GG.topic, known: D.state.known, limit: P.limit }, K.rng(GG.seed));
        (restore ? restore.log : []).forEach(x => { if (x[0] === 'a') { const q = kb.at(x[1]); if (q != null) { GG.G.answer(q, x[2]); GG.log.push(x); } } else if (x[0] === 'w') { const e = kb.of(x[1]); if (e != null) { GG.G.wrong(e); GG.log.push(x); } } });
        if (GG.pre && GG.pre.a != null) { const q = kb.at(GG.pre.tag); GG.pre = null; if (q != null) { GG.G.answer(q, GG.pre_a); GG.log.push(['a', GG.pre_tag, GG.pre_a]); } }
        if (GG.pre && GG.pre.a == null) { const q = kb.at(GG.pre.tag); GG.pre = null; if (q != null && !GG.log.length) { GG.q = q; GG.phase = 'ask'; closeness(); render(); return; } }
        next();
      });
    }
    function next() {
      if (!GG || !GG.G) return;
      const my = ++thinkNo, G = GG.G; GG.q = null; GG.e = null;
      M.slices(G.thinking(), 6).then(r => {
        if (my !== thinkNo || !GG || !F.open) return;
        if (r.lost || (r.guess == null && r.ask == null)) { lost(); return; }
        if (r.ask != null) { GG.q = r.ask; GG.phase = 'ask'; mood(); render(); Voice.say(qText(GG.q)); }
        else { GG.e = r.guess; GG.p = r.p; drum(); }
        closeness(); saveState();
      });
      render();
    }
    const qText = q => M.say(KB.qs[q], GG && GG.G ? Game.whoOf(KB, GG.G) : 0);
    function closeness() { const t = GG && GG.G ? GG.G.top(4) : []; look.sureT = t.length ? Math.min(1, t[0].p * 1.15) : 0; ghosts = t.filter(x => x.p > 0.04).slice(0, 3).map(x => ({ ent: KB.ents[x.e], p: x.p })); ghostT = 0; wake(); }
    function mood() { const p = look.sureT, n = GG.G.log.length; Fg.arms = null; Fg.want = p > 0.55 ? 'sure' : n > 13 ? 'puzzled' : n % 3 === 2 ? 'count' : 'curious'; if (Fg.want === 'count') Fg.fingers = Math.max(1, Math.min(5, Math.ceil((GG.G.left || 1) / 4))); }
    function answer(a) {
      if (!GG || GG.phase !== 'ask') return;
      bubbleSay('');
      const n = GG.log.length;
      if (GG.q == null && GG.pre) {                              // answered before the mind was there: kept for it
        if (GG.pre.a != null) return;
        GG.pre.a = a; GG.pre_a = a; GG.pre_tag = GG.pre.tag; react(a, n); render(); return;
      }
      if (GG.q == null) return;
      GG.G.answer(GG.q, a); GG.log.push(['a', KB.qs[GG.q].tag, a]); react(a, n);
      next();
    }
    function react(a, n) {
      Snd.tap(a, n);
      gest.kind = a === 0 ? 'nod' : a === 4 ? 'shake' : a === 1 ? 'beard' : 'shrug'; gest.t = 0;
      Fg.wantGaze = [a === 0 ? -0.3 : a === 4 ? 0.3 : 0, 0.25];
      if (a === 1) { Fg.arms = 'chin'; } if (a === 2) Fg.want = 'puzzled';
      puff(a === 0 ? 10 : 6); wake();
    }
    function undo() {
      if (!GG || !GG.G || !GG.G.log.length || (GG.phase !== 'ask' && GG.phase !== 'guess')) return;
      ++thinkNo; let x;
      do { x = GG.G.undo(); GG.log.pop(); } while (x && x.q == null && GG.G.log.length);
      GG.e = null; shown = null; look.riseT = 1; Snd.out();
      if (x && x.q != null) { GG.q = x.q; GG.phase = 'ask'; closeness(); mood(); render(); saveState(); } else next();
    }
    // the guess: the smoke draws in, a drum, then the name
    function drum() {
      GG.phase = 'drum'; Fg.want = 'present'; look.riseT = 0.3; render(); Snd.drum(); wake();
      const my = thinkNo; F.later(() => { if (my === thinkNo && GG && GG.phase === 'drum') reveal(); }, still ? 0 : 1000);
    }
    function reveal() {
      if (!GG || GG.phase !== 'drum') return;
      GG.phase = 'guess'; look.riseT = 1; shown = { ent: KB.ents[GG.e], k: 0 }; Fg.want = 'present'; puff(24); render(); wake();
      Voice.say(KB.ents[GG.e].name);
    }
    function right() {
      if (!GG || GG.phase !== 'guess') return;
      const e = GG.e, ent = KB.ents[e], qn = GG.G.log.filter(x => x.q != null).length, s = D.state;
      GG.G.right(e); s.known[ent.id] = Math.min(99, (s.known[ent.id] || 0) + 1);
      s.tally.genie++; s.tally.streak++; s.tally.best = Math.max(s.tally.best, s.tally.streak); D.save();
      GG.phase = 'won'; GG.qn = qn; GG.own = !!ent.own; P.set('gg', null);
      Fg.want = 'delighted'; Fg.arms = null; Snd.party(); burst();
      bubbleSay(ent.own ? 'You taught me that one.' : qn <= 8 ? 'Too easy.' : 'Got it.', true);
      render();
    }
    function wrong() {
      if (!GG || GG.phase !== 'guess') return;
      const e = GG.e; GG.G.wrong(e); GG.log.push(['w', KB.ents[e].id]); GG.e = null; shown = null;
      Snd.grumble(); Fg.want = 'puzzled'; gest.kind = 'shake'; gest.t = 0; bubbleSay(['Close, surely.', 'Hm. Not that.', 'Bah.'][GG.G.guesses % 3], true);
      GG.phase = 'ask'; next();
    }
    // it lost: a bow, and what was it?
    function lost() {
      if (!GG) return;
      const s = D.state; s.tally.you++; s.tally.streak = 0; D.save();
      GG.phase = 'lost'; GG.q = null; GG.e = null; shown = null; P.set('gg', null);
      Fg.want = 'sad'; Fg.arms = 'low'; look.sureT = 0; ghosts = []; Snd.bow(); gest.kind = 'bow'; gest.t = 0;
      bubbleSay('You win. What was it?', true); render();
      const inp = pane.querySelector('.g-find'); if (inp && !F.touch) inp.focus();
    }
    function picked(e) {                                     // a thing it knows: the answers against it count next time
      const ent = KB.ents[e], s = D.state;
      GG.G.against(e).forEach(x => Game.fix(s.own, ent.id, KB.qs[x.q].tag, x.a <= 1));
      s.known[ent.id] = Math.min(99, (s.known[ent.id] || 0) + 2); D.save(); relearn();
      GG.phase = 'done'; GG.what = ent.name; Fg.want = 'calm'; Fg.arms = null; bubbleSay(cap(M.strip(ent.name)) + '! Next time.', true); render();
    }
    function teachStart(name) {
      name = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!name) return;
      const top = GG.G.top(1)[0]; GG.phase = 'teach'; GG.what = name; GG.other = top ? top.e : null; render();
      const inp = pane.querySelector('.g-tq'); if (inp) inp.focus();
    }
    function teachSave(text) {
      if (!GG || GG.phase !== 'teach') return;
      const o = GG.other != null ? KB.ents[GG.other] : null, name = GG.what;
      Game.teach(D.state.own, KB, { name, kind: o ? o.kind : 'thing', answers: GG.log.filter(x => x[0] === 'a').map(x => [x[1], x[2]]), ask: o && text && text.trim().length > 3 ? { text, mine: true, other: o.id, theirs: false } : null });
      D.save(); relearn();
      GG.phase = 'done'; Fg.want = 'delighted'; Fg.arms = null; bubbleSay('Now I know ' + name + '.', true); render();
      F.snack('It knows ' + name + ' now', 'Undo', () => { D.state.own.things = D.state.own.things.filter(t => t.id !== M.slug(name)); D.save(); relearn(); });
    }
    function relearn() { needKB(D.state.own).catch(() => {}); }

    // ======================================================================
    // You guess, and the daily
    // ======================================================================
    function youStart(restore) {
      const kind = tab === 'daily' ? 'daily' : 'free';
      HU = { kind, seed: restore ? restore.seed : Date.now().toString(36), day: today, H: null, six: [], count: null, shownN: null, last: null };
      Fg.want = 'smug'; Fg.arms = 'hips'; bubbleSay(''); render();
      needKB(D.state.own).then(kb => {
        if (!HU || !F.open || HU.kind !== kind) return;
        const e = kind === 'daily' ? Game.dailyThing(kb, today) : restore && restore.e ? kb.of(restore.e) : Game.freeThing(kb, HU.seed);
        if (e == null) { HU = null; F.flash('Still reading what it knows.'); return; }
        HU.H = Game.hunt(kb, e, { limit: P.limit, replay: restore ? restore.rep : [] });
        HU.shownN = HU.H.cand.length; HU.count = HU.H.cand.length;
        if (HU.H.over) { youEnd(true); return; }
        choose(); saveState();
        if (!restore) bubbleSay(kind === 'daily' ? 'Today\u2019s. Same for everybody.' : 'I have something in mind.', true);
      });
    }
    function choose() {
      const my = ++thinkNo, H = HU.H;
      M.slices(Game.choosing(KB, H, K.rng(HU.seed + ':' + H.used), H.cand.length <= 12 ? 4 : 6), 6).then(list => { if (my !== thinkNo || !HU || HU.H !== H) return; HU.six = list; render(); });
    }
    function ask(q) {
      if (!HU || !HU.H || HU.H.over || !HU.H.can(q)) return;
      F.coach.done();
      const H = HU.H, before = H.cand.length, r = H.ask(q); if (!r) return;
      HU.last = { q, r }; HU.six = [];
      Snd[r === 'yes' ? 'yes' : r === 'no' ? 'no' : 'maybe']();
      gest.kind = r === 'yes' ? 'nod' : r === 'no' ? 'shake' : 'shrug'; gest.t = 0; Fg.want = H.cand.length < before / 8 ? 'caught' : 'smug';
      bubbleSay(WORD[r], true); roll(before, H.cand.length); puff(8);
      if (H.over && !H.won) { youEnd(); return; }
      render(); choose(); saveState();
    }
    function guess(e) {
      if (!HU || !HU.H || HU.H.over) return;
      const H = HU.H, before = H.cand.length, r = H.guess(e);
      if (r === 'right') { youEnd(); return; }
      Snd.grumble(); Fg.want = 'smug'; gest.kind = 'shake'; gest.t = 0; bubbleSay('No. Not ' + M.strip(KB.ents[e].name) + '.', true); roll(before, H.cand.length);
      if (H.over) { youEnd(); return; }
      render(); choose(); saveState();
    }
    function youEnd(quiet) {
      const H = HU.H, s = D.state, ent = KB.ents[H.e], st = H.won ? Game.stars(H.used) : 0;
      HU.six = []; HU.stars = st;
      if (!quiet) {
        if (HU.kind === 'daily') { s.days[today] = { q: H.used, won: H.won, marks: Game.marks(H) }; K.daily(ID, H.won ? H.used + ' questions' : 'X', H.won ? {} : { failed: true }); }
        else { s.hunt.n++; if (H.won) { s.hunt.won++; s.hunt.qs += H.used; s.hunt.best = s.hunt.best ? Math.min(s.hunt.best, H.used) : H.used; } }
        D.save();
      }
      P.set('hu', null);
      shown = { ent, k: quiet ? 1 : 0 }; roll(HU.count, 1);
      if (H.won) { Fg.want = 'caught'; Fg.arms = 'face'; if (!quiet) { Snd.party(); burst(); bubbleSay('You found it!', true); } }
      else { Fg.want = 'smug'; Fg.arms = 'hips'; if (!quiet) { Snd.bow(); bubbleSay('It was ' + ent.name + '.', true); } }
      render(); wake();
    }
    // the big number rolls down
    function roll(a, b) {
      HU.count = b; const el = () => pane.querySelector('.g-num');
      if (still || a == null) { HU.shownN = b; const n = el(); if (n) n.textContent = K.num(b); return; }
      F.tween(Math.min(900, 300 + Math.log2(Math.max(2, a / Math.max(1, b))) * 90), k => { const e = 1 - Math.pow(1 - k, 3); HU.shownN = Math.round(a + (b - a) * e); const n = el(); if (n) n.textContent = K.num(HU.shownN); });
    }
    // asking by typing: questions and names in one field
    function search() {
      if (!HU || !HU.H || HU.H.over) return;
      const H = HU.H, sh = F.sheet({ title: 'Ask or guess', full: true, cls: 'g-search', html: `<input class="ck-in g-sin" placeholder="A few words, or a name" autocomplete="off" spellcheck="false" enterkeyhint="search" data-esc="back"><div class="g-slist"></div>` });
      const inp = sh.q('.g-sin'), out = sh.q('.g-slist');
      const fill = () => {
        const t = inp.value.trim(); if (!t) { out.innerHTML = '<p class="g-none">Type what you want to know: <i>fly</i>, <i>red</i>, <i>older than 1900</i> \u2026 or a name to guess.</p>'; return; }
        const qs = M.findAsk(KB, t, 6), ns = M.findName(KB, t, 4).filter(e => !KB.ents[e].own);
        out.innerHTML = qs.map(q => { const was = H.asked.find(a => a.q === q); return `<button class="g-srow" data-q="${q}" ${was ? 'disabled' : ''}><span>${K.esc(M.say(KB.qs[q], 0))}</span>${was ? '<em>' + PILL[was.r] + '</em>' : ''}</button>`; }).join('')
          + ns.map(e => `<button class="g-srow g-sname" data-e="${e}"><span>${K.esc(cap(KB.ents[e].name))}</span><em>${H.wrong.includes(e) ? 'not it' : 'guess'}</em></button>`).join('')
          || '<p class="g-none">Nothing for these words. Try fewer, or others.</p>';
      };
      fill(); inp.addEventListener('input', fill);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = out.querySelector('button:not([disabled])'); if (b) b.click(); } });
      out.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; sh.close('picked'); if (b.dataset.q != null) ask(+b.dataset.q); else guess(+b.dataset.e); });
      inp.focus();                                   // in the tap itself: a phone opens its keyboard only then
    }

    // ======================================================================
    // The part under the picture
    // ======================================================================
    function render() {
      F.qa('.g-tabs [data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', String(on)); b.setAttribute('aria-pressed', String(on)); });
      F.root.dataset.mode = tab; F.root.dataset.phase = tab === 'genie' ? (GG ? GG.phase : '') : HU && HU.H && HU.H.over ? 'end' : 'play';
      pane.innerHTML = tab === 'genie' ? paneGenie() : paneYou();
      after(); place(); wake();
    }
    const flamesLeft = () => (tab === 'genie' ? (GG && GG.G ? GG.G.left : P.limit) : HU && HU.H ? HU.H.left : P.limit);
    function paneGenie() {
      if (!GG) return '';
      const s = D.state.tally, tally = `<p class="g-tally"><span>Genie <b>${s.genie}</b></span><span>You <b>${s.you}</b></span>${s.best > 1 ? `<span>Streak <b>${s.streak}</b> / best ${s.best}</span>` : ''}</p>`;
      const again = `<button class="ck-b go g-again" data-act="again">${K.icon('restart')}Again</button>`;
      if (GG.phase === 'ask' || GG.phase === 'drum') {
        const fresh = !GG.log.length && !(GG.pre && GG.pre.a != null);
        const text = GG.phase === 'drum' ? '' : GG.q != null && KB ? qText(GG.q) : GG.pre && GG.pre.a == null ? GG.pre.text : '';
        const wait = !text;
        const topics = fresh ? `<div class="ck-chips g-topics" role="radiogroup" aria-label="Topic">${TOPICS.map(([k, l]) => `<button class="ck-chip" role="radio" data-topic="${k}" aria-checked="${GG.topic === k}" aria-pressed="${GG.topic === k}">${l}</button>`).join('')}</div>` : `<p class="g-count2">Question <b>${GG.log.filter(x => x[0] === 'a').length + 1}</b></p>`;
        return `${topics}<p class="g-q" aria-live="polite">${wait ? '<span class="g-dots"><i></i><i></i><i></i></span>' : K.esc(text)}</p>
          <div class="g-ans"><button class="ck-b g-yes" data-a="0" ${wait ? 'disabled' : ''}>${K.icon('check')}Yes</button><button class="ck-b g-no" data-a="4" ${wait ? 'disabled' : ''}>${K.icon('x')}No</button></div>
          <div class="g-ans2"><button class="ck-b" data-a="1" ${wait ? 'disabled' : ''}>Sort of</button><button class="ck-b" data-a="2" ${wait ? 'disabled' : ''}>Don\u2019t know</button><button class="ck-b g-undo" data-act="undo" aria-label="Back one question" ${GG.log.length ? '' : 'disabled'}>${K.icon('undo')}</button></div>`;
      }
      if (GG.phase === 'guess') {
        const ent = KB.ents[GG.e];
        return `<p class="g-count2">Guess<b>${4 - GG.G.guesses}</b>of 3</p><p class="g-q g-name">${K.esc(cap(ent.name))}?</p>
          <div class="g-ans"><button class="ck-b g-yes" data-act="right">${K.icon('check')}Yes!</button><button class="ck-b g-no" data-act="wrong">${K.icon('x')}No</button></div>
          <div class="g-ans2"><span></span><span></span><button class="ck-b g-undo" data-act="undo" aria-label="Back one question">${K.icon('undo')}</button></div>`;
      }
      if (GG.phase === 'won') return `<p class="g-count2">Found in <b>${GG.qn}</b></p><p class="g-q g-name">${K.esc(cap(KB.ents[GG.G.log[GG.G.log.length - 1].guess].name))}.</p><div class="g-ans g-one">${again}</div>${tally}`;
      if (GG.phase === 'lost') return `<p class="g-count2">You win</p><div class="g-findrow"><input class="ck-in g-find" placeholder="What was it?" autocomplete="off" spellcheck="false" enterkeyhint="done" maxlength="60"></div><div class="g-found"></div><div class="g-ans g-one">${again}</div>`;
      if (GG.phase === 'teach') { const o = GG.other != null ? KB.ents[GG.other] : null; return `<p class="g-count2">Teach it</p><p class="g-q g-small2">${o ? 'What would tell ' + K.esc(GG.what) + ' from ' + K.esc(o.name) + '?' : 'Thanks.'}</p><div class="g-findrow"><input class="ck-in g-tq" placeholder="Does it \u2026? (yes for yours)" autocomplete="off" maxlength="120" enterkeyhint="done"></div><div class="g-ans"><button class="ck-b go" data-act="teach">${K.icon('check')}Save</button><button class="ck-b" data-act="skipteach">Skip</button></div>`; }
      if (GG.phase === 'done') return `<p class="g-count2">${K.esc(cap(GG.what || ''))}</p><p class="g-q g-small2">Next time it knows.</p><div class="g-ans g-one">${again}</div>${tally}`;
      return '';
    }
    function paneYou() {
      if (tab === 'daily' && (!HU || HU.kind !== 'daily')) {
        const d = D.state.days[today];
        if (d) return `<div class="g-count"><b class="g-num">${d.won ? d.q : '\u2715'}</b><span>${d.won ? 'questions today' : 'not found today'}</span></div><p class="g-marks" aria-label="Your answers">${K.esc(d.marks || '')}</p><p class="g-tally"><span>A new one tomorrow.</span></p><div class="g-ans"><button class="ck-b go" data-act="share">${K.icon('share')}Share</button><button class="ck-b" data-act="free">${K.icon('search')}Play another</button></div>`;
      }
      if (!HU || !HU.H) return `<div class="g-count"><b class="g-num"><span class="g-dots"><i></i><i></i><i></i></span></b><span>it could be</span></div>`;
      const H = HU.H, n = HU.shownN == null ? H.cand.length : HU.shownN;
      const last = HU.last ? `<p class="g-last"><span>${K.esc(M.say(KB.qs[HU.last.q], 0))}</span><em class="g-pill g-${HU.last.r}">${PILL[HU.last.r]}</em></p>` : `<p class="g-last g-hint">${H.wrong.length ? '' : 'Ask, and watch the number fall.'}</p>`;
      if (H.over) {
        const s = D.state.hunt, ent = KB.ents[H.e];
        const rows = H.won ? `<span>${K.stars(HU.stars)}</span><span>${K.plural(H.used, 'question')}</span>${HU.kind === 'free' && s.won ? `<span>best ${s.best} \u00b7 average ${(s.qs / s.won).toFixed(1)}</span>` : ''}` : `<span>Out of questions</span>`;
        return `<div class="g-count g-end"><b class="g-num g-it">${K.esc(cap(ent.name))}</b><span>${H.won ? 'found' : 'it was'}</span></div><p class="g-tally">${rows}</p>
          <div class="g-ans g-one">${HU.kind === 'daily' ? `<button class="ck-b go" data-act="share">${K.icon('share')}Share</button><button class="ck-b" data-act="free">Play another</button>` : `<button class="ck-b go g-again" data-act="next">${K.icon('next')}Next</button>`}</div>`;
      }
      const cards = H.cand.length <= 12 ? `<div class="g-cards">${Game.likely(KB, H, 12).map(e => `<button class="g-card" data-g="${e}"><canvas width="40" height="34" aria-hidden="true" data-draw="${e}"></canvas><span>${K.esc(cap(M.strip(KB.ents[e].name)))}</span></button>`).join('')}</div>` : '';
      const six = HU.six.length ? HU.six.map((q, i) => `<button class="g-qb" data-ask="${q}"><kbd>${i + 1}</kbd><span>${K.esc(M.say(KB.qs[q], 0))}</span></button>`).join('') : '<span class="g-dots g-qwait"><i></i><i></i><i></i></span>';
      return `<div class="g-count"><b class="g-num">${K.num(n)}</b><span>${n === 1 ? 'thing it could be' : 'things it could be'}</span></div>${last}${cards}
        <div class="g-six${cards ? ' g-few' : ''}">${six}</div>
        <button class="ck-b g-type" data-act="search">${K.icon('search')}<span>Ask or guess anything\u2026</span></button>`;
    }
    function after() {
      pane.querySelectorAll('canvas[data-draw]').forEach(c => { const e = +c.dataset.draw; if (KB && KB.ents[e]) thingInto(c, KB.ents[e]); });
      const inp = pane.querySelector('.g-find');
      if (inp) {
        const out = pane.querySelector('.g-found');
        const list = () => {
          const t = inp.value.trim(), ids = t ? M.findName(KB, t, 3) : [];
          out.innerHTML = ids.map(i => `<button class="g-srow" data-pick="${i}"><span>${K.esc(cap(KB.ents[i].name))}</span>${K.icon('next')}</button>`).join('') + (t.length > 1 ? `<button class="g-srow g-new" data-act="teachname"><span>Something new: <b>${K.esc(t)}</b></span>${K.icon('plus')}</button>` : '');
        };
        inp.addEventListener('input', list);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = out.querySelector('button'); if (b) b.click(); } });
      }
      const tq = pane.querySelector('.g-tq'); if (tq) tq.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); teachSave(tq.value); } });
    }

    // ======================================================================
    // Taps
    // ======================================================================
    F.on(F.root, 'click', ev => {
      const t = ev.target;
      const tb = t.closest(".g-tabs [data-tab]"); if (tb) { setTab(tb.dataset.tab); return; }
      const tp = t.closest('[data-topic]'); if (tp && GG) { P.set('topic', tp.dataset.topic); GG.topic = tp.dataset.topic; Snd.tap(2, 0); restartTopic(); return; }
      const a = t.closest('[data-a]'); if (a && !a.disabled) { answer(+a.dataset.a); return; }
      const q = t.closest('[data-ask]'); if (q) { ask(+q.dataset.ask); return; }
      const g = t.closest('[data-g]'); if (g) { guess(+g.dataset.g); return; }
      const pk = t.closest('[data-pick]'); if (pk) { picked(+pk.dataset.pick); return; }
      if (GG && GG.phase === 'drum' && t.closest('.g-stage, .g-pane')) reveal();
    });
    F.acts({
      again: () => genieStart(), undo: () => undo(), right: () => right(), wrong: () => wrong(),
      teachname: () => { const i = pane.querySelector('.g-find'); teachStart(i && i.value); },
      teach: () => { const i = pane.querySelector('.g-tq'); teachSave(i && i.value); }, skipteach: () => teachSave(''),
      search: () => search(), next: () => youStart(), free: () => { tab = 'you'; P.set('tab', tab); youStart(); },
      share: () => { const d = D.state.days[today]; if (!d) return; K.share({ title: '20 Questions Genie', text: '20 Questions Genie \u00b7 ' + today + '\n' + (d.won ? d.q + ' questions ' : 'not found ') + (d.marks || '') }); }
    });
    function restartTopic() { if (!GG || GG.log.length || (GG.pre && GG.pre.a != null)) return; const t = GG.topic; GG = null; P.set('topic', t); genieStart(); }
    function setTab(t) {
      if (t === tab && !(t === 'daily' && HU && HU.kind !== 'daily')) return;
      Snd.out(); tab = t; P.set('tab', t); bubbleSay(''); shown = null; F.coach.done();
      if (t === 'genie') { HU = null; if (!GG) genieStart(); else { closeness(); render(); } return; }
      GG = GG && GG.phase !== 'won' && GG.phase !== 'done' ? GG : null;
      if (t === 'you') { if (HU && HU.kind === 'free') { render(); return; } HU = null; const r = P.hu && P.hu.kind === 'free' ? P.hu : null; youStart(r); return; }
      if (t === 'daily') { HU = null; if (D.state.days[today]) { render(); return; } const r = P.hu && P.hu.kind === 'daily' && P.hu.day === today ? P.hu : null; youStart(r); }
    }

    // keeps what is going on, to come back to it
    function saveState() {
      if (GG && GG.G && (GG.phase === 'ask' || GG.phase === 'guess' || GG.phase === 'drum') && GG.log.length) P.set('gg', { topic: GG.topic, seed: GG.seed, log: GG.log });
      if (HU && HU.H && !HU.H.over) P.set('hu', { kind: HU.kind, seed: HU.seed, day: HU.day, e: KB.ents[HU.H.e].id, rep: Game.replayOf(KB, HU.H) });
    }

    // ======================================================================
    // Settings
    // ======================================================================
    function settings() {
      const box = K.el('div', { class: 'g-set' }), add = n => box.append(n);
      add(K.toggle({ label: 'Sound', value: F.soundOn, onChange: on => { F.setSound(on); Snd.on = on; } }));
      add(K.el('p', { class: 'ck-k' }, 'Questions'));
      add(K.seg({ options: [[25, '25'], [20, '20'], [15, '15']], value: P.limit, label: 'Questions', onChange: v => { P.set('limit', +v); } }));
      add(K.toggle({ label: 'Read aloud', value: !!P.speak, onChange: on => { P.set('speak', on ? 1 : 0); Voice.on = on; if (on) Voice.say('Think of something.'); else Voice.stop(); } }));
      const n = D.state.own.things.length + D.state.own.asks.length;
      add(K.el('button', { type: 'button', class: 'ck-b no full', disabled: !n && !Object.keys(D.state.own.fixes).length, onclick: () => { F.confirm({ title: 'Forget what you taught it?', text: K.plural(n, 'thing and question', 'things and questions') + ' you taught it, and its corrections.', ok: 'Forget', no: true }).then(y => { if (!y) return; Game.forget(D.state.own); D.save(); relearn(); F.unsheet(); }); } }, 'Forget what I taught'));
      F.sheet({ title: 'Settings', node: box });
    }

    // ======================================================================
    // The picture
    // ======================================================================
    function layout() {
      const r = stage.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height);
      if (!W || !H) return;
      C.size(W, H); bgKey = ''; place(); draw(); wake();
    }
    function place() {
      if (!W) return;
      const top = Math.min(30, H * 0.1);                         // the flames along the top
      let u = Math.min((H - top) * 0.74, W * 0.62), x = W * 0.5, y = H * 0.94;
      if (tab !== 'genie') { u = Math.min((H - top) * 0.7, W * 0.5); x = W * (W > H * 1.3 ? 0.62 : 0.6); }
      look.x = x; look.y = y; look.u = u;
      if (!sm.u) { sm.x = x; sm.y = y; sm.u = u; }
      if (bubble.textContent) seatBubble();
    }
    function wake() { idle = 0; L.start(); }
    const L = F.loop((dt, t) => {
      idle += dt;
      const k = still ? 1 : 1 - Math.exp(-dt * 5);
      sm.x += (look.x - sm.x) * k; sm.y += (look.y - sm.y) * k; sm.u += (look.u - sm.u) * k;
      look.rise += (look.riseT - look.rise) * (still ? 1 : 1 - Math.exp(-dt * (look.riseT < look.rise ? 4 : 7)));
      look.sure += (look.sureT - look.sure) * (still ? 1 : 1 - Math.exp(-dt * 2.5));
      if (shown) shown.k = Math.min(1, shown.k + dt / 0.5);
      gest.t += dt; ghostT += dt;
      Fig.step(Fg, idle > 20 ? 0 : dt, still);
      sparks = sparks.filter(s => { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt; return s.t > 0; });
      // alive while something happens; after a while only breathing, slower; then still
      if (idle < 8 || (idle < 20 && Math.floor(t * 30) % 2 === 0)) draw();
      if (idle > 20 && !sparks.length) L.stop();
    }, true);
    F.on(F.root, 'pointerdown', () => wake(), { passive: true });
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { const r = stage.getBoundingClientRect(); if (Math.round(r.width) !== W || Math.round(r.height) !== H) layout(); }); ro.observe(stage); F.off(() => ro.disconnect()); }
    F.on(C.el, 'pointerup', e => {                              // touch its head: it is delighted
      const r = C.el.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, head = Fig.headFrame(Fg), hx = sm.x + head.x * sm.u, hy = sm.y + head.y * sm.u;
      if (GG && GG.phase === 'drum') { reveal(); return; }
      if (Math.hypot(px - hx, py - hy) < sm.u * 0.3) { const was = Fg.want; Fg.want = 'delighted'; Snd.tap(0, 4); wake(); F.later(() => { if (Fg.want === 'delighted') Fg.want = was === 'delighted' ? 'calm' : was; }, 1200); }
    });
    F.onTheme(() => { bgKey = ''; draw(); });

    // a nod, a shake, a stroke of the beard, a bow: offsets for one frame
    function gesture() {
      const k = gest.t, o = { lean: 0, tilt: 0 };
      if (still) return o;
      if (gest.kind === 'nod' && k < 0.7) o.lean = 0.12 * Math.sin(k / 0.7 * Math.PI * 3) * (1 - k / 0.7);
      if (gest.kind === 'shake' && k < 0.7) o.tilt = 0.13 * Math.sin(k / 0.7 * Math.PI * 4) * (1 - k / 0.7);
      if (gest.kind === 'shrug' && k < 0.8) o.tilt = 0.1 * Math.sin(k / 0.8 * Math.PI);
      if (gest.kind === 'beard' && k < 1) o.tilt = 0.06 * Math.sin(k * Math.PI * 2);
      if (gest.kind === 'bow' && k < 1.6) o.lean = 0.35 * Math.sin(Math.min(1, k / 1.6) * Math.PI);
      return o;
    }
    function draw() {
      if (!W || !H) return;
      const g = C.clear(), t = Fg.t, key = W + 'x' + H;
      if (bgKey !== key) { bg = Fig.attic(W, H, 0, 5); bgKey = key; }
      g.drawImage(bg, 0, 0, W, H);
      Fig.beam(g, bg, W, H, t);
      const lx = sm.x, ly = sm.y, u = sm.u, sure = tab === 'genie' ? look.sure : 0.35;
      // what it is thinking of, half formed in the smoke
      if (tab === 'genie' && GG && GG.phase === 'ask' && ghosts.length && !still) ghostDraw(g, t, sure);
      // the glow grows as it closes in
      g.save(); g.globalCompositeOperation = 'lighter';
      const halo = Fig.sprite(Fig.C.mid); g.globalAlpha = 0.12 + sure * 0.45; g.drawImage(halo, lx - u * 0.7, ly - u * 1.35, u * 1.4, u * 1.3);
      g.restore(); g.globalAlpha = 1;
      const o = gesture(); Fg.cur.lean += o.lean; Fg.cur.tilt += o.tilt;
      Fig.draw(g, Fg, lx, ly, u, { rise: look.rise, alpha: 0.7 + sure * 0.3 });
      // its eyes light up
      if (look.rise > 0.95 && sure > 0.2) { const h = Fig.headFrame(Fg), gl = Fig.sprite(Fig.C.glow); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (sure - 0.2) * 0.9; [-1, 1].forEach(s => { const ex = lx + (h.x + s * 0.045 * Math.cos(h.a)) * u, ey = ly + (h.y + s * 0.045 * Math.sin(h.a) - 0.005) * u; g.drawImage(gl, ex - u * 0.06, ey - u * 0.06, u * 0.12, u * 0.12); }); g.restore(); g.globalAlpha = 1; }
      Fg.cur.lean -= o.lean; Fg.cur.tilt -= o.tilt;
      Fig.lamp(g, lx, ly, u, { glow: look.rise < 0.9 ? 1 - look.rise : 0.3 + 0.15 * Math.sin(t * 2) + sure * 0.3 });
      if (shown) shownDraw(g, t);
      flames(g, t);
      sparks.forEach(s => { g.globalAlpha = Math.min(1, s.t * 2); g.fillStyle = s.c; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); }); g.globalAlpha = 1;
      if (bubble.textContent) seatBubble();
    }
    // the twenty little flames: one goes out with each question
    function flames(g, t) {
      const n = (tab === 'genie' && GG && GG.G ? GG.G.limit : P.limit), lit = Math.max(0, flamesLeft()), gap = Math.min(16, (W - 24) / n), r = Math.max(2.6, Math.min(4.6, gap * 0.3)), x0 = W / 2 - gap * (n - 1) / 2, y = Math.max(14, Math.min(24, H * 0.07));
      const spr = Fig.sprite([255, 190, 110]);
      for (let i = 0; i < n; i++) {
        const on = i < lit, x = x0 + i * gap, f = on ? 1 + 0.15 * Math.sin(t * 9 + i * 1.7) : 0;
        if (on) {
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55; g.drawImage(spr, x - r * 3, y - r * 3.6, r * 6, r * 6); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
          g.fillStyle = '#ffb347'; g.beginPath(); g.moveTo(x, y - r * 2.1 * f); g.quadraticCurveTo(x + r * 1.2, y - r * 0.2, x, y + r * 0.9); g.quadraticCurveTo(x - r * 1.2, y - r * 0.2, x, y - r * 2.1 * f); g.fill();
          g.fillStyle = '#fff1c4'; g.beginPath(); g.ellipse(x, y + r * 0.1, r * 0.4, r * 0.65, 0, 0, 7); g.fill();
        } else { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x, y + r * 0.4, r * 0.45, 0, 7); g.fill(); }
      }
    }
    // half-formed shapes of what it is thinking of
    function ghostDraw(g, t, sure) {
      const i = Math.floor(ghostT / 1.3) % ghosts.length, k = (ghostT % 1.3) / 1.3, gh = ghosts[i], fade = Math.sin(k * Math.PI);
      const size = sm.u * 0.42, cx = sm.x + sm.u * (W > H ? 0.55 : 0.42) * (i % 2 ? -1 : 1), cy = sm.y - sm.u * 1.05 + Math.sin(t * 0.8) * 6;
      g.save(); g.globalAlpha = Math.min(0.5, 0.08 + gh.p * 0.6) * fade; g.translate(cx, cy); g.rotate(Math.sin(t * 1.3 + i) * 0.08 * (1 - sure)); drawThing(g, gh.ent, 0, 0, size * (0.9 + 0.1 * fade)); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 * fade; const s = Fig.sprite(Fig.C.light); g.drawImage(s, cx - size * 0.7, cy - size * 0.7, size * 1.4, size * 1.4); g.restore(); g.globalAlpha = 1;
    }
    // the guess, out of the smoke: the drawing, or the name set in letters
    function shownDraw(g, t) {
      const S = shown, e = 1 - Math.pow(1 - S.k, 3), size = Math.min(W * (tab === 'genie' ? 0.42 : 0.36), H * 0.42), cx = tab === 'genie' ? W * (W > H ? 0.24 : 0.27) : W * 0.27, cy = H * 0.42;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * e; const p = Fig.sprite(Fig.C.pale); g.drawImage(p, cx - size * 0.8, cy - size * 0.8, size * 1.6, size * 1.6); g.restore();
      g.save(); g.globalAlpha = e; g.translate(cx, cy + (1 - e) * 20); g.scale(0.7 + 0.3 * e, 0.7 + 0.3 * e);
      if (Art && Art.has(S.ent.id)) drawThing(g, S.ent, 0, 0, size);
      else { const name = cap(M.strip(S.ent.name)), fs = Math.max(16, Math.min(size * 0.3, (W * 0.44) / Math.max(4, name.length) * 1.8)); g.font = 'italic 600 ' + Math.round(fs) + 'px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6dc'; g.shadowColor = 'rgba(160,140,255,.9)'; g.shadowBlur = 18; const words = name.split(' '), lines = []; let cur = ''; words.forEach(w => { if ((cur + ' ' + w).trim().length > 12 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); lines.push(cur); const wide = Math.max(...lines.map(l => g.measureText(l).width)), fit = Math.min(1, W * (tab === 'genie' && W <= H ? 0.42 : 0.36) / wide); g.scale(fit, fit); lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.15)); }
      g.restore();
    }
    function puff(n) { if (still || !W) return; for (let i = 0; i < n; i++) sparks.push({ x: sm.x + (Math.random() - 0.5) * sm.u * 0.3, y: sm.y - sm.u * (0.4 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 60, t: 0.6 + Math.random() * 0.6, r: 1 + Math.random() * 2, c: ['#cfc6ff', '#9fe8ff', '#ffffff'][i % 3] }); wake(); }
    function burst() { if (still || !W) return; for (let i = 0; i < 46; i++) sparks.push({ x: sm.x, y: sm.y - sm.u * 0.9, vx: (Math.random() - 0.5) * 260, vy: -40 - Math.random() * 180, t: 0.8 + Math.random() * 0.8, r: 1.5 + Math.random() * 2.5, c: ['#cfc6ff', '#9fe8ff', '#ffd98a', '#ffffff'][i % 4] }); wake(); }

    // ---- things in pictures: the drawing of the thing, or of its kind
    function drawThing(g, ent, x, y, size) { if (Art && Art.draw(g, ent.id, x, y, size, ent.kind)) return; g.fillStyle = 'rgba(255,240,210,.25)'; g.beginPath(); g.arc(x, y, size * 0.25, 0, 7); g.fill(); }
    function thingInto(cv, ent) {
      if (!cv || !ent) return;
      const go2 = () => { const k = Math.min(3, window.devicePixelRatio || 1), w = +cv.getAttribute('width'), h = +cv.getAttribute('height'); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * k; cv.height = h * k; const g = cv.getContext('2d'); g.scale(k, k); drawThing(g, ent, w / 2, h / 2, Math.min(w, h) * 0.95); };
      if (Art) go2(); else needArt().then(go2);
    }
    const shapeCache = new Map();

    // ---- the speech bubble by its head
    function bubbleSay(text, pop) {
      bubble.textContent = text || ''; bubble.classList.toggle('on', !!text);
      if (pop && text) { bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop'); }
      seatBubble();
    }
    function seatBubble() {
      if (!W || !bubble.textContent) return;
      const head = Fig.headFrame(Fg), hx = sm.x + head.x * sm.u, hy = sm.y + head.y * sm.u, bw = Math.min(W * 0.6, 260);
      bubble.style.maxWidth = bw + 'px';
      const left = hx > W * 0.5, x = left ? Math.max(8, hx - sm.u * 0.18 - bubble.offsetWidth) : Math.min(W - bubble.offsetWidth - 8, hx + sm.u * 0.18), y = Math.max(34, Math.min(H - bubble.offsetHeight - 6, hy - sm.u * 0.22));
      bubble.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      bubble.classList.toggle('left', left);
    }

    F.peek = () => ({ tab, ready: !!KB, phase: F.root.dataset.phase, gg: GG && { phase: GG.phase, q: GG.q, pre: !!GG.pre, e: GG.e, asked: GG.G ? GG.G.log.length : 0, guesses: GG.G && GG.G.guesses, left: GG.G && GG.G.left, name: GG.e != null ? KB.ents[GG.e].name : '' }, hu: HU && HU.H && { kind: HU.kind, count: HU.H.cand.length, used: HU.H.used, left: HU.H.left, won: HU.H.won, over: HU.H.over, six: HU.six.slice(), name: KB.ents[HU.H.e].name }, tally: D.state.tally, hunt: D.state.hunt, today: D.state.days[today] || null });
    F.test = { KB: () => KB, M: () => M, GG: () => GG, HU: () => HU, Game, D, P, answer, ask, guess };

    // ---- open: it asks at once; a game left open comes back
    Fg.want = 'calm'; look.rise = still ? 1 : 0.2; Snd.smoke();
    const pt = P.tab === 'you' || P.tab === 'daily' ? P.tab : 'genie';
    if (pt === 'genie') { tab = 'genie'; genieStart(P.gg && P.gg.log && P.gg.log.length ? P.gg : null); }
    else { tab = 'genie'; setTab(pt); }
    needKB(D.state.own).catch(() => {});
  }

  Cade.registerWidget({
    name: '20 Questions Genie',
    description: 'Think of something and the genie finds it in twenty yes-or-no questions, or ask until you know what it has in mind',
    icon: '🧞',
    tags: 'game,20 questions,genie,guess,riddle,yes or no,mind reader,trivia,party,offline,daily,teach',
    open
  });
})();
