/* The Keepers — the open world under every story.
 *
 * A story says what matters to its plot. This layer makes everything else it
 * mentions real enough to handle: the blotter on the desk, the boots by the
 * door, the floor, the sky. Nothing here knows any story; a story may add a
 * world file (keepers-world-<id>.js) to say more about its own places.
 *
 *   Material   what a thing is made of: how it feels, smells, tastes, sounds
 *   Thing      anything that can be looked at or handled, with a material,
 *              a size and a weight; its subclasses differ in what they do
 *              (a Container opens, a Wearable is worn, a Tool lets you do more)
 *   Place      a room's terrain: floor or ground, walls, what is overhead
 *   Weather    what the sky is doing, outdoors and seen from indoors
 *   Person     someone in the story: what they like, whom they know, and what
 *              they think of each player
 *   World      one story's world: World.compile(story) gives the engine a story
 *              with all of this added, and answers what the story itself doesn't
 *
 * Everything is a pure function of the story, its world file and the game
 * state (kept in S.w), so two devices replaying the same events agree.
 * What this layer says is plain narration: it is never read aloud.
 *
 * UMD: window.__KeepersWorld in the page, module.exports in node. */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ helpers
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
  const LANES = ['A', 'B', 'C', 'D'];          // the players a story can have (most have two)
  const cap = (s) => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  const words = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9\- ]+/g, ' ').split(/\s+/).filter(Boolean);
  const listText = (xs) => (xs.length < 2 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + (xs.length > 2 ? ',' : '') + ' and ' + xs[xs.length - 1]);
  const csv = (s) => String(s || '').split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
  function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const choose = (seed, xs) => xs[hash(seed) % xs.length];
  // a change of someone's opinion (Person.shift()) follows what was said after this mark, and is
  // shown on its own, unread: it is the game's note, not anyone's words (World.out())
  const TAIL = '\u0001';
  // one text after another: a spoken line ("@who: …") starts a line of its own
  const then = (a, b) => a + (/^@/.test(b) ? '\n' : ' ') + b;
  const slug = (s) => words(s).join('_').replace(/-/g, '_');
  const round = (n, d) => { const f = Math.pow(10, d || 0); return Math.round(n * f) / f; };
  // Weights and sizes are kept in kilograms and centimeters, and told in pounds and ounces, feet
  // and inches. `exact` is a pair of scales talking: ounces down to a tenth, pounds and ounces.
  const LB = 2.20462262, INCH = 2.54;
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  // the uses a thing gives only from the hand (World.toolFor)
  const IN_HAND = { dry: 1, magnify: 1, far: 1, north: 1, warmth: 1, time: 1 };
  // what a thing would fetch, cheapest first (Thing.worth), and what its stuff is worth to start with
  const WORTH = ['worthless', 'cheap', 'inexpensive', 'moderate', 'valuable', 'precious', 'priceless'];
  const MAT_WORTH = {
    ash: 0, sand: 0, salt: 0, ice: 0, snow: 0, water: 0, smoke: 0, air: 0, light: 0, fire: 0, coal: 0, grass: 0, oil: 1, paint: 1,
    stuff: 1, paper: 1, cloth: 1, wood: 1, rope: 1, wax: 1, rubber: 1, bone: 1, feather: 1, bread: 1, tea: 1, tobacco: 1, stone: 1, iron: 1, flesh: 1,
    glass: 2, ceramic: 2, leather: 2, bakelite: 2,
    oak: 2, steel: 2, brass: 2, copper: 2, bronze: 3, silver: 4, gold: 5, tin: 1, lead: 1, wire: 1, crystal: 3, porcelain: 3, wool: 2, linen: 2, cotton: 1, silk: 3,
    velvet: 3, canvas: 1, oilskin: 2, fur: 3, marble: 3, granite: 2, slate: 1, wine: 2, spirits: 2, beer: 1, coffee: 1, ink: 1, shell: 1, flower: 1, moss: 0, leaf: 0
  };
  // what a thing does that makes it worth having: a glass, a compass, a watch, a pair of scales
  const WORTHY_USE = { far: 1, north: 1, time: 1, weigh: 1, magnify: 1, warmth: 1 };
  // asking for a close look: closely, up close, magnify, or with (through, under) a lens or a glass
  const FAR = /\b(?:closely|close up|up close|magnif\w*)\b|\b(?:with|through|using)\s+(?:the\s+|a\s+|an\s+|my\s+|your\s+)?(?:[a-z']+\s+){0,2}(?:spyglass|telescope|glass|binoculars|field glasses|opera glasses|scope)\b/;
  const CLOSE = /\b(?:closely|close up|up close|magnif\w*|scrutini[sz]e)\b|\b(?:with|through|under|using)\s+(?:the\s+|a\s+|an\s+|my\s+|your\s+)?(?:[a-z']+\s+){0,2}(?:lens|loupe|glass|magnifier|magnifying glass)\b/;
  function weightText(kg, exact) {
    const oz = kg * LB * 16;
    if (oz < 16) return oz < 1 ? (exact ? Math.max(0.1, round(oz, 1)) + ' of an ounce' : 'under an ounce') : plural(Math.round(oz), 'ounce');
    const lb = oz / 16;
    if (exact && lb < 10) { const w = Math.floor(lb), r = Math.round((lb - w) * 16); return r === 16 ? plural(w + 1, 'pound') : plural(w, 'pound') + (r ? ' ' + plural(r, 'ounce') : ''); }
    return plural(lb < 10 ? round(lb, 1) : Math.round(lb), 'pound');
  }
  function sizeText(cm) {
    const units = cm.map((c) => { const n = c / INCH; return n < 24 ? [n < 10 ? Math.max(0.1, round(n, 1)) : Math.round(n), 'inch'] : [n / 12 < 10 ? round(n / 12, 1) : Math.round(n / 12), 'foot']; });
    const name = (u, n) => (u === 'inch' ? (n === 1 ? 'inch' : 'inches') : (n === 1 ? 'foot' : 'feet'));
    if (units.every((u) => u[1] === units[0][1])) return units.map((u) => u[0]).join(' by ') + ' ' + name(units[0][1], 2);
    return units.map((u) => u[0] + ' ' + name(u[1], u[0])).join(' by ');
  }
  // A text that may depend on how the story stands: 'text', or [ 'text' | { if, say } … ] (the first that holds).
  // "Absalom’s body", "Edda’s desk": somebody's own, so never "the" (but "the Mayor’s desk")
  const OWNED = /^(?!(Mayor|Captain|Keeper|Doctor|Master|Porter|Vicar|Rector|Parson|Guard|Chief|Inspector|Professor|Colonel|King|Queen|Station)\b)[A-Z][a-z]+(’|')s\s/;
  const COUNTED = /^(half an? |a |an |some |several |a few |a pair of |a dozen |two |three |four |five |six |seven |eight |nine |ten |a handful of |a heap of |a pile of |a stack of )/i;
  // a text as written, everything in it where it was put (keepers-engine.js: unmark)
  const unmarked = (t) => (root && root.__KeepersEngine ? root.__KeepersEngine : typeof require === 'function' ? require('./keepers-engine.js') : null).unmark(String(t));
  // …and naming what is in a place only while it is there (keepers-engine.js: here)
  // A thing's own words (near: the thing) name what is with it: in its room, or carried with it.
  function pick(c, x, near) {
    const t = pick0(c, x);
    if (t == null || t.indexOf('[[') < 0 || !(c && c.S && c.P && c.W && c.W.E.here)) return t;
    return c.W.E.here(c.S, c.st, near && near.o.room ? near.o.room : c.P.room, t, near ? near.id : null);
  }
  function pick0(c, x) {
    if (x == null || x === false) return null;
    if (typeof x === 'string') return x;
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) { const r = x[i]; if (typeof r === 'string') return r; if (r && (!r.if || c.cond(r.if))) return String(r.say != null ? r.say : r.text); } return null; }
    if (typeof x === 'object') return !x.if || c.cond(x.if) ? String(x.say != null ? x.say : x.text) : null;
    return String(x);
  }
  function singular(w) {
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
    if (/(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
    if (/s$/.test(w) && !/ss$/.test(w) && w.length > 3) return w.slice(0, -1);
    return w;
  }
  function catalog() {
    if (root && root.__KeepersCatalog) return root.__KeepersCatalog;
    if (typeof require === 'function') { try { return require('./keepers-catalog.js'); } catch (e) { /* none */ } }
    return { materials: { stuff: { feel: 'just as it looks', smell: 'nothing in particular', taste: 'nothing', knock: 'a small sound' } }, kinds: {}, terrains: {}, weathers: {} };
  }
  function worldData(id) {
    if (root && root.__KeepersWorlds && root.__KeepersWorlds[id]) return root.__KeepersWorlds[id];
    if (typeof require === 'function') { try { return require('./keepers-world-' + id + '.js'); } catch (e) { /* none */ } }
    return null;
  }

  // ------------------------------------------------------------------ materials
  class Material {
    constructor(id, table) {
      let d = table[id] || table.stuff || {}, chain = [d], rootId = id;
      while (d.like && table[d.like] && chain.length < 6) { rootId = d.like; d = table[d.like]; chain.push(d); }
      const m = Object.assign.apply(null, [{}].concat(chain.reverse()));
      this.id = table[id] ? id : 'stuff';
      this.root = table[id] ? rootId : 'stuff';
      this.feel = m.feel || 'just as it looks'; this.smell = m.smell || 'nothing in particular';
      this.taste = m.taste || 'nothing you want more of'; this.knock = m.knock || 'a small, plain sound';
      ['burns', 'breaks', 'tears', 'cuts', 'soft', 'wet', 'food', 'drink', 'cold', 'warm', 'hot', 'air'].forEach((f) => { this[f] = !!m[f]; });
    }
    get name() { return this.id === 'stuff' ? '' : this.id; }
    // what a magnifying glass shows
    get fine() {
      const r = this.root;
      if (r === 'paper') return 'the fibers of the paper, and the furrows where a pen pressed hard';
      if (r === 'wood') return 'the grain, close as a fingerprint, and one old wormhole';
      if (r === 'iron' || r === 'brass') return 'a web of fine scratches, most of them running the same way';
      if (r === 'glass') return 'a single bubble caught in it, no bigger than a pinhead';
      if (r === 'cloth') return 'the weave, and one pulled thread';
      if (r === 'leather') return 'pores, creases, and the ghost of a stitch line';
      if (r === 'stone' || r === 'ceramic') return 'tiny pits and glints, a landscape in miniature';
      if (r === 'grass') return 'veins branching finer and finer, and a very small insect minding its own business';
      return 'nothing your eye had missed, only more of it';
    }
  }

  // ------------------------------------------------------------------ things
  // Every verb a thing answers is a method v_<verb>(c) → text (said to the actor),
  // true (handled; it has spoken for itself) or null (not its business).
  // `c` is the moment: who acts, the state, what they carry (see World.moment).
  class Thing {
    constructor(W, id, o) {
      this.W = W; this.id = id; this.o = o;
      this.cls = o.cls || 'Thing'; this.kind = o.kind || null; this.plot = !!o.plot;
      this.name = o.name; this.many = !!o.many; this.proper = o.proper != null ? !!o.proper : OWNED.test(String(o.name || ''));
      this.material = W.material(o.of || 'stuff');
      this.size = (o.size || [20, 20, 20]).slice(0, 3); while (this.size.length < 3) this.size.push(this.size[0] || 10);
      this.kg = o.kg == null ? 1 : +o.kg;
      this.owner = o.owner || null; this.home = o.room || null;
      this.gives = words(o.gives || '');
      this.tags = new Set(words(o.tags || '').concat([this.cls.toLowerCase(), this.material.id, this.material.root], words(this.kind || ''), words(this.name)).filter(Boolean));
    }
    // --- grammar
    // a name that counts itself is "the" what it counts: "the three pens", "the half loaf", "the papers"
    get the() { return this.proper ? this.name : this.bare ? 'the ' + this.name.replace(/^half an? /i, 'half ').replace(/^(?:a few |some |several |an? )/i, '') : 'the ' + this.name; }
    get bare() { return !this.o.article && COUNTED.test(this.name); }      // "half a loaf", "three pens": the name counts itself
    get a() { return this.proper || this.bare ? this.name : (this.o.article || (/^pair of /i.test(this.name) ? 'a' : this.many ? 'some' : /^[aeiou]/i.test(this.name) ? 'an' : 'a')) + ' ' + this.name; }
    get The() { return cap(this.the); }
    get it() { return this.many ? 'them' : 'it'; }
    get It() { return this.many ? 'They' : 'It'; }
    get they() { return this.many ? 'they' : 'it'; }
    get is() { return this.many ? 'are' : 'is'; }
    get s() { return this.many ? '' : 's'; }
    // --- measure
    get liters() { return this.size[0] * this.size[1] * this.size[2] / 1000; }
    get longest() { return Math.max(this.size[0], this.size[1], this.size[2]); }
    // what folds (cloth, rope, leather) is as awkward as its bulk, not its length: a scarf is no armful
    get bulky() { return (this.longest > 70 && !this.material.soft) || this.liters > 40; }
    get pocket() { return (this.longest <= 32 || !!this.material.soft) && this.liters <= 1; }      // goes in a coat pocket; the rest needs a hand
    get portable() { return false; }
    get counts() { return !this.plot; }                  // a story's own things never weigh you down
    get holds() { return 0; }
    // --- what it would fetch: a step of WORTH, 0 (worthless) to 6 (priceless). A world file may say
    // (`value: 'precious'`, or a step); else its stuff decides, and what it does: a machine, an
    // instrument, a clock or a glass is worth more than its brass. Priceless only when said so.
    get worth() {
      const v = this.o.value;
      if (v != null) { const i = typeof v === 'number' ? v : WORTH.indexOf(String(v)); if (i >= 0) return Math.max(0, Math.min(6, Math.round(i))); }
      const m = this.material;
      let w = MAT_WORTH[m.id] != null ? MAT_WORTH[m.id] : MAT_WORTH[m.root] != null ? MAT_WORTH[m.root] : 1;
      if (/^(Machine|Instrument|Clock)$/.test(this.cls) || this.gives.some((g) => WORTHY_USE[g])) w += 1;
      if (this.is_('antique') || this.is_('jewel') || this.is_('jewelry')) w += 1;
      // food is cheap, unless it comes on silver (a toast rack is the rack as much as the toast)
      if ((this instanceof Food || this instanceof Drink) && !this.is_('spirits') && w < 3) w = Math.min(w, 1);
      if (this.liters > 200 && w < 3) w += 1;              // a wardrobe of pine costs more than a spoon of it
      return Math.max(0, Math.min(5, w));
    }
    get worthWord() { return WORTH[this.worth]; }
    // what it is made of, in words: the world file's own (`made: 'brass and walnut'`), else its stuff
    get madeOf() { return this.o.made ? String(this.o.made) : this.material.name; }
    // something its owner would not part with (`dear: true`), and what they keep for its memories
    get dear() { return !!this.o.dear || this.is_('keepsake') || this.is_('heirloom'); }
    sizePhrase() {
      const L = this.longest;
      if (L < 3) return 'smaller than a thumbnail';
      if (L < 9) return 'small enough to close your hand around';
      if (L < 22) return 'about the size of your hand';
      if (L < 45) return 'about as long as your forearm';
      if (L < 90) return 'as long as your arm';
      if (L < 150) return this.size[2] >= L ? 'chest-high' : 'as wide as your two arms can reach';
      if (L < 230) return this.size[2] >= L ? 'about your own height' : 'longer than you are tall';
      return 'a good deal bigger than you are';
    }
    weightPhrase() {
      const k = this.kg;
      if (k < 0.02) return 'weigh' + this.s + ' almost nothing';
      if (k < 0.2) return this.is + ' light as a letter';
      if (k < 1) return this.is + ' light in the hand';
      if (k < 3) return (this.many ? 'have' : 'has') + ' a comfortable weight';
      if (k < 8) return this.is + ' heavier than ' + (this.many ? 'they look' : 'it looks');
      if (k < 25) return this.is + ' a two-handed weight; you would not carry ' + this.it + ' far';
      return this.is + ' far too heavy to shift';
    }
    exactWeight() { return weightText(this.kg, true); }
    exactKg() { return this.exactWeight(); }      // the old name, kept for callers
    exactSize() { return sizeText(this.size); }
    is_(tag) { return this.tags.has(tag); }
    // --- where it is, and what state it is in
    at(S) { return S.items[this.id]; }
    heldBy(c) { return this.o.t === 'item' && c.S.items[this.id] === c.me; }
    state(S, k) { return S.w[k] ? S.w[k][this.id] : undefined; }
    set(S, k, v) { S.w[k] = S.w[k] || {}; if (v == null) delete S.w[k][this.id]; else S.w[k][this.id] = v; }
    txt(c, k) { return pick(c, this.o[k], this); }
    // what of it is kept back for now: a world file's `conceal: { made: '!solved:blueprint' }` (true:
    // always) keeps what it is made of, its weight or its worth off the page and out of the senses,
    // so a twist isn't given away by an item sheet. One's own hand is never weighed or priced.
    concealed(S, fact, pl) {
      if (this.limb && (fact === 'weight' || fact === 'worth')) return true;
      const x = this.o.conceal && this.o.conceal[fact];
      if (x == null || x === false) return false;
      if (x === true || !S) return true;
      const W = this.W, me = pl || 'A';
      return !!W.E.cond(S, W.story, { S: S, story: W.story, W: W, me: me, them: me === 'A' ? 'B' : 'A' }, x);
    }
    frag(c, k) { const t = pick(c, this.o[k], this); return t ? String(t).replace(/[.\s]+$/, '') : t; }      // a phrase the sentence finishes
    // --- looking
    plain() {
      const m = this.material.name;
      return cap(this.a) + ': ' + (m ? m + ', ' : '') + this.sizePhrase() + '.';
    }
    describe(c) { if (this.o.fits && this.o.fits.desc && this.whole(c.S)) return String(pick(c, this.o.fits.desc, this)); return this.txt(c, 'desc') ? String(this.txt(c, 'desc')) : this.plain(); }
    // The part it is short of (`fits: { of: 'jigpiece', say: '…', desc: '…' }`): put in, used on it, or in
    // your hand when you ask to mend it, the part goes in for good, and from then on the thing is whole
    // (`desc`: how it looks then; its picture is <thing>_completed).
    get lacks() { return this.o.fits ? this.W._ref(this.home, this.o.fits.of) : null; }
    whole(S) { return !!this.o.fits && this.state(S, 'form') === 'completed'; }
    fit(c, th) {
      if (!th || !this.o.fits || th.id !== this.lacks || this.whole(c.S)) return null;
      if (c.S.items[th.id] !== c.me) return 'You would need to be holding ' + th.the + '.';
      c.S.items[th.id] = null; this.set(c.S, 'form', 'completed');
      this.show(c, ['completed']); c.sound('click');
      c.see('{me} puts ' + th.the + ' in ' + this.the + ', and it fits.');
      return pick(c, this.o.fits.say, this) || 'You put ' + th.the + ' in, and it fits.';
    }
    notes(c) {
      const out = [];
      if (this.owner && c.st.npcs[this.owner] && !this.plot) out.push(this.It + ' belong' + this.s + ' to ' + c.st.npcs[this.owner].name + '.');
      // a lens in hand is used when you ask for a close look ("look closely at", "examine it with the
      // glass"), never on itself; unasked, it only says there is something to be found, when there is
      const lens = c.tool('magnify');
      if (lens && lens.id !== this.id && this.material.id !== 'air') {
        const own = this.frag(c, 'fine'), asked = CLOSE.test(c.raw || '');
        if (asked) out.push('Through ' + lens.the + ': ' + (own || this.material.fine) + '.');
        else if (own) out.push(choose(this.id, ['There is more to ' + this.it + ' than the eye gives; ' + lens.the + ' might find it.', 'Something about ' + this.it + ' would bear a closer look.']));
      }
      return out;
    }
    v_examine(c) {
      const raw = c.raw;
      if (/\b(under|beneath|below|underneath)\b/.test(raw)) { this.pic(c, 'under'); return this.under(c); }
      if (/\bbehind\b/.test(raw)) return this.behind(c);
      // looking into it, or into a part of it ("look in the caddy" on the shelf: inside_caddy)
      const into = /\b(?:in|inside|into)\s+(?:the\s+|a\s+|an\s+|his\s+|her\s+|its\s+)?([a-z]+)/.exec(raw);
      if (into && (!this.isOpen || this.isOpen(c.S))) this.show(c, ['inside_' + singular(into[1]), 'inside', 'open']);
      if (/\b(in|inside|into|through)\b/.test(raw) && this.inside) return this.inside(c);
      if (this.oneOf(c)) this.show(c, ['single']);
      return [this.describe(c)].concat(this.notes(c)).join(' ');
    }
    // --- its picture: how it looks just now, best first ('open', 'lit', 'empty' …). The game shows
    // the first of these it has a picture of (<story>/things/<id>_<look>), else the thing as it always is.
    looks(S) { const f = this.state(S, 'form'); return (f ? [f] : []).concat(this.o.puzzle && S.solved && S.solved[this.o.puzzle] ? ['completed'] : []); }
    // A puzzle of the story's on it (`puzzle: <id>`, a crossword): doing it, writing in it or filling it in
    // opens the puzzle, wherever it is: in the room, on the desk or in the bag.
    puzzle(c) {
      const pid = this.o.puzzle, pz = c.st.puzzles && c.st.puzzles[pid];
      if (!pz) return null;
      if (c.S.solved[pid]) return this.txt(c, 'doneText') || cap(this.the) + ' ' + this.is + ' done: every square filled.';
      if (pz.can && !c.cond(pz.can)) return null;
      c.ctx.puzzle(pid);
      c.sound('unfold');
      c.see('{me} settles down with ' + this.the + '.');
      return this.txt(c, 'puzzleText') || 'You find a pencil, and look at the clues.';
    }
    // the picture of the moment: one of its other views, best first ('' is the thing itself); the
    // story line this moment says carries them (see World.pics), and the game shows the first it has
    picKeys(p) { return String(p).split(/\s+/).filter(Boolean).map((v) => 'things/' + (v.charAt(0) === '/' ? v.slice(1) : this.id + '_' + v)); }
    show(c, vs, kind) { if (c.show) c.show(vs.map((v) => (kind || 'things') + '/' + this.id + (v ? '_' + v : ''))); }
    // the world file's own picture for a verb (`pics: { turn: 'spinning', under: 'bare' }`)
    // and its own sound for a verb (`fx: { wave: 'flag' }`)
    // ('/<id>_<look>': a picture of another thing)
    pic(c, v) { const p = this.o.pics && this.o.pics[v]; if (p && c.show) c.show(this.picKeys(p)); if (this.o.fx && this.o.fx[v] && c.sound) c.sound(this.o.fx[v]); }
    // the command names one of them ("examine the pen", of three pens): its picture is of one
    oneOf(c) {
      const mine = words(this.name + ' ' + (this.o.also || ''));
      return words(c.raw).some((w) => singular(w) === w && mine.some((n) => n !== w && singular(n) === w));
    }
    under(c) { return this.secret(c, 'under') || (this.portable ? 'You lift ' + this.the + '. Nothing under ' + this.it + ' but where ' + (this.many ? 'they were' : 'it was') + '.' : 'You get down and look under ' + this.the + ': dust, and a darkness that has been left alone a long time.'); }
    behind(c) { return this.secret(c, 'behind') || 'You look behind ' + this.the + '. Nothing has been hidden there; you check twice.'; }
    v_read(c) { return this.txt(c, 'text') ? String(this.txt(c, 'text')) : this.v_examine(c) + ' There is nothing on ' + this.it + ' to read.'; }
    v_search(c) {
      const t = this.secret(c, 'found') || (this.inside ? this.inside(c) : 'You go over ' + this.the + ' carefully. Nothing is hidden in ' + this.it + '.');
      // what a search turns up: the inside of it, or one of the things it names (a bus ticket from a pocket)
      if (!this.isOpen || this.isOpen(c.S)) this.show(c, ['inside'].concat(Array.from(new Set(words(t).filter((w) => w.length > 2 && !SMALL[w]).map((w) => 'single_' + singular(w)))).slice(0, 20), ['open']));
      return t;
    }
    // what looking under, behind or through it turns up: text, or { text, reveals: <thing>, again }
    secret(c, where) { return this.custom(c, where, this.o[where]); }
    // An authored answer: 'text', rules, or { text, if, reveals: <thing key>, again, att: 'npc:+5', set: <flag> }.
    // What it reveals or changes happens once; after that it says `again` (or, with nothing to add, nothing).
    custom(c, key, x) {
      if (x == null) return null;
      if (typeof x === 'string') return x;
      if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) { const r = x[i]; if (typeof r === 'string') return r; if (r && (!r.if || c.cond(r.if))) return this.custom(c, key + i, Object.assign({}, r, { if: null })); } return null; }
      if (x.if && !c.cond(x.if)) return null;
      const k = this.id + ':' + key, S = c.S, text = x.text != null ? x.text : x.say;
      arr(x.set).forEach((f) => { S.flags[f] = 1; });
      if (!x.reveals && !x.att && x.again == null) return text == null ? null : String(text);
      if (S.w.rev[k]) return x.again != null ? String(x.again) : x.reveals ? null : String(text);
      S.w.rev[k] = 1;
      arr(x.reveals).forEach((key2) => { const id = c.W._ref(this.home || c.P.room, key2); if (c.st.items[id] && S.items[id] == null) { S.items[id] = 'room:' + c.P.room; S.w.moved[id] = 1; } });
      let tail = '';
      String(x.att || '').split(/\s+/).filter(Boolean).forEach((a) => { const m = a.match(/^([\w-]+):([+-]?\d+)$/), p = m && c.W.person(m[1]); if (p && c.W.present(c, m[1])) tail += p.shift(c, +m[2]); });
      return String(text != null ? text : 'Something was tucked away there.') + tail;
    }
    // --- the senses
    v_feel(c) { return 'You run your fingers over ' + this.the + ': ' + (this.frag(c, 'feel') || this.material.feel) + '.'; }
    v_smell(c) { return cap(this.the) + ' smell' + this.s + ' of ' + (this.frag(c, 'smell') || this.material.smell) + '.'; }
    v_taste(c) {
      if (this.material.air) return 'You open your mouth to it. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.';
      return 'You touch your tongue to ' + this.the + ', quickly, in case anyone is looking. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.';
    }
    v_listen(c) { return this.txt(c, 'sound') ? String(this.txt(c, 'sound')) : 'You hold still and listen to ' + this.the + '. ' + this.It + ' keep' + this.s + ' ' + (this.many ? 'their' : 'its') + ' own counsel.'; }
    v_knock(c) { return 'You rap ' + this.the + ' with your knuckles: ' + this.material.knock + '.'; }
    v_weigh(c) {
      const sc = c.tool('weigh');
      if (this.o.bolted) return this.txt(c, 'fixedText') || cap(this.the) + ' ' + this.is + ' fastened down. There is no lifting ' + this.it + ' to find out.';
      if (this.kg > 25 || !this.liftable) return 'You are not going to get ' + this.the + ' off the ground to find out. Heavy, is the short answer.';
      if (sc && sc !== this) { sc.show(c, ['tilted']); c.sound('weight'); return 'You try ' + this.the + ' on ' + sc.the + ': ' + this.exactWeight() + '.'; }
      if (sc === this) return cap(this.the) + ' cannot very well weigh ' + (this.many ? 'themselves' : 'itself') + '. You heft ' + this.it + ' instead: ' + this.weightPhrase() + '.';
      return 'You heft ' + this.the + '. ' + this.It + ' ' + this.weightPhrase() + '.' + (c.S.w.hintW ? '' : (c.S.w.hintW = 1, ' (A pair of scales would say exactly.)'));
    }
    v_measure(c) {
      const t = c.tool('measure');
      if (t && t !== this) return 'By ' + t.the + ': ' + this.exactSize() + '.';
      if (t === this) return 'You hold ' + this.the + ' up against ' + (this.many ? 'themselves' : 'itself') + '. Exactly one of ' + this.the + ' long, to nobody’s surprise.';
      return 'By eye, ' + this.the + ' ' + this.is + ' ' + this.sizePhrase() + '.' + (c.S.w.hintM ? '' : (c.S.w.hintM = 1, ' (Something to measure with would say exactly.)'));
    }
    v_material(c) { const m = this.material.name; return m ? cap(this.the) + ' ' + this.is + ' ' + m + ', by the look and the feel.' : 'Hard to say what ' + this.the + ' ' + this.is + ' made of without taking ' + this.it + ' apart.'; }
    v_count(c) { return this.many ? 'You count ' + this.the + '. Enough; none missing that you can tell.' : 'One. You count again to be sure. One.'; }
    get liftable() { return !this.o.bolted; }
    // --- handling
    v_shake(c) { return this.o.bolted ? 'You try. ' + this.The + ' ' + this.is + ' fastened down; the only thing shaken is you.' : 'You give ' + this.the + ' a shake. ' + (this.holds ? this.rattle(c) : 'Nothing rattles, nothing falls out.'); }
    v_push(c) { return this.o.bolted ? 'You lean on ' + this.the + '. ' + this.It + ' ' + this.is + ' fastened down, and stay' + this.s + ' so.' : this.kg > 60 ? 'You lean on ' + this.the + '. You might as well lean on the hill.' : 'You push ' + this.the + ' an inch. ' + this.It + ' scrape' + this.s + '. Nothing else happens.'; }
    v_pull(c) { return this.v_push(c).replace('You push', 'You pull').replace('You lean on', 'You haul at'); }
    v_turn(c) { return this.portable ? 'You turn ' + this.the + ' over in your hands. The other side is much like the first.' : cap(this.the) + ' will not turn.'; }
    // dipping it in something: a pen in ink (a fountain pen fills), anything in a drink or water
    v_dip(c) {
      const o = c.other;
      if (!o) return 'Dip ' + this.the + ' in what?';
      if (o === this) return 'Not in ' + this.itself + '.';
      const inky = /\bink/.test(o.name + ' ' + (o.o.also || '')) || (o.material && o.material.id === 'ink');
      const wet = inky || o.cls === 'Drink' || /\b(water|tea|coffee|brandy|wine|soup|milk|bath|basin|bucket|pond|puddle|sink|trough)\b/.test(o.name + ' ' + (o.o.also || ''));
      if (!wet) return 'There is nothing in ' + o.the + ' to dip ' + this.the + ' in.';
      if (inky && this.gives.indexOf('write') >= 0) {
        c.sound('sip');
        return /\bfountain\b/.test(this.name + ' ' + (this.o.also || '')) ? 'You unscrew ' + this.the + ' and fill it from ' + o.the + '. It drinks the ink with a small, satisfied sound. Ready to write.' : 'You dip the nib in ' + o.the + '. It comes up wet and black, ready to write.';
      }
      if (inky) return 'You dip ' + this.the + ' in ' + o.the + '. It comes out stained blue-black, and none the better for it.';
      return 'You dip ' + this.the + ' in ' + o.the + '. It comes out wet, and none the better for it.';
    }
    v_boost(c) { return this.v_weigh(c); }
    v_hold(c) {
      if (/^(touch|feel|stroke|pat)\b/.test(c.raw)) return this.o.verbs && this.o.verbs.feel != null ? this.do(c, 'feel') : this.v_feel(c);
      if (/^press\b/.test(c.raw)) return 'You press ' + this.the + '. Nothing gives.';
      return 'You hold ' + this.the + ' for a moment. Nothing happens.';
    }
    v_squeeze(c) { return this.material.soft ? 'You squeeze ' + this.the + '. ' + this.It + ' give' + this.s + ', and then come' + this.s + ' slowly back.' : 'You squeeze ' + this.the + '. ' + this.It + ' do' + (this.many ? '' : 'es') + ' not give at all.'; }
    v_kick(c) { return this.material.soft ? 'You kick ' + this.the + '. ' + this.It + ' take' + this.s + ' it without complaint.' : 'You kick ' + this.the + '. ' + this.The + ' win' + this.s + '.'; }
    v_hit(c) { return this.material.breaks ? 'You think about what ' + this.the + ' would look like in pieces, and who would have to be told. You do not.' : 'You hit ' + this.the + '. Your hand reports back: ' + this.material.knock + ', and a mistake.'; }
    v_throw(c) {
      if (!this.heldBy(c)) return this.portable ? 'You would have to be holding ' + this.it + ' first.' : 'You are not going to throw ' + this.the + ' anywhere.';
      if (this.plot) return 'You weigh ' + this.the + ' in your hand, and think better of it. You may need ' + this.it + '.';
      c.S.items[this.id] = 'room:' + c.P.room; this.set(c.S, 'worn', null);
      c.see('{me} throws ' + this.the + ' across the room, for reasons of their own.');
      return 'You throw ' + this.the + '. ' + this.It + ' land' + this.s + ' ' + (this.material.breaks ? 'with a noise that makes you wince, but in one piece.' : 'a little way off, and lie' + this.s + ' there.');
    }
    v_cut(c) {
      const k = c.tool('cut');
      if (!k) return 'You have nothing to cut with.';
      if (k === this) return 'It will not cut itself.';
      if (this.plot || !this.material.cuts) return this.plot ? 'Not ' + this.the + '. You may need ' + this.it + ' whole.' : cap(k.the) + ' skates off ' + this.the + ' and leaves no mark.';
      return 'You set ' + k.the + ' to ' + this.the + ', and stop. ' + this.It + ' ' + this.is + ' not yours to spoil.';
    }
    v_tear(c) { return this.material.tears ? 'You take ' + this.the + ' in both hands, and find you would rather not. Someone made ' + this.it + ' to last.' : cap(this.the) + ' will not tear.'; }
    v_fold(c) { return this.material.tears && this.portable ? 'You fold ' + this.the + ' once, think better of it, and smooth ' + this.it + ' flat again.' : cap(this.the) + ' ' + (this.many ? 'do' : 'does') + ' not fold.'; }
    v_burn(c) {
      if (!c.tool('light')) return 'You have nothing to light ' + this.it + ' with.';
      if (!this.material.burns) return cap(this.the) + ' will not burn.';
      return 'You strike a light, and hold it near ' + this.the + ', and then you think about the rest of the building. You put it out.';
    }
    v_light(c) { return this.v_burn(c); }
    v_extinguish(c) { return cap(this.the) + ' ' + this.is + ' not alight.'; }
    v_switchon(c) { return 'There is nothing on ' + this.the + ' to switch on.'; }
    v_switchoff(c) { return 'There is nothing on ' + this.the + ' to switch off.'; }
    v_clean(c) {
      if (/^rub\b/.test(c.raw) && this.is_('light')) return 'You rub ' + this.the + '. No smoke, no voice, no three wishes. The brass is a little brighter.';
      return 'You wipe ' + this.the + ' with your cuff. ' + this.It + ' ' + this.is + ' a little cleaner. Your cuff is a little dirtier. The world balances.';
    }
    v_tie(c) { const t = c.tool('tie'); return t ? 'You could tie ' + t.the + ' round ' + this.the + ', but to what end? You leave it.' : 'You have nothing to tie ' + this.it + ' with.'; }
    v_blow(c) { return this.kg < 0.05 && this.portable ? 'You blow on ' + this.the + '. ' + this.It + ' shift' + this.s + ' a finger’s width.' : 'You blow on ' + this.the + '. A little dust leaves.'; }
    v_point(c) { c.see('{me} points at ' + this.the + '.'); return 'You point at ' + this.the + '.'; }
    v_wave(c) { return 'You wave at ' + this.the + '. ' + this.It + ' do' + (this.many ? '' : 'es') + ' not wave back.'; }
    v_think(c) { return 'You think about ' + this.the + '. Try *examine*, *touch*, *smell* or *weigh* for something more definite.'; }
    v_hug(c) { return 'You give ' + this.the + ' a brief, slightly embarrassing hug.' + (this.material.cold ? ' Cold.' : this.material.warm ? ' Warm, at least.' : ''); }
    v_kiss(c) { return 'You’d rather not. ' + cap(this.material.taste) + ', probably.'; }
    v_climb(c) { return this.kg > 30 && this.size[2] >= 60 ? 'You get a knee up on ' + this.the + ', see nothing new from there, and climb down feeling watched.' : 'You can’t climb ' + this.the + '.'; }
    v_sit(c) { return this.kg > 15 && this.size[2] < 110 ? 'You perch on ' + this.the + ' for a moment. It was not made for it.' : cap(this.the) + ' ' + this.is + ' nothing to sit on.'; }
    v_standon(c) { return this.kg > 15 ? 'You step up onto ' + this.the + ', find the view much the same, and step down.' : 'That would be the end of ' + this.the + '.'; }
    v_lean(c) { return this.kg > 20 ? 'You lean on ' + this.the + '. ' + this.It + ' hold' + this.s + '.' : cap(this.the) + ' would not hold you.'; }
    v_hide(c) { return this.bulky ? 'You crouch behind ' + this.the + ' for a moment. Nobody comes looking. You stand up again.' : 'You could not hide a cat behind ' + this.the + '.'; }
    v_open(c) { return 'You can’t open ' + this.the + '.'; }
    v_close(c) { return 'You can’t close ' + this.the + '.'; }
    // A thing that takes other shapes (`forms: 'open closed'`, 'folded', 'capped', 'collapsed' …):
    // opening, closing, folding and the like put it in one, or back as it always is. Its picture follows.
    reform(c, v, own) {
      const fs = words(this.o.forms), raw = c.raw, opening = v === 'open' || (v === 'fold' && /^unfold\b/.test(raw));
      const want = v === 'open' ? (/^unwrap\b/.test(raw) ? ['unwrapped', 'open'] : /^uncap\b/.test(raw) ? [] : /^extend\b/.test(raw) ? ['extended', 'open', 'unfolded'] : /^uncoil\b/.test(raw) ? ['uncoiled', 'unwound'] : /^unwind\b/.test(raw) ? ['unwound', 'uncoiled']
        : /^unroll\b/.test(raw) ? ['unrolled', 'open', 'unfolded'] : /^uncover\b/.test(raw) ? ['uncovered'] : /^untie\b/.test(raw) ? ['untied', 'open'] : ['open', 'unfolded', 'extended', 'unwrapped', 'uncoiled', 'unwound', 'unrolled', 'uncovered', 'untied'])
        : v === 'fold' ? (opening ? ['unfolded', 'open', 'extended'] : ['folded', 'closed', 'collapsed'])
        : /^(re)?cap\b/.test(raw) ? ['capped'] : /^collapse\b/.test(raw) ? ['collapsed', 'closed', 'folded'] : ['closed', 'folded', 'collapsed', 'capped'];
      const now = this.state(c.S, 'form') || null, other = opening ? SHUT : OPENED;
      let to = want.filter((f) => fs.indexOf(f) >= 0)[0];
      // with no shape of its own that way, the other way round is undone (an open telescope was shut)
      // already so: said as it was asked ("extend" → drawn out, "fold" → folded)
      const asked = ASKED.filter((a) => a[0].test(raw))[0];
      const already = (f) => cap(this.the) + ' ' + this.is + ' already ' + (asked ? asked[2] : v === 'fold' ? (opening ? 'unfolded' : 'folded') : /^extend\b/.test(raw) ? 'drawn out' : /^collapse\b/.test(raw) ? 'closed up'
        : /^(re)?cap\b/.test(raw) ? 'capped' : /^uncap\b/.test(raw) ? 'uncapped' : /^unwrap\b/.test(raw) ? 'unwrapped' : f ? FORM_SAID[f] : opening ? 'open' : 'shut') + '.';
      if (!to) { if (other.indexOf(now) < 0) return already(null); to = null; }
      if (to === now) return already(to);
      this.set(c.S, 'form', to);
      this.show(c, [to || '']);
      if (c.sound) c.sound(formSound(to || now, this.material.root));
      if (own != null) { const r = this.custom(c, 'v.' + v, own); if (r != null) return r; }
      const d = asked ? asked[1] : to ? FORM_DO[to] : FORM_UNDO[now];
      c.see('{me} ' + d[1] + ' ' + this.the + '.');
      return 'You ' + d[0] + ' ' + this.the + '.';
    }
    v_eat(c) { return this.material.food ? this.v_taste(c) : 'You are not hungry enough to eat ' + this.a + '.'; }
    v_drink(c) { return this.material.drink ? this.v_taste(c) : 'You can’t drink ' + this.a + '.'; }
    v_wear(c) { return 'You can’t wear ' + this.a + '.'; }
    v_remove(c) { return 'You aren’t wearing ' + this.the + '.'; }
    v_pet(c) { return 'You pat ' + this.the + ' kindly. ' + this.It + ' do' + (this.many ? '' : 'es') + ' not respond, being ' + (this.many ? '' : this.a.split(' ')[0] + ' ') + this.name + '.'; }
    v_feed(c) { return cap(this.the) + ' ' + this.is + ' not hungry.'; }
    v_empty(c) { return 'There is nothing in ' + this.the + ' to pour out.'; }
    v_fill(c) { return 'You can’t fill ' + this.the + '.'; }
    v_fix(c) { return cap(this.the) + ' ' + this.is + ' not broken, as far as you can tell.'; }
    v_buy(c) { return cap(this.the) + ' ' + this.is + ' not for sale.'; }
    v_use(c) { return this.gives.length ? cap(this.the) + ' ' + this.is + ' for ' + this.gives.map((g) => USES[g] || g).join(', ') + '. Carry ' + this.it + ', and try it.' : null; }
    v_play(c) { return null; }
    v_dig(c) { return null; }
    // why it cannot be picked up
    fixedWhy(c) {
      if (this.txt(c, 'fixedText')) return String(this.txt(c, 'fixedText'));
      if (this.kg > 25) return cap(this.the) + ' ' + this.is + ' far too heavy to carry off.';
      return cap(this.the) + ' ' + this.is + ' fixed where ' + (this.many ? 'they are' : 'it is') + '.';
    }
    // what the world file says this thing does for a verb comes before what its class would do
    do(c, v) {
      const own = this.o.verbs && this.o.verbs[v];
      this.pic(c, v);
      if (this.o.puzzle && PUZZLING[v]) { const r = this.puzzle(c); if (r != null) return r; }
      // mending what is a part short, with the part in hand; and a part put or used, with nothing said of
      // where, goes where it belongs
      if (this.o.fits && v === 'fix') { if (this.whole(c.S)) return 'There is nothing missing from ' + this.the + ' now.'; if (c.S.items[this.lacks] === c.me) return this.fit(c, c.W.thing(this.lacks)); }
      if ((v === 'put' || v === 'use' || v === 'apply') && !c.other) { const h = c.W.lacking(c, this); if (h) return h.fit(c, this); }
      // tying up what was untied (or winding up what was unwound) is closing it again
      const fm = this.state(c.S, 'form'), shape = (v === 'tie' && fm === 'untied') || (v === 'wind' && fm === 'unwound') ? 'close' : v;
      if (this.o.forms && (shape === 'open' || shape === 'close' || shape === 'fold')) { const r = this.reform(c, shape, own); if (r != null) return r; }
      if (v === 'pull' && /^stretch\b/.test(c.raw)) { this.show(c, ['stretched']); c.sound('pluck'); }
      if (own != null) {
        // putting on or taking off in its own words (a line of its own: "You put on the bowler hat.
        // You feel at once like a man in a bank.") still puts it on or takes it off; rules, with their
        // ifs ("not yet": the gloves), are the story's say, and do what they say
        if ((v === 'wear' || v === 'remove') && typeof own === 'string' && (this instanceof Wearable || this instanceof Bag)) {
          const was = this.state(c.S, 'worn'), r0 = this['v_' + v](c);
          if (this.state(c.S, 'worn') === was) return r0;   // it couldn't be done: say why
          const r1 = this.custom(c, 'v.' + v, own);
          return r1 != null ? (c.swapped || '') + r1 : r0;
        }
        const r = this.custom(c, 'v.' + v, own);
        // eating or drinking in its own words still eats or drinks it (see Portions)
        if (r != null) return (v === 'eat' || v === 'drink') && 'portions' in this ? this['v_' + v](c, r) : r;
      }
      const f = this['v_' + v]; return typeof f === 'function' ? f.call(this, c) : null;
    }
  }
  // the shapes a thing can be put in (`forms`), opened and shut, what it is then, and what doing it
  // (and undoing it) is called: to you, and to whoever watches
  // words too small to be a thing found (see v_search)
  const SMALL = { the: 1, and: 1, but: 1, for: 1, with: 1, from: 1, that: 1, this: 1, there: 1, they: 1, them: 1, then: 1, than: 1, his: 1, her: 1, hers: 1, its: 1, their: 1, says: 1, said: 1, only: 1, one: 1, two: 1, three: 1, four: 1, some: 1, all: 1, nothing: 1, else: 1, inside: 1, into: 1, under: 1, over: 1, out: 1, not: 1, has: 1, have: 1, was: 1, were: 1, are: 1, you: 1, your: 1, who: 1, what: 1, which: 1, very: 1, more: 1, much: 1, been: 1, later: 1 };
  // what opens a thing's puzzle (see puzzle)
  const PUZZLING = { solve: 1, write: 1, fill: 1, play: 1, use: 1 };
  const OPENED = ['open', 'unfolded', 'extended', 'unwrapped', 'uncoiled', 'unwound', 'unrolled', 'uncovered', 'untied'], SHUT = ['closed', 'folded', 'collapsed', 'capped'];
  const FORM_SAID = { open: 'open', unfolded: 'unfolded', extended: 'drawn out', unwrapped: 'unwrapped', uncoiled: 'uncoiled', unwound: 'unwound', unrolled: 'unrolled', uncovered: 'uncovered', untied: 'untied', closed: 'shut', folded: 'folded up', collapsed: 'closed up', capped: 'capped' };
  const FORM_DO = { open: ['open', 'opens'], unfolded: ['unfold', 'unfolds'], extended: ['draw out', 'draws out'], unwrapped: ['unwrap', 'unwraps'], uncoiled: ['uncoil', 'uncoils'], unwound: ['unwind', 'unwinds'], unrolled: ['unroll', 'unrolls'], uncovered: ['uncover', 'uncovers'], untied: ['untie', 'unties'], closed: ['close', 'closes'], folded: ['fold up', 'folds up'], collapsed: ['close up', 'closes up'], capped: ['put the cap on', 'puts the cap on'] };
  const FORM_UNDO = { open: ['close', 'closes'], unfolded: ['fold up', 'folds up'], extended: ['wind in', 'winds in'], unwrapped: ['wrap up', 'wraps up'], uncoiled: ['coil up', 'coils up'], unwound: ['wind up', 'winds up'], unrolled: ['roll up', 'rolls up'], uncovered: ['cover', 'covers'], untied: ['tie up', 'ties up'], closed: ['open', 'opens'], folded: ['unfold', 'unfolds'], collapsed: ['draw out', 'draws out'], capped: ['take the cap off', 'takes the cap off'] };
  // asked in so many words (roll up, unroll, coil, uncoil): said back the same way, whatever the shape is called
  const ASKED = [[/^unroll\b/, ['unroll', 'unrolls'], 'unrolled'], [/^roll\b/, ['roll up', 'rolls up'], 'rolled up'],
    [/^uncoil\b/, ['uncoil', 'uncoils'], 'uncoiled'], [/^coil\b/, ['coil up', 'coils up'], 'coiled up'],
    [/^unwind\b/, ['unwind', 'unwinds'], 'unwound'], [/^wind\b/, ['wind up', 'winds up'], 'wound up'],
    [/^untie\b/, ['untie', 'unties'], 'untied'], [/^(tie|bind|lash|knot)\b/, ['tie up', 'ties up'], 'tied up'],
    [/^uncover\b/, ['uncover', 'uncovers'], 'uncovered'], [/^cover\b/, ['cover', 'covers'], 'covered']];
  // what a change of shape sounds like, by the shape and what the thing is made of
  const formSound = (f, root) => f === 'capped' ? 'cap' : f === 'extended' || f === 'collapsed' ? 'telescope' : f === 'uncoiled' || f === 'unwound' || f === 'untied' ? 'rope'
    : f === 'unwrapped' ? 'unwrap' : f === 'uncovered' || root === 'cloth' || root === 'leather' ? 'cloth' : root === 'paper' ? 'unfold' : root === 'iron' ? 'tin' : 'click';
  const USES = { measure: 'measuring things', weigh: 'weighing things', magnify: 'looking closely', light: 'making a light', north: 'finding north', cut: 'cutting', write: 'writing', dig: 'digging', tie: 'tying things', time: 'telling the time', far: 'seeing far-off things', dry: 'keeping the rain off', warmth: 'telling how cold it is' };

  class Fixture extends Thing {}

  class Prop extends Thing {
    get portable() { return this.o.take !== false; }
  }

  class Furniture extends Fixture {
    get portable() { return this.kg <= 8 && this.o.take !== false; }
    v_push(c) { return this.kg > 60 ? super.v_push(c) : 'You shove ' + this.the + ' a hand’s width across the floor. ' + this.It + ' complain' + this.s + '. Underneath: a paler patch, and dust.'; }
  }
  class Seat extends Furniture {
    v_sit(c) { c.see('{me} sits down on ' + this.the + '.'); return 'You sit on ' + this.the + '. ' + (this.material.soft ? this.It + ' take' + this.s + ' you in like an old friend.' : this.It + ' ' + this.is + ' exactly as comfortable as ' + this.they + ' look' + this.s + '.') + ' After a moment you get up again; there is work to do.'; }
    v_standon(c) { return 'You stand on ' + this.the + '. Taller, briefly. Nothing up here but cobwebs.'; }
  }
  class Bed extends Furniture {
    v_sit(c) { return 'You sit on the edge of ' + this.the + '. The springs say something short.'; }
    v_sleep(c) { return 'You lie down on ' + this.the + ' and shut your eyes. The case goes on turning behind them. No good. You get up.'; }
    under(c) { return this.secret(c, 'under') || 'Under ' + this.the + ': dust, a single sock’s worth of darkness, and nothing else.'; }
  }
  class Table extends Furniture {
    under(c) { return this.secret(c, 'under') || 'You look under ' + this.the + ': the rough side of the wood, and a cobweb nobody has troubled.'; }
    v_knock(c) { return 'You knock on ' + this.the + ': ' + this.material.knock + '. No hollow places.'; }
  }

  // Something that holds other things: open or shut, and so much room inside.
  const FILLED = /\b(?:half[- ])?(?:full of|filled with|heaped with|stuffed with|crammed with|piled with|packed with|brimming with|thick with|strewn with|crowded with)\s+([^.;:!?]+)/i;
  const Holding = (Base) => class extends Base {
    get holds() { return +this.o.holds || 5; }
    get lidded() { return this.o.lid != null ? !!this.o.lid : false; }
    // `openIf`: the story opens and shuts it (a flag of its own); otherwise the world keeps the state
    isOpen(S) { if (this.o.openIf) return !!this.W.E.cond(S, this.W.story, { S: S, story: this.W.story, W: this.W, me: 'A', them: 'B' }, this.o.openIf); if (!this.lidded) return true; const st = this.state(S, 'open'); return st == null ? !!this.o.open : !!st; }
    contents(c) { return c.W.inside(c.S, this.id); }
    rattle(c) { const n = this.isOpen(c.S) ? 0 : this.contents(c).length; return n ? 'Something shifts inside.' : 'Nothing rattles.'; }
    // what its own words fill it with (`fill: 'apple logs'`, or "full of string ends and torn brown
    // paper" in its description): nothing to take, but not empty either
    filler(c) {
      if (this.o.fill) return String(this.txt(c, 'fill'));
      const m = FILLED.exec(unmarked(String(this.txt(c, 'desc') || '')));
      // up to the first comma: "sand, with FIRE painted on it" is sand
      return m ? m[1].replace(/^\s*nothing but\s+/i, '').split(',')[0].trim() : '';
    }
    told(c, xs) {
      const raw = String(pick0(c, this.o.desc) || ''), pre = 'w_' + (this.o.room || '') + '_';
      return xs.every((id) => { const k = id.indexOf(pre) === 0 ? id.slice(pre.length) : id; return raw.indexOf('[[' + k + '|') >= 0 || raw.indexOf('[[' + k + ']]') >= 0; });
    }
    inside(c) {
      if (!this.isOpen(c.S)) return cap(this.the) + ' ' + this.is + ' shut.';
      const xs = this.contents(c).map((id) => c.W.thing(id).a), f = xs.length ? '' : this.filler(c);
      return xs.length ? 'In ' + this.the + ': ' + listText(xs) + '.' : f ? 'Nothing in ' + this.the + ' but ' + f + '.' : cap(this.the) + ' ' + this.is + ' empty.';
    }
    notes(c) {
      const out = super.notes(c);
      if (this.lidded && !this.isOpen(c.S)) out.unshift(this.It + ' ' + this.is + ' shut.');
      // what is in it, unless that is only what its description already said: a filler ("full of
      // string ends"), or a mark for each thing in it ("[[cigar|, full of fat Havana cigars|…]]"). That
      // it is empty is only worth saying of something with a lid, or that you might carry things in, or
      // that had something in it before
      else { const xs = this.contents(c); if (xs.length ? !this.told(c, xs) : this.vacant(c) && !this.filler(c) && !/\b(?:nothing (?:in|inside) (?:it|them)|empty)\b/i.test(unmarked(String(this.txt(c, 'desc') || '')))) out.unshift(this.inside(c)); }
      return out;
    }
    vacant(c) { const W = this.W; return this.lidded || this instanceof Bag || c.S.items[this.id] === c.me || Object.keys(W._things).some((id) => { const o = W._things[id].o; return o && o.in && o.room === this.o.room && W._ref(o.room, o.in) === this.id; }); }
    looks(S) { return super.looks(S).concat(this.lidded ? [this.isOpen(S) ? 'open' : 'closed'] : []); }
    v_open(c) {
      if (!this.lidded) return cap(this.the) + ' ' + this.is + ' open to the air already.';
      if (this.isOpen(c.S)) return cap(this.the) + ' ' + this.is + ' already open.';
      if (this.o.locked && !c.cond(this.o.locked)) return this.txt(c, 'lockedText') || cap(this.the) + ' ' + this.is + ' locked.';
      this.set(c.S, 'open', 1); c.see('{me} opens ' + this.the + '.');
      this.show(c, ['inside', 'open']);
      return 'You open ' + this.the + '. ' + this.inside(c);
    }
    v_close(c) {
      if (!this.lidded) return cap(this.the) + ' ' + (this.many ? 'have' : 'has') + ' nothing to close.';
      if (!this.isOpen(c.S)) return cap(this.the) + ' ' + this.is + ' already shut.';
      this.set(c.S, 'open', 0); c.see('{me} closes ' + this.the + '.');
      this.show(c, ['closed']);
      return 'You close ' + this.the + '.';
    }
    v_empty(c) {
      if (!this.isOpen(c.S)) return cap(this.the) + ' ' + this.is + ' shut.';
      const xs = this.contents(c); if (!xs.length) return cap(this.the) + ' ' + this.is + ' empty already.';
      xs.forEach((id) => { c.S.items[id] = 'room:' + c.P.room; });
      return 'You tip out ' + this.the + ': ' + listText(xs.map((id) => c.W.thing(id).a)) + '.';
    }
    // can `th` go in?
    room(c, th) {
      if (th === this) return 'You can’t put ' + this.the + ' inside ' + (this.many ? 'themselves' : 'itself') + '.';
      if (th.plot) return 'Better to keep ' + th.the + ' on you.';
      if (!this.isOpen(c.S)) return cap(this.the) + ' ' + this.is + ' shut.';
      const used = this.contents(c).reduce((n, id) => n + c.W.thing(id).liters, 0);
      if (th.longest > this.longest * 1.3 || used + th.liters > this.holds) return cap(th.the) + ' won’t fit in ' + this.the + '.';
      return null;
    }
  };
  class Container extends Holding(Prop) {}
  class Cabinet extends Holding(Furniture) {
    get lidded() { return this.o.lid != null ? !!this.o.lid : true; }
  }
  class Bag extends Holding(Prop) {
    get carry() { return this.o.carry || [4, this.holds]; }
    get slot() { return 'shoulder'; }
    v_wear(c) {
      if (!this.heldBy(c)) return 'You would need to pick ' + this.it + ' up first.';
      if (this.state(c.S, 'worn')) return 'You already have ' + this.the + ' on your shoulder.';
      this.set(c.S, 'worn', c.me); c.sound('cloth'); return 'You sling ' + this.the + ' over your shoulder. That frees a hand, and you could carry more now.';
    }
    v_remove(c) { if (!this.state(c.S, 'worn')) return super.v_remove(c); this.set(c.S, 'worn', null); c.sound('cloth'); return 'You take ' + this.the + ' off your shoulder.'; }
  }
  // Where on you a thing is worn (`slot` in the world file, or the words it goes by): one thing to
  // a place, so putting on a second hat takes the first one off. A thing with no place (a badge on
  // a string, a ribbon) goes on over whatever else you have on.
  const SLOT_W = [
    ['head', /\b(hats?|caps?|bonnets?|helmets?|hoods?|berets?|bowlers?|wigs?|turbans?|crowns?|tiaras?|boaters?|trilbys?|fedoras?|homburgs?|stetsons?|topper)\b/i],
    ['face', /\b(spectacles|glasses|goggles|masks?|monocles?|veils?|false (?:beard|moustache|mustache)|beards?|moustaches?|mustaches?)\b/i],
    ['neck', /\b(scarf|scarves|mufflers?|cravats?|neckties?|bow ties?|necklaces?|lockets?|chokers?|boas?|stoles?)\b/i],
    ['body', /\b(coats?|overcoats?|greatcoats?|jackets?|cloaks?|capes?|mackintosh|macs?|raincoats?|shawls?|ponchos?|robes?|gowns?|smocks?|overalls|uniforms?|tunics?|habits?|blazers?)\b/i],
    ['hands', /\b(gloves?|mittens?|gauntlets?|mitts?)\b/i],
    ['feet', /\b(boots?|shoes?|skates|slippers?|galoshes|clogs|sandals?|wellingtons|plimsolls|brogues)\b/i],
    ['wrist', /\b(wristwatch|watch|bracelets?|bangles?|cuffs?)\b/i],
    ['lapel', /\b(badges?|brooch(?:es)?|rosettes?|buttonholes?|medals?|carnations?|corsages?)\b/i]
  ];
  const SLOT_NAME = { head: 'on your head', face: 'on your face', neck: 'round your neck', body: 'on your back', hands: 'on your hands', feet: 'on your feet', wrist: 'on your wrist', lapel: 'on your lapel', shoulder: 'on your shoulder' };
  class Wearable extends Prop {
    get carry() { return this.o.carry || [0, 0]; }
    get slot() {
      if (this._slot !== undefined) return this._slot;
      const o = this.o, words = [o.art, o.desc].filter(Boolean).join(' ');
      let sl = o.slot || null;
      if (!sl) { const nm = [this.name, o.nouns].filter(Boolean).join(' '); for (let i = 0; !sl && i < SLOT_W.length; i++) if (SLOT_W[i][1].test(nm)) sl = SLOT_W[i][0]; }
      for (let i = 0; !sl && i < SLOT_W.length; i++) if (SLOT_W[i][1].test(words)) sl = SLOT_W[i][0];
      return (this._slot = sl === 'none' ? null : sl);
    }
    // what you already have on in the same place: it comes off when this goes on
    clash(c) {
      const sl = this.slot; if (!sl) return [];
      return c.carried().map((id) => c.W.thing(id)).filter((t) => t && t !== this && t instanceof Wearable && t.slot === sl && t.state(c.S, 'worn') === c.me);
    }
    v_wear(c) {
      if (!this.heldBy(c)) return 'You would need to pick ' + this.it + ' up first.';
      if (this.state(c.S, 'worn')) return 'You are already wearing ' + this.the + '.';
      const off = this.clash(c);
      off.forEach((t) => { t.set(c.S, 'worn', null); c.see('{me} takes off ' + t.the + '.'); });
      c.swapped = off.length ? 'You take off ' + listText(off.map((t) => t.the)) + '. ' : '';
      this.set(c.S, 'worn', c.me); c.see('{me} puts on ' + this.the + '.'); c.sound('cloth');
      return c.swapped + 'You put on ' + this.the + '. ' + (this.owner && c.st.npcs[this.owner] ? this.It + ' ' + this.is + ' cut for somebody else, and it shows.' : this.material.warm ? 'Warmer at once.' : this.It + ' fit' + this.s + ', near enough.');
    }
    v_remove(c) { if (!this.state(c.S, 'worn')) return super.v_remove(c); this.set(c.S, 'worn', null); c.see('{me} takes off ' + this.the + '.'); c.sound('cloth'); return 'You take off ' + this.the + '.'; }
    notes(c) { const out = super.notes(c); if (this.state(c.S, 'worn') === c.me) out.unshift('You are wearing ' + this.it + '.'); return out; }
  }
  class Tool extends Prop {
    // a pen filled from ink ("fill the pen with ink", "fill the pen from the inkwell") is a pen dipped in it
    v_fill(c) { return this.gives.indexOf('write') < 0 ? super.v_fill(c) : c.other ? this.v_dip(c) : 'Fill ' + this.the + ' from what? An inkwell would do.'; }
    // matches and the like, struck for the sake of it
    v_light(c) {
      if (this.gives.indexOf('light') < 0) return super.v_light(c);
      c.see('{me} strikes a light.');
      this.show(c, ['lit', 'single']);
      c.sound('match');
      return 'You strike ' + (this.many ? 'one of ' + this.the : this.the) + '. It flares, and burns a moment in your fingers, and you shake it out before it bites.';
    }
    notes(c) { const out = super.notes(c); if (this.gives.length) out.push('Good for ' + this.gives.map((g) => USES[g] || g).join(', ') + '.'); return out; }
  }
  // words written or printed in a description: capitals (A PRINTED NOTICE: DOORS OPEN), or a quotation
  const WRIT = /[A-Z][A-Z’'.]+(?:[\s,:;—–-]+[A-Z0-9][A-Z0-9’'.]*){2,}|[“"][^”"]{6,}[”"]/;
  class Readable extends Prop {
    v_turn(c) {
      if (this.o.back) { c.sound('flip'); return 'You turn ' + this.the + ' over. ' + String(this.txt(c, 'back')); }
      return this.portable ? 'You turn ' + this.the + ' over. Nothing on the back but the print of the front, showing through.' : String(this.txt(c, 'fixedText') || cap(this.the) + ' is fixed where it is.') + ' You can read it where it is.';
    }
    v_read(c) { const d = String(this.txt(c, 'desc') || ''); return this.txt(c, 'text') ? String(this.txt(c, 'text')) : WRIT.test(d) ? d : choose(this.id, ['You read a little of ' + this.the + '. Nothing in ' + this.it + ' bears on the case, though it passes a minute.', cap(this.the) + ': close-set words about somebody else’s business. You skim, and learn nothing you need.', 'You read ' + this.the + ' through. It is exactly what it appears to be.']); }
    v_examine(c) { const t = super.v_examine(c); return this.txt(c, 'text') && !/\b(under|behind)\b/.test(c.raw) ? t + ' ' + String(this.txt(c, 'text')) : t; }
  }
  class Picture extends Prop {
    v_read(c) { return this.v_examine(c); }
    behind(c) { this.show(c, ['back'], 'pictures'); c.sound('flip'); return this.secret(c, 'behind') || 'You turn ' + this.the + ' over. ' + (this.txt(c, 'back') || 'Nothing written on the back.'); }
    v_turn(c) { return this.behind(c); }
  }
  // Food or drink that comes in so many goes (`portions`: a tin of mints, a cup of tea): each eats
  // one, and the last leaves it empty, where it was; without, what is eaten is gone
  const Portions = (Base) => class extends Base {
    get portions() { return Math.max(0, +this.o.portions || 0); }
    left(S) { return this.portions - (+this.state(S, 'ate') || 0); }
    // `stages`: what so many left looks like, by number ({ 1: 'partial', 2: 'half' })
    looks(S) { const n = this.portions, l = n ? this.left(S) : 1, g = this.o.stages && this.o.stages[l]; return (g ? [g] : []).concat(l <= 0 ? ['empty'] : l < n ? ['partial'] : n ? ['full'] : [], super.looks(S)); }
    // `emptyDesc`: what it looks like once it is all gone
    // (`stageDescs`: and with so many left)
    describe(c) { const d = this.o.stageDescs && this.portions && this.o.stageDescs[this.left(c.S)]; return d ? String(d) : this.portions && this.left(c.S) <= 0 && this.o.emptyDesc ? String(this.txt(c, 'emptyDesc')) : super.describe(c); }
    notes(c) { const out = super.notes(c); if (this.portions && this.left(c.S) <= 0 && !this.o.emptyDesc) out.unshift(this.many ? 'There are none left.' : 'It is empty now.'); return out; }
    // eat (or drink) a go of it: what is said, the custom words first; the picture of the moment is
    // the one eaten (unwrapped), then what is left
    go(c, v, said, last) {
      if (this.left(c.S) <= 0) return this.txt(c, 'emptyText') || cap(this.the) + ' ' + this.is + ' empty. ' + (this.many ? 'They are' : 'It is') + ' all gone.';
      if (SHUT.indexOf(this.state(c.S, 'form')) >= 0 || this.state(c.S, 'form') === 'unwrapped') this.set(c.S, 'form', null);
      this.set(c.S, 'ate', (+this.state(c.S, 'ate') || 0) + 1);
      c.sound(v === 'eat' ? 'bite' : 'sip');
      const l = this.left(c.S);
      this.show(c, (v === 'eat' ? ['unwrapped', 'single'] : []).concat(l <= 0 ? ['empty'] : [(this.o.stages && this.o.stages[l]) || 'partial']));
      return said + (l <= 0 ? ' ' + last : '');
    }
  };
  class Food extends Portions(Prop) {
    v_eat(c, own) {
      if (!own && this.owner && c.W.present(c, this.owner) && c.W.person(this.owner).level(c.S, c.me) < 1) return c.st.npcs[this.owner].name + ' is watching ' + this.the + ' in a way that suggests ' + this.they + ' ' + this.is + ' spoken for.';
      // what is eaten, in the picture of the moment: one of them (unwrapped), or what is left of it
      if (this.portions && this.o.t === 'item' && c.W.reach(c.S, c.me, this.id)) return this.go(c, 'eat', own || this.txt(c, 'eat') || 'You eat one of ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.', this.many ? 'That was the last of them.' : 'That was the last of it.');
      // eaten in its own words, or from a dish that never runs out: one of it, and it stays;
      // eaten up: the empty wrapper too
      const gone = !own && !this.o.endless && this.o.t === 'item' && c.W.reach(c.S, c.me, this.id);
      c.sound('bite');
      this.show(c, ['unwrapped', 'single'].concat(gone ? ['empty'] : []));
      if (this.state(c.S, 'form') === 'unwrapped') this.set(c.S, 'form', null);   // what is left goes back in its paper
      if (own) return own;
      if (this.o.endless) return this.txt(c, 'eat') || 'You help yourself from ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '. There ' + (this.many ? 'are' : 'is') + ' plenty left.';
      if (this.o.t === 'item' && c.W.reach(c.S, c.me, this.id)) { c.S.items[this.id] = null; return (this.txt(c, 'eat') || 'You eat ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.') + ' Gone now.'; }
      return 'You break off a corner of ' + this.the + ' and eat it. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.';
    }
    v_taste(c) { return 'You try a crumb of ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.'; }
    v_smell(c) { return cap(this.the) + ' smell' + this.s + ' of ' + (this.frag(c, 'smell') || this.material.smell) + '. Your stomach takes note.'; }
  }
  class Drink extends Portions(Prop) {
    v_drink(c, own) {
      if (!own && this.owner && c.W.present(c, this.owner) && c.W.person(this.owner).level(c.S, c.me) < 1) return c.st.npcs[this.owner].name + ' is watching ' + this.the + ' in a way that suggests ' + this.they + ' ' + this.is + ' spoken for.';
      if (this.portions && this.o.t === 'item' && c.W.reach(c.S, c.me, this.id)) return this.go(c, 'drink', own || this.txt(c, 'drink') || 'You take a mouthful of ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.', 'That is the last of it.');
      c.sound('sip');
      if (own) return own;
      if (this.o.t === 'item' && c.W.reach(c.S, c.me, this.id) && !this.o.endless) { this.show(c, ['empty']); c.S.items[this.id] = null; return (this.txt(c, 'drink') || 'You drink ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.') + ' That is the last of it.'; }
      return 'You take a mouthful of ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.';
    }
    v_eat(c, own) { return this.v_drink(c, own); }
    v_taste(c) { return 'You take a sip of ' + this.the + '. ' + cap(this.frag(c, 'taste') || this.material.taste) + '.'; }
    v_empty(c) { return 'A waste of ' + this.the + '. You don’t.'; }
  }
  class Light extends Prop {
    lit(S) { const s = this.state(S, 'lit'); return s == null ? !!this.o.lit : !!s; }
    looks(S) { return (this.lit(S) ? ['lit', 'on'] : this.state(S, 'spent') ? ['spent', 'unlit', 'off'] : ['unlit', 'off']).concat(super.looks(S)); }
    notes(c) { const out = super.notes(c); out.unshift(this.lit(c.S) ? this.It + ' ' + this.is + ' lit.' : this.It + ' ' + this.is + ' not lit.'); return out; }
    v_light(c) {
      if (this.lit(c.S)) return cap(this.the) + ' ' + this.is + ' already lit.';
      if (this.material.root !== 'iron' && !this.is_('electric') && !c.tool('light') && !this.gives.includes('light')) return 'You have nothing to light ' + this.it + ' with.';
      this.set(c.S, 'lit', 1); c.see('{me} lights ' + this.the + '.');
      c.sound(this.is_('electric') ? 'switch' : 'match');
      // lit, in the picture of the moment; or else the match that lit it
      this.show(c, ['lit']); c.carried().forEach((id) => { const m = c.W.thing(id); if (m && m !== this && m.gives.indexOf('light') >= 0) m.show(c, ['lit']); });
      return 'You light ' + this.the + '. The shadows step back a pace and wait.';
    }
    v_switchon(c) { return this.v_light(c); }
    v_burn(c) { return this.v_light(c); }
    v_extinguish(c) {
      if (!this.lit(c.S)) return cap(this.the) + ' ' + this.is + ' not lit.';
      this.set(c.S, 'lit', 0); this.set(c.S, 'spent', 1); c.see('{me} puts out ' + this.the + '.');
      this.show(c, ['spent', 'unlit', 'off']);
      c.sound(this.is_('electric') ? 'switch' : 'blow');
      return 'You put out ' + this.the + '. The dark comes back to where it was sitting.';
    }
    v_switchoff(c) { return this.v_extinguish(c); }
    v_blow(c) { return this.lit(c.S) && this.material.root === 'wax' ? this.v_extinguish(c) : super.v_blow(c); }
    v_feel(c) { return this.lit(c.S) ? 'You hold a hand near ' + this.the + '. Warm; closer, hot. You take the hand away.' : super.v_feel(c); }
  }
  class Fire extends Fixture {
    v_feel(c) { return 'You hold your hands out to ' + this.the + '. ' + (this.o.cold ? 'Cold iron. Nobody has lit it today.' : 'Warmth walks up your arms.'); }
    v_open(c) { return 'You open the door of ' + this.the + ' a crack. ' + (this.o.cold ? 'Gray ash, and a smell of last week.' : 'A red eye looks back at you. You shut it again.'); }
    v_light(c) { return this.o.cold ? (c.tool('light') ? 'You lay a match to what is left in ' + this.the + '. It considers, and goes out. It wants proper kindling.' : 'You have nothing to light it with.') : cap(this.the) + ' ' + this.is + ' going already.'; }
    v_burn(c) { return this.v_light(c); }
    v_sit(c) { return 'Not on ' + this.the + '. You sit near it instead, for exactly as long as conscience allows.'; }
    v_smell(c) { return cap(this.the) + ' smells of ' + (this.frag(c, 'smell') || 'smoke, hot iron and old soot') + '.'; }
    v_listen(c) { return this.o.cold ? cap(this.the) + ' ticks once, cooling, and is quiet.' : cap(this.the) + ' mutters and ticks to itself.'; }
  }
  class Machine extends Fixture {
    get portable() { return this.kg <= 6 && this.o.take === true; }
    v_switchon(c) { return this.txt(c, 'on') || 'You try the switch on ' + this.the + '. A click, and nothing you can use.'; }
    v_switchoff(c) { return this.txt(c, 'off') || 'You leave ' + this.the + ' as you found ' + this.it + '.'; }
    v_use(c) { return this.v_switchon(c); }
    v_listen(c) { return this.txt(c, 'sound') || 'You put your ear to ' + this.the + '. A faint hum, or the memory of one.'; }
    v_fix(c) { return 'You look into ' + this.the + ' with the confidence of someone who has never mended one. You close it up again.'; }
  }
  class Instrument extends Prop {
    get portable() { return this.kg <= 8 && this.o.take !== false; }
    v_play(c) { c.see('{me} gets a note or two out of ' + this.the + '.'); return this.txt(c, 'play') || 'You try ' + this.the + '. ' + cap(this.material.knock) + ', and then a note, more or less. It hangs in the air and looks at you.'; }
    v_ring(c) { return this.v_play(c); }
    v_use(c) { return this.v_play(c); }
    v_knock(c) { return this.v_play(c); }
  }
  class Clock extends Prop {
    get portable() { return this.kg <= 1 && this.o.take !== false; }
    v_read(c) { return c.W.timeText(c, this); }
    v_examine(c) { return super.v_examine(c) + ' ' + c.W.timeText(c, this); }
    v_listen(c) { return cap(this.the) + ' ticks. It has been ticking the whole time; you only now hear it.'; }
    v_wind(c) { return 'You give ' + this.the + ' a few turns. It takes them gratefully.'; }
  }
  class Mirror extends Fixture {
    v_examine(c) { return /\b(under|behind)\b/.test(c.raw) ? super.v_examine(c) : this.describe(c) + ' In it: ' + c.P.name + ', looking like someone with a great deal on their mind.'; }
    inside(c) { return this.v_examine(c); }
    v_wave(c) { return 'You wave. Your reflection waves back, a fraction late, you would swear.'; }
  }
  class Window extends Fixture {
    inside(c) { if (this.txt(c, 'view')) return String(this.txt(c, 'view')); const t = c.W.weather(c.S, c.me).outside(c.W.daypart(c.S)); return 'Through ' + this.the + ': ' + t.charAt(0).toLowerCase() + t.slice(1); }
    v_examine(c) { return /\b(under|behind)\b/.test(c.raw) ? super.v_examine(c) : this.describe(c) + ' ' + this.inside(c); }
    v_open(c) { return this.txt(c, 'opens') ? String(this.txt(c, 'opens')) : 'You try ' + this.the + '. Painted shut, a long time ago, by someone thorough.'; }
    v_close(c) { return cap(this.the) + ' ' + this.is + ' shut already.'; }
    v_knock(c) { return 'You tap on ' + this.the + ': ' + this.material.knock + '. Nobody outside looks round.'; }
    v_clean(c) { return 'You rub a clear patch on ' + this.the + ' with your sleeve. ' + this.inside(c); }
  }
  class Door extends Fixture {
    v_knock(c) { return 'You knock on ' + this.the + ': ' + this.material.knock + '. You wait. Nothing answers.'; }
    v_open(c) { return 'To go through, just say which way: the exits are listed when you *look*.'; }
    v_close(c) { return 'You leave ' + this.the + ' as ' + this.it + ' ' + this.is + '.'; }
    v_listen(c) { return 'You put an ear to ' + this.the + '. Wood, and your own pulse.'; }
  }
  class Plant extends Fixture {
    v_smell(c) { return cap(this.the) + ' smell' + this.s + ' of ' + (this.frag(c, 'smell') || this.material.smell) + '.'; }
    v_take(c) { return null; }
    fixedWhy(c) { return this.txt(c, 'fixedText') || (this.kg > 5 ? cap(this.the) + ' ' + this.is + ' rooted, and means to stay.' : 'You pick a little of ' + this.the + ', and it wilts in your hand before you have decided what it was for. You let it fall.'); }
    v_climb(c) { return this.size[2] > 250 ? 'You get as far as the first branch, remember your age, and come down.' : super.v_climb(c); }
    v_shake(c) { return 'You shake ' + this.the + '. A few drops, a leaf or two. Something small leaves in a hurry.'; }
    v_feed(c) { return 'You have nothing ' + this.the + ' would want. Rain is on its way, anyhow.'; }
  }
  class Creature extends Fixture {
    get liftable() { return false; }
    v_pet(c) { return this.txt(c, 'pet') || choose(this.id + c.S.tick, ['You hold out a hand. ' + this.The + ' consider' + this.s + ' it, and you, and allow' + this.s + ' exactly one stroke.', cap(this.the) + ' lean' + this.s + ' into your hand for a moment, then remember' + this.s + ' ' + (this.many ? 'themselves' : 'itself') + '.']); }
    v_feel(c) { return this.v_pet(c); }
    v_feed(c) { const f = c.carried().map((id) => c.W.thing(id)).filter((t) => t instanceof Food && !t.plot)[0]; if (!f) return 'You have nothing ' + this.the + ' would thank you for.'; c.S.items[f.id] = null; return 'You offer ' + f.the + '. ' + this.The + ' take' + this.s + ' ' + f.it + ' with great seriousness, and a little of your fingers, and ' + (this.many ? 'are' : 'is') + ' your friend for nearly a minute.'; }
    v_listen(c) { return this.txt(c, 'sound') || cap(this.the) + ' breathe' + this.s + ', and watch' + (this.many ? '' : 'es') + ' you listening.'; }
    v_kick(c) { return 'No.'; }
    v_hit(c) { return 'No.'; }
    v_hug(c) { return cap(this.the) + ' put' + this.s + ' up with it. Barely.'; }
    fixedWhy(c) { return this.txt(c, 'fixedText') || cap(this.the) + ' ' + (this.many ? 'have' : 'has') + ' other plans, and make' + this.s + ' this clear.'; }
    v_weigh(c) { return cap(this.the) + ' decline' + this.s + ' to be weighed.'; }
  }
  // Stuff with no edges: water, dust, smoke.
  class Substance extends Fixture {
    get liftable() { return false; }
    fixedWhy(c) { return this.txt(c, 'fixedText') || (this.material.air ? 'Your hand closes on nothing.' : this.material.wet ? 'It runs out between your fingers.' : 'You get a little of it on your fingers, and that is all.'); }
    v_feel(c) { return 'You put your hand ' + (this.material.air ? 'into ' : 'to ') + this.the + ': ' + this.material.feel + '.'; }
    v_weigh(c) { return 'There is no picking up ' + this.the + ' to weigh ' + this.it + '.'; }
    v_drink(c) { return this.material.drink ? 'You cup a little of ' + this.the + ' in your hand. ' + cap(this.material.taste) + '.' : this.material.wet ? 'You wet your lips with ' + this.it + '. ' + cap(this.material.taste) + '. No more of that.' : super.v_drink(c); }
    v_push(c) { return 'Your hand goes through ' + this.the + ', near enough.'; }
    v_kick(c) { return this.material.wet ? 'You kick at ' + this.the + ', and now your foot is wet.' : 'You scuff ' + this.the + '. It settles again.'; }
    v_count(c) { return 'You start to count, and give up at a number with no name.'; }
  }
  // Something seen from here but not here: the hill, the sea, the mast.
  class View extends Fixture {
    get liftable() { return false; }
    far(c, what) { return this.o.near ? null : cap(this.the) + ' ' + this.is + ' too far off to ' + what + '.'; }
    // a spyglass in hand, the same: its own say when the view has something to show, else only when asked
    notes(c) { const out = []; const g = c.tool('far'), own = this.txt(c, 'far'); if (g && (own || FAR.test(c.raw || ''))) out.push('Through ' + g.the + ': ' + (own || 'nearer, and no different; only more of the same, in finer print') + '.'); return out; }
    fixedWhy(c) { return this.txt(c, 'fixedText') || 'You could no more take ' + this.the + ' than the horizon.'; }
    v_feel(c) { return this.far(c, 'touch') || super.v_feel(c); }
    v_taste(c) { return this.far(c, 'taste') || super.v_taste(c); }
    v_knock(c) { return this.far(c, 'knock on') || super.v_knock(c); }
    v_weigh(c) { return 'You hold up a thumb and weigh ' + this.the + ' against it. Heavier than your thumb.'; }
    v_measure(c) { return 'You hold up a thumb at arm’s length. ' + this.The + ' ' + this.is + ' ' + choose(this.id, ['two thumbs', 'three thumbs', 'a thumb and a half']) + ' high from here, whatever that is worth.'; }
    v_push(c) { return this.far(c, 'push') || super.v_push(c); }
    v_kick(c) { return this.far(c, 'kick') || super.v_kick(c); }
    v_hit(c) { return this.far(c, 'hit') || super.v_hit(c); }
    v_hug(c) { return this.far(c, 'hug') || super.v_hug(c); }
    v_smell(c) { return 'What reaches you of ' + this.the + ' from here: ' + (this.frag(c, 'smell') || this.material.smell) + '.'; }
    v_listen(c) { return this.txt(c, 'sound') || 'You listen toward ' + this.the + '. Distance, mostly.'; }
    v_wave(c) { return 'You wave at ' + this.the + '. Somewhere, possibly, something waves back.'; }
    v_shake(c) { return this.far(c, 'shake') || super.v_shake(c); }
  }
  // The room itself: floor, walls, what is overhead, the air.
  class Part extends Fixture {
    get liftable() { return false; }
    describe(c) { return c.W.place(c.P.room).describePart(this.o.role, c); }
    fixedWhy(c) { return 'You can’t take ' + this.the + '. Where would the room be then?'; }
    v_dig(c) { return c.W.place(c.P.room).dig(c); }
    v_listen(c) { return c.W.place(c.P.room).ambient(c, 'listen'); }
    v_smell(c) { return this.o.role === 'air' ? c.W.place(c.P.room).ambient(c, 'smell') : super.v_smell(c); }
    v_taste(c) { if (this.o.role !== 'air') return super.v_taste(c); const pl = c.W.place(c.P.room); return pl.open ? 'You open your mouth to the air. It tastes the way it smells: ' + c.W.weather(c.S, c.me).smell + '.' : 'You open your mouth to the air of the place. Dust, mostly, and whatever was last cooked here.'; }
    v_sit(c) { return this.o.role === 'floor' ? 'You sit down on ' + this.the + ' for a moment. The case looks no different from down here.' : super.v_sit(c); }
    v_climb(c) { return this.o.role === 'wall' ? 'You look for a handhold on ' + this.the + ', and for a reason. You find neither.' : super.v_climb(c); }
    v_weigh(c) { return 'It bears your weight. Beyond that you would need an engineer.'; }
    v_count(c) { return this.o.role === 'wall' ? 'You count the walls. The usual number.' : super.v_count(c); }
    v_search(c) { return 'You go over ' + this.the + ' a hand’s breadth at a time. Nothing loose, nothing hollow, nothing hidden.'; }
    // the walls: what is pinned, hung or shelved on them that the place itself doesn't mention
    notes(c) {
      const out = super.notes(c);
      if (this.o.role !== 'wall') return out;
      const rid = c.P.room, rm = c.st.rooms[rid] || {}, on = c.W.unsaid(c.S, rid, unmarked(String(rm.desc && typeof rm.desc === 'object' ? JSON.stringify(rm.desc) : rm.desc || '')), true)
        .filter((t) => /\b(walls?|pinned|nail|hung|hangs?|hanging|frame|shelf|shelves|hook|pegs?|mantel|mantelpiece|beam)\b/i.test(String(t.o.desc || '')));
      if (on.length) out.push('On ' + (this.many ? 'them' : 'it') + ': ' + listText(on.map((t) => t.a)) + '.');
      return out;
    }
    under(c) { return this.o.role === 'floor' ? 'There is no getting under ' + this.the + ' without tools and a better reason.' : super.under(c); }
  }
  class Sky extends Part {
    describe(c) { return c.W.weatherText(c); }
    v_feel(c) { return c.W.place(c.P.room).open ? 'You hold out a hand to the weather. ' + cap(c.W.weather(c.S, c.me).air) + '.' : 'There is a roof in the way.'; }
    v_smell(c) { return c.W.place(c.P.room).open ? 'The air smells of ' + c.W.weather(c.S, c.me).smell + '.' : c.W.place(c.P.room).ambient(c, 'smell'); }
    v_listen(c) { return c.W.place(c.P.room).ambient(c, 'listen'); }
    v_taste(c) { const w = c.W.weather(c.S, c.me); return c.W.place(c.P.room).open && w.wet ? 'You put out your tongue. ' + (w.id === 'snow' || w.id === 'blizzard' ? 'A snowflake lands on it, and is gone.' : 'Rain. It tastes of sky.') : 'Nothing to taste.'; }
    v_weigh(c) { return 'The sky weighs, they say, about a ton on every square foot of you. You have never noticed.'; }
    v_count(c) { return c.W.daypart(c.S) === 'night' && c.W.weather(c.S, c.me).id === 'clear' ? 'You begin to count the stars, and reach forty before you lose your place.' : 'Nothing up there to count.'; }
    fixedWhy(c) { return 'People have tried.'; }
  }
  // The player's own hand (a story's `part: true` item): carried, never set down, and not a thing
  // like the others. It is not weighed or priced, and what it is made of is said only once the
  // world file lets it be (conceal.made).
  class Limb extends Prop {
    get limb() { return true; }
    get the() { return 'your ' + this.name; }
    hid(c) { return this.concealed(c.S, 'made', c.me); }
    fixedWhy(c) { return 'It’s attached.'; }
    v_weigh(c) { return 'You can’t very well weigh ' + this.the + ' without the rest of you.'; }
    v_measure(c) { return 'About the size of the other one.'; }
    v_material(c) { return this.hid(c) ? 'It’s ' + this.the + '. What else would it be made of?' : super.v_material(c); }
    v_feel(c) { return this.hid(c) ? 'You flex ' + this.the + ', and feel it with the other. It is yours; that is about all you can say.' : super.v_feel(c); }
    v_smell(c) { return this.hid(c) ? 'It smells of you, and of wherever it has been tonight.' : super.v_smell(c); }
    v_taste(c) { return 'You decline to find out.'; }
    v_knock(c) { return this.hid(c) ? 'You tap ' + this.the + ' with the other. Nothing to report.' : super.v_knock(c); }
    v_kick(c) { return 'You would only fall over.'; }
    v_hit(c) { return 'You give ' + this.the + ' a slap. Nothing comes of it but the slap.'; }
    v_squeeze(c) { return 'You squeeze ' + this.the + ' with the other one, and let go.'; }
    v_shake(c) { return 'You shake ' + this.the + ' out, the way you would after a long letter.'; }
    v_turn(c) { return 'You turn ' + this.the + ' over, and back. Palm; back. Palm.'; }
    v_count(c) { return 'One. With the other one, two.'; }
    v_burn(c) { return 'No.'; }
    v_light(c) { return 'No.'; }
    v_cut(c) { return 'You would rather not.'; }
    v_kiss(c) { return this.hid(c) ? 'You kiss the back of ' + this.the + ', like somebody in a play.' : super.v_kiss(c); }
    v_hug(c) { return 'You hold ' + this.the + ' in the other one, for company.'; }
    v_throw(c) { return 'It’s attached. You would have to go with it.'; }
    v_remove(c) { return 'It’s attached.'; }
    v_boost(c) { return 'You raise ' + this.the + ', and put it down again.'; }
    v_push(c) { return 'You press ' + this.the + ' flat against the other, and let go.'; }
    v_pull(c) { return 'You give the fingers a tug. They stay where they are.'; }
    v_close(c) { return 'You make a fist, and let it go.'; }
    v_bend(c) { return this.do(c, 'close'); }
    v_fold(c) { return 'You fold your hands, and wait. Nothing comes of it.'; }
    v_hide(c) { return 'You put ' + this.the + ' in your coat pocket. Nobody was looking anyway.'; }
    v_warm(c) { return 'You chafe ' + this.the + ' with the other, and tuck it under your arm a while.'; }
    v_scratch(c) { return 'You scratch the back of ' + this.the + '. It didn’t itch.'; }
    v_think(c) { return 'You think about ' + this.the + ' for a while. It goes on being yours.'; }
  }
  // The player, looked at.
  class Body extends Part {
    describe(c) {
      const W = c.W, L = W.load(c.S, c.me), worn = c.carried().map((id) => W.thing(id)).filter((t) => t.state(c.S, 'worn'));
      return 'You: ' + c.P.name + '. Two hands, a coat with deep pockets, and a head full of questions.' + (worn.length ? ' You are wearing ' + listText(worn.map((t) => t.the)) + '.' : '') + (L.kg > 0.05 ? ' You are carrying ' + W.weightText(L.kg) + ' of other people’s belongings.' : '');
    }
    fixedWhy(c) { return 'You already have yourself.'; }
    v_feel(c) { return 'You pat your pockets. Still you.'; }
    v_smell(c) { return 'Soap, a long day, and your own coat.'; }
    v_taste(c) { return 'You decline to find out.'; }
    v_listen(c) { return 'Your own breathing, and under it, your pulse, getting on with things.'; }
    v_weigh(c) { return 'More than you would like, and less than last winter.'; }
    v_measure(c) { return 'About your usual height.'; }
    v_kick(c) { return 'You would only fall over.'; }
    v_hit(c) { return 'You pinch yourself. Not a dream, then.'; }
    v_hug(c) { return 'You hug your own coat around you.'; }
    v_pet(c) { return 'You pat yourself on the back. Somebody had to.'; }
    v_search(c) { return c.W.inventoryText(c); }
    v_think(c) { return 'You think about yourself for a while. Then you think about the case instead, which is easier.'; }
    v_count(c) { return 'One of you. It has always been enough.'; }
    v_wave(c) { return 'You wave at yourself. Nobody saw.'; }
    v_clean(c) { return 'You straighten your collar and feel fractionally more official.'; }
    v_shake(c) { return 'You shake yourself like a wet dog. It helps.'; }
  }
  const CLASSES = { Thing, Fixture, Prop, Furniture, Seat, Bed, Table, Container, Cabinet, Bag, Wearable, Tool, Readable, Picture, Food, Drink, Light, Fire, Machine, Instrument, Clock, Mirror, Window, Door, Plant, Creature, Substance, View, Part, Sky, Body, Limb };

  // The picture a carried thing gets in the bag (from the art every story shares).
  const ART = 'envelope card button scrap key book hat bottle page ledger earring mitten lantern spectacles coin tin teacup sheet balloon box whistle token compass candle matches magnifier glove map bell clock feather thread ribbon flower ticket stone satchel loaf apple scissors ruler scales coat spade hammer pencil rope knife bowl ball boot fish bone'.split(' ');
  const ART_KIND = { 'magnifying glass': 'magnifier', 'pocket watch': 'clock', lamp: 'lantern', flashlight: 'lantern', notebook: 'book', paper: 'sheet', newspaper: 'page', calendar: 'page',
    photograph: 'card', painting: 'card', cards: 'card', cup: 'teacup', mug: 'teacup', teapot: 'teacup', tea: 'teacup', coffee: 'teacup', kettle: 'teacup', glass: 'bottle', jar: 'bottle', inkwell: 'bottle',
    gloves: 'glove', scarf: 'ribbon', string: 'thread', bag: 'satchel', rucksack: 'satchel', suitcase: 'satchel', basket: 'bowl', bread: 'loaf', cake: 'loaf', biscuit: 'loaf', cheese: 'loaf',
    'tape measure': 'ruler', pen: 'pencil', oilskins: 'coat', boots: 'boot', plate: 'bowl', pan: 'bowl', bucket: 'bowl', ashtray: 'bowl', spoon: 'knife', fork: 'knife', stamp: 'ticket',
    binoculars: 'spectacles', telescope: 'spectacles', pipe: 'whistle', 'pipe cleaner': 'thread', paperweight: 'stone', blotter: 'sheet', net: 'rope', thermometer: 'ruler', crate: 'box', flowers: 'flower' };
  const ART_WORD = { mac: 'coat', mackintosh: 'coat', jacket: 'coat', apron: 'coat', cardigan: 'coat', jersey: 'coat', sweater: 'coat', shirt: 'coat', overalls: 'coat', shoe: 'boot', shoes: 'boot', slipper: 'boot',
    sandwich: 'loaf', toast: 'loaf', bun: 'loaf', pie: 'loaf', scone: 'loaf', crust: 'loaf', pear: 'apple', plum: 'apple', orange: 'apple', fruit: 'apple', herring: 'fish', cod: 'fish', mackerel: 'fish', sardines: 'fish',
    twine: 'thread', cord: 'rope', cable: 'rope', line: 'rope', wire: 'rope', trowel: 'spade', shovel: 'spade', mallet: 'hammer', wrench: 'hammer', spanner: 'hammer', screwdriver: 'knife', chisel: 'knife', razor: 'knife', grater: 'knife',
    postbag: 'satchel', sack: 'satchel', pouch: 'satchel', purse: 'satchel', wallet: 'satchel', case: 'satchel', toffees: 'tin', mints: 'tin', sweets: 'tin', humbugs: 'tin', tobacco: 'tin',
    crayon: 'pencil', chalk: 'pencil', brush: 'pencil', quill: 'feather', torch: 'lantern', bulb: 'lantern', watch: 'clock', letter: 'envelope', postcard: 'card', photo: 'card', snapshot: 'card',
    magazine: 'page', leaflet: 'page', pamphlet: 'page', receipt: 'ticket', label: 'ticket', tag: 'ticket', cap: 'hat', bonnet: 'hat', helmet: 'hat', marble: 'ball', saucer: 'bowl', dish: 'bowl',
    leash: 'rope', lead: 'rope', stamp: 'ticket', towel: 'ribbon', cloth: 'ribbon', rag: 'ribbon', handkerchief: 'ribbon', duster: 'ribbon', rack: 'box', jug: 'bottle', lemon: 'apple', lemons: 'apple', halves: 'apple',
    glasses: 'spectacles', goggles: 'spectacles', pebble: 'stone', shell: 'stone', flask: 'bottle', vial: 'bottle', thermos: 'bottle' };
  const ART_CLS = { Readable: 'page', Picture: 'card', Drink: 'teacup', Food: 'loaf', Light: 'lantern', Clock: 'clock', Wearable: 'coat', Container: 'box', Bag: 'satchel', Instrument: 'whistle', Tool: 'hammer' };
  function artOf(th) {
    const ws = words(th.name);
    for (let i = ws.length - 1; i >= 0; i--) { const w = ws[i], w1 = singular(w); if (ART.indexOf(w) >= 0) return w; if (ART.indexOf(w1) >= 0) return w1; if (ART_WORD[w] || ART_WORD[w1]) return ART_WORD[w] || ART_WORD[w1]; }
    if (th.kind && ART_KIND[th.kind]) return ART_KIND[th.kind];
    if (th.kind && ART.indexOf(th.kind) >= 0) return th.kind;
    return ART_CLS[th.cls] || 'box';
  }

  // ------------------------------------------------------------------ places
  const GROUND = { wood: 'boards', stone: 'flagstones', grass: 'grass', gravel: 'gravel', snow: 'snow', sand: 'sand', ice: 'ice', steel: 'steel plate', concrete: 'concrete', tile: 'tiles', soil: 'earth', peat: 'peat', leaf: 'leaf mold', slate: 'slates', mud: 'mud', brick: 'brick' };
  const SURFACE = { wood: 'wood', stone: 'stone', grass: 'grass', gravel: 'gravel', snow: 'snow', metal: 'steel', sand: 'sand', ice: 'ice', carpet: 'wool', water: 'water', mud: 'mud', concrete: 'concrete', tile: 'tile' };
  const GUESS = [
    [/cellar|vault|crypt|undercroft/, 'cellar'], [/bunker|shelter/, 'bunker'], [/tunnel|cave|mine|sewer|culvert/, 'tunnel'], [/attic|loft|garret/, 'attic'],
    [/kitchen|galley|scullery|pantry/, 'kitchen'], [/church|chapel|vestry|nave/, 'church'], [/lighthouse|lantern|tower|belfry/, 'tower'],
    [/carriage|compartment|corridor|sleeper|dining car|guard.?s van|coach/, 'carriage'], [/wheelhouse|cabin|hold|below decks/, 'room'], [/deck|ferry|boat|launch/, 'deck'],
    [/jetty|pier|landing/, 'jetty'], [/harbou?r|quay|dock|slip/, 'harbor'], [/bridge/, 'bridge'], [/shore|beach|strand|cove|sands|foreshore/, 'shore'],
    [/moor|bog|peat|fell|heath/, 'moor'], [/field|meadow|pasture|green|common/, 'field'], [/wood|forest|copse|grove/, 'wood'], [/garden|orchard|churchyard|graveyard|cemetery/, 'garden'],
    [/yard|court|close|alley/, 'yard'], [/street|lane|square|market|row|crossing/, 'street'], [/road|track|path|way|causeway/, 'road'], [/roof|parapet|gantry/, 'roof'],
    [/platform|station|halt/, 'platform'], [/shop|store|post office|inn|bar|tavern|café|cafe/, 'shop'], [/office|study|library|archive|studio|booth|control|newsroom/, 'office'],
    [/workshop|forge|shed|engine|boiler|generator|garage/, 'workshop'], [/hall|lobby|foyer|landing|stair/, 'hall'], [/cottage|hut|bothy|croft/, 'cottage']
  ];
  const OUT_AMB = { wind: 1, snow: 1, rain: 1, fog: 1, river: 1, city: 1 };

  class Place {
    constructor(W, rid, room, d) {
      this.W = W; this.id = rid; this.room = room; this.d = d = d || {};
      const T = W.cat.terrains || {};
      let t = d.terrain, spec = {};
      if (t && typeof t === 'object') { spec = t; t = t.like || null; }
      if (!t || !T[t]) t = t && T[t] ? t : this.guess(T);
      this.terrain = t;
      const base = T[t] || { is: 'Indoor', floor: 'wood', walls: 'plaster', over: 'plaster' };
      const m = Object.assign({}, base, spec);
      const sf = SURFACE[room.surface];
      this.kind = m.is || 'Indoor';
      this.open = this.kind === 'Outdoor' || this.kind === 'Afloat';
      this.under = this.kind === 'Under';
      this.windows = m.windows != null ? !!m.windows : !this.open && !this.under;
      this.ground = W.material(spec.floor || spec.ground || (sf && (!this.open || base.ground === undefined || room.surface) ? sf : null) || m.floor || m.ground || 'stone');
      this.walls = this.open ? null : W.material(m.walls || 'plaster');
      this.over = this.open ? null : W.material(m.over || 'plaster');
      this.sound0 = m.sound || 'nothing in particular'; this.smell0 = m.smell || 'nothing in particular';
      this.owner = d.owner || null;
    }
    guess(T) {
      const rm = this.room, txt = (rm.name + ' ' + (rm.short || '')).toLowerCase(), out = !!OUT_AMB[rm.amb];
      for (let i = 0; i < GUESS.length; i++) if (GUESS[i][0].test(txt) && T[GUESS[i][1]] && ((T[GUESS[i][1]].is === 'Outdoor') === out || rm.amb == null)) return GUESS[i][1];
      if (rm.amb === 'train') return 'carriage';
      if (rm.amb === 'tunnel') return 'tunnel';
      if (rm.amb === 'tower') return 'tower';
      return out ? (rm.surface === 'grass' ? 'field' : rm.surface === 'snow' ? 'snowfield' : rm.surface === 'wood' ? 'jetty' : 'road') : 'room';
    }
    // what the place sounds and smells of: the world file's word for it (text, or rules), or the terrain's
    snd(c) { return String((this.d.listen != null && pick(c, this.d.listen)) || this.sound0).replace(/[.\s]+$/, ''); }
    sml(c) { return String((this.d.smell != null && pick(c, this.d.smell)) || this.smell0).replace(/[.\s]+$/, ''); }
    get groundWord() { return GROUND[this.ground.id] || GROUND[this.ground.root] || this.ground.id; }
    // the parts every room has, as thing specs
    parts() {
      const out = [];
      const g = this.groundWord;
      out.push({ key: 'floor', role: 'floor', cls: 'Part', name: this.open ? 'ground' : 'floor', nouns: 'floor, ground, ' + g + ', underfoot, earth, feet', of: this.ground.id, size: [400, 400, 10], kg: 9999 });
      if (!this.open) {
        out.push({ key: 'walls', role: 'wall', cls: 'Part', name: 'walls', many: true, nouns: 'wall, walls, corner, corners', of: this.walls.id, size: [400, 20, 250], kg: 9999 });
        out.push({ key: 'ceiling', role: 'over', cls: 'Part', name: this.under ? 'roof' : 'ceiling', nouns: 'ceiling, roof, rafters, beams, overhead', of: this.over.id, size: [400, 400, 10], kg: 9999 });
      }
      out.push({ key: 'air', role: 'air', cls: 'Part', name: 'air', nouns: 'air, silence, quiet, darkness, dark, shadows, shadow, light, draft, draught', of: 'air', size: [400, 400, 250], kg: 0 });
      return out;
    }
    describePart(role, c) {
      const w = this.W.weather(c.S, c.me);
      if (role === 'floor') return this.open ? cap(this.groundWord) + ' underfoot' + (w.wet ? ', dark with wet.' : w.temp === 'freezing' ? ', hard with frost.' : '.') + ' It has been walked on by a great many people who are not here now.' : 'The floor: ' + this.groundWord + ', worn in a path from the door, the way every floor is.';
      if (role === 'wall') return 'The walls: ' + this.walls.name + ', and whatever the years have hung on it or knocked off it.';
      if (role === 'over') return this.under ? 'The roof is close overhead: ' + this.over.name + ', and the weight of whatever is above it.' : 'The ceiling: ' + this.over.name + ', with one long crack you find yourself following to the corner.';
      return this.open ? 'The air out here is ' + w.air + '. It smells of ' + w.smell + '.' : 'The air in here is still. It smells of ' + this.sml(c) + '.';
    }
    ambient(c, sense) {
      const w = this.W.weather(c.S, c.me);
      if (sense === 'smell') return this.open ? 'You breathe in: ' + this.sml(c) + ', and under that, ' + w.smell + '.' : 'You breathe in: ' + this.sml(c) + '.';
      if (this.open) return 'You stand still and listen: ' + this.snd(c) + '. Over it all, ' + w.sound + '.';
      return 'You stand still and listen: ' + this.snd(c) + '.' + (this.windows && (w.wet > 1 || w.wind > 1) ? ' From outside, ' + w.sound + '.' : '');
    }
    dig(c) {
      const sp = c.tool('dig'), g = this.ground;
      if (this.d.dig) return c.W.digUp(c, this);
      if (!this.open) return 'You look at the ' + this.groundWord + ', and at your hands. No.';
      if (g.root === 'stone' || g.id === 'ice' || g.id === 'slate') return 'The ' + this.groundWord + ' will not be dug, with ' + (sp ? sp.the : 'bare hands') + ' or anything short of dynamite.';
      return sp ? 'You turn over a few spadefuls of ' + this.groundWord + ': stones, roots, a worm with somewhere to be. You put it all back.' : 'You scrape at the ' + this.groundWord + ' with your fingers. A hand’s depth down it is exactly the same, and colder.';
    }
  }

  // ------------------------------------------------------------------ weather
  class Weather {
    constructor(id, d, rule) {
      d = d || {}; rule = rule || {};
      this.id = id; this.label = rule.label || d.label || cap(id);
      this.sky = rule.sky || d.sky || 'An ordinary sky.'; this.night = rule.night || d.night || this.sky;
      this.air = d.air || 'still'; this.sound = d.sound || 'not much'; this.smell = d.smell || 'nothing much';
      this.inside = rule.inside || d.inside || 'The window shows a little of the weather.';
      this.temp = rule.temp || d.temp || 'mild'; this.wet = d.wet || 0; this.wind = d.wind || 0; this.dim = !!d.dim;
      this.note = rule.note || '';
    }
    // what you see of it from a place
    from(place, part) {
      if (place.under) return 'No weather down here.';
      if (!place.open) return place.windows ? this.inside : 'No telling from in here.';
      return part === 'night' ? this.night : this.sky;
    }
    // what it is doing out there, whoever is looking
    outside(part) { return part === 'night' ? this.night : this.sky; }
  }

  // ------------------------------------------------------------------ people
  const LEVELS = ['hostile', 'wary', 'neutral', 'warm', 'fond'];
  // asked what they make of you, a person looks you over: one of these, by how they feel about you
  const LOOKED = ['You are not welcome, and are meant to know it.', 'You are being put up with.', 'You are a stranger doing a job; no more, no less.', 'You are, on the whole, approved of.', 'You have a friend here.'];
  const lvlOf = (p) => (p <= -45 ? -2 : p <= -15 ? -1 : p < 15 ? 0 : p < 45 ? 1 : 2);
  // What anybody may say when things change hands under their eye, are asked for or traded: fixed
  // words, so each person's own voice can record them (tools/keepers-vo/lines.js). A person uses two
  // of the lines of a kind heard often (PHRASE_TWO) and one of the rest, picked by name, so that no
  // two people sound alike; a world file may give anybody their own (`say: { heavy: '…' }`).
  const PHRASES = {
    heavy: ['Oh boy, need any help with that?', 'Need a hand with that?', 'Mind your back with that one.', 'Careful, that’s heavier than it looks.'],
    careful: ['Careful with that.', 'Easy, now. That’s not cheap.', 'Mind you don’t drop that.'],
    fav: ['Oh, I’ve always liked that one.', 'Now that’s a fine thing.'],
    mine: ['Hey, that’s mine!', 'Excuse me. That’s mine.', 'I’ll have that back, thank you.'],
    kin: ['Hey! That’s not yours.', 'Leave that be, please.', 'That’s not yours to take.'],
    host: ['I’d leave that where it was, if I were you.', 'That stays here, please.', 'Put that back, would you?'],
    lend: ['Bring it back when you’re done.', 'Go on, you can borrow it.', 'Mind you bring that back.'],
    laugh: ['Ha! Bold as brass.', 'Go on, then. I didn’t see a thing.', 'Cheeky.'],
    look: ['Well, would you look at that.', 'Oh! Now that is something.', 'Hm? What’s that?'],
    talk: ['Is that so?', 'Oh, don’t get me started.', 'Now that’s a subject.'],
    joke: ['Ha! That’s a good one.', 'Oh, stop it.'],
    flatter: ['Oh, go on with you.', 'Flattery will get you everywhere.'],
    wise: ['Nice try.', 'I’m not that easily distracted.'],
    yes: ['Of course. Take it.', 'Go on, it’s yours.', 'I suppose so. Go on, then.'],
    no: ['I’m afraid not.', 'No. I’d rather keep that.', 'Not a chance.'],
    notMine: ['It’s not mine to give.', 'That’s not mine to give away.'],
    any: ['It’s nothing to do with me.', 'Help yourself, I suppose.'],
    never: ['I couldn’t part with that.', 'I’d never part with that. Never.'],
    deal: ['Deal.', 'You’ve got yourself a deal.'],
    noDeal: ['No deal.', 'I don’t think so.'],
    free: ['No need. Just take it.', 'Keep yours. Take it, it’s free.'],
    more: ['I’ll need something more than that.', 'You’ll have to do better than that.'],
    cant: ['I couldn’t accept that.', 'I couldn’t take that from you.'],
    dunno: ['I couldn’t tell you.', 'No idea, I’m afraid.'],
    nobody: ['Nobody’s, as far as I know.'],
    mineIs: ['That’s mine, as it happens.'],
    why: ['Why do you want to know?']
  };
  const PHRASE_TWO = { heavy: 1, mine: 1, kin: 1, host: 1, look: 1, talk: 1, joke: 1, wise: 1, yes: 1, no: 1, deal: 1, noDeal: 1, more: 1, lend: 1 };
  // the same moments for a creature with no words (a dog): what it does instead ({n} its name, {the} the thing)
  const BEAST = {
    mine: '{n} watches {the} go with the deepest sorrow, and a very small whine.',
    kin: '{n} watches {the} go, and looks at you as if to say you know whose that is.',
    look: '{n} is lost to the world.',
    talk: '{n} tilts his head, politely, and does not follow a word.',
    wise: '{n} keeps one eye on you all the same.',
    fav: '{n} sits up very straight, in case {the} is for him.',
    heavy: '{n} follows you a step or two, to supervise.'
  };
  // "That’s Mabel’s.": whose a thing is, in anyone's words
  const whose = (name) => 'That’s ' + name + '’s.';
  // a list of words, read out: 'keepsake book' → 'keepsakes and books'
  const pluralWord = (w) => /(s|x|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's';
  // what is said when nobody is given words of their own: the tags turned into a reading
  const TAG_SAID = { candy: 'sweets', sweet: 'sweets', food: 'good food', drink: 'a drink', spirits: 'strong drink', keepsake: 'keepsakes', toy: 'toys', tool: 'good tools', book: 'books', paper: 'paper', tea: 'tea', coffee: 'coffee', flower: 'flowers', ink: 'ink', dust: 'dust', fish: 'fish', bread: 'bread', tobacco: 'tobacco', glass: 'glass', shell: 'shells', metal: 'metal', silver: 'silver', coin: 'coins', wool: 'wool', wood: 'wood', hat: 'hats', music: 'music', instrument: 'instruments', feather: 'feathers', biscuit: 'biscuits', pencil: 'pencils', clock: 'clocks', umbrella: 'umbrellas', water: 'water', rope: 'rope', candle: 'candles', toast: 'toast' };
  const saidOf = (ws) => listText(ws.map((w) => TAG_SAID[w] || pluralWord(w)));

  class Person {
    constructor(W, id, npc, d, tr) {
      this.W = W; this.id = id; this.npc = npc; this.d = d = Object.assign({}, d || {}, tr || {});
      this.likes = new Set(words(d.likes || '')); this.dislikes = new Set(words(d.dislikes || ''));
      this.favs = new Set(words(d.favorites || ''));
      this.base = Math.max(-2, Math.min(2, +d.attitude || 0)) * 30;
      // whose things they watch over as their own: { halvard: 'her father' }
      this.kin = d.kin && typeof d.kin === 'object' ? d.kin : {};
      this.calls = d.calls && typeof d.calls === 'object' ? d.calls : {};   // what they call their kin: Papa, Grandad
      // how much they see (0 to 1), and what they make of a thing taken: 'laughs', 'minds' or 'fierce'
      this.notice = d.notice != null ? Math.max(0, Math.min(1, +d.notice)) : 0.75;
      this.theft = /^(laughs|minds|fierce)$/.test(d.theft) ? d.theft : 'minds';
      this.generous = Math.max(-2, Math.min(2, +d.generous || 0));
      this.beast = !!d.beast;
      this.never = new Set(words(d.never || ''));
    }
    get name() { return this.npc.name; }
    // --- their manner of speaking, when things change hands: the lines of a kind they use
    lines(cat) {
      const own = this.d.say && this.d.say[cat];
      if (own) return arr(own).map(String);
      const all = PHRASES[cat] || [];
      return all.slice().sort((a, b) => hash(this.id + ':' + cat + ':' + a) - hash(this.id + ':' + cat + ':' + b)).slice(0, PHRASE_TWO[cat] ? 2 : 1);
    }
    // One of them, said: a spoken line ("@gus: …"), or what a creature does instead; '' for nothing.
    // Which of the two comes round in turn, the same on every replay.
    line(c, cat, th) {
      if (this.beast) { const b = BEAST[cat] || (cat === 'joke' || cat === 'flatter' ? BEAST.look : null); return b ? b.replace('{n}', this.name).replace(/\{the\}/g, th ? th.the : 'it') : ''; }
      const ls = this.lines(cat); if (!ls.length) return '';
      const k = this.id + ':' + cat, S = c.S; S.w.said = S.w.said || {};
      const n = S.w.said[k] || 0; S.w.said[k] = n + 1;
      return '@' + this.id + ': ' + ls[(hash(k) + n) % ls.length];
    }
    // --- what things are to them
    fav(th) { let v = false; th.tags.forEach((t) => { if (this.favs.has(t)) v = true; }); return v || this.favs.has(slug(th.name)) || (th.o.key && this.favs.has(th.o.key)); }
    // what a thing is worth to them: its price, and more if it is theirs, their kin's, or a thing they love
    dear(th) {
      let v = th.worth;
      if (th.owner === this.id) v += 2 + (th.dear ? 4 : 0);
      else if (th.owner && this.kin[th.owner]) v += 1 + (th.dear ? 3 : 0);
      const t = this.taste(th);
      return v + (t > 0 ? 2 : t < 0 ? -2 : 0) + (this.fav(th) ? 2 : 0);
    }
    // what a thing would be worth to them to have: its price, how much they like it, nothing if they don't
    want(th) { const t = this.taste(th); return t < 0 ? -2 : th.worth + (t > 0 ? 2 : 0) + (this.fav(th) ? 3 : 0); }
    // not for giving or trading, whoever asks: a keepsake of their own or their kin's, or what they say
    keeps(th) { return (th.dear && (th.owner === this.id || (th.owner && this.kin[th.owner]))) || this.never.has(slug(th.name)) || (th.o.key && this.never.has(th.o.key)) || Array.from(th.tags).some((t) => this.never.has(t)); }
    // what you could know of them from talking: whether you have, and what they like, love and so on
    profile(S, pl) {
      const a = S.w.attN[this.id + ':' + pl] || 0, lvl = this.level(S, pl), d = this.d, out = { met: a > 0, known: this.known(S, pl), lvl: lvl, word: LEVELS[lvl + 2], pts: this.points(S, pl), rows: [] };
      if (!a) return out;
      const row = (k, v) => { if (v) out.rows.push([k, String(v)]); };
      const shown = (x, set) => x != null ? (typeof x === 'string' ? x : '') : set.size ? cap(saidOf(Array.from(set))) : '';
      if (d.hobbies) row('Hobbies', cap(d.hobbies));
      row('Likes', shown(d.likesText, this.likes));
      row('Dislikes', cap(shown(d.dislikesText, this.dislikes).replace(/\bgood\s+/gi, '')));
      // what they love and what they cannot resist, once they have warmed to you or you have talked a while
      if (lvl >= 1 || a >= 4) {
        row('Favorites', shown(d.favoritesText, this.favs));
        if (d.vices) row('Vices', cap(d.vices));
      }
      const kin = Object.keys(this.kin).filter((k) => this.W.story.npcs[k]);
      if (kin.length) row('Family', kin.map((k) => this.W.story.npcs[k].name + ', ' + this.kin[k]).join('; '));
      return out;
    }
    points(S, pl) { const a = S.w.att[this.id]; return a && a[pl] != null ? a[pl] : this.base; }
    level(S, pl) { return lvlOf(this.points(S, pl)); }
    known(S, pl) { return !!(S.w.attK[this.id] && S.w.attK[this.id][pl]); }
    learn(S, pl) { S.w.attK[this.id] = S.w.attK[this.id] || {}; S.w.attK[this.id][pl] = 1; }
    // an exchange happened: after a few, you have their measure
    met(c) { const S = c.S, k = this.id + ':' + c.me; S.w.attN[k] = (S.w.attN[k] || 0) + 1; if (S.w.attN[k] >= 3 && !this.known(S, c.me)) { this.learn(S, c.me); this.tell(c, 0); } }
    tell(c, delta) { if (!delta) { if (c.ctx.toldAtt === this.id) return; c.ctx.toldAtt = this.id; } c.ctx.msg(c.me, 'att', '', { npc: this.id, lvl: this.level(c.S, c.me), delta: delta, known: this.known(c.S, c.me), word: LEVELS[this.level(c.S, c.me) + 2] }); }
    // their opinion moves; says so only when it crosses a line
    shift(c, delta, quiet) {
      const S = c.S, before = this.level(S, c.me);
      S.w.att[this.id] = S.w.att[this.id] || {};
      S.w.att[this.id][c.me] = Math.max(-100, Math.min(100, this.points(S, c.me) + delta));
      const after = this.level(S, c.me);
      if (after === before || quiet) { if (delta) this.tell(c, delta); return ''; }
      this.learn(S, c.me); this.tell(c, delta);
      const n = this.name;
      if (after > before) return TAIL + (after >= 2 ? n + ' has decided you are all right.' : after === 1 ? n + ' seems to warm to you a little.' : n + ' unbends, a very little.');
      return TAIL + (after <= -2 ? n + ' will not forget that in a hurry.' : after === -1 ? n + '’s manner cools.' : n + ' is a shade less friendly than before.');
    }
    // a deed done once counts; done again, less; a third time, not at all
    once(c, deed, delta) { const k = this.id + ':' + c.me + ':' + deed, n = c.S.w.deed[k] || 0; c.S.w.deed[k] = n + 1; return delta > 0 ? (n === 0 ? delta : n === 1 ? Math.round(delta / 2) : 0) : delta; }
    taste(th) { let v = 0; th.tags.forEach((t) => { if (this.dislikes.has(t)) v = -1; }); if (!v) th.tags.forEach((t) => { if (this.likes.has(t)) v = 1; }); return v; }
    // a gift is looked up by the thing itself (its key in the world file, its id, its name), then its kind, its tags, then '*'
    giftOwn(th) { const g = this.d.gift || {}, o = th.o || {}; return g[th.id] || (o.key && g[o.key]) || g[slug(th.name)] || g[th.name] || null; }
    giftSpec(th) { const g = this.d.gift || {}, own = this.giftOwn(th); if (own) return own; if (th.kind && g[th.kind]) return g[th.kind]; let s = null; th.tags.forEach((t) => { if (!s && g[t]) s = g[t]; }); return s || g['*'] || null; }
    // being handed something that is not part of the story
    offer(c, th) {
      const S = c.S, n = this.name, lvl = this.level(S, c.me), keep = () => { S.items[th.id] = 'npc:' + this.id; th.set(S, 'worn', null); };
      this.met(c);
      c.see('{me} offers ' + th.the + ' to ' + n + '.');
      if (th.owner === this.id && !this.giftOwn(th)) { keep(); const was = S.w.stolen[th.id]; delete S.w.stolen[th.id]; return n + ' takes ' + th.the + ' back' + (was ? ' with a look that says ' + th.it + ' had been missed.' : ', and thanks you for bringing ' + th.it + '.') + this.shift(c, was ? 2 : 5); }
      const spec = this.giftSpec(th);
      if (spec) {
        // (`fits`: they go and put it where it belongs)
        const whole = spec.fits && c.W.thing(spec.fits);
        if (whole && whole.lacks === th.id) { S.items[th.id] = null; whole.set(S, 'form', 'completed'); }
        else if (spec.eat) S.items[th.id] = null; else if (spec.keep !== false) keep();
        return String(pick(c, spec.say) || n + ' takes ' + th.the + '.') + this.shift(c, this.once(c, 'gift:' + (th.kind || th.id), spec.att == null ? 6 : +spec.att));
      }
      const like = this.taste(th);
      if (like < 0) return n + ' looks at ' + th.the + ', and then at you, and does not take ' + th.it + '.' + this.shift(c, -4);
      if (like > 0) {
        const d = this.once(c, 'liked', 12) || 3;
        if (th instanceof Food || th instanceof Drink) { S.items[th.id] = null; return n + ' brightens. ' + th.The + ' ' + th.is + ' gone before you can say another word.' + this.shift(c, d); }
        keep(); return n + ' turns ' + th.the + ' over, plainly pleased, and puts ' + th.it + ' carefully away.' + this.shift(c, d);
      }
      if (th.bulky || th.kg > 5) return n + ' eyes ' + th.the + '. Where would ' + th.it + ' go? You keep ' + th.it + '.';
      if (th instanceof Readable) return n + ' reads a line or two of ' + th.the + ', nods politely, and hands ' + th.it + ' back.' + this.shift(c, this.once(c, 'shown', 1));
      if (th instanceof Food || th instanceof Drink) { keep(); return n + ' thanks you, and sets ' + th.the + ' aside for later.' + this.shift(c, this.once(c, 'food', 4)); }
      if (lvl <= -2) { S.items[th.id] = 'room:' + c.P.room; return n + ' takes ' + th.the + ', looks at ' + th.it + ', and lets ' + th.it + ' fall.'; }
      if (lvl < 0) return n + ' lets ' + th.the + ' sit in your outstretched hand until you take ' + th.it + ' away again.';
      if (lvl > 0 || hash(this.id + th.id) % 2) { keep(); return n + ' accepts ' + th.the + ', a little puzzled, and thanks you.' + this.shift(c, this.once(c, 'gift', 2)); }
      return n + ' looks at ' + th.the + ' and hands ' + th.it + ' back.';
    }
    // a deed noted the first time only: true then, false ever after
    first(c, key) { const k = this.id + ':' + c.me + ':' + key, D = c.S.w.deed; if (D[k]) return false; D[k] = 1; return true; }
    // "That’s Mabel’s.", in their words: whose a thing is, if they would know
    whoseLine(c, th) {
      const o = th.owner && c.st.npcs[th.owner]; if (!o || th.owner === this.id || !this.knowsOwner(c, th)) return '';
      if (this.beast) return '';
      c.W.ownerTold(c, th);
      return '@' + this.id + ': ' + this.whoseText(th.owner);
    }
    // "That's Gus's.", in their words: their own way of saying it, what they call their kin, or plainly
    whoseText(oid) {
      const o = this.W.story.npcs[oid] || { name: oid }, tpl = this.d.say && this.d.say.whose;
      if (tpl) return String(tpl).replace('{name}', o.name).replace('{NAME}', o.name.toUpperCase());
      if (this.calls[oid]) return whose(this.calls[oid]);
      const rel = this.kin[oid] && String(this.kin[oid]).replace(/^(?:his|her|their|its)\s+/, '');
      return rel ? 'That’s my ' + rel + '’s.' : whose(o.name);
    }
    knowsOwner(c, th) {
      if (!th.owner) return true;
      if (th.owner === this.id || this.kin[th.owner]) return true;
      const pl = th.home && c.W.place(th.home);
      // everybody knows what is whose in its owner's own room, and the keeper of a room knows what is in it
      if (pl && (pl.owner === th.owner || pl.owner === this.id)) return true;
      return hash(this.id + ':' + th.id) % 10 < 6;
    }
    // asked for a thing: what they hold, or a thing of theirs (or their room's) lying here
    askFor(c, th) {
      const S = c.S, n = this.name, lvl = this.level(S, c.me), at = S.items[th.id], held = at === 'npc:' + this.id;
      this.met(c);
      const give = () => { S.items[th.id] = c.me; S.w.moved[th.id] = 1; delete S.w.stolen[th.id]; th.set(S, 'worn', null); S.w.given = S.w.given || {}; S.w.given[th.id] = this.id; };
      const said = (...xs) => xs.filter(Boolean).join('\n');
      if (this.beast) {
        if (held || th.owner === this.id) return n + ' puts a paw on ' + th.the + ', and looks at you. That is a no.';
        return n + ' looks at ' + th.the + ', and then at you, and thumps his tail. It is not a yes, and it is not a no.';
      }
      // held, and not theirs: what you gave them, or picked up on the way
      if (held && th.owner !== this.id) {
        if ((this.taste(th) > 0 || this.fav(th)) && lvl < 1) return said(this.line(c, 'no', th), n + ' would rather keep ' + th.the + '. It was a gift, after all.');
        give(); return n + ' hands ' + th.the + ' over without fuss.' + (this.taste(th) > 0 ? this.shift(c, -3) : '');
      }
      const host = c.W.host(th), theirs = held || th.owner === this.id || (!th.owner && host === this);
      if (!theirs) {
        if (th.owner && (this.kin[th.owner] || c.st.npcs[th.owner])) return said(this.line(c, 'notMine', th), this.whoseLine(c, th));
        return said(this.line(c, 'any', th), 'Nobody here seems to mind who has ' + th.the + '.');
      }
      if (this.keeps(th)) return said(this.line(c, 'never', th)) + this.shift(c, this.first(c, 'asked:' + th.id) ? 0 : -2, true);
      // how willing: how they feel about you, how open-handed they are, and what it is worth to them
      const mine = th.owner === this.id;
      const score = this.generous + lvl * 2 + (th.worth <= 1 ? 2 : th.worth <= 2 ? 1 : th.worth >= 4 ? -2 : 0) - (mine && th.dear ? 3 : 0) - (this.fav(th) ? 2 : 0) - (this.taste(th) > 0 ? 1 : 0) - (held ? 1 : 0);
      if (score >= 2) { give(); return said(this.line(c, 'yes', th), n + ' hands you ' + th.the + '.'); }
      if (score >= 0) { give(); S.w.lent = S.w.lent || {}; S.w.lent[th.id] = this.id; return said(this.line(c, 'lend', th), 'You have ' + th.the + ', on loan.'); }
      // asked again and again for what they said no to: that wears thin
      const again = !this.first(c, 'asked:' + th.id);
      return said(this.line(c, 'no', th)) + (again ? this.shift(c, -2) : '');
    }
    // WHO OWNS it, asked
    whose(c, th) {
      this.met(c);
      if (this.beast) return this.name + ' has no idea, and would not tell you if he had.';
      if (this.level(c.S, c.me) <= -2) return this.line(c, 'why', th);
      if (th.plot && !th.owner) return this.line(c, 'dunno', th);
      if (th.owner === this.id || (!th.owner && c.W.host(th) === this && th.worth >= 2)) { c.W.ownerTold(c, th); return this.line(c, 'mineIs', th); }
      if (th.owner && c.st.npcs[th.owner]) return this.knowsOwner(c, th) ? this.whoseLine(c, th) : this.line(c, 'dunno', th);
      return this.line(c, 'nobody', th);
    }
    // a TRADE: `mine` (carried) for `want` (theirs)
    trade(c, mine, want) {
      const S = c.S, n = this.name, lvl = this.level(S, c.me), held = S.items[want.id] === 'npc:' + this.id;
      const said = (...xs) => xs.filter(Boolean).join('\n');
      this.met(c);
      if (this.beast) return n + ' sniffs ' + mine.the + ' with great interest, but has no head for business.';
      if (mine.plot) return 'You will want to keep ' + mine.the + '; it matters to the case.';
      const host = c.W.host(want), theirs = held || want.owner === this.id || (!want.owner && host === this && !want.plot);
      if (!theirs) {
        if (want.owner && c.st.npcs[want.owner]) return said(this.line(c, 'notMine', want), this.whoseLine(c, want));
        return said(this.line(c, 'any', want), 'Nobody here seems to mind who has ' + want.the + '.');
      }
      // offered what they gave or lent you; something of their own already; or something they know was taken from someone
      if ((S.w.given && S.w.given[mine.id] === this.id) || (S.w.lent && S.w.lent[mine.id] === this.id)) return n + (S.w.lent && S.w.lent[mine.id] === this.id ? ' only lent you ' : ' gave you ') + mine.the + ' in the first place.';
      if (mine.owner === this.id) { S.items[mine.id] = 'npc:' + this.id; mine.set(S, 'worn', null); delete S.w.stolen[mine.id]; return said(this.line(c, 'mine', mine), n + ' takes ' + mine.the + ' back, and keeps ' + want.the + ' too.') + this.shift(c, -2); }
      const took = S.w.stolen[mine.id];
      if (took && took !== this.id && (this.kin[took] || this.knowsOwner(c, mine))) return said(this.line(c, 'cant', mine), n + ' knows whose ' + mine.the + ' ' + mine.is + '.') + this.shift(c, -3);
      if (this.keeps(want)) return this.line(c, 'never', want);
      if (this.taste(mine) < 0) return said(this.line(c, 'noDeal', mine), n + ' would not have ' + mine.the + ' as a gift.') + this.shift(c, -1, true);
      const swap = () => {
        S.items[want.id] = c.me; S.w.moved[want.id] = 1; want.set(S, 'worn', null); delete S.w.stolen[want.id];
        S.items[mine.id] = 'npc:' + this.id; mine.set(S, 'worn', null); delete S.w.stolen[mine.id];
        S.w.given = S.w.given || {}; S.w.given[want.id] = this.id;
      };
      // a little thing, to somebody who likes you: no need for a trade at all
      if (want.worth <= 1 && !want.dear && lvl >= 1 && this.generous >= 0) {
        S.items[want.id] = c.me; S.w.moved[want.id] = 1; delete S.w.stolen[want.id]; S.w.given = S.w.given || {}; S.w.given[want.id] = this.id;
        return said(this.line(c, 'free', want), n + ' hands you ' + want.the + ', and waves ' + mine.the + ' away.');
      }
      const give = this.want(mine), cost = this.dear(want), margin = give - cost + lvl + this.generous;
      // far too much for it: the honest will not take advantage
      if (give - cost >= 4 && (this.generous >= 1 || lvl >= 1)) return said(this.line(c, 'cant', mine), cap(mine.the) + ' is worth a great deal more than ' + want.the + '.');
      if (margin >= 0) { swap(); return said(this.line(c, 'deal', mine), 'You hand over ' + mine.the + ', and ' + n + ' hands you ' + want.the + '.') + (this.taste(mine) > 0 || this.fav(mine) ? this.shift(c, this.once(c, 'trade', 3)) : ''); }
      if (margin >= -2) return this.line(c, 'more', mine);
      return this.line(c, 'noDeal', mine);
    }
    // what they have to say about someone else in the story
    about(c, other) {
      const k = this.d.knows || {}, o = c.W.person(other);
      const told = k[other] ? pick(c, k[other]) : null;
      if (told) return String(told);
      const role = o && o.d.role ? ', ' + o.d.role : '';
      return choose(this.id + other, [
        '@' + this.id + ': ' + o.name + role + '? Everyone knows everyone here. There’s nothing I could tell you that you won’t hear twice by supper.',
        this.name + ' thinks about it.\n@' + this.id + ': I know ' + o.name + ' well enough to nod to. That’s all.',
        '@' + this.id + ': ' + o.name + '?' + (role ? ' ' + cap(o.d.role) + '.' : '') + ' I couldn’t tell you anything you haven’t guessed.'
      ]);
    }
    // small things done to or at them
    react(c, v) {
      const n = this.name, lvl = this.level(c.S, c.me);
      this.met(c);
      let t = null, d = 0, quiet = false;
      switch (v) {
        case 'thank': t = n + ' waves it away, but looks pleased.'; d = this.once(c, 'thank', 2); break;
        case 'compliment': t = n + ' is not used to that, and does not quite know where to look.'; d = this.once(c, 'compliment', 3); break;
        case 'apologize': if (this.points(c.S, c.me) < this.base) { t = n + ' considers you for a long moment, and then nods. Some of the frost goes out of the air.'; d = 10; } else t = n + ' cannot think what you are apologizing for, and says so.'; break;
        case 'insult': t = n + ' hears you out, and then says nothing at all, which is worse.'; d = -15; break;
        case 'hit': case 'kick': t = 'Absolutely not.'; d = -25; break;
        case 'hug': t = lvl >= 1 ? n + ' laughs, and allows it.' : n + ' looks startled, then pats your arm.'; d = lvl >= 1 ? this.once(c, 'hug', 2) : -2; quiet = true; break;
        case 'kiss': t = n + ' takes a careful step back.'; d = -3; quiet = true; break;
        case 'smile': t = lvl >= 0 ? n + ' smiles back' + (lvl > 0 ? '.' : ', a little warily.') : n + ' does not smile back.'; d = this.once(c, 'smile', 1); quiet = true; break;
        case 'nod': t = n + ' nods back.'; break;
        case 'laugh': t = n + ' doesn’t see the joke.'; break;
        case 'wave': t = n + (lvl >= 0 ? ' lifts a hand in return.' : ' looks through you.'); break;
        case 'point': t = n + ' looks where you are pointing, and then back at you.'; break;
        case 'feel': case 'hold': case 'pet': t = n + ' gives you a puzzled look.'; break;
        case 'smell': t = n + ' smells of ' + String(this.d.smell || 'soap, weather and wool').replace(/[.\s]+$/, '') + '. You hope it was not obvious that you checked.'; break;
        case 'taste': t = 'No.'; break;
        case 'listen': t = n + ' is breathing. Beyond that you would have to ask.'; break;
        case 'weigh': case 'boost': t = 'You are not going to pick ' + n + ' up. ' + n + ' is in full agreement.'; break;
        case 'measure': t = n + ' is ' + String(this.d.height || 'about your own height').replace(/[.\s]+$/, '') + ', and does not care to be measured.'; break;
        case 'search': t = n + ' would notice.'; break;
        case 'push': case 'pull': case 'shake': t = n + ' does not care to be moved, and makes this clear without a word.'; d = -2; quiet = true; break;
        case 'feed': t = n + ' can manage, thank you.'; break;
        case 'count': t = 'One ' + n + '. One is plenty.'; break;
        case 'tickle': case 'squeeze': t = n + ' steps out of reach with great dignity.'; d = -2; quiet = true; break;
        case 'follow': t = n + ' isn’t going anywhere just now.'; break;
        case 'throw': t = 'You are not going to throw things at ' + n + '.'; break;
        case 'buy': t = n + ' is not for sale.'; break;
        case 'clean': t = n + ' is clean enough, and would say so.'; break;
      }
      // a world file may put any of these in the person's own manner (the opinion moves all the same)
      const own = this.d.react && pick(c, this.d.react[v]);
      if (own) t = own;
      if (t == null) return null;
      return t + (d ? this.shift(c, d, quiet) : '');
    }
  }

  // ------------------------------------------------------------------ oddities
  // Things people type to see what happens. Anchored: a whole line or nothing.
  const EGGS = [
    ['xyzzy', /^(xyzzy|plugh|plover)$/, 'A hollow voice says: “Wrong story.”'],
    ['sailor', /^hello,? sailor$/, 'Nothing happens here. It rarely did.'],
    ['magic', /^(abracadabra|open sesame|hocus pocus|alakazam|shazam|presto)$/, 'You say it with conviction. A draft moves the dust, which may be a coincidence.'],
    ['sudo', /^sudo\b.*$/, 'You are not in the sudoers file. This incident will be reported.'],
    ['fortytwo', /^(42|what is the meaning of life|meaning of life|the meaning of life)$/, 'Forty-two. But nobody here knows the question either.'],
    ['undo', /^(undo|oops|take that back)$/, 'Time only runs one way here. Whatever it was, it is done.'],
    ['save', /^(save|save game|load|load game|restore)$/, 'The story keeps itself. Close it whenever you like; it will be here when you come back.'],
    ['quit', /^(quit|exit|exit game|quit game|q|give up|i give up)$/, 'You can leave whenever you like. The case will wait. It is good at waiting.'],
    ['restart', /^(restart|start over|new game)$/, 'To start afresh, go back to the lobby and begin the story again.'],
    ['swear', /^(damn|dammit|damn it|hell|blast|bother|bugger|bloody hell|crap|shit|fuck|fuck you|fuck off|bollocks|darn|drat)$/, 'Quite. But there are people about.'],
    ['yes', /^(yes|yep|yeah|ok|okay|sure|no|nope|nah|maybe|perhaps)$/, 'Nobody asked a question. But it is good to have that settled.'],
    ['why', /^(why|how|what|when|who|huh|eh|what the)$/, 'A fair question. The case board is the place for it.'],
    ['narrator', /^(who are you|what is your name|whats your name|who is this|narrator)$/, 'I am the one telling this. You are the one it is happening to. It works better that way round.'],
    ['fly', /^(fly|levitate|teleport|time travel|cheat|win|win game|lose|become invisible|turn invisible)$/, 'You try. The world remains exactly as stubborn as it was.'],
    ['die', /^(die|give up the ghost)$/, 'Not in this story.'],
    ['flask', /^get ye flask$/, 'You can’t get ye flask.'],
    ['force', /^use the force$/, 'You reach out with your feelings. Mostly you feel hungry.'],
    ['konami', /^(up up down down left right left right b a|konami)$/, 'Thirty extra lives. Unfortunately this story only uses the one.'],
    ['shell', /^(ls|ls -la|pwd|whoami|cd \.\.|cd|dir|rm -rf \/?|git push|git status|make|npm install|ping localhost)$/, 'This terminal is older than that. Try *look*.'],
    ['love', /^(i love you|love you|marry me)$/, 'The narrator clears their throat and moves on, pink about the ears.'],
    ['animal', /^(moo|meow|miaow|woof|bark|oink|quack|baa|neigh|hiss|ribbit)$/, 'Nothing answers. You were not really expecting it to.'],
    ['cake', /^the cake is a lie$/, 'So you’ve been told. Evidence, though: that is the thing.'],
    ['wall4', /^(break the fourth wall|look at the camera|look at camera|wink at the camera)$/, 'You look straight out of the story for a moment. Somebody out there looks back.'],
    ['coffee', /^(make|brew) (tea|coffee|a cup of tea|a brew)$/, 'You look for a kettle, a pot, leaves and ten quiet minutes, and find at most two of the four.'],
    ['sheep', /^count sheep$/, 'One. Two. The third is the color of the case, and wants answers.'],
    ['manual', /^(read the manual|rtfm|man|manual|instructions)$/, 'The manual is one word long: *help*.'],
    ['please', /^(please|pretty please)$/, 'Since you ask so nicely: no. But ask for something in particular and we shall see.'],
    ['hello', /^(hello world|is anyone there|anyone there|echo)$/, 'Your voice goes out, looks around, and comes back with nothing to report.'],
    ['pockets', /^(turn out pockets|empty pockets|check pockets)$/, null],
    ['north', /^(which way is north|where is north|find north)$/, null],
    ['lost', /^(i am lost|im lost|i'm lost|lost)$/, 'You are exactly where you are. *Look*, and the exits are listed; the *map* shows the rest.'],
    ['bored', /^(i am bored|im bored|i'm bored|bored)$/, 'Then touch something. Smell it. Weigh it. Ask somebody about somebody else. The world is bigger than the case.'],
    ['sing', /^(sing a song|sing me a song)$/, 'You sing what you remember of something. It is not much, and the tune wanders, but nobody is hurt.']
  ];

  // ------------------------------------------------------------------ the world
  // What a person carries: so much weight, what fits in pockets, and two hands for the rest.
  const BASE_KG = 10, POCKET_L = 3, HANDS = 2;
  // what only looks, listens or asks: it does not use up a distraction's moves
  const LOOK_ONLY = { look: 1, examine: 1, read: 1, inventory: 1, hands: 1, listen: 1, smell: 1, weather: 1, time: 1, score: 1, find: 1, help: 1, hint: 1, exits: 1, watch: 1, egg: 1 };
  const PLOT_LEAVE = { push: 1, pull: 1, turn: 1, hold: 1, open: 1, close: 1, use: 1, switchon: 1, switchoff: 1, fix: 1, fill: 1, empty: 1, play: 1, climb: 1, light: 1, burn: 1, extinguish: 1, tie: 1, ring: 1, wind: 1, go: 1 };

  class World {
    static compile(story, E, data) { return new World(story, data || worldData(story.id), E || {}); }

    constructor(story, data, E) {
      this.E = E; this.src = story; this.data = data = data || {};
      // a world file may add kinds, materials, terrains and weathers of its own
      const C = catalog();
      this.cat = { materials: Object.assign({}, C.materials, data.materials), kinds: Object.assign({}, C.kinds, data.kinds), terrains: Object.assign({}, C.terrains, data.terrains), weathers: Object.assign({}, C.weathers, data.weathers) };
      this._mat = {}; this._things = {}; this._places = {}; this._people = {}; this._w = {}; this._wx = {};
      this._index();
      const st = this.story = Object.assign({}, story);
      st.items = Object.assign({}, story.items); st.features = Object.assign({}, story.features || {}); st.npcs = Object.assign({}, story.npcs || {});
      st.world = this;
      // more words for one of the story's own things: a copy, the story itself is left alone
      [['items', st.items], ['features', st.features]].forEach((pair) => {
        const more = data[pair[0]] || {};
        Object.keys(more).forEach((id) => { if (more[id] && more[id].also && pair[1][id]) pair[1][id] = Object.assign({}, pair[1][id], { nouns: [pair[1][id].nouns, more[id].also].filter(Boolean).join(', ') }); });
      });
      const rd = data.rooms || {};
      Object.keys(story.rooms || {}).forEach((rid) => { this._places[rid] = new Place(this, rid, story.rooms[rid], rd[rid]); });
      Object.keys(story.rooms || {}).forEach((rid) => {
        const things = (rd[rid] && rd[rid].things) || {};
        Object.keys(things).forEach((key) => this._make(rid, key, things[key]));
      });
      // a world file that names everything itself says `implicit: false`; the words are still gathered
      Object.keys(story.rooms || {}).forEach((rid) => { this._scan(rid, data.implicit === false || (rd[rid] && rd[rid].implicit === false)); });
      Object.keys(story.rooms || {}).forEach((rid) => { this._places[rid].parts().forEach((p) => this._make(rid, '_' + p.key, p, true)); });
      const all = Object.keys(story.rooms || {});
      this._add('w__me', { t: 'feat', cls: 'Body', name: 'yourself', proper: true, nouns: 'me, myself, self, yourself, you, hands, hand, pockets, pocket, coat, clothes, body', of: 'flesh', size: [50, 30, 170], kg: 70, room: all });
      this._add('w__sky', { t: 'feat', cls: 'Sky', name: 'sky', nouns: 'sky, weather, clouds, cloud, rain, wind, sun, moon, stars, snow, fog, mist, storm, heavens, outside', of: 'air', size: [9999, 9999, 9999], kg: 0, room: all });
      Object.keys(st.npcs).forEach((nid) => { this._people[nid] = new Person(this, nid, st.npcs[nid], (data.people || {})[nid], (data.traits || {})[nid]); this._topics(nid); });
      // what a story has to say to it comes before what everybody says
      this.eggs = (data.eggs || []).map((e, i) => ['s' + i, e.re ? new RegExp('^(?:' + e.re + ')$') : new RegExp('^(?:' + arr(e.say).map((x) => words(x).join(' ')).join('|') + ')$'), e.text, e]).concat(EGGS);
    }

    // --- building
    material(id) { return this._mat[id] || (this._mat[id] = new Material(id, this.cat.materials || {})); }
    _index() {
      const ix = this.ix = {}, K = this.cat.kinds || {};
      Object.keys(K).forEach((k) => { ix[words(k).join(' ')] = k; });
      Object.keys(K).forEach((k) => { csv((K[k][5] || {}).also).forEach((a) => { const p = words(a).join(' '); if (p && !ix[p]) ix[p] = k; }); });
    }
    // the catalog's word for a phrase: 'boots' → boots, 'pencils' → pencil
    kindOf(phrase) {
      const ws = words(phrase); if (!ws.length) return null;
      const p = ws.join(' '); if (this.ix[p]) return this.ix[p];
      const s = ws.slice(0, -1).concat([singular(ws[ws.length - 1])]).join(' ');
      return this.ix[s] || null;
    }
    kindSpec(k) {
      const e = (this.cat.kinds || {})[k]; if (!e) return null;
      return Object.assign({ kind: k, cls: e[0], of: e[1], size: e[2], kg: e[3], tags: e[4] }, e[5] || {});
    }
    // a spec from a world file, or a part: becomes a Thing and an item or feature of the story
    _make(rid, key, spec, part) {
      if (typeof spec === 'string') spec = { desc: spec };
      const k = spec.is ? this.kindOf(spec.is) : this.kindOf(spec.name || key.replace(/_/g, ' '));
      const base = (k && this.kindSpec(k)) || {};
      const o = Object.assign({}, base, spec);
      o.name = spec.name || (part ? o.name : key.replace(/_/g, ' '));
      if (base.also && !spec.also && spec.name == null && !part) o.nouns = [o.nouns, k].filter(Boolean).join(', ');
      if (spec.also) o.nouns = [o.nouns, spec.also].filter(Boolean).join(', ');
      if (!CLASSES[o.cls]) o.cls = 'Prop';
      if (o.cls === 'View') { o.size = o.size || [9000, 9000, 900]; if (o.kg == null) o.kg = 9e9; o.of = o.of || 'stone'; }      // far off: nobody will be measuring it
      o.room = rid; o.key = part ? null : slug(key);
      const id = 'w_' + rid + '_' + slug(key);
      const proto = CLASSES[o.cls].prototype;
      const probe = new CLASSES[o.cls](this, id, o);
      o.t = probe.portable && !(proto instanceof Part) ? 'item' : 'feat';
      return this._add(id, o, probe);
    }
    _add(id, o, made) {
      const st = this.story, th = made || new (CLASSES[o.cls] || Thing)(this, id, o);
      th.o = o; this._things[id] = th;
      const W = this, entry = { name: o.name, nouns: o.nouns || '', w: 1, desc: function (ctx) { W.examine(ctx, id); } };
      if (o.proper) entry.proper = true;
      if (th instanceof Part) entry.low = 1;                 // the room itself gives way to anything in it
      if (th.many && !o.article) entry.article = 'some';
      if (o.article) entry.article = o.article;
      if (th.bare) entry.bare = true;
      if (o.t === 'item') {
        // `hidden: true` is nowhere until something reveals it; a condition hides it while it holds
        entry.at = o.hidden === true ? null : o.in ? 'in:' + this._ref(o.room, o.in) : 'room:' + o.room;
        entry.art = o.art || artOf(th);
        if (o.hidden && o.hidden !== true) entry.hidden = o.hidden;
        if (o.if) { const E = this.E, src = this.story, was = entry.hidden, need = o.if; entry.hidden = (S, ctx) => !E.cond(S, src, ctx, need) || (!!was && E.cond(S, src, ctx, was)); }
        st.items[id] = entry;
      } else {
        entry.room = o.room; entry.chip = false;
        if (o.if) entry.if = o.if;
        st.features[id] = entry;
      }
      return th;
    }
    _ref(rid, key) { const id = 'w_' + rid + '_' + slug(key); return this._things[id] || this.story.items[id] || this.story.features[id] ? id : (this.story.items[key] || this.story.features[key] ? key : id); }
    // every word a room already answers to
    _covered(rid) {
      const st = this.story, out = new Set(), put = (e) => { words(e.name + ' ' + String(e.nouns || '').replace(/,/g, ' ')).forEach((w) => { out.add(w); out.add(singular(w)); }); };
      Object.keys(st.features).forEach((id) => { if (arr(st.features[id].room).indexOf(rid) >= 0) put(st.features[id]); });
      // a story's own item answers for its name here, and wherever you go if you set out with it
      const start = this.src.startItems || {}, mine = LANES.reduce((a, pl) => a.concat(arr(start[pl])), []);
      Object.keys(st.items).forEach((id) => { const it = st.items[id]; if (it.at === 'room:' + rid || arr(this.src.rooms[rid].items).indexOf(id) >= 0 || (!it.w && (mine.indexOf(id) >= 0 || LANES.indexOf(it.at) >= 0))) put(it); });
      Object.keys(st.npcs).forEach((id) => put(st.npcs[id]));
      return out;
    }
    _texts(rid) {
      const st = this.src, rm = st.rooms[rid], out = [];
      const take = (x) => {
        if (x == null || typeof x === 'function') return;
        if (typeof x === 'string') out.push(unmarked(x));
        else if (Array.isArray(x)) x.forEach(take);
        else if (typeof x === 'object') { ['say', 'text'].concat(LANES, 'any').forEach((k) => { if (x[k] != null) take(x[k]); }); }
      };
      take(rm.desc); take(rm.extra);
      Object.keys(st.features || {}).forEach((id) => { const f = st.features[id]; if (arr(f.room).indexOf(rid) >= 0) take(f.desc); });
      return out;
    }
    // ordinary things a room's own words mention, and nothing yet answers for
    _scan(rid, wordsOnly) {
      const covered = this._covered(rid), seen = {}, skip = new Set(words((this.data.skip || '') + ' ' + ((this.data.rooms || {})[rid] || {}).skip || ''));
      const text = this._texts(rid).join(' . ').replace(/^@[a-z0-9_]+:/gm, ' ').toLowerCase().replace(/[’']s\b/g, '').replace(/[’']/g, '').replace(/[^a-z\- ]+/g, ' . ');
      const tk = text.split(/\s+/).filter(Boolean);
      this._w[rid] = new Set(tk.filter((w) => w.length > 2 && w !== '.'));
      this.loose = this.loose || {}; this.loose[rid] = [];
      if (wordsOnly) return;
      const FIG = { like: 1, as: 1, no: 1, not: 1, without: 1 }, OF = { size: 1, height: 1, color: 1, colour: 1, shape: 1, sound: 1, smell: 1, kind: 1, sort: 1, photograph: 1, picture: 1, drawing: 1, map: 1, painting: 1, portrait: 1, statue: 1, model: 1, memory: 1, thought: 1, idea: 1, green: 1, gray: 1, grey: 1, blue: 1, taste: 1, name: 1, word: 1 };
      for (let i = 0; i < tk.length; i++) {
        if (tk[i] === '.') continue;
        for (let n = 3; n >= 1; n--) {
          const ph = tk.slice(i, i + n); if (ph.length < n || ph.indexOf('.') >= 0) continue;
          const k = this.kindOf(ph.join(' ')); if (!k) continue;
          let fig = false;
          for (let b = 1; b <= 4 && i - b >= 0 && tk[i - b] !== '.'; b++) { if (FIG[tk[i - b]]) fig = true; if (tk[i - b] === 'of' && i - b - 1 >= 0 && OF[tk[i - b - 1]] && b <= 3) fig = true; }
          const head = ph[n - 1];
          if (!fig && !covered.has(head) && !covered.has(singular(head)) && !skip.has(head) && !skip.has(singular(head))) {
            if (!seen[k]) this.loose[rid].push(ph.join(' '));
            if (seen[k]) { const o0 = seen[k].o; if (words(o0.nouns).indexOf(head) < 0) { o0.nouns += ', ' + ph.join(' '); this.story[o0.t === 'item' ? 'items' : 'features'][seen[k].id].nouns = o0.nouns; } }
            else {
              const base = this.kindSpec(k), name = ph.join(' ');
              const spec = { is: k, name: name, nouns: [k, singular(head)].filter((x) => x !== name).join(', '), implicit: true };
              if (singular(head) !== head && words(k).join(' ') !== name && !base.many) spec.many = true;
              seen[k] = this._make(rid, 'i_' + k, spec);
            }
          }
          i += n - 1; break;
        }
      }
    }
    _topics(nid) {
      const d = (this.data.people || {})[nid]; if (!d || !d.topics) return;
      const npc = this.story.npcs[nid] = Object.assign({}, this.story.npcs[nid]);
      npc.topics = Object.assign({}, npc.topics || {});
      Object.keys(d.topics).forEach((k) => {
        const tp = Object.assign({}, d.topics[k]);
        if (tp.badge) delete tp.hidden; else tp.hidden = true;
        tp.w = 1;
        if (!npc.topics[k]) npc.topics[k] = tp;
      });
    }

    // --- looking things up
    place(rid) { return this._places[rid]; }
    person(nid) { return this._people[nid] || null; }
    // the Thing behind any item or feature: the world's own, or one inferred for a story's
    thing(id) {
      if (this._things[id]) return this._things[id];
      const st = this.story, it = st.items[id], f = it ? null : st.features[id], e = it || f;
      if (!e) return null;
      const more = ((it ? this.data.items : this.data.features) || {})[id] || {};
      const ws = words(e.name);
      let k = more.is ? this.kindOf(more.is) : null;
      for (let n = ws.length; !k && n >= 1; n--) k = this.kindOf(ws.slice(ws.length - n).join(' '));
      const base = (k && this.kindSpec(k)) || {};
      const o = Object.assign({ cls: it ? 'Prop' : 'Fixture', size: it ? [15, 10, 3] : [80, 50, 80], kg: it ? 0.3 : 40 }, base, more, { name: e.name, plot: true, t: it ? 'item' : 'feat', proper: e.proper, article: e.article });
      delete o.desc; delete o.text;
      if (it && it.part && !more.cls) o.cls = 'Limb';      // your own hand: see Limb
      if (it && !(CLASSES[o.cls] && new CLASSES[o.cls](this, id, o).portable)) o.cls = 'Prop';
      if (f && CLASSES[o.cls] && (CLASSES[o.cls].prototype instanceof Prop) && !(o.cls === 'Container')) o.cls = more.cls || (base.cls && !(CLASSES[base.cls].prototype instanceof Prop) ? base.cls : 'Fixture');
      return (this._things[id] = new (CLASSES[o.cls] || Thing)(this, id, o));
    }
    // whose room a thing was found in (when the thing itself is nobody's in particular)
    host(th) { const pl = th.home && this.place(th.home); return pl && pl.owner && this.person(pl.owner) ? this.person(pl.owner) : null; }
    isWorld(id) { const e = this.story.items[id] || this.story.features[id]; return !!(e && e.w); }
    // a thing nobody has moved is part of the furniture: not listed, not offered
    isScenery(S, id) { const it = this.story.items[id]; return !!it && (!!it.scenery || (!!it.w && !S.w.moved[id])); }
    inside(S, cid) { const k = 'in:' + cid; return Object.keys(S.items).filter((id) => S.items[id] === k); }
    present(c, nid) { return this.E.npcRoom(c.S, c.st, nid) === c.P.room; }
    // can this player get at the item? 'me' | 'room' | 'npc' | null — through open containers
    reach(S, pl, id, depth) {
      const at = S.items[id]; if (at == null) return null;
      if (at === pl) return 'me';
      if (at === 'room:' + S.p[pl].room) return 'room';
      if (at.indexOf('in:') === 0 && (depth || 0) < 4) {
        const cid = at.slice(3), box = this.thing(cid);
        if (!box || !box.isOpen || !box.isOpen(S)) return null;
        if (this.story.features[cid]) return arr(this.story.features[cid].room).indexOf(S.p[pl].room) >= 0 ? 'room' : null;
        return this.reach(S, pl, cid, (depth || 0) + 1);
      }
      if (at.indexOf('npc:') === 0) return this.E.npcRoom(S, this.story, at.slice(4)) === S.p[pl].room ? 'npc' : null;
      return null;
    }
    // everything a player has on them, bags and all
    carried(S, pl) { return Object.keys(S.items).filter((id) => S.items[id] === pl || (String(S.items[id]).indexOf('in:') === 0 && this.reach(S, pl, id) === 'me')); }
    // A bag on the shoulder (or a coat with pockets, worn) lets you carry more; what is in a bag
    // takes no hand and no pocket. A story's own things never count.
    load(S, pl) {
      // a story can give a player a body of their own (the engine's body:hands:N and body:kg:N):
      // a hand that won't close, or the strength of something that isn't flesh
      const body = (S.w && S.w.body && S.w.body[pl]) || {};
      let kg = 0, L = 0, maxKg = BASE_KG + (+body.kg || 0), maxL = POCKET_L, hands = 0;
      const held = [], pocketed = [];
      this.carried(S, pl).forEach((id) => {
        const t = this.thing(id); if (!t) return;
        const worn = t.state(S, 'worn') === pl, direct = S.items[id] === pl;
        if (t.carry && worn && direct) { maxKg += t.carry[0]; if (!(t instanceof Bag)) maxL += t.carry[1]; }
        if (!t.counts) return;
        kg += t.kg;
        if (direct && !worn) { if (t.pocket) { L += t.liters; pocketed.push(id); } else { hands += t.bulky ? 2 : 1; held.push(id); } }
      });
      return { kg: round(kg, 2), max: maxKg, lb: round(kg * LB, 1), maxLb: Math.round(maxKg * LB), liters: round(L, 2), maxL: maxL, hands: hands, maxHands: body.hands != null ? +body.hands : HANDS, held: held, pocketed: pocketed, pct: round(Math.min(1, kg / maxKg), 2) };
    }
    weightText(kg) { return weightText(kg); }
    // where a thing you have just taken went: ', in a pocket', ', in your hand', ', in both arms', or ''
    takenWhere(S, pl, id) {
      const t = this.thing(id); if (!t || !t.counts || S.items[id] !== pl) return '';
      const L = this.load(S, pl);
      if (L.pocketed.indexOf(id) >= 0) return ', in a pocket';
      if (L.held.indexOf(id) < 0) return '';
      return t.bulky ? ', in both arms' : L.held.length > 1 ? ', in your other hand' : ', in your hand';
    }
    // what is in your hands, and in your pockets
    handsText(c) {
      const L = this.load(c.S, c.me), the = (id) => this.thing(id).the;
      const pk = L.pocketed.length ? ' In your pockets: ' + listText(L.pocketed.map(the)) + '.' : '';
      if (!L.held.length) return 'Your hands are free.' + pk;
      const big = L.held.filter((id) => this.thing(id).bulky);
      if (big.length) return 'You have ' + the(big[0]) + ' in both arms, so your hands are full.' + pk;
      if (L.held.length === 1) return 'In your hand: ' + the(L.held[0]) + '. The other is free.' + pk;
      const bag = this.bagHint(c);
      return 'In your hands: ' + listText(L.held.map(the)) + ', so they are full. Put something down' + (bag ? ', or ' + bag + ',' : '') + ' to free one.' + pk;
    }
    // a bag or a box you carry that something could go in: 'into the satchel', or ''
    bagHint(c) {
      const b = this.carried(c.S, c.me).map((id) => this.thing(id)).filter((t) => t && t.holds && !t.plot && (t instanceof Bag || t instanceof Container) && (!t.isOpen || t.isOpen(c.S)))[0];
      return b ? 'into ' + b.the : '';
    }
    // "pocket the kettle", "put the biscuits in your pocket": only what fits
    pocket(c, th, o) {
      const S = c.S, at = S.items[o.id];
      if (th.plot) return false;
      if (!th.pocket) {
        c.say(cap(th.the) + ' won’t go in a pocket' + (at === c.me ? '; ' + (th.many ? 'they stay' : 'it stays') + ' in your ' + (th.bulky ? 'arms' : 'hand') + '.' : '. You could carry ' + th.it + ' in your ' + (th.bulky ? 'arms' : 'hands') + '.'));
        c.ctx.ok = false; return true;
      }
      if (at === c.me) { c.say(cap(th.the) + ' ' + th.is + ' in your pocket already.'); return true; }
      return null;                                   // not yet yours: taken as usual, into a pocket
    }
    // A room's floorplan, for keepers-plan.js to draw: each thing seen there, whether it stands
    // against a wall or on the floor or is small enough to lie about, its footprint in centimeters
    // and a shape to draw. ids: the things lying there (or on something there); feats: the room's
    // fixtures. The walls, floor, air and far views are the room itself, and are not drawn.
    plan(S, rid, ids, feats, o) {
      const place = this.place(rid), st = this.story, out = [], seen = {};
      const WALLY = /\b(wall|walls|pinned|nailed|nail|hung|hangs|hanging|frame|framed|shelf|shelves|hook|hooks|peg|pegs|mantel|mantelpiece|beam|noticeboard|notice board|chart|map|calendar|rack|cupboard|dresser|sink|stove|range|fireplace|hearth|grate|radiator|window|curtain|curtains|bookcase|bookshelf|pigeonholes|board|poster|mirror|clock|barometer|switchboard|panel|gauge|gauges)\b/;
      const shapeOf = (th, name) => {
        if (th instanceof Bed || /\b(bed|bunk|cot|hammock|berth)\b/.test(name)) return 'bed';
        if (th instanceof Seat || /\b(chair|stool|seat|bench|settle|armchair|sofa|couch|pew)\b/.test(name)) return 'seat';
        if (th instanceof Fire || /\b(stove|range|fire|fireplace|hearth|grate|brazier)\b/.test(name)) return 'fire';
        if (/\b(stair|stairs|staircase|ladder|steps|stairway)\b/.test(name)) return 'stair';
        if (th instanceof Window || /\bwindows?\b/.test(name)) return 'window';
        if (th instanceof Door || /\b(door|doors|gate|hatch)\b/.test(name)) return 'door';
        if (th instanceof Light) return 'light';
        if (th instanceof Plant || th instanceof Creature || /\b(barrel|churn|tub|bucket|basket|urn|jar|pot|drum|well|tree|bush)\b/.test(name)) return 'round';
        if (th instanceof Table || /\b(table|desk|counter|bench|workbench|altar)\b/.test(name)) return 'table';
        return 'box';
      };
      ids.concat(feats).forEach((id) => {
        if (seen[id] || /^w__/.test(id)) return; seen[id] = 1;
        const th = this.thing(id), e = st.items[id] || st.features[id] || {};
        if (th && (th instanceof Part || th instanceof View || th instanceof Substance)) return;
        const name = String((th && th.name) || e.name || id).toLowerCase();
        const words = name + ' ' + String(e.nouns || (th && th.o.also) || '').toLowerCase();
        const at = S.items[id], on = typeof at === 'string' && at.indexOf('in:') === 0 ? at.slice(3) : null;
        const size = th && th.size ? th.size.slice(0, 3) : null;
        const portable = !!(th ? th.portable && !th.plot && th.o.take !== false : st.items[id]);
        const shape = shapeOf(th, name);
        let k;
        if (on) k = 'small';
        // a clock or a notice fixed to the wall is on the wall, however small
        else if (!portable && (shape === 'window' || (WALLY.test(words) && shape === 'box'))) k = 'wall';
        else if (((portable && (!size || Math.max(size[0], size[1]) < 60)) || (size && Math.max(size[0], size[1]) < 35 && shape === 'box')) && !(/^(seat|bed|table)$/.test(shape) && size && Math.max(size[0], size[1]) >= 30)) k = 'small';
        else if (shape === 'window' || shape === 'door' || th instanceof Picture || th instanceof Mirror || th instanceof Cabinet || (!portable && WALLY.test(words) && shape !== 'table' && shape !== 'seat' && shape !== 'bed') || shape === 'fire') k = 'wall';
        else k = 'floor';
        // the tower behind the kitchen, the engine at the platform: not in the room
        if (k === 'floor' && size && (Math.max(size[0], size[1]) > 900 || (!(place && place.open) && size[2] > 400))) return;
        out.push({ id: id, name: (th && th.name) || e.name || id, k: k, shape: shape, size: size || (k === 'small' ? [15, 15, 10] : [80, 60, 80]), on: on, lit: th instanceof Light ? th.lit(S) : null,
          take: portable, person: !!(th && th instanceof Creature) });
      });
      // Where a small thing is that lies in no box: by what the words say of it ("a toast rack on the
      // end of the counter"), or of what it is on ("the desk … with a green lamp"). One moved (dropped,
      // put down) is wherever it was left: about the floor.
      const big = out.filter((t) => t.k !== 'small' && t.shape !== 'window' && t.shape !== 'door');
      // what it goes by: its name and other names, and the last word of each ("stand" too, for the umbrella stand)
      const nounsOf = (t) => {
        const th = this.thing(t.id), e = st.items[t.id] || st.features[t.id] || {}, out2 = [];
        [String(t.name)].concat(String(e.nouns || (th && th.o.also) || '').split(',')).forEach((p) => {
          const w = words(p); if (!w.length) return;
          [w.join(' '), w[w.length - 1]].forEach((x) => { if (x.length > 2 && !SMALL[x] && out2.indexOf(x) < 0) out2.push(x); });
        });
        return out2;
      };
      const descOf = (id) => { const th = this.thing(id), e = st.items[id] || st.features[id] || {}, d = (th && th.o.desc) || e.desc; return typeof d === 'string' ? d.toLowerCase() : ''; };
      const PREP = /\b(on|upon|in|inside|under|beneath|beside|by|against|near|behind|at|over|across|atop)\b/;
      big.forEach((b) => { b.nouns = nounsOf(b); });
      const rd = st.rooms[rid] && st.rooms[rid].desc, roomDesc = typeof rd === 'string' ? rd.toLowerCase().replace(/’/g, "'") : '';
      out.forEach((t) => {
        if (t.k !== 'small' || t.on || (S.w.moved && S.w.moved[t.id])) return;
        const d = descOf(t.id);
        let best = null;
        big.forEach((b) => b.nouns.forEach((n) => {
          const re = new RegExp(PREP.source + '[^.;:!?]{0,32}?\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'), m = d && re.exec(d);
          if (m && (!best || m.index < best.at)) best = { id: b.id, at: m.index, how: m[1] };
        }));
        if (!best) {
          const nm = String(t.name).toLowerCase();
          big.forEach((b) => { if (!best && nm.length > 3 && descOf(b.id).indexOf(nm) >= 0) best = { id: b.id, how: 'on' }; });
        }
        // the room's own words: "a long counter with a brass bell on it", "the lamp on the desk"
        if (!best && roomDesc) {
          const mine = nounsOf(t).filter((n) => n.length > 3), esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          big.forEach((b) => b.nouns.forEach((n) => mine.forEach((m) => {
            if (best || m === n) return;
            const a = new RegExp('\\b' + esc(n) + '\\b[^.;:!?]{0,40}?\\bwith\\b[^.;:!?,]{0,24}?\\b' + esc(m) + '\\b').exec(roomDesc);
            const z = new RegExp('\\b' + esc(m) + '\\b[^.;:!?]{0,20}?' + PREP.source + '[^.;:!?]{0,20}?\\b' + esc(n) + '\\b').exec(roomDesc);
            if (a) best = { id: b.id, how: 'on' }; else if (z) best = { id: b.id, how: z[1] };
          })));
        }
        if (best) { t.near = best.id; t.how = /^(in|inside)$/.test(best.how) ? 'in' : /^(under|beneath)$/.test(best.how) ? 'under' : /^(beside|by|near|against|behind|at)$/.test(best.how) ? 'by' : 'on'; }
      });
      big.forEach((b) => { delete b.nouns; });
      return Object.assign({ room: rid, open: !!(place && place.open), things: out }, o || {});
    }
    kit(S, pl) {
      const have = {}, out = [];
      this.carried(S, pl).forEach((id) => { const t = this.thing(id); if (t) t.gives.forEach((g) => { if (!have[g]) have[g] = t; }); });
      const ever = (S.w.kit && S.w.kit[pl]) || {};
      Object.keys(USES).forEach((g) => { if (have[g] || ever[g]) out.push({ cap: g, use: USES[g], item: have[g] ? have[g].id : null, name: have[g] ? have[g].name : ever[g], have: !!have[g] }); });
      return out;
    }

    // --- the moment something is done
    moment(ctx) {
      const W = this, S = ctx.S, me = ctx.me, ev = ctx.ev || {};
      const raw = String(ev.text || '').toLowerCase().replace(/[’]/g, "'").trim();
      const c = {
        ctx: ctx, W: W, S: S, st: ctx.story, me: me, them: ctx.them, P: S.p[me], ev: ev, raw: raw,
        say: (t) => W.out(ctx, t, false), tell: (t) => W.out(ctx, t, true), see: (t) => ctx.see(t), sys: (t) => ctx.sys(t), cond: (x) => ctx.cond(x),
        carried: () => W.carried(S, me),
        show: (keys) => { c.pics = (c.pics || []).concat(keys); },
        // the sound of it (tools/keepers-sfx: flip, bite, sip, match …), to you and anyone in the room
        sound: (n) => { if (n && ctx.sound) ctx.sound(n); },
        // something that does it (toolFor, below)
        tool: (g) => W.toolFor(S, me, g)
      };
      return c;
    }
    // something that does `g` for pl: carried first, else to hand where they are (scales on the
    // counter weigh as well as scales in the bag). What works only in the hand stays so: an
    // umbrella keeps the rain off, and a lens, a compass, a thermometer or a watch colors every
    // look, only when carried.
    toolFor(S, pl, g) {
      const ids = this.carried(S, pl), room = IN_HAND[g] ? [] : Object.keys(S.items).filter((id) => ids.indexOf(id) < 0 && this.reach(S, pl, id) === 'room');
      const all = ids.concat(room);
      for (let i = 0; i < all.length; i++) { const t = this.thing(all[i]); if (t && t.gives.indexOf(g) >= 0) return t; }
      return null;
    }
    // `t` shown; `told`: it is someone's answer to you, read aloud (their words in their voice, what
    // they do by the narrator); a change of opinion after it is shown on its own, and not read
    out(ctx, t, told) {
      if (!t) return;
      const parts = String(t).split(TAIL), main = parts[0].replace(/\s+$/, '');
      if (main) (told && ctx.scene ? ctx.scene : ctx.plain)(main);
      parts.slice(1).forEach((x) => { if (x.trim()) ctx.plain(x.trim()); });
    }
    // what in this room is short of just that
    lacking(c, th) {
      const st = this.story, here = 'room:' + c.P.room;
      this._short = this._short || Object.keys(this._things).map((id) => this._things[id]).filter((x) => x.o.fits);
      return this._short.filter((x) => x.lacks === th.id && !x.whole(c.S) && (st.items[x.id] ? c.S.items[x.id] === here : st.features[x.id] && arr(st.features[x.id].room).indexOf(c.P.room) >= 0))[0] || null;
    }
    mark(c, th) { const S = c.S; if (!th || th.plot) return; S.w.cur[c.me] = S.w.cur[c.me] || {}; if (!S.w.cur[c.me][th.id]) { S.w.cur[c.me][th.id] = 1; S.w.curN[c.me] = (S.w.curN[c.me] || 0) + 1; } }
    init(S) {
      S.w = { open: {}, worn: {}, lit: {}, moved: {}, stolen: {}, att: {}, attK: {}, attN: {}, deed: {}, owed: {}, left: {}, cur: { A: {}, B: {} }, curN: { A: 0, B: 0 }, eggs: { A: {}, B: {} }, kit: { A: {}, B: {} }, rev: {} };
      (S.lanes || []).slice(2).forEach((pl) => { S.w.cur[pl] = {}; S.w.curN[pl] = 0; S.w.eggs[pl] = {}; S.w.kit[pl] = {}; });
    }

    // --- what the engine asks
    // a closer look (the desc of everything the world made)
    examine(ctx, id) {
      const c = this.moment(ctx), th = this.thing(id), v = c.ev.v;
      const t = (v === 'read' && th.do(c, 'read')) || (v === 'search' && th.do(c, 'search')) || th.do(c, 'examine');
      this.pics(ctx, c);
      if (v === 'examine') this.look(ctx, c, th, t); else c.say(t);
      ctx.pic = null;
      this.mark(c, th);
    }
    // the picture of the moment, for the next thing said to whoever did it (the engine puts it on
    // that line): the keys it could be, without the story's name, best first
    pics(ctx, c) { ctx.pic = c.pics && c.pics.length ? Array.from(new Set(c.pics)).slice(0, 24) : null; }
    // How a thing looks just now, for its picture: its states, best first; and a thing taken from
    // where it lived (off its hook, out of its stand) stands free.
    looks(S, id) {
      const th = this.thing(id); if (!th) return [];
      const out = th.looks(S);
      if (!th.plot && th.portable && S.w.moved[id]) out.push('free', 'upright');
      return out;
    }
    // a story's own thing with nothing to say for itself
    plainLook(ctx, o) { const th = this.thing(o.id); if (!th) return false; const c = this.moment(ctx); this.look(ctx, c, th, [th.plain()].concat(th.notes(c)).join(' '), th.plain()); return true; }
    // A closer look, read aloud like any other: the thing as it always is (the same words every
    // time, so they can be recorded), then each note on how it is just now, read on its own.
    look(ctx, c, th, t, d) {
      if (!t) return;
      t = String(t);
      if (!ctx.exam || t.indexOf(TAIL) >= 0) { c.say(t); return; }
      d = d == null ? th.describe(c) : d;
      const notes = th.notes(c).filter(Boolean), cut = [];
      let parts = null;
      if (d && t === [d].concat(notes).join(' ')) parts = [d].concat(notes);
      else if (d && t.indexOf(d) === 0 && t.length > d.length && /\s/.test(t.charAt(d.length))) parts = [d, t.slice(d.length).trim()];
      if (parts && !/\n@/.test(t)) { let n = 0; parts.forEach((x, i) => { n += (i ? 1 : 0) + x.length; cut.push(n); }); }
      ctx.exam(t, cut.length > 1 ? cut : null);
    }

    // before the engine's own handling: things only the world knows how to do. true = done.
    pre(ctx, ev, o, o2) {
      const v = ev.v, c = this.moment(ctx), S = c.S;
      if (!ctx.disTicked) { ctx.disTicked = true; this.tickDistraction(c, v); }
      if (v === 'distract' || v === 'askfor' || v === 'whose' || v === 'trade') { this.dealings(c, ev, o, o2); return true; }
      if (o && o.t === 'word') { this.word(c, v, o.id); return true; }
      if (v === 'egg') { this.egg(c, ev.x); return true; }
      if (v === 'weather') { c.say(this.weatherText(c, true)); return true; }
      if (v === 'time') { c.say(this.timeText(c, null)); return true; }
      if (v === 'score') { c.say(this.scoreText(c)); return true; }
      if (v === 'find') { c.say(this.find(c, ev.x)); return true; }
      if (v === 'go' && o && (o.t === 'item' || o.t === 'feat') && this.thing(o.id) && !this.thing(o.id).plot) {
        const g = this.thing(o.id);
        c.say(g instanceof View && !g.o.near ? cap(g.the) + ' ' + g.is + ' a good way off. *Look* lists the ways you can go from here.' : 'You step over to ' + g.the + '. Here ' + g.they + ' ' + g.is + '; *look* lists the ways on.');
        c.ctx.ok = false; return true;
      }
      if (v === 'inventory') { c.say(this.inventoryText(c)); return true; }
      if (v === 'hands') { c.say(this.handsText(c)); return true; }
      const th = o && (o.t === 'item' || o.t === 'feat') ? this.thing(o.id) : null;
      const th2 = o2 && (o2.t === 'item' || o2.t === 'feat') ? this.thing(o2.id) : null;
      if (!th) return false;
      const at = o.t === 'item' ? S.items[o.id] : null;
      // something a person is holding
      if (at && String(at).indexOf('npc:') === 0 && (v === 'take' || v === 'ask' || v === 'remove')) { c.tell(this.person(at.slice(4)).askFor(c, th)); return true; }
      // into a pocket, said so: only what fits ("pocket the kettle", "put the biscuits in your pocket")
      const POCKET = /^pocket\b|\b(?:in|into)\s+(?:my\s+|your\s+|a\s+|the\s+|one\s+of\s+my\s+)?(?:coat\s+)?pockets?\s*$/i;
      if ((v === 'take' || v === 'put') && o.t === 'item' && POCKET.test(String(ev.text || ''))) {
        const r = this.pocket(c, th, o);
        if (r) return true;
        if (r === null) { ev.v = 'take'; delete ev.o2; return this.pre(ctx, { type: ev.type, v: 'take', text: 'take', o: ev.o }, o, null); }
      }
      if (v === 'take' && o.t === 'item' && at !== c.me) {
        const no = this.canTake(c, th);
        if (no) { c.say(no); ctx.ok = false; return true; }
        // with people about: whoever has a stake in it may see it go
        const seen = this.watch(c, th);
        if (seen) { c.tell(seen); ctx.ok = false; return true; }
        return false;                                   // the engine takes it; took() follows
      }
      if (v === 'take' && o.t === 'feat' && th && !th.plot) { c.say(th.fixedWhy(c)); this.mark(c, th); ctx.ok = false; return true; }
      if (v === 'drop' && o.t === 'item' && at === c.me && !th.plot) { th.set(S, 'worn', null); return false; }
      if (v === 'remove' && !th.state(S, 'worn') && o.t === 'item' && at !== c.me) { ev.v = 'take'; return this.pre(ctx, ev, o, o2); }
      if ((v === 'put' || v === 'drop' || v === 'empty' || v === 'hide') && th2 && o.t === 'item') {
        if (at !== c.me) { c.say('You would need to be holding ' + th.the + '.'); ctx.ok = false; return true; }
        const fits = th2.fit(c, th);
        if (fits != null) { c.say(fits); this.mark(c, th2); return true; }
        if (th2.room && th2.holds) {
          const no = th2.room(c, th);
          if (no) { c.say(no); ctx.ok = false; return true; }
          S.items[o.id] = 'in:' + o2.id; th.set(S, 'worn', null);
          c.say('You put ' + th.the + ' in ' + th2.the + '.'); c.see('{me} puts ' + th.the + ' in ' + th2.the + '.'); this.mark(c, th2);
          return true;
        }
        if (!th2.plot && !th.plot) { S.items[o.id] = 'room:' + c.P.room; S.w.moved[o.id] = 1; this.leave(S, o.id, c.me, th2.id); c.say('You set ' + th.the + ' down by ' + th2.the + '.'); c.see('{me} sets down ' + th.the + '.'); return true; }
        return false;
      }
      return false;
    }
    canTake(c, th) {
      const S = c.S;
      if (!th.portable && !th.plot) return th.fixedWhy(c);
      if (th.plot) return null;
      // (whether anybody minds is watch()'s business, once it is plain you could carry it)
      const L = this.load(S, c.me);
      if (th.kg > 25) return cap(th.the) + ' ' + th.is + ' far too heavy to carry off.';
      if (L.kg + th.kg > L.max) return 'You could not carry ' + th.the + ' as well: you are loaded down as it is. Put something down, or find a bag to take the weight.';
      if (th.pocket) return L.liters + th.liters > L.maxL ? 'Your pockets are full. Put something down, or find a bag.' : null;
      const inHand = () => listText(L.held.map((id) => this.thing(id).the));
      const bag = this.bagHint(c);
      if (th.bulky && L.maxHands < 2) return cap(th.the) + ' would take both arms, and you only have the use of one hand.';
      if (th.bulky && L.hands) return cap(th.the) + ' would take both arms, and you are holding ' + inHand() + '. Put ' + (L.held.length > 1 ? 'them' : 'it') + ' down first' + (bag ? ', or ' + bag : '') + '.';
      if (L.maxHands === 1 && L.hands) return 'You only have the use of one hand, and it is holding ' + inHand() + '. Small things go in your pockets, but ' + th.the + ' ' + (th.many ? 'need' : 'needs') + ' a hand. Put something down first' + (bag ? ', or ' + bag : '') + '.';
      if (L.hands + 1 > L.maxHands) return 'Your hands are full: you are holding ' + inHand() + '. Small things go in your pockets, but ' + th.the + ' ' + (th.many ? 'need' : 'needs') + ' a hand. Put something down first' + (bag ? ', or ' + bag : '') + '.';
      return null;
    }
    // after the engine has put a world thing in the player's hands
    // what is left where a thing was (`pics: { take: 'removed' }`: a stripped bed)
    takenPic(id) { const th = this.thing(id), p = th && !th.plot && th.o.pics && th.o.pics.take; return p ? th.picKeys(p) : null; }
    took(ctx, id) {
      const c = this.moment(ctx), S = c.S, th = this.thing(id); if (!th) return;
      if (S.w.left) delete S.w.left[id];
      th.gives.forEach((g) => { S.w.kit[c.me][g] = S.w.kit[c.me][g] || th.name; });
      if (th.plot) return;
      if (!S.w.moved[id]) this.afterTake(c, th);
      S.w.moved[id] = 1; this.mark(c, th);
      if (th.bulky) c.say('It is an armful. You will not manage another like it.');
    }
    // --- people and things changing hands
    // whose a thing is, once you have been told (or caught with it)
    ownerTold(c, th) { if (th.owner) { const k = c.me + ':' + th.id; c.S.w.ownK = c.S.w.ownK || {}; c.S.w.ownK[k] = 1; } }
    // what the page may say of whose a thing is: plain in its owner's own room, or in what it looks
    // like (the kettle that is Gus's own), or once somebody has said
    ownerKnown(S, pl, id) {
      const th = this.thing(id); if (!th || !th.owner) return false;
      const o = this.story.npcs[th.owner], pl0 = th.home && this.place(th.home);
      if (S.w.ownK && S.w.ownK[pl + ':' + id]) return true;
      if (pl0 && pl0.owner === th.owner) return true;
      const first = o ? String(o.name || '').replace(/^(?:the|sir|lady|mr|mrs|miss|dr|captain|father|mother)\s+/i, '').split(/\s+/)[0] : '';
      return !!(first && first.length > 2 && typeof th.o.desc === 'string' && th.o.desc.indexOf(first) >= 0);
    }
    // the people in the room with you
    here(c) { return Object.keys(c.st.npcs).filter((n) => this.present(c, n)).map((n) => this.person(n)).filter(Boolean); }
    // a chance, the same each time this moment is played back: 0 (always) to 1 (never)
    roll(c, salt) { const e = c.ev || {}; return (hash(salt + ':' + c.me + ':' + (e.n || 0) + ':' + (e.t || 0) + ':' + (e.w || 0)) % 1000) / 1000; }
    // how far p's attention is drawn off just now (DISTRACT): their eyes count for this much; null if not at all
    distraction(c, nid) {
      const d = c.ctx.disNow || (c.S.w.dis && c.S.w.dis[c.me]);
      return d && d.room === c.P.room && d.f && d.f[nid] != null ? d.f[nid] : null;
    }
    // the chance p sees what you do with your hands just now: how observant they are, how closely they
    // have watched you since they caught you at it, and how well they are distracted
    eyes(c, p) {
      const S = c.S, n = (S.w.watch && S.w.watch[p.id + ':' + c.me]) || 0, f = this.distraction(c, p.id);
      if (f == null && p.notice >= 1) return 1;
      return Math.min(0.97, p.notice + n * 0.15 + (p.theft === 'fierce' ? 0.1 : 0)) * (f == null ? 1 : f);
    }
    // Taking something with people about. Whoever has a stake in it (its owner, the owner's kin, the
    // room's keeper for anything valuable, the strict for anything of anybody's) may see it go, and a
    // distraction makes that less likely. Seen, and not on the terms for it: they stop you, and think
    // less of you (→ what is said). Else it goes, and took() has the rest; ordinary things draw nothing.
    watch(c, th) {
      const S = c.S, ctx = c.ctx;
      ctx.tookWatch = null;
      if (th.plot || S.w.moved[th.id]) return null;
      const host = this.host(th), RANK = { own: 0, kin: 1, host: 2, eye: 3 };
      const stakes = this.here(c).map((p) => {
        const lvl = p.level(S, c.me);
        const why = th.owner === p.id ? 'own' : th.owner && p.kin[th.owner] ? 'kin'
          : !th.owner && host === p && (th.worth >= 4 || lvl < 0 || p.theft === 'fierce') ? 'host'
          : th.owner && p.theft === 'fierce' && !p.beast ? 'eye' : null;
        if (!why) return null;
        // on good enough terms it is no matter: a loan
        const ok = why === 'own' ? lvl >= 2 || (lvl >= 1 && !th.dear) : why === 'kin' ? lvl >= 1 && !th.dear : lvl >= 1;
        return { p: p, why: why, ok: ok };
      }).filter(Boolean).sort((a, b) => RANK[a.why] - RANK[b.why]);
      const w = ctx.tookWatch = { lend: null, unseen: [], laugh: null, beast: null, any: stakes.length > 0 };
      for (let i = 0; i < stakes.length; i++) {
        const s = stakes[i], p = s.p;
        if (s.ok) { if ((s.why === 'own' || s.why === 'kin') && !w.lend) w.lend = p; continue; }
        if (this.roll(c, 'eye:' + p.id + ':' + th.id) >= this.eyes(c, p)) { w.unseen.push(p); continue; }
        // seen. A creature cannot stop you; some people only laugh
        if (p.beast) { w.beast = w.beast || { p: p, why: s.why }; continue; }
        if (p.theft === 'laughs' && !(s.why === 'own' && th.dear)) { w.laugh = w.laugh || p; continue; }
        const k = p.id + ':' + c.me; S.w.watch = S.w.watch || {}; S.w.watch[k] = (S.w.watch[k] || 0) + 1;
        const late = this.distraction(c, p.id) != null ? p.name + ' looks back at just the wrong moment.' : '';
        if (s.why === 'own' || s.why === 'kin') this.ownerTold(c, th);
        const d = (s.why === 'own' ? -6 : s.why === 'host' ? -3 : -4) * (p.theft === 'fierce' ? 2 : 1);
        ctx.tookWatch = null;
        return [late, p.line(c, s.why === 'own' ? 'mine' : s.why === 'host' ? 'host' : 'kin', th), 'You leave ' + th.the + ' where ' + th.they + ' ' + th.is + '.'].filter(Boolean).join('\n') + p.shift(c, d);
      }
      return null;
    }
    // After a thing is taken with people about: who let it go (a loan), who never saw (it is stolen),
    // who laughed; and, now and then, a word about the thing itself from somebody kind.
    afterTake(c, th) {
      const S = c.S, w = c.ctx.tookWatch || { unseen: [] }, host = this.host(th), out = [];
      c.ctx.tookWatch = null;
      const whose = th.owner && this.person(th.owner) ? th.owner : null;
      if (w.lend) {
        S.w.lent = S.w.lent || {}; S.w.lent[th.id] = w.lend.id;
        if (w.lend.first(c, 'lend:' + th.id)) out.push(w.lend.line(c, 'lend', th));
      } else if (whose && (!this.present(c, whose) || w.unseen.some((p) => p.id === whose))) S.w.stolen[th.id] = whose;
      else if (!whose && host && w.unseen.some((p) => p === host)) S.w.stolen[th.id] = host.id;
      if (w.beast) out.push(w.beast.p.line(c, w.beast.why === 'own' ? 'mine' : 'kin', th));
      if (w.laugh) out.push(w.laugh.line(c, 'laugh', th));
      // italics no one says aloud: it went unseen under somebody's nose
      const sub = w.unseen.filter((p) => !p.beast).map((p) => p.name);
      if (!w.lend && !w.laugh && sub.length) c.ctx.msg(c.me, 'sub', listText(sub) + (sub.length > 1 ? ' did not notice.' : ' did not notice.'));
      // nobody minded: somebody kind may still have a word for it, now and then
      if (!out.length && !w.any) {
        const ppl = this.here(c).filter((p) => p.id !== th.owner);
        const kind = ppl.filter((p) => !p.beast && p.level(S, c.me) >= 0 && p.base >= 0);
        let said = null;
        if (th.kg >= 8 || th.bulky) { const p = kind.find((q) => this.roll(c, 'heavy:' + q.id + ':' + th.id) < 0.65); if (p && p.first(c, 'heavy:' + th.id)) said = ['heavy', p]; }
        if (!said && th.worth >= 4) { const p = ppl.find((q) => !q.beast && q.level(S, c.me) <= 0 && this.roll(c, 'careful:' + q.id + ':' + th.id) < 0.5); if (p && p.first(c, 'careful:' + th.id)) said = ['careful', p]; }
        if (!said) { const p = ppl.find((q) => q.fav(th) && this.roll(c, 'fav:' + q.id + ':' + th.id) < 0.5); if (p && p.first(c, 'fav:' + th.id)) said = ['fav', p]; }
        if (said && said[1]) out.push(said[1].line(c, said[0], th));
      }
      const t = out.filter(Boolean).join('\n');
      if (t) c.tell(t);
    }

    // DISTRACT someone (or everyone here) with a thing, a topic or a word. While their eyes are off you
    // a taking is less likely to be seen (eyes()): for a little while, and a move or two, in this room.
    distract(c, who, th, x) {
      const S = c.S, ev = c.ev || {}, sel = who ? [who] : this.here(c);
      if (who && !this.present(c, who.id)) return who.name + ' isn’t here.';
      if (!sel.length) return 'There is nobody here to distract.';
      x = String(x || '').trim();
      const talkOf = /^(?:talk(?:ing)?\s+(?:of|about)|a\s+chat\s+about|chat\s+about|a\s+word\s+about|a\s+question\s+about|questions\s+about|news\s+of|a\s+story\s+about|stories\s+about|gossip\s+about|the\s+subject\s+of)\s+/.test(x);
      const said0 = x.replace(/^(?:talk(?:ing)?\s+(?:of|about)|a\s+chat\s+about|chat\s+about|a\s+word\s+about|a\s+question\s+about|questions\s+about|news\s+of|a\s+story\s+about|stories\s+about|gossip\s+about|the\s+subject\s+of)\s+/, '').trim();
      x = x.replace(/^(?:talk(?:ing)?\s+(?:of|about)|a\s+chat\s+about|chat\s+about|a\s+word\s+about|a\s+question\s+about|questions\s+about|news\s+of|a\s+story\s+about|stories\s+about|gossip\s+about|the\s+subject\s+of)\s+/, '').replace(/^(?:the|some|my|your|his|her|a|an)\s+/, '').trim();
      const CHAT = /^(joke|jokes|story|stories|tale|chat|chatter|small talk|gossip|news|question|questions|compliment|compliments|flattery|song|a song|tune|trick|noise|cough|sneeze|shout|the weather|weather|window|the window|something|anything|a look|look|point|pointing|wave|waving|noise)$/;
      // a word for a thing that is not here, and nothing any of them would talk about: no distraction
      if (x && !th && !talkOf && !CHAT.test(x) && !sel.some((p) => this.topicFor(c, p, x))) return { no: 'You don’t see any ' + x + ' here to distract anyone with.' };
      const res = sel.map((p) => {
        const lvl = p.level(S, c.me), k = p.id + ':' + c.me;
        // the same trick wears thin, though not for ever: two minutes on, it works again a little
        S.w.disN = S.w.disN || {};
        const w0 = +ev.w || 0, was = S.w.disN[k], n = !was ? 0 : typeof was === 'number' ? was : Math.max(0, was[0] - (w0 && was[1] ? Math.floor((w0 - was[1]) / 120000) : 0));
        let s, how;
        if (th) { const t = p.taste(th); s = p.fav(th) || t > 0 ? 2 : t < 0 ? 0 : 1; how = 'look'; }
        else if (x && this.topicFor(c, p, x)) { s = 2; how = 'talk'; }
        else { s = 1; how = !x ? 'look' : !CHAT.test(x) || /^(stor(y|ies)|tale|chat|chatter|small talk|gossip|news|questions?|the weather|weather)$/.test(x) ? 'talk' : /^(jokes?|trick)$/.test(x) ? 'joke' : /^(compliments?|flattery)$/.test(x) ? 'flatter' : 'look'; }
        if (lvl <= -2) s = 0; else if (lvl < 0) s -= 1;
        if (n >= 4) s = 0; else if (n >= 2) s -= 1;
        s = Math.max(0, s);
        if (s > 0) S.w.disN[k] = [n + 1, w0];
        return { p: p, s: s, how: how, liked: !!th && (p.fav(th) || p.taste(th) > 0) };
      });
      const names = listText(sel.map((p) => p.name));
      const LEAD = {
        joke: 'You try a joke on {n}.', jokes: 'You try a joke or two on {n}.', trick: 'You try a little trick on {n}.',
        compliment: 'You pay {n} a compliment.', compliments: 'You pay {n} a compliment or two.', flattery: 'You lay on the flattery for {n}.',
        story: 'You start on a story for {n}.', stories: 'You start on a story for {n}.', tale: 'You start on a tale for {n}.',
        gossip: 'You lean in with a bit of gossip for {n}.', news: 'You tell {n} the news.', chat: 'You make small talk with {n}.', chatter: 'You make small talk with {n}.', 'small talk': 'You make small talk with {n}.',
        weather: 'You remark on the weather to {n}.', 'the weather': 'You remark on the weather to {n}.', question: 'You ask {n} a question.', questions: 'You ask {n} a string of questions.',
        song: 'You hum a tune at {n}.', 'a song': 'You hum a tune at {n}.', tune: 'You hum a tune at {n}.',
        noise: 'You make a noise.', cough: 'You cough.', sneeze: 'You sneeze, loudly.', shout: 'You let out a shout.',
        window: 'You nod at the window.', 'the window': 'You nod at the window.', wave: 'You wave at {n}.', waving: 'You wave at {n}.'
      };
      const lead = th ? (this.carried(S, c.me).indexOf(th.id) >= 0 ? 'You hold up ' + th.the + ' where ' + names + ' can see ' + th.it + '.' : 'You make a point of showing ' + names + ' ' + th.the + '.')
        : x && !CHAT.test(x) ? 'You bring up ' + said0.replace(/^(?:my|your)\s+/, 'the ') + '.'
        : x && LEAD[x] ? LEAD[x].replace('{n}', names)
        : 'You point at something past ' + names + '’s shoulder.';
      const out = [lead];
      let any = false, dur = 0, moves = 0;
      const f = {};
      res.forEach((r) => {
        if (!r.s) { out.push(r.p.line(c, 'wise', th) || r.p.name + ' is not taking ' + (r.p.beast ? 'his' : 'their') + ' eyes off you.'); return; }
        any = true;
        f[r.p.id] = r.s >= 2 ? (r.p.beast ? 0.1 : 0.2) : 0.5;
        dur = Math.max(dur, r.s >= 2 ? 25000 : 14000); moves = Math.max(moves, r.s >= 2 ? 3 : 2);
        out.push(r.p.line(c, r.how, th));
      });
      if (!any) { if (S.w.dis) delete S.w.dis[c.me]; return out.filter(Boolean).join('\n'); }
      const w = +ev.w || 0;
      S.w.dis = S.w.dis || {};
      S.w.dis[c.me] = { f: f, until: w ? w + dur : 0, left: moves, room: c.P.room, ms: dur };
      c.see('{me} draws ' + names + '’s attention away.');
      let tail = '';
      res.forEach((r) => { if (r.s >= 2 && r.liked) { const d = r.p.once(c, 'distracted', 2); if (d) tail += r.p.shift(c, d, true); } });
      return out.filter(Boolean).join('\n') + tail;
    }
    // one of p's topics (the story's or the world's) that a phrase is about
    topicFor(c, p, x) { return this.hasTopic(p.id, x); }
    // one of a person's topics (the story's or the world's) a phrase is about, if any
    hasTopic(nid, x) {
      const p = this.person(nid); if (!p) return null;
      const ws = words(x).filter((w) => w.length > 2 && !SMALL[w]); if (!ws.length) return null;
      const all = Object.assign({}, (this.story.npcs[nid] && this.story.npcs[nid].topics) || {}, p.d.topics || {});
      return Object.keys(all).find((k) => { const t = all[k] || {}, nn = words(k + ' ' + (t.label || '') + ' ' + (t.nouns || '')); return ws.some((w) => nn.indexOf(w) >= 0 || nn.indexOf(singular(w)) >= 0); }) || null;
    }
    // a distraction runs out: time (the event's own clock), moves, or leaving the room. Called for
    // each act; what is left of it is kept on the context for this act.
    tickDistraction(c, v) {
      const S = c.S, d = S.w.dis && S.w.dis[c.me]; c.ctx.disNow = null;
      if (!d || v === 'distract') return;
      const w = +((c.ev || {}).w) || 0;
      if (d.room !== c.P.room || (d.until && w && w > d.until) || d.left <= 0) { delete S.w.dis[c.me]; return; }
      c.ctx.disNow = Object.assign({}, d);
      if (!LOOK_ONLY[v]) { d.left -= 1; if (d.left <= 0) delete S.w.dis[c.me]; }
    }
    // what the page shows of it
    disView(S, pl) {
      const d = S.w.dis && S.w.dis[pl];
      if (!d || d.room !== S.p[pl].room || d.left <= 0) return null;
      const who = Object.keys(d.f || {}).filter((n) => this.story.npcs[n]);
      return who.length ? { who: who, names: who.map((n) => this.story.npcs[n].name), until: d.until || 0, ms: d.ms || 0, left: d.left, deep: who.every((n) => d.f[n] <= 0.2) } : null;
    }

    // DISTRACT, ASK … FOR, WHO OWNS, TRADE (keepers-engine.js: dealText): whom it is put to, if
    // the command did not say: whoever you are talking to, else whoever holds, owns or keeps the
    // thing, else the one person here
    dealings(c, ev, o, o2) {
      const v = ev.v, S = c.S, ctx = c.ctx;
      const thingOf = (x) => (x && (x.t === 'item' || x.t === 'feat') ? this.thing(x.id) : null);
      const th = thingOf(o2), mine = thingOf(ev.o3), no = (t) => { c.sys(t); ctx.ok = false; };
      let p = o && o.t === 'npc' ? this.person(o.id) : null;
      if (o && o.t === 'npc' && !this.present(c, o.id)) return no(c.st.npcs[o.id].name + ' isn’t here.');
      if (v === 'distract') { const r = this.distract(c, p, th, ev.x); if (r && r.no) return no(r.no); c.tell(r); return; }
      if (!th) return no('What do you mean?');
      const here = this.here(c);
      if (!p) {
        const at = String(S.items[th.id] || ''), talk = c.P.talking && this.present(c, c.P.talking) ? this.person(c.P.talking) : null;
        const host = this.host(th), speak = here.filter((q) => !q.beast), can = (q) => (q && this.present(c, q.id) && (!q.beast || !speak.length) ? q : null);
        p = talk || can(at.indexOf('npc:') === 0 ? this.person(at.slice(4)) : null) || can(th.owner ? this.person(th.owner) : null) || can(host) ||
          (speak.length === 1 ? speak[0] : here.length === 1 ? here[0] : null);
      }
      if (!p) return no(here.length ? (v === 'whose' ? 'Ask whom? ' : 'Ask whom? ') + '(' + listText(here.map((q) => q.name)) + ')' : 'There’s no one here to ask.');
      if (v === 'whose') { c.tell(p.whose(c, th)); return; }
      if (S.items[th.id] === c.me) return no('You already have ' + th.the + '.');
      const held = String(S.items[th.id] || '').indexOf('npc:') === 0;
      // the story's own scenery (a well, a plinth) is not to be had, whoever you ask
      if (!held && o2.t === 'feat') { c.say(th.fixedWhy(c)); ctx.ok = false; return; }
      if (!held && !th.portable && !th.plot) { c.say(th.fixedWhy(c)); ctx.ok = false; return; }
      if (v === 'askfor') {
        const cant = this.canTake(c, th);
        if (cant && !th.plot) { c.say(cant); ctx.ok = false; return; }
        c.tell(p.askFor(c, th)); return;
      }
      if (v === 'trade') {
        if (!mine) return no('Trade what for ' + th.the + '?');
        if (this.reach(S, c.me, mine.id) !== 'me') return no('You aren’t carrying ' + mine.the + '.');
        if (mine === th) return no('That would be a very short trade.');
        if (mine.limb) return no('It’s attached.');
        if (th.kg > 25) { c.say(cap(th.the) + ' ' + th.is + ' far too heavy to carry off.'); ctx.ok = false; return; }
        c.tell(p.trade(c, mine, th));
      }
    }
    // has this person an answer of their own to that, on the page the world file gives them?
    answers(id, v) { const p = this.person(id); return !!(p && p.d.react && p.d.react[v]); }
    // every other verb, once the story has had its say. true = answered.
    act(ctx, ev, o, o2) {
      const v = ev.v, c = this.moment(ctx);
      if (o && o.t === 'npc') {
        const p = this.person(o.id); if (!p) return false;
        const gone = /^(thank|apologize|insult|compliment|wave|smile|nod|laugh|clap|feed|play|buy|point|call|dance|give|show)$/.test(v) ? this.outText(ctx, o.id) : null;
        if (gone) { c.tell(gone); c.ctx.ok = false; return true; }
        const t = p.react(c, v === 'hold' && /^(touch|feel|pat|stroke)/.test(c.raw) ? 'feel' : v);
        if (t == null) return false;
        c.tell(t); return true;
      }
      if (o && (o.t === 'item' || o.t === 'feat')) {
        const th = this.thing(o.id); if (!th) return false;
        // what a story's own thing does when worked is the story's to say: the world only adds the senses
        if (th.plot && !th.limb && PLOT_LEAVE[v] && !(v === 'hold' && /^(touch|feel|stroke|pat)\b/.test(c.raw))) return false;
        c.other = o2 && (o2.t === 'item' || o2.t === 'feat') ? this.thing(o2.id) : null;
        let t = c.other && (v === 'use' || v === 'apply' || v === 'put' || v === 'fix') ? c.other.fit(c, th) || th.fit(c, c.other) : null;
        if (t == null) t = th.do(c, v === 'taste' && !th['v_taste'] ? 'eat' : v);
        if (t == null && (v === 'use' || v === 'apply') && c.other) t = c.other.do(c, 'use');
        if (t == null) return false;
        this.pics(ctx, c);
        // what a part of you answers is you being looked at: read aloud, like a close look
        if (t !== true) { if (th.limb && ctx.exam) ctx.exam(t); else c.say(t); }
        ctx.pic = null;
        this.mark(c, th);
        return true;
      }
      if (!o) {
        const pl = this.place(c.P.room);
        const t = v === 'dig' ? pl.dig(c)
          : v === 'listen' || v === 'smell' ? pl.ambient(c, v)
          : v === 'sit' ? this.sitAnywhere(c)
          : v === 'sleep' ? 'Not now. There is a case to chase, and nowhere here you would trust.'
          : v === 'swim' ? (pl.terrain === 'shore' || pl.terrain === 'harbor' || pl.terrain === 'jetty' || pl.terrain === 'deck' ? 'You look at the water. The water looks back, cold and uninterested. No.' : null)
          : v === 'thank' ? 'You say thank you to nobody in particular. It never hurts.'
          : v === 'apologize' ? 'You apologize to the room in general. The room accepts.'
          : v === 'insult' ? 'You mutter something under your breath. It helps a little.'
          : v === 'compliment' ? 'You tell the room it is looking well. The room has heard that before.'
          : v === 'wear' ? 'Wear what?' : v === 'remove' ? 'Take off what?' : v === 'shake' ? 'You shake yourself like a wet dog. It helps.'
          : v === 'weigh' ? 'Weigh what?' : v === 'measure' ? 'Measure what?' : v === 'taste' ? 'Taste what?' : v === 'count' ? 'Count what?'
          : v === 'throw' ? 'Throw what?' : v === 'cut' ? 'Cut what?' : v === 'burn' ? 'Burn what? On second thoughts, don’t.' : v === 'clean' ? 'You tidy yourself up a little. It will do.'
          : v === 'hide' ? 'You stand very still. It does not make you invisible, but it is restful.'
          : v === 'point' ? 'You point at nothing in particular, with authority.' : v === 'blow' ? 'You blow out a long breath. ' + (this.weather(c.S, c.me).temp === 'freezing' ? 'It hangs in the air like a small ghost.' : 'It goes where breath goes.')
          : v === 'feed' ? 'Feed whom?' : v === 'pet' ? 'There is nothing here to pet. You feel this keenly.' : v === 'empty' ? 'Empty what?' : v === 'fill' ? 'Fill what?'
          : v === 'tie' ? 'Tie what?' : v === 'tear' ? 'Tear what?' : v === 'fold' ? 'You fold your arms. It makes you look as if you know something.' : v === 'squeeze' ? 'Squeeze what?'
          : v === 'lean' ? 'You lean on the nearest solid thing, and think.' : v === 'fix' ? 'Fix what?' : v === 'buy' ? 'Nothing here is for sale, or nothing you can afford.' : v === 'extinguish' ? 'Put out what?'
          : v === 'switchon' || v === 'switchoff' ? 'Which switch?' : v === 'material' ? 'What is what made of?' : null;
        if (t == null) return false;
        c.say(t); return true;
      }
      return false;
    }
    sitAnywhere(c) {
      const st = c.st, S = c.S, here = [];
      Object.keys(st.items).forEach((id) => { if (st.items[id].w && S.items[id] === 'room:' + c.P.room) here.push(id); });
      Object.keys(st.features).forEach((id) => { if (st.features[id].w && arr(st.features[id].room).indexOf(c.P.room) >= 0) here.push(id); });
      const seat = here.map((id) => this.thing(id)).filter((t) => t instanceof Seat || t instanceof Bed)[0];
      return seat ? seat.v_sit(c) : 'You sit down on the ' + this.place(c.P.room).groundWord + ' for a moment. The case looks no different from down here.';
    }
    // a word the room's own description uses, with nothing behind it
    // every word of the place as it reads right now (what is not yet to be seen is not yet to be named)
    wordsNow(S, pl) {
      const st = this.story, rid = S.p[pl].room, rm = this.src.rooms[rid], ctx = { S: S, story: st, me: pl, them: pl === 'A' ? 'B' : 'A' }, out = [];
      const ok = (c) => !c || this.E.cond(S, st, ctx, c);
      const mine = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? (x[pl] != null ? x[pl] : x.any) : Array.isArray(x) ? x.join(' ') : x);
      const d = rm.desc;
      if (Array.isArray(d)) { for (let i = 0; i < d.length; i++) { const r = d[i]; if (typeof r === 'string') { out.push(r); break; } if (r && ok(r.if)) { out.push(mine(r.say != null ? r.say : r.text)); break; } } }
      else out.push(mine(d));
      arr(rm.extra).forEach((r) => { if (r && ok(r.if)) out.push(mine(r.say != null ? r.say : r.text)); });
      const take = (x) => {
        if (typeof x === 'string') out.push(x);
        else if (Array.isArray(x)) x.forEach(take);
        else if (x && typeof x === 'object' && ok(x.if)) ['say', 'text'].concat(S.lanes ? [pl] : ['A', 'B'], 'any').forEach((k) => { if (x[k] != null) take(x[k]); });
      };
      Object.keys(st.features).forEach((id) => { const f = st.features[id]; if (!f.w && arr(f.room).indexOf(rid) >= 0 && ok(f.if)) take(f.desc); });
      const now = (x) => (this.E.here ? this.E.here(S, st, rid, x) : unmarked(x));
      return new Set(words(out.filter((x) => typeof x === 'string').map(now).join(' ').replace(/[’']s\b/g, '')).filter((w) => w.length > 2));
    }
    wordHere(S, pl, phrase) {
      const ws = words(phrase).filter((w) => w.length > 2), set = ws.length ? this.wordsNow(S, pl) : null;
      if (!ws.length || !set) return null;
      const head = ws[ws.length - 1];
      return set.has(head) ? head : set.has(singular(head)) ? singular(head) : set.has(head + 's') ? head + 's' : null;
    }
    word(c, v, w) {
      const the = 'the ' + w, many = /[^s]s$/.test(w) && singular(w) !== w;
      const t = v === 'examine' || v === 'read' || v === 'search' || v === 'look' ? 'You look more closely at ' + the + (many ? '. They are as the place itself told you; there is no more to them than that.' : '. It is as the place itself told you; there is no more to it than that.')
        : v === 'take' ? 'You can’t very well take ' + the + '.'
        : v === 'feel' || v === 'hold' ? 'You put out a hand toward ' + the + '. It feels just as it looks.'
        : v === 'smell' ? 'Nothing about ' + the + ' that the rest of the place doesn’t smell of.'
        : v === 'listen' ? 'You listen. ' + cap(the) + ' has nothing to add.'
        : v === 'taste' || v === 'eat' || v === 'drink' ? 'You would rather not.'
        : v === 'weigh' || v === 'boost' ? 'You would have to get hold of ' + the + ' to weigh ' + (many ? 'them' : 'it') + ', and ' + (many ? 'they are' : 'it is') + ' not for picking up.'
        : v === 'measure' ? 'You size up ' + the + ' by eye. About what you would expect.'
        : v === 'material' ? 'Hard to say what ' + the + ' ' + (many ? 'are' : 'is') + ' made of without a closer look than ' + (many ? 'they allow' : 'it allows') + '.'
        : v === 'count' ? (many ? 'You count ' + the + ', lose your place, and settle for “several”.' : 'One, as far as you can tell.')
        : v === 'knock' ? 'You rap on ' + the + '. It sounds like what it is.'
        : v === 'point' ? 'You point at ' + the + '.'
        : v === 'think' ? 'You think about ' + the + '. Nothing comes of it yet.'
        : 'That does nothing to ' + the + ' that you can see.';
      // nothing in the world has changed: no turn used, no minute gone
      if (!/^(examine|read|search|look|feel|hold|smell|listen|taste|weigh|boost|measure|material|count|knock|point|think)$/.test(v)) c.ctx.ok = false;
      c.say(t);
    }
    // Somebody who is out of it for now (`out: 'ch>=1 ch<=3'` in the world file): what is said instead of
    // any answer of theirs, or null. `outText`, or the story's own line for not being able to talk to them.
    outText(ctx, npcId) {
      const p = this.person(npcId), d = p && p.d; if (!d || !d.out) return null;
      const c = this.moment(ctx); if (!c.cond(d.out)) return null;
      const no = c.st.npcs[npcId].talk && c.st.npcs[npcId].talk.no;
      return pick(c, d.outText) || (typeof no === 'string' && no.indexOf('@') < 0 ? no : p.name + ' is in no state to notice.');
    }
    digsHere(room) { const d = this.data.rooms && this.data.rooms[room]; return !!(d && d.dig); }
    // handing a thing of the world's to someone. true = done.
    give(ctx, id, npcId) {
      const th = this.thing(id), p = this.person(npcId);
      if (!th || !p || th.plot) return false;
      const c = this.moment(ctx);
      c.tell(p.offer(c, th)); this.mark(c, th);
      return true;
    }
    // holding a thing of the world's up for someone to see. true = done.
    show(ctx, id, npcId) {
      const th = this.thing(id), p = this.person(npcId);
      if (!th || !p || th.plot) return false;
      const c = this.moment(ctx), k = p.taste(th), gone = this.outText(ctx, npcId);
      if (gone) { c.tell(gone); c.ctx.ok = false; return true; }
      p.met(c);
      c.tell(k > 0 ? p.name + ' looks at ' + th.the + ' with open interest, and leaves ' + th.it + ' in your hands with some reluctance.'
        : k < 0 ? p.name + ' looks at ' + th.the + ' and then, pointedly, at something else.'
        : p.name + ' glances at ' + th.the + '. ' + cap(th.it) + ' mean' + th.s + ' nothing here.');
      this.mark(c, th);
      return true;
    }
    // a question asked and answered: after a few, you have their measure
    exchange(ctx, npcId) { const p = this.person(npcId); if (p) p.met(this.moment(ctx)); }
    // is this a word the world has heard of (so not a slip of the fingers)?
    knows(w) {
      if (!this._all) { this._all = new Set(); Object.keys(this._w).forEach((r) => this._w[r].forEach((x) => this._all.add(x))); }
      return this._all.has(w) || !!this.kindOf(w);
    }
    // starting to talk: they may notice what you are carrying
    onTalk(ctx, npcId) {
      const c = this.moment(ctx), S = c.S, p = this.person(npcId); if (!p) return;
      p.met(c);
      // something done for them while they were away: they have seen it now
      const ok = npcId + ':' + c.me, ow = S.w.owed && S.w.owed[ok];
      if (ow) { delete S.w.owed[ok]; c.tell(p.name + ' has found ' + ow.what + ' done, and knows who to thank.' + p.shift(c, ow.pts)); }
      this.volunteer(ctx, npcId, true);
      const mine = Object.keys(S.w.stolen).filter((id) => S.w.stolen[id] === npcId && this.reach(S, c.me, id) === 'me');
      if (!mine.length) return;
      mine.forEach((id) => { delete S.w.stolen[id]; });
      const t = this.thing(mine[0]);
      c.tell(p.name + '’s eyes go to ' + t.the + ', and stay there a moment longer than is comfortable. ' + cap(t.it) + ' ' + t.is + ' not yours, the look says.' + p.shift(c, -8));
    }
    // a topic the story did not write: other people, yourself, the weather. true = answered.
    askOpen(ctx, npcId, raw) {
      const c = this.moment(ctx), st = c.st, p = this.person(npcId); if (!p) return false;
      const ws = words(raw).filter((w) => !{ the: 1, a: 1, an: 1, your: 1, my: 1, about: 1 }[w]); if (!ws.length) return false;
      const q = ws.join(' ');
      const other = Object.keys(st.npcs).filter((id) => id !== npcId && (c.S.flags['met:' + id] || (p.d.knows && p.d.knows[id]) || this.person(id).d.role)).filter((id) => {
        const n = st.npcs[id], names = [n.name].concat(csv(n.nouns)).map((x) => words(x).join(' '));
        return names.some((nm) => nm === q || (ws.length === 1 && ws[0].length > 2 && words(nm).indexOf(ws[0]) >= 0));
      })[0];
      p.met(c);
      if (other) { c.tell(p.about(c, other)); return true; }
      if (/^(me|myself|us|you think of me|what you think of me)$/.test(q) || q === words(c.P.name).join(' ')) { p.learn(c.S, c.me); p.tell(c, 0); c.tell(p.name + ' looks you over. ' + LOOKED[p.level(c.S, c.me) + 2]); return true; }
      if (/^(you|yourself|him|himself|her|herself|them|themselves|your life|your work|your job)$/.test(q) && pick(c, p.d.self)) { c.tell(pick(c, p.d.self)); return true; }
      if (/^(weather|rain|wind|snow|storm|fog|sky|cold|heat)$/.test(q)) { const w = this.weather(c.S, c.me); c.tell(then(p.name + ' glances ' + (this.place(c.P.room).open ? 'up' : 'toward the outside') + '.', (pick(c, p.d.weather) || choose(p.id + w.id, ['@' + p.id + ': ' + w.label + '. It will do what it does.', 'On the subject of the weather ' + p.name + ' has the opinions everyone has, and gives them in full.', '@' + p.id + ': There’s a lot of it about. There always is, here.'])))); return true; }
      if (/^(time|hour|clock)$/.test(q)) { c.tell(p.name + ' tells you the time, near enough. ' + this.timeText(c, null)); return true; }
      // the places, people and doings of the story that everybody here knows of (the world file's lore)
      const lo = this.loreOf(ws);
      if (lo) { const t = pick(c, (lo.by && lo.by[npcId]) || p.d.lore || lo.say); if (t) { c.tell(String(t).replace(/\{who\}/g, npcId)); return true; } }
      return false;
    }
    // What the story's people can all be asked about though it is nobody's topic: the island, the
    // Directorate, a town up the line, a man who drowned. The world file's lore:
    //   { <key>: { nouns: 'directorate, the directorate', say: '@{who}: …', by: { <npc>: '@<npc>: …' } } }
    // say is anyone's answer ({who}: whoever is asked); by, a person's own. Either may hang on how
    // the story stands ([ { if, say } … ]). A person's own lore (people.<id>.lore) answers every
    // entry with no line of theirs in by: a dog, a stranger to the place.
    loreOf(ws) {
      const L = this.data.lore; if (!L || !ws.length) return null;
      const q = ws.join(' ');
      let best = null, score = 0;
      Object.keys(L).forEach((k) => {
        csv(L[k].nouns || k.replace(/_/g, ' ')).forEach((n) => {
          const nw = words(n).filter((w) => !{ the: 1, a: 1, an: 1 }[w]); if (!nw.length) return;
          const sc = nw.join(' ') === q ? 3 : nw.every((w) => ws.indexOf(w) >= 0) ? 2 : ws.length === 1 && ws[0].length > 3 && nw.indexOf(ws[0]) >= 0 ? 1 : 0;
          if (sc > score) { score = sc; best = L[k]; }
        });
      });
      return best;
    }
    // a secret topic, asked too soon: a deflection. true = deflected.
    gate(ctx, npcId, key, tp) {
      if (!tp || tp.secret == null) return false;
      const c = this.moment(ctx), p = this.person(npcId); if (!p) return false;
      p.met(c);
      if (p.level(c.S, c.me) >= +tp.secret) return false;
      c.tell(tp.deflect ? String(tp.deflect) : p.name + ' hears the question, and finds something that needs straightening. Not yet; not to you.');
      c.S.w.rev[npcId + ':' + key] = 1;
      return true;
    }
    topicShown(S, pl, npcId, key, tp) { return !tp.hidden || !!S.w.rev[npcId + ':' + key] || !!S.pf[pl]['asked:' + npcId + ':' + key]; }
    // What a person's feeling toward you does to what they will say of a thing that is only talk (a
    // topic of the world's own; the story's, which move it on, are always answered): hostile, not a
    // word of it (their `cold`, if they have one); wary, the least of it. null: as it is.
    mood(ctx, npcId, key, tp) {
      const p = this.person(npcId);
      if (!p || !tp || !tp.w || tp.do || tp.lie || tp.rules || typeof tp.say !== 'string') return null;
      const lvl = p.level(ctx.S, ctx.me);
      if (lvl <= -2) return { refuse: tp.cold ? String(tp.cold) : p.name + ' looks at you, and then away. Not a word about that; not to you.' };
      if (lvl === -1) {
        if (tp.cold) return { say: String(tp.cold) };
        // their first sentence, and no more
        const lines = tp.say.split('\n'), i = lines.findIndex((l) => /^@[\w-]+:/.test(l));
        if (i < 0) return null;
        const m = /^(@[\w-]+:\s*.+?[.!?…])(\s|$)/.exec(lines[i]);
        if (!m || (m[1].length >= lines[i].trim().length && i === lines.length - 1)) return null;
        return { say: lines.slice(0, i).concat([m[1], p.name + ' leaves it there.']).join('\n') };
      }
      return null;
    }
    // A person who thinks well of you has more to say: something they would not have offered a
    // stranger, now theirs to tell (a `secret` topic their mood has opened), or, fond of you, more of
    // what they know. greeting: just come up to them (a warm one offers something then); otherwise
    // only when they have just warmed to you further than before.
    volunteer(ctx, npcId, greeting) {
      const p = this.person(npcId), S = ctx.S, npc = ctx.story.npcs[npcId];
      if (!p || !npc || !npc.topics) return;
      const lvl = p.level(S, ctx.me), vk = npcId + ':' + ctx.me;
      S.w.vol = S.w.vol || {};
      const was = S.w.vol[vk] != null ? S.w.vol[vk] : lvlOf(p.base);
      S.w.vol[vk] = Math.max(was, lvl);
      if (lvl < 1 || (!greeting && lvl <= was)) return;
      const open = Object.keys(npc.topics).filter((k) => { const tp = npc.topics[k]; return tp.hidden && !this.topicShown(S, ctx.me, npcId, k, tp) && (!tp.if || ctx.cond(tp.if)) && (tp.secret == null || lvl >= +tp.secret); });
      const secret = open.filter((k) => npc.topics[k].secret != null);
      const k = secret[0] || ((greeting || lvl >= 2) ? open[0] : null);
      if (!k) return;
      S.w.rev[npcId + ':' + k] = 1;
      const lab = String(npc.topics[k].label || k).replace(/[?.]$/, ''), c = this.moment(ctx);
      c.tell(npc.topics[k].secret != null ? p.name + ' is easier with you now. You could ask about ' + this.inText(lab) + '.' : p.name + ' is in a mood to talk. You could ask about ' + this.inText(lab) + ', too.');
    }
    // A topic's name in the middle of a sentence: "the hall clock", but "Osric’s watch". A name is a word
    // the story writes with a capital in the middle of its own sentences, and never without one.
    inText(lab) {
      const w = /^[“"]?([A-Za-z]+)([.’']?)(?:\s+(\S))?/.exec(lab); if (!w) return lab;
      const low = lab.replace(/[A-Za-z]/, (x) => x.toLowerCase());
      if (/^(?:a|an|the|this|that|these|those|my|your|his|her|its|our|their|what|where|when|why|who|whose|which|how|if|did|do|does|is|was|at|in|on|any|some|last|[a-z]+ing)$/i.test(w[1])) return low;
      if (/^(?:mr|mrs|ms|miss|dr|sir|st)$/i.test(w[1]) || /^[A-Z]{2,}$/.test(w[1]) || (w[1].length === 1 && w[2] === '.') || (w[3] && /[A-Z]/.test(w[3]))) return lab;
      if (!this._names) {
        const up = {}, dn = {}, seen = new Set(), walk = (o, d) => {
          if (typeof o === 'string') { if (!/[A-Za-z] [a-z][^]*[.!?…”]\s*$/.test(o)) return; o = o.replace(/\[\[[^|\]]*\||\{[^}]*\}|@[a-z0-9_]+:/g, ' '); (o.match(/[a-z,] [A-Z][a-z]+/g) || []).forEach((x) => { up[x.slice(2).trim()] = 1; }); (o.match(/\b[a-z]{3,}\b/g) || []).forEach((x) => { dn[x] = 1; }); }
          else if (o && typeof o === 'object' && d < 9 && !seen.has(o)) { seen.add(o); Object.keys(o).forEach((k) => walk(o[k], d + 1)); }
        };
        ['npcs', 'rooms', 'features', 'items', 'clues', 'on'].forEach((k) => walk(this.story[k], 0));
        const own = {};
        ['npcs', 'rooms'].forEach((k) => { const o = this.story[k] || {}; Object.keys(o).forEach((id) => { String(o[id].name || '').split(/\s+/).forEach((x) => { if (k === 'npcs' && x.length > 2) own[x] = 1; }); }); });
        this._names = (x) => !!own[x] || (!!up[x] && !dn[x.toLowerCase()]);
      }
      return this._names(w[1]) ? lab : low;
    }
    // Whom a puzzle is done for: its own `for`, or whoever owns the thing it is on (Gus's paper).
    forWhom(pid) {
      const pz = this.story.puzzles && this.story.puzzles[pid]; if (!pz) return null;
      if (pz.for) return this.story.npcs[pz.for] ? pz.for : null;
      const t = Object.keys(this._things).map((id) => this._things[id]).filter((x) => x.o && x.o.puzzle === pid && x.owner && this.story.npcs[x.owner])[0];
      return t ? t.owner : null;
    }
    // A puzzle done for somebody: they think a full step the better of you (counting what the
    // story's own words already gave), there and then if they see it, else when next you meet.
    thank(ctx, npcId, deed, p0, what) {
      const p = this.person(npcId); if (!p) return;
      const c = this.moment(ctx), S = c.S, got = p.points(S, c.me) - p0, want = p.once(c, deed, 20) - got;
      if (want <= 0) return;
      if (this.E.npcRoom(S, c.st, npcId) === c.P.room) {
        const t = p.shift(c, want); if (t) c.tell(t);
        this.volunteer(ctx, npcId, false);
        return;
      }
      S.w.owed = S.w.owed || {};
      const k = npcId + ':' + c.me;
      S.w.owed[k] = { pts: ((S.w.owed[k] && S.w.owed[k].pts) || 0) + want, what: what };
    }
    // a hint, while talking: something more this person could be asked about
    hintTopic(ctx, npcId) {
      const S = ctx.S, npc = ctx.story.npcs[npcId]; if (!npc || !npc.topics) return null;
      const ks = Object.keys(npc.topics).filter((k) => { const tp = npc.topics[k]; return tp.hidden && !this.topicShown(S, ctx.me, npcId, k, tp) && (!tp.if || ctx.cond(tp.if)); });
      if (!ks.length) return null;
      S.w.rev[npcId + ':' + ks[0]] = 1;
      return { key: ks[0], label: npc.topics[ks[0]].label || ks[0], text: 'You have a feeling ' + npc.name + ' could say something about ' + String(npc.topics[ks[0]].label || ks[0]).toLowerCase().replace(/[?.]$/, '') + ', if asked.' };
    }

    // a light you carry, and lit: a lantern, a flashlight, a candle (the condition lamp:lit). A story's
    // own lamp keeps no state of its own (it is used wherever it is dark), so it counts as lit until put out.
    lampLit(S, pl) {
      return Object.keys(S.items).some((id) => {
        const th = this.thing(id), it = this.story.items[id];
        return th instanceof Light && this.reach(S, pl, id) === 'me' && (th.lit(S) || (!!it && !it.w && th.state(S, 'lit') == null));
      });
    }
    // --- sky and clock
    daypart(S) {
      const t = this.E.clock ? this.E.clock(S, this.story).time : null;
      if (!t) return this.data.daypart || 'day';
      const h = +t.slice(0, 2);
      return h < 5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : h < 20 ? 'dusk' : 'night';
    }
    // (pl: whose sky; the players of a story may be far apart: weather: [{ is: 'snow', if: 'isA' }, …])
    weather(S, pl) {
      const rules = arr(this.data.weather), who = S.lanes ? { S: S, story: this.story, W: this, me: pl || 'A' } : null;
      let r = null;
      for (let i = 0; i < rules.length; i++) { const x = typeof rules[i] === 'string' ? { is: rules[i] } : rules[i]; if (!x.if || this.E.cond(S, this.story, who, x.if)) { r = x; break; } }
      const id = (r && r.is) || 'overcast', k = id + ':' + rules.indexOf(r);
      return this._wx[k] || (this._wx[k] = new Weather(id, (this.cat.weathers || {})[id], r));
    }
    weatherText(c, asked) {
      const w = this.weather(c.S, c.me), pl = this.place(c.P.room), part = this.daypart(c.S);
      let t = w.from(pl, part);
      if (pl.open) {
        t += ' The air is ' + w.air + '.';
        const dry = c.tool('dry') || c.carried().map((id) => this.thing(id)).filter((x) => x.is_('dry') && x.state(c.S, 'worn'))[0];
        if (w.wet > 1) t += dry ? ' ' + cap(dry.the) + ' keep' + dry.s + ' the worst of it off you.' : ' You are getting wet.';
        const th = c.tool('warmth'); if (th) t += ' ' + cap(th.the) + ' reads ' + ({ freezing: 'two below', cold: 'four degrees', cool: 'eleven degrees', mild: 'sixteen degrees', hot: 'thirty-one degrees' }[w.temp] || 'something middling') + '.';
      }
      if (w.note) t += ' ' + w.note;
      return t;
    }
    timeText(c, clock) {
      const k = this.clock(c.S, c.me), part = this.daypart(c.S);
      if (clock && clock.o.stopped) return cap(clock.the) + ' has stopped at ' + clock.o.stopped + '.';
      const watch = clock || c.tool('time') || this.clockHere(c);
      if (k.time && watch) return 'By ' + (watch.o.article === 'your' ? 'your ' + watch.name : watch.the) + ' it is ' + this.hourOn(c.S, watch, k.time) + (k.dateText ? ', ' + k.dateText : '') + '.';
      if (k.time) { const h = +k.time.slice(0, 2); return 'It is ' + (h < 5 ? 'the small hours' : h < 8 ? 'early morning' : h < 12 ? 'morning' : h < 14 ? 'about the middle of the day' : h < 17 ? 'afternoon' : h < 20 ? 'evening' : 'night') + (k.dateText ? ', ' + k.dateText : '') + '. A watch would say exactly.'; }
      return 'It is ' + (part === 'day' ? 'daytime' : part) + '. Without a clock you can’t say closer than that.';
    }
    // what that clock says: the hour it is, unless the story has it slow (`dials.time`); as people say it with
    // `hours: 12` in the world file (7:15, and not 19:15)
    hourOn(S, clock, time) {
      const d = this.story.dials, m = clock && d && d.time ? d.time(S, clock.id) : null, h = typeof m === 'number' ? Math.floor(m / 60) % 24 : +time.slice(0, 2), mm = typeof m === 'number' ? ('0' + m % 60).slice(-2) : time.slice(3, 5);
      return (this.data.hours === 12 ? h % 12 || 12 : ('0' + h).slice(-2)) + ':' + mm;
    }
    // the hour: the story's own clock, or the world file's (`clock: '21:40'`, '21:40-21:58' to stop there, or one a chapter: { 1: '21:40' }), a minute a move
    clock(S, pl) {
      const k = this.E.clock ? this.E.clock(S, this.story, pl) : {};
      if (k.time || !this.data.clock) return k;
      const d = this.data.clock, at = typeof d === 'string' ? d : d[S.ch] || d['*'], m = /^(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?$/.exec(at || '');
      if (!m) return k;
      const start = +m[1] * 60 + +m[2]; let gone = Math.max(0, (S.tick || 0) - (typeof d === 'string' ? 0 : S.chTick || 0));
      if (m[3]) gone = Math.min(gone, (+m[3] * 60 + +m[4] - start + 1440) % 1440);      // '21:25-21:58': it never gets later than that
      const t = start + gone;
      return Object.assign({}, k, { time: ('0' + Math.floor(t / 60) % 24).slice(-2) + ':' + ('0' + t % 60).slice(-2) });
    }
    // a going clock in the room tells the time as well as a watch does
    clockHere(c) {
      const ids = Object.keys(this._things);
      for (let i = 0; i < ids.length; i++) { const t = this._things[ids[i]]; if (t instanceof Clock && !t.o.stopped && (t.o.t === 'item' ? c.S.items[t.id] === 'room:' + c.P.room : t.o.room === c.P.room && (!t.o.if || c.cond(t.o.if)))) return t; }
      return null;
    }
    // what the open world adds to a story's own help
    helpText() {
      return 'Whatever you can see, you can handle. Try *touch*, *smell*, *taste*, *listen to*, *weigh*, *measure*, *shake* or *knock on* a thing, and *look under* or *behind* it; *wear*, *eat*, *light* or *open* what allows it, and *put* one thing *in* another. ' +
        'You can only carry so much (*i* says how much; a bag helps), and some things you carry let you do more: the Kit, under Tools, keeps the list. ' +
        'People make up their minds about you: *give* them things, *thank* them, *ask about* anything at all (more than the buttons offer) and *ask about me* to learn where you stand. *weather* and *time* answer too.';
    }
    inventoryText(c) {
      // a story's part: true items are the player's own body (a hand), not things carried
      const S = c.S, st = c.st, mine = Object.keys(S.items).filter((id) => S.items[id] === c.me && !(st.items[id] && st.items[id].part));
      if (!mine.length) return 'Your pockets are empty.';
      const nm = (id) => { const it = st.items[id], t = this.thing(id), base = it.proper || it.bare ? it.name : (it.article || (/^[aeiou]/i.test(it.name) ? 'an' : 'a')) + ' ' + it.name; const inn = t && t.holds && t.isOpen(S) ? this.inside(S, id) : []; return base + (t && t.state(S, 'worn') === c.me ? ' (worn)' : '') + (inn.length ? ' (holding ' + listText(inn.map((x) => this.thing(x).a)) + ')' : ''); };
      const L = this.load(S, c.me);
      const hands = L.held.length ? (L.maxHands === 1 ? ' In your one good hand: ' + listText(L.held.map((id) => this.thing(id).the)) + '.' : ' In your hands: ' + listText(L.held.map((id) => this.thing(id).the)) + (L.hands >= L.maxHands ? ', so they are full' : '') + '.') : '';
      return 'You’re carrying ' + listText(mine.map(nm)) + '.' + (L.kg > 0.05 ? ' About ' + this.weightText(L.kg) + ' of it is extra weight; you could manage ' + this.weightText(L.max) + '.' : '') + hands;
    }
    scoreText(c) {
      const S = c.S, n = S.w.curN[c.me] || 0, e = Object.keys(S.w.eggs[c.me] || {}).length, total = Object.keys(this._things).filter((id) => !this._things[id].plot).length;
      return 'No score is kept; the case is the thing. But for the curious: you have handled ' + n + ' of the ' + total + ' ordinary things in this story’s world, and stumbled on ' + e + ' of its ' + this.eggs.length + ' oddities.';
    }
    // where is it? people and things, as far as this player could know
    find(c, phrase) {
      const S = c.S, st = c.st, ws = words(phrase).filter((w) => !{ the: 1, a: 1, an: 1, my: 1 }[w]); if (!ws.length) return 'Find what?';
      const hit = (e) => [e.name].concat(csv(e.nouns)).some((nm) => { const n = words(nm); return ws.every((w) => n.indexOf(w) >= 0); });
      if (/^(me|myself|i)$/.test(ws.join(' '))) return 'You are in ' + st.rooms[c.P.room].name + '.';
      const mates = (S.lanes || [c.them]).filter((x) => x !== c.me && S.p[x].joined), mate = mates.filter((x) => words(S.p[x].name).join(' ') === ws.join(' ') || (mates.length === 1 && ws.join(' ') === 'partner'))[0];
      if (mate) return S.p[mate].name + ' is ' + (S.p[mate].room === c.P.room ? 'right here.' : 'in ' + st.rooms[S.p[mate].room].name + '.');
      const nid = Object.keys(st.npcs).filter((id) => hit(st.npcs[id]))[0];
      if (nid) { const r = this.E.npcRoom(S, st, nid), n = st.npcs[nid].name; return r === c.P.room ? n + ' is right here.' : r && c.P.seen[r] ? 'As far as you know, ' + n + ' is at ' + st.rooms[r].name + '.' : 'You don’t know where ' + n + ' is just now.'; }
      const iid = Object.keys(st.items).filter((id) => S.items[id] != null && hit(st.items[id]) && (!!S.p[S.items[id]] || !st.items[id].w || S.w.moved[id] || S.items[id] === 'room:' + c.P.room))[0];
      if (iid) {
        const at = String(S.items[iid]), nm = cap(this.thing(iid).the);
        if (at === c.me) return nm + ': you have it.';
        if (S.p[at]) return nm + ': ' + S.p[at].name + ' has it.';
        if (at.indexOf('npc:') === 0) return nm + ': ' + st.npcs[at.slice(4)].name + ' has it.';
        if (at.indexOf('in:') === 0) return nm + ': in ' + this.thing(at.slice(3)).the + ', when last seen.';
        const r = at.slice(5); return r === c.P.room ? nm + ': right here.' : c.P.seen[r] ? nm + ': in ' + st.rooms[r].name + ', when last seen.' : 'You don’t know where that is.';
      }
      const rid = Object.keys(st.rooms).filter((id) => c.P.seen[id] && hit(st.rooms[id]))[0];
      if (rid) return rid === c.P.room ? 'You are standing in it.' : 'You have been there. *Go to ' + st.rooms[rid].name.toLowerCase() + '* will take you back, if the way is open.';
      return 'You don’t know where that is.';
    }
    digUp(c, place) {
      const d = place.d.dig, S = c.S;
      if (d.needs !== false && !c.tool('dig')) return d.bare || 'You scrape at the ' + place.groundWord + ' with your fingers. Something to dig with would get you further.';
      if (S.w.rev['dug:' + place.id]) return 'You have dug here already. There is no more to find.';
      S.w.rev['dug:' + place.id] = 1;
      if (d.gives) { const id = this._ref(place.id, d.gives); if (this.story.items[id]) { S.items[id] = 'room:' + place.id; S.w.moved[id] = 1; } }
      return String(d.text || 'You dig. Something comes up with the earth.');
    }
    // oddities
    eggFor(text, S, pl) {
      const t = words(String(text).replace(/[.!?]+$/, '')).join(' '), raw = String(text || '').toLowerCase().replace(/[.!?]+$/, '').trim();
      let first = null;
      for (let i = 0; i < this.eggs.length; i++) {
        const e = this.eggs[i]; if (!e[1].test(t) && !e[1].test(raw)) continue;
        if (first == null) first = e[0];
        if (!S || !e[3] || !e[3].if || this.E.cond(S, this.story, { S: S, story: this.story, W: this, me: pl, them: pl === 'A' ? 'B' : 'A' }, e[3].if)) return e[0];
      }
      return first;
    }
    egg(c, id) {
      const e = this.eggs.filter((x) => x[0] === id)[0]; if (!e) { c.say('Nothing happens.'); return; }
      c.S.w.eggs[c.me][id] = 1;
      if (e[3] && e[3].if && !c.cond(e[3].if)) { c.say('Nothing happens. Not here, anyway; not yet.'); return; }
      if (id === 'pockets') { c.say(this.inventoryText(c)); return; }
      if (id === 'north') { const t = c.tool('north'); c.say(t ? cap(t.the) + ' swings, settles, and points. North is north; the exits are where *look* says they are.' : 'Without a compass, north is wherever the story says it is. *Look* lists the ways out.'); return; }
      c.say(pick(c, e[2]) || 'Nothing happens.');
    }
    // a line for the room's description: what has been carried off
    // What is in a place that its own description doesn't mention (told when you look around,
    // not on the way in, so the scene itself stays as it was written): `said` is that description.
    unsaid(S, rid, said, fixed) {
      const st = this.story, low = String(said || '').toLowerCase(), out = [];
      Object.keys(this._things).forEach((id) => {
        const t = this._things[id], o = t.o;
        if (o.room !== rid || t instanceof Part || o.implicit || /^w__/.test(id) || t.plot) return;
        if (st.items[id]) { if (S.items[id] !== 'room:' + rid) return; }
        else if (!st.features[id]) return;
        if (fixed && !(st.features[id] || o.take === false)) return;
        // by its name, or the word its name comes down to ("chart of Skarth": chart; "field glasses": glasses)
        const nm = String(o.name || '').toLowerCase(), head = nm.split(/\s+of\s+/)[0].split(/\s+/).pop();
        // ("papers" is told by "buried in paper", "boxes" by "a box")
        const names = [nm, head].filter((w) => w && w.length > 2).map((w) => w.replace(/(e?s)$/, ''));
        if (names.some((w) => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es)?\\b').test(low))) return;
        out.push(t);
      });
      return out;
    }
    alsoHere(S, rid, said) { const xs = this.unsaid(S, rid, said, false); return xs.length ? 'Also here: ' + listText(xs.map((t) => t.a)) + '.' : ''; }
    // Put down by a player (dropped, set down by something): who, and by what. Picked up, forgotten.
    leave(S, id, pl, by) { S.w.left = S.w.left || {}; S.w.left[id] = { pl: pl, by: by || null }; }
    // What lies about a place, told as part of the scene rather than listed: what you put down
    // yourself, where you left it; what sits on or by the furniture, by the furniture; the rest in a
    // sentence that notices it; and the gaps where things were. `ids`: the story's things lying here
    // that a look should mention; `also`: things the place's own words leave out (on a look about),
    // of which only a few that reward a closer look are told: the rest is for "What's here";
    // `plan`: the plan of the place (for where small things are); `said`: the place's own words.
    weave(S, pl, rid, ids, also, plan, said, partner) {
      const st = this.story, out = [], used = {};
      const pt = {}; ((plan && plan.things) || []).forEach((x) => { pt[x.id] = x; });
      const left = S.w.left || {};
      const FLAT = /\b(paper|papers|letter|letters|note|notes|card|cards|photo|photograph|postcard|map|chart|ticket|book|books|ledger|newspaper|paper|envelope|cloth|scarf|coat|mackintosh|jacket|shawl|rug|blanket|glove|gloves|key|keys|pencil|pen|pens|coin|coins|ribbon|string|twine|rope|wool|sock|slipper|feather|leaf|page|diary|journal|notebook|list|receipt|cushion|towel|apron|handkerchief|leash|lead|strap|belt|chain|labels|label|hair|halves|peel|crumbs)\b/;
      const UP = /\b(bottle|umbrella|umbrellas|lamp|candle|candlestick|vase|jug|jar|stand|clock|statue|kettle|teapot|pot|flask|mop|broom|ladder|steps|easel|bucket|basket|urn|churn|barrel|post|pole|stick|cane|pillar|bust|figure|hatstand|lantern)\b/;
      // how a thing is placed, in a word that changes from scene to scene
      const pose = (t, many, seed, inv) => {
        const nm = String(t.name || '').toLowerCase();
        if (FLAT.test(nm)) return inv ? (many ? 'lie' : 'lies') : choose(seed, many ? ['lie', 'lie', 'have been left'] : ['lies', 'lies', 'has been left']);
        if (UP.test(nm)) return many ? 'stand' : 'stands';
        return choose(seed, many ? ['sit', 'rest', 'wait'] : ['sits', 'rests', 'waits']);
      };
      const plural = (xs) => xs.length > 1 || !!xs[0].many;
      const ofThe = (id) => { const b = this.thing(id), f = st.features[id] || st.items[id], nm = f && String(f.name); return b ? b.the : f ? (OWNED.test(nm) ? nm : 'the ' + nm.toLowerCase()) : null; };
      // of what the words leave out: a creature, and a chart or a notice with something to read
      // (what is hidden in things is for searching, and the rest is for "What's here")
      const pool = (also || []).filter((t) => !(t instanceof Part));
      const few = pool.filter((t) => t instanceof Creature).slice(0, 1)
        .concat(pool.filter((t) => !!t.o.text && (t instanceof Readable || t instanceof Picture) && !(pt[t.id] && pt[t.id].k === 'small')).slice(0, 1));
      const things = ids.map((id) => this.thing(id)).filter(Boolean).concat(few).filter((t) => { if (used[t.id]) return false; used[t.id] = 1; return true; });
      // one way of saying a thing per scene: the next sentence of the same kind is said another way
      const told = {}, say1 = (seed, list, ts) => {
        const key = (x) => x.split(list).join('…').replace(/\b(is|are|hangs?|completes?)\b/g, '');
        let i = hash(seed) % ts.length;
        for (let n = 0; n < ts.length && told[key(ts[i])]; n++) i = (i + 1) % ts.length;
        told[key(ts[i])] = 1; return ts[i];
      };
      const chunks = (xs, n) => { const o = []; for (let i = 0; i < xs.length; i += n) o.push(xs.slice(i, i + n)); return o; };
      const groupBy = (xs, key) => { const g = {}, order = []; xs.forEach((t) => { const k = key(t); if (!g[k]) { g[k] = []; order.push(k); } g[k].push(t); }); return order.map((k) => ({ k: k, xs: g[k] })); };
      // put down by you, or by your partner
      const mineL = things.filter((t) => left[t.id] && left[t.id].pl === pl), theirsL = things.filter((t) => left[t.id] && left[t.id].pl !== pl);
      groupBy(mineL, (t) => left[t.id].by || '').forEach((gp) => {
        const many = plural(gp.xs), one = gp.xs[0], list = listText(gp.xs.map((t) => t.the)), by = gp.k && ofThe(gp.k), where = by ? ', by ' + by : '';
        out.push(choose(one.id + rid, many
          ? [cap(list) + ' are where you left ' + (gp.xs.length > 1 ? 'them' : one.it) + where + '.', 'You left ' + list + ' here' + where + ', and here they still are.']
          : [cap(list) + ' ' + pose(one, false, one.id).replace('has been left', 'lies') + ' where you left ' + one.it + where + '.', cap(list) + ' is still where you put ' + one.it + ' down' + where + '.', 'You left ' + list + ' here' + where + ', and here ' + one.it + ' still is.']));
      });
      // (`partner`: their name; with several others, who it was by the seat: (lane) => name)
      (typeof partner === 'function' ? groupBy(theirsL, (t) => left[t.id].pl) : theirsL.length ? [{ xs: theirsL }] : []).forEach((gp) => {
        const xs = gp.xs, list = listText(xs.map((t) => t.the)), many = plural(xs), who = gp.k ? partner(gp.k) : partner;
        out.push(choose(xs[0].id + rid, [(who || (gp.k ? 'Somebody' : 'Your partner')) + ' left ' + list + ' here.', cap(list) + ' ' + (many ? 'are' : 'is') + ' where ' + (who || (gp.k ? 'somebody' : 'your partner')) + ' put ' + (xs.length > 1 ? 'them' : xs[0].it) + ' down.']));
      });
      // the rest, each by where it is; what the scene's own words already mention is left to them,
      // and what is out of the window or underfoot (a view, a puddle) to the window and the floor
      const rest = things.filter((t) => !left[t.id] && pt[t.id]);
      const near = (t) => pt[t.id].near && ofThe(pt[t.id].near);
      // (doors and windows are the ways out and the views, told by the exits and the windows themselves)
      const rest2 = rest.filter((t) => !/^(window|door)$/.test(pt[t.id].shape));
      const alive = rest2.filter((t) => pt[t.id].person), still = rest2.filter((t) => !pt[t.id].person);
      // on the wall: what hangs there (a chart, a mirror, a clock), not a chest that stands by it
      const HANGS = /\b(map|chart|poster|posters|calendar|notice|sign|board|painting|portrait|photograph|picture|print|engraving|mirror|clock|barometer|sampler|frieze|rota)\b/;
      const hangs = (t) => t instanceof Picture || t instanceof Mirror || t instanceof Clock || HANGS.test(String(t.name).toLowerCase());
      const anch = still.filter(near), wall = still.filter((t) => !near(t) && pt[t.id].k === 'wall' && hangs(t));
      const fixed = still.filter((t) => !near(t) && (pt[t.id].k === 'floor' || (pt[t.id].k === 'wall' && !hangs(t))));
      const loose = still.filter((t) => !near(t) && pt[t.id].k === 'small');
      groupBy(anch, (t) => pt[t.id].how + ':' + pt[t.id].near).forEach((gp) => chunks(gp.xs, 4).forEach((xs, i) => {
        const a = pt[xs[0].id], by = ofThe(a.near), list = listText(xs.map((t) => t.a)), seed = xs[0].id + rid + i, many = plural(xs);
        const prep = { on: 'On', in: 'In', under: 'Under', by: 'By' }[a.how] || 'By';
        if (i) { out.push(cap(list) + ' ' + (many ? 'are' : 'is') + ' there too.'); return; }
        out.push(choose(seed, [prep + ' ' + by + ' ' + pose(xs[0], many, seed, true) + ' ' + list + '.', cap(list) + ' ' + pose(xs[0], many, seed) + ' ' + prep.toLowerCase() + ' ' + by + '.']));
      }));
      alive.forEach((t) => {
        out.push(say1(t.id + rid, t.a, [cap(t.a) + (t.many ? ' watch' : ' watches') + ' you from somewhere nearby.', cap(t.a) + ' ' + t.is + ' here, minding ' + (t.many ? 'their' : 'its') + ' own business.', cap(t.a) + (t.many ? ' keep' : ' keeps') + ' an eye on you.']));
      });
      chunks(wall, 3).forEach((xs, i) => {
        const list = listText(xs.map((t) => t.a)), many = plural(xs), seed = xs[0].id + rid + i;
        out.push(say1(seed, list, ['On the wall' + (many ? 's hang ' : ' hangs ') + list + '.', cap(list) + (many ? ' hang' : ' hangs') + ' on the wall' + (many ? 's' : '') + '.', 'Your eye goes to the wall' + (many ? 's' : '') + ': ' + list + '.']));
      });
      chunks(fixed, 3).forEach((xs, i) => {
        const list = listText(xs.map((t) => t.a)), many = plural(xs), seed = xs[0].id + rid + i;
        out.push(say1(seed, list, xs.length === 1 ? ['There ' + (xs[0].many ? 'are' : 'is') + ' ' + list + ' here, too.', cap(list) + (many ? ' catch' : ' catches') + ' your eye.']
          : ['There ' + (xs[0].many ? 'are' : 'is') + ' ' + list + ' here, too.', 'Round about are ' + list + '.']));
      });
      chunks(loose, 3).forEach((xs) => {
        const list = listText(xs.map((t) => t.a)), seed = xs.map((t) => t.id).join() + rid;
        out.push(xs.length === 1 && !xs[0].many
          ? say1(seed, list, [cap(list) + ' catches your eye.', 'Your eye falls on ' + list + '.', 'There is ' + list + ' here too, a little apart from everything else.', cap(list) + ' sits quietly to one side.'])
          : say1(seed, list, [cap(list) + ' keep each other company nearby.', 'Nearby, ' + list + ', as if waiting to be noticed.', 'Your eye falls on ' + list + '.', 'Here and there: ' + list + '.', 'Look a little longer and there ' + (xs[0].many ? 'are' : 'is') + ' ' + list + '.', cap(list) + ' sit about, the way things do that belong here.']));
      });
      // the gaps
      const gone = [];
      Object.keys(this._things).forEach((id) => { const t = this._things[id]; if (t.home === rid && st.items[id] && S.w.moved[id] && S.items[id] !== 'room:' + rid) gone.push(t); });
      if (gone.length) {
        const list = listText(gone.map((t) => t.the));
        out.push(gone.length === 1 ? choose(gone[0].id + rid, ['Where ' + list + ' was, there is only a space now.', 'There is a gap where ' + list + ' used to be.']) : 'There are gaps where ' + list + ' used to be.');
      }
      return out.join(' ');
    }
    goneFrom(S, rid) {
      const st = this.story, out = [];
      Object.keys(this._things).forEach((id) => { const t = this._things[id]; if (t.home === rid && st.items[id] && S.w.moved[id] && S.items[id] !== 'room:' + rid) out.push(t.the); });
      return out.length ? 'Gone from here: ' + listText(out) + '.' : '';
    }
    // what the page shows
    view(S, pl) {
      const st = this.story, P = S.p[pl], w = this.weather(S, pl), place = this.place(P.room), people = {};
      Object.keys(st.npcs).forEach((nid) => { if (this.E.npcRoom(S, st, nid) === P.room) { const p = this.person(nid), known = p.known(S, pl); people[nid] = { known: known, lvl: known ? p.level(S, pl) : null, word: known ? LEVELS[p.level(S, pl) + 2] : null }; } });
      return {
        weather: { id: w.id, label: w.label, temp: w.temp, wet: w.wet, wind: w.wind, part: this.daypart(S), open: place.open, under: place.under, text: w.from(place, this.daypart(S)) },
        terrain: place.terrain, ground: place.groundWord,
        load: this.load(S, pl), kit: this.kit(S, pl), people: people, dis: this.disView(S, pl),
        worn: Object.keys(S.w.worn).filter((id) => S.w.worn[id] === pl && S.items[id] === pl),
        cur: { things: S.w.curN[pl] || 0, eggs: Object.keys(S.w.eggs[pl] || {}).length }
      };
    }
    // a world file, checked (for tests)
    static lint(story, data, cat) {
      const errs = [], C0 = cat || catalog(), R = story.rooms || {}, N = story.npcs || {};
      const C = { materials: Object.assign({}, C0.materials, data.materials), kinds: Object.assign({}, C0.kinds, data.kinds), terrains: Object.assign({}, C0.terrains, data.terrains), weathers: Object.assign({}, C0.weathers, data.weathers) };
      let W = null;
      try { W = new World(story, data, { npcRoom: () => null, cond: () => true }); } catch (e) { errs.push('the world does not build: ' + (e && e.message)); }
      Object.keys(data.kinds || {}).forEach((k) => { const e = data.kinds[k]; if (!Array.isArray(e) || !CLASSES[e[0]] || !C.materials[e[1]] || !Array.isArray(e[2]) || e[2].length !== 3 || typeof e[3] !== 'number') errs.push('kinds.' + k + ': [class, material, [w, d, h], kg, tags, { … }]'); });
      Object.keys(data.materials || {}).forEach((m) => { const e = data.materials[m]; if (e.like && !C.materials[e.like]) errs.push('materials.' + m + ': like an unknown material ' + e.like); });
      Object.keys(data.rooms || {}).forEach((rid) => {
        const r = data.rooms[rid];
        if (!R[rid]) { errs.push('rooms.' + rid + ': no such room'); return; }
        if (typeof r.terrain === 'string' && !C.terrains[r.terrain]) errs.push('rooms.' + rid + ': unknown terrain ' + r.terrain);
        if (r.owner && !N[r.owner]) errs.push('rooms.' + rid + ': unknown owner ' + r.owner);
        Object.keys(r.things || {}).forEach((k) => {
          const s = typeof r.things[k] === 'string' ? {} : r.things[k];
          if (s.cls && !CLASSES[s.cls]) errs.push('rooms.' + rid + '.' + k + ': unknown class ' + s.cls);
          if (s.of && !C.materials[s.of]) errs.push('rooms.' + rid + '.' + k + ': unknown material ' + s.of);
          if (s.owner && !N[s.owner]) errs.push('rooms.' + rid + '.' + k + ': unknown owner ' + s.owner);
          if (s.size && (!Array.isArray(s.size) || s.size.length !== 3)) errs.push('rooms.' + rid + '.' + k + ': size is [w, d, h]');
          if (s.is && W && !W.kindOf(s.is)) errs.push('rooms.' + rid + '.' + k + ': the catalog has no kind “' + s.is + '” (give cls, of, size and kg instead, or add it under kinds)');
          if (!s.is && W && !W.kindOf(s.name || k.replace(/_/g, ' ')) && s.cls !== 'View' && (!s.of || !s.size || s.kg == null)) errs.push('rooms.' + rid + '.' + k + ': not a catalog kind, so it needs of, size and kg');
          if (s.in && !(r.things[s.in] || (story.features || {})[s.in])) errs.push('rooms.' + rid + '.' + k + ': in “' + s.in + '” is not a thing in this room');
          if (s.in && r.things[s.in] && W && !W.thing(W._ref(rid, s.in)).holds) errs.push('rooms.' + rid + '.' + k + ': “' + s.in + '” cannot hold things (make it a Container, Cabinet or Bag)');
          if (s.fits && (!s.fits.of || !r.things[s.fits.of])) errs.push('rooms.' + rid + '.' + k + ': the part it is short of, “' + s.fits.of + '”, is not a thing in this room');
          const tells = ['under', 'behind', 'found'].map((x) => s[x]).concat(Object.keys(s.verbs || {}).map((v) => s.verbs[v]));
          tells.forEach((x) => arr(x).forEach((y) => { if (y && typeof y === 'object') arr(y.reveals).forEach((key) => { if (!r.things[key] && !(story.items || {})[key]) errs.push('rooms.' + rid + '.' + k + ': reveals “' + key + '”, which is not a thing in this room'); else if (r.things[key] && r.things[key].hidden !== true) errs.push('rooms.' + rid + '.' + k + ': reveals “' + key + '”, which is not hidden: true'); }); }));
          JSON.stringify(s, (kk, v) => { if (typeof v === 'string' && /(^|\n)@[a-z0-9_]+:/.test(v)) errs.push('rooms.' + rid + '.' + k + ': a spoken line (@who:) — the world speaks as narration only'); return v; });
        });
        if (r.dig && r.dig.gives && !(r.things || {})[r.dig.gives]) errs.push('rooms.' + rid + '.dig: gives “' + r.dig.gives + '”, which is not a thing in this room');
      });
      // what a thing can keep back (Thing.concealed)
      const CONCEAL = { made: 1, weight: 1, worth: 1 }, concealOk = (at, x) => { if (x && x.conceal) Object.keys(x.conceal).forEach((f) => { if (!CONCEAL[f]) errs.push(at + '.conceal.' + f + ': not something that can be kept back (made, weight, worth)'); }); };
      Object.keys(data.rooms || {}).forEach((rid) => Object.keys((data.rooms[rid] || {}).things || {}).forEach((k) => concealOk('rooms.' + rid + '.' + k, data.rooms[rid].things[k])));
      ['items', 'features'].forEach((g) => Object.keys(data[g] || {}).forEach((k) => concealOk(g + '.' + k, data[g][k])));
      Object.keys(data.people || {}).forEach((nid) => {
        const p = data.people[nid];
        if (!N[nid]) { errs.push('people.' + nid + ': no such person'); return; }
        Object.keys(p.knows || {}).forEach((o) => { if (!N[o]) errs.push('people.' + nid + '.knows.' + o + ': no such person'); });
        Object.keys(p.gift || {}).forEach((g) => { const f = p.gift[g] && p.gift[g].fits, w = f && W && W.thing(f), part = w && w.lacks && W.thing(w.lacks); if (f && !(part && [part.id, part.o.key, part.name, slug(part.name)].indexOf(g) >= 0)) errs.push('people.' + nid + '.gift.' + g + ': “' + f + '” is not short of it'); });
        if (p.attitude != null && !(+p.attitude >= -2 && +p.attitude <= 2)) errs.push('people.' + nid + '.attitude: -2 to 2');
        Object.keys(p.topics || {}).forEach((k) => { const tp = p.topics[k]; if (!tp.say && !Array.isArray(tp.rules)) errs.push('people.' + nid + '.topics.' + k + ': nothing to say'); if (N[nid].topics && N[nid].topics[k]) errs.push('people.' + nid + '.topics.' + k + ': the story already has this topic'); ([].concat(tp.say || [], tp.rules || []).map((r) => typeof r === 'string' ? r : r && typeof r.say === 'string' ? r.say : '').join('\n').match(/(^|\n)@[a-z0-9_]+:/g) || []).forEach((m) => { const who = m.replace(/^\n?@|:$/g, ''); if (!N[who]) errs.push('people.' + nid + '.topics.' + k + ': @' + who + ' is nobody in this story'); }); });
      });
      Object.keys(data.traits || {}).forEach((nid) => {
        const tr = data.traits[nid], at = 'traits.' + nid;
        if (!N[nid]) { errs.push(at + ': no such person'); return; }
        Object.keys(tr.kin || {}).forEach((o) => { if (!N[o] || o === nid) errs.push(at + '.kin.' + o + ': no such other person'); });
        Object.keys(tr.calls || {}).forEach((o) => { if (!(tr.kin || {})[o]) errs.push(at + '.calls.' + o + ': not one of their kin'); });
        if (tr.notice != null && !(+tr.notice >= 0 && +tr.notice <= 1)) errs.push(at + '.notice: 0 to 1');
        if (tr.generous != null && !(+tr.generous >= -2 && +tr.generous <= 2)) errs.push(at + '.generous: -2 to 2');
        if (tr.theft != null && !/^(laughs|minds|fierce)$/.test(tr.theft)) errs.push(at + '.theft: laughs, minds or fierce');
        Object.keys(tr.say || {}).forEach((k) => { if (!PHRASES[k] && k !== 'whose') errs.push(at + '.say.' + k + ': not a kind of line (' + Object.keys(PHRASES).join(', ') + ')'); });
      });
      arr(data.weather).forEach((w, i) => { const id = typeof w === 'string' ? w : w.is; if (!C.weathers[id]) errs.push('weather[' + i + ']: unknown weather ' + id); });
      return errs;
    }
  }

  const api = { World: World, compile: World.compile, lint: World.lint, Material: Material, Thing: Thing, Place: Place, Weather: Weather, Person: Person, classes: CLASSES, LEVELS: LEVELS, LOOKED: LOOKED, TAIL: TAIL, then: then, USES: USES, SLOTS: SLOT_NAME, EGGS: EGGS, catalog: catalog,
    WORTH: WORTH, PHRASES: PHRASES, whose: whose };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.__KeepersWorld = api;
})(typeof window !== 'undefined' ? window : null);
